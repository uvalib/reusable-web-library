import { unsafeCSS } from 'lit';

// The selection bar (issue #69): “N selected” and a Clear button above a list of choosable
// results. base.css has it as `.uvalib-selection-bar` for the results rows (the app keeps the
// count and handles Clear), and `<uvalib-card-grid selectable>` draws the same look itself.
// The count is a polite status (role="status" on an element that is always there), so a
// change is read without moving focus. The bar wraps: the count and the button each take
// their own line when the bar is narrow, and nothing in it is a fixed width.
export const selectionBarRules = (bar: string) => `
  ${bar} {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem 1rem;
    box-sizing: border-box;
    min-block-size: 44px;
    margin-block: 0 1rem;
    padding: 0.25rem 0.25rem 0.25rem 0.75rem;
    border: 1px solid var(--uva-color-track, var(--uva-grey-100, #dadada));
    border-radius: 0.3rem;
    background: var(--uva-color-surface-raised, #ffffff);
    color: var(--uva-color-text, var(--uva-grey-darkest, #2b2b2b));
    line-height: 1.5;
  }
  ${bar} > * {
    margin: 0;
    min-inline-size: 0;
  }
  ${bar}__count {
    font-weight: 600;
    overflow-wrap: anywhere;
  }
`;

export const selectionBar = unsafeCSS(selectionBarRules('.uvalib-selection-bar'));
