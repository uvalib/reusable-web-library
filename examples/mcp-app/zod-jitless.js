// Imported before the MCP Apps SDK: zod (the SDK's schema library) otherwise probes `Function('')`
// while the SDK's modules load, before the SDK's own App constructor turns that off, and the
// frame's CSP (no 'unsafe-eval') reports the probe as a violation. jitless validation needs no eval.
// main.js imports and uses JITLESS (not a bare `import './zod-jitless.js'`): a package whose
// "sideEffects" list leaves this file out, like this one, would otherwise drop it from the bundle.
import { config } from 'zod/v4';

export const JITLESS = config({ jitless: true }).jitless === true;
