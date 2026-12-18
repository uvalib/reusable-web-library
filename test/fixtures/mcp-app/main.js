// Test fixture for test/mcp-app.test.mjs: every App component the example leaves out, wired the
// way the README's "Inside an MCP App" section says, to a fake host that records each App
// call in `window.__host` (there is no SDK here: the calls are what the App would send).
import '@uvalib/web-components/tokens.css';
import '@uvalib/web-components/base.css';
import { setColorScheme } from '@uvalib/web-components/base.js';
import '@uvalib/web-components/site-alerts.js';
import '@uvalib/web-components/uvalib-tabs.js';
import '@uvalib/web-components/uvalib-chip-group.js';
import '@uvalib/web-components/uvalib-card.js';
import '@uvalib/web-components/uvalib-card-grid.js';
import '@uvalib/web-components/uvalib-citation.js';
import '@uvalib/web-components/uvalib-tree.js';
import '@uvalib/web-components/uvalib-time-slots.js';
import '@uvalib/web-components/uvalib-confirm.js';
import '@uvalib/web-components/uvalib-floorplan.js';

const host = (window.__host = { openLink: [], modelContext: [], callServerTool: [], renew: [] });
const app = {
  openLink: ({ url }) => host.openLink.push(url),
  updateModelContext: ({ content }) => host.modelContext.push(content[0].text),
  callServerTool: async ({ name, arguments: args }) => {
    host.callServerTool.push(name);
    await new Promise((r) => setTimeout(r, 20));
    if (name === 'renew_loans') {
      // The first call: one renewed, one recalled; a retry renews it.
      host.renew.push(args.ids);
      const first = host.renew.length === 1;
      const results = Object.fromEntries(
        args.ids.map((id) => [
          id,
          first && id === 'l2'
            ? { status: 'failed', message: 'Recalled by another reader.' }
            : { status: 'done', message: 'Now due 15 January.' },
        ]),
      );
      return { structuredContent: { results } };
    }
    if (name === 'load_children')
      return { structuredContent: { children: [{ id: `${args.id}-f1`, label: 'Folder 1' }] } };
    return { structuredContent: { id: 'B-1042' } };
  },
};

const $ = (selector) => document.querySelector(selector);
const view = $('main');
const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });

$('site-alerts').data = [
  {
    uuid: 'fixture-1',
    title: 'Clemons Library',
    body: '<p>Third floor closed.</p>',
    severity: 'alert3',
  },
];
$('uvalib-citation').citations = [
  { format: 'MLA', html: 'Smith, Richard Penn. <i>The Actress of Padua</i>. 1836.' },
  { format: 'APA', html: 'Smith, R. P. (1836). <i>The actress of Padua</i>.' },
];
$('uvalib-tree').nodes = [
  {
    id: 's1',
    label: 'Series I: Correspondence',
    href: 'https://search.lib.virginia.edu/sources/archives/items/s1',
    expanded: true,
    children: [
      { id: 'b1', label: 'Box 1', hasChildren: true },
      { id: 'b2', label: 'Box 2' },
    ],
  },
];
const slots = [];
for (let m = 9 * 60; m < 13 * 60; m += 30) {
  const hh = String(Math.floor(m / 60)).padStart(2, '0');
  slots.push({ start: `${today}T${hh}:${String(m % 60).padStart(2, '0')}`, status: 'free' });
}
const rooms = $('uvalib-time-slots');
rooms.rules = { slotMinutes: 30, minMinutes: 60, maxMinutes: 120 };
rooms.items = [
  { id: 'r301', name: 'Room 301', slots },
  { id: 'r302', name: 'Room 302', slots },
];

// A floorplan: data by property (its src is never fetched in an embedded view), a data: backdrop
// (an outside one is never drawn), and a place's choice as context.
$('uvalib-floorplan').data = {
  floors: [
    {
      id: 'f3',
      label: 'Third floor',
      image:
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAEUlEQVR4AWP4z8Dwn4Hh/38AD/kD/dtv74kAAAAASUVORK5CYII=',
      imageAlt: 'Third floor plan',
      locations: [
        { id: 'r301', name: 'Group study room 301', kind: 'room', x: 300, y: 200 },
        { id: 'lift', name: 'Elevator', kind: 'elevator', x: 600, y: 400 },
        { id: 'r302', name: 'Group study room 302', kind: 'room', x: 800, y: 200 },
      ],
    },
    {
      id: 'f2',
      label: 'Second floor',
      image: 'https://example.org/second.png',
      locations: [{ id: 'desk', name: 'Help desk', kind: 'service', x: 500, y: 300 }],
    },
  ],
};

// Selection changes: silent context for the model.
const context = (text) =>
  !view.inert && app.updateModelContext({ content: [{ type: 'text', text }] });
document.addEventListener('uvalib-selection-change', (e) =>
  context(`Selected records: ${e.detail.selected.join(', ') || 'none'}`),
);
document.addEventListener('uvalib-tree-selection-change', (e) =>
  context(`Selected containers: ${e.detail.selected.join(', ') || 'none'}`),
);
document.addEventListener('uvalib-floorplan-select', (e) =>
  context(`Place: ${e.detail.location.id}`),
);
rooms.addEventListener('change', (e) =>
  context(`Room choice: ${JSON.stringify(e.detail.selection)}`),
);

// Data requests: the server, bypassing the model.
document.addEventListener('uvalib-tree-load', (e) => {
  e.detail.supply(
    app
      .callServerTool({ name: 'load_children', arguments: { id: e.detail.id } })
      .then((r) => r.structuredContent.children),
  );
});

// The final action.
const panel = $('uvalib-confirm');
panel.addEventListener('uvalib-confirm', async () => {
  try {
    const result = await app.callServerTool({ name: 'book_room', arguments: {} });
    if (result.isError) {
      panel.state = 'failed';
      return;
    }
    panel.message = `Booking reference ${result.structuredContent.id}.`;
    panel.state = 'done';
  } catch {
    panel.state = 'unknown';
  }
});

// The same action on several items (#114): results per item, from the tool's answer.
const renew = $('#renew');
renew.items = [
  { id: 'l1', title: 'The Lost World', detail: 'Arthur Conan Doyle', status: 'Due 2 January' },
  { id: 'l2', title: 'Middlemarch', detail: 'George Eliot', statusSlot: 'loan-l2' },
  { id: 'l3', title: 'Beloved', detail: 'Toni Morrison', status: 'Due 9 January' },
];
renew.addEventListener('uvalib-confirm', async (e) => {
  const ids = e.detail.ids;
  try {
    const result = await app.callServerTool({ name: 'renew_loans', arguments: { ids } });
    if (view.inert) return;
    renew.results = { ...renew.results, ...result.structuredContent.results };
  } catch {
    if (!view.inert) renew.state = 'unknown'; // the ids without a result: may have gone through
  }
});

// Links: the host opens them; the frame never navigates.
const route = (e) => {
  const href = e.detail?.href;
  if (!href) return;
  e.preventDefault();
  app.openLink({ url: href });
};
for (const type of ['uvalib-card-navigate', 'uvalib-tree-activate'])
  document.addEventListener(type, route);
// A plain link (a result row's title): the same, from its click.
document.addEventListener('click', (e) => {
  const a = e.composedPath().find((n) => n instanceof HTMLAnchorElement && n.href);
  if (!a || e.defaultPrevented) return;
  e.preventDefault();
  app.openLink({ url: a.href });
});

// Superseded: inert, and say so.
window.__supersede = () => {
  view.inert = true;
  $('#superseded').hidden = false;
};

setColorScheme('system');
window.__ready = true;
