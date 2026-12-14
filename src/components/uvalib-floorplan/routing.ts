import type {
  FloorplanComputedRoute,
  FloorplanConnection,
  FloorplanData,
  FloorplanFloor,
  FloorplanFloorPath,
  FloorplanLocation,
  FloorplanNode,
  FloorplanRouteStep,
} from './types.js';

interface Located {
  floor: FloorplanFloor;
  location: FloorplanLocation;
}

interface GraphEdge {
  toKey: string;
  cost: number;
  label?: string;
  connection?: FloorplanConnection;
}

interface Vertex {
  key: string;
  floor: FloorplanFloor;
  node: FloorplanNode;
}

interface Graph {
  vertices: Map<string, Vertex>;
  adj: Map<string, GraphEdge[]>;
}

/** A point on a walked line: `label` names it, `along` names the edge that leaves it. */
interface Waypoint {
  x: number;
  y: number;
  label?: string;
  along?: string;
}

/** One stay on a floor: the points walked there, and how the route leaves it (if it does). */
interface Visit {
  floor: FloorplanFloor;
  points: Waypoint[];
  exit?: { label: string; kind: FloorplanRouteStep['transitionKind']; to: FloorplanFloor };
}

type StepDraft = Omit<FloorplanRouteStep, 'index'>;

const keyOf = (floorId: string, nodeId: string) => `${floorId}::${nodeId}`;
const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(bx - ax, by - ay);

function findLocation(data: FloorplanData, id: string): Located | null {
  for (const floor of data.floors) {
    const location = floor.locations.find((l) => l.id === id);
    if (location) return { floor, location };
  }
  return null;
}

/**
 * Step-free: never stairs (whatever `accessible` says), and nothing marked `accessible: false`.
 * Used for nodes, connections and locations alike.
 */
function isStepFree(item: { kind?: string; accessible?: boolean }): boolean {
  return item.kind !== 'stairs' && item.accessible !== false;
}

const hasNodes = (floor: FloorplanFloor) => (floor.nodes?.length ?? 0) > 0;

function hasGraph(data: FloorplanData): boolean {
  return data.floors.some((f) => hasNodes(f) && (f.edges?.length ?? 0) > 0);
}

function compassDirection(ax: number, ay: number, bx: number, by: number, northAngle = 0): string {
  const dx = bx - ax;
  const dy = by - ay;
  if (Math.hypot(dx, dy) < 1) return '';
  // SVG coordinates: +X is right (90 deg clockwise from up), -Y is up (0 deg).
  const screenBearing = (Math.atan2(dx, -dy) * 180) / Math.PI;
  const northBearing = (((screenBearing - northAngle) % 360) + 360) % 360;
  const dirs = [
    'north',
    'northeast',
    'east',
    'southeast',
    'south',
    'southwest',
    'west',
    'northwest',
  ];
  return dirs[Math.round(northBearing / 45) % 8] ?? 'north';
}

/**
 * Draws route lines: `lineTo` extends the current line while it stays on one floor; a new floor,
 * or `lift()` (a leg that could not be routed), starts a new one. Each visit to a floor is its
 * own line, so nothing joins the place a route left a floor to the place it came back.
 */
class Pen {
  readonly lines: FloorplanFloorPath[] = [];
  private down = false;

  lineTo(floorId: string, pt: [number, number]): void {
    const last = this.lines[this.lines.length - 1];
    if (this.down && last && last.floorId === floorId) {
      const end = last.points[last.points.length - 1]!;
      if (Math.hypot(end[0] - pt[0], end[1] - pt[1]) > 0.5) last.points.push(pt);
    } else {
      this.lines.push({ floorId, points: [pt] });
    }
    this.down = true;
  }

  lift(): void {
    this.down = false;
  }

  /** The lines with at least two points. */
  get result(): FloorplanFloorPath[] {
    return this.lines.filter((l) => l.points.length > 1);
  }
}

function buildGraph(data: FloorplanData, accessibleOnly: boolean): Graph {
  const vertices = new Map<string, Vertex>();
  const adj = new Map<string, GraphEdge[]>();

  for (const floor of data.floors) {
    for (const node of floor.nodes ?? []) {
      if (accessibleOnly && !isStepFree(node)) continue;
      const key = keyOf(floor.id, node.id);
      vertices.set(key, { key, floor, node });
      adj.set(key, []);
    }
  }

  for (const floor of data.floors) {
    for (const edge of floor.edges ?? []) {
      if (accessibleOnly && edge.accessible === false) continue;
      const aKey = keyOf(floor.id, edge.from);
      const bKey = keyOf(floor.id, edge.to);
      const va = vertices.get(aKey);
      const vb = vertices.get(bKey);
      if (!va || !vb) continue;
      const cost = edge.cost ?? Math.max(1, dist(va.node.x, va.node.y, vb.node.x, vb.node.y));
      adj.get(aKey)!.push({ toKey: bKey, cost, label: edge.label });
      adj.get(bKey)!.push({ toKey: aKey, cost, label: edge.label });
    }
  }

  for (const conn of data.connections ?? []) {
    if (accessibleOnly && !isStepFree(conn)) continue;
    const aKey = keyOf(conn.fromFloor, conn.fromNode);
    const bKey = keyOf(conn.toFloor, conn.toNode);
    if (!vertices.has(aKey) || !vertices.has(bKey)) continue;
    const cost = conn.cost ?? 120;
    adj.get(aKey)!.push({ toKey: bKey, cost, label: conn.label, connection: conn });
    adj.get(bKey)!.push({ toKey: aKey, cost, label: conn.label, connection: conn });
  }

  return { vertices, adj };
}

/**
 * The graph node a location joins: its own `nodeId` (and nothing else, when that node is left
 * out, as a stairs landing is from a step-free route), else the nearest node on its floor.
 */
function attachNode(
  floor: FloorplanFloor,
  loc: FloorplanLocation,
  vertices: Map<string, Vertex>,
): Vertex | null {
  if (loc.nodeId && floor.nodes?.some((n) => n.id === loc.nodeId)) {
    return vertices.get(keyOf(floor.id, loc.nodeId)) ?? null;
  }
  let best: Vertex | null = null;
  let bestDist = Infinity;
  for (const v of vertices.values()) {
    if (v.floor.id !== floor.id) continue;
    const d = dist(loc.x, loc.y, v.node.x, v.node.y);
    if (d < bestDist) {
      bestDist = d;
      best = v;
    }
  }
  return best;
}

function dijkstra(
  graph: Graph,
  startKey: string,
  endKey: string,
): { keys: string[]; edges: (GraphEdge | null)[] } | null {
  const { vertices, adj } = graph;
  const distances = new Map<string, number>();
  const prev = new Map<string, { key: string; edge: GraphEdge }>();
  const unvisited = new Set<string>(vertices.keys());

  for (const k of unvisited) distances.set(k, Infinity);
  distances.set(startKey, 0);

  while (unvisited.size > 0) {
    let current: string | null = null;
    let minD = Infinity;
    for (const k of unvisited) {
      const d = distances.get(k)!;
      if (d < minD) {
        minD = d;
        current = k;
      }
    }
    if (current === null || minD === Infinity) break;
    if (current === endKey) break;
    unvisited.delete(current);

    for (const edge of adj.get(current) ?? []) {
      if (!unvisited.has(edge.toKey)) continue;
      const alt = minD + edge.cost;
      if (alt < (distances.get(edge.toKey) ?? Infinity)) {
        distances.set(edge.toKey, alt);
        prev.set(edge.toKey, { key: current, edge });
      }
    }
  }

  if (startKey !== endKey && !prev.has(endKey)) return null;

  const keys: string[] = [];
  const edges: (GraphEdge | null)[] = [];
  let cur: string | undefined = endKey;
  while (cur !== undefined) {
    keys.push(cur);
    const p = prev.get(cur);
    edges.push(p ? p.edge : null);
    cur = p?.key;
  }
  keys.reverse();
  edges.reverse();
  return { keys, edges };
}

function turnInstruction(a: Waypoint, b: Waypoint, c: Waypoint): 'left' | 'right' | null {
  const dx1 = b.x - a.x;
  const dy1 = b.y - a.y;
  const dx2 = c.x - b.x;
  const dy2 = c.y - b.y;
  const len1 = Math.hypot(dx1, dy1);
  const len2 = Math.hypot(dx2, dy2);
  if (len1 < 8 || len2 < 8) return null;
  const cos = Math.max(-1, Math.min(1, (dx1 * dx2 + dy1 * dy2) / (len1 * len2)));
  const angle = (Math.acos(cos) * 180) / Math.PI;
  if (angle < 35) return null;
  const cross = dx1 * dy2 - dy1 * dx2;
  if (Math.abs(cross) < 1e-3) return null;
  return cross > 0 ? 'right' : 'left';
}

function verticalVerb(fromFloor: FloorplanFloor, toFloor: FloorplanFloor): string {
  if (
    fromFloor.level !== undefined &&
    toFloor.level !== undefined &&
    fromFloor.level !== toFloor.level
  ) {
    return toFloor.level > fromFloor.level ? 'up ' : 'down ';
  }
  return '';
}

/** Merges points closer than half a unit (a location on its own node). */
function dedupe(points: Waypoint[]): Waypoint[] {
  const out: Waypoint[] = [];
  for (const p of points) {
    const last = out[out.length - 1];
    if (last && Math.hypot(last.x - p.x, last.y - p.y) <= 0.5) {
      out[out.length - 1] = { ...last, ...p, label: p.label ?? last.label };
    } else {
      out.push({ ...p });
    }
  }
  return out;
}

/**
 * Turns floor visits into lines and written steps: on every floor, a "Head … toward …" step
 * for the first walking leg and a "Turn …" step at each corner, then the transition or the
 * arrival. So every walking leg has an instruction.
 */
function writeVisits(
  visits: Visit[],
  from: Located,
  to: Located,
  pen: Pen,
  steps: StepDraft[],
): void {
  steps.push({
    floorId: from.floor.id,
    floorLabel: from.floor.label,
    kind: 'start',
    instruction: `Start at ${from.location.name} (${from.floor.label})`,
    x: from.location.x,
    y: from.location.y,
    locationId: from.location.id || undefined,
  });

  visits.forEach((visit, k) => {
    const { floor } = visit;
    const pts = dedupe(visit.points);
    for (const p of pts) pen.lineTo(floor.id, [p.x, p.y]);
    const target = visit.exit ? visit.exit.label : to.location.name;

    if (pts.length > 1) {
      const turns: { at: Waypoint; dir: 'left' | 'right'; toward: string }[] = [];
      for (let j = 1; j < pts.length - 1; j++) {
        const dir = turnInstruction(pts[j - 1]!, pts[j]!, pts[j + 1]!);
        if (dir) {
          turns.push({ at: pts[j]!, dir, toward: pts[j]!.along ?? pts[j + 1]!.label ?? target });
        }
      }
      const compass =
        floor.northAngle === null
          ? ''
          : compassDirection(pts[0]!.x, pts[0]!.y, pts[1]!.x, pts[1]!.y, floor.northAngle ?? 0);
      const toward = (turns[0] && turns[0].at.label) || pts[0]!.along || target;
      steps.push({
        floorId: floor.id,
        floorLabel: floor.label,
        kind: 'walk',
        instruction: compass ? `Head ${compass} toward ${toward}` : `Head toward ${toward}`,
        x: pts[0]!.x,
        y: pts[0]!.y,
      });
      for (const t of turns) {
        steps.push({
          floorId: floor.id,
          floorLabel: floor.label,
          kind: 'turn',
          instruction: `Turn ${t.dir} toward ${t.toward}`,
          x: t.at.x,
          y: t.at.y,
        });
      }
    }

    const end = pts[pts.length - 1]!;
    if (visit.exit) {
      steps.push({
        floorId: floor.id,
        floorLabel: floor.label,
        kind: 'transition',
        instruction: `Take ${visit.exit.label} ${verticalVerb(floor, visit.exit.to)}to ${visit.exit.to.label}`,
        x: end.x,
        y: end.y,
        toFloorId: visit.exit.to.id,
        transitionKind: visit.exit.kind,
      });
    } else if (k === visits.length - 1) {
      const roomDetail = to.location.roomNumber ? ` (Room ${to.location.roomNumber})` : '';
      steps.push({
        floorId: to.floor.id,
        floorLabel: to.floor.label,
        kind: 'arrive',
        instruction: `Arrive at ${to.location.name}${roomDetail}`,
        x: to.location.x,
        y: to.location.y,
        locationId: to.location.id || undefined,
      });
    }
  });
}

/**
 * Without a corridor graph on an endpoint's floor: guidance from pin to pin (the line is drawn
 * dashed). A step-free route between floors needs an elevator or ramp pin marked
 * `accessible: true` on both floors (nothing else shows that they connect); otherwise `null`.
 */
function pinVisits(from: Located, to: Located, accessibleOnly: boolean): Visit[] | null {
  const start: Waypoint = { x: from.location.x, y: from.location.y };
  const end: Waypoint = { x: to.location.x, y: to.location.y };
  if (from.floor.id === to.floor.id) {
    return [{ floor: from.floor, points: [start, end] }];
  }
  const isConnector = (l: FloorplanLocation) =>
    accessibleOnly
      ? (l.kind === 'elevator' || l.kind === 'ramp') && l.accessible === true
      : l.kind === 'elevator' || l.kind === 'stairs' || l.kind === 'ramp';
  const nearest = (list: FloorplanLocation[], x: number, y: number) =>
    [...list].sort((a, b) => dist(x, y, a.x, a.y) - dist(x, y, b.x, b.y))[0];

  const fromConn = nearest(
    from.floor.locations.filter(isConnector),
    from.location.x,
    from.location.y,
  );
  // The same kind of connector on the other floor, the same one by name if it is there. A
  // step-free route needs that name match: nothing else shows two lift pins are one lift.
  const others = to.floor.locations.filter(
    (l) => isConnector(l) && (!fromConn || l.kind === fromConn.kind),
  );
  const sameName = fromConn && others.find((l) => l.name === fromConn.name);
  const toConn =
    sameName ?? (fromConn && !accessibleOnly ? nearest(others, fromConn.x, fromConn.y) : undefined);
  if (accessibleOnly && (!fromConn || !toConn)) return null;

  const kind = fromConn?.kind;
  return [
    {
      floor: from.floor,
      points: fromConn ? [start, { x: fromConn.x, y: fromConn.y }] : [start],
      exit: {
        label: fromConn?.name ?? 'the stairs or elevator',
        kind: kind === 'elevator' || kind === 'stairs' || kind === 'ramp' ? kind : 'passage',
        to: to.floor,
      },
    },
    { floor: to.floor, points: toConn ? [{ x: toConn.x, y: toConn.y }, end] : [end] },
  ];
}

/** The floor visits of the shortest graph path, or `null` when there is none. */
function graphVisits(graph: Graph, from: Located, to: Located): Visit[] | null {
  const startV = attachNode(from.floor, from.location, graph.vertices);
  const endV = attachNode(to.floor, to.location, graph.vertices);
  if (!startV || !endV) return null;
  const path = dijkstra(graph, startV.key, endV.key);
  if (!path) return null;

  const visits: Visit[] = [];
  let cur: Visit = { floor: from.floor, points: [{ x: from.location.x, y: from.location.y }] };
  path.keys.forEach((key, i) => {
    const v = graph.vertices.get(key)!;
    const edge = path.edges[i];
    if (edge?.connection && v.floor.id !== cur.floor.id) {
      cur.exit = { label: edge.connection.label, kind: edge.connection.kind, to: v.floor };
      visits.push(cur);
      cur = { floor: v.floor, points: [] };
    } else if (edge?.label) {
      const last = cur.points[cur.points.length - 1];
      if (last) last.along = edge.label;
    }
    cur.points.push({ x: v.node.x, y: v.node.y, label: v.node.label });
  });
  cur.points.push({ x: to.location.x, y: to.location.y });
  visits.push(cur);
  return visits;
}

/**
 * The visits between two placed points, by the corridor graph when both floors have one, else
 * from pin to pin. `null` when no route meets the constraints.
 */
function routeVisits(
  data: FloorplanData,
  graph: Graph | null,
  from: Located,
  to: Located,
  accessibleOnly: boolean,
): { visits: Visit[]; usedFallback: boolean } | null {
  if (accessibleOnly && (!isStepFree(from.location) || !isStepFree(to.location))) return null;
  // Pin guidance only when an endpoint's floor has no corridor nodes at all. A floor with nodes
  // but no usable one (all stairs, say, on a step-free route) has no route, not a guess.
  if (!graph || !hasNodes(from.floor) || !hasNodes(to.floor)) {
    const visits = pinVisits(from, to, accessibleOnly);
    return visits ? { visits, usedFallback: true } : null;
  }
  const visits = graphVisits(graph, from, to);
  return visits ? { visits, usedFallback: false } : null;
}

const numbered = (steps: StepDraft[]): FloorplanRouteStep[] =>
  steps.map((s, i) => ({ ...s, index: i + 1 }));

/**
 * Computes a single-floor or multi-floor wayfinding route between two locations.
 * When `accessibleOnly` is `true`, the route is step-free: no stairs (even ones marked
 * accessible), nothing marked `accessible: false`, and between floors without a corridor graph
 * only elevator or ramp pins marked `accessible: true`. Returns `null` if no route meets that.
 */
export function computeFloorplanRoute(
  data: FloorplanData,
  fromId: string,
  toId: string,
  options?: { accessibleOnly?: boolean },
): FloorplanComputedRoute | null {
  const accessibleOnly = Boolean(options?.accessibleOnly);
  const from = findLocation(data, fromId);
  const to = findLocation(data, toId);
  if (!from || !to) return null;
  const graph = hasGraph(data) ? buildGraph(data, accessibleOnly) : null;
  const routed = routeVisits(data, graph, from, to, accessibleOnly);
  if (!routed) return null;

  const pen = new Pen();
  const steps: StepDraft[] = [];
  writeVisits(routed.visits, from, to, pen, steps);
  return {
    title: `${from.location.name} to ${to.location.name}`,
    fromId: from.location.id,
    toId: to.location.id,
    accessible: accessibleOnly,
    ...(routed.usedFallback ? { usedFallback: true } : {}),
    floors: pen.result,
    steps: numbered(steps),
  };
}

/**
 * Resolves a curated multi-stop tour into a renderable route: numbered stops, each leg routed
 * like directions (step-free when `options.accessibleOnly` or the tour's own `accessible` is
 * true; a tour without `accessible` is not step-free). A leg that cannot be routed draws no
 * line: a `note` step says so, and the route is `incomplete`.
 */
export function resolvePresetRoute(
  data: FloorplanData,
  presetId: string,
  options?: { accessibleOnly?: boolean },
): FloorplanComputedRoute | null {
  const preset = data.routes?.find((r) => r.id === presetId);
  if (!preset?.stops?.length) return null;
  const accessibleOnly = Boolean(options?.accessibleOnly) || preset.accessible === true;

  const floorMap = new Map(data.floors.map((f) => [f.id, f]));
  const stops: (Located & { title: string; instruction: string })[] = [];
  for (const stop of preset.stops) {
    const floor = floorMap.get(stop.floorId);
    if (!floor) continue;
    const loc = stop.locationId ? floor.locations.find((l) => l.id === stop.locationId) : undefined;
    const x = stop.x ?? loc?.x;
    const y = stop.y ?? loc?.y;
    if (x === undefined || y === undefined) continue;
    stops.push({
      floor,
      // A stop placed by coordinates is routed as an unnamed step-free spot.
      location: loc ? { ...loc, x, y } : { id: '', name: stop.title, kind: 'space', x, y },
      title: stop.title,
      instruction: stop.instruction,
    });
  }
  if (!stops.length) return null;

  const graph = hasGraph(data) ? buildGraph(data, accessibleOnly) : null;
  const pen = new Pen();
  const steps: StepDraft[] = [];
  let usedFallback = false;
  let incomplete = false;

  stops.forEach((curr, i) => {
    if (i === 0) {
      pen.lineTo(curr.floor.id, [curr.location.x, curr.location.y]);
    } else {
      const prev = stops[i - 1]!;
      const routed = routeVisits(data, graph, prev, curr, accessibleOnly);
      if (routed) {
        usedFallback ||= routed.usedFallback;
        const legSteps: StepDraft[] = [];
        writeVisits(routed.visits, prev, curr, pen, legSteps);
        // The walking steps between the stops (the leg's own start and arrival are the stops).
        steps.push(...legSteps.filter((s) => s.kind !== 'start' && s.kind !== 'arrive'));
      } else {
        incomplete = true;
        pen.lift();
        steps.push({
          floorId: curr.floor.id,
          floorLabel: curr.floor.label,
          kind: 'note',
          instruction: accessibleOnly
            ? `No step-free route from ${prev.title} to ${curr.title} is mapped. Ask at a service desk.`
            : `No route from ${prev.title} to ${curr.title} is mapped.`,
          x: curr.location.x,
          y: curr.location.y,
        });
        pen.lineTo(curr.floor.id, [curr.location.x, curr.location.y]);
      }
    }
    steps.push({
      floorId: curr.floor.id,
      floorLabel: curr.floor.label,
      kind: 'stop',
      stop: i + 1,
      instruction: `${curr.title}: ${curr.instruction}`,
      x: curr.location.x,
      y: curr.location.y,
      locationId: curr.location.id || undefined,
    });
  });

  return {
    id: preset.id,
    title: preset.label,
    accessible: accessibleOnly,
    ...(usedFallback ? { usedFallback: true } : {}),
    ...(incomplete ? { incomplete: true } : {}),
    floors: pen.result,
    steps: numbered(steps),
  };
}
