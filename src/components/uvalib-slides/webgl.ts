/**
 * WebGL 2 drawn in software (no GPU, a blocked driver, most virtual machines and CI runners)
 * takes hundreds of milliseconds a frame: too slow for the 3D stage. `failIfMajorPerformanceCaveat`
 * catches most of these, but Chromium's SwiftShader through ANGLE passes it, so the renderer's
 * name is checked too.
 */
const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render driver/i;

/** The context's renderer is a known software one. */
export function isSoftwareRenderer(gl: WebGL2RenderingContext): boolean {
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(
    (info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || '',
  );
  return SOFTWARE.test(name);
}
