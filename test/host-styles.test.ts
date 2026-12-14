// Issue #75, as decided: Apps keep the UVA look by default; applyHostStyles(styles) opts in to
// the host's neutral surface, text and border colours, keeping UVA's accents and font, and only
// where every pair meets WCAG AA in each scheme (else UVA's colour stays, with a warning).
import { expect, fixture } from '@open-wc/testing';
import '../src/components/uvalib-card/uvalib-card.js';
import '../src/components/uvalib-chip-group/uvalib-chip-group.js';
import { applyHostStyles, setColorScheme } from '../src/base.js';
import * as root from '../src/index.js';
import { expectNoAxeViolations } from './helpers/axe.js';
import { base } from '../src/styles/base.js';
import { controls } from '../src/styles/controls.js';

const html = document.documentElement;
const tokenOf = (name: string) => html.style.getPropertyValue(`--uva-color-${name}`);
/** The colour `value` resolves to on a probe in `scheme`. */
function resolved(value: string, scheme: 'light' | 'dark'): string {
  const probe = document.createElement('span');
  probe.style.colorScheme = scheme;
  probe.style.color = value;
  document.body.append(probe);
  const c = getComputedStyle(probe).color;
  probe.remove();
  return c;
}
const tokenIn = (name: string, scheme: 'light' | 'dark') =>
  resolved(`var(--uva-color-${name})`, scheme);

let warnings: string[] = [];
const realWarn = console.warn;

beforeEach(() => {
  warnings = [];
  console.warn = (...args: unknown[]) => void warnings.push(args.join(' '));
});
afterEach(() => {
  console.warn = realWarn;
  applyHostStyles(null);
  html.removeAttribute('data-uva-color-scheme');
});

/** A ChatGPT-like set: light-dark() pairs, a faint rgba border. */
const CHAT = {
  '--color-background-primary': 'light-dark(#ffffff, #212121)',
  '--color-background-secondary': 'light-dark(#f9f9f9, #303030)',
  '--color-text-primary': 'light-dark(#0d0d0d, #ffffff)',
  '--color-text-secondary': 'light-dark(#5d5d5d, #afafaf)',
  '--color-border-primary': 'light-dark(rgba(13, 13, 13, 0.15), rgba(255, 255, 255, 0.15))',
  '--color-border-secondary': 'light-dark(rgba(13, 13, 13, 0.1), rgba(255, 255, 255, 0.1))',
  '--color-text-info': 'light-dark(#0285ff, #48aaff)',
  '--color-ring-primary': 'light-dark(#0285ff, #48aaff)',
  '--font-sans': 'ui-sans-serif, system-ui',
};

describe('applyHostStyles', () => {
  it('is exported from base.js and the root; nothing changes without it', () => {
    expect(root.applyHostStyles).to.equal(applyHostStyles);
    expect(html.getAttribute('style')).to.equal(null);
  });

  it("maps the host's neutral colours in each scheme, keeps UVA's accents and font", () => {
    const { applied, skipped } = applyHostStyles({ variables: CHAT });
    expect(applied).to.include.members([
      '--uva-color-surface',
      '--uva-color-surface-raised',
      '--uva-color-text',
      '--uva-color-input-text',
      '--uva-color-text-muted',
      '--uva-color-border',
      '--uva-color-table-border',
    ]);
    expect(tokenIn('surface', 'dark')).to.equal('rgb(33, 33, 33)');
    expect(tokenIn('surface-raised', 'light')).to.equal('rgb(249, 249, 249)');
    expect(tokenIn('text', 'dark')).to.equal('rgb(255, 255, 255)');
    expect(tokenIn('text-muted', 'light')).to.equal('rgb(93, 93, 93)');
    // The faint control border is under 3:1: UVA's stays, with one warning.
    expect(applied).not.to.include('--uva-color-control-border');
    expect(skipped.some((s) => s.startsWith('--uva-color-control-border (light)'))).to.equal(true);
    expect(skipped.some((s) => s.startsWith('--uva-color-control-border (dark)'))).to.equal(true);
    expect(warnings).to.have.length(1);
    expect(warnings[0]).to.contain('--uva-color-control-border');
    // Links, accents, buttons and the font are never mapped. The focus ring keeps UVA's orange,
    // but the darker one (#b35900): the brand orange is 2.99:1 on the host's #f9f9f9.
    for (const t of ['link', 'utility-link', 'accent-bg', 'button-bg'])
      expect(tokenOf(t)).to.equal('');
    expect(tokenIn('focus', 'light')).to.equal('rgb(179, 89, 0)');
    expect(tokenIn('focus', 'dark')).to.equal('rgb(255, 179, 112)');
    expect(html.style.getPropertyValue('--font-sans')).to.equal('');
    expect(html.style.fontFamily).to.equal('');
  });

  it("a cream host surface: the outline buttons' blue takes UVA's darker blue (issue #85)", () => {
    // #007bac is 4.31:1 on #f5f4ef, under 4.5:1 for the secondary button's label.
    const { applied } = applyHostStyles({
      '--color-background-primary': 'light-dark(#ffffff, #1f1f1e)',
      '--color-background-secondary': 'light-dark(#f5f4ef, #262624)',
    });
    expect(tokenIn('surface-raised', 'light')).to.equal('rgb(245, 244, 239)');
    expect(applied).to.include.members(['--uva-color-button-bg', '--uva-color-button-hover-bg']);
    expect(tokenIn('button-bg', 'light')).to.equal('rgb(0, 86, 121)');
    expect(tokenIn('button-hover-bg', 'light')).to.equal('rgb(20, 30, 60)');
    expect(tokenOf('accent-bg')).to.equal('');
  });

  it('the body follows the scheme setColorScheme picks', () => {
    applyHostStyles({ variables: CHAT });
    setColorScheme('dark');
    const body = getComputedStyle(document.body);
    document.body.style.background = 'var(--uva-color-surface)';
    try {
      expect(body.backgroundColor).to.equal('rgb(33, 33, 33)');
      setColorScheme('light');
      expect(body.backgroundColor).to.equal('rgb(255, 255, 255)');
    } finally {
      document.body.style.removeProperty('background');
    }
  });

  it('text under 4.5:1 keeps UVA text; the surface still applies', () => {
    const { applied, skipped } = applyHostStyles({
      '--color-background-primary': '#ffffff',
      '--color-text-primary': '#999999',
    });
    expect(applied).to.deep.equal([]);
    expect(skipped[0]).to.match(/^--uva-color-text \(light\): the host's colour is 2\.84:1/);
  });

  it("a surface on which UVA's kept link would fail is not used", () => {
    // UVA's light link is navy (#232d4b): a navy host surface would hide it.
    const { applied, skipped } = applyHostStyles({
      '--color-background-primary': 'light-dark(#1f2a44, #1f2a44)',
      '--color-text-primary': 'light-dark(#ffffff, #ffffff)',
    });
    expect(skipped.some((s) => s.startsWith('--uva-color-surface (light)'))).to.equal(true);
    expect(tokenIn('surface', 'light')).to.equal('rgb(255, 255, 255)');
    // In dark every pair passes, so the dark halves are the host's.
    expect(applied).to.include.members(['--uva-color-surface', '--uva-color-text']);
    expect(tokenIn('surface', 'dark')).to.equal('rgb(31, 42, 68)');
    expect(tokenIn('text', 'dark')).to.equal('rgb(255, 255, 255)');
  });

  it("host text that failed only on a surface given up is used on UVA's surface", () => {
    // #3a3a3a would hide UVA's navy link in light, so light keeps UVA's white surface, on
    // which the host's #111111 text passes.
    const { applied } = applyHostStyles({
      '--color-background-primary': '#3a3a3a',
      '--color-text-primary': '#111111',
    });
    expect(applied).to.include('--uva-color-text');
    expect(tokenIn('surface', 'light')).to.equal('rgb(255, 255, 255)');
    expect(tokenIn('text', 'light')).to.equal('rgb(17, 17, 17)');
  });

  it('no argument: reads the variables the SDK already put on <html>', () => {
    // What ext-apps' applyHostStyleVariables(ctx.styles.variables) does.
    for (const [k, v] of Object.entries(CHAT)) html.style.setProperty(k, v);
    try {
      const { applied } = applyHostStyles();
      expect(applied).to.include('--uva-color-surface');
      expect(tokenIn('surface', 'dark')).to.equal('rgb(33, 33, 33)');
    } finally {
      for (const k of Object.keys(CHAT)) html.style.removeProperty(k);
    }
  });

  it('a see-through surface is not used', () => {
    const { applied, skipped } = applyHostStyles({
      '--color-background-primary': 'rgba(0, 0, 0, 0.05)',
    });
    expect(applied).to.deep.equal([]);
    expect(skipped).to.include('--color-background-primary (light): not opaque');
  });

  it('a cream surface: the focus ring and current marker take UVA’s darker orange', () => {
    const { applied } = applyHostStyles({
      '--color-background-primary': 'light-dark(#faf9f5, #262624)',
    });
    expect(applied).to.include.members([
      '--uva-color-surface',
      '--uva-color-focus',
      '--uva-color-current',
    ]);
    expect(tokenIn('surface', 'light')).to.equal('rgb(250, 249, 245)');
    expect(tokenIn('focus', 'light')).to.equal('rgb(179, 89, 0)');
    // Dark keeps UVA's own light orange.
    expect(tokenIn('focus', 'dark')).to.equal('rgb(255, 179, 112)');
  });

  it('oklch, color-mix and var() of the host’s other variables; junk is skipped', () => {
    const { applied, skipped } = applyHostStyles({
      variables: {
        '--gray-0': '#fefefe',
        '--color-background-primary': 'var(--gray-0)',
        '--color-text-primary': 'oklch(0.2 0 0)',
        '--color-text-secondary': 'color-mix(in srgb, #000 70%, #fff)',
        '--color-border-primary': 'banana',
      },
    });
    expect(applied).to.include.members([
      '--uva-color-surface',
      '--uva-color-text',
      '--uva-color-text-muted',
    ]);
    expect(tokenIn('surface', 'light')).to.equal('rgb(254, 254, 254)');
    expect(skipped).to.include('--color-border-primary (light): not a colour');
  });

  it('a second call replaces the first; null goes back to the UVA look; warnings not repeated', () => {
    applyHostStyles({ variables: CHAT });
    applyHostStyles({ variables: CHAT });
    expect(warnings).to.have.length(1);
    applyHostStyles({ variables: { '--color-text-primary': '#111111' } });
    expect(tokenOf('surface')).to.equal('');
    expect(tokenOf('text')).not.to.equal('');
    applyHostStyles(null);
    expect(html.getAttribute('style')).to.equal(null);
    applyHostStyles({ variables: undefined });
    expect(html.getAttribute('style')).to.equal(null);
  });

  it('keeps other inline styles on the root', () => {
    html.style.setProperty('--app-own', '1');
    try {
      applyHostStyles({ variables: CHAT });
      applyHostStyles(null);
      expect(html.style.getPropertyValue('--app-own')).to.equal('1');
    } finally {
      html.style.removeProperty('--app-own');
      if (!html.getAttribute('style')) html.removeAttribute('style');
    }
  });

  for (const scheme of ['light', 'dark'] as const) {
    it(`a card on the host's colours passes axe (${scheme})`, async () => {
      applyHostStyles({ variables: CHAT });
      setColorScheme(scheme);
      document.body.style.background = 'var(--uva-color-surface)';
      document.body.style.color = 'var(--uva-color-text)';
      try {
        const el = await fixture(
          `<uvalib-card href="https://www.library.virginia.edu/libraries/clemons"
            ><span slot="heading">Clemons Library</span><p>Open until 2am</p></uvalib-card
          >`,
        );
        await expectNoAxeViolations(el);
      } finally {
        document.body.style.removeProperty('background');
        document.body.style.removeProperty('color');
      }
    });
  }
});

// Issue #80, as decided: an App may paint no background (the connector directory's
// `html, body { background: transparent }`), opting in with <html data-uva-transparent>;
// applyHostStyles keeps it transparent in each scheme only where UVA's colours on it meet WCAG
// AA on the host's backgrounds, else the opaque surface, with one warning.
describe('applyHostStyles with data-uva-transparent', () => {
  const page = () => html.style.getPropertyValue('--uvalib-page-background');
  /** <html>'s painted background in `scheme`, with base.css. */
  const painted = (scheme: 'light' | 'dark') => {
    setColorScheme(scheme);
    return getComputedStyle(html).backgroundColor;
  };
  let sheets: CSSStyleSheet[];
  beforeEach(() => {
    sheets = document.adoptedStyleSheets;
    document.adoptedStyleSheets = [...sheets, base.styleSheet!];
    html.setAttribute('data-uva-transparent', '');
    // As an App does: the scheme the host gives (here the system's) turns on the role tokens.
    setColorScheme('system');
  });
  afterEach(() => {
    html.removeAttribute('data-uva-transparent');
    applyHostStyles(null);
    document.adoptedStyleSheets = sheets;
  });

  it('opaque until checked; the body never paints its own', () => {
    expect(painted('light')).to.equal('rgb(255, 255, 255)');
    expect(painted('dark')).to.equal('rgb(16, 23, 43)');
    expect(getComputedStyle(document.body).backgroundColor).to.equal('rgba(0, 0, 0, 0)');
  });

  it('without the attribute nothing changes', () => {
    html.removeAttribute('data-uva-transparent');
    const r = applyHostStyles(null);
    expect(r.transparent).to.deep.equal({ light: false, dark: false });
    expect(page()).to.equal('');
    expect(html.getAttribute('style')).to.equal(null);
  });

  it('a host whose backgrounds keep every UVA colour readable: transparent in both', () => {
    const r = applyHostStyles({ variables: CHAT });
    expect(r.transparent).to.deep.equal({ light: true, dark: true });
    expect(r.opaque).to.deep.equal([]);
    expect(painted('light')).to.equal('rgba(0, 0, 0, 0)');
    expect(painted('dark')).to.equal('rgba(0, 0, 0, 0)');
  });

  it("a host background that would hide UVA's colours: that scheme paints the surface, one warning", () => {
    const r = applyHostStyles({
      variables: { '--color-background-primary': 'light-dark(#ffffff, #3a5a8a)' },
    });
    expect(r.transparent).to.deep.equal({ light: true, dark: false });
    expect(r.opaque).to.have.length(1);
    expect(r.opaque[0]).to.match(
      /^--uvalib-page-background \(dark\): --uva-color-\S+ is [\d.]+:1 on the host's --color-background-primary, under/,
    );
    expect(warnings).to.have.length(1);
    expect(warnings[0]).to.contain('--uvalib-page-background (dark)');
    expect(painted('light')).to.equal('rgba(0, 0, 0, 0)');
    // UVA's own dark surface: the host's was not taken (UVA's link fails on it too).
    expect(painted('dark')).to.equal('rgb(16, 23, 43)');
  });

  it('every host background counts, the secondary too', () => {
    const r = applyHostStyles({
      variables: {
        '--color-background-primary': '#ffffff',
        '--color-background-secondary': 'light-dark(#ffffff, #3a5a8a)',
      },
      // the dark half of the primary is white too: light text on white fails in dark
    });
    expect(r.transparent.light).to.equal(true);
    expect(r.transparent.dark).to.equal(false);
  });

  it("a cream host: the focus ring takes UVA's darker orange rather than go opaque", () => {
    const r = applyHostStyles(
      { variables: { '--color-background-primary': 'light-dark(#faf9f5, #262624)' } },
      { colors: false },
    );
    expect(r.transparent).to.deep.equal({ light: true, dark: true });
    expect(tokenIn('focus', 'light')).to.equal('rgb(179, 89, 0)');
    // colors: false takes none of the host's colours for the role tokens.
    expect(tokenOf('surface')).to.equal('');
    expect(r.applied).to.deep.equal(['--uva-color-focus', '--uva-color-current']);
  });

  // Issue #85: the issue's host colours, a cream secondary surface. The secondary button's label
  // (UVA's button blue, #007bac) is 4.31:1 on #f5f4ef: the blue gives way to UVA's dark blue-alt
  // (7.31:1), its hover to the darkest (so hover still differs), and the page stays see-through.
  const CREAM = {
    '--color-background-primary': 'light-dark(#ffffff, #1f1f1e)',
    '--color-background-secondary': 'light-dark(#f5f4ef, #262624)',
    '--color-background-tertiary': 'light-dark(#faf9f5, #141413)',
  };
  it("a cream secondary surface: the button blue takes UVA's dark blue-alt rather than fail", () => {
    const r = applyHostStyles({ variables: CREAM }, { colors: false });
    expect(r.transparent).to.deep.equal({ light: true, dark: true });
    expect(tokenIn('button-bg', 'light')).to.equal('rgb(0, 86, 121)');
    expect(tokenIn('button-hover-bg', 'light')).to.equal('rgb(20, 30, 60)');
    expect(tokenIn('focus', 'light')).to.equal('rgb(179, 89, 0)');
    // Dark keeps UVA's light blue (7.58:1 on #262624).
    expect(tokenIn('button-bg', 'dark')).to.equal('rgb(85, 196, 236)');
    expect(tokenIn('button-hover-bg', 'dark')).to.equal('rgb(145, 216, 242)');
    expect(r.applied).to.have.members([
      '--uva-color-focus',
      '--uva-color-current',
      '--uva-color-button-bg',
      '--uva-color-button-hover-bg',
    ]);
    expect(page()).to.equal('light-dark(transparent, transparent)');
    expect(warnings).to.deep.equal([]);
  });

  it('the secondary button on the page meets 4.5:1 on the cream surface it shows through to', async () => {
    applyHostStyles({ variables: CREAM }, { colors: false });
    setColorScheme('light');
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, controls.styleSheet!];
    const el = await fixture<HTMLButtonElement>(
      '<button type="button" class="uvalib-button uvalib-button--secondary">Online access</button>',
    );
    const holder = document.createElement('div');
    holder.style.background = '#f5f4ef';
    el.replaceWith(holder);
    holder.append(el);
    try {
      expect(getComputedStyle(el).color).to.equal('rgb(0, 86, 121)');
      expect(getComputedStyle(el).borderTopColor).to.equal('rgb(0, 86, 121)');
      await expectNoAxeViolations(holder);
    } finally {
      holder.remove();
    }
  });

  it("a scrolling chip row fades into nothing on a see-through page, not UVA's white", async () => {
    applyHostStyles({ variables: CREAM }, { colors: false });
    setColorScheme('light');
    const el = await fixture<HTMLElement>(
      `<uvalib-chip-group label="Year" scroll style="inline-size: 200px">${Array.from(
        { length: 12 },
        (_, i) => `<button type="button">${2000 + i}</button>`,
      ).join('')}</uvalib-chip-group>`,
    );
    await (el as HTMLElement & { updateComplete: Promise<unknown> }).updateComplete;
    const rail = el.shadowRoot!.querySelector('.rail')!;
    const fade = getComputedStyle(rail, '::after').backgroundImage;
    expect(fade).to.contain('linear-gradient');
    expect(fade).not.to.contain('rgb(255, 255, 255)');
    // Opaque in a scheme: the fade is to the surface painted there.
    applyHostStyles({ variables: { '--color-background-primary': '#8a8a8a' } }, { colors: false });
    expect(getComputedStyle(rail, '::after').backgroundImage).to.contain('rgb(255, 255, 255)');
  });

  it("a pair no darker shade fixes keeps the page opaque, and UVA's own shades", () => {
    // A mid-grey light host: UVA's text and the button blue both fail on it.
    const r = applyHostStyles(
      { variables: { '--color-background-primary': 'light-dark(#8a8a8a, #1f1f1e)' } },
      { colors: false },
    );
    expect(r.transparent).to.deep.equal({ light: false, dark: true });
    expect(r.opaque[0]).to.match(/^--uvalib-page-background \(light\): --uva-color-text is/);
    // Nothing swapped: the opaque UVA surface keeps UVA's usual shades.
    expect(tokenOf('button-bg')).to.equal('');
    expect(tokenOf('focus')).to.equal('');
  });

  it('every failing pair is named in the warning, the button colours included', () => {
    // A mid-blue dark host background: UVA's dark text still passes, its light blues do not.
    const r = applyHostStyles(
      { variables: { '--color-background-primary': 'light-dark(#ffffff, #3a5a8a)' } },
      { colors: false },
    );
    expect(r.transparent).to.deep.equal({ light: true, dark: false });
    const line = r.opaque[0]!;
    for (const t of ['link', 'button-bg', 'accent-bg'])
      expect(line).to.match(
        new RegExp(
          `--uva-color-${t} is [\\d.]+:1 on the host's --color-background-primary, under 4\\.5:1`,
        ),
      );
    expect(line).to.match(/; painted the opaque surface$/);
    expect(warnings).to.have.length(1);
    expect(warnings[0]).to.contain('--uva-color-button-bg is');
  });

  it('a host that sent only its current theme: no warning about the other scheme', () => {
    setColorScheme('dark');
    const r = applyHostStyles({ variables: { '--color-background-primary': '#212121' } });
    expect(r.transparent.dark).to.equal(true);
    expect(r.transparent.light).to.equal(false);
    expect(r.opaque).to.deep.equal([]);
    // Nor about its colours there (the result still lists them).
    expect(r.skipped.some((l) => l.includes('(light)'))).to.equal(true);
    expect(warnings).to.deep.equal([]);
  });

  it('a see-through host background: that scheme stays opaque, never judged on the canvas', () => {
    const r = applyHostStyles(
      { variables: { '--color-background-primary': 'light-dark(#ffffff, rgba(0, 0, 0, 0.3))' } },
      { colors: false },
    );
    expect(r.transparent).to.deep.equal({ light: true, dark: false });
    expect(r.opaque[0]).to.match(
      /^--uvalib-page-background \(dark\): the host's --color-background-primary is not opaque/,
    );
  });

  it('without data-uva-color-scheme the page shows UVA light colours: a dark host keeps it opaque', () => {
    html.removeAttribute('data-uva-color-scheme');
    html.style.colorScheme = 'dark';
    try {
      const r = applyHostStyles(
        { variables: { '--color-background-primary': 'light-dark(#ffffff, #212121)' } },
        { colors: false },
      );
      expect(r.transparent).to.deep.equal({ light: true, dark: false });
      expect(r.opaque[0]).to.match(/\(dark\): --uva-color-text is [\d.]+:1/);
      // The opaque fallback is UVA's light surface: the text on it is UVA's light text.
      expect(page()).to.equal('light-dark(transparent, rgb(255 255 255))');
    } finally {
      html.style.removeProperty('color-scheme');
    }
  });

  it('a null second argument is the default', () => {
    expect(() => applyHostStyles(null, null as unknown as Document)).not.to.throw();
  });

  it('no host background in a top-level page: the browser canvas in each scheme', () => {
    const r = applyHostStyles(null);
    expect(r.transparent).to.deep.equal({ light: true, dark: true });
    expect(page()).to.equal('light-dark(transparent, transparent)');
  });

  it('in a same-origin frame: what is behind it, in the scheme shown; the other unknown', async () => {
    const holder = document.createElement('div');
    holder.style.background = '#212121';
    const frame = document.createElement('iframe');
    frame.title = 'App';
    holder.append(frame);
    document.body.append(holder);
    try {
      const doc = frame.contentDocument!;
      doc.documentElement.setAttribute('data-uva-transparent', '');
      doc.documentElement.setAttribute('data-uva-color-scheme', 'dark');
      doc.documentElement.style.colorScheme = 'dark';
      const r = applyHostStyles(null, { document: doc });
      expect(r.transparent).to.deep.equal({ light: false, dark: true });
      expect(r.opaque[0]).to.match(/^--uvalib-page-background \(light\): the backdrop is unknown/);
      // A light page on the same dark backdrop: UVA's dark text would fail.
      doc.documentElement.style.colorScheme = 'light';
      const r2 = applyHostStyles(null, doc);
      expect(r2.transparent).to.deep.equal({ light: false, dark: false });
      expect(r2.opaque[0]).to.match(
        /\(light\): --uva-color-text is [\d.]+:1 on the frame's backdrop/,
      );
    } finally {
      holder.remove();
    }
  });
});
