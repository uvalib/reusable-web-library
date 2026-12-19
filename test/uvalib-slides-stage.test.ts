import { expect } from '@open-wc/testing';
import { emulateMedia, sendMouse } from '@web/test-runner-commands';
import {
  createStage,
  stageInternals,
  type SlidePosition,
  type Stage,
  type StageOptions,
} from '../src/components/uvalib-slides/stage.js';
import { isSoftwareRenderer } from '../src/components/uvalib-slides/webgl.js';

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
    options: {
      host,
      container,
      slides,
      positions: POSITIONS,
      theme: 'light',
      colors: COLORS,
      // Headless browsers draw WebGL in software (SwiftShader), which the stage otherwise refuses.
      allowSoftware: true,
    },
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

  it('knows the software renderers by name (SwiftShader passes failIfMajorPerformanceCaveat)', () => {
    const gl = (renderer: string) =>
      ({
        RENDERER: 0x1f01,
        getExtension: (n: string) =>
          n === 'WEBGL_debug_renderer_info' ? { UNMASKED_RENDERER_WEBGL: 0x9246 } : null,
        getParameter: (p: number) => (p === 0x9246 ? renderer : ''),
      }) as unknown as WebGL2RenderingContext;
    for (const soft of [
      'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver)',
      'llvmpipe (LLVM 15.0.7, 256 bits)',
      'Microsoft Basic Render Driver',
    ])
      expect(isSoftwareRenderer(gl(soft)), soft).to.equal(true);
    for (const hard of [
      'ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)',
      'NVIDIA GeForce RTX 3060/PCIe/SSE2',
      'Mali-G78',
    ])
      expect(isSoftwareRenderer(gl(hard)), hard).to.equal(false);
  });

  it('refuses a software WebGL renderer unless allowSoftware (too slow to present with)', async () => {
    const asked: unknown[] = [];
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (_type: string, attrs?: unknown) {
      asked.push(attrs);
      return null;
    } as typeof original;
    try {
      await createStage({ ...h.options, allowSoftware: undefined }).catch(() => {});
      await createStage(h.options).catch(() => {});
    } finally {
      HTMLCanvasElement.prototype.getContext = original;
    }
    expect(
      asked.map((a) => (a as WebGLContextAttributes).failIfMajorPerformanceCaveat),
    ).to.deep.equal([true, false]);
  });

  const unavailable = 'uvalib-slides stage: WebGL 2 is unavailable (or runs in software)';
  const contextError = new DOMException('WebGL context creation denied', 'SecurityError');
  const rendererError = new Error('WebGL context attributes unavailable');

  for (const { name, getContext, message, cause } of [
    {
      name: 'WebGL returns no context',
      getContext: () => null,
      message: unavailable,
      cause: undefined,
    },
    {
      name: 'getContext throws',
      getContext() {
        throw contextError;
      },
      message: unavailable,
      cause: contextError,
    },
    {
      name: 'the WebGL renderer constructor throws',
      getContext: () => ({
        getContextAttributes() {
          throw rendererError;
        },
      }),
      message: 'uvalib-slides stage: WebGL failed (WebGL context attributes unavailable)',
      cause: rendererError,
    },
  ]) {
    it(`rejects when ${name}, leaving the DOM untouched`, async () => {
      const before = h.host.outerHTML;
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = getContext as typeof original;
      let error: unknown;
      try {
        stage = await createStage(h.options);
      } catch (rejection) {
        error = rejection;
      } finally {
        HTMLCanvasElement.prototype.getContext = original;
      }
      expect(error).to.be.instanceOf(Error);
      expect((error as Error).message).to.equal(message);
      expect((error as Error).cause).to.equal(cause);
      expect(h.host.outerHTML).to.equal(before);
    });
  }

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

/**
 * The site preset's map (`slides-stage`): `thanks` is nearer the camera and scaled ×3, so it
 * projects far larger than the viewport over every other slide, and `grounds` is scaled ×1.5.
 * The harness is 4:3 with the slides letterboxed 16:9, as the element lays them out; its slides
 * are not inert (the element's are, and inert elements don't hit-test), so `elementFromPoint`
 * sees what is on top.
 */
const PRESET_POSITIONS = [
  at(0, 0), // title
  at(2400, 0, { rotate: 10 }), // why
  at(4800, 0), // before-after
  at(4800, 1800, { z: -600 }), // quote
  at(2400, 1800, { scale: 1.5 }), // grounds
  at(0, 1800, { rotateY: -20 }), // ask
  at(2400, 900, { z: 1200, scale: 3 }), // thanks
];
const PRESET_IDS = ['title', 'why', 'before-after', 'quote', 'grounds', 'ask', 'thanks'];

function presetHarness(): Harness {
  const host = document.createElement('div');
  host.id = 'preset-host';
  host.innerHTML = `
    <div class="frame" style="position: fixed; left: 0; top: 0; width: 640px; height: 480px; overflow: hidden;">
      <div class="container" style="position: absolute; inset: 0;"></div>
      ${PRESET_IDS.map((id) => `<section id="${id}" class="uvalib-slide"><h2>${id}</h2><p>Text of ${id}</p></section>`).join('')}
    </div>`;
  const style = document.createElement('style');
  style.textContent = `#preset-host .uvalib-slide { position: absolute; left: 0; top: 60px; width: 640px;
    height: 360px; background: #fff; color: #232d4b; padding: 24px; box-sizing: border-box; }`;
  host.append(style);
  document.body.append(host);
  const container = host.querySelector<HTMLElement>('.container')!;
  const slides = [...host.querySelectorAll<HTMLElement>('section')];
  return {
    host,
    frame: host.querySelector<HTMLElement>('.frame')!,
    container,
    slides,
    options: {
      host,
      container,
      slides,
      positions: PRESET_POSITIONS,
      theme: 'light',
      colors: COLORS,
      allowSoftware: true,
    },
  };
}

/** The element on top at (x, y), through open shadow roots. */
function hitAt(x: number, y: number): Element | null {
  let e = document.elementFromPoint(x, y);
  for (;;) {
    const inner = e?.shadowRoot?.elementFromPoint(x, y);
    if (!inner || inner === e) return e;
    e = inner;
  }
}

/** What covers `slide` at a fraction (fx, fy) of its projected box: '' when it shows. */
function coverAt(slide: HTMLElement, fx = 0.5, fy = 0.5): string {
  const r = slide.getBoundingClientRect();
  const e = hitAt(r.left + r.width * fx, r.top + r.height * fy);
  return e && slide.contains(e)
    ? ''
    : `${slide.id} covered by ${e?.closest('section')?.id ?? e?.tagName}`;
}

describe('uvalib-slides 3D stage: the current slide is never covered', () => {
  let h: Harness;
  let stage: Stage | undefined;
  beforeEach(() => {
    h = presetHarness();
  });
  afterEach(() => {
    stage?.destroy();
    stage = undefined;
    h.host.remove();
  });

  /** At rest on slide `i`: on top at its centre (and well inside its corners), opaque. */
  const expectCurrent = (i: number, when: string) => {
    const s = h.slides[i];
    expect(coverAt(s), when).to.equal('');
    for (const [fx, fy] of [
      [0.1, 0.1],
      [0.9, 0.1],
      [0.1, 0.9],
      [0.9, 0.9],
    ])
      expect(coverAt(s, fx, fy), `${when} (${fx}, ${fy})`).to.equal('');
    expect(getComputedStyle(s).opacity, when).to.equal('1');
    expect(getComputedStyle(s).visibility, when).to.equal('visible');
  };
  /** At rest: no other slide is more than half opaque. */
  const expectOthersDim = (i: number, when: string) => {
    h.slides.forEach((s, j) => {
      if (j !== i)
        expect(Number(getComputedStyle(s).opacity), `${when}: ${s.id}`).to.be.at.most(0.5);
    });
  };

  itGL('on load, after each goTo forward and back, and after the overview', async function () {
    this.timeout(40000);
    stage = await createStage(h.options);
    expectCurrent(0, 'on load');
    for (let i = 1; i < h.slides.length; i++) {
      await stage.goTo(i, { direction: 1 });
      expectCurrent(i, `forward to ${PRESET_IDS[i]}`);
    }
    for (let i = h.slides.length - 2; i >= 0; i--) {
      await stage.goTo(i, { direction: -1 });
      expectCurrent(i, `back to ${PRESET_IDS[i]}`);
    }
    await stage.goTo(1, { direction: 1 });
    await stage.overview(true);
    await stage.overview(false);
    expectCurrent(1, 'after the overview');
    // Instant moves too (the element's first placement, reduced-motion jumps).
    await stage.goTo(6, { direction: 1, instant: true });
    expectCurrent(6, 'instant to thanks');
    await stage.goTo(0, { direction: -1, instant: true });
    expectCurrent(0, 'instant to title');
  });

  itGL('no slide but the current one is more than half opaque at rest', async function () {
    this.timeout(20000);
    stage = await createStage(h.options);
    expectOthersDim(0, 'on load');
    // The nearer ×3 slide is hidden outright while it would cover the current one.
    expect(getComputedStyle(h.slides[6]).visibility).to.equal('hidden');
    for (const i of [1, 6, 3, 5]) {
      await stage.goTo(i, { direction: 1 });
      expectOthersDim(i, `at ${PRESET_IDS[i]}`);
    }
    await stage.overview(true);
    await stage.overview(false);
    expectOthersDim(5, 'after the overview');
  });

  // From slide 1, and from the scaled, nearer finale (thanks, ×3): as the current slide it must
  // not be lifted over the others in the overview (it would hide them all), only outlined.
  for (const from of [1, 6]) {
    itGL(
      `the overview from slide ${from} fits every slide in the viewport, each one’s centre showing`,
      async () => {
        stage = await createStage(h.options);
        await stage.goTo(from, { direction: 1, instant: true });
        await stage.overview(true);
        const c = h.container.getBoundingClientRect();
        let left = Infinity;
        let right = -Infinity;
        for (const s of h.slides) {
          const r = s.getBoundingClientRect();
          expect(r.left, s.id).to.be.at.least(Math.max(c.left, 0) - 1);
          expect(r.top, s.id).to.be.at.least(Math.max(c.top, 0) - 1);
          expect(r.right, s.id).to.be.at.most(Math.min(c.right, innerWidth) + 1);
          expect(r.bottom, s.id).to.be.at.most(Math.min(c.bottom, innerHeight) + 1);
          expect(Number(getComputedStyle(s).opacity), s.id).to.equal(1);
          expect(coverAt(s)).to.equal('');
          left = Math.min(left, r.left);
          right = Math.max(right, r.right);
        }
        // Framed, not lost in the middle: the slides span most of the width.
        expect((right - left) / c.width).to.be.above(0.75);
        // The current slide is marked by an outline, not by being lifted; the outlines go after.
        expect(getComputedStyle(h.slides[from]).outlineStyle).to.equal('solid');
        expect(parseFloat(getComputedStyle(h.slides[from]).outlineWidth)).to.be.above(
          parseFloat(getComputedStyle(h.slides[from === 1 ? 2 : 1]).outlineWidth),
        );
        // Back on the slide it left, nothing covers it.
        await stage.overview(false);
        expect(coverAt(h.slides[from])).to.equal('');
        expect(h.slides[from].style.getPropertyValue('outline')).to.equal('');
      },
    );
  }

  itGL('a move cross-fades: the destination is on top, and opaque when it ends', async () => {
    stage = await createStage(h.options);
    const moving = stage.goTo(6, { direction: 1 });
    await wait(400);
    const mid = Number(getComputedStyle(h.slides[6]).opacity);
    expect(mid, 'thanks fades in').to.be.above(0).and.below(1);
    expect(Number(h.slides[6].style.zIndex)).to.equal(h.slides.length);
    await moving;
    expect(getComputedStyle(h.slides[6]).opacity).to.equal('1');
    expect(Number(getComputedStyle(h.slides[0]).opacity)).to.be.at.most(0.5);
  });

  itGL('destroy still restores every slide exactly (opacity, z-index and all)', async () => {
    const before = h.host.outerHTML;
    stage = await createStage(h.options);
    await stage.goTo(3, { direction: 1, instant: true });
    stage.destroy();
    stage = undefined;
    expect(h.host.outerHTML === before).to.equal(true);
  });
});

describe('uvalib-slides 3D stage: taking over moves no layout box', () => {
  let stage: Stage | undefined;
  let h: Harness;
  afterEach(() => {
    stage?.destroy();
    stage = undefined;
    h.host.remove();
  });

  // The element letterboxes its slides (inset 0, margin auto, a 16:9 box smaller than the
  // window). The stage used to pin every slide at the container's corner and transform it back,
  // so the current slide's layout box jumped and Lighthouse counted a layout shift (0.20 on the
  // slides-stage example). It pins each slide where it was laid out instead.
  itGL(
    'pins each slide where it was laid out, so the first slide does not move (no layout shift)',
    async () => {
      h = harness(960, 720);
      const letterbox = document.createElement('style');
      letterbox.textContent = `#host .uvalib-slide { inset: 0; margin: auto; width: 960px; height: 540px; }`;
      h.host.append(letterbox);
      const first = h.slides[0];
      const before = [first.offsetLeft, first.offsetTop];
      const rect = first.getBoundingClientRect();
      expect(before[1]).to.equal(90);
      let shift = 0;
      const observer = new PerformanceObserver((list) => {
        for (const e of list.getEntries()) shift += (e as unknown as { value: number }).value;
      });
      observer.observe({ type: 'layout-shift' });
      stage = await createStage(h.options);
      await stage.goTo(0, { direction: 1, instant: true });
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      observer.disconnect();
      expect([first.offsetLeft, first.offsetTop]).to.deep.equal(before);
      const after = first.getBoundingClientRect();
      expect(Math.round(after.top)).to.equal(Math.round(rect.top));
      expect(Math.round(after.left)).to.equal(Math.round(rect.left));
      expect(shift).to.be.at.most(0.001);
    },
  );

  // The element starts the stage while only the current slide is shown (the others display
  // none), then shows them all and the stage measures again (resize): the others must not move
  // from the corner to the letterbox then (Lighthouse caught section#ask doing it, CLS 0.16).
  itGL(
    'pins slides that were still hidden where the shown one is, so showing them moves nothing',
    async () => {
      h = harness(960, 720);
      const letterbox = document.createElement('style');
      letterbox.textContent = `#host .uvalib-slide { inset: 0; margin: auto; width: 960px; height: 540px; }
      #host:not([data-all]) .uvalib-slide:not(:first-of-type) { display: none; }`;
      h.host.append(letterbox);
      stage = await createStage(h.options);
      await stage.goTo(0, { direction: 1, instant: true });
      const pinned = h.slides.map((s) => s.style.getPropertyValue('top'));
      expect(new Set(pinned).size, pinned.join()).to.equal(1);
      expect(pinned[0]).to.equal('90px');
      let shift = 0;
      const observer = new PerformanceObserver((list) => {
        for (const e of list.getEntries()) shift += (e as unknown as { value: number }).value;
      });
      observer.observe({ type: 'layout-shift' });
      h.host.setAttribute('data-all', '');
      stage.resize();
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      observer.disconnect();
      expect(h.slides.map((s) => s.style.getPropertyValue('top'))).to.deep.equal(pinned);
      expect(shift).to.be.at.most(0.001);
    },
  );
});
