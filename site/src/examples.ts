import type { PlaygroundIde } from 'playground-elements/playground-ide.js';
import { cdnBase, examples, withCdnBase, type Preset } from './presets.js';
import { decode, encode, type Files } from './share.js';

const SHARE = '#files=';
const SITE_TITLE = 'UVA Library web components';

const ide = document.querySelector<PlaygroundIde>('playground-ide')!;
const title = document.querySelector<HTMLElement>('#example-title')!;
const description = document.querySelector('#example-description')!;
const status = document.querySelector('.copy [role="status"]')!;
const catalog = document.querySelector<HTMLElement>('#catalog')!;
const editor = document.querySelector<HTMLElement>('.example')!;
const search = catalog.querySelector('input')!;
const category = catalog.querySelector('select')!;
const appFilter = catalog.querySelector<HTMLSelectElement>('select[aria-label="MCP App"]')!;
const appList = catalog.querySelector<HTMLUListElement>('.apps')!;
const count = catalog.querySelector('[role="status"]')!;
const choices = [...catalog.querySelectorAll('li')].map((item, i) => {
  const preset = examples[i]!;
  const apps = item.querySelector('small')?.dataset.apps?.split('|');
  return {
    item,
    group: preset.group,
    apps,
    parent: item.parentElement!,
    terms: [preset.id, preset.group, item.textContent, item.dataset.tags, preset.description]
      .join(' ')
      .toLowerCase(),
  };
});
let collection = '#all';

function filter() {
  const words = search.value.trim().toLowerCase().split(/\s+/);
  let total = 0;
  for (const { item, group, apps, terms } of choices) {
    item.hidden =
      (collection === '#mcp' &&
        (!apps || (!!appFilter.value && !apps.includes(appFilter.value)))) ||
      (!!category.value && category.value !== group) ||
      !words.every((word) => terms.includes(word));
    if (!item.hidden) total++;
  }
  for (const section of catalog.querySelectorAll('section')) {
    section.hidden = !section.querySelector('li:not([hidden])');
  }
  const unit = collection === '#mcp' ? 'MCP App component' : 'example';
  count.textContent = total
    ? `${total} ${unit}${total === 1 ? '' : 's'}`
    : 'No matches. Try a different search or clear the filters.';
}

function clearFilters() {
  search.value = '';
  category.value = '';
  appFilter.value = '';
  filter();
}
search.addEventListener('input', filter);
category.addEventListener('change', filter);
appFilter.addEventListener('change', filter);
catalog.querySelector('button')!.addEventListener('click', () => {
  clearFilters();
  search.focus();
});

function showCatalog(hash: string) {
  const next = hash === '#mcp' ? '#mcp' : '#all';
  if (collection !== next) {
    collection = next;
    const mcp = next === '#mcp';
    category.hidden = mcp;
    appFilter.hidden = !mcp;
    appList.hidden = !mcp;
    // Reuse the original links and restore preset order when leaving the app grid.
    for (const { item, apps, parent } of choices) {
      if (mcp && apps) appList.append(item);
      else if (!mcp) parent.append(item);
    }
    catalog.querySelector('h1')!.textContent = mcp ? 'MCP App components' : 'Component playground';
    clearFilters();
  }
  for (const link of catalog.querySelectorAll('nav a')) {
    if (link.getAttribute('href') === next) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  editor.hidden = true;
  catalog.hidden = false;
  document.title = `${next === '#mcp' ? 'MCP Apps' : 'Component playground'} · ${SITE_TITLE}`;
  filter();
}

// The full-height IDE fills the viewport below its own top edge (see site.css). Its top
// moves when site-page's header renders or the example's description wraps, so it is
// measured whenever the page or the heading block resizes. The IDE's height does not
// move its top, so setting the property cannot loop.
const root = document.documentElement;
function measureIdeTop() {
  const top = `${Math.round(ide.getBoundingClientRect().top + scrollY)}px`;
  if (root.style.getPropertyValue('--ide-top') !== top) root.style.setProperty('--ide-top', top);
}
const resized = new ResizeObserver(measureIdeTop);
resized.observe(document.body);
resized.observe(document.querySelector('.example-head')!);

/** The example last shown: what Reset returns to. */
let current: Preset = examples[0]!;

function showExample(p: Preset) {
  current = p;
  title.textContent = p.title;
  description.textContent = p.description;
  document.title = `${p.title} · Examples · ${SITE_TITLE}`;
  ide.config = { files: withCdnBase(p, cdnBase()).files };
}

let statusTimer: ReturnType<typeof setTimeout> | undefined;
function announce(message: string) {
  clearTimeout(statusTimer);
  status.textContent = '';
  requestAnimationFrame(() => (status.textContent = message));
  statusTimer = setTimeout(() => (status.textContent = ''), 4000);
}

/** The hash route() last handled, so an event for the same URL does not reload the IDE. */
let routed: string | undefined;

/** Replace the hash (no history entry): `#<id>`, `#files=…`, or none at all. */
function replaceHash(hash = '') {
  history.replaceState(null, '', location.pathname + location.search + hash);
  routed = location.hash;
}

/** Show what the URL hash names. Load the editor only when opening a demo or share link. */
async function route() {
  const hash = location.hash;
  if (hash === routed) return;
  const initial = routed === undefined;
  routed = hash;
  if (!hash || hash === '#all' || hash === '#mcp') {
    showCatalog(hash);
    if (!initial) search.focus();
    return;
  }
  if (!customElements.get('playground-ide')) await import('playground-elements/playground-ide.js');
  if (location.hash !== hash) return;
  catalog.hidden = true;
  editor.hidden = false;
  if (hash.startsWith(SHARE)) {
    try {
      const files = await decode(hash.slice(SHARE.length));
      if (location.hash !== hash) return; // the user moved on while it decoded
      title.textContent = 'Shared example';
      description.textContent =
        'Opened from a shared link. Choose an example, or Reset to start over.';
      document.title = `Shared example · Examples · ${SITE_TITLE}`;
      ide.config = { files };
    } catch {
      if (location.hash !== hash) return;
      announce('That link could not be read, so the first example is shown instead.');
      replaceHash(`#${examples[0]!.id}`);
      showExample(examples[0]!);
    }
  } else {
    const example = examples.find((p) => '#' + p.id === hash);
    if (!example) replaceHash(`#${examples[0]!.id}`);
    showExample(example ?? examples[0]!);
  }
  if (!initial) {
    window.scrollTo(0, 0);
    title.focus({ preventScroll: true });
  }
}

async function copyLink() {
  const files: Files = {};
  for (const [name, f] of Object.entries(ide.config?.files ?? {})) {
    files[name] = { content: f.content ?? '' };
  }
  const before = routed;
  const encoded = await encode(files);
  if (before !== routed) return;
  replaceHash(SHARE + encoded);
  try {
    await navigator.clipboard.writeText(location.href);
    announce('Link copied');
  } catch {
    announce('Could not copy. The link is in the address bar.');
  }
}

// Preserve native modified clicks. Use pushState even while the sandbox is loading,
// when browsers may otherwise replace the previous fragment history entry.
for (const container of [catalog, editor]) {
  container.addEventListener('click', (event) => {
    if (
      event.defaultPrevented ||
      event.button ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    const link =
      event.target instanceof Element && event.target.closest<HTMLAnchorElement>('a[href^="#"]');
    if (!link || !link.hash || link.hash === location.hash) return;
    event.preventDefault();
    history.pushState(null, '', link.hash);
    void route();
  });
}
// Back and forward fire popstate; editing the hash in the address bar fires hashchange too.
addEventListener('popstate', () => void route());
addEventListener('hashchange', () => void route());
document.querySelector('#reset')!.addEventListener('click', () => {
  if (location.hash !== `#${current.id}`) replaceHash(`#${current.id}`);
  showExample(current);
});
document.querySelector('#copy-link')!.addEventListener('click', copyLink);

void route();
catalog.dataset.ready = 'true';
