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

const keyOf = (floorId: string, nodeId: string) => `${floorId}::${nodeId}`;
const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(bx - ax, by - ay);

function findLocation(data: FloorplanData, id: string): Located | null {
  for (const floor of data.floors) {
    const location = floor.locations.find((l) => l.id === id);
    if (location) return { floor, location };
  }
  return null;
}

function isNodeAccessible(node: FloorplanNode): boolean {
  if (node.accessible === false) return false;
  if (node.accessible === undefined && node.kind === 'stairs') return false;
  return true;
}

function isConnectionAccessible(conn: FloorplanConnection): boolean {
  if (conn.accessible === false) return false;
  if (conn.accessible === undefined && conn.kind === 'stairs') return false;
  return true;
}

function isLocationAccessible(loc: FloorplanLocation): boolean {
  if (loc.accessible === false) return false;
  if (loc.accessible === undefined && loc.kind === 'stairs') return false;
  return true;
}

function hasGraph(data: FloorplanData): boolean {
  return data.floors.some((f) => (f.nodes?.length ?? 0) > 0 && (f.edges?.length ?? 0) > 0);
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
  const idx = Math.round(northBearing / 45) % 8;
  return dirs[idx] ?? 'north';
}

function appendFloorPoint(
  floorPaths: Map<string, [number, number][]>,
  floorId: string,
  pt: [number, number],
): void {
  let arr = floorPaths.get(floorId);
  if (!arr) {
    arr = [];
    floorPaths.set(floorId, arr);
  }
  const last = arr[arr.length - 1];
  if (!last || Math.hypot(last[0] - pt[0], last[1] - pt[1]) > 0.5) {
    arr.push(pt);
  }
}

function buildGraph(data: FloorplanData, accessibleOnly: boolean) {
  const vertices = new Map<string, Vertex>();
  const adj = new Map<string, GraphEdge[]>();

  for (const floor of data.floors) {
    for (const node of floor.nodes ?? []) {
      if (accessibleOnly && !isNodeAccessible(node)) continue;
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
    if (accessibleOnly && !isConnectionAccessible(conn)) continue;
    const aKey = keyOf(conn.fromFloor, conn.fromNode);
    const bKey = keyOf(conn.toFloor, conn.toNode);
    if (!vertices.has(aKey) || !vertices.has(bKey)) continue;
    const cost = conn.cost ?? 120;
    adj.get(aKey)!.push({ toKey: bKey, cost, label: conn.label, connection: conn });
    adj.get(bKey)!.push({ toKey: aKey, cost, label: conn.label, connection: conn });
  }

  return { vertices, adj };
}

function resolveStartNode(
  floor: FloorplanFloor,
  x: number,
  y: number,
  nodeId: string | undefined,
  vertices: Map<string, Vertex>,
): Vertex | null {
  if (nodeId) {
    const exact = vertices.get(keyOf(floor.id, nodeId));
    if (exact) return exact;
  }
  let best: Vertex | null = null;
  let bestDist = Infinity;
  for (const v of vertices.values()) {
    if (v.floor.id !== floor.id) continue;
    const d = dist(x, y, v.node.x, v.node.y);
    if (d < bestDist) {
      bestDist = d;
      best = v;
    }
  }
  return best;
}

function dijkstra(
  vertices: Map<string, Vertex>,
  adj: Map<string, GraphEdge[]>,
  startKey: string,
  endKey: string,
): { keys: string[]; edges: (GraphEdge | null)[] } | null {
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

function turnInstruction(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
): 'left' | 'right' | null {
  const dx1 = bx - ax;
  const dy1 = by - ay;
  const dx2 = cx - bx;
  const dy2 = cy - by;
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

function fallbackRoute(
  data: FloorplanData,
  from: Located,
  to: Located,
  accessibleOnly: boolean,
): FloorplanComputedRoute | null {
  if (
    accessibleOnly &&
    (!isLocationAccessible(from.location) || !isLocationAccessible(to.location))
  ) {
    return null;
  }
  const steps: FloorplanRouteStep[] = [];
  const floorPaths = new Map<string, [number, number][]>();

  steps.push({
    index: 1,
    floorId: from.floor.id,
    floorLabel: from.floor.label,
    kind: 'start',
    instruction: `Start at ${from.location.name} (${from.floor.label})`,
    x: from.location.x,
    y: from.location.y,
    locationId: from.location.id,
  });

  if (from.floor.id === to.floor.id) {
    appendFloorPoint(floorPaths, from.floor.id, [from.location.x, from.location.y]);
    appendFloorPoint(floorPaths, from.floor.id, [to.location.x, to.location.y]);
    const dir =
      from.floor.northAngle === null
        ? ''
        : compassDirection(
            from.location.x,
            from.location.y,
            to.location.x,
            to.location.y,
            from.floor.northAngle ?? 0,
          );
    if (from.location.id !== to.location.id) {
      steps.push({
        index: steps.length + 1,
        floorId: from.floor.id,
        floorLabel: from.floor.label,
        kind: 'walk',
        instruction: dir
          ? `Head ${dir} toward ${to.location.name}`
          : `Head toward ${to.location.name}`,
        x: to.location.x,
        y: to.location.y,
        locationId: to.location.id,
      });
    }
  } else {
    const connectorFilter = (l: FloorplanLocation) =>
      accessibleOnly
        ? l.kind === 'elevator' || l.kind === 'ramp'
        : l.kind === 'elevator' || l.kind === 'stairs' || l.kind === 'ramp';
    const fromConnectors = from.floor.locations.filter(connectorFilter);
    const toConnectors = to.floor.locations.filter(connectorFilter);
    if (accessibleOnly && (!fromConnectors.length || !toConnectors.length)) {
      return null;
    }

    const fromConn =
      fromConnectors.sort(
        (a, b) =>
          dist(from.location.x, from.location.y, a.x, a.y) -
          dist(from.location.x, from.location.y, b.x, b.y),
      )[0] ?? null;
    const toConn =
      toConnectors.sort(
        (a, b) =>
          dist(to.location.x, to.location.y, a.x, a.y) -
          dist(to.location.x, to.location.y, b.x, b.y),
      )[0] ?? null;

    if (fromConn) {
      appendFloorPoint(floorPaths, from.floor.id, [from.location.x, from.location.y]);
      appendFloorPoint(floorPaths, from.floor.id, [fromConn.x, fromConn.y]);
      steps.push({
        index: steps.length + 1,
        floorId: from.floor.id,
        floorLabel: from.floor.label,
        kind: 'transition',
        instruction: `Take ${fromConn.name} ${verticalVerb(from.floor, to.floor)}to ${to.floor.label}`,
        x: fromConn.x,
        y: fromConn.y,
        toFloorId: to.floor.id,
        transitionKind:
          fromConn.kind === 'elevator' || fromConn.kind === 'stairs' || fromConn.kind === 'ramp'
            ? fromConn.kind
            : 'passage',
        locationId: fromConn.id,
      });
    } else {
      appendFloorPoint(floorPaths, from.floor.id, [from.location.x, from.location.y]);
      steps.push({
        index: steps.length + 1,
        floorId: from.floor.id,
        floorLabel: from.floor.label,
        kind: 'transition',
        instruction: `Go ${verticalVerb(from.floor, to.floor)}to ${to.floor.label}`,
        x: from.location.x,
        y: from.location.y,
        toFloorId: to.floor.id,
        transitionKind: 'passage',
      });
    }

    if (toConn) {
      appendFloorPoint(floorPaths, to.floor.id, [toConn.x, toConn.y]);
      appendFloorPoint(floorPaths, to.floor.id, [to.location.x, to.location.y]);
    } else {
      appendFloorPoint(floorPaths, to.floor.id, [to.location.x, to.location.y]);
    }
  }

  const roomDetail = to.location.roomNumber ? ` (Room ${to.location.roomNumber})` : '';
  steps.push({
    index: steps.length + 1,
    floorId: to.floor.id,
    floorLabel: to.floor.label,
    kind: 'arrive',
    instruction: `Arrive at ${to.location.name}${roomDetail}`,
    x: to.location.x,
    y: to.location.y,
    locationId: to.location.id,
  });

  const floors: FloorplanFloorPath[] = [...floorPaths.entries()].map(([floorId, points]) => ({
    floorId,
    points,
  }));

  return {
    title: `${from.location.name} to ${to.location.name}`,
    fromId: from.location.id,
    toId: to.location.id,
    accessible: accessibleOnly,
    usedFallback: true,
    floors,
    steps,
  };
}

/**
 * Computes a single-floor or multi-floor wayfinding route between two locations.
 * When `accessibleOnly` is `true`, stairs and non-accessible edges/nodes are excluded;
 * returns `null` if no valid path exists under those constraints.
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

  if (
    accessibleOnly &&
    (!isLocationAccessible(from.location) || !isLocationAccessible(to.location))
  ) {
    return null;
  }

  if (!hasGraph(data)) {
    return fallbackRoute(data, from, to, accessibleOnly);
  }

  const { vertices, adj } = buildGraph(data, accessibleOnly);
  const startV = resolveStartNode(
    from.floor,
    from.location.x,
    from.location.y,
    from.location.nodeId,
    vertices,
  );
  const endV = resolveStartNode(
    to.floor,
    to.location.x,
    to.location.y,
    to.location.nodeId,
    vertices,
  );
  if (!startV || !endV) return null;

  const path = dijkstra(vertices, adj, startV.key, endV.key);
  if (!path) return null;

  const floorPaths = new Map<string, [number, number][]>();
  appendFloorPoint(floorPaths, from.floor.id, [from.location.x, from.location.y]);
  for (const k of path.keys) {
    const v = vertices.get(k)!;
    appendFloorPoint(floorPaths, v.floor.id, [v.node.x, v.node.y]);
  }
  appendFloorPoint(floorPaths, to.floor.id, [to.location.x, to.location.y]);

  const steps: FloorplanRouteStep[] = [
    {
      index: 1,
      floorId: from.floor.id,
      floorLabel: from.floor.label,
      kind: 'start',
      instruction: `Start at ${from.location.name} (${from.floor.label})`,
      x: from.location.x,
      y: from.location.y,
      locationId: from.location.id,
    },
  ];

  // Track same-floor walk segments and turns cleanly without spamming every node.
  let walkedSegment = false;
  for (let i = 1; i < path.keys.length; i++) {
    const prevV = vertices.get(path.keys[i - 1]!)!;
    const currV = vertices.get(path.keys[i]!)!;
    const edge = path.edges[i];

    if (edge?.connection && prevV.floor.id !== currV.floor.id) {
      const conn = edge.connection;
      steps.push({
        index: steps.length + 1,
        floorId: prevV.floor.id,
        floorLabel: prevV.floor.label,
        kind: 'transition',
        instruction: `Take ${conn.label} ${verticalVerb(prevV.floor, currV.floor)}to ${currV.floor.label}`,
        x: prevV.node.x,
        y: prevV.node.y,
        toFloorId: currV.floor.id,
        transitionKind: conn.kind,
      });
      walkedSegment = false;
      continue;
    }

    const nextV = i + 1 < path.keys.length ? vertices.get(path.keys[i + 1]!)! : null;
    const nextEdge = i + 1 < path.keys.length ? path.edges[i + 1] : null;
    if (nextV && (!nextEdge?.connection || nextV.floor.id === currV.floor.id)) {
      const turn = turnInstruction(
        prevV.node.x,
        prevV.node.y,
        currV.node.x,
        currV.node.y,
        nextV.node.x,
        nextV.node.y,
      );
      if (turn) {
        const along = nextEdge?.label ?? currV.node.label;
        steps.push({
          index: steps.length + 1,
          floorId: currV.floor.id,
          floorLabel: currV.floor.label,
          kind: 'turn',
          instruction: along
            ? `Turn ${turn} toward ${along}`
            : `Turn ${turn} toward ${to.location.name}`,
          x: currV.node.x,
          y: currV.node.y,
        });
        walkedSegment = true;
        continue;
      }
    }

    if (!walkedSegment && currV.node.label && i < path.keys.length - 1) {
      steps.push({
        index: steps.length + 1,
        floorId: currV.floor.id,
        floorLabel: currV.floor.label,
        kind: 'walk',
        instruction: `Head toward ${currV.node.label}`,
        x: currV.node.x,
        y: currV.node.y,
      });
      walkedSegment = true;
    }
  }

  const roomDetail = to.location.roomNumber ? ` (Room ${to.location.roomNumber})` : '';
  steps.push({
    index: steps.length + 1,
    floorId: to.floor.id,
    floorLabel: to.floor.label,
    kind: 'arrive',
    instruction: `Arrive at ${to.location.name}${roomDetail}`,
    x: to.location.x,
    y: to.location.y,
    locationId: to.location.id,
  });

  const floors: FloorplanFloorPath[] = [...floorPaths.entries()].map(([floorId, points]) => ({
    floorId,
    points,
  }));

  return {
    title: `${from.location.name} to ${to.location.name}`,
    fromId: from.location.id,
    toId: to.location.id,
    accessible: accessibleOnly,
    floors,
    steps,
  };
}

/**
 * Resolves a curated multi-stop tour or preset route into a renderable route with
 * numbered stops and corridor-following segments when a graph is present.
 */
export function resolvePresetRoute(
  data: FloorplanData,
  presetId: string,
): FloorplanComputedRoute | null {
  const preset = data.routes?.find((r) => r.id === presetId);
  if (!preset || !preset.stops.length) return null;

  const floorMap = new Map(data.floors.map((f) => [f.id, f]));
  const floorPaths = new Map<string, [number, number][]>();
  const steps: FloorplanRouteStep[] = [];

  const resolvedStops: {
    floor: FloorplanFloor;
    x: number;
    y: number;
    locationId?: string;
    title: string;
    instruction: string;
  }[] = [];

  for (const stop of preset.stops) {
    const floor = floorMap.get(stop.floorId);
    if (!floor) continue;
    const loc = stop.locationId ? floor.locations.find((l) => l.id === stop.locationId) : undefined;
    const x = stop.x ?? loc?.x;
    const y = stop.y ?? loc?.y;
    if (x === undefined || y === undefined) continue;
    resolvedStops.push({
      floor,
      x,
      y,
      locationId: loc?.id ?? stop.locationId,
      title: stop.title,
      instruction: stop.instruction,
    });
  }

  if (!resolvedStops.length) return null;

  const graphExists = hasGraph(data);
  const graph = graphExists ? buildGraph(data, Boolean(preset.accessible)) : null;

  for (let i = 0; i < resolvedStops.length; i++) {
    const curr = resolvedStops[i]!;
    if (i > 0) {
      const prev = resolvedStops[i - 1]!;
      let connectedViaGraph = false;
      if (graph && prev.locationId && curr.locationId) {
        const sub = computeFloorplanRoute(data, prev.locationId, curr.locationId, {
          accessibleOnly: preset.accessible,
        });
        if (sub) {
          for (const fp of sub.floors) {
            for (const pt of fp.points) appendFloorPoint(floorPaths, fp.floorId, pt);
          }
          connectedViaGraph = true;
        }
      }
      if (!connectedViaGraph) {
        if (prev.floor.id === curr.floor.id) {
          appendFloorPoint(floorPaths, prev.floor.id, [prev.x, prev.y]);
          appendFloorPoint(floorPaths, curr.floor.id, [curr.x, curr.y]);
        } else {
          appendFloorPoint(floorPaths, prev.floor.id, [prev.x, prev.y]);
          appendFloorPoint(floorPaths, curr.floor.id, [curr.x, curr.y]);
        }
      }
    } else {
      appendFloorPoint(floorPaths, curr.floor.id, [curr.x, curr.y]);
    }

    steps.push({
      index: i + 1,
      floorId: curr.floor.id,
      floorLabel: curr.floor.label,
      kind: 'stop',
      instruction: `${curr.title}: ${curr.instruction}`,
      x: curr.x,
      y: curr.y,
      locationId: curr.locationId,
    });
  }

  return {
    id: preset.id,
    title: preset.label,
    accessible: preset.accessible ?? true,
    floors: [...floorPaths.entries()].map(([floorId, points]) => ({ floorId, points })),
    steps,
  };
}
