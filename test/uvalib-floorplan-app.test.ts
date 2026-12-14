// <uvalib-floorplan> in an MCP App (issues #90, #91, #92): availability for a chosen time with
// free times, a booking action the App handles, and the App-sized answer view.
import { expect, fixture } from '@open-wc/testing';
import { emulateMedia, setViewport } from '@web/test-runner-commands';
import '../src/components/uvalib-floorplan/uvalib-floorplan.js';
import type { UvalibFloorplan } from '../src/components/uvalib-floorplan/UvalibFloorplan.js';
import type { LibmapsLibrary } from '../src/components/uvalib-floorplan/types.js';
import clemons from '../src/floorplans/clemons.js';
import { expectNoAxeViolations } from './helpers/axe.js';
import { inDarkMode } from './helpers/dark.js';

const MODES = ['shadow', 'light'] as const;
const attr = (mode: (typeof MODES)[number]) => (mode === 'light' ? 'no-shadow-dom' : '');
const root = (el: Element): ParentNode => el.shadowRoot ?? el;
const text = (n: ParentNode | Element | null | undefined) =>
  (n?.textContent ?? '').replace(/\s+/g, ' ').trim();
const frame = () => new Promise((r) => requestAnimationFrame(r));

async function make(markup: string, set: Partial<UvalibFloorplan> = {}) {
  const el = await fixture<UvalibFloorplan>(markup);
  Object.assign(el, set);
  await el.updateComplete;
  await frame();
  await el.updateComplete;
  return el;
}

const spaces = (lib: LibmapsLibrary) =>
  lib.floors.flatMap((f) => f.locations.filter((l) => l.libcal?.type === 'space'));
// Five rooms on Clemons' second floor (the Georges Student Center).
const gsc = () => spaces(clemons).filter((l) => l.id.startsWith('space-15'));

describe('uvalib-floorplan: availability for a chosen time (#92)', function () {
  this.timeout(20000);
  afterEach(async () => {
    await setViewport({ width: 900, height: 700 });
    await emulateMedia({ forcedColors: 'none' });
  });

  for (const mode of MODES) {
    describe(mode, () => {
      it('takes { status, label, freeTimes }: badges, names, key, filter and free times', async () => {
        const [a, b, c] = gsc();
        const el = await make(
          `<uvalib-floorplan ${attr(mode)} availability-label="Free 2–3 pm Sunday"></uvalib-floorplan>`,
          {
            data: clemons,
            floor: 'georges-student-center',
            availability: {
              [a!.libcal!.id]: {
                status: 'available',
                label: 'Free until 5pm',
                freeTimes: [
                  // Out of order, a wall time without an offset, and one that is no window.
                  { start: '2026-12-20T16:00', end: '2026-12-20T17:00' },
                  { start: '2026-12-20T14:00:00-05:00', end: '2026-12-20T15:30:00-05:00' },
                  { start: '2026-12-20T18:00', end: '2026-12-20T17:00' },
                  { start: 'soon', end: 'later' },
                ],
              },
              [b!.libcal!.id]: { status: 'busy', freeTimes: [] },
              // The old form keeps working beside the new one.
              [c!.libcal!.id]: 'closed',
            },
          },
        );
        const pin = (id: string) =>
          root(el).querySelector<HTMLButtonElement>(`.fp-pin[data-loc="${id}"]`)!;
        expect(pin(a!.id).getAttribute('aria-label')).to.include('Available, Free until 5pm');
        expect(pin(b!.id).getAttribute('aria-label')).to.include('Booked');
        expect(pin(c!.id).getAttribute('aria-label')).to.include('Closed');
        // The key and the filter say which time it is.
        expect(text(root(el).querySelector('.fp-legend-caption'))).to.equal('Free 2–3 pm Sunday:');
        expect(root(el).querySelector('.fp-legend')!.getAttribute('aria-label')).to.equal(
          'Availability key, Free 2–3 pm Sunday',
        );
        const chip = [...root(el).querySelectorAll<HTMLButtonElement>('.fp-chip')].find((x) =>
          text(x).includes('only'),
        )!;
        expect(text(chip)).to.equal('Free 2–3 pm Sunday only');

        // Details: the space's label (the state in words for screen readers), its free times in
        // New York time, in order, the bad ones left out.
        el.locate(a!.id);
        await el.updateComplete;
        const card = root(el).querySelector('.fp-card')!;
        const badge = card.querySelector('.fp-avail')!;
        expect(text(badge)).to.equal('Available: Free until 5pm');
        expect(text(badge.querySelector('.visually-hidden'))).to.equal('Available:');
        expect(text(card.querySelector('.fp-free-times strong'))).to.equal(
          'Free times Sunday, December 20',
        );
        expect([...card.querySelectorAll('.fp-free-list li')].map((li) => text(li))).to.deep.equal([
          '2pm–3:30pm',
          '4pm–5pm',
        ]);
        el.locate(b!.id);
        await el.updateComplete;
        expect(text(root(el).querySelector('.fp-card .fp-free-times'))).to.equal('No free times.');
        await expectNoAxeViolations(el);
        await inDarkMode(() => expectNoAxeViolations(el));

        // The filter goes by the state.
        chip.click();
        await el.updateComplete;
        el.locate(a!.id);
        await el.updateComplete;
        const pinsOn = [...root(el).querySelectorAll<HTMLButtonElement>('.fp-pin:not(:disabled)')];
        expect(pinsOn.map((p) => p.dataset.loc)).to.include(a!.id);
        expect(pinsOn.map((p) => p.dataset.loc)).to.not.include(b!.id);
      });

      it('free times today say today; the select event keeps availability a state', async () => {
        const [a] = gsc();
        const now = new Date();
        const start = new Date(now.getTime() + 3600000).toISOString();
        const end = new Date(now.getTime() + 7200000).toISOString();
        const el = await make(`<uvalib-floorplan ${attr(mode)}></uvalib-floorplan>`, {
          data: clemons,
          availability: (id) =>
            id === a!.libcal!.id
              ? { status: 'available', label: 'x'.repeat(200), freeTimes: [{ start, end }] }
              : undefined,
        });
        const got = new Promise<CustomEvent>((r) =>
          el.addEventListener('uvalib-floorplan-select', (e) => r(e as CustomEvent), {
            once: true,
          }),
        );
        el.locate(a!.id);
        const { detail } = await got;
        expect(detail.availability).to.equal('available');
        expect(detail.freeTimes).to.deep.equal([{ start, end }]);
        // A label is one line's worth.
        expect(detail.availabilityLabel.length).to.equal(60);
        await el.updateComplete;
        const strong = text(root(el).querySelector('.fp-card .fp-free-times strong'));
        // Today in New York (the run may straddle New York's midnight: either is right).
        expect(strong).to.match(/^Free times (today|\w+day, \w+ \d+)$/);
      });

      it('free times keep their look in forced colours', async () => {
        const [a] = gsc();
        const el = await make(`<uvalib-floorplan ${attr(mode)}></uvalib-floorplan>`, {
          data: clemons,
          availability: {
            [a!.libcal!.id]: {
              status: 'available',
              freeTimes: [{ start: '2026-12-20T14:00', end: '2026-12-20T15:00' }],
            },
          },
        });
        el.locate(a!.id);
        await el.updateComplete;
        await emulateMedia({ forcedColors: 'active' });
        if (!matchMedia('(forced-colors: active)').matches) return;
        const li = root(el).querySelector<HTMLElement>('.fp-free-list li')!;
        expect(getComputedStyle(li).borderTopStyle).to.equal('solid');
      });
    });
  }
});
