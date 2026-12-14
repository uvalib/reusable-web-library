// Test fixture for test/mcp-app-host.test.mjs (issue #85): a transparent App wired with
// connectMcpApp and hostStyles: 'check-only' (UVA's colours, the page see-through where they meet
// WCAG AA on the host's backgrounds), connected to fakeMcpHost through the MCP Apps SDK.
import '@uvalib/web-components/tokens.css';
import '@uvalib/web-components/base.css';
import { connectMcpApp } from '@uvalib/web-components/mcp-app.js';
import '@uvalib/web-components/uvalib-chip-group.js';
import { JITLESS } from '../../../examples/mcp-app/zod-jitless.js';
import { App } from '@modelcontextprotocol/ext-apps';

if (!JITLESS) console.warn('zod is not jitless');
const app = new App({ name: 'UVA Library (fixture)', version: '1.0.0' }, {}, { autoResize: true });
connectMcpApp(app, { ready: app.connect(), hostStyles: 'check-only' });
