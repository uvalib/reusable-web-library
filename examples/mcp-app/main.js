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

// With the MCP Apps SDK (@modelcontextprotocol/ext-apps on npm) the wiring is:
//
//   const app = new App({ name: 'UVA Library', version: '1.0.0' });
//   app.onhostcontextchanged = (ctx) => { if ('theme' in ctx) setColorScheme(ctx.theme); };
//   app.ontoolresult = (result) => render(result.structuredContent);
//   // An element needs data it was not given (another week, Retry): ask the server. If the
//   // call fails (it throws, or the result has isError), show the element's error state:
//   // its Retry asks again. Without that, the week would wait 30 seconds before giving up.
//   // An answer to an older request (the visitor paged on meanwhile) is dropped.
//   const latest = new WeakMap();
//   document.addEventListener('uvalib-data-request', async (e) => {
//     const el = e.target;
//     latest.set(el, e.detail);
//     let result;
//     try {
//       result = await app.callServerTool({ name: 'get_library_hours', arguments: e.detail });
//     } catch {
//       result = { isError: true };
//     }
//     if (latest.get(el) !== e.detail) return;
//     if (result.isError || !result.structuredContent) el.error = true;
//     else {
//       el.error = false;
//       render(result.structuredContent);
//     }
//   });
//   // Links: let the host open them (a sandboxed frame may not navigate). With
//   // <html data-uva-embedded>, every link fires uvalib-navigate, its href absolute.
//   document.addEventListener('uvalib-navigate', (e) => {
//     e.preventDefault();
//     app.openLink({ url: e.detail.href });
//   });
//   await app.connect();
//   setColorScheme(app.getHostContext()?.theme); // 'light' | 'dark' | undefined (system)
//
// This example has no host, so it shows demo data in the same shapes.
render(demoData());
