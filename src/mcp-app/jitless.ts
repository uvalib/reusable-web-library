/**
 * Zod without eval, before the MCP Apps SDK loads (issue #88). Import it first in an App's entry
 * script, before `@modelcontextprotocol/ext-apps` and anything else that uses zod:
 *
 *   import '@uvalib/web-components/mcp-app/jitless.js'; // first
 *   import { App } from '@modelcontextprotocol/ext-apps';
 *
 * The SDK validates messages with zod 4. When its schemas are built, as its modules load, zod
 * checks whether it may compile validators by trying `new Function('')`, before the SDK's own
 * `App` constructor turns that off. Under an App frame's CSP (no `'unsafe-eval'`) the attempt is
 * caught, but the browser still reports a `securitypolicyviolation` (`script-src eval`), so a
 * test asserting no CSP violations fails and hosts may log it. With zod's `jitless` set first,
 * zod never tries.
 *
 * It imports nothing (this package does not depend on zod): zod 4 keeps its configuration on
 * `globalThis.__zod_globalConfig` and, when it loads, keeps an object already there, so setting
 * `jitless` on it here works whichever copy of zod the SDK resolves. (A zod 4 release that kept
 * its configuration in the module instead needs `import { config } from 'zod/v4';
 * config({ jitless: true })` in a module of your own, imported first.) If zod has already loaded
 * when this module runs, the import order is wrong: it warns once in the console.
 *
 * The package lists this file in `sideEffects`, so a bare import is kept. A bundler set to treat
 * every package as free of side effects would drop it: then use `JITLESS` (below) somewhere.
 */

interface ZodGlobalConfig {
  jitless?: boolean;
}

const scope = globalThis as { __zod_globalConfig?: ZodGlobalConfig };
// zod's core sets `__zod_globalConfig` when it loads: here already, without jitless, means zod
// came first, and the SDK's schemas may already have probed eval.
const late = scope.__zod_globalConfig !== undefined && scope.__zod_globalConfig.jitless !== true;
(scope.__zod_globalConfig ??= {}).jitless = true;
if (late)
  console.warn(
    "@uvalib/web-components/mcp-app/jitless.js: zod loaded before it, and may already have tried eval (a CSP violation in an MCP App frame). Import it first, before '@modelcontextprotocol/ext-apps' and anything else that uses zod.",
  );

/** `true` once zod's `jitless` is set. Use it (e.g. in a check) if your bundler drops bare imports. */
export const JITLESS: boolean = scope.__zod_globalConfig.jitless === true;
