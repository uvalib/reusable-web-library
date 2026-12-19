/**
 * The look of a floor's drawing (LibCal's map, drawing.ts), for the structural rules: `host` is
 * `:host` or the tag.
 *
 * - Muted: the drawing at `--uvalib-floorplan-drawing-opacity` (0.8: its walls still 7:1 on the
 *   paper), with an optional `--uvalib-floorplan-drawing-filter` (`saturate(.5)`, say).
 * - Light paper in both schemes (the drawing's own colours are dark on light), dimmed in dark
 *   mode: `--uvalib-floorplan-paper`.
 * - Hotspots with a role (`markDrawingRoles`, from the floor's places) outlined in
 *   `--uvalib-floorplan-drawing-line`, each role with its own line, so none is told by colour.
 * - Forced colours: Canvas shapes outlined in CanvasText, the roles' lines kept.
 *
 * Every value is the component's own: nothing from a drawing or its data reaches the CSS.
 */
export function drawingTheme(host: string): string {
  const d = `${host} .fp-drawing`;
  const role = (...names: string[]) => names.map((n) => `${d} [data-role=${n}]`).join();
  // Compact: the build leaves template strings as they are.
  return `
${host} :is(.fp-paper,.fp-drawing){forced-color-adjust:none;pointer-events:none}
${host} .fp-paper{fill:var(--uvalib-floorplan-paper,#fff)}
@supports (color:light-dark(#000,#fff)){${host} .fp-paper{fill:var(--uvalib-floorplan-paper,light-dark(#fff,#d0d0d0))}}
${d}{opacity:var(--uvalib-floorplan-drawing-opacity,.8);filter:var(--uvalib-floorplan-drawing-filter,none)}
${d} [data-role]{stroke:var(--uvalib-floorplan-drawing-line,#4b5563);stroke-width:2px}
${d} [data-role],${d} [data-role] *{vector-effect:non-scaling-stroke}
${role('bookable')}{stroke-width:3px}
${role('study')}{stroke-dasharray:8 4}
${role('stacks')}{stroke-width:3px;stroke-dasharray:0 5;stroke-linecap:round}
${role('service')}{stroke-dasharray:10 3 2 3}
${role('place', 'resource', 'entrance')}{stroke-width:1px}
@media (prefers-contrast:more){${d}{opacity:1}}
@media (forced-colors:active){
${host} .fp-paper{fill:Canvas}
${d}{opacity:1;filter:none;--uvalib-floorplan-drawing-line:CanvasText}
${d},${d} [fill]:not([fill=none]){fill:Canvas}
${d} :not(g){stroke:CanvasText;stroke-width:1px;vector-effect:non-scaling-stroke}
}
`;
}
