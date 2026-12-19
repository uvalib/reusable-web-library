import { expect, fixture } from '@open-wc/testing';
import { sendKeys, setViewport } from '@web/test-runner-commands';
import '../src/components/uvalib-floorplan/uvalib-floorplan.js';
import type {
  FloorplanData,
  UvalibFloorplan,
} from '../src/components/uvalib-floorplan/UvalibFloorplan.js';
import shannon from '../src/floorplans/shannon.js';
import { expectNoAxeViolations } from './helpers/axe.js';
import './helpers/engine.js';

const example: FloorplanData = {
  building: 'Test Library',
  floors: [
    {
      id: 'ground',
      label: 'Ground floor',
      width: 1000,
      height: 640,
      locations: [
        {
          id: 'desk',
          name: 'Information services',
          mapLabel: 'Help desk',
          kind: 'service',
          x: 500,
          y: 320,
          box: [450, 280, 100, 80],
        },
        {
          id: 'room',
          name: 'Study room',
          mapLabel: 'Room 101',
          kind: 'room',
          x: 502,
          y: 320,
          box: [480, 300, 50, 50],
        },
        { id: 'printer', name: 'Printer', kind: 'resource', x: 290, y: 425 },
      ],
    },
  ],
};

const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
async function settle(el: UvalibFloorplan) {
  await el.updateComplete;
  await document.fonts.ready;
  // A ResizeObserver can queue viewport positioning, which then queues label placement.
  await frame();
  await frame();
  await frame();
}

function visibleCaptions(root: ParentNode) {
  return [...root.querySelectorAll<HTMLElement>('.fp-pin-caption')].filter(
    (caption) =>
      getComputedStyle(caption).visibility === 'visible' &&
      caption.getBoundingClientRect().width > 0,
  );
}

function expectLegibleLabels(root: ParentNode) {
  const stage = root.querySelector('.fp-stage')!;
  const view = root.querySelector('.fp-viewport')!.getBoundingClientRect();
  const obstacles = [
    ...stage.querySelectorAll('.fp-zoom button, .fp-stage-top > *, .fp-avail-badge, .fp-pin-dot'),
  ].filter((node) => node.getBoundingClientRect().width > 0);
  for (const caption of visibleCaptions(root)) {
    const r = caption.getBoundingClientRect();
    const label = caption.textContent!.trim();
    expect(caption.parentElement!.getAttribute('aria-label'), label).to.include(label);
    expect(parseFloat(getComputedStyle(caption).fontSize), label).to.be.at.least(12);
    expect(
      r.left >= view.left - 0.1 &&
        r.right <= view.right + 0.1 &&
        r.top >= view.top - 0.1 &&
        r.bottom <= view.bottom + 0.1,
      label,
    ).to.equal(true);
    for (const node of obstacles) {
      const obstacle = node.getBoundingClientRect();
      expect(
        r.left < obstacle.right &&
          r.right > obstacle.left &&
          r.top < obstacle.bottom &&
          r.bottom > obstacle.top,
        `${label} overlaps ${node.className}`,
      ).to.equal(false);
    }
    obstacles.push(caption);
  }
}

for (const mode of ['shadow', 'light']) {
  describe(`uvalib-floorplan label placement (${mode})`, function () {
    this.timeout(12000);
    afterEach(() => setViewport({ width: 900, height: 700 }));

    async function make(data: FloorplanData, floor: string) {
      const el = await fixture<UvalibFloorplan>(
        `<uvalib-floorplan ${mode === 'light' ? 'no-shadow-dom' : ''}></uvalib-floorplan>`,
      );
      el.data = data;
      el.floor = floor;
      await settle(el);
      return { el, root: el.shadowRoot ?? el };
    }

    it('prioritizes the selected and focused place, then reveals more labels on zoom', async () => {
      await setViewport({ width: 320, height: 700 });
      const { el, root } = await make(example, 'ground');
      const visible = () => visibleCaptions(root).map((c) => c.parentElement!.dataset.loc);
      expect(visible()).to.deep.equal(['desk']);
      expectLegibleLabels(root);
      expect(el.locate('room')).to.equal(true);
      await settle(el);
      expect(visible()).to.deep.equal(['room']);
      const room = root.querySelector<HTMLButtonElement>('.fp-pin[data-loc="room"]')!;
      room.focus();
      await sendKeys({ press: 'Home' });
      await settle(el);
      expect((el.shadowRoot ?? document).activeElement?.getAttribute('data-loc')).to.equal('desk');
      expect(visible()).to.deep.equal(['desk']);
      root.querySelector<HTMLElement>('.fp-viewport')!.focus();
      await settle(el);
      expect(visible()).to.deep.equal(['room']);
      el.zoomIn();
      await settle(el);
      expect(visible()).to.include('printer');
      expectLegibleLabels(root);
      await expectNoAxeViolations(el);
    });

    it('keeps labels clear of other labels, controls and badges on a dense Shannon floor', async () => {
      await setViewport({ width: 320, height: 700 });
      const { el, root } = await make(shannon, 'fourth-floor');
      const floor = shannon.floors.find((f) => f.id === el.floor)!;
      el.availability = Object.fromEntries(
        floor.locations
          .filter((loc) => loc.libcal?.type === 'space')
          .map((loc) => [loc.libcal!.id, 'available']),
      );
      await settle(el);
      for (const width of [320, 1280]) {
        await setViewport({ width, height: 700 });
        el.resetView();
        await settle(el);
        expect(root.querySelectorAll('.fp-pin')).to.have.length(floor.locations.length);
        expect(visibleCaptions(root).length).to.be.lessThan(floor.locations.length);
        expectLegibleLabels(root);
        el.zoomIn();
        await settle(el);
        expect(visibleCaptions(root).length).to.be.greaterThan(0);
        expectLegibleLabels(root);
      }
    });
  });
}
