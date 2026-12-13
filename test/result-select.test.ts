// base.css's selectable result rows and the selection bar (issue #69), checked in an iframe
// that links only the built stylesheets (dist-cdn), as a host page would.
import { expect } from '@open-wc/testing';
import { emulateMedia } from '@web/test-runner-commands';
import { expectNoAxeViolations } from './helpers/axe.js';

const row = (n: number, checked = false) => `<li class="uvalib-result" id="r${n}">
  <label class="uvalib-result__select" id="l${n}"><input type="checkbox" id="c${n}" value="u${n}" ${checked ? 'checked' : ''} aria-labelledby="sel t${n}"></label>
  <p class="uvalib-result__meta" id="m${n}"><span class="uvalib-badge uvalib-badge--category">Book</span><span>1785</span></p>
  <h2 class="uvalib-result__title"><a href="#m${n}" id="t${n}">A result with a title, number ${n}</a></h2>
  <p class="uvalib-result__snippet" id="s${n}">A snippet that runs on for a while so that it wraps at a narrow width.</p>
  <div class="uvalib-result__actions" id="a${n}"><a class="uvalib-button uvalib-button--secondary uvalib-button--small" href="#pdf${n}">PDF<span class="uvalib-visually-hidden"> of result ${n}</span></a></div>
</li>`;

const SAMPLE = `<main><h1>Results</h1><span id="sel" hidden>Select</span>
  <div class="uvalib-selection-bar" id="bar"><p class="uvalib-selection-bar__count" id="count" role="status">1 selected</p>
  <button class="uvalib-button uvalib-button--secondary" type="button" id="clear">Clear selection</button></div>
  <ul class="uvalib-result-list" role="list" id="list">${row(1)}${row(2, true)}</ul></main>`;

async function frame({ dark = false, width = 900 } = {}): Promise<HTMLIFrameElement> {
  const iframe = document.createElement('iframe');
  iframe.style.cssText = `width: ${width}px; height: 700px; border: 0`;
  const cdn = `${location.origin}/dist-cdn/`;
  iframe.srcdoc = `<!doctype html><html lang="en" ${dark ? 'data-uva-color-scheme="dark"' : ''}>
    <head><title>Selectable rows</title>
    <link rel="stylesheet" href="${cdn}tokens.css" />
    <link rel="stylesheet" href="${cdn}base.css" /></head>
    <body>${SAMPLE}</body></html>`;
  document.body.append(iframe);
  await new Promise((r) => iframe.addEventListener('load', r, { once: true }));
  iframe.contentDocument!.addEventListener('click', (e) => e.preventDefault(), true);
  return iframe;
}

describe('base.css selectable result rows and .uvalib-selection-bar', function () {
  this.timeout(10000);
  let iframe: HTMLIFrameElement;
  let doc: Document;
  let win: Window;
  const $ = (id: string) => doc.getElementById(id)!;
  const rect = (id: string) => $(id).getBoundingClientRect();
  const open = async (opts?: Parameters<typeof frame>[0]) => {
    iframe = await frame(opts);
    doc = iframe.contentDocument!;
    win = iframe.contentWindow!;
  };

  afterEach(async () => {
    iframe?.remove();
    await emulateMedia({ forcedColors: 'none' });
  });

  it('puts the checkbox in its own column at the start, a 44px label', async () => {
    await open();
    const l = rect('l1');
    expect(l.width).to.be.at.least(44);
    expect(l.height).to.be.at.least(44);
    for (const id of ['m1', 't1', 's1']) expect(rect(id).left, id).to.be.at.least(l.right - 1);
    // Wide: the actions are at the end of the row.
    expect(rect('a1').left).to.be.at.least(rect('s1').right - 1);
  });

  it('marks a ticked row with an accent bar as well as the tick; unticked has none', async () => {
    await open();
    expect(win.getComputedStyle($('r2')).boxShadow).to.match(/inset/);
    expect(win.getComputedStyle($('r1')).boxShadow).to.equal('none');
    ($('c1') as HTMLInputElement).checked = true;
    expect(win.getComputedStyle($('r1')).boxShadow).to.match(/inset/);
  });

  it('.uvalib-result--selected marks a row without a checked box', async () => {
    await open();
    $('r1').classList.add('uvalib-result--selected');
    expect(win.getComputedStyle($('r1')).boxShadow).to.match(/inset/);
  });

  it('narrow: the checkbox column stays, the actions wrap below the text, no sideways scroll', async () => {
    await open({ width: 320 });
    expect(rect('s1').left).to.be.at.least(rect('l1').right - 1);
    expect(rect('a1').top).to.be.at.least(rect('s1').bottom - 1);
    expect(rect('a1').left).to.be.closeTo(rect('s1').left, 1);
    expect(doc.documentElement.scrollWidth).to.be.at.most(320);
    expect(rect('bar').right).to.be.at.most(320);
  });

  it('the bar: count and Clear in one row, the button 44px tall', async () => {
    await open();
    expect(rect('clear').height).to.be.at.least(44);
    expect(Math.abs(rect('count').top - rect('clear').top)).to.be.below(44);
    expect(win.getComputedStyle($('count')).fontWeight).to.equal('600');
  });

  it('forced colors: a ticked row has a Highlight border at its start', async () => {
    await open();
    await emulateMedia({ forcedColors: 'active' });
    expect(win.getComputedStyle($('r2')).borderInlineStartWidth).to.equal('4px');
  });

  for (const dark of [false, true])
    it(`has no axe violations (${dark ? 'dark' : 'light'})`, async () => {
      await open({ dark });
      await expectNoAxeViolations(doc.documentElement);
    });
});
