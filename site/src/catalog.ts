import { examples, GROUPS } from './presets.js';

// One representative demo per element imported by uvalib/library-mcp apps/src.
// Keep this list explicit so incidental imports in a demo don't imply app adoption.
const apps = new Map([
  ['floorplan-app-answer', ['floorplan', 'Busy Now', 'Item Details']],
  ['results-toolbar', ['results-count', 'Busy Now']],
  ['popular-times', ['popular-times', 'Busy Now']],
  ['record-metadata', ['metadata', 'Item Details']],
  ['copy', ['copy', 'Item Details']],
  ['tabs', ['tabs', 'Item Details', 'My Account']],
  ['show-more', ['show-more', 'My Account']],
  ['loan-status', ['loan-status', 'My Account']],
  ['confirm-list', ['confirm', 'My Account']],
]);

const escape = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Build ordinary links into the HTML. Searching doesn't require loading the IDE.
export function catalog() {
  const options = GROUPS.map((group) => `<option>${escape(group)}</option>`).join('');
  const appNames = new Set([...apps.values()].flatMap((entry) => entry.slice(1)));
  const appOptions = [...appNames].map((name) => `<option>${name}</option>`).join('');
  const sections = GROUPS.map((group) => {
    const links = examples
      .filter((p) => p.group === group)
      .map((p) => {
        const app = apps.get(p.id);
        const tags = new Set(
          [
            ...p.files['index.html']!.content.matchAll(
              /<((?:uvalib|site|library)-[a-z-]+|events-section|bento-box)\b/g,
            ),
          ].map((m) => m[1]),
        );
        const info = app
          ? `<small data-apps="${app.slice(1).join('|')}">uvalib-${app[0]} · ${app.slice(1).join(' / ')}</small>`
          : '';
        return `<li data-tags="${escape([...tags].join(' '))}"><a href="#${p.id}">${escape(p.title)}${info}</a></li>`;
      });
    return `<section><h2>${escape(group)}</h2><ul>${links.join('')}</ul></section>`;
  });
  return `<div id="catalog">
    <h1 tabindex="-1">Component playground</h1>
    <p>Choose an example to try it live, edit the code and share your changes.</p>
    <nav aria-label="Example collections">
      <a href="#all" aria-current="page">All examples</a>
      <a href="#mcp">MCP Apps</a>
    </nav>
    <div class="filters" role="search">
      <input type="search" aria-label="Search examples" placeholder="Search by name, tag or task…">
      <select aria-label="Category"><option value="">All categories</option>${options}</select>
      <select aria-label="MCP App" hidden><option value="">All apps</option>${appOptions}</select>
      <button type="button">Clear filters</button>
    </div>
    <p role="status"></p>
    <ul class="apps" hidden></ul>
    ${sections.join('')}
  </div>`;
}
