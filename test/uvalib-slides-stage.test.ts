import { expect } from '@open-wc/testing';
import { emulateMedia, sendMouse } from '@web/test-runner-commands';
import {
  createStage,
  stageInternals,
  type SlidePosition,
  type Stage,
  type StageOptions,
} from '../src/components/uvalib-slides/stage.js';

/**
 * The 3D stage on its own: a harness stands in for `<uvalib-slides>` (a host, a 16:9 frame with
 * the slides, and the empty container the element hands over) and calls `createStage` directly.
 */

const COLORS = { navy: '#232d4b', orange: '#e57200', background: '#ffffff', text: '#232d4b' };
const NAVY_COLORS = { navy: '#232d4b', orange: '#e57200', background: '#232d4b', text: '#ffffff' };
const at = (x: number, y = 0, more: Partial<SlidePosition> = {}): SlidePosition => ({
  x,
  y,
  z: 0,
  rotate: 0,
  rotateX: 0,
  rotateY: 0,
  scale: 1,
  ...more,
});
const POSITIONS = [
  at(0),
  at(2200),
  at(4400, 0, { rotate: 30, z: -400 }),
  at(2200, 1600, { scale: 2, rotateY: 20 }),
];

/** WebGL 2 in this browser (headless Chromium usually has SwiftShader)? */
const webgl = (() => {
  const c = document.createElement('canvas');
  const gl = c.getContext('webgl2');
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return !!gl;
})();
if (!webgl) console.warn('uvalib-slides stage: no WebGL 2 in this browser; WebGL tests skipped');
const itGL = webgl ? it : it.skip;

interface Harness {
  host: HTMLElement;
  frame: HTMLElement;
  container: HTMLElement;
  slides: HTMLElement[];
  options: StageOptions;
}

function harness(width = 960, height = 540): Harness {
  const host = document.createElement('div');
  host.id = 'host';
  host.innerHTML = `
    <div class="frame" style="position: relative; width: ${width}px; height: ${height}px; overflow: hidden;">
      <div class="container" style="position: absolute; inset: 0;"></div>
      <section id="s0" class="uvalib-slide" style="--accent: red; background: #fff" data-x="0">
        <h2>Zero</h2><a href="#target" id="link">A link</a> <button id="btn" type="button">A button</button>
        <p id="text">Some text to select.</p>
      </section>
      <section id="s1" class="uvalib-slide" aria-label="One"><h2>One</h2></section>
      <section id="s2" class="uvalib-slide" tabindex="-1"><h2>Two</h2></section>
      <section id="s3" class="uvalib-slide"><h2>Three</h2></section>
      <p class="after">After the slides</p>
    </div>`;
  const style = document.createElement('style');
  style.textContent = `#host .uvalib-slide { position: absolute; inset: 0; width: 100%; height: 100%;
    background: #fff; color: #232d4b; padding: 24px; box-sizing: border-box; }`;
  host.append(style);
  document.body.append(host);
  const frame = host.querySelector<HTMLElement>('.frame')!;
  const container = host.querySelector<HTMLElement>('.container')!;
  const slides = [...host.querySelectorAll<HTMLElement>('section')];
  return {
    host,
    frame,
    container,
    slides,
    options: { host, container, slides, positions: POSITIONS, theme: 'light', colors: COLORS },
  };
}

/** The slide's box relative to the container, rounded to 0.5px. */
function boxOf(el: Element, container: Element) {
  const r = el.getBoundingClientRect();
  const c = container.getBoundingClientRect();
  const q = (n: number) => Math.round(n * 2) / 2;
  return {
    left: q(r.left - c.left),
    top: q(r.top - c.top),
    width: q(r.width),
    height: q(r.height),
  };
}

function expectCentred(el: Element, container: Element) {
  const b = boxOf(el, container);
  const c = container.getBoundingClientRect();
  // 16:9 in a 16:9 container: it fills it, facing the camera (a rectangle, not a trapezoid).
  expect(Math.abs(b.left), `left ${b.left}`).to.be.below(1.5);
  expect(Math.abs(b.top), `top ${b.top}`).to.be.below(1.5);
  expect(Math.abs(b.width - c.width), `width ${b.width}`).to.be.below(2);
  expect(Math.abs(b.height - c.height), `height ${b.height}`).to.be.below(2);
}

const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r(undefined)));
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('uvalib-slides 3D stage (createStage)', () => {
  let h: Harness;
  let stage: Stage | undefined;

  beforeEach(() => {
    h = harness();
  });
  afterEach(async () => {
    stage?.destroy();
    stage = undefined;
    h.host.remove();
    await emulateMedia({ reducedMotion: 'no-preference' });
  });

  it('rejects when WebGL is unavailable, leaving the DOM untouched', async () => {
    const before = h.host.outerHTML;
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function () {
      return null;
    } as typeof original;
    try {
      let error: unknown;
      await createStage(h.options).catch((e) => (error = e));
      expect(error).to.be.instanceOf(Error);
      expect((error as Error).message).to.match(/WebGL/);
    } finally {
      HTMLCanvasElement.prototype.getContext = original;
    }
    expect(h.host.outerHTML === before).to.equal(true);
  });

  itGL('adds one canvas behind the slides, hidden from assistive technology', async () => {
    stage = await createStage(h.options);
    const canvases = h.container.querySelectorAll('canvas');
    expect(canvases.length).to.equal(1);
    expect(canvases[0].getAttribute('aria-hidden')).to.equal('true');
    expect(getComputedStyle(canvases[0]).pointerEvents).to.equal('none');
    // The slides were not moved.
    expect(h.slides.every((s) => s.parentElement === h.frame)).to.equal(true);
  });

  itGL('starts on the first slide, centred and facing the camera', async () => {
    stage = await createStage(h.options);
    expectCentred(h.slides[0], h.container);
    // Head-on: a 2D matrix (crisp text), not a 3D one.
    expect(h.slides[0].style.transform.startsWith('matrix(')).to.equal(true);
  });

  itGL('goTo animates to a slide, resolves when it arrives, and centres it', async () => {
    stage = await createStage(h.options);
    const start = performance.now();
    await stage.goTo(1, { direction: 1 });
    const took = performance.now() - start;
    expect(took, `took ${took}ms`).to.be.within(700, 1500);
    expectCentred(h.slides[1], h.container);
    expect(h.slides[0].getBoundingClientRect().right).to.be.at.most(
      h.container.getBoundingClientRect().left + 1,
    );
  });

  itGL('centres rotated, deeper and scaled slides too, either direction', async () => {
    stage = await createStage(h.options);
    await stage.goTo(2, { direction: 1 });
    expectCentred(h.slides[2], h.container);
    await stage.goTo(3, { direction: -1 });
    expectCentred(h.slides[3], h.container);
    await stage.goTo(0, { direction: -1 });
    expectCentred(h.slides[0], h.container);
  });

  itGL('goTo instant jumps with no animation', async () => {
    stage = await createStage(h.options);
    const pending = stage.goTo(2, { direction: 1, instant: true });
    // Synchronously in place, before any frame.
    expectCentred(h.slides[2], h.container);
    await pending;
  });

  itGL('the middle of a move is in between (a real journey, not a cut)', async () => {
    stage = await createStage(h.options);
    const moving = stage.goTo(1, { direction: 1 });
    await wait(400);
    const b = boxOf(h.slides[1], h.container);
    expect(b.left).to.be.above(5);
    await moving;
  });

  itGL('a new goTo supersedes one in progress (both resolve)', async () => {
    stage = await createStage(h.options);
    const first = stage.goTo(1, { direction: 1 });
    await wait(100);
    const second = stage.goTo(2, { direction: 1 });
    await first;
    await second;
    expectCentred(h.slides[2], h.container);
  });

  itGL('overview shows every slide, and turning it off returns to the current one', async () => {
    stage = await createStage(h.options);
    await stage.goTo(1, { direction: 1, instant: true });
    await stage.overview(true);
    const c = h.container.getBoundingClientRect();
    for (const s of h.slides) {
      const r = s.getBoundingClientRect();
      expect(r.left, s.id).to.be.at.least(c.left - 1);
      expect(r.right, s.id).to.be.at.most(c.right + 1);
      expect(r.top, s.id).to.be.at.least(c.top - 1);
      expect(r.bottom, s.id).to.be.at.most(c.bottom + 1);
      expect(r.width, s.id).to.be.below(c.width * 0.8);
      expect(getComputedStyle(s).visibility).to.equal('visible');
    }
    await stage.overview(false);
    expectCentred(h.slides[1], h.container);
  });

  itGL('resize refits the current slide to the new size', async () => {
    stage = await createStage(h.options);
    await stage.goTo(2, { direction: 1, instant: true });
    h.frame.style.width = '640px';
    h.frame.style.height = '360px';
    stage.resize();
    expectCentred(h.slides[2], h.container);
    expect(h.slides[2].getBoundingClientRect().width).to.be.closeTo(640, 2);
  });

  itGL('resize also follows the container on its own (ResizeObserver)', async () => {
    stage = await createStage(h.options);
    h.frame.style.width = '480px';
    h.frame.style.height = '270px';
    await nextFrame();
    await nextFrame();
    await nextFrame();
    expectCentred(h.slides[0], h.container);
  });

  itGL('setTheme changes the scene colours', async () => {
    stage = await createStage(h.options);
    const internals = stageInternals(stage)!;
    const light = internals.clearColor();
    stage.setTheme('navy', NAVY_COLORS);
    const navy = internals.clearColor();
    expect(navy).not.to.equal(light);
    // Light: near white; navy: deep navy.
    const lum = (hex: string) => {
      const n = parseInt(hex.slice(1), 16);
      return ((n >> 16) & 255) + ((n >> 8) & 255) + (n & 255);
    };
    expect(lum(light)).to.be.above(600);
    expect(lum(navy)).to.be.below(150);
  });

  itGL('destroy puts every slide back exactly as it was', async () => {
    const before = h.host.outerHTML;
    const order = [...h.frame.children].map((c) => c.className || c.id);
    stage = await createStage(h.options);
    await stage.goTo(2, { direction: 1 });
    await stage.overview(true);
    stage.destroy();
    stage = undefined;
    expect([...h.frame.children].map((c) => c.className || c.id)).to.deep.equal(order);
    expect(h.container.childElementCount).to.equal(0);
    expect(h.host.outerHTML === before, 'same markup, styles and attributes').to.equal(true);
    expect(h.slides[1].hasAttribute('style')).to.equal(false);
    expect(h.slides[0].getAttribute('style')).to.equal('--accent: red; background: #fff');
  });

  itGL('destroy during a move resolves the move and is idempotent', async () => {
    stage = await createStage(h.options);
    const moving = stage.goTo(1, { direction: 1 });
    stage.destroy();
    stage.destroy();
    await moving;
    stage = undefined;
    expect(h.container.childElementCount).to.equal(0);
  });

  itGL('renders only while needed: pauses while the tab is hidden', async () => {
    stage = await createStage(h.options);
    const internals = stageInternals(stage)!;
    expect(internals.running()).to.equal(true);
    await wait(100); // let the first ResizeObserver callback settle
    const descriptor = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden')!;
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    try {
      document.dispatchEvent(new Event('visibilitychange'));
      expect(internals.running()).to.equal(false);
      const frames = internals.frames();
      await wait(150);
      expect(internals.frames()).to.equal(frames);
      // A move while hidden lands at once.
      await stage.goTo(1, { direction: 1 });
      expectCentred(h.slides[1], h.container);
    } finally {
      delete (document as unknown as Record<string, unknown>).hidden;
      Object.defineProperty(Document.prototype, 'hidden', descriptor);
    }
    document.dispatchEvent(new Event('visibilitychange'));
    expect(internals.running()).to.equal(true);
  });

  itGL('stops all motion when reduced motion turns on (live)', async () => {
    stage = await createStage(h.options);
    const internals = stageInternals(stage)!;
    const moving = stage.goTo(1, { direction: 1 });
    await emulateMedia({ reducedMotion: 'reduce' });
    await moving; // jumps to its end
    expectCentred(h.slides[1], h.container);
    await nextFrame();
    await nextFrame();
    expect(internals.running()).to.equal(false);
    const start = performance.now();
    await stage.goTo(2, { direction: 1 });
    expect(performance.now() - start).to.be.below(50);
    expectCentred(h.slides[2], h.container);
  });

  itGL('no growth over 100 goTo calls', async () => {
    stage = await createStage(h.options);
    const { renderer } = stageInternals(stage)!;
    const before = {
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      programs: renderer.info.programs?.length ?? 0,
      nodes: h.host.querySelectorAll('*').length,
    };
    const moves: Promise<void>[] = [];
    for (let i = 0; i < 100; i++) {
      moves.push(stage.goTo(i % 4, { direction: i % 2 ? 1 : -1, instant: i % 3 === 0 }));
      if (i % 10 === 0) await nextFrame();
    }
    await Promise.all(moves);
    expect(renderer.info.memory.geometries).to.equal(before.geometries);
    expect(renderer.info.memory.textures).to.equal(before.textures);
    expect(renderer.info.programs?.length ?? 0).to.equal(before.programs);
    expect(h.host.querySelectorAll('*').length).to.equal(before.nodes);
    expectCentred(h.slides[99 % 4], h.container);
  });

  itGL('the ambient scene never flashes (mean luminance changes slowly)', async () => {
    stage = await createStage(h.options);
    const { renderer } = stageInternals(stage)!;
    const gl = renderer.getContext();
    // Read each frame right after three draws it (the drawing buffer isn't preserved).
    const samples: number[] = [];
    const render = renderer.render.bind(renderer);
    const w = gl.drawingBufferWidth;
    const ht = gl.drawingBufferHeight;
    const pixels = new Uint8Array(w * ht * 4);
    renderer.render = (scene, camera) => {
      render(scene, camera);
      gl.readPixels(0, 0, w, ht, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      let sum = 0;
      let n = 0;
      for (let i = 0; i < pixels.length; i += 4 * 37) {
        sum += 0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2];
        n++;
      }
      samples.push(sum / n / 255);
    };
    await stage.goTo(3, { direction: 1 });
    await stage.overview(true);
    renderer.render = render;
    expect(samples.length).to.be.above(20);
    // The read-back saw the scene (light theme: a near-white background), not a blank buffer.
    expect(Math.min(...samples)).to.be.above(0.8);
    let step = 0;
    for (let i = 1; i < samples.length; i++)
      step = Math.max(step, Math.abs(samples[i] - samples[i - 1]));
    expect(step, `largest frame-to-frame change ${step}`).to.be.below(0.02);
  });

  itGL('focus, text selection and link clicks still work in a slide', async () => {
    stage = await createStage(h.options);
    await stage.goTo(0, { direction: 1, instant: true });
    const btn = h.host.querySelector<HTMLButtonElement>('#btn')!;
    btn.focus();
    expect(document.activeElement?.id).to.equal('btn');
    const link = h.host.querySelector<HTMLAnchorElement>('#link')!;
    let clicked = 0;
    link.addEventListener('click', (e) => {
      e.preventDefault();
      clicked++;
    });
    const r = link.getBoundingClientRect();
    const x = Math.round(r.left + r.width / 2);
    const y = Math.round(r.top + r.height / 2);
    expect(document.elementFromPoint(x, y)?.id).to.equal('link');
    await sendMouse({ type: 'click', position: [x, y] });
    expect(clicked).to.equal(1);
    const text = h.host.querySelector('#text')!;
    getSelection()!.selectAllChildren(text);
    expect(getSelection()!.toString()).to.contain('Some text');
    getSelection()!.removeAllRanges();
    await sendMouse({ type: 'move', position: [0, 0] });
  });

  itGL('caps the device pixel ratio at 2', async () => {
    stage = await createStage(h.options);
    const { renderer } = stageInternals(stage)!;
    expect(renderer.getPixelRatio()).to.be.at.most(2);
  });
});
