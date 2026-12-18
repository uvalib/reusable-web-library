// <uvalib-loan-status> and loans.js (issue #113): a loan's or hold's status in words, its New York
// dates in <time datetime>, the rank to sort by, and an optional badge (AAA for overdue and
// recalled, a glyph per tone, light, dark and forced colours), inline in another component's list.
import { expect, fixture, waitUntil } from '@open-wc/testing';
import { emulateMedia, setViewport } from '@web/test-runner-commands';
import '../src/components/uvalib-loan-status/uvalib-loan-status.js';
import type { UvalibLoanStatus } from '../src/components/uvalib-loan-status/UvalibLoanStatus.js';
import {
  LOAN_SOON_DAYS,
  LOAN_STATUS_RANK,
  compareLoanStatus,
  loanStatus,
  loanStatusChangesAt,
  loanStatusRank,
  loanStatusText,
  type LoanStatusInput,
} from '../src/loans.js';
import {
  clock,
  fullDate,
  longDate,
  parseInstant,
} from '../src/components/uvalib-time-slots/slot-time.js';
import { expectNoAxeViolations } from './helpers/axe.js';
import { inDarkMode } from './helpers/dark.js';
import { CASES, EDGES, NOW } from './helpers/loan-cases.js';
import { forcedHighlightIsContrastTheme } from './helpers/platform.js';
import { contrast } from './helpers/scheme-colors.js';

const MODES = ['shadow', 'light'] as const;
const attr = (mode: (typeof MODES)[number]) => (mode === 'light' ? 'no-shadow-dom' : '');
const root = (el: Element): ParentNode => el.shadowRoot ?? el;
const line = (el: Element) => root(el).querySelector<HTMLElement>('.ls')!;
const times = (el: Element) =>
  [...root(el).querySelectorAll('time')].map((t) => [t.getAttribute('datetime'), t.textContent]);
const toAttrs = (input: LoanStatusInput) =>
  Object.entries({
    due: input.due,
    state: input.state,
    'recall-due': input.recallDue,
    'pickup-by': input.pickupBy,
    'queue-position': input.queuePosition,
  })
    .filter(([, v]) => v != null)
    .map(([k, v]) => `${k}="${String(v)}"`)
    .join(' ');

async function make(markup: string) {
  const el = await fixture<UvalibLoanStatus>(markup);
  await el.updateComplete;
  return el;
}

describe('loans.js (#113)', () => {
  it('words every state at a pinned now', () => {
    for (const [input, kind, text, datetimes] of CASES) {
      const s = loanStatus(input, NOW);
      const label = JSON.stringify(input);
      expect(s.text, label).to.equal(text);
      expect(s.kind, label).to.equal(kind);
      expect(s.rank, label).to.equal(LOAN_STATUS_RANK[kind]);
      expect(
        s.parts.flatMap((p) => (typeof p === 'string' ? [] : [p.datetime])),
        label,
      ).to.deep.equal(datetimes);
      expect(s.parts.map((p) => (typeof p === 'string' ? p : p.text)).join(''), label).to.equal(
        text,
      );
      expect(loanStatusText(input, NOW), label).to.equal(text);
      expect(loanStatusRank(input, NOW), label).to.equal(s.rank);
    }
  });

  it('year boundaries, New York midnight and daylight saving', () => {
    for (const [now, input, text] of EDGES)
      expect(loanStatus(input, now).text, `${now} ${JSON.stringify(input)}`).to.equal(text);
  });

  it('overdue from the date alone: no state, a past date', () => {
    const s = loanStatus({ due: '2026-11-30' }, NOW);
    expect([s.kind, s.tone, s.text]).to.deep.equal([
      'overdue',
      'danger',
      'Overdue since November 30',
    ]);
  });

  it('a recall in the past says overdue and the recall date, ranked with the overdue', () => {
    const s = loanStatus({ state: 'recalled', due: '2027-03-01', recallDue: '2026-12-10' }, NOW);
    expect([s.kind, s.recalled, s.rank, s.text]).to.deep.equal([
      'overdue',
      true,
      0,
      'Recalled: overdue since December 10',
    ]);
    // recall-due alone is a recall; a lost item's recall date is ignored.
    expect(loanStatus({ recallDue: '2027-01-05' }, NOW).kind).to.equal('recalled');
    expect(loanStatus({ state: 'lost', recallDue: '2027-01-05' }, NOW).kind).to.equal('lost');
  });

  it('the due-soon threshold: inclusive, soon-days 0 is today only, an invalid value is 7', () => {
    const kind = (due: string, soonDays?: unknown) =>
      loanStatus({ due, soonDays: soonDays as number }, NOW).kind;
    expect(LOAN_SOON_DAYS).to.equal(7);
    expect([kind('2026-12-24'), kind('2026-12-25'), kind('2026-12-26')]).to.deep.equal([
      'due-soon',
      'due-soon',
      'due',
    ]);
    expect([kind('2026-12-20', 2), kind('2026-12-21', 2)]).to.deep.equal(['due-soon', 'due']);
    expect([kind('2026-12-20', '2'), kind('2026-12-21', '2')]).to.deep.equal(['due-soon', 'due']);
    expect([kind('2026-12-18', 0), kind('2026-12-19', 0)]).to.deep.equal(['due-soon', 'due']);
    // Tomorrow keeps its words when it is not "soon".
    expect(loanStatus({ due: '2026-12-19', soonDays: 0 }, NOW).text).to.equal(
      'Due tomorrow, Saturday, December 19',
    );
    for (const v of [-1, NaN, 'soon', ''])
      expect([kind('2026-12-25', v), kind('2026-12-26', v)], String(v)).to.deep.equal([
        'due-soon',
        'due',
      ]);
    expect(loanStatus({ due: '2027-01-15', soonDays: 30 }, NOW).text).to.equal(
      'Due in 28 days, Friday, January 15',
    );
  });

  it('a timed deadline: overdue from that instant; end of day is 23:59 to 23:59:59', () => {
    expect(loanStatus({ due: '2026-12-18T10:00' }, NOW).kind).to.equal('due-soon');
    expect(loanStatus({ due: '2026-12-18T10:00' }, '2026-12-18T10:00:01-05:00').text).to.equal(
      'Overdue since 10am today',
    );
    expect(loanStatus({ due: '2026-12-18T23:58' }, NOW).text).to.equal('Due today at 11:58pm');
    expect(loanStatus({ due: '2026-12-18T23:59:59' }, NOW).text).to.equal('Due today');
    expect(loanStatus({ due: '2026-12-18T23:59' }, '2026-12-18T23:59:30-05:00').text).to.equal(
      'Due today',
    );
    expect(loanStatus({ due: '2026-12-18T00:30' }, NOW).text).to.equal(
      'Overdue since 12:30am today',
    );
  });

  it('the hour repeated in November is its first occurrence (EDT), as slot-time.ts reads it', () => {
    expect(parseInstant('2026-11-01T01:30')).to.equal(Date.parse('2026-11-01T05:30:00Z'));
    const s = loanStatus({ due: '2026-11-01T01:30' }, '2026-11-01T05:45:00Z');
    expect(s.text).to.equal('Overdue since 1:30am today');
    expect((s.parts[1] as { datetime: string }).datetime).to.equal('2026-11-01T01:30-04:00');
    expect(loanStatus({ due: '2026-11-01T01:30' }, '2026-11-01T05:15:00Z').text).to.equal(
      'Due today at 1:30am',
    );
    // The hour skipped in March is the hour after.
    expect(loanStatus({ due: '2027-03-14T02:30' }, '2027-03-14T00:00').text).to.equal(
      'Due today at 3:30am',
    );
  });

  it('invalid or missing dates are ignored; an invalid now is the clock', () => {
    for (const due of [
      '',
      'soon',
      '2026-13-01',
      '2026-12-18T12:60',
      '12/18/2026',
      null,
      undefined,
      NaN,
    ])
      expect(loanStatus({ due: due as string }, NOW).text, String(due)).to.equal('No due date');
    const real = loanStatus({ due: '2999-01-01' }).text;
    expect(loanStatus({ due: '2999-01-01' }, 'not a date').text).to.equal(real);
    expect(loanStatus(null, NOW).text).to.equal('No due date');
    // Dates and ms are accepted.
    const at = Date.parse('2026-12-21T20:00:00Z');
    expect(loanStatus({ due: at }, NOW).text).to.equal('Due in 3 days, Monday, December 21 at 3pm');
    expect(loanStatus({ due: new Date(at) }, at - 3 * 86400000).text).to.equal(
      'Due in 3 days, Monday, December 21 at 3pm',
    );
  });

  it('the dates and times are the hours and time-slot components’ (slot-time.ts)', () => {
    for (const date of ['2026-12-21', '2027-01-01', '2026-11-02', '2027-03-15']) {
      const now = Date.parse(`${date}T12:00:00Z`) - 3 * 86400000;
      expect(loanStatus({ due: date }, now).text).to.equal(`Due in 3 days, ${longDate(date)}`);
      // The year, as fullDate writes it.
      expect(loanStatus({ due: date }, now - 400 * 86400000).text).to.equal(
        `Due ${fullDate(date).replace(/^\w+, /, '')}`,
      );
    }
    for (const t of ['15:00', '09:30', '12:00', '00:30', '13:05']) {
      const due = `2026-12-18T${t}`;
      expect(loanStatus({ due }, '2026-12-18T00:00:00-05:00').text).to.equal(
        `Due today at ${clock(parseInstant(due))}`,
      );
    }
  });

  it('the rank order, and compareLoanStatus sorts attention first, then the earliest date', () => {
    expect(
      Object.entries(LOAN_STATUS_RANK)
        .sort((a, b) => a[1] - b[1])
        .map(([k]) => k),
    ).to.deep.equal([
      'overdue',
      'recalled',
      'lost',
      'claims-returned',
      'due-soon',
      'ready',
      'due',
      'pickup-expired',
      'in-transit',
      'waiting',
      'none',
    ]);
    const list: LoanStatusInput[] = [
      {},
      { state: 'waiting', queuePosition: 4 },
      { due: '2027-02-01' },
      { state: 'waiting', queuePosition: 1 },
      { state: 'in-transit' },
      { state: 'ready', pickupBy: '2026-12-28' },
      { due: '2026-12-21' },
      { state: 'claims-returned' },
      { state: 'lost' },
      { recallDue: '2027-01-05' },
      { due: '2026-12-10' },
      { due: '2026-12-01' },
      { state: 'ready', pickupBy: '2026-12-10' },
      { due: '2026-12-19' },
      { state: 'recalled', recallDue: '2026-12-15' },
      { state: 'overdue' },
    ];
    const sorted = [...list]
      .sort((a, b) => compareLoanStatus(a, b, NOW))
      .map((i) => loanStatusText(i, NOW));
    expect(sorted).to.deep.equal([
      'Overdue since December 1',
      'Overdue since December 10',
      'Recalled: overdue since December 15',
      'Overdue',
      'Recalled: return by January 5, 2027',
      'Marked lost',
      'Reported as returned',
      'Due tomorrow, Saturday, December 19',
      'Due in 3 days, Monday, December 21',
      'Ready for pickup until December 28',
      'Due February 1, 2027',
      'Pickup ended December 10',
      'In transit to the pickup location',
      'Waiting, next in line',
      'Waiting, number 4 in line',
      'No due date',
    ]);
  });

  it('loanStatusChangesAt: the next New York midnight, or a deadline sooner', () => {
    const now = Date.parse(NOW);
    expect(loanStatusChangesAt({}, now)).to.equal(Date.parse('2026-12-19T05:00:00Z'));
    expect(loanStatusChangesAt({ due: '2026-12-18T15:00' }, now)).to.equal(
      Date.parse('2026-12-18T20:00:00Z') + 1,
    );
    // A day's end is the same midnight.
    expect(loanStatusChangesAt({ due: '2026-12-18' }, now)).to.equal(
      Date.parse('2026-12-19T05:00:00Z'),
    );
  });
});

describe('<uvalib-loan-status> (#113)', function () {
  this.timeout(20000);
  // The invalid dates among the cases warn (tested once below); keep the log quiet.
  const warn = console.warn;
  beforeEach(() => {
    console.warn = () => {};
  });

  afterEach(async () => {
    console.warn = warn;
    await emulateMedia({ forcedColors: 'none', colorScheme: 'light' });
    await setViewport({ width: 800, height: 600 });
  });

  for (const mode of MODES) {
    describe(mode, () => {
      it('renders every state’s words, each date in <time datetime>', async () => {
        for (const [input, kind, text, datetimes] of CASES) {
          const el = await make(
            `<uvalib-loan-status ${attr(mode)} now="${NOW}" ${toAttrs(input)}></uvalib-loan-status>`,
          );
          const label = JSON.stringify(input);
          expect(line(el).textContent, label).to.equal(text);
          expect(el.text, label).to.equal(text);
          expect(el.kind, label).to.equal(kind);
          expect(el.rank, label).to.equal(LOAN_STATUS_RANK[kind]);
          expect(
            times(el).map(([d]) => d),
            label,
          ).to.deep.equal(datetimes);
          expect(line(el).dataset.kind).to.equal(kind);
          el.remove();
        }
      });

      it('is not a live region and has no role: the words are the content', async () => {
        const el = await make(
          `<uvalib-loan-status ${attr(mode)} badge now="${NOW}" due="2026-12-01"></uvalib-loan-status>`,
        );
        for (const n of [el, ...root(el).querySelectorAll('*')]) {
          expect(n.getAttribute('role'), n.localName).to.equal(null);
          expect(n.getAttribute('aria-live'), n.localName).to.equal(null);
        }
        const glyph = root(el).querySelector('svg')!;
        expect(glyph.getAttribute('aria-hidden')).to.equal('true');
        expect(glyph.querySelector('title')).to.equal(null);
        expect(getComputedStyle(el).display).to.equal('inline');
      });

      it('updates with its attributes and properties; rank is read-only', async () => {
        const el = await make(
          `<uvalib-loan-status ${attr(mode)} now="${NOW}" due="2026-12-21"></uvalib-loan-status>`,
        );
        expect(el.text).to.equal('Due in 3 days, Monday, December 21');
        el.setAttribute('soon-days', '2');
        await el.updateComplete;
        expect([el.kind, line(el).textContent]).to.deep.equal(['due', 'Due December 21']);
        el.recallDue = '2026-12-19';
        await el.updateComplete;
        expect(line(el).textContent).to.equal(
          'Recalled: return by tomorrow, Saturday, December 19',
        );
        el.now = Date.parse('2026-12-20T12:00:00Z');
        await el.updateComplete;
        expect([el.rank, line(el).textContent]).to.deep.equal([
          0,
          'Recalled: overdue since yesterday',
        ]);
        expect(() => ((el as unknown as { rank: number }).rank = 5)).to.throw();
        el.setAttribute('state', 'waiting');
        el.setAttribute('queue-position', '2');
        await el.updateComplete;
        expect(line(el).textContent).to.equal('Waiting, number 2 in line');
      });

      it('warns once for a value that is not a date', async () => {
        const warn = console.warn;
        const said: string[] = [];
        console.warn = (m: string) => said.push(m);
        try {
          const el = await make(
            `<uvalib-loan-status ${attr(mode)} now="${NOW}" due="next week"></uvalib-loan-status>`,
          );
          el.requestUpdate();
          await el.updateComplete;
          expect(line(el).textContent).to.equal('No due date');
          expect(said).to.deep.equal([
            '<uvalib-loan-status>: due is not an ISO 8601 date or date and time, so it is ignored.',
          ]);
        } finally {
          console.warn = warn;
        }
      });

      it('badge: the status badge of its tone, with a glyph; plain words without it', async () => {
        const tones: [LoanStatusInput, string][] = [
          [{ due: '2026-12-01' }, 'danger'],
          [{ recallDue: '2027-01-05' }, 'danger'],
          [{ state: 'lost' }, 'danger'],
          [{ due: '2026-12-21' }, 'warning'],
          [{ state: 'claims-returned' }, 'warning'],
          [{ state: 'ready', pickupBy: '2026-12-28' }, 'success'],
          [{ state: 'in-transit' }, 'info'],
          [{ state: 'waiting', queuePosition: 2 }, 'info'],
          [{ due: '2027-12-22' }, ''],
          [{}, ''],
        ];
        const glyphs = new Map<string, string>();
        for (const [input, tone] of tones) {
          const el = await make(
            `<uvalib-loan-status ${attr(mode)} badge now="${NOW}" ${toAttrs(input)}></uvalib-loan-status>`,
          );
          const ls = line(el);
          expect(ls.classList.contains('uvalib-badge'), tone).to.equal(true);
          for (const t of ['danger', 'warning', 'success', 'info'])
            expect(ls.classList.contains(`uvalib-badge--${t}`), `${tone} ${t}`).to.equal(
              t === tone,
            );
          const shape = ls.querySelector('svg')!.innerHTML.replace(/<!--[^>]*-->/g, '');
          if (glyphs.has(tone)) expect(glyphs.get(tone)).to.equal(shape);
          glyphs.set(tone, shape);
          expect(ls.textContent).to.equal(loanStatusText(input, NOW));
          el.badge = false;
          await el.updateComplete;
          expect(line(el).classList.contains('uvalib-badge')).to.equal(false);
          expect(line(el).querySelector('svg')).to.equal(null);
          el.remove();
        }
        // A different glyph for each tone: never colour alone.
        expect(new Set(glyphs.values()).size).to.equal(5);
      });

      it('without the badge, overdue and recalled are bold (a cue besides colour)', async () => {
        const el = await make(
          `<uvalib-loan-status ${attr(mode)} now="${NOW}" due="2026-12-01"></uvalib-loan-status>`,
        );
        expect(getComputedStyle(line(el)).fontWeight).to.equal('600');
        el.due = '2027-12-22';
        await el.updateComplete;
        expect(getComputedStyle(line(el)).fontWeight).to.equal('400');
      });

      for (const scheme of ['light', 'dark'] as const) {
        it(`badge contrast: AAA (7:1) for overdue and recalled, and every tone (${scheme})`, async () => {
          const check = async () => {
            const cases: LoanStatusInput[] = [
              { due: '2026-12-01' },
              { recallDue: '2027-01-05' },
              { state: 'recalled', recallDue: '2026-12-01' },
              { state: 'lost' },
              { due: '2026-12-21' },
              { state: 'ready' },
              { state: 'waiting' },
              { due: '2027-12-22' },
            ];
            for (const input of cases) {
              const el = await make(
                `<uvalib-loan-status ${attr(mode)} badge now="${NOW}" ${toAttrs(input)}></uvalib-loan-status>`,
              );
              const s = getComputedStyle(line(el));
              const ratio = contrast(s.color, s.backgroundColor);
              expect(
                ratio,
                `${JSON.stringify(input)} ${s.color} on ${s.backgroundColor}`,
              ).to.be.at.least(7);
              // The glyph is the text colour.
              expect(getComputedStyle(line(el).querySelector('svg')!).color).to.equal(s.color);
              el.remove();
            }
          };
          if (scheme === 'dark') await inDarkMode(check);
          else await check();
        });
      }

      it('forced colours: a visible border and the glyph in the text colour', async () => {
        await emulateMedia({ forcedColors: 'active' });
        const el = await make(
          `<uvalib-loan-status ${attr(mode)} badge now="${NOW}" due="2026-12-01"></uvalib-loan-status>`,
        );
        const s = getComputedStyle(line(el));
        expect(s.borderTopStyle).to.equal('solid');
        expect(s.borderTopColor).to.not.equal('rgba(0, 0, 0, 0)');
        expect(s.borderTopColor).to.not.equal(s.backgroundColor);
        expect(getComputedStyle(line(el).querySelector('svg')!).color).to.equal(s.color);
        await expectNoAxeViolations(el, undefined, {
          disable: forcedHighlightIsContrastTheme() ? [] : ['color-contrast'],
        });
      });

      it('strict axe at 320px, light and dark, a list of every state with and without the badge; no sideways scroll', async () => {
        await setViewport({ width: 320, height: 800 });
        const items = CASES.map(
          ([input], i) =>
            `<li>A long title of a book that wraps at 320px, number ${i}: <uvalib-loan-status ${attr(mode)} ${i % 2 ? 'badge' : ''} now="${NOW}" ${toAttrs(input)}></uvalib-loan-status></li>`,
        ).join('');
        const list = await fixture<HTMLElement>(
          `<ul style="margin: 0; padding: 0 0 0 1rem">${items}</ul>`,
        );
        await Promise.all(
          [...list.querySelectorAll<UvalibLoanStatus>('uvalib-loan-status')].map(
            (e) => e.updateComplete,
          ),
        );
        expect(document.documentElement.scrollWidth).to.be.at.most(320);
        for (const e of list.querySelectorAll('uvalib-loan-status'))
          expect(e.getBoundingClientRect().right, e.textContent ?? '').to.be.at.most(320);
        await expectNoAxeViolations(list);
        await inDarkMode(() => expectNoAxeViolations(list));
      });
    });
  }

  it('inside another component’s list item (a <li> in a shadow root): inline, read in the line', async () => {
    const host = await fixture<HTMLElement>('<div></div>');
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = `<style>li { padding: 0.5rem 0; }</style><ul role="list">
        <li><span class="title">Middlemarch</span> <uvalib-loan-status badge now="${NOW}" due="2026-12-01"></uvalib-loan-status></li>
        <li><span class="title">Persuasion</span> <uvalib-loan-status now="${NOW}" due="2026-12-21"></uvalib-loan-status></li>
      </ul>`;
    const els = [...shadow.querySelectorAll<UvalibLoanStatus>('uvalib-loan-status')];
    await Promise.all(els.map((e) => e.updateComplete));
    const [first, second] = els as [UvalibLoanStatus, UvalibLoanStatus];
    expect(first.text).to.equal('Overdue since December 1');
    expect(second.text).to.equal('Due in 3 days, Monday, December 21');
    // On the title's line: inline, not a block of its own.
    const li = shadow.querySelector('li')!;
    const title = li.querySelector('.title')!.getBoundingClientRect();
    const badge = line(first).getBoundingClientRect();
    expect(badge.top).to.be.below(title.bottom);
    expect(badge.left).to.be.at.least(title.right);
    // Its styles reach it in that shadow root: the badge colours.
    expect(getComputedStyle(line(first)).backgroundColor).to.not.equal('rgba(0, 0, 0, 0)');
    await expectNoAxeViolations(host);
  });

  describe('without now, the clock runs', () => {
    const realNow = Date.now;
    let clockNow = 0;
    beforeEach(() => {
      Date.now = () => clockNow;
    });
    afterEach(() => {
      Date.now = realNow;
      delete (document as { visibilityState?: unknown }).visibilityState;
    });
    const says = (el: Element, text: string) =>
      waitUntil(() => line(el).textContent === text, `never said "${text}"`, { timeout: 5000 });

    it('redraws when a deadline passes', async () => {
      clockNow = Date.parse('2026-12-18T19:59:59-05:00');
      const el = await make('<uvalib-loan-status due="2026-12-18T20:00"></uvalib-loan-status>');
      expect(line(el).textContent).to.equal('Due today at 8pm');
      clockNow += 2000;
      await says(el, 'Overdue since 8pm today');
    });

    it('redraws at New York midnight', async () => {
      clockNow = Date.parse('2026-12-18T23:59:59.5-05:00');
      const el = await make('<uvalib-loan-status due="2026-12-18"></uvalib-loan-status>');
      expect(line(el).textContent).to.equal('Due today');
      clockNow += 1000;
      await says(el, 'Overdue since yesterday');
    });

    it('redraws when the page is shown again (a laptop that slept)', async () => {
      clockNow = Date.parse('2026-12-18T12:00:00-05:00');
      const el = await make('<uvalib-loan-status due="2026-12-18"></uvalib-loan-status>');
      clockNow = Date.parse('2026-12-20T09:00:00-05:00');
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
      await el.updateComplete;
      expect(line(el).textContent).to.equal('Due today');
      Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
      await says(el, 'Overdue since December 18');
    });

    it('keeps running after the element is moved', async () => {
      clockNow = Date.parse('2026-12-18T19:59:59-05:00');
      const wrap = await fixture<HTMLElement>(
        '<div><ul><li><uvalib-loan-status due="2026-12-18T20:00"></uvalib-loan-status></li></ul><ul></ul></div>',
      );
      const el = wrap.querySelector<UvalibLoanStatus>('uvalib-loan-status')!;
      await el.updateComplete;
      wrap.lastElementChild!.append(el.parentElement!);
      clockNow += 2000;
      await says(el, 'Overdue since 8pm today');
    });

    it('an invalid now is ignored and the clock runs; ms as text pins it', async () => {
      clockNow = Date.parse('2026-12-18T19:59:59-05:00');
      const el = await make(
        '<uvalib-loan-status now="soon" due="2026-12-18T20:00"></uvalib-loan-status>',
      );
      expect(line(el).textContent).to.equal('Due today at 8pm');
      clockNow += 2000;
      await says(el, 'Overdue since 8pm today');
      el.setAttribute('now', String(Date.parse('2026-12-18T10:00:00-05:00')));
      await el.updateComplete;
      expect(line(el).textContent).to.equal('Due today at 8pm');
    });
  });

  it('no-style: plain words, still inline', async () => {
    const el = await make(
      `<uvalib-loan-status no-style badge now="${NOW}" due="2026-12-01"></uvalib-loan-status>`,
    );
    expect(line(el).textContent).to.equal('Overdue since December 1');
    expect(times(el)).to.deep.equal([['2026-12-01', 'December 1']]);
  });
});
