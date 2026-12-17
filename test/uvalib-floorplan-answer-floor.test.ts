// <uvalib-floorplan> answering a place given before its data (found with #106): the answer view
// shows the answered place's floor, with its button selected and in view, whether the library
// loads later (`library`, as on the CDN) or `data` is set after the element is made.
import { expect, fixture, waitUntil } from '@open-wc/testing';
import { setViewport } from '@web/test-runner-commands';
import '../src/components/uvalib-floorplan/uvalib-floorplan.js';
import {
  floorplanLoader,
  type UvalibFloorplan,
} from '../src/components/uvalib-floorplan/UvalibFloorplan.js';
import { locateCallNumber } from '../src/components/uvalib-floorplan/call-number.js';
import clemons from '../src/floorplans/clemons.js';
import shannon from '../src/floorplans/shannon.js';

const MODES = ['shadow', 'light'] as const;
const attr = (mode: (typeof MODES)[number]) => (mode === 'light' ? 'no-shadow-dom' : '');
const root = (el: Element): ParentNode => el.shadowRoot ?? el;
const frame = () => new Promise((r) => requestAnimationFrame(r));
const ROOM = 'space-15080';
const FLOOR = 'georges-student-center';

async function settle(el: UvalibFloorplan) {
  for (let i = 0; i < 4; i++) {
    await el.updateComplete;
    await frame();
  }
}

/** The map shows the answered place's floor, its button selected, shown and inside the map. */
function expectAnswered(el: UvalibFloorplan, floorId: string, label: string, said = label) {
  expect(el.floor).to.equal(floorId);
  expect(root(el).querySelector('.fp-answer-text')!.textContent).to.include(said);
  const vp = root(el).querySelector<HTMLElement>('.fp-viewport')!;
  expect(vp.getAttribute('aria-label')).to.include(label);
  const pin = root(el).querySelector<HTMLButtonElement>('.fp-pin.is-selected')!;
  expect(pin, 'the place is selected').to.not.equal(null);
  expect(pin.dataset.loc).to.equal(el.selected);
  expect(pin.hidden, 'the place is shown').to.equal(false);
  const pr = pin.getBoundingClientRect();
  const vr = vp.getBoundingClientRect();
  expect(pr.left + pr.width / 2).to.be.within(vr.left, vr.right);
  expect(pr.top + pr.height / 2).to.be.within(vr.top, vr.bottom);
}

describe('uvalib-floorplan: an answered place’s floor, when the data comes later', function () {
  this.timeout(30000);
  const label = clemons.floors.find((f) => f.id === FLOOR)!.label;
  beforeEach(async () => {
    await setViewport({ width: 320, height: 800 });
  });
  afterEach(async () => {
    await setViewport({ width: 900, height: 700 });
  });

  for (const mode of MODES) {
    describe(mode, () => {
      for (const size of ['normal', 'small']) {
        it(`data set after the element is made (${size} answer)`, async () => {
          const el = await fixture<UvalibFloorplan>(
            `<uvalib-floorplan ${attr(mode)} answer answer-size=${size} selected=${ROOM}></uvalib-floorplan>`,
          );
          await settle(el);
          el.data = clemons;
          await settle(el);
          expectAnswered(el, FLOOR, label);
        });

        it(`library="clemons" loading later, as on the CDN (${size} answer)`, async () => {
          const saved = floorplanLoader.resolve;
          floorplanLoader.resolve = (name) => `/src/floorplans/${name}.ts`;
          try {
            const el = await fixture<UvalibFloorplan>(
              `<uvalib-floorplan ${attr(mode)} library="clemons" answer answer-size=${size} selected=${ROOM}></uvalib-floorplan>`,
            );
            await waitUntil(
              () => root(el).querySelector('.fp-viewport .fp-pin'),
              'the library drawn',
              { timeout: 8000 },
            );
            await settle(el);
            expectAnswered(el, FLOOR, label);
          } finally {
            floorplanLoader.resolve = saved;
          }
        });
      }

      it('the page’s own floor change still wins after the place is shown', async () => {
        const el = await fixture<UvalibFloorplan>(
          `<uvalib-floorplan ${attr(mode)} view="floor" selected=${ROOM}></uvalib-floorplan>`,
        );
        el.data = clemons;
        await settle(el);
        expect(el.floor).to.equal(FLOOR);
        el.floor = 'first-floor';
        await settle(el);
        expect(el.floor).to.equal('first-floor');
        // A new library re-assigned (a refresh) leaves the page's floor alone.
        el.data = { ...clemons };
        await settle(el);
        expect(el.floor).to.equal('first-floor');
      });

      it('a call number answers on its stack’s floor, as before', async () => {
        const cn = 'PR6029.R8 N63 1982';
        const el = await fixture<UvalibFloorplan>(
          `<uvalib-floorplan ${attr(mode)} answer call-number="${cn}"></uvalib-floorplan>`,
        );
        await settle(el);
        el.data = shannon;
        await settle(el);
        const r = locateCallNumber(shannon, cn);
        expect(r.status).to.equal('found');
        expectAnswered(el, r.floor!.id, r.floor!.label, 'on the fourth floor');
      });
    });
  }
});
