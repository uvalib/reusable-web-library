// Host data: the data-backed components (hours, events, alerts) take their data from the page
// instead of fetching it, for an embedded view (an MCP App) that reaches data only through its
// host. Internal: not exported from the package entry (only the detail type is). No side
// effects on import.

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
}

/** Fire `uvalib-data-request` (bubbles, composed) from `el`. */
export function requestData(el: HTMLElement, detail: DataRequestDetail): void {
  el.dispatchEvent(new CustomEvent(DATA_REQUEST, { detail, bubbles: true, composed: true }));
}
