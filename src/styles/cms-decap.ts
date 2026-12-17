import { css, unsafeCSS } from 'lit';

// cms-decap.css (issue #108): the Library's type, focus ring and colours for Decap CMS's editor
// (the `admin/` app staff use to edit a static site), linked in `admin/index.html` after
// Decap's script. Its own import, like slides.css: not in base.css, not for site pages.
//
// Decap draws its UI with Emotion: class names are `css-<hash>-<ComponentName>`, the hash
// changes with every style change, and nothing about them is documented. It has no CSS custom
// properties of its own. So the rules are in two parts:
//
// 1. Robust: hooks Decap or its libraries keep and document, or that are plain HTML. The
//    root's id (`#nc-root`, which Decap's modal code depends on), elements and ARIA
//    (`:focus-visible`, `header nav`, `aria-current="page"`), and react-toastify's documented
//    `--toastify-*` properties for Decap's notifications.
// 2. Best effort: Decap's component names, the last part of its class names
//    (`[class*='-LoginButton']`), read from decap-cms 3.20. They are not an API; when a
//    release renames a component, its rule stops matching and that part keeps Decap's own
//    look. Nothing breaks, but check the editor after upgrading Decap.
//
// Decap has no dark mode, so the rules read palette tokens (or their values), never the
// light-dark() role tokens. Every rule starts with `#nc-root`: Emotion adds its styles after
// this sheet, and an id outranks its one-class selectors whatever the order.
//
// Accessibility (WCAG 2.2 AA): the focus ring is the Library orange around a navy ring, so it
// shows on Decap's white cards, its grey page (#eff0f4, where orange alone is 2.7:1) and its
// dark buttons; the current header link is underlined in orange as well as coloured, not
// colour alone; Decap's grey text (#798291, 2.9 to 3.9:1) is darkened to 5.6:1 or more; the
// notifications are the Library's dark alert colours under white text (9:1 or more).

/**
 * Decap's grey text, darkened: the Library's muted text colour (7.6:1 on white, 6.6:1 on the
 * grey page, 5.6:1 on the editor's toolbar).
 */
const MUTED = unsafeCSS('#4b5563');

/** A selector list from Decap's component names (the end of its class names) and selectors under them. */
const names = (list: string[]) => unsafeCSS(list.join(', '));

/**
 * The main action of each screen, navy with white text (13.6:1): sign in, a new entry (the
 * collection's button, Quick add and the workflow's New), and Publish. Decap's are a dark
 * slate (#313d3e) and, for Publish, white on teal (2.9:1).
 */
const PRIMARY = names([
  "[class*='-LoginButton']",
  "[class*='-CollectionTopNewButton']",
  "[class*='-AppHeaderQuickNewButton']",
  "[class*='-WorkflowTopRow'] [role='button']",
  "[class*='-PublishButton']",
]);

/**
 * Decap's grey text (#798291): the site and test-backend links, Sort by and the view controls,
 * the workflow's description and counts, "No Entries", the sign-in page's "Go back to site"
 * and the editor's Rich Text / Markdown labels.
 */
const GREY = names([
  "[class*='-AppHeaderLink']",
  "[class*='-grayText']",
  "[class*='-cardTopDescription']",
  "[class*='-ColumnCount']",
  "[class*='-PaginationMessage']",
  "[class*='-GoBackButtonStyle'] [class*='-ButtonText']",
  "[class*='-ToolbarToggleLabel']",
]);

export const cmsDecap = css`
  /* 1. Robust */
  /* Decap renders react-toastify's container inside #nc-root, in its colored theme, whose
     toasts read these documented properties. */
  #nc-root {
    --toastify-font-family: var(
      --uva-font-family,
      franklin-gothic-urw,
      'UVA Franklin Fallback',
      Arial,
      Helvetica,
      sans-serif
    );
    --toastify-color-info: #0d3247;
    --toastify-color-success: #173d1c;
    --toastify-color-warning: #3d3510;
    --toastify-color-error: #4a1622;
    --toastify-text-color-info: #ffffff;
    --toastify-text-color-success: #ffffff;
    --toastify-text-color-warning: #ffffff;
    --toastify-text-color-error: #ffffff;
    font-family: var(--toastify-font-family);
  }
  #nc-root :where(button, input, select, textarea) {
    font-family: inherit;
  }
  #nc-root :focus-visible {
    outline: 3px solid var(--uva-brand-orange, #e57200);
    outline-offset: 2px;
    box-shadow: 0 0 0 2px var(--uva-brand-blue, #232d4b);
  }
  #nc-root header nav :is(a, button) {
    color: ${MUTED};
  }
  #nc-root header nav a[aria-current='page'] {
    color: var(--uva-brand-blue, #232d4b);
    text-decoration: underline 3px var(--uva-brand-orange, #e57200);
    text-underline-offset: 0.4em;
  }
  #nc-root aside a[aria-current='page'] {
    border-inline-start-color: var(--uva-brand-orange, #e57200);
    color: var(--uva-brand-blue, #232d4b);
  }
  #nc-root a[aria-current='page'] svg {
    color: inherit;
  }
  @media (forced-colors: active) {
    #nc-root :focus-visible {
      outline-color: Highlight;
    }
  }

  /* 2. Best effort (Decap 3.20's component names) */
  #nc-root :is(${PRIMARY}) {
    background-color: var(--uva-brand-blue, #232d4b);
    color: #ffffff;
  }
  #nc-root :is(${PRIMARY}):hover:not(:disabled) {
    background-color: var(--uva-blue-alt-B, #141e3c);
    color: #ffffff;
  }
  #nc-root :is(${GREY}) {
    color: ${MUTED};
  }
  /* The editor's status (Draft, In review, Ready): Decap's pale teal, with darker text (7:1). */
  #nc-root [class*='-StatusButton'] {
    color: var(--uva-blue-alt-dark, #005679);
  }
  /* The editor's Rich Text / Markdown switch: the side that is on is bold (Decap's) and navy.
     Two attributes, to outrank the grey list above (an :is() is as specific as its most
     specific selector, there a descendant pair). */
  #nc-root [class*='-ToolbarToggleLabel'][class*='-ToolbarToggleLabel-ToolbarToggleLabel'] {
    color: var(--uva-brand-blue, #232d4b);
  }
`;
