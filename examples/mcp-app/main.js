// An MCP App view built with @uvalib/web-components (issue #66). The bundler puts this script,
// the components it imports and the two stylesheets into index.html, so the App loads nothing
// at run time: the frame's CSP allows no outside scripts, styles, fonts or requests.
import '@uvalib/web-components/tokens.css';
import '@uvalib/web-components/base.css';
import { setColorScheme } from '@uvalib/web-components/base.js';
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
import { JITLESS } from './zod-jitless.js'; // before the SDK (see that file)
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

// Until the host says otherwise, follow the visitor's system setting.
setColorScheme('system');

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
if (!JITLESS) console.warn('zod is not jitless: the strict CSP will report an eval probe');
const app = new App({ name: 'UVA Library', version: '1.0.0' }, {}, { autoResize: true });
let connected = false;
let fromHost = false;

/** The host's theme and safe-area insets: the view's root is padded by the insets, on top of its
 * own padding (read again each time, so a stylesheet's padding is never frozen). */
function applyContext(ctx) {
  if (!ctx) return;
  if ('theme' in ctx) setColorScheme(ctx.theme);
  if ('safeAreaInsets' in ctx) {
    const main = document.querySelector('main');
    for (const side of ['top', 'right', 'bottom', 'left'])
      main.style.removeProperty(`padding-${side}`);
    const own = getComputedStyle(main);
    for (const side of ['top', 'right', 'bottom', 'left']) {
      const px = Number(ctx.safeAreaInsets?.[side]);
      const inset = Number.isFinite(px) && px > 0 ? px : 0;
      if (inset)
        main.style.setProperty(
          `padding-${side}`,
          `calc(${own.getPropertyValue(`padding-${side}`)} + ${inset}px)`,
        );
    }
  }
}
app.onhostcontextchanged = applyContext;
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

// An element needs data it was not given (another week, Retry): ask the server. If the call fails
// (it throws, or the result has isError), show the element's error state: its Retry asks again.
// Without that, the week would wait 30 seconds before giving up. An answer to an older request
// (the visitor paged on meanwhile) is dropped.
const latest = new WeakMap();
document.addEventListener('uvalib-data-request', async (e) => {
  const el = e.target;
  latest.set(el, e.detail);
  let result;
  try {
    result = await app.callServerTool({ name: 'get_library_hours', arguments: e.detail });
  } catch {
    result = { isError: true };
  }
  if (latest.get(el) !== e.detail) return;
  if (result.isError || !result.structuredContent) el.error = true;
  else {
    el.error = false;
    render(result.structuredContent);
  }
});

/** A data: URL as the MCP resource a host saves: base64 as `blob`, percent-encoded as `text`. */
function dataResource(href, download) {
  const m = /^data:([^,;]*)((?:;[^,;=]+=[^,;]*)*)(;base64)?,(.*)$/s.exec(href);
  if (!m) return null;
  const name =
    String(download || 'download')
      .split(/[\\/]/)
      .pop() || 'download';
  const uri = `file:///${encodeURIComponent(name)}`;
  if (m[3]) return { uri, mimeType: m[1] || 'application/octet-stream', blob: m[4] };
  try {
    return { uri, mimeType: m[1] || 'text/plain', text: decodeURIComponent(m[4]) };
  } catch {
    return null;
  }
}

// Links: in a host, the host opens them (a sandboxed frame may not navigate). With
// <html data-uva-embedded>, every link fires uvalib-navigate, its href absolute. Files the App holds
// (a data: link with download, such as <uvalib-qr>'s download()) go to downloadFile. On its own, the
// page's links work as usual.
document.addEventListener('uvalib-navigate', (e) => {
  if (!connected) return;
  const { href, download } = e.detail;
  const resource = download !== null ? dataResource(href, download) : null;
  let request;
  if (resource) request = app.downloadFile({ contents: [{ type: 'resource', resource }] });
  else if (/^https?:/.test(href)) request = app.openLink({ url: href });
  else return; // mailto: and the like: left to the browser
  e.preventDefault();
  const failed = () =>
    say(
      resource
        ? "The file couldn't be saved from here."
        : `The link couldn't be opened from here: ${href}`,
    );
  request.then((r) => r?.isError && failed(), failed);
});

// Connect. A slow host still connects (no timeout): until it answers, after a moment, the demo data
// shows, marked as sample data, and the host's result replaces it.
const sample = standalone
  ? null
  : setTimeout(() => {
      if (connected || fromHost) return;
      render(demoData());
      say('Sample data: no MCP host has answered yet.');
    }, 1500);
app.connect().then(
  () => {
    connected = true;
    applyContext(app.getHostContext());
  },
  () => {
    // No host (opened on its own, or the handshake failed): the demo data stays.
    clearTimeout(sample);
    if (!fromHost && !standalone) render(demoData());
  },
);
