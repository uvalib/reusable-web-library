// Test fixture for issue #89 (test/mcp-app-host.test.mjs): the visitor pages to a week the data
// lacks (request A, held by the host), then back to a covered week; A's late answer must not
// replace the week shown.
import '@uvalib/web-components/tokens.css';
import '@uvalib/web-components/base.css';
import '@uvalib/web-components/library-weekly-hours.js';
import { JITLESS } from '../../../examples/mcp-app/zod-jitless.js'; // before the SDK
import { App } from '@modelcontextprotocol/ext-apps';

const mode = new URLSearchParams(location.search).get('mode') ?? 'supply';
const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
const addDays = (iso, n) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const sunday = addDays(today, -new Date(`${today}T12:00:00Z`).getUTCDay());
const week = (from) =>
  Array.from({ length: 7 }, (_, i) => ({
    date: addDays(from, i),
    status: 'open',
    open: '08:00',
    close: '20:00',
  }));
/** The simple hours shape for the seven days from `from`. */
const hoursFrom = (from) => ({
  libraries: [
    {
      id: 'clemons',
      name: 'Clemons Library',
      url: 'https://www.library.virginia.edu/libraries/clemons',
      days: week(from),
    },
  ],
});

const hours = document.querySelector('library-weekly-hours');
hours.data = hoursFrom(sunday); // this week only
const seen = (window.__fixture = { mode, jitless: JITLESS, answers: 0, applied: [] });

const app = new App({ name: 'Hours fixture', version: '1.0.0' }, {}, { autoResize: true });
let latest;
hours.addEventListener('uvalib-data-request', async (e) => {
  const asked = (latest = e.detail);
  const { request } = e.detail;
  let result;
  try {
    // e.detail as the arguments: its request id is not enumerable, so it is not sent
    result = await app.callServerTool({ name: 'get_library_hours', arguments: e.detail });
  } catch {
    result = { isError: true };
  }
  const failed = result.isError || !result.structuredContent;
  if (mode === 'supply') {
    seen.applied.push(
      hours.supply(request, failed ? { error: true } : { data: result.structuredContent }),
    );
  } else if (asked === latest) {
    // the README's pattern before issue #89
    if (failed) hours.error = true;
    else {
      hours.error = false;
      hours.data = result.structuredContent;
    }
  }
  seen.answers++;
});
app.connect();
