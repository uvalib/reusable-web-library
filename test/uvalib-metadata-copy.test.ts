// Copy buttons on <uvalib-metadata> rows (issue #71): `copy` on an item, `data-copy` on a
// <dd>; single values only; a link copies its URL; the same status and fallback as
// <uvalib-copy>; the How to cite row uses the same helper.
import { expect, fixture, waitUntil } from '@open-wc/testing';
import { sendKeys, setViewport } from '@web/test-runner-commands';
import '../src/components/uvalib-metadata/uvalib-metadata.js';
import type {
  MetadataItem,
  UvalibMetadata,
} from '../src/components/uvalib-metadata/UvalibMetadata.js';
import { expectNoAxeViolations } from './helpers/axe.js';
import { recordAnalytics } from './helpers/analytics.js';
import { blockClipboardPolicy } from './helpers/clipboard.js';
import { inDarkMode } from './helpers/dark.js';
import { focusFromTop, TAB } from './helpers/keys.js';

const root = (el: Element): ParentNode => el.shadowRoot ?? el;
const text = (n: Element) => n.textContent!.replace(/\s+/g, ' ').trim();
const rows = (el: Element) => [
  ...root(el).querySelectorAll<HTMLElement>(el.shadowRoot ? 'dl > .row' : ':scope > dl > .row'),
];
const row = (el: Element, label: string) =>
  rows(el).find((r) => text(r.querySelector('dt')!) === label)!;
const copyButton = (r: Element) => r.querySelector<HTMLButtonElement>('dd .copy button');
const status = (r: Element) => r.querySelector<HTMLElement>('dd .copy [role="status"]')!;
const selected = () => document.getSelection()!.toString();
const tick = () => new Promise((r) => setTimeout(r, 30));

function stubClipboard(opts: { fail?: boolean } = {}) {
  const copied: string[] = [];
  Object.defineProperty(navigator, 'clipboard', {
    value: {
      writeText: async (t: string) => {
        if (opts.fail) throw new Error('denied');
        copied.push(t);
      },
    },
    configurable: true,
  });
  return { copied, restore: () => delete (navigator as { clipboard?: unknown }).clipboard };
}

async function warnings(fn: () => Promise<void>): Promise<string[]> {
  const orig = console.warn;
  const warns: string[] = [];
  console.warn = (...a: unknown[]) => void warns.push(a.join(' '));
  try {
    await fn();
  } finally {
    console.warn = orig;
  }
  return warns;
}

const MARKUP = `<dl>
  <dt>Title</dt><dd>Nineteen eighty-four</dd>
  <dt>Call number</dt><dd data-copy>PR6029.R8 N63 1982</dd>
  <dt>Permalink</dt><dd data-copy="Copy link to this record"><a href="/items/u123">View in Virgo</a></dd>
  <dt>ISBN</dt><dd data-copy><ul><li>9780140449136</li><li>0140449132</li></ul></dd>
</dl>`;

const ITEMS: MetadataItem[] = [
  { label: 'Title', value: 'Nineteen eighty-four' },
  { label: 'Call number', value: 'PR6029.R8 N63 1982', copy: true },
  {
    label: 'Permalink',
    value: { label: 'View in Virgo', href: '/items/u123' },
    copy: 'Copy link to this record',
  },
  { label: 'ISBN', value: '9780140449136', copy: true },
  { label: 'Subjects', value: ['Totalitarianism', 'Dystopias'], copy: true },
];

for (const mode of ['shadow', 'no-shadow-dom'] as const) {
  for (const source of ['markup', 'items'] as const) {
    describe(`uvalib-metadata copy rows (${mode}, ${source})`, () => {
      const attr = mode === 'no-shadow-dom' ? 'no-shadow-dom' : '';
      const make = async () => {
        let el!: UvalibMetadata;
        const warns = await warnings(async () => {
          el = await fixture<UvalibMetadata>(
            `<uvalib-metadata ${attr}>${source === 'markup' ? MARKUP : ''}</uvalib-metadata>`,
          );
          if (source === 'items') el.items = ITEMS;
          await el.updateComplete;
        });
        return { el, warns };
      };
      afterEach(() => document.getSelection()?.removeAllRanges());

      it('adds “Copy <label>” under single values only, with an empty status in the page', async () => {
        const { el, warns } = await make();
        expect(copyButton(row(el, 'Title'))).to.equal(null);
        expect(text(copyButton(row(el, 'Call number'))!)).to.equal('Copy call number');
        expect(text(copyButton(row(el, 'Permalink'))!)).to.equal('Copy link to this record');
        if (source === 'items') expect(text(copyButton(row(el, 'ISBN'))!)).to.equal('Copy ISBN');
        const list = source === 'markup' ? 'ISBN' : 'Subjects';
        expect(copyButton(row(el, list))).to.equal(null);
        expect(warns.join('\n')).to.contain('only single values have a Copy button');
        const s = status(row(el, 'Call number'));
        expect(s.textContent!.trim()).to.equal('');
        expect(s.getAttribute('aria-atomic')).to.equal('true');
        expect(getComputedStyle(s).display).to.not.equal('none');
        expect(copyButton(row(el, 'Call number'))!.getBoundingClientRect().height).to.be.at.least(
          44,
        );
      });

      it("copies the value, or a link's absolute URL, and says what was copied", async () => {
        const clip = stubClipboard();
        try {
          const { el } = await make();
          const call = row(el, 'Call number');
          copyButton(call)!.click();
          await waitUntil(() => status(call).textContent!.trim() !== '', 'no status');
          expect(text(status(call))).to.equal('Call number copied');
          const link = row(el, 'Permalink');
          copyButton(link)!.click();
          await waitUntil(() => status(link).textContent!.trim() !== '', 'no status');
          expect(text(status(link))).to.equal('Link to this record copied');
          expect(clip.copied).to.deep.equal([
            'PR6029.R8 N63 1982',
            new URL('/items/u123', document.baseURI).href,
          ]);
          // Each row has its own status.
          expect(text(status(call))).to.equal('Call number copied');
        } finally {
          clip.restore();
        }
      });

      it('when copying fails, puts the value in the status and selects it there', async () => {
        const clip = stubClipboard({ fail: true });
        try {
          const { el } = await make();
          const call = row(el, 'Call number');
          copyButton(call)!.click();
          await waitUntil(() => selected() !== '', 'nothing selected');
          expect(text(status(call))).to.equal(
            'Could not copy. The call number, PR6029.R8 N63 1982, is selected: press Ctrl+C (Command+C on a Mac) to copy it.',
          );
          expect(selected()).to.equal('PR6029.R8 N63 1982');
        } finally {
          clip.restore();
        }
      });

      it('does not call a clipboard the permissions policy blocks', async () => {
        const clip = stubClipboard();
        const unblock = blockClipboardPolicy();
        try {
          const { el } = await make();
          const call = row(el, 'Call number');
          copyButton(call)!.click();
          await waitUntil(() => status(call).textContent!.trim() !== '', 'no status');
          expect(clip.copied).to.deep.equal([]);
          expect(text(status(call))).to.match(/^Could not copy\. The call number/);
        } finally {
          unblock();
          clip.restore();
        }
      });

      it('reports “copy, row N”, never the label or value', async () => {
        const clip = stubClipboard();
        const rec = recordAnalytics();
        try {
          const { el } = await make();
          expect(rec.events).to.deep.equal([]);
          copyButton(row(el, 'Call number'))!.click();
          await tick();
          expect(rec.of('uvalib-analytics-event').map((d) => d.event)).to.deep.equal([
            ['uvalib-metadata', 'copy', 'row 2'],
          ]);
          expect(JSON.stringify(rec.events)).to.not.match(/PR6029|call number/i);
        } finally {
          rec.restore();
          clip.restore();
        }
      });

      it('copies with the keyboard', async () => {
        const clip = stubClipboard();
        try {
          const { el } = await make();
          focusFromTop();
          let guard = 0;
          const target = copyButton(row(el, 'Call number'))!;
          const active = () => {
            let a = document.activeElement;
            while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement;
            return a;
          };
          while (active() !== target && guard++ < 10) await sendKeys({ press: TAB });
          expect(active() === target).to.equal(true);
          await sendKeys({ press: 'Enter' });
          await waitUntil(() => clip.copied.length === 1, 'Enter did not copy');
        } finally {
          clip.restore();
        }
      });

      it('passes axe in light and dark (with a fallback message), and fits 320px', async () => {
        const clip = stubClipboard({ fail: true });
        try {
          await setViewport({ width: 320, height: 640 });
          const { el } = await make();
          copyButton(row(el, 'Permalink'))!.click();
          await waitUntil(() => selected() !== '', 'nothing selected');
          expect(document.documentElement.scrollWidth).to.be.at.most(320);
          await expectNoAxeViolations(el);
          await inDarkMode(async () => {
            await expectNoAxeViolations(el);
          });
        } finally {
          clip.restore();
          await setViewport({ width: 800, height: 600 });
        }
      });
    });
  }
}
