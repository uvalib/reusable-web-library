// scripts/rerun-hung.mjs keeps a failure unless hung files were the only failures (the rerun
// itself is checked by hand: it needs a page that hangs).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

const script = resolve('scripts/rerun-hung.mjs');
const run = (hung) => {
  const dir = mkdtempSync(join(tmpdir(), 'rerun-hung-'));
  try {
    if (hung) {
      mkdirSync(join(dir, 'reports'));
      writeFileSync(join(dir, 'reports/hung.json'), JSON.stringify(hung));
    }
    const env = { ...process.env };
    delete env.GITHUB_ACTIONS;
    return spawnSync(process.execPath, [script], { cwd: dir, encoding: 'utf8', env });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

test('rerun-hung: no hung files, the failure stands', () => {
  const r = run(null);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /no file hung/);
});

test('rerun-hung: other files failed too, the failure stands, naming the hung test', () => {
  const r = run({
    hung: [
      { file: 'test/presets.test.ts', group: '', browser: 'Webkit', lastTest: 'the x preset' },
    ],
    otherFailures: 1,
  });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /presets\.test\.ts \(Webkit\) hung in "the x preset"/);
  assert.match(r.stdout, /1 other file\(s\) failed too/);
});
