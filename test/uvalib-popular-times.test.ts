// <uvalib-popular-times> (issue #105): typical busyness by hour for each weekday, the current
// hour marked, the live reading drawn over it and said in words, a day picker and a table view.
import { expect, fixture, waitUntil } from '@open-wc/testing';
import { emulateMedia, sendKeys } from '@web/test-runner-commands';
import '../src/components/uvalib-popular-times/uvalib-popular-times.js';
import {
  hourText,
  popularTimesLevel,
  popularTimesTiming,
  todaySentence,
  type PopularTimesDays,
  type UvalibPopularTimes,
} from '../src/components/uvalib-popular-times/UvalibPopularTimes.js';
import { expectNoAxeViolations } from './helpers/axe.js';
import { inDarkMode } from './helpers/dark.js';
import { forcedHighlightIsContrastTheme } from './helpers/platform.js';

const MODES = ['shadow', 'light'] as const;
const attr = (mode: (typeof MODES)[number]) => (mode === 'light' ? 'no-shadow-dom' : '');
const root = (el: Element): ParentNode => el.shadowRoot ?? el;
const text = (n: ParentNode | Element | null | undefined) =>
  (n?.textContent ?? '').replace(/\s+/g, ' ').trim();
/** The words a screen reader gets: the text, less what is `aria-hidden` (the short age). */
const said = (n: Element | null | undefined) => {
  if (!n) return '';
  const copy = n.cloneNode(true) as Element;
  copy.querySelectorAll('[aria-hidden="true"]').forEach((h) => h.remove());
  return text(copy);
};
/** On screen: laid out and wider than the 1px of visually hidden text. */
const visible = (n: Element | null | undefined) => !!n && n.getBoundingClientRect().width > 1;
const frame = () => new Promise((r) => requestAnimationFrame(r));
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// A controllable clock: Tuesday 15 December 2026, 2:30pm in New York (EST).
const NOW = Date.parse('2026-12-15T19:30:00Z');
const clock = { now: NOW };
const realNow = Date.now;
const ago = (minutes: number) => new Date(clock.now - minutes * 60000).toISOString();

/** 7am to 2am (hour 25 is 1am), peaking at 2pm (100). */
const clemons = (scale = 1) =>
  Array.from({ length: 19 }, (_, i) => {
    const hour = 7 + i;
    return { hour, value: Math.round(scale * Math.max(5, 100 - Math.abs(hour - 14) * 12)) };
  });
const DAYS: PopularTimesDays = {
  mon: { hours: clemons(0.9) },
  tue: { hours: clemons() },
  wed: { hours: clemons() },
  thu: { hours: clemons() },
  fri: { hours: clemons(0.7).filter((h) => h.hour < 21) },
  sat: { closed: true },
  sun: { hours: [] },
};

async function settle(el: UvalibPopularTimes) {
  for (let i = 0; i < 3; i++) {
    await el.updateComplete;
    await frame();
  }
}

async function make(markup: string, set: Partial<UvalibPopularTimes> = {}) {
  const el = await fixture<UvalibPopularTimes>(markup);
  Object.assign(el, set);
  await settle(el);
  return el;
}

const q = <T extends Element = HTMLElement>(el: Element, sel: string) =>
  root(el).querySelector<T>(sel);
const qa = <T extends Element = HTMLElement>(el: Element, sel: string) => [
  ...root(el).querySelectorAll<T>(sel),
];
const dayButtons = (el: Element) => qa<HTMLButtonElement>(el, '.pt-day');
const pressed = (el: Element) =>
  dayButtons(el).findIndex((b) => b.getAttribute('aria-pressed') === 'true');
const rows = (el: Element) =>
  qa(el, '.pt-table tbody tr').map((tr) => [...tr.children].map((c) => text(c)));
const heights = (el: Element) =>
  qa(el, '.pt-slot').map(
    (s) => s.querySelector<HTMLElement>('.pt-bar')?.style.getPropertyValue('--pt-h') ?? null,
  );
const active = (el: Element) =>
  el.shadowRoot ? el.shadowRoot.activeElement : document.activeElement;

/** Tuesday so far (the clock's day): 7am to 8pm, quieter in the afternoon (past 2pm ignored). */
const TODAY = {
  hours: [
    { hour: 7, value: 16 },
    { hour: 8, level: 'a-little-busy' as const },
    { hour: 9, value: 40 },
    { hour: 10, value: 52 },
    { hour: 11, value: 64 },
    { hour: 12, value: 60 },
    { hour: 13, level: 'busy' as const },
    { hour: 14, value: 10 },
    { hour: 20, value: 99 },
  ],
};
const todayHours = (el: Element) =>
  qa(el, '.pt-slot').flatMap((s) => {
    const t = s.querySelector<HTMLElement>('.pt-today-bar');
    return t ? [[Number(s.dataset.hour), t.style.getPropertyValue('--pt-h')]] : [];
  });
const keyWords = (el: Element) => qa(el, '.pt-key-item').map((i) => text(i));

const axeForced = (el: Element) =>
  expectNoAxeViolations(el, undefined, {
    disable: forcedHighlightIsContrastTheme() ? [] : ['color-contrast'],
  });

describe('uvalib-popular-times (#105)', function () {
  this.timeout(30000);
  const timing = { ...popularTimesTiming };
  beforeEach(() => {
    clock.now = NOW;
    Date.now = () => clock.now;
  });
  afterEach(async () => {
    Date.now = realNow;
    Object.assign(popularTimesTiming, timing);
    await emulateMedia({ forcedColors: 'none' });
  });

  it('the thresholds, at their edges, and the hour labels', () => {
    expect([0, 24, 25, 49, 50, 74, 75, 100].map(popularTimesLevel)).to.deep.equal([
      'not-busy',
      'not-busy',
      'a-little-busy',
      'a-little-busy',
      'busy',
      'busy',
      'very-busy',
      'very-busy',
    ]);
    expect([0, 7, 12, 13, 23, 24, 25].map(hourText)).to.deep.equal([
      '12am',
      '7am',
      '12pm',
      '1pm',
      '11pm',
      '12am',
      '1am',
    ]);
  });

  it('today so far in one sentence: the rule at its cases (#112)', () => {
    const say = (hours: [number, number][]) => todaySentence(hours);
    expect(say([])).to.equal('');
    expect(say([[9, 1]])).to.equal('');
    expect(
      say([
        [9, 1],
        [10, 1],
      ]),
    ).to.equal('Busier than usual today so far.');
    expect(
      say([
        [9, -1],
        [10, -1],
        [14, -1],
      ]),
    ).to.equal('Quieter than usual today so far.');
    // A part of the day: all its hours, or most of them.
    expect(
      say([
        [9, -1],
        [10, -1],
        [11, -1],
        [12, 0],
        [13, 0],
      ]),
    ).to.equal('Quieter than usual in the morning.');
    expect(
      say([
        [9, 0],
        [10, 0],
        [11, 0],
        [12, 1],
        [13, 1],
        [14, 1],
        [15, 0],
      ]),
    ).to.equal('Busier than usual most of the afternoon.');
    // Parts that disagree: both, in one sentence.
    expect(
      say([
        [9, 1],
        [10, 1],
        [12, -1],
        [13, -1],
      ]),
    ).to.equal('Busier than usual in the morning, quieter in the afternoon.');
    expect(
      say([
        [9, 1],
        [10, 1],
        [11, 0],
        [12, -1],
        [13, -1],
      ]),
    ).to.equal('Busier than usual most of the morning, quieter in the afternoon.');
    // Several parts the same way, or most hours across two parts.
    expect(
      say([
        [9, 1],
        [10, 1],
        [11, 0],
        [13, 1],
        [14, 1],
        [15, 0],
      ]),
    ).to.equal('Busier than usual most of the day so far.');
    expect(
      say([
        [11, 1],
        [12, 1],
        [13, 0],
      ]),
    ).to.equal('Busier than usual most of the day so far.');
    // After midnight is the evening.
    expect(
      say([
        [23, -1],
        [24, -1],
        [25, 0],
      ]),
    ).to.equal('Quieter than usual most of the evening.');
    // As usual, and mixed.
    expect(
      say([
        [9, 0],
        [10, 0],
        [11, 1],
        [12, -1],
      ]),
    ).to.equal('About as busy as usual today so far.');
    expect(
      say([
        [9, 1],
        [10, -1],
        [13, 1],
        [14, -1],
      ]),
    ).to.equal('Busier and quieter than usual at times today so far.');
    expect(
      say([
        [9, 1],
        [10, 0],
        [13, 1],
        [14, 0],
        [18, 0],
        [19, -1],
        [20, 0],
      ]),
    ).to.equal('About as busy as usual today so far.');
    expect(
      say([
        [9, 1],
        [10, 0],
        [13, 1],
        [14, -1],
        [18, 1],
        [19, -1],
      ]),
    ).to.equal('Busier and quieter than usual at times today so far.');
    // A part with a difference is said before the whole day's.
    expect(
      say([
        [9, 1],
        [10, 0],
        [13, 1],
        [14, 0],
        [18, 1],
        [19, -1],
        [20, 1],
      ]),
    ).to.equal('Busier than usual most of the evening.');
  });

  for (const mode of MODES) {
    describe(mode, () => {
      it('today by default, its button pressed and named “today”, a dot on it only', async () => {
        const el = await make(`<uvalib-popular-times ${attr(mode)}></uvalib-popular-times>`, {
          days: DAYS,
          label: 'Popular times at Clemons Library',
        });
        const heading = q(el, '[role="heading"]')!;
        expect(text(heading)).to.equal('Popular times at Clemons Library');
        expect(heading.getAttribute('aria-level')).to.equal('2');
        const group = q(el, '.pt-days')!;
        expect(group.getAttribute('role')).to.equal('group');
        expect(group.getAttribute('aria-label')).to.equal('Day of the week');
        const buttons = dayButtons(el);
        expect(buttons.map((b) => text(b))).to.deep.equal([
          'Monday',
          'Tuesday, today',
          'Wednesday',
          'Thursday',
          'Friday',
          'Saturday',
          'Sunday',
        ]);
        // What shows: the first three letters (the name starts with them).
        expect(
          buttons.map((b) => {
            const c = b.cloneNode(true) as Element;
            c.querySelectorAll('.visually-hidden').forEach((n) => n.remove());
            return text(c);
          }),
        ).to.deep.equal(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
        expect(pressed(el)).to.equal(1);
        expect(buttons.map((b) => b.querySelector('.pt-mark') !== null)).to.deep.equal([
          false,
          true,
          false,
          false,
          false,
          false,
          false,
        ]);
        for (const b of buttons) {
          const r = b.getBoundingClientRect();
          expect(r.width).to.be.at.least(44);
          expect(r.height).to.be.at.least(44);
        }
        expect(el.hasAttribute('day')).to.equal(false);
      });

      it('values, levels and both: words from the level, height from the value', async () => {
        const el = await make(
          `<uvalib-popular-times ${attr(mode)} day="mon" view="table"></uvalib-popular-times>`,
          {
            days: {
              mon: {
                hours: [24, 25, 49, 50, 74, 75].map((value, i) => ({ hour: 9 + i, value })),
              },
              tue: {
                hours: [
                  { hour: 9, level: 'not-busy' },
                  { hour: 10, level: 'a-little-busy' },
                  { hour: 11, level: 'busy' },
                  { hour: 12, level: 'very-busy' },
                ],
              },
              wed: { hours: [{ hour: 9, value: 90, level: 'not-busy' }] },
            },
          },
        );
        expect(rows(el)).to.deep.equal([
          ['9am', 'Not busy'],
          ['10am', 'A little busy'],
          ['11am', 'A little busy'],
          ['12pm', 'Busy'],
          ['1pm', 'Busy'],
          ['2pm', 'Very busy'],
        ]);
        el.view = 'chart';
        await settle(el);
        expect(heights(el)).to.deep.equal(['24', '25', '49', '50', '74', '75']);
        // Levels alone: 25, 50, 75 and 100%.
        el.day = 'tue';
        await settle(el);
        expect(heights(el)).to.deep.equal(['25', '50', '75', '100']);
        // Both: the level's words, the value's height.
        el.day = 'wed';
        await settle(el);
        expect(heights(el)).to.deep.equal(['90']);
        el.view = 'table';
        await settle(el);
        expect(rows(el)).to.deep.equal([['9am', 'Not busy']]);
      });

      it('closed hours at the ends are dropped, a gap inside says so; closed and empty days in words', async () => {
        const el = await make(
          `<uvalib-popular-times ${attr(mode)} day="mon" view="table"></uvalib-popular-times>`,
          {
            days: {
              mon: {
                hours: [
                  { hour: 6, closed: true },
                  { hour: 7, value: 10 },
                  { hour: 8, closed: true },
                  { hour: 10, value: 60 },
                  { hour: 11 },
                  { hour: 12, closed: true },
                ],
              },
              tue: { hours: [{ hour: 9, closed: true }] },
              wed: { closed: true, hours: [{ hour: 9, value: 50 }] },
              thu: { hours: [{ hour: 9 }] },
            },
          },
        );
        expect(rows(el)).to.deep.equal([
          ['7am', 'Not busy'],
          ['8am', 'Closed'],
          ['9am', 'No data'],
          ['10am', 'Busy'],
        ]);
        const says = async (day: string) => {
          el.day = day;
          await settle(el);
          expect(q(el, '.pt-view [role="img"], .pt-view table')).to.equal(null);
          expect(q(el, '.pt-toggle')).to.equal(null);
          return text(q(el, '.pt-view .pt-empty'));
        };
        expect(await says('tue')).to.equal('Closed on Tuesday.');
        expect(await says('wed')).to.equal('Closed on Wednesday.');
        expect(await says('thu')).to.equal('No popular times for Thursday.');
        expect(await says('fri')).to.equal('No popular times for Friday.');
      });

      it('invalid input is left out', async () => {
        const el = await make(
          `<uvalib-popular-times ${attr(mode)} day="nope"></uvalib-popular-times>`,
          {
            days: 'nonsense' as unknown as PopularTimesDays,
          },
        );
        expect(text(q(el, '.pt-empty'))).to.equal('No popular times to show.');
        expect(dayButtons(el).length).to.equal(0);
        el.days = {
          tue: {
            hours: [
              { hour: 9.5, value: 50 },
              { hour: -1, value: 50 },
              { hour: 30, value: 50 },
              { hour: '10' as unknown as number, value: 50 },
              null as unknown as { hour: number },
              { hour: 11, value: Number.NaN, level: 'bogus' as never },
              { hour: 12, value: 150 },
              { hour: 12, value: 10 },
              { hour: 13, value: -5 },
            ],
          },
        };
        el.view = 'table';
        await settle(el);
        // An invalid day is today (Tuesday).
        expect(pressed(el)).to.equal(1);
        expect(rows(el)).to.deep.equal([
          ['12pm', 'Very busy'],
          ['1pm', 'Not busy'],
        ]);
        el.view = 'chart';
        await settle(el);
        expect(heights(el)).to.deep.equal(['100', '0']);
      });

      it('the day picker: one tab stop, arrows, Home and End, Enter; the event and a polite status', async () => {
        popularTimesTiming.announce = 0;
        popularTimesTiming.clear = 1000;
        const el = await make(`<uvalib-popular-times ${attr(mode)}></uvalib-popular-times>`, {
          days: DAYS,
        });
        const changes: string[] = [];
        el.addEventListener('uvalib-popular-times-day-change', (e) => {
          expect(e.bubbles && e.composed).to.equal(true);
          changes.push((e as CustomEvent).detail.day);
        });
        const tabStops = () => dayButtons(el).filter((b) => b.tabIndex === 0);
        expect(tabStops()).to.deep.equal([dayButtons(el)[1]]);
        dayButtons(el)[1]!.focus();
        await sendKeys({ press: 'ArrowRight' });
        await settle(el);
        // Arrows move focus and the tab stop, not the pressed day.
        expect(active(el)).to.equal(dayButtons(el)[2]);
        expect(tabStops()).to.deep.equal([dayButtons(el)[2]]);
        expect(pressed(el)).to.equal(1);
        expect(changes).to.deep.equal([]);
        await sendKeys({ press: 'End' });
        await settle(el);
        expect(active(el)).to.equal(dayButtons(el)[6]);
        await sendKeys({ press: 'ArrowRight' }); // wraps
        await settle(el);
        expect(active(el)).to.equal(dayButtons(el)[0]);
        await sendKeys({ press: 'ArrowLeft' });
        await settle(el);
        expect(active(el)).to.equal(dayButtons(el)[6]);
        await sendKeys({ press: 'Home' });
        await settle(el);
        expect(active(el)).to.equal(dayButtons(el)[0]);
        await sendKeys({ press: 'Enter' });
        await settle(el);
        expect(pressed(el)).to.equal(0);
        expect(el.day).to.equal('mon');
        expect(changes).to.deep.equal(['mon']);
        expect(active(el)).to.equal(dayButtons(el)[0]);
        expect(tabStops()).to.deep.equal([dayButtons(el)[0]]);
        // Polled, not a fixed wait: under load the status may take a moment, and it clears after 1s.
        const status = q(el, '[role="status"]')!;
        await waitUntil(() => text(status) === 'Showing Monday', `status: "${text(status)}"`);
        // Pressing the shown day again does nothing.
        await sendKeys({ press: ' ' });
        await settle(el);
        expect(changes).to.deep.equal(['mon']);
        // The app sets the day: no event, no status, and the tab stop follows it.
        await waitUntil(() => text(status) === '', 'status not cleared', { timeout: 3000 });
        el.day = 'thu';
        await settle(el);
        await wait(30);
        expect(text(status)).to.equal('');
        expect(changes).to.deep.equal(['mon']);
        expect(pressed(el)).to.equal(3);
        expect(tabStops()).to.deep.equal([dayButtons(el)[3]]);
        // The chart changed in place: still one chart, no other live region.
        expect(qa(el, '[role="img"]').length).to.equal(1);
        expect(qa(el, '[aria-live], [role="status"], [role="alert"]').length).to.equal(1);
      });

      it('the summary names the chart; the current hour is marked only on today', async () => {
        const el = await make(`<uvalib-popular-times ${attr(mode)}></uvalib-popular-times>`, {
          days: DAYS,
          now: { comparison: 'busier', value: 95, updated: ago(5) },
        });
        const img = () => q(el, '.pt-chart')!;
        expect(img().getAttribute('role')).to.equal('img');
        expect(img().getAttribute('aria-label')).to.equal(
          'Usually busiest around 2pm on Tuesday. Live: busier than usual.',
        );
        const now = qa(el, '.pt-slot.pt-now');
        expect(now.length).to.equal(1);
        expect(now[0]!.dataset.hour).to.equal('14');
        expect(text(now[0]!.querySelector('.pt-now-word'))).to.equal('Now');
        expect(
          now[0]!.querySelector<HTMLElement>('.pt-live-bar')!.style.getPropertyValue('--pt-h'),
        ).to.equal('95');
        // The live bar is narrower than the usual one.
        const usual = now[0]!.querySelector('.pt-bar')!.getBoundingClientRect();
        const live = now[0]!.querySelector('.pt-live-bar')!.getBoundingClientRect();
        expect(live.width).to.be.below(usual.width);
        // 95 of the busiest hour, over a usual 100.
        expect(live.height).to.be.below(usual.height);
        expect(live.height).to.be.above(usual.height * 0.9);
        el.day = 'mon';
        await settle(el);
        expect(img().getAttribute('aria-label')).to.equal('Usually busiest around 2pm on Monday.');
        expect(qa(el, '.pt-now, .pt-live-bar, .pt-now-word').length).to.equal(0);
        // The live line stays: it is about now.
        expect(said(q(el, '.pt-live'))).to.equal('Live: busier than usual, updated 5 minutes ago');
      });

      it('after midnight, the evening’s day is today while its late hours run', async () => {
        clock.now = Date.parse('2026-12-16T06:30:00Z'); // 1:30am Wednesday in New York
        const el = await make(`<uvalib-popular-times ${attr(mode)}></uvalib-popular-times>`, {
          days: DAYS,
        });
        expect(pressed(el)).to.equal(1); // Tuesday
        expect(text(dayButtons(el)[1])).to.equal('Tuesday, today');
        expect(qa(el, '.pt-slot.pt-now')[0]!.dataset.hour).to.equal('25');
        // At 3:30am nothing is open: today is Wednesday, with no current hour.
        clock.now = Date.parse('2026-12-16T08:30:00Z');
        el.now = { comparison: 'usual' };
        await settle(el);
        expect(pressed(el)).to.equal(2);
        expect(qa(el, '.pt-slot.pt-now').length).to.equal(0);
        // Still today: the chart's name says the live reading, the table's caption “today”.
        expect(q(el, '.pt-chart')!.getAttribute('aria-label')).to.equal(
          'Usually busiest around 2pm on Wednesday. Live: as busy as usual.',
        );
        el.view = 'table';
        await settle(el);
        expect(text(q(el, 'caption'))).to.equal('Popular times on Wednesday (today), Eastern Time');
      });

      it('a closed or unknown hour inside the day is never marked as now', async () => {
        const el = await make(`<uvalib-popular-times ${attr(mode)}></uvalib-popular-times>`, {
          days: {
            tue: {
              hours: [
                { hour: 13, value: 40 },
                { hour: 14, closed: true },
                { hour: 15, value: 60 },
              ],
            },
          },
          now: { comparison: 'busier', value: 90 },
        });
        expect(qa(el, '.pt-now, .pt-live-bar, .pt-now-word').length).to.equal(0);
        el.view = 'table';
        await settle(el);
        expect(rows(el)).to.deep.equal([
          ['1pm', 'A little busy'],
          ['2pm', 'Closed'],
          ['3pm', 'Busy'],
        ]);
      });

      it('days changed in place are read again on the next update', async () => {
        const days: PopularTimesDays = { tue: { hours: [{ hour: 9, value: 10 }] } };
        const el = await make(
          `<uvalib-popular-times ${attr(mode)} view="table"></uvalib-popular-times>`,
          {
            days,
          },
        );
        days.tue!.hours!.push({ hour: 10, value: 90 });
        el.requestUpdate();
        await settle(el);
        expect(rows(el)).to.deep.equal([
          ['9am', 'Not busy'],
          ['10am', 'Very busy'],
        ]);
      });

      it('the table: the toggle keeps focus, aria-expanded and aria-controls; the live reading on the current row', async () => {
        const el = await make(`<uvalib-popular-times ${attr(mode)}></uvalib-popular-times>`, {
          days: DAYS,
          now: { comparison: 'busier', level: 'very-busy', updated: ago(5) },
        });
        const toggle = q<HTMLButtonElement>(el, '.pt-toggle')!;
        expect(text(toggle)).to.equal('Show as a table');
        expect(toggle.getAttribute('aria-expanded')).to.equal('false');
        const view = root(el).querySelector(`#${toggle.getAttribute('aria-controls')}`)!;
        expect(view.contains(q(el, '.pt-chart'))).to.equal(true);
        toggle.focus();
        await sendKeys({ press: 'Enter' });
        await settle(el);
        expect(el.view).to.equal('table');
        expect(active(el)).to.equal(toggle);
        expect(text(toggle)).to.equal('Show as a chart');
        expect(toggle.getAttribute('aria-expanded')).to.equal('true');
        expect(q(el, '.pt-chart')).to.equal(null);
        const table = view.querySelector('table')!;
        expect(text(table.querySelector('caption'))).to.equal(
          'Popular times on Tuesday (today), Eastern Time',
        );
        expect([...table.querySelectorAll('thead th')].map((th) => text(th))).to.deep.equal([
          'Hour',
          'Usually',
        ]);
        const r = rows(el);
        expect(r.length).to.equal(19);
        expect(r[0]).to.deep.equal(['7am', 'Not busy']);
        expect(r[7]).to.deep.equal(['2pm (now)', 'Very busy. Live: very busy, busier than usual']);
        expect(r[18]).to.deep.equal(['1am', 'Not busy']);
        expect(qa(el, 'tbody th[scope="row"]').length).to.equal(19);
        await sendKeys({ press: 'Enter' });
        await settle(el);
        expect(el.view).to.equal('chart');
        expect(active(el)).to.equal(toggle);
        expect(q(el, '.pt-chart')).to.not.equal(null);
      });

      it('the live line: its age kept current each minute, never in a live region; custom labels', async () => {
        popularTimesTiming.tick = 40;
        const el = await make(`<uvalib-popular-times ${attr(mode)}></uvalib-popular-times>`, {
          days: DAYS,
          now: { comparison: 'quieter', updated: ago(0.5) },
        });
        const line = () => q(el, '.pt-live')!;
        expect(said(line())).to.equal('Live: quieter than usual, updated just now');
        expect(line().querySelector('time')!.getAttribute('datetime')).to.equal(ago(0.5));
        clock.now += 5 * 60000;
        await wait(120);
        await settle(el);
        expect(said(line())).to.equal('Live: quieter than usual, updated 5 minutes ago');
        clock.now += 2 * 3600000;
        await wait(120);
        await settle(el);
        expect(said(line())).to.equal(
          'Live: quieter than usual, updated 2 hours ago, may be out of date',
        );
        expect(
          line().closest('[aria-live], [role="status"], [role="alert"], [role="log"]'),
        ).to.equal(null);
        expect(line().querySelector('[aria-live], [role="status"]')).to.equal(null);
        // A time well ahead of this clock: no age. A level alone: its words.
        el.now = { level: 'a-little-busy', updated: new Date(clock.now + 3600000).toISOString() };
        el.labels = { live: 'Right now' };
        await settle(el);
        expect(said(line())).to.equal('Right now: a little busy');
        el.now = { comparison: 'usual' };
        el.labels = { usual: 'about as busy as usual', live: '  ' };
        await settle(el);
        expect(said(line())).to.equal('Live: about as busy as usual');
        el.now = { updated: ago(1) };
        await settle(el);
        expect(q(el, '.pt-live')).to.equal(null);
      });

      it('stale-after: past it the live reading may be out of date, the live bar outlined only', async () => {
        popularTimesTiming.tick = 40;
        const el = await make(`<uvalib-popular-times ${attr(mode)}></uvalib-popular-times>`, {
          days: DAYS,
          now: { comparison: 'busier', value: 95, updated: ago(119) },
        });
        expect(el.staleAfter).to.equal(120);
        const line = () => said(q(el, '.pt-live'));
        const name = () => q(el, '.pt-chart')!.getAttribute('aria-label');
        const bar = () => q(el, '.pt-live-bar')!;
        // Just under the default 120 minutes.
        expect(line()).to.equal('Live: busier than usual, updated 1 hour ago');
        expect(name()).to.equal('Usually busiest around 2pm on Tuesday. Live: busier than usual.');
        expect(bar().classList.contains('pt-stale')).to.equal(false);
        const filled = getComputedStyle(bar()).backgroundColor;
        // Just over it, on the minute tick.
        clock.now += 2 * 60000;
        await wait(120);
        await settle(el);
        expect(line()).to.equal('Live: busier than usual, updated 2 hours ago, may be out of date');
        expect(name()).to.equal(
          'Usually busiest around 2pm on Tuesday. Live: busier than usual, may be out of date.',
        );
        expect(bar().classList.contains('pt-stale')).to.equal(true);
        const cs = getComputedStyle(bar());
        expect(cs.backgroundColor).to.equal('rgba(0, 0, 0, 0)');
        expect(cs.backgroundColor).to.not.equal(filled);
        expect(cs.borderTopStyle).to.equal('dashed');
        // Forced colours: still outlined, apart from the filled live bar.
        await emulateMedia({ forcedColors: 'active' });
        await settle(el);
        const forced = getComputedStyle(bar());
        expect(forced.borderTopStyle).to.equal('dashed');
        expect(forced.borderTopWidth).to.equal('2px');
        await emulateMedia({ forcedColors: 'none' });
        // The attribute.
        el.setAttribute('stale-after', '180');
        await settle(el);
        expect(el.staleAfter).to.equal(180);
        expect(line()).to.equal('Live: busier than usual, updated 2 hours ago');
        expect(bar().classList.contains('pt-stale')).to.equal(false);
        el.setAttribute('stale-after', '30');
        await settle(el);
        expect(line()).to.match(/, may be out of date$/);
        // 0, negative or not a number: 120.
        for (const v of ['0', '-5', 'soon']) {
          el.setAttribute('stale-after', v);
          await settle(el);
          expect(line(), v).to.match(/, may be out of date$/);
        }
        el.now = { comparison: 'busier', value: 95, updated: ago(119) };
        await settle(el);
        expect(line()).to.equal('Live: busier than usual, updated 1 hour ago');
        // No time: never stale.
        el.now = { comparison: 'busier' };
        await settle(el);
        expect(line()).to.equal('Live: busier than usual');
      });

      it('hour labels thinned to fit: every 3 hours at 320px, every hour at 1280px', async () => {
        const wrap = await fixture<HTMLDivElement>(
          `<div style="width: 320px"><uvalib-popular-times ${attr(mode)}></uvalib-popular-times></div>`,
        );
        const el = wrap.firstElementChild as UvalibPopularTimes;
        el.days = DAYS;
        await settle(el);
        const ticks = () => qa(el, '.pt-tick').map((t) => text(t));
        expect(ticks()).to.deep.equal(['9am', '12pm', '3pm', '6pm', '9pm', '12am']);
        for (const t of qa(el, '.pt-tick, .pt-now-word')) {
          const r = t.getBoundingClientRect();
          const w = wrap.getBoundingClientRect();
          expect(r.left).to.be.at.least(w.left - 0.5);
          expect(r.right).to.be.at.most(w.right + 0.5);
        }
        wrap.style.width = '1280px';
        await wait(50);
        await settle(el);
        expect(ticks().length).to.equal(19);
        expect(ticks()[0]).to.equal('7am');
        // Ticks don't overlap.
        const boxes = qa(el, '.pt-tick').map((t) => t.getBoundingClientRect());
        for (let i = 1; i < boxes.length; i++)
          expect(boxes[i]!.left).to.be.at.least(boxes[i - 1]!.right);
      });

      it('fits about 200px and the key at 320px wide, and at 288px with the stepper and the short age (#111, #112)', async () => {
        const wrap = await fixture<HTMLDivElement>(
          `<div style="width: 320px"><uvalib-popular-times ${attr(mode)} label="Popular times at Clemons Library"></uvalib-popular-times></div>`,
        );
        const el = wrap.firstElementChild as UvalibPopularTimes;
        el.days = DAYS;
        el.today = TODAY;
        el.now = { comparison: 'busier', value: 95, updated: ago(5) };
        await settle(el);
        // The key, all three items: one row of 0.75rem text (line-height 1.25), 0.25rem above it.
        const keyRow = (what: string) => {
          const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
          const items = qa(el, '.pt-key-item');
          expect(items.length, what).to.equal(3);
          const tops = new Set(items.map((i) => Math.round(i.getBoundingClientRect().top)));
          expect(tops.size, `${what}: the key in one row`).to.equal(1);
          const h = q(el, '.pt-key')!.getBoundingClientRect().height;
          expect(h, `${what}: the key's height`).to.be.at.most(0.75 * rem * 1.25 + 1);
          return h + 0.25 * rem;
        };
        const key320 = keyRow('320px');
        const h320 = el.getBoundingClientRect().height;
        // Less the key: about 202px with macOS fonts; GitHub's Linux runners measured 237px in
        // Firefox and WebKit (their fonts wrap the live line), so the limit leaves room for that.
        expect(h320 - key320, `height ${h320}px, the key ${key320}px`).to.be.at.most(250);
        expect(h320, `height ${h320}px`).to.be.at.most(250 + 21);
        expect(h320).to.be.at.least(150);
        // One row of days at 320px, no stepper, the age in full.
        const tops = new Set(dayButtons(el).map((b) => Math.round(b.getBoundingClientRect().top)));
        expect(tops.size).to.equal(1);
        expect(visible(q(el, '.pt-stepper'))).to.equal(false);
        expect(visible(q(el, '.pt-age-short'))).to.equal(false);
        expect(wrap.scrollWidth).to.be.at.most(320);
        // An App's padded 288px: the stepper, one 44px row, and the short age on screen.
        wrap.style.width = '288px';
        await settle(el);
        expect(visible(q(el, '.pt-days'))).to.equal(false);
        const stepper = q(el, '.pt-stepper')!;
        expect(visible(stepper)).to.equal(true);
        expect(stepper.getBoundingClientRect().height).to.be.closeTo(44, 1);
        for (const b of [...qa(el, '.pt-step'), q(el, '.pt-toggle')!]) {
          expect(b.getBoundingClientRect().height).to.be.at.least(44);
          expect(b.getBoundingClientRect().width).to.be.at.least(44);
        }
        expect(text(q(el, '.pt-step-day'))).to.equal('Tuesday, today');
        const time = q(el, '.pt-live time')!;
        expect(time.getAttribute('title')).to.equal('5 minutes ago');
        expect(visible(q(el, '.pt-age-short'))).to.equal(true);
        expect(text(q(el, '.pt-age-short'))).to.equal('5 min ago');
        expect(q(el, '.pt-age-full')!.getBoundingClientRect().width).to.be.at.most(1);
        expect(said(q(el, '.pt-live'))).to.equal('Live: busier than usual, updated 5 minutes ago');
        // The fit rule: no taller than at 320px with one row of buttons, give or take a line of
        // the live line (fonts that wrap it differently), and about 200px with macOS fonts.
        const fits = (what: string) => {
          const h = el.getBoundingClientRect().height;
          const key = keyRow(what);
          expect(h, `${what}: ${h}px at 288px, ${h320}px at 320px`).to.be.at.most(h320 + 20);
          expect(h - key, `${what}: ${h}px, the key ${key}px`).to.be.at.most(250);
          expect(h, `${what}: ${h}px`).to.be.at.most(250 + 21);
          // The live line beside the toggle, no taller than it.
          const line = q(el, '.pt-live')!.getBoundingClientRect();
          const toggle = q(el, '.pt-toggle')!.getBoundingClientRect();
          expect(Math.round(line.top), `${what}: the live line beside the toggle`).to.be.below(
            toggle.bottom,
          );
          expect(wrap.scrollWidth).to.be.at.most(288);
        };
        fits('5 minutes ago');
        // Stale: “may be out of date” keeps its words.
        el.now = { comparison: 'busier', value: 95, updated: ago(185) };
        await settle(el);
        expect(said(q(el, '.pt-live'))).to.equal(
          'Live: busier than usual, updated 3 hours ago, may be out of date',
        );
        expect(text(q(el, '.pt-age-short'))).to.equal('3 hr ago');
        fits('stale');
        // hide-key gives the key's room back.
        const withKey = el.getBoundingClientRect().height;
        const key = keyRow('before hide-key');
        el.hideKey = true;
        await settle(el);
        expect(el.getBoundingClientRect().height).to.be.closeTo(withKey - key, 1);
        el.hideKey = false;
        await settle(el);
        // base.css's 17px root (as Apps load it): the key still one row, nothing sideways.
        document.documentElement.style.fontSize = '17px';
        try {
          await settle(el);
          keyRow('17px root');
          expect(wrap.scrollWidth).to.be.at.most(288);
        } finally {
          document.documentElement.style.fontSize = '';
        }
        // Forced buttons: two rows, as before #111 (the age stays short: it follows the width).
        el.dayControl = 'buttons';
        await settle(el);
        expect(visible(q(el, '.pt-stepper'))).to.equal(false);
        const tops2 = new Set(dayButtons(el).map((b) => Math.round(b.getBoundingClientRect().top)));
        expect(tops2.size).to.equal(2);
        expect(el.getBoundingClientRect().height).to.be.at.most(320);
        expect(visible(q(el, '.pt-age-short'))).to.equal(true);
        // Forced stepper, wide: the stepper, and the age in full words.
        el.dayControl = 'stepper';
        wrap.style.width = '1280px';
        await settle(el);
        expect(visible(q(el, '.pt-stepper'))).to.equal(true);
        expect(visible(q(el, '.pt-days'))).to.equal(false);
        expect(visible(q(el, '.pt-age-short'))).to.equal(false);
        expect(q(el, '.pt-age-full')!.getBoundingClientRect().width).to.be.above(20);
        // Compact on a wide page: at most about 20rem, at the inline start, the buttons beside
        // the name.
        const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
        const row = q(el, '.pt-stepper')!.getBoundingClientRect();
        expect(row.width).to.be.at.most(20 * rem + 1);
        expect(row.left).to.be.closeTo(wrap.getBoundingClientRect().left, 1);
        const [p, n] = qa(el, '.pt-step').map((b) => b.getBoundingClientRect());
        const day = q(el, '.pt-step-day')!.getBoundingClientRect();
        expect(day.left - p!.right).to.be.at.most(1);
        expect(n!.left - day.right).to.be.at.most(1);
        expect(day.width).to.be.at.least(100);
        // Any other value: automatic.
        el.setAttribute('day-control', 'tabs');
        await settle(el);
        expect(visible(q(el, '.pt-stepper'))).to.equal(false);
        expect(visible(q(el, '.pt-days'))).to.equal(true);
      });

      it('the short ages, and the full words for screen readers (#111)', async () => {
        const wrap = await fixture<HTMLDivElement>(
          `<div style="width: 288px"><uvalib-popular-times ${attr(mode)}></uvalib-popular-times></div>`,
        );
        const el = wrap.firstElementChild as UvalibPopularTimes;
        el.days = DAYS;
        const cases: [number, string, string][] = [
          [0.5, 'just now', 'just now'],
          [1, '1 min ago', '1 minute ago'],
          [59, '59 min ago', '59 minutes ago'],
          [60, '1 hr ago', '1 hour ago'],
          [185, '3 hr ago', '3 hours ago'],
          [2879, '47 hr ago', '47 hours ago'],
          [2880, '2 days ago', '2 days ago'],
        ];
        for (const [minutes, short, full] of cases) {
          el.now = { comparison: 'quieter', updated: ago(minutes) };
          await settle(el);
          const age = q(el, '.pt-live time')!;
          expect(age.getAttribute('title'), String(minutes)).to.equal(full);
          expect(said(age), String(minutes)).to.equal(full);
          const onScreen = q(el, '.pt-age-short');
          expect(text(onScreen), String(minutes)).to.equal(short);
          expect(visible(onScreen), String(minutes)).to.equal(true);
          expect(visible(q(el, '.pt-age-full')), String(minutes)).to.equal(false);
        }
      });

      it('the stepper: Previous and Next, keys, wrapping; the event, the day and one status (#111)', async () => {
        popularTimesTiming.announce = 0;
        popularTimesTiming.clear = 1000;
        const el = await make(
          `<uvalib-popular-times ${attr(mode)} day-control="stepper"></uvalib-popular-times>`,
          { days: DAYS },
        );
        const changes: string[] = [];
        el.addEventListener('uvalib-popular-times-day-change', (e) => {
          expect(e.bubbles && e.composed).to.equal(true);
          changes.push((e as CustomEvent).detail.day);
        });
        const group = q(el, '.pt-stepper')!;
        expect(group.getAttribute('role')).to.equal('group');
        expect(group.getAttribute('aria-label')).to.equal('Day of the week');
        const [prev, next] = qa<HTMLButtonElement>(el, '.pt-step');
        expect(prev!.getAttribute('aria-label')).to.equal('Previous day');
        expect(next!.getAttribute('aria-label')).to.equal('Next day');
        expect(prev!.tabIndex).to.equal(0);
        expect(next!.tabIndex).to.equal(0);
        const name = () => text(q(el, '.pt-step-day'));
        expect(name()).to.equal('Tuesday, today');
        // The name is not a live region; the one polite status says each step once.
        expect(qa(el, '[aria-live], [role="status"], [role="alert"]').length).to.equal(1);
        expect(q(el, '.pt-step-day')!.closest('[aria-live], [role="status"]')).to.equal(null);
        const status = q(el, '[role="status"]')!;
        next!.focus();
        await sendKeys({ press: 'Enter' });
        await settle(el);
        expect(name()).to.equal('Wednesday');
        expect(el.day).to.equal('wed');
        expect(el.getAttribute('day')).to.equal('wed');
        expect(changes).to.deep.equal(['wed']);
        expect(active(el)).to.equal(qa(el, '.pt-step')[1]);
        await waitUntil(() => text(status) === 'Showing Wednesday', `status: "${text(status)}"`);
        await sendKeys({ press: ' ' });
        await settle(el);
        expect(name()).to.equal('Thursday');
        // Arrows step too (Right is next, Left previous); Home is Monday, End Sunday.
        await sendKeys({ press: 'ArrowLeft' });
        await settle(el);
        expect(name()).to.equal('Wednesday');
        await sendKeys({ press: 'Home' });
        await settle(el);
        expect(name()).to.equal('Monday');
        // Days wrap around: Monday back to Sunday, Sunday on to Monday.
        await sendKeys({ press: 'ArrowLeft' });
        await settle(el);
        expect(name()).to.equal('Sunday');
        expect(q(el, '.pt-empty')!.textContent!.trim()).to.equal('No popular times for Sunday.');
        await sendKeys({ press: 'End' }); // already Sunday: nothing
        await settle(el);
        await sendKeys({ press: 'ArrowRight' });
        await settle(el);
        expect(name()).to.equal('Monday');
        prev!.focus();
        await sendKeys({ press: 'Enter' });
        await settle(el);
        expect(name()).to.equal('Sunday');
        await sendKeys({ press: 'ArrowRight' });
        await sendKeys({ press: 'ArrowRight' });
        await settle(el);
        expect(name()).to.equal('Tuesday, today');
        expect(changes).to.deep.equal([
          'wed',
          'thu',
          'wed',
          'mon',
          'sun',
          'mon',
          'sun',
          'mon',
          'tue',
        ]);
        expect(active(el)).to.equal(qa(el, '.pt-step')[0]);
        await waitUntil(() => text(status) === 'Showing Tuesday', `status: "${text(status)}"`);
        // The app sets the day: no event, no status.
        await waitUntil(() => text(status) === '', 'status not cleared', { timeout: 3000 });
        el.day = 'fri';
        await settle(el);
        await wait(30);
        expect(name()).to.equal('Friday');
        expect(text(status)).to.equal('');
        expect(changes.length).to.equal(9);
        // Right to left: the arrow keys follow the direction.
        el.setAttribute('dir', 'rtl');
        next!.focus();
        await sendKeys({ press: 'ArrowLeft' });
        await settle(el);
        expect(name()).to.equal('Saturday');
        // Holding Enter (its repeats) steps once.
        const before = changes.length;
        const held = new KeyboardEvent('keydown', {
          key: 'Enter',
          repeat: true,
          bubbles: true,
          cancelable: true,
        });
        next!.dispatchEvent(held);
        expect(held.defaultPrevented).to.equal(true);
        next!.focus();
        await sendKeys({ down: 'Enter' });
        await sendKeys({ down: 'Enter' });
        await sendKeys({ down: 'Enter' });
        await sendKeys({ up: 'Enter' });
        await settle(el);
        expect(changes.length).to.equal(before + 1);
        // 44px targets.
        for (const b of qa(el, '.pt-step'))
          expect(b.getBoundingClientRect().height).to.be.at.least(44);
      });

      it('switching between the buttons and the stepper keeps focus (#111)', async () => {
        const wrap = await fixture<HTMLDivElement>(
          `<div style="width: 320px"><uvalib-popular-times ${attr(mode)}></uvalib-popular-times></div>`,
        );
        const el = wrap.firstElementChild as UvalibPopularTimes;
        el.days = DAYS;
        await settle(el);
        dayButtons(el)[1]!.focus();
        await sendKeys({ press: 'ArrowRight' });
        await settle(el);
        expect(active(el)).to.equal(dayButtons(el)[2]);
        // Narrower: the day buttons go; focus moves to the stepper's day name.
        wrap.style.width = '288px';
        await settle(el);
        await settle(el);
        expect(active(el)).to.equal(q(el, '.pt-step-day'));
        expect(q(el, '.pt-step-day')!.tabIndex).to.equal(-1);
        // A step, then wider: back to the day buttons' tab stop (the shown day's).
        qa<HTMLButtonElement>(el, '.pt-step')[1]!.focus();
        await sendKeys({ press: 'Enter' });
        await settle(el);
        expect(el.day).to.equal('wed');
        wrap.style.width = '320px';
        await settle(el);
        await settle(el);
        expect(active(el)).to.equal(dayButtons(el)[2]);
        expect(dayButtons(el)[2]!.tabIndex).to.equal(0);
        // The attribute switches it too.
        el.dayControl = 'stepper';
        await settle(el);
        await settle(el);
        expect(active(el)).to.equal(q(el, '.pt-step-day'));
        el.dayControl = 'auto';
        await settle(el);
        await settle(el);
        expect(active(el)).to.equal(dayButtons(el)[2]);
        // Focus elsewhere is left alone.
        (q(el, '.pt-toggle') as HTMLElement).focus();
        wrap.style.width = '288px';
        await settle(el);
        await settle(el);
        expect(active(el)).to.equal(q(el, '.pt-toggle'));
      });

      it('heading-level, and the level below the heading before it', async () => {
        const wrap = await fixture<HTMLDivElement>(
          `<div><h3>Clemons</h3><uvalib-popular-times ${attr(mode)}></uvalib-popular-times></div>`,
        );
        const el = wrap.querySelector('uvalib-popular-times') as UvalibPopularTimes;
        el.days = DAYS;
        await settle(el);
        expect(q(el, '[role="heading"]')!.getAttribute('aria-level')).to.equal('4');
        el.headingLevel = 2;
        await settle(el);
        expect(q(el, '[role="heading"]')!.getAttribute('aria-level')).to.equal('2');
        expect(text(q(el, '[role="heading"]'))).to.equal('Popular times');
      });

      it('two on a page: their own ids', async () => {
        const wrap = await fixture<HTMLDivElement>(
          `<div><uvalib-popular-times ${attr(mode)}></uvalib-popular-times><uvalib-popular-times ${attr(mode)}></uvalib-popular-times></div>`,
        );
        const [a, b] = [...wrap.children] as UvalibPopularTimes[];
        a!.days = DAYS;
        b!.days = DAYS;
        await settle(a!);
        await settle(b!);
        const ids = [a!, b!].map((e) => q(e, '.pt-toggle')!.getAttribute('aria-controls'));
        expect(ids[0]).to.not.equal(ids[1]);
      });

      it('no-style keeps the layout: 44px controls, bars and hidden text', async () => {
        const el = await make(
          `<uvalib-popular-times ${attr(mode)} no-style></uvalib-popular-times>`,
          {
            days: DAYS,
          },
        );
        for (const b of [...dayButtons(el), q(el, '.pt-toggle')!])
          expect(b.getBoundingClientRect().height).to.be.at.least(44);
        el.dayControl = 'stepper';
        await settle(el);
        for (const b of qa(el, '.pt-step, .pt-step-day')) {
          expect(b.getBoundingClientRect().height).to.be.at.least(44);
          expect(b.getBoundingClientRect().width).to.be.at.least(44);
        }
        const bar = q(el, '.pt-slot[data-hour="14"] .pt-bar')!;
        expect(bar.getBoundingClientRect().height).to.be.above(20);
        // Today's hollow marks and the key's swatches keep their shape (#112).
        el.today = TODAY;
        await settle(el);
        const mark = q(el, '.pt-slot[data-hour="13"] .pt-today-bar')!;
        expect(mark.getBoundingClientRect().height).to.be.above(20);
        expect(getComputedStyle(mark).borderTopWidth).to.equal('2px');
        for (const sw of qa(el, '.pt-key .pt-sw')) {
          expect(sw.getBoundingClientRect().width).to.be.above(10);
          expect(sw.querySelector('.pt-bar')!.getBoundingClientRect().height).to.be.above(8);
        }
        expect(q(el, '.visually-hidden')!.getBoundingClientRect().width).to.be.at.most(1);
      });

      for (const width of [320, 288])
        it(`axe: chart and table, the key and today, light, dark and forced colours (${width}px${width < 308 ? ', the stepper' : ''})`, async () => {
          const wrap = await fixture<HTMLDivElement>(
            `<div style="width: ${width}px"><h2>Clemons Library</h2><uvalib-popular-times ${attr(mode)}></uvalib-popular-times></div>`,
          );
          const el = wrap.querySelector('uvalib-popular-times') as UvalibPopularTimes;
          el.days = DAYS;
          el.today = TODAY;
          el.now = { comparison: 'busier', value: 95, updated: ago(5) };
          await settle(el);
          // The key and today's marks are on the chart, the Today column in the table.
          expect(keyWords(el).length).to.equal(3);
          for (const view of ['chart', 'table'] as const) {
            el.view = view;
            await settle(el);
            expect(wrap.scrollWidth, view).to.be.at.most(width);
            await expectNoAxeViolations(wrap);
            await inDarkMode(async () => {
              await settle(el);
              await expectNoAxeViolations(wrap);
            });
            await emulateMedia({ forcedColors: 'active' });
            await settle(el);
            await axeForced(wrap);
            await emulateMedia({ forcedColors: 'none' });
          }
          el.day = 'sat';
          await settle(el);
          await expectNoAxeViolations(wrap);
        });

      it('forced colours: the bars, the current hour and the live bar stay apart', async () => {
        const el = await make(`<uvalib-popular-times ${attr(mode)}></uvalib-popular-times>`, {
          days: DAYS,
          now: { comparison: 'busier', value: 95 },
        });
        await emulateMedia({ forcedColors: 'active' });
        await settle(el);
        const bar = getComputedStyle(q(el, '.pt-slot[data-hour="10"] .pt-bar')!);
        const nowBar = getComputedStyle(q(el, '.pt-now .pt-bar')!);
        const live = getComputedStyle(q(el, '.pt-live-bar')!);
        expect(bar.backgroundColor).to.not.equal('rgba(0, 0, 0, 0)');
        expect(nowBar.backgroundImage).to.include('gradient');
        expect(nowBar.outlineStyle).to.equal('solid');
        expect(live.backgroundColor).to.not.equal(bar.backgroundColor);
        const day = getComputedStyle(dayButtons(el)[1]!);
        expect(day.backgroundColor).to.not.equal(
          getComputedStyle(dayButtons(el)[0]!).backgroundColor,
        );
      });

      it('today so far: drawn on today only, for the hours before now; values and levels (#112)', async () => {
        const el = await make(`<uvalib-popular-times ${attr(mode)}></uvalib-popular-times>`, {
          days: DAYS,
          today: TODAY,
          now: { comparison: 'busier', value: 95, updated: ago(5) },
        });
        // 7am to 1pm: the current hour (2pm) keeps the live bar; 8pm is still to come.
        expect(todayHours(el)).to.deep.equal([
          [7, '16'],
          [8, '50'],
          [9, '40'],
          [10, '52'],
          [11, '64'],
          [12, '60'],
          [13, '75'],
        ]);
        expect(qa(el, '.pt-now .pt-today-bar').length).to.equal(0);
        expect(qa(el, '.pt-plot .pt-live-bar').length).to.equal(1);
        // Narrow, like the live bar, and hollow (not the live bar's fill).
        const slot = q(el, '.pt-slot[data-hour="13"]')!;
        const usual = slot.querySelector('.pt-bar')!.getBoundingClientRect();
        const mark = slot.querySelector('.pt-today-bar')!;
        expect(mark.getBoundingClientRect().width).to.be.below(usual.width);
        const live = getComputedStyle(q(el, '.pt-plot .pt-live-bar')!);
        const cs = getComputedStyle(mark);
        expect(cs.backgroundColor).to.not.equal(live.backgroundColor);
        expect(cs.backgroundColor).to.not.equal(
          getComputedStyle(slot.querySelector('.pt-bar')!).backgroundColor,
        );
        expect(cs.borderTopWidth).to.equal('2px');
        expect(cs.borderLeftStyle).to.equal('solid');
        // The chart's name: the usual sentence, today so far, then the live reading.
        const name = () => q(el, '.pt-chart')!.getAttribute('aria-label');
        expect(name()).to.equal(
          'Usually busiest around 2pm on Tuesday. Quieter than usual in the afternoon. Live: busier than usual.',
        );
        expect(keyWords(el)).to.deep.equal(['Usually', 'Now', 'Today so far']);
        // An hour later, 2pm is gone by: no reading for it is drawn as none.
        clock.now += 3600000;
        el.now = { ...el.now! };
        await settle(el);
        expect(todayHours(el).map((h) => h[0])).to.deep.equal([7, 8, 9, 10, 11, 12, 13, 14]);
        clock.now = NOW;
        el.now = { ...el.now! };
        // Another day: nothing of today.
        el.day = 'mon';
        await settle(el);
        expect(qa(el, '.pt-today-bar').length).to.equal(0);
        expect(keyWords(el)).to.deep.equal(['Usually']);
        expect(name()).to.equal('Usually busiest around 2pm on Monday.');
        // Another day's data (its date): ignored; today's date: shown.
        el.day = 'tue';
        el.today = { ...TODAY, date: '2026-12-14' };
        await settle(el);
        expect(qa(el, '.pt-today-bar').length).to.equal(0);
        expect(name()).to.equal('Usually busiest around 2pm on Tuesday. Live: busier than usual.');
        el.today = { ...TODAY, date: '2026-12-15' };
        await settle(el);
        expect(todayHours(el).length).to.equal(7);
        // Invalid hours are left out, the first of a repeated hour wins, under two: no sentence.
        el.today = {
          hours: [
            { hour: 9.5, value: 50 },
            { hour: 3, value: 50 },
            { hour: 10, level: 'bogus' as never },
            { hour: 11, value: 5 },
            { hour: 11, value: 90 },
            null as never,
          ],
        };
        await settle(el);
        expect(todayHours(el)).to.deep.equal([[11, '5']]);
        expect(name()).to.equal('Usually busiest around 2pm on Tuesday. Live: busier than usual.');
        // The app's own sentence, tidied.
        el.today = { hours: [], summary: '  Busier  than a usual Tuesday ' };
        await settle(el);
        expect(name()).to.equal(
          'Usually busiest around 2pm on Tuesday. Busier than a usual Tuesday. Live: busier than usual.',
        );
        expect(keyWords(el)).to.deep.equal(['Usually', 'Now']);
        // No live region added.
        expect(qa(el, '[aria-live], [role="status"], [role="alert"]').length).to.equal(1);
      });

      it('today so far only on open hours: not over a closed or unknown gap (#112)', async () => {
        const el = await make(`<uvalib-popular-times ${attr(mode)}></uvalib-popular-times>`, {
          days: {
            tue: {
              hours: [
                { hour: 9, value: 40 },
                { hour: 10, closed: true },
                { hour: 12, value: 40 },
                { hour: 13, value: 40 },
              ],
            },
          },
          today: { hours: [9, 10, 11, 12].map((hour) => ({ hour, value: 90 })) },
        });
        expect(todayHours(el).map((h) => h[0])).to.deep.equal([9, 12]);
        el.view = 'table';
        await settle(el);
        expect(rows(el).map((r) => r[2])).to.deep.equal([
          'Very busy',
          '—No reading',
          '—No reading',
          'Very busy',
          '—No reading',
        ]);
      });

      it('today so far after midnight: the evening’s day, its date and its late hours (#112)', async () => {
        clock.now = Date.parse('2026-12-16T06:30:00Z'); // 1:30am Wednesday: Tuesday's hour 25
        const el = await make(`<uvalib-popular-times ${attr(mode)}></uvalib-popular-times>`, {
          days: DAYS,
          today: {
            date: '2026-12-15',
            hours: [22, 23, 24, 25].map((hour) => ({ hour, level: 'busy' as const })),
          },
        });
        expect(pressed(el)).to.equal(1);
        expect(todayHours(el).map((h) => h[0])).to.deep.equal([22, 23, 24]);
        expect(q(el, '.pt-chart')!.getAttribute('aria-label')).to.equal(
          'Usually busiest around 2pm on Tuesday. Busier than usual today so far.',
        );
        // Wednesday's own date at 1:30am is not this opening day.
        el.today = { ...el.today!, date: '2026-12-16' };
        await settle(el);
        expect(todayHours(el).length).to.equal(0);
      });

      it('the table: a Today column with today so far, the live reading in it (#112)', async () => {
        const el = await make(
          `<uvalib-popular-times ${attr(mode)} view="table"></uvalib-popular-times>`,
          {
            days: DAYS,
            today: { hours: TODAY.hours.filter((h) => h.hour !== 9) },
            now: { comparison: 'busier', level: 'very-busy', updated: ago(5) },
          },
        );
        const table = q(el, '.pt-table')!;
        expect([...table.querySelectorAll('thead th')].map((th) => text(th))).to.deep.equal([
          'Hour',
          'Usually',
          'Today',
        ]);
        const r = rows(el);
        expect(r[0]).to.deep.equal(['7am', 'Not busy', 'Not busy']);
        expect(r[1]).to.deep.equal(['8am', 'A little busy', 'A little busy']);
        // An hour gone by without a reading: a dash on screen, “No reading” said.
        const cell = table.querySelectorAll('tbody tr')[2]!.children[2]!;
        expect(said(cell)).to.equal('No reading');
        expect(text(cell.querySelector('[aria-hidden="true"]'))).to.equal('—');
        expect(r[6]).to.deep.equal(['1pm', 'Very busy', 'Busy']);
        expect(r[7]).to.deep.equal([
          '2pm (now)',
          'Very busy',
          'Live: very busy, busier than usual',
        ]);
        // The hours to come: empty.
        expect(r[8]).to.deep.equal(['3pm', 'Very busy', '']);
        expect(r[18]).to.deep.equal(['1am', 'Not busy', '']);
        expect(qa(el, 'tbody th[scope="row"]').length).to.equal(19);
        expect(qa(el, '[aria-live], [role="status"], [role="alert"]').length).to.equal(1);
        // The current hour without a live reading: empty, as the hours to come.
        el.now = null;
        await settle(el);
        expect(rows(el)[7]).to.deep.equal(['2pm (now)', 'Very busy', '']);
        el.now = { comparison: 'busier', level: 'very-busy', updated: ago(5) };
        // Without today's readings, as before: two columns, the live reading under Usually.
        el.today = null;
        await settle(el);
        expect(rows(el)[7]).to.deep.equal([
          '2pm (now)',
          'Very busy. Live: very busy, busier than usual',
        ]);
        // Another day: no Today column.
        el.today = TODAY;
        el.day = 'wed';
        await settle(el);
        expect(qa(el, '.pt-table thead th').length).to.equal(2);
      });

      it('the key: on by default, its items only with their marks, hide-key, labels (#112)', async () => {
        const el = await make(`<uvalib-popular-times ${attr(mode)}></uvalib-popular-times>`, {
          days: DAYS,
        });
        const key = () => q(el, '.pt-key');
        expect(key()).to.not.equal(null);
        // Part of the chart's image: not a list, not a live region, not read apart from it.
        expect(key()!.closest('[role="img"]')).to.equal(q(el, '.pt-chart'));
        expect(key()!.closest('[aria-live], [role="status"]')).to.equal(null);
        expect(key()!.querySelector('[role], ul, li')).to.equal(null);
        expect(keyWords(el)).to.deep.equal(['Usually']);
        // A live reading without a value draws no live bar: no Now.
        el.now = { comparison: 'busier' };
        await settle(el);
        expect(keyWords(el)).to.deep.equal(['Usually']);
        el.now = { comparison: 'busier', value: 95 };
        el.today = TODAY;
        await settle(el);
        expect(keyWords(el)).to.deep.equal(['Usually', 'Now', 'Today so far']);
        const name = q(el, '.pt-chart')!.getAttribute('aria-label');
        // On one row, under the hour labels.
        const tops = new Set(
          qa(el, '.pt-key-item').map((i) => Math.round(i.getBoundingClientRect().top)),
        );
        expect(tops.size).to.equal(1);
        expect(key()!.getBoundingClientRect().top).to.be.at.least(
          q(el, '.pt-axis')!.getBoundingClientRect().bottom - 0.5,
        );
        // Labels, for a floor or a room: the key, the word above now and the table's columns.
        el.labels = {
          usually: 'Typical',
          now: 'Right now',
          todaySoFar: 'Earlier today',
          today: 'So far',
        };
        await settle(el);
        expect(keyWords(el)).to.deep.equal(['Typical', 'Right now', 'Earlier today']);
        expect(text(q(el, '.pt-now-word'))).to.equal('Right now');
        el.view = 'table';
        await settle(el);
        expect(qa(el, '.pt-key').length).to.equal(0);
        expect(qa(el, 'thead th').map((th) => text(th))).to.deep.equal([
          'Hour',
          'Typical',
          'So far',
        ]);
        el.view = 'chart';
        el.labels = null;
        // hide-key: no key, the same name, and the height less the key's.
        await settle(el);
        const h = el.getBoundingClientRect().height;
        const kh = key()!.getBoundingClientRect().height;
        el.setAttribute('hide-key', '');
        await settle(el);
        expect(el.hideKey).to.equal(true);
        expect(key()).to.equal(null);
        expect(q(el, '.pt-chart')!.getAttribute('aria-label')).to.equal(name);
        expect(el.getBoundingClientRect().height).to.be.closeTo(h - kh - 4, 1.5);
        // A day without a chart: no key.
        el.removeAttribute('hide-key');
        el.day = 'sat';
        await settle(el);
        expect(key()).to.equal(null);
      });

      it('the key’s swatches are drawn as their marks: light, dark and forced colours (#112)', async () => {
        const el = await make(`<uvalib-popular-times ${attr(mode)}></uvalib-popular-times>`, {
          days: DAYS,
          today: TODAY,
          now: { comparison: 'busier', value: 95, updated: ago(5) },
        });
        const PROPS = [
          'backgroundColor',
          'backgroundImage',
          'borderTopColor',
          'borderTopStyle',
          'borderTopWidth',
          'borderLeftColor',
          'borderLeftStyle',
          'borderLeftWidth',
          'outlineStyle',
          'outlineColor',
          'forcedColorAdjust',
        ] as const;
        const look = (n: Element) => {
          const cs = getComputedStyle(n);
          return Object.fromEntries(PROPS.map((p) => [p, cs[p as keyof CSSStyleDeclaration]]));
        };
        const pairs = () => {
          const [usual, now, today] = qa(el, '.pt-key .pt-sw');
          return [
            [usual!.querySelector('.pt-bar')!, q(el, '.pt-slot[data-hour="16"] .pt-bar')!],
            [now!.querySelector('.pt-bar')!, q(el, '.pt-plot .pt-now .pt-bar')!],
            [now!.querySelector('.pt-live-bar')!, q(el, '.pt-plot .pt-live-bar')!],
            [today!.querySelector('.pt-bar')!, q(el, '.pt-slot[data-hour="16"] .pt-bar')!],
            [today!.querySelector('.pt-today-bar')!, q(el, '.pt-plot .pt-today-bar')!],
          ] as const;
        };
        const same = (what: string) => {
          for (const [i, [sw, mark]] of pairs().entries())
            expect(look(sw), `${what}: swatch ${i}`).to.deep.equal(look(mark));
          // The three marks apart: filled usual, filled live, hollow today.
          const [, , [, live], [, usual], [, today]] = pairs();
          const bg = (n: Element) => getComputedStyle(n).backgroundColor;
          expect(new Set([bg(live), bg(usual), bg(today)]).size, what).to.equal(3);
        };
        same('light');
        await inDarkMode(async () => {
          await settle(el);
          same('dark');
        });
        await emulateMedia({ forcedColors: 'active' });
        await settle(el);
        same('forced');
        // Stale: the swatch follows the dashed, unfilled live bar.
        await emulateMedia({ forcedColors: 'none' });
        el.now = { comparison: 'busier', value: 95, updated: ago(200) };
        await settle(el);
        expect(q(el, '.pt-key .pt-live-bar')!.classList.contains('pt-stale')).to.equal(true);
        const [sw, mark] = pairs()[2]!;
        expect(look(sw)).to.deep.equal(look(mark));
        expect(getComputedStyle(sw).borderTopStyle).to.equal('dashed');
      });

      it('stops its timer when removed', async () => {
        const el = await make(`<uvalib-popular-times ${attr(mode)}></uvalib-popular-times>`, {
          days: DAYS,
          now: { comparison: 'busier', updated: ago(1) },
        });
        expect((el as unknown as { tickTimer?: unknown }).tickTimer).to.not.equal(undefined);
        el.remove();
        expect((el as unknown as { tickTimer?: unknown }).tickTimer).to.equal(undefined);
      });
    });
  }

  it('without JavaScript: nothing shows (and base.css can hold its room)', async () => {
    const iframe = document.createElement('iframe');
    iframe.style.cssText = 'width: 320px; height: 300px; border: 0';
    iframe.srcdoc = `<!doctype html><html lang="en"><head>
      <link rel="stylesheet" href="${location.origin}/dist-cdn/base.css" /></head>
      <body><uvalib-popular-times id="a" label="Popular times"></uvalib-popular-times>
      <uvalib-popular-times id="b" style="--uvalib-popular-times-min-height: 13rem"></uvalib-popular-times>
      <uvalib-popular-times id="c" hidden style="--uvalib-popular-times-min-height: 13rem"></uvalib-popular-times>
      </body></html>`;
    const loaded = new Promise((r) => iframe.addEventListener('load', r, { once: true }));
    document.body.append(iframe);
    await loaded;
    try {
      const doc = iframe.contentDocument!;
      const [a, b, c] = ['a', 'b', 'c'].map((id) => doc.getElementById(id)!);
      expect(a!.getBoundingClientRect().height).to.equal(0);
      expect(doc.body.innerText.trim()).to.equal('');
      const rem = parseFloat(getComputedStyle(doc.documentElement).fontSize);
      expect(b!.getBoundingClientRect().height).to.be.closeTo(13 * rem, 0.5);
      expect(c!.getBoundingClientRect().height).to.equal(0);
    } finally {
      iframe.remove();
    }
  });
});
