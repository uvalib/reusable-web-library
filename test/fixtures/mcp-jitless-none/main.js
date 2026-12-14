// Test fixture for issue #88, the control: the SDK without jitless.js. zod tries eval while the
// SDK loads, and the frame's CSP reports it. ?unsafe=1 creates the App with allowUnsafeEval: true
// (zod stays non-jitless), which connectMcpApp can tell and warns about.
import { App } from '@modelcontextprotocol/ext-apps';
import { connectMcpApp } from '@uvalib/web-components/mcp-app.js';

const allowUnsafeEval = new URLSearchParams(location.search).has('unsafe');
const app = new App(
  { name: 'jitless fixture', version: '1.0.0' },
  {},
  { autoResize: true, allowUnsafeEval },
);
connectMcpApp(app, { ready: app.connect() });
