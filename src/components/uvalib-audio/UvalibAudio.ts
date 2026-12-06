import { css, html, nothing, svg, unsafeCSS, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import { trackError, trackEvent } from '../../base/analytics.js';
import { UvalibElement } from '../../base/UvalibElement.js';
import { installLightDomStyles } from '../../base/light-dom-styles.js';
import { inlineCopy } from '../../base/inline-copy.js';
import { normalize, safeHref, SourceChildren } from '../../base/source-children.js';
import { accessible } from '../../styles/accessible.js';

const TAG = 'uvalib-audio';
let uid = 0;

/** The playback speeds offered, slowest first. */
export const SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2] as const;
/** Back and Forward, in seconds: the podcast convention (a missed phrase back, a skip ahead). */
export const SKIP = { back: 15, forward: 30 } as const;
/**
 * How long (ms) to wait before announcing (a burst of skips is announced once, where it
 * ends), saving the position while playing, and reporting a speed change to analytics.
 * Tests may shorten them.
 */
export const audioTiming = { announce: 600, save: 5000, speed: 1000 };
/** How long an announcement stays in the live region before it is cleared. */
const CLEAR_MS = 5000;

/** A link kept from a chapter's item (a transcript, the text), drawn after it. */
interface Extra {
  href: string;
  nodes: Node[];
  attrs: [string, string][];
}

/** A chapter as read from its `<li>`. */
interface Chapter {
  /** The audio file's URL, resolved. */
  src: string;
  /** The `href` as written, for the direct link when it fails. */
  href: string;
  title: string;
  nodes: Node[];
  /** Seconds from `data-duration`, if given. */
  duration?: number;
  extras: Extra[];
  download?: { href: string; size: string };
}

/** What is kept in localStorage for a page: the chapter (by file and place), position, speed. */
interface Saved {
  src?: string;
  chapter: number;
  time: number;
  speed?: number;
}

/** `12:31`, `1:02:03` or `751` (seconds) to seconds; undefined when unreadable. */
export function parseDuration(text: string | null | undefined): number | undefined {
  const t = normalize(text);
  if (!t) return undefined;
  if (/^\d+(\.\d+)?$/.test(t)) return Number(t);
  if (!/^\d+(:\d{1,2}){1,2}$/.test(t)) return undefined;
  return t.split(':').reduce((sum, part) => sum * 60 + Number(part), 0);
}

/** 754 → `12:34`, 3723 → `1:02:03`. */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

const unit = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** 750 → `12 minutes 30 seconds`, 3600 → `1 hour`, 0 → `0 seconds`. */
export function spoken(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds || 0));
  const parts: string[] = [];
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h) parts.push(unit(h, 'hour'));
  if (m) parts.push(unit(m, 'minute'));
  if (s % 60 || !parts.length) parts.push(unit(s % 60, 'second'));
  return parts.join(' ');
}

/**
 * A size as written (`312 MB`), or a number of bytes made readable in decimal units, as
 * operating systems show file sizes: `312000000` → `312 MB`, `1500000` → `1.5 MB`.
 */
export function formatSize(value: string | null | undefined): string {
  const t = normalize(value);
  if (!/^\d+$/.test(t)) return t;
  const n = Number(t);
  const units = ['bytes', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  let v = n;
  while (v >= 1000 && i < units.length - 1) {
    v /= 1000;
    i++;
  }
  if (i === 0) return `${n} ${n === 1 ? 'byte' : 'bytes'}`;
  const shown = v < 10 ? Math.round(v * 10) / 10 : Math.round(v);
  return `${shown.toLocaleString('en-US')} ${units[i]}`;
}

/** Media files may also be blob: URLs (made in script) and data:audio URLs. */
const mediaHref = (href: string, base: string): boolean => {
  if (safeHref(href, base)) return true;
  try {
    const u = new URL(href, base);
    return u.protocol === 'blob:' || (u.protocol === 'data:' && /^data:audio\//i.test(href));
  } catch {
    return false;
  }
};

const KEPT_LINK_ATTRS = ['hreflang', 'type', 'target', 'rel', 'download', 'lang'];

/** Every instance on the page: starting one pauses the others. */
const players = new Set<UvalibAudio>();

const PLAY = svg`<svg class="icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M4 2.5v11l9.5-5.5z" fill="currentColor"/></svg>`;
const PAUSE = svg`<svg class="icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M3.5 2.5h3v11h-3zM9.5 2.5h3v11h-3z" fill="currentColor"/></svg>`;
const BACK = svg`<svg class="icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M3 8a5 5 0 1 0 1.6-3.7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M2.2 1.8v3.6h3.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const FORWARD = svg`<svg class="icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M13 8a5 5 0 1 1-1.6-3.7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M13.8 1.8v3.6h-3.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/**
 * Kept with `no-style`: the player's rows and 44px controls, the chapter rows' 44px buttons,
 * the visually hidden text, and `[hidden]`. Shared with base.css's pre-upgrade hold: keep the
 * heights in step with `audioHold` in src/styles/base.ts. `host` is `:host` or the tag.
 */
const structuralRules = (host: string) => `
  ${host} { display: block; container-type: inline-size; font-size: 1rem; line-height: 1.5; }
  ${host} .player {
    box-sizing: border-box;
    display: grid;
    gap: 0.5rem;
    margin: 0 0 1rem;
    padding: 0.75rem;
    border: 1px solid transparent;
  }
  ${host} .now { display: flex; align-items: center; min-block-size: 44px; margin: 0; overflow-wrap: anywhere; }
  ${host} .controls {
    display: grid;
    grid-template-columns: auto minmax(6rem, 1fr) auto;
    grid-template-areas: 'buttons seek speed';
    gap: 0.5rem 0.75rem;
    align-items: center;
  }
  ${host} .buttons { grid-area: buttons; display: flex; gap: 0.5rem; }
  ${host} .seek { grid-area: seek; display: flex; align-items: center; gap: 0.5rem; min-inline-size: 0; block-size: 44px; }
  ${host} .seek input { flex: 1; min-inline-size: 0; block-size: 44px; margin: 0; }
  ${host} .time { white-space: nowrap; font-variant-numeric: tabular-nums; }
  ${host} .speed { grid-area: speed; display: flex; align-items: center; gap: 0.5rem; block-size: 44px; }
  /* block-size too: Safari caps a bordered select's min-height at its own (about 23px). */
  ${host} .speed select { box-sizing: border-box; min-block-size: 44px; block-size: 44px; font: inherit; }
  ${host} button, ${host} .link-button {
    box-sizing: border-box;
    min-block-size: 44px;
    min-inline-size: 44px;
    margin: 0;
    font: inherit;
    line-height: 1.2;
    cursor: pointer;
  }
  ${host} .ctl { display: inline-flex; align-items: center; justify-content: center; gap: 0.375rem; padding: 0.25rem 0.5rem; white-space: nowrap; }
  ${host} .ctl.play { min-inline-size: 5.5rem; }
  ${host} .icon { flex: none; inline-size: 1em; block-size: 1em; }
  ${host} .download { margin: 0 0 1rem; }
  /* One inner span keeps the spaces around “·” (a flex container would drop them). */
  ${host} .download a, ${host} .chapter a { display: inline-flex; align-items: center; min-block-size: 44px; }
  ${host} .chapters { margin: 0; padding: 0; list-style: none; }
  ${host} .chapter {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    column-gap: 0.75rem;
    box-sizing: border-box;
    margin: 0;
    padding: 0.25rem 0;
    border-block-end: 1px solid transparent;
  }
  ${host} .chapter-play {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-inline-size: 0;
    padding: 0.25rem 0.5rem;
    border: 0;
    background: none;
    color: inherit;
    text-align: start;
  }
  ${host} .chip { display: inline-flex; flex: none; align-items: center; justify-content: center; gap: 0.375rem; box-sizing: border-box; inline-size: 5rem; min-block-size: 2rem; }
  ${host} .chapter-title { min-inline-size: 0; overflow-wrap: anywhere; }
  ${host} .duration { white-space: nowrap; font-variant-numeric: tabular-nums; }
  ${host} .more { grid-column: 1 / -1; display: flex; flex-wrap: wrap; column-gap: 1rem; padding-inline-start: calc(0.5rem + 5rem + 0.75rem); }
  ${host} .error { grid-column: 1 / -1; margin: 0; padding-inline: 0.5rem; }
  ${host} .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: -1px;
    padding: 0;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }
  ${host}[hidden], ${host} [hidden] { display: none !important; }
  @container (width < 44rem) {
    ${host} .controls {
      grid-template-columns: auto auto;
      grid-template-areas: 'seek seek' 'buttons speed';
      justify-content: space-between;
    }
  }
  @container (width < 26rem) {
    ${host} .controls { grid-template-columns: auto; grid-template-areas: 'seek' 'buttons' 'speed'; justify-content: stretch; }
    ${host} .more { padding-inline-start: 0.5rem; }
  }
`;
const shadowStructure = unsafeCSS(structuralRules(':host'));

const TEXT = unsafeCSS('var(--uva-color-text, var(--uva-grey-darkest, #2b2b2b))');
const MUTED = unsafeCSS('var(--uva-color-text-muted, #4b5563)');
const LINK = unsafeCSS('var(--uva-color-link, var(--uva-brand-blue, #232d4b))');
const BUTTON_BG = unsafeCSS('var(--uva-color-button-bg, var(--uva-blue-alt, #007bac))');
const BUTTON_HOVER = unsafeCSS('var(--uva-color-button-hover-bg, var(--uva-blue-alt-A, #005679))');
const BUTTON_TEXT = unsafeCSS('var(--uva-color-button-text, #ffffff)');
const RAISED = unsafeCSS('var(--uva-color-surface-raised, #ffffff)');
const RULE = unsafeCSS('var(--uva-color-table-border, var(--uva-grey-100, #dadada))');
const ACCENT = unsafeCSS('var(--uva-color-accent-bg, var(--uva-brand-blue, #232d4b))');
const ON_ACCENT = unsafeCSS('var(--uva-color-on-accent, #ffffff)');
const CURRENT = unsafeCSS('var(--uva-color-current, var(--uva-brand-orange, #e57200))');
const BORDER = unsafeCSS('var(--uva-color-control-border, var(--uva-grey, #808080))');

/**
 * A long recording played by chapter: an audiobook, an oral history's sessions. One player
 * for the whole list, so starting a chapter stops the one playing.
 *
 * Give the chapters as a list of links to their files, so the page works before (and
 * without) the script: `<ol><li><a href="ch1.mp3" data-duration="12:31">Chapter 1. Down the
 * Rabbit-Hole</a></li>…</ol>`. The first link in each item is the chapter (its text is the
 * title; inline markup such as `<i>` or `lang` is kept); `data-duration` (`12:31`, `1:02:03` or
 * seconds) is shown beside it and gives the slider its length before the file loads. Other
 * links in the item (the chapter's text, a transcript) are kept as links after it.
 * `data-download` on the `<li>` adds a Download link for that chapter (its own file, or the
 * URL given), with `data-size` (bytes or text) after it.
 *
 * Upgraded, each chapter is a real button (“Play Chapter 1. Down the Rabbit-Hole”, its
 * visible text), with its duration; the current chapter gets `aria-current="true"` and says
 * “Now playing” or “Paused” in text, beside an orange bar. Above the list, a player for the
 * current chapter: what is playing (as text, not a live region), Back 15 s, Play/Pause,
 * Forward 30 s, a position slider (a native range, read as “12 minutes 30 seconds of 41
 * minutes”), the elapsed and total time, and a native Speed select (0.75× to 2×). One
 * `<audio preload="none">` plays everything: nothing loads until the visitor presses Play,
 * and nothing ever plays without a press.
 *
 * `continuous` plays the next chapter when one ends. The position is remembered per page in
 * localStorage (the page's path, plus `storage-key` when a page has more than one
 * recording): on the next visit a “Resume “Chapter 4” at 12:30” button offers to carry on,
 * never playing by itself. Saved on pause, every few seconds while playing, and when the page
 * is left; cleared when the last chapter ends. `no-resume` turns it off. Without storage it
 * simply forgets.
 *
 * Chapter changes, pauses, speed changes and skips are announced politely in one status
 * (a burst of skips once, where it ends); the time is never announced as it runs. A chapter
 * that fails to load says so in text, with a direct link to its file. `download-href` adds a
 * link to the whole recording (an M4B audiobook), with `download-label` and `download-size`
 * (bytes, shown as “312 MB”, or text). Where the browser has the Media Session API, the
 * system's media keys and lock screen show the chapter and can play, pause, seek and change
 * chapter.
 *
 * Before it upgrades, `base.css` holds the player's height above the list and gives each
 * item the height of its upgraded row, so the list does not move.
 *
 * @tagname uvalib-audio
 * @fires uvalib-analytics-event - For `<site-analytics>`, on the visitor's actions only, never titles or URLs: `['uvalib-audio', 'play', 'chapter <N>', N]` the first time each chapter plays in a page view (N is its place in the list), `['uvalib-audio', 'complete', 'chapter <N>', N]` when it plays to its end, `['uvalib-audio', 'speed', '<speed>', speed]` once the visitor settles on a speed, `['uvalib-audio', 'resume', 'chapter <N>', N]`, and `['uvalib-audio', 'download', 'recording' | 'chapter <N>']`. Bubbles and is composed.
 * @csspart player - The player box above the list.
 * @csspart now - The line saying what is playing (or the Resume button).
 * @csspart controls - The player's buttons, slider, time and speed.
 * @csspart download - The whole recording's download line.
 * @csspart list - The list of chapters.
 * @csspart chapter - Each chapter's row.
 * @cssprop --uva-color-text - Dark-mode role token: text (else `--uva-grey-darkest`).
 * @cssprop --uva-color-text-muted - Dark-mode role token: durations (else #4b5563).
 * @cssprop --uva-color-link - Dark-mode role token: links and the outline buttons (else `--uva-brand-blue`).
 * @cssprop --uva-color-button-bg - Dark-mode role token: Play/Pause and the slider (else `--uva-blue-alt`).
 * @cssprop --uva-color-button-text - Dark-mode role token: Play/Pause text (else #fff).
 * @cssprop --uva-color-surface-raised - Dark-mode role token: the player's and the controls' background (else #fff).
 * @cssprop --uva-color-table-border - Dark-mode role token: the player's border and the rules between chapters (else #dadada).
 * @cssprop --uva-color-accent-bg - Dark-mode role token: the “Now playing” marker (else `--uva-brand-blue`).
 * @cssprop --uva-color-on-accent - Dark-mode role token: the marker's text (else #fff).
 * @cssprop --uva-color-current - Dark-mode role token: the current chapter's bar (else `--uva-brand-orange`).
 * @cssprop --uva-color-focus - Dark-mode role token: focus ring (else `--uva-brand-orange`).
 */
export class UvalibAudio extends UvalibElement {
  static styles = [
    accessible,
    shadowStructure,
    css`
      :host {
        color: ${TEXT};
      }
      .player {
        border-color: ${RULE};
        border-radius: 5px;
        background: ${RAISED};
      }
      .now .state {
        font-weight: 700;
      }
      .ctl {
        border: 2px solid ${BUTTON_BG};
        border-radius: 5px;
        background: ${RAISED};
        color: ${LINK};
      }
      .ctl.play {
        background: ${BUTTON_BG};
        color: ${BUTTON_TEXT};
      }
      .ctl:hover {
        border-color: ${BUTTON_HOVER};
        text-decoration: underline;
      }
      .ctl.play:hover {
        background: ${BUTTON_HOVER};
      }
      .resume {
        padding: 0.25rem 0.75rem;
        border: 2px solid ${BUTTON_BG};
        border-radius: 5px;
        background: ${BUTTON_BG};
        color: ${BUTTON_TEXT};
        text-align: start;
      }
      .resume:hover {
        background: ${BUTTON_HOVER};
        border-color: ${BUTTON_HOVER};
      }
      .seek input {
        accent-color: ${BUTTON_BG};
      }
      .speed label {
        font-weight: 600;
      }
      .speed select {
        padding: 0.25rem 0.5rem;
        border: 1px solid ${BORDER};
        border-radius: 5px;
        background: ${RAISED};
        color: ${TEXT};
      }
      a {
        color: ${LINK};
      }
      .chapter {
        border-block-end-color: ${RULE};
        padding-inline-start: 4px;
        border-inline-start: 4px solid transparent;
      }
      .chapter[aria-current] {
        border-inline-start-color: ${CURRENT};
      }
      .chapter-play {
        border-radius: 5px;
      }
      .chip {
        padding: 0.125rem 0.5rem;
        border: 2px solid ${BUTTON_BG};
        border-radius: 5px;
        color: ${LINK};
        font-weight: 600;
      }
      .chapter-play:hover .chip {
        border-color: ${BUTTON_HOVER};
      }
      .chapter-play:hover .chapter-title {
        text-decoration: underline;
      }
      .chapter[aria-current] .chip {
        background: ${BUTTON_BG};
        color: ${BUTTON_TEXT};
      }
      .marker {
        display: inline-block;
        margin-inline-start: 0.5rem;
        padding: 0 0.375rem;
        border: 1px solid transparent;
        border-radius: 3px;
        background: ${ACCENT};
        color: ${ON_ACCENT};
        font-size: 0.875rem;
        font-weight: 700;
        white-space: nowrap;
      }
      .duration {
        color: ${MUTED};
      }
      .error {
        font-weight: 600;
      }
      @media (forced-colors: active) {
        .player,
        .ctl,
        .resume,
        .chip {
          border-color: ButtonText;
        }
        .ctl,
        .chip {
          color: ButtonText;
        }
        .chapter[aria-current] {
          border-inline-start-color: Highlight;
        }
        .chapter[aria-current] .chip,
        .marker {
          forced-color-adjust: none;
          border-color: Highlight;
          background: Highlight;
          color: HighlightText;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        * {
          transition: none !important;
          animation: none !important;
        }
      }
    `,
  ];

  /** The player's accessible name, such as the book's title (default “Player”). */
  @property({ type: String }) label = '';

  /** Play the next chapter when one ends. */
  @property({ type: Boolean, reflect: true }) continuous = false;

  /** Don't remember the position (nothing is read from or written to localStorage). */
  @property({ type: Boolean, attribute: 'no-resume' }) noResume = false;

  /** Added to the page's path to name what is remembered, for a page with several recordings. */
  @property({ type: String, attribute: 'storage-key' }) storageKey = '';

  /** The whole recording to download (an M4B audiobook with chapters, an MP3). */
  @property({ type: String, attribute: 'download-href' }) downloadHref = '';

  /** The download link's text. */
  @property({ type: String, attribute: 'download-label' }) downloadLabel =
    'Download the whole recording';

  /** The download's size: bytes (shown as “312 MB”) or text. */
  @property({ type: String, attribute: 'download-size' }) downloadSize = '';

  @state() private chapters: Chapter[] = [];
  /** The current chapter's index, or -1 before any. */
  @state() private currentIndex = -1;
  @state() private isPlaying = false;
  @state() private finished = false;
  /** Whole seconds into the current chapter. */
  @state() private time = 0;
  @state() private speed = 1;
  @state() private resume?: { index: number; time: number };
  @state() private failed = new Set<number>();
  /** Durations read from the files once loaded, by index. */
  @state() private loaded = new Map<number, number>();
  @state() private announcement = '';

  private readonly uid = `${TAG}-${++uid}`;
  private readonly source: SourceChildren;
  private sourceKey = '';
  private restored = false;
  /** The chapter whose file is in the audio element, or -1. */
  private srcIndex = -1;
  /** A position to seek to once the current file's metadata is in. */
  private pendingTime?: number;
  private played = new Set<number>();
  private completed = new Set<number>();
  private lastSave = 0;
  private announceTimer?: ReturnType<typeof setTimeout>;
  private clearTimer?: ReturnType<typeof setTimeout>;
  private speedTimer?: ReturnType<typeof setTimeout>;
  private reportedSpeed = 1;
  private warned = new Set<string>();

  constructor() {
    super();
    this.source = new SourceChildren(
      this,
      () => this.lightDom,
      (nodes) => this.read(nodes),
    );
  }

  /** The current chapter's index (0-based), or -1 before any is chosen. */
  get current(): number {
    return this.currentIndex;
  }

  /** Whether a chapter is playing. */
  get playing(): boolean {
    return this.isPlaying;
  }

  protected override createRenderRoot(): HTMLElement | DocumentFragment {
    const root = super.createRenderRoot();
    if (root instanceof ShadowRoot && this.noStyle) {
      const sheet = shadowStructure.styleSheet;
      if (sheet) root.adoptedStyleSheets = [sheet];
    }
    return root;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (this.lightDom && this.noStyle) {
      const node = this.getRootNode();
      installLightDomStyles(`${TAG}::structure`, unsafeCSS(structuralRules(TAG)), {
        root: node instanceof ShadowRoot || node instanceof Document ? node : undefined,
        scope: false,
      });
    }
    players.add(this);
    window.addEventListener('pagehide', this.save);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    players.delete(this);
    window.removeEventListener('pagehide', this.save);
    this.save();
    this.audio?.pause();
    this.releaseMediaSession();
    clearTimeout(this.announceTimer);
    clearTimeout(this.clearTimer);
    this.flushSpeed();
  }

  private warnOnce(kind: string, message: string): void {
    if (this.warned.has(kind)) return;
    this.warned.add(kind);
    console.warn(`${TAG}: ${message}`);
  }

  // ---- the chapters, from the page's list

  private read(nodes: Node[]): void {
    const list = nodes.find(
      (n): n is HTMLOListElement | HTMLUListElement =>
        n instanceof Element && (n.localName === 'ol' || n.localName === 'ul'),
    );
    const doc = this.ownerDocument;
    const base = doc.baseURI;
    const chapters: Chapter[] = [];
    let key = '';
    for (const li of list ? [...list.children] : []) {
      if (li.localName !== 'li') continue;
      const links = [...li.querySelectorAll('a[href]')];
      const a = links[0];
      const href = a?.getAttribute('href') ?? '';
      if (!a || !mediaHref(href, base)) {
        this.warnOnce('chapter', 'ignoring a list item without a link to its audio file.');
        continue;
      }
      const title = inlineCopy(a.childNodes, doc);
      const extras: Extra[] = [];
      for (const x of links.slice(1)) {
        const xh = x.getAttribute('href') ?? '';
        if (!safeHref(xh, base)) continue;
        const attrs = KEPT_LINK_ATTRS.flatMap((n): [string, string][] => {
          const v = x.getAttribute(n);
          return v === null ? [] : [[n, v]];
        });
        const copy = inlineCopy(x.childNodes, doc);
        extras.push({ href: xh, nodes: copy.nodes, attrs });
        key += `|x${xh}${copy.key}${JSON.stringify(attrs)}`;
      }
      let download: Chapter['download'];
      if (li.hasAttribute('data-download')) {
        const dh = normalize(li.getAttribute('data-download')) || href;
        if (mediaHref(dh, base))
          download = { href: dh, size: formatSize(li.getAttribute('data-size')) };
      }
      const duration = parseDuration(a.getAttribute('data-duration'));
      chapters.push({
        src: new URL(href, base).href,
        href,
        title: normalize(a.textContent) || `Chapter ${chapters.length + 1}`,
        nodes: title.nodes,
        duration,
        extras,
        download,
      });
      key += `|${href}${title.key}${duration}${download?.href}${download?.size}`;
    }
    if (key === this.sourceKey) return;
    this.sourceKey = key;
    this.chapters = chapters;
  }

  // ---- the remembered position

  private get storeKey(): string {
    const extra = normalize(this.storageKey);
    return `${TAG}:${location.pathname}${extra ? `#${extra}` : ''}`;
  }

  private readSaved(): Saved | undefined {
    if (this.noResume) return undefined;
    try {
      const raw = localStorage.getItem(this.storeKey);
      const v = raw ? (JSON.parse(raw) as Saved) : undefined;
      return v && typeof v.chapter === 'number' && typeof v.time === 'number' ? v : undefined;
    } catch {
      return undefined;
    }
  }

  private write(v: Saved | null): void {
    if (this.noResume) return;
    try {
      if (v) localStorage.setItem(this.storeKey, JSON.stringify(v));
      else localStorage.removeItem(this.storeKey);
    } catch {
      // Storage blocked or full: the position lasts for this visit only.
    }
  }

  /** Save the current chapter and position (nothing before the visitor has played one). */
  private save = (): void => {
    const i = this.currentIndex;
    const c = this.chapters[i];
    if (!c || this.finished || this.failed.has(i)) return;
    const a = this.audio;
    const t = this.srcIndex === i && a ? a.currentTime : (this.pendingTime ?? this.time);
    this.lastSave = Date.now();
    this.write({ src: c.src, chapter: i, time: Math.floor(t || 0), speed: this.speed });
  };

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    if (this.restored || !this.chapters.length) return;
    this.restored = true;
    const saved = this.readSaved();
    if (!saved) return;
    if (SPEEDS.includes(saved.speed as (typeof SPEEDS)[number]))
      this.speed = this.reportedSpeed = saved.speed!;
    // The chapter by its file (the list may have changed since), else by its place.
    let index = saved.src ? this.chapters.findIndex((c) => c.src === saved.src) : -1;
    if (index < 0 && !saved.src && saved.chapter < this.chapters.length) index = saved.chapter;
    if (index < 0 || (index === 0 && saved.time < 1)) return;
    this.resume = { index, time: Math.max(0, saved.time) };
  }

  // ---- playing

  private get audio(): HTMLAudioElement | null {
    return (this.renderRoot as ParentNode | undefined)?.querySelector?.('audio') ?? null;
  }

  private durationOf(i: number): number | undefined {
    return this.loaded.get(i) ?? this.chapters[i]?.duration;
  }

  /** Play chapter `index` (0-based; default the current one, else the first) from where it was. */
  async play(index = this.currentIndex < 0 ? 0 : this.currentIndex, at?: number): Promise<void> {
    await this.updateComplete;
    const c = this.chapters[index];
    const a = this.audio;
    if (!c || !a) return;
    this.resume = undefined;
    this.finished = false;
    if (index !== this.srcIndex) {
      // The current chapter not loaded yet (skipped or seeked before playing): from there.
      const from = at ?? (index === this.currentIndex ? (this.pendingTime ?? this.time) : 0);
      this.currentIndex = index;
      this.srcIndex = index;
      this.time = Math.floor(from);
      this.pendingTime = from || undefined;
      if (this.failed.has(index)) {
        this.failed.delete(index);
        this.failed = new Set(this.failed);
      }
      a.src = c.src;
      a.defaultPlaybackRate = a.playbackRate = this.speed;
    } else if (at !== undefined) this.seek(at);
    else if (a.ended) this.seek(0);
    this.currentIndex = index;
    try {
      await a.play();
    } catch (e) {
      const name = (e as Error)?.name;
      // AbortError: another chapter was chosen before this one started.
      if (name !== 'AbortError' && name !== 'NotAllowedError') this.fail(index);
    }
  }

  /** Pause the chapter playing. */
  pause(): void {
    this.audio?.pause();
  }

  private toggle(index: number): void {
    if (index === this.currentIndex && this.isPlaying) this.pause();
    else {
      const resumeAt =
        index !== this.currentIndex && this.resume?.index === index ? this.resume.time : undefined;
      void this.play(index, resumeAt);
    }
  }

  private seek(t: number): void {
    const i = this.currentIndex;
    const max = this.durationOf(i);
    const to = Math.max(0, max ? Math.min(t, max) : t);
    const a = this.audio;
    if (a && this.srcIndex === i && a.readyState >= 1) a.currentTime = to;
    else this.pendingTime = to;
    this.time = Math.floor(to);
  }

  private currentPosition(): number {
    const a = this.audio;
    return a && this.srcIndex === this.currentIndex && this.srcIndex >= 0
      ? a.currentTime
      : this.time;
  }

  /** Before any chapter is current, the controls act on the one Resume offers, else the first. */
  private adoptResume(): void {
    if (this.currentIndex >= 0) return;
    this.currentIndex = this.resume?.index ?? 0;
    this.time = this.resume?.time ?? 0;
    this.pendingTime = this.time || undefined;
    this.resume = undefined;
  }

  private skip(by: number): void {
    this.adoptResume();
    this.resume = undefined;
    this.seek(this.currentPosition() + by);
    this.announce(`At ${spoken(this.time)}`, true);
    this.save();
  }

  private onSeekInput = (e: Event): void => {
    this.adoptResume();
    this.resume = undefined;
    this.seek(Number((e.target as HTMLInputElement).value));
  };

  private onSpeed = (e: Event): void => {
    const v = Number((e.target as HTMLSelectElement).value);
    if (!SPEEDS.includes(v as (typeof SPEEDS)[number])) return;
    this.speed = v;
    const a = this.audio;
    if (a) a.defaultPlaybackRate = a.playbackRate = v;
    this.announce(`Speed ${v} times`);
    this.save();
    clearTimeout(this.speedTimer);
    this.speedTimer = setTimeout(() => this.flushSpeed(), audioTiming.speed);
  };

  private flushSpeed(): void {
    clearTimeout(this.speedTimer);
    this.speedTimer = undefined;
    if (this.speed === this.reportedSpeed) return;
    this.reportedSpeed = this.speed;
    trackEvent(this, [TAG, 'speed', String(this.speed), this.speed]);
  }

  private onResume = (): void => {
    const r = this.resume;
    if (!r) return;
    trackEvent(this, [TAG, 'resume', `chapter ${r.index + 1}`, r.index + 1]);
    void this.play(r.index, r.time);
  };

  private fail(index: number): void {
    if (this.failed.has(index)) return;
    this.failed = new Set(this.failed).add(index);
    if (index === this.currentIndex) this.isPlaying = false;
    this.announce('This chapter could not be played');
    trackError(this, TAG, 'chapter-load');
  }

  // ---- the audio element's events

  private onPlay = (): void => {
    for (const p of players) if (p !== this) p.pause();
    const i = this.currentIndex;
    const c = this.chapters[i];
    this.isPlaying = true;
    if (!c) return;
    if (!this.played.has(i)) {
      this.played.add(i);
      trackEvent(this, [TAG, 'play', `chapter ${i + 1}`, i + 1]);
    }
    this.announce(`Playing ${c.title}`);
    this.claimMediaSession(c);
  };

  private onPause = (): void => {
    this.isPlaying = false;
    const a = this.audio;
    // Removed from the page: disconnectedCallback saved already.
    if (a?.ended || !this.isConnected || this.failed.has(this.srcIndex)) return;
    this.save();
    this.announce('Paused');
    this.setPlaybackState('paused');
  };

  private onTime = (): void => {
    const a = this.audio;
    if (!a || this.srcIndex !== this.currentIndex) return;
    const t = Math.floor(a.currentTime);
    if (t !== this.time) this.time = t;
    if (this.isPlaying && Date.now() - this.lastSave >= audioTiming.save) this.save();
  };

  private onMeta = (): void => {
    const a = this.audio;
    const i = this.srcIndex;
    if (!a || i < 0) return;
    if (Number.isFinite(a.duration) && a.duration > 0)
      this.loaded = new Map(this.loaded).set(i, a.duration);
    a.playbackRate = this.speed;
    if (this.pendingTime !== undefined) {
      a.currentTime = Math.min(this.pendingTime, a.duration || this.pendingTime);
      this.pendingTime = undefined;
    }
  };

  private onEnded = (): void => {
    const i = this.currentIndex;
    const c = this.chapters[i];
    this.isPlaying = false;
    if (!c) return;
    if (!this.completed.has(i)) {
      this.completed.add(i);
      trackEvent(this, [TAG, 'complete', `chapter ${i + 1}`, i + 1]);
    }
    const next = this.chapters[i + 1];
    if (!next) {
      this.finished = true;
      this.write(null);
      this.announce('Finished');
      this.setPlaybackState('none');
      return;
    }
    if (this.continuous) {
      void this.play(i + 1, 0);
      return;
    }
    // Not continuing: the next visit offers the next chapter from its start.
    this.write({ src: next.src, chapter: i + 1, time: 0, speed: this.speed });
    this.announce(`Finished ${c.title}`);
    this.setPlaybackState('paused');
  };

  private onError = (): void => {
    if (this.srcIndex >= 0 && this.audio?.error) this.fail(this.srcIndex);
  };

  // ---- the Media Session (media keys, lock screen), for the instance playing

  private claimMediaSession(c: Chapter): void {
    const ms = navigator.mediaSession;
    if (!ms) return;
    try {
      if (typeof MediaMetadata === 'function')
        ms.metadata = new MediaMetadata({
          title: c.title,
          album: normalize(this.label) || normalize(this.ownerDocument.title),
        });
      ms.playbackState = 'playing';
      const set = (a: MediaSessionAction, h: MediaSessionActionHandler | null) => {
        try {
          ms.setActionHandler(a, h);
        } catch {
          // An action this browser does not know.
        }
      };
      const i = this.currentIndex;
      set('play', () => void this.play());
      set('pause', () => this.pause());
      set('seekbackward', (d) => this.skip(-(d.seekOffset ?? SKIP.back)));
      set('seekforward', (d) => this.skip(d.seekOffset ?? SKIP.forward));
      set('seekto', (d) => d.seekTime !== undefined && this.seek(d.seekTime));
      set('previoustrack', i > 0 ? () => void this.play(i - 1, 0) : null);
      set('nexttrack', i < this.chapters.length - 1 ? () => void this.play(i + 1, 0) : null);
      media.owner = this;
    } catch {
      // No Media Session here.
    }
  }

  private setPlaybackState(s: MediaSessionPlaybackState): void {
    if (media.owner !== this || !navigator.mediaSession) return;
    try {
      navigator.mediaSession.playbackState = s;
    } catch {
      // ignore
    }
  }

  private releaseMediaSession(): void {
    const ms = navigator.mediaSession;
    if (media.owner !== this || !ms) return;
    media.owner = undefined;
    for (const a of [
      'play',
      'pause',
      'seekbackward',
      'seekforward',
      'seekto',
      'previoustrack',
      'nexttrack',
    ] as MediaSessionAction[])
      try {
        ms.setActionHandler(a, null);
      } catch {
        // ignore
      }
    try {
      ms.metadata = null;
      ms.playbackState = 'none';
    } catch {
      // ignore
    }
  }

  // ---- announcements: one polite status

  private announce(text: string, debounced = false): void {
    clearTimeout(this.announceTimer);
    const say = () => {
      clearTimeout(this.clearTimer);
      // The same words still in the region would not be read again: empty it first.
      if (this.announcement === text) {
        this.announcement = '';
        void this.updateComplete.then(() =>
          requestAnimationFrame(() => (this.announcement = text)),
        );
      } else this.announcement = text;
      this.clearTimer = setTimeout(() => (this.announcement = ''), CLEAR_MS);
    };
    this.announceTimer = setTimeout(say, debounced ? audioTiming.announce : 0);
  }

  // ---- drawing

  private onDownload = (name: string) => () => trackEvent(this, [TAG, 'download', name]);

  private sizeText(size: string) {
    return size
      ? html`<span aria-hidden="true"> · </span><span class="visually-hidden">, </span>${size}`
      : nothing;
  }

  private renderNow() {
    const r = this.resume;
    const rc = r && this.chapters[r.index];
    if (rc)
      return html`<button type="button" class="resume" @click=${this.onResume}>
        Resume “${rc.title}” ${r.time >= 1 ? `at ${clock(r.time)}` : 'from the start'}
      </button>`;
    const c = this.chapters[this.currentIndex];
    if (!c) return html`<span class="state">Not playing</span>`;
    const failed = this.failed.has(this.currentIndex);
    const state = failed
      ? 'Could not play'
      : this.finished
        ? 'Finished'
        : this.isPlaying
          ? 'Now playing'
          : 'Paused';
    return html`<span><span class="state">${state}:</span> ${c.title}</span>`;
  }

  private renderPlayer() {
    const id = this.uid;
    const i = this.currentIndex < 0 ? (this.resume?.index ?? 0) : this.currentIndex;
    const total = this.durationOf(i) ?? 0;
    const time = this.currentIndex < 0 ? (this.resume?.time ?? 0) : this.time;
    const playing = this.isPlaying;
    return html`<div
      class="player"
      part="player"
      role="group"
      aria-label=${normalize(this.label) || 'Player'}
    >
      <p class="now" part="now">${this.renderNow()}</p>
      <div class="controls" part="controls">
        <div class="buttons">
          <button type="button" class="ctl back" @click=${() => this.skip(-SKIP.back)}>
            ${BACK}<span class="visually-hidden">Back </span>${SKIP.back}<span
              class="visually-hidden"
            >
              seconds</span
            >
          </button>
          <button
            type="button"
            class="ctl play"
            @click=${() => (playing ? this.pause() : this.toggle(i))}
          >
            ${playing ? PAUSE : PLAY}<span>${playing ? 'Pause' : 'Play'}</span>
          </button>
          <button type="button" class="ctl forward" @click=${() => this.skip(SKIP.forward)}>
            <span class="visually-hidden">Forward </span>${SKIP.forward}<span
              class="visually-hidden"
            >
              seconds</span
            >${FORWARD}
          </button>
        </div>
        <div class="seek">
          <label class="visually-hidden" for="${id}-seek">Position</label>
          <input
            id="${id}-seek"
            type="range"
            min="0"
            max=${Math.max(1, Math.ceil(total))}
            step="1"
            .value=${String(Math.min(time, Math.ceil(total) || time))}
            aria-valuetext="${spoken(time)} of ${total ? spoken(total) : 'unknown length'}"
            ?disabled=${!total}
            @input=${this.onSeekInput}
            @change=${(e: Event) => e.stopPropagation()}
          />
          <span class="time"
            >${clock(time)}<span aria-hidden="true"> / </span
            ><span class="visually-hidden"> of </span>${total ? clock(total) : '–:––'}</span
          >
        </div>
        <div class="speed">
          <label for="${id}-speed">Speed</label>
          <select
            id="${id}-speed"
            @change=${(e: Event) => {
              e.stopPropagation();
              this.onSpeed(e);
            }}
            @input=${(e: Event) => e.stopPropagation()}
          >
            ${SPEEDS.map(
              (s) => html`<option value=${s} ?selected=${s === this.speed}>${s}×</option>`,
            )}
          </select>
        </div>
      </div>
    </div>`;
  }

  private renderDownload() {
    const href = normalize(this.downloadHref);
    if (!href) return nothing;
    if (!mediaHref(href, this.ownerDocument.baseURI)) {
      this.warnOnce('download', 'ignoring download-href: it is not http(s), blob: or relative.');
      return nothing;
    }
    return html`<p class="download" part="download">
      <a href=${href} download @click=${this.onDownload('recording')}
        ><span
          >${normalize(this.downloadLabel) || 'Download the whole recording'}${this.sizeText(
            formatSize(this.downloadSize),
          )}</span
        ></a
      >
    </p>`;
  }

  private renderChapter(c: Chapter, i: number) {
    const current = i === this.currentIndex;
    const playing = current && this.isPlaying;
    const failed = this.failed.has(i);
    const d = this.chapters[i]?.duration;
    return html`<li class="chapter" part="chapter" aria-current=${current ? 'true' : nothing}>
      <button type="button" class="chapter-play" @click=${() => this.toggle(i)}>
        <span class="chip"
          >${playing ? PAUSE : PLAY}<span>${playing ? 'Pause' : 'Play'}</span></span
        >
        <span class="chapter-title"
          >${c.nodes}${
            current
              ? html` <span class="marker"
                  >${failed ? 'Not played' : playing ? 'Now playing' : this.finished ? 'Finished' : 'Paused'}</span
                >`
              : nothing
          }</span
        >
      </button>
      <span class="duration"
        >${
          d !== undefined
            ? html`<span aria-hidden="true">${clock(d)}</span
                ><span class="visually-hidden">${spoken(d)}</span>`
            : nothing
        }</span
      >
      ${
        c.extras.length || c.download
          ? html`<span class="more"
              >${c.extras.map(
                (x) =>
                  html`<a
                    href=${x.href}
                    hreflang=${attr(x, 'hreflang')}
                    type=${attr(x, 'type')}
                    target=${attr(x, 'target')}
                    rel=${attr(x, 'rel')}
                    lang=${attr(x, 'lang')}
                    download=${attr(x, 'download')}
                    ><span>${x.nodes}</span></a
                  >`,
              )}${
                c.download
                  ? html`<a
                      href=${c.download.href}
                      download
                      @click=${this.onDownload(`chapter ${i + 1}`)}
                      ><span
                        >Download<span class="visually-hidden"> ${c.title}</span>${this.sizeText(
                          c.download.size,
                        )}</span
                      ></a
                    >`
                  : nothing
              }</span
            >`
          : nothing
      }
      ${
        failed
          ? html`<p class="error" role="note">
              This chapter could not be played.
              <a href=${c.href}>Open its file<span class="visually-hidden"> (${c.title})</span></a>
            </p>`
          : nothing
      }
    </li>`;
  }

  protected override render() {
    const chapters = this.chapters;
    if (!chapters.length) return nothing;
    return html`${this.renderPlayer()}${this.renderDownload()}
      <ol class="chapters" part="list">
        ${chapters.map((c, i) => this.renderChapter(c, i))}
      </ol>
      <audio
        preload="none"
        @play=${this.onPlay}
        @pause=${this.onPause}
        @timeupdate=${this.onTime}
        @loadedmetadata=${this.onMeta}
        @ended=${this.onEnded}
        @error=${this.onError}
      ></audio>
      <span class="visually-hidden" role="status" aria-live="polite" aria-atomic="true"
        >${this.announcement}</span
      >`;
  }
}

/** The instance whose handlers the Media Session has. */
const media: { owner?: UvalibAudio } = {};

const attr = (x: Extra, name: string): string | typeof nothing =>
  x.attrs.find(([n]) => n === name)?.[1] ?? nothing;
