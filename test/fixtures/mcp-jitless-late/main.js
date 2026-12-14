// Test fixture for issue #88: jitless.js imported after the SDK, too late. zod has already tried
// eval (a CSP violation), and jitless.js says so in the console.
import { App } from '@modelcontextprotocol/ext-apps';
import '@uvalib/web-components/mcp-app/jitless.js';
import { connectMcpApp } from '@uvalib/web-components/mcp-app.js';

const app = new App({ name: 'jitless fixture', version: '1.0.0' }, {}, { autoResize: true });
connectMcpApp(app, { ready: app.connect() });
