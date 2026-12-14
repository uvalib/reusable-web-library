// An MCP App view built with @uvalib/web-components (issue #66). The bundler puts this script,
// the components it imports and the two stylesheets into index.html, so the App loads nothing
// at run time: the frame's CSP allows no outside scripts, styles, fonts or requests.
// First, before the MCP Apps SDK: zod (the SDK's schema library) set to jitless, so it never tries
// eval while the SDK loads, which the frame's CSP would report as a violation (issue #88).
import '@uvalib/web-components/mcp-app/jitless.js';
import '@uvalib/web-components/tokens.css';
import '@uvalib/web-components/base.css';
import { connectMcpApp } from '@uvalib/web-components/mcp-app.js';
import '@uvalib/web-components/site-alerts.js';
import '@uvalib/web-components/library-weekly-hours.js';
import '@uvalib/web-components/events-section.js';
import '@uvalib/web-components/uvalib-chip-group.js';
import '@uvalib/web-components/uvalib-card.js';
import '@uvalib/web-components/uvalib-card-grid.js';
import '@uvalib/web-components/uvalib-pager.js';
import '@uvalib/web-components/uvalib-metadata.js';
import '@uvalib/web-components/uvalib-citation.js';
import '@uvalib/web-components/uvalib-dialog.js';
import { availabilityStatus, uniqueAuthors } from '@uvalib/web-components/catalog.js';
import '@uvalib/web-components/uvalib-copy.js';
import { App } from '@modelcontextprotocol/ext-apps';
import { demoData } from './demo-data.js';

/**
 * Show a tool result: the MCP server passes the upstream JSON straight through (alerts.json,
 * the library website's JSON:API library list and LibCal's hours, LibCal's events), and each
 * element takes it as its `data`.
 */
export function render({ alerts, hours, events, citations, record }) {
  const $ = (selector) => document.querySelector(selector);
  if (record !== undefined) {
    // a catalog record (Virgo's fields): each person once, and the availability as a badge,
    // always set as text
    const authors = $('#record-authors');
    authors.textContent = uniqueAuthors(record).join('; ');
    authors.hidden = !authors.textContent;
    const { label, className } = availabilityStatus(record);
    const badge = $('#record-availability > .uvalib-badge');
    badge.className = className;
    badge.textContent = label;
    $('#record-availability').hidden = !label;
  }
  if (alerts !== undefined) $('site-alerts').data = alerts;
  if (hours !== undefined) $('library-weekly-hours').data = hours;
  if (events !== undefined) $('events-section').data = events;
  if (citations !== undefined) $('uvalib-citation').citations = citations;
}

/** Say something in the App's status (a polite live region): `''` clears it. */
function say(text, variant = 'info') {
  const status = document.getElementById('app-status');
  status.replaceChildren();
  if (!text) return;
  const p = document.createElement('p');
  p.className = `uvalib-message uvalib-message--${variant}`;
  p.textContent = text;
  status.append(p);
}

// Opened on its own (not in a frame): show the demo data, and links work as on any page.
const standalone = window.parent === window;
if (standalone) render(demoData());

// The MCP Apps SDK (@modelcontextprotocol/ext-apps on npm). test/mcp-app-host.test.mjs runs this
// App in the fake host from @uvalib/web-components/testing (fakeMcpHost).
const app = new App({ name: 'UVA Library', version: '1.0.0' }, {}, { autoResize: true });
let connected = false;
let fromHost = false;
app.ontoolresult = (result) => {
  fromHost = true;
  if (result?.structuredContent && !result.isError) {
    say('');
    render(result.structuredContent);
  } else {
    say(
      'This view has nothing to show for that answer. The conversation has what the library found.',
    );
  }
};

// An element needs data it was not given (another week, Retry): ask the server, and answer the
// element with supply(request, …) (issue #89): { data }, or { error } when the call fails (it
// throws, or the result has isError), which shows the element's error state (its Retry asks
// again; without it the week would wait 30 seconds before giving up). The element ignores an
// answer it no longer wants: the visitor paged on, or back to a week it already has.
document.addEventListener('uvalib-data-request', async (e) => {
  const el = e.target;
  const { request, reason, ...range } = e.detail;
  const key = el.localName === 'events-section' ? 'events' : 'hours';
  let answer;
  try {
    const result = await app.callServerTool({
      name: key === 'events' ? 'get_library_events' : 'get_library_hours',
      arguments: { reason, ...range },
    });
    const data = result.isError ? undefined : result.structuredContent?.[key];
    answer = data === undefined ? { error: true } : { data };
  } catch {
    answer = { error: true };
  }
  el.supply(request, answer);
});

// The host's theme (the system's until it answers) and safe-area insets (--uva-safe-area-*,
// which index.html pads <main> by); every link: pages to app.openLink, files the App holds (a data:
// link with download, such as <uvalib-qr>'s download()) to app.downloadFile as an MCP embedded
// resource; a refusal said in #app-status (it has data-uva-link-status); javascript: links never
// run (issue #77). Opened on its own (not in a frame), the page's links work as usual.
const ready = app.connect();
// Each tool result is a new view: a late refusal of the last one's link is not shown under it (issue #86).
if (!standalone) connectMcpApp(app, { ready, resetOnToolResult: true });

// Connect. A slow host still connects (no timeout): until it answers, after a moment, the demo data
// shows, marked as sample data, and the host's result replaces it.
const sample = standalone
  ? null
  : setTimeout(() => {
      if (connected || fromHost) return;
      render(demoData());
      say('Sample data: no MCP host has answered yet.');
    }, 1500);
ready.then(
  () => {
    connected = true;
  },
  () => {
    // No host (opened on its own, or the handshake failed): the demo data stays.
    clearTimeout(sample);
    if (!fromHost && !standalone) render(demoData());
  },
);
