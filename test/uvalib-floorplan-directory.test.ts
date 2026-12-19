import { expect, fixture, waitUntil } from '@open-wc/testing';
import { sendKeys } from '@web/test-runner-commands';
import '../src/components/uvalib-floorplan/uvalib-floorplan.js';
import type {
  FloorplanData,
  UvalibFloorplan,
} from '../src/components/uvalib-floorplan/UvalibFloorplan.js';
import { expectNoAxeViolations } from './helpers/axe.js';
import { TAB } from './helpers/engine.js';

const data: FloorplanData = {
  building: 'Test Library',
  floors: [
    {
      id: 'main',
      label: 'Main floor',
      locations: [
        { id: 'entry', name: 'Library entrance', kind: 'entrance', x: 100, y: 100 },
        {
          id: 'room',
          name: 'Group study room',
          kind: 'room',
          x: 450,
          y: 220,
          reservable: true,
          capacity: 6,
          libcal: { type: 'space', id: 101, shape: 'room' },
        },
      ],
    },
    {
      id: 'upper',
      label: 'Upper floor',
      shortLabel: '2',
      locations: [
        {
          id: 'stacks',
          name: 'Literature stacks',
          kind: 'stacks',
          x: 250,
          y: 160,
          callNumbers: [{ from: 'PR 1', to: 'PR 9999', shelf: 'Rows 1–8' }],
        },
      ],
    },
  ],
};

function events(el: UvalibFloorplan, type: string) {
  const seen: CustomEvent[] = [];
  el.parentElement!.addEventListener(type, (event) => seen.push(event as CustomEvent));
  return seen;
}

for (const mode of ['shadow', 'light']) {
  describe(`uvalib-floorplan directory and selection (${mode})`, () => {
    async function make() {
      const el = await fixture<UvalibFloorplan>(
        `<uvalib-floorplan book-action ${mode === 'light' ? 'no-shadow-dom' : ''}></uvalib-floorplan>`,
      );
      el.data = data;
      el.availability = { 101: 'available' };
      el.availabilityLabel = 'Friday 2–3 pm';
      await el.updateComplete;
      const root = el.shadowRoot ?? el;
      const focused = () => (el.shadowRoot ?? document).activeElement;
      const spaces = () =>
        [...root.querySelectorAll<HTMLButtonElement>('.fp-tab-btn')].find((button) =>
          button.textContent?.includes('Spaces'),
        )!;
      return { el, root, focused, spaces };
    }

    it('reaches booking and directions by keyboard from the map skip button', async () => {
      const { el, root, focused } = await make();
      const selected = events(el, 'uvalib-floorplan-select');
      const bookings = events(el, 'uvalib-floorplan-book');
      el.addEventListener('uvalib-floorplan-book', (event) => event.preventDefault());
      root.querySelector<HTMLElement>('.fp-skip')!.focus();
      await sendKeys({ press: 'Enter' });
      const panel = root.querySelector<HTMLElement>('.fp-panel')!;
      expect(focused()).to.equal(panel);
      const row = panel.querySelector<HTMLButtonElement>('.fp-dir-btn[data-loc="room"]')!;
      for (let i = 0; i < 10 && focused() !== row; i++) {
        await sendKeys({ press: TAB });
        expect(panel.contains(focused()), 'keyboard focus stays in the text controls').to.equal(
          true,
        );
      }
      expect(focused()).to.equal(row);
      await sendKeys({ press: 'Enter' });
      await el.updateComplete;
      expect(focused()).to.equal(panel.querySelector('[role="heading"]'));
      expect(focused()?.textContent?.trim()).to.equal('Group study room');
      for (const detail of ['Test Library', 'Main floor', 'Seats 6', 'Available', 'Friday 2–3 pm'])
        expect(panel.textContent).to.include(detail);
      expect(selected.map((e) => e.detail.location.id)).to.deep.equal(['room']);

      await sendKeys({ press: TAB });
      expect(focused()?.textContent?.trim()).to.equal('Book this space');
      await sendKeys({ press: 'Enter' });
      expect(
        bookings.map((e) => [e.detail.id, e.detail.floor.id, e.detail.libcalId]),
      ).to.deep.equal([['room', 'main', 101]]);
      await sendKeys({ press: TAB });
      expect(focused()?.textContent?.trim()).to.equal('Directions to here');
      await sendKeys({ press: 'Enter' });
      await waitUntil(() => !!panel.querySelector('.fp-step-btn'));
      expect(panel.querySelector<HTMLSelectElement>('[id$="-to"]')?.value).to.equal('room');
      expect(panel.contains(focused()), 'directions keep keyboard focus').to.equal(true);
      await expectNoAxeViolations(el);
    });

    it('keeps a map or host selection pressed in Spaces and on the active floor', async () => {
      const { el, root, spaces } = await make();
      const selected = events(el, 'uvalib-floorplan-select');
      const floors = events(el, 'uvalib-floorplan-floor-change');
      const checkSelection = async (id: string, name: string) => {
        await el.updateComplete;
        expect(el.selected).to.equal(id);
        expect(root.querySelector('.fp-card-title')?.textContent?.trim()).to.equal(name);
        expect(
          root.querySelector('.fp-pin[aria-pressed="true"]')?.getAttribute('data-loc'),
        ).to.equal(id);
        spaces().click();
        await el.updateComplete;
        expect(
          [...root.querySelectorAll('.fp-dir-btn[aria-pressed="true"]')].map((r) =>
            r.getAttribute('data-loc'),
          ),
        ).to.deep.equal([id]);
      };

      root.querySelector<HTMLButtonElement>('.fp-pin[data-loc="room"]')!.click();
      await checkSelection('room', 'Group study room');
      expect(el.locate('stacks')).to.equal(true);
      await checkSelection('stacks', 'Literature stacks');
      expect(floors.map((e) => e.detail.floorId)).to.deep.equal(['upper']);
      el.setAttribute('selected', 'entry');
      await checkSelection('entry', 'Library entrance');
      expect(el.floor).to.equal('main');
      expect(selected.map((e) => [e.detail.location.id, e.detail.floor.id])).to.deep.equal([
        ['room', 'main'],
        ['stacks', 'upper'],
      ]);
      expect(selected.every((e) => e.composed && e.bubbles)).to.equal(true);
      await expectNoAxeViolations(el);
    });

    it('searches by name and call number with matching directory, details and events', async () => {
      const { el, root, focused, spaces } = await make();
      const selected = events(el, 'uvalib-floorplan-select');
      const numbers = events(el, 'uvalib-floorplan-call-number');
      const search = root.querySelector<HTMLInputElement>('input[type="search"]')!;
      async function submit(value: string) {
        search.focus();
        search.value = value;
        search.dispatchEvent(new Event('input', { bubbles: true }));
        await el.updateComplete;
        await sendKeys({ press: 'Enter' });
        await el.updateComplete;
      }

      await submit('group study');
      const matches = root.querySelectorAll<HTMLButtonElement>('.fp-dir-btn');
      expect(matches.length).to.equal(1);
      matches[0]!.click();
      await el.updateComplete;
      expect(el.selected).to.equal('room');
      await submit('PR 6029');
      expect(el.selected).to.equal('stacks');
      expect(el.floor).to.equal('upper');
      expect(focused()).to.equal(root.querySelector('.fp-card-title'));
      expect(root.querySelector('.fp-ranges .is-matched')?.textContent).to.include('Rows 1–8');
      expect(root.querySelector('.fp-pin[aria-pressed="true"]')?.getAttribute('data-loc')).to.equal(
        'stacks',
      );
      expect(selected.map((e) => e.detail.location.id)).to.deep.equal(['room', 'stacks']);
      expect(selected[1]!.detail.matchedRange.from).to.equal('PR 1');
      expect(numbers.at(-1)?.detail).to.include({
        locationId: 'stacks',
        floorId: 'upper',
        status: 'found',
      });
      spaces().click();
      await el.updateComplete;
      const match = root.querySelector('.fp-dir-btn[aria-pressed="true"]');
      expect(match?.getAttribute('data-loc')).to.equal('stacks');
      expect(match?.textContent).to.include('PR 1');
      expect(match?.textContent).to.include('Upper floor');
    });
  });
}
