import { expect, fixture, waitUntil } from '@open-wc/testing';
import { setViewport } from '@web/test-runner-commands';
import '../src/components/uvalib-floorplan/uvalib-floorplan.js';
import {
  compareCallNumbers,
  findCallNumberLocations,
  isCallNumberQuery,
  matchCallNumberRange,
  parseCallNumber,
  type FloorplanData,
  type UvalibFloorplan,
} from '../src/components/uvalib-floorplan/UvalibFloorplan.js';
import {
  computeFloorplanRoute,
  resolvePresetRoute,
} from '../src/components/uvalib-floorplan/routing.js';
import { expectNoAxeViolations } from './helpers/axe.js';
import { inDarkMode } from './helpers/dark.js';

const root = (el: Element): ParentNode => el.shadowRoot ?? el;
const MODES = ['shadow', 'light'] as const;
const attr = (mode: (typeof MODES)[number]) => (mode === 'light' ? 'no-shadow-dom' : '');

const SAMPLE_DATA: FloorplanData = {
  building: 'Test Library',
  subtitle: 'Floors 1–2',
  defaultStartId: 'f1-entry',
  floors: [
    {
      id: 'first',
      label: 'First Floor',
      shortLabel: '1st',
      level: 1,
      width: 1000,
      height: 600,
      northAngle: 0,
      note: 'Call numbers H–J',
      architecture: [
        { box: [40, 40, 920, 520], role: 'shell' },
        { label: 'WEST', x: 200, y: 80, role: 'label' },
      ],
      locations: [
        {
          id: 'f1-entry',
          name: 'Main Entrance',
          kind: 'entrance',
          x: 500,
          y: 520,
          isEntrance: true,
          nodeId: 'n1-entry',
        },
        {
          id: 'f1-stacks-hj',
          name: 'Social Sciences Stacks',
          kind: 'stacks',
          x: 200,
          y: 220,
          box: [120, 140, 160, 120],
          mapLabel: 'Stacks H–J',
          nodeId: 'n1-west',
          callNumbers: [
            { from: 'H', to: 'J', label: 'Social Sciences', shelf: 'Rows 1–12' },
            { from: 'HQ 1', to: 'HQ 2044', label: 'Family & Gender', shelf: 'Rows 5–7' },
          ],
        },
        {
          id: 'f1-printer',
          name: 'Printer & Scanner',
          kind: 'resource',
          x: 760,
          y: 220,
          nodeId: 'n1-east',
          keywords: ['print', 'scan'],
        },
        {
          id: 'f1-elev',
          name: 'Central Elevator',
          kind: 'elevator',
          x: 420,
          y: 340,
          nodeId: 'n1-elev',
        },
        {
          id: 'f1-stairs',
          name: 'Central Stairs',
          kind: 'stairs',
          x: 580,
          y: 340,
          nodeId: 'n1-stairs',
          accessible: false,
        },
      ],
      nodes: [
        { id: 'n1-entry', x: 500, y: 480, label: 'Main Lobby' },
        { id: 'n1-center', x: 500, y: 300, label: 'Central Hall' },
        { id: 'n1-west', x: 200, y: 300, label: 'West Wing' },
        { id: 'n1-east', x: 760, y: 300, label: 'East Wing' },
        { id: 'n1-elev', x: 420, y: 340, kind: 'elevator' },
        { id: 'n1-stairs', x: 580, y: 340, kind: 'stairs', accessible: false },
      ],
      edges: [
        { from: 'n1-entry', to: 'n1-center' },
        { from: 'n1-center', to: 'n1-west' },
        { from: 'n1-center', to: 'n1-east' },
        { from: 'n1-center', to: 'n1-elev' },
        { from: 'n1-center', to: 'n1-stairs', accessible: false },
      ],
    },
    {
      id: 'second',
      label: 'Second Floor',
      shortLabel: '2nd',
      level: 2,
      width: 1000,
      height: 600,
      northAngle: 0,
      note: 'Call numbers PR',
      locations: [
        {
          id: 'f2-room-214',
          name: 'Group Study Room 214',
          kind: 'room',
          roomNumber: '214',
          x: 780,
          y: 220,
          box: [700, 150, 160, 110],
          mapLabel: 'Room 214',
          capacity: 6,
          reservable: true,
          status: 'available',
          href: 'https://cal.lib.virginia.edu/spaces',
          nodeId: 'n2-east',
        },
        {
          id: 'f2-stacks-pr',
          name: 'Literature Stacks',
          kind: 'stacks',
          x: 200,
          y: 220,
          nodeId: 'n2-west',
          callNumbers: [{ from: 'PR 1', to: 'PR 9680', label: 'English Literature' }],
        },
        {
          id: 'f2-elev',
          name: 'Central Elevator',
          kind: 'elevator',
          x: 420,
          y: 340,
          nodeId: 'n2-elev',
        },
        {
          id: 'f2-stairs',
          name: 'Central Stairs',
          kind: 'stairs',
          x: 580,
          y: 340,
          nodeId: 'n2-stairs',
          accessible: false,
        },
      ],
      nodes: [
        { id: 'n2-center', x: 500, y: 300, label: 'Upper Hall' },
        { id: 'n2-west', x: 200, y: 300 },
        { id: 'n2-east', x: 780, y: 300 },
        { id: 'n2-elev', x: 420, y: 340, kind: 'elevator' },
        { id: 'n2-stairs', x: 580, y: 340, kind: 'stairs', accessible: false },
      ],
      edges: [
        { from: 'n2-center', to: 'n2-west' },
        { from: 'n2-center', to: 'n2-east' },
        { from: 'n2-center', to: 'n2-elev' },
        { from: 'n2-center', to: 'n2-stairs', accessible: false },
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
      accessible: true,
      cost: 200,
    },
    {
      fromFloor: 'first',
      fromNode: 'n1-stairs',
      toFloor: 'second',
      toNode: 'n2-stairs',
      kind: 'stairs',
      label: 'Central Stairs',
      accessible: false,
      cost: 50, // faster than elevator when accessibleOnly is false
    },
  ],
  routes: [
    {
      id: 'tour-1',
      label: 'First Floor Highlights',
      accessible: true,
      stops: [
        {
          floorId: 'first',
          locationId: 'f1-entry',
          title: 'Stop 1',
          instruction: 'Start in lobby.',
        },
        {
          floorId: 'first',
          locationId: 'f1-stacks-hj',
          title: 'Stop 2',
          instruction: 'Visit H–J stacks.',
        },
      ],
    },
  ],
};

describe('uvalib-floorplan logic (call numbers & routing)', () => {
  it('parses and compares LC call numbers including Cutter decimals', () => {
    const a = parseCallNumber('PR6029.R8 N63 1982')!;
    expect(a.classLetters).to.equal('PR');
    expect(a.classNumber).to.equal(6029);
    expect(a.cutters).to.deep.equal([
      { letter: 'R', digits: '8' },
      { letter: 'N', digits: '63' },
    ]);

    const c65 = parseCallNumber('HQ 796 .C65')!;
    const c7 = parseCallNumber('HQ 796 .C7')!;
    expect(compareCallNumbers(c65, c7)).to.be.lessThan(0);

    expect(isCallNumberQuery('HQ 796')).to.equal(true);
    expect(isCallNumberQuery('PR6029.R8')).to.equal(true);
    expect(isCallNumberQuery('H')).to.equal(true);
    expect(isCallNumberQuery('study room')).to.equal(false);
  });

  it('matches broad and narrow call-number ranges ranked by specificity', () => {
    expect(matchCallNumberRange('HQ 796 .S55', { from: 'H', to: 'J' }).matched).to.equal(true);
    expect(matchCallNumberRange('JZ 6530', { from: 'H', to: 'J' }).matched).to.equal(true);
    expect(matchCallNumberRange('K 100', { from: 'H', to: 'J' }).matched).to.equal(false);

    const matches = findCallNumberLocations(SAMPLE_DATA, 'HQ 796 .S55');
    expect(matches.length).to.equal(2);
    expect(matches[0]!.range.from).to.equal('HQ 1');
    expect(matches[0]!.specificity).to.be.greaterThan(matches[1]!.specificity);

    const pr = findCallNumberLocations(SAMPLE_DATA, 'PR 6029 .R8');
    expect(pr.length).to.equal(1);
    expect(pr[0]!.floor.id).to.equal('second');
  });

  it('computes single-floor, multi-floor, and step-free accessible routes', () => {
    const same = computeFloorplanRoute(SAMPLE_DATA, 'f1-entry', 'f1-stacks-hj');
    expect(same).to.not.equal(null);
    expect(same!.floors.map((f) => f.floorId)).to.deep.equal(['first']);
    expect(same!.steps[0]!.kind).to.equal('start');
    expect(same!.steps.at(-1)!.kind).to.equal('arrive');

    // Standard route picks faster stairs (cost 50 vs elevator 200)
    const fast = computeFloorplanRoute(SAMPLE_DATA, 'f1-entry', 'f2-room-214');
    expect(fast).to.not.equal(null);
    expect(fast!.steps.some((s) => s.transitionKind === 'stairs')).to.equal(true);

    // Accessible route avoids stairs and uses elevator
    const acc = computeFloorplanRoute(SAMPLE_DATA, 'f1-entry', 'f2-room-214', {
      accessibleOnly: true,
    });
    expect(acc).to.not.equal(null);
    expect(acc!.steps.some((s) => s.transitionKind === 'elevator')).to.equal(true);
    expect(acc!.steps.some((s) => s.transitionKind === 'stairs')).to.equal(false);

    // When no elevator connection exists and accessibleOnly is true, returns null
    const stairsOnly: FloorplanData = {
      ...SAMPLE_DATA,
      connections: SAMPLE_DATA.connections!.filter((c) => c.kind === 'stairs'),
    };
    expect(
      computeFloorplanRoute(stairsOnly, 'f1-entry', 'f2-room-214', { accessibleOnly: true }),
    ).to.equal(null);
  });

  it('produces fallback compass directions when no graph is defined and resolves tours', () => {
    const simple: FloorplanData = {
      floors: [
        {
          id: 'main',
          label: 'Main',
          northAngle: 0,
          locations: [
            { id: 'a', name: 'Entrance', kind: 'entrance', x: 500, y: 500 },
            { id: 'b', name: 'Desk', kind: 'service', x: 500, y: 200 },
          ],
        },
      ],
    };
    const fb = computeFloorplanRoute(simple, 'a', 'b');
    expect(fb?.usedFallback).to.equal(true);
    expect(fb?.steps.some((s) => s.instruction.includes('north'))).to.equal(true);

    const tour = resolvePresetRoute(SAMPLE_DATA, 'tour-1');
    expect(tour?.steps.filter((s) => s.kind === 'stop').length).to.equal(2);
    expect(tour?.floors[0]!.points.length).to.be.greaterThan(2);
  });
});

describe('<uvalib-floorplan>', function () {
  this.timeout(8000);

  afterEach(() => setViewport({ width: 900, height: 700 }));

  for (const mode of MODES) {
    it(`follows a step-free route one step at a time and recovers the map (${mode})`, async () => {
      await setViewport({ width: 320, height: 700 });
      const el = await fixture<UvalibFloorplan>(
        `<uvalib-floorplan ${attr(mode)}></uvalib-floorplan>`,
      );
      el.data = SAMPLE_DATA;
      await el.updateComplete;
      el.showDirections('f1-entry', 'f2-room-214', { accessibleOnly: true });
      const r = root(el);
      await waitUntil(() => !!r.querySelector('.fp-progress'));
      const controls = () => r.querySelectorAll<HTMLButtonElement>('.fp-progress button');
      const all = r.querySelector<HTMLDetailsElement>('.fp-all-steps')!;
      expect(all.textContent).to.match(/elevator/i);
      expect(all.textContent).not.to.match(/stairs/i);
      all.open = false;
      expect(controls()[0]!.getAttribute('aria-disabled')).to.equal('true');
      const count = all.querySelectorAll('li').length;
      for (let i = 1; i < count; i++) {
        controls()[2]!.click();
        await el.updateComplete;
        expect(all.open).to.equal(false);
        expect(all.querySelectorAll('button')[i]!.getAttribute('aria-current')).to.equal('step');
      }
      expect(el.floor).to.equal('second');
      expect(controls()[2]!.getAttribute('aria-disabled')).to.equal('true');
      el.resetView();
      controls()[1]!.click();
      await el.updateComplete;
      expect((el.shadowRoot ?? document).activeElement).to.equal(r.querySelector('.fp-viewport'));
      expect(r.querySelector('.fp-viewport.is-zoomed')).not.to.equal(null);
      controls()[0]!.click();
      await el.updateComplete;
      expect(all.querySelectorAll('button')[count - 2]!.getAttribute('aria-current')).to.equal(
        'step',
      );
      await expectNoAxeViolations(el);
    });

    it(`renders floors, switches floors, searches call numbers, and computes directions (${mode})`, async () => {
      const el = await fixture<UvalibFloorplan>(
        `<uvalib-floorplan ${attr(mode)} label="Test Library"></uvalib-floorplan>`,
      );
      el.data = SAMPLE_DATA;
      await el.updateComplete;

      const r = root(el);
      const pins = () => r.querySelectorAll('.fp-pin');
      expect(pins().length).to.equal(5);

      // Floor switch
      const secondBtn = [...r.querySelectorAll<HTMLButtonElement>('.fp-floor-btn')].find((b) =>
        b.textContent!.includes('2nd'),
      )!;
      secondBtn.click();
      await el.updateComplete;
      expect(el.floor).to.equal('second');
      expect(pins().length).to.equal(4);

      // Call-number search jumps across floors
      const matches = el.findCallNumber('HQ 796');
      await el.updateComplete;
      expect(matches.length).to.equal(2);
      expect(el.floor).to.equal('first');
      expect(el.selected).to.equal('f1-stacks-hj');
      expect(r.querySelector('.fp-callout')?.textContent).to.include('HQ 796');

      // Directions from details card
      const dirBtn = [...r.querySelectorAll<HTMLButtonElement>('.fp-btn')].find((b) =>
        b.textContent!.includes('Directions to here'),
      )!;
      dirBtn.click();
      await el.updateComplete;
      expect(r.querySelectorAll('.fp-step-btn').length).to.be.greaterThan(1);
      expect(r.querySelector('.fp-route-line')).to.not.equal(null);

      // Tour selection
      const tourSelect = r.querySelector<HTMLSelectElement>('select[id$="-tour"]')!;
      tourSelect.value = 'tour-1';
      tourSelect.dispatchEvent(new Event('change', { bubbles: true }));
      await el.updateComplete;
      expect(r.querySelectorAll('.fp-stop-badge').length).to.equal(2);

      // Zoom controls (all buttons >= 44px)
      const zoomInBtn = r.querySelector<HTMLButtonElement>('button[aria-label="Zoom in"]')!;
      expect(zoomInBtn.getBoundingClientRect().width).to.be.at.least(44);
      expect(zoomInBtn.getBoundingClientRect().height).to.be.at.least(44);
      zoomInBtn.click();
      await el.updateComplete;
      const resetBtn = r.querySelector<HTMLButtonElement>('button[aria-label="Reset zoom"]')!;
      expect(resetBtn.disabled).to.equal(false);
      resetBtn.click();
      await el.updateComplete;
      expect(resetBtn.disabled).to.equal(true);
    });

    it(`passes axe in light and dark modes (${mode})`, async () => {
      const el = await fixture<UvalibFloorplan>(
        `<uvalib-floorplan ${attr(mode)} label="Test Library"></uvalib-floorplan>`,
      );
      el.data = SAMPLE_DATA;
      await el.updateComplete;
      await expectNoAxeViolations(el);

      el.locate('f2-room-214');
      await el.updateComplete;
      await expectNoAxeViolations(el);

      await inDarkMode(async () => {
        await el.updateComplete;
        await expectNoAxeViolations(el);
      });
    });

    it(`supports 3D stack overview, orbit controls, and transition to top-down floor (${mode})`, async () => {
      const el = await fixture<UvalibFloorplan>(
        `<uvalib-floorplan ${attr(mode)} label="Test Library" view="overview"></uvalib-floorplan>`,
      );
      el.data = SAMPLE_DATA;
      await el.updateComplete;

      const r = root(el);
      const stage3d = r.querySelector('.fp-stage-3d');
      expect(stage3d).to.not.equal(null);

      // Slabs render in descending level order (Second Floor above First Floor)
      const slabs = [...r.querySelectorAll<HTMLElement>('.fp-stack-row')];
      expect(slabs.length).to.equal(2);
      expect(slabs[0]!.textContent).to.include('Second Floor');
      expect(slabs[1]!.textContent).to.include('First Floor');

      // 3D overview passes axe in both light and dark modes
      await expectNoAxeViolations(el);
      await inDarkMode(async () => {
        await el.updateComplete;
        await expectNoAxeViolations(el);
      });

      // Orbit buttons meet 44px minimum target size and update 3D slab rotation
      const rotateLeft = r.querySelector<HTMLButtonElement>('button[aria-label="Rotate left"]')!;
      const rotateRight = r.querySelector<HTMLButtonElement>('button[aria-label="Rotate right"]')!;
      const reset3d = r.querySelector<HTMLButtonElement>('button[aria-label="Reset 3D view"]')!;
      const firstSlab3d = r.querySelector<HTMLElement>('.fp-slab-3d')!;
      const initialStyle = firstSlab3d.getAttribute('style') ?? '';
      expect(rotateLeft.getBoundingClientRect().width).to.be.at.least(44);
      expect(rotateRight.getBoundingClientRect().height).to.be.at.least(44);
      rotateRight.click();
      await el.updateComplete;
      expect(firstSlab3d.getAttribute('style')).to.not.equal(initialStyle);
      reset3d.click();
      await el.updateComplete;
      expect(firstSlab3d.getAttribute('style')).to.equal(initialStyle);

      // Searching highlights matching floor in overview and clicking slab enters top-down floor view
      const search = r.querySelector<HTMLInputElement>('input[type="search"]')!;
      search.value = 'HQ 796';
      search.dispatchEvent(new Event('input', { bubbles: true }));
      await el.updateComplete;
      expect(slabs[1]!.textContent).to.include('Call number match');
      expect(slabs[1]!.querySelector('.fp-badge.status-available')).to.equal(null);
      expect(slabs[1]!.querySelector('.fp-slab-summary')?.textContent).to.include('Book stacks');

      const events: Array<{ view: string }> = [];
      el.addEventListener('uvalib-floorplan-view-change', (e) => {
        events.push((e as CustomEvent<{ view: string }>).detail);
      });
      slabs[1]!.click();
      await el.updateComplete;

      expect(el.view).to.equal('floor');
      expect(el.floor).to.equal('first');
      expect(events).to.deep.equal([{ view: 'floor' }]);

      // Toggling "3D Stack" returns to overview
      const stackBtn = r.querySelector<HTMLButtonElement>('.fp-view-btn')!;
      stackBtn.click();
      await el.updateComplete;
      expect(el.view).to.equal('overview');
    });
  }

  it('renders custom SVG d arc shells, stacks-grid hatches, and curved clickable footprints', async () => {
    const el = await fixture<UvalibFloorplan>(
      `<uvalib-floorplan label="Music Bowl"></uvalib-floorplan>`,
    );
    el.data = {
      building: 'Music Bowl',
      floors: [
        {
          id: 'main',
          label: 'Main Floor',
          level: 1,
          width: 1400,
          height: 920,
          summary: ['Curved Study & Stacks'],
          architecture: [
            { d: 'M 140 150 H 1260 A 560 680 0 0 1 140 150 Z', role: 'shell' },
            { box: [400, 300, 200, 120], role: 'stacks-grid' },
            { d: 'M 200 150 V 260', role: 'wall' },
            { d: 'M 165 110 L 185 155', role: 'entry-path' },
          ],
          locations: [
            {
              id: 'curved-study',
              name: 'Curved Study Space',
              kind: 'space',
              x: 700,
              y: 650,
              d: 'M 221 362 A 510 620 0 0 0 1179 362 L 982 275 A 300 365 0 0 1 418 275 Z',
              mapLabel: 'Curved Study',
              accent: 'study',
            },
          ],
        },
      ],
    };
    await el.updateComplete;

    const r = root(el);
    expect(r.querySelectorAll('.fp-zone path').length).to.equal(1);
    const zoneBtn = r.querySelector<SVGGElement>('.fp-zone')!;
    zoneBtn.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await el.updateComplete;
    expect(el.selected).to.equal('curved-study');
  });

  it('supports declarative HTML children fallback and safe image backdrops', async () => {
    const pixel =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAEUlEQVR4AWP4z8Dwn4Hh/38AD/kD/dtv74kAAAAASUVORK5CYII=';
    const el = await fixture<UvalibFloorplan>(`
      <uvalib-floorplan label="Music">
        <section data-floor="main" data-label="Main Floor">
          <img src="${pixel}" alt="Main floor diagram" />
          <ul>
            <li data-id="l013" data-kind="room" data-room="L013" data-x="200" data-y="180" data-reservable data-status="available">
              <a href="/book/l013">Study Room L013</a>
            </li>
            <li data-id="scores" data-kind="stacks" data-x="500" data-y="220" data-call-numbers="M 1-M 5000; ML">
              Scores &amp; Literature
            </li>
          </ul>
        </section>
      </uvalib-floorplan>
    `);
    await waitUntil(() => root(el).querySelectorAll('.fp-pin').length === 2);
    expect(root(el).querySelector('svg image')).to.not.equal(null);
    const hits = el.findCallNumber('ML 410');
    await el.updateComplete;
    expect(hits[0]!.location.id).to.equal('scores');
  });

  it('supports embedded uvalib-navigate and blocks interaction when inert', async () => {
    document.documentElement.setAttribute('data-uva-embedded', '');
    try {
      const el = await fixture<UvalibFloorplan>(
        `<uvalib-floorplan label="Embedded"></uvalib-floorplan>`,
      );
      el.data = SAMPLE_DATA;
      el.locate('f2-room-214');
      await el.updateComplete;

      let navigatedHref = '';
      const onNav = (e: Event) => {
        e.preventDefault();
        navigatedHref = (e as CustomEvent<{ href: string }>).detail.href;
      };
      document.addEventListener('uvalib-navigate', onNav);
      try {
        root(el).querySelector<HTMLAnchorElement>('.fp-action-link')!.click();
        expect(navigatedHref).to.equal('https://cal.lib.virginia.edu/spaces');
      } finally {
        document.removeEventListener('uvalib-navigate', onNav);
      }

      // Superseded inert view ignores clicks and emits no events
      const wrapper = document.createElement('div');
      wrapper.inert = true;
      el.replaceWith(wrapper);
      wrapper.append(el);
      let fired = false;
      el.addEventListener('uvalib-floorplan-floor-change', () => {
        fired = true;
      });
      root(el).querySelector<HTMLButtonElement>('.fp-floor-btn')!.click();
      await el.updateComplete;
      expect(fired).to.equal(false);
    } finally {
      document.documentElement.removeAttribute('data-uva-embedded');
    }
  });
});
