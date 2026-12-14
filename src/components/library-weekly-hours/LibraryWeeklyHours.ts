import { html, css, nothing, unsafeCSS, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import { trackError, trackEvent } from '../../base/analytics.js';
import { UvalibElement } from '../../base/UvalibElement.js';
import { precedingHeadingLevel } from '../../base/heading-level.js';
import { installLightDomStyles } from '../../base/light-dom-styles.js';
import { accessible } from '../../styles/accessible.js';
import {
  DataRequests,
  readAnswer,
  requestData,
  type DataAnswer,
  type DataRequestDetail,
} from '../../data/host-data.js';
import {
  addDays,
  coversDates,
  hostHours,
  hostLibraries,
  formatDay,
  fullDate,
  hoursEndpoints,
  hoursTiming,
  setHoursEndpoints,
  loadHours,
  loadLibraries,
  longDate,
  shortDate,
  shortWeekday,
  todayInNewYork,
  weekHeadingDate,
  weekStart,
  type HoursByCalendar,
  type HoursData,
  type SimpleHoursData,
  type HoursEndpoints,
  type LibraryInfo,
} from '../library-hours/hours-data.js';

/** Element ids share the document id space in light DOM, so each instance gets its own prefix. */
let instanceCounter = 0;

/** What the table shows: one week's data, kept on screen while the next week loads. */
interface WeekView {
  days: string[];
  library: LibraryInfo;
  spaces: LibraryInfo[];
  hours: HoursByCalendar;
}

/** `loading` until the first data arrives, then `ready`, or `error` when it cannot be loaded. */
export type HoursState = 'loading' | 'ready' | 'error';

/**
 * The layout rules the week header and table need even with `no-style`: Drupal's /hours CSS
 * relies on them. `host` is `:host` (shadow) or the tag name (light DOM, so they stay scoped).
 */
const structuralRules = (host: string) => `
  ${host} { display: block; }
  ${host}[loading] { min-height: var(--library-weekly-hours-min-height, 0); }
  ${host} .hours-placeholder { visibility: hidden; }
  /* One line even when empty, so "Loading hours…" giving way to nothing moves nothing below. */
  ${host} .weekly-hours-status { min-height: 1.5em; min-height: 1lh; }
  ${host}[hidden], ${host} [hidden] { display: none !important; }
  ${host} .weekly-hours-header-section {
    display: flex;
    flex-direction: row;
    justify-content: space-between;
    align-items: center;
    text-align: center;
  }
  ${host} .weekly-hours-header-section div[role='heading'] { flex: 1; }
  ${host} .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: -1px;
    padding: 0;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }
`;
const shadowStructure = unsafeCSS(structuralRules(':host'));

/**
 * One library's opening hours for a week (Sunday to Saturday, in America/New_York): a
 * header with "Previous week" / "Next week" buttons and the date range, then a table with a
 * "Building hours" row and a row per space in the library. Data comes from the library
 * website's JSON:API (same origin) and LibCal, shared between all hours elements on a page.
 * Used on library.virginia.edu/hours through `<library-hours-setup>`.
 *
 * @tagname library-weekly-hours
 * With host data (`data`, or `no-fetch` until it is set) the element never fetches: for an
 * embedded view such as an MCP App, which reaches data only through its host.
 *
 * @fires uvalib-analytics-event - For `<site-analytics>`: `['library-weekly-hours', 'week-change', 'next' | 'previous']` for the week buttons, and `['library-weekly-hours', 'error', 'hours-load']` once when the hours cannot be loaded. Bubbles and is composed.
 * @fires uvalib-data-request - With host data only: the element needs data it was not given. `detail` is `{ reason: 'range', from, to, library, request }` (the week now shown, `YYYY-MM-DD` in America/New_York, has no dates in `data.hours`; the element stays `loading` until data covering it is set, or for 30 seconds: then it shows its error state, whose Retry asks again) or `{ reason: 'retry', from, to, library, request }` (Retry in the error state). `request` is the request's id: answer with `supply(request, { data } | { error })`, which ignores the answer once the visitor has moved to another week (`isCurrent(request)`). Bubbles and is composed.
 * @csspart building-hours - The "Building hours" table row (shadow mode).
 * @cssprop [--library-weekly-hours-min-height=0] - Height the element keeps during its first load (while it has the `loading` attribute, before any rows show), so content below does not jump when the hours arrive. Applies with `no-style` too. Pages can reserve the same height before the element upgrades with `library-weekly-hours:not(:defined) { display: block; min-height: … }`.
 * @cssprop [--uva-brand-orange=#e57200] - Border of today's column; focus ring colour.
 * @cssprop [--uva-brand-blue=#232d4b] - Header and button colour.
 * @cssprop --uva-color-border - Dark-mode role token: table cell borders (else #dadada).
 * @cssprop --uva-color-current - Dark-mode role token: today's column border (else `--uva-brand-orange`).
 * @cssprop --uva-color-link - Dark-mode role token: heading, button text and border (else `--uva-brand-blue`).
 * @cssprop --uva-color-surface-raised - Dark-mode role token: button background (else #fff).
 * @cssprop --uva-color-focus - Dark-mode role token: focus ring (else `--uva-brand-orange`).
 */
export class LibraryWeeklyHours extends UvalibElement {
  static styles = [
    accessible,
    shadowStructure,
    css`
      table {
        width: 100%;
        border-collapse: collapse;
        margin-block: 1rem;
      }
      th,
      td {
        padding: 0.5rem;
        border: 1px solid var(--uva-color-border, #dadada);
        text-align: center;
        vertical-align: middle;
      }
      tbody th {
        text-align: start;
      }
      th.today,
      td.today {
        border-inline: 2px solid var(--uva-color-current, var(--uva-brand-orange, #e57200));
      }
      th.today {
        border-block-start: 2px solid var(--uva-color-current, var(--uva-brand-orange, #e57200));
      }
      .date-header-day {
        font-weight: bold;
      }
      tbody .date--mobile {
        display: none;
      }
      .uvalib-button {
        font: inherit;
        padding: 0.4rem 0.9rem;
        border: 1px solid var(--uva-color-link, var(--uva-brand-blue, #232d4b));
        border-radius: 0.3rem;
        background: var(--uva-color-surface-raised, #fff);
        color: var(--uva-color-link, var(--uva-brand-blue, #232d4b));
        cursor: pointer;
      }
      .heading-h1,
      .heading-h2,
      .heading-h3,
      .heading-h4,
      .heading-h5,
      .heading-h6 {
        font-size: 1.25rem;
        font-weight: bold;
        color: var(--uva-color-link, var(--uva-brand-blue, #232d4b));
        text-wrap: balance;
      }
    `,
  ];

  /**
   * The data endpoints shared by all hours elements: `libraries` (the Drupal JSON:API URL,
   * relative by default) and `hours` (LibCal, with `{ids}`). Assigning an object (or setting
   * a key) changes them for every hours element from the next load on. To repoint before
   * elements already in the HTML start fetching, set `window.uvalibHoursEndpoints` before
   * the define script runs.
   */
  static get endpoints(): HoursEndpoints {
    return hoursEndpoints;
  }
  static set endpoints(value: Partial<HoursEndpoints>) {
    setHoursEndpoints(value);
  }

  /** The library's `field_slug` in Drupal (for example `clemons`). */
  @property({ type: String, attribute: 'library-slug' })
  librarySlug?: string;

  /** Which week to show: 0 is this week, 1 next week, -1 last week. Changed by the buttons. */
  @property({ type: Number, attribute: 'week-count', reflect: true })
  weekCount = 0;

  /** How often (ms) the current week's hours are fetched again. 0 turns it off. */
  @property({ type: Number, attribute: 'refresh-every' })
  refreshEvery = 600000;

  /** Hide the "Building hours" row (for a library whose building calendar is one of its spaces). */
  @property({ type: Boolean, attribute: 'hide-building-hours', reflect: true })
  hideBuildingHours = false;

  /**
   * `aria-level` (1–6) of the week heading, also its `heading-h<n>` class. Unset (the
   * default), the level is one below the nearest heading before the element in the page
   * (`aria-level` 3 under a library's `<h2>` on /hours), or 2 when there is none, and the
   * class stays `heading-h2`, the one the library website's CSS styles.
   */
  @property({ type: Number, attribute: 'heading-level' })
  headingLevel?: number;

  /** Old name of `heading-level`, still accepted; `heading-level` wins. */
  @property({ type: Number, attribute: 'headinglevelstart' })
  headingLevelStart?: number;

  /**
   * Host data: the hours to show, instead of fetching them. `{ libraries, hours }`, the same
   * JSON the element would fetch: `libraries` the library website's JSON:API answer (or an
   * array of `LibraryInfo`), `hours` LibCal's hours answer for the library's calendars, with
   * at least the week shown. Or the simple shape, `{ libraries: [{ id, name, url, parent,
   * days: [{ date, status, open, close }] }] }` (`SimpleHoursData`; `id` is the slug). Unset
   * (the default), the element fetches. Set (even to `null`, meaning "not here yet":
   * `loading`), it makes no request at all. Property only.
   */
  @property({ attribute: false })
  data?: HoursData | SimpleHoursData | null;

  /**
   * Host data from the start: no request is ever made; `loading` until `data` is set. Put it
   * in the HTML of an embedded view, so the element does not fetch before the data arrives.
   */
  @property({ type: Boolean, attribute: 'no-fetch' })
  noFetch = false;

  /**
   * With host data: show the error state ("Hours are unavailable right now." and Retry, which
   * fires `uvalib-data-request` instead of fetching). Ignored while the element fetches.
   */
  @property({ type: Boolean })
  error = false;

  /** One below the nearest preceding heading, worked out on connect (see `level`). */
  @state() private inferredLevel = 2;

  /** `loading` (the default, until data arrives), `ready` or `error`. Read-only. */
  get state(): HoursState {
    return this._state;
  }

  @state() private _state: HoursState = 'loading';
  @state() private today = '';
  @state() private view?: WeekView;
  /**
   * During the first load, once the library list is in: the rows the table will have, so
   * placeholder rows can hold their height until the hours arrive.
   */
  @state() private pending?: Omit<WeekView, 'hours'>;
  @state() private announcement = '';

  private readonly uid = `library-weekly-hours-${++instanceCounter}`;
  private loadId = 0;
  /** Set by the week buttons and Retry: announce the result of the next load. */
  private userInitiated = false;
  private tickTimer?: ReturnType<typeof setInterval>;
  private refreshTimer?: ReturnType<typeof setInterval>;
  /** A host Retry had keyboard focus: put it back in the element once the answer shows. */
  private refocus = false;
  /** A data request to fire once the update is done (never from inside it). */
  private dataRequest?: DataRequestDetail;
  /** The last range asked for, so one week is asked for once per data value. */
  private requestedRange = '';
  /** The request still wanted (issue #89): `supply` applies only its answer. */
  private readonly requests = new DataRequests();
  /** Waiting for host data covering `waitKey` (a range asked for): gives up after `hoursTiming.hostWait`. */
  private waitTimer?: ReturnType<typeof setTimeout>;
  private waitKey = '';
  /** The range whose wait ran out: shown as the error state until new data is set. */
  private gaveUp = '';

  /** Whether the host gives the data (the element never fetches). */
  private get hostData(): boolean {
    return this.noFetch || this.data !== undefined;
  }

  /** What the element shows now: its library and week (read live, not from the last render). */
  private get shownKey(): string {
    const days = this.days;
    return `${this.librarySlug} ${days[0]}/${days[6]}`;
  }

  /**
   * Host data (issue #89): whether `request` (the `request` id of a `uvalib-data-request`
   * detail, or the detail) is still wanted: the latest one this element made, not yet answered
   * through `supply`, for the library and week it still shows, which data set since does not
   * cover. Paging to another week makes it stale at once.
   */
  isCurrent(request: number | DataRequestDetail): boolean {
    return (
      this.hostData &&
      !!this.today &&
      this.requests.isCurrent(request, this.shownKey) &&
      !this.dataCoversShownWeek()
    );
  }

  /** Whether `data` as it is now (set, perhaps not yet rendered) has the week shown. */
  private dataCoversShownWeek(): boolean {
    if (!this.data || !this.librarySlug) return false;
    const libraries = hostLibraries(this.data);
    const library = libraries.find((l) => l.slug === this.librarySlug);
    if (!library) return false;
    const ids = [library, ...libraries.filter((l) => l.parent === library.id)].map((l) => l.calId);
    const days = this.days;
    return coversDates(hostHours(this.data), ids, days[0]!, days[6]!);
  }

  /**
   * Host data (issue #89): answer a `uvalib-data-request`. `{ data }` sets `data` (and clears
   * `error`), `{ error }` shows the error state, but only if `isCurrent(request)`; otherwise
   * nothing changes. Returns whether the answer was applied. Setting `data` or `error`
   * directly still works, without that check.
   */
  supply(
    request: number | DataRequestDetail,
    answer: DataAnswer<HoursData | SimpleHoursData | null>,
  ): boolean {
    if (!this.isCurrent(request)) return false;
    const read = readAnswer(answer);
    this.requests.settle();
    if (read.error) this.error = true;
    else {
      this.error = false;
      this.data = read.data;
    }
    return true;
  }

  protected override createRenderRoot(): HTMLElement | DocumentFragment {
    const root = super.createRenderRoot();
    if (root instanceof ShadowRoot && this.noStyle) {
      const sheet = shadowStructure.styleSheet;
      if (sheet) root.adoptedStyleSheets = [sheet];
    }
    return root;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    const above = precedingHeadingLevel(this);
    this.inferredLevel = above === null ? 2 : Math.min(above + 1, 6);
    if (this.lightDom && this.noStyle) {
      const node = this.getRootNode();
      installLightDomStyles(
        `${this.localName}::structure`,
        unsafeCSS(structuralRules(this.localName)),
        {
          root: node instanceof ShadowRoot || node instanceof Document ? node : undefined,
          scope: false,
        },
      );
    }
    this.today = todayInNewYork();
    // Host data set while detached was not shown (updates skip a detached element).
    if (this.hasUpdated && this.hostData) this.showHostData();
    clearInterval(this.tickTimer);
    this.tickTimer = setInterval(() => {
      const today = todayInNewYork();
      if (today !== this.today) this.today = today;
      else if (this._state === 'error' && !this.hostData) void this.load({ background: true });
    }, hoursTiming.tick);
    this.restartRefresh();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    clearInterval(this.tickTimer);
    clearInterval(this.refreshTimer);
    this.tickTimer = this.refreshTimer = undefined;
    this.stopWait();
  }

  private restartRefresh() {
    clearInterval(this.refreshTimer);
    this.refreshTimer = undefined;
    const every = this.refreshEvery;
    if (!this.isConnected || !(every > 0)) return;
    this.refreshTimer = setInterval(() => {
      if (this.weekCount === 0 && this._state !== 'loading' && !this.hostData)
        void this.load({ background: true, maxAge: every / 2 });
    }, every);
  }

  /** The seven `YYYY-MM-DD` dates of the week shown. */
  private get days(): string[] {
    const start = addDays(weekStart(this.today), (Math.trunc(this.weekCount) || 0) * 7);
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }

  /** The level set by `heading-level` (or the old `headinglevelstart`), or null. */
  private get explicitLevel(): number | null {
    const n = Math.trunc(this.headingLevel ?? this.headingLevelStart ?? Number.NaN);
    return n >= 1 && n <= 6 ? n : null;
  }

  /** The week heading's `aria-level`: as set, else inferred from the page on connect. */
  private get level(): number {
    return this.explicitLevel ?? this.inferredLevel;
  }

  /** The `heading-h<n>` class: as set, else `heading-h2` (what the library's CSS styles). */
  private get headingClass(): number {
    return this.explicitLevel ?? 2;
  }

  // A plain map: `today` is private, which PropertyValues<this> does not cover.
  protected override willUpdate(changed: Map<PropertyKey, unknown>) {
    if (!this.isConnected || !this.today) return;
    const host = ['data', 'noFetch', 'error'].some((k) => changed.has(k));
    if (this.hostData) {
      // New data (or no data, or an error from the host): a range that ran out waits again.
      if (host) this.gaveUp = '';
      if (
        host ||
        !this.hasUpdated ||
        ['librarySlug', 'weekCount', 'today'].some((k) => changed.has(k))
      )
        this.showHostData();
      return;
    }
    const left = changed.has('data') || changed.has('noFetch'); // host data turned off
    if (!this.hasUpdated || left || changed.has('librarySlug') || changed.has('weekCount')) {
      void this.load();
    } else if (changed.has('today')) {
      // The date rolled over: reload quietly. The same week keeps its rows on a failure.
      void this.load({ background: this.view?.days[0] === this.days[0] });
    }
  }

  protected override updated(changed: PropertyValues<this>) {
    // Only the first load, before any rows show, reserves --library-weekly-hours-min-height.
    this.toggleAttribute('loading', this._state === 'loading' && !this.view);
    const request = this.dataRequest;
    this.dataRequest = undefined;
    if (request) requestData(this, request);
    // After a host Retry: once the data (or the error again) is shown, keep keyboard focus in
    // the element, as a fetching Retry does.
    if (this.refocus && this._state !== 'loading') {
      this.refocus = false;
      if (!this.focusedInside())
        this.renderRoot
          .querySelector<HTMLButtonElement>('.weekly-hours-header-section button')
          ?.focus();
    }
    // The first value is picked up by connectedCallback.
    if (changed.has('refreshEvery') && changed.get('refreshEvery') !== undefined)
      this.restartRefresh();
  }

  /**
   * Show the week from host data: never a fetch. A week the data has no dates for stays
   * `loading` (the previous rows kept, `aria-busy`) and asks the host for it, once per data.
   * If no data covering it is set within `hoursTiming.hostWait` (the App's call failed and it
   * did not set `error`, or nothing listens), it shows the error state, whose Retry asks again.
   */
  private showHostData() {
    this.loadId++; // a fetch still running (host data set while it ran) must not land
    const slug = this.librarySlug;
    if (!slug) {
      this.stopWait();
      this._state = 'ready';
      this.view = undefined;
      return;
    }
    const days = this.days;
    const range = { from: days[0]!, to: days[6]! };
    const key = `${slug} ${range.from}/${range.to}`;
    if (this.error) {
      this.showHostError(days);
      return;
    }
    if (!this.data) {
      this.stopWait();
      this._state = 'loading';
      this.announcement = '';
      return;
    }
    const libraries = hostLibraries(this.data);
    const library = libraries.find((l) => l.slug === slug);
    const hours = hostHours(this.data);
    if (!library) {
      // The data has no such library: as when the fetched list lacks it.
      this.stopWait();
      this.userInitiated = false;
      this.view = undefined;
      this.pending = undefined;
      this._state = 'error';
      return;
    }
    const spaces = libraries.filter((l) => l.parent === library.id);
    const ids = [library, ...spaces].map((l) => l.calId);
    if (!coversDates(hours, ids, range.from, range.to)) {
      // Asked for and not given in time: the error state, until data covering it is set.
      if (this.gaveUp === key) {
        this.showHostError(days);
        return;
      }
      this._state = 'loading';
      this.announcement = '';
      if (!this.view) this.pending = { days, library, spaces };
      if (this.requestedRange !== key) {
        this.requestedRange = key;
        this.dataRequest = this.requests.next({ reason: 'range', ...range, library: slug }, key);
      }
      this.waitFor(key);
      return;
    }
    this.stopWait();
    this.requestedRange = '';
    this.gaveUp = '';
    this.requests.settle(); // the week is shown: no answer is wanted any more
    this.view = { days, library, spaces, hours };
    this.pending = undefined;
    this._state = 'ready';
    if (this.userInitiated)
      this.announcement = `Showing hours for ${fullDate(days[0]!)} to ${fullDate(days[6]!)}`;
    this.userInitiated = false;
  }

  /** The error state with host data: the host's `error`, or a range that never came. */
  private showHostError(days: string[]) {
    this.stopWait();
    this.userInitiated = false;
    if (this.view?.days[0] !== days[0]) this.view = undefined;
    this.pending = undefined;
    this._state = 'error';
  }

  /** Give up on `key` (the error state) unless data covering it is set within `hostWait`. */
  private waitFor(key: string) {
    if (this.waitTimer !== undefined && this.waitKey === key) return;
    this.stopWait();
    this.waitKey = key;
    this.waitTimer = setTimeout(() => {
      this.waitTimer = undefined;
      this.gaveUp = key;
      if (this.isConnected && this.hostData) this.showHostData();
    }, hoursTiming.hostWait);
  }

  private stopWait() {
    clearTimeout(this.waitTimer);
    this.waitTimer = undefined;
  }

  /**
   * Load the week shown. The previous rows stay on screen (the table is `aria-busy`) until
   * the new data lands. A `background` load (refresh, retry from the interval or a rollover
   * within the week) does not change the state to loading and, if it fails while rows for
   * the same week are shown, keeps them. Only user-initiated loads announce their result.
   */
  private async load({
    background = false,
    maxAge = Infinity,
  }: { background?: boolean; maxAge?: number } = {}) {
    const id = ++this.loadId;
    const announce = this.userInitiated;
    this.userInitiated = false;
    const slug = this.librarySlug;
    if (!slug) {
      this._state = 'ready';
      this.view = undefined;
      return;
    }
    const days = this.days;
    if (!background) {
      this._state = 'loading';
      this.announcement = '';
    }
    try {
      const libraries = await loadLibraries();
      if (id !== this.loadId) return; // host data set, or a newer load: no hours fetch
      const library = libraries.find((l) => l.slug === slug);
      if (!library) throw new Error(`no library with slug "${slug}"`);
      const spaces = libraries.filter((l) => l.parent === library.id);
      if (id === this.loadId && !this.view) this.pending = { days, library, spaces };
      const ids = [library, ...spaces]
        .map((l) => l.calId)
        .filter((n): n is number => n !== undefined);
      const hours = await loadHours(ids, days[0]!, days[6]!, maxAge);
      if (id !== this.loadId) return; // a newer load owns the element
      this.view = { days, library, spaces, hours };
      this.pending = undefined;
      this._state = 'ready';
      if (announce)
        this.announcement = `Showing hours for ${fullDate(days[0]!)} to ${fullDate(days[6]!)}`;
    } catch {
      if (id !== this.loadId) return;
      const sameWeek = this.view?.days[0] === days[0];
      if (background && sameWeek && this._state !== 'error') return;
      if (!sameWeek) this.view = undefined;
      this.pending = undefined;
      this._state = 'error';
      trackError(this, 'library-weekly-hours', 'hours-load');
    }
  }

  private retry() {
    this.userInitiated = true;
    if (this.hostData) {
      this.refocus = this.focusedInside();
      const days = this.days;
      requestData(
        this,
        this.requests.next(
          { reason: 'retry', from: days[0]!, to: days[6]!, library: this.librarySlug },
          this.shownKey,
        ),
      );
      return;
    }
    const hadFocus = this.focusedInside();
    void this.load().then(() => {
      // The Retry button is gone once the hours load; keep keyboard focus in the element.
      if (hadFocus && this._state === 'ready' && !this.focusedInside())
        this.renderRoot
          .querySelector<HTMLButtonElement>('.weekly-hours-header-section button')
          ?.focus();
    });
  }

  private focusedInside(): boolean {
    const active =
      this.renderRoot instanceof ShadowRoot
        ? this.renderRoot.activeElement
        : document.activeElement;
    return !!active && (this.renderRoot as Node).contains(active) && active !== this;
  }

  private previousWeek() {
    this.userInitiated = true;
    this.weekCount = (Math.trunc(this.weekCount) || 0) - 1;
    trackEvent(this, ['library-weekly-hours', 'week-change', 'previous']);
  }

  private nextWeek() {
    this.userInitiated = true;
    this.weekCount = (Math.trunc(this.weekCount) || 0) + 1;
    trackEvent(this, ['library-weekly-hours', 'week-change', 'next']);
  }

  private renderMobileDate(day: string) {
    return html`<div class="date--mobile">
      <div class="date-header-day">${shortWeekday(day)}</div>
      <div class="date-header-month">${shortDate(day)}</div>
    </div>`;
  }

  private renderCells(days: string[], hours: HoursByCalendar, calId: number | undefined) {
    const dates = calId === undefined ? undefined : hours.get(calId);
    return days.map((day) => {
      const text = formatDay(dates?.[day]);
      return html`<td
        aria-label=${text ? `${longDate(day)}: ${text}` : longDate(day)}
        class=${day === this.today ? 'today' : nothing}
      >
        ${this.renderMobileDate(day)}${text}
      </td>`;
    });
  }

  /**
   * The first load's rows before the hours arrive: the real row headers with invisible,
   * typical hours text in each cell, so the table already has its final height in whatever
   * font the page uses and nothing below it moves when the hours replace the placeholders.
   */
  private renderPlaceholderRows({ days, library: lib, spaces }: Omit<WeekView, 'hours'>) {
    const cells = () =>
      days.map(
        (day) =>
          html`<td class=${day === this.today ? 'today' : nothing}>
            ${this.renderMobileDate(day)}<span class="hours-placeholder" aria-hidden="true"
              >10am - 10pm</span
            >
          </td>`,
      );
    const building =
      !this.hideBuildingHours && lib.calId !== undefined
        ? html`<tr part="building-hours">
            <th scope="row" colspan="2">Building hours</th>
            ${cells()}
          </tr>`
        : nothing;
    return html`${building}${spaces.map(
      (space) =>
        html`<tr>
          <th scope="row" colspan="2">
            <span class=${space.siteLink ? 'lib-space-link' : 'lib-space'}>${space.title}</span>
          </th>
          ${cells()}
        </tr>`,
    )}`;
  }

  private renderRows(view: WeekView | undefined) {
    if (!view) {
      if (this.pending) return this.renderPlaceholderRows(this.pending);
      // Before the library list is in: the Building hours row nearly every library has, so
      // only a library's extra spaces can still move what follows the table.
      if (this._state === 'loading' && !this.hideBuildingHours)
        return this.renderPlaceholderRows({
          days: this.days,
          library: { calId: 0 } as LibraryInfo,
          spaces: [],
        });
      return nothing;
    }
    const { days, library: lib, spaces, hours } = view;
    const building =
      !this.hideBuildingHours && lib.calId !== undefined && hours.has(lib.calId)
        ? html`<tr part="building-hours">
            <th scope="row" colspan="2" aria-label="Building hours">Building hours</th>
            ${this.renderCells(days, hours, lib.calId)}
          </tr>`
        : nothing;
    return html`${building}${spaces.map(
      (space) =>
        html`<tr>
          <th scope="row" colspan="2" aria-label=${space.title}>
            ${
              space.siteLink
                ? html`<a class="lib-space-link" href=${space.siteLink}>${space.title}</a>`
                : html`<span class="lib-space">${space.title}</span>`
            }
          </th>
          ${this.renderCells(days, hours, space.calId)}
        </tr>`,
    )}`;
  }

  private renderStatus() {
    // Only the first load says so; later loads keep the previous rows (aria-busy) quietly.
    if (this._state === 'loading') return this.view ? nothing : 'Loading hours…';
    if (this._state === 'error')
      return html`Hours are unavailable right now.
        <button type="button" class="uvalib-button uvalib-button--basic" @click=${this.retry}>
          Retry
        </button>`;
    return this.announcement
      ? html`<span class="visually-hidden">${this.announcement}</span>`
      : nothing;
  }

  render() {
    if (!this.librarySlug || !this.today) return nothing;
    const days = this.days;
    const level = this.level;
    const headingId = `${this.uid}-heading`;
    // The table shows the data it has (the previous week while the next one loads).
    const tableDays = this.view?.days ?? days;
    return html`<div class="weekly-hours-header-section">
        <button
          type="button"
          class="uvalib-button uvalib-button--basic"
          aria-describedby=${headingId}
          @click=${this.previousWeek}
        >
          Previous week
        </button>
        <div
          class="heading-h${this.headingClass}"
          role="heading"
          aria-level=${level}
          id=${headingId}
        >
          ${weekHeadingDate(days[0]!)} - ${weekHeadingDate(days[6]!)}
        </div>
        <button
          type="button"
          class="uvalib-button uvalib-button--basic"
          aria-describedby=${headingId}
          @click=${this.nextWeek}
        >
          Next week
        </button>
      </div>
      <table
        class="weekly-hours-body-section"
        aria-busy=${this._state === 'loading' ? 'true' : nothing}
      >
        <colgroup>
          <col class="location-column" />
          ${tableDays.map(() => html`<col />`)}
          <col />
        </colgroup>
        <thead>
          <tr>
            <th colspan="2" scope="col"><span class="visually-hidden">Day</span></th>
            ${tableDays.map(
              (day) =>
                html`<th
                  scope="col"
                  aria-label=${longDate(day)}
                  aria-current=${day === this.today ? 'date' : nothing}
                  class=${day === this.today ? 'today' : nothing}
                >
                  <div class="date-header">${this.renderMobileDate(day)}</div>
                </th>`,
            )}
          </tr>
        </thead>
        <tbody>
          ${this.renderRows(this.view)}
        </tbody>
      </table>
      <div class="weekly-hours-status" role="status">${this.renderStatus()}</div>`;
  }
}
