/**
 * `<uvalib-slides effects="stage">`: an impress.js-like 3D journey between slides, loaded by
 * the element with a dynamic `import()` only when the effect is asked for, motion is allowed
 * and the deck is presenting. three.js lives only in this chunk.
 *
 * How it works:
 *
 * - **Slides stay real HTML, where they are.** Each slide is placed in 3D with its own CSS
 *   `transform: matrix3d(…)` — the full camera projection (viewport × projection × view × model),
 *   the same matrix a CSS3DRenderer or HTML-in-Canvas would compute — so the browser does the
 *   perspective divide and the slides keep links, text selection, focus, find-in-page and the
 *   accessibility tree. Nothing is reparented (CSS3DRenderer moves elements into its own DOM,
 *   which would take light-DOM slides out of the element's slots and its page styles), so
 *   `destroy()` only has to restore each slide's `style` attribute. When the camera faces a
 *   slide head-on (always, at rest on it) the matrix is affine and is written as a 2D
 *   `matrix()`, so text rasterises crisply.
 * - **Behind them, one transparent WebGL canvas** (in the container A provides) draws a calm
 *   ambient scene with the same camera, so slides and scene move together with real parallax.
 * - **The camera** flies between slides on an eased path (0.8 s for neighbours, up to 1.2 s for
 *   long trips) that pulls back a little mid-flight, as impress.js's zoom does.
 *
 * Rendering happens only while the camera moves or while the ambient sway runs; the sway pauses
 * while the tab is hidden and whenever `prefers-reduced-motion: reduce` matches (checked live:
 * a move in progress then jumps to its end).
 *
 * HTML-in-Canvas (`<canvas content="drawable">`, `THREE.HTMLTexture`) is deliberately not used:
 * it needs the slides to become children of the canvas (reparenting, as above), cannot draw
 * cross-origin iframes — which decks embed — and is Chromium-only; the visual gain (slides as
 * textures with lighting or blur) would cost legibility, which a talk can't spare.
 */
import {
  Color,
  MathUtils,
  Matrix4,
  PerspectiveCamera,
  Quaternion,
  Vector3,
  WebGLRenderer,
  Euler,
} from 'three';
import { createAmbient, type Ambient, type Bounds, type Palette } from './stage-scene.js';

export interface SlidePosition {
  x: number;
  y: number;
  z: number;
  rotate: number;
  rotateX: number;
  rotateY: number;
  scale: number;
}
export interface StageOptions {
  host: HTMLElement; // the <uvalib-slides> element
  container: HTMLElement; // an empty element A provides, sized to the viewport, behind/around the slides
  slides: HTMLElement[]; // the slide elements (A keeps them in the DOM; B may move them into its renderer's layer)
  positions: SlidePosition[]; // one per slide, from data-* or auto-layout
  theme: 'light' | 'navy';
  colors: { navy: string; orange: string; background: string; text: string }; // resolved from tokens by A
}
export interface Stage {
  goTo(index: number, opts: { direction: 1 | -1; instant?: boolean }): Promise<void>; // resolves when the move ends
  overview(on: boolean): Promise<void>; // show all slides (impress's overview), or return to the current one
  resize(): void;
  setTheme(theme: 'light' | 'navy', colors: StageOptions['colors']): void;
  destroy(): void; // restore the slides to A's normal layout, remove canvases and listeners
}

/** The design stage: positions are px on a 1920×1080 slide. */
const DESIGN_W = 1920;
const DESIGN_H = 1080;
const FOV = 40;
const NEAR = 10;
/** Move durations (ms): neighbours, then the longest trip. */
const NEAR_MS = 800;
const FAR_MS = 1200;
/** Ambient frames are drawn at about 30 fps; camera moves at the display's rate. */
const AMBIENT_FRAME_MS = 32;
/** Margin around all slides in the overview. */
const OVERVIEW_MARGIN = 1.12;

interface Pose {
  position: Vector3;
  quaternion: Quaternion;
  /** Distance from the camera to what it looks at (the fog is fitted to it). */
  focus: number;
}

interface SlideState {
  el: HTMLElement;
  /** The `style` attribute before the stage touched it (null: none). */
  style: string | null;
  /** Layout size (CSS px) and offset from the container's top-left before any transform. */
  w: number;
  h: number;
  ox: number;
  oy: number;
  center: Vector3;
  quaternion: Quaternion;
  scale: number;
  /** Unit square (−0.5…0.5, y up) → world. */
  model: Matrix4;
  corners: Vector3[];
}

interface Tween {
  from: Pose;
  to: Pose;
  start: number;
  duration: number;
  /** How far the camera pulls back mid-flight (world units). */
  lift: number;
  direction: 1 | -1;
  resolve: () => void;
}

/** Test-only internals (not part of the element's contract). */
export interface StageInternals {
  renderer: WebGLRenderer;
  canvas: HTMLCanvasElement;
  /** A frame is scheduled (the camera moves or the ambient sway runs). */
  running(): boolean;
  /** The ambient sway is allowed now (tab visible, motion not reduced, context alive). */
  ambient(): boolean;
  /** Frames drawn so far. */
  frames(): number;
  clearColor(): string;
}
const internals = new WeakMap<Stage, StageInternals>();
/** @internal For tests. */
export function stageInternals(stage: Stage): StageInternals | undefined {
  return internals.get(stage);
}

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

function color(value: string, fallback: string): Color {
  const c = new Color(fallback);
  try {
    if (value) c.setStyle(value);
  } catch {
    /* keep the fallback */
  }
  return c;
}

function paletteFor(theme: 'light' | 'navy', colors: StageOptions['colors']): Palette {
  const navy = color(colors.navy, '#232d4b');
  const orange = color(colors.orange, '#e57200');
  const white = new Color('#ffffff');
  const black = new Color('#000000');
  if (theme === 'navy') {
    // Deep navy, a step darker than the navy slides so their edges read; faint orange.
    return {
      background: navy.clone().lerp(black, 0.45),
      point: navy.clone().lerp(white, 0.55),
      accent: orange,
      grid: navy.clone().lerp(white, 0.4),
      arch: orange,
      pointOpacity: 0.4,
      gridOpacity: 0.2,
      archOpacity: 0.2,
    };
  }
  // White with a very light navy tint, so white slides stand out from it.
  return {
    background: white.clone().lerp(navy, 0.06),
    point: navy,
    accent: orange,
    grid: navy,
    arch: orange,
    pointOpacity: 0.3,
    gridOpacity: 0.09,
    archOpacity: 0.22,
  };
}

/** impress.js positions (y down, rotations in degrees) → a world pose (y up). */
function slidePose(p: SlidePosition | undefined, i: number) {
  const pos = {
    x: Number.isFinite(p?.x) ? p!.x : i * DESIGN_W * 1.2,
    y: Number.isFinite(p?.y) ? p!.y : 0,
    z: Number.isFinite(p?.z) ? p!.z : 0,
    rotate: Number.isFinite(p?.rotate) ? p!.rotate : 0,
    rotateX: Number.isFinite(p?.rotateX) ? p!.rotateX : 0,
    rotateY: Number.isFinite(p?.rotateY) ? p!.rotateY : 0,
    scale: p && Number.isFinite(p.scale) && p.scale > 0 ? p.scale : 1,
  };
  // CSS's axes are three's with y flipped (S = diag(1, −1, 1)); S·Rx(a)·S = Rx(−a),
  // S·Ry(a)·S = Ry(a), S·Rz(a)·S = Rz(−a). impress applies rotateX, then Y, then Z.
  const quaternion = new Quaternion().setFromEuler(
    new Euler(
      MathUtils.degToRad(-pos.rotateX),
      MathUtils.degToRad(pos.rotateY),
      MathUtils.degToRad(-pos.rotate),
      'XYZ',
    ),
  );
  return { center: new Vector3(pos.x, -pos.y, pos.z), quaternion, scale: pos.scale };
}

export async function createStage(options: StageOptions): Promise<Stage> {
  const { container, slides, positions } = options;
  if (!slides.length) throw new Error('uvalib-slides stage: no slides');

  // WebGL 2 (three.js needs it). Create the context ourselves so a missing one rejects
  // quietly instead of three logging an error.
  const canvas = document.createElement('canvas');
  let gl: WebGL2RenderingContext | null = null;
  try {
    gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      powerPreference: 'low-power',
    });
  } catch {
    gl = null;
  }
  if (!gl) throw new Error('uvalib-slides stage: WebGL 2 is unavailable');
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
  } catch (e) {
    throw new Error(`uvalib-slides stage: WebGL failed (${(e as Error).message})`);
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  canvas.setAttribute('aria-hidden', 'true');
  canvas.setAttribute('part', 'stage-canvas');
  canvas.style.cssText =
    'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;';
  const containerStyle = container.getAttribute('style');
  if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
  container.append(canvas);

  // Slides in world space.
  const states: SlideState[] = slides.map((el, i) => {
    const { center, quaternion, scale } = slidePose(positions[i], i);
    const model = new Matrix4().compose(
      center,
      quaternion,
      new Vector3(DESIGN_W * scale, DESIGN_H * scale, 1),
    );
    const corners = [
      [-0.5, -0.5],
      [0.5, -0.5],
      [0.5, 0.5],
      [-0.5, 0.5],
    ].map(([x, y]) => new Vector3(x, y, 0).applyMatrix4(model));
    return {
      el,
      style: el.getAttribute('style'),
      w: 0,
      h: 0,
      ox: 0,
      oy: 0,
      center,
      quaternion,
      scale,
      model,
      corners,
    };
  });
  const bounds: Bounds = {
    minX: Infinity,
    maxX: -Infinity,
    minY: Infinity,
    maxY: -Infinity,
    minZ: Infinity,
    maxZ: -Infinity,
  };
  for (const s of states)
    for (const c of s.corners) {
      bounds.minX = Math.min(bounds.minX, c.x);
      bounds.maxX = Math.max(bounds.maxX, c.x);
      bounds.minY = Math.min(bounds.minY, c.y);
      bounds.maxY = Math.max(bounds.maxY, c.y);
      bounds.minZ = Math.min(bounds.minZ, c.z);
      bounds.maxZ = Math.max(bounds.maxZ, c.z);
    }

  let palette = paletteFor(options.theme, options.colors);
  const ambient: Ambient = createAmbient(bounds, palette);
  const camera = new PerspectiveCamera(FOV, 16 / 9, NEAR, 1e6);
  const applyPalette = () => {
    renderer.setClearColor(palette.background, 1);
    // Also the canvas's own background, for a lost context.
    canvas.style.background = `#${palette.background.getHexString()}`;
  };
  applyPalette();

  let cw = 1;
  let ch = 1;
  let current = 0;
  let inOverview = false;
  let tween: Tween | null = null;
  let raf = 0;
  let lastAmbient = 0;
  let frames = 0;
  let destroyed = false;
  let contextLost = false;
  let impulse = 0;
  const t0 = performance.now();
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Scratch objects: no allocation per frame or per goTo.
  const viewProjection = new Matrix4();
  const viewport = new Matrix4();
  const m = new Matrix4();
  const normalise = new Matrix4();
  const shift = new Matrix4();
  const v = new Vector3();
  const back = new Vector3();
  const depths: number[] = [];

  /** The camera distance that fits a w×h (world) rectangle facing it into the container. */
  const fitDistance = (w: number, h: number) => {
    const tanHalf = Math.tan(MathUtils.degToRad(FOV / 2));
    return Math.max(h / 2 / tanHalf, w / 2 / (tanHalf * camera.aspect));
  };

  const slideTarget = (i: number, out: Pose): Pose => {
    const s = states[i];
    const d = fitDistance(DESIGN_W * s.scale, DESIGN_H * s.scale);
    out.position.set(0, 0, d).applyQuaternion(s.quaternion).add(s.center);
    out.quaternion.copy(s.quaternion);
    out.focus = d;
    return out;
  };
  const overviewTarget = (out: Pose): Pose => {
    const w = (bounds.maxX - bounds.minX) * OVERVIEW_MARGIN;
    const h = (bounds.maxY - bounds.minY) * OVERVIEW_MARGIN;
    const d = fitDistance(w, h);
    out.position.set(
      (bounds.minX + bounds.maxX) / 2,
      (bounds.minY + bounds.maxY) / 2,
      bounds.maxZ + d,
    );
    out.quaternion.identity();
    out.focus = d;
    return out;
  };
  const newPose = (): Pose => ({ position: new Vector3(), quaternion: new Quaternion(), focus: 1 });
  const target = newPose();
  const fromPose = newPose();
  const toPose = newPose();
  let focus = 1;

  const setCamera = (p: Pose) => {
    camera.position.copy(p.position);
    camera.quaternion.copy(p.quaternion);
    focus = p.focus;
  };

  /** Measures every slide's layout box (as A lays it out) and its offset from the container. */
  const measure = () => {
    const c = container.getBoundingClientRect();
    cw = Math.max(1, c.width);
    ch = Math.max(1, c.height);
    // Fallback size for a slide with no box: 16:9 fitted into the container.
    const fit = Math.min(cw / DESIGN_W, ch / DESIGN_H);
    for (const s of states) restoreStyle(s);
    for (const s of states) {
      s.w = s.el.offsetWidth || DESIGN_W * fit;
      s.h = s.el.offsetHeight || DESIGN_H * fit;
    }
    for (const s of states) {
      const st = s.el.style;
      for (const [k, val] of [
        ['position', 'absolute'],
        ['left', '0px'],
        ['top', '0px'],
        ['right', 'auto'],
        ['bottom', 'auto'],
        ['margin', '0px'],
        ['box-sizing', 'border-box'],
        ['width', `${s.w}px`],
        ['height', `${s.h}px`],
        ['max-width', 'none'],
        ['max-height', 'none'],
        ['transform', 'none'],
        ['transform-origin', '0px 0px'],
        ['translate', 'none'],
        ['rotate', 'none'],
        ['scale', 'none'],
      ] as const)
        st.setProperty(k, val, 'important');
    }
    for (const s of states) {
      const r = s.el.getBoundingClientRect();
      s.ox = r.left - c.left;
      s.oy = r.top - c.top;
    }
    renderer.setSize(cw, ch, false);
    camera.aspect = cw / ch;
    const farthest = overviewTarget(target).focus;
    camera.far = Math.max(60000, farthest * 4);
    camera.updateProjectionMatrix();
  };

  const restoreStyle = (s: SlideState) => {
    // Through the attribute, not the CSSOM: Chromium can re-serialise a CSSOM-edited inline
    // style into the attribute after a plain removeAttribute (leaving style="").
    s.el.setAttribute('style', s.style ?? '');
    if (s.style === null) s.el.removeAttribute('style');
  };

  /** Writes each slide's projected transform for the current camera. */
  const placeSlides = () => {
    camera.updateMatrixWorld();
    viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    // Clip space → container CSS px (y down).
    viewport.set(cw / 2, 0, 0, cw / 2, 0, -ch / 2, 0, ch / 2, 0, 0, 1, 0, 0, 0, 0, 1);
    depths.length = 0;
    for (const s of states) {
      // Element px (y down, origin top-left) → unit square (y up, centred).
      normalise.set(1 / s.w, 0, 0, -0.5, 0, -1 / s.h, 0, 0.5, 0, 0, 1, 0, 0, 0, 0, 1);
      shift.makeTranslation(-s.ox, -s.oy, 0);
      m.multiplyMatrices(shift, viewport)
        .multiply(viewProjection)
        .multiply(s.model)
        .multiply(normalise);
      // Behind the camera (or through the near plane): CSS can't clip it, so hide it.
      let behind = false;
      for (const c of s.corners) {
        v.copy(c).applyMatrix4(camera.matrixWorldInverse);
        if (v.z > -NEAR * 2) behind = true;
      }
      v.copy(s.center).applyMatrix4(camera.matrixWorldInverse);
      depths.push(-v.z);
      const e = m.elements;
      const st = s.el.style;
      st.setProperty('visibility', behind ? 'hidden' : 'visible', 'important');
      // Head-on (no perspective terms): an exact 2D matrix keeps text crisp.
      const scale = Math.abs(e[15]) || 1;
      if (Math.abs(e[3] / scale) < 1e-9 && Math.abs(e[7] / scale) < 1e-9) {
        const k = e[15];
        st.setProperty(
          'transform',
          `matrix(${e[0] / k},${e[1] / k},${e[4] / k},${e[5] / k},${e[12] / k},${e[13] / k})`,
          'important',
        );
      } else {
        st.setProperty('transform', `matrix3d(${e.join(',')})`, 'important');
      }
    }
    // Nearer slides on top (the slides aren't in one 3D rendering context).
    const order = states.map((_, i) => i).sort((a, b) => depths[b] - depths[a]);
    order.forEach((i, rank) =>
      states[i].el.style.setProperty('z-index', String(rank + 1), 'important'),
    );
  };

  /** A frame was skipped while the tab was hidden: draw one when it shows again. */
  let stale = false;
  const draw = (now: number) => {
    if (document.hidden || contextLost) {
      stale = true;
      return;
    }
    stale = false;
    ambient.update((now - t0) / 1000, focus, impulse);
    renderer.render(ambient.scene, camera);
    frames++;
  };

  const ambientAllowed = () => !document.hidden && !reduced.matches && !contextLost && !destroyed;

  const schedule = () => {
    if (!raf && !destroyed && (tween || ambientAllowed())) raf = requestAnimationFrame(frame);
  };

  const finishTween = () => {
    if (!tween) return;
    const t = tween;
    tween = null;
    impulse = 0;
    setCamera(t.to);
    for (const s of states) s.el.style.removeProperty('will-change');
    placeSlides();
    t.resolve();
  };

  const frame = (now: number) => {
    raf = 0;
    if (destroyed) return;
    if (tween) {
      const t = Math.min(1, (now - tween.start) / tween.duration);
      const k = easeInOutCubic(t);
      camera.position.lerpVectors(tween.from.position, tween.to.position, k);
      camera.quaternion.slerpQuaternions(tween.from.quaternion, tween.to.quaternion, k);
      const arc = Math.sin(Math.PI * k);
      back.set(0, 0, 1).applyQuaternion(camera.quaternion);
      camera.position.addScaledVector(back, tween.lift * arc);
      focus = MathUtils.lerp(tween.from.focus, tween.to.focus, k) + tween.lift * arc;
      impulse = tween.direction * arc;
      if (t >= 1) finishTween();
      else placeSlides();
      draw(now);
    } else if (ambientAllowed() && now - lastAmbient >= AMBIENT_FRAME_MS) {
      lastAmbient = now;
      draw(now);
    }
    schedule();
  };

  /** Moves the camera to `to`; resolves when it arrives (or is superseded). */
  const move = (to: Pose, direction: 1 | -1, instant: boolean, steps: number): Promise<void> => {
    if (destroyed) return Promise.resolve();
    // A move in progress is superseded: it resolves now and the new one starts from here.
    if (tween) {
      const t = tween;
      tween = null;
      t.resolve();
    }
    if (instant || reduced.matches || document.hidden || contextLost) {
      setCamera(to);
      placeSlides();
      draw(performance.now());
      schedule();
      return Promise.resolve();
    }
    fromPose.position.copy(camera.position);
    fromPose.quaternion.copy(camera.quaternion);
    fromPose.focus = focus;
    toPose.position.copy(to.position);
    toPose.quaternion.copy(to.quaternion);
    toPose.focus = to.focus;
    const distance = fromPose.position.distanceTo(toPose.position);
    const reach = Math.max(1, Math.min(fromPose.focus, toPose.focus));
    const ratio = distance / reach;
    const duration =
      steps <= 1 && ratio < 2.5 ? NEAR_MS : Math.min(FAR_MS, NEAR_MS + 120 * Math.log2(1 + ratio));
    // Pull back mid-flight on longer trips so the journey reads as travel, not a pan.
    const lift = ratio > 0.4 ? Math.min(distance * 0.3, reach * 1.2) : 0;
    for (const s of states) s.el.style.setProperty('will-change', 'transform');
    return new Promise<void>((resolve) => {
      tween = {
        from: fromPose,
        to: toPose,
        start: performance.now(),
        duration,
        lift,
        direction,
        resolve,
      };
      schedule();
    });
  };

  const onVisibility = () => {
    if (document.hidden) {
      finishTween();
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    } else {
      if (stale) draw(performance.now());
      schedule();
    }
  };
  const onMotion = () => {
    if (reduced.matches) finishTween();
    schedule();
  };
  const onContextLost = (e: Event) => {
    e.preventDefault();
    contextLost = true;
  };
  const onContextRestored = () => {
    contextLost = false;
    draw(performance.now());
    schedule();
  };
  let resizeQueued = false;
  const observer = new ResizeObserver(() => {
    if (resizeQueued) return;
    resizeQueued = true;
    requestAnimationFrame(() => {
      resizeQueued = false;
      if (!destroyed) stage.resize();
    });
  });

  const stage: Stage = {
    goTo(index, { direction, instant = false }) {
      const i = Math.max(0, Math.min(states.length - 1, Math.trunc(index) || 0));
      const steps = inOverview ? 2 : Math.abs(i - current);
      current = i;
      inOverview = false;
      return move(slideTarget(i, target), direction === -1 ? -1 : 1, instant, steps);
    },
    overview(on) {
      inOverview = on;
      return move(on ? overviewTarget(target) : slideTarget(current, target), 1, false, 2);
    },
    resize() {
      if (destroyed) return;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      const moving = tween;
      measure();
      if (moving) {
        // Re-aim the move in progress at the refitted target.
        const to = inOverview ? overviewTarget(target) : slideTarget(current, target);
        moving.to.position.copy(to.position);
        moving.to.focus = to.focus;
        placeSlides();
      } else {
        setCamera(inOverview ? overviewTarget(target) : slideTarget(current, target));
        placeSlides();
      }
      draw(performance.now());
    },
    setTheme(theme, colors) {
      palette = paletteFor(theme, colors);
      ambient.setPalette(palette);
      applyPalette();
      if (!destroyed) draw(performance.now());
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      if (tween) {
        const t = tween;
        tween = null;
        t.resolve();
      }
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      reduced.removeEventListener('change', onMotion);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      for (const s of states) restoreStyle(s);
      ambient.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      if (containerStyle === null) container.removeAttribute('style');
      else container.setAttribute('style', containerStyle);
      internals.delete(stage);
    },
  };

  document.addEventListener('visibilitychange', onVisibility);
  reduced.addEventListener('change', onMotion);
  canvas.addEventListener('webglcontextlost', onContextLost);
  canvas.addEventListener('webglcontextrestored', onContextRestored);

  measure();
  setCamera(slideTarget(0, target));
  placeSlides();
  draw(performance.now());
  observer.observe(container);
  schedule();

  internals.set(stage, {
    renderer,
    canvas,
    running: () => raf !== 0,
    ambient: ambientAllowed,
    frames: () => frames,
    clearColor: () => `#${renderer.getClearColor(new Color()).getHexString()}`,
  });
  return stage;
}
