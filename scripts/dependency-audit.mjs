// pnpm 9 returns exit code 1 both for findings and for registry failures.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const levels = ['info', 'low', 'moderate', 'high', 'critical'];
const ghsa = /^GHSA-[a-z0-9]{4}-[a-z0-9]{4}-[a-z0-9]{4}$/;
const nonempty = (value) => typeof value === 'string' && value.trim().length > 0;

export function assess(
  scope,
  { status, stdout },
  exceptions,
  today = new Date().toISOString().slice(0, 10),
) {
  if (!['prod', 'full'].includes(scope)) throw new Error('Expected prod or full');
  const unavailable = () => ({
    code: 2,
    lines: [
      'Audit unavailable. Check pnpm, registry connectivity and response format, then rerun.',
    ],
  });
  let report;
  try {
    report = JSON.parse(stdout);
  } catch {
    return unavailable();
  }
  const counts = report?.metadata?.vulnerabilities;
  const records = report?.advisories;
  if (
    report?.error ||
    ![0, 1].includes(status) ||
    !counts ||
    !levels.every((level) => Number.isSafeInteger(counts[level]) && counts[level] >= 0) ||
    !records ||
    typeof records !== 'object' ||
    Array.isArray(records)
  )
    return unavailable();

  const findings = Object.values(records);
  // Counts can include multiple affected versions for one advisory.
  if (
    levels.some((level) => counts[level] > 0 !== findings.some((a) => a?.severity === level)) ||
    (status !== 0 && !findings.length)
  )
    return unavailable();

  const lines = [
    scope + ' dependency audit — ' + levels.map((level) => counts[level] + ' ' + level).join(', '),
  ];
  let failed = false;
  if (scope === 'full') {
    if (!Array.isArray(exceptions)) throw new Error('Expected an array of tooling exceptions');
    for (const e of exceptions) {
      if (
        !e ||
        !nonempty(e.id) ||
        !ghsa.test(e.id) ||
        ![e.package, e.version, e.owner, e.reason].every(nonempty) ||
        !nonempty(e.expires) ||
        !/^\d{4}-\d{2}-\d{2}$/.test(e.expires) ||
        !Number.isFinite(Date.parse(e.expires)) ||
        new Date(e.expires).toISOString().slice(0, 10) !== e.expires
      )
        throw new Error('Invalid tooling exception');
      if (e.expires <= today) {
        failed = true;
        lines.push('Expired exception ' + e.id + ' owned by ' + e.owner);
      }
    }
  }
  for (const a of findings) {
    if (
      !levels.includes(a?.severity) ||
      !nonempty(a.module_name) ||
      !Array.isArray(a.findings) ||
      !a.findings.length
    )
      return unavailable();
    for (const finding of a.findings) {
      if (!nonempty(finding?.version)) return unavailable();
      const id = a.github_advisory_id;
      const entry =
        scope === 'full' &&
        exceptions.find(
          (e) =>
            e.id === id &&
            e.package === a.module_name &&
            e.version === finding.version &&
            e.expires > today,
        );
      const blocks = scope === 'prod' || ['high', 'critical'].includes(a.severity);
      const detail = entry
        ? 'accepted by ' + entry.owner + ' until ' + entry.expires
        : blocks
          ? 'blocked'
          : 'review';
      if (blocks && !entry) failed = true;
      lines.push([a.severity, a.module_name + '@' + finding.version, id ?? a.id, detail].join(' '));
    }
  }
  return { code: failed ? 1 : 0, lines };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const scope = process.argv[2];
  // pnpm is commonly a .cmd shim on Windows. Only fixed arguments reach cmd.exe.
  const [command, ...args] =
    process.platform === 'win32' ? ['cmd.exe', '/d', '/c', 'pnpm'] : ['pnpm'];
  args.push('audit', '--json');
  if (scope === 'prod') args.push('--prod');
  const result = spawnSync(command, args, {
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
    timeout: 180000,
  });
  try {
    const exceptions =
      scope === 'full'
        ? JSON.parse(
            readFileSync(new URL('../.github/audit-exceptions.json', import.meta.url), 'utf8'),
          )
        : [];
    const { code, lines } = assess(scope, result, exceptions);
    for (const line of lines) console.log('[audit]', line);
    process.exitCode = code;
  } catch (error) {
    console.error('Audit configuration error', error.message);
    process.exitCode = 3;
  }
}
