// cms-decap.css (Decap CMS's editor in the Library look, issue #108), from the built dist-cdn
// file. Decap itself is not a dependency: the frame holds markup copied from decap-cms 3.20's
// UI (its class names, roles and structure) under a <style> with Decap's own colours, added
// after the stylesheet's <link> as Emotion adds its styles, so the checks show the rules win
// over Decap's whatever the order. The stylesheet was also checked against Decap 3.20 itself,
// loaded from a CDN (README, Git-based CMS editors).
import { expect } from '@open-wc/testing';
import { emulateMedia, sendKeys } from '@web/test-runner-commands';
import { SHIFT_TAB, TAB } from './helpers/keys.js';

const CSS_URL = '/dist-cdn/cms-decap.css';

/** Decap 3.20's colours for the parts the stylesheet restyles (its Emotion rules, condensed). */
const DECAP_STYLES = `
  body { margin: 0; background: #eff0f4; color: #798291;
    font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; }
  button, input { font-family: inherit; }
  .css-zwje8v-LoginButton-button-button-default-default-gray-gray { background: #313d3e; color: #fff; border: 0; padding: 0 12px; height: 36px; }
  .css-12kcefs-GoBackButtonStyle { color: #798291; }
  .css-73h02d-ButtonText { color: #798291; }
  header { background: #fff; }
  .css-nofkcj-AppHeaderNavLink { color: #7b8290; text-decoration: none; }
  .css-nofkcj-AppHeaderNavLink.header-link-active { color: #3a69c7; }
  .css-uphj2n-AppHeaderButton { color: #7b8290; background: none; border: 0; }
  .css-1tzkfmd-AppHeaderTestRepoIndicator-AppHeaderLink-AppHeaderLink { color: #798291; }
  .css-p9mxf6-StyledDropdownButton-AppHeaderQuickNewButton { background: #313d3e; color: #fff; }
  .card { background: #fff; }
  .css-mt2v94-SidebarNavLink { color: #313d3e; border-left: 2px solid #fff; }
  .css-mt2v94-SidebarNavLink.sidebar-active { color: #3a69c7; background: #e8f5fe; border-left-color: #3a69c7; }
  .css-em1138-CollectionTopNewButton-button-button-default-default-gray-gray { background: #313d3e; color: #fff; }
  .css-1n1sbwr-StyledDropdownButton-grayText-grayText-ControlButton-css { color: #798291; }
  .css-6szcu5-PaginationMessage-NoEntriesMessage { color: #798291; }
  .css-z49l8m-StyledDropdownButton { background: #798291; color: #fff; }
  .css-1xo9c7k-WorkflowTopDescription-cardTopDescription-cardTopDescription { color: #798291; }
  .css-1m7r8j3-ColumnCount { color: #798291; }
  .toolbar { background: #dfdfe3; }
  .css-m03oj2-ToolbarToggleLabel-ToolbarToggleLabel-ToolbarToggleLabel { color: #3a69c7; font-weight: 600; }
  .css-1h7e0xc-ToolbarToggleLabel { color: #798291; }
  .css-statusb-DropdownButton-noOverflow-StatusButton { background: #ddf5f9; color: #17a2b8; }
  .css-publsh-DropdownButton-noOverflow-PublishButton { background: #17a2b8; color: #fff; }
  .Toastify__toast--success { color: var(--toastify-text-color-success, #fff); background: var(--toastify-color-success, #07bc0c);
    font-family: var(--toastify-font-family, sans-serif); }
  .Toastify__toast--error { color: var(--toastify-text-color-error, #fff); background: var(--toastify-color-error, #e74c3c); }
  .Toastify__toast--warning { color: var(--toastify-text-color-warning, #fff); background: var(--toastify-color-warning, #f1c40f); }
  .Toastify__toast--info { color: var(--toastify-text-color-info, #fff); background: var(--toastify-color-info, #3498db); }
`;

/** Decap 3.20's markup, trimmed: the sign-in page, the header, a collection, workflow and editor parts. */
const DECAP_MARKUP = `<div id="nc-root">
  <div class="Toastify">
    <div class="Toastify__toast Toastify__toast--success" id="toast-success" role="alert">Entry saved</div>
    <div class="Toastify__toast Toastify__toast--error" id="toast-error" role="alert">Failed to persist entry</div>
    <div class="Toastify__toast Toastify__toast--warning" id="toast-warning" role="alert">Warning</div>
    <div class="Toastify__toast Toastify__toast--info" id="toast-info" role="alert">Info</div>
  </div>
  <section class="css-no93ty-StyledAuthenticationPage">
    <img src="" alt="Logo" width="1" height="1" />
    <button class="css-zwje8v-LoginButton-button-button-default-default-gray-gray" id="login">Login with GitHub</button>
    <a href="#site" class="css-12kcefs-GoBackButtonStyle" id="back"><p class="css-73h02d-ButtonText" id="back-text">Go back to site</p></a>
  </section>
  <header class="css-mxshdh-AppHeader-css"><nav><ul>
    <li><a class="css-nofkcj-AppHeaderNavLink header-link-active" href="#/" aria-current="page" id="nav-current">Contents</a></li>
    <li><a class="css-nofkcj-AppHeaderNavLink" href="#/workflow" id="nav-other">Workflow</a></li>
    <li><button class="css-uphj2n-AppHeaderButton" id="nav-media">Media</button></li>
  </ul></nav>
  <span role="button" tabindex="0" class="css-p9mxf6-StyledDropdownButton-AppHeaderQuickNewButton" id="quick">Quick add</span>
  <a class="css-1tzkfmd-AppHeaderTestRepoIndicator-AppHeaderLink-AppHeaderLink" href="#site" id="site-link">Test Backend</a>
  </header>
  <main>
    <aside class="card"><h2>Collections</h2><ul><li>
      <a aria-current="page" class="css-mt2v94-SidebarNavLink sidebar-active" href="#/collections/posts" id="sidebar-current">Posts</a>
    </li></ul></aside>
    <div class="card"><h1>Posts</h1>
      <a class="css-em1138-CollectionTopNewButton-button-button-default-default-gray-gray" href="#/new" id="new">+ Posts</a>
    </div>
    <span role="button" tabindex="0" class="css-1n1sbwr-StyledDropdownButton-grayText-grayText-ControlButton-css" id="sort">Sort by</span>
    <div class="css-6szcu5-PaginationMessage-NoEntriesMessage" id="no-entries">No Entries</div>
    <div class="card css-30k2r2-WorkflowTop-card"><div class="css-15himqw-WorkflowTopRow"><h1>Editorial Workflow</h1>
      <span role="button" tabindex="0" class="css-z49l8m-StyledDropdownButton" id="workflow-new">New Post</span></div>
      <p class="css-1xo9c7k-WorkflowTopDescription-cardTopDescription-cardTopDescription" id="workflow-desc">0 entries waiting for review.</p>
    </div>
    <div class="css-1m7r8j3-ColumnCount" id="count">0 entries</div>
    <div class="toolbar">
      <span class="css-m03oj2-ToolbarToggleLabel-ToolbarToggleLabel-ToolbarToggleLabel" id="toggle-on">Rich Text</span>
      <span class="css-1h7e0xc-ToolbarToggleLabel" id="toggle-off">Markdown</span>
    </div>
    <div class="card">
      <span role="button" tabindex="0" class="css-statusb-DropdownButton-noOverflow-StatusButton" id="status">Status: Draft</span>
      <span role="button" tabindex="0" class="css-publsh-DropdownButton-noOverflow-PublishButton" id="publish">Publish</span>
    </div>
  </main>
</div>
<button id="outside">Outside the editor</button>`;

async function frame(): Promise<HTMLIFrameElement> {
  const iframe = document.createElement('iframe');
  iframe.style.cssText = 'width: 900px; height: 900px; border: 0';
  iframe.srcdoc = `<!doctype html><html lang="en"><head><title>Decap</title>
    <link rel="stylesheet" href="${location.origin}${CSS_URL}" />
    <style>${DECAP_STYLES}</style></head><body>${DECAP_MARKUP}</body></html>`;
  document.body.append(iframe);
  await new Promise((r) => iframe.addEventListener('load', r, { once: true }));
  iframe.contentDocument!.addEventListener('click', (e) => e.preventDefault(), true);
  return iframe;
}

const channels = (c: string) => c.match(/[\d.]+/g)!.map(Number);
const lum = (c: string) => {
  const [r, g, b] = channels(c)
    .slice(0, 3)
    .map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
};

/** Every rule in a sheet, nested ones (in @media) included. */
function allRules(rules: CSSRuleList): CSSRule[] {
  return [...rules].flatMap((r) =>
    'cssRules' in r && (r as CSSGroupingRule).cssRules
      ? [r, ...allRules((r as CSSGroupingRule).cssRules)]
      : [r],
  );
}

describe('cms-decap.css', function () {
  this.timeout(8000);
  let iframe: HTMLIFrameElement;
  let doc: Document;
  let win: Window;
  const $ = (id: string) => doc.getElementById(id)!;
  const cs = (id: string) => win.getComputedStyle($(id));
  /** The colour behind an element: its own background or the nearest ancestor's. */
  const behind = (id: string) => {
    for (let n: Element | null = $(id); n; n = n.parentElement) {
      const bg = win.getComputedStyle(n).backgroundColor;
      if (bg !== 'rgba(0, 0, 0, 0)') return bg;
    }
    return 'rgb(255, 255, 255)';
  };

  beforeEach(async () => {
    iframe = await frame();
    doc = iframe.contentDocument!;
    win = iframe.contentWindow!;
  });
  afterEach(async () => {
    iframe.remove();
    await emulateMedia({ forcedColors: 'none' });
  });

  it('parses with no rule dropped, and every rule is scoped to #nc-root', async () => {
    const text = await (await fetch(CSS_URL)).text();
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(text);
    const rules = allRules(sheet.cssRules);
    const blocks = text.replace(/\/\*[\s\S]*?\*\//g, '').split('{').length - 1;
    expect(rules.length).to.equal(blocks);
    const style = rules.filter((r): r is CSSStyleRule => r instanceof CSSStyleRule);
    expect(style.length).to.be.greaterThan(8);
    for (const r of style) expect(r.selectorText, r.selectorText).to.match(/^#nc-root\b/);
    // Only the font fallback's @font-face besides: no other global rule.
    for (const r of rules.filter((r) => !(r instanceof CSSStyleRule)))
      expect(r.constructor.name).to.be.oneOf(['CSSFontFaceRule', 'CSSMediaRule']);
  });

  it("uses the Library's type in the editor, and leaves the page outside it alone", () => {
    expect(cs('login').fontFamily).to.match(/^franklin-gothic-urw, "?UVA Franklin Fallback"?,/);
    expect(win.getComputedStyle($('nc-root')).fontFamily).to.match(/^franklin-gothic-urw/);
    expect(cs('outside').fontFamily).to.not.match(/franklin/);
  });

  it('main actions are Library navy with white text (AAA), Decap’s colours overridden', () => {
    for (const id of ['login', 'quick', 'new', 'workflow-new', 'publish']) {
      expect(cs(id).backgroundColor, id).to.equal('rgb(35, 45, 75)');
      expect(contrast(cs(id).color, cs(id).backgroundColor), id).to.be.at.least(7);
    }
  });

  it('text reaches AA (4.5:1) where Decap’s grey and teal do not', () => {
    const ids = [
      'back-text',
      'nav-other',
      'nav-media',
      'site-link',
      'sort',
      'no-entries',
      'workflow-desc',
      'count',
      'toggle-on',
      'toggle-off',
      'status',
      'nav-current',
      'sidebar-current',
    ];
    for (const id of ids) expect(contrast(cs(id).color, behind(id)), id).to.be.at.least(4.5);
    // Grey text is the Library's muted colour: 5.6:1 or more on every Decap surface (the toolbar's #dfdfe3 the lowest).
    for (const id of ['back-text', 'sort', 'count', 'toggle-off'])
      expect(contrast(cs(id).color, behind(id)), id).to.be.at.least(5.6);
  });

  it('current links are marked by more than colour: an orange underline, an orange edge', () => {
    const current = cs('nav-current');
    expect(current.textDecorationLine).to.equal('underline');
    expect(current.textDecorationColor).to.equal('rgb(229, 114, 0)');
    expect(cs('nav-other').textDecorationLine).to.equal('none');
    expect(cs('sidebar-current').borderLeftColor).to.equal('rgb(229, 114, 0)');
    expect(cs('toggle-on').fontWeight).to.equal('600');
    expect(cs('toggle-on').color).to.equal('rgb(35, 45, 75)');
    expect(cs('toggle-off').color).to.equal('rgb(75, 85, 99)');
  });

  it('notifications are the Library’s dark alert colours under white text (AAA)', () => {
    for (const id of ['toast-success', 'toast-error', 'toast-warning', 'toast-info']) {
      const s = cs(id);
      expect(s.color, id).to.equal('rgb(255, 255, 255)');
      expect(contrast(s.color, s.backgroundColor), id).to.be.at.least(7);
    }
    expect(cs('toast-success').fontFamily).to.match(/^franklin-gothic-urw/);
  });

  it('focus shows the Library orange ring around a navy one, visible on every Decap surface', async () => {
    for (const id of ['login', 'nav-other', 'sort']) {
      $(id).focus();
      await sendKeys({ press: TAB });
      await sendKeys({ press: SHIFT_TAB });
      const el = doc.activeElement as HTMLElement;
      expect(el.matches(':focus-visible'), id).to.equal(true);
      const s = win.getComputedStyle(el);
      expect([s.outlineStyle, s.outlineWidth, s.outlineOffset, s.outlineColor], id).to.deep.equal([
        'solid',
        '3px',
        '2px',
        'rgb(229, 114, 0)',
      ]);
      expect(s.boxShadow, id).to.equal('rgb(35, 45, 75) 0px 0px 0px 2px');
    }
    // The orange ring on the navy one, and the navy one on Decap's grey page and white cards.
    expect(contrast('rgb(229, 114, 0)', 'rgb(35, 45, 75)')).to.be.at.least(3);
    for (const page of ['rgb(239, 240, 244)', 'rgb(255, 255, 255)', 'rgb(223, 223, 227)'])
      expect(contrast('rgb(35, 45, 75)', page)).to.be.at.least(3);
  });

  it('forced colors: the focus ring takes the system highlight', async () => {
    await emulateMedia({ forcedColors: 'active' });
    $('login').focus();
    await sendKeys({ press: TAB });
    await sendKeys({ press: SHIFT_TAB });
    const s = win.getComputedStyle(doc.activeElement!);
    expect(s.outlineStyle).to.equal('solid');
    expect(s.outlineColor).to.not.equal('rgb(229, 114, 0)');
  });
});
