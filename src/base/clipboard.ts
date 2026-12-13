import {
  html,
  type ReactiveController,
  type ReactiveControllerHost,
  type TemplateResult,
} from 'lit';

/** A status: text, or a template (a value in it to select). */
export type CopyMessage = string | TemplateResult;

/** The keys to copy a selection with, spelt out ("⌘" is skipped or misread by screen readers). */
export const KEYBOARD_COPY = 'press Ctrl+C (Command+C on a Mac) to copy it';

/** What a button's label says it copies: "call number" for "Copy call number", else ''. */
export function copyNoun(label: string): string {
  return /^copy\s+(.+)$/i.exec(label.trim())?.[1] ?? '';
}

/**
 * The statuses for copying a short `value` that `noun` names ("call number", or '' for none).
 * When it is not copied, the value is in the message (so hearing it is enough) and that copy
 * of it, `.copy-value`, is what is selected: exactly the text that was to be copied.
 */
export function copyMessages(
  noun: string,
  value: string,
): { done: string; failed: TemplateResult; unselected: TemplateResult } {
  const v = html`<span class="copy-value">${value}</span>`;
  const keys = 'select it and copy it with your keyboard';
  return noun
    ? {
        done: `${noun.charAt(0).toUpperCase()}${noun.slice(1)} copied`,
        failed: html`Could not copy. The ${noun}, ${v}, is selected: ${KEYBOARD_COPY}.`,
        unselected: html`Could not copy. The ${noun} is ${v}: ${keys}.`,
      }
    : {
        done: 'Copied',
        failed: html`Could not copy. ${v} is selected: ${KEYBOARD_COPY}.`,
        unselected: html`Could not copy ${v}: ${keys}.`,
      };
}

interface PolicyLike {
  allowsFeature?: (feature: string) => boolean;
  features?: () => string[];
}

/**
 * Whether the document's permissions policy says it may not write to the clipboard (a frame
 * without `allow="clipboard-write"`, such as an MCP App's). Only Chromium can tell: there, a
 * clipboard call in such a frame logs "Permissions policy violation" even when it is caught,
 * so it is not made. Elsewhere (no policy API, or a policy that does not know the feature)
 * this is false and the clipboard's own answer decides.
 */
export function clipboardBlocked(doc: Document): boolean {
  const d = doc as Document & { permissionsPolicy?: PolicyLike; featurePolicy?: PolicyLike };
  const policy = d.permissionsPolicy ?? d.featurePolicy;
  try {
    if (typeof policy?.allowsFeature !== 'function') return false;
    const known = typeof policy.features === 'function' ? policy.features() : undefined;
    if (known && !known.includes('clipboard-write')) return false;
    return !policy.allowsFeature('clipboard-write');
  } catch {
    return false;
  }
}

/**
 * Copy `text` to the clipboard of `doc`'s window. With `html`, it is copied as both
 * `text/html` and `text/plain` (a `ClipboardItem`), so emphasis such as an italic title
 * survives a paste into a word processor, falling back to plain text where that is not
 * supported or refused. Rejects when nothing could be copied (no clipboard, permission
 * denied, or a permissions policy that blocks it, in which case the clipboard is not called).
 * Call it in the click handler itself, before any `await`: Safari and Firefox only allow a
 * write during the click.
 */
export async function copyText(
  text: string,
  html?: string,
  doc: Document = document,
): Promise<void> {
  if (clipboardBlocked(doc)) throw new Error('The clipboard is blocked here.');
  const win = doc.defaultView ?? window;
  const clipboard = win.navigator.clipboard;
  if (typeof clipboard?.writeText !== 'function') throw new Error('No clipboard.');
  const Item = (win as Window & { ClipboardItem?: typeof ClipboardItem }).ClipboardItem;
  if (html && typeof Item === 'function' && typeof clipboard.write === 'function') {
    try {
      await clipboard.write([
        new Item({
          'text/plain': new Blob([text], { type: 'text/plain' }),
          'text/html': new Blob([html], { type: 'text/html' }),
        }),
      ]);
      return;
    } catch {
      // Some browsers refuse HTML: plain text below.
    }
  }
  await clipboard.writeText(text);
}

/**
 * Select everything in `node`, so that the visitor can copy it with the keyboard. Returns
 * whether something is selected now.
 */
export function selectContents(node: Node | null | undefined): boolean {
  const selection = node?.ownerDocument?.getSelection();
  if (!node || !selection) return false;
  try {
    selection.selectAllChildren(node);
    // Not isCollapsed: across a shadow root, Chromium and WebKit report a selection there as
    // collapsed.
    return selection.rangeCount > 0;
  } catch {
    return false;
  }
}

/** One copy: what to copy, what to select if it fails, and what to say. */
export interface CopyRequest {
  /** Which status this is (one per button); `''` for an element with one. */
  key?: string;
  text: string;
  html?: string;
  /** The node to select when the clipboard fails (looked up once `failed` is drawn). */
  target: () => Node | null | undefined;
  /** Said when it is copied: "Call number copied". */
  done: CopyMessage;
  /** Said when it is not, and `target` is selected. */
  failed: CopyMessage;
  /** Said instead when nothing could be selected. */
  unselected?: CopyMessage;
}

const STATUS_MS = 5000;

/**
 * The statuses of an element's copy buttons, for a polite `role="status"` region that is
 * always in the page (never hidden while empty). A copy clears its status first and says the
 * result after the next render, so pressing the same button twice is announced twice. A
 * success clears itself after five seconds; a failure (an instruction) stays until the next
 * copy. A result that arrives after a newer copy, or after the element left the page, is
 * dropped.
 */
export class CopyStatus implements ReactiveController {
  private messages = new Map<string, CopyMessage>();
  private timers = new Map<string, ReturnType<typeof setTimeout>>();
  /** Bumped by each copy and by clear(): a result for an older one is dropped. */
  private attempt = 0;
  private latest = new Map<string, number>();
  private connected = false;

  constructor(private host: ReactiveControllerHost & HTMLElement) {
    host.addController(this);
  }

  hostConnected(): void {
    this.connected = true;
  }

  hostDisconnected(): void {
    this.connected = false;
    this.clear();
  }

  /** Clear every status, and drop the results of copies still under way (the content changed). */
  clear(): void {
    this.attempt++;
    for (const t of this.timers.values()) clearTimeout(t);
    this.timers.clear();
    this.latest.clear();
    if (this.messages.size) {
      this.messages.clear();
      this.host.requestUpdate();
    }
  }

  /** The status for `key` now. */
  message(key = ''): CopyMessage {
    return this.messages.get(key) ?? '';
  }

  private set(key: string, message: CopyMessage): void {
    clearTimeout(this.timers.get(key));
    this.timers.delete(key);
    if (message) this.messages.set(key, message);
    else this.messages.delete(key);
    this.host.requestUpdate();
  }

  /** Copy, or select the target and say how to copy it. Resolves to whether it was copied. */
  async copy(req: CopyRequest): Promise<boolean> {
    const key = req.key ?? '';
    const attempt = ++this.attempt;
    this.latest.set(key, attempt);
    // Started before any await: the click's user activation is still current.
    const writing = copyText(req.text, req.html, this.host.ownerDocument).then(
      () => true,
      () => false,
    );
    this.set(key, '');
    const [copied] = await Promise.all([writing, this.host.updateComplete]);
    const current = () => this.connected && this.latest.get(key) === attempt;
    if (!current()) return copied;
    if (copied) {
      this.set(key, req.done);
      this.timers.set(
        key,
        setTimeout(() => this.set(key, ''), STATUS_MS),
      );
      return true;
    }
    this.set(key, req.failed);
    await this.host.updateComplete;
    if (!current()) return false;
    // Only the newest copy of the element selects: a late failure never takes the selection
    // from a newer one.
    const newest = this.attempt === attempt;
    if ((!newest || !selectContents(req.target())) && req.unselected) this.set(key, req.unselected);
    return false;
  }
}
