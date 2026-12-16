// Run after `pnpm test` fails on CI (release and nightly workflows: `pnpm test || node
// scripts/rerun-hung.mjs`). If the only failures were files whose page hung (web-test-runner
// gave up: "did not finish"; WebKit has frozen in presets.test.ts a few times), reruns just
// those files once, in the engines that hung, and exits with that run's result. Anything else
// failing (or no browser run at all) keeps the failure: exit 1. A retry can't catch a hang
// inside a test, which is why the whole file is run again here.
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';

const HUNG_FILE = 'reports/hung.json';
const RERUN_REPORT = 'reports/browser-rerun.json';

if (!existsSync(HUNG_FILE)) {
  console.log('rerun-hung: no file hung, so the failure stands.');
  process.exit(1);
}
const { hung, otherFailures } = JSON.parse(readFileSync(HUNG_FILE, 'utf8'));
for (const h of hung)
  console.log(
    `rerun-hung: ${h.file} (${[h.browser, h.group].filter(Boolean).join(', ')}) hung` +
      (h.lastTest ? ` in "${h.lastTest}"` : '') +
      '.',
  );
if (otherFailures > 0 || !hung.length) {
  console.log(`rerun-hung: ${otherFailures} other file(s) failed too, so the failure stands.`);
  process.exit(1);
}

// One run per engine that hung (web-test-runner's browser names are the engines', capitalised).
const byEngine = new Map();
for (const h of hung) {
  const engine = h.browser.toLowerCase();
  byEngine.set(engine, [...new Set([...(byEngine.get(engine) ?? []), h.file])]);
}
let code = 0;
const rerun = [];
for (const [engine, files] of byEngine) {
  console.log(`rerun-hung: running ${files.join(', ')} again in ${engine}.`);
  const r = spawnSync(
    'pnpm',
    ['exec', 'wtr', '--config', 'web-test-runner.config.mjs', '--files', ...files],
    {
      stdio: 'inherit',
      env: { ...process.env, UVALIB_BROWSERS: engine, UVALIB_BROWSER_REPORT: RERUN_REPORT },
    },
  );
  code ||= r.status ?? 1;
  if (existsSync(RERUN_REPORT)) rerun.push(...JSON.parse(readFileSync(RERUN_REPORT, 'utf8')).tests);
}

// The test report and the retries list read reports/browser.json: put the rerun's results in
// place of the hung sessions' (same file, engine and group).
const MAIN = 'reports/browser.json';
if (existsSync(MAIN) && rerun.length) {
  const report = JSON.parse(readFileSync(MAIN, 'utf8'));
  const key = (t) => `${t.file}\u0000${t.browser}\u0000${t.group}`;
  const replaced = new Set(hung.map(key));
  report.tests = [
    ...report.tests.filter((t) => !replaced.has(key(t))),
    ...rerun.filter((t) => replaced.has(key(t))),
  ];
  writeFileSync(MAIN, JSON.stringify(report, null, 1));
}

const verdict = code === 0 ? 'passed on the rerun' : 'failed again';
console.log(`rerun-hung: ${verdict}.`);
if (process.env.GITHUB_ACTIONS) {
  const esc = (s) => String(s).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
  for (const h of hung)
    console.log(
      `::warning file=${esc(h.file)},title=Page hung (${esc(h.browser)}), ${verdict}::${esc(
        `${h.file} stopped answering in ${h.browser}` +
          (h.lastTest ? `, in "${h.lastTest}"` : '') +
          `; rerun once: ${verdict}.`,
      )}`,
    );
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      `\n### A page hung and was rerun\n\n${hung
        .map(
          (h) =>
            `- \`${h.file}\` in ${h.browser}${h.lastTest ? `, in "${h.lastTest}"` : ''}: ${verdict}`,
        )
        .join('\n')}\n`,
    );
}
process.exit(code);
