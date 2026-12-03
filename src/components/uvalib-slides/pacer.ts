// The pacer's arithmetic, as the Hoo Helper deck's "smart auto-pacer" does it: the time left in
// the talk, shared out over the slides left (the current one included), recomputed on every
// slide, never under 5 seconds a slide.

/** The talk length when `pacer` is missing or cannot be read: 30 minutes. */
export const DEFAULT_TALK_SECONDS = 30 * 60;
/** A slide never gets less than this. */
export const MIN_SLIDE_SECONDS = 5;

/**
 * `30m`, `1h`, `1h30m`, `90s`, `45` (minutes), `25:00` (minutes:seconds) or `1:05:00`, as
 * seconds; null when it cannot be read or is not positive.
 */
export function parseDuration(value: string | null | undefined): number | null {
  const v = (value ?? '').trim().toLowerCase();
  if (!v) return null;
  let seconds: number;
  if (/^\d+(\.\d+)?$/.test(v)) seconds = Number(v) * 60;
  else if (/^\d+(:\d{1,2}){1,2}$/.test(v)) {
    seconds = v
      .split(':')
      .map(Number)
      .reduce((n, part) => n * 60 + part, 0);
  } else {
    const m = v.match(
      /^(?:(\d+(?:\.\d+)?)\s*h)?\s*(?:(\d+(?:\.\d+)?)\s*m(?:in)?)?\s*(?:(\d+)\s*s)?$/,
    );
    if (!m || (!m[1] && !m[2] && !m[3])) return null;
    seconds = Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0);
  }
  return seconds > 0 ? Math.round(seconds) : null;
}

/** Seconds for the current slide: the time left over the slides left (this one included). */
export function slideTarget(remainingSeconds: number, slidesLeft: number): number {
  return Math.max(
    MIN_SLIDE_SECONDS,
    Math.round(Math.max(0, remainingSeconds) / Math.max(1, slidesLeft)),
  );
}

/** How the pace compares with the plan (the talk over all the slides). */
export type PaceStatus = 'on-track' | 'hurry' | 'behind';

/** On track at 70% of the planned time a slide or more, hurry from 40%, else behind. */
export function paceStatus(target: number, totalSeconds: number, slideCount: number): PaceStatus {
  const planned = totalSeconds / Math.max(1, slideCount);
  if (target >= planned * 0.7) return 'on-track';
  if (target >= planned * 0.4) return 'hurry';
  return 'behind';
}

export const PACE_LABELS: Record<PaceStatus, string> = {
  'on-track': 'On track',
  hurry: 'Move along',
  behind: 'Speed up',
};

/** `m:ss`, or `h:mm:ss` from an hour; never negative. */
export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** "30 minutes", "1 hour 30 minutes", "45 seconds": a duration in words, for announcements. */
export function durationWords(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const part = (n: number, unit: string) => (n ? `${n} ${unit}${n === 1 ? '' : 's'}` : '');
  return (
    [part(h, 'hour'), part(m, 'minute'), part(r, 'second')].filter(Boolean).join(' ') || '0 seconds'
  );
}
