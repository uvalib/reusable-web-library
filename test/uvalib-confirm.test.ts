// <uvalib-confirm> (issue #70): a review-and-confirm panel the app drives with events and state.
import { expect, fixture, nextFrame } from '@open-wc/testing';
import { emulateMedia, sendKeys, setViewport } from '@web/test-runner-commands';
import '../src/components/uvalib-confirm/uvalib-confirm.js';
import type {
  ConfirmDetail,
  ConfirmDismissDetail,
  UvalibConfirm,
} from '../src/components/uvalib-confirm/UvalibConfirm.js';
import { expectNoAxeViolations } from './helpers/axe.js';
import { SHIFT_TAB, TAB } from './helpers/engine.js';
import { recordAnalytics } from './helpers/analytics.js';
import { inDarkMode } from './helpers/dark.js';
import { SHIFT_TAB, TAB } from './helpers/engine.js';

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
