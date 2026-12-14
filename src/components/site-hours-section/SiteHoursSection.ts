import { css, nothing } from 'lit';
import { html, unsafeStatic } from 'lit/static-html.js';
import { property, state } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { trackError, trackEvent } from '../../base/analytics.js';
import { UvalibElement } from '../../base/UvalibElement.js';
import { accessible } from '../../styles/accessible.js';
import {
  DataRequests,
  readAnswer,
  requestData,
  type DataAnswer,
  type DataRequestDetail,
} from '../../data/host-data.js';
import {
  coversDates,
  formatDay,
  hostHours,
  hostLibraries,
  fullDate,
  hoursEndpoints,
  hoursTiming,
  setHoursEndpoints,
  loadHours,
  loadLibraries,
  sanitizeHoursHtml,
  sortLibraries,
  todayInNewYork,
  type HoursByCalendar,
  type HoursData,
  type SimpleHoursData,
  type HoursEndpoints,
  type LibraryInfo,
} from '../library-hours/hours-data.js';
import type { HoursState } from '../library-weekly-hours/LibraryWeeklyHours.js';

/**
 * Today's hours for the UVA libraries, as on the library.virginia.edu home page: the date
 * (in America/New_York), a "Today's hours" heading, a list of library and hours pairs and a
 * link to /hours. Data comes from the library website's JSON:API (same origin) and LibCal,
 * shared between all hours elements on a page. The date and hours update when the date
 * changes in New York.
 *
 * @tagname site-hours-section
 * @fires uvalib-analytics-event - For `<site-analytics>`: `['site-hours-section', 'link-click', 'See all hours']` for a "See all hours" link, and `['site-hours-section', 'error', 'hours-load']` once when the libraries or their hours cannot be loaded. Bubbles and is composed.
 * With host data (`data`, or `no-fetch` until it is set) the element never fetches: for an
 * embedded view such as an MCP App, which reaches data only through its host.
 *
 * @fires uvalib-data-request - With host data only: `{ reason: 'range', from, to, request }` when `data.hours` has no hours for today (America/New_York, `YYYY-MM-DD`; asked once per day, for example after midnight). `request` is the request's id: answer with `supply(request, { data } | { error })`, which ignores the answer once the day has changed or data with today's hours has been set (`isCurrent(request)`). `{ error }` leaves the list as it is (no error state: there is no Retry here; it asks again the next day). Bubbles and is composed.
 * @fires got-library-hours - The hours were loaded. `detail` is `{ message }`. Bubbles and is composed.
 * @fires got-libraries - The libraries were loaded (fired after `got-library-hours`). `detail` is `{ message }`. Bubbles and is composed.
 * @cssprop [--uva-brand-blue=#232d4b] - Heading and link colour.
 * @cssprop [--uva-brand-orange=#e57200] - Focus ring colour.
 * @cssprop [--site-hours-list-min-height=0] - Height the list keeps while the hours load, so the link and content below do not jump when they arrive (seven `limited` libraries take about 12.75rem).
 * @cssprop --uva-color-link - Dark-mode role token: heading and link colour (else `--uva-brand-blue`).
 * @cssprop --uva-color-focus - Dark-mode role token: focus ring (else `--uva-brand-orange`).
 */
export class SiteHoursSection extends UvalibElement {
  static styles = [
    accessible,
    css`
      :host {
        display: block;
      }
      .home-hour-date {
        font-size: 0.875rem;
      }
      .hour-head {
        margin: 0.25rem 0 0.75rem;
        color: var(--uva-color-link, var(--uva-brand-blue, #232d4b));
      }
      .hours-locations {
        display: grid;
        grid-template-columns: auto auto;
        gap: 0.25rem 1rem;
        margin: 0;
      }
      .is-loading .hours-locations {
        min-height: var(--site-hours-list-min-height, 0);
      }
      .hours-locations dt {
        font-weight: bold;
      }
      .hours-locations dd {
        margin: 0;
        text-align: end;
      }
      .hours-locations dd p {
        margin: 0;
      }
      a {
        color: var(--uva-color-link, var(--uva-brand-blue, #232d4b));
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

  /** Only libraries with a priority placement (the home page's short list). */
  @property({ type: Boolean })
  limited = false;

  /**
   * The level of the "Today's hours" heading, 2 to 6. The default, 3, fits the home page,
   * where the section sits under an h2; use 2 when it sits directly under the page's h1.
   */
  @property({ type: Number, attribute: 'heading-level' })
  headingLevel = 3;

  /** Only libraries of this type (`Library`, `space` or `other-professional`). */
  @property({ type: String, attribute: 'place-type' })
  placeType: string | null = null;

  /**
   * Host data: the libraries and hours to show, instead of fetching them. `{ libraries,
   * hours }`, the same JSON the element would fetch: `libraries` the library website's
   * JSON:API answer (or an array of `LibraryInfo`), `hours` LibCal's hours answer with today
   * in it. Or the simple shape, `{ libraries: [{ id, name, shortName, url, priority, type,
   * days: [{ date, status, open, close }] }] }` (`SimpleHoursData`), with today in `days`.
   * Unset (the default), the element fetches. Set (even to `null`, meaning "not here yet":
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

  /** With host data: show the error state ("Hours are unavailable right now."). */
  @property({ type: Boolean })
  error = false;

  /** Whether the host gives the data (the element never fetches). */
  private get hostData(): boolean {
    return this.noFetch || this.data !== undefined;
  }

  /** A data request to fire once the update is done, and the last day asked for. */
  private dataRequest?: DataRequestDetail;
  private requestedDay = '';
  /** The request still wanted (issue #89): `supply` applies only its answer. */
  private readonly requests = new DataRequests();

  /**
   * Host data (issue #89): whether `request` (the `request` id of a `uvalib-data-request`
   * detail, or the detail) is still wanted: the latest one this element made, not yet answered
   * through `supply`, for the day it still shows, whose hours data set since does not have.
   */
  isCurrent(request: number | DataRequestDetail): boolean {
    return (
      this.hostData &&
      !!this.data &&
      this.requests.isCurrent(request, this.today) &&
      this.missingToday(hostLibraries(this.data), hostHours(this.data))
    );
  }

  /** Whether a library shown with a calendar lacks today's hours in `hours`. */
  private missingToday(libraries: LibraryInfo[], hours: HoursByCalendar): boolean {
    const today = this.today;
    return this.filtered(libraries).some(
      (l) => l.calId !== undefined && !coversDates(hours, [l.calId], today, today),
    );
  }

  /**
   * Host data (issue #89): answer a `uvalib-data-request`. `{ data }` sets `data` (and clears
   * `error`); `{ error }` leaves the list as it is (there is no Retry: it asks again the next
   * day). Either only if `isCurrent(request)`; otherwise nothing changes. Returns whether the
   * answer was taken.
   */
  supply(
    request: number | DataRequestDetail,
    answer: DataAnswer<HoursData | SimpleHoursData | null>,
  ): boolean {
    if (!this.isCurrent(request)) return false;
    const read = readAnswer(answer);
    this.requests.settle();
    // No Retry here: a failure leaves the list as it is (a library without today's hours says
    // “Hours unavailable”), and the element asks again the next day.
    if (!read.error) {
      this.error = false;
      this.data = read.data;
    }
    return true;
  }

  /** `loading` (the default, until data arrives), `ready` or `error`. Read-only. */
  get state(): HoursState {
    return this._state;
  }

  @state() private _state: HoursState = 'loading';
  @state() private today = '';
  @state() private libraries: LibraryInfo[] = [];
  @state() private hours?: HoursByCalendar;
  /** The date `hours` belong to: shown (with the hours) until the next day's hours arrive. */
  @state() private hoursDate = '';

  private loadId = 0;
  private tickTimer?: ReturnType<typeof setInterval>;
  /** Sanitised hours information per library, so re-renders keep the same nodes. */
  private infoNodes = new Map<string, { source: string; nodes: Node[] }>();

  override connectedCallback(): void {
    super.connectedCallback();
    this.today = todayInNewYork();
    // Host data set while detached was not shown (updates skip a detached element).
    if (this.hasUpdated && this.hostData) this.showHostData();
    clearInterval(this.tickTimer);
    this.tickTimer = setInterval(() => {
      const today = todayInNewYork();
      if (today !== this.today) this.today = today;
      // Retry quietly while the list or the hours could not be loaded.
      else if (this.hostData) return;
      else if (this._state === 'error' || (this._state === 'ready' && !this.hours))
        void this.load();
    }, hoursTiming.tick);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    clearInterval(this.tickTimer);
    this.tickTimer = undefined;
  }

  // A plain map: `today` is private, which PropertyValues<this> does not cover.
  protected override willUpdate(changed: Map<PropertyKey, unknown>) {
    if (!this.isConnected || !this.today) return;
    const host = ['data', 'noFetch', 'error'].some((k) => changed.has(k));
    if (this.hostData) {
      if (host || changed.has('today')) this.showHostData();
    } else if (changed.has('data') || changed.has('noFetch') || changed.has('today')) {
      void this.load();
    }
  }

  protected override updated() {
    const request = this.dataRequest;
    this.dataRequest = undefined;
    if (request) requestData(this, request);
  }

  /** Show host data: never a fetch. Without hours for today, ask the host for them once. */
  private showHostData() {
    this.loadId++; // a fetch still running (host data set while it ran) must not land
    if (this.error) {
      this._state = 'error';
      return;
    }
    if (!this.data) {
      // Not here (yet, or again): nothing stale is shown.
      this.libraries = [];
      this.hours = undefined;
      this._state = 'loading';
      return;
    }
    const today = this.today;
    const hours = hostHours(this.data);
    this.libraries = sortLibraries(hostLibraries(this.data));
    this.hours = hours;
    this.hoursDate = today;
    this._state = 'ready';
    // Every library shown with a calendar needs today's hours.
    const missing = this.missingToday(this.libraries, hours);
    if (!missing)
      this.requests.settle(); // today's hours are here: no answer is wanted
    else if (this.requestedDay !== today) {
      this.requestedDay = today;
      this.dataRequest = this.requests.next({ reason: 'range', from: today, to: today }, today);
    }
  }

  private async load() {
    const id = ++this.loadId;
    const today = this.today;
    // Only the first load shows "Loading hours…"; later ones keep the list until data lands.
    if (!this.libraries.length && this._state !== 'error') this._state = 'loading';
    let libraries: LibraryInfo[];
    try {
      libraries = sortLibraries(await loadLibraries());
      if (id !== this.loadId) return; // host data set, or a newer load: no hours fetch
    } catch {
      if (id !== this.loadId) return;
      this._state = 'error';
      trackError(this, 'site-hours-section', 'hours-load');
      return;
    }
    let hours: HoursByCalendar | undefined;
    try {
      const ids = libraries.map((l) => l.calId).filter((n): n is number => n !== undefined);
      hours = await loadHours(ids, today, today);
    } catch {
      hours = undefined; // libraries with a calendar show "Hours unavailable"
      if (id === this.loadId) trackError(this, 'site-hours-section', 'hours-load');
    }
    if (id !== this.loadId) return;
    this.libraries = libraries;
    this.hours = hours;
    this.hoursDate = today;
    this._state = 'ready';
    const init = { bubbles: true, composed: true };
    this.dispatchEvent(
      new CustomEvent('got-library-hours', {
        ...init,
        detail: { message: 'fetched hours for libraries' },
      }),
    );
    this.dispatchEvent(
      new CustomEvent('got-libraries', { ...init, detail: { message: 'fetched libraries' } }),
    );
  }

  private get shown(): LibraryInfo[] {
    return this.filtered(this.libraries);
  }

  /** `libraries` as this element shows them (`place-type`, `limited`). */
  private filtered(libraries: LibraryInfo[]): LibraryInfo[] {
    return libraries
      .filter((l) => !this.placeType || l.placeType === this.placeType)
      .filter((l) => !this.limited || (l.priorityPlacement ?? 0) > 0);
  }

  /** A library's sanitised hours information: its own nodes (a node can be in one place only). */
  private info(lib: LibraryInfo, source: string): Node[] {
    let entry = this.infoNodes.get(lib.id);
    if (entry?.source !== source) {
      entry = { source, nodes: [...sanitizeHoursHtml(source, this.ownerDocument).childNodes] };
      this.infoNodes.set(lib.id, entry);
    }
    return entry.nodes;
  }

  private renderHours(lib: LibraryInfo) {
    const unavailable = html`Hours unavailable. <a href="/hours">See all hours</a>`;
    if (lib.calId !== undefined) {
      const text = formatDay(this.hours?.get(lib.calId)?.[this.hoursDate]);
      return text || unavailable;
    }
    if (lib.siteLink) return html`<a href=${lib.siteLink}>See site</a>`;
    if (lib.hoursInformation) return this.info(lib, lib.hoursInformation);
    return unavailable;
  }

  /** Analytics: the "See all hours" links (not the libraries' own). */
  private onClick(e: Event) {
    const a = (e.target as Element).closest('a');
    if (a?.textContent!.startsWith('See all hours'))
      trackEvent(this, ['site-hours-section', 'link-click', 'See all hours']);
  }

  private renderStatus() {
    if (this._state === 'loading') return 'Loading hours…';
    // The "See all hours and locations" link is right above.
    if (this._state === 'error' || !this.libraries.length)
      return 'Hours are unavailable right now.';
    return nothing;
  }

  render() {
    if (!this.today) return nothing;
    const level = Math.min(6, Math.max(2, Math.trunc(this.headingLevel) || 3));
    const h = unsafeStatic(`h${level}`);
    return html`
      <div
        class="home-hours-block${this._state === 'loading' ? ' is-loading' : ''}"
        @click=${this.onClick}
      >
        <div id="homehoursdate" class="home-hour-date">
          ${fullDate(this.hoursDate || this.today)}
        </div>
        <${h} class="hour-head">Today's hours</${h}>
        <dl class="dl--inline hours-locations">
          ${repeat(
            this._state === 'ready' ? this.shown : [],
            (lib) => lib.id,
            (lib) =>
              html`<dt class="location">${lib.shortTitle || lib.title}</dt>
                <dd class="hours">${this.renderHours(lib)}</dd>`,
          )}
        </dl>
        <p class="hours-see-all"><a href="/hours">See all hours and locations</a></p>
        <div class="hours-status" role="status">${this.renderStatus()}</div>
      </div>
    `;
  }
}
