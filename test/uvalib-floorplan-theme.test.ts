// The floor drawing's theme (issue #135): hotspot roles only from the floor's places (never from
// the drawing), the muted look and its tokens, the paper in dark mode, forced colours, and the
// lines that tell the roles apart without colour, on the synced LibCal data.
import { expect } from '@open-wc/testing';
import { emulateMedia } from '@web/test-runner-commands';
import {
  buildDrawing,
  drawingRole,
  markDrawingRoles,
} from '../src/components/uvalib-floorplan/drawing.js';
import { drawingTheme } from '../src/components/uvalib-floorplan/drawing-theme.js';
import type {
  FloorplanLocation,
  LibmapsLibrary,
} from '../src/components/uvalib-floorplan/types.js';
import brown from '../src/floorplans/brown.js';
import clemons from '../src/floorplans/clemons.js';
import fineArts from '../src/floorplans/fine-arts.js';
import harrisonSmall from '../src/floorplans/harrison-small.js';
import music from '../src/floorplans/music.js';
import shannon from '../src/floorplans/shannon.js';
import { inDarkMode } from './helpers/dark.js';

const LIBRARIES: LibmapsLibrary[] = [brown, clemons, fineArts, harrisonSmall, music, shannon];
const svg = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`;

const place = (
  shape: string,
  type: 'space' | 'place' | 'other' | 'holdings',
  kind: FloorplanLocation['kind'],
): FloorplanLocation => ({
  id: shape,
  name: shape,
  kind,
  x: 0,
  y: 0,
  libcal: { type, id: 1, shape },
});

describe('floor drawing theme: roles', () => {
  it('takes a role from LibCal’s hotspot type, or a kind the sync names', () => {
    expect(drawingRole(place('a', 'space', 'space'))).to.equal('bookable');
    expect(drawingRole(place('a', 'holdings', 'stacks'))).to.equal('stacks');
    expect(drawingRole(place('a', 'place', 'amenity'))).to.equal('place');
    expect(drawingRole(place('a', 'other', 'space'))).to.equal('study');
    expect(drawingRole(place('a', 'other', 'service'))).to.equal('service');
    expect(drawingRole(place('a', 'other', 'resource'))).to.equal('resource');
    expect(drawingRole(place('a', 'other', 'entrance'))).to.equal('entrance');
  });

  it('guesses nothing: the sync’s fallbacks, unknown values and places without a hotspot', () => {
    expect(drawingRole(place('a', 'other', 'room'))).to.equal(undefined);
    expect(drawingRole(place('a', 'other', 'amenity'))).to.equal(undefined);
    expect(drawingRole(place('a', 'other', 'constructor' as 'room'))).to.equal(undefined);
    expect(drawingRole(place('a', 'map' as 'space', 'space'))).to.equal(undefined);
    expect(drawingRole({ id: 'x', name: 'x', kind: 'space', x: 0, y: 0 })).to.equal(undefined);
  });

  it('marks only a shape one place claims, once in the drawing', () => {
    const g = buildDrawing(
      svg(
        '<rect id="room" width="2" height="2"/><g id="desk"><rect width="1" height="1"/></g>' +
          '<rect id="twice"/><rect id="twice"/><rect id="mixed"/><rect id="odd"/><rect id="none"/>' +
          '<rect width="3" height="3"/>',
      ),
      document,
    )!;
    const n = markDrawingRoles(g, [
      place('room', 'space', 'space'),
      place('desk', 'other', 'service'),
      place('twice', 'space', 'space'),
      place('mixed', 'space', 'space'),
      place('mixed', 'holdings', 'stacks'),
      place('odd', 'other', 'amenity'),
      place('elsewhere', 'space', 'space'),
    ]);
    const roleOf = (shape: string) =>
      g.querySelector(`[data-shape="${shape}"]`)!.getAttribute('data-role');
    expect(n).to.equal(2);
    expect(roleOf('room')).to.equal('bookable');
    expect(roleOf('desk')).to.equal('service');
    for (const plain of ['twice', 'mixed', 'odd', 'none']) expect(roleOf(plain)).to.equal(null);
    expect(g.querySelectorAll('[data-role]').length).to.equal(2);
  });

  it('a drawing’s own data-role, class or style never reaches the page (the sanitiser stays)', () => {
    const g = buildDrawing(
      svg('<rect id="a" data-role="bookable" class="fp-paper" fill="#123456" width="2"/>'),
      document,
    )!;
    const rect = g.querySelector('rect')!;
    expect([...rect.attributes].map((a) => a.name).sort()).to.deep.equal([
      'data-shape',
      'fill',
      'width',
    ]);
    const warn = console.warn;
    console.warn = () => {};
    try {
      expect(buildDrawing(svg('<rect style="stroke:red"/>'), document)).to.equal(null);
    } finally {
      console.warn = warn;
    }
  });

  it('on every synced floor, each mark is its place’s role and nothing else is marked', () => {
    let marked = 0;
    let floors = 0;
    for (const lib of LIBRARIES)
      for (const floor of lib.floors) {
        if (!floor.svg) continue;
        floors += 1;
        const g = buildDrawing(floor.svg, document)!;
        expect(g, `${lib.slug} ${floor.id}`).to.not.equal(null);
        const n = markDrawingRoles(g, floor.locations);
        const els = [...g.querySelectorAll('[data-role]')];
        expect(els.length).to.equal(n);
        for (const el of els) {
          const shape = el.getAttribute('data-shape');
          expect(shape, `${lib.slug} ${floor.id}`).to.be.a('string');
          const claims = floor.locations.filter((l) => l.libcal?.shape === shape);
          expect(claims.length).to.be.greaterThan(0);
          for (const l of claims) expect(drawingRole(l)).to.equal(el.getAttribute('data-role'));
          expect(g.querySelectorAll(`[data-shape="${CSS.escape(shape!)}"]`).length).to.equal(1);
        }
        marked += n;
      }
    expect(floors).to.equal(20);
    expect(marked).to.be.greaterThan(20);
  });
});

describe('floor drawing theme: CSS', () => {
  const css = drawingTheme(':host');

  it('is scoped to the host, from the component’s own values only', () => {
    const light = drawingTheme('uvalib-floorplan');
    for (const rule of light.match(/[^{}]+(?=\{)/g)!.map((s) => s.trim())) {
      if (rule.startsWith('@')) continue;
      for (const sel of rule.split(/,(?![^(]*\))/))
        expect(sel.trim()).to.match(/^uvalib-floorplan /);
    }
    expect(css).to.not.match(/url\(|@import|attr\(/);
    for (const token of ['paper', 'drawing-opacity', 'drawing-filter', 'drawing-line'])
      expect(css).to.include(`--uvalib-floorplan-${token},`);
  });

  /** The theme on a drawing in a `.t` box, as the component draws it. */
  function draw(markup: string, places: FloorplanLocation[] = []) {
    const box = document.body.appendChild(document.createElement('div'));
    box.className = 't';
    const style = box.appendChild(document.createElement('style'));
    style.textContent = drawingTheme('.t');
    const ns = 'http://www.w3.org/2000/svg';
    const root = box.appendChild(document.createElementNS(ns, 'svg'));
    const paper = root.appendChild(document.createElementNS(ns, 'rect'));
    paper.setAttribute('class', 'fp-paper');
    const g = buildDrawing(svg(markup), document)!;
    g.setAttribute('class', 'fp-drawing');
    markDrawingRoles(g, places);
    root.append(g);
    return { box, paper, g, cs: (sel: string) => getComputedStyle(g.querySelector(sel)!) };
  }

  it('mutes the drawing, overridably, and keeps its colours', () => {
    const { box, g, cs } = draw('<rect id="a" fill="#64a5ce" width="9" height="9"/>');
    try {
      expect(getComputedStyle(g).opacity).to.equal('0.8');
      expect(cs('rect').fill).to.equal('rgb(100, 165, 206)');
      box.style.setProperty('--uvalib-floorplan-drawing-opacity', '0.5');
      expect(getComputedStyle(g).opacity).to.equal('0.5');
    } finally {
      box.remove();
    }
  });

  it('tells the roles apart by line, not colour; a shape with no role has none', () => {
    const { box, cs } = draw(
      '<rect id="b"/><rect id="s"/><rect id="k"/><rect id="d"/><rect id="r"/><rect id="u"/>',
      [
        place('b', 'space', 'space'),
        place('s', 'other', 'space'),
        place('k', 'holdings', 'stacks'),
        place('d', 'other', 'service'),
        place('r', 'other', 'resource'),
      ],
    );
    try {
      const line = (s: string) => {
        const c = cs(`[data-shape=${s}]`);
        return [c.strokeWidth, c.strokeDasharray.replace(/px/g, '')].join(' / ');
      };
      const seen = ['b', 's', 'k', 'r', 'd'].map(line);
      expect(new Set(seen).size).to.equal(5);
      const strokes = new Set(['b', 's', 'k', 'r'].map((s) => cs(`[data-shape=${s}]`).stroke));
      expect(strokes.size).to.equal(1);
      expect(cs('[data-shape=u]').stroke).to.equal('none');
      expect(cs('[data-shape=d]').stroke).not.to.equal('none');
      expect(cs('[data-shape=b]').vectorEffect).to.equal('non-scaling-stroke');
    } finally {
      box.remove();
    }
  });

  it('dark mode dims the paper, still light under the drawing’s dark lines', async () => {
    await inDarkMode(async () => {
      const { box, paper } = draw('<rect/>');
      try {
        const dimmed = CSS.supports('color', 'light-dark(#000, #fff)');
        expect(getComputedStyle(paper).fill).to.equal(
          dimmed ? 'rgb(208, 208, 208)' : 'rgb(255, 255, 255)',
        );
        box.style.setProperty('--uvalib-floorplan-paper', '#eee');
        expect(getComputedStyle(paper).fill).to.equal('rgb(238, 238, 238)');
      } finally {
        box.remove();
      }
    });
  });

  it('forced colours: Canvas shapes outlined in CanvasText, the roles’ lines kept', async () => {
    await emulateMedia({ forcedColors: 'active' });
    const { box, paper, g, cs } = draw(
      '<rect id="w" fill="#2b2b2a" width="9" height="9"/><path d="M0 0h9" fill="none" stroke="#2b2b2a"/><rect id="k"/>',
      [place('k', 'holdings', 'stacks')],
    );
    try {
      if (!matchMedia('(forced-colors: active)').matches) return;
      expect(getComputedStyle(g).opacity).to.equal('1');
      const wall = cs('[data-shape=w]');
      expect(wall.fill).to.equal(getComputedStyle(paper).fill);
      expect(wall.fill).to.not.equal('rgb(43, 43, 42)');
      expect(wall.stroke).to.not.equal('none');
      expect(wall.stroke).to.not.equal(wall.fill);
      expect(cs('path').fill).to.equal('none');
      expect(cs('path').stroke).to.equal(wall.stroke);
      expect(cs('[data-shape=k]').stroke).to.equal(wall.stroke);
      expect(cs('[data-shape=k]').strokeDasharray).to.match(/^0(px)?,? 5(px)?$/);
    } finally {
      box.remove();
      await emulateMedia({ forcedColors: 'none' });
    }
  });
});
