import { css } from 'lit';

// The no-JavaScript form of <uvalib-tag-list> (issue #109), in base.css only (composed into
// `controls`): for frames where the components cannot run (a CMS editor's preview pane,
// server-rendered markup before scripts load). The look is the element's own (keep the two in
// step, test/tag-classes.test.ts compares them): `.uvalib-tag-list` is a `<ul role="list">`
// that wraps with 0.5rem gaps and no bullets; each `.uvalib-tag` is at least 2rem (34px) tall
// and wide (WCAG 2.5.8 with room to spare, as the element). A link (`a.uvalib-tag[href]`) is an
// outlined pill in the link colour; anything else (a `span`) is the filled chip, so a link
// never looks like a label. The link reads the dark-mode role tokens as the element does; the
// chip keeps its palette colours in both schemes (6.1:1), as the element does.
//
// `<uvalib-tag-list>` upgrades the same markup: a `ul.uvalib-tag-list` child is read as its
// items (UvalibTagList.read()).
export const tag = css`
  .uvalib-tag-list {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .uvalib-tag-list > li {
    display: flex;
    max-width: 100%;
    min-width: 0;
    margin: 0;
    padding: 0;
  }
  .uvalib-tag {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    max-width: 100%;
    min-height: 2rem;
    min-width: 2rem;
    padding: 0.15rem 0.7rem;
    border: 1px solid transparent;
    border-radius: 999px;
    font-size: 0.875rem;
    line-height: 1.4;
    overflow-wrap: anywhere;
  }
  .uvalib-tag:not(a[href]) {
    background: var(--uva-blue-alt-300, #bfe7f7);
    color: var(--uva-blue-alt-dark, #005679);
  }
  a.uvalib-tag[href],
  a.uvalib-tag[href]:visited {
    border-color: var(--uva-color-control-border, var(--uva-grey, #808080));
    color: var(--uva-color-link, var(--uva-brand-blue, #232d4b));
    text-decoration: none;
  }
  a.uvalib-tag[href]:hover {
    border-color: currentColor;
    text-decoration: underline;
  }
  a.uvalib-tag[href]:focus-visible {
    outline: 3px solid var(--uva-color-focus, var(--uva-brand-orange, #e57200));
    outline-offset: 2px;
  }
  @media (forced-colors: active) {
    .uvalib-tag:not(a[href]) {
      border-color: CanvasText;
    }
    a.uvalib-tag[href],
    a.uvalib-tag[href]:visited {
      border-color: LinkText;
      color: LinkText;
    }
  }
`;
