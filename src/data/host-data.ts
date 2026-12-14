// Host data: the data-backed components (hours, events, alerts) take their data from the page
// instead of fetching it, for an embedded view (an MCP App) that reaches data only through its
// host. Internal: not exported from the package entry (only the detail and answer types are). No
// side effects on import.

/** The event an element fires when it needs host data it was not given. */
export const DATA_REQUEST = 'uvalib-data-request';

/**
 * `detail` of `uvalib-data-request`. `retry`: the visitor pressed Retry in the error state.
 * `range`: the element shows dates the data does not cover (the next week of
 * `<library-weekly-hours>`, a new day in `<site-hours-section>`); `from` and `to` are
 * `YYYY-MM-DD` dates in America/New_York, inclusive.
 */
export interface DataRequestDetail {
  reason: 'retry' | 'range';
  from?: string;
  to?: string;
  /** `<library-weekly-hours>`: its `library-slug`. */
  library?: string;
  /**
   * This request's id (issue #89), unique in the page: answer it with `el.supply(request, answer)`,
   * which applies the answer only while the element still wants it (`el.isCurrent(request)`).
   * Read-only and not enumerable, so an App that passes the detail on as a tool's arguments
   * sends the same arguments as before (a spread, `JSON.stringify` or `postMessage` leaves it out).
   */
  readonly request: number;
}

/**
 * An answer to a data request, for `supply()`: `{ data }` (the element's new `data`; `error`
 * is cleared) or `{ error }` (any value but `undefined`, `null` or `false`: the error state).
 */
export type DataAnswer<T> = { data: T; error?: undefined } | { error: unknown; data?: undefined };

/** Ids for every element's requests: one counter for the page. */
let lastId = 0;

/**
 * The request an element still wants answered (issue #89). `key` names what it asked for (the
 * library and week, the day); the element passes the key it shows now to `isCurrent`, so a
 * request stops being current the moment the visitor moves on, before the element re-renders.
 */
export class DataRequests {
  private pending?: { id: number; key: string; basis: unknown };

  /**
   * A new request for `key`: the detail to fire. Any older one is no longer current. `basis`
   * (optional) is what the request is about, compared by identity in `isCurrent`.
   */
  next(
    detail: Omit<DataRequestDetail, 'request'>,
    key: string,
    basis?: unknown,
  ): DataRequestDetail {
    const request = ++lastId;
    this.pending = { id: request, key, basis };
    return Object.defineProperty({ ...detail }, 'request', {
      value: request,
      enumerable: false,
    }) as DataRequestDetail;
  }

  /** Whether `request` (the id, or the detail) is the one still wanted while showing `key`. */
  isCurrent(request: unknown, key: string, basis?: unknown): boolean {
    const id =
      typeof request === 'object' && request !== null
        ? (request as { request?: unknown }).request
        : request;
    const p = this.pending;
    return !!p && p.id === id && p.key === key && p.basis === basis;
  }

  /** Nothing is wanted any more (the request was answered, or what it asked for is shown). */
  settle(): void {
    this.pending = undefined;
  }
}

/**
 * Read a `supply()` answer: `'error'` for the error state, else the data. A malformed answer
 * throws (`data: undefined` would turn host data off, and the element would fetch).
 */
export function readAnswer<T>(answer: DataAnswer<T>): { error: true } | { error: false; data: T } {
  if (answer && typeof answer === 'object') {
    const { error } = answer as { error?: unknown };
    if (error !== undefined && error !== null && error !== false) return { error: true };
    if ('data' in answer && answer.data !== undefined) return { error: false, data: answer.data };
  }
  throw new TypeError('supply(request, answer): answer is { data } or { error }');
}

/** Fire `uvalib-data-request` (bubbles, composed) from `el`. */
export function requestData(el: HTMLElement, detail: DataRequestDetail): void {
  el.dispatchEvent(new CustomEvent(DATA_REQUEST, { detail, bubbles: true, composed: true }));
}
