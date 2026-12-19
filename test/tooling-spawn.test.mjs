import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

// Exercise the copy installed for ESLint, including pnpm's isolated dependency layout.
const require = createRequire(import.meta.url);
const spawn = createRequire(require.resolve('eslint'))('cross-spawn');

test('tooling passes arguments with spaces and Unicode through cross-spawn', () => {
  const args = ['two words', 'café 雪'];
  const result = spawn.sync(
    process.execPath,
    ['-e', 'process.stdout.write(JSON.stringify(process.argv.slice(1)))', ...args],
    { encoding: 'utf8' },
  );
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), args);
});

if (process.platform === 'win32') {
  test('Windows tooling runs a batch shim in a path with spaces', (t) => {
    const dir = mkdtempSync(join(tmpdir(), 'tooling smoke '));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const shim = join(dir, 'test shim.cmd');
    writeFileSync(shim, '@echo off\r\necho %~1\r\necho %~2\r\n');
    const result = spawn.sync(shim, ['two words', 'third'], { encoding: 'utf8' });
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(result.stdout.trim().split(/\r?\n/), ['two words', 'third']);
  });
}
