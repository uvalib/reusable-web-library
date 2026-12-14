// Test fixture for issue #88: jitless.js first (a bare import), then the SDK. No CSP violation.
import '@uvalib/web-components/mcp-app/jitless.js';
import { App } from '@modelcontextprotocol/ext-apps';
import { connectMcpApp } from '@uvalib/web-components/mcp-app.js';

const app = new App({ name: 'jitless fixture', version: '1.0.0' }, {}, { autoResize: true });
connectMcpApp(app, { ready: app.connect() });
