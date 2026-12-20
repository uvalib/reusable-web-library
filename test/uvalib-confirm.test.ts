// <uvalib-confirm> (issue #70): a review-and-confirm panel the app drives with events and state.
import { expect, fixture, nextFrame } from '@open-wc/testing';
import { emulateMedia, sendKeys, setViewport } from '@web/test-runner-commands';
import '../src/components/uvalib-confirm/uvalib-confirm.js';
import type {
  ConfirmDetail,
  ConfirmDismissDetail,
  ConfirmItem,
  ConfirmRemoveDetail,
  ConfirmResults,
  UvalibConfirm,
} from '../src/components/uvalib-confirm/UvalibConfirm.js';
import { expectNoAxeViolations } from './helpers/axe.js';
import { SHIFT_TAB, TAB } from './helpers/engine.js';
import { recordAnalytics } from './helpers/analytics.js';
import { inDarkMode } from './helpers/dark.js';

/** Longer than the panel's guard on Try again after a failure. */
const pastGuard = () => new Promise((r) => setTimeout(r, 550));

const root = (el: Element): ParentNode => el.shadowRoot ?? el;
const q = <T extends Element = HTMLElement>(el: Element, sel: string) =>
  root(el).querySelector<T>(sel)!;
const primary = (el: Element) => q<HTMLButtonElement>(el, '.btn.primary');
const cancelBtn = (el: Element) => q<HTMLButtonElement>(el, '.btn.secondary');
const panel = (el: Element) => q(el, '.panel');
const text = (n: Element | null) => (n?.textContent ?? '').replace(/\s+/g, ' ').trim();

function deepActive(): Element | null {
  let a = document.activeElement;
  while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement;
  return a;
}

/** The live regions' text, after the panel's short clear-then-write delay. */
async function live(el: Element): Promise<{ polite: string; assertive: string }> {
  await new Promise((r) => setTimeout(r, 120));
  await (el as UvalibConfirm).updateComplete;
  const all = (role: string) =>
    [...root(el).querySelectorAll(`[role="${role}"]`)]
      .map(text)
      .join('|')
      .replace(/^\||\|$/g, '');
  return { polite: all('status'), assertive: all('alert') };
}

const SUMMARY = `
  <span slot="item">Group study room 301</span>
  <span slot="place">Clemons Library</span>
  <time slot="time" datetime="2026-12-14T14:00">Monday 14 December, 2–3 pm</time>
  <ul slot="rules"><li>Cancel by noon if you cannot come.</li></ul>
  <p slot="done"><a href="#my-account">See your bookings</a></p>`;

for (const mode of ['shadow', 'no-shadow-dom'] as const) {
  const attr = mode === 'no-shadow-dom' ? 'no-shadow-dom' : '';

  describe(`uvalib-confirm inline (${mode})`, () => {
    let opener: HTMLButtonElement;
    const make = async (attrs = '', inner = SUMMARY) => {
      const wrap = await fixture<HTMLDivElement>(
        `<div><button id="opener" type="button">Book</button><uvalib-confirm ${attr} heading="Book this room" ${attrs}>${inner}</uvalib-confirm><button id="other" type="button">Other</button></div>`,
      );
      opener = wrap.querySelector('#opener')!;
      const el = wrap.querySelector<UvalibConfirm>('uvalib-confirm')!;
      await el.updateComplete;
      await nextFrame();
      return el;
    };
    afterEach(() => setViewport({ width: 800, height: 600 }));

    it('shows the summary as terms (only the filled ones), the rules and two buttons', async () => {
      const el = await make();
      const rows = [...root(el).querySelectorAll<HTMLElement>('.row')].filter((r) => !r.hidden);
      expect(rows.map((r) => text(r.querySelector('dt')))).to.deep.equal(['What', 'Where', 'When']);
      expect(text(q(el, '.heading'))).to.equal('Book this room');
      expect(q(el, '.heading').localName).to.equal('h2');
      expect(q(el, '.rules').hidden).to.equal(false);
      expect(text(primary(el))).to.equal('Confirm');
      expect(text(cancelBtn(el))).to.equal('Cancel');
      expect(primary(el).type).to.equal('button');
      for (const o of root(el).querySelectorAll<HTMLElement>('.outcome'))
        expect(o.hidden).to.equal(true);
      if (mode === 'no-shadow-dom')
        expect(q(el, '[data-region="item"]').textContent).to.contain('Group study room 301');
    });

    it('show() focuses the heading; Cancel fires cancel, hides the panel and returns focus', async () => {
      const el = await make();
      opener.focus();
      el.show();
      await el.updateComplete;
      await nextFrame();
      expect(deepActive() === q(el, '.heading')).to.equal(true);
      const seen: ConfirmDismissDetail[] = [];
      el.addEventListener('uvalib-confirm-cancel', (e) =>
        seen.push((e as CustomEvent<ConfirmDismissDetail>).detail),
      );
      cancelBtn(el).focus();
      cancelBtn(el).click();
      await el.updateComplete;
      await nextFrame();
      expect(seen).to.deep.equal([{ reason: 'button' }]);
      expect(panel(el).hidden).to.equal(true);
      expect(deepActive() === opener).to.equal(true);
    });

    it('a canceled cancel event keeps the panel', async () => {
      const el = await make();
      el.addEventListener('uvalib-confirm-cancel', (e) => e.preventDefault());
      cancelBtn(el).click();
      await el.updateComplete;
      expect(panel(el).hidden).to.equal(false);
    });

    it('Confirm goes busy at once; a second press does nothing; busy is announced politely', async () => {
      const el = await make();
      const seen: ConfirmDetail[] = [];
      el.addEventListener('uvalib-confirm', (e) =>
        seen.push((e as CustomEvent<ConfirmDetail>).detail),
      );
      primary(el).click();
      expect(el.state).to.equal('busy');
      primary(el).click();
      await el.updateComplete;
      primary(el).click();
      cancelBtn(el).click();
      expect(seen).to.deep.equal([{ attempt: 1, retry: false }]);
      expect(primary(el).getAttribute('aria-disabled')).to.equal('true');
      expect(cancelBtn(el).getAttribute('aria-disabled')).to.equal('true');
      // The busy status is not inside an aria-busy container (which may hold its updates back).
      expect(root(el).querySelector('[aria-busy="true"]')).to.equal(null);
      expect(el.hasAttribute('state')).to.equal(true);
      expect((await live(el)).polite).to.equal('Working…');
      expect(panel(el).hidden).to.equal(false);
    });

    it('a canceled confirm event goes back to the state before', async () => {
      const el = await make();
      el.addEventListener('uvalib-confirm', (e) => e.preventDefault());
      primary(el).click();
      expect(el.state).to.equal('idle');
    });

    it('done with focus in the panel: focus moves to the outcome; Close replaces the buttons', async () => {
      const el = await make('message="Booking reference 4417."');
      primary(el).focus();
      primary(el).click();
      await el.updateComplete;
      el.state = 'done';
      await el.updateComplete;
      const box = q(el, '.outcome-done');
      expect(box.hidden).to.equal(false);
      expect(text(box.querySelector('p'))).to.equal('Done. Booking reference 4417.');
      expect(box.querySelector<HTMLElement>('[data-region="done"]')!.hidden).to.equal(false);
      expect(box.classList.contains('uvalib-message--success')).to.equal(true);
      expect(deepActive() === box).to.equal(true);
      expect(text(primary(el))).to.equal('Close');
      expect(cancelBtn(el).hidden).to.equal(true);
      // Read on focus, so not repeated by a live region.
      expect(await live(el)).to.deep.equal({ polite: '', assertive: '' });
      let closed = 0;
      el.addEventListener('uvalib-confirm-close', () => closed++);
      primary(el).click();
      expect(closed).to.equal(1);
    });

    it('failed: focus stays on Try again, the reason is announced assertively, and retry fires', async () => {
      const el = await make();
      const seen: ConfirmDetail[] = [];
      el.addEventListener('uvalib-confirm', (e) =>
        seen.push((e as CustomEvent<ConfirmDetail>).detail),
      );
      primary(el).focus();
      primary(el).click();
      await el.updateComplete;
      el.message = 'The room was booked by someone else.';
      el.state = 'failed';
      await el.updateComplete;
      expect(deepActive() === primary(el)).to.equal(true);
      expect(text(primary(el))).to.equal('Try again');
      expect(q(el, '.outcome-failed').classList.contains('uvalib-message--error')).to.equal(true);
      expect((await live(el)).assertive).to.equal(
        'That did not go through. The room was booked by someone else.',
      );
      await pastGuard();
      primary(el).click();
      expect(seen).to.deep.equal([
        { attempt: 1, retry: false },
        { attempt: 2, retry: true },
      ]);
    });

    it('with focus elsewhere: done is polite, unknown assertive with what to check', async () => {
      const el = await make();
      primary(el).click();
      await el.updateComplete;
      (el.parentElement!.querySelector('#other') as HTMLElement).focus();
      el.state = 'done';
      await el.updateComplete;
      expect(await live(el)).to.deep.equal({ polite: 'Done.', assertive: '' });
      el.state = 'unknown';
      await el.updateComplete;
      const l = await live(el);
      expect(l.polite).to.equal('');
      expect(l.assertive).to.equal(
        'We could not tell whether that went through. Check before you try again, so it is not done twice.',
      );
      expect(q(el, '.outcome-unknown').classList.contains('uvalib-message--warning')).to.equal(
        true,
      );
    });

    it('the focused outcome is a group named by its text', async () => {
      const el = await make('message="Booking reference 4417."');
      primary(el).focus();
      primary(el).click();
      await el.updateComplete;
      el.state = 'unknown';
      await el.updateComplete;
      const box = q(el, '.outcome-unknown');
      expect(deepActive() === box).to.equal(true);
      expect(box.getAttribute('role')).to.equal('group');
      const name = root(el).querySelector(`#${box.getAttribute('aria-labelledby')}`);
      expect(text(name)).to.equal(
        'We could not tell whether that went through. Booking reference 4417.',
      );
    });

    it('a press right after a failure (a held Enter) does not retry; a repeat key is ignored', async () => {
      const el = await make();
      let fired = 0;
      el.addEventListener('uvalib-confirm', () => fired++);
      primary(el).focus();
      primary(el).click();
      await el.updateComplete;
      el.state = 'failed';
      await el.updateComplete;
      primary(el).click();
      const repeat = new KeyboardEvent('keydown', { key: 'Enter', repeat: true, cancelable: true });
      primary(el).dispatchEvent(repeat);
      expect(repeat.defaultPrevented).to.equal(true);
      expect(fired).to.equal(1);
      expect(el.state).to.equal('failed');
      await pastGuard();
      primary(el).click();
      expect(fired).to.equal(2);
    });

    it('focus on slotted content counts as in the panel', async () => {
      const el = await make('', `${SUMMARY}<a href="#terms" id="terms">Booking terms</a>`);
      primary(el).click();
      await el.updateComplete;
      el.querySelector<HTMLElement>('#terms')!.focus();
      el.state = 'done';
      await el.updateComplete;
      expect(deepActive() === q(el, '.outcome-done')).to.equal(true);
    });

    it('a state that is not a state is ignored with a warning (Confirm stays inert)', async () => {
      const el = await make();
      primary(el).click();
      await el.updateComplete;
      const orig = console.warn;
      const warns: string[] = [];
      console.warn = (...a: unknown[]) => void warns.push(a.join(' '));
      try {
        el.state = 'oops' as never;
        await el.updateComplete;
      } finally {
        console.warn = orig;
      }
      expect(el.state).to.equal('busy');
      expect(primary(el).getAttribute('aria-disabled')).to.equal('true');
      expect(warns.length).to.equal(1);
    });

    it('a canceled confirm event does not use up the attempt number', async () => {
      const el = await make();
      const seen: ConfirmDetail[] = [];
      el.addEventListener('uvalib-confirm', (e) => e.preventDefault(), { once: true });
      el.addEventListener('uvalib-confirm', (e) => {
        if (!e.defaultPrevented) seen.push((e as CustomEvent<ConfirmDetail>).detail);
      });
      primary(el).click();
      primary(el).click();
      expect(seen).to.deep.equal([{ attempt: 1, retry: false }]);
    });

    it('show() draws the focus ring on the heading', async () => {
      const el = await make();
      el.show(opener);
      await el.updateComplete;
      await nextFrame();
      expect(q(el, '.heading').matches(':focus-visible')).to.equal(true);
    });

    it('announces nothing on the first render, even in an outcome', async () => {
      const el = await make('state="done"');
      expect(await live(el)).to.deep.equal({ polite: '', assertive: '' });
      expect(q(el, '.outcome-done').hidden).to.equal(false);
    });

    it('a hidden panel still announces its outcome (on the host)', async () => {
      const el = await make();
      primary(el).click();
      await el.updateComplete;
      el.hide();
      await el.updateComplete;
      el.message = 'Card declined.';
      el.state = 'failed';
      await el.updateComplete;
      expect((await live(el)).assertive).to.equal('That did not go through. Card declined.');
    });

    it('keyboard: Tab from the heading reaches Confirm then Cancel; Enter confirms', async () => {
      const el = await make();
      el.show(opener);
      await el.updateComplete;
      await nextFrame();
      let fired = 0;
      el.addEventListener('uvalib-confirm', () => fired++);
      await sendKeys({ press: TAB });
      expect(deepActive() === primary(el)).to.equal(true);
      await sendKeys({ press: TAB });
      expect(deepActive() === cancelBtn(el)).to.equal(true);
      await sendKeys({ press: SHIFT_TAB });
      await sendKeys({ press: 'Enter' });
      await sendKeys({ press: 'Enter' });
      expect(fired).to.equal(1);
    });

    it('reports confirm, retry and cancel, never text; nothing for a canceled event', async () => {
      const rec = recordAnalytics();
      try {
        const el = await make('message="Secret reason"');
        await nextFrame();
        expect(rec.events).to.deep.equal([]);
        primary(el).click();
        await el.updateComplete;
        el.state = 'failed';
        await el.updateComplete;
        await pastGuard();
        primary(el).click();
        await el.updateComplete;
        el.state = 'failed';
        await el.updateComplete;
        cancelBtn(el).click();
        const vetoed = await make();
        vetoed.addEventListener('uvalib-confirm', (e) => e.preventDefault());
        primary(vetoed).click();
        expect(rec.of('uvalib-analytics-event').map((d) => d.event)).to.deep.equal([
          ['uvalib-confirm', 'confirm'],
          ['uvalib-confirm', 'retry'],
          ['uvalib-confirm', 'cancel'],
        ]);
        expect(JSON.stringify(rec.events)).to.not.match(/Secret|study room|Clemons/);
      } finally {
        rec.restore();
      }
    });

    for (const s of ['idle', 'busy', 'done', 'failed', 'unknown'] as const)
      it(`passes axe in light and dark (${s})`, async () => {
        const el = await make(`state="${s}" message="Reference 4417."`);
        await expectNoAxeViolations(el.parentElement!);
        await inDarkMode(async () => {
          await nextFrame();
          await expectNoAxeViolations(el.parentElement!);
        });
      });

    it('fits 320px with no sideways scroll, buttons 44px tall', async () => {
      await setViewport({ width: 320, height: 640 });
      const el = await make('state="unknown"');
      await nextFrame();
      const p = panel(el);
      expect(p.scrollWidth).to.be.at.most(p.clientWidth + 1);
      expect(p.getBoundingClientRect().right).to.be.at.most(320);
      expect(primary(el).getBoundingClientRect().height).to.be.at.least(44);
    });

    it('forced colors: the panel edge and the buttons keep system colours', async () => {
      const el = await make();
      await emulateMedia({ forcedColors: 'active' });
      try {
        await nextFrame();
        const cs = getComputedStyle(panel(el));
        expect(cs.borderTopStyle).to.equal('solid');
        expect(getComputedStyle(primary(el)).borderTopStyle).to.equal('solid');
      } finally {
        await emulateMedia({ forcedColors: 'none' });
      }
    });
  });

  describe(`uvalib-confirm modal (${mode})`, () => {
    const make = async () => {
      const wrap = await fixture<HTMLDivElement>(
        `<div><button id="opener" type="button">Renew</button><uvalib-confirm ${attr} modal heading="Renew this item"><span slot="item">The Lost World</span></uvalib-confirm></div>`,
      );
      const el = wrap.querySelector<UvalibConfirm>('uvalib-confirm')!;
      await el.updateComplete;
      return { el, opener: wrap.querySelector<HTMLButtonElement>('#opener')! };
    };
    const dialogOf = (el: Element) =>
      q<HTMLElement & { open: boolean; updateComplete: Promise<unknown> }>(el, 'uvalib-dialog');
    const settle = async (el: UvalibConfirm) => {
      await el.updateComplete;
      await dialogOf(el).updateComplete;
      await nextFrame();
    };

    afterEach(() => {
      for (const d of document.querySelectorAll('uvalib-confirm')) (d as UvalibConfirm).hide();
    });

    it('opens in a <uvalib-dialog> named by the heading, with no second Close button', async () => {
      const { el, opener } = await make();
      opener.focus();
      el.show(opener);
      await settle(el);
      const dlg = dialogOf(el);
      expect(dlg.open).to.equal(true);
      expect(el.open).to.equal(true);
      expect(dlg.getAttribute('label')).to.equal('Renew this item');
      const close = dlg.shadowRoot!.querySelector<HTMLElement>('.dlg-close')!;
      expect(getComputedStyle(close).display).to.equal('none');
      expect(root(el).querySelector('.heading')).to.equal(null);
      expect(within(dlg, deepActive())).to.equal(true);
    });

    it('Escape cancels it (reason escape) and returns focus to the opener', async () => {
      const { el, opener } = await make();
      opener.focus();
      el.show(opener);
      await settle(el);
      const seen: ConfirmDismissDetail[] = [];
      el.addEventListener('uvalib-confirm-cancel', (e) =>
        seen.push((e as CustomEvent<ConfirmDismissDetail>).detail),
      );
      await sendKeys({ press: 'Escape' });
      await settle(el);
      expect(seen).to.deep.equal([{ reason: 'escape' }]);
      expect(el.open).to.equal(false);
      expect(deepActive() === opener).to.equal(true);
    });

    it('Escape while busy hides it without cancelling; the outcome is still announced', async () => {
      const { el, opener } = await make();
      el.show(opener);
      await settle(el);
      let canceled = 0;
      el.addEventListener('uvalib-confirm-cancel', () => canceled++);
      primary(el).click();
      await settle(el);
      await sendKeys({ press: 'Escape' });
      await settle(el);
      expect(canceled).to.equal(0);
      expect(el.open).to.equal(false);
      el.state = 'done';
      await el.updateComplete;
      expect((await live(el)).polite).to.equal('Done.');
    });

    it('hidden during the announcement delay: the outcome is spoken from the host', async () => {
      const { el, opener } = await make();
      el.show(opener);
      await settle(el);
      primary(el).click();
      await settle(el);
      el.state = 'failed';
      await el.updateComplete;
      el.hide(); // within the 50ms before the text is written
      await new Promise((r) => setTimeout(r, 120));
      await el.updateComplete;
      const hostAlert = [...(el.shadowRoot ?? el).children].find(
        (c) => c.getAttribute('role') === 'alert',
      )!;
      expect(text(hostAlert)).to.equal('That did not go through.');
    });

    it('opens at the heading even when the content has an autofocus control', async () => {
      const wrap = await fixture<HTMLDivElement>(
        `<div><button id="o" type="button">Renew</button><uvalib-confirm ${attr} modal heading="Renew"><label>Note <input autofocus /></label></uvalib-confirm></div>`,
      );
      const el = wrap.querySelector<UvalibConfirm>('uvalib-confirm')!;
      await el.updateComplete;
      el.show(wrap.querySelector('#o'));
      await settle(el);
      const heading = dialogOf(el).shadowRoot!.querySelector('.dlg-heading');
      expect(deepActive() === heading).to.equal(true);
      el.hide();
    });

    it('Cancel closes it; the inner dialog reports nothing to analytics', async () => {
      const rec = recordAnalytics();
      try {
        const { el, opener } = await make();
        el.show(opener);
        await settle(el);
        cancelBtn(el).click();
        await settle(el);
        expect(el.open).to.equal(false);
        expect(dialogOf(el).open).to.equal(false);
        expect(rec.of('uvalib-analytics-event').map((d) => d.event)).to.deep.equal([
          ['uvalib-confirm', 'cancel'],
        ]);
      } finally {
        rec.restore();
      }
    });

    it('passes axe while open', async () => {
      const { el, opener } = await make();
      el.show(opener);
      await settle(el);
      await new Promise((r) => setTimeout(r, 250)); // the dialog's fade-in
      await expectNoAxeViolations(dialogOf(el));
    });
  });
}

function within(host: Element, node: Node | null): boolean {
  for (let n = node; n;) {
    if (n === host) return true;
    const parent: Node | null = n.parentNode;
    n = parent instanceof ShadowRoot ? parent.host : parent;
  }
  return false;
}

describe('uvalib-confirm outcome contrast', () => {
  const channels = (c: string) => c.match(/[\d.]+/g)!.map(Number);
  const lum = (c: string) => {
    const [r, g, b] = channels(c)
      .slice(0, 3)
      .map((v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  const contrast = (a: string, b: string) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q2) => q2 - p);
    return (x! + 0.05) / (y! + 0.05);
  };
  for (const s of ['done', 'failed', 'unknown'] as const)
    it(`the ${s} message is AAA (7:1) in light and dark`, async () => {
      const el = await fixture<UvalibConfirm>(`<uvalib-confirm state="${s}"></uvalib-confirm>`);
      const box = q(el, `.outcome-${s}`);
      const check = () => {
        const cs = getComputedStyle(box);
        expect(contrast(cs.color, cs.backgroundColor)).to.be.at.least(7);
      };
      check();
      await inDarkMode(async () => {
        await nextFrame();
        check();
      });
    });
});

// List mode (issue #114): several items at once, with a result per item.
const LOANS = (): ConfirmItem[] => [
  { id: 'l1', title: 'The Lost World', detail: 'Arthur Conan Doyle', status: 'Due 2 January' },
  { id: 'l2', title: 'Middlemarch', detail: 'George Eliot', status: 'Due 4 January' },
  { id: 'l3', title: 'Beloved', detail: 'Toni Morrison', statusSlot: 'loan-l3' },
];
const RENEW = `heading="Renew {count}" noun="book" confirm-label="Renew" result-done-label="Renewed." result-failed-label="Not renewed." done-count-label="{count} renewed" failed-count-label="{count} couldn't be renewed" unknown-count-label="{count} not known"`;

/** Every text the live regions were given, in order (each write once). */
function liveLog(el: Element): string[] {
  const log: string[] = [];
  new MutationObserver(() => {
    for (const r of root(el).querySelectorAll('[role="status"], [role="alert"]')) {
      const t = text(r);
      if (t && r.getAttribute('data-logged') !== t) log.push(t);
      r.setAttribute('data-logged', t);
    }
  }).observe(root(el), { subtree: true, childList: true, characterData: true });
  return log;
}

for (const mode of ['shadow', 'no-shadow-dom'] as const) {
  const attr = mode === 'no-shadow-dom' ? 'no-shadow-dom' : '';

  describe(`uvalib-confirm list (${mode})`, () => {
    const make = async (attrs = RENEW, items: ConfirmItem[] | null = LOANS()) => {
      const wrap = await fixture<HTMLDivElement>(
        `<div><button id="opener" type="button">Renew</button><uvalib-confirm ${attr} ${attrs}><span slot="loan-l3">Overdue since 1 December</span><span slot="for">Jane Doe</span></uvalib-confirm><button id="other" type="button">Other</button></div>`,
      );
      const el = wrap.querySelector<UvalibConfirm>('uvalib-confirm')!;
      el.items = items;
      await el.updateComplete;
      await nextFrame();
      return el;
    };
    const items = (el: Element) => [...root(el).querySelectorAll<HTMLElement>('.item')];
    const removes = (el: Element) => [...root(el).querySelectorAll<HTMLButtonElement>('.remove')];
    /** An item's status line, slotted content included. */
    const statusOf = (item: Element) =>
      text(item.querySelector('slot')?.assignedElements()[0] ?? item.querySelector('.item-status'));
    const results = (el: Element) => items(el).map((i) => text(i.querySelector('.result')));
    /** Confirm, then answer with `res` (a new object, as the app would). */
    const answer = async (el: UvalibConfirm, res: ConfirmResults) => {
      el.results = { ...el.results, ...res };
      await el.updateComplete;
    };
    afterEach(() => setViewport({ width: 800, height: 600 }));

    it('lists the items with their lines; the count is in the heading and on Confirm', async () => {
      const el = await make();
      expect(text(q(el, '.heading'))).to.equal('Renew 3 books');
      expect(text(primary(el))).to.equal('Renew 3 books');
      expect(items(el).map((i) => text(i.querySelector('.item-title')))).to.deep.equal([
        'The Lost World',
        'Middlemarch',
        'Beloved',
      ]);
      expect(text(items(el)[0]!.querySelector('.item-detail'))).to.equal('Arthur Conan Doyle');
      expect(text(items(el)[0]!.querySelector('.item-status'))).to.equal('Due 2 January');
      // The app's own status line, in its item (slotted, or moved there in light DOM).
      const status = el.querySelector('[slot="loan-l3"]')!;
      expect(status.getBoundingClientRect().height).to.be.above(0);
      const third = items(el)[2]!;
      if (mode === 'shadow')
        expect(third.querySelector('slot')!.assignedElements()).to.deep.equal([status]);
      else expect(third.contains(status)).to.equal(true);
      expect(removes(el).map((b) => text(b))).to.deep.equal([
        'Remove The Lost World',
        'Remove Middlemarch',
        'Remove Beloved',
      ]);
      for (const b of removes(el)) {
        const r = b.getBoundingClientRect();
        expect(r.height).to.be.at.least(44);
        expect(r.width).to.be.at.least(44);
      }
      // The other slots still work.
      const rows = [...root(el).querySelectorAll<HTMLElement>('.row')].filter((r) => !r.hidden);
      expect(rows.map((r) => text(r.querySelector('dt')))).to.deep.equal(['For']);
    });

    it('Remove: the event, focus to the next item, a polite announcement, the counts', async () => {
      const el = await make();
      const log = liveLog(el);
      const seen: ConfirmRemoveDetail[] = [];
      el.addEventListener('uvalib-confirm-remove', (e) =>
        seen.push((e as CustomEvent<ConfirmRemoveDetail>).detail),
      );
      removes(el)[1]!.focus();
      removes(el)[1]!.click();
      await el.updateComplete;
      expect(seen).to.deep.equal([{ id: 'l2', remaining: ['l1', 'l3'] }]);
      expect(deepActive() === removes(el)[1]).to.equal(true);
      expect(text(deepActive())).to.equal('Remove Beloved');
      expect((await live(el)).polite).to.equal('Removed Middlemarch. 2 books left.');
      expect(text(q(el, '.heading'))).to.equal('Renew 2 books');
      expect(text(primary(el))).to.equal('Renew 2 books');
      expect(el.items!.length).to.equal(3); // the panel never writes items
      // The app's status line stays with its item.
      expect(statusOf(items(el)[1]!)).to.equal('Overdue since 1 December');
      // The last item: focus goes to the previous one's Remove.
      removes(el)[1]!.click();
      await el.updateComplete;
      expect(text(deepActive())).to.equal('Remove The Lost World');
      expect((await live(el)).polite).to.equal('Removed Beloved. 1 book left.');
      expect(log).to.deep.equal([
        'Removed Middlemarch. 2 books left.',
        'Removed Beloved. 1 book left.',
      ]);
    });

    it('an empty list: a message, Confirm cannot be pressed, focus on Cancel', async () => {
      const el = await make();
      let fired = 0;
      el.addEventListener('uvalib-confirm', () => fired++);
      for (let i = 0; i < 3; i++) {
        removes(el)[0]!.click();
        await el.updateComplete;
      }
      expect(items(el).length).to.equal(0);
      expect(q(el, '.items').hidden).to.equal(true);
      expect(q(el, '.empty').hidden).to.equal(false);
      expect(text(q(el, '.empty'))).to.equal('Nothing left to confirm.');
      expect(text(primary(el))).to.equal('Renew 0 books');
      expect(primary(el).getAttribute('aria-disabled')).to.equal('true');
      expect(deepActive() === cancelBtn(el)).to.equal(true);
      expect((await live(el)).polite).to.equal('Removed Beloved. Nothing left to confirm.');
      primary(el).click();
      expect(fired).to.equal(0);
      expect(el.state).to.equal('idle');
      // A new array shows every item in it again.
      el.items = LOANS();
      await el.updateComplete;
      expect(items(el).length).to.equal(3);
    });

    it('a canceled remove event keeps the item', async () => {
      const el = await make();
      el.addEventListener('uvalib-confirm-remove', (e) => e.preventDefault());
      removes(el)[0]!.click();
      await el.updateComplete;
      expect(items(el).length).to.equal(3);
    });

    it('Confirm fires the ids left; busy; no Remove buttons', async () => {
      const el = await make();
      removes(el)[0]!.click();
      await el.updateComplete;
      const seen: ConfirmDetail[] = [];
      el.addEventListener('uvalib-confirm', (e) =>
        seen.push((e as CustomEvent<ConfirmDetail>).detail),
      );
      primary(el).click();
      primary(el).click();
      await el.updateComplete;
      expect(seen).to.deep.equal([{ attempt: 1, retry: false, ids: ['l2', 'l3'] }]);
      expect(el.state).to.equal('busy');
      expect(removes(el).length).to.equal(0);
      expect(primary(el).getAttribute('aria-disabled')).to.equal('true');
      expect((await live(el)).polite).to.equal('Working…');
    });

    it('results show in place in words with an icon; the summary is announced once, politely', async () => {
      const el = await make();
      const log = liveLog(el);
      primary(el).focus();
      primary(el).click();
      await el.updateComplete;
      // One result in: shown, still busy, nothing announced for it.
      await answer(el, { l1: { status: 'done', message: 'Now due 15 January.' } });
      expect(el.state).to.equal('busy');
      expect(results(el)).to.deep.equal(['Renewed. Now due 15 January.', '', '']);
      await answer(el, {
        l2: { status: 'failed', message: 'Recalled by another reader.' },
        l3: { status: 'unknown' },
      });
      expect(el.state).to.equal('failed');
      expect(results(el)).to.deep.equal([
        'Renewed. Now due 15 January.',
        'Not renewed. Recalled by another reader.',
        'May have gone through.',
      ]);
      for (const [i, k] of (['done', 'failed', 'unknown'] as const).entries()) {
        const r = items(el)[i]!.querySelector('.result')!;
        expect(r.classList.contains(`result-${k}`)).to.equal(true);
        const icon = r.querySelector('svg')!;
        expect(icon.getAttribute('aria-hidden')).to.equal('true');
      }
      // The three icons are different shapes, not one shape in three colours.
      const shapes = items(el).map((i) => i.querySelector('.result svg')!.innerHTML);
      expect(new Set(shapes).size).to.equal(3);
      const summary = "1 renewed, 1 couldn't be renewed, 1 not known.";
      expect(text(q(el, '.outcome-failed p'))).to.equal(summary);
      expect(deepActive() === primary(el)).to.equal(true);
      expect(text(primary(el))).to.equal('Try again');
      expect(text(cancelBtn(el))).to.equal('Close'); // one may have gone through
      expect(await live(el)).to.deep.equal({ polite: summary, assertive: '' });
      // The same results again, and more renders: no second announcement.
      el.results = { ...el.results };
      await el.updateComplete;
      el.requestUpdate();
      await el.updateComplete;
      await live(el);
      expect(log.filter((t) => t === summary)).to.deep.equal([summary]);
      // Busy's "Working…" may be cut short by the answer; nothing else is said.
      expect(log.filter((t) => t !== 'Working…')).to.deep.equal([summary]);
    });

    it('Try again sends only the failed and unknown ids, with retry; done ones stay done', async () => {
      const el = await make('heading="Renew {count}" noun="book" retry-label="Try {count} again"');
      const seen: ConfirmDetail[] = [];
      el.addEventListener('uvalib-confirm', (e) =>
        seen.push((e as CustomEvent<ConfirmDetail>).detail),
      );
      primary(el).focus();
      primary(el).click();
      await el.updateComplete;
      await answer(el, {
        l1: { status: 'done' },
        l2: { status: 'failed', message: 'Recalled.' },
        l3: { status: 'unknown' },
      });
      expect(text(primary(el))).to.equal('Try 2 books again');
      primary(el).click(); // within the guard: a held Enter
      expect(seen.length).to.equal(1);
      await pastGuard();
      primary(el).click();
      await el.updateComplete;
      expect(seen[1]).to.deep.equal({ attempt: 2, retry: true, ids: ['l2', 'l3'] });
      expect(el.state).to.equal('busy');
      expect(results(el)).to.deep.equal(['Done.', '', '']);
      // The old results for the ids sent do not count: still busy.
      el.results = { ...el.results };
      await el.updateComplete;
      expect(el.state).to.equal('busy');
      await answer(el, { l2: { status: 'done' }, l3: { status: 'done' } });
      expect(el.state).to.equal('done');
      expect(text(q(el, '.outcome-done p'))).to.equal('3 done.');
      expect(deepActive() === q(el, '.outcome-done')).to.equal(true);
      expect(text(primary(el))).to.equal('Close');
      expect(cancelBtn(el).hidden).to.equal(true);
    });

    it('the state follows the results', async () => {
      const cases: [ConfirmResults, string, string][] = [
        [{ l1: { status: 'done' }, l2: { status: 'done' }, l3: { status: 'done' } }, 'done', ''],
        [
          { l1: { status: 'failed' }, l2: { status: 'failed' }, l3: { status: 'failed' } },
          'failed',
          'Cancel',
        ],
        [
          { l1: { status: 'done' }, l2: { status: 'failed' }, l3: { status: 'done' } },
          'failed',
          'Close',
        ],
        [
          { l1: { status: 'done' }, l2: { status: 'unknown' }, l3: { status: 'done' } },
          'unknown',
          'Close',
        ],
      ];
      for (const [res, state, secondary] of cases) {
        const el = await make('');
        primary(el).click();
        await el.updateComplete;
        await answer(el, res);
        expect(el.state, state).to.equal(state);
        expect(cancelBtn(el).hidden).to.equal(!secondary);
        if (secondary) {
          expect(text(cancelBtn(el))).to.equal(secondary);
          expect(text(primary(el))).to.equal('Try again');
        }
        expect(q(el, `.outcome-${state}`).hidden).to.equal(false);
      }
    });

    it('Close after partial success fires close; Cancel after all failed fires cancel', async () => {
      const el = await make('');
      const fired: string[] = [];
      el.addEventListener('uvalib-confirm-close', () => fired.push('close'));
      el.addEventListener('uvalib-confirm-cancel', () => fired.push('cancel'));
      primary(el).click();
      await el.updateComplete;
      await answer(el, {
        l1: { status: 'done' },
        l2: { status: 'failed' },
        l3: { status: 'failed' },
      });
      cancelBtn(el).click();
      expect(fired).to.deep.equal(['close']);
    });

    it("the app's own outcome state: ids without a result take it, and it stands", async () => {
      const el = await make('');
      primary(el).click();
      await el.updateComplete;
      await answer(el, { l1: { status: 'done' } });
      el.message = 'The library system did not answer.';
      el.state = 'unknown'; // the call timed out
      await el.updateComplete;
      expect(el.state).to.equal('unknown');
      expect(results(el)).to.deep.equal([
        'Done.',
        'May have gone through.',
        'May have gone through.',
      ]);
      expect(text(q(el, '.outcome-unknown p'))).to.equal(
        '1 done, 2 may have gone through. The library system did not answer.',
      );
      // A late result for the attempt that is over does not count.
      await answer(el, { l2: { status: 'failed' } });
      expect(el.state).to.equal('unknown');
      expect(results(el)[1]).to.equal('May have gone through.');
    });

    it('a canceled confirm or retry goes back with nothing changed', async () => {
      const el = await make('');
      el.addEventListener('uvalib-confirm', (e) => e.preventDefault(), { once: true });
      primary(el).click();
      await el.updateComplete;
      expect(el.state).to.equal('idle');
      const seen: ConfirmDetail[] = [];
      el.addEventListener('uvalib-confirm', (e) => {
        if (!e.defaultPrevented) seen.push((e as CustomEvent<ConfirmDetail>).detail);
      });
      primary(el).click();
      await el.updateComplete;
      expect(seen[0]!.attempt).to.equal(1);
      await answer(el, {
        l1: { status: 'done' },
        l2: { status: 'failed' },
        l3: { status: 'done' },
      });
      await pastGuard();
      el.addEventListener('uvalib-confirm', (e) => e.preventDefault(), { once: true });
      primary(el).click();
      await el.updateComplete;
      expect(el.state).to.equal('failed');
      expect(results(el)).to.deep.equal(['Done.', 'Not done.', 'Done.']);
    });

    it('a panel restored from saved data shows its results, announces and reports nothing', async () => {
      const rec = recordAnalytics();
      try {
        const wrap = await fixture<HTMLDivElement>(`<div></div>`);
        const el = document.createElement('uvalib-confirm') as UvalibConfirm;
        if (attr) el.setAttribute(attr, '');
        el.items = LOANS();
        el.results = { l1: { status: 'done' }, l2: { status: 'failed', message: 'Recalled.' } };
        el.state = 'failed';
        wrap.append(el);
        await el.updateComplete;
        expect(results(el)).to.deep.equal(['Done.', 'Not done. Recalled.', '']);
        expect(text(q(el, '.outcome-failed p'))).to.equal('1 done, 1 not done.');
        expect(await live(el)).to.deep.equal({ polite: '', assertive: '' });
        expect(rec.of('uvalib-analytics-event')).to.deep.equal([]);
        const seen: ConfirmDetail[] = [];
        el.addEventListener('uvalib-confirm', (e) =>
          seen.push((e as CustomEvent<ConfirmDetail>).detail),
        );
        primary(el).click();
        expect(seen[0]!.ids).to.deep.equal(['l2', 'l3']);
      } finally {
        rec.restore();
      }
    });

    it('drops skipped ids while busy and reports only the remaining outcome once', async () => {
      const rec = recordAnalytics();
      try {
        const el = await make();
        primary(el).focus();
        primary(el).click();
        await el.updateComplete;
        el.items = LOANS().slice(0, 1);
        await el.updateComplete;
        expect(el.state).to.equal('busy');
        await answer(el, { l1: { status: 'failed' }, l2: { status: 'done' } });
        expect(el.state).to.equal('failed');
        expect(deepActive() === primary(el)).to.equal(true);
        expect((await live(el)).polite).to.equal(text(q(el, '.outcome-failed p')));
        expect(rec.of('uvalib-analytics-event').map((d) => d.event)).to.deep.equal([
          ['uvalib-confirm', 'confirm', 'items', 3],
          ['uvalib-confirm', 'results', 'failed', 1],
        ]);
        await pastGuard();
        primary(el).click();
        await el.updateComplete;
        expect(el.state).to.equal('busy');
        el.items = [];
        await el.updateComplete;
        expect(el.state).to.equal('done');
        expect(
          rec
            .of('uvalib-analytics-event')
            .map((d) => d.event)
            .slice(2),
        ).to.deep.equal([['uvalib-confirm', 'retry', 'items', 1]]);
      } finally {
        rec.restore();
      }
    });

    it('reports counts only: confirm, results, retry; never titles or ids', async () => {
      const rec = recordAnalytics();
      try {
        const el = await make();
        removes(el)[2]!.click(); // not reported
        await el.updateComplete;
        primary(el).click();
        await el.updateComplete;
        await answer(el, {
          l1: { status: 'done' },
          l2: { status: 'failed', message: 'Recalled.' },
        });
        await pastGuard();
        primary(el).click();
        await el.updateComplete;
        await answer(el, { l2: { status: 'unknown' } });
        expect(rec.of('uvalib-analytics-event').map((d) => d.event)).to.deep.equal([
          ['uvalib-confirm', 'confirm', 'items', 2],
          ['uvalib-confirm', 'results', 'done', 1],
          ['uvalib-confirm', 'results', 'failed', 1],
          ['uvalib-confirm', 'retry', 'items', 1],
          ['uvalib-confirm', 'results', 'unknown', 1],
        ]);
        expect(JSON.stringify(rec.events)).to.not.match(
          /Lost World|Middlemarch|Beloved|l1|l2|l3|Recalled/,
        );
      } finally {
        rec.restore();
      }
    });

    it('keyboard: Tab from the heading reaches each Remove, then Confirm; Enter removes and confirms', async () => {
      const el = await make();
      el.show();
      await el.updateComplete;
      await nextFrame();
      for (const name of ['Remove The Lost World', 'Remove Middlemarch', 'Remove Beloved']) {
        await sendKeys({ press: TAB });
        expect(text(deepActive())).to.equal(name);
      }
      await sendKeys({ press: TAB });
      expect(deepActive() === primary(el)).to.equal(true);
      await sendKeys({ press: SHIFT_TAB });
      await sendKeys({ press: 'Enter' }); // removes Beloved; focus to the previous item's Remove
      await el.updateComplete;
      expect(text(deepActive())).to.equal('Remove Middlemarch');
      let ids: string[] = [];
      el.addEventListener(
        'uvalib-confirm',
        (e) => (ids = (e as CustomEvent<ConfirmDetail>).detail.ids!),
      );
      await sendKeys({ press: TAB });
      await sendKeys({ press: 'Enter' });
      expect(ids).to.deep.equal(['l1', 'l2']);
    });

    it('a held Enter on Remove removes one item, not each next one', async () => {
      const el = await make();
      const repeat = new KeyboardEvent('keydown', { key: 'Enter', repeat: true, cancelable: true });
      removes(el)[0]!.dispatchEvent(repeat);
      expect(repeat.defaultPrevented).to.equal(true);
    });

    it('a restored busy panel whose items all have results shows its outcome at once', async () => {
      const wrap = await fixture<HTMLDivElement>(`<div></div>`);
      const el = document.createElement('uvalib-confirm') as UvalibConfirm;
      if (attr) el.setAttribute(attr, '');
      el.items = LOANS();
      el.results = { l1: { status: 'done' }, l2: { status: 'done' }, l3: { status: 'done' } };
      el.state = 'busy';
      wrap.append(el);
      await el.updateComplete;
      expect(el.state).to.equal('done');
      expect(text(primary(el))).to.equal('Close');
      expect(await live(el)).to.deep.equal({ polite: '', assertive: '' });
    });

    it('a result whose status is not one counts as unknown (the panel never stalls)', async () => {
      const el = await make('');
      primary(el).click();
      await el.updateComplete;
      await answer(el, {
        l1: { status: 'done' },
        l2: { status: 'error' as never, message: 'Timed out.' },
        l3: { status: 'done' },
      });
      expect(el.state).to.equal('unknown');
      expect(results(el)[1]).to.equal('May have gone through. Timed out.');
    });

    it('failed with nothing left to try again (the app dropped those items): Close', async () => {
      const el = await make('');
      primary(el).click();
      await el.updateComplete;
      await answer(el, {
        l1: { status: 'done' },
        l2: { status: 'failed' },
        l3: { status: 'done' },
      });
      el.items = LOANS().filter((i) => i.id !== 'l2');
      await el.updateComplete;
      expect(text(primary(el))).to.equal('Close');
      expect(cancelBtn(el).hidden).to.equal(true);
      let closed = 0;
      el.addEventListener('uvalib-confirm-close', () => closed++);
      primary(el).click();
      expect(closed).to.equal(1);
    });

    it("back to single mode and to a list again: the app's status line is kept", async () => {
      const el = await make();
      const status = el.querySelector('[slot="loan-l3"]')!;
      el.items = null;
      await el.updateComplete;
      expect(status.isConnected).to.equal(true);
      el.items = LOANS();
      await el.updateComplete;
      expect(statusOf(items(el)[2]!)).to.equal('Overdue since 1 December');
    });

    it('a repeated id is listed once, with one warning', async () => {
      const orig = console.warn;
      const warns: string[] = [];
      console.warn = (...a: unknown[]) => void warns.push(a.join(' '));
      try {
        const el = await make('', [...LOANS(), { id: 'l1', title: 'Again' }]);
        expect(items(el).length).to.equal(3);
        el.requestUpdate();
        await el.updateComplete;
      } finally {
        console.warn = orig;
      }
      expect(warns.length).to.equal(1);
    });

    it('after failed or unknown, those items keep Remove; Try again follows; the summary is not said again', async () => {
      const el = await make();
      const log = liveLog(el);
      const seen: ConfirmRemoveDetail[] = [];
      el.addEventListener('uvalib-confirm-remove', (e) =>
        seen.push((e as CustomEvent<ConfirmRemoveDetail>).detail),
      );
      primary(el).focus();
      primary(el).click();
      await el.updateComplete;
      await answer(el, {
        l1: { status: 'done', message: 'Now due 15 January.' },
        l2: { status: 'failed', message: 'Recalled by another reader.' },
        l3: { status: 'unknown' },
      });
      await live(el);
      // Done items have no Remove.
      expect(removes(el).map((b) => text(b))).to.deep.equal([
        'Remove Middlemarch',
        'Remove Beloved',
      ]);
      for (const b of removes(el)) expect(b.getBoundingClientRect().height).to.be.at.least(44);
      expect(text(primary(el))).to.equal('Try again');
      await expectNoAxeViolations(el.parentElement!);
      // Drop the recalled book: focus to the next one's Remove; the count to try again follows.
      removes(el)[0]!.focus();
      removes(el)[0]!.click();
      await el.updateComplete;
      expect(seen).to.deep.equal([{ id: 'l2', remaining: ['l1', 'l3'] }]);
      expect(text(deepActive())).to.equal('Remove Beloved');
      expect(el.state).to.equal('failed');
      expect(results(el)).to.deep.equal(['Renewed. Now due 15 January.', 'May have gone through.']);
      expect((await live(el)).polite).to.equal('Removed Middlemarch. 1 book to try again.');
      // Try again sends only what is left.
      await pastGuard();
      let ids: string[] = [];
      el.addEventListener(
        'uvalib-confirm',
        (e) => (ids = (e as CustomEvent<ConfirmDetail>).detail.ids!),
        { once: true },
      );
      primary(el).click();
      expect(ids).to.deep.equal(['l3']);
      await el.updateComplete;
      expect(removes(el).length).to.equal(0); // busy
      await answer(el, { l3: { status: 'failed', message: 'Account blocked.' } });
      // Removing the last one: nothing to try again, Close remains and takes focus.
      removes(el)[0]!.focus();
      removes(el)[0]!.click();
      await el.updateComplete;
      expect(text(primary(el))).to.equal('Close');
      expect(cancelBtn(el).hidden).to.equal(true);
      expect(deepActive() === primary(el)).to.equal(true);
      expect((await live(el)).polite).to.equal('Removed Beloved.');
      await expectNoAxeViolations(el.parentElement!);
      // Each summary said once, never again for a removal.
      const summaries = log.filter((t) => /renewed|could|not known/.test(t));
      expect(new Set(summaries).size).to.equal(summaries.length);
      let closed = 0;
      el.addEventListener('uvalib-confirm-close', () => closed++);
      primary(el).click();
      expect(closed).to.equal(1);
    });

    it('removals after an outcome are not reported to analytics', async () => {
      const rec = recordAnalytics();
      try {
        const el = await make('');
        primary(el).click();
        await el.updateComplete;
        await answer(el, {
          l1: { status: 'done' },
          l2: { status: 'failed' },
          l3: { status: 'failed' },
        });
        removes(el)[0]!.click();
        await el.updateComplete;
        expect(rec.of('uvalib-analytics-event').map((d) => d.event)).to.deep.equal([
          ['uvalib-confirm', 'confirm', 'items', 3],
          ['uvalib-confirm', 'results', 'done', 1],
          ['uvalib-confirm', 'results', 'failed', 2],
        ]);
      } finally {
        rec.restore();
      }
    });

    it('modal: removing the last item keeps focus in the dialog, on Cancel', async () => {
      const el = await make(`modal ${RENEW}`);
      el.show();
      await el.updateComplete;
      await nextFrame();
      for (let i = 0; i < 3; i++) {
        removes(el)[0]!.focus();
        removes(el)[0]!.click();
        await el.updateComplete;
      }
      const dlg = q(el, 'uvalib-dialog');
      expect(deepActive() === cancelBtn(el)).to.equal(true);
      expect(within(dlg, deepActive())).to.equal(true);
      expect(primary(el).getAttribute('aria-disabled')).to.equal('true');
      expect(text(q(el, '.empty'))).to.equal('Nothing left to confirm.');
      el.hide();
    });

    it('modal: the dialog is named with the count', async () => {
      const el = await make(`modal ${RENEW}`);
      el.show();
      await el.updateComplete;
      expect(q(el, 'uvalib-dialog').getAttribute('label')).to.equal('Renew 3 books');
      el.hide();
    });

    // Issue #116: retry="failed" for actions that are not safe to repeat.
    const SAFE = `${RENEW} retry="failed" retry-label="Try {count} again"`;
    const MIXED: ConfirmResults = {
      l1: { status: 'done', message: 'Now due 15 January.' },
      l2: { status: 'failed', message: 'Recalled.' },
      l3: { status: 'unknown' },
    };
    const confirmed = async (el: UvalibConfirm, res: ConfirmResults) => {
      primary(el).focus();
      primary(el).click();
      await el.updateComplete;
      await answer(el, res);
    };
    const NO_RETRY = 'Check what went through before trying again.';

    it('retry="failed": Try again sends and counts only the failed items; an unknown one says to check', async () => {
      const el = await make(SAFE);
      const seen: ConfirmDetail[] = [];
      el.addEventListener('uvalib-confirm', (e) =>
        seen.push((e as CustomEvent<ConfirmDetail>).detail),
      );
      await confirmed(el, MIXED);
      expect(el.state).to.equal('failed');
      expect(text(primary(el))).to.equal('Try 1 book again');
      expect(text(cancelBtn(el))).to.equal('Close');
      expect(results(el)).to.deep.equal([
        'Renewed. Now due 15 January.',
        'Not renewed. Recalled.',
        'May have gone through. Check before trying again.',
      ]);
      // Try again is offered: the summary says nothing more.
      expect(text(q(el, '.outcome-failed p'))).to.equal(
        "1 renewed, 1 couldn't be renewed, 1 not known.",
      );
      // Both left can still be removed.
      expect(removes(el).map((b) => text(b))).to.deep.equal([
        'Remove Middlemarch',
        'Remove Beloved',
      ]);
      await pastGuard();
      primary(el).click();
      await el.updateComplete;
      expect(seen[1]).to.deep.equal({ attempt: 2, retry: true, ids: ['l2'] });
      // While busy the unknown one keeps its line.
      expect(results(el)[2]).to.equal('May have gone through. Check before trying again.');
    });

    it('retry="failed": all left unknown: no Try again, Close with focus on the outcome, why said once', async () => {
      const el = await make(SAFE);
      const log = liveLog(el);
      let closed = 0;
      el.addEventListener('uvalib-confirm-close', () => closed++);
      await confirmed(el, {
        l1: { status: 'done' },
        l2: { status: 'unknown', message: 'The library system timed out.' },
        l3: { status: 'unknown' },
      });
      expect(el.state).to.equal('unknown');
      expect(text(primary(el))).to.equal('Close');
      expect(cancelBtn(el).hidden).to.equal(true);
      const box = q(el, '.outcome-unknown');
      expect(deepActive() === box).to.equal(true);
      const said = `1 renewed, 2 not known. ${NO_RETRY}`;
      // In place of the unknown hint; each item keeps its message, without the item hint.
      expect(text(box.querySelector('p'))).to.equal(said);
      expect(results(el)).to.deep.equal([
        'Renewed.',
        'May have gone through. The library system timed out.',
        'May have gone through.',
      ]);
      await live(el);
      el.requestUpdate();
      await el.updateComplete;
      await live(el);
      // Read where focus went (the box), not again by a live region.
      expect(log.filter((t) => t.includes(NO_RETRY))).to.deep.equal([]);
      // Removable still; the last removal leaves Close with focus.
      expect(removes(el).length).to.equal(2);
      removes(el)[1]!.focus();
      removes(el)[1]!.click();
      await el.updateComplete;
      expect(text(deepActive())).to.equal('Remove Middlemarch');
      expect((await live(el)).polite).to.equal('Removed Beloved.');
      removes(el)[0]!.click();
      await el.updateComplete;
      expect(deepActive() === primary(el)).to.equal(true);
      expect((await live(el)).polite).to.equal('Removed Middlemarch.');
      primary(el).click();
      expect(closed).to.equal(1);
    });

    it('retry="failed" with focus elsewhere: the summary and why are announced once, politely', async () => {
      const el = await make(SAFE);
      const log = liveLog(el);
      primary(el).click();
      await el.updateComplete;
      q(el.parentElement!, '#other').focus();
      await answer(el, {
        l1: { status: 'done' },
        l2: { status: 'unknown' },
        l3: { status: 'unknown' },
      });
      const said = `1 renewed, 2 not known. ${NO_RETRY}`;
      expect(await live(el)).to.deep.equal({ polite: said, assertive: '' });
      el.results = { ...el.results };
      await el.updateComplete;
      await live(el);
      expect(log.filter((t) => t !== 'Working…')).to.deep.equal([said]);
    });

    it('retry="failed": removing the last failed item leaves Close, and says why', async () => {
      const el = await make(SAFE);
      await confirmed(el, MIXED);
      removes(el)[0]!.focus();
      removes(el)[0]!.click(); // Middlemarch, the failed one
      await el.updateComplete;
      expect(text(deepActive())).to.equal('Remove Beloved');
      expect(text(primary(el))).to.equal('Close');
      expect((await live(el)).polite).to.equal(`Removed Middlemarch. ${NO_RETRY}`);
      expect(text(q(el, '.outcome-failed p'))).to.equal(`1 renewed, 1 not known. ${NO_RETRY}`);
      // Nothing left to try again: the item hint goes (the summary says it).
      expect(results(el)).to.deep.equal(['Renewed. Now due 15 January.', 'May have gone through.']);
    });

    it('retry="failed": the failed ones renew on Try again; the unknown one is still left out', async () => {
      const el = await make(SAFE);
      await confirmed(el, MIXED);
      await pastGuard();
      primary(el).focus();
      primary(el).click();
      await el.updateComplete;
      await answer(el, { l2: { status: 'done' } });
      expect(el.state).to.equal('unknown');
      expect(text(primary(el))).to.equal('Close');
      expect(deepActive() === q(el, '.outcome-unknown')).to.equal(true);
      expect(text(q(el, '.outcome-unknown p'))).to.equal(`2 renewed, 1 not known. ${NO_RETRY}`);
    });

    it("a result's retry: false keeps it out of Try again (default retry); true puts an unknown one back", async () => {
      const el = await make(RENEW);
      const seen: ConfirmDetail[] = [];
      el.addEventListener('uvalib-confirm', (e) =>
        seen.push((e as CustomEvent<ConfirmDetail>).detail),
      );
      await confirmed(el, {
        l1: { status: 'failed', retry: false, message: 'Renewal limit reached.' },
        l2: { status: 'failed' },
        l3: { status: 'unknown', retry: false },
      });
      expect(text(primary(el))).to.equal('Try again');
      expect(results(el)[2]).to.equal('May have gone through. Check before trying again.');
      await pastGuard();
      primary(el).click();
      expect(seen[1]!.ids).to.deep.equal(['l2']);
      await el.updateComplete;
      // l2 fails again, now not to be retried: only Close; failed, so focus moves to the outcome.
      primary(el).focus();
      await answer(el, { l2: { status: 'failed', retry: false } });
      expect(el.state).to.equal('failed');
      expect(text(primary(el))).to.equal('Close');
      expect(deepActive() === q(el, '.outcome-failed')).to.equal(true);
      expect(text(q(el, '.outcome-failed p'))).to.equal(
        `2 couldn't be renewed, 1 not known. ${NO_RETRY}`,
      );

      const safe = await make(SAFE);
      const ids: string[][] = [];
      safe.addEventListener('uvalib-confirm', (e) =>
        ids.push((e as CustomEvent<ConfirmDetail>).detail.ids!),
      );
      await confirmed(safe, { ...MIXED, l3: { status: 'unknown', retry: true } });
      expect(text(primary(safe))).to.equal('Try 2 books again');
      await pastGuard();
      primary(safe).click();
      expect(ids[1]).to.deep.equal(['l2', 'l3']);
    });

    it('retry="failed": a restored panel keeps retry: false; items without a result take its state', async () => {
      const build = async (state: 'failed' | 'unknown', res: ConfirmResults) => {
        const wrap = await fixture<HTMLDivElement>(`<div></div>`);
        const el = document.createElement('uvalib-confirm') as UvalibConfirm;
        if (attr) el.setAttribute(attr, '');
        el.setAttribute('retry', 'failed');
        el.items = LOANS();
        el.results = res;
        el.state = state;
        wrap.append(el);
        await el.updateComplete;
        const seen: string[][] = [];
        el.addEventListener('uvalib-confirm', (e) =>
          seen.push((e as CustomEvent<ConfirmDetail>).detail.ids!),
        );
        return { el, seen };
      };
      let { el, seen } = await build('failed', { l1: { status: 'failed', retry: false } });
      primary(el).click();
      expect(seen).to.deep.equal([['l2', 'l3']]); // l2, l3: no result, so failed
      ({ el, seen } = await build('unknown', { l1: { status: 'done' } }));
      expect(text(primary(el))).to.equal('Close');
      expect(text(q(el, '.outcome-unknown p'))).to.equal(`1 done. ${NO_RETRY}`);
      expect(await live(el)).to.deep.equal({ polite: '', assertive: '' });
    });

    it('without retry, or retry="all": the same markup and ids as before; another value warns once', async () => {
      const run = async (attrs: string) => {
        const el = await make(`${RENEW} ${attrs}`);
        const seen: string[][] = [];
        el.addEventListener('uvalib-confirm', (e) =>
          seen.push((e as CustomEvent<ConfirmDetail>).detail.ids!),
        );
        await confirmed(el, MIXED);
        const html = root(el)
          .querySelector('.panel')!
          .innerHTML.replace(/<!--[^]*?-->/g, '')
          .replace(/ id="[^"]*"| aria-labelledby="[^"]*"/g, '');
        await pastGuard();
        primary(el).click();
        return { html, seen, el };
      };
      const orig = console.warn;
      const warns: string[] = [];
      console.warn = (...a: unknown[]) => void warns.push(a.join(' '));
      try {
        const none = await run('');
        expect(none.html).to.not.match(/what went through|Check before trying again/);
        expect(none.seen[1]).to.deep.equal(['l2', 'l3']);
        for (const a of ['retry="all"', 'retry="fail"']) {
          const other = await run(a);
          expect(other.html, a).to.equal(none.html);
          expect(other.seen, a).to.deep.equal(none.seen);
        }
      } finally {
        console.warn = orig;
      }
      expect(warns.filter((w) => w.includes('retry'))).to.have.length(1);
    });

    const shots = {
      before: async () => make(),
      removed: async () => {
        const el = await make();
        removes(el)[1]!.click();
        await el.updateComplete;
        return el;
      },
      results: async () => {
        const el = await make();
        primary(el).click();
        await el.updateComplete;
        await answer(el, {
          l1: { status: 'done', message: 'Now due 15 January.' },
          l2: { status: 'failed', message: 'Recalled by another reader.' },
          l3: { status: 'unknown' },
        });
        return el;
      },
      'retry failed, all unknown': async () => {
        const el = await make(`${RENEW} retry="failed"`);
        primary(el).click();
        await el.updateComplete;
        await answer(el, {
          l1: { status: 'done' },
          l2: { status: 'unknown', message: 'Timed out.' },
          l3: { status: 'unknown' },
        });
        return el;
      },
      'retry failed, mixed': async () => {
        const el = await make(`${RENEW} retry="failed"`);
        primary(el).click();
        await el.updateComplete;
        await answer(el, {
          l1: { status: 'done' },
          l2: { status: 'failed', message: 'Recalled.' },
          l3: { status: 'unknown' },
        });
        return el;
      },
    };
    for (const [name, build] of Object.entries(shots)) {
      it(`at 320px (${name}): strict axe in light, dark and forced colours; no sideways scroll`, async () => {
        await setViewport({ width: 320, height: 800 });
        const el = await build();
        await nextFrame();
        const p = panel(el);
        expect(p.scrollWidth).to.be.at.most(p.clientWidth + 1);
        expect(p.getBoundingClientRect().right).to.be.at.most(320);
        for (const b of [...removes(el), primary(el)])
          expect(b.getBoundingClientRect().height).to.be.at.least(44);
        await expectNoAxeViolations(el.parentElement!);
        await inDarkMode(async () => {
          await nextFrame();
          await expectNoAxeViolations(el.parentElement!);
        });
        await emulateMedia({ forcedColors: 'active' });
        try {
          await nextFrame();
          await expectNoAxeViolations(el.parentElement!);
          for (const b of removes(el)) expect(getComputedStyle(b).borderTopStyle).to.equal('solid');
        } finally {
          await emulateMedia({ forcedColors: 'none' });
        }
      });
    }
  });

  describe(`uvalib-confirm single mode is unchanged by list mode (${mode})`, () => {
    /** The markup, without Lit's comment markers. */
    const markup = (el: Element) =>
      (el.shadowRoot ?? el).innerHTML.replace(/<!--[^]*?-->/g, '').replace(/\s+/g, ' ');
    it('the same markup without items, and again after items are set then cleared', async () => {
      const wrap = await fixture<HTMLDivElement>(
        `<div><uvalib-confirm ${attr} heading="Book this room">${SUMMARY}</uvalib-confirm></div>`,
      );
      const el = wrap.querySelector<UvalibConfirm>('uvalib-confirm')!;
      await el.updateComplete;
      const before = markup(el);
      expect(before).to.not.match(/class="items|class="empty|data-region="held"|class="remove/);
      el.items = LOANS();
      await el.updateComplete;
      expect(markup(el)).to.not.equal(before);
      el.items = null;
      await el.updateComplete;
      expect(markup(el)).to.equal(before);
      const seen: ConfirmDetail[] = [];
      el.addEventListener('uvalib-confirm', (e) =>
        seen.push((e as CustomEvent<ConfirmDetail>).detail),
      );
      primary(el).click();
      expect(seen).to.deep.equal([{ attempt: 1, retry: false }]);
      expect(Object.keys(seen[0]!)).to.deep.equal(['attempt', 'retry']);
    });

    it('retry="failed" changes nothing: failed offers Try again, unknown only Close (#116)', async () => {
      const outcome = async (attrs: string, state: 'failed' | 'unknown') => {
        const wrap = await fixture<HTMLDivElement>(
          `<div><uvalib-confirm ${attr} ${attrs} heading="Book this room">${SUMMARY}</uvalib-confirm></div>`,
        );
        const el = wrap.querySelector<UvalibConfirm>('uvalib-confirm')!;
        await el.updateComplete;
        primary(el).click();
        await el.updateComplete;
        el.state = state;
        await el.updateComplete;
        return el;
      };
      for (const state of ['failed', 'unknown'] as const) {
        const plain = await outcome('', state);
        const safe = await outcome('retry="failed"', state);
        // Ids differ per instance; the live regions' timing is not markup.
        const norm = (el: Element) =>
          markup(el)
            .replace(/uvalib-confirm-\d+/g, 'ID')
            .replace(/(aria-atomic="true">)[^<]*</g, '$1<');
        expect(norm(safe), state).to.equal(norm(plain));
        expect(text(primary(safe))).to.equal(state === 'failed' ? 'Try again' : 'Close');
        expect(cancelBtn(safe).hidden).to.equal(state === 'unknown');
        expect(text(q(safe, `.outcome-${state} p`))).to.not.include('what went through');
      }
    });
  });
}
