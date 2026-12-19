import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bundleSizes, moduleGraph, scenarioSizes } from '../scripts/bundle-sizes.mjs';

const { budgets } = JSON.parse(readFileSync(new URL('size-budgets.json', import.meta.url), 'utf8'));
const sizes = bundleSizes();

test('every manifest entry has a size budget, and every budget an entry', () => {
  assert.deepEqual(Object.keys(budgets).sort(), Object.keys(sizes).sort());
});

test('an entry counts the chunks it imports, including site-page’s lazy site-footer', () => {
  const files = moduleGraph('site-page.js');
  assert.ok(files.includes('site-footer.js'), files.join());
  assert.ok(
    files.some((f) => f.startsWith('chunks/UvalibElement-')),
    files.join(),
  );
});

for (const [entry, { bytes, files }] of Object.entries(sizes)) {
  test(`${entry} stays within its gzip budget`, (t) => {
    t.diagnostic(`${bytes} B gzip of ${budgets[entry]} B (${files.join(', ')})`);
    assert.ok(
      bytes <= budgets[entry],
      `${entry} is ${bytes} B gzipped with its chunks, over its ${budgets[entry]} B budget ` +
        'in test/size-budgets.json. Trim the bundle, or raise the budget in the same PR ' +
        'and say why.',
    );
  });
}

const { budgets: scenarioBudgets } = JSON.parse(
  readFileSync(new URL('scenario-budgets.json', import.meta.url), 'utf8'),
);
const scenarios = scenarioSizes();

test('every CDN load scenario has a budget, and every budget a scenario', () => {
  assert.deepEqual(Object.keys(scenarioBudgets).sort(), Object.keys(scenarios).sort());
});

test('site-page scenarios distinguish the static, default and optional files', () => {
  const expectedLoads = [
    ['site-page static', 'site-page.js'],
    ['site-page with footer', 'site-footer.js'],
    ['site-page default', 'site-alerts.js'],
    ['site-page with analytics', 'site-analytics.js'],
    ['site-page with analytics and base.css', 'base.css'],
  ];
  for (const [i, [name]] of expectedLoads.entries()) {
    const { files } = scenarios[name];
    for (const [j, [, entry]] of expectedLoads.entries()) {
      assert.equal(files.includes(entry), j <= i, `${name}: ${entry}`);
    }
  }
});

test('a page with card and copy counts shared files once', () => {
  const entries = ['site-page.js', 'uvalib-card.js', 'uvalib-copy.js'];
  const files = entries.flatMap((entry) => moduleGraph(entry, { staticOnly: true }));
  const expected = new Set(files);
  assert.ok(expected.size < files.length, 'the entries share at least one file');
  const scenario = scenarios['site-page static with card and copy'];
  assert.equal(scenario.files.length, expected.size);
  assert.deepEqual(new Set(scenario.files), expected);
});

test('the incremental slides stage counts only files absent from the initial load', () => {
  const initial = scenarios['slides initial'].files;
  const stage = scenarios['slides stage incremental'].files;
  assert.deepEqual(
    stage,
    moduleGraph('uvalib-slides.js').filter((file) => !initial.includes(file)),
  );
  assert.ok(stage.length > 0, 'the stage loads separately');
});

for (const [name, { bytes, files }] of Object.entries(scenarios)) {
  test(`${name} stays within its gzip and request budgets`, (t) => {
    const budget = scenarioBudgets[name];
    assert.ok(budget, `Add a budget for ${name} to test/scenario-budgets.json.`);
    t.diagnostic(
      `${bytes} B gzip of ${budget.bytes} B; ${files.length} of ${budget.requests} requests (${files.join(', ')})`,
    );
    assert.ok(
      bytes <= budget.bytes && files.length <= budget.requests,
      `${name} uses ${bytes} B gzip and ${files.length} requests, with limits of ` +
        `${budget.bytes} B and ${budget.requests} requests in test/scenario-budgets.json. ` +
        'Trim the load or revise its budget in the same PR and say why.',
    );
  });
}
