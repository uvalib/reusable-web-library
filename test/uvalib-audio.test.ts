import { expect, fixture, nextFrame, waitUntil } from '@open-wc/testing';
import { emulateMedia, sendKeys, sendMouse, setViewport } from '@web/test-runner-commands';
import '../src/components/uvalib-audio/uvalib-audio.js';
import {
  audioTiming,
  clock,
  formatSize,
  parseDuration,
  spoken,
  type UvalibAudio,
} from '../src/components/uvalib-audio/UvalibAudio.js';
import { expectNoAxeViolations } from './helpers/axe.js';
import { recordAnalytics } from './helpers/analytics.js';
import { inDarkMode } from './helpers/dark.js';
import { brokenUrl, revokeWavs, wavUrl } from './helpers/wav.js';

/**
 * Safari's Tab skips buttons, links, radios and sliders unless full keyboard access is on;
 * Option+Tab reaches them, as a Safari keyboard user does. Plain Tab elsewhere.
 */
const isWebKit = /AppleWebKit/.test(navigator.userAgent) && !/Chrome/.test(navigator.userAgent);
const TAB = isWebKit ? 'Alt+Tab' : 'Tab';

/*
 * Playback is real: each chapter is a tiny WAV made in the test (a Blob URL), so <audio>
 * loads, plays and ends in headless Chromium with no network. Chromium only lets a page play
 * media after a real user gesture, so `before()` clicks the page once with sendMouse (a
 * trusted input event): the page keeps that activation for the whole file, and the component
 * itself never needs an autoplay flag.
 */

const root = (el: Element): ParentNode => el.shadowRoot ?? el;
const audio = (el: Element) => root(el).querySelector('audio')!;
const rows = (el: Element) => [...root(el).querySelectorAll<HTMLLIElement>('li.chapter')];
const rowButton = (el: Element, i: number) =>
  rows(el)[i]!.querySelector<HTMLButtonElement>('button.chapter-play')!;
const buttonNamed = (el: Element, name: RegExp) =>
  [...root(el).querySelectorAll<HTMLButtonElement>('button')].find((b) =>
    name.test(b.getAttribute('aria-label') ?? b.textContent!.replace(/\s+/g, ' ').trim()),
  )!;
const barPlay = (el: Element) => root(el).querySelector<HTMLButtonElement>('button.ctl.play')!;
const back = (el: Element) => root(el).querySelector<HTMLButtonElement>('button.ctl.back')!;
const forward = (el: Element) => root(el).querySelector<HTMLButtonElement>('button.ctl.forward')!;
const slider = (el: Element) => root(el).querySelector<HTMLInputElement>('input[type=range]')!;
const speedSelect = (el: Element) => root(el).querySelector<HTMLSelectElement>('select')!;
const status = (el: Element) => root(el).querySelector<HTMLElement>('[role="status"]')!;
const now = (el: Element) => root(el).querySelector<HTMLElement>('.now')!;
const text = (n: Element | null | undefined) => (n?.textContent ?? '').replace(/\s+/g, ' ').trim();
const settle = async (el: UvalibAudio) => {
  await el.updateComplete;
  await nextFrame();
};
const playing = (el: Element) => !audio(el).paused;
/** WebKit has no forced colors mode, so no `forced-color-adjust` to check. */
const hasForcedColorAdjust = CSS.supports('forced-color-adjust', 'none');

/** A link click would navigate the test page: cancel it once it reaches `document`. */
const cancel = (e: Event) => {
  if (e.composedPath().some((n) => n instanceof HTMLAnchorElement)) e.preventDefault();
};

const clearSaved = () => {
  for (const k of Object.keys(localStorage))
    if (k.startsWith('uvalib-audio:')) localStorage.removeItem(k);
};

/** Three short chapters (default 0.6 s each) and their list markup. */
const chapters = (lengths = [0.6, 0.6, 0.6], extra = '') =>
  `<ol>${lengths
    .map(
      (s, i) =>
        `<li><a href="${wavUrl(s, 300 + i * 100)}" data-duration="${clock(s)}">Chapter ${i + 1}. Part ${'ABC'[i] ?? i}</a>${i === 0 ? extra : ''}</li>`,
    )
    .join('')}</ol>`;

const ended = (el: Element) =>
  new Promise<void>((r) => audio(el).addEventListener('ended', () => r(), { once: true }));
const playingEvent = (el: Element) =>
  new Promise<void>((r) => audio(el).addEventListener('playing', () => r(), { once: true }));

before(async () => {
  // One trusted click: the page may play media from now on (see the note at the top).
  await sendMouse({ type: 'click', position: [1, 1] });
});

describe('uvalib-audio helpers', () => {
  it('parses durations', () => {
    expect(parseDuration('12:31')).to.equal(751);
    expect(parseDuration('1:02:03')).to.equal(3723);
    expect(parseDuration('751')).to.equal(751);
    expect(parseDuration(' 0:08 ')).to.equal(8);
    expect(parseDuration('twelve')).to.equal(undefined);
    expect(parseDuration('')).to.equal(undefined);
  });

  it('formats clock and spoken times', () => {
    expect(clock(754)).to.equal('12:34');
    expect(clock(3723)).to.equal('1:02:03');
    expect(clock(0)).to.equal('0:00');
    expect(spoken(750)).to.equal('12 minutes 30 seconds');
    expect(spoken(3600)).to.equal('1 hour');
    expect(spoken(61)).to.equal('1 minute 1 second');
    expect(spoken(0)).to.equal('0 seconds');
  });

  it('formats download sizes: bytes in decimal units, text as written', () => {
    expect(formatSize('161234567')).to.equal('161 MB');
    expect(formatSize('1500000')).to.equal('1.5 MB');
    expect(formatSize('2400000000')).to.equal('2.4 GB');
    expect(formatSize('184320')).to.equal('184 KB');
    expect(formatSize('512')).to.equal('512 bytes');
    expect(formatSize('312 MB')).to.equal('312 MB');
    expect(formatSize('')).to.equal('');
  });
});

for (const mode of ['shadow', 'no-shadow-dom'] as const) {
  describe(`uvalib-audio (${mode})`, function () {
    this.timeout(10000);
    const attr = mode === 'no-shadow-dom' ? 'no-shadow-dom' : '';
    const make = async (attrs = '', list = chapters()) => {
      const el = await fixture<UvalibAudio>(
        `<uvalib-audio ${attr} ${attrs}>${list}</uvalib-audio>`,
      );
      await settle(el);
      return el;
    };
    let timing: typeof audioTiming;

    beforeEach(async () => {
      // In WebKit a trusted click before each test, not only once per file: it can withdraw
      // the page's permission to play (NotAllowedError) between tests. Only there: in Firefox
      // the click could land in another test file's drag (the pages share the mouse).
      if (isWebKit) await sendMouse({ type: 'click', position: [1, 1] });
      clearSaved();
      timing = { ...audioTiming };
      document.addEventListener('click', cancel);
    });
    afterEach(() => {
      Object.assign(audioTiming, timing);
      document.removeEventListener('click', cancel);
      for (const a of document.querySelectorAll('uvalib-audio')) a.remove();
      clearSaved();
      revokeWavs();
    });

    it('draws a Play button per chapter with its title, and its duration; loads nothing', async () => {
      const el = await make();
      expect(rows(el).length).to.equal(3);
      expect(text(rowButton(el, 0))).to.equal('Play Chapter 1. Part A');
      expect(text(rows(el)[0]!.querySelector('.duration [aria-hidden]'))).to.equal('0:00');
      const a = audio(el);
      expect(a.preload).to.equal('none');
      expect(a.getAttribute('src')).to.equal(null);
      expect(root(el).querySelectorAll('audio').length).to.equal(1);
      expect(rows(el).some((r) => r.hasAttribute('aria-current'))).to.equal(false);
      expect(text(now(el))).to.equal('Not playing');
      // The author's list is not shown (shadow: unslotted; light: moved into a hidden holder).
      if (mode === 'no-shadow-dom')
        expect(el.querySelector<HTMLElement>('.uvalib-audio-source')!.hidden).to.equal(true);
    });

    it('keeps the other links in an item, and adds a chapter download with its size', async () => {
      const list = `<ol><li data-download data-size="12000000"><a href="${wavUrl(0.5)}" data-duration="12:31">Chapter 1. <i>Alice</i></a>
        <a href="text.html#ch1" hreflang="en">Read the text</a></li></ol>`;
      const el = await make('', list);
      const links = [...rows(el)[0]!.querySelectorAll('a')];
      expect(links.map((a) => text(a))).to.deep.equal([
        'Read the text',
        'Download Chapter 1. Alice · , 12 MB',
      ]);
      expect(links[0]!.getAttribute('href')).to.equal('text.html#ch1');
      expect(links[0]!.getAttribute('hreflang')).to.equal('en');
      expect(links[1]!.hasAttribute('download')).to.equal(true);
      expect(rowButton(el, 0).querySelector('i')?.textContent).to.equal('Alice');
      expect(text(rows(el)[0]!.querySelector('.duration .visually-hidden'))).to.equal(
        '12 minutes 31 seconds',
      );
    });

    it('the whole recording download: label and size from bytes', async () => {
      const el = await make(
        'download-href="book.m4b" download-label="Download the whole book" download-size="161234567"',
      );
      const a = root(el).querySelector<HTMLAnchorElement>('.download a')!;
      expect(a.getAttribute('href')).to.equal('book.m4b');
      expect(a.hasAttribute('download')).to.equal(true);
      expect(text(a)).to.equal('Download the whole book · , 161 MB');
      expect(text(a.querySelector('[aria-hidden]'))).to.equal('·');
    });

    it('plays one chapter at a time, marking the current one in text and aria-current', async () => {
      const el = await make('', chapters([3, 3, 3]));
      rowButton(el, 0).click();
      await waitUntil(() => playing(el), 'chapter 1 never played');
      await settle(el);
      expect(rows(el)[0]!.getAttribute('aria-current')).to.equal('true');
      expect(text(rows(el)[0]!.querySelector('.marker'))).to.equal('Now playing');
      expect(text(rowButton(el, 0))).to.equal('Pause Chapter 1. Part A Now playing');
      expect(text(now(el))).to.equal('Now playing: Chapter 1. Part A');
      const first = audio(el).src;
      rowButton(el, 1).click();
      await waitUntil(() => audio(el).src !== first && playing(el), 'chapter 2 never played');
      await settle(el);
      expect(rows(el).map((r) => r.getAttribute('aria-current'))).to.deep.equal([
        null,
        'true',
        null,
      ]);
      expect(root(el).querySelectorAll('audio').length).to.equal(1);
      rowButton(el, 1).click(); // pause
      await waitUntil(() => !playing(el));
      await settle(el);
      expect(text(rows(el)[1]!.querySelector('.marker'))).to.equal('Paused');
      expect(text(rowButton(el, 1))).to.equal('Play Chapter 2. Part B Paused');
    });

    it('starting one recording pauses another on the page', async () => {
      const wrap = await fixture<HTMLDivElement>(
        `<div><uvalib-audio ${attr} id="x" storage-key="x">${chapters([3])}</uvalib-audio>
          <uvalib-audio ${attr} id="y" storage-key="y">${chapters([3])}</uvalib-audio></div>`,
      );
      const [x, y] = [...wrap.querySelectorAll<UvalibAudio>('uvalib-audio')] as [
        UvalibAudio,
        UvalibAudio,
      ];
      await settle(x);
      await settle(y);
      rowButton(x, 0).click();
      await waitUntil(() => playing(x));
      rowButton(y, 0).click();
      await waitUntil(() => playing(y));
      await waitUntil(() => !playing(x), 'the first kept playing');
    });

    it('stops at the end of a chapter by default, and saves the next one', async () => {
      const el = await make();
      const done = ended(el);
      rowButton(el, 0).click();
      await done;
      await new Promise((r) => setTimeout(r, 200));
      expect(playing(el)).to.equal(false);
      expect(el.current).to.equal(0);
      const key = Object.keys(localStorage).find((k) => k.startsWith('uvalib-audio:'))!;
      expect(JSON.parse(localStorage.getItem(key)!)).to.include({ chapter: 1, time: 0 });
    });

    it('continuous plays the next chapter, and the end of the last clears what was saved', async () => {
      const el = await make('continuous', chapters([0.4, 0.4]));
      rowButton(el, 0).click();
      await waitUntil(() => el.current === 1 && playing(el), 'chapter 2 never followed', {
        timeout: 4000,
      });
      await ended(el);
      await settle(el);
      expect(playing(el)).to.equal(false);
      expect(Object.keys(localStorage).some((k) => k.startsWith('uvalib-audio:'))).to.equal(false);
      expect(text(now(el))).to.equal('Finished: Chapter 2. Part B');
    });

    it('skips back 15 s and forward 30 s, and announces only where a burst of skips ends', async () => {
      audioTiming.announce = 50;
      const el = await make('', chapters([90]));
      const p = playingEvent(el);
      rowButton(el, 0).click();
      await p;
      audio(el).pause();
      await waitUntil(() => !playing(el));
      audio(el).currentTime = 40;
      await new Promise((r) => audio(el).addEventListener('seeked', r, { once: true }));
      back(el).click();
      expect(Math.round(audio(el).currentTime)).to.equal(25);
      forward(el).click();
      forward(el).click();
      expect(Math.round(audio(el).currentTime)).to.equal(85);
      forward(el).click(); // past the end: held at the end
      expect(Math.round(audio(el).currentTime)).to.equal(90);
      // One announcement, for where it ended, after the wait.
      expect(text(status(el))).to.not.match(/^At /);
      // Firefox fires `ended` on a seek to the end while paused, so there it says Finished.
      await waitUntil(
        () =>
          text(status(el)) === 'At 1 minute 30 seconds' ||
          (audio(el).ended && text(status(el)) === 'Finished'),
        'no announcement',
      );
      // Named “Back 15 seconds”; the visible “15” (beside the rewind arrow) is in the name.
      expect(text(back(el))).to.equal('Back 15 seconds');
      expect(text(forward(el))).to.equal('Forward 30 seconds');
    });

    it('seeks with the slider, which says where it is in words', async () => {
      const el = await make('', chapters([120]));
      const s = slider(el);
      expect(s.max).to.equal('120');
      expect(s.getAttribute('aria-valuetext')).to.equal('0 seconds of 2 minutes');
      expect(root(el).querySelector(`label[for="${s.id}"]`)?.textContent).to.equal('Position');
      // Before playing: the position is kept for when it starts.
      s.value = '30';
      s.dispatchEvent(new Event('input', { bubbles: true }));
      await settle(el);
      expect(s.getAttribute('aria-valuetext')).to.equal('30 seconds of 2 minutes');
      expect(text(root(el).querySelector('.time'))).to.equal('0:30 / of 2:00');
      const p = playingEvent(el);
      barPlay(el).click();
      await p;
      expect(audio(el).currentTime).to.be.at.least(30);
      s.value = '75';
      s.dispatchEvent(new Event('input', { bubbles: true }));
      expect(Math.round(audio(el).currentTime)).to.equal(75);
      // The time is plain text, never a live region.
      expect(root(el).querySelector('.time')!.closest('[aria-live]')).to.equal(null);
    });

    it('changes speed with a native select, keeps it across chapters, and announces it', async () => {
      const el = await make('', chapters([3, 3]));
      const sel = speedSelect(el);
      expect([...sel.options].map((o) => o.textContent)).to.deep.equal([
        '0.75×',
        '1×',
        '1.25×',
        '1.5×',
        '1.75×',
        '2×',
      ]);
      expect(sel.value).to.equal('1');
      sel.value = '1.5';
      sel.dispatchEvent(new Event('change', { bubbles: true }));
      await waitUntil(() => text(status(el)) === 'Speed 1.5 times');
      rowButton(el, 1).click();
      await waitUntil(() => playing(el));
      expect(audio(el).playbackRate).to.equal(1.5);
      sel.value = '2';
      sel.dispatchEvent(new Event('change', { bubbles: true }));
      expect(audio(el).playbackRate).to.equal(2);
    });

    it('remembers the chapter, position and speed, and offers to resume without playing', async () => {
      const el = await make('', chapters([0.6, 60, 0.6]));
      speedSelect(el).value = '1.25';
      speedSelect(el).dispatchEvent(new Event('change', { bubbles: true }));
      rowButton(el, 1).click();
      await waitUntil(() => playing(el));
      audio(el).currentTime = 42;
      audio(el).pause();
      await waitUntil(() => !playing(el));
      const list = el.shadowRoot
        ? el.innerHTML
        : el.querySelector('.uvalib-audio-source')!.innerHTML;
      el.remove();
      const again = await make('', list);
      const resume = root(again).querySelector<HTMLButtonElement>('button.resume')!;
      expect(text(resume)).to.equal('Resume “Chapter 2. Part B” at 0:42');
      expect(speedSelect(again).value).to.equal('1.25');
      expect(playing(again)).to.equal(false);
      expect(audio(again).getAttribute('src')).to.equal(null);
      resume.click();
      await waitUntil(() => playing(again), 'resume never played');
      expect(again.current).to.equal(1);
      // WebKit reports playing before the metadata arrives, and the seek waits for it.
      await waitUntil(() => audio(again).currentTime >= 42, 'resume did not seek to 0:42');
      expect(audio(again).playbackRate).to.equal(1.25);
      await settle(again);
      expect(root(again).querySelector('button.resume')).to.equal(null);
    });

    it('saves when the page is left (pagehide)', async () => {
      const el = await make('', chapters([60]));
      rowButton(el, 0).click();
      await waitUntil(() => playing(el));
      audio(el).currentTime = 12;
      await new Promise((r) => audio(el).addEventListener('seeked', r, { once: true }));
      window.dispatchEvent(new Event('pagehide'));
      const key = Object.keys(localStorage).find((k) => k.startsWith('uvalib-audio:'))!;
      expect(JSON.parse(localStorage.getItem(key)!)).to.include({ chapter: 0, time: 12 });
      expect(key).to.equal(`uvalib-audio:${location.pathname}`);
    });

    it('storage-key names what is kept, and no-resume reads and writes nothing', async () => {
      localStorage.setItem(
        `uvalib-audio:${location.pathname}`,
        JSON.stringify({ chapter: 1, time: 30 }),
      );
      const off = await make('no-resume');
      expect(root(off).querySelector('button.resume')).to.equal(null);
      rowButton(off, 0).click();
      await waitUntil(() => playing(off));
      audio(off).pause();
      await waitUntil(() => !playing(off));
      expect(JSON.parse(localStorage.getItem(`uvalib-audio:${location.pathname}`)!)).to.deep.equal({
        chapter: 1,
        time: 30,
      });
      off.remove();
      const keyed = await make('storage-key="book-2"');
      expect(root(keyed).querySelector('button.resume')).to.equal(null);
      rowButton(keyed, 0).click();
      await waitUntil(() => playing(keyed));
      audio(keyed).pause();
      await waitUntil(
        () => localStorage.getItem(`uvalib-audio:${location.pathname}#book-2`) !== null,
        'nothing saved under the storage-key',
      );
    });

    it('works when storage throws', async () => {
      const proto = Storage.prototype;
      const orig = { get: proto.getItem, set: proto.setItem, rm: proto.removeItem };
      const boom = () => {
        throw new DOMException('blocked', 'SecurityError');
      };
      proto.getItem = boom;
      proto.setItem = boom;
      proto.removeItem = boom;
      try {
        const el = await make();
        expect(root(el).querySelector('button.resume')).to.equal(null);
        const done = ended(el);
        rowButton(el, 0).click();
        await done;
        window.dispatchEvent(new Event('pagehide'));
      } finally {
        Object.assign(proto, { getItem: orig.get, setItem: orig.set, removeItem: orig.rm });
      }
    });

    it('says in text when a chapter cannot be played, with a direct link to its file', async () => {
      const bad = brokenUrl();
      const el = await make(
        '',
        `<ol><li><a href="${bad}" data-duration="1:00">Chapter 1. Broken</a></li></ol>`,
      );
      rowButton(el, 0).click();
      await waitUntil(() => root(el).querySelector('.error'), 'no error shown', { timeout: 3000 });
      await settle(el);
      const err = root(el).querySelector('.error')!;
      expect(text(err)).to.equal(
        'This chapter could not be played. Open its file (Chapter 1. Broken)',
      );
      expect(err.querySelector('a')!.getAttribute('href')).to.equal(bad);
      expect(text(now(el))).to.equal('Could not play: Chapter 1. Broken');
      await waitUntil(() => text(status(el)) === 'This chapter could not be played');
    });

    it('announces chapters and pauses politely in one status', async () => {
      const el = await make('', chapters([3]));
      const s = status(el);
      expect(s.getAttribute('aria-live')).to.equal('polite');
      expect(root(el).querySelectorAll('[aria-live]').length).to.equal(1);
      rowButton(el, 0).click();
      await waitUntil(() => text(s) === 'Playing Chapter 1. Part A');
      barPlay(el).click();
      await waitUntil(() => text(s) === 'Paused');
    });

    it('is keyboard operable: Tab to a chapter, Enter plays it, Space pauses it', async () => {
      const el = await make('', chapters([3, 3]));
      rowButton(el, 1).focus();
      await sendKeys({ press: 'Enter' });
      await waitUntil(() => playing(el) && el.current === 1);
      await settle(el);
      await sendKeys({ press: 'Space' });
      await waitUntil(() => !playing(el));
      // The focus ring is visible.
      rowButton(el, 0).focus();
      await sendKeys({ press: `Shift+${TAB}` });
      await sendKeys({ press: TAB });
      expect(getComputedStyle(rowButton(el, 0)).outlineWidth).to.equal('3px');
    });

    it('controls are at least 44px', async () => {
      const el = await make('download-href="book.m4b"');
      const targets = [
        back(el),
        barPlay(el),
        forward(el),
        speedSelect(el),
        slider(el),
        rowButton(el, 0),
        root(el).querySelector<HTMLElement>('.download a')!,
      ];
      for (const t of targets) expect(t.getBoundingClientRect().height).to.be.at.least(44);
      for (const t of targets.slice(0, 3))
        expect(t.getBoundingClientRect().width).to.be.at.least(44);
    });

    it('no-style keeps the structure: 44px controls and rows', async () => {
      const el = await make('no-style');
      expect(barPlay(el).getBoundingClientRect().height).to.be.at.least(44);
      expect(rowButton(el, 0).getBoundingClientRect().height).to.be.at.least(44);
      expect(getComputedStyle(root(el).querySelector('.visually-hidden')!).position).to.equal(
        'absolute',
      );
    });

    it('keeps borders and the current marker in forced colors', async () => {
      const el = await make('', chapters([3]));
      rowButton(el, 0).click();
      await waitUntil(() => playing(el));
      barPlay(el).click();
      await settle(el);
      await emulateMedia({ forcedColors: 'active' });
      try {
        expect(getComputedStyle(back(el)).borderTopStyle).to.equal('solid');
        const row = rows(el)[0]!;
        expect(getComputedStyle(row).borderInlineStartWidth).to.equal('4px');
        const marker = row.querySelector('.marker')!;
        if (hasForcedColorAdjust)
          expect(getComputedStyle(marker).forcedColorAdjust).to.equal('none');
      } finally {
        await emulateMedia({ forcedColors: 'none' });
      }
    });

    it('passes axe, idle and while a chapter is current', async () => {
      const el = await make('download-href="book.m4b" download-size="1000000"');
      await expectNoAxeViolations(el);
      rowButton(el, 0).click();
      await waitUntil(() => playing(el));
      audio(el).pause();
      await settle(el);
      await expectNoAxeViolations(el);
    });

    it('passes axe in dark mode', async () => {
      await inDarkMode(async () => {
        const el = await make('download-href="book.m4b"');
        rowButton(el, 0).click();
        await waitUntil(() => playing(el));
        audio(el).pause();
        await settle(el);
        await expectNoAxeViolations(el);
      });
    });

    it('reflows at 320px with no horizontal scroll', async () => {
      await setViewport({ width: 320, height: 640 });
      try {
        const el = await make(
          'download-href="book.m4b" download-size="161234567"',
          chapters([3700, 3, 3], ' <a href="text.html">Read the text of this chapter</a>'),
        );
        await nextFrame();
        expect(document.documentElement.scrollWidth).to.be.at.most(320);
        for (const r of rows(el)) expect(r.scrollWidth).to.be.at.most(r.clientWidth + 1);
      } finally {
        await setViewport({ width: 800, height: 600 });
      }
    });

    it('stops playing and saves when removed from the page', async () => {
      const el = await make('', chapters([60]));
      rowButton(el, 0).click();
      await waitUntil(() => playing(el));
      const a = audio(el);
      el.remove();
      await waitUntil(() => a.paused, 'still playing after removal');
      expect(Object.keys(localStorage).some((k) => k.startsWith('uvalib-audio:'))).to.equal(true);
    });

    it('reports play once per chapter, complete, speed (settled), resume and download; never titles or URLs', async () => {
      audioTiming.speed = 30;
      const rec = recordAnalytics();
      try {
        const el = await make('download-href="book.m4b"', chapters([0.4, 3]));
        await nextFrame();
        expect(rec.events).to.deep.equal([]);
        const done = ended(el);
        rowButton(el, 0).click();
        await done;
        rowButton(el, 0).click();
        await waitUntil(() => playing(el));
        rowButton(el, 1).click();
        await waitUntil(() => playing(el) && el.current === 1);
        speedSelect(el).value = '1.25';
        speedSelect(el).dispatchEvent(new Event('change', { bubbles: true }));
        speedSelect(el).value = '1.5';
        speedSelect(el).dispatchEvent(new Event('change', { bubbles: true }));
        await new Promise((r) => setTimeout(r, 80));
        root(el).querySelector<HTMLAnchorElement>('.download a')!.click();
        audio(el).pause();
        await waitUntil(() => !playing(el));
        const list = el.shadowRoot
          ? el.innerHTML
          : el.querySelector('.uvalib-audio-source')!.innerHTML;
        el.remove();
        const again = await make('', list);
        root(again).querySelector<HTMLButtonElement>('button.resume')!.click();
        await waitUntil(() => playing(again));
        audio(again).pause();
        const events = rec.of('uvalib-analytics-event').map((d) => d.event);
        expect(events).to.deep.equal([
          ['uvalib-audio', 'play', 'chapter 1', 1],
          ['uvalib-audio', 'complete', 'chapter 1', 1],
          ['uvalib-audio', 'play', 'chapter 2', 2],
          ['uvalib-audio', 'speed', '1.5', 1.5],
          ['uvalib-audio', 'download', 'recording'],
          ['uvalib-audio', 'resume', 'chapter 2', 2],
          ['uvalib-audio', 'play', 'chapter 2', 2],
        ]);
        expect(JSON.stringify(rec.events)).to.not.match(/Part|blob:|m4b/);
      } finally {
        rec.restore();
      }
    });

    it('honours no-analytics', async () => {
      const rec = recordAnalytics();
      try {
        const el = await make('no-analytics', chapters([3]));
        rowButton(el, 0).click();
        await waitUntil(() => playing(el));
        audio(el).pause();
        expect(rec.events).to.deep.equal([]);
      } finally {
        rec.restore();
      }
    });

    it('ignores items without an audio link, with one warning', async () => {
      const orig = console.warn;
      const warns: string[] = [];
      console.warn = (...a: unknown[]) => void warns.push(a.join(' '));
      try {
        const el = await make(
          '',
          `<ol><li>No link</li><li><a href="javascript:alert(1)">Bad</a></li><li><a href="${wavUrl(0.5)}">Good</a></li></ol>`,
        );
        expect(rows(el).length).to.equal(1);
        expect(warns.length).to.equal(1);
        expect(buttonNamed(el, /^Play Good$/)).to.not.equal(undefined);
      } finally {
        console.warn = orig;
      }
    });
  });
}
