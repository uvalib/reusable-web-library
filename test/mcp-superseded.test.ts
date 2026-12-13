// MCP audit, finding 3: each tool call mounts a new App view and the older ones stay live, so
// an App makes a superseded view inert (`inert` on its root). Under `inert` the selection and
// confirm components must take no input (pointer, keyboard), fire no event and, for
// <uvalib-confirm>, announce nothing, even when the app still sets its state.
import { expect, fixture, nextFrame } from '@open-wc/testing';
import { resetMouse, sendKeys, sendMouse } from '@web/test-runner-commands';
import '../src/components/uvalib-confirm/uvalib-confirm.js';
import '../src/components/uvalib-time-slots/uvalib-time-slots.js';
import '../src/components/uvalib-tree/uvalib-tree.js';
import '../src/components/uvalib-card/uvalib-card.js';
import '../src/components/uvalib-card-grid/uvalib-card-grid.js';
import type { UvalibConfirm } from '../src/components/uvalib-confirm/UvalibConfirm.js';
import type {
  TimeSlotItem,
  UvalibTimeSlots,
} from '../src/components/uvalib-time-slots/UvalibTimeSlots.js';
import type { UvalibTree } from '../src/components/uvalib-tree/UvalibTree.js';

const root = (el: Element): ParentNode => el.shadowRoot ?? el;
const text = (n: Element | null) => (n?.textContent ?? '').replace(/\s+/g, ' ').trim();

function deepActive(): Element | null {
  let a = document.activeElement;
  while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement;
  return a;
}

/** A real click at the middle of `el` (an inert element is not a hit-test target). */
async function clickOn(el: Element) {
  const r = el.getBoundingClientRect();
  await sendMouse({
    type: 'click',
    position: [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)],
  });
}

/** Every event of `types` that reaches the document. */
function record(types: string[]) {
  const got: string[] = [];
  const on = (e: Event) => got.push(e.type);
  for (const t of types) document.addEventListener(t, on, true);
  return {
    got,
    stop: () => types.forEach((t) => document.removeEventListener(t, on, true)),
  };
}

afterEach(() => resetMouse());

for (const mode of ['shadow', 'no-shadow-dom'] as const) {
  const attr = mode === 'no-shadow-dom' ? 'no-shadow-dom' : '';

  describe(`an inert (superseded) <uvalib-confirm> (${mode})`, () => {
    const make = async () => {
      const view = await fixture<HTMLElement>(
        `<main><uvalib-confirm ${attr} heading="Book Room 314"><span slot="item">Room 314</span></uvalib-confirm></main>`,
      );
      const el = view.querySelector<UvalibConfirm>('uvalib-confirm')!;
      await el.updateComplete;
      await nextFrame();
      const button = (cls: string) => root(el).querySelector<HTMLButtonElement>(`.btn.${cls}`)!;
      return { view, el, primary: button('primary'), cancel: button('secondary') };
    };
    const live = async (el: Element) => {
      await new Promise((r) => setTimeout(r, 120));
      return [...root(el).querySelectorAll('[role="status"], [role="alert"]')].map(text).join('');
    };

    it('cannot be confirmed or cancelled by click, keyboard or a scripted click()', async () => {
      const { view, el, primary, cancel } = await make();
      view.inert = true;
      const events = record(['uvalib-confirm', 'uvalib-confirm-cancel', 'uvalib-confirm-close']);
      try {
        await clickOn(primary);
        await clickOn(cancel);
        // It cannot take focus, so Enter and Space go nowhere near it.
        primary.focus();
        expect(deepActive() === primary).to.equal(false);
        await sendKeys({ press: 'Enter' });
        await sendKeys({ press: 'Space' });
        // Scripts are not stopped by inert: the panel guards itself.
        primary.click();
        cancel.click();
        await el.updateComplete;
        expect(events.got).to.deep.equal([]);
        expect(el.state).to.equal('idle');
        expect(text(primary)).to.equal('Confirm');
      } finally {
        events.stop();
      }
    });

    it('announces nothing when the app still sets its state', async () => {
      const { view, el } = await make();
      view.inert = true;
      for (const s of ['busy', 'done', 'failed', 'unknown'] as const) {
        el.state = s;
        await el.updateComplete;
        expect(await live(el), s).to.equal('');
      }
    });

    it('slotted into an inert part of another shadow root, it does nothing either', async () => {
      if (!customElements.get('test-inert-wrapper'))
        customElements.define(
          'test-inert-wrapper',
          class extends HTMLElement {
            constructor() {
              super();
              this.attachShadow({ mode: 'open' }).innerHTML = '<div inert><slot></slot></div>';
            }
          },
        );
      const wrap = await fixture<HTMLElement>(
        `<test-inert-wrapper><uvalib-confirm ${attr} heading="Book"><span slot="item">Room 314</span></uvalib-confirm></test-inert-wrapper>`,
      );
      const el = wrap.querySelector<UvalibConfirm>('uvalib-confirm')!;
      await el.updateComplete;
      const events = record(['uvalib-confirm']);
      try {
        root(el).querySelector<HTMLButtonElement>('.btn.primary')!.click();
        await el.updateComplete;
        expect(events.got).to.deep.equal([]);
        expect(el.state).to.equal('idle');
      } finally {
        events.stop();
      }
    });

    it('made inert just after the app set an outcome: the pending announcement is dropped', async () => {
      const { view, el } = await make();
      el.state = 'done';
      await el.updateComplete;
      view.inert = true; // before the panel's short clear-then-write delay
      expect(await live(el)).to.equal('');
    });

    it('works again once the view is no longer inert', async () => {
      const { view, el, primary } = await make();
      view.inert = true;
      view.inert = false;
      const events = record(['uvalib-confirm']);
      try {
        await clickOn(primary);
        await el.updateComplete;
        expect(events.got).to.deep.equal(['uvalib-confirm']);
        expect(el.state).to.equal('busy');
        expect(await live(el)).to.equal('Working…');
      } finally {
        events.stop();
      }
    });
  });
}

describe('inert (superseded) selection views', () => {
  it('<uvalib-time-slots>: a click on a free slot changes nothing and fires no change', async () => {
    const view = await fixture<HTMLElement>(
      `<main style="width: 760px"><uvalib-time-slots view="grid" label="Rooms"></uvalib-time-slots></main>`,
    );
    const el = view.querySelector<UvalibTimeSlots>('uvalib-time-slots')!;
    el.rules = { slotMinutes: 30, minMinutes: 60, maxMinutes: 120 };
    const slots = ['09:00', '09:30', '10:00', '10:30'].map((t) => ({
      start: `2026-12-14T${t}`,
      status: 'free' as const,
    }));
    el.items = [{ id: 'r314', name: 'Room 314', slots }] as TimeSlotItem[];
    await el.updateComplete;
    view.inert = true;
    const events = record(['change']);
    try {
      const cell = root(el).querySelector<HTMLElement>('tbody [role="gridcell"]')!;
      await clickOn(cell);
      await sendKeys({ press: 'Enter' });
      await el.updateComplete;
      expect(events.got).to.deep.equal([]);
      expect(el.selection ?? null).to.equal(null);
    } finally {
      events.stop();
    }
  });

  it('<uvalib-tree checkboxes>: a click on a box checks nothing', async () => {
    const view = await fixture<HTMLElement>(
      `<main><uvalib-tree checkboxes label="Finding aid"></uvalib-tree></main>`,
    );
    const el = view.querySelector<UvalibTree>('uvalib-tree')!;
    el.nodes = [
      { id: 'b1', label: 'Box 1' },
      { id: 'b2', label: 'Box 2' },
    ];
    await el.updateComplete;
    view.inert = true;
    const events = record(['uvalib-tree-selection-change', 'uvalib-tree-activate']);
    try {
      await clickOn(root(el).querySelector('.box')!);
      await clickOn(root(el).querySelector('.row')!);
      await sendKeys({ press: 'Space' });
      await el.updateComplete;
      expect(events.got).to.deep.equal([]);
      expect(el.selected).to.deep.equal([]);
    } finally {
      events.stop();
    }
  });

  it('a selectable <uvalib-card>: a click on its checkbox selects nothing', async () => {
    const view = await fixture<HTMLElement>(
      `<main><uvalib-card-grid selectable><uvalib-card selectable item-id="a"><span slot="heading">A book</span>1836</uvalib-card></uvalib-card-grid></main>`,
    );
    const card = view.querySelector('uvalib-card')! as HTMLElement & {
      selected: boolean;
      updateComplete: Promise<boolean>;
    };
    await card.updateComplete;
    view.inert = true;
    const events = record(['uvalib-selection-change']);
    try {
      await clickOn(root(card).querySelector('input[type="checkbox"]')!);
      await sendKeys({ press: 'Space' });
      await card.updateComplete;
      expect(events.got).to.deep.equal([]);
      expect(card.selected).to.equal(false);
    } finally {
      events.stop();
    }
  });
});
