/**
 * The 3D stage's ambient WebGL scene (private to stage.ts): a calm, low-contrast backdrop in
 * UVA navy and orange that the camera flies through with the slides, so every move has depth
 * and parallax.
 *
 * - a field of fine points, always behind the slides, that sways very slowly;
 * - a faint grid "floor" receding into the fog below the slides;
 * - an arcade of thin round arches behind the slides — a nod to the Lawn's colonnades, never
 *   the Rotunda or any University mark.
 *
 * Nothing flashes or blinks (WCAG 2.3.1): the only motion is a slow sway of a few world units
 * per second, colours never change except on a theme switch, and every layer sits at low
 * opacity and fades into the background colour with distance (fog). The canvas is drawn
 * behind the slides, whose own backgrounds are opaque, so the scene never sits under text.
 */
import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Fog,
  Group,
  LineBasicMaterial,
  LineSegments,
  Points,
  PointsMaterial,
  Scene,
} from 'three';

/** World-space bounds of the slides (design px, y up). */
export interface Bounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface Palette {
  background: Color;
  point: Color;
  accent: Color;
  grid: Color;
  arch: Color;
  pointOpacity: number;
  gridOpacity: number;
  archOpacity: number;
}

export interface Ambient {
  scene: Scene;
  /** Advances the sway (seconds since start) and fits the fog to the camera's focus distance. */
  update(time: number, focusDistance: number, impulse: number): void;
  setPalette(palette: Palette): void;
  dispose(): void;
}

/** A small deterministic PRNG (mulberry32): the same deck always gets the same field. */
function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const POINTS = 1400;
/** Share of the points drawn in the orange accent. */
const ACCENT_SHARE = 0.12;
const GRID_STEP = 600;
const ARCH_SPAN = 900;
const ARCH_SEGMENTS = 16;

export function createAmbient(bounds: Bounds, palette: Palette): Ambient {
  const scene = new Scene();
  const fog = new Fog(palette.background.clone(), 2000, 12000);
  scene.fog = fog;
  const rand = random(0x5eed);
  const width = bounds.maxX - bounds.minX;
  const height = bounds.maxY - bounds.minY;

  // Points: in a wide slab behind every slide (never in front, where they would read as
  // passing over the text even though the canvas is drawn behind it).
  const field = new Group();
  const pointsBack = bounds.minZ - 400;
  const navyPositions: number[] = [];
  const accentPositions: number[] = [];
  for (let i = 0; i < POINTS; i++) {
    const x = bounds.minX - 5000 + rand() * (width + 10000);
    const y = bounds.minY - 3000 + rand() * (height + 6000);
    const z = pointsBack - rand() * 9000;
    (rand() < ACCENT_SHARE ? accentPositions : navyPositions).push(x, y, z);
  }
  const pointGeometry = new BufferGeometry();
  pointGeometry.setAttribute('position', new Float32BufferAttribute(navyPositions, 3));
  const accentGeometry = new BufferGeometry();
  accentGeometry.setAttribute('position', new Float32BufferAttribute(accentPositions, 3));
  const pointMaterial = new PointsMaterial({ size: 7, transparent: true, depthWrite: false });
  const accentMaterial = new PointsMaterial({ size: 8, transparent: true, depthWrite: false });
  field.add(new Points(pointGeometry, pointMaterial), new Points(accentGeometry, accentMaterial));
  scene.add(field);

  // The floor: a grid of lines well below the lowest slide, receding into the fog.
  const floorY = bounds.minY - 1500;
  const gx0 = Math.floor((bounds.minX - 12000) / GRID_STEP) * GRID_STEP;
  const gx1 = Math.ceil((bounds.maxX + 12000) / GRID_STEP) * GRID_STEP;
  const gz0 = Math.floor((bounds.minZ - 20000) / GRID_STEP) * GRID_STEP;
  const gz1 = Math.ceil((bounds.maxZ + 6000) / GRID_STEP) * GRID_STEP;
  const grid: number[] = [];
  for (let x = gx0; x <= gx1; x += GRID_STEP) grid.push(x, floorY, gz0, x, floorY, gz1);
  for (let z = gz0; z <= gz1; z += GRID_STEP) grid.push(gx0, floorY, z, gx1, floorY, z);
  const gridGeometry = new BufferGeometry();
  gridGeometry.setAttribute('position', new Float32BufferAttribute(grid, 3));
  const gridMaterial = new LineBasicMaterial({ transparent: true, depthWrite: false });
  scene.add(new LineSegments(gridGeometry, gridMaterial));

  // The arcade: two rows of round arches on slender columns, standing on the floor behind
  // the slides; the far row is larger and offset by half a bay for parallax.
  const arches: number[] = [];
  const arcade = (z: number, span: number, columnHeight: number, offset: number) => {
    const r = span / 2;
    const x0 = Math.floor((bounds.minX - 6000) / span) * span + offset;
    const x1 = bounds.maxX + 6000;
    const spring = floorY + columnHeight;
    for (let x = x0; x <= x1; x += span) {
      arches.push(x, floorY, z, x, spring, z); // the column at the bay's left
      for (let s = 0; s < ARCH_SEGMENTS; s++) {
        const a0 = Math.PI - (s / ARCH_SEGMENTS) * Math.PI;
        const a1 = Math.PI - ((s + 1) / ARCH_SEGMENTS) * Math.PI;
        const cx = x + r;
        arches.push(cx + r * Math.cos(a0), spring + r * Math.sin(a0), z);
        arches.push(cx + r * Math.cos(a1), spring + r * Math.sin(a1), z);
      }
    }
  };
  arcade(bounds.minZ - 3200, ARCH_SPAN, 1500, 0);
  arcade(bounds.minZ - 7600, ARCH_SPAN * 1.6, 2400, (ARCH_SPAN * 1.6) / 2);
  const archGeometry = new BufferGeometry();
  archGeometry.setAttribute('position', new Float32BufferAttribute(arches, 3));
  const archMaterial = new LineBasicMaterial({ transparent: true, depthWrite: false });
  scene.add(new LineSegments(archGeometry, archMaterial));

  const setPalette = (p: Palette) => {
    fog.color.copy(p.background);
    pointMaterial.color.copy(p.point);
    pointMaterial.opacity = p.pointOpacity;
    accentMaterial.color.copy(p.accent);
    accentMaterial.opacity = p.pointOpacity;
    gridMaterial.color.copy(p.grid);
    gridMaterial.opacity = p.gridOpacity;
    archMaterial.color.copy(p.arch);
    archMaterial.opacity = p.archOpacity;
  };
  setPalette(palette);

  return {
    scene,
    update(time, focusDistance, impulse) {
      // A slow sway (≤ ~25 world units per second) plus a small push in the direction of
      // travel while the camera moves.
      field.position.set(
        Math.sin(time * 0.05) * 160 - impulse * 240,
        Math.cos(time * 0.037) * 90,
        0,
      );
      fog.near = focusDistance * 1.1;
      fog.far = focusDistance * 7;
    },
    setPalette,
    dispose() {
      for (const g of [pointGeometry, accentGeometry, gridGeometry, archGeometry]) g.dispose();
      for (const m of [pointMaterial, accentMaterial, gridMaterial, archMaterial]) m.dispose();
      scene.clear();
    },
  };
}
