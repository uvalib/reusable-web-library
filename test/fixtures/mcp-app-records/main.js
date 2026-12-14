// Test fixture for issue #86 (test/mcp-app-host.test.mjs): a new tool result is a new record in
// the same frame; a refusal of the last record's link must not show under the new one.
import '@uvalib/web-components/tokens.css';
import '@uvalib/web-components/base.css';
import { connectMcpApp } from '@uvalib/web-components/mcp-app.js';
import { JITLESS } from '../../../examples/mcp-app/zod-jitless.js'; // before the SDK
import { App } from '@modelcontextprotocol/ext-apps';

const mode = new URLSearchParams(location.search).get('reset') ?? 'none';
const app = new App({ name: 'Record fixture', version: '1.0.0' }, {}, { autoResize: true });
let connection;
app.ontoolresult = (result) => {
  const record = result?.structuredContent ?? {};
  if (mode === 'explicit') connection?.resetLinkStatus();
  document.getElementById('record-title').textContent = record.title ?? '';
  document.getElementById('record-link').href = record.url ?? 'https://search.lib.virginia.edu/';
  window.__records = (window.__records ?? 0) + 1;
};
// Count the host's answers to links, so the test knows when one has been read.
const openLink = app.openLink.bind(app);
app.openLink = async (params) => {
  try {
    return await openLink(params);
  } finally {
    window.__answers = (window.__answers ?? 0) + 1;
  }
};
connection = connectMcpApp(app, {
  ready: app.connect(),
  resetOnToolResult: mode === 'option',
});
window.__fixture = { mode, jitless: JITLESS };
