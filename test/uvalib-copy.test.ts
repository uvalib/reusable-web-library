// <uvalib-copy> (issue #71): a short value and a button that copies it, with a polite status
// that is always in the page, a select-and-explain fallback, and no clipboard call when the
// frame's permissions policy blocks it.
import { expect, fixture, nextFrame, waitUntil } from '@open-wc/testing';
import { emulateMedia, sendKeys, setViewport } from '@web/test-runner-commands';
import '../src/components/uvalib-copy/uvalib-copy.js';
import type { UvalibCopy } from '../src/components/uvalib-copy/UvalibCopy.js';
import { expectNoAxeViolations } from './helpers/axe.js';
import { recordAnalytics } from './helpers/analytics.js';
import { blockClipboardPolicy } from './helpers/clipboard.js';
import { inDarkMode } from './helpers/dark.js';
import { focusFromTop, TAB } from './helpers/keys.js';

const root = (el: Element): ParentNode => el.shadowRoot ?? el;
const button = (el: Element) => root(el).querySelector<HTMLButtonElement>('button')!;
const status = (el: Element) => root(el).querySelector<HTMLElement>('[role="status"]')!;
const shownValue = (el: Element) => root(el).querySelector<HTMLElement>('.value')!;
const text = (n: Element) => n.textContent!.replace(/\s+/g, ' ').trim();
const selected = () => document.getSelection()!.toString();
const isFocused = (node: Element) => {
  let a = document.activeElement;
  while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement;
  return a === node;
};
const tick = () => new Promise((r) => setTimeout(r, 30));
const CALL = 'PR6029.R8 N63 1982';
const FAILED = `Could not copy. The call number, ${CALL}, is selected: press Ctrl+C (Command+C on a Mac) to copy it.`;

/** Replace navigator.clipboard for one test (nothing really copied, no permission prompt). */
function stubClipboard(opts: { fail?: boolean; none?: boolean } = {}) {
  const copied: string[] = [];
  const value = opts.none
    ? undefined
    : {
        writeText: async (t: string) => {
          if (opts.fail) throw new Error('denied');
          copied.push(t);
        },
      };
  Object.defineProperty(navigator, 'clipboard', { value, configurable: true });
  return { copied, restore: () => delete (navigator as { clipboard?: unknown }).clipboard };
}

for (const mode of ['shadow', 'no-shadow-dom'] as const) {
  describe(`uvalib-copy (${mode})`, () => {
    const attr = mode === 'no-shadow-dom' ? 'no-shadow-dom' : '';
    const make = async (attrs = 'label="Copy call number"', children = CALL) => {
      const el = await fixture<UvalibCopy>(
        `<uvalib-copy ${attr} ${attrs}>${children}</uvalib-copy>`,
      );
      await el.updateComplete;
      return el;
    };
    afterEach(() => document.getSelection()?.removeAllRanges());

    it('shows the value, a labelled button and an empty status that is in the page', async () => {
      const el = await make();
      expect(el.shadowRoot === null).to.equal(mode === 'no-shadow-dom');
      expect(text(shownValue(el))).to.equal(CALL);
      expect(button(el).type).to.equal('button');
      expect(text(button(el))).to.equal('Copy call number');
      expect(button(el).hasAttribute('aria-describedby')).to.equal(false);
      const s = status(el);
      expect(s.textContent!.trim()).to.equal('');
      expect(s.getAttribute('aria-atomic')).to.equal('true');
      expect(s.hidden).to.equal(false);
      expect(getComputedStyle(s).display).to.not.equal('none');
      expect(getComputedStyle(s).visibility).to.equal('visible');
      // Only one copy of the value is visible (the source children are not shown).
      const visible = [
        ...new Set([...el.querySelectorAll('*'), ...root(el).querySelectorAll('*')]),
      ].filter((n) => n.textContent?.trim() === CALL && n.getClientRects().length > 0);
      expect(visible.length).to.equal(1);
    });

    it('copies the text, says "Call number copied", and says it again on a second press', async () => {
      const clip = stubClipboard();
      try {
        const el = await make('label="Copy call number"', `\n  ${CALL.replace(' ', '\n  ')}  `);
        const seen: string[] = [];
        const obs = new MutationObserver(() => seen.push(status(el).textContent!.trim()));
        obs.observe(status(el), { childList: true, subtree: true, characterData: true });
        button(el).click();
        await waitUntil(() => status(el).textContent!.trim() !== '', 'no status');
        expect(clip.copied).to.deep.equal([CALL]);
        expect(status(el).textContent!.trim()).to.equal('Call number copied');
        seen.length = 0;
        button(el).click();
        await tick();
        await el.updateComplete;
        expect(clip.copied).to.deep.equal([CALL, CALL]);
        // Emptied, then said again: a screen reader announces it a second time.
        expect(seen[0]).to.equal('');
        expect(seen.at(-1)).to.equal('Call number copied');
        obs.disconnect();
      } finally {
        clip.restore();
      }
    });

    it('copies `value` while showing the children; shows `value` when there are none', async () => {
      const clip = stubClipboard();
      try {
        const link = 'https://search.lib.virginia.edu/sources/uva_library/items/u4325362';
        const el = await make(`value="${link}" label="Copy link"`, 'Permalink');
        expect(text(shownValue(el))).to.equal('Permalink');
        button(el).click();
        await waitUntil(() => clip.copied.length > 0);
        expect(clip.copied).to.deep.equal([link]);
        const bare = await make('value="9780140449136" label="Copy ISBN"', '');
        expect(text(shownValue(bare))).to.equal('9780140449136');
        button(bare).click();
        await waitUntil(() => status(bare).textContent!.trim() !== '');
        expect(status(bare).textContent!.trim()).to.equal('ISBN copied');
      } finally {
        clip.restore();
      }
    });

    it('keeps inline markup such as <code>, without other elements or attributes', async () => {
      const el = await make(
        'label="Copy ID"',
        '<code class="x" onclick="1">u4325362</code><a href="#x">!</a>',
      );
      const code = shownValue(el).querySelector('code')!;
      expect(code.textContent).to.equal('u4325362');
      expect(code.hasAttribute('class') || code.hasAttribute('onclick')).to.equal(false);
      expect(shownValue(el).querySelector('a')).to.equal(null);
      expect(text(shownValue(el))).to.equal('u4325362!');
    });

    it('when copying fails, says so with the value in the message and selects it there', async () => {
      const clip = stubClipboard({ fail: true });
      try {
        const el = await make();
        button(el).click();
        await waitUntil(() => status(el).textContent!.trim() !== '', 'no status');
        await el.updateComplete;
        expect(text(status(el))).to.equal(FAILED);
        expect(selected()).to.equal(CALL);
        // The instruction stays (it is not cleared after a few seconds like a success).
        expect(isFocused(button(el)) || document.activeElement === document.body).to.equal(true);
      } finally {
        clip.restore();
      }
    });

    it('selects exactly the copied value when it differs from what is shown', async () => {
      const clip = stubClipboard({ fail: true });
      try {
        const el = await make('value="https://example.edu/x" label="Copy link"', 'Permalink');
        button(el).click();
        await waitUntil(() => selected() !== '', 'nothing selected');
        expect(selected()).to.equal('https://example.edu/x');
        expect(text(status(el))).to.contain('The link, https://example.edu/x, is selected');
      } finally {
        clip.restore();
      }
    });

    it('does not call the clipboard when the permissions policy blocks it', async () => {
      const clip = stubClipboard();
      const unblock = blockClipboardPolicy();
      try {
        const el = await make();
        button(el).click();
        await waitUntil(() => status(el).textContent!.trim() !== '', 'no status');
        await el.updateComplete;
        expect(clip.copied).to.deep.equal([]);
        expect(text(status(el))).to.equal(FAILED);
        expect(selected()).to.equal(CALL);
      } finally {
        unblock();
        clip.restore();
      }
    });

    it('falls back the same way with no clipboard at all', async () => {
      const clip = stubClipboard({ none: true });
      try {
        const el = await make();
        button(el).click();
        await waitUntil(() => status(el).textContent!.trim() !== '', 'no status');
        expect(text(status(el))).to.equal(FAILED);
      } finally {
        clip.restore();
      }
    });

    it('a bare "Copy" says "Copied" and is named with its value', async () => {
      const clip = stubClipboard({ fail: true });
      try {
        const el = await make('', 'X000123456789');
        expect(text(button(el))).to.equal('Copy');
        expect(button(el).getAttribute('aria-label')).to.equal('Copy X000123456789');
        button(el).click();
        await waitUntil(() => status(el).textContent!.trim() !== '');
        expect(text(status(el))).to.equal(
          'Could not copy. X000123456789 is selected: press Ctrl+C (Command+C on a Mac) to copy it.',
        );
      } finally {
        clip.restore();
      }
    });

    it('clears the status when the children change the value', async () => {
      const clip = stubClipboard({ fail: true });
      try {
        const el = await make();
        button(el).click();
        await waitUntil(() => status(el).textContent!.trim() !== '');
        const node = mode === 'shadow' ? el : el.querySelector('.uvalib-copy-source')!;
        node.textContent = 'PS2863 .A3 1836';
        await waitUntil(() => text(shownValue(el)) === 'PS2863 .A3 1836', 'not re-read');
        await el.updateComplete;
        expect(status(el).textContent!.trim()).to.equal('');
      } finally {
        clip.restore();
      }
    });

    it('drops a result that arrives after the value changed', async () => {
      let resolve!: () => void;
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: () => new Promise<void>((r) => (resolve = r)) },
        configurable: true,
      });
      try {
        const el = await make();
        button(el).click();
        el.value = 'Something else';
        await el.updateComplete;
        resolve();
        await tick();
        await el.updateComplete;
        expect(status(el).textContent!.trim()).to.equal('');
      } finally {
        delete (navigator as { clipboard?: unknown }).clipboard;
      }
    });

    it('renders nothing (data-empty) without a value', async () => {
      const el = await make('label="Copy"', '  ');
      expect(el.hasAttribute('data-empty')).to.equal(true);
      expect(root(el).querySelector('button')).to.equal(null);
    });

    it('copies with Enter and Space; a 44px button with a visible focus ring', async () => {
      const clip = stubClipboard();
      try {
        const el = await make();
        focusFromTop();
        await sendKeys({ press: TAB });
        expect(isFocused(button(el))).to.equal(true);
        expect(button(el).matches(':focus-visible')).to.equal(true);
        expect(getComputedStyle(button(el)).outlineWidth).to.equal('3px');
        expect(button(el).getBoundingClientRect().height).to.be.at.least(44);
        await sendKeys({ press: 'Enter' });
        await waitUntil(() => clip.copied.length === 1, 'Enter did not copy');
        await sendKeys({ press: 'Space' });
        await waitUntil(() => clip.copied.length === 2, 'Space did not copy');
      } finally {
        clip.restore();
      }
    });

    it('reports a copy (never the value or label), nothing on render, and honours opt-out', async () => {
      const clip = stubClipboard();
      const rec = recordAnalytics();
      try {
        const el = await make();
        expect(rec.events).to.deep.equal([]);
        button(el).click();
        await tick();
        expect(rec.of('uvalib-analytics-event').map((d) => d.event)).to.deep.equal([
          ['uvalib-copy', 'copy'],
        ]);
        expect(JSON.stringify(rec.events)).to.not.include('PR6029');
        expect(JSON.stringify(rec.events)).to.not.include('call number');
        rec.events.length = 0;
        const wrap = await fixture<HTMLDivElement>(
          `<div no-analytics><uvalib-copy ${attr}>${CALL}</uvalib-copy></div>`,
        );
        const quiet = wrap.querySelector<UvalibCopy>('uvalib-copy')!;
        await quiet.updateComplete;
        button(quiet).click();
        await tick();
        expect(rec.events).to.deep.equal([]);
      } finally {
        rec.restore();
        clip.restore();
      }
    });

    it('fits a 320px width with a long URL (nothing wider than the element)', async () => {
      await setViewport({ width: 320, height: 640 });
      const clip = stubClipboard({ fail: true });
      try {
        const long =
          'https://search.lib.virginia.edu/sources/uva_library/items/u0000000000000000000000000001';
        const el = await make(`label="Copy link to this record"`, long);
        el.style.margin = '0';
        button(el).click();
        await waitUntil(() => status(el).textContent!.trim() !== '');
        await el.updateComplete;
        await nextFrame();
        const right = el.getBoundingClientRect().right;
        for (const n of [shownValue(el), button(el), status(el)])
          expect(n.getBoundingClientRect().right, n.className).to.be.at.most(right + 0.5);
        expect(document.documentElement.scrollWidth).to.be.at.most(320);
      } finally {
        clip.restore();
        await setViewport({ width: 800, height: 600 });
      }
    });

    it('passes axe in light and dark, with the status empty and with the fallback', async () => {
      const clip = stubClipboard({ fail: true });
      try {
        const el = await make();
        await expectNoAxeViolations(el);
        button(el).click();
        await waitUntil(() => status(el).textContent!.trim() !== '');
        await expectNoAxeViolations(el);
        await inDarkMode(async () => {
          await expectNoAxeViolations(el);
        });
      } finally {
        clip.restore();
      }
    });

    it('draws the button border in ButtonText in forced colors', async () => {
      const el = await make();
      await emulateMedia({ forcedColors: 'active' });
      try {
        const cs = getComputedStyle(button(el));
        expect(cs.borderTopStyle).to.equal('solid');
        expect(cs.borderTopWidth).to.equal('1px');
      } finally {
        await emulateMedia({ forcedColors: 'none' });
      }
    });

    describe('short-label (issue #83)', () => {
      const SHORT = 'short-label="Copy" label="Copy call number"';

      it('shows the short label; the label stays the name and names the statuses', async () => {
        const clip = stubClipboard();
        try {
          const el = await make(SHORT);
          expect(text(button(el))).to.equal('Copy');
          expect(button(el).getAttribute('aria-label')).to.equal('Copy call number');
          button(el).click();
          await waitUntil(() => status(el).textContent!.trim() !== '');
          expect(status(el).textContent!.trim()).to.equal('Call number copied');
        } finally {
          clip.restore();
        }
        const failing = stubClipboard({ fail: true });
        try {
          const el = await make(SHORT);
          button(el).click();
          await waitUntil(() => status(el).textContent!.trim() !== '');
          expect(text(status(el))).to.equal(FAILED);
          expect(selected()).to.equal(CALL);
        } finally {
          failing.restore();
        }
      });

      it('follows the property, and an empty short label shows the label', async () => {
        const el = await make('label="Copy call number"');
        el.shortLabel = 'copy';
        await el.updateComplete;
        expect(text(button(el))).to.equal('copy');
        expect(button(el).getAttribute('aria-label')).to.equal('Copy call number');
        el.shortLabel = '  ';
        await el.updateComplete;
        expect(text(button(el))).to.equal('Copy call number');
        expect(button(el).hasAttribute('aria-label')).to.equal(false);
      });

      it('accepts any part of the label; with a bare "Copy" the name keeps the value', async () => {
        const el = await make('short-label="CALL number." label="Copy call number"');
        expect(text(button(el))).to.equal('CALL number.');
        expect(button(el).getAttribute('aria-label')).to.equal('Copy call number');
        await expectNoAxeViolations(el, undefined, { rules: ['label-content-name-mismatch'] });
        const bare = await make('short-label="Copy"', 'X000123456789');
        expect(text(button(bare))).to.equal('Copy');
        expect(button(bare).getAttribute('aria-label')).to.equal('Copy X000123456789');
      });

      it('ignores a short label whose words are not in the name, with one warning', async () => {
        const warn = console.warn;
        const warnings: string[] = [];
        console.warn = (...args: unknown[]) => warnings.push(args.join(' '));
        try {
          // not contiguous, not in order, not there, or only in the value (never the value)
          for (const short of ['Copy number', 'Number copy', 'Copy it', 'Grab', 'N63']) {
            warnings.length = 0;
            const el = await make(`short-label="${short}" label="Copy call number"`);
            expect(text(button(el)), short).to.equal('Copy call number');
            expect(button(el).hasAttribute('aria-label'), short).to.equal(false);
            el.requestUpdate();
            await el.updateComplete;
            expect(warnings.length, short).to.equal(1);
            expect(warnings[0]).to.contain('WCAG 2.5.3');
            expect(warnings[0]).to.not.contain('N63 1982');
          }
          // a bare "Copy" is checked against the label, not its value
          warnings.length = 0;
          const bare = await make('short-label="X000123456789"', 'X000123456789');
          expect(text(button(bare))).to.equal('Copy');
          expect(warnings.length).to.equal(1);
          expect(warnings[0]).to.not.contain('X000123456789');
          // the value in the label and in a rejected short label: the warning has neither
          warnings.length = 0;
          const inLabel = await make(
            'short-label="X000123456789 now" label="Copy X000123456789"',
            'X000123456789',
          );
          expect(text(button(inLabel))).to.equal('Copy X000123456789');
          expect(warnings.length).to.equal(1);
          expect(warnings[0]).to.not.contain('X000123456789');
          // punctuation only is rejected (warned), not taken as "nothing to say"
          for (const short of ['…', '!!']) {
            warnings.length = 0;
            const dots = await make(`short-label="${short}" label="Copy call number"`);
            expect(text(button(dots)), short).to.equal('Copy call number');
            expect(warnings.length, short).to.equal(1);
          }
          // whitespace only is no short label: no warning
          warnings.length = 0;
          const blank = await make('short-label="   " label="Copy call number"');
          expect(text(button(blank))).to.equal('Copy call number');
          expect(warnings.length).to.equal(0);
        } finally {
          console.warn = warn;
        }
      });

      it('keeps symbols and combining marks: opposite operators differ, equivalent spellings match', async () => {
        const warn = console.warn;
        const warnings: string[] = [];
        console.warn = (...args: unknown[]) => warnings.push(args.join(' '));
        try {
          const opposite = await make('short-label="A>B" label="Copy A<B"', 'x');
          expect(text(button(opposite))).to.equal('Copy A<B');
          expect(warnings.length).to.equal(1);
          const same = await make('short-label="a<b" label="Copy A<B"', 'x');
          expect(text(button(same))).to.equal('a<b');
          // "café" composed in the label, decomposed (e + U+0301) in the short label
          const cafe = await make('short-label="cafe\u0301" label="Copy caf\u00e9 code"', 'x');
          expect(text(button(cafe)).normalize('NFC')).to.equal('caf\u00e9');
          expect(button(cafe).getAttribute('aria-label')).to.equal('Copy caf\u00e9 code');
          // a combining mark is not dropped: "cafe" is not "café"
          warnings.length = 0;
          const plain = await make('short-label="Copy cafe" label="Copy cafe\u0301 code"', 'x');
          expect(text(button(plain)).normalize('NFC')).to.equal('Copy caf\u00e9 code');
          expect(warnings.length).to.equal(1);
        } finally {
          console.warn = warn;
        }
      });

      it('names a custom label (no "Copy" prefix) by the label alone', async () => {
        const url = 'https://search.lib.virginia.edu/sources/uva_library/items/u4325362';
        const el = await make(
          `label="Get permalink" short-label="Get" value="${url}"`,
          'Permalink',
        );
        expect(text(button(el))).to.equal('Get');
        expect(button(el).getAttribute('aria-label')).to.equal('Get permalink');
        const plain = await make(`label="Get permalink" value="${url}"`, 'Permalink');
        expect(text(button(plain))).to.equal('Get permalink');
        expect(button(plain).hasAttribute('aria-label')).to.equal(false);
        // a bare "Copy" (any case) is still named with its value
        const bare = await make('label="copy"', 'X1');
        expect(button(bare).getAttribute('aria-label')).to.equal('copy X1');
      });

      it('keeps "Copy" on the row beside a long call number at 320px', async () => {
        await setViewport({ width: 320, height: 640 });
        try {
          const long = 'PS3545.I345 Z459 2003 v.2 c.3 Special Collections';
          const el = await make(SHORT, long);
          el.style.margin = '0';
          await nextFrame();
          const b = button(el).getBoundingClientRect();
          // one line of text in the 44px button: the short label does not wrap
          expect(b.height).to.be.below(60);
          const right = el.getBoundingClientRect().right;
          for (const n of [shownValue(el), button(el), status(el)])
            expect(n.getBoundingClientRect().right, n.className).to.be.at.most(right + 0.5);
          expect(document.documentElement.scrollWidth).to.be.at.most(320);
        } finally {
          await setViewport({ width: 800, height: 600 });
        }
      });

      it('passes axe (label in name) in light and dark', async () => {
        const el = await make(SHORT);
        await expectNoAxeViolations(el);
        await expectNoAxeViolations(el, undefined, { rules: ['label-content-name-mismatch'] });
        await inDarkMode(async () => {
          await expectNoAxeViolations(el);
        });
      });
    });

    it('keeps the 44px button and the row with no-style', async () => {
      const el = await make('no-style label="Copy call number"');
      expect(button(el).getBoundingClientRect().height).to.be.at.least(44);
      expect(getComputedStyle(root(el).querySelector('.wrap')!).display).to.equal('flex');
    });
  });
}
