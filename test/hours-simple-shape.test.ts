// Issue #73: the hours elements take a small, documented hours shape
// ({ libraries: [{ id, name, url, days: [{ date, status, open, close }] }] }) as well as the
// upstream JSON, with the same output and states. The fixtures' Drupal list and LibCal hours
// are converted to the simple shape here, and both elements must render them the same.
import { expect, fixture } from '@open-wc/testing';
import '../src/components/library-weekly-hours/library-weekly-hours.js';
import '../src/components/site-hours-section/site-hours-section.js';
import type { LibraryWeeklyHours } from '../src/components/library-weekly-hours/LibraryWeeklyHours.js';
import type { SiteHoursSection } from '../src/components/site-hours-section/SiteHoursSection.js';
import type { DataRequestDetail } from '../src/data/host-data.js';
import {
  hostHours,
  hostLibraries,
  parseLibraries,
  type SimpleHoursDay,
  type SimpleHoursLibrary,
} from '../src/components/library-hours/hours-data.js';
import { expectNoAxeViolations } from './helpers/axe.js';
import { inDarkMode } from './helpers/dark.js';
import { resetHours, setClock } from './helpers/hours.js';

// Saturday 14 November 2026, noon in Charlottesville (the hours fixtures' week).
const NOW = '2026-11-14T17:00:00Z';

type LibcalDay = { status: string; hours?: { from: string; to: string }[] };
type Libcal = { lid: number; dates: Record<string, LibcalDay> }[];
let drupal: unknown;
let libcal: Libcal;

const MODES = { shadow: '', light: 'no-shadow-dom' } as const;
const root = (el: HTMLElement): ParentNode => el.shadowRoot ?? el;
const text = (n: Node | null | undefined) => (n?.textContent ?? '').replace(/\s+/g, ' ').trim();
/** The rendered markup without Lit's comments and per-instance ids. */
const markup = (el: HTMLElement) =>
  ((root(el) as Element | ShadowRoot).innerHTML ?? '')
    .replace(/<!--[^]*?-->/g, '')
    .replace(/library-weekly-hours-\d+/g, 'ID');

const requests = (el: HTMLElement) => {
  const got: DataRequestDetail[] = [];
  el.addEventListener('uvalib-data-request', (e) => got.push((e as CustomEvent).detail));
  return got;
};

/** `9:00am` → `09:00`, `12:00am` → `00:00`, `5:30pm` → `17:30`. */
const clock = (t: string) => {
  const [, h, m, ap] = /^(\d+):(\d+)(am|pm)$/.exec(t)!;
  return `${String((Number(h) % 12) + (ap === 'pm' ? 12 : 0)).padStart(2, '0')}:${m}`;
};
const STATUS: Record<string, string> = { '24hours': '24 hours', ByApp: 'by appointment' };

/** The fixtures as the simple shape, days from `from` to `to`. */
function simple(from: string, to: string): { libraries: SimpleHoursLibrary[] } {
  const byNode = new Map(parseLibraries(drupal).map((l) => [l.id, l]));
  return {
    libraries: [...byNode.values()].map((l) => {
      const dates = libcal.find((c) => c.lid === l.calId)?.dates;
      const days = dates
        ? Object.entries(dates)
            .filter(([d]) => d >= from && d <= to)
            .map(([date, d]): SimpleHoursDay => {
              const day: SimpleHoursDay = { date, status: STATUS[d.status] ?? d.status };
              if (d.hours?.length === 1) {
                day.open = clock(d.hours[0]!.from);
                day.close = clock(d.hours[0]!.to);
              } else if (d.hours?.length) {
                day.ranges = d.hours.map((h) => ({ open: clock(h.from), close: clock(h.to) }));
              }
              return day;
            })
        : undefined;
      return {
        id: l.slug!,
        name: l.title,
        ...(l.shortTitle ? { shortName: l.shortTitle } : {}),
        ...(l.siteLink ? { url: l.siteLink } : {}),
        ...(l.parent ? { parent: byNode.get(l.parent)!.slug! } : {}),
        ...(l.priorityPlacement ? { priority: l.priorityPlacement } : {}),
        ...(l.placeType ? { type: l.placeType } : {}),
        ...(l.hoursInformation ? { hoursInfo: l.hoursInformation } : {}),
        ...(days ? { days } : {}),
      };
    }),
  };
}

/** LibCal's answer from `from` to `to`, as the server would pass it through. */
const raw = (from: string, to: string) => ({
  libraries: drupal,
  hours: libcal.map((c) => ({
    ...c,
    dates: Object.fromEntries(Object.entries(c.dates).filter(([d]) => d >= from && d <= to)),
  })),
});

before(async () => {
  drupal = await (await fetch('/test/fixtures/hours/drupal-libraries.json')).json();
  libcal = (await (await fetch('/test/fixtures/hours/libcal-hours.json')).json()).calendars;
  await setClock(NOW);
});
beforeEach(resetHours);
after(resetHours);

describe('simple hours shape: conversion', () => {
  const lib = (days: SimpleHoursDay[]) => ({
    libraries: [{ id: 'x', name: 'X Library', days }],
  });
  const day = (d: Omit<SimpleHoursDay, 'date'>) =>
    hostHours(lib([{ date: '2026-12-14', ...d }])).get(-1)!['2026-12-14'];

  it('times on a 24-hour clock become LibCal text; past midnight is kept', () => {
    expect(day({ status: 'open', open: '07:00', close: '02:00' })).to.deep.equal({
      status: 'open',
      hours: [{ from: '7:00am', to: '2:00am' }],
    });
    expect(day({ status: 'Open', open: '12:30', close: '24:00' })).to.deep.equal({
      status: 'open',
      hours: [{ from: '12:30pm', to: '12:00am' }],
    });
    expect(day({ status: 'open', open: '0:00', close: '23:59' })!.hours).to.deep.equal([
      { from: '12:00am', to: '11:59pm' },
    ]);
    expect(
      day({
        status: 'open',
        ranges: [
          { open: '08:00', close: '12:00' },
          { open: '13:00', close: '17:30' },
        ],
      })!.hours,
    ).to.deep.equal([
      { from: '8:00am', to: '12:00pm' },
      { from: '1:00pm', to: '5:30pm' },
    ]);
  });

  it('statuses: closed, by appointment, 24 hours in any case; other text as given', () => {
    expect(day({ status: 'closed', open: '09:00', close: '17:00' })).to.deep.equal({
      status: 'closed',
    });
    expect(day({ status: 'By Appointment' })).to.deep.equal({ status: 'ByApp' });
    expect(day({ status: 'by-appointment' })).to.deep.equal({ status: 'ByApp' });
    expect(day({ status: '24 Hours' })).to.deep.equal({ status: '24hours' });
    expect(day({ status: '24_hours' })).to.deep.equal({ status: '24hours' });
    expect(day({ status: 'Finals week' })).to.deep.equal({ status: 'Finals week' });
  });

  it('an empty ranges array falls back to open and close; bad dates are dropped', () => {
    expect(day({ status: 'open', open: '09:00', close: '17:00', ranges: [] })!.hours).to.deep.equal(
      [{ from: '9:00am', to: '5:00pm' }],
    );
    const hours = hostHours(
      lib([
        { date: '__proto__', status: 'open' },
        { date: ' 2026-12-15 ', status: 'closed' },
      ]),
    ).get(-1)!;
    expect(Object.keys(hours)).to.deep.equal(['2026-12-15']);
  });

  it('an open day with a missing or invalid time has no spans (shows "open")', () => {
    expect(day({ status: 'open', open: '7am', close: '17:00' })).to.deep.equal({ status: 'open' });
    expect(day({ status: 'open', open: '25:00', close: '17:00' })).to.deep.equal({
      status: 'open',
    });
    expect(day({ status: 'open' })).to.deep.equal({ status: 'open' });
  });

  it('libraries: slug and model id from id, unsafe links dropped, no days means no calendar', () => {
    const libs = hostLibraries({
      libraries: [
        { id: 'a', name: 'A', url: 'javascript:alert(1)', days: [] },
        { id: 'b', name: 'B', parent: 'a', url: 'https://www.library.virginia.edu/b' },
        { id: 'bad' },
        { id: ' ', name: 'Blank id' },
        { id: 'd', name: 'D', priority: -1 },
        { id: 'c', title: 'Not simple' },
      ],
    });
    expect(libs.map((l) => [l.id, l.slug, l.title, l.calId, l.siteLink, l.parent])).to.deep.equal([
      ['a', 'a', 'A', -1, undefined, undefined],
      ['b', 'b', 'B', undefined, 'https://www.library.virginia.edu/b', 'a'],
      ['d', 'd', 'D', undefined, undefined, undefined],
    ]);
    expect(libs[2]!.priorityPlacement).to.equal(undefined);
  });

  it('the upstream shapes still work (data.hours is read only without the simple shape)', () => {
    const upstream = raw('2026-11-14', '2026-11-14');
    expect(hostLibraries(upstream).length).to.equal(16);
    expect(hostHours(upstream).get(3638)!['2026-11-14']!.status).to.equal('open');
  });
});

describe('simple hours shape: library-weekly-hours', () => {
  for (const [mode, attrs] of Object.entries(MODES)) {
    describe(mode, () => {
      for (const slug of ['clemons', 'main', 'harrison', 'ivy']) {
        it(`${slug}: the same output as the upstream JSON`, async () => {
          const html = `<library-weekly-hours library-slug="${slug}" no-fetch ${attrs}></library-weekly-hours>`;
          const a = await fixture<LibraryWeeklyHours>(html);
          a.data = raw('2026-11-08', '2026-11-14');
          const b = await fixture<LibraryWeeklyHours>(html);
          b.data = simple('2026-11-08', '2026-11-14');
          await a.updateComplete;
          await b.updateComplete;
          expect(b.state).to.equal(slug === 'ivy' ? 'ready' : a.state);
          if (slug !== 'ivy') expect(markup(b)).to.equal(markup(a));
        });
      }

      it('asks for another week, shows it, and the error state and Retry', async () => {
        const el = await fixture<LibraryWeeklyHours>(
          `<library-weekly-hours library-slug="clemons" no-fetch ${attrs}></library-weekly-hours>`,
        );
        const asked = requests(el);
        expect(el.state).to.equal('loading');
        el.data = simple('2026-11-08', '2026-11-14');
        await el.updateComplete;
        expect(el.state).to.equal('ready');
        const cells = [...root(el).querySelectorAll('tr[part=building-hours] td')];
        expect(cells.map((td) => td.getAttribute('aria-label'))).to.include(
          'Saturday, November 14: 9am - 12am',
        );
        const button = (name: string) =>
          [...root(el).querySelectorAll('button')].find((b) => text(b) === name)!;
        button('Next week').click();
        await el.updateComplete;
        expect(el.state).to.equal('loading');
        expect(asked).to.deep.equal([
          { reason: 'range', from: '2026-11-15', to: '2026-11-21', library: 'clemons' },
        ]);
        el.data = simple('2026-11-15', '2026-11-21');
        await el.updateComplete;
        expect(el.state).to.equal('ready');

        el.error = true;
        await el.updateComplete;
        expect(el.state).to.equal('error');
        button('Retry').click();
        expect(asked.at(-1)).to.deep.equal({
          reason: 'retry',
          from: '2026-11-15',
          to: '2026-11-21',
          library: 'clemons',
        });
        el.error = false;
        await el.updateComplete;
        expect(el.state).to.equal('ready');
      });

      it('the issue example: a library with no spaces, light and dark axe', async () => {
        const el = await fixture<LibraryWeeklyHours>(
          `<library-weekly-hours library-slug="clemons" no-fetch ${attrs}></library-weekly-hours>`,
        );
        const dates = ['08', '09', '10', '11', '12', '13', '14'].map((d) => `2026-11-${d}`);
        el.data = {
          libraries: [
            {
              id: 'clemons',
              name: 'Clemons Library',
              url: 'https://www.library.virginia.edu/libraries/clemons',
              days: dates.map((date, i) =>
                i === 0
                  ? { date, status: 'closed', note: '' }
                  : i === 6
                    ? { date, status: '24 hours', note: '' }
                    : i === 5
                      ? { date, status: 'by appointment', note: '' }
                      : { date, status: 'open', open: '07:00', close: '02:00', note: '' },
              ),
            },
          ],
        };
        await el.updateComplete;
        const cells = [...root(el).querySelectorAll('tr[part=building-hours] td')].map((td) =>
          text(td).replace(/^\w{3} \w{3} \d+ /, ''),
        );
        expect(cells).to.deep.equal([
          'closed',
          '7am - 2am',
          '7am - 2am',
          '7am - 2am',
          '7am - 2am',
          'By Appt',
          '24 Hours',
        ]);
        await expectNoAxeViolations(el);
        await inDarkMode(() => expectNoAxeViolations(el));
      });
    });
  }
});

describe('simple hours shape: site-hours-section', () => {
  for (const [mode, attrs] of Object.entries(MODES)) {
    for (const limited of ['', 'limited']) {
      it(`${mode} ${limited || 'all'}: the same list as the upstream JSON`, async () => {
        const html = `<site-hours-section no-fetch ${limited} ${attrs}></site-hours-section>`;
        const a = await fixture<SiteHoursSection>(html);
        a.data = raw('2026-11-14', '2026-11-14');
        const b = await fixture<SiteHoursSection>(html);
        b.data = simple('2026-11-14', '2026-11-14');
        await a.updateComplete;
        await b.updateComplete;
        expect(b.state).to.equal('ready');
        const pairs = (el: HTMLElement) =>
          [...root(el).querySelectorAll('dl > dt')].map((dt) => [
            text(dt),
            text(dt.nextElementSibling),
            dt.nextElementSibling!.querySelector('a')?.getAttribute('href') ?? '',
          ]);
        // ivy has a LibCal id but no hours in the fixture: "Hours unavailable" both ways.
        expect(pairs(b)).to.deep.equal(pairs(a));
        expect(pairs(b).length).to.be.greaterThan(limited ? 4 : 10);
      });
    }
  }

  it('asks for today when a library lacks it, and place-type filters by type', async () => {
    const el = await fixture<SiteHoursSection>(
      `<site-hours-section no-fetch place-type="Library"></site-hours-section>`,
    );
    const asked = requests(el);
    el.data = simple('2026-11-13', '2026-11-13');
    await el.updateComplete;
    await el.updateComplete;
    expect(asked).to.deep.equal([{ reason: 'range', from: '2026-11-14', to: '2026-11-14' }]);
    el.data = simple('2026-11-14', '2026-11-14');
    await el.updateComplete;
    const names = [...root(el).querySelectorAll('dl > dt')].map((dt) => text(dt));
    expect(names).to.include('Clemons');
    expect(names).not.to.include('Scholars’ Lab');
  });
});
