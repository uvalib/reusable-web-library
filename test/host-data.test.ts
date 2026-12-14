// Issue #66: host data. The hours, events and alerts elements take the JSON they would have
// fetched from the page (an MCP App reaches data only through its host) and then make no
// request at all, keeping their loading, empty and error states.
import { expect, fixture, waitUntil } from '@open-wc/testing';
import '../src/components/library-weekly-hours/library-weekly-hours.js';
import '../src/components/site-hours-section/site-hours-section.js';
import '../src/components/events-section/events-section.js';
import '../src/components/site-alerts/site-alerts.js';
import type { LibraryWeeklyHours } from '../src/components/library-weekly-hours/LibraryWeeklyHours.js';
import type { SiteHoursSection } from '../src/components/site-hours-section/SiteHoursSection.js';
import type { EventsSection } from '../src/components/events-section/EventsSection.js';
import type { SiteAlerts } from '../src/components/site-alerts/SiteAlerts.js';
import type { DataRequestDetail } from '../src/data/host-data.js';
import { setBody } from '../src/components/site-alerts/body.js';
import { expectNoAxeViolations } from './helpers/axe.js';
import { inDarkMode } from './helpers/dark.js';
import { resetHours, setClock } from './helpers/hours.js';
import { hoursTiming } from '../src/components/library-hours/hours-data.js';
import { resetEvents } from './helpers/events.js';

// Saturday 14 November 2026, noon in Charlottesville (the hours fixtures' week).
const NOW = '2026-11-14T17:00:00Z';

type Libcal = { lid: number; name: string; dates: Record<string, unknown> }[];
let libraries: unknown;
let libcal: Libcal;
let events: { events: Record<string, unknown>[] };

/** LibCal's answer for `ids` from `from` to `to`, as the server would pass it through. */
const hoursFor = (from: string, to: string, ids?: number[]) =>
  libcal
    .filter((c) => !ids || ids.includes(c.lid))
    .map((c) => ({
      ...c,
      dates: Object.fromEntries(Object.entries(c.dates).filter(([d]) => d >= from && d <= to)),
    }));

const MODES = { shadow: '', light: 'no-shadow-dom' } as const;
const root = (el: HTMLElement): ParentNode => el.shadowRoot ?? el;
const text = (n: Node | null | undefined) => (n?.textContent ?? '').replace(/\s+/g, ' ').trim();

/**
 * Every request the page starts while a test runs: fetch() calls and any resource the
 * browser loads (scripts, styles, images), from the Resource Timing buffer.
 */
function watchRequests() {
  const original = window.fetch;
  const urls: string[] = [];
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    urls.push(input instanceof Request ? input.url : String(input));
    return original.call(window, input, init);
  };
  const seen = new Set(performance.getEntriesByType('resource').map((e) => e.name + e.startTime));
  const scripts = document.querySelectorAll('script').length;
  return {
    urls: () => [
      ...urls,
      ...performance
        .getEntriesByType('resource')
        .filter((e) => !seen.has(e.name + e.startTime))
        .map((e) => e.name),
    ],
    addedScripts: () => document.querySelectorAll('script').length - scripts,
    restore: () => (window.fetch = original),
  };
}

const requests = (el: HTMLElement) => {
  const got: DataRequestDetail[] = [];
  el.addEventListener('uvalib-data-request', (e) => got.push((e as CustomEvent).detail));
  return got;
};

before(async () => {
  // Read before any request is watched.
  libraries = await (await fetch('/test/fixtures/hours/drupal-libraries.json')).json();
  libcal = (await (await fetch('/test/fixtures/hours/libcal-hours.json')).json()).calendars;
  events = await (await fetch('/test/fixtures/events/libcal-events.json')).json();
  await setClock(NOW);
});

describe('host data: library-weekly-hours', () => {
  beforeEach(resetHours);
  after(resetHours);

  for (const [mode, attrs] of Object.entries(MODES)) {
    describe(mode, () => {
      it('no-fetch: loading until data arrives, then the week, with no request at all', async () => {
        const watch = watchRequests();
        try {
          const el = await fixture<LibraryWeeklyHours>(
            `<library-weekly-hours library-slug="clemons" no-fetch ${attrs}></library-weekly-hours>`,
          );
          const asked = requests(el);
          await new Promise((r) => setTimeout(r, 50));
          expect(el.state).to.equal('loading');
          expect(el.hasAttribute('loading')).to.equal(true);
          expect(text(root(el).querySelector('[role=status]'))).to.equal('Loading hours…');

          el.data = { libraries, hours: hoursFor('2026-11-08', '2026-11-14') };
          await el.updateComplete;
          expect(el.state).to.equal('ready');
          const row = root(el).querySelector('tr[part=building-hours]')!;
          expect(text(row.querySelector('th'))).to.equal('Building hours');
          expect(row.querySelectorAll('td')).to.have.length(7);
          expect(asked).to.deep.equal([]);
          expect(watch.urls()).to.deep.equal([]);
          expect(watch.addedScripts()).to.equal(0);
        } finally {
          watch.restore();
        }
      });

      it('asks for a week the data does not cover, and shows it once it is given', async () => {
        const watch = watchRequests();
        try {
          // Data set before the element is connected (no `no-fetch`): never a fetch.
          const el = document.createElement('library-weekly-hours') as LibraryWeeklyHours;
          el.setAttribute('library-slug', 'clemons');
          if (attrs) el.setAttribute(attrs, '');
          el.data = { libraries, hours: hoursFor('2026-11-08', '2026-11-14') };
          const asked = requests(el);
          await fixture(el);
          await el.updateComplete;
          expect(el.state).to.equal('ready');
          const next = [...root(el).querySelectorAll('button')].find(
            (b) => text(b) === 'Next week',
          )!;
          next.click();
          await el.updateComplete;
          expect(el.state).to.equal('loading');
          // The previous week's rows stay, busy, until the new week arrives.
          expect(root(el).querySelector('table')!.getAttribute('aria-busy')).to.equal('true');
          expect(asked).to.deep.equal([
            { reason: 'range', from: '2026-11-15', to: '2026-11-21', library: 'clemons' },
          ]);
          el.data = { libraries, hours: hoursFor('2026-11-15', '2026-11-21') };
          await el.updateComplete;
          expect(el.state).to.equal('ready');
          expect(text(root(el).querySelector('[role=heading]'))).to.equal(
            'Nov 15. 2026 - Nov 21. 2026',
          );
          expect(text(root(el).querySelector('[role=status]'))).to.contain(
            'Showing hours for Sunday, November 15, 2026',
          );
          expect(asked).to.have.length(1);
          expect(watch.urls()).to.deep.equal([]);
        } finally {
          watch.restore();
        }
      });

      it('error: the error state, and Retry asks the host instead of fetching', async () => {
        const watch = watchRequests();
        try {
          const el = await fixture<LibraryWeeklyHours>(
            `<library-weekly-hours library-slug="clemons" no-fetch error ${attrs}></library-weekly-hours>`,
          );
          const asked = requests(el);
          await el.updateComplete;
          expect(el.state).to.equal('error');
          const retry = [...root(el).querySelectorAll('button')].find((b) => text(b) === 'Retry')!;
          retry.click();
          expect(asked).to.deep.equal([
            { reason: 'retry', from: '2026-11-08', to: '2026-11-14', library: 'clemons' },
          ]);
          el.error = false;
          el.data = { libraries, hours: hoursFor('2026-11-08', '2026-11-14') };
          await el.updateComplete;
          expect(el.state).to.equal('ready');
          expect(watch.urls()).to.deep.equal([]);
        } finally {
          watch.restore();
        }
      });
    });
  }

  it('accepts LibraryInfo[] as well as the JSON:API answer', async () => {
    const el = await fixture<LibraryWeeklyHours>(
      `<library-weekly-hours library-slug="test" no-fetch></library-weekly-hours>`,
    );
    el.data = {
      libraries: [{ id: 'a', title: 'Test Library', slug: 'test', calId: 3638 }],
      hours: hoursFor('2026-11-08', '2026-11-14', [3638]),
    };
    await el.updateComplete;
    expect(el.state).to.equal('ready');
    expect(root(el).querySelectorAll('tr[part=building-hours] td')).to.have.length(7);
  });

  it('drops unsafe site links; a library without a calendar is ready, not stuck loading', async () => {
    const el = await fixture<LibraryWeeklyHours>(
      `<library-weekly-hours library-slug="test" no-fetch></library-weekly-hours>`,
    );
    const asked = requests(el);
    el.data = {
      libraries: [
        { id: 'a', title: 'Test Library', slug: 'test' },
        { id: 'b', title: 'Bad space', parent: 'a', siteLink: 'javascript:alert(1)' },
        { id: 'c', title: 'Good space', parent: 'a', siteLink: '/good' },
      ],
      hours: [],
    };
    await el.updateComplete;
    await el.updateComplete;
    expect(el.state).to.equal('ready');
    expect(asked).to.deep.equal([]);
    const links = [...root(el).querySelectorAll('a')].map((a) => a.getAttribute('href'));
    expect(links).to.deep.equal(['/good']);
  });

  it('shows host data set while it was detached once it is back', async () => {
    const el = await fixture<LibraryWeeklyHours>(
      `<library-weekly-hours library-slug="clemons" no-fetch></library-weekly-hours>`,
    );
    const parent = el.parentNode!;
    el.remove();
    el.data = { libraries, hours: hoursFor('2026-11-08', '2026-11-14') };
    await new Promise((r) => setTimeout(r));
    parent.append(el);
    await el.updateComplete;
    expect(el.state).to.equal('ready');
  });

  it('a host Retry keeps keyboard focus in the element once the hours show', async () => {
    const el = await fixture<LibraryWeeklyHours>(
      `<library-weekly-hours library-slug="clemons" no-fetch error></library-weekly-hours>`,
    );
    el.addEventListener('uvalib-data-request', () => {
      el.error = false;
      el.data = { libraries, hours: hoursFor('2026-11-08', '2026-11-14') };
    });
    const retry = [...root(el).querySelectorAll('button')].find((b) => text(b) === 'Retry')!;
    retry.focus();
    retry.click();
    await el.updateComplete;
    await el.updateComplete;
    expect(el.state).to.equal('ready');
    const active = el.shadowRoot!.activeElement;
    expect(active?.textContent?.trim()).to.equal('Previous week');
  });

  describe('a week asked for that never comes', () => {
    const nextWeek = async () => {
      const el = await fixture<LibraryWeeklyHours>(
        `<library-weekly-hours library-slug="clemons" no-fetch></library-weekly-hours>`,
      );
      el.data = { libraries, hours: hoursFor('2026-11-08', '2026-11-14') };
      await el.updateComplete;
      const asked = requests(el);
      [...root(el).querySelectorAll('button')].find((b) => text(b) === 'Next week')!.click();
      await el.updateComplete;
      expect(el.state).to.equal('loading');
      expect(asked).to.have.length(1);
      return { el, asked };
    };

    it("the App's call failed: it sets error, and Retry asks again", async () => {
      const { el, asked } = await nextWeek();
      el.error = true; // the documented catch branch
      await el.updateComplete;
      expect(el.state).to.equal('error');
      expect(root(el).querySelector('table')?.getAttribute('aria-busy') ?? 'false').to.equal(
        'false',
      );
      [...root(el).querySelectorAll('button')].find((b) => text(b) === 'Retry')!.click();
      expect(asked[1]).to.deep.equal({
        reason: 'retry',
        from: '2026-11-15',
        to: '2026-11-21',
        library: 'clemons',
      });
      el.error = false;
      el.data = { libraries, hours: hoursFor('2026-11-08', '2026-11-21') };
      await el.updateComplete;
      expect(el.state).to.equal('ready');
    });

    it('nobody answers: after hoursTiming.hostWait it gives up (error, Retry), not loading forever', async () => {
      hoursTiming.hostWait = 60;
      const { el, asked } = await nextWeek();
      await waitUntil(() => el.state === 'error', 'still loading', { timeout: 2000 });
      await el.updateComplete;
      expect(el.hasAttribute('loading')).to.equal(false);
      expect(root(el).querySelector('[aria-busy="true"]')).to.equal(null);
      expect(text(root(el).querySelector('[role=status]'))).to.contain(
        'Hours are unavailable right now.',
      );
      // No second request on its own: Retry asks.
      expect(asked).to.have.length(1);
      [...root(el).querySelectorAll('button')].find((b) => text(b) === 'Retry')!.click();
      expect(asked.map((d) => d.reason)).to.deep.equal(['range', 'retry']);
      // A late answer still shows.
      el.data = { libraries, hours: hoursFor('2026-11-08', '2026-11-21') };
      await el.updateComplete;
      expect(el.state).to.equal('ready');
      expect(text(root(el).querySelector('[role=heading]'))).to.equal(
        'Nov 15. 2026 - Nov 21. 2026',
      );
    });

    it('data that still lacks the week waits again rather than staying in error', async () => {
      hoursTiming.hostWait = 60;
      const { el } = await nextWeek();
      await waitUntil(() => el.state === 'error', 'still loading', { timeout: 2000 });
      el.data = { libraries, hours: hoursFor('2026-11-08', '2026-11-14') };
      await el.updateComplete;
      expect(el.state).to.equal('loading');
      await waitUntil(() => el.state === 'error', 'still loading', { timeout: 2000 });
    });

    it('data covering the week, set while it was detached after giving up, shows once back', async () => {
      hoursTiming.hostWait = 60;
      const { el } = await nextWeek();
      await waitUntil(() => el.state === 'error', 'still loading', { timeout: 2000 });
      const parent = el.parentNode!;
      el.remove();
      el.data = { libraries, hours: hoursFor('2026-11-08', '2026-11-21') };
      await new Promise((r) => setTimeout(r));
      parent.append(el);
      await el.updateComplete;
      expect(el.state).to.equal('ready');
    });

    it('detached while waiting: no timer runs; back, it waits again', async () => {
      hoursTiming.hostWait = 60;
      const { el } = await nextWeek();
      const parent = el.parentNode!;
      el.remove();
      await new Promise((r) => setTimeout(r, 150));
      expect(el.state).to.equal('loading');
      parent.append(el);
      await el.updateComplete;
      expect(el.state).to.equal('loading');
      await waitUntil(() => el.state === 'error', 'still loading', { timeout: 2000 });
    });

    it('an answer in time cancels the wait', async () => {
      hoursTiming.hostWait = 80;
      const { el } = await nextWeek();
      el.data = { libraries, hours: hoursFor('2026-11-08', '2026-11-21') };
      await el.updateComplete;
      await new Promise((r) => setTimeout(r, 150));
      expect(el.state).to.equal('ready');
    });
  });

  it('a library missing from the data is the error state', async () => {
    const el = await fixture<LibraryWeeklyHours>(
      `<library-weekly-hours library-slug="nowhere" no-fetch></library-weekly-hours>`,
    );
    el.data = { libraries, hours: hoursFor('2026-11-08', '2026-11-14') };
    await el.updateComplete;
    expect(el.state).to.equal('error');
  });
});

// Issue #89: a stale answer never replaces the week shown. The element names each request
// (`detail.request`); `supply(request, answer)` applies only an answer it still wants.
describe('host data: answers to requests the element no longer wants (issue #89)', () => {
  beforeEach(resetHours);
  after(resetHours);

  const button = (el: HTMLElement, name: string) =>
    [...root(el).querySelectorAll('button')].find((b) => text(b) === name)!;
  const heading = (el: HTMLElement) => text(root(el).querySelector('[role=heading]'));
  const WEEK = 'Nov 08. 2026 - Nov 14. 2026';
  const NEXT = 'Nov 15. 2026 - Nov 21. 2026';

  /** The `request` id of each detail (issue #89): read-only, not enumerable. */
  const ids = (asked: DataRequestDetail[]) => asked.map((d) => d.request);

  /** This week from data; then Next week: request A, for a week the data lacks. */
  const pagedOn = async (attrs = '') => {
    const el = await fixture<LibraryWeeklyHours>(
      `<library-weekly-hours library-slug="clemons" no-fetch ${attrs}></library-weekly-hours>`,
    );
    const shown = { libraries, hours: hoursFor('2026-11-08', '2026-11-14') };
    el.data = shown;
    await el.updateComplete;
    const asked = requests(el);
    button(el, 'Next week').click();
    await el.updateComplete;
    expect(el.state).to.equal('loading');
    expect(asked).to.have.length(1);
    return { el, asked, shown, a: ids(asked)[0]! };
  };

  for (const [mode, attrs] of Object.entries(MODES)) {
    it(`${mode}: back to a covered week, A's answer (data or error) is ignored`, async () => {
      const { el, a, shown, asked } = await pagedOn(attrs);
      expect(el.isCurrent(a)).to.equal(true);
      button(el, 'Previous week').click();
      // stale at once, before the element re-renders
      expect(el.isCurrent(a)).to.equal(false);
      await el.updateComplete;
      expect(el.state).to.equal('ready');
      expect(heading(el)).to.equal(WEEK);
      expect(asked).to.have.length(1); // a covered week asks for nothing

      const late = { libraries, hours: hoursFor('2026-11-15', '2026-11-21') };
      expect(el.supply(a, { data: late })).to.equal(false);
      expect(el.supply(a, { error: new Error('timed out') })).to.equal(false);
      await el.updateComplete;
      expect(el.data === shown).to.equal(true, 'data unchanged');
      expect(el.error).to.equal(false);
      expect(el.state).to.equal('ready');
      expect(heading(el)).to.equal(WEEK);
    });
  }

  it('the control: the old pattern (A is still the latest request) puts the covered week in error', async () => {
    const { el } = await pagedOn();
    button(el, 'Previous week').click();
    await el.updateComplete;
    el.error = true; // what `if (asked !== latest) return; el.error = true` did
    await el.updateComplete;
    expect(el.state).to.equal('error');
  });

  it('a current answer applies once: data shows the week; a second answer is ignored', async () => {
    const { el, a, asked } = await pagedOn();
    // The id rides along unseen: a detail passed on as tool arguments is what it was.
    expect(a).to.be.a('number');
    expect(JSON.parse(JSON.stringify(asked[0]))).to.deep.equal({
      reason: 'range',
      from: '2026-11-15',
      to: '2026-11-21',
      library: 'clemons',
    });
    expect(() => ((asked[0] as { request: number }).request = 0)).to.throw(TypeError);
    const answer = { libraries, hours: hoursFor('2026-11-08', '2026-11-21') };
    expect(el.supply(a, { data: answer })).to.equal(true);
    expect(el.isCurrent(a)).to.equal(false);
    await el.updateComplete;
    expect(el.state).to.equal('ready');
    expect(heading(el)).to.equal(NEXT);
    expect(el.supply(a, { error: true })).to.equal(false);
    await el.updateComplete;
    expect(el.state).to.equal('ready');
  });

  it('a current error answer shows the error state; Retry is a new request, its data clears error', async () => {
    const { el, a, asked } = await pagedOn();
    expect(el.supply({ ...asked[0]!, request: a }, { error: true })).to.equal(true);
    await el.updateComplete;
    expect(el.state).to.equal('error');
    button(el, 'Retry').click();
    const r = ids(asked)[1]!;
    expect(asked[1]!.reason).to.equal('retry');
    expect(r).to.be.greaterThan(a);
    expect(el.isCurrent(a)).to.equal(false);
    expect(el.isCurrent(r)).to.equal(true);
    expect(
      el.supply(r, { data: { libraries, hours: hoursFor('2026-11-08', '2026-11-21') } }),
    ).to.equal(true);
    await el.updateComplete;
    expect(el.error).to.equal(false);
    expect(el.state).to.equal('ready');
    expect(heading(el)).to.equal(NEXT);
  });

  it('data set directly makes a request stale at once, before the element re-renders', async () => {
    const { el, a } = await pagedOn();
    el.data = { libraries, hours: hoursFor('2026-11-08', '2026-11-21') };
    expect(el.isCurrent(a)).to.equal(false);
    expect(el.supply(a, { error: true })).to.equal(false);
    await el.updateComplete;
    expect([el.state, heading(el)]).to.deep.equal(['ready', NEXT]);
  });

  it('a stale answer is ignored even when malformed; isCurrent is false before connecting', async () => {
    const { el, a } = await pagedOn();
    button(el, 'Previous week').click();
    expect(el.supply(a, {} as never)).to.equal(false);
    const loose = document.createElement('library-weekly-hours') as LibraryWeeklyHours;
    loose.noFetch = true;
    expect(loose.isCurrent(1)).to.equal(false);
  });

  it('a newer request supersedes an older one; data set directly settles it', async () => {
    const { el, a, asked } = await pagedOn();
    button(el, 'Next week').click();
    await el.updateComplete;
    const b = ids(asked)[1]!;
    expect([el.isCurrent(a), el.isCurrent(b)]).to.deep.equal([false, true]);
    const again = await pagedOn();
    again.el.data = { libraries, hours: hoursFor('2026-11-08', '2026-11-21') };
    await again.el.updateComplete;
    expect(again.el.state).to.equal('ready');
    expect(again.el.isCurrent(again.a)).to.equal(false);
  });

  it('after giving up (hostWait), a late answer to the same week still applies', async () => {
    hoursTiming.hostWait = 60;
    const { el, a } = await pagedOn();
    await waitUntil(() => el.state === 'error', 'still loading', { timeout: 2000 });
    expect(el.isCurrent(a)).to.equal(true);
    expect(
      el.supply(a, { data: { libraries, hours: hoursFor('2026-11-08', '2026-11-21') } }),
    ).to.equal(true);
    await el.updateComplete;
    expect(el.state).to.equal('ready');
  });

  it('an answer that is neither { data } nor { error } throws', async () => {
    const { el, a } = await pagedOn();
    for (const bad of [undefined, {}, { data: undefined }, { error: null }])
      expect(() => el.supply(a, bad as never)).to.throw(TypeError);
    expect(el.isCurrent(a)).to.equal(true);
  });

  it("site-hours-section: today's request; data with today settles it, a late answer is ignored", async () => {
    const el = await fixture<SiteHoursSection>(`<site-hours-section limited></site-hours-section>`);
    const asked = requests(el);
    el.data = { libraries, hours: hoursFor('2026-11-13', '2026-11-13') };
    await el.updateComplete;
    await el.updateComplete;
    expect(asked).to.have.length(1);
    const a = ids(asked)[0]!;
    expect(el.isCurrent(a)).to.equal(true);
    const today = { libraries, hours: hoursFor('2026-11-14', '2026-11-14') };
    el.data = today;
    await el.updateComplete;
    expect(el.isCurrent(a)).to.equal(false);
    expect(el.supply(a, { error: true })).to.equal(false);
    await el.updateComplete;
    expect(el.state).to.equal('ready');
    expect(el.data === today).to.equal(true);
  });

  it('site-hours-section: an error answer leaves the list ready (no Retry there)', async () => {
    const el = await fixture<SiteHoursSection>(`<site-hours-section limited></site-hours-section>`);
    const asked = requests(el);
    el.data = { libraries, hours: hoursFor('2026-11-13', '2026-11-13') };
    await el.updateComplete;
    await el.updateComplete;
    const a = ids(asked)[0]!;
    expect(el.supply(a, { error: true })).to.equal(true);
    await el.updateComplete;
    expect([el.state, el.error, el.isCurrent(a)]).to.deep.equal(['ready', false, false]);
  });

  it('events-section: a Retry is answered once; data set meanwhile makes it stale', async () => {
    await setClock('2026-11-16T14:00:00Z');
    resetEvents();
    try {
      const el = await fixture<EventsSection>(`<events-section no-fetch error></events-section>`);
      const asked = requests(el);
      await el.updateComplete;
      root(el).querySelector<HTMLButtonElement>('.events-status button')!.click();
      const r = ids(asked)[0]!;
      expect(asked).to.deep.equal([{ reason: 'retry' }]);
      expect(el.supply(r, { data: events })).to.equal(true);
      await el.updateComplete;
      expect([el.error, el.state]).to.deep.equal([false, 'ready']);
      el.error = true;
      await el.updateComplete;
      root(el).querySelector<HTMLButtonElement>('.events-status button')!.click();
      const r2 = ids(asked)[1]!;
      el.error = false;
      el.data = events; // the App's next tool result
      await el.updateComplete;
      expect(el.isCurrent(r2)).to.equal(false);
      expect(el.supply(r2, { error: true })).to.equal(false);
      await el.updateComplete;
      expect(el.state).to.equal('ready');
    } finally {
      await setClock(NOW);
      resetEvents();
    }
  });
});

describe('host data: site-hours-section', () => {
  beforeEach(resetHours);
  after(resetHours);

  for (const [mode, attrs] of Object.entries(MODES)) {
    it(`${mode}: no-fetch, then today's hours from data, with no request`, async () => {
      const watch = watchRequests();
      try {
        const el = await fixture<SiteHoursSection>(
          `<site-hours-section limited no-fetch ${attrs}></site-hours-section>`,
        );
        const asked = requests(el);
        await el.updateComplete;
        expect(el.state).to.equal('loading');
        el.data = { libraries, hours: hoursFor('2026-11-14', '2026-11-14') };
        await el.updateComplete;
        expect(el.state).to.equal('ready');
        const pairs = [...root(el).querySelectorAll('dl > dt')].map((dt) => [
          text(dt),
          text(dt.nextElementSibling),
        ]);
        expect(pairs).to.deep.include(['Clemons', '9am - 12am']);
        expect(asked).to.deep.equal([]);
        expect(watch.urls()).to.deep.equal([]);
        await expectNoAxeViolations(el);
      } finally {
        watch.restore();
      }
    });
  }

  it('asks for today when the data has no hours for it; error shows the error state', async () => {
    const el = await fixture<SiteHoursSection>(`<site-hours-section limited></site-hours-section>`);
    el.data = { libraries, hours: hoursFor('2026-11-13', '2026-11-13') };
    const asked = requests(el);
    await el.updateComplete;
    await el.updateComplete;
    expect(asked).to.deep.equal([{ reason: 'range', from: '2026-11-14', to: '2026-11-14' }]);
    el.error = true;
    await el.updateComplete;
    expect(el.state).to.equal('error');
    expect(text(root(el).querySelector('[role=status]'))).to.equal(
      'Hours are unavailable right now.',
    );
  });
});

describe('host data: events-section', () => {
  // Monday 16 November 2026, 9am: every fixture event is still to come.
  before(() => setClock('2026-11-16T14:00:00Z'));
  after(() => setClock(NOW));
  beforeEach(resetEvents);
  after(resetEvents);

  for (const [mode, attrs] of Object.entries(MODES)) {
    it(`${mode}: LibCal's answer as data, no request; empty and error states`, async () => {
      const watch = watchRequests();
      try {
        const el = await fixture<EventsSection>(
          `<events-section no-fetch limit="3" ${attrs}></events-section>`,
        );
        const asked = requests(el);
        await el.updateComplete;
        expect(el.state).to.equal('loading');
        el.data = events;
        await el.updateComplete;
        expect(el.state).to.equal('ready');
        const cards = root(el).querySelectorAll('.event:not(.event-placeholder)');
        expect(cards).to.have.length(3);
        expect(text(cards[0]!.querySelector('.event-title'))).to.equal('3D Printing Training');
        await expectNoAxeViolations(el);

        el.data = [];
        await el.updateComplete;
        expect(el.state).to.equal('empty');
        expect(text(root(el).querySelector('[role=status]'))).to.equal('No upcoming events.');

        el.error = true;
        await el.updateComplete;
        expect(el.state).to.equal('error');
        const retry = root(el).querySelector<HTMLButtonElement>('.events-status button')!;
        retry.click();
        expect(asked).to.deep.equal([{ reason: 'retry' }]);
        expect(watch.urls().filter((u) => !u.includes('axe'))).to.deep.equal([]);
      } finally {
        watch.restore();
      }
    });
  }

  it("a bare array of LibCal's events works too", async () => {
    const el = await fixture<EventsSection>(`<events-section limit="2"></events-section>`);
    el.data = events.events;
    await el.updateComplete;
    expect(el.state).to.equal('ready');
    expect(root(el).querySelectorAll('.event:not(.event-placeholder)')).to.have.length(2);
  });
});

describe('host data: site-alerts', () => {
  const doc = {
    version: 1,
    alerts: [
      { uuid: 'h1', title: 'Banner', body: '<p>Closed today.</p>', severity: 'alert4' },
      { uuid: 'c1', title: 'Outage', body: '<p>Virgo is down.</p>', severity: 'alert1' },
      { uuid: 'w1', title: 'Heads up', body: '<p>Maintenance.</p>', severity: 'alert2' },
    ],
    regional: [
      {
        uuid: 'r1',
        title: 'Clemons',
        body: '<p>Clemons fire drill.</p>',
        severity: 'alert2',
        url: ['/clemons'],
      },
      {
        uuid: 'r2',
        title: 'Old',
        body: '<p>Old.</p>',
        severity: 'alert2',
        url: ['/x'],
        inactive: true,
      },
    ],
  };

  for (const [mode, attrs] of Object.entries(MODES)) {
    it(`${mode}: the alerts.json document as data; no alerts script, no request`, async () => {
      const watch = watchRequests();
      try {
        const el = await fixture<SiteAlerts>(
          `<site-alerts no-fetch storage-key="host-data-${mode}" ${attrs}></site-alerts>`,
        );
        await el.updateComplete;
        expect(el.hasAttribute('data-empty')).to.equal(true);
        el.data = doc;
        await el.updateComplete;
        const r = root(el);
        expect(text(r.querySelector('.banner'))).to.contain('Banner: Closed today.');
        expect([...r.querySelectorAll('.list > .alert .title')].map(text)).to.deep.equal([
          'Critical: Outage',
          'Warning: Heads up',
        ]);
        expect([...r.querySelectorAll('.regional')].map(text)).to.deep.equal([
          'Warning: Clemons fire drill.',
        ]);
        expect(document.querySelector('uvalib-alerts')).to.equal(null);
        expect(watch.addedScripts()).to.equal(0);
        expect(watch.urls()).to.deep.equal([]);
        await expectNoAxeViolations(el);
        await inDarkMode(() => expectNoAxeViolations(el));
      } finally {
        watch.restore();
      }
    });
  }
});

describe('alert bodies without setHTML()', () => {
  it('load nothing while they are cleaned (the parse is inert)', async () => {
    const watch = watchRequests();
    try {
      const el = document.createElement('div');
      Object.defineProperty(el, 'setHTML', { value: undefined });
      setBody(
        el,
        '<p>Hi <img src="https://images.test/a.png"><iframe src="https://frames.test/"></iframe>' +
          '<link rel="stylesheet" href="https://styles.test/a.css"></p>',
      );
      document.body.append(el);
      await new Promise((r) => setTimeout(r, 100));
      el.remove();
      expect(el.innerHTML).to.equal('<p>Hi </p>');
      expect(watch.urls()).to.deep.equal([]);
    } finally {
      watch.restore();
    }
  });

  it('keep only the allowlist: no handlers, no images, no javascript: links', () => {
    const el = document.createElement('div');
    Object.defineProperty(el, 'setHTML', { value: undefined });
    setBody(
      el,
      '<p onclick="x()">Hi <img src="data:," onerror="x()"><a href="javascript:x()">bad</a> ' +
        '<a href="https://library.virginia.edu/" class="c" target="_blank">ok</a></p><script>x()</script>',
    );
    expect(el.innerHTML).to.equal(
      '<p>Hi <a>bad</a> <a href="https://library.virginia.edu/" class="c">ok</a></p>',
    );
  });
});

describe('setColorScheme (host theme bridge)', () => {
  const html = document.documentElement;
  afterEach(() => html.removeAttribute('data-uva-color-scheme'));

  it("maps the host's theme to data-uva-color-scheme, storing nothing", async () => {
    const { setColorScheme } = await import('../src/base.js');
    const surface = () =>
      getComputedStyle(html).getPropertyValue('--uva-color-surface').replace(/\s/g, '');
    localStorage.removeItem('uvalib-color-scheme');
    expect(setColorScheme('dark')).to.equal('dark');
    expect(html.getAttribute('data-uva-color-scheme')).to.equal('dark');
    expect(getComputedStyle(html).colorScheme).to.equal('dark');
    expect(setColorScheme('light')).to.equal('light');
    expect(getComputedStyle(html).colorScheme).to.equal('light');
    expect(surface()).to.contain('light-dark(#ffffff,#10172b)');
    for (const other of [undefined, null, 'system', 'sepia'])
      expect(setColorScheme(other)).to.be.oneOf(['light', 'dark']);
    expect(html.getAttribute('data-uva-color-scheme')).to.equal('system');
    expect(localStorage.getItem('uvalib-color-scheme')).to.equal(null);
    await waitUntil(() => true);
  });
});
