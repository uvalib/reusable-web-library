import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assess } from '../scripts/dependency-audit.mjs';

const today = '2026-12-19';
const exception = {
  id: 'GHSA-abcd-abcd-abcd',
  package: 'example',
  version: '1.0.0',
  owner: 'maintainers',
  reason: 'Only used with local fixtures',
  expires: '2027-01-20',
};
function audit(severity, versions = ['1.0.0']) {
  const vulnerabilities = { info: 0, low: 0, moderate: 0, high: 0, critical: 0 };
  const advisories = {};
  if (severity) {
    vulnerabilities[severity] = versions.length;
    advisories[1] = {
      github_advisory_id: exception.id,
      module_name: 'example',
      severity,
      findings: versions.map((version) => ({ version })),
    };
  }
  return {
    status: severity ? 1 : 0,
    stdout: JSON.stringify({ metadata: { vulnerabilities }, advisories }),
  };
}

test('production blocks every advisory, full audit reports lower severities and blocks high and critical', () => {
  for (const scope of ['prod', 'full']) {
    assert.equal(assess(scope, audit(), []).code, 0);
    for (const level of ['high', 'critical']) assert.equal(assess(scope, audit(level), []).code, 1);
  }
  assert.equal(assess('prod', audit('low'), [exception], today).code, 1);
  const review = assess('full', audit('moderate'), []);
  assert.equal(review.code, 0);
  assert.match(review.lines[1], /review/);
});

test('exceptions cover only one advisory, package and version and expire even after remediation', () => {
  const full = (data, e) => assess('full', data, [e], today).code;
  assert.equal(full(audit('high'), exception), 0);
  assert.equal(full(audit('high', ['1.0.0', '1.0.1']), exception), 1);
  assert.equal(full(audit('high'), { ...exception, package: 'other' }), 1);
  assert.equal(full(audit('high'), { ...exception, id: 'GHSA-abcd-abcd-1234' }), 1);
  assert.equal(full(audit(), { ...exception, expires: today }), 1);
  for (const invalid of [{ owner: '' }, { reason: ' ' }, { expires: '2027-02-31' }, { id: '*' }])
    assert.throws(() => full(audit(), { ...exception, ...invalid }), /Invalid tooling exception/);
});

test('registry and tool errors cannot be mistaken for findings or a clean run', () => {
  for (const result of [
    { status: 1, stdout: '{"error":{"code":"ENOTFOUND"}}' },
    { status: 0, stdout: '{}' },
    { status: null, stdout: '' },
    { ...audit(), status: 1 },
    { ...audit('high'), status: 2 },
    { status: 0, stdout: audit('high').stdout.replace('"high":1', '"high":0') },
  ])
    assert.equal(assess('prod', result, []).code, 2);
});

test('the CLI selects the production or full pnpm command without contacting a registry', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'audit stub '));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const windows = process.platform === 'win32';
  const stub = join(dir, windows ? 'pnpm.cmd' : 'pnpm');
  writeFileSync(
    stub,
    windows
      ? '@echo off\r\n@echo %* > args.txt\r\n@type report.json\r\n'
      : '#!/bin/sh\necho "$@" > args.txt\n/bin/cat report.json\n',
    { mode: 0o755 },
  );
  writeFileSync(join(dir, 'report.json'), audit().stdout);
  const script = fileURLToPath(new URL('../scripts/dependency-audit.mjs', import.meta.url));
  const env = { ...process.env };
  const pathKey = Object.keys(env).find((key) => key.toUpperCase() === 'PATH') ?? 'PATH';
  env[pathKey] = windows ? dir + ';' + join(process.env.SystemRoot, 'System32') : dir;
  for (const scope of ['prod', 'full']) {
    const result = spawnSync(process.execPath, [script, scope], {
      cwd: dir,
      env,
      encoding: 'utf8',
    });
    assert.equal(result.status, 0, result.stderr + result.stdout);
    assert.equal(
      readFileSync(join(dir, 'args.txt'), 'utf8').trim(),
      scope === 'prod' ? 'audit --json --prod' : 'audit --json',
    );
  }
});
