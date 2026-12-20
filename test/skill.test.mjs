import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, unlinkSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join, posix, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderComponents } from '../scripts/gen-reference.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const skillDir = join(root, 'skills/uvalib-web-components');
const run = (file, ...args) => spawnSync('node', [join(root, file), ...args], { encoding: 'utf8' });

/** Every skill the package ships: the folders in skills/. */
const skillNames = readdirSync(join(root, 'skills'), { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort();

/** A skill's frontmatter `{ name, description }`, checked line by line. */
function frontmatter(skill) {
  const text = readFileSync(join(root, 'skills', skill, 'SKILL.md'), 'utf8');
  const m = text.match(/^---\n([\s\S]*?)\n---\n/);
  assert.ok(m, `${skill}: frontmatter missing`);
  // Every frontmatter line is one `key: value` pair, each key once: a stray line (a merge
  // conflict's base, as 1.12.0 shipped) makes agents' YAML parsers drop the whole frontmatter.
  const keys = m[1].split('\n').map((line) => {
    const k = line.match(/^([a-z][a-z-]*):\s/)?.[1];
    assert.ok(k, `${skill}: frontmatter line is not a key: value pair: ${line.slice(0, 60)}`);
    return k;
  });
  assert.deepEqual(keys, ['name', 'description'], skill);
  const name = m[1].match(/^name:\s*(.+)$/m)?.[1].trim();
  const description = m[1].match(/^description:\s*(.+)$/m)?.[1].trim();
  // The values are plain (unquoted) YAML scalars: strict parsers reject ": " inside one ("mapping
  // values are not allowed here") and read " #" as a comment, and a leading indicator character
  // starts another YAML construct. Lenient loaders cope; strict ones drop the frontmatter.
  for (const [key, value] of Object.entries({ name, description })) {
    assert.ok(value, `${skill}: ${key} is empty`);
    assert.ok(!/: /.test(value), `${skill}: ${key} holds ": ", which strict YAML rejects`);
    assert.ok(!/ #/.test(value), `${skill}: ${key} holds " #", which YAML reads as a comment`);
    assert.ok(
      !/^[-?:,[\]{}#&*!|>'"%@`]/.test(value),
      `${skill}: ${key} starts with a YAML indicator`,
    );
  }
  return { name, description };
}

// Keep the metadata useful for skill selection without requiring HTML in the
// description. Codex rejects angle brackets even in otherwise valid YAML.
const triggers = {
  'uvalib-web-components': ['@uvalib/web-components', 'MCP App', 'shadow', 'CDN'],
  'uvalib-presentations': ['uvalib-slides', 'slides.css', 'impress.js'],
  'uvalib-web-components-development': ['uvalib/reusable-web-library', 'tests', 'release'],
};

test('the package ships each documented skill', () => {
  for (const skill of Object.keys(triggers)) assert.ok(skillNames.includes(skill), skill);
});

function guides(dir) {
  return readdirSync(dir, { recursive: true })
    .filter((file) => file.endsWith('.md'))
    .map((file) => [file.split(sep).join('/'), readFileSync(join(dir, file), 'utf8')]);
}

for (const skill of skillNames) {
  const dir = join(root, 'skills', skill);
  test(`${skill}: portable metadata and a concise entry point`, () => {
    const { name, description } = frontmatter(skill);
    assert.equal(name, skill);
    assert.match(name, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.ok(name.length <= 64);
    assert.ok(description.length <= 1024);
    assert.doesNotMatch(description, /[<>]/);
    for (const term of triggers[skill] ?? []) assert.ok(description.includes(term), term);
    // Use a generous byte budget to keep detailed material in optional guides.
    assert.ok(readFileSync(join(dir, 'SKILL.md')).length <= 16000, 'Move details to a reference');
  });

  test(`${skill}: every guide is discoverable and local Markdown links resolve`, () => {
    const docs = new Map(guides(dir));
    const entry = docs.get('SKILL.md');
    for (const [file, text] of docs) {
      if (file !== 'SKILL.md')
        assert.ok(entry.includes(`](${file})`), `Link ${file} from SKILL.md`);
      for (const [, path] of text.matchAll(/\]\(([^\s():#]+\.md)(?:#[^)]*)?\)/g)) {
        const target = posix.join(posix.dirname(file), path);
        assert.ok(docs.has(target), `${file} links to missing ${path}`);
      }
    }
  });
}

test('authored guides cover every tag independently of the generated API index', () => {
  const m = JSON.parse(readFileSync(join(root, 'dist/custom-elements.json'), 'utf8'));
  const tags = m.modules
    .flatMap((x) => x.declarations ?? [])
    .map((d) => d.tagName)
    .filter(Boolean);
  assert.ok(tags.length >= 5);
  // Migration tables intentionally show obsolete URLs. Require current examples elsewhere.
  const text = guides(skillDir)
    .filter(([file]) => !['reference/components.md', 'reference/migration.md'].includes(file))
    .map(([, body]) => body)
    .join('\n');
  const mentioned = new Set([...text.matchAll(/<([a-z][a-z0-9-]*)(?=[\s>])/g)].map((m) => m[1]));
  for (const tag of tags) assert.ok(mentioned.has(tag), `Guides lack <${tag}>`);
  assert.doesNotMatch(text, /unpkg\.internal\.lib\.virginia\.edu\/web-components\/(latest|cdn-v)/);
});

test('gen-reference --check passes for the committed components.md', () => {
  const r = run('scripts/gen-reference.mjs', '--check');
  assert.equal(r.status, 0, r.stderr);
});

test('components.md mentions every tag in the manifest', () => {
  const m = JSON.parse(readFileSync(join(root, 'dist/custom-elements.json'), 'utf8'));
  const tags = m.modules
    .flatMap((x) => x.declarations ?? [])
    .map((d) => d.tagName)
    .filter(Boolean);
  assert.ok(tags.length >= 5);
  const md = readFileSync(join(skillDir, 'reference/components.md'), 'utf8');
  for (const tag of tags) assert.ok(md.includes(`<${tag}>`), `components.md lacks ${tag}`);
});

test('renderComponents lowercases attributes and labels listened-for events', () => {
  const md = renderComponents({
    modules: [
      {
        declarations: [
          {
            tagName: 'x-a',
            attributes: [{ name: 'matomoURL', type: { text: 'string' }, default: "'u'" }],
            events: [{ name: 'e1', description: 'Listened for on `document` (not fired).' }],
          },
          { tagName: 'x-b', events: [{ name: 'e2', description: 'Fired when ready.' }] },
        ],
      },
    ],
  });
  assert.ok(md.includes('`matomourl`'));
  assert.ok(!md.includes('matomoURL'));
  assert.ok(md.includes('Listens for (on document)'));
  assert.ok(md.includes('### Events'));
});

test('install-skill copies the skill, refuses to overwrite, and --force overwrites', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'uvalib-skill-'));
  try {
    const first = run('bin/install-skill.mjs', 'install-skill', '--dir', tmp);
    assert.equal(first.status, 0, first.stderr);
    assert.ok(existsSync(join(tmp, 'uvalib-web-components/SKILL.md')));
    assert.ok(existsSync(join(tmp, 'uvalib-web-components/reference/components.md')));
    assert.ok(!existsSync(join(tmp, 'uvalib-web-components-development')));
    const second = run('bin/install-skill.mjs', 'install-skill', '--dir', tmp);
    assert.notEqual(second.status, 0);
    const forced = run('bin/install-skill.mjs', 'install-skill', '--dir', tmp, '--force');
    assert.equal(forced.status, 0, forced.stderr);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('install-skill stamps the copy with the package version', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'uvalib-skill-'));
  try {
    const r = run('bin/install-skill.mjs', 'install-skill', '--dir', tmp);
    assert.equal(r.status, 0, r.stderr);
    const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
    const stamp = JSON.parse(
      readFileSync(join(tmp, 'uvalib-web-components/installed.json'), 'utf8'),
    );
    assert.equal(stamp.package, '@uvalib/web-components');
    assert.equal(stamp.version, version);
    assert.ok(!Number.isNaN(Date.parse(stamp.installedAt)));
    assert.match(r.stdout, new RegExp(`skill ${version.replace(/\./g, '\\.')} to`));
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

/** Run the installer without blocking, so an in-process registry stub can answer it. */
function runAsync(env, ...args) {
  return new Promise((done) => {
    const child = spawn('node', [join(root, 'bin/install-skill.mjs'), ...args], {
      env: { ...process.env, ...env },
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => (stdout += d));
    child.stderr.on('data', (d) => (stderr += d));
    child.on('close', (status) => done({ status, stdout, stderr }));
  });
}

/** A stub npm registry answering `/@uvalib%2fweb-components/latest`. */
async function registry(handler) {
  const server = createServer((req, res) => {
    assert.equal(req.url, '/@uvalib%2fweb-components/latest');
    handler(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}`;
  return { url, close: () => new Promise((r) => server.close(r)) };
}
const latest = (version) => (res) => {
  res.setHeader('content-type', 'application/json');
  res.end(JSON.stringify({ name: '@uvalib/web-components', version }));
};

test('install-skill --check reports missing, unstamped and outdated copies, and is quiet when current', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'uvalib-skill-'));
  const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const reg = await registry(latest('99.0.0'));
  const env = { UVALIB_SKILL_REGISTRY: reg.url };
  try {
    // Missing: says how to install; exit 0 by default, 1 with --strict.
    let r = await runAsync(env, 'install-skill', '--check', '--dir', tmp);
    assert.equal(r.status, 0);
    assert.match(r.stdout, /not installed/);
    assert.match(r.stdout, /npx @uvalib\/web-components@latest install-skill --dir \S+ --force/);
    r = await runAsync(env, 'install-skill', '--check', '--dir', tmp, '--strict');
    assert.equal(r.status, 1);

    // Outdated against the registry's 99.0.0.
    assert.equal(run('bin/install-skill.mjs', 'install-skill', '--dir', tmp).status, 0);
    r = await runAsync(env, 'install-skill', '--check', '--dir', tmp);
    assert.equal(r.status, 0);
    assert.match(
      r.stdout,
      new RegExp(`is ${version.replace(/\./g, '\\.')}; 99\\.0\\.0 is available`),
    );
    r = await runAsync(env, 'install-skill', '--check', '--dir', tmp, '--strict');
    assert.equal(r.status, 1);

    // Unstamped (installed before stamps existed).
    unlinkSync(join(tmp, 'uvalib-web-components/installed.json'));
    r = await runAsync(env, 'install-skill', '--check', '--dir', tmp);
    assert.match(r.stdout, /no version stamp/);
  } finally {
    await reg.close();
  }

  // Current: silent, exit 0 even with --strict.
  const same = await registry(latest(version));
  try {
    assert.equal(run('bin/install-skill.mjs', 'install-skill', '--dir', tmp, '--force').status, 0);
    const r = await runAsync(
      { UVALIB_SKILL_REGISTRY: same.url },
      'install-skill',
      '--check',
      '--dir',
      tmp,
      '--strict',
    );
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout, '');
  } finally {
    await same.close();
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('install-skill --check only warns when the registry is unreachable or has no release', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'uvalib-skill-'));
  try {
    assert.equal(run('bin/install-skill.mjs', 'install-skill', '--dir', tmp).status, 0);
    const missing = await registry((res) => {
      res.statusCode = 404;
      res.end('{}');
    });
    let r = await runAsync(
      { UVALIB_SKILL_REGISTRY: missing.url },
      'install-skill',
      '--check',
      '--dir',
      tmp,
      '--strict',
    );
    await missing.close();
    assert.equal(r.status, 0);
    assert.equal(r.stdout, '');
    assert.match(r.stderr, /no release on npm yet/);
    // A closed port: the fetch fails.
    r = await runAsync(
      { UVALIB_SKILL_REGISTRY: missing.url },
      'install-skill',
      '--check',
      '--dir',
      tmp,
      '--strict',
    );
    assert.equal(r.status, 0);
    assert.equal(r.stdout, '');
    assert.match(r.stderr, /could not check for updates/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('install-skill rejects unknown subcommands with a usage message', () => {
  const r = run('bin/install-skill.mjs', 'bogus');
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /npx @uvalib\/web-components install-skill/);
});

test('package.json exposes the bin', () => {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.bin['uvalib-web-components'], 'bin/install-skill.mjs');
});

/** Run the installer in `cwd` with HOME set to `home`, so project and global folders are temp. */
const runIn = (cwd, home, ...args) =>
  spawnSync('node', [join(root, 'bin/install-skill.mjs'), 'install-skill', ...args], {
    encoding: 'utf8',
    cwd,
    env: { ...process.env, HOME: home, USERPROFILE: home },
  });

test('install-skill installs for Claude Code and the shared Agent Skills folder by default', () => {
  const project = mkdtempSync(join(tmpdir(), 'uvalib-skill-project-'));
  const home = mkdtempSync(join(tmpdir(), 'uvalib-skill-home-'));
  try {
    const r = runIn(project, home);
    assert.equal(r.status, 0, r.stderr);
    for (const sub of ['.claude/skills', '.agents/skills']) {
      assert.ok(existsSync(join(project, sub, 'uvalib-web-components/SKILL.md')), sub);
      assert.ok(existsSync(join(project, sub, 'uvalib-web-components/installed.json')), sub);
    }
    assert.match(r.stdout, /\.agents\/skills\/uvalib-web-components \(Codex, Gemini CLI/);
    // Nothing global.
    assert.ok(!existsSync(join(home, '.claude')));
    // Either copy existing refuses the whole install, and changes nothing.
    rmSync(join(project, '.agents'), { recursive: true });
    const again = runIn(project, home);
    assert.notEqual(again.status, 0);
    assert.match(again.stderr, /already exists/);
    assert.ok(!existsSync(join(project, '.agents')));
    assert.equal(runIn(project, home, '--force').status, 0);
    assert.ok(existsSync(join(project, '.agents/skills/uvalib-web-components/SKILL.md')));
  } finally {
    rmSync(project, { recursive: true, force: true });
    rmSync(home, { recursive: true, force: true });
  }
});

test('install-skill --global installs in the home folder', () => {
  const project = mkdtempSync(join(tmpdir(), 'uvalib-skill-project-'));
  const home = mkdtempSync(join(tmpdir(), 'uvalib-skill-home-'));
  try {
    const r = runIn(project, home, '--global');
    assert.equal(r.status, 0, r.stderr);
    assert.ok(existsSync(join(home, '.claude/skills/uvalib-web-components/SKILL.md')));
    assert.ok(existsSync(join(home, '.agents/skills/uvalib-web-components/SKILL.md')));
    assert.match(r.stdout, /~\/\.claude\/skills\/uvalib-web-components/);
    assert.ok(!existsSync(join(project, '.claude')));
  } finally {
    rmSync(project, { recursive: true, force: true });
    rmSync(home, { recursive: true, force: true });
  }
});

test('install-skill --agent picks tools, all covers every folder once, and --list prints them', () => {
  const project = mkdtempSync(join(tmpdir(), 'uvalib-skill-project-'));
  const home = mkdtempSync(join(tmpdir(), 'uvalib-skill-home-'));
  try {
    let r = runIn(project, home, '--agent', 'gemini,copilot');
    assert.equal(r.status, 0, r.stderr);
    assert.ok(existsSync(join(project, '.gemini/skills/uvalib-web-components/SKILL.md')));
    assert.ok(existsSync(join(project, '.github/skills/uvalib-web-components/SKILL.md')));
    assert.ok(!existsSync(join(project, '.claude')));

    r = runIn(project, home, '--list', '--agent', 'all');
    assert.equal(r.status, 0, r.stderr);
    const lines = r.stdout.trim().split('\n');
    // agents, codex and grok share .agents/skills: listed once, with every reader.
    assert.deepEqual(lines.map((l) => l.split('  ')[0]).sort(), [
      '.agents/skills/uvalib-web-components',
      '.claude/skills/uvalib-web-components',
      '.cursor/skills/uvalib-web-components',
      '.gemini/skills/uvalib-web-components',
      '.github/skills/uvalib-web-components',
    ]);
    assert.match(
      r.stdout,
      /\.agents\/skills\S* +\(Codex, Gemini CLI, GitHub Copilot, Cursor, Grok and other/,
    );
    r = runIn(project, home, '--list', '--agent', 'codex,grok');
    assert.match(r.stdout, /^\.agents\/skills\/uvalib-web-components +\(OpenAI Codex, Grok\)\n$/);
    // --list writes nothing.
    assert.ok(!existsSync(join(project, '.cursor')));

    r = runIn(project, home, '--list', '--global', '--agent=copilot,grok');
    assert.deepEqual(
      r.stdout
        .trim()
        .split('\n')
        .map((l) => l.split('  ')[0]),
      ['~/.copilot/skills/uvalib-web-components', '~/.grok/skills/uvalib-web-components'],
    );
  } finally {
    rmSync(project, { recursive: true, force: true });
    rmSync(home, { recursive: true, force: true });
  }
});

test('install-skill rejects unknown agents and --dir with --agent or --global', () => {
  const project = mkdtempSync(join(tmpdir(), 'uvalib-skill-project-'));
  try {
    let r = runIn(project, project, '--agent', 'claude,bard');
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /Unknown agent: bard/);
    r = runIn(project, project, '--dir', 'x', '--global');
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /--dir names one folder/);
    r = runIn(project, project, '--bogus');
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /Unknown option: --bogus/);
    assert.ok(!existsSync(join(project, 'x')));
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test('install-skill --check reports each copy and repeats the options in the update command', async () => {
  const project = mkdtempSync(join(tmpdir(), 'uvalib-skill-project-'));
  const home = mkdtempSync(join(tmpdir(), 'uvalib-skill-home-'));
  const reg = await registry(latest('99.0.0'));
  const run2 = (...args) =>
    new Promise((done) => {
      const child = spawn('node', [join(root, 'bin/install-skill.mjs'), 'install-skill', ...args], {
        cwd: project,
        env: { ...process.env, HOME: home, USERPROFILE: home, UVALIB_SKILL_REGISTRY: reg.url },
      });
      let stdout = '';
      child.stdout.on('data', (d) => (stdout += d));
      child.on('close', (status) => done({ status, stdout }));
    });
  try {
    assert.equal(runIn(project, home, '--global', '--agent', 'claude').status, 0);
    const r = await run2('--check', '--global', '--agent', 'claude,agents');
    assert.equal(r.status, 0);
    const lines = r.stdout.trim().split('\n');
    assert.equal(lines.length, 2);
    assert.match(r.stdout, /not installed in ~\/\.agents\/skills/);
    assert.match(r.stdout, /in ~\/\.claude\/skills is .*; 99\.0\.0 is available/);
    assert.match(
      r.stdout,
      /npx @uvalib\/web-components@latest install-skill --global --agent claude,agents --force/,
    );
  } finally {
    await reg.close();
    rmSync(project, { recursive: true, force: true });
    rmSync(home, { recursive: true, force: true });
  }
});

test('no shipped or documented text file holds a merge-conflict marker', () => {
  const files = spawnSync(
    'git',
    ['ls-files', 'skills', 'docs', 'src', 'bin', 'scripts', 'site/src', '*.md'],
    {
      cwd: root,
      encoding: 'utf8',
    },
  )
    .stdout.split('\n')
    .filter((f) => /\.(md|ts|mjs|js|css|json|html)$/.test(f));
  assert.ok(files.length > 20);
  for (const skill of skillNames) assert.ok(files.includes(`skills/${skill}/SKILL.md`), skill);
  const marker = /^(<{7}|\|{7}|>{7})( |$)/m;
  const found = files.filter((f) => marker.test(readFileSync(join(root, f), 'utf8')));
  assert.deepEqual(found, []);
});

test('install-skill --skill installs one, several or all skills, each with its own stamp', () => {
  const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const tmp = mkdtempSync(join(tmpdir(), 'uvalib-skill-'));
  try {
    // One: only that skill, not the main one.
    let r = run(
      'bin/install-skill.mjs',
      'install-skill',
      '--dir',
      tmp,
      '--skill',
      'uvalib-presentations',
    );
    assert.equal(r.status, 0, r.stderr);
    assert.ok(existsSync(join(tmp, 'uvalib-presentations/SKILL.md')));
    assert.ok(!existsSync(join(tmp, 'uvalib-web-components')));
    const stamp = JSON.parse(
      readFileSync(join(tmp, 'uvalib-presentations/installed.json'), 'utf8'),
    );
    assert.equal(stamp.version, version);
    assert.match(r.stdout, /Installed uvalib-presentations skill /);
    // An existing copy of any named skill refuses the whole install.
    r = run(
      'bin/install-skill.mjs',
      'install-skill',
      '--dir',
      tmp,
      '--skill=uvalib-web-components,uvalib-presentations',
    );
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /uvalib-presentations already exists/);
    assert.ok(!existsSync(join(tmp, 'uvalib-web-components')));
    // Several.
    const selected = [
      'uvalib-web-components',
      'uvalib-web-components-development',
      'uvalib-presentations',
    ];
    r = run(
      'bin/install-skill.mjs',
      'install-skill',
      '--dir',
      tmp,
      '--force',
      '--skill',
      selected.join(','),
    );
    assert.equal(r.status, 0, r.stderr);
    for (const skill of selected) {
      assert.ok(existsSync(join(tmp, skill, 'SKILL.md')), skill);
      assert.ok(existsSync(join(tmp, skill, 'installed.json')), skill);
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  // All: every folder in skills/.
  const project = mkdtempSync(join(tmpdir(), 'uvalib-skill-project-'));
  const home = mkdtempSync(join(tmpdir(), 'uvalib-skill-home-'));
  try {
    const r = runIn(project, home, '--global', '--skill', 'all');
    assert.equal(r.status, 0, r.stderr);
    for (const sub of ['.claude/skills', '.agents/skills'])
      for (const skill of skillNames) {
        for (const [file, content] of guides(join(root, 'skills', skill))) {
          const copy = join(home, sub, skill, file);
          assert.equal(readFileSync(copy, 'utf8'), content, copy);
        }
        assert.ok(existsSync(join(home, sub, skill, 'installed.json')), `${sub}/${skill}`);
      }
  } finally {
    rmSync(project, { recursive: true, force: true });
    rmSync(home, { recursive: true, force: true });
  }
});

test('install-skill rejects unknown skills with the list of available ones', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'uvalib-skill-'));
  try {
    const r = run(
      'bin/install-skill.mjs',
      'install-skill',
      '--dir',
      tmp,
      '--skill',
      'uvalib-presentations,bogus',
    );
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /Unknown skill: bogus\. Available: /);
    for (const skill of skillNames) assert.ok(r.stderr.includes(skill), skill);
    assert.ok(!existsSync(join(tmp, 'uvalib-presentations')));
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('install-skill --list shows the folder each skill would go to', () => {
  const project = mkdtempSync(join(tmpdir(), 'uvalib-skill-project-'));
  const home = mkdtempSync(join(tmpdir(), 'uvalib-skill-home-'));
  try {
    const r = runIn(
      project,
      home,
      '--list',
      '--agent',
      'claude',
      '--skill',
      'uvalib-web-components,uvalib-presentations',
    );
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(
      r.stdout
        .trim()
        .split('\n')
        .map((l) => l.split('  ')[0]),
      ['.claude/skills/uvalib-web-components', '.claude/skills/uvalib-presentations'],
    );
    // Default: the main skill only.
    const d = runIn(project, home, '--list', '--agent', 'claude');
    assert.equal(d.stdout, '.claude/skills/uvalib-web-components  (Claude Code)\n');
    assert.ok(!existsSync(join(project, '.claude')));
  } finally {
    rmSync(project, { recursive: true, force: true });
    rmSync(home, { recursive: true, force: true });
  }
});

test('install-skill --check checks each named skill and repeats --skill in the update command', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'uvalib-skill-'));
  const reg = await registry(latest('99.0.0'));
  const env = { UVALIB_SKILL_REGISTRY: reg.url };
  try {
    assert.equal(
      run('bin/install-skill.mjs', 'install-skill', '--dir', tmp, '--skill', 'uvalib-presentations')
        .status,
      0,
    );
    // The default checks only the main skill, which is missing here.
    let r = await runAsync(env, 'install-skill', '--check', '--dir', tmp);
    assert.equal(r.stdout.trim().split('\n').length, 1);
    assert.match(r.stdout, /uvalib-web-components agent skill is not installed/);
    assert.match(r.stdout, /install-skill --dir \S+ --force$/m);

    r = await runAsync(
      env,
      'install-skill',
      '--check',
      '--dir',
      tmp,
      '--skill',
      'uvalib-presentations',
    );
    assert.equal(r.status, 0);
    assert.equal(r.stdout.trim().split('\n').length, 1);
    assert.match(
      r.stdout,
      /The uvalib-presentations agent skill in \S+ is .*; 99\.0\.0 is available/,
    );
    assert.match(
      r.stdout,
      /npx @uvalib\/web-components@latest install-skill --dir \S+ --skill uvalib-presentations --force/,
    );

    r = await runAsync(env, 'install-skill', '--check', '--dir', tmp, '--skill', 'all');
    const lines = r.stdout.trim().split('\n');
    assert.equal(lines.length, skillNames.length);
    assert.match(r.stdout, /uvalib-web-components agent skill is not installed/);
    assert.match(r.stdout, /uvalib-presentations agent skill in .*99\.0\.0 is available/);
    assert.match(r.stdout, /--skill all --force/);
  } finally {
    await reg.close();
    rmSync(tmp, { recursive: true, force: true });
  }
});
