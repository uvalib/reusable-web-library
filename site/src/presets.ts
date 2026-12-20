// The site's examples, grouped by category for the catalog. Pages follow the snippets in
// skills/uvalib-web-components (SKILL.md and reference/snippets.md), so the playground
// teaches the same patterns as the agent skill. `{{CDN}}` is replaced at runtime with the
// absolute URL of the site's own copy of the CDN build (see withCdnBase).

/** Catalog categories in display order. */
export const GROUPS = [
  'Page',
  'Header',
  'Alerts',
  'Breadcrumbs',
  'Cards',
  'Chips',
  'Contents',
  'Metadata',
  'Tables',
  'Texts',
  'Images',
  'Maps',
  'Search',
  'Hours',
  'Account',
  'Events',
  'Slides',
  'Analytics',
] as const;
export type Group = (typeof GROUPS)[number];

export interface Preset {
  /** The example's URL fragment (`#<id>`): lowercase letters, digits and hyphens only. */
  id: string;
  title: string;
  description: string;
  /** The catalog category for this example. */
  group: Group;
  files: Record<string, { content: string; hidden?: boolean }>;
}

export const CDN_TOKEN = '{{CDN}}';

/**
 * The search-results example's styles.css: before bento-box's script runs, reserve the height
 * it will take (the search bar, the heading and three sections of three results), so the
 * links and footer below do not jump. The sections stack in one column below 48rem and sit
 * two to a row from there: the container widths the element itself uses, measured on this
 * wrapper (which is exactly as wide as the element).
 */
const RESULTS_CSS = `.results {
  container-type: inline-size;
}
bento-box:not(:defined) {
  display: block;
  min-height: 135.37rem; /* one column */
}
@container (width >= 48rem) {
  bento-box:not(:defined) {
    min-height: 90.87rem; /* two columns */
  }
}
.virgo-links {
  text-align: center;
}
`;

/**
 * The analytics example's styles.css: the results' reserved height, and an event log of a
 * fixed height (it scrolls), so new entries never move the page.
 */
const ANALYTICS_CSS = `${RESULTS_CSS}.event-log {
  margin: 1.5rem 0;
}
.event-log ol {
  box-sizing: border-box;
  height: 12rem;
  margin: 0;
  padding: 0.5rem 0.75rem 0.5rem 2.5rem;
  overflow-y: auto;
  border: 1px solid var(--uva-color-control-border, #808080);
  border-radius: 0.3rem;
  background: var(--uva-color-surface-raised, #ffffff);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.875rem;
}
.event-log ol:focus-visible {
  outline: 2px solid var(--uva-color-focus, #e57200);
  outline-offset: 2px;
}
`;

/**
 * The analytics example's log: a classic script at the end of <body>, so its listeners are
 * there before any component (module scripts run later) fires. It shows each event's type
 * and detail as text, newest last (the log scrolls to it), and sends nothing.
 */
const ANALYTICS_LOG = `    <script>
      // No analytics element on this page: nothing is loaded or sent. The components only fire
      // events, which this log shows; with an analytics element they would go to Matomo.
      const log = document.querySelector('#event-log');
      for (const family of ['uvalib-analytics', 'site-analytics'])
        for (const kind of ['event', 'search', 'pageview', 'content'])
          document.addEventListener(\`\${family}-\${kind}\`, (e) => {
            const li = document.createElement('li');
            li.textContent = \`\${e.type} \${JSON.stringify(e.detail)}\`;
            // Appended (newest last) and scrolled into view: prepending would move every
            // earlier entry, which counts as layout shift; scrolling does not.
            log.append(li);
            log.scrollTop = log.scrollHeight;
          });
    </script>`;

/**
 * Dark mode's anti-flash snippet (the README's "Dark mode"): a classic inline script for
 * `<head>` that applies the stored choice before the first paint, only where light-dark()
 * is supported.
 */
export const COLOR_SCHEME_SNIPPET =
  "try{var s=localStorage.getItem('uvalib-color-scheme')}catch(e){}" +
  "if(window.CSS&&CSS.supports('color','light-dark(#000,#fff)'))" +
  "document.documentElement.dataset.uvaColorScheme=s==='light'||s==='dark'?s:'system'";

function page({
  title,
  body,
  styles = false,
  components = [],
  head = '',
  chrome = true,
}: {
  title: string;
  body: string;
  styles?: boolean;
  /** Extra component entries to load besides site-page. */
  components?: string[];
  /** Extra `<head>` markup, after the title. */
  head?: string;
  /** Load site-page.js (the page chrome). A slide deck is a page of its own, without it. */
  chrome?: boolean;
}): string {
  const link = styles ? '\n    <link rel="stylesheet" href="./styles.css" />' : '';
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${title}</title>${head}
    <link rel="stylesheet" href="${CDN_TOKEN}base.css" />${link}
    ${chrome ? `<script type="module" src="${CDN_TOKEN}site-page.js"></script>` : ''}${components
      .map((c) => `\n    <script type="module" src="${CDN_TOKEN}${c}.js"></script>`)
      .join('')}
  </head>
  <body>
${body}
  </body>
</html>
`;
}

/** The tables example's wide table: made-up monthly loans for five libraries. */
const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
const CIRCULATION = (
  [
    ['Clemons Library', 4210],
    ['Shannon Library', 6385],
    ['Fine Arts Library', 1172],
    ['Music Library', 893],
    ['Albert and Shirley Small Special Collections Library', 318],
  ] as const
)
  .map(
    ([name, n], r) =>
      `            <tr><th scope="row">${name}</th>${SHORT_MONTHS.map(
        (_, i) =>
          `<td class="uvalib-table__num">${Math.round((n * (90 + ((i * 7 + r * 3) % 21))) / 100).toLocaleString('en-US')}</td>`,
      ).join('')}</tr>`,
  )
  .join('\n');

/**
 * Example images from the Library's own IIIF server (never copied into this repository):
 * Holsinger Studio photographs of Grounds (Albert and Shirley Small Special Collections
 * Library, MSS 9862) and book pages from Electronic Text Collections. `iiif(id, region, size)`
 * builds a IIIF Image API URL; tests and Lighthouse answer this host with local stand-ins.
 */
const iiif = (id: string, size: string, region = 'full') =>
  `https://iiif.lib.virginia.edu/iiif/uva-lib:${id}/${region}/${size}/0/default.jpg`;
/** One photo-grid link: the full-size image, a thumbnail about twice the row height. */
const photo = (id: string, caption: string, w: number, h: number, region = 'full', key = id) =>
  `          <a href="${iiif(id, '!1600,1600', region)}" data-caption="${caption}" data-id="${key}"><img src="${iiif(id, ',440', region)}" alt="${caption}" width="${w}" height="${h}" loading="lazy"></a>`;
const PHOTOS = [
  photo('1042806', 'Rotunda, north front in snow, 1914', 5805, 4729),
  photo('1049095', 'The Lawn', 5867, 4668),
  photo('1042806', 'Rotunda in snow (detail)', 2554, 4729, 'pct:28,0,44,100', '1042806-detail'),
  photo('1043731', 'Rotunda and Lawn', 5820, 4668),
  photo('1040162', 'Lawn games', 5888, 4723),
  photo('1039613', 'Rotunda', 5882, 4307),
].join('\n');
/** Page links as Electronic Text Collections renders them (page images on IIIF). */
const pageLink = (id: string, n: number) =>
  `        <a class="page" href="${iiif(id, '!1600,1600')}" data-caption="Page ${n}" data-id="${n}">p. ${n}</a>`;

/** One shoot in the results example: a photo with its count badge, a title and badges. */
const shoot = (
  id: string,
  title: string,
  photos: number,
  category: string,
  decade: string,
  status = '',
) =>
  `          <li data-category="${category}" data-decade="${decade}">
            <div class="uvalib-media">
              <img src="${iiif(id, '!480,320')}" alt="" width="480" height="320" loading="lazy" />
              <span class="uvalib-badge uvalib-badge--count">${photos} photos</span>
            </div>
            <h2>${title}</h2>
            <p class="shoot-badges">
              <span class="uvalib-badge uvalib-badge--category">${category}</span>${status}
            </p>
          </li>`;
const SHOOTS = [
  shoot(
    '1042806',
    'Rotunda in snow',
    13,
    'Architecture',
    '1910',
    '\n              <span class="uvalib-badge uvalib-badge--status uvalib-badge--info">Largest</span>',
  ),
  shoot('1049095', 'The Lawn', 8, 'Architecture', '1910'),
  shoot(
    '1043731',
    'Rotunda and Lawn',
    21,
    'Architecture',
    '1920',
    '\n              <span class="uvalib-badge uvalib-badge--new">New</span>',
  ),
  shoot('1040162', 'Lawn games', 5, 'Student life', '1920'),
  shoot(
    '1039613',
    'Rotunda from the south',
    3,
    'Architecture',
    '1920',
    '\n              <span class="uvalib-badge uvalib-badge--status uvalib-badge--warning">Processing</span>',
  ),
  shoot('1049095', 'Students on the Lawn', 9, 'Student life', '1910'),
].join('\n');
/** Placeholders the size of a shoot: a 3:2 image and two lines. */
/**
 * The results-list example's rows: made-up committee reports, twelve a year for ten years,
 * newest first, grouped by year (a heading and a list each), as plain base.css rows.
 */
const REPORT_TOPICS = [
  'opening hours',
  'the map collection',
  'digitization',
  'group study rooms',
  'rare books',
  'accessible entrances',
  'the reading room lights',
  'interlibrary loan',
];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const REPORT_YEARS = Array.from({ length: 10 }, (_, i) => 2024 - i)
  .map((year) => {
    const rows = Array.from({ length: 12 }, (_, i) => {
      const month = 11 - i;
      const n = (year - 2015) * 12 + month + 1;
      const date = `${MONTHS[month]} ${(n % 27) + 1}, ${year}`;
      const a = REPORT_TOPICS[n % REPORT_TOPICS.length];
      const b = REPORT_TOPICS[(n * 3 + 1) % REPORT_TOPICS.length];
      const title = `Reading Room Committee, meeting ${n}`;
      return `          <li class="uvalib-result">
            <p class="uvalib-result__meta"><span class="uvalib-badge uvalib-badge--category">${date}</span><span>${(n % 9) + 2} pages</span></p>
            <h3 class="uvalib-result__title"><a href="#report-${n}">${title}</a></h3>
            <p class="uvalib-result__snippet">The committee discussed ${a} and agreed to report on ${b} at its next meeting.</p>
            <div class="uvalib-result__actions"><a class="uvalib-button uvalib-button--secondary uvalib-button--small" href="#report-${n}-pdf">PDF<span class="uvalib-visually-hidden"> of ${title}, ${date}</span></a></div>
          </li>`;
    }).join('\n');
    return `      <section class="year" aria-labelledby="y${year}">
        <h2 id="y${year}">${year}</h2>
        <ul class="uvalib-result-list">
${rows}
        </ul>
      </section>`;
  })
  .join('\n');

const SKELETONS = Array.from(
  { length: 3 },
  () => `          <div>
            <div class="uvalib-skeleton uvalib-skeleton--media"></div>
            <p><span class="uvalib-skeleton-text"></span><span class="uvalib-skeleton-text"></span></p>
          </div>`,
).join('\n');

/** A page-break label linking to its page image (the lightbox opens it). */
const pb = (n: number, id: number) =>
  `<span class="pb" id="pb${n}" data-n="${n}"><a class="pb-image" href="${iiif(String(id), '!1600,1600')}" data-caption="Page ${n}">p. ${n}</a></span>`;

/**
 * The edition example's converted text (edition.css), also used by test/edition.test.ts: a
 * letter written for this example, the first stanza of Emily Dickinson's “Hope” (1891), the
 * opening of Hamlet (1603), and an epigraph from Pope (1734); all public domain. Original
 * line breaks are `<br class="lb">` with whitespace before each, as ETC's converter writes.
 */
export const EDITION_SAMPLE = `<div class="uvalib-edition" lang="en">
        <section class="div div-letter">
          ${pb(1, 286686)}
          <h2 class="head" id="letter">A letter from the University</h2>
          <div class="opener">
            <div class="dateline"><span class="date">Charlottesville, May 3, 1859</span></div>
            <div class="salute">My dear Sister,</div>
          </div>
          <p class="p">Your kind letter came to hand on Monday last &amp; I take up my <br class="lb">
            pen at once to answer it. The <span class="orig" title="Regularized: weather">wether</span> has
            been fine &amp; the lawn is <ins class="add">all</ins> in bloom. I walked <del class="del">yesterday</del>
            this morning to the <span class="unclear">Rotunda</span> &amp; found the library <br class="lb">
            open, but the <span class="gap"></span> was closed. <span class="note-inline">written in the margin: the
            reading room</span> ${pb(2, 286687)} The professors are kind &amp; I <del class="del"></del> study
            every evening by the lamp until <span class="orig" title="Regularized: ten">tenn</span>.</p>
          <div class="closer">
            <div class="salute">Your affectionate brother,</div>
            <div class="signed">William</div>
            <div class="postscript"><p class="p">P.S. Tell Mother I have not forgot the
              <span class="sic" title="Corrected: almanac">almanack</span>.</p></div>
          </div>
        </section>
        <hr class="ornament" />
        <section class="div div-poem">
          <h2 class="head" id="hope">Hope<sup class="noteref"><a id="ref-n1" href="#n1">1</a></sup></h2>
          <div class="epigraph">
            <blockquote class="q">
              <div class="l">Hope springs eternal in the human breast.</div>
              <div class="bibl">Alexander Pope</div>
            </blockquote>
          </div>
          <div class="lg lg-stanza">
            <div class="l">Hope is the thing with feathers</div>
            <div class="l rend-indent">That perches in the soul,</div>
            <div class="l">And sings the tune without the words,</div>
            <div class="l rend-indent">And never stops at all,</div>
            <div class="l" data-n="5">And sweetest in the gale is heard;</div>
            <div class="l rend-indent">And sore must be the storm</div>
            <div class="l">That could abash the little bird</div>
            <div class="l rend-indent">That kept so many warm.</div>
          </div>
        </section>
        <section class="div div-scene">
          <h2 class="head" id="scene">Elsinore. A platform before the castle.</h2>
          <p class="stage">Francisco at his post. Enter to him Bernardo.</p>
          <div class="sp"><p class="speaker">Bernardo.</p><p class="p">Who’s there?</p></div>
          <div class="sp"><p class="speaker">Francisco.</p><p class="p">Nay, answer me: stand, and unfold yourself.</p></div>
          <div class="sp"><p class="speaker">Bernardo.</p><p class="p">Long live the king!</p></div>
          <div class="sp"><p class="speaker">Francisco.</p><p class="p">Bernardo?</p></div>
          <div class="sp"><p class="speaker">Bernardo.</p><p class="p">He.</p></div>
          <aside class="note note-inline" id="n2">
            <div class="note-body"><p class="p">An editor’s note in the flow of the text: these lines open the play.</p></div>
          </aside>
        </section>
        <section class="footnotes" aria-label="Notes">
          <aside class="note note-foot" id="n1"><a class="note-n" href="#ref-n1" aria-label="Back to the text, note 1">1</a>
            <div class="note-body"><p class="p">First printed in <cite>Poems by Emily Dickinson, Second Series</cite> (1891).</p></div>
          </aside>
        </section>
      </div>`;

/** The edition example's toggles, before the text: original line breaks and readings. */
export const EDITION_TOGGLES = `<label class="uvalib-edition__lines"><input type="checkbox" /> Show original line breaks</label>
      <label class="uvalib-edition__readings"><input type="checkbox" /> Show original readings</label>`;

/**
 * The reader-view snippet (the README's "Slides"): a classic inline script for `<head>` that
 * marks a `?view=read` page before the first paint, so slides.css lays the slides out as a
 * page before the script runs (no layout shift).
 */
export const SLIDES_VIEW_SNIPPET =
  "if(/[?&]view=read(&|$)/.test(location.search))document.documentElement.dataset.uvalibSlidesView='read'";

/** The slides examples' deck: every layout class, notes, and a QR code on the closing slide. */
export function slidesDeck(attrs: string, positions = false): string {
  const at = (x: number, y: number, extra = '') =>
    positions ? ` data-x="${x}" data-y="${y}"${extra}` : '';
  return `      <uvalib-slides ${attrs} hosted-url="https://www.library.virginia.edu/">
        <section id="title" class="uvalib-slide--title"${at(0, 0)}>
          <p class="uvalib-slide__kicker">UVA Library · Staff day 2027</p>
          <h1>Hoo Helper: asking the library in plain words</h1>
          <p class="uvalib-slide__lede">How an assistant reads the catalog, the hours and the events for you</p>
          <p class="uvalib-slide__footer">Library IT · March 2027</p>
          <aside class="notes"><p>Welcome. Ask people to hold questions for the end; there is a demo at slide 6.</p></aside>
        </section>
        <section id="why" class="uvalib-slide--section"${at(2400, 0, ' data-rotate="10"')}>
          <p class="uvalib-slide__kicker">Part 1</p>
          <h2>Why plain words?</h2>
          <aside class="notes"><p>Three quick stories from the service desk.</p></aside>
        </section>
        <section id="before-after" class="uvalib-slide--two-column"${at(4800, 0)}>
          <h2>Before and after</h2>
          <div>
            <h3>Before</h3>
            <ul><li>Five sites to search</li><li>Hours on another page</li><li>Events in a calendar</li></ul>
          </div>
          <div>
            <h3>After</h3>
            <ul><li>One question</li><li>Answers with links to the source</li><li>The same rules for privacy</li></ul>
          </div>
          <aside class="notes"><p>Stress that every answer links to where it came from.</p></aside>
        </section>
        <section id="quote" class="uvalib-slide--quote"${at(4800, 1800, ' data-z="-600"')}>
          <blockquote>
            <p>I asked when Clemons closes tonight and which study rooms are free, and got both in one answer.</p>
            <footer>A second-year student, fall 2026</footer>
          </blockquote>
        </section>
        <section id="grounds" class="uvalib-slide--image"${at(2400, 1800, ' data-scale="1.5"')}>
          <h2 class="uvalib-visually-hidden">The Lawn in 1910</h2>
          <figure>
            <img src="${iiif('1043731', '!1920,1080')}" alt="The Rotunda and the Lawn, seen from the south, about 1910" width="5820" height="4668" />
            <figcaption>The Rotunda and Lawn, about 1910 <span class="uvalib-slide__credit">Holsinger Studio Collection, Albert and Shirley Small Special Collections Library</span></figcaption>
          </figure>
        </section>
        <section id="ask" class="uvalib-slide--code"${at(0, 1800, ' data-rotate-y="-20"')}>
          <h2>Asking it from code</h2>
          <pre><code>const res = await fetch('/ask', {
  method: 'POST',
  body: JSON.stringify({ q: 'Is Shannon open on Sunday?' }),
});
const { answer, sources } = await res.json();</code></pre>
          <aside class="notes"><p>The same call the chat window makes. Sources come back as links.</p></aside>
        </section>
        <section id="thanks" class="uvalib-slide--title"${at(2400, 900, ' data-scale="3" data-z="1200"')}>
          <h2>Thank you</h2>
          <p class="uvalib-slide__lede">Questions? Get these slides:</p>
          <uvalib-qr value="https://www.library.virginia.edu/" size="7.5em" show-link></uvalib-qr>
        </section>
      </uvalib-slides>`;
}

/** The layouts example's deck: cards, steps, a callout, a labelled list, a dense slide and a
 * chat mock-up (issues #49, #50). */
export function slidesLayoutsDeck(attrs: string): string {
  return `      <uvalib-slides ${attrs}>
        <section id="layouts" class="uvalib-slide--title">
          <p class="uvalib-slide__kicker">slides.css</p>
          <h1>Layouts for slides that hold a lot</h1>
          <p class="uvalib-slide__lede">Cards, steps, numbers, labelled lists, a dense slide, a chat mock-up and a live site</p>
          <ul class="uvalib-slide__labels" role="list">
            <li><span class="uvalib-slide__label">Cards</span></li>
            <li><span class="uvalib-slide__label">Steps</span></li>
            <li><span class="uvalib-slide__label">Numbers</span></li>
            <li><span class="uvalib-slide__label">Chats</span></li>
            <li><span class="uvalib-slide__label">Live sites</span></li>
          </ul>
        </section>
        <section id="sources">
          <h2>What Hoo Helper reads</h2>
          <ul class="uvalib-slide__grid" role="list">
            <li class="uvalib-slide__card">
              <h3>The catalog</h3>
              <p>Books, journals, maps and recordings in Virgo, with call numbers and where they are shelved.</p>
            </li>
            <li class="uvalib-slide__card">
              <h3>Hours and spaces</h3>
              <p>Today's hours for every library, and the study rooms free right now.</p>
            </li>
            <li class="uvalib-slide__card">
              <h3>Events</h3>
              <p>Workshops, talks and exhibitions, with dates, places and how to register.</p>
            </li>
          </ul>
          <aside class="notes"><p>Three sources; each answer links back to the one it used.</p></aside>
        </section>
        <section id="steps">
          <h2>How a question is answered</h2>
          <ol class="uvalib-slide__steps" role="list">
            <li><h3>Ask</h3><p>In plain words, in a chat or a direct message.</p></li>
            <li><h3>Choose</h3><p>The assistant picks the tools that can answer.</p></li>
            <li><h3>Look up</h3><p>Each tool asks a library system for live data.</p></li>
            <li><h3>Answer</h3><p>One reply, with a link to every source.</p></li>
          </ol>
          <div class="uvalib-slide__callout">
            <h3>Every answer links to its source</h3>
            <p>If a system is down, it says so instead of guessing.</p>
          </div>
        </section>
        <section id="exchange">
          <h2>Assistants and library systems, through MCP</h2>
          <ul class="uvalib-slide__steps uvalib-slide__steps--flow" role="list">
            <li><h3>AI assistants</h3><p>Claude, Copilot or a chat bot, asking in plain words.</p></li>
            <li class="uvalib-slide__step--focus"><h3>MCP</h3><p>One set of tools, described once, that any assistant can call.</p></li>
            <li><h3>Library systems</h3><p>The catalog, hours, events and spaces, with live data.</p></li>
          </ul>
          <p>Questions go one way and answers come back: an exchange, not a sequence.</p>
        </section>
        <section id="numbers">
          <h2>In numbers</h2>
          <ul class="uvalib-slide__grid" role="list">
            <li class="uvalib-slide__card">
              <h3>Tools <span class="uvalib-slide__count">39</span></h3>
              <p class="uvalib-slide__stat"><strong>8,515</strong> pages of the Library website it can search</p>
            </li>
            <li class="uvalib-slide__card">
              <h3>Tokens per answer</h3>
              <p class="uvalib-slide__stat"><strong>~16,000 → ~220</strong> after trimming the tool results</p>
            </li>
            <li class="uvalib-slide__card">
              <h3>Sources</h3>
              <ul><li>Virgo and ArchivesSpace</li><li>LibCal hours and spaces</li><li>The gate counters</li></ul>
            </li>
          </ul>
        </section>
        <section id="replies">
          <h2>When it replies</h2>
          <ul class="uvalib-slide__rules" role="list">
            <li><strong class="uvalib-slide__label">Replies</strong> when it is just you and the assistant, or someone mentions it by name</li>
            <li><strong class="uvalib-slide__label">Asks itself</strong> otherwise: is this aimed at me, or an unanswered library question?</li>
            <li><strong class="uvalib-slide__label">Stays quiet</strong> for chit-chat, thanks, and anything it is unsure about</li>
          </ul>
        </section>
        <section id="servers" class="uvalib-slide--dense">
          <h2>Four servers, about forty tools</h2>
          <p class="uvalib-slide__lede">A dense slide: card text at 0.9em of the slide (29px on the 1920×1080 stage), never smaller.</p>
          <ul class="uvalib-slide__grid uvalib-slide__grid--3" role="list">
            <li class="uvalib-slide__card"><h3>Catalog</h3><p>Search Virgo, read a record, list a shelf, find course reserves.</p></li>
            <li class="uvalib-slide__card"><h3>Collections</h3><p>Archival finding aids and scanned images, with their rights.</p></li>
            <li class="uvalib-slide__card"><h3>Library</h3><p>Hours, spaces, equipment, events and how busy each library is.</p></li>
            <li class="uvalib-slide__card"><h3>Courses</h3><p>Classes by subject, term and instructor, for reserves and guides.</p></li>
            <li class="uvalib-slide__card"><h3>Transit</h3><p>Bus stops near a library and the next buses, for directions.</p></li>
            <li class="uvalib-slide__card"><h3>Site</h3><p>Pages on the Library website, with suggestions as you type.</p></li>
          </ul>
        </section>
        <section id="thread" class="uvalib-slide--two-column">
          <h2>In a thread</h2>
          <div>
            <p>It answers the question it was asked, and stays out of the conversation that follows.</p>
            <div class="uvalib-slide__callout"><p>The notes in the mock-up say what the assistant does; they are not part of the chat.</p></div>
          </div>
          <div class="uvalib-slide__chat">
            <p class="uvalib-slide__chat-header"># events-team</p>
            <div class="uvalib-slide__chat-msg">
              <span class="uvalib-slide__chat-avatar" aria-hidden="true">A</span>
              <div>
                <p class="uvalib-slide__chat-author">Alex <span class="uvalib-slide__chat-time">2:14 PM</span></p>
                <p>@Hoo Helper is the Rotunda Room free on Thursday afternoon?</p>
              </div>
            </div>
            <div class="uvalib-slide__chat-msg uvalib-slide__chat-msg--bot">
              <span class="uvalib-slide__chat-avatar" aria-hidden="true">H</span>
              <div>
                <p class="uvalib-slide__chat-author">Hoo Helper <span class="uvalib-slide__chat-badge">APP</span> <span class="uvalib-slide__chat-time">2:14 PM</span></p>
                <p>Yes: it is free from 1 to 5 PM. Book it in the room calendar.</p>
                <p class="uvalib-slide__chat-note">Mentioned by name: replies</p>
              </div>
            </div>
            <div class="uvalib-slide__chat-msg">
              <span class="uvalib-slide__chat-avatar" aria-hidden="true">B</span>
              <div>
                <p class="uvalib-slide__chat-author">Blair <span class="uvalib-slide__chat-time">2:15 PM</span></p>
                <p>nice, want to grab it for the workshop?</p>
                <p class="uvalib-slide__chat-note">People talking to each other: stays quiet</p>
              </div>
            </div>
          </div>
        </section>
        <section id="busy" class="uvalib-slide--two-column uvalib-slide--dense">
          <h2>How busy is it?</h2>
          <table>
            <caption class="uvalib-visually-hidden">People in each library at 10 AM</caption>
            <thead><tr><th scope="col">Library</th><th scope="col">People</th></tr></thead>
            <tbody>
              <tr><th scope="row">Clemons</th><td>412</td></tr>
              <tr><th scope="row">Shannon</th><td>388</td></tr>
              <tr><th scope="row">Brown Science and Engineering</th><td>161</td></tr>
              <tr><th scope="row">Small Special Collections</th><td>23</td></tr>
              <tr><th scope="row">Music</th><td>18</td></tr>
              <tr><th scope="row">Fine Arts</th><td>41</td></tr>
              <tr><th scope="row">Health Sciences</th><td>97</td></tr>
            </tbody>
          </table>
          <div class="uvalib-slide__chat">
            <p class="uvalib-slide__chat-header">Direct message</p>
            <div class="uvalib-slide__chat-msg uvalib-slide__chat-msg--bot">
              <span class="uvalib-slide__chat-avatar" aria-hidden="true">H</span>
              <div>
                <p class="uvalib-slide__chat-author">Hoo Helper <span class="uvalib-slide__chat-badge">APP</span></p>
                <h3>Quietest right now</h3>
                <p>Music (18 people) and Small (23). Clemons is the busiest.</p>
              </div>
            </div>
          </div>
        </section>
        <section id="occupancy" class="uvalib-slide--embed">
          <h2>The occupancy site uses the same tools</h2>
          <p class="uvalib-slide__lede">No AI in the loop. <a href="https://www.library.virginia.edu/" target="_blank" rel="noopener">Open the Library website (new tab)</a></p>
          <iframe title="Sample embedded page: library occupancy" loading="lazy" srcdoc="<!doctype html><html lang=en><title>Library occupancy (sample)</title><style>body{margin:1.5rem;color:#232d4b;font:1.25rem/1.4 Arial,sans-serif}</style><h1>Library occupancy</h1><p>A sample page in the frame: a deck would embed the live site here.</p></html>"></iframe>
          <aside class="notes"><p>If the frame is blank, use the link.</p></aside>
        </section>
      </uvalib-slides>`;
}

/** The show-more example's activity log: 24 sign-ins, newest first. */
/** The server-rendered example's ten audit entries (of 12): the same markup with and without JavaScript. */
const SHOW_MORE_AUDIT = `      <uvalib-show-more href="?activity=all" total="12" noun="entries">
        <ul class="activity">
          <li><time datetime="2026-12-16">16 December 2026</time> Sign-in from Claude approved</li>
          <li><time datetime="2026-12-15">15 December 2026</time> Access token refreshed</li>
          <li><time datetime="2026-12-14">14 December 2026</time> Sign-in from a desktop app approved</li>
          <li><time datetime="2026-12-12">12 December 2026</time> Scope “catalog search” granted</li>
          <li><time datetime="2026-12-11">11 December 2026</time> Access token refreshed</li>
          <li><time datetime="2026-12-09">9 December 2026</time> Sign-in from Claude Code approved</li>
          <li><time datetime="2026-12-08">8 December 2026</time> Connection “Research assistant” removed</li>
          <li><time datetime="2026-12-05">5 December 2026</time> Access token refreshed</li>
          <li><time datetime="2026-12-03">3 December 2026</time> Sign-in from Claude approved</li>
          <li><time datetime="2026-12-01">1 December 2026</time> Scope “account loans” granted</li>
        </ul>
        <p data-show-more-fallback><a href="?activity=all">All 12 entries</a></p>
      </uvalib-show-more>`;

/** HTML for an attribute value (the no-JavaScript frame's srcdoc). */
const attrValue = (html: string) => html.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

const SHOW_MORE_ACTIVITY = Array.from({ length: 24 }, (_, i) => {
  const day = 30 - i;
  const from = ['Claude', 'a desktop app', 'Claude Code'][i % 3];
  return `          <li><time datetime="2026-11-${String(day).padStart(2, '0')}">${day} November 2026</time> Signed in from ${from}</li>`;
}).join('\n');

/** The show-more example's connections: 10 agents. */
const SHOW_MORE_CONNECTIONS = [
  'Claude',
  'Claude Code',
  'A desktop app',
  'Research assistant',
  'Course reserves helper',
  'Citation manager',
  'Reading list builder',
  'Special Collections finder',
  'Data services notebook',
  'Interlibrary loan tracker',
]
  .map(
    (name, i) =>
      `            <tr><th scope="row">${name}</th><td>${i + 1} September 2026</td><td>${30 - i} November 2026</td></tr>`,
  )
  .join('\n');

/** The loan-status example's lists (issue #113): [title, attributes], in rank order already. */
const LOANS: [string, string][] = [
  ['Middlemarch', 'due="2026-12-01"'],
  ['The Waves', 'state="recalled" due="2027-02-01" recall-due="2026-12-15"'],
  ['Bleak House', 'state="recalled" due="2027-01-20" recall-due="2026-12-22"'],
  ['Moby-Dick', 'state="lost" due="2026-10-02"'],
  ['Emma', 'state="claims-returned" due="2026-11-20"'],
  ['Phone charger, 3-hour loan', 'due="2026-12-18T15:00"'],
  ['Persuasion', 'due="2026-12-19"'],
  ['Dubliners', 'due="2026-12-21"'],
  ['Ulysses', 'due="2027-01-15T23:59"'],
  ['A thesis on interlibrary loan', 'due="2027-12-22"'],
  ['Course reserve folder', ''],
];
const HOLDS: [string, string][] = [
  ['The Hours', 'state="ready" pickup-by="2026-12-18"'],
  ['Beloved', 'state="ready" pickup-by="2026-12-28"'],
  ['Song of Solomon', 'state="ready" pickup-by="2026-12-16"'],
  ['Things Fall Apart', 'state="in-transit"'],
  ['White Teeth', 'state="waiting" queue-position="1"'],
  ['Wolf Hall', 'state="waiting" queue-position="4"'],
];
const loanItems = (list: [string, string][], indent: string) =>
  list
    .map(
      ([title, attrs]) =>
        `${indent}<li><cite>${title}</cite> <uvalib-loan-status badge now="2026-12-18T10:00"${attrs ? ` ${attrs}` : ''}></uvalib-loan-status></li>`,
    )
    .join('\n');

export const presets: Preset[] = [
  {
    id: 'full-page',
    group: 'Page',
    title: 'Full page',
    description:
      'The default for any library page: one site-page wraps the content and renders the skip link, header, single main and footer; favicon adds the Library favicon.',
    files: {
      'index.html': {
        content: page({
          title: 'Page with sidebar',
          styles: true,
          body: `    <site-page favicon>
      <div class="layout">
        <nav aria-label="Section">
          <ul>
            <li><a href="#a">Section A</a></li>
            <li><a href="#b">Section B</a></li>
          </ul>
        </nav>
        <article>
          <h1>Page with sidebar</h1>
          <p>Sidebars and articles are plain children. Do not add a second main element.</p>
        </article>
      </div>
    </site-page>`,
        }),
      },
      'styles.css': {
        content: `/* Page layout for your own content; the chrome needs no CSS. */
.layout {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr));
  gap: 2rem;
  padding: 1rem;
}
`,
      },
    },
  },
  {
    id: 'pre-footer',
    group: 'Page',
    title: 'Pre-footer slot',
    description:
      'Put an element with slot="pre-footer" inside site-page for a band of content above the footer links; it only renders when it has content.',
    files: {
      'index.html': {
        content: page({
          title: 'Page with a pre-footer band',
          body: `    <site-page>
      <h1>Page with a pre-footer band</h1>
      <p>The band below sits between the page content and the footer.</p>
      <div slot="pre-footer">
        <h2>Need help?</h2>
        <p><a href="https://www.library.virginia.edu/askalibrarian">Ask a Librarian</a></p>
      </div>
    </site-page>`,
        }),
      },
    },
  },
  {
    id: 'theming',
    group: 'Page',
    title: 'Theming with tokens and parts',
    description:
      'Change appearance only through inherited --uva-* tokens and site-page::part(header|footer|main); never pierce the shadow roots.',
    files: {
      'index.html': {
        content: page({
          title: 'Themed page',
          styles: true,
          body: `    <site-page>
      <h1>Themed page</h1>
      <p>Edit styles.css: tokens are set on :root, parts style the chrome's landmarks.</p>
    </site-page>`,
        }),
      },
      'styles.css': {
        content: `/* Inherited tokens: set them on :root or an ancestor of site-page. */
:root {
  --uva-brand-blue: #141e3c;
  --uva-brand-orange: #b35900;
  --uva-font-size-base: 18px;
}

/* Shadow parts re-exported by site-page. */
site-page::part(header) {
  border-block-end: 4px solid var(--uva-brand-orange);
}

site-page::part(main) {
  max-inline-size: 60rem;
  margin-inline: auto;
  padding: 1rem;
}

site-page::part(footer) {
  margin-block-start: 2rem;
}
`,
      },
    },
  },
  {
    id: 'light-dom-host-css',
    group: 'Page',
    title: 'Light DOM styled by host CSS',
    description:
      'Use no-shadow-dom only when the host site’s own stylesheet should style the chrome: unlayered host CSS wins over the components’ @layer uvalib styles.',
    files: {
      'index.html': {
        content: page({
          title: 'Host-styled page',
          styles: true,
          body: `    <site-page no-shadow-dom>
      <h1>Host-styled page</h1>
      <p>The site stylesheet styles the header, footer and content.</p>
    </site-page>`,
        }),
      },
      'styles.css': {
        content: `/* Unlayered host CSS wins over the components' @layer uvalib styles. */
site-header a {
  color: #232d4b;
  text-decoration-thickness: 2px;
}

site-footer footer {
  border-block-start: 6px solid #e57200;
}
`,
      },
    },
  },
  {
    id: 'dark-mode',
    group: 'Page',
    title: 'Dark mode',
    description:
      'Opt in with color-scheme-switch: the page follows the system light or dark setting, and a Light / Dark / System control in the header overrides it. Only for sites whose own content supports dark mode.',
    files: {
      'index.html': {
        content: page({
          title: 'Dark mode',
          styles: true,
          head: `
    <!-- Dark mode: apply the stored choice before the first paint. -->
    <link rel="stylesheet" href="${CDN_TOKEN}tokens.css" />
    <script>${COLOR_SCHEME_SNIPPET}</script>`,
          body: `    <site-page color-scheme-switch>
      <h1>Dark mode</h1>
      <p>
        Choose Light, Dark or System under Theme in the header (in the Menu on narrow screens).
        The choice is remembered for this site.
      </p>
      <section class="card" aria-labelledby="own">
        <h2 id="own">Your own content</h2>
        <p>
          Style it with the role tokens, which switch with the scheme, and
          <a href="https://www.library.virginia.edu/askalibrarian">links</a> follow too.
        </p>
      </section>
    </site-page>`,
        }),
      },
      'styles.css': {
        content: `/* Your content follows the scheme through the --uva-color-* role tokens. */
.card {
  padding: 1rem 1.5rem;
  border: 1px solid var(--uva-color-control-border, #808080);
  border-radius: 0.3rem;
  background: var(--uva-color-surface-raised, #ffffff);
}

.card h2,
.card a {
  color: var(--uva-color-link, #232d4b);
}
`,
      },
    },
  },
  {
    id: 'buttons-forms',
    group: 'Page',
    title: 'Buttons and forms',
    description:
      "base.css's classes give your own content the library's buttons, toggles and search box: .uvalib-button (with --secondary, --subtle, --small and --large), a toggle with aria-pressed, .uvalib-input and .uvalib-search-form.",
    files: {
      'index.html': {
        content: page({
          title: 'Buttons and forms',
          body: `    <site-page>
      <h1>Buttons and forms</h1>
      <form class="uvalib-search-form" role="search" action="#results">
        <label for="q">Search the texts</label>
        <input class="uvalib-input" id="q" name="q" type="search" />
        <button class="uvalib-button" type="submit">Search</button>
      </form>
      <h2>Buttons</h2>
      <p>
        <button class="uvalib-button" type="button">Primary</button>
        <button class="uvalib-button uvalib-button--secondary" type="button">Secondary</button>
        <button class="uvalib-button uvalib-button--subtle" type="button">Subtle</button>
        <button class="uvalib-button" type="button" disabled>Disabled</button>
      </p>
      <p>
        <button class="uvalib-button uvalib-button--small" type="button">Small</button>
        <button class="uvalib-button uvalib-button--large" type="button">Large</button>
        <a class="uvalib-button uvalib-button--secondary" href="#next">Next page</a>
      </p>
      <h2>Toggle</h2>
      <p>
        <button class="uvalib-button" type="button" aria-pressed="false" id="breaks">
          Show original line breaks
        </button>
      </p>
      <script>
        document.querySelector('#breaks').addEventListener('click', (e) => {
          const b = e.currentTarget;
          b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'));
        });
      </script>
    </site-page>`,
        }),
      },
    },
  },
  {
    id: 'back-to-top',
    group: 'Page',
    title: 'Back to top',
    description:
      'uvalib-back-to-top, last in a long page: hidden until the top 400px scroll away (read from the page’s own scroll position, in a frame the frame’s), then a 44px “Back to top” button in the bottom corner. It scrolls to the top (smoothly unless you prefer reduced motion) and moves focus to the h1, so keyboard and screen reader users land there too. Hidden, it is not a tab stop. It keeps its own space at the end of the content and sits in it there, so it never covers the last lines or the footer. Hidden in print.',
    files: {
      'index.html': {
        content: page({
          title: 'Minutes of the Board of Visitors',
          components: ['uvalib-back-to-top'],
          body: `    <site-page>
      <h1>Minutes of the Board of Visitors</h1>
${Array.from(
  { length: 8 },
  (_, i) => `      <h2>Session ${i + 1}</h2>
      <p>
        The Board met at the Rotunda. The minutes of the previous session were read and approved.
        The committee on the library reported on the purchase of books and the care of the
        collection, and the Proctor reported on the accounts of the University.
      </p>
      <p>
        Resolved, that the report be received and entered on the journal, and that the Proctor
        be directed to settle the accounts before the next meeting of the Board.
      </p>`,
).join('\n')}
      <uvalib-back-to-top></uvalib-back-to-top>
    </site-page>`,
        }),
      },
    },
  },
  {
    id: 'sidebar-layout',
    group: 'Page',
    title: 'Sidebar layout',
    description:
      "base.css's .uvalib-sidebar-layout for a reading page: the uvalib-contents sidebar first in the source, then the text with a uvalib-pager. Side by side from 913px of the layout's own width (the library's 993px breakpoint less site-page's gutters), the sidebar a quarter of it, 3.5rem from the text; narrower, it stacks in source order, so the contents (a closed Contents button on phones) come before the text. --sticky keeps the contents in view only when side by side; --print-hide-sidebar leaves them out of print. The text column can shrink, so long words wrap and the wide table scrolls inside itself.",
    files: {
      'index.html': {
        content: page({
          title: 'The actress of Padua',
          components: ['uvalib-contents', 'uvalib-pager'],
          body: `    <site-page>
      <h1>The actress of Padua, and other tales</h1>
      <div class="uvalib-sidebar-layout uvalib-sidebar-layout--sticky uvalib-sidebar-layout--print-hide-sidebar">
        <uvalib-contents class="uvalib-sidebar-layout__sidebar">
          <ol>
            <li><a href="#preface">Preface</a></li>
            <li>
              <a href="#part-1">The actress of Padua</a>
              <ol>
                <li><a href="#part-1">Part I. The Key</a></li>
                <li><a href="#part-2">Part II. The Crucifix</a></li>
              </ol>
            </li>
            <li><a href="#notes">Notes on the text</a></li>
          </ol>
        </uvalib-contents>
        <article class="uvalib-sidebar-layout__main">
${[
  ['preface', 'Preface'],
  ['part-1', 'Part I. The Key'],
  ['part-2', 'Part II. The Crucifix'],
]
  .map(
    ([id, title]) => `          <h2 id="${id}">${title}</h2>
          <p>
            Widen the preview past about 1000px: the contents sit beside the text and stay in
            view as you scroll. Narrow it, and they stack above the text as a Contents button.
          </p>
          <p>
            The tale opens in Padua, where the company of players has taken rooms near the
            theatre, and the actress, newly arrived from Venice, is to make her first appearance
            before the city. The manager is anxious; the house is full; the prompter has lost his
            book, and the key to the wardrobe cannot be found.
          </p>`,
  )
  .join('\n')}
          <h2 id="notes">Notes on the text</h2>
          <p>A long word wraps instead of widening the page: Pneumonoultramicroscopicsilicovolcanoconiosis.</p>
          <div class="uvalib-table-scroll" role="region" tabindex="0" aria-labelledby="editions-caption">
            <table class="uvalib-table">
              <caption id="editions-caption">Editions compared</caption>
              <thead>
                <tr><th scope="col">Edition</th><th scope="col">Publisher</th><th scope="col">Place</th><th scope="col">Year</th><th scope="col">Pages</th><th scope="col">Copy</th></tr>
              </thead>
              <tbody>
                <tr><th scope="row">First</th><td>Ticknor, Reed, and Fields</td><td>Boston</td><td>1852</td><td>312</td><td>Albert and Shirley Small Special Collections Library</td></tr>
                <tr><th scope="row">Second</th><td>Ticknor and Fields</td><td>Boston</td><td>1856</td><td>318</td><td>Alderman Library</td></tr>
              </tbody>
            </table>
          </div>
          <uvalib-pager
            prev-href="?section=title-page"
            prev-label="Title page"
            next-href="?section=campaigners-tale"
            next-label="The campaigner's tale"
          ></uvalib-pager>
        </article>
      </div>
    </site-page>`,
        }),
      },
    },
  },
  {
    id: 'vendor-header',
    group: 'Header',
    title: 'Vendor header',
    description:
      'For third-party or vendor sites that are not library.virginia.edu: the header shows only the logo and Ask a Librarian.',
    files: {
      'index.html': {
        content: page({
          title: 'Vendor-hosted page',
          body: `    <site-page header-variant="vendor">
      <h1>Vendor-hosted page</h1>
      <p>Logo and Ask a Librarian only in the header.</p>
    </site-page>`,
        }),
      },
    },
  },
  {
    id: 'site-navigation',
    group: 'Header',
    title: 'Site navigation',
    description:
      'A site with its own navigation gives site-page <a slot="site-links"> children: they replace the library utility links in the header and its Menu popover, and site-links-label names the nav. Mark the current page with aria-current="page".',
    files: {
      'index.html': {
        content: page({
          title: 'Site navigation',
          body: `    <site-page site-links-label="Exhibits">
      <a slot="site-links" href="./">Home</a>
      <a slot="site-links" href="#current" aria-current="page">Current exhibits</a>
      <a slot="site-links" href="#past">Past exhibits</a>
      <a slot="site-links" href="#visit">Visit</a>
      <h1>Current exhibits</h1>
      <p>The header shows this site's links instead of the library utility links. Narrow the preview to see them in the Menu popover.</p>
    </site-page>`,
        }),
      },
    },
  },
  {
    id: 'site-name',
    group: 'Header',
    title: 'Site name',
    description:
      "A sub-site names itself with site-name: shown after the library logo as a link to the site's home (site-name-href, default /). The logo still links to library.virginia.edu; the page keeps its own h1.",
    files: {
      'index.html': {
        content: page({
          title: 'Electronic Text Collections',
          body: `    <site-page site-name="Electronic Text Collections" site-name-href="./" site-links-label="Collections">
      <a slot="site-links" href="#collections">Collections</a>
      <a slot="site-links" href="#search">Search</a>
      <h1>Electronic Text Collections</h1>
      <p>The site's name sits in the header next to the library logo. Narrow the preview: it moves under the logo.</p>
    </site-page>`,
        }),
      },
    },
  },
  {
    id: 'main-navigation',
    group: 'Header',
    title: 'Main navigation',
    description:
      'Every full header shows the library main navigation (About, Using the Library, Research & teaching support, Get help): a row under the logo, and accordions at the top of the Menu popover on narrow screens. Add no-main-nav to turn it off. A <nav slot="main-nav"> child replaces its links, shown here on a standalone site-main-nav.',
    files: {
      'index.html': {
        content: page({
          title: 'Main navigation',
          body: `    <site-page>
      <h1>Main navigation</h1>
      <p>The header above shows the library main navigation by default. Open a group with a click, Enter or Space; Escape closes it. Narrow the preview to see it as accordions at the top of the Menu popover. Add <code>no-main-nav</code> to site-page to turn it off.</p>
      <h2>A custom menu</h2>
      <p>To replace the links, give site-page (or site-header) a <code>&lt;nav slot="main-nav"&gt;</code> child. Here the same markup fills a standalone site-main-nav:</p>
      <site-main-nav label="Example menu">
        <nav slot="main-nav">
          <ul>
            <li><a href="/exhibits">Exhibits</a></li>
            <li>
              <span>Collections</span>
              <ul>
                <li><a href="/collections/maps">Maps</a></li>
                <li><a href="/collections/manuscripts">Manuscripts</a></li>
              </ul>
            </li>
          </ul>
        </nav>
      </site-main-nav>
    </site-page>`,
        }),
      },
    },
  },
  {
    id: 'alerts',
    group: 'Alerts',
    title: 'Library alerts',
    description:
      'site-page shows live UVA Library alerts by default with site-alerts, in library.virginia.edu\'s look: a teal banner in the header, the critical, warning and information alerts in a band under it, and regional alerts at the top of main. Severity is in text as well as colour and icon, warning and information alerts can be dismissed, and the text meets AAA contrast in light and dark. The data comes from the alerts project, loaded headless. Staging deployments use alerts-env="staging"; an app that renders alerts itself sets no-alerts.',
    files: {
      'index.html': {
        content: page({
          title: 'Library alerts',
          body: `    <!-- Production alerts are the default. Staging sites use alerts-env="staging";
         an app that shows alerts itself uses <site-page no-alerts>.
         Without site-page: <site-alerts show="sitewide"> and <site-alerts show="regional">
         from site-alerts.js. -->
    <site-page alerts-env="staging">
      <h1>Library alerts</h1>
      <p>Current staging alerts appear in the header, in the band under it and above this heading. Without alerts nothing is shown. Dismissed alerts stay dismissed on this site, in every tab.</p>
    </site-page>`,
        }),
      },
    },
  },
  {
    id: 'breadcrumbs',
    group: 'Breadcrumbs',
    title: 'Breadcrumbs',
    description:
      'uvalib-breadcrumbs is the breadcrumb trail: <a href> children ending with the current page (a <span>, or a link with aria-current="page"). Given slot="breadcrumbs", site-page places it where library.virginia.edu does: after the header and alerts, before main and outside it, lined up with the content. It is a nav named "Breadcrumb" with an ordered list; the slashes are hidden from screen readers, and long trails wrap.',
    files: {
      'index.html': {
        content: page({
          title: 'Breadcrumbs',
          components: ['uvalib-breadcrumbs'],
          body: `    <site-page>
      <uvalib-breadcrumbs slot="breadcrumbs">
        <a href="./">Home</a>
        <a href="#research">Research &amp; teaching support</a>
        <span>Writing &amp; publication</span>
      </uvalib-breadcrumbs>
      <h1>Writing &amp; publication</h1>
      <p>The trail above sits between the header and main, so the skip link lands past it. Narrow the preview to see a long trail wrap.</p>
    </site-page>`,
        }),
      },
    },
  },
  {
    id: 'breadcrumbs-standalone',
    group: 'Breadcrumbs',
    title: 'Breadcrumbs from JavaScript',
    description:
      'Without the slot, uvalib-breadcrumbs is an ordinary block anywhere in the page: here the first thing in the content, above the h1. Apps that build the trail in JavaScript (React, Vue) set its items property, an array of { label, href? } with the current page last; assigning a new array re-renders, and hash links stay hash links.',
    files: {
      'index.html': {
        content: page({
          title: 'Breadcrumbs from JavaScript',
          components: ['uvalib-breadcrumbs'],
          body: `    <site-page>
      <uvalib-breadcrumbs id="trail"></uvalib-breadcrumbs>
      <h1>Search results</h1>
      <p><button type="button" id="open">Open the first result</button></p>
    </site-page>
    <script type="module">
      await customElements.whenDefined('uvalib-breadcrumbs');
      const trail = document.querySelector('#trail');
      trail.items = [{ label: 'Home', href: './' }, { label: 'Search' }];
      document.querySelector('#open').addEventListener('click', () => {
        trail.items = [
          { label: 'Home', href: './' },
          { label: 'Search', href: '#/search' },
          { label: 'First result' },
        ];
        document.querySelector('h1').textContent = 'First result';
      });
    </script>`,
        }),
      },
    },
  },
  {
    id: 'breadcrumbs-search',
    group: 'Breadcrumbs',
    title: 'Back to the search',
    description:
      'On a record reached from search results, data-return-from on the Search crumb names the search page\'s path (or several, separated by spaces). When the visitor came from that page on the same site with a query string, the crumb links back to that search (/?q=budget&date_start=2023) instead of a blank search; its text stays "Search". Opened in a new tab, or from anywhere else, it keeps its href. Only document.referrer is read: nothing is stored or sent, and hash routes cannot be returned to (referrers never carry the hash).',
    files: {
      'index.html': {
        content: page({
          title: 'Back to the search',
          components: ['uvalib-breadcrumbs'],
          body: `    <site-page>
      <uvalib-breadcrumbs slot="breadcrumbs">
        <a href="./" data-return-from="./">Search</a>
        <a href="#2023">2023</a>
        <span>Meeting minutes, June 2023</span>
      </uvalib-breadcrumbs>
      <h1>Meeting minutes, June 2023</h1>
      <p>Reached from a search such as <code>/?q=budget</code> on this site, the Search crumb above links back to it. Here, opened directly, it links to the search page as written.</p>
    </site-page>`,
        }),
      },
    },
  },
  {
    id: 'collection-cards',
    group: 'Cards',
    title: 'Collection cards',
    description:
      'A grid of collection cards. Each uvalib-card with href makes its heading the one link, stretched over the card; the arrow is only a visual aid. The excerpt is the count of texts. The grid is a list (a screen reader announces how many), four columns above 992px, two through 767px, then one, and cards in a row share a height. Do not wrap a card in an <a>, and do not put another link or button inside a clickable card.',
    files: {
      'index.html': {
        content: page({
          title: 'Collections',
          components: ['uvalib-card', 'uvalib-card-grid'],
          body: `    <site-page>
      <h1>Collections</h1>
      <uvalib-card-grid>
        <uvalib-card href="#early-american-fiction">
          <span slot="heading">Early American Fiction</span>
          128 texts
        </uvalib-card>
        <uvalib-card href="#african-american-newspapers">
          <span slot="heading">African American Newspapers</span>
          42 texts
        </uvalib-card>
        <uvalib-card href="#civil-war-newspapers">
          <span slot="heading">Civil War Newspapers</span>
          17 texts
        </uvalib-card>
      </uvalib-card-grid>
    </site-page>`,
        }),
      },
    },
  },
  {
    id: 'photo-card',
    group: 'Cards',
    title: 'Photo card',
    description:
      'A photo card: an image (alt text that is not the heading, or alt="" when the heading already names it), a count badge, a date in <time>, one category chip, the title and an excerpt. href makes the heading the card’s only link. A card with no href may contain its own links.',
    files: {
      'index.html': {
        content: page({
          title: 'Rotunda',
          components: ['uvalib-card'],
          body: `    <site-page>
      <h1>Addison collection</h1>
      <uvalib-card href="#rotunda">
        <img slot="media" alt="The Rotunda and Lawn, about 1910" src="${iiif('1043731', '!800,600')}" width="5820" height="4668" />
        <span slot="badge">13 photos</span>
        <span slot="heading">Rotunda</span>
        <time slot="meta" datetime="1910">1910</time>
        <span slot="chip">Architecture</span>
        Holsinger Studio photographs of the Rotunda and the Lawn.
      </uvalib-card>
    </site-page>`,
        }),
      },
    },
  },
  {
    id: 'selectable-cards',
    group: 'Cards',
    title: 'Choosing cards',
    description:
      'uvalib-card-grid selectable, for picking several results to cite, ask about or request: each card has a real checkbox labelled “Select” and its title (the label is the 44px target, the card is not), and the title is an ordinary link instead of the whole card. A selected card shows the tick and a thicker edge, not colour alone. The bar above says “N selected” politely, with Clear selection; the grid fires uvalib-selection-change with the selected ids (logged below the grid).',
    files: {
      'index.html': {
        content: page({
          title: 'Choose items',
          components: ['uvalib-card', 'uvalib-card-grid'],
          body: `    <site-page>
      <h1>Choose items to cite</h1>
      <uvalib-card-grid selectable min-card-width="15rem">
        <uvalib-card item-id="u4183262" href="#notes-on-virginia">
          <span slot="heading">Notes on the State of Virginia</span>
          <span slot="meta">Thomas Jefferson, 1785</span>
          Book. Special Collections.
        </uvalib-card>
        <uvalib-card item-id="u2398611" href="#rotunda-plans">
          <span slot="heading">Plans of the Rotunda</span>
          <span slot="meta">1822</span>
          Drawings. Special Collections.
        </uvalib-card>
        <uvalib-card item-id="u1187204" href="#board-minutes" selected>
          <span slot="heading">Minutes of the Board of Visitors</span>
          <span slot="meta">1819–1828</span>
          Manuscript. Online.
        </uvalib-card>
      </uvalib-card-grid>
      <p>Selected ids: <output id="ids">u1187204</output></p>
    </site-page>
    <script type="module">
      document.querySelector('uvalib-card-grid').addEventListener('uvalib-selection-change', (e) => {
        document.querySelector('#ids').value = e.detail.selected.join(', ') || 'none';
      });
    </script>`,
        }),
      },
    },
  },
  {
    id: 'section-pager',
    group: 'Cards',
    title: 'Previous and next',
    description:
      'Previous and next section links, as on a reading page. Each side shows a Previous or Next kicker and the section title, with rel="prev" or rel="next". A long title truncates visually; the full text stays in the accessible name. The landmark is named Sections. One pager per page, or give each a different label.',
    files: {
      'index.html': {
        content: page({
          title: 'Chapter',
          components: ['uvalib-pager'],
          body: `    <site-page>
      <h1>Chapter two</h1>
      <p>The reading continues here. The links below move to the previous and next sections.</p>
      <uvalib-pager
        prev-href="#the-opening"
        prev-label="The opening"
        next-href="#what-follows"
        next-label="What follows the fire, and the years after it"
      ></uvalib-pager>
    </site-page>`,
        }),
      },
    },
  },
  {
    id: 'numbered-pager',
    group: 'Cards',
    title: 'Numbered pages',
    description:
      'Numbered pages. page is the current page (text with aria-current="page", not a link) and pages is how many there are. href-template builds each other page’s address, and must contain {page}. A long range keeps the first page, a window around the current page, the last page, and an ellipsis where numbers are skipped. The landmark is named Pagination.',
    files: {
      'index.html': {
        content: page({
          title: 'Page 10',
          components: ['uvalib-pager'],
          body: `    <site-page>
      <h1>Search results</h1>
      <p>Page 10 of 20. The current page is not a link.</p>
      <uvalib-pager page="10" pages="20" href-template="#p-{page}"></uvalib-pager>
    </site-page>`,
        }),
      },
    },
  },
  {
    id: 'chip-groups',
    group: 'Chips',
    title: 'Year rail, sort and suggestions',
    description:
      'Three uvalib-chip-group modes. A year rail (mode="single", the default): radios drawn as chips in a radio group named by label, one row that scrolls sideways (scroll), each count read as part of the name ("2005, 461 shoots", from count-label). Tab enters at the selected year and the arrow keys move and select. A sort toggle (segmented): the same radios joined into one bar. Its description, the hint under it, is tied to the radio group with aria-describedby, so it is read when focus enters the group. Category filters (mode="multi"): toggle buttons with aria-pressed and an array value. Suggestions (mode="links"): plain links that fire a cancelable select. A colour key (data-swatch): the category chips with a decorative colour square each, as the legend of a chart or map; the name stays the label. A selected chip is filled and ticked, never colour alone. Each fires change with { value }; the line under the rail shows it. url-param="year" would keep the year in the address.',
    files: {
      'index.html': {
        content: page({
          title: 'Browse the archive',
          components: ['uvalib-chip-group'],
          body: `    <site-page>
      <h1>Browse the archive</h1>
      <h2>Year</h2>
      <uvalib-chip-group id="years" label="Year" count-label="shoots" value="" scroll>
        <button value="" data-count="3694">All Years</button>
        <button value="2004" data-count="213">2004</button>
        <button value="2005" data-count="461">2005</button>
        <button value="2006" data-count="388">2006</button>
        <button value="2007" data-count="520">2007</button>
        <button value="2008" data-count="297">2008</button>
        <button value="2009" data-count="344">2009</button>
        <button value="2010" data-count="412">2010</button>
        <button value="2011" data-count="276">2011</button>
        <button value="2012" data-count="301">2012</button>
        <button value="2013" data-count="482">2013</button>
      </uvalib-chip-group>
      <p id="status" role="status">Showing all years.</p>
      <h2>Sort</h2>
      <uvalib-chip-group
        label="Sort by"
        segmented
        value="photos"
        description="Most photos puts the largest series first. Date runs from the oldest shoot to the newest."
      >
        <button value="photos">Most photos</button>
        <button value="date">Date</button>
        <button value="title">Title A–Z</button>
      </uvalib-chip-group>
      <h2>Category</h2>
      <uvalib-chip-group mode="multi" label="Category" count-label="series" value="traditions">
        <button value="traditions" data-count="9">Traditions</button>
        <button value="architecture" data-count="14">Architecture</button>
        <button value="sports" data-count="21">Sports</button>
        <button value="people" data-count="6">People</button>
      </uvalib-chip-group>
      <h2>Photos by category</h2>
      <p>The chips are the map's colour key: each colour is also named by its label.</p>
      <uvalib-chip-group mode="multi" label="Map categories" count-label="photos" value="athletics,architecture">
        <button value="athletics" data-count="4203" data-swatch="#e57200">Athletics</button>
        <button value="architecture" data-count="1180" data-swatch="#232d4b">Architecture</button>
        <button value="traditions" data-count="912" data-swatch="#25cad3">Traditions</button>
        <button value="people" data-count="640" data-swatch="#62bb46">People</button>
      </uvalib-chip-group>
      <h2>Try a search</h2>
      <uvalib-chip-group mode="links" label="Suggested searches">
        <a href="#q=snow-on-the-lawn">snow on the Lawn</a>
        <a href="#q=rotunda-fire">Rotunda fire</a>
        <a href="#q=graduation">graduation</a>
      </uvalib-chip-group>
    </site-page>
    <script>
      document.querySelector('#years').addEventListener('change', (e) => {
        document.querySelector('#status').textContent = e.detail.value
          ? \`Showing \${e.detail.value}.\`
          : 'Showing all years.';
      });
    </script>`,
        }),
      },
    },
  },
  {
    id: 'css-only-tags',
    group: 'Chips',
    title: 'Tags without JavaScript',
    description:
      'base.css\'s CSS-only tags, the no-JavaScript form of <uvalib-tag-list>, for frames where the components cannot run (a CMS preview pane, server-rendered markup before scripts load): a <ul class="uvalib-tag-list" role="list"> of <a class="uvalib-tag" href> links (outlined pills) and <span class="uvalib-tag"> plain tags (filled chips), with the element\'s look, 2rem targets, focus ring, dark mode and forced colours. Name the list with aria-labelledby or aria-label. Below it, <uvalib-tag-list> wraps the same markup and upgrades it: it reads the list as its items, adds its label and Show all, and the list itself is no longer shown.',
    files: {
      'index.html': {
        content: page({
          title: 'Prompt tools',
          components: ['uvalib-tag-list'],
          body: `    <site-page>
      <h1>Prompt tools</h1>
      <h2 id="tools-css">Without JavaScript (base.css only)</h2>
      <ul class="uvalib-tag-list" role="list" aria-labelledby="tools-css">
        <li><a class="uvalib-tag" href="#tool=search_catalog">search_catalog</a></li>
        <li><a class="uvalib-tag" href="#tool=get_library_hours">get_library_hours</a></li>
        <li><span class="uvalib-tag">find_databases</span></li>
        <li><span class="uvalib-tag">get_citations</span></li>
      </ul>
      <h2>The same markup, upgraded by the element</h2>
      <uvalib-tag-list label="Tools" hide-label limit="3">
        <ul class="uvalib-tag-list" role="list">
          <li><a class="uvalib-tag" href="#tool=search_catalog">search_catalog</a></li>
          <li><a class="uvalib-tag" href="#tool=get_library_hours">get_library_hours</a></li>
          <li><span class="uvalib-tag">find_databases</span></li>
          <li><span class="uvalib-tag">get_citations</span></li>
        </ul>
      </uvalib-tag-list>
    </site-page>`,
        }),
      },
    },
  },
  {
    id: 'tabs',
    group: 'Cards',
    title: 'Tabs',
    description:
      'uvalib-tabs builds the tablist from each section’s data-tab label. Arrow keys move and select; Home and End jump. url-param="tab" puts the panel id in the address, and Back restores the previous tab. The first panel is visible before the element upgrades.',
    files: {
      'index.html': {
        content: page({
          title: 'Tabs',
          components: ['uvalib-tabs'],
          body: `    <site-page>
      <h1>The archive</h1>
      <uvalib-tabs url-param="tab">
        <section data-tab="Events" id="events">
          <h2>Events</h2>
          <p>Talks and exhibitions this month.</p>
        </section>
        <section data-tab="Stories" id="stories">
          <h2>Stories</h2>
          <p>Essays from the collections.</p>
        </section>
        <section data-tab="People" id="people">
          <h2>People</h2>
          <p>Staff and the people in the photographs.</p>
        </section>
      </uvalib-tabs>
    </site-page>`,
        }),
      },
    },
  },
  {
    id: 'person-cards',
    group: 'Cards',
    title: 'Person cards',
    description:
      'media-shape="circle" crops each portrait to a circle and keeps the image alt. The count badge still sits on the picture. The heading is the card’s one link.',
    files: {
      'index.html': {
        content: page({
          title: 'People',
          components: ['uvalib-card', 'uvalib-card-grid'],
          body: `    <site-page>
      <h1>People</h1>
      <uvalib-card-grid>
        <uvalib-card media-shape="circle" href="#ada">
          <img slot="media" alt="Portrait of Ada Lovelace" src="${iiif('1043731', ',440')}" width="5820" height="4668">
          <span slot="badge">3</span>
          <span slot="heading">Ada Lovelace</span>
        </uvalib-card>
        <uvalib-card media-shape="circle" href="#alan">
          <img slot="media" alt="Portrait of Alan Turing" src="${iiif('1039613', ',440')}" width="5882" height="4307">
          <span slot="heading">Alan Turing</span>
        </uvalib-card>
      </uvalib-card-grid>
    </site-page>`,
        }),
      },
    },
  },
  {
    id: 'story-card',
    group: 'Cards',
    title: 'Story card',
    description:
      'A static card (no href) can hold an actions row: “Read the story” and “Photos (132)”. A clickable card must not contain those controls, because its link covers the whole card.',
    files: {
      'index.html': {
        content: page({
          title: 'Stories',
          components: ['uvalib-card'],
          body: `    <site-page>
      <h1>Stories</h1>
      <uvalib-card>
        <img slot="media" alt="" src="${iiif('1049095', ',800')}" width="5867" height="4668">
        <span slot="heading">The Lawn in winter</span>
        <a slot="actions" href="#story">Read the story</a>
        <a slot="actions" href="#photos">Photos (132)</a>
        Snow on the Lawn, looking toward the Rotunda.
      </uvalib-card>
    </site-page>`,
        }),
      },
    },
  },
  {
    id: 'load-more',
    group: 'Cards',
    title: 'Load more',
    description:
      'mode="load-more" is a Load more button and “Showing N of M”. The click fires load-more with the next page. This page appends a story and calls loaded() so focus moves to it. for names the list.',
    files: {
      'index.html': {
        content: page({
          title: 'Load more',
          components: ['uvalib-pager'],
          body: `    <site-page>
      <h1>All stories</h1>
      <ul id="stories">
        <li><a href="#story-1">Story 1</a></li>
        <li><a href="#story-2">Story 2</a></li>
        <li><a href="#story-3">Story 3</a></li>
      </ul>
      <uvalib-pager mode="load-more" for="stories" shown="3" total="6" page="1" label="Stories"></uvalib-pager>
    </site-page>
    <script type="module">
      const pager = document.querySelector('uvalib-pager');
      const list = document.getElementById('stories');
      pager.addEventListener('load-more', (e) => {
        const n = list.children.length + 1;
        const a = document.createElement('a');
        a.href = '#story-' + n;
        a.textContent = 'Story ' + n;
        const li = document.createElement('li');
        li.append(a);
        list.append(li);
        pager.shown = n;
        pager.page = e.detail.page;
        pager.loaded(a);
      });
    </script>`,
        }),
      },
    },
  },
  {
    id: 'load-more-unknown-total',
    group: 'Cards',
    title: 'Load more, unknown total',
    description:
      'Ranked search often cannot know the total. With no total the count reads “Showing N”. has-more keeps the button; after the last page the app sets hasMore = false and calls loaded(), so the button goes away and focus stays on the first new result.',
    files: {
      'index.html': {
        content: page({
          title: 'Load more, unknown total',
          components: ['uvalib-pager'],
          body: `    <site-page>
      <h1>Best matches</h1>
      <ul id="matches">
        <li><a href="#match-1">Match 1</a></li>
        <li><a href="#match-2">Match 2</a></li>
      </ul>
      <uvalib-pager mode="load-more" for="matches" shown="2" has-more label="Matches"></uvalib-pager>
    </site-page>
    <script type="module">
      const pager = document.querySelector('uvalib-pager');
      const list = document.getElementById('matches');
      pager.addEventListener('load-more', (e) => {
        let first;
        for (let i = 0; i < 2; i++) {
          const n = list.children.length + 1;
          const a = document.createElement('a');
          a.href = '#match-' + n;
          a.textContent = 'Match ' + n;
          const li = document.createElement('li');
          li.append(a);
          list.append(li);
          first ??= a;
        }
        pager.shown = list.children.length;
        pager.page = e.detail.page;
        // This demo's candidate pool runs out after three pages.
        pager.hasMore = e.detail.page < 3;
        pager.loaded(first);
      });
    </script>`,
        }),
      },
    },
  },
  {
    id: 'contents-sidebar',
    group: 'Contents',
    title: 'Contents sidebar',
    description:
      'uvalib-contents is sub-navigation or a table of contents: a nav landmark named and headed "Contents" (label) holding a nested <ol> or <ul> of links, to any depth. It marks the link to this page with aria-current="page" and the link to the section in the URL hash with aria-current="location", following hash changes. In a sidebar, sticky keeps it in view; at 64rem and below it collapses into a disclosure button that starts closed.',
    files: {
      'index.html': {
        content: page({
          title: 'Contents sidebar',
          styles: true,
          components: ['uvalib-contents'],
          body: `    <site-page>
      <h1>The actress of Padua, and other tales</h1>
      <div class="reader">
        <uvalib-contents sticky>
          <ol>
            <li><a href="#preface">Preface</a></li>
            <li>
              <a href="#part-1">The actress of Padua</a>
              <ol>
                <li><a href="#part-1">Part I. The Key</a></li>
                <li><a href="#part-2">Part II. The Crucifix</a></li>
                <li><a href="#part-3">Part III. The White for the Black</a></li>
              </ol>
            </li>
            <li>
              Other tales
              <ul>
                <li><a href="#tales">The campaigner&#39;s tale</a></li>
              </ul>
            </li>
          </ol>
        </uvalib-contents>
        <article>
          <h2 id="preface">Preface</h2>
          <p>Select an entry in the contents: the link to the section in the address bar is marked as the current location.</p>
          <h2 id="part-1">Part I. The Key</h2>
          <p>The contents stay in view on wide screens (sticky) and scroll by themselves when they are longer than the window.</p>
          <h2 id="part-2">Part II. The Crucifix</h2>
          <p>Narrow the preview below 64rem: the contents collapse into a Contents button, closed until opened.</p>
          <h2 id="part-3">Part III. The White for the Black</h2>
          <p>Each nested level has a bar beside it; top-level entries are divided by rules.</p>
          <h2 id="tales">Other tales</h2>
          <p>A group label without a page of its own is plain text.</p>
        </article>
      </div>
    </site-page>`,
        }),
      },
      'styles.css': {
        content: `/* The reader's layout is your own CSS: a sidebar on wide screens, stacked below 64rem. */
.reader {
  display: grid;
  gap: 2rem;
}
@media (width > 64rem) {
  .reader {
    grid-template-columns: 18rem minmax(0, 1fr);
  }
}
article h2 {
  margin-top: 0;
  padding-top: 1rem;
}
article p {
  min-height: 20rem;
}
`,
      },
    },
  },
  {
    id: 'contents-headings',
    group: 'Contents',
    title: 'Contents from headings',
    description:
      'For a long document, uvalib-contents headings-from="#report" builds the table of contents from the headings in that element: levels="2-3" (the default) lists the h2s with their h3s nested; min="3" shows nothing for a document with fewer than three top-level sections. A heading without an id gets one from its text (the-year-in-numbers, -2 for a repeat); existing ids (#gifts) are kept, so links to sections keep working. It follows headings added or retitled; call refresh() after other changes. Without JavaScript there is no list, so a site that can render the list at build time, as children, should.',
    files: {
      'index.html': {
        content: page({
          title: 'Contents from headings',
          styles: true,
          components: ['uvalib-contents'],
          body: `    <site-page>
      <h1>Friends of the Library: annual report</h1>
      <div class="reader">
        <uvalib-contents sticky headings-from="#report" levels="2-3" min="3"></uvalib-contents>
        <article id="report">
          <h2>Letter from the chair</h2>
          <p>This report is made up for the example. Scroll it: the contents stay in view on wide screens and mark the section in the address bar.</p>
          <h2>The year in numbers</h2>
          <p>Each h2 is a top-level entry; the h3s under it are nested beneath it.</p>
          <h3>Visits and loans</h3>
          <p>Visits and loans are a made-up h3, nested under the year in numbers.</p>
          <h3>Digital collections</h3>
          <p>Headings without an id get one from their text: this one is #digital-collections.</p>
          <h2 id="gifts">Gifts and acquisitions</h2>
          <p>This heading had its own id, #gifts, and keeps it.</p>
          <h3>Manuscripts</h3>
          <p>Select an entry in the contents: its link becomes the current location.</p>
          <h3>Rare books</h3>
          <p>Rare books, another nested entry.</p>
          <h3>Photographs</h3>
          <p>Photographs, the last entry in this group.</p>
          <h2>Events</h2>
          <p>Events, a top-level section.</p>
          <h3>Lectures</h3>
          <p>Lectures, nested under events.</p>
          <h3>Exhibitions</h3>
          <p>Exhibitions, nested under events.</p>
          <h2>Volunteers</h2>
          <p>Volunteers, a section with no sub-sections.</p>
          <h2>Looking ahead</h2>
          <p>Narrow the preview below 64rem: the contents collapse into a Contents button, closed until opened.</p>
          <h2>Appendix: Financial summary</h2>
          <p>Links to sections are stable: the ids come from the headings' text.</p>
        </article>
      </div>
    </site-page>`,
        }),
      },
      'styles.css': {
        content: `/* The reader's layout is your own CSS: a sidebar on wide screens, stacked below 64rem. */
.reader {
  display: grid;
  gap: 2rem;
}
@media (width > 64rem) {
  .reader {
    grid-template-columns: 18rem minmax(0, 1fr);
  }
}
article p {
  min-height: 12rem;
}
`,
      },
    },
  },
  {
    id: 'contents-window',
    group: 'Contents',
    title: 'Long contents with a window',
    description:
      'For a text with hundreds of sections, uvalib-contents shows only part of its contents. full-href="/text/example/" with total="243" draws a "Full contents (243 sections)" link after the list: a call to action, not an entry, still inside the Contents landmark, and a visually hidden line tells screen readers the list is partial ("Showing 7 of 243 sections."). A static site writes only the entries near the current one; here the whole list of four books and 40 chapters is in the page and window="3" shows the current chapter and three either side, with their book, an ellipsis marking each gap. Select a chapter: the window follows it. Without full-href, a "Show all" button would show the rest in place.',
    files: {
      'index.html': {
        content: page({
          title: 'Long contents with a window',
          styles: true,
          components: ['uvalib-contents'],
          body: `    <site-page>
      <h1>A long text in forty chapters</h1>
      <div class="uvalib-sidebar-layout uvalib-sidebar-layout--print-hide-sidebar">
        <uvalib-contents class="uvalib-sidebar-layout__sidebar" sticky window="3" full-href="/text/example/" total="243">
          <ol>
${[1, 2, 3, 4]
  .map(
    (book) => `            <li>
              <a href="#book-${book}">Book ${book}</a>
              <ol>
${Array.from({ length: 10 }, (_, i) => {
  const n = (book - 1) * 10 + i + 1;
  return `                <li><a href="#chapter-${n}">Chapter ${n}</a></li>`;
}).join('\n')}
              </ol>
            </li>`,
  )
  .join('\n')}
          </ol>
        </uvalib-contents>
        <article class="uvalib-sidebar-layout__main">
${[1, 2, 3, 4]
  .map(
    (book) => `          <h2 id="book-${book}">Book ${book}</h2>
${Array.from({ length: 10 }, (_, i) => {
  const n = (book - 1) * 10 + i + 1;
  return `          <h3 id="chapter-${n}">Chapter ${n}</h3>
          <p>Chapter ${n} of a made-up text. Select another chapter in the contents: the window of entries moves with it.</p>`;
}).join('\n')}`,
  )
  .join('\n')}
        </article>
      </div>
    </site-page>`,
        }),
      },
      'styles.css': {
        content: `article p {
  min-height: 10rem;
}
`,
      },
    },
  },
  {
    id: 'finding-aid-tree',
    group: 'Contents',
    title: 'Finding aid tree with a request list',
    description:
      'uvalib-tree shows a finding aid as the WAI-ARIA treeview: one tab stop, Up and Down to move, Right to open (then to enter), Left to close (then to go up), Home, End, and type a letter to jump. The series come from a nested list in the page (shown as a list without JavaScript); the boxes load on demand: opening one fires uvalib-tree-load, the page supplies its folders after a short wait (made up here, as an app would fetch them), and the loading and loaded states are announced. Box 3 fails the first time, to show the error; open it again to retry. With checkboxes, folders (the only checkable nodes) are checked with Space or the box, a polite count says how many, and the request list below follows uvalib-tree-selection-change. Checks do not cascade: a request names folders. Enter on a node with a link follows it (cancel uvalib-tree-activate to route in an app).',
    files: {
      'index.html': {
        content: page({
          title: 'Papers of the Carr family',
          styles: true,
          components: ['uvalib-tree'],
          body: `    <site-page>
      <h1>Papers of the Carr family, 1780–1920</h1>
      <p>Choose folders to request in the reading room.</p>
      <uvalib-tree id="aid" label="Papers of the Carr family" checkboxes noun="folders" singular="folder">
        <ul>
          <li data-id="s1" data-expanded data-dates="1780–1860" data-detail="3 boxes" data-checkable="false">Series I: Correspondence
            <ul>
              <li data-id="b1" data-has-children data-detail="Folders 1–4" data-checkable="false">Box 1</li>
              <li data-id="b2" data-has-children data-detail="Folders 5–8" data-checkable="false" data-badges="Digitized">Box 2</li>
              <li data-id="b3" data-has-children data-detail="Folders 9–12" data-checkable="false">Box 3</li>
            </ul>
          </li>
          <li data-id="s2" data-dates="1801–1840" data-detail="1 box" data-checkable="false" data-badges="Restricted">Series II: Account books
            <ul><li data-id="b4" data-has-children data-checkable="false">Box 4</li></ul>
          </li>
          <li data-id="s3" data-dates="1880–1920" data-checkable="false"><a href="#photographs">Series III: Photographs</a></li>
        </ul>
      </uvalib-tree>
      <h2 id="request-heading">Request list</h2>
      <ul id="request" aria-labelledby="request-heading"></ul>
      <p id="empty">No folders chosen yet.</p>
      <h2 id="photographs">Series III: Photographs</h2>
      <p>Photographs of the family's houses and land, described as one series.</p>
    </site-page>
    <script type="module">
      const aid = document.querySelector('#aid');
      const failed = new Set();
      // Made-up folders for the example, after a short wait (as an app would fetch them).
      aid.addEventListener('uvalib-tree-load', (e) => {
        const { id, supply } = e.detail;
        const n = Number(id.slice(1));
        supply(
          new Promise((resolve, reject) =>
            setTimeout(() => {
              if (id === 'b3' && !failed.has(id)) {
                failed.add(id);
                reject(new Error('The finding aid service did not answer.'));
                return;
              }
              resolve(
                Array.from({ length: 4 }, (_, i) => ({
                  id: id + '-f' + (i + 1),
                  label: 'Folder ' + ((n - 1) * 4 + i + 1) + ': Letters',
                  dates: String(1780 + n * 10 + i),
                  badges: id === 'b2' ? ['Digitized'] : [],
                })),
              );
            }, 600),
          ),
        );
      });
      const list = document.querySelector('#request');
      const empty = document.querySelector('#empty');
      aid.addEventListener('uvalib-tree-selection-change', () => {
        list.replaceChildren(
          ...aid.selectedNodes.map((node) => {
            const li = document.createElement('li');
            li.textContent = node.label + ' (' + node.dates + ')';
            return li;
          }),
        );
        empty.hidden = aid.selected.length > 0;
      });
    </script>`,
        }),
      },
      'styles.css': {
        content: `uvalib-tree {
  margin-block: 1rem 2rem;
}
`,
      },
    },
  },
  {
    id: 'record-metadata',
    group: 'Metadata',
    title: 'Record metadata',
    description:
      'uvalib-metadata shows a record\'s details from a plain <dl>: label and value side by side when there is room, stacked when narrow. Values can be text, links or lists; a download link with data-size shows its size ("EPUB · 184 KB") and keeps its download attribute. Its attributes add the credit and rights rows Special Collections asks for: creator, organization, rights (a rightsstatements.org or Creative Commons URL, shown by its short name), a link about rights and permissions, and How to cite with a Copy citation button. list-limit="8" shortens the long Participants list (made-up names) to eight and a "Show all 34 participants" button that reveals the rest in place and moves focus to the first one revealed.',
    files: {
      'index.html': {
        content: page({
          title: 'Record metadata',
          components: ['uvalib-metadata'],
          body: `    <site-page>
      <h1>The actress of Padua, and other tales</h1>
      <uvalib-metadata
        creator="Smith, Richard Penn"
        organization="Albert and Shirley Small Special Collections Library"
        rights="http://rightsstatements.org/vocab/NoC-US/1.0/"
        rights-info="https://www.library.virginia.edu/policies/use-of-materials"
        citation-title="The actress of Padua, and other tales"
        list-limit="8"
      >
        <dl>
          <div>
            <dt>Collection</dt>
            <dd><a href="#collection">Early American Fiction, 1789-1875</a></dd>
          </div>
          <div>
            <dt>Date</dt>
            <dd>1836</dd>
          </div>
          <div>
            <dt>Subjects</dt>
            <dd>
              <ul>
                <li>Short stories</li>
                <li>American literature -- 1783-1850</li>
                <li>American literature -- 19th century</li>
              </ul>
            </dd>
          </div>
          <div>
            <dt>Download</dt>
            <dd>
              <ul>
                <li><a href="eaf375v1.epub" download data-size="184 KB">EPUB</a></li>
                <li><a href="eaf375v1.txt" download data-size="369 KB">Plain text</a></li>
                <li><a href="eaf375v1.xml" download data-size="494 KB">TEI XML (source)</a></li>
              </ul>
            </dd>
          </div>
          <div>
            <dt>Page images</dt>
            <dd>Available: select a page number in the text</dd>
          </div>
          <div>
            <dt>Participants</dt>
            <dd>
              <ul>
                <li>Ada Whitcombe</li>
                <li>Bernard Ashford</li>
                <li>Clara Penrose</li>
                <li>Desmond Hale</li>
                <li>Eleanor Briggs</li>
                <li>Franklin Moreau</li>
                <li>Grace Talbot</li>
                <li>Henry Calloway</li>
                <li>Iris Dunmore</li>
                <li>Julian Pryce</li>
                <li>Katherine Vance</li>
                <li>Lionel Mercer</li>
                <li>Margaret Holloway</li>
                <li>Nathaniel Brooke</li>
                <li>Olivia Strand</li>
                <li>Percival Lane</li>
                <li>Quentin Ashby</li>
                <li>Rosalind Keene</li>
                <li>Silas Thornbury</li>
                <li>Theodora Wren</li>
                <li>Ulysses Fairfax</li>
                <li>Vivian Lockhart</li>
                <li>Walter Endicott</li>
                <li>Xavier Dalton</li>
                <li>Yvonne Marsh</li>
                <li>Zachary Pell</li>
                <li>Amelia Crane</li>
                <li>Benedict Royce</li>
                <li>Cecilia Hartwell</li>
                <li>Dorian Sayre</li>
                <li>Evangeline Moss</li>
                <li>Frederick Garland</li>
                <li>Georgiana Tate</li>
                <li>Harold Winslow</li>
              </ul>
            </dd>
          </div>
        </dl>
      </uvalib-metadata>
    </site-page>`,
        }),
      },
    },
  },
  {
    id: 'citation',
    group: 'Metadata',
    title: 'Citation',
    description:
      'uvalib-citation shows one record\'s citation in MLA, APA, Chicago and Bluebook, as Virgo\'s Cite dialog does. The formats are a segmented radio group (one tab stop, the arrow keys choose, the selected one filled and ticked); the selected citation is selectable text in a region named "MLA citation". Copy citation copies it as plain text and as HTML, so the italic title survives a paste into a word processor, and says "MLA citation copied" in a polite status next to the button (AAA text colour, no toast). If the clipboard is unavailable it selects the citation and says so. ris-href adds a Download RIS link. It can sit inline, as here, or inside a dialog. With base.css only the first citation shows before the script runs, and the space for the formats and the button is held, so nothing moves.',
    files: {
      'index.html': {
        content: page({
          title: 'Citation',
          components: ['uvalib-citation'],
          body: `    <site-page>
      <h1>Notes on the State of Virginia</h1>
      <uvalib-citation ris-href="notes-on-the-state-of-virginia.ris">
        <blockquote data-format="MLA">
          Jefferson, Thomas. <i>Notes on the State of Virginia</i>. Edited by William Peden, U of
          North Carolina P, 1955.
        </blockquote>
        <blockquote data-format="APA">
          Jefferson, T. (1955). <i>Notes on the state of Virginia</i> (W. Peden, Ed.). University
          of North Carolina Press. (Original work published 1785)
        </blockquote>
        <blockquote data-format="Chicago">
          Jefferson, Thomas. <i>Notes on the State of Virginia</i>. Edited by William Peden. Chapel
          Hill: University of North Carolina Press, 1955.
        </blockquote>
        <blockquote data-format="Bluebook">
          Thomas Jefferson, <i>Notes on the State of Virginia</i> (William Peden ed., Univ. of N.C.
          Press 1955).
        </blockquote>
      </uvalib-citation>
    </site-page>`,
        }),
      },
    },
  },
  {
    id: 'copy',
    group: 'Metadata',
    title: 'Copy',
    description:
      'uvalib-copy shows a short value with one button that copies it: a call number, and "Link to this record" whose full URL is copied (value). The status next to the button, always in the page, says "Call number copied" politely (no toast). When the clipboard is refused, missing, or blocked by a frame (an MCP App without clipboard permission, checked before calling it so Chromium logs nothing), the value is written in the status and selected, with "press Ctrl+C (Command+C on a Mac) to copy it". The last one uses short-label="Copy" for narrow frames: the button shows "Copy" while its accessible name and status still say "Copy Special Collections call number". The record\'s details below put a Copy button on single rows instead: copy on an items row, or data-copy on a <dd> (a link copies its URL).',
    files: {
      'index.html': {
        content: page({
          title: 'Copy',
          components: ['uvalib-copy', 'uvalib-metadata'],
          body: `    <site-page>
      <h1>Nineteen eighty-four</h1>
      <uvalib-copy label="Copy call number">PR6029.R8 N63 1982</uvalib-copy>
      <uvalib-copy
        label="Copy link to this record"
        value="https://search.lib.virginia.edu/sources/uva_library/items/u4325362"
        >Link to this record</uvalib-copy
      >
      <uvalib-copy short-label="Copy" label="Copy Special Collections call number"
        >MSS 6251-a Box 12 Folder 3</uvalib-copy
      >
      <h2>Details</h2>
      <uvalib-metadata>
        <dl>
          <dt>Author</dt>
          <dd>Orwell, George, 1903-1950</dd>
          <dt>ISBN</dt>
          <dd data-copy>9780452284234</dd>
          <dt>Permalink</dt>
          <dd data-copy="Copy permalink">
            <a href="https://search.lib.virginia.edu/sources/uva_library/items/u4325362"
              >search.lib.virginia.edu/sources/uva_library/items/u4325362</a
            >
          </dd>
        </dl>
      </uvalib-metadata>
    </site-page>`,
        }),
      },
    },
  },
  {
    id: 'tables',
    group: 'Tables',
    title: 'Tables',
    description:
      "base.css's .uvalib-table: holdings grouped by library (a heading per library, then its table with a caption), with a long barcode that wraps instead of pushing the page sideways on a phone; a striped, compact schedule with right-aligned numbers (.uvalib-table--striped, --compact, __num); and a wide table in .uvalib-table-scroll, a focusable region named by its caption that scrolls inside itself. Every table has a caption; header cells have scope.",
    files: {
      'index.html': {
        content: page({
          title: 'Holdings and schedules',
          body: `    <site-page>
      <h1>Holdings and schedules</h1>
      <h2>Holdings</h2>
      <h3>Clemons Library</h3>
      <table class="uvalib-table">
        <caption>Clemons Library holdings</caption>
        <thead>
          <tr><th scope="col">Location</th><th scope="col">Call number</th><th scope="col">Barcode</th></tr>
        </thead>
        <tbody>
          <tr><td>Stacks</td><td>PS3545 .O337 Z5 2004</td><td>X004812345</td></tr>
          <tr><td>Course reserve</td><td>PS3545 .O337 Z5 2004 c.2</td><td>X004812346</td></tr>
        </tbody>
      </table>
      <h3>Law Library</h3>
      <table class="uvalib-table">
        <caption>Law Library holdings</caption>
        <thead>
          <tr><th scope="col">Location</th><th scope="col">Call number</th><th scope="col">Barcode</th></tr>
        </thead>
        <tbody>
          <tr><td>Law Library Stacks, Lower Level</td><td>KF4550 .A2 1787a vol. 1–4 suppl.</td><td>35000101234567890123456789</td></tr>
        </tbody>
      </table>
      <h2>Opening hours</h2>
      <table class="uvalib-table uvalib-table--striped uvalib-table--compact">
        <caption>Study rooms this week</caption>
        <thead>
          <tr><th scope="col">Day</th><th scope="col">Hours</th><th scope="col" class="uvalib-table__num">Rooms free</th></tr>
        </thead>
        <tbody>
          <tr><th scope="row">Monday</th><td>8 a.m. – midnight</td><td class="uvalib-table__num">12</td></tr>
          <tr><th scope="row">Tuesday</th><td>8 a.m. – midnight</td><td class="uvalib-table__num">7</td></tr>
          <tr><th scope="row">Wednesday</th><td>8 a.m. – midnight</td><td class="uvalib-table__num">14</td></tr>
          <tr><th scope="row">Thursday</th><td>8 a.m. – midnight</td><td class="uvalib-table__num">3</td></tr>
          <tr><th scope="row">Friday</th><td>8 a.m. – 6 p.m.</td><td class="uvalib-table__num">21</td></tr>
        </tbody>
      </table>
      <h2>Circulation by library</h2>
      <div class="uvalib-table-scroll" role="region" tabindex="0" aria-labelledby="circ-caption">
        <table class="uvalib-table">
          <caption id="circ-caption">Items borrowed per month, 2025</caption>
          <thead>
            <tr><th scope="col">Library</th>${SHORT_MONTHS.map((m) => `<th scope="col" class="uvalib-table__num">${m}</th>`).join('')}</tr>
          </thead>
          <tbody>
${CIRCULATION}
          </tbody>
        </table>
      </div>
    </site-page>`,
        }),
      },
    },
  },
  {
    id: 'show-more',
    group: 'Tables',
    title: 'Show more: an activity log and a table',
    description:
      'uvalib-show-more around the page’s own list or table, as the Library connector’s sign-in pages show their activity: the first five items and “Show all 24 sign-ins”. It reveals the rest in place and moves focus to the first new item; “Show fewer” brings focus back to the button. A polite status says “Showing all 24 sign-ins” or “Showing 5 of 24 sign-ins”. A table hides the rows of its bodies; its header stays. With limit + 1 items or fewer there is no button. The last example is link mode (href): the server sent only the short list, so the button is a plain link to ?activity=all. Without JavaScript every item shows, and only the hidden attribute is used, so a strict CSP is fine.',
    files: {
      'index.html': {
        content: page({
          title: 'Connected agents',
          styles: true,
          components: ['uvalib-show-more'],
          body: `    <site-page>
      <h1>Connected agents</h1>
      <h2>Recent activity</h2>
      <uvalib-show-more limit="5" noun="sign-ins">
        <ul class="activity">
${SHOW_MORE_ACTIVITY}
        </ul>
      </uvalib-show-more>
      <h2>Connections</h2>
      <uvalib-show-more limit="4" noun="connections">
        <table class="uvalib-table uvalib-table--striped">
          <caption>Agents connected to your Library account</caption>
          <thead>
            <tr><th scope="col">Agent</th><th scope="col">Connected</th><th scope="col">Last used</th></tr>
          </thead>
          <tbody>
${SHOW_MORE_CONNECTIONS}
          </tbody>
        </table>
      </uvalib-show-more>
      <h2>Older activity</h2>
      <uvalib-show-more href="?activity=all" total="212" noun="sign-ins">
        <ul class="activity">
          <li><time datetime="2026-10-02">2 October 2026</time> Signed in from Claude</li>
          <li><time datetime="2026-09-28">28 September 2026</time> Signed in from Claude</li>
          <li><time datetime="2026-09-21">21 September 2026</time> Signed in from a desktop app</li>
        </ul>
        <a data-show-more-fallback href="?activity=all">All 212 sign-ins</a>
      </uvalib-show-more>
    </site-page>`,
        }),
      },
      'styles.css': {
        content: `.activity {
  padding-inline-start: 1.25rem;
}
.activity li {
  margin-block: 0.25rem;
}
.activity time {
  font-weight: 600;
  margin-inline-end: 0.5rem;
}
`,
      },
    },
  },
  {
    id: 'show-more-server',
    group: 'Tables',
    title: 'Show more from the server, with and without JavaScript',
    description:
      'The server renders only the latest ten audit entries of 12. uvalib-show-more in link mode (href="?activity=all" total="12") adds a “Show all 12 entries” link styled as its button; nothing is hidden. For visitors without JavaScript the custom element never runs, so the page carries its own plain link in a direct child marked data-show-more-fallback, which the element hides once it runs. The second copy is the same markup in a frame with scripts turned off: the element is undefined there, so the list and the fallback link show and nothing else. Copy the markup as it is: the server sends the short list and the fallback; the script only adds the button-styled link.',
    files: {
      'index.html': {
        content: page({
          title: 'Audit log',
          styles: true,
          components: ['uvalib-show-more'],
          body: `    <site-page>
      <h1>Audit log</h1>
      <h2>With JavaScript</h2>
${SHOW_MORE_AUDIT}
      <h2>Without JavaScript</h2>
      <p>The same markup in a frame where scripts are off:</p>
      <iframe
        class="no-js"
        sandbox
        title="The audit log with JavaScript off"
        srcdoc="${attrValue(`<!doctype html><html lang="en"><head><meta charset="utf-8" /><link rel="stylesheet" href="${CDN_TOKEN}base.css" /></head><body>
${SHOW_MORE_AUDIT}
</body></html>`)}"
      ></iframe>
    </site-page>`,
        }),
      },
      'styles.css': {
        content: `.activity {
  padding-inline-start: 1.25rem;
}
.activity li {
  margin-block: 0.25rem;
}
.activity time {
  font-weight: 600;
  margin-inline-end: 0.5rem;
}
.no-js {
  display: block;
  inline-size: 100%;
  block-size: 20rem;
  border: 1px solid var(--uva-color-control-border, #808080);
}
`,
      },
    },
  },
  {
    id: 'edition',
    group: 'Texts',
    title: 'Reading a text (edition.css)',
    description:
      'A TEI text converted to class-annotated HTML (the class is the TEI element name: lg, l, sp, speaker, pb, add, del…) inside .uvalib-edition, styled by edition.css: a letter with its opener, closer and postscript, additions and deletions announced to screen readers, regularised spellings, page-break labels that open the page image in <uvalib-lightbox selector="a.pb-image">, verse with a line number, drama, an epigraph, an ornament and notes. The two toggles are CSS only: original line breaks and the editors’ readings.',
    files: {
      'index.html': {
        content: page({
          title: 'A letter from the University',
          components: ['uvalib-lightbox'],
          head: `\n    <link rel="stylesheet" href="${CDN_TOKEN}edition.css" />`,
          body: `    <site-page>
      <h1>Letters and verse: a sample text</h1>
      <uvalib-lightbox selector=".uvalib-edition a.pb-image"></uvalib-lightbox>
      ${EDITION_TOGGLES}
      ${EDITION_SAMPLE}
    </site-page>`,
        }),
      },
    },
  },
  {
    id: 'audiobook',
    group: 'Texts',
    title: 'Audiobook by chapter (uvalib-audio)',
    description:
      'uvalib-audio over an audiobook page’s list of chapter files, as the Electronic Text Collections publish theirs: one player for the whole list, so starting a chapter stops the one playing. Press a chapter’s Play button (nothing plays on its own): the player above it has Back 15 s, Play/Pause, Forward 30 s, a position slider, the time and a speed select, and the chapter is marked “Now playing”. continuous plays the next chapter when one ends. Pause, reload the page and a Resume button offers to carry on where you stopped. Each chapter keeps its “Read the text” link; the whole recording downloads with its size. The chapters here are short tones made in the page (no media is downloaded); the last one is broken on purpose, to show the error text. With base.css the player’s space is held and the list shows as links before the script runs.',
    files: {
      'index.html': {
        content: page({
          title: 'Alice’s Adventures in Wonderland: audiobook',
          styles: true,
          components: ['uvalib-audio'],
          body: `    <site-page>
      <h1>Alice’s Adventures in Wonderland</h1>
      <p class="byline">Lewis Carroll · 0:36 · a machine-voiced reading</p>
      <uvalib-audio
        label="Alice’s Adventures in Wonderland"
        continuous
        download-label="Download the whole book"
      >
        <ol>
          <li><a href="front.mp3" data-duration="0:06">Front matter</a></li>
          <li>
            <a href="ch1.mp3" data-duration="0:10">1. Down the Rabbit-Hole</a>
            <a href="#text-1">Read the text</a>
          </li>
          <li>
            <a href="ch2.mp3" data-duration="0:08">2. The Pool of Tears</a>
            <a href="#text-2">Read the text</a>
          </li>
          <li data-download>
            <a href="ch3.mp3" data-duration="0:12">3. A Caucus-Race and a Long Tale</a>
            <a href="#text-3">Read the text</a>
          </li>
          <li><a href="ch4.mp3" data-duration="12:31">4. The Rabbit Sends in a Little Bill</a></li>
        </ol>
      </uvalib-audio>
      <script>
        // The demo's chapters: short, quiet tones made here as WAV files (Blob URLs), so the
        // example downloads no media. A real page links to its MP3 or M4A files instead.
        (function () {
          function wav(seconds, freq) {
            var rate = 8000, n = Math.round(seconds * rate), buf = new ArrayBuffer(44 + n);
            var v = new DataView(buf);
            function text(at, s) { for (var i = 0; i < s.length; i++) v.setUint8(at + i, s.charCodeAt(i)); }
            text(0, 'RIFF'); v.setUint32(4, 36 + n, true); text(8, 'WAVE'); text(12, 'fmt ');
            v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
            v.setUint32(24, rate, true); v.setUint32(28, rate, true); v.setUint16(32, 1, true);
            v.setUint16(34, 8, true); text(36, 'data'); v.setUint32(40, n, true);
            for (var i = 0; i < n; i++) {
              var fade = Math.min(1, i / 800, (n - i) / 800);
              v.setUint8(44 + i, 128 + Math.round(16 * fade * Math.sin((2 * Math.PI * freq * i) / rate)));
            }
            return new Blob([buf], { type: 'audio/wav' });
          }
          var el = document.querySelector('uvalib-audio');
          var links = el.querySelectorAll('li > a[data-duration]');
          var lengths = [6, 10, 8, 12];
          var parts = [];
          links.forEach(function (a, i) {
            if (i >= lengths.length) return; // the last stays a missing file: its error shows
            var blob = wav(lengths[i], 330 + i * 110);
            parts.push(blob);
            a.href = URL.createObjectURL(blob);
          });
          var whole = new Blob(parts, { type: 'audio/wav' });
          el.setAttribute('download-href', URL.createObjectURL(whole));
          el.setAttribute('download-size', String(whole.size));
        })();
      </script>
      <h2>Cast</h2>
      <table class="uvalib-table">
        <thead><tr><th scope="col">Character</th><th scope="col">Lines</th></tr></thead>
        <tbody>
          <tr><td>Narrator</td><td>412</td></tr>
          <tr><td>Alice</td><td>186</td></tr>
          <tr><td>The White Rabbit</td><td>23</td></tr>
        </tbody>
      </table>
    </site-page>`,
        }),
      },
      'styles.css': {
        content: `.byline {
  color: var(--uva-color-text-muted, #4b5563);
}
`,
      },
    },
  },
  {
    id: 'photo-grid',
    group: 'Images',
    title: 'Photo grid',
    description:
      'uvalib-photo-grid lays each link out in a justified row from its image width and height (about 220px tall, 140px on a phone). Inside uvalib-lightbox a plain click opens the viewer: Close takes focus, Previous and Next move through the set, and url-param="photo" puts ?photo= in the address so the open image can be shared. Without JavaScript the links still open the image.',
    files: {
      'index.html': {
        content: page({
          title: 'Photo grid',
          components: ['uvalib-lightbox', 'uvalib-photo-grid'],
          body: `    <site-page>
      <h1>Photographs</h1>
      <uvalib-lightbox url-param="photo">
        <uvalib-photo-grid>
${PHOTOS}
        </uvalib-photo-grid>
        <p slot="details">
          Holsinger Studio Collection (MSS 9862), Albert and Shirley Small Special Collections
          Library, University of Virginia. Shown from the Library's IIIF image server.
        </p>
      </uvalib-lightbox>
    </site-page>`,
        }),
      },
    },
  },
  {
    id: 'photo-grid-badges',
    group: 'Images',
    title: 'Photo grid badges',
    description:
      'data-badge draws a label over the thumbnail (“seq”, “3 photos”) and includes it in the link’s accessible name. The alt caption is unchanged. A span slot="badge" inside the link does the same.',
    files: {
      'index.html': {
        content: page({
          title: 'Photo grid badges',
          components: ['uvalib-photo-grid'],
          body: `    <site-page>
      <h1>Sequences</h1>
      <uvalib-photo-grid>
        <a href="${iiif('1042806', '!1600,1600')}" data-badge="seq">
          <img src="${iiif('1042806', ',440')}" alt="Rotunda in snow" width="5805" height="4729" loading="lazy">
        </a>
        <a href="${iiif('1049095', '!1600,1600')}" data-badge="3 photos">
          <img src="${iiif('1049095', ',440')}" alt="The Lawn" width="5867" height="4668" loading="lazy">
        </a>
        <a href="${iiif('1039613', '!1600,1600')}">
          <img src="${iiif('1039613', ',440')}" alt="Rotunda" width="5882" height="4307" loading="lazy">
          <span slot="badge">seq</span>
        </a>
      </uvalib-photo-grid>
    </site-page>`,
        }),
      },
    },
  },
  {
    id: 'page-images',
    group: 'Images',
    title: 'Page images',
    description:
      'uvalib-lightbox can enhance links that are not inside it. selector="a.page" turns these page-number links into the viewer; a modified click, or no JavaScript, still follows the link. The same url-param works on a hash route, written inside the hash.',
    files: {
      'index.html': {
        content: page({
          title: 'Page images',
          styles: true,
          components: ['uvalib-lightbox'],
          body: `    <site-page>
      <h1>A reading page</h1>
      <p>Smith, Richard Penn. <cite>The actress of Padua, and other tales</cite>, 1836. Page images:</p>
      <uvalib-lightbox selector="a.page" url-param="photo"></uvalib-lightbox>
      <p>
${[286686, 286687, 286688, 286689].map((id, i) => pageLink(String(id), i + 2)).join('\n')}
      </p>
    </site-page>`,
        }),
      },
      'styles.css': {
        content: `a.page {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  min-width: 44px;
  min-height: 44px;
  margin: 0.25rem;
  padding: 0.5rem 0.75rem;
}
`,
      },
    },
  },
  {
    id: 'image-regions',
    group: 'Images',
    title: 'Image regions',
    description:
      'uvalib-image-regions outlines regions of a photograph (people, objects) and lists them beside it, under it on a phone. The list is the way in: hover or focus an entry, or its button, and its outline thickens and shows its label while the others dim; hover an outline and its entry is marked; click an outline and focus moves to its entry. The outlines are hidden from screen readers and are not tab stops. Each entry is the page’s own <li data-xywh="percent:x,y,w,h">, so the list works before the script loads, and its buttons are the page’s. Below, the same photograph in uvalib-lightbox: data-regions-list names a hidden <ol> in the page, with its own buttons, which the viewer shows as the region list (the same elements, so the page’s click listener still updates the status line in the viewer’s details) and puts back on close. A Show regions toggle hides the outlines and keeps the list. Region labels here are generic.',
    files: {
      'index.html': {
        content: page({
          title: 'Image regions',
          components: ['uvalib-image-regions', 'uvalib-lightbox'],
          body: `    <site-page>
      <h1>Lawn games</h1>
      <uvalib-image-regions id="regions" label="In this photograph">
        <img src="${iiif('1040162', ',600')}" alt="Dancers in white dresses circle a maypole on the Lawn in front of the Rotunda, watched by a crowd." width="746" height="600">
        <ol>
          <li data-xywh="percent:37.5,58,7,22">Person 1 <button type="button" class="uvalib-button uvalib-button--small" data-name="Person 1">Name Person 1</button></li>
          <li data-xywh="percent:51.5,58,7,22">Person 2 <button type="button" class="uvalib-button uvalib-button--small" data-name="Person 2">Name Person 2</button></li>
          <li data-xywh="percent:62,15,4.5,5.5">Clock</li>
          <li data-xywh="percent:63.5,47,4,7">Doorway</li>
        </ol>
      </uvalib-image-regions>
      <p id="said" role="status"></p>
      <h2>In the viewer</h2>
      <uvalib-lightbox regions-label="In this photograph">
        <a href="${iiif('1040162', '!1600,1600')}" data-caption="Lawn games" data-regions-list="lawn-people"><img src="${iiif('1040162', ',200')}" alt="Lawn games" width="249" height="200" loading="lazy"></a>
        <p slot="details" id="viewer-said" role="status"></p>
      </uvalib-lightbox>
      <ol id="lawn-people" hidden>
        <li data-xywh="percent:37.5,58,7,22">Person 1 <button type="button" class="uvalib-button uvalib-button--small" data-name="Person 1" data-act="Named">Name Person 1</button> <button type="button" class="uvalib-button uvalib-button--small" data-name="Person 1" data-act="Not">Not Person 1</button></li>
        <li data-xywh="percent:51.5,58,7,22">Person 2 <button type="button" class="uvalib-button uvalib-button--small" data-name="Person 2" data-act="Named">Name Person 2</button> <button type="button" class="uvalib-button uvalib-button--small" data-name="Person 2" data-act="Not">Not Person 2</button></li>
        <li data-xywh="percent:62,15,4.5,5.5">Clock</li>
        <li data-xywh="percent:63.5,47,4,7">Doorway</li>
      </ol>
    </site-page>
    <script type="module">
      // The buttons are the page's own: the component only numbers and highlights the entries.
      const said = document.querySelector('#said');
      document.querySelector('#regions').addEventListener('click', (e) => {
        const button = e.target.closest('button[data-name]');
        if (button) said.textContent = 'Naming ' + button.dataset.name + ' (an example: nothing is saved).';
      });
      // The viewer's list is the page's too: this listener keeps working while it is open.
      const viewerSaid = document.querySelector('#viewer-said');
      document.querySelector('#lawn-people').addEventListener('click', (e) => {
        const button = e.target.closest('button[data-act]');
        if (!button) return;
        const what = button.dataset.act === 'Not' ? 'Marked as not ' : 'Naming ';
        viewerSaid.textContent = what + button.dataset.name + ' (an example: nothing is saved).';
      });
      document.querySelector('#regions').addEventListener('select', (e) => {
        said.textContent = 'Outline ' + (e.detail.index + 1) + ' chosen: ' + e.detail.item.label + '.';
      });
    </script>`,
        }),
      },
    },
  },
  {
    id: 'image-versions',
    group: 'Images',
    title: 'Image versions',
    description:
      'data-versions on a lightbox link names other versions of the same picture (an AI colorization, a restoration, an infrared capture), and the viewer compares them over the photo: Reveal moves a divider (click or tap the photo, or use the slider: arrows, Shift+arrow, Home and End), Fade cross-fades, and Switch shows one at a time. compare="wipe" starts with Reveal. The other version loads only when it is first shown, the image keeps its place, and its accessible name ends with what is on screen. version-param="version" keeps the comparison in the address (?version=wipe:40). Here the second version is the same Library IIIF image in its bitonal quality; a real colorization would add a note saying the colours are an AI model’s guess. A version with a different framing gives frame, the original’s box in it: the second photo is a IIIF region (the middle of the plate) whose Full plate version is the whole image with frame="percent:15,15,70,70", so the viewer draws both at the same scale with the detail lined up, and Reveal shows exactly what lies around it (for an AI-expanded frame the note would say “Everything outside the original edges is painted by an AI model.”). A crop’s frame reaches past it: the third photo is the whole image with a Cropped detail version (a IIIF region) whose frame="percent:-125,-62.5,250,250" starts left of and above it, and data-version="1" opens the link on the crop the thumbnail shows, still compared with the original around it.',
    files: {
      'index.html': {
        content: page({
          title: 'Image versions',
          components: ['uvalib-lightbox'],
          body: `    <site-page>
      <h1>Lawn games, two ways</h1>
      <uvalib-lightbox url-param="photo" version-param="version" compare="wipe">
        <a href="${iiif('1040162', '!1600,1600')}" data-caption="Lawn games" data-versions='[{"label":"Original"},{"label":"Bitonal","href":"${iiif('1040162', '!1600,1600').replace('default.jpg', 'bitonal.jpg')}","note":"The IIIF server’s bitonal rendering: every pixel black or white."}]'><img src="${iiif('1040162', ',200')}" alt="Lawn games" width="249" height="200" loading="lazy"></a>
        <a href="${iiif('1040162', '!1600,1600', 'pct:15,15,70,70')}" data-caption="Lawn games, a detail" data-versions='[{"label":"Detail"},{"label":"Full plate","href":"${iiif('1040162', '!1600,1600')}","frame":"percent:15,15,70,70","note":"The whole photograph; the detail is its middle, cropped by the IIIF server."}]'><img src="${iiif('1040162', ',200', 'pct:15,15,70,70')}" alt="Lawn games, a detail" width="249" height="200" loading="lazy"></a>
        <a href="${iiif('1040162', '!1600,1600')}" data-caption="Lawn games, the right side" data-version="1" data-versions='[{"label":"Original"},{"label":"Cropped detail","href":"${iiif('1040162', '!1600,1600', 'pct:50,25,40,40')}","frame":"percent:-125,-62.5,250,250","note":"A crop of the photograph, cut by the IIIF server; the rest of it is not shown."}]'><img src="${iiif('1040162', ',200', 'pct:50,25,40,40')}" alt="Lawn games, the right side" width="249" height="200" loading="lazy"></a>
        <p slot="details">
          Holsinger Studio Collection (MSS 9862), Albert and Shirley Small Special Collections
          Library, University of Virginia. Shown from the Library's IIIF image server.
        </p>
      </uvalib-lightbox>
    </site-page>`,
        }),
      },
    },
  },
  {
    id: 'places-map',
    group: 'Maps',
    title: 'Map: places on Grounds',
    description:
      'uvalib-map draws a map over the page\'s own Leaflet (here leaflet.js 1.9.4 from unpkg, pinned with an integrity hash and loaded with defer before the components; the library never bundles Leaflet, and Leaflet\'s CSS is optional) with the list of places under it. The places are the child list, so without JavaScript, or without Leaflet, the list is still there. Each marker is a link named like "The Rotunda, 2,702 photos" and sized by its count. Tab or the arrow keys move between markers, Enter follows one, and hovering or focusing a list entry highlights its marker (a ring and a larger dot). The Rotunda, its Dome Room and the Jefferson statue share one point, so they are one group marker, "The Rotunda and 2 more places, 3,610 photos" (as are any markers that would overlap at the current zoom): choosing it zooms in, or, when the places cannot part, spreads them in a ring. A skip link jumps past the map. The tiles are OpenStreetMap\'s, fine for an example but not for a busy page (see the README for a tile source). The counts are made up.',
    files: {
      'index.html': {
        content: page({
          title: 'Places on Grounds',
          components: ['uvalib-map'],
          head: `
    <script
      defer
      src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"
      integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo="
      crossorigin=""
    ></script>`,
          body: `    <site-page>
      <h1>Places on Grounds</h1>
      <p>Photographs in the archive, by the place they show.</p>
      <uvalib-map id="places" label="Places on Grounds" count-label="photos">
        <ul>
          <li><a href="#rotunda" data-lat="38.0356" data-lng="-78.5034" data-count="2702" data-description="Jefferson's library for the University, from 1826.">The Rotunda</a></li>
          <li><a href="#dome-room" data-lat="38.0356" data-lng="-78.5034" data-count="600" data-description="The room under the dome.">Dome Room</a></li>
          <li><a href="#jefferson-statue" data-lat="38.0356" data-lng="-78.5034" data-count="308">Jefferson statue</a></li>
          <li><a href="#lawn" data-lat="38.0322" data-lng="-78.5045" data-count="1890" data-description="The pavilions, the gardens and the student rooms.">The Lawn</a></li>
          <li><a href="#alderman" data-lat="38.0367" data-lng="-78.5055" data-count="640">Alderman Library</a></li>
          <li><a href="#brooks" data-lat="38.0361" data-lng="-78.5007" data-count="85">Brooks Hall</a></li>
          <li><a href="#fralin" data-lat="38.0384" data-lng="-78.5027" data-count="120">The Fralin Museum of Art</a></li>
          <li><a href="#carrs-hill" data-lat="38.0393" data-lng="-78.507" data-count="48">Carr's Hill</a></li>
          <li><a href="#memorial-gym" data-lat="38.0372" data-lng="-78.5099" data-count="330">Memorial Gymnasium</a></li>
          <li><a href="#clark" data-lat="38.0327" data-lng="-78.5087" data-count="210">Clark Hall</a></li>
          <li><a href="#scott-stadium" data-lat="38.0311" data-lng="-78.5137" data-count="1150" data-description="Football, and Final Exercises in May.">Scott Stadium</a></li>
          <li><a href="#hospital" data-lat="38.0314" data-lng="-78.499" data-count="96">University Hospital</a></li>
        </ul>
      </uvalib-map>
      <p id="chosen" role="status"></p>
    </site-page>
    <script type="module">
      // Each marker and list entry links to the place (#rotunda here). select fires for a
      // marker first; call preventDefault() on it to stay on the page.
      document.querySelector('#places').addEventListener('select', (e) => {
        document.querySelector('#chosen').textContent = 'You chose ' + e.detail.item.name + '.';
      });
    </script>`,
        }),
      },
    },
  },
  {
    id: 'floorplan',
    group: 'Maps',
    title: 'Floorplan: library spaces & call numbers',
    description:
      'uvalib-floorplan renders a 3D tilted floor-stack overview (view="overview") that opens top-down architectural SVG floorplans with call-number search (try "HQ 796" or "PR 6029"), accessible routing, and self-guided tours. Redrawn after cal.lib.virginia.edu/maps for Edgar Shannon Library.',
    files: {
      'index.html': {
        content: page({
          title: 'Shannon Library floorplan',
          components: ['uvalib-floorplan'],
          body: `    <site-page>
      <h1>Shannon Library floorplan</h1>
      <p>Explore the 3D floor stack or click any floor to open its detailed top-down architectural plan, search call numbers, or run a self-guided tour.</p>
      <uvalib-floorplan id="shannon" label="Edgar Shannon Library" view="overview"></uvalib-floorplan>
    </site-page>
    <script type="module">
      const el = document.querySelector('#shannon');
      await customElements.whenDefined('uvalib-floorplan');
      el.data = {
        building: 'Edgar Shannon Library',
        subtitle: 'Stepped H-plan with central lightwells • Select a floor in 3D or search by room/call number',
        defaultStartId: 'f2-entrance',
        floors: [
          {
            id: 'first',
            label: 'First Floor',
            shortLabel: '1st Floor',
            level: 1,
            width: 2000,
            height: 1640,
            northAngle: 0,
            note: 'Call numbers B, H–J • Gov Documents 130',
            summary: ['Stacks B, H–J', 'Tibetan Room 124', 'Gov Documents 130'],
            architecture: [
              {
                d: 'M 740 100 H 1260 V 280 H 1640 V 480 H 1840 V 1040 H 1520 V 1320 H 1260 V 1460 H 1160 V 1540 H 740 V 1460 H 460 V 1180 H 160 V 620 H 480 V 380 H 740 Z',
                role: 'shell',
              },
              { box: [540, 520, 220, 210], role: 'block' },
              { box: [1240, 520, 220, 210], role: 'block' },
              { box: [830, 320, 340, 1180], role: 'corridor' },
              { box: [220, 740, 1560, 180], role: 'corridor' },
              { box: [590, 900, 320, 280], role: 'stacks-grid' },
              { box: [1090, 900, 320, 280], role: 'stacks-grid' },
              { d: 'M 740 280 H 1260 M 480 620 H 830 M 1170 620 H 1640 M 460 1180 H 1520', role: 'wall' },
              { d: 'M 1000 1530 V 1455 M 980 1475 L 1000 1455 L 1020 1475', role: 'entry-path' },
              { label: 'NORTH PAVILION', x: 1000, y: 155, role: 'label' },
              { label: 'WEST WING', x: 315, y: 665, role: 'label' },
              { label: 'EAST WING', x: 1685, y: 525, role: 'label' },
            ],
            locations: [
              {
                id: 'f1-entrance',
                name: 'South Terrace Entrance',
                kind: 'entrance',
                x: 1000,
                y: 1495,
                isEntrance: true,
                nodeId: 'n1-south',
                description: 'Ground-level entry along the south facade leading into the mobile stack spine.',
              },
              {
                id: 'f1-central',
                name: 'First Floor Central Area',
                kind: 'service',
                x: 1000,
                y: 830,
                d: 'M 860 760 H 1140 V 900 H 860 Z',
                mapLabel: 'Central Hall',
                accent: 'desk',
                nodeId: 'n1-center',
                description: 'Central orientation hub linking the West Wing, East Wing, elevators, and mobile shelving.',
              },
              {
                id: 'f1-stacks-hj',
                name: 'Mobile Shelving Stacks (H–J)',
                kind: 'stacks',
                zone: 'Central Stacks',
                x: 1250,
                y: 1040,
                d: 'M 1090 900 H 1410 V 1180 H 1090 Z',
                mapLabel: 'Stacks H–J',
                accent: 'stacks',
                nodeId: 'n1-stacks-e',
                callNumbers: [
                  { from: 'H', to: 'J', label: 'Social & Political Sciences', shelf: 'Mobile shelving rows 1–24' },
                  { from: 'HQ 1', to: 'HQ 2044', label: 'Family, Marriage, Gender', shelf: 'Rows 8–12' },
                ],
                keywords: ['books', 'social sciences', 'political science', 'stacks'],
              },
              {
                id: 'f1-tibetan',
                name: 'Tibetan Collection Room',
                kind: 'room',
                roomNumber: '124',
                zone: 'West Wing',
                x: 310,
                y: 740,
                box: [190, 680, 240, 125],
                mapLabel: 'Room 124 • Tibetan',
                accent: 'study',
                capacity: 16,
                status: 'available',
                nodeId: 'n1-west-n',
                description: 'Reading room housing the Tibetan Collection (Rooms 121–124). Open Mon–Fri, 10 a.m.–3 p.m.',
              },
              {
                id: 'f1-govdocs',
                name: 'Government Documents',
                kind: 'room',
                roomNumber: '130',
                zone: 'Northeast Wing',
                x: 1450,
                y: 380,
                box: [1285, 305, 325, 145],
                mapLabel: 'Room 130 • Gov Docs',
                accent: 'stacks',
                nodeId: 'n1-ne',
                callNumbers: [
                  { from: 'J 1', to: 'JZ 6530', label: 'Government Documents & Law', shelf: 'Cases A–F' },
                ],
                description: 'Federal and international government documents, maps, and microform readers.',
              },
              {
                id: 'f1-carrels',
                name: 'West Quiet Study Carrels (113–119)',
                kind: 'space',
                zone: 'West Wing',
                x: 310,
                y: 1020,
                box: [190, 940, 240, 165],
                mapLabel: 'Study 113–119',
                accent: 'study',
                capacity: 28,
                status: 'available',
                nodeId: 'n1-west-s',
                keywords: ['quiet', 'carrels', 'outlets'],
              },
              {
                id: 'f1-east-study',
                name: 'East Study & Seminars (108–116)',
                kind: 'room',
                roomNumber: '114',
                zone: 'East Wing',
                x: 1680,
                y: 780,
                box: [1545, 680, 265, 220],
                mapLabel: 'Rooms 108–116',
                accent: 'reservable',
                capacity: 12,
                reservable: true,
                status: 'available',
                href: 'https://cal.lib.virginia.edu/spaces',
                actionLabel: 'Reserve study space',
                nodeId: 'n1-east',
              },
              {
                id: 'f1-printer',
                name: 'Printer / Copier / Scanner',
                kind: 'resource',
                x: 780,
                y: 830,
                nodeId: 'n1-west-mid',
                keywords: ['print', 'scan', 'copy', 'cavalier print'],
                description: 'Color printing, scanning to email/USB, and copying.',
              },
              {
                id: 'f1-elevator',
                name: 'Central Elevator',
                kind: 'elevator',
                x: 915,
                y: 430,
                nodeId: 'n1-elev',
                description: 'Step-free elevator serving Floors 1–5.',
              },
              {
                id: 'f1-stairs',
                name: 'Central Stairs',
                kind: 'stairs',
                x: 1085,
                y: 430,
                nodeId: 'n1-stairs',
                accessible: false,
                description: 'Central staircase connecting Floors 1–5.',
              },
              {
                id: 'f1-restroom',
                name: 'Restrooms',
                kind: 'restroom',
                x: 1120,
                y: 200,
                nodeId: 'n1-north',
                description: 'Accessible all-gender and multi-stall restrooms.',
              },
            ],
            nodes: [
              { id: 'n1-south', x: 1000, y: 1440, label: 'South Corridor' },
              { id: 'n1-stacks-e', x: 1200, y: 1040 },
              { id: 'n1-center', x: 1000, y: 830, label: 'Central Crossroads' },
              { id: 'n1-west-mid', x: 760, y: 830 },
              { id: 'n1-west-n', x: 460, y: 740, label: 'West Wing Corridor' },
              { id: 'n1-west-s', x: 460, y: 1020 },
              { id: 'n1-east', x: 1500, y: 830, label: 'East Wing Corridor' },
              { id: 'n1-ne', x: 1320, y: 380, label: 'Gov Docs Hall' },
              { id: 'n1-north', x: 1000, y: 240, label: 'North Block' },
              { id: 'n1-elev', x: 920, y: 450, kind: 'elevator', label: 'Central Elevator' },
              { id: 'n1-stairs', x: 1080, y: 450, kind: 'stairs', accessible: false, label: 'Central Stairs' },
            ],
            edges: [
              { from: 'n1-south', to: 'n1-center' },
              { from: 'n1-south', to: 'n1-stacks-e' },
              { from: 'n1-center', to: 'n1-stacks-e' },
              { from: 'n1-center', to: 'n1-west-mid' },
              { from: 'n1-west-mid', to: 'n1-west-n' },
              { from: 'n1-west-mid', to: 'n1-west-s' },
              { from: 'n1-center', to: 'n1-east' },
              { from: 'n1-center', to: 'n1-elev' },
              { from: 'n1-center', to: 'n1-stairs', accessible: false },
              { from: 'n1-elev', to: 'n1-north' },
              { from: 'n1-elev', to: 'n1-ne' },
            ],
          },
          {
            id: 'second',
            label: 'Second Floor',
            shortLabel: '2nd Floor',
            level: 2,
            width: 2000,
            height: 1640,
            northAngle: 0,
            note: 'Service Desk, Saxbys, Clemons Bridge & Stacks PR',
            summary: ['Info Desk & Saxbys Cafe', 'Clemons Bridge & Rm 214', 'Stacks K–M & PR'],
            architecture: [
              {
                d: 'M 740 100 H 1260 V 280 H 1640 V 480 H 1840 V 1040 H 1520 V 1320 H 1260 V 1460 H 740 V 1400 H 520 L 340 1580 L 220 1460 L 400 1280 V 1180 H 160 V 620 H 480 V 380 H 740 Z',
                role: 'shell',
              },
              { box: [540, 520, 220, 210], role: 'block' },
              { box: [1240, 520, 220, 210], role: 'block' },
              { box: [830, 240, 340, 1120], role: 'corridor' },
              { box: [220, 740, 1560, 180], role: 'corridor' },
              { d: 'M 480 1200 L 290 1390 L 390 1490 L 580 1300 Z', role: 'corridor' },
              { box: [590, 880, 320, 260], role: 'stacks-grid' },
              { d: 'M 1590 380 H 1655 M 1615 360 L 1590 380 L 1615 400', role: 'entry-path' },
              { label: 'MCCORMICK RD. ENTRY', x: 1475, y: 245, role: 'label' },
              { label: 'SOUTH GALLERY', x: 1000, y: 1205, role: 'label' },
              { label: 'TO CLEMONS LIBRARY', x: 255, y: 1615, role: 'label' },
            ],
            locations: [
              {
                id: 'f2-entrance',
                name: 'McCormick Rd. Entrance (2nd Floor)',
                kind: 'entrance',
                x: 1580,
                y: 380,
                isEntrance: true,
                nodeId: 'n2-ne',
                description: 'Main second-floor bridge entrance from McCormick Road beside Saxbys Coffee.',
              },
              {
                id: 'f2-desk',
                name: 'Service & Information Desk',
                kind: 'service',
                x: 1000,
                y: 310,
                d: 'M 830 225 H 1170 V 385 H 1090 V 290 H 910 V 385 H 830 Z',
                mapLabel: 'Service & Info Desk',
                accent: 'desk',
                nodeId: 'n2-north',
                description: 'Main U-shaped Service & Information Desk for borrowing, course reserves, and research help.',
              },
              {
                id: 'f2-cafe',
                name: 'Saxbys Coffee',
                kind: 'resource',
                x: 1395,
                y: 380,
                box: [1285, 305, 220, 145],
                mapLabel: 'Saxbys Coffee',
                accent: 'cafe',
                nodeId: 'n2-ne',
                keywords: ['coffee', 'cafe', 'food', 'saxbys'],
                description: 'Student-run cafe in the Northeast Pavilion.',
              },
              {
                id: 'f2-room-223',
                name: 'Classroom 223',
                kind: 'room',
                roomNumber: '223',
                zone: 'West Wing',
                x: 310,
                y: 720,
                box: [190, 645, 240, 145],
                mapLabel: 'Classroom 223',
                accent: 'study',
                capacity: 32,
                nodeId: 'n2-west',
              },
              {
                id: 'f2-room-214',
                name: 'Group Study Room 214',
                kind: 'room',
                roomNumber: '214',
                zone: 'East Wing',
                x: 1680,
                y: 740,
                box: [1545, 650, 265, 175],
                mapLabel: 'Room 214',
                accent: 'reservable',
                capacity: 6,
                reservable: true,
                status: 'available',
                href: 'https://cal.lib.virginia.edu/spaces',
                actionLabel: 'Reserve Room 214',
                nodeId: 'n2-east',
                description: 'Reservable room for 6 with wall monitor and whiteboard.',
              },
              {
                id: 'f2-stacks-pr',
                name: 'Literature Stacks (PR & K–M)',
                kind: 'stacks',
                zone: 'Central Stacks',
                x: 750,
                y: 1010,
                box: [590, 880, 320, 260],
                mapLabel: 'Stacks PR • K–M',
                accent: 'stacks',
                nodeId: 'n2-center',
                callNumbers: [
                  { from: 'K', to: 'M', label: 'Law, Education & Music', shelf: 'North bays 1–10' },
                  { from: 'PR 1', to: 'PR 9680', label: 'English Literature', shelf: 'West bays 11–20' },
                ],
              },
              {
                id: 'f2-south-study',
                name: 'South Reading Hall (200 / 205)',
                kind: 'space',
                roomNumber: '200',
                zone: 'South Hall',
                x: 1000,
                y: 1320,
                box: [780, 1225, 440, 190],
                mapLabel: 'Reading Hall 200',
                accent: 'study',
                capacity: 64,
                status: 'available',
                nodeId: 'n2-south',
              },
              {
                id: 'f2-clemons',
                name: 'Connection to Clemons Library',
                kind: 'entrance',
                x: 315,
                y: 1480,
                nodeId: 'n2-clemons',
                description: 'Indoor climate-controlled bridge connecting to Clemons Library.',
              },
              {
                id: 'f2-elevator',
                name: 'Central Elevator',
                kind: 'elevator',
                x: 915,
                y: 465,
                nodeId: 'n2-elev',
              },
              {
                id: 'f2-stairs',
                name: 'Central Stairs',
                kind: 'stairs',
                x: 1085,
                y: 465,
                nodeId: 'n2-stairs',
                accessible: false,
              },
            ],
            nodes: [
              { id: 'n2-ne', x: 1340, y: 380, label: 'McCormick Pavilion' },
              { id: 'n2-north', x: 1000, y: 410, label: 'Service Desk Plaza' },
              { id: 'n2-center', x: 1000, y: 830, label: 'Second Floor Atrium' },
              { id: 'n2-west', x: 460, y: 830, label: 'West Wing' },
              { id: 'n2-east', x: 1500, y: 830, label: 'East Group Study Hall' },
              { id: 'n2-south', x: 1000, y: 1200, label: 'South Reading Hall' },
              { id: 'n2-clemons', x: 440, y: 1340, label: 'Clemons Bridge' },
              { id: 'n2-elev', x: 920, y: 480, kind: 'elevator', label: 'Central Elevator' },
              { id: 'n2-stairs', x: 1080, y: 480, kind: 'stairs', accessible: false, label: 'Central Stairs' },
            ],
            edges: [
              { from: 'n2-ne', to: 'n2-north' },
              { from: 'n2-north', to: 'n2-elev' },
              { from: 'n2-north', to: 'n2-stairs', accessible: false },
              { from: 'n2-elev', to: 'n2-center' },
              { from: 'n2-stairs', to: 'n2-center', accessible: false },
              { from: 'n2-center', to: 'n2-west' },
              { from: 'n2-center', to: 'n2-east' },
              { from: 'n2-center', to: 'n2-south' },
              { from: 'n2-south', to: 'n2-clemons' },
            ],
          },
          {
            id: 'third',
            label: 'Third Floor',
            shortLabel: '3rd Floor',
            level: 3,
            width: 2000,
            height: 1640,
            northAngle: 0,
            note: 'Makerspace, Study Rooms & Stacks PA–PZ',
            summary: ['Makerspace 308 & 313', 'Twin Lightwells', 'Stacks PA–PZ'],
            architecture: [
              {
                d: 'M 740 100 H 1260 V 280 H 1640 V 480 H 1840 V 1040 H 1520 V 1320 H 1260 V 1460 H 740 V 1180 H 460 V 1180 H 160 V 620 H 480 V 380 H 740 Z',
                role: 'shell',
              },
              { box: [540, 520, 220, 210], role: 'block' },
              { box: [1240, 520, 220, 210], role: 'block' },
              { box: [830, 320, 340, 1080], role: 'corridor' },
              { box: [220, 740, 1560, 180], role: 'corridor' },
              { box: [560, 880, 320, 260], role: 'stacks-grid' },
              { box: [1120, 880, 320, 260], role: 'stacks-grid' },
              { label: 'LIGHTWELL W', x: 650, y: 625, role: 'label' },
              { label: 'LIGHTWELL E', x: 1350, y: 625, role: 'label' },
            ],
            locations: [
              {
                id: 'f3-makerspace',
                name: 'Scholars’ Lab Makerspace',
                kind: 'resource',
                roomNumber: '308',
                x: 1000,
                y: 1295,
                box: [800, 1205, 400, 185],
                mapLabel: 'Makerspace 308',
                accent: 'study',
                nodeId: 'n3-south',
                keywords: ['3d print', 'laser cutter', 'makerspace', 'scholars lab'],
                description: '3D printers, prototyping tools, and Scholars’ Lab collaboration tables.',
              },
              {
                id: 'f3-room-317',
                name: 'Group Study Room 317',
                kind: 'room',
                roomNumber: '317',
                x: 1680,
                y: 740,
                box: [1545, 650, 265, 175],
                mapLabel: 'Room 317',
                accent: 'reservable',
                capacity: 8,
                reservable: true,
                status: 'available',
                href: 'https://cal.lib.virginia.edu/spaces',
                actionLabel: 'Reserve Room 317',
                nodeId: 'n3-east',
              },
              {
                id: 'f3-stacks-pa',
                name: 'Classical & Romance Literature (PA–PQ)',
                kind: 'stacks',
                x: 720,
                y: 1010,
                box: [560, 880, 320, 260],
                mapLabel: 'Stacks PA–PQ',
                accent: 'stacks',
                nodeId: 'n3-center',
                callNumbers: [
                  { from: 'PA 1', to: 'PQ 9999', label: 'Classics & Romance Languages' },
                ],
              },
              {
                id: 'f3-elevator',
                name: 'Central Elevator',
                kind: 'elevator',
                x: 915,
                y: 450,
                nodeId: 'n3-elev',
              },
              {
                id: 'f3-stairs',
                name: 'Central Stairs',
                kind: 'stairs',
                x: 1085,
                y: 450,
                nodeId: 'n3-stairs',
                accessible: false,
              },
            ],
            nodes: [
              { id: 'n3-center', x: 1000, y: 830, label: 'Third Floor Atrium' },
              { id: 'n3-east', x: 1500, y: 830 },
              { id: 'n3-south', x: 1000, y: 1200 },
              { id: 'n3-elev', x: 920, y: 480, kind: 'elevator' },
              { id: 'n3-stairs', x: 1080, y: 480, kind: 'stairs', accessible: false },
            ],
            edges: [
              { from: 'n3-center', to: 'n3-east' },
              { from: 'n3-center', to: 'n3-south' },
              { from: 'n3-center', to: 'n3-elev' },
              { from: 'n3-center', to: 'n3-stairs', accessible: false },
            ],
          },
        ],
        connections: [
          {
            fromFloor: 'first',
            fromNode: 'n1-elev',
            toFloor: 'second',
            toNode: 'n2-elev',
            kind: 'elevator',
            label: 'Central Elevator',
            accessible: true,
          },
          {
            fromFloor: 'first',
            fromNode: 'n1-stairs',
            toFloor: 'second',
            toNode: 'n2-stairs',
            kind: 'stairs',
            label: 'Central Stairs',
            accessible: false,
          },
          {
            fromFloor: 'second',
            fromNode: 'n2-elev',
            toFloor: 'third',
            toNode: 'n3-elev',
            kind: 'elevator',
            label: 'Central Elevator',
            accessible: true,
          },
          {
            fromFloor: 'second',
            fromNode: 'n2-stairs',
            toFloor: 'third',
            toNode: 'n3-stairs',
            kind: 'stairs',
            label: 'Central Stairs',
            accessible: false,
          },
        ],
        routes: [
          {
            id: 'shannon-first-tour',
            label: 'Shannon 1st Floor Self-Guided Tour',
            accessible: true,
            stops: [
              {
                floorId: 'first',
                locationId: 'f1-central',
                title: 'Stop 1: First Floor Central Area',
                instruction: 'Start near the central elevators and mobile shelving holding H–J.',
              },
              {
                floorId: 'first',
                locationId: 'f1-tibetan',
                title: 'Stop 2: Tibetan Collection Room',
                instruction: 'Head down the West Wing corridor to Room 124.',
              },
              {
                floorId: 'first',
                locationId: 'f1-govdocs',
                title: 'Stop 3: Government Documents Room',
                instruction: 'Cross through the central corridor to the Northeast Wing (Room 130).',
              },
            ],
          },
        ],
      };
    </script>`,
        }),
      },
    },
  },
  {
    id: 'floorplan-music',
    group: 'Maps',
    title: 'Floorplan: Music Library (accessible route)',
    description:
      'Redrawn Old Cabell Hall semicircular auditorium-bowl floorplan in 3D stacked overview and detailed top-down SVG views, comparing direct stairs vs. step-free elevator and Lower Level accessible ramp to LC Class M, ML, and MT scores.',
    files: {
      'index.html': {
        content: page({
          title: 'Music Library floorplan',
          components: ['uvalib-floorplan'],
          body: `    <site-page>
      <h1>Music Library floorplan</h1>
      <p>Old Cabell Hall semicircular plan: toggle 3D stack overview or top-down floorplan, and compare stairs vs. accessible ramp routing.</p>
      <uvalib-floorplan id="music" label="UVA Music Library" view="overview" accessible-route></uvalib-floorplan>
    </site-page>
    <script type="module">
      const el = document.querySelector('#music');
      await customElements.whenDefined('uvalib-floorplan');
      el.data = {
        building: 'Music Library (Old Cabell Hall)',
        subtitle: 'Semicircular bowl beneath Old Cabell Auditorium • Restrooms are in Old Cabell Hall',
        defaultStartId: 'm-entrance',
        floors: [
          {
            id: 'main',
            label: 'Main Floor',
            shortLabel: 'Main Floor',
            level: 2,
            width: 1400,
            height: 920,
            northAngle: -32,
            note: 'Service Desk, L013 & Curved Study Annulus',
            summary: ['Service Desk & L013', 'Curved Study & Stacks', 'Step-free Hall Elevator'],
            architecture: [
              { d: 'M 140 150 H 1260 A 560 680 0 0 1 140 150 Z', role: 'shell' },
              { d: 'M 525 150 A 175 200 0 0 0 875 150 Z', role: 'block' },
              { d: 'M 185 150 H 525 V 320 H 320 L 220 350 Z', role: 'corridor' },
              { d: 'M 250 150 H 315 M 370 150 V 295 M 875 150 V 300', role: 'wall' },
              { d: 'M 165 110 L 185 155 M 165 135 L 185 155 L 200 132', role: 'entry-path' },
              { label: 'OLD CABELL AUDITORIUM CORE', x: 700, y: 230, role: 'label' },
            ],
            locations: [
              {
                id: 'm-entrance',
                name: 'Main Entrance (Old Cabell Lower Corridor)',
                kind: 'entrance',
                x: 215,
                y: 185,
                isEntrance: true,
                nodeId: 'mn-entry',
              },
              {
                id: 'm-l012',
                name: 'Listening & Seminar Room L012',
                kind: 'room',
                roomNumber: 'L012',
                x: 445,
                y: 225,
                box: [375, 165, 140, 120],
                mapLabel: 'Room L012',
                accent: 'study',
                nodeId: 'mn-entry',
              },
              {
                id: 'm-l013',
                name: 'Reservable Study Room L013',
                kind: 'room',
                roomNumber: 'L013',
                x: 245,
                y: 380,
                box: [165, 315, 165, 130],
                mapLabel: 'Room L013',
                accent: 'reservable',
                capacity: 6,
                reservable: true,
                status: 'available',
                href: 'https://cal.lib.virginia.edu/spaces',
                actionLabel: 'Reserve L013',
                nodeId: 'mn-w',
              },
              {
                id: 'm-desk',
                name: 'Service & Information Desk',
                kind: 'service',
                x: 965,
                y: 240,
                d: 'M 885 170 H 1085 L 1045 310 H 885 Z',
                mapLabel: 'Service Desk',
                accent: 'desk',
                nodeId: 'mn-mid',
              },
              {
                id: 'm-study',
                name: 'Curved Study Space & Reference Stacks',
                kind: 'space',
                x: 700,
                y: 660,
                d: 'M 221 362 A 510 620 0 0 0 1179 362 L 982 275 A 300 365 0 0 1 418 275 Z',
                mapLabel: 'Study Space & Stacks',
                accent: 'study',
                capacity: 36,
                status: 'available',
                nodeId: 'mn-mid',
              },
              {
                id: 'm-printer',
                name: 'Printer / Scanner / Audio Workstation',
                kind: 'resource',
                x: 1125,
                y: 235,
                nodeId: 'mn-e',
              },
              {
                id: 'm-elev',
                name: 'Hall Elevator',
                kind: 'elevator',
                x: 315,
                y: 225,
                nodeId: 'mn-elev',
              },
              {
                id: 'm-stairs',
                name: 'Curved Stairs to Lower Level',
                kind: 'stairs',
                x: 820,
                y: 375,
                nodeId: 'mn-stairs',
                accessible: false,
              },
            ],
            nodes: [
              { id: 'mn-entry', x: 315, y: 270, label: 'Entrance Foyer' },
              { id: 'mn-elev', x: 315, y: 225, kind: 'elevator' },
              { id: 'mn-w', x: 320, y: 360 },
              { id: 'mn-mid', x: 700, y: 430, label: 'Curved Mezzanine' },
              { id: 'mn-e', x: 1060, y: 270 },
              { id: 'mn-stairs', x: 820, y: 375, kind: 'stairs', accessible: false },
            ],
            edges: [
              { from: 'mn-entry', to: 'mn-elev' },
              { from: 'mn-entry', to: 'mn-w' },
              { from: 'mn-w', to: 'mn-mid' },
              { from: 'mn-mid', to: 'mn-e' },
              { from: 'mn-mid', to: 'mn-stairs', accessible: false },
            ],
          },
          {
            id: 'lower',
            label: 'Lower Level (Stacks)',
            shortLabel: 'Lower Level',
            level: 1,
            width: 1400,
            height: 920,
            northAngle: -32,
            note: 'Call numbers M, ML, MT • Step-free Ramp',
            summary: ['Scores M, ML & MT', 'Curved Study Carrels', 'Accessible Ramp'],
            architecture: [
              { d: 'M 140 150 H 1260 A 560 680 0 0 1 140 150 Z', role: 'shell' },
              { d: 'M 415 510 L 660 640 L 895 615 L 1110 475', role: 'corridor' },
              { d: 'M 330 390 L 490 610 M 540 530 L 860 530 M 540 580 L 860 580 M 540 630 L 860 630', role: 'stacks-grid' },
              { label: 'LOWER BOWL STACKS', x: 700, y: 785, role: 'label' },
            ],
            locations: [
              {
                id: 'l-elev',
                name: 'Hall Elevator',
                kind: 'elevator',
                x: 315,
                y: 225,
                nodeId: 'ln-elev',
              },
              {
                id: 'l-ramp',
                name: 'Accessible Ramp',
                kind: 'ramp',
                x: 375,
                y: 355,
                nodeId: 'ln-ramp',
                accent: 'accessible',
                description: 'Step-free ramp connecting the elevator vestibule to the lower-level stacks.',
              },
              {
                id: 'l-carrels',
                name: 'Semicircular Study Carrels',
                kind: 'space',
                x: 700,
                y: 255,
                d: 'M 520 150 A 180 210 0 0 0 880 150 Z',
                mapLabel: 'Study Carrels',
                accent: 'study',
                capacity: 18,
                status: 'available',
                nodeId: 'ln-mid',
              },
              {
                id: 'l-scores',
                name: 'Scores & Music Stacks (M–MT)',
                kind: 'stacks',
                x: 700,
                y: 590,
                d: 'M 250 410 A 475 565 0 0 0 1150 410 L 990 360 A 305 370 0 0 1 410 360 Z',
                mapLabel: 'Scores M / ML / MT',
                accent: 'stacks',
                nodeId: 'ln-mid',
                callNumbers: [
                  { from: 'M 1', to: 'M 5000', label: 'Instrumental & Vocal Scores' },
                  { from: 'ML 1', to: 'ML 3930', label: 'Literature on Music' },
                  { from: 'MT 1', to: 'MT 960', label: 'Musical Instruction & Study' },
                ],
              },
              {
                id: 'l-stairs',
                name: 'Stairs to Main Floor',
                kind: 'stairs',
                x: 820,
                y: 375,
                nodeId: 'ln-stairs',
                accessible: false,
              },
            ],
            nodes: [
              { id: 'ln-elev', x: 315, y: 225, kind: 'elevator' },
              { id: 'ln-ramp', x: 375, y: 355, kind: 'ramp' },
              { id: 'ln-mid', x: 700, y: 455 },
              { id: 'ln-stairs', x: 820, y: 375, kind: 'stairs', accessible: false },
            ],
            edges: [
              { from: 'ln-elev', to: 'ln-ramp' },
              { from: 'ln-ramp', to: 'ln-mid' },
              { from: 'ln-mid', to: 'ln-stairs', accessible: false },
            ],
          },
        ],
        connections: [
          { fromFloor: 'main', fromNode: 'mn-elev', toFloor: 'lower', toNode: 'ln-elev', kind: 'elevator', label: 'Hall Elevator', accessible: true },
          { fromFloor: 'main', fromNode: 'mn-stairs', toFloor: 'lower', toNode: 'ln-stairs', kind: 'stairs', label: 'Main Stairs', accessible: false },
        ],
      };
    </script>`,
        }),
      },
    },
  },
  {
    id: 'floorplan-brown',
    group: 'Maps',
    title: 'Floorplan: Brown Science & Engineering Library',
    description:
      'Three-floor Clark Hall architectural plan in 3D stack overview and detailed top-down SVG views covering Ground Floor stacks (QA–TZ), Intermediate journals, and Main Floor study wings, Sensory Room 145, and reservable rooms 147–156.',
    files: {
      'index.html': {
        content: page({
          title: 'Brown Science & Engineering Library floorplan',
          components: ['uvalib-floorplan'],
          body: `    <site-page>
      <h1>Brown Science &amp; Engineering Library</h1>
      <p>Clark Hall Ground, Intermediate, and Main floors: click any slab in the 3D stack or search rooms and QA–TZ science call numbers.</p>
      <uvalib-floorplan id="brown" label="Brown Science & Engineering Library" view="overview"></uvalib-floorplan>
    </site-page>
    <script type="module">
      const el = document.querySelector('#brown');
      await customElements.whenDefined('uvalib-floorplan');
      el.data = {
        building: 'Brown Science & Engineering Library (Clark Hall)',
        subtitle: 'Symmetrical stepped-T plan across Ground, Intermediate, and Main floors',
        defaultStartId: 'b-entrance',
        floors: [
          {
            id: 'ground',
            label: 'Ground Floor',
            shortLabel: 'Ground',
            level: 0,
            width: 2000,
            height: 1120,
            northAngle: 0,
            note: 'Call numbers QA–TZ & Room G-046',
            summary: ['Stacks QA–TZ', 'Room G-046 & Carrels'],
            architecture: [
              { d: 'M 220 260 H 1780 V 860 H 1260 V 960 H 740 V 860 H 220 Z', role: 'shell' },
              { box: [320, 480, 1360, 120], role: 'corridor' },
              { box: [680, 620, 640, 200], role: 'stacks-grid' },
              { label: 'CLARK HALL GROUND STACKS', x: 1000, y: 340, role: 'label' },
            ],
            locations: [
              {
                id: 'b-g046',
                name: 'Study Room G-046',
                kind: 'room',
                roomNumber: 'G-046',
                x: 440,
                y: 380,
                box: [280, 300, 310, 160],
                mapLabel: 'Room G-046',
                accent: 'study',
                capacity: 12,
                nodeId: 'bg-west',
              },
              {
                id: 'b-stacks-qa',
                name: 'Science & Engineering Stacks (QA–TZ)',
                kind: 'stacks',
                x: 1000,
                y: 720,
                box: [680, 620, 640, 200],
                mapLabel: 'Stacks QA–TZ',
                accent: 'stacks',
                nodeId: 'bg-center',
                callNumbers: [
                  { from: 'QA 1', to: 'QC 999', label: 'Mathematics, Computer Science & Physics' },
                  { from: 'QD 1', to: 'TZ 999', label: 'Chemistry, Earth Sciences & Engineering' },
                ],
              },
              {
                id: 'b-g-elev',
                name: 'Main Elevator',
                kind: 'elevator',
                x: 920,
                y: 380,
                nodeId: 'bg-elev',
              },
              {
                id: 'b-g-stairs',
                name: 'Main Stairs',
                kind: 'stairs',
                x: 1080,
                y: 380,
                nodeId: 'bg-stairs',
                accessible: false,
              },
            ],
            nodes: [
              { id: 'bg-elev', x: 920, y: 420, kind: 'elevator' },
              { id: 'bg-stairs', x: 1080, y: 420, kind: 'stairs', accessible: false },
              { id: 'bg-center', x: 1000, y: 540 },
              { id: 'bg-west', x: 440, y: 540 },
            ],
            edges: [
              { from: 'bg-elev', to: 'bg-center' },
              { from: 'bg-stairs', to: 'bg-center', accessible: false },
              { from: 'bg-center', to: 'bg-west' },
            ],
          },
          {
            id: 'intermediate',
            label: 'Intermediate Floor',
            shortLabel: 'Intermediate',
            level: 1,
            width: 2000,
            height: 1120,
            northAngle: 0,
            note: 'Bound Journals & Reservable Study Tables',
            summary: ['Bound Journals', 'Reservable Tables'],
            architecture: [
              { d: 'M 280 280 H 1720 V 820 H 280 Z', role: 'shell' },
              { box: [360, 480, 1280, 120], role: 'corridor' },
              { box: [420, 620, 480, 160], role: 'stacks-grid' },
              { label: 'INTERMEDIATE MEZZANINE', x: 1000, y: 340, role: 'label' },
            ],
            locations: [
              {
                id: 'b-journals',
                name: 'Current & Bound Science Journals',
                kind: 'stacks',
                x: 660,
                y: 700,
                box: [420, 620, 480, 160],
                mapLabel: 'Science Journals',
                accent: 'stacks',
                nodeId: 'bi-center',
              },
              {
                id: 'b-tables',
                name: 'Reservable Study Tables',
                kind: 'space',
                x: 1380,
                y: 700,
                box: [1100, 620, 520, 160],
                mapLabel: 'Reservable Tables',
                accent: 'reservable',
                capacity: 24,
                reservable: true,
                status: 'available',
                href: 'https://cal.lib.virginia.edu/spaces',
                actionLabel: 'Reserve table',
                nodeId: 'bi-east',
              },
              {
                id: 'b-i-elev',
                name: 'Main Elevator',
                kind: 'elevator',
                x: 920,
                y: 380,
                nodeId: 'bi-elev',
              },
              {
                id: 'b-i-stairs',
                name: 'Main Stairs',
                kind: 'stairs',
                x: 1080,
                y: 380,
                nodeId: 'bi-stairs',
                accessible: false,
              },
            ],
            nodes: [
              { id: 'bi-elev', x: 920, y: 420, kind: 'elevator' },
              { id: 'bi-stairs', x: 1080, y: 420, kind: 'stairs', accessible: false },
              { id: 'bi-center', x: 1000, y: 540 },
              { id: 'bi-east', x: 1380, y: 540 },
            ],
            edges: [
              { from: 'bi-elev', to: 'bi-center' },
              { from: 'bi-stairs', to: 'bi-center', accessible: false },
              { from: 'bi-center', to: 'bi-east' },
            ],
          },
          {
            id: 'main',
            label: 'Main Floor',
            shortLabel: 'Main Floor',
            level: 2,
            width: 2000,
            height: 1120,
            northAngle: 0,
            note: 'Service Desk, Sensory Room 145 & West/East Study Wings',
            summary: ['Service Desk & Rm 133', 'West & East Study Bays', 'Sensory Rm 145 & 155–156'],
            architecture: [
              { d: 'M 780 90 H 1220 V 290 H 1860 V 840 H 1280 V 1020 H 720 V 840 H 140 V 290 H 780 Z', role: 'shell' },
              { box: [420, 490, 1160, 150], role: 'corridor' },
              { d: 'M 1000 110 V 195 M 980 175 L 1000 195 L 1020 175', role: 'entry-path' },
              { label: 'TO CLARK HALL & STREET', x: 1000, y: 72, role: 'label' },
            ],
            locations: [
              {
                id: 'b-entrance',
                name: 'North Entrance (Clark Hall Lobby)',
                kind: 'entrance',
                x: 1000,
                y: 225,
                isEntrance: true,
                nodeId: 'bm-north',
              },
              {
                id: 'b-133',
                name: 'Classroom 133',
                kind: 'room',
                roomNumber: '133',
                x: 865,
                y: 205,
                box: [805, 130, 125, 150],
                mapLabel: 'Rm 133',
                accent: 'reservable',
                capacity: 30,
                nodeId: 'bm-north',
              },
              {
                id: 'b-desk',
                name: 'Service & Information Desk',
                kind: 'service',
                x: 1000,
                y: 445,
                box: [890, 390, 220, 110],
                mapLabel: 'Service Desk',
                accent: 'desk',
                nodeId: 'bm-center',
              },
              {
                id: 'b-west-study',
                name: 'West Study Space',
                kind: 'space',
                x: 310,
                y: 565,
                box: [175, 340, 270, 450],
                mapLabel: 'West Study Space',
                accent: 'study',
                capacity: 42,
                status: 'available',
                nodeId: 'bm-west',
              },
              {
                id: 'b-east-study',
                name: 'East Study Space',
                kind: 'space',
                x: 1690,
                y: 565,
                box: [1555, 340, 270, 450],
                mapLabel: 'East Study Space',
                accent: 'study',
                capacity: 42,
                status: 'available',
                nodeId: 'bm-east',
              },
              {
                id: 'b-155',
                name: 'Group Study Rooms 155 & 156',
                kind: 'room',
                roomNumber: '155',
                x: 615,
                y: 385,
                box: [490, 325, 250, 125],
                mapLabel: 'Rooms 155–156',
                accent: 'reservable',
                capacity: 6,
                reservable: true,
                status: 'available',
                href: 'https://cal.lib.virginia.edu/spaces',
                actionLabel: 'Reserve 155/156',
                nodeId: 'bm-west',
              },
              {
                id: 'b-145',
                name: 'Sensory Room 145 & Rooms 147–148',
                kind: 'room',
                roomNumber: '145',
                x: 1385,
                y: 385,
                box: [1260, 325, 250, 125],
                mapLabel: 'Sensory 145 • 147',
                accent: 'reservable',
                capacity: 2,
                reservable: true,
                status: 'available',
                href: 'https://cal.lib.virginia.edu/spaces',
                actionLabel: 'Reserve Room 145',
                nodeId: 'bm-east',
                description: 'Low-stimulation Sensory Room 145 plus group study rooms 147 and 148.',
              },
              {
                id: 'b-south-study',
                name: 'South Quiet Seating Bay',
                kind: 'space',
                x: 1000,
                y: 865,
                box: [760, 750, 480, 230],
                mapLabel: 'South Study Bay',
                accent: 'study',
                capacity: 28,
                status: 'available',
                nodeId: 'bm-south',
              },
              {
                id: 'b-m-elev',
                name: 'Main Elevator',
                kind: 'elevator',
                x: 1125,
                y: 235,
                nodeId: 'bm-elev',
              },
              {
                id: 'b-m-stairs',
                name: 'Main Stairs',
                kind: 'stairs',
                x: 1125,
                y: 315,
                nodeId: 'bm-stairs',
                accessible: false,
              },
            ],
            nodes: [
              { id: 'bm-north', x: 1000, y: 270 },
              { id: 'bm-elev', x: 1090, y: 270, kind: 'elevator' },
              { id: 'bm-stairs', x: 1090, y: 325, kind: 'stairs', accessible: false },
              { id: 'bm-center', x: 1000, y: 565 },
              { id: 'bm-west', x: 520, y: 565 },
              { id: 'bm-east', x: 1480, y: 565 },
              { id: 'bm-south', x: 1000, y: 740 },
            ],
            edges: [
              { from: 'bm-north', to: 'bm-center' },
              { from: 'bm-north', to: 'bm-elev' },
              { from: 'bm-north', to: 'bm-stairs', accessible: false },
              { from: 'bm-center', to: 'bm-west' },
              { from: 'bm-center', to: 'bm-east' },
              { from: 'bm-center', to: 'bm-south' },
            ],
          },
        ],
        connections: [
          { fromFloor: 'ground', fromNode: 'bg-elev', toFloor: 'intermediate', toNode: 'bi-elev', kind: 'elevator', label: 'Main Elevator', accessible: true },
          { fromFloor: 'ground', fromNode: 'bg-stairs', toFloor: 'intermediate', toNode: 'bi-stairs', kind: 'stairs', label: 'Main Stairs', accessible: false },
          { fromFloor: 'intermediate', fromNode: 'bi-elev', toFloor: 'main', toNode: 'bm-elev', kind: 'elevator', label: 'Main Elevator', accessible: true },
          { fromFloor: 'intermediate', fromNode: 'bi-stairs', toFloor: 'main', toNode: 'bm-stairs', kind: 'stairs', label: 'Main Stairs', accessible: false },
        ],
      };
    </script>`,
        }),
      },
    },
  },
  {
    id: 'floorplan-libcal-shannon',
    group: 'Maps',
    title: 'Floorplan: Shannon from LibCal, with a call number',
    description:
      'The Library’s own floor plans, synced from LibCal LibMaps and shipped in the package: library="shannon" loads them, libraries="all" adds a library list, hide-floor-buttons leaves the choosing to the map itself ("All floors" and the floor list above the map; the floor titles and the library list in the 3D stack), and call-number opens the floor of PS3545 .I345, whose stack LibCal lists but the map does not mark. Try PR6071 .N8 Q40 2015 (a mapped stack) or B 105 (not on these plans).',
    files: {
      'index.html': {
        content: page({
          title: 'Shannon Library floor plans',
          components: ['uvalib-floorplan'],
          body: `    <site-page>
      <h1>Where is PS3545 .I345?</h1>
      <p>From a catalog record: the library and its call number. The floor plans come with the components (no call to LibCal).</p>
      <uvalib-floorplan
        id="plan"
        libraries="all"
        library="shannon"
        call-number="PS3545 .I345"
        hide-floor-buttons
      ></uvalib-floorplan>
      <p id="result"></p>
    </site-page>
    <script type="module">
      const plan = document.querySelector('#plan');
      // found, not-mapped (its floor is known, its stack is not on the map) or not-found.
      plan.addEventListener('uvalib-floorplan-call-number', (e) => {
        document.querySelector('#result').textContent =
          'Result: ' + e.detail.status + (e.detail.stack ? ', ' + e.detail.stack : '') + '.';
      });
    </script>`,
        }),
      },
    },
  },
  {
    id: 'floorplan-libcal-clemons',
    group: 'Maps',
    title: 'Floorplan: Clemons from LibCal, with availability and how busy',
    description:
      'Clemons Library’s floor plans from LibCal with sample availability for its bookable rooms (by LibCal space id, as a page or App gets it from LibCal’s Spaces API): words, a glyph and a pattern for each state, an Available now only filter, and a Book this space link from book-href. A sample busyness estimate (busyness): the whole library’s in a labelled box under the title, with its age kept current each minute, and each floor’s as a pill on its map and a badge in the 3D stack (All floors). Some rooms have their own reading (busyness.spaces, with a comparison): a How busy line in their details apart from their availability, a badge in the Spaces list, and the Not busy only and Quieter first toggles.',
    files: {
      'index.html': {
        content: page({
          title: 'Clemons Library rooms',
          components: ['uvalib-floorplan'],
          body: `    <site-page>
      <h1>Clemons Library rooms</h1>
      <p>Sample availability, as your page or App would pass it in; the component never fetches it.</p>
      <uvalib-floorplan
        id="plan"
        library="clemons"
        floor="georges-student-center"
        view="floor"
        book-href="https://cal.lib.virginia.edu/space/{id}"
      ></uvalib-floorplan>
    </site-page>
    <script type="module">
      const plan = document.querySelector('#plan');
      await customElements.whenDefined('uvalib-floorplan');
      // { LibCal space id: 'available' | 'busy' | 'closed' | 'unknown' }
      plan.availability = {
        15080: 'available',
        15082: 'busy',
        15084: 'closed',
        19357: 'available',
        15065: 'unknown',
        15066: 'busy',
      };
      // How busy, from your occupancy source, mapped to a level: the library's, and each
      // floor's when the source counts floors. Set it with the data, so nothing shifts.
      const ago = (minutes) => new Date(Date.now() - minutes * 60000).toISOString();
      plan.busyness = {
        library: { level: 'busy', percent: 68, updated: ago(4), source: 'the entrance counters' },
        floors: {
          'first-floor': { level: 'a-little-busy', updated: ago(4) },
          'georges-student-center': { level: 'very-busy', percent: 90, updated: ago(4) },
          'third-floor-rmc': { level: 'not-busy', updated: ago(4) },
        },
        // Each room's, by LibCal space id (or location id), when the source counts rooms.
        spaces: {
          15080: { level: 'very-busy', updated: ago(3), comparison: 'busier' },
          15082: { level: 'not-busy', updated: ago(3), comparison: 'quieter' },
          15084: { level: 'a-little-busy', updated: ago(3) },
          19357: { level: 'busy', updated: ago(3), comparison: 'usual' },
          15065: { level: 'not-busy', updated: ago(3) },
        },
      };
    </script>`,
        }),
      },
    },
  },
  {
    id: 'floorplan-app-answer',
    group: 'Maps',
    title: 'Floorplan: an App-sized answer (where is it, book it)',
    description:
      'The answer view for an MCP App (answer): one place, its floor zoomed to it, the answer in a sentence, and Directions and Show the whole floor buttons; within a 500px budget at 320px (the map gives the text its room, down to 6rem), with no picker, filters or directory in the way. The first answers a call number; the second a room, with availability for a chosen time (availability-label, free times) and book-action, whose Book this space button fires uvalib-floorplan-book for the App to book with its own tools. The third is the small answer (answer-size="small") under an item\'s details: the sentence and a short strip of the map, about 230px at 320px, whose Show the map button opens the full answer. The last is a call number the plans can\'t place: the sentence alone, naming the desk to ask at. The room shows its own busyness and the library\'s (busyness.spaces and busyness.library) as one line under the sentence, within the same height budget (the map gives it the room; a small answer shows it the same way, a line more in its 230px). Last, a whole plan for a busy-now App (compact, hide-directory, hide-search, busyness-size="small"): the library\'s level and age on one line under the title, an Estimate details disclosure with the percent, comparison, note and source, and Details and directions in a disclosure that opens when a place is chosen; with five floors it fits 500px at 320px, the map at least 200px.',
    files: {
      'index.html': {
        content: page({
          title: 'Floor plan answers',
          components: ['uvalib-floorplan'],
          body: `    <site-page>
      <h1>Floor plan answers, App-sized</h1>
      <div style="max-inline-size: 320px; display: grid; gap: 1.5rem">
        <uvalib-floorplan library="shannon" answer call-number="PR6029.R8 N63 1982"></uvalib-floorplan>
        <uvalib-floorplan
          id="room"
          library="clemons"
          answer
          book-action
          selected="space-15080"
          availability-label="Free 2–3 pm today"
        ></uvalib-floorplan>
        <section aria-labelledby="item-title" style="display: grid; gap: 0.5rem">
          <h2 id="item-title" style="margin: 0">Nineteen eighty-four</h2>
          <p style="margin: 0">George Orwell, 1949. Shannon Library, 4th Floor Stacks, PR6029.R8 N63 1982.</p>
          <uvalib-floorplan
            library="shannon"
            answer
            answer-size="small"
            call-number="PR6029.R8 N63 1982"
          ></uvalib-floorplan>
        </section>
        <uvalib-floorplan library="shannon" answer answer-size="small" call-number="B105 .A1"></uvalib-floorplan>
        <section aria-labelledby="busy-title" style="display: grid; gap: 0.5rem">
          <h2 id="busy-title" style="margin: 0">How busy is Shannon?</h2>
          <uvalib-floorplan
            id="busy"
            library="shannon"
            view="floor"
            compact
            hide-directory
            hide-search
            busyness-size="small"
          ></uvalib-floorplan>
        </section>
      </div>
      <p id="result" role="status"></p>
    </site-page>
    <script type="module">
      const room = document.querySelector('#room');
      await customElements.whenDefined('uvalib-floorplan');
      // Availability for the chosen time, by LibCal space id: the state, a label, free times.
      const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
      room.availability = {
        15080: {
          status: 'available',
          label: 'Free 2–4 pm',
          freeTimes: [
            { start: today + 'T14:00', end: today + 'T16:00' },
            { start: today + 'T18:00', end: today + 'T19:30' },
          ],
        },
      };
      // How busy the library is, from the App's occupancy tool, mapped to a level.
      const minutesAgo = (m) => new Date(Date.now() - m * 60000).toISOString();
      room.busyness = {
        library: { level: 'a-little-busy', percent: 35, updated: minutesAgo(6) },
        // The room's, from the same reading (by LibCal space id or location id).
        spaces: { 15080: { level: 'busy', updated: minutesAgo(6), comparison: 'busier' } },
      };
      // A busy-now App: the library's reading, shown small (one line and a disclosure).
      document.querySelector('#busy').busyness = {
        library: {
          level: 'busy',
          percent: 70,
          comparison: 'busier',
          updated: minutesAgo(5),
          note: 'Counted at the entrances; the side door is not counted.',
          source: 'the door counters',
        },
      };
      // The App books with its own tools: cancel the event to say it took it.
      room.addEventListener('uvalib-floorplan-book', (e) => {
        e.preventDefault();
        document.querySelector('#result').textContent =
          'The App would book LibCal space ' + e.detail.libcalId + '.';
      });
    </script>`,
        }),
      },
    },
  },
  {
    id: 'search-facets',
    group: 'Search',
    title: 'Search facets',
    description:
      'uvalib-filter (checkbox facet with scope chips and a limit) and uvalib-date-range (year slider plus date inputs). Both are controlled: set their properties from your search state and listen for filter-change, scope-change and date-range-change. The Subject group (150 made-up subjects) shows the filter-group options: collapsible with the library caret (the selected count shows while closed), searchable (accent-insensitive; checked subjects stay at the top), sortable (Count | Name (A–Z)), clearable and match="any". The Format group uses apply-button: changes are staged until Apply, so one search runs per Apply. styles.css holds each facet’s height until its script loads, so the Events log below does not jump.',
    files: {
      'index.html': {
        content: page({
          title: 'Search facets',
          styles: true,
          components: ['uvalib-filter', 'uvalib-date-range'],
          body: `    <site-page>
      <h1>Search facets</h1>
      <div class="facets">
        <uvalib-filter id="people" limit="3"></uvalib-filter>
        <uvalib-filter
          id="subjects"
          collapsible
          heading-level="2"
          searchable
          sortable
          clearable
          match="any"
          unit="subjects"
          limit="5"
        ></uvalib-filter>
        <uvalib-filter
          id="formats"
          collapsible
          heading-level="2"
          apply-button
          clearable
          match="any"
        ></uvalib-filter>
        <uvalib-date-range
          id="dates"
          min="1819-01-01"
          max="2026-12-31"
          label="Meeting date"
        ></uvalib-date-range>
      </div>
      <h2>Events</h2>
      <pre id="log" aria-live="polite">Change a facet to see its event.</pre>
    </site-page>
    <script type="module">
      const log = (name, detail) => {
        document.querySelector('#log').textContent = name + ' ' + JSON.stringify(detail, null, 2);
      };

      const people = document.querySelector('#people');
      await customElements.whenDefined('uvalib-filter');
      people.filter = {
        name: 'participants',
        title: 'Participants',
        position: 0,
        buckets: ['Thomas Jefferson', 'James Madison', 'James Monroe', 'John Hartwell Cocke', 'Joseph C. Cabell'].map(
          (key, i) => ({ key, doc_count: 40 - i * 7, selected: false }),
        ),
      };
      people.scopes = [
        { value: 'Board member', label: 'Board' },
        { value: 'Staff', label: 'Staff' },
      ];
      people.scopesLabel = 'Show participants by role';
      people.addEventListener('filter-change', (e) => log('filter-change', e.detail));
      people.addEventListener('scope-change', (e) => log('scope-change', e.detail));

      // 150 made-up subjects: 30 topics, each alone and with four subdivisions.
      const topics = ['Agriculture', 'Architecture', 'Astronomy', 'Botany', 'Café culture', 'Cartography',
        'Ceramics', 'Climate', 'Dance', 'Écologie', 'Economics', 'Education', 'Engineering', 'Folklore',
        'Geology', 'Glassmaking', 'Horticulture', 'Journalism', 'Linguistics', 'Mathematics', 'Medicine',
        'Música', 'Navigation', 'Philosophy', 'Photography', 'Poetry', 'Railroads', 'Rivers', 'Textiles',
        'Weather'];
      const parts = ['', ' — History', ' — Maps', ' — Periodicals', ' — Biography'];
      const subjects = document.querySelector('#subjects');
      subjects.filter = {
        name: 'subject',
        title: 'Subject',
        position: 1,
        buckets: parts
          .flatMap((part) => topics.map((topic) => topic + part))
          .map((key, i) => ({ key, doc_count: ((i * 37) % 97) + 1, selected: false }))
          .sort((a, b) => b.doc_count - a.doc_count),
      };
      subjects.addEventListener('filter-change', (e) => {
        subjects.value = e.detail.value;
        log('filter-change', e.detail);
      });

      const formats = document.querySelector('#formats');
      formats.filter = {
        name: 'format',
        title: 'Format',
        position: 2,
        buckets: ['Book', 'Manuscript', 'Map', 'Photograph', 'Sound recording', 'Video'].map(
          (key, i) => ({ key, doc_count: 120 - i * 17, selected: false }),
        ),
      };
      formats.addEventListener('filter-change', (e) => {
        formats.value = e.detail.value;
        log('filter-change (applied)', e.detail);
      });
      for (const el of [subjects, formats]) {
        el.addEventListener('toggle', (e) => log('toggle', e.detail));
        el.addEventListener('sort', (e) => log('sort', e.detail));
      }

      const dates = document.querySelector('#dates');
      await customElements.whenDefined('uvalib-date-range');
      dates.addEventListener('date-range-change', (e) => log('date-range-change', e.detail));
    </script>`,
        }),
      },
      'styles.css': {
        content: `/* The facets are plain children of site-page; lay them out like a search sidebar. */
.facets {
  display: grid;
  gap: 1.5rem;
  max-inline-size: 22rem;
  padding: 1rem 0;
}

/* Until their scripts load, the facets are empty elements: hold their usual height so the
   Events log below does not jump when they draw (measured with this page's data). */
.facets > :not(:defined) {
  display: block;
}
#people:not(:defined) {
  min-block-size: 13.625rem;
}
#subjects:not(:defined) {
  min-block-size: 25.4375rem;
}
#formats:not(:defined) {
  min-block-size: 21rem;
}
#dates:not(:defined) {
  min-block-size: 13.1875rem;
}

pre {
  min-block-size: 4rem;
  padding: 0.5rem;
  background: #f1f1f1;
  white-space: pre-wrap;
}
`,
      },
    },
  },
  {
    id: 'search-results',
    group: 'Search',
    title: 'Search results (bento-box)',
    description:
      'bento-box is library.virginia.edu/search: a search bar, then the first results from the Virgo catalog, Virgo articles and the subject guides, each with a "See all" link to the full search. The query comes from the page URL (?q=) or the query attribute; searching pushes ?q= to the history, and Back restores it. Its headings follow the page’s own: h2 then h3 under the h1. The catalog, articles and guides allow any origin, so they run live here; the fourth section, website, reads the library website’s search index, which only answers library.virginia.edu itself, so this example leaves it out with boxes. While results load, invisible placeholder entries hold the final height, and styles.css reserves the box’s height before the script runs, so nothing below jumps.',
    files: {
      'index.html': {
        content: page({
          title: 'Search results',
          components: ['bento-box'],
          body: `    <site-page>
      <h1>Search Library resources</h1>
      <div class="results">
        <bento-box limit="3" boxes="catalog,articles,libguides" query="climate change"></bento-box>
      </div>
      <p class="virgo-links">
        <a href="https://search.lib.virginia.edu/">Search Virgo</a> |
        <a href="https://search.lib.virginia.edu/search?mode=advanced">Advanced Virgo search</a>
      </p>
    </site-page>`,
          styles: true,
        }),
      },
      'styles.css': {
        content: RESULTS_CSS,
      },
    },
  },
  {
    id: 'pagefind-search',
    group: 'Search',
    title: 'Static-site search (Pagefind)',
    description:
      "Pagefind's own search UI with the library theme: pagefind.css in place of Pagefind's pagefind-ui.css, and <uvalib-pagefind-search>, which loads the site's Pagefind bundle (bundle-path) and adds a visible label, a polite result count, focus that stays put after Clear, Escape and Load more, a shareable ?q= (and, with filter-params, shareable filters such as ?collection=, and with filter-flags, one-value filters such as ?audiobook=1) and analytics. This one searches a tiny demo index of seven texts: try virginia, rivers or Blue Ridge, then a filter.",
    files: {
      'index.html': {
        content: page({
          title: 'Search the texts',
          components: ['uvalib-pagefind-search'],
          head: `\n    <link rel="stylesheet" href="${CDN_TOKEN}pagefind.css" />`,
          body: `    <site-page>
      <h1>Search the texts</h1>
      <!-- On a real site bundle-path is where Pagefind wrote its bundle, such as /pagefind/. -->
      <uvalib-pagefind-search
        bundle-path="${CDN_TOKEN}../pagefind-demo/"
        placeholder="Search all texts"
        page-size="3"
        show-sub-results
        filter-params="collection author"
        filter-flags="audiobook"
      ></uvalib-pagefind-search>
    </site-page>`,
        }),
      },
    },
  },
  {
    id: 'results-toolbar',
    group: 'Search',
    title: 'Results toolbar & badges',
    description:
      "A results page from base.css's classes and two small elements: .uvalib-toolbar (a filter box, a category select and a decade chip group), <uvalib-results-count> (“Showing 3 of 6 shoots”, announced politely once it settles, never on load), count badges over images (.uvalib-media, .uvalib-badge--count), category, status and availability badges (never colour alone; catalog.js's availabilityStatus picks the availability one), <uvalib-tag-list> with Show all, .uvalib-empty-state when nothing matches, and .uvalib-skeleton placeholders while loading (no shimmer with reduced motion). Type snow, pick a category or a decade, or Reload.",
    files: {
      'index.html': {
        content: page({
          title: 'Shoots',
          styles: true,
          components: ['uvalib-tag-list', 'uvalib-results-count'],
          body: `    <site-page>
      <h1>Shoots</h1>
      <div class="uvalib-toolbar">
        <div class="uvalib-toolbar__field uvalib-toolbar__field--grow">
          <label for="filter">Filter shoots</label>
          <input class="uvalib-input" id="filter" type="search" />
        </div>
        <div class="uvalib-toolbar__field">
          <label for="category">Category</label>
          <select class="uvalib-input" id="category">
            <option value="">All categories</option>
            <option>Architecture</option>
            <option>Student life</option>
          </select>
        </div>
        <div class="uvalib-toolbar__group" role="group" aria-label="Decade">
          <button class="uvalib-button uvalib-button--small" type="button" aria-pressed="false" data-decade="1910">1910s</button>
          <button class="uvalib-button uvalib-button--small" type="button" aria-pressed="false" data-decade="1920">1920s</button>
        </div>
        <uvalib-results-count class="uvalib-toolbar__summary" shown="6" total="6" noun="shoots" singular="shoot"></uvalib-results-count>
      </div>
      <div class="results" id="results">
        <ul class="shoots" id="shoots">
${SHOOTS}
        </ul>
        <div class="shoots" id="loading" aria-hidden="true" hidden>
${SKELETONS}
        </div>
        <p class="uvalib-visually-hidden" role="status" id="loading-status"></p>
        <div class="uvalib-empty-state" id="empty" hidden>
          <svg class="uvalib-empty-state__icon" aria-hidden="true" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2" /><path d="M16 16l5 5" stroke="currentColor" stroke-width="2" /></svg>
          <h2>No shoots match</h2>
          <p>Try another word, or clear the filters.</p>
          <button class="uvalib-button uvalib-button--secondary" type="button" id="clear">Clear filters</button>
        </div>
      </div>
      <p><button class="uvalib-button uvalib-button--subtle" type="button" id="reload">Reload</button></p>
      <h2>Subjects</h2>
      <uvalib-tag-list label="Subjects in these shoots" hide-label track-label limit="5" href-template="#subject={tag}">
        <span>Rotunda</span>
        <span>Lawn</span>
        <span>Snow</span>
        <span>Holsinger Studio</span>
        <span>Students</span>
        <span>Pavilions</span>
        <span>Games</span>
        <span>Architecture</span>
      </uvalib-tag-list>
      <h2>Badges</h2>
      <p class="badges">
        <span class="uvalib-badge">Plain</span>
        <span class="uvalib-badge uvalib-badge--category">Faculty &amp; Staff Portraits</span>
        <span class="uvalib-badge uvalib-badge--status uvalib-badge--success">Done</span>
        <span class="uvalib-badge uvalib-badge--status uvalib-badge--warning">Processing</span>
        <span class="uvalib-badge uvalib-badge--status uvalib-badge--danger">Failed</span>
        <span class="uvalib-badge uvalib-badge--status uvalib-badge--info">Largest</span>
        <span class="uvalib-badge uvalib-badge--new">New</span>
        <span class="uvalib-badge uvalib-badge--body">Body size</span>
      </p>
      <h2>Availability</h2>
      <p class="badges">
        <span class="uvalib-badge uvalib-badge--status uvalib-badge--on-shelf">On shelf</span>
        <span class="uvalib-badge uvalib-badge--status uvalib-badge--online">Available online</span>
        <span class="uvalib-badge uvalib-badge--status uvalib-badge--reading-room">Special Collections reading room</span>
        <span class="uvalib-badge uvalib-badge--status uvalib-badge--unavailable">Checked out</span>
      </p>
      <script type="module">
        const filter = document.querySelector('#filter');
        const category = document.querySelector('#category');
        const decades = [...document.querySelectorAll('button[data-decade]')];
        const count = document.querySelector('uvalib-results-count');
        const shoots = [...document.querySelectorAll('#shoots > li')];
        const empty = document.querySelector('#empty');
        function apply() {
          const q = filter.value.trim().toLowerCase();
          const on = decades.filter((b) => b.getAttribute('aria-pressed') === 'true');
          let shown = 0;
          for (const li of shoots) {
            const match =
              li.textContent.toLowerCase().includes(q) &&
              (!category.value || li.dataset.category === category.value) &&
              (!on.length || on.some((b) => b.dataset.decade === li.dataset.decade));
            li.hidden = !match;
            if (match) shown++;
          }
          count.shown = shown;
          count.total = shoots.length;
          empty.hidden = shown > 0;
        }
        filter.addEventListener('input', apply);
        category.addEventListener('change', apply);
        for (const b of decades)
          b.addEventListener('click', () => {
            b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'));
            apply();
          });
        document.querySelector('#clear').addEventListener('click', () => {
          filter.value = '';
          category.value = '';
          for (const b of decades) b.setAttribute('aria-pressed', 'false');
          apply();
          filter.focus();
        });
        document.querySelector('#reload').addEventListener('click', () => {
          const results = document.querySelector('#results');
          const list = document.querySelector('#shoots');
          const loading = document.querySelector('#loading');
          const status = document.querySelector('#loading-status');
          results.setAttribute('aria-busy', 'true');
          list.hidden = true;
          loading.hidden = false;
          status.textContent = 'Loading shoots';
          setTimeout(() => {
            loading.hidden = true;
            list.hidden = false;
            results.removeAttribute('aria-busy');
            status.textContent = '';
          }, 1500);
        });
      </script>
    </site-page>`,
        }),
      },
      'styles.css': {
        content: `.shoots {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 15rem), 1fr));
  gap: 1rem;
  margin: 0 0 1rem;
  padding: 0;
  list-style: none;
}
.shoots [hidden] {
  display: none;
}
.shoots h2 {
  margin: 0.5rem 0 0.25rem;
  font-size: 1.15rem;
}
.shoot-badges,
.badges {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
}
`,
      },
    },
  },
  {
    id: 'results-list',
    group: 'Search',
    title: 'Results list',
    description:
      "120 made-up committee reports as base.css's lightweight result rows: .uvalib-result-list and .uvalib-result with a date badge, the title as the row's one link, a snippet and a PDF action with a unique hidden name, grouped by year. Type a word (lights, maps): rows that do not match are hidden, and the word is marked in each snippet in bold on --uva-color-highlight. Rows off screen skip rendering (content-visibility), so thousands stay fast. On a phone the PDF button wraps below the text. The note at the top is a .uvalib-message.",
    files: {
      'index.html': {
        content: page({
          title: 'Committee reports',
          components: ['uvalib-results-count'],
          body: `    <site-page>
      <h1>Committee reports</h1>
      <div class="uvalib-message uvalib-message--notice">
        <strong class="uvalib-message__label">Note:</strong> these reports are made up for this example.
      </div>
      <div class="uvalib-toolbar">
        <div class="uvalib-toolbar__field uvalib-toolbar__field--grow">
          <label for="filter">Search the reports</label>
          <input class="uvalib-input" id="filter" type="search" />
        </div>
        <uvalib-results-count class="uvalib-toolbar__summary" shown="120" total="120" noun="reports" singular="report"></uvalib-results-count>
      </div>
      <div id="reports">
${REPORT_YEARS}
      </div>
      <div class="uvalib-empty-state" id="empty" hidden>
        <h2>No reports match</h2>
        <p>Try another word.</p>
      </div>
      <script type="module">
        const filter = document.querySelector('#filter');
        const count = document.querySelector('uvalib-results-count');
        const rows = [...document.querySelectorAll('.uvalib-result')];
        const snippets = new Map(rows.map((r) => [r, r.querySelector('.uvalib-result__snippet')]));
        const original = new Map(rows.map((r) => [r, snippets.get(r).textContent]));
        /** The snippet's text with each match of q in a <mark>, built as nodes, never HTML. */
        function mark(p, text, q) {
          const parts = q ? text.split(new RegExp('(' + q.replace(/[.*+?^\${}()|[\\]\\\\]/g, '\\\\$&') + ')', 'i')) : [text];
          p.replaceChildren(
            ...parts.map((t, i) => {
              if (i % 2 === 0) return document.createTextNode(t);
              const m = document.createElement('mark');
              m.textContent = t;
              return m;
            }),
          );
        }
        filter.addEventListener('input', () => {
          const q = filter.value.trim();
          let shown = 0;
          for (const row of rows) {
            const match = !q || row.textContent.toLowerCase().includes(q.toLowerCase());
            row.hidden = !match;
            if (match) shown++;
            mark(snippets.get(row), original.get(row), match ? q : '');
          }
          for (const year of document.querySelectorAll('.year'))
            year.hidden = !year.querySelector('.uvalib-result:not([hidden])');
          document.querySelector('#empty').hidden = shown > 0;
          count.shown = shown;
          count.total = rows.length;
        });
      </script>
    </site-page>`,
        }),
      },
    },
  },
  {
    id: 'selectable-results',
    group: 'Search',
    title: 'Choosing result rows',
    description:
      'base.css result rows with a checkbox each: a <label class="uvalib-result__select"> round a real checkbox, named “Select” and the row\'s title, first in the row. A ticked row has an accent bar at its start as well as the tick. .uvalib-selection-bar shows the count as a polite status with Clear selection; the page keeps the count (a few lines of script).',
    files: {
      'index.html': {
        content: page({
          title: 'Choose results',
          body: `    <site-page>
      <h1>Choose results</h1>
      <span id="sel" hidden>Select</span>
      <div class="uvalib-selection-bar">
        <p class="uvalib-selection-bar__count" role="status">None selected</p>
        <button class="uvalib-button uvalib-button--secondary" type="button" id="clear" aria-disabled="true">Clear selection</button>
      </div>
      <ul class="uvalib-result-list" role="list" id="rows">
        <li class="uvalib-result">
          <label class="uvalib-result__select"><input type="checkbox" value="u4183262" aria-labelledby="sel t1" /></label>
          <p class="uvalib-result__meta"><span class="uvalib-badge uvalib-badge--category">Book</span><span>1785</span></p>
          <h2 class="uvalib-result__title"><a id="t1" href="#notes-on-virginia">Notes on the State of Virginia</a></h2>
          <p class="uvalib-result__snippet">Jefferson's account of the state's geography, laws and people.</p>
        </li>
        <li class="uvalib-result">
          <label class="uvalib-result__select"><input type="checkbox" value="u2398611" aria-labelledby="sel t2" /></label>
          <p class="uvalib-result__meta"><span class="uvalib-badge uvalib-badge--category">Drawings</span><span>1822</span></p>
          <h2 class="uvalib-result__title"><a id="t2" href="#rotunda-plans">Plans of the Rotunda</a></h2>
          <p class="uvalib-result__snippet">Elevations and sections for the library at the head of the Lawn.</p>
        </li>
        <li class="uvalib-result">
          <label class="uvalib-result__select"><input type="checkbox" value="u1187204" aria-labelledby="sel t3" /></label>
          <p class="uvalib-result__meta"><span class="uvalib-badge uvalib-badge--category">Manuscript</span><span>1819–1828</span></p>
          <h2 class="uvalib-result__title"><a id="t3" href="#board-minutes">Minutes of the Board of Visitors</a></h2>
          <p class="uvalib-result__snippet">The board's first decade, from the founding to the first classes.</p>
        </li>
      </ul>
    </site-page>
    <script type="module">
      const rows = document.querySelector('#rows');
      const count = document.querySelector('.uvalib-selection-bar__count');
      const clear = document.querySelector('#clear');
      const boxes = () => [...rows.querySelectorAll('input[type="checkbox"]')];
      const update = () => {
        const n = boxes().filter((b) => b.checked).length;
        count.textContent = n ? n + ' selected' : 'None selected';
        clear.setAttribute('aria-disabled', String(n === 0));
      };
      rows.addEventListener('change', update);
      clear.addEventListener('click', () => {
        if (clear.getAttribute('aria-disabled') === 'true') return;
        for (const b of boxes()) b.checked = false;
        update();
      });
    </script>`,
        }),
      },
    },
  },
  {
    id: 'date-histogram',
    group: 'Search',
    title: 'Date histogram',
    description:
      'Monthly photo counts for 2005–2017, as on an archive timeline. Each bar is a button; choosing one sets the date range, and moving the date range highlights the months it covers. The strip on the card is the same counts, one bar per year, and is not a control. On a narrow screen the months scroll inside the chart.',
    files: {
      'index.html': {
        content: page({
          title: 'Photos by date',
          components: ['uvalib-date-range', 'uvalib-date-histogram', 'uvalib-card'],
          body: `    <site-page>
      <h1>Photos by date</h1>
      <uvalib-date-range id="dates" min="2005-01-01" max="2017-12-31" label="Photo dates"></uvalib-date-range>
      <uvalib-date-histogram id="hist" range-for="dates" granularity="month" unit="photos" label="Photos by date"></uvalib-date-histogram>
      <uvalib-card>
        <span slot="heading">Campus scenes, 2005–2017</span>
        <uvalib-date-histogram id="strip" slot="meta" variant="strip" unit="photos" label="Photos by year"></uvalib-date-histogram>
      </uvalib-card>
    </site-page>
    <script type="module">
      const items = [
        { date: '2005-01', count: 1 },
        { date: '2005-02', count: 120 },
        { date: '2005-03', count: 175 },
        { date: '2005-04', count: 2451 },
        { date: '2005-05', count: 3580 },
        { date: '2005-06', count: 1443 },
        { date: '2005-07', count: 965 },
        { date: '2005-08', count: 720 },
        { date: '2005-09', count: 1422 },
        { date: '2005-10', count: 1170 },
        { date: '2005-11', count: 1063 },
        { date: '2005-12', count: 331 },
        { date: '2006-01', count: 1268 },
        { date: '2006-02', count: 716 },
        { date: '2006-03', count: 970 },
        { date: '2006-04', count: 1625 },
        { date: '2006-05', count: 2094 },
        { date: '2006-06', count: 586 },
        { date: '2006-07', count: 104 },
        { date: '2006-08', count: 1059 },
        { date: '2006-09', count: 2898 },
        { date: '2006-10', count: 1245 },
        { date: '2006-11', count: 1260 },
        { date: '2006-12', count: 1276 },
        { date: '2007-01', count: 1009 },
        { date: '2007-02', count: 1391 },
        { date: '2007-03', count: 3064 },
        { date: '2007-04', count: 1895 },
        { date: '2007-05', count: 2365 },
        { date: '2007-06', count: 1104 },
        { date: '2007-07', count: 858 },
        { date: '2007-08', count: 913 },
        { date: '2007-09', count: 1431 },
        { date: '2007-10', count: 720 },
        { date: '2007-11', count: 899 },
        { date: '2007-12', count: 340 },
        { date: '2008-01', count: 181 },
        { date: '2008-02', count: 547 },
        { date: '2008-03', count: 676 },
        { date: '2008-04', count: 453 },
        { date: '2008-05', count: 527 },
        { date: '2008-06', count: 212 },
        { date: '2008-07', count: 203 },
        { date: '2008-08', count: 336 },
        { date: '2008-09', count: 447 },
        { date: '2008-10', count: 597 },
        { date: '2008-11', count: 428 },
        { date: '2008-12', count: 190 },
        { date: '2009-01', count: 67 },
        { date: '2009-02', count: 334 },
        { date: '2009-03', count: 456 },
        { date: '2009-04', count: 839 },
        { date: '2009-05', count: 1157 },
        { date: '2009-06', count: 159 },
        { date: '2009-07', count: 222 },
        { date: '2009-08', count: 480 },
        { date: '2009-09', count: 472 },
        { date: '2009-10', count: 921 },
        { date: '2009-11', count: 513 },
        { date: '2009-12', count: 403 },
        { date: '2010-01', count: 347 },
        { date: '2010-02', count: 384 },
        { date: '2010-03', count: 878 },
        { date: '2010-04', count: 755 },
        { date: '2010-05', count: 613 },
        { date: '2010-06', count: 222 },
        { date: '2010-07', count: 215 },
        { date: '2010-08', count: 486 },
        { date: '2010-09', count: 270 },
        { date: '2010-10', count: 164 },
        { date: '2010-11', count: 112 },
        { date: '2010-12', count: 86 },
        { date: '2011-01', count: 315 },
        { date: '2011-02', count: 360 },
        { date: '2011-03', count: 502 },
        { date: '2011-04', count: 930 },
        { date: '2011-05', count: 665 },
        { date: '2011-06', count: 459 },
        { date: '2011-07', count: 129 },
        { date: '2011-08', count: 76 },
        { date: '2011-09', count: 549 },
        { date: '2011-10', count: 445 },
        { date: '2011-11', count: 390 },
        { date: '2011-12', count: 76 },
        { date: '2012-01', count: 316 },
        { date: '2012-02', count: 270 },
        { date: '2012-03', count: 231 },
        { date: '2012-04', count: 478 },
        { date: '2012-05', count: 1015 },
        { date: '2012-06', count: 148 },
        { date: '2012-07', count: 187 },
        { date: '2012-08', count: 441 },
        { date: '2012-09', count: 593 },
        { date: '2012-10', count: 646 },
        { date: '2012-11', count: 305 },
        { date: '2012-12', count: 218 },
        { date: '2013-01', count: 2515 },
        { date: '2013-02', count: 3392 },
        { date: '2013-03', count: 1550 },
        { date: '2013-04', count: 998 },
        { date: '2013-05', count: 932 },
        { date: '2013-06', count: 276 },
        { date: '2013-07', count: 226 },
        { date: '2013-08', count: 537 },
        { date: '2013-09', count: 333 },
        { date: '2013-10', count: 4199 },
        { date: '2013-11', count: 1923 },
        { date: '2013-12', count: 1590 },
        { date: '2014-01', count: 2049 },
        { date: '2014-02', count: 2015 },
        { date: '2014-03', count: 1502 },
        { date: '2014-04', count: 2974 },
        { date: '2014-05', count: 2903 },
        { date: '2014-06', count: 235 },
        { date: '2014-07', count: 150 },
        { date: '2014-08', count: 342 },
        { date: '2014-09', count: 284 },
        { date: '2014-10', count: 2155 },
        { date: '2014-11', count: 1318 },
        { date: '2014-12', count: 743 },
        { date: '2015-01', count: 1666 },
        { date: '2015-02', count: 434 },
        { date: '2015-03', count: 267 },
        { date: '2015-04', count: 358 },
        { date: '2015-05', count: 879 },
        { date: '2015-06', count: 425 },
        { date: '2015-07', count: 231 },
        { date: '2015-08', count: 722 },
        { date: '2015-09', count: 414 },
        { date: '2015-10', count: 5311 },
        { date: '2015-11', count: 1316 },
        { date: '2015-12', count: 327 },
        { date: '2016-01', count: 3262 },
        { date: '2016-02', count: 504 },
        { date: '2016-03', count: 472 },
        { date: '2016-04', count: 617 },
        { date: '2016-05', count: 982 },
        { date: '2016-06', count: 370 },
        { date: '2016-07', count: 85 },
        { date: '2016-08', count: 561 },
        { date: '2016-09', count: 497 },
        { date: '2016-10', count: 4602 },
        { date: '2016-11', count: 435 },
        { date: '2016-12', count: 327 },
        { date: '2017-01', count: 245 },
        { date: '2017-02', count: 401 },
        { date: '2017-03', count: 390 },
        { date: '2017-04', count: 776 },
        { date: '2017-05', count: 902 },
        { date: '2017-06', count: 519 },
        { date: '2017-07', count: 240 },
        { date: '2017-08', count: 354 },
        { date: '2017-09', count: 355 },
        { date: '2017-10', count: 768 },
        { date: '2017-11', count: 408 },
        { date: '2017-12', count: 164 },
      ];
      await customElements.whenDefined('uvalib-date-histogram');
      document.querySelector('#hist').items = items;
      document.querySelector('#strip').items = items;
    </script>`,
        }),
      },
    },
  },
  {
    id: 'date-histogram-decades',
    group: 'Search',
    title: 'Date histogram: decades over a long span',
    description:
      'Made-up meeting counts for 1817–2026, one bar per decade (granularity="decade"), five decades to a labelled row. Each bar is named like "1810s: 22 meetings"; choosing one selects the whole decade and sets the date range to its first and last day. A decade with no meetings is a gap. Clear sets the date range in script, and the chart follows it. granularity="auto" picks months, years or decades from the span.',
    files: {
      'index.html': {
        content: page({
          title: 'Meetings by decade',
          components: ['uvalib-date-range', 'uvalib-date-histogram'],
          body: `    <site-page>
      <h1>Meetings by decade</h1>
      <uvalib-date-range id="meeting-dates" min="1817-01-01" max="2026-12-31" label="Meeting dates"></uvalib-date-range>
      <p><button type="button" class="uvalib-button uvalib-button--secondary" id="clear-dates">Clear dates</button></p>
      <uvalib-date-histogram id="decades" range-for="meeting-dates" granularity="decade" unit="meetings" label="Meetings by decade"></uvalib-date-histogram>
    </site-page>
    <script type="module">
      // Made-up counts: a few meetings a year, none in the 1860s, more after 1900.
      const items = [];
      for (let year = 1817; year <= 2026; year++) {
        const count = year >= 1860 && year < 1870 ? 0 : (year > 1900 ? 6 : 3) + ((year * 7) % 5);
        items.push({ date: String(year), count });
      }
      await customElements.whenDefined('uvalib-date-histogram');
      document.querySelector('#decades').items = items;
      const range = document.querySelector('#meeting-dates');
      document.querySelector('#clear-dates').addEventListener('click', () => {
        range.value = [range.min, range.max];
      });
    </script>`,
        }),
      },
    },
  },
  {
    id: 'combobox',
    group: 'Search',
    title: 'Combobox: person and subject pickers',
    description:
      'uvalib-combobox is a text field that suggests values as you type (the WAI-ARIA editable combobox with list autocomplete). The person picker gets 300 made-up names from the items property; matching ignores case and accents, and the matched text is bold and underlined. The subject picker reads its <option> children. Down opens the list and moves, Enter chooses, Escape closes and then clears, and the clear button empties the field. Typed text is kept unless you choose. A polite status says how many suggestions there are. Both are form fields: Submit shows what the form would send (the chosen value, or the text). src="/api/people?q={q}" would fetch suggestions from a URL instead.',
    files: {
      'index.html': {
        content: page({
          title: 'Find photographs',
          components: ['uvalib-combobox'],
          body: `    <site-page>
      <h1>Find photographs</h1>
      <form id="find">
        <uvalib-combobox
          id="person"
          name="person"
          label="Person"
          description="Type part of a name, then choose with the arrow keys and Enter."
        ></uvalib-combobox>
        <uvalib-combobox id="subject" name="subject" label="Subject">
          <option value="architecture">Architecture</option>
          <option value="athletics" data-description="Sports, games and teams">Athletics</option>
          <option value="commencement">Commencement</option>
          <option value="gardens">Gardens and grounds</option>
          <option value="libraries">Libraries</option>
          <option value="music">Music and theatre</option>
          <option value="snow">Snow and weather</option>
          <option value="student-life">Student life</option>
        </uvalib-combobox>
        <p><button class="uvalib-button" type="submit">Search</button></p>
      </form>
      <p id="sent">Nothing searched yet.</p>
    </site-page>
    <script type="module">
      // Made-up names for the example: every first name with every family name.
      const first = ['Avery', 'Bea', 'Cal', 'Dana', 'Eli', 'Fern', 'Gus', 'Hollis', 'Iris', 'Jules',
        'Kit', 'Lena', 'Milo', 'Nell', 'Otto', 'Pia', 'Quinn', 'Rory', 'Sage', 'Theo'];
      const family = ['Ashby', 'Brandt', 'Corwin', 'Dorsey', 'Ellery', 'Fairbairn', 'Gable',
        'Hartwell', 'Ibarra', 'Jessup', 'Kilroy', 'Lindqvist', 'Moreau', 'Núñez', 'Okafor'];
      const roles = ['Photographer', 'Student', 'Faculty', 'Visitor'];
      document.querySelector('#person').items = family.flatMap((f, j) =>
        first.map((n, i) => ({
          value: 'person-' + (j * first.length + i + 1),
          label: n + ' ' + f,
          description: roles[(i + j) % roles.length],
        })),
      );
      document.querySelector('#find').addEventListener('submit', (e) => {
        e.preventDefault();
        const data = new FormData(e.target);
        document.querySelector('#sent').textContent =
          'The form would send person=' + (data.get('person') || '(empty)') +
          ' and subject=' + (data.get('subject') || '(empty)') + '.';
      });
    </script>`,
        }),
      },
    },
  },
  {
    id: 'filter-drawer',
    group: 'Search',
    title: 'Filter drawer: search and filters',
    description:
      'uvalib-filter-drawer around a search form and uvalib-filter: a plain sidebar on wide screens; at 48rem and below a “Search and filters” button (with the number of filters set) that opens them in a modal panel from the side. Close takes focus, Escape, Close and the backdrop close it, and focus returns to the button. The rest of the page, the library header included, is inert while it is open; the results count outside is named in live, so its announcements are repeated inside the panel. Typed text and checked filters stay when the panel closes or the window is resized. Narrow the preview to see the button.',
    files: {
      'index.html': {
        content: page({
          title: 'Search the minutes',
          styles: true,
          components: ['uvalib-filter-drawer', 'uvalib-filter', 'uvalib-results-count'],
          body: `    <site-page>
      <h1>Search the minutes</h1>
      <div class="search-layout">
        <uvalib-filter-drawer id="drawer" label="Search and filters" live="count">
          <form class="uvalib-search-form" role="search" id="search">
            <label for="q">Search the minutes</label>
            <input class="uvalib-input" id="q" name="q" type="search" />
            <button class="uvalib-button" type="submit">Search</button>
          </form>
          <uvalib-filter id="decade"></uvalib-filter>
        </uvalib-filter-drawer>
        <section aria-labelledby="results-heading">
          <h2 id="results-heading">Results</h2>
          <uvalib-results-count id="count" total="1204" noun="meetings" singular="meeting"></uvalib-results-count>
          <p id="sent">Choose a decade or search to narrow the meetings.</p>
        </section>
      </div>
    </site-page>
    <script type="module">
      const counts = { '1820s': 61, '1830s': 74, '1840s': 69, '1850s': 80, '1860s': 52 };
      const drawer = document.querySelector('#drawer');
      const decade = document.querySelector('#decade');
      const count = document.querySelector('#count');
      await customElements.whenDefined('uvalib-filter');
      decade.filter = {
        name: 'decade',
        title: 'Decade',
        position: 0,
        buckets: Object.entries(counts).map(([key, doc_count]) => ({ key, doc_count, selected: false })),
      };
      decade.addEventListener('filter-change', (e) => {
        const chosen = e.detail.value;
        drawer.count = chosen.length;
        count.total = chosen.length ? chosen.reduce((n, k) => n + counts[k], 0) : 1204;
      });
      document.querySelector('#search').addEventListener('submit', (e) => {
        e.preventDefault();
        const q = new FormData(e.target).get('q');
        document.querySelector('#sent').textContent = q
          ? 'The page would search for what you typed.'
          : 'Type something to search.';
        drawer.close();
      });
    </script>`,
        }),
      },
      'styles.css': {
        content: `/* Two columns above the drawer's breakpoint (48rem); one below, where the drawer is a button. */
.search-layout {
  display: grid;
  gap: 1.5rem;
  padding-block: 1rem;
}

@media (width > 48rem) {
  .search-layout {
    grid-template-columns: 18rem minmax(0, 1fr);
    align-items: start;
  }
}

uvalib-filter-drawer .uvalib-search-form,
uvalib-filter-drawer uvalib-filter {
  margin-block-end: 1.5rem;
}

.search-layout h2 {
  margin-block-start: 0;
}
`,
      },
    },
  },
  {
    id: 'dialog',
    group: 'Search',
    title: 'Dialog: search tips and a form',
    description:
      'uvalib-dialog, the library’s modal dialog: “Search tips” opens a content dialog from a data-uvalib-dialog button (the heading takes focus); “Email this citation” opens a small form dialog whose email field has autofocus, with required and help text in AAA contrast, an error summary (role="alert") on a failed send, and a success status. Close, Escape, the backdrop, Cancel and Send all close it, and focus returns to the button that opened it. The rest of the page, the library header included, is inert while one is open.',
    files: {
      'index.html': {
        content: page({
          title: 'Search the catalog',
          styles: true,
          components: ['uvalib-dialog'],
          body: `    <site-page>
      <h1>Search the catalog</h1>
      <form class="uvalib-search-form" role="search" id="search">
        <label for="q">Search the catalog</label>
        <input class="uvalib-input" id="q" name="q" type="search" />
        <button class="uvalib-button" type="submit">Search</button>
      </form>
      <p class="dialog-buttons">
        <button type="button" class="uvalib-button uvalib-button--secondary" data-uvalib-dialog="search-tips">Search tips</button>
        <button type="button" class="uvalib-button uvalib-button--secondary" data-uvalib-dialog="email-cite">Email this citation</button>
      </p>
      <p id="sent" role="status"></p>

      <uvalib-dialog id="search-tips" label="Search tips">
        <ul>
          <li>Put a phrase in quotes to find the words together: <code>"board of visitors"</code>.</li>
          <li>Use <code>OR</code> to find either word: <code>Jefferson OR Madison</code>.</li>
          <li>Put <code>-</code> before a word to leave it out: <code>rotunda -fire</code>.</li>
          <li>Use <code>*</code> for any ending: <code>architect*</code> finds architect, architects and architecture.</li>
        </ul>
        <p>
          <a href="https://guides.lib.virginia.edu/" target="_blank" rel="noopener">Research guides (opens in a new tab)</a>
        </p>
      </uvalib-dialog>

      <uvalib-dialog id="email-cite" label="Email this citation" size="small">
        <form method="dialog" id="cite-form" novalidate>
          <div class="uvalib-message uvalib-message--error" role="alert" id="cite-errors"></div>
          <div class="field">
            <label for="cite-email">Email <span class="uvalib-required">(required)</span></label>
            <input class="uvalib-input" id="cite-email" name="email" type="email" required autofocus aria-describedby="cite-email-help" />
            <span class="uvalib-help" id="cite-email-help">We send the citation to this address only.</span>
          </div>
          <div class="actions">
            <button class="uvalib-button" value="send">Send</button>
            <button class="uvalib-button uvalib-button--secondary" value="cancel" formnovalidate>Cancel</button>
          </div>
        </form>
      </uvalib-dialog>
    </site-page>
    <script type="module">
      const form = document.querySelector('#cite-form');
      const email = document.querySelector('#cite-email');
      const errors = document.querySelector('#cite-errors');
      const help = 'cite-email-help';
      // The form checks itself, so the error is in words, announced and linked to the field.
      form.addEventListener('submit', (e) => {
        if (e.submitter?.value !== 'send' || email.checkValidity()) {
          errors.replaceChildren();
          email.removeAttribute('aria-invalid');
          email.setAttribute('aria-describedby', help);
          return;
        }
        e.preventDefault(); // stay open
        const message = email.value ? 'Enter an email address such as name@virginia.edu.' : 'Enter your email address.';
        errors.innerHTML = '<strong class="uvalib-message__label">Error:</strong> <a href="#cite-email"></a>';
        errors.querySelector('a').textContent = message;
        email.setAttribute('aria-invalid', 'true');
        email.setAttribute('aria-describedby', 'cite-errors ' + help);
        email.focus();
      });
      errors.addEventListener('click', (e) => {
        if (e.target.closest('a')) {
          e.preventDefault();
          email.focus();
        }
      });
      document.querySelector('#email-cite').addEventListener('uvalib-dialog-close', (e) => {
        if (e.detail.returnValue === 'send') {
          document.querySelector('#sent').textContent = 'The citation would be sent to the address you gave.';
          form.reset();
        }
      });
      document.querySelector('#search').addEventListener('submit', (e) => e.preventDefault());
    </script>`,
        }),
      },
      'styles.css': {
        content: `.dialog-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}

#cite-form .field {
  display: grid;
  gap: 0.25rem;
  margin-block-end: 1.25rem;
}

#cite-form .actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}

#cite-errors:empty {
  display: none;
}

#cite-errors {
  margin-block-start: 0;
}
`,
      },
    },
  },
  {
    id: 'confirm',
    group: 'Search',
    title: 'Confirm',
    description:
      'uvalib-confirm, a review-and-confirm panel for a booking: what, where, when and for whom as a list of terms, the rules, then Confirm and Cancel. Confirm goes busy at once (a second press does nothing; “Working…” is announced) and fires uvalib-confirm; this page answers after 1.5s with done, then failed (with the reason), then “may have gone through” (with what to check). The outcome is a base.css message box in AAA contrast that says what happened in words; focus moves to it, or stays on Try again after a failure.',
    files: {
      'index.html': {
        content: page({
          title: 'Book a room',
          components: ['uvalib-confirm'],
          body: `    <site-page>
      <h1>Book a room</h1>
      <uvalib-confirm heading="Book this room" confirm-label="Book">
        <span slot="item">Group study room 301 (seats 6, screen)</span>
        <span slot="place">Clemons Library, third floor</span>
        <time slot="time" datetime="2026-12-14T14:00">Monday 14 December, 2–3 pm</time>
        <span slot="for">Jane Doe</span>
        <ul slot="rules">
          <li>Cancel by noon if you cannot come; the room is released after 15 minutes.</li>
          <li>Groups of two or more only.</li>
        </ul>
        <p slot="done"><a href="#my-bookings">See your bookings</a></p>
        <p slot="unknown"><a href="#my-bookings">Check your bookings</a> before you book again.</p>
      </uvalib-confirm>
      <p id="log" role="status"></p>
    </site-page>
    <script type="module">
      // A stand-in for the app's own request: done, failed, then "may have gone through".
      const panel = document.querySelector('uvalib-confirm');
      const outcomes = [
        ['done', 'Booking reference 4417.'],
        ['failed', 'Someone else booked the room a moment ago.'],
        ['unknown', ''],
      ];
      let n = 0;
      panel.addEventListener('uvalib-confirm', () => {
        const [state, message] = outcomes[n++ % outcomes.length];
        setTimeout(() => {
          panel.message = message;
          panel.state = state;
        }, 1500);
      });
      panel.addEventListener('uvalib-confirm-cancel', () => (document.querySelector('#log').textContent = 'Cancelled.'));
      panel.addEventListener('uvalib-confirm-close', () => {
        panel.state = 'idle';
        panel.message = '';
      });
    </script>`,
        }),
      },
    },
  },
  {
    id: 'confirm-modal',
    group: 'Search',
    title: 'Confirm in a dialog',
    description:
      'The same uvalib-confirm with modal: shown in a uvalib-dialog named by its heading (the page is inert behind it). The button opens it with show(opener); Cancel, Close, Escape and the backdrop close it and focus returns to the button. While busy the backdrop does nothing and Escape only hides it; the outcome is still announced.',
    files: {
      'index.html': {
        content: page({
          title: 'Book a room (dialog)',
          components: ['uvalib-confirm'],
          body: `    <site-page>
      <h1>Book a room</h1>
      <p><button type="button" class="uvalib-button" id="open">Book group study room 301</button></p>
      <uvalib-confirm modal heading="Book this room" confirm-label="Book">
        <span slot="item">Group study room 301 (seats 6, screen)</span>
        <span slot="place">Clemons Library, third floor</span>
        <time slot="time" datetime="2026-12-14T14:00">Monday 14 December, 2–3 pm</time>
        <span slot="for">Jane Doe</span>
        <ul slot="rules">
          <li>Cancel by noon if you cannot come; the room is released after 15 minutes.</li>
          <li>Groups of two or more only.</li>
        </ul>
        <p slot="done"><a href="#my-bookings">See your bookings</a></p>
        <p slot="unknown"><a href="#my-bookings">Check your bookings</a> before you book again.</p>
      </uvalib-confirm>
      <p id="log" role="status"></p>
    </site-page>
    <script type="module">
      // A stand-in for the app's own request: done, failed, then "may have gone through".
      const panel = document.querySelector('uvalib-confirm');
      const outcomes = [
        ['done', 'Booking reference 4417.'],
        ['failed', 'Someone else booked the room a moment ago.'],
        ['unknown', ''],
      ];
      let n = 0;
      panel.addEventListener('uvalib-confirm', () => {
        const [state, message] = outcomes[n++ % outcomes.length];
        setTimeout(() => {
          panel.message = message;
          panel.state = state;
        }, 1500);
      });
      panel.addEventListener('uvalib-confirm-cancel', () => (document.querySelector('#log').textContent = 'Cancelled.'));
      panel.addEventListener('uvalib-confirm-close', () => {
        panel.state = 'idle';
        panel.message = '';
      });
    </script>
    <script type="module">
      const open = document.querySelector('#open');
      open.addEventListener('click', () => document.querySelector('uvalib-confirm').show(open));
    </script>`,
        }),
      },
    },
  },
  {
    id: 'confirm-list',
    group: 'Search',
    title: 'Confirm: renew several loans',
    description:
      'uvalib-confirm in list mode (items): three loans to renew, each with its title, a secondary line and a status line (plain text here; an app can put its own element there by slot), and a Remove button named with the title. The heading and Renew name the count and follow removals; removing moves focus to the next item and is announced. Renew fires uvalib-confirm with the ids left; this page answers after 1.5s with mixed results (renewed, recalled, no answer), shown in place in words with an icon, and a summary announced once. With retry="failed" (a renewal is not safe to repeat), Try again sends only the one that failed (retry: true), never the one with no answer, which says to check first; this time it renews, and with only the unknown one left the panel offers Close and the summary says to check what went through.',
    files: {
      'index.html': {
        content: page({
          title: 'Renew several loans',
          components: ['uvalib-confirm'],
          body: `    <site-page>
      <h1>Your loans</h1>
      <uvalib-confirm
        id="renew"
        heading="Renew {count}"
        noun="book"
        confirm-label="Renew"
        retry="failed"
        result-done-label="Renewed."
        result-failed-label="Not renewed."
        result-unknown-label="No answer yet."
        done-count-label="{count} renewed"
        failed-count-label="{count} could not be renewed"
        unknown-count-label="{count} not known"
      >
        <p slot="unknown"><a href="#my-account">Check your loans</a> before you try again.</p>
      </uvalib-confirm>
      <p id="log" role="status"></p>
    </site-page>
    <script type="module">
      // A stand-in for the app's own renewals: mixed results, then the failed one renewed on Try again.
      const panel = document.querySelector('#renew');
      const loans = [
        { id: 'l1', title: 'The Lost World', detail: 'Arthur Conan Doyle · PR4622 .L6 1912', status: 'Due 2 January' },
        { id: 'l2', title: 'Middlemarch', detail: 'George Eliot · PR4662 .A1 1994', status: 'Due 4 January' },
        { id: 'l3', title: 'Beloved', detail: 'Toni Morrison · PS3563 .O8749 B4 1987', status: 'Overdue since 1 December' },
        { id: 'l4', title: 'Invisible Man', detail: 'Ralph Ellison · PS3555 .L625 I5 1952', status: 'Due 9 January' },
      ];
      panel.items = loans;
      // Keep the app's own list in step with the panel's.
      let list = loans;
      panel.addEventListener('uvalib-confirm-remove', (e) => (list = list.filter((l) => l.id !== e.detail.id)));
      const first = {
        l1: { status: 'done', message: 'Now due 15 January.' },
        l2: { status: 'failed', message: 'Recalled by another reader: return it by 5 January.' },
        l3: { status: 'unknown' },
        l4: { status: 'done', message: 'Now due 22 January.' },
      };
      panel.addEventListener('uvalib-confirm', (e) => {
        const { ids, retry } = e.detail;
        setTimeout(() => {
          const fresh = {};
          for (const id of ids) fresh[id] = retry ? { status: 'done', message: 'Now due 15 January.' } : first[id];
          panel.results = { ...panel.results, ...fresh };
        }, 1500);
      });
      const reset = (text) => {
        document.querySelector('#log').textContent = text;
        panel.results = {};
        panel.state = 'idle';
        panel.items = list = loans;
      };
      panel.addEventListener('uvalib-confirm-cancel', () => reset('Cancelled. The list is back for another try.'));
      panel.addEventListener('uvalib-confirm-close', () => reset('Closed. The list is back for another try.'));
    </script>`,
        }),
      },
    },
  },
  {
    id: 'list-filter',
    group: 'Search',
    title: 'List filter: a collection’s texts',
    description:
      'uvalib-list-filter over a collection page’s list of 24 texts, as the Electronic Text Collections show theirs: type to narrow it. Every word must match, in any order, ignoring case and accents (try “eneide” or “poe raven”), against each item’s data-filter-text. The count under the field follows at once and is announced once the typing settles; when nothing matches, a message says so. Clear or Escape empties the field and keeps focus in it. query-param keeps the filter in the URL (?filter=). Below, a list in headed groups (data-filter-group): a decade whose letters are all filtered out disappears, heading and all. With base.css the field’s space is held and the whole list shows before the script runs.',
    files: {
      'index.html': {
        content: page({
          title: 'Early American and world literature',
          styles: true,
          components: ['uvalib-list-filter'],
          body: `    <site-page>
      <h1>Early American and world literature</h1>
      <uvalib-list-filter
        for="doc-list"
        noun="texts"
        singular="text"
        placeholder="Title or author"
        query-param
      ></uvalib-list-filter>
      <ol class="doc-list" id="doc-list">
        <li data-filter-text="amanda c. armentrout to william f. brand, august 17, 1866 armentrout, amanda c 1866">
          <a href="#text">Amanda C. Armentrout to William F. Brand, August 17, 1866</a> <span class="meta">Armentrout, Amanda C · 1866</span>
        </li>
        <li data-filter-text="angus to kate armentrout, march 3, 1860 angus 1860">
          <a href="#text">Angus to Kate Armentrout, March 3, 1860</a> <span class="meta">Angus · 1860</span>
        </li>
        <li data-filter-text="annie armentrout to kate armentrout, february 20, 1862 trout, annie 1862">
          <a href="#text">Annie Armentrout to Kate Armentrout, February 20, 1862</a> <span class="meta">Trout, Annie · 1862</span>
        </li>
        <li data-filter-text="blair family records booker, james 1923">
          <a href="#text">Blair family records</a> <span class="meta">Booker, James · 1923</span>
        </li>
        <li data-filter-text="brand civil war collection: letter from jane brand to william francis brand brand, jane 1866">
          <a href="#text">Brand Civil War collection: letter from Jane Brand to William Francis Brand</a> <span class="meta">Brand, Jane · 1866</span>
        </li>
        <li data-filter-text="the aeneid virgil 1697">
          <a href="#text">The Aeneid</a> <span class="meta">Virgil · 1697</span>
        </li>
        <li data-filter-text="l’énéide de virgile virgile 1804">
          <a href="#text">L’Énéide de Virgile</a> <span class="meta">Virgile · 1804</span>
        </li>
        <li data-filter-text="notes on the state of virginia jefferson, thomas 1785">
          <a href="#text">Notes on the State of Virginia</a> <span class="meta">Jefferson, Thomas · 1785</span>
        </li>
        <li data-filter-text="letters from an american farmer crèvecœur, j. hector st. john de 1782">
          <a href="#text">Letters from an American Farmer</a> <span class="meta">Crèvecœur, J. Hector St. John de · 1782</span>
        </li>
        <li data-filter-text="the federalist hamilton, alexander 1788">
          <a href="#text">The Federalist</a> <span class="meta">Hamilton, Alexander · 1788</span>
        </li>
        <li data-filter-text="narrative of the life of frederick douglass douglass, frederick 1845">
          <a href="#text">Narrative of the Life of Frederick Douglass</a> <span class="meta">Douglass, Frederick · 1845</span>
        </li>
        <li data-filter-text="incidents in the life of a slave girl jacobs, harriet a. 1861">
          <a href="#text">Incidents in the Life of a Slave Girl</a> <span class="meta">Jacobs, Harriet A. · 1861</span>
        </li>
        <li data-filter-text="the souls of black folk du bois, w. e. b. 1903">
          <a href="#text">The Souls of Black Folk</a> <span class="meta">Du Bois, W. E. B. · 1903</span>
        </li>
        <li data-filter-text="walden thoreau, henry david 1854">
          <a href="#text">Walden</a> <span class="meta">Thoreau, Henry David · 1854</span>
        </li>
        <li data-filter-text="leaves of grass whitman, walt 1855">
          <a href="#text">Leaves of Grass</a> <span class="meta">Whitman, Walt · 1855</span>
        </li>
        <li data-filter-text="the raven poe, edgar allan 1845">
          <a href="#text">The Raven</a> <span class="meta">Poe, Edgar Allan · 1845</span>
        </li>
        <li data-filter-text="tamerlane and other poems poe, edgar allan 1827">
          <a href="#text">Tamerlane and Other Poems</a> <span class="meta">Poe, Edgar Allan · 1827</span>
        </li>
        <li data-filter-text="swallow barn kennedy, john pendleton 1832">
          <a href="#text">Swallow Barn</a> <span class="meta">Kennedy, John Pendleton · 1832</span>
        </li>
        <li data-filter-text="les misérables hugo, victor 1862">
          <a href="#text">Les Misérables</a> <span class="meta">Hugo, Victor · 1862</span>
        </li>
        <li data-filter-text="don quijote de la mancha cervantes saavedra, miguel de 1605">
          <a href="#text">Don Quijote de la Mancha</a> <span class="meta">Cervantes Saavedra, Miguel de · 1605</span>
        </li>
        <li data-filter-text="faust goethe, johann wolfgang von 1808">
          <a href="#text">Faust</a> <span class="meta">Goethe, Johann Wolfgang von · 1808</span>
        </li>
        <li data-filter-text="œuvres complètes de molière molière 1734">
          <a href="#text">Œuvres complètes de Molière</a> <span class="meta">Molière · 1734</span>
        </li>
        <li data-filter-text="pride and prejudice austen, jane 1813">
          <a href="#text">Pride and Prejudice</a> <span class="meta">Austen, Jane · 1813</span>
        </li>
        <li data-filter-text="uncle tom’s cabin stowe, harriet beecher 1852">
          <a href="#text">Uncle Tom’s Cabin</a> <span class="meta">Stowe, Harriet Beecher · 1852</span>
        </li>
      </ol>
      <h2>Letters by decade</h2>
      <uvalib-list-filter
        selector="#by-decade li"
        label="Filter the letters"
        noun="letters"
        singular="letter"
      ></uvalib-list-filter>
      <div id="by-decade">
        <section data-filter-group>
          <h3>1850s</h3>
          <ul>
            <li>Angus to Kate Armentrout, March 4, 1859</li>
          </ul>
        </section>
        <section data-filter-group>
          <h3>1860s</h3>
          <ul>
            <li>Angus to Kate Armentrout, March 3, 1860</li>
            <li>Annie Armentrout to Kate Armentrout, February 8, 1862</li>
            <li>Amanda C. Armentrout to William F. Brand, June 3, 1866</li>
          </ul>
        </section>
        <section data-filter-group>
          <h3>1870s</h3>
          <ul>
            <li>William F. Brand to Amanda C. Brand, May 1, 1871</li>
          </ul>
        </section>
      </div>
    </site-page>`,
        }),
      },
      'styles.css': {
        content: `.doc-list {
  padding-inline-start: 1.5rem;
}
.doc-list li {
  margin-block: 0.25rem;
}
.doc-list .meta {
  color: var(--uva-color-text-muted, #4f4f4f);
}
uvalib-list-filter {
  margin-block: 1rem;
}
`,
      },
    },
  },
  {
    id: 'todays-hours',
    group: 'Hours',
    title: "Today's hours",
    description:
      "site-hours-section shows today's hours for each library, as on the library home page (limited keeps the libraries the home page lists; heading-level=2 because it sits right under the page's h1, and --site-hours-list-min-height keeps the list's height while the hours load so nothing below jumps). Hours come live from LibCal; outside library.virginia.edu the library list must be repointed, so this page sets window.uvalibHoursEndpoints to a snapshot published with this site.",
    files: {
      'index.html': {
        content: page({
          title: "Today's hours",
          components: ['site-hours-section'],
          body: `    <script>
      // On library.virginia.edu nothing is needed. Elsewhere the library list (Drupal's
      // JSON:API, same-origin only) must come from a copy; set this before the components load.
      window.uvalibHoursEndpoints = { libraries: '${CDN_TOKEN}../data/hours-libraries.json' };
    </script>
    <site-page>
      <h1>Library hours</h1>
      <div class="todays-hours">
        <site-hours-section limited heading-level="2"></site-hours-section>
      </div>
    </site-page>`,
          styles: true,
        }),
      },
      'styles.css': {
        content: `.todays-hours {
  max-width: 20rem;
  /* The hours arrive after the page renders: keep the loaded list's height (seven
     libraries) while they load, so the link and footer below do not jump. */
  --site-hours-list-min-height: 12.75rem;
}
`,
      },
    },
  },
  {
    id: 'weekly-hours',
    group: 'Hours',
    title: 'Weekly hours',
    description:
      "library-weekly-hours shows one library's week, with Previous and Next week buttons, as on the /hours page. library-slug picks the library. Hours come live from LibCal; the library list comes from the same snapshot as Today's hours.",
    files: {
      'index.html': {
        content: page({
          title: 'Weekly hours',
          components: ['library-weekly-hours'],
          body: `    <script>
      // On library.virginia.edu nothing is needed. Elsewhere the library list (Drupal's
      // JSON:API, same-origin only) must come from a copy; set this before the components load.
      window.uvalibHoursEndpoints = { libraries: '${CDN_TOKEN}../data/hours-libraries.json' };
    </script>
    <site-page>
      <h1>Clemons Library hours</h1>
      <library-weekly-hours library-slug="clemons"></library-weekly-hours>
    </site-page>`,
        }),
      },
    },
  },
  {
    id: 'time-slots',
    group: 'Hours',
    title: 'Time slots: book a study room',
    description:
      'uvalib-time-slots is a booking availability grid: rows are rooms, columns the day’s half hours, each free, unknown, taken or not available, in words and with a mark, not colour alone. Choose a start time (Enter, Space or a click; the minimum is 1 hour), then a later time on the same row for the end (at most 3 hours); Shift with the arrow keys moves the end, Escape clears. Arrow keys, Home and End move, Page Up and Page Down change the day. Under 36rem of its own width it becomes a list of free times. Open Compare days to see three days of sample availability, then choose a free window to inspect that room and day. Data comes in as properties (made up here, in New York time); choose Review selection to check the time, then Cancel to resume editing. This demo makes no bookings.',
    files: {
      'index.html': {
        content: page({
          title: 'Book a study room',
          components: ['uvalib-time-slots'],
          body: `    <site-page>
      <h1>Book a study room</h1>
      <h2>Clemons Library, third floor</h2>
      <details>
        <summary>Compare days</summary>
        <uvalib-time-slots view="summary" id="overview" item-label="Room"></uvalib-time-slots>
      </details>
      <button type="button" class="uvalib-button" id="all-rooms" hidden>Show all rooms</button>
      <uvalib-time-slots review-action id="rooms" tabindex="-1" label="Study room availability" item-label="Room"></uvalib-time-slots>
      <dialog id="review" aria-labelledby="review-heading">
        <h2 id="review-heading">Review your selection</h2>
        <p id="summary"></p>
        <p>Example only. No reservation will be made.</p>
        <form method="dialog"><button class="uvalib-button">Cancel</button></form>
      </dialog>
      <p id="chosen" role="status"></p>
    </site-page>
    <script type="module">
      // Made-up availability for three days (New York dates), 9am to 9pm.
      const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
      const next = new Date(today + 'T12:00:00Z');
      next.setUTCDate(next.getUTCDate() + 1);
      const days = [today, next.toISOString().slice(0, 10)];
      next.setUTCDate(next.getUTCDate() + 1);
      days.push(next.toISOString().slice(0, 10));
      const rooms = [
        ['room-314', 'Room 314', 'Seats 6, screen'],
        ['room-316', 'Room 316', 'Seats 4'],
        ['room-318', 'Room 318', 'Seats 8, whiteboard'],
      ];
      const pad = (n) => String(n).padStart(2, '0');
      const slots = (r, d) => {
        const out = [];
        for (let m = 9 * 60; m < 21 * 60; m += 30) {
          const start = days[d] + 'T' + pad(Math.floor(m / 60)) + ':' + pad(m % 60);
          const n = (m / 30 + r * 7 + d * 3) % 11;
          const slot = { start, status: n < 3 ? 'taken' : 'free' };
          if (m === 13 * 60 && r === 1) slot.status = 'unknown';
          if (m >= 18 * 60 && r === 2) {
            slot.status = 'not-allowed';
            slot.reason = 'staff use';
          }
          out.push(slot);
        }
        return out;
      };
      const el = document.querySelector('#rooms');
      el.rules = { slotMinutes: 30, minMinutes: 60, maxMinutes: 180 };
      el.items = rooms.map(([id, name, details], r) => ({
        id,
        name,
        details,
        slots: days.flatMap((_, d) => slots(r, d)),
      }));
      const overview = document.querySelector('#overview');
      const allRooms = document.querySelector('#all-rooms');
      overview.items = el.items;
      overview.rules = el.rules;
      function showRooms(items, date) {
        el.clearSelection();
        document.querySelector('#chosen').textContent = '';
        el.date = date;
        el.items = items;
        allRooms.hidden = items.length === rooms.length;
        el.updateComplete.then(() => el.focus());
      }
      overview.addEventListener('uvalib-availability-select', (event) => {
        if (event.defaultPrevented) return;
        const { itemId, date } = event.detail;
        showRooms(overview.items.filter((item) => item.id === itemId), date);
      });
      allRooms.addEventListener('click', () => showRooms(overview.items, el.date));
      el.addEventListener('change', (e) => {
        const s = e.detail.selection;
        document.querySelector('#chosen').textContent = s
          ? 'change: ' + s.itemId + ' from ' + s.start + ' to ' + s.end + ' (' + s.minutes + ' minutes)'
          : 'change: nothing selected';
      });
      el.addEventListener('uvalib-time-slots-review', (event) => {
        const { itemId, start, end } = event.detail.selection;
        const name = rooms.find(([id]) => id === itemId)[1];
        const format = new Intl.DateTimeFormat('en-US', {
          timeZone: 'America/New_York', dateStyle: 'medium', timeStyle: 'short'
        });
        document.querySelector('#summary').textContent =
          name + ' · ' + format.formatRange(new Date(start), new Date(end)) + ' Eastern Time';
        document.querySelector('#review').showModal();
      });
    </script>`,
        }),
      },
    },
  },
  {
    id: 'popular-times',
    group: 'Hours',
    title: 'Popular times: how busy Clemons usually is',
    description:
      'uvalib-popular-times shows how busy a place usually is, hour by hour, for each day of the week, as map apps do: the current hour striped and outlined with “Now” above it, and the live reading drawn over it as a narrower bar, with “Live: busier than usual, updated 5 minutes ago” in words (kept current each minute, never announced). Today so far (today) is drawn over the past hours as narrow hollow bars, said in the chart’s name (“Quieter than usual in the morning, busier in the afternoon.”) and in a Today column of the table; a key under the bars names the three marks (hide-key leaves it out). The day buttons are one tab stop (arrow keys, Home and End; Enter or Space chooses), today marked with a dot and in its name. Under 308px of its own width, as in an MCP App’s padded 288px (the second one here), the days are one 44px row instead, Previous day, the day’s name and Next day (day-control="stepper" or "buttons" forces either), and the live age is short on screen (“5 min ago”), in full for screen readers. The chart is one image named by a sentence; “Show as a table” swaps in the same hours as a table. Values are 0–100, relative to the place’s busiest hour, put in words by fixed thresholds (under 25 Not busy, 25–49 A little busy, 50–74 Busy, 75 and up Very busy). The data is made up: Clemons open 7am to 2am Monday to Thursday, to 9pm on Friday, closed on Saturday, and 10am to 2am on Sunday. The element fetches nothing; the app sets days and now.',
    files: {
      'index.html': {
        content: page({
          title: 'Popular times at Clemons Library',
          styles: true,
          components: ['uvalib-popular-times'],
          body: `    <site-page>
      <h1>Clemons Library</h1>
      <uvalib-popular-times id="busy" label="Popular times at Clemons Library"></uvalib-popular-times>
      <p id="chosen"></p>
      <h2>In a narrow frame</h2>
      <p>288px wide, as in an MCP App: the days as one row, and the short age.</p>
      <div class="narrow">
        <uvalib-popular-times id="busy-narrow" label="Popular times at Clemons"></uvalib-popular-times>
      </div>
    </site-page>
    <script type="module">
      // Made-up typical busyness, 0–100 of the busiest hour: a peak in the afternoon and a
      // second, smaller one in the evening. Hours 24 and 25 are 12am and 1am after midnight.
      const curve = (h, scale) =>
        Math.round(scale * (85 * Math.exp(-(((h - 14) / 3) ** 2)) + 55 * Math.exp(-(((h - 21) / 2.5) ** 2)) + 8));
      const hours = (from, to, scale) =>
        Array.from({ length: to - from }, (_, i) => ({ hour: from + i, value: Math.min(100, curve(from + i, scale)) }));
      const days = {
        mon: { hours: hours(7, 26, 1) },
        tue: { hours: hours(7, 26, 1.08) },
        wed: { hours: hours(7, 26, 1.05) },
        thu: { hours: hours(7, 26, 0.95) },
        fri: { hours: hours(7, 21, 0.7) },
        sat: { closed: true },
        sun: { hours: hours(10, 26, 0.85) },
      };
      const now = { comparison: 'busier', level: 'very-busy', value: 92, updated: new Date(Date.now() - 5 * 60000).toISOString() };
      // Today so far, made up too: quieter than usual in the morning, busier after. The element
      // draws today's hours before the current one only (hours 0–29, as days), so every hour of a
      // day can be sent: those to come are ignored.
      const today = {
        hours: hours(0, 26, 1).map(({ hour, value }) => ({ hour, value: Math.min(100, Math.round(value * (hour < 12 ? 0.6 : 1.3))) })),
      };
      for (const one of document.querySelectorAll('uvalib-popular-times')) {
        one.days = days;
        one.today = today;
        one.now = now;
      }
      const el = document.querySelector('#busy');
      el.addEventListener('uvalib-popular-times-day-change', (e) => {
        document.querySelector('#chosen').textContent = 'uvalib-popular-times-day-change: ' + e.detail.day;
      });
    </script>`,
        }),
      },
      'styles.css': {
        content: `/* Room held before the element upgrades (base.css), so nothing below moves. */
uvalib-popular-times {
  --uvalib-popular-times-min-height: 14rem;
}

/* An MCP App's padded <main> in a 320px frame. */
.narrow {
  max-inline-size: 288px;
}
`,
      },
    },
  },
  {
    id: 'loan-status',
    group: 'Account',
    title: 'Loans and holds: status in words (uvalib-loan-status)',
    description:
      'uvalib-loan-status says a loan’s or hold’s status in words, for Library account views and MCP Apps: “Overdue since December 1”, “Recalled: return by Tuesday, December 22”, “Due today at 3pm”, “Due in 3 days, Monday, December 21”, “Ready for pickup, last day today”, “Waiting, number 4 in line”. Overdue comes from the date alone (no state needed), and a recall’s date wins over the due date. Dates are New York’s, each in a <time datetime>; the year only when it is not this year. badge adds a pill with a glyph per tone (never colour alone; overdue and recalled 7:1, as alerts). The words are the content: no live region. Both lists are sorted with compareLoanStatus from loans.js (attention first, then the earliest date), which also words and ranks a list without the element. The clock is pinned (now) to Friday, December 18, 2026, 10am, so the example reads the same every day; without now, each line keeps itself current.',
    files: {
      'index.html': {
        content: page({
          title: 'Your loans and holds',
          styles: true,
          components: ['uvalib-loan-status'],
          body: `    <site-page>
      <h1>Your loans and holds</h1>
      <h2 id="loans-heading">Checked out</h2>
      <ul class="loans" aria-labelledby="loans-heading">
${loanItems(LOANS, '        ')}
      </ul>
      <h2 id="holds-heading">Holds</h2>
      <ul class="loans" aria-labelledby="holds-heading">
${loanItems(HOLDS, '        ')}
      </ul>
    </site-page>
    <script type="module">
      // Attention first, then the earliest date: the same order the element's rank gives.
      import { compareLoanStatus } from '${CDN_TOKEN}loans.js';
      const read = (el) => ({
        due: el.getAttribute('due'),
        state: el.getAttribute('state'),
        recallDue: el.getAttribute('recall-due'),
        pickupBy: el.getAttribute('pickup-by'),
        queuePosition: el.getAttribute('queue-position'),
      });
      for (const list of document.querySelectorAll('.loans')) {
        const items = [...list.children];
        const sorted = [...items].sort((a, b) =>
          compareLoanStatus(read(a.lastElementChild), read(b.lastElementChild), '2026-12-18T10:00'),
        );
        if (sorted.some((li, i) => li !== items[i])) list.append(...sorted);
      }
    </script>`,
        }),
      },
      'styles.css': {
        content: `/* A plain list: each item's title, then its status on the same line (it wraps at 320px). */
.loans {
  list-style: none;
  margin: 0 0 2rem;
  padding: 0;
}
.loans > li {
  padding: 0.6rem 0;
  border-block-end: 1px solid var(--uva-color-table-border, #dadada);
}
.loans cite {
  font-style: normal;
  font-weight: 600;
  margin-inline-end: 0.5rem;
}
`,
      },
    },
  },
  {
    id: 'events',
    group: 'Events',
    title: 'Library events',
    description:
      'events-section shows upcoming library events from LibCal as cards (title, date and time, in America/New_York), as on the library home page. limit sets how many; category and query filter them; card headings follow the page’s own headings (h2 here, under the h1; h3 under the home page’s h2), so no heading-level is needed. Events come live from LibCal, which allows any origin. While they load, invisible placeholder cards hold the final height, and styles.css reserves it before the script runs, so nothing below jumps.',
    files: {
      'index.html': {
        content: page({
          title: 'Library events',
          components: ['events-section'],
          body: `    <site-page>
      <h1>Library events</h1>
      <div class="events">
        <events-section limit="8"></events-section>
      </div>
      <p class="events-see-all"><a href="https://cal.lib.virginia.edu/calendar/events">See all Library events</a></p>
    </site-page>`,
          styles: true,
        }),
      },
      'styles.css': {
        content: `/* Before its script runs, reserve the height the eight cards will take, so the link
   and footer below do not jump. The cards are 9rem tall and 2rem apart, in one column,
   two from 40rem wide and four from 75rem: the same container widths the element itself
   uses, measured on this wrapper (which is exactly as wide as the element). */
.events {
  container-type: inline-size;
}
events-section:not(:defined) {
  display: block;
  min-height: 86rem; /* 8 rows */
}
@container (width >= 40rem) {
  events-section:not(:defined) {
    min-height: 42rem; /* 4 rows */
  }
}
@container (width >= 75rem) {
  events-section:not(:defined) {
    min-height: 20rem; /* 2 rows */
  }
}
`,
      },
    },
  },
  {
    id: 'event-qr',
    group: 'Events',
    title: 'Event cards with a QR code (uvalib-qr)',
    description:
      'uvalib-qr on upcoming-event cards, as Scholars’ Lab shows them on its slides: a QR code for each event’s page in UVA navy on a white tile, with rounded eyes and a thin orange frame that is not part of the code. Each code is an image named “QR code for scholarslab.lib.virginia.edu/events/…”; the image is not a link, so show-link puts the address under it as a real link for anyone who cannot scan (link-label gives it shorter text). It stays dark on white in dark mode and forced colors, and prints without the frame. variant="plain" is a square black code for the oldest scanners. There is no logo: a site with approved artwork adds logo-src and logo-alt. Download QR code calls download(), an SVG for a poster. With base.css each square is held before the script runs, so nothing moves.',
    files: {
      'index.html': {
        content: page({
          title: 'Upcoming events',
          styles: true,
          components: ['uvalib-qr'],
          body: `    <site-page>
      <h1>Upcoming events</h1>
      <ul class="event-cards">
        <li class="event-card">
          <div class="event-body">
            <div class="event-text">
              <h2>Mapping the early modern book trade</h2>
              <p class="event-when">Wednesday, February 3, 2027, 4:00–5:30 p.m.</p>
              <p class="event-where">Scholars’ Lab, Shannon Library 308</p>
              <p>A talk on tracing printers, booksellers and their networks with open data and maps.</p>
            </div>
            <uvalib-qr
              id="qr-mapping"
              value="https://scholarslab.lib.virginia.edu/events/mapping-the-book-trade/"
              show-link
            ></uvalib-qr>
          </div>
        </li>
        <li class="event-card">
          <div class="event-body">
            <div class="event-text">
              <h2>Makerspace open hours: 3D printing</h2>
              <p class="event-when">Every Friday, 1:00–4:00 p.m.</p>
              <p class="event-where">Scholars’ Lab Makerspace</p>
              <p>Bring a design or start from one of ours. No experience needed.</p>
            </div>
            <uvalib-qr
              id="qr-makerspace"
              value="https://scholarslab.lib.virginia.edu/events/makerspace-open-hours/?utm_source=slides&amp;utm_medium=qr"
              link-label="Makerspace open hours"
            ></uvalib-qr>
          </div>
        </li>
        <li class="event-card">
          <div class="event-body">
            <div class="event-text">
              <h2>Spatial humanities workshop</h2>
              <p class="event-when">Tuesday, February 9, 2027, 10:00 a.m.–noon</p>
              <p class="event-where">Online</p>
              <p>The plain variant: square black modules, no frame.</p>
            </div>
            <uvalib-qr
              id="qr-workshop"
              value="https://scholarslab.lib.virginia.edu/events/spatial-humanities-workshop/"
              variant="plain"
              show-link
            ></uvalib-qr>
          </div>
        </li>
      </ul>
      <p>
        <button type="button" class="uvalib-button uvalib-button--secondary" id="download-qr">
          Download QR code (SVG)
        </button>
        for the first event, to print on a poster.
      </p>
      <script>
        document.getElementById('download-qr').addEventListener('click', function () {
          document.getElementById('qr-mapping').download('mapping-the-book-trade.svg');
        });
      </script>
    </site-page>`,
        }),
      },
      'styles.css': {
        content: `/* Event cards: the code under the text, and beside it from 36rem of the card's own width. */
.event-cards {
  display: grid;
  gap: 1.5rem;
  margin: 0;
  padding: 0;
  list-style: none;
}
.event-card {
  container-type: inline-size;
  padding: 1.25rem;
  border: 1px solid var(--uva-color-table-border, #dadada);
  border-radius: 0.3rem;
}
.event-body {
  display: grid;
  gap: 1rem;
}
.event-card h2 {
  margin: 0 0 0.5rem;
  font-size: 1.375rem;
}
.event-text p {
  margin: 0 0 0.5rem;
}
.event-when {
  font-weight: 600;
}
.event-where {
  color: var(--uva-color-text-muted, #4b5563);
}
.event-card uvalib-qr {
  --uvalib-qr-size: 9rem;
}
@container (width >= 36rem) {
  .event-body {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 1.5rem;
  }
}
`,
      },
    },
  },
  {
    id: 'slides',
    group: 'Slides',
    title: 'A talk in slides (uvalib-slides)',
    description:
      'uvalib-slides with slides.css: each section is a slide on a 16:9 stage in the Library look, letterboxed and scaled to the window (it never reflows), in the navy theme for a projector. Try the keys: → or Space for the next slide, ← back, Esc for all slides, F full screen, S the presenter view (a second window with the next slide, the notes, the time and the pacer, kept in step), P the pacer (20 minutes here) and ? for the list. Each slide has its own #id in the URL, so Back and links work, and a screen reader hears “Slide 2 of 7: …”. The layouts: title, section divider, two columns, quote, full-bleed image with a caption and credit, code, and a closing slide with a QR code for the hosted copy (uvalib-qr). After the talk, share ?view=read: every slide as one page, with a Show speaker notes toggle; ?print=notes prints a slide a page with its notes. The inline snippet in <head> lays a ?view=read page out before the script runs.',
    files: {
      'index.html': {
        content: page({
          title: 'Hoo Helper: asking the library in plain words',
          components: ['uvalib-slides', 'uvalib-qr'],
          chrome: false,
          head: `\n    <script>${SLIDES_VIEW_SNIPPET}</script>\n    <link rel="stylesheet" href="${CDN_TOKEN}slides.css" />`,
          body: `    <main>\n${slidesDeck('theme="navy" pacer="20m"')}\n    </main>`,
        }),
      },
    },
  },
  {
    id: 'slides-stage',
    group: 'Slides',
    title: 'Slides in 3D (effects="stage")',
    description:
      'The same deck with effects="stage" and impress-style positions on each slide (data-x, data-y, data-z, data-rotate, data-scale on a 1920×1080 design stage): the camera flies between slides in 3D, and Esc shows them all on the map. The 3D module (three.js) is loaded only for this, only while presenting and only without reduced motion, where WebGL 2 runs on a GPU (not in software); otherwise the slides change with a View Transition, as in the plain example. Keys, the URL, the announcements, the presenter view and the reader view are the same.',
    files: {
      'index.html': {
        content: page({
          title: 'Hoo Helper in 3D',
          components: ['uvalib-slides', 'uvalib-qr'],
          chrome: false,
          head: `\n    <script>${SLIDES_VIEW_SNIPPET}</script>\n    <link rel="stylesheet" href="${CDN_TOKEN}slides.css" />`,
          body: `    <main>\n${slidesDeck('theme="light" effects="stage"', true)}\n    </main>`,
        }),
      },
    },
  },
  {
    id: 'slides-layouts',
    group: 'Slides',
    title: 'Slide layouts for text-heavy talks',
    description:
      'slides.css layouts for slides that hold a lot, all in em and coloured by the theme: a row of cards (uvalib-slide__grid with uvalib-slide__card; uvalib-slide__grid--2 to --6 for a fixed number of columns), numbered steps (uvalib-slide__steps, an ordered list with decorative arrows), a callout (uvalib-slide__callout), a labelled list (uvalib-slide__rules, a text label per item in uvalib-slide__label), a dense slide (uvalib-slide--dense: body text never under 0.9em of the slide, tighter tables), a chat mock-up (uvalib-slide__chat: messages with the author before the text, an APP badge and notes in words), linked boxes without numbers (uvalib-slide__steps--flow, two-way arrows, one box marked uvalib-slide__step--focus), big numbers (uvalib-slide__stat) and count badges (uvalib-slide__count), a row of labels (uvalib-slide__labels) and an embedded site (uvalib-slide--embed: a titled, lazy iframe under a link that opens it in a new tab). Try ?view=read: the grids reflow to one column on a narrow screen, the arrows go and the embedded frame gives way to its link.',
    files: {
      'index.html': {
        content: page({
          title: 'Layouts for slides that hold a lot',
          components: ['uvalib-slides'],
          chrome: false,
          head: `\n    <script>${SLIDES_VIEW_SNIPPET}</script>\n    <link rel="stylesheet" href="${CDN_TOKEN}slides.css" />`,
          body: `    <main>\n${slidesLayoutsDeck('theme="navy" pacer="10m"')}\n    </main>`,
        }),
      },
    },
  },
  {
    id: 'analytics',
    group: 'Analytics',
    title: 'Analytics events',
    description:
      'What the library’s components report to Matomo, shown live: open a main-navigation menu or the phone Menu, pick a theme in the header, follow a header, main-navigation, breadcrumb or footer link, or search, open a result or "See all" (Ctrl- or Cmd-click links to stay here). bento-box reports one site search per section with its total; alerts report an impression per alert shown. This page has no <site-analytics>, so nothing is loaded or sent; on a real site, <site-page matomo-id="N"> or a <site-analytics> element forwards these events to Matomo, and also sends data-uvalib-track="category,action,name" clicks from the page’s own content. They never carry titles, URLs or anything typed but the search, and nothing is sent under Do Not Track, Global Privacy Control, <html data-uvalib-analytics="off"> or inside a no-analytics element.',
    files: {
      'index.html': {
        content: page({
          title: 'Analytics events',
          components: ['bento-box', 'uvalib-breadcrumbs'],
          styles: true,
          head: `
    <link rel="stylesheet" href="${CDN_TOKEN}tokens.css" />
    <script>${COLOR_SCHEME_SNIPPET}</script>`,
          body: `    <site-page color-scheme-switch>
      <uvalib-breadcrumbs slot="breadcrumbs">
        <a href="https://www.library.virginia.edu/">Home</a>
        <span>Analytics events</span>
      </uvalib-breadcrumbs>
      <h1>Analytics events</h1>
      <p>Use the main navigation, the Theme control, a link (Ctrl- or Cmd-click to stay here) or the search below: each event appears here.</p>
      <section class="event-log" aria-labelledby="event-log-title">
        <h2 id="event-log-title">Event log</h2>
        <ol id="event-log" tabindex="0" aria-labelledby="event-log-title"></ol>
      </section>
      <div class="results">
        <bento-box limit="3" boxes="catalog,articles,libguides" query="climate change"></bento-box>
      </div>
    </site-page>
${ANALYTICS_LOG}`,
        }),
      },
      'styles.css': {
        content: ANALYTICS_CSS,
      },
    },
  },
];

/** One example per header variant and rendering mode. */
const headerExamples: Preset[] = (['full', 'vendor'] as const).flatMap((variant) =>
  [false, true].map((light) => {
    const mode = light ? 'no-shadow-dom' : 'shadow DOM';
    const name = variant === 'full' ? 'Full header' : 'Vendor header';
    const attrs = `header-variant="${variant}"${light ? ' no-shadow-dom' : ''}`;
    return {
      id: `header-${variant}-${light ? 'light' : 'shadow'}`,
      group: 'Header',
      title: `${name}, ${mode}`,
      description: `${variant === 'full' ? 'Library sites' : 'Third-party and vendor sites'}, ${
        light
          ? 'rendered into light DOM so the host stylesheet can style the chrome.'
          : 'encapsulated in shadow DOM and styled by the library (the default).'
      }`,
      files: {
        'index.html': {
          content: page({
            title: `${name}, ${mode}`,
            body: `    <site-page ${attrs}>
      <h1>${name}, ${mode}</h1>
      <p>&lt;site-page ${attrs}&gt;</p>
    </site-page>`,
          }),
        },
      },
    };
  }),
);

/** Examples for the search components, in shadow and no-shadow-dom modes. */
const searchExamples: Preset[] = [
  {
    id: 'uvalib-filter',
    title: 'uvalib-filter',
    components: ['uvalib-filter'],
    body: (attrs: string) => `      <uvalib-filter id="el" ${attrs} limit="3"></uvalib-filter>
    </site-page>
    <script type="module">
      await customElements.whenDefined('uvalib-filter');
      document.querySelector('#el').filter = {
        name: 'locations',
        title: 'Locations',
        position: 0,
        buckets: ['Charlottesville', 'Richmond', 'Washington', 'Norfolk', 'Roanoke'].map(
          (key, i) => ({ key, doc_count: 30 - i * 5, selected: false }),
        ),
      };
    </script>`,
    description:
      'A checkbox facet; "See more" appears when limit is smaller than the bucket count.',
  },
  {
    id: 'uvalib-date-range',
    title: 'uvalib-date-range',
    components: ['uvalib-date-range'],
    body: (attrs: string) =>
      `      <uvalib-date-range ${attrs} min="1819-01-01" max="2026-12-31"></uvalib-date-range>
    </site-page>`,
    description: 'A year slider plus date inputs; min and max are required.',
  },
  {
    id: 'uvalib-date-histogram',
    title: 'uvalib-date-histogram',
    components: ['uvalib-date-histogram'],
    body: (attrs: string) =>
      `      <uvalib-date-histogram ${attrs} unit="photos" label="Photos by date">
        <table>
          <caption>Photos by month</caption>
          <tr><th>Month</th><th>Photos</th></tr>
          <tr><td>2015-09</td><td>1,204</td></tr>
          <tr><td>2015-10</td><td>5,311</td></tr>
          <tr><td>2015-11</td><td>842</td></tr>
        </table>
      </uvalib-date-histogram>
    </site-page>`,
    description:
      'Monthly bars from a child table (the no-JS fallback). A month with no count is still a gap. Show as table opens the same counts.',
  },
].flatMap(({ id, title, components, body, description }) =>
  [false, true].map((light) => ({
    id: `${id}-${light ? 'light' : 'shadow'}`,
    group: 'Search',
    title: `${title}, ${light ? 'no-shadow-dom' : 'shadow DOM'}`,
    description: `${description} ${
      light
        ? 'Rendered into light DOM so the host stylesheet can style it.'
        : 'Encapsulated in shadow DOM (the default).'
    }`,
    files: {
      'index.html': {
        content: page({
          title: `${title}, ${light ? 'no-shadow-dom' : 'shadow DOM'}`,
          components,
          body: `    <site-page>\n      <h1>${title}</h1>\n${body(light ? 'no-shadow-dom' : '')}`,
        }),
      },
    },
  })),
);

/** Every example in menu order: grouped by GROUPS, in source order within a group. */
export const examples: Preset[] = GROUPS.flatMap((group) =>
  [...presets, ...headerExamples, ...searchExamples].filter((p) => p.group === group),
);

/** A copy of `preset` with every `{{CDN}}` token replaced by `cdnBase`. */
export function withCdnBase(preset: Preset, cdnBase: string): Preset {
  return {
    ...preset,
    files: Object.fromEntries(
      Object.entries(preset.files).map(([name, file]) => [
        name,
        { ...file, content: file.content.split(CDN_TOKEN).join(cdnBase) },
      ]),
    ),
  };
}

/**
 * The site's own copy of the CDN build, as an absolute URL: previews run on the sandbox
 * origin, so a relative URL would resolve there instead.
 */
export function cdnBase(): string {
  return new URL('cdn/', location.href).href;
}
