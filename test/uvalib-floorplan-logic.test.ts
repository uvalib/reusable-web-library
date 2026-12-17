// Review fixes for <uvalib-floorplan>'s pure helpers: step-free routing, tours, route output and
// call-number ranges. Each case failed before its fix.
import { expect } from '@open-wc/testing';
import {
  type FloorplanData,
  type FloorplanComputedRoute,
} from '../src/components/uvalib-floorplan/UvalibFloorplan.js';
import {
  findCallNumberLocations,
  isCallNumberQuery,
  matchCallNumberRange,
} from '../src/components/uvalib-floorplan/call-number.js';
import {
  computeFloorplanRoute,
  resolvePresetRoute,
} from '../src/components/uvalib-floorplan/routing.js';

/** Two floors with a corridor graph: elevator (step-free) and stairs (faster). */
const graphData = (): FloorplanData => ({
  floors: [
    {
      id: 'first',
      label: 'First Floor',
      level: 1,
      locations: [
        { id: 'entry', name: 'Entrance', kind: 'entrance', x: 500, y: 520, nodeId: 'n1-entry' },
        { id: 'printer', name: 'Printer', kind: 'resource', x: 760, y: 220, nodeId: 'n1-east' },
        // Reached only by a few steps up (the edge is not step-free).
        { id: 'mezz', name: 'Mezzanine', kind: 'space', x: 300, y: 100, nodeId: 'n1-mezz' },
        // Assigned to a node that is not step-free.
        {
          id: 'landing',
          name: 'Landing seats',
          kind: 'space',
          x: 590,
          y: 330,
          nodeId: 'n1-stairs',
        },
      ],
      nodes: [
        { id: 'n1-entry', x: 500, y: 480 },
        { id: 'n1-center', x: 500, y: 300 },
        { id: 'n1-east', x: 760, y: 300 },
        { id: 'n1-mezz', x: 300, y: 120 },
        { id: 'n1-elev', x: 420, y: 340, kind: 'elevator' },
        { id: 'n1-stairs', x: 580, y: 340, kind: 'stairs', accessible: false },
      ],
      edges: [
        { from: 'n1-entry', to: 'n1-center' },
        { from: 'n1-center', to: 'n1-east' },
        { from: 'n1-center', to: 'n1-mezz', accessible: false },
        { from: 'n1-center', to: 'n1-elev' },
        { from: 'n1-center', to: 'n1-stairs', accessible: false },
      ],
    },
    {
      id: 'second',
      label: 'Second Floor',
      level: 2,
      locations: [
        { id: 'room', name: 'Room 214', kind: 'room', x: 780, y: 220, nodeId: 'n2-east' },
      ],
      nodes: [
        { id: 'n2-center', x: 500, y: 300 },
        { id: 'n2-east', x: 780, y: 300 },
        { id: 'n2-elev', x: 420, y: 340, kind: 'elevator' },
        { id: 'n2-stairs', x: 580, y: 340, kind: 'stairs' },
      ],
      edges: [
        { from: 'n2-center', to: 'n2-east' },
        { from: 'n2-center', to: 'n2-elev' },
        { from: 'n2-center', to: 'n2-stairs' },
      ],
    },
  ],
  connections: [
    {
      fromFloor: 'first',
      fromNode: 'n1-elev',
      toFloor: 'second',
      toNode: 'n2-elev',
      kind: 'elevator',
      label: 'Central Elevator',
      cost: 200,
    },
    {
      fromFloor: 'first',
      fromNode: 'n1-stairs',
      toFloor: 'second',
      toNode: 'n2-stairs',
      kind: 'stairs',
      label: 'Central Stairs',
      cost: 50,
    },
  ],
  routes: [
    {
      id: 'tour',
      label: 'Tour',
      stops: [
        { floorId: 'first', locationId: 'entry', title: 'One', instruction: 'Start here.' },
        { floorId: 'second', locationId: 'room', title: 'Two', instruction: 'Upstairs.' },
      ],
    },
    {
      id: 'mezz-tour',
      label: 'Mezzanine tour',
      accessible: true,
      stops: [
        { floorId: 'first', locationId: 'entry', title: 'One', instruction: 'Start here.' },
        { floorId: 'first', locationId: 'mezz', title: 'Two', instruction: 'The mezzanine.' },
        { floorId: 'first', locationId: 'printer', title: 'Three', instruction: 'Print.' },
      ],
    },
  ],
});

/** No corridor graph: connectors are pins only. */
const pinData = (elevator: { accessible?: boolean }): FloorplanData => ({
  floors: [
    {
      id: 'a',
      label: 'Floor A',
      level: 1,
      locations: [
        { id: 'start', name: 'Start', kind: 'entrance', x: 100, y: 100 },
        { id: 'a-elev', name: 'Elevator', kind: 'elevator', x: 500, y: 300, ...elevator },
        { id: 'a-stairs', name: 'Stairs', kind: 'stairs', x: 120, y: 120 },
      ],
    },
    {
      id: 'b',
      label: 'Floor B',
      level: 2,
      locations: [
        { id: 'end', name: 'End', kind: 'room', x: 900, y: 500 },
        { id: 'b-elev', name: 'Elevator', kind: 'elevator', x: 500, y: 300, ...elevator },
        { id: 'b-stairs', name: 'Stairs', kind: 'stairs', x: 880, y: 480 },
      ],
    },
  ],
});

const usesStairs = (r: FloorplanComputedRoute | null) =>
  Boolean(r?.steps.some((s) => s.transitionKind === 'stairs' || /stairs/i.test(s.instruction)));

const hasPoint = (r: FloorplanComputedRoute, x: number, y: number) =>
  r.floors.some((fp) => fp.points.some(([px, py]) => px === x && py === y));

describe('uvalib-floorplan routing: step-free', () => {
  it('never uses a connector pin that is not verified step-free (no corridor graph)', () => {
    expect(
      computeFloorplanRoute(pinData({ accessible: false }), 'start', 'end', {
        accessibleOnly: true,
      }),
    ).to.equal(null);
    // Unverified: nothing says these elevator pins connect step-free.
    expect(computeFloorplanRoute(pinData({}), 'start', 'end', { accessibleOnly: true })).to.equal(
      null,
    );
    const ok = computeFloorplanRoute(pinData({ accessible: true }), 'start', 'end', {
      accessibleOnly: true,
    });
    expect(ok).to.not.equal(null);
    expect(ok!.steps.some((s) => s.transitionKind === 'elevator')).to.equal(true);
    expect(usesStairs(ok)).to.equal(false);
  });

  it('does not swap an inaccessible assigned node for the nearest step-free one', () => {
    expect(
      computeFloorplanRoute(graphData(), 'entry', 'landing', { accessibleOnly: true }),
    ).to.equal(null);
  });

  it('excludes stairs even when they are marked accessible', () => {
    const data = graphData();
    data.connections![1]!.accessible = true;
    data.floors[0]!.nodes![5]!.accessible = true;
    data.floors[0]!.edges![4]!.accessible = true;
    data.floors[1]!.nodes![3]!.accessible = true;
    expect(usesStairs(computeFloorplanRoute(data, 'entry', 'room')), 'stairs are faster').to.equal(
      true,
    );
    const r = computeFloorplanRoute(data, 'entry', 'room', { accessibleOnly: true });
    expect(r).to.not.equal(null);
    expect(usesStairs(r)).to.equal(false);
  });

  it('falls back to pin guidance only when an endpoint floor has no usable node', () => {
    const data = graphData();
    data.floors.push({
      id: 'third',
      label: 'Third Floor',
      level: 3,
      locations: [
        { id: 'attic', name: 'Attic', kind: 'room', x: 200, y: 200 },
        { id: 't-stairs', name: 'Stairs', kind: 'stairs', x: 580, y: 340 },
      ],
    });
    data.floors[1]!.locations.push({
      id: 's-stairs',
      name: 'Stairs',
      kind: 'stairs',
      x: 580,
      y: 340,
    });
    const r = computeFloorplanRoute(data, 'room', 'attic');
    expect(r, 'a floor without nodes gets pin guidance').to.not.equal(null);
    expect(r!.usedFallback).to.equal(true);
    // Both floors have nodes but no step-free path joins them: no route, not a guess.
    expect(computeFloorplanRoute(graphData(), 'entry', 'mezz', { accessibleOnly: true })).to.equal(
      null,
    );
  });
});

describe('uvalib-floorplan routing: tours', () => {
  it('a tour without `accessible` is not called step-free, and its legs may use stairs', () => {
    const r = resolvePresetRoute(graphData(), 'tour')!;
    expect(r.accessible).to.equal(false);
    expect(hasPoint(r, 580, 340), 'the faster stairs').to.equal(true);
  });

  it('honours the step-free setting for every leg', () => {
    const r = resolvePresetRoute(graphData(), 'tour', { accessibleOnly: true })!;
    expect(r.accessible).to.equal(true);
    expect(hasPoint(r, 580, 340)).to.equal(false);
    expect(hasPoint(r, 420, 340), 'the elevator').to.equal(true);
  });

  it('draws no straight line for a step-free leg it cannot route, and says so', () => {
    const r = resolvePresetRoute(graphData(), 'mezz-tour')!;
    expect(r.accessible).to.equal(true);
    expect(hasPoint(r, 300, 100), 'no line to the mezzanine').to.equal(false);
    const note = r.steps.find((s) => s.kind === 'note');
    expect(note?.instruction).to.match(/no step-free route/i);
    expect(r.incomplete).to.equal(true);
    // The leg after it starts a new line (nothing joins the mezzanine to the printer).
    expect(r.steps.filter((s) => s.kind === 'stop').length).to.equal(3);
  });
});

describe('uvalib-floorplan routing: route output', () => {
  it('draws each visit to a floor as its own line', () => {
    // Ground's west and east halves join only through the upper floor.
    const data: FloorplanData = {
      floors: [
        {
          id: 'g',
          label: 'Ground',
          level: 1,
          locations: [
            { id: 'w', name: 'West room', kind: 'room', x: 100, y: 300, nodeId: 'gw' },
            { id: 'e', name: 'East room', kind: 'room', x: 900, y: 300, nodeId: 'ge' },
          ],
          nodes: [
            { id: 'gw', x: 100, y: 300 },
            { id: 'gws', x: 200, y: 300, kind: 'elevator' },
            { id: 'ge', x: 900, y: 300 },
            { id: 'ges', x: 800, y: 300, kind: 'elevator' },
          ],
          edges: [
            { from: 'gw', to: 'gws' },
            { from: 'ge', to: 'ges' },
          ],
        },
        {
          id: 'u',
          label: 'Upper',
          level: 2,
          locations: [],
          nodes: [
            { id: 'uw', x: 200, y: 300, kind: 'elevator' },
            { id: 'ue', x: 800, y: 300, kind: 'elevator' },
          ],
          edges: [{ from: 'uw', to: 'ue', label: 'the bridge' }],
        },
      ],
      connections: [
        {
          fromFloor: 'g',
          fromNode: 'gws',
          toFloor: 'u',
          toNode: 'uw',
          kind: 'elevator',
          label: 'West lift',
        },
        {
          fromFloor: 'g',
          fromNode: 'ges',
          toFloor: 'u',
          toNode: 'ue',
          kind: 'elevator',
          label: 'East lift',
        },
      ],
    };
    const r = computeFloorplanRoute(data, 'w', 'e')!;
    expect(r.floors.map((f) => f.floorId)).to.deep.equal(['g', 'u', 'g']);
    expect(r.floors[0]!.points.at(-1)).to.deep.equal([200, 300]);
    expect(r.floors[2]!.points[0]).to.deep.equal([800, 300]);
  });

  it('writes an instruction for every walking leg', () => {
    const data: FloorplanData = {
      floors: [
        {
          id: 'f',
          label: 'Floor',
          northAngle: 0,
          locations: [
            { id: 'a', name: 'Door', kind: 'entrance', x: 100, y: 500, nodeId: 'na' },
            { id: 'b', name: 'Desk', kind: 'service', x: 100, y: 100, nodeId: 'nb' },
          ],
          nodes: [
            { id: 'na', x: 100, y: 500 },
            { id: 'nm', x: 100, y: 300 },
            { id: 'nb', x: 100, y: 100 },
          ],
          edges: [
            { from: 'na', to: 'nm' },
            { from: 'nm', to: 'nb' },
          ],
        },
      ],
    };
    const r = computeFloorplanRoute(data, 'a', 'b')!;
    expect(r.steps.map((s) => s.kind)).to.deep.equal(['start', 'walk', 'arrive']);
    expect(r.steps[1]!.instruction).to.equal('Head north toward Desk');

    // Every floor visit of a multi-floor route has a walking instruction before it ends.
    for (const route of [
      computeFloorplanRoute(graphData(), 'printer', 'room', { accessibleOnly: true })!,
      computeFloorplanRoute(pinData({ accessible: true }), 'start', 'end')!,
    ]) {
      let walked = false;
      for (const s of route.steps) {
        if (s.kind === 'walk' || s.kind === 'turn') walked = true;
        if (s.kind === 'transition' || s.kind === 'arrive') {
          expect(walked, `${s.instruction} follows a walking step`).to.equal(true);
          walked = false;
        }
      }
    }
  });
});

describe('uvalib-floorplan call numbers', () => {
  const range = { from: 'HQ 1', to: 'HQ 2044' };
  it('a range ending at a bare class number holds its Cutters and years', () => {
    for (const q of [
      'HQ 2044',
      'HQ 2044 .S55',
      'HQ 2044 .S55 2020',
      'HQ2044.A5',
      'HQ 1',
      'HQ 1 .A1',
    ]) {
      expect(matchCallNumberRange(q, range).matched, q).to.equal(true);
    }
    for (const q of ['HQ 2045', 'HQ 2044.5', 'HQ 0.5', 'HP 9999', 'HV 1']) {
      expect(matchCallNumberRange(q, range).matched, q).to.equal(false);
    }
    const cut = { from: 'HQ 1', to: 'HQ 2044 .S5' };
    expect(matchCallNumberRange('HQ 2044 .S5 2020', cut).matched).to.equal(true);
    expect(matchCallNumberRange('HQ 2044 .S6', cut).matched).to.equal(false);
  });

  it('reads lower-case class letters as a call number', () => {
    expect(isCallNumberQuery('hq')).to.equal(true);
    expect(isCallNumberQuery('hq 796 .s55')).to.equal(true);
    expect(matchCallNumberRange('hq', { from: 'H', to: 'J' }).matched).to.equal(true);
  });

  it('ranks the narrower of two overlapping ranges first', () => {
    const data: FloorplanData = {
      floors: [
        {
          id: 'f',
          label: 'F',
          locations: [
            {
              id: 'wide',
              name: 'Alpha',
              kind: 'stacks',
              x: 1,
              y: 1,
              callNumbers: [{ from: 'HQ 1', to: 'HQ 1000' }],
            },
            {
              id: 'narrow',
              name: 'Beta',
              kind: 'stacks',
              x: 2,
              y: 2,
              callNumbers: [{ from: 'HQ 700', to: 'HQ 900' }],
            },
            {
              id: 'class',
              name: 'Aardvark',
              kind: 'stacks',
              x: 3,
              y: 3,
              callNumbers: [{ from: 'H', to: 'J' }],
            },
          ],
        },
      ],
    };
    expect(findCallNumberLocations(data, 'HQ 796').map((m) => m.location.id)).to.deep.equal([
      'narrow',
      'wide',
      'class',
    ]);
  });
});

describe('uvalib-floorplan review follow-ups', () => {
  it('joins floors step-free only by lift pins with the same name', () => {
    const data = pinData({ accessible: true });
    data.floors[1]!.locations[1]!.name = 'Staff lift';
    expect(computeFloorplanRoute(data, 'start', 'end', { accessibleOnly: true })).to.equal(null);
  });

  it('keeps the walking steps between tour stops', () => {
    const r = resolvePresetRoute(graphData(), 'tour', { accessibleOnly: true })!;
    expect(r.steps.map((s) => s.kind)).to.include.members(['stop', 'walk', 'transition']);
  });

  it('ranks a Cutter range inside another first', () => {
    const data: FloorplanData = {
      floors: [
        {
          id: 'f',
          label: 'F',
          locations: [
            {
              id: 'wide',
              name: 'Alpha',
              kind: 'stacks',
              x: 1,
              y: 1,
              callNumbers: [{ from: 'HQ 100 .A1', to: 'HQ 100 .Z9' }],
            },
            {
              id: 'narrow',
              name: 'Beta',
              kind: 'stacks',
              x: 2,
              y: 2,
              callNumbers: [{ from: 'HQ 100 .A4', to: 'HQ 100 .A6' }],
            },
          ],
        },
      ],
    };
    expect(findCallNumberLocations(data, 'HQ 100 .A5').map((m) => m.location.id)).to.deep.equal([
      'narrow',
      'wide',
    ]);
  });
});
