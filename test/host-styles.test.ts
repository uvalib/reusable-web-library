// Issue #75, as decided: Apps keep the UVA look by default; applyHostStyles(styles) opts in to
// the host's neutral surface, text and border colours, keeping UVA's accents and font, and only
// where every pair meets WCAG AA in each scheme (else UVA's colour stays, with a warning).
import { expect, fixture } from '@open-wc/testing';
import '../src/components/uvalib-card/uvalib-card.js';
import { applyHostStyles, setColorScheme } from '../src/base.js';
import * as root from '../src/index.js';
import { expectNoAxeViolations } from './helpers/axe.js';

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
