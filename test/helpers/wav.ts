/**
 * A tiny WAV file made in the test (8 kHz, 8-bit mono, a quiet tone), as a Blob URL, so
 * `<audio>` can really load, play and end in headless Chromium with no network. Revoke the
 * URLs after the test with `revokeWavs()`.
 */
const made: string[] = [];

export function wavBlob(seconds: number, freq = 440): Blob {
  const rate = 8000;
  const n = Math.max(1, Math.round(seconds * rate));
  const buf = new ArrayBuffer(44 + n);
  const v = new DataView(buf);
  const text = (at: number, s: string) => {
    for (let i = 0; i < s.length; i++) v.setUint8(at + i, s.charCodeAt(i));
  };
  text(0, 'RIFF');
  v.setUint32(4, 36 + n, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  v.setUint32(16, 16, true); // fmt chunk size
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, rate, true);
  v.setUint32(28, rate, true); // bytes per second
  v.setUint16(32, 1, true); // block align
  v.setUint16(34, 8, true); // bits per sample
  text(36, 'data');
  v.setUint32(40, n, true);
  for (let i = 0; i < n; i++)
    v.setUint8(44 + i, 128 + Math.round(8 * Math.sin((2 * Math.PI * freq * i) / rate)));
  return new Blob([buf], { type: 'audio/wav' });
}

/** A Blob URL of a WAV `seconds` long. */
export function wavUrl(seconds: number, freq = 440): string {
  const url = URL.createObjectURL(wavBlob(seconds, freq));
  made.push(url);
  return url;
}

/** A Blob URL that is not audio at all: loading it fails. */
export function brokenUrl(): string {
  const url = URL.createObjectURL(new Blob(['not audio'], { type: 'audio/wav' }));
  made.push(url);
  return url;
}

export function revokeWavs(): void {
  for (const u of made.splice(0)) URL.revokeObjectURL(u);
}
