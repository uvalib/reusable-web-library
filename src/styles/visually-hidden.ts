import { css } from 'lit';

// Text for screen readers only (issue #48; base.css only, composed into `controls`): a hidden
// heading over an image slide or a card group, the rest of a short link's name ("PDF<span>
// of the March minutes</span>"), a table caption, an empty `role="status"` region. The usual
// clip rule: one pixel, clipped, taken out of the flow; `white-space: nowrap` keeps screen
// readers from reading it word by word. The components' shadow roots keep their own
// `.visually-hidden` (src/styles/accessible.ts); this is the page's class. It sets no
// `display`, so the `hidden` attribute still hides it entirely. There is no focusable
// variant: the library's skip link is <site-page>'s own, and a control should never be
// hidden from sight while it can take focus.
export const visuallyHidden = css`
  .uvalib-visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: -1px;
    padding: 0;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
    border: 0;
  }
`;
