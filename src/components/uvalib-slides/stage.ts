// PLACEHOLDER for agent B's 3D stage (branch feat/slides-stage owns this file): the interface
// <uvalib-slides> calls, with a createStage() that always rejects, so the core builds and
// falls back to its own View Transitions. Replace the whole file with B's at merge.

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
  host: HTMLElement;
  container: HTMLElement;
  slides: HTMLElement[];
  positions: SlidePosition[];
  theme: 'light' | 'navy';
  colors: { navy: string; orange: string; background: string; text: string };
}
export interface Stage {
  goTo(index: number, opts: { direction: 1 | -1; instant?: boolean }): Promise<void>;
  overview(on: boolean): Promise<void>;
  resize(): void;
  setTheme(theme: 'light' | 'navy', colors: StageOptions['colors']): void;
  destroy(): void;
}

export function createStage(options: StageOptions): Promise<Stage> {
  void options;
  return Promise.reject(new Error('uvalib-slides: the 3D stage is not built in this version'));
}
