// scripts/libmaps-sync.mjs: the parsers on saved copies of LibCal's pages, the converter and its
// joins and unmatched report, the SVG sanitiser and geometry, the CLI's --check, the secret
// handling, and every committed src/data/libmaps file against the types.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  parseHover,
  parseLanding,
  parseMapFragment,
  readScriptValue,
} from '../scripts/libmaps/source.mjs';
import {
  convert,
  describeOther,
  floorLevel,
  floorShortName,
  LABELS,
  summarize,
} from '../scripts/libmaps/convert.mjs';
import { dataReport, KNOWN, knownGap } from '../scripts/libmaps/report.mjs';
import {
  formatPathShort,
  hotspotGeometry,
  parsePath,
  parseXml,
  sanitizeSvg,
} from '../scripts/libmaps/svg.mjs';
import { createFetcher, loadCredentials, parseEnvFile } from '../scripts/libmaps/fetch.mjs';
import { validateIndex, validateLibrary } from '../scripts/libmaps/validate.mjs';
import {
  joinLibrary,
  main,
  SHAPES,
  shapesModule,
  splitLibrary,
  stringify,
} from '../scripts/libmaps-sync.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FIX = join(root, 'test/fixtures/libmaps');
const read = (f) => readFileSync(join(FIX, f), 'utf8');
const api = (f) => JSON.parse(read(`api/${f}.json`));

/**
 * The saved collection: LibCal's maps landing (trimmed to Shannon and Music), Shannon's building
 * map (trimmed to its 4th and 5th floors), the floors' fragments, drawings and some info boxes,
 * and the API answers (space items without their descriptions).
 */
function fixtureRaw() {
  const maps = {};
  for (const f of readdirSync(FIX)) {
    const m = /^map-(\d+)\.html$/.exec(f);
    if (m) maps[m[1]] = { fragment: read(f), hovers: {} };
  }
  for (const f of readdirSync(FIX)) {
    const s = /^map-(\d+)\.svg$/.exec(f);
    if (s) maps[s[1]].svg = read(f);
    const h = /^hover-(\d+)-(.+)\.json$/.exec(f);
    if (h) maps[h[1]].hovers[h[2]] = read(f);
  }
  return {
    landing: read('landing.html'),
    maps,
    api: {
      locations: api('libmaps-locations'),
      stacks: { 1076: api('libmaps-stacks-1076'), 24295: api('libmaps-stacks-24295') },
      collections: api('libmaps-collections'),
      places: api('libmaps-places'),
      spaceLocations: api('space-locations'),
      spaceCategories: api('space-categories'),
      categories: api('space-category'),
      items: api('space-items'),
    },
  };
}

// ---------------------------------------------------------------------------------------------
// LibCal's pages

test('the maps landing lists each library with its building map', () => {
  const cards = parseLanding(read('landing.html'));
  assert.deepEqual(
    cards.map((c) => [c.mapId, c.hash, c.name]),
    [
      [462, 'c443404cd2be', 'Shannon Library'],
      [444, '048ed11e5c50', 'Music Library'],
    ],
  );
  assert.throws(() => parseLanding('<div>no cards</div>'), /no map cards/);
});

test('a map fragment gives its drawing and hotspots (springyAjax.associationsByShapeId)', () => {
  const floor = parseMapFragment(read('map-460.html'));
  assert.equal(floor.mapId, 460);
  assert.match(floor.svgUrl, /^https:\/\/d68g328n4ug0e\.cloudfront\.net\/maps\/863\/460\/.+\.svg$/);
  const byType = {};
  for (const h of floor.hotspots) byType[h.type] = (byType[h.type] ?? 0) + 1;
  assert.deepEqual(byType, { 4: 19, 5: 14 });
  const stack = floor.hotspots.find((h) => h.shape === 'e-col4b-04-shannon');
  assert.deepEqual(stack, {
    shape: 'e-col4b-04-shannon',
    type: 5,
    id: 15816,
    name: 'Fourth Floor East Center',
  });
  const building = parseMapFragment(read('map-462.html'));
  assert.deepEqual(
    building.hotspots.map((h) => [h.shape, h.type, h.id]),
    [
      ['main_4', 1, 460],
      ['main_5', 1, 461],
    ],
  );
});

test('a change in LibCal’s markup fails loudly, not with an empty map', () => {
  assert.throws(() => parseMapFragment('<div>nothing</div>'), /no #s-lc-map-svg image/);
  assert.throws(
    () => parseMapFragment('<img id="s-lc-map-svg" src="x.svg"><script>var a = {};</script>'),
    /no associationsByShapeId/,
  );
  assert.throws(
    () =>
      parseMapFragment(
        '<img id="s-lc-map-svg" src="x.svg"><script>x = { associationsByShapeId: {"a":{"id":1}} }</script>',
      ),
    /hotspot a has no type or id/,
  );
});

test('the script value is read with a string-aware scan, never evaluated', () => {
  const html = `associationsByShapeId: {"a}":{"type":2,"id":1,"name":"x \\" } y"}}, shapeIdsInTabOrder: ["a}"],`;
  assert.deepEqual(readScriptValue(html, 'associationsByShapeId'), {
    'a}': { type: 2, id: 1, name: 'x " } y' },
  });
  assert.deepEqual(readScriptValue(html, 'shapeIdsInTabOrder'), ['a}']);
  assert.equal(readScriptValue(html, 'missing'), undefined);
  assert.throws(() => readScriptValue('k: alert(1)', 'k'), /object or array expected/);
});

test('an info box gives a plain-text description and its first web link', () => {
  const h = parseHover(read('hover-460-printer_4.json'));
  assert.equal(h.title, 'printer_4');
  assert.match(h.description, /^Printers and copiers are available/);
  assert.doesNotMatch(h.description, /</);
  assert.equal(h.href, 'https://www.library.virginia.edu/services/printing-photocopying');
  assert.deepEqual(parseHover('{"html":""}'), { title: '', description: '', href: '' });
  const js = parseHover({
    html: '<h2 class="modal-title">t</h2><div class="modal-body"><a href="javascript:alert(1)">x</a> text<div class="s-lc-map-directions-details"></div>',
  });
  assert.equal(js.href, '');
});

// ---------------------------------------------------------------------------------------------
// The converter and its joins

test('floors are ordered and labelled from their names (then their shape ids)', () => {
  assert.deepEqual(floorLevel('Fourth floor - Shannon', 'main_4'), { level: 4, shortLabel: '4' });
  assert.deepEqual(floorLevel('Lower Level - Music', 'music_2'), { level: 0, shortLabel: 'L' });
  assert.deepEqual(floorLevel('Intermediate Floor - Brown', 'brown_i'), {
    level: 0.5,
    shortLabel: 'I',
  });
  assert.deepEqual(floorLevel('Mezzanine', 'fal_m'), { level: 1.5, shortLabel: 'M' });
  assert.deepEqual(floorLevel('Georges Student Center', 'clemons_2'), {
    level: 2,
    shortLabel: '2',
  });
  assert.deepEqual(floorLevel('Harrison/Small street level', 'hs_1'), {
    level: 1,
    shortLabel: 'S',
  });
});

test('"other" hotspots get a kind and label from their shape id', () => {
  assert.deepEqual(describeOther('printer_4'), {
    kind: 'resource',
    label: 'Printers and copiers',
    accent: undefined,
  });
  assert.equal(describeOther('ss_418b_4').label, 'Study space 418B');
  assert.equal(describeOther('ss1_4').label, 'Study space 1');
  assert.equal(describeOther('ss_a_5').label, 'Study space A');
  assert.equal(describeOther('ss_math_2').label, 'Study space (math)');
  assert.deepEqual(describeOther('info_g'), {
    kind: 'service',
    label: 'Service and information desk',
    accent: 'desk',
  });
  assert.equal(describeOther('rs_407-classroom_4').label, 'Classroom 407');
  assert.equal(describeOther('rs2_x5F_carrels_x5F_2').label, 'Carrels 2');
  // Inkscape's own ids say nothing: the description decides.
  assert.equal(
    describeOther('rect85', 'This room contains study carrels for independent work').label,
    'Carrels',
  );
  assert.equal(
    describeOther('ellipse117', 'Printers and copiers are available').label,
    'Printers and copiers',
  );
  assert.equal(describeOther('xyz_1').kind, 'amenity');
});

test('the converter joins floors, spaces and stacks, and lists everything that did not join', () => {
  const { libraries, index, unmatched } = convert(fixtureRaw());
  assert.deepEqual(
    libraries.map((l) => l.slug),
    ['shannon', 'music'],
  );
  const shannon = libraries[0];
  for (const lib of libraries) assert.deepEqual(validateLibrary(lib), [], lib.slug);
  assert.deepEqual(validateIndex({ libraries: index, unmatched }, libraries), []);
  assert.deepEqual(shannon.libcal, {
    mapId: 462,
    mapUrl: 'https://cal.lib.virginia.edu/map/c443404cd2be',
    locationId: 1076,
  });
  assert.deepEqual(
    shannon.floors.map((f) => [f.id, f.label, f.level, f.libcal.zoneIds]),
    [
      ['fourth-floor', 'Fourth floor - Shannon', 4, [9917, 13199]],
      ['fifth-floor', 'Fifth floor - Shannon', 5, [9918, 13200]],
    ],
  );
  const fourth = shannon.floors[0];
  // Stack ↔ holdings hotspot by name within the floor; the second zone's copy is a duplicate.
  const east = fourth.locations.find((l) => l.name === 'Fourth Floor East Center');
  assert.deepEqual(east.callNumbers, [
    {
      from: 'PR6071 .N8 Q35 2011',
      to: 'PR9199.3 .C6883 B57 1993',
      scheme: 'LC',
      collection: 'Stacks',
    },
  ]);
  assert.deepEqual(east.libcal, {
    type: 'holdings',
    id: 15816,
    shape: 'e-col4b-04-shannon',
    name: 'Fourth Floor East Center',
    stackIds: ['fa273b463bb4'],
  });
  assert.equal(east.kind, 'stacks');
  // Two stacks named alike (case aside) with different collections join one hotspot.
  const uva = fourth.locations.find((l) => /^UVA, Local/.test(l.name));
  assert.deepEqual(
    uva.callNumbers.map((r) => r.collection),
    ['UVA, Local, and Virginia History Reference', 'UVA Reference'],
  );
  // "Other" hotspots: labels from shape ids, descriptions and links from the info boxes.
  const printer = fourth.locations.find((l) => l.libcal.shape === 'printer_4');
  assert.equal(printer.name, 'Printers and copiers');
  assert.equal(printer.kind, 'resource');
  assert.match(printer.description, /^Printers and copiers/);
  assert.match(printer.href, /^https:\/\/www\.library\.virginia\.edu\//);
  // A generic name made from a shape id gives way to the reviewed label table (issue #94).
  assert.equal(
    fourth.locations.find((l) => l.libcal.shape === 'rect85').name,
    'Study carrels (northwest)',
  );
  assert.equal(
    convert(fixtureRaw(), { labels: {} }).libraries[0].floors[0].locations.find(
      (l) => l.libcal.shape === 'rect85',
    ).name,
    'Carrels',
  );

  const why = (id) => shannon.unmatched.filter((u) => u.id === id).map((u) => u.reason);
  // A hotspot LibCal lists that the drawing does not have.
  assert.deepEqual(why(201815), ['no shape "ss_centerb_4" in the floor drawing']);
  // Stacks with no hotspot of their name, still with their floor and ranges.
  const newBooks = shannon.unmatched.find((u) => u.id === '0972131fbc44');
  assert.equal(newBooks.reason, 'no holdings hotspot of that name on the floor map');
  assert.equal(newBooks.floorId, 'fourth-floor');
  assert.deepEqual(newBooks.callNumbers, [
    { from: 'A', to: 'Z', scheme: 'LC', collection: 'New Books' },
  ]);
  assert.match(why('2a2462d6143e')[0], /^duplicate of stack fa273b463bb4/);
  // The 5th floor's map has no holdings hotspots: all its stacks are listed, none dropped.
  const fifth = shannon.unmatched.filter((u) => u.kind === 'stack' && u.floorId === 'fifth-floor');
  assert.equal(fifth.length, 20);
  // Zones and stacks of floors this (trimmed) building map does not link.
  assert.ok(shannon.unmatched.some((u) => u.kind === 'zone' && u.id === 9914));
  assert.ok(
    shannon.unmatched.some(
      (u) => u.kind === 'stack' && u.id === 'b7ab3cf0dd1b' && /has no floor map/.test(u.reason),
    ) ||
      shannon.unmatched.some(
        (u) => u.kind === 'stack' && /First floor - Shannon\) has no floor map/.test(u.reason),
      ),
  );
  // An API location with no map belongs to no library.
  assert.deepEqual(
    unmatched.filter((u) => u.kind === 'location').map((u) => [u.id, u.name]),
    [[24295, 'Open Map Spot']],
  );
  assert.equal(unmatched.filter((u) => u.kind === 'stack').length, 4);

  // Music: a space joined to the Spaces API by its id; a public space on no map is listed.
  const music = libraries[1];
  const l013 = music.floors.flatMap((f) => f.locations).find((l) => l.libcal.type === 'space');
  assert.equal(l013.name, 'L013 - Music Library Semi-Private Study Space');
  assert.equal(l013.href, `https://cal.lib.virginia.edu/space/${l013.libcal.id}`);
  assert.equal(l013.libcal.location, 'Music Library');
  assert.equal(l013.reservable, true);
  assert.ok(
    music.unmatched.some(
      (u) => u.kind === 'space' && /L016/.test(u.name) && /not on any map/.test(u.reason),
    ),
  );
  assert.deepEqual(
    music.floors.map((f) => [f.id, f.shortLabel, f.level]),
    [
      ['lower-level', 'L', 0],
      ['first-floor', '1', 1],
    ],
  );
  const report = summarize({ libraries, unmatched }).join('\n');
  assert.match(
    report,
    /^shannon: 2 floors; .*joined: 0 spaces \(Spaces API\), 14 stacks \(LibMaps API\)/m,
  );
  assert.match(report, /\(no library\) location 24295 "Open Map Spot"/);
});

test('a hotspot on the building map stays unmatched unless a floor has it too', () => {
  const raw = fixtureRaw();
  raw.maps[444].fragment = raw.maps[444].fragment.replace(
    'associationsByShapeId: {',
    'associationsByShapeId: {"polygon9":{"type":2,"id":999999,"name":"Overview room"},',
  );
  const music = convert(raw).libraries.find((l) => l.slug === 'music');
  assert.deepEqual(
    music.unmatched.filter((u) => u.id === 999999).map((u) => u.reason),
    ['on the building map only (no floor map has it)'],
  );
});

// ---------------------------------------------------------------------------------------------
// SVG cleaning and geometry

const NASTY = `<?xml version="1.0"?>
<!DOCTYPE svg [<!ENTITY xxe SYSTEM "file:///etc/passwd">]>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" viewBox="100 50 400 300" onload="alert(1)">
  <style><![CDATA[ .st0{fill:#64A5CE;stroke:url(https://evil.example/x.svg#a)} .hide{display:none} #room{fill:red} ]]></style>
  <script>alert(2)</script>
  <metadata><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">&xxe;</rdf:RDF></metadata>
  <inkscape:perspective id="p"/>
  <defs><linearGradient id="grad"><stop offset="0" stop-color="#fff"/></linearGradient><linearGradient id="unused"/></defs>
  <g id="walls" transform="translate(10,0)" style="fill:url(#grad);behavior:url(x.htc)">
    <rect class="st0" x="110" y="60" width="50" height="40" onclick="alert(3)" style="stroke-width:2;background:url(https://evil.example/)"/>
    <path d="M100 50h20v20z" fill="url(data:image/svg+xml,evil)"/>
    <image href="https://evil.example/i.png" width="10" height="10"/>
    <image xlink:href="data:image/png;base64,AAAA" width="10" height="10"/>
    <use xlink:href="https://evil.example/s.svg#x"/>
    <use href="#room"/>
    <foreignObject width="10" height="10"><div xmlns="http://www.w3.org/1999/xhtml">x</div></foreignObject>
    <a href="javascript:alert(4)"><circle cx="300" cy="200" r="5"/></a>
    <g class="hide"><rect x="0" y="0" width="1" height="1"/></g>
    <text x="120" y="80" font-family="'Libre Franklin', sans-serif">Room &amp; &lt;b&gt;</text>
  </g>
  <rect id="room" x="200" y="100" width="40" height="20" fill="none"/>
  <circle id="spot" cx="0" cy="0" r="10" transform="rotate(-45) translate(300 200)"/>
</svg>`;

test('short floor names for sentences: generated, overridden in labels.json, checked (issue #99)', () => {
  const words = (name) => new Set([...name.toLowerCase().split(/[^a-z]+/), 'library', 'and']);
  const cases = [
    ['Fourth floor - Shannon', 'Shannon Library', 'Fourth floor'],
    ['First Floor - Fine Arts', 'Fine Arts Library', 'First floor'],
    ['Fourth Floor - Main Level - Clemons', 'Clemons Library', 'Fourth floor (main level)'],
    ['Third Floor - RMC', 'Clemons Library', 'Third floor (RMC)'],
    ['Harrison/Small lower level', 'Harrison/Small', 'Lower level'],
    ['Ground Floor - Brown', 'Brown Science & Engineering Library (Clark Hall)', 'Ground floor'],
    ['Mezzanine', 'Fine Arts Library', 'Mezzanine'],
    ['Shannon', 'Shannon Library', 'Shannon'],
  ];
  for (const [label, library, want] of cases)
    assert.equal(floorShortName(label, words(library)), want, label);

  // Every floor has one, in the directory and in the index; an override wins.
  const plain = convert(fixtureRaw(), { labels: {} });
  const shannon = plain.libraries.find((l) => l.slug === 'shannon');
  assert.deepEqual(
    shannon.floors.map((f) => f.shortName),
    shannon.floors.map((f) => f.label.replace(/ - Shannon$/, '')),
  );
  const entry = plain.index.find((l) => l.slug === 'shannon');
  assert.deepEqual(
    entry.floors.map((f) => f.shortName),
    shannon.floors.map((f) => f.shortName),
  );
  assert.deepEqual(plain.problems, []);
  const fourth = shannon.floors.find((f) => f.id === 'fourth-floor');
  const over = convert(fixtureRaw(), {
    labels: {
      $libraries: { shannon: { shortNames: { 'fourth-floor': 'Fourth floor (stacks)' } } },
    },
  });
  const fourthOver = over.libraries
    .find((l) => l.slug === 'shannon')
    .floors.find((f) => f.id === fourth.id);
  assert.equal(fourthOver.shortName, 'Fourth floor (stacks)');
  assert.deepEqual(over.problems, []);
  assert.deepEqual(over.names.unusedLabels, []);
  // An override for a floor LibCal no longer has fails the sync.
  const stale = convert(fixtureRaw(), {
    labels: { $libraries: { shannon: { shortNames: { 'sixth-floor': 'Sixth floor' } } } },
  });
  assert.match(stale.problems.join('\n'), /shannon.+"sixth-floor".+labels\.json/);
  const empty = convert(fixtureRaw(), {
    labels: { $libraries: { shannon: { shortNames: { 'fourth-floor': ' ' } } } },
  });
  assert.match(empty.problems.join('\n'), /"fourth-floor"\] is empty/);
  // The index and the directory never disagree; a short name is text.
  const lib = structuredClone(shannon);
  lib.floors[0].shortName = '';
  assert.ok(validateLibrary(lib).some((p) => /shortName/.test(p)));
  const index = structuredClone({ libraries: plain.index, unmatched: plain.unmatched });
  index.libraries.find((l) => l.slug === 'shannon').floors[0].shortName = 'Elsewhere';
  assert.ok(
    validateIndex(index, plain.libraries).some((p) => /shortName/.test(p)),
    'index shortName checked',
  );
  // The committed data: every floor of every library has one, the same in the index.
  const committedIndex = JSON.parse(readFileSync(join(DATA, 'index.json'), 'utf8'));
  for (const e of committedIndex.libraries)
    for (const f of e.floors)
      assert.ok(f.shortName && !/ - /.test(f.shortName), `${e.slug} ${f.id}`);
});

test('askAt: the desk named per library in labels.json, checked by the sync (issue #98)', () => {
  const plain = convert(fixtureRaw(), { labels: {} });
  const shannon = plain.libraries.find((l) => l.slug === 'shannon');
  assert.equal(shannon.askAt, undefined);
  const desk = shannon.floors.flatMap((f) => f.locations).find((l) => l.kind === 'service');
  const set = convert(fixtureRaw(), { labels: { $libraries: { shannon: { askAt: desk.id } } } });
  const lib = set.libraries.find((l) => l.slug === 'shannon');
  assert.equal(lib.askAt, desk.id);
  assert.deepEqual(validateLibrary(lib), []);
  // Shipped in the directory, after the building's name.
  assert.deepEqual(Object.keys(splitLibrary(lib).directory).slice(0, 3), [
    'slug',
    'building',
    'askAt',
  ]);
  // A desk that is gone fails the sync (and --check), saying what to fix.
  const gone = convert(fixtureRaw(), {
    labels: { $libraries: { shannon: { askAt: 'hotspot-1' } } },
  });
  const problems = validateLibrary(gone.libraries.find((l) => l.slug === 'shannon'));
  assert.equal(problems.length, 1);
  assert.match(problems[0], /askAt "hotspot-1" is no service desk of shannon.+labels\.json/);
  // A location that is not a desk is refused too.
  const room = shannon.floors.flatMap((f) => f.locations).find((l) => l.kind !== 'service');
  const notDesk = convert(fixtureRaw(), {
    labels: { $libraries: { shannon: { askAt: room.id } } },
  });
  assert.equal(validateLibrary(notDesk.libraries.find((l) => l.slug === 'shannon')).length, 1);
  // The committed data: every library with a service desk names one, and it is a desk.
  for (const lib of committed) {
    const desks = lib.floors.flatMap((f) => f.locations).filter((l) => l.kind === 'service');
    if (!desks.length) continue;
    assert.ok(
      desks.some((d) => d.id === lib.askAt),
      `${lib.slug}: askAt ${lib.askAt}`,
    );
  }
});

test('the data report: checklist, sample call numbers, known and new gaps (issue #94)', async () => {
  const result = convert(fixtureRaw(), {
    labels: { music: { 'lower-level': { ss1_L: 'Study carrels', gone_L: 'Nothing here' } } },
  });
  // Where each "other" hotspot's name came from, and labels that matched nothing.
  const ss1 = result.names.hotspots.find((h) => h.shape === 'ss1_L');
  assert.equal(ss1.from, 'label');
  assert.equal(result.names.hotspots.find((h) => h.shape === 'printer_4').from, 'kind');
  assert.equal(result.names.hotspots.find((h) => h.shape === 'ss_a_4').from, 'shape');
  assert.deepEqual(result.names.unusedLabels, [
    { slug: 'music', floorId: 'lower-level', shape: 'gone_L' },
  ]);
  const md = await dataReport(result);
  assert.match(md, /\*\*Who maintains the LibMaps data:\*\* To be named/);
  assert.match(md, /## Shannon Library \(`shannon`\)/);
  assert.match(md, /\| Stacks mapped \| No: \d+ holdings hotspots/);
  assert.match(md, /\| Real names \| No: /);
  assert.match(md, /- `ss_a_4` \(fourth-floor\): shown as “Study space A”/);
  assert.match(md, /- music lower-level `gone_L`/);
  // The MCP team's call numbers, with what a page would say.
  assert.match(
    md,
    /\| `PR6029.R8 N63 1982` \| found: Fourth floor - Shannon, Fourth Floor East Central North \|/,
  );
  assert.match(md, /\| `PS3545.I345` \| not mapped: Fifth floor - Shannon/);
  assert.match(md, /\| `F230 .J5` \| not found on these plans \|/);
  // Each item not joined is linked to its known gap, or marked new.
  assert.match(md, /stack 0972131fbc44 “New Books” .*\[shannon-fourth-floor-collections\]/);
  assert.match(md, /\| zone 9914 “First floor - Shannon” \| .* \| \*\*new\*\* \|/);
  assert.match(md, /\*\*New gaps:\*\* .*shannon zone 9914/);
  for (const g of KNOWN.gaps)
    assert.match(md, new RegExp(`### ${g.id}\\n\\n.+\\n\\n\\*\\*Fix in LibCal:\\*\\* `));
  assert.equal(
    knownGap({ kind: 'stack', reason: 'duplicate of stack x', id: 'y' }, 'clemons'),
    undefined,
  );
});

test('the drawing is cleaned: scripts, handlers, external refs, foreign objects removed', () => {
  const { svg, width, height, removed } = sanitizeSvg(NASTY, {
    keepIds: new Set(['room', 'spot']),
  });
  assert.equal(width, 400);
  assert.equal(height, 300);
  assert.ok(
    svg.startsWith("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 300'>"),
    svg.slice(0, 80),
  );
  for (const bad of [
    /<script/i,
    /alert/,
    /\son\w+=/i,
    /evil\.example/,
    /javascript:/i,
    /data:/,
    /<image/,
    /<foreignObject/i,
    /<a[\s>]/,
    /<style/,
    /style=/,
    /<metadata/,
    /inkscape/i,
    /passwd|xxe/,
    /behavior/,
    /background/,
    /xlink:/,
  ])
    assert.doesNotMatch(svg, bad, `${bad} in ${svg}`);
  // Kept: shapes (the link's circle unwrapped), text, class rules as attributes, local refs;
  // attributes in single quotes; a stroke width without a stroke dropped; colours lower case.
  // (A lone plain shape is written as a path when that is shorter.)
  assert.match(svg, /<path d='M110 60h50v40h-50z' fill='#64a5ce'\/>/);
  assert.match(svg, /<g transform='translate\(10,0\)' fill='url\(#grad\)'>/);
  assert.match(svg, /<circle cx='300' cy='200' r='5'\/>/);
  assert.match(svg, /<path d='M100 50h20v20z'\/>/);
  assert.match(
    svg,
    /<text x='120' y='80' font-family='&apos;Libre Franklin&apos;, sans-serif'>Room &amp; &lt;b&gt;<\/text>/,
  );
  assert.match(svg, /<linearGradient id='grad'>/);
  assert.doesNotMatch(svg, /id='unused'|id='walls'|id='p'/);
  assert.doesNotMatch(svg, /<use/);
  assert.match(svg, /<rect id='room' x='200' y='100' width='40' height='20' fill='red'\/>/);
  // The viewBox origin moves to 0,0 (the component's floor coordinates).
  assert.match(svg, /^<svg[^>]*><g transform='translate\(-100 -50\)'>/);
  assert.ok(
    removed['<script>'] && removed['<image>'] === 2 && removed['event handler attribute'] >= 2,
  );
  assert.ok(removed['hidden (display:none)'] >= 1);
});

test('no id but the hotspots and definitions, strict url() values, only XML characters', () => {
  const { svg } = sanitizeSvg(
    `<svg viewBox="0 0 10 10"><defs><linearGradient id="g"/><linearGradient id="config"/></defs>
      <g id="config"><rect id="r" width="1" height="1" fill="url(#g) src('http://e/x')"/></g>
      <rect id="spot" width="2" height="2" fill="url(#g) none"/><text>a&#1;b&#xD800;c\u0002d</text></svg>`,
    { keepIds: new Set(['spot']) },
  );
  // A group sharing a definition's id keeps no id (no DOM clobbering, nothing for a <use>).
  assert.doesNotMatch(svg, /<g id=|id='r'|id='config'/);
  assert.match(svg, /<rect id='spot' width='2' height='2' fill='url\(#g\) none'\/>/);
  assert.doesNotMatch(svg, /src\(|http:\/\/e/);
  assert.match(svg, /<text>abcd<\/text>/);
  assert.equal(new RegExp('[\\u0000-\\u0008\\ud800-\\udfff]').test(svg), false);
  assert.throws(
    () => sanitizeSvg(`<svg viewBox="0 0 1 1"><style>${'a'.repeat(300 * 1024)}</style></svg>`),
    /<style> too large/,
  );
});

test('the drawing is slimmed: inherited values, shared values grouped, units by size', () => {
  const { svg } = sanitizeSvg(
    `<svg viewBox="0 0 2000 1000">
      <g fill="#2B2B2A" stroke="#000000" stroke-width="2">
        <rect x="10.26" y="20.24" width="300.5" height="99.52" fill="#2b2b2a" stroke-miterlimit="10"/>
        <line x1="5.4" y1="5.6" x2="905.4" y2="5.6" stroke="#000"/>
      </g>
      <rect x="0" y="0" width="100" height="50" fill="#64A5CE" stroke="none" stroke-width="3" opacity="1"/>
      <rect x="0" y="60" width="100" height="50" fill="#64a5ce" stroke-width="0px"/>
      <path d="M100.26 100.24c1.33 2.26 2.3 4.4 5.21 6.1z" fill="black"/>
      <path d="M500.26 500.24c100.33 200.26 200.3 4.4 500.21 6.1z"/>
      <rect id="spot" x="10.26" y="20.24" width="30.5" height="9.52"/>
      <g transform="scale(2)"><rect x="1.26" y="1.24" width="300" height="300"/></g>
      <polygon points="100.26 300 900.26 300 900.26 300.84 100.26 300.84" fill="#123456"/>
    </svg>`,
    { keepIds: new Set(['spot']) },
  );
  // A value an element inherits (or the drawing's defaults: fill #000, stroke none) is not
  // repeated; stroke details without a stroke go; colours are short and lower case. (Plain
  // shapes are written as paths when that is shorter.)
  assert.match(
    svg,
    /<g fill='#2b2b2a' stroke='#000' stroke-width='2'><path d='M10 20h301v100H10z' stroke-miterlimit='10'\/><path d='M5 6h900'\/><\/g>/,
  );
  // Neighbours with the same values share them; `opacity="1"` and stroke-width without a
  // stroke say nothing; apart, they are one path, which takes its group's values.
  assert.match(svg, /<path d='M0 0h100v50H0zm0 60h100v50H0z' fill='#64a5ce'\/>/);
  // Small curves (lettering) to half units, large ones to whole units, hotspots and scaled
  // shapes to a tenth.
  // (Each command relative or absolute, whichever is shorter.)
  assert.match(svg, /<path d='M100.5 100c1 2.5 2 4.5 5 6.5zM500 500c101 201 201 5 500 6z'\/>/);
  assert.match(svg, /<rect id='spot' x='10.3' y='20.2' width='30.5' height='9.5'\/>/);
  assert.match(svg, /<g transform='scale\(2\)'><path d='M1.3 1.2h300v300H1.3z'\/><\/g>/);
  // A sliver (under 2 units thick) keeps a tenth: it never collapses to a line.
  assert.match(svg, /<path d='M100.3 300h800v.8h-800z' fill='#123456'\/>/);
  // Slimming again changes nothing.
  assert.equal(sanitizeSvg(svg, { keepIds: new Set(['spot']) }).svg, svg);
});

test('the drawing is joined losslessly: shapes that cannot touch, overlapping rects, covered rects (issue #96)', () => {
  const slim = (body, keepIds = new Set()) =>
    sanitizeSvg(`<svg viewBox="0 0 2000 1000">${body}</svg>`, { keepIds }).svg.replace(
      /^<svg[^>]*>|<\/svg>$/g,
      '',
    );
  // Fill only, apart: one path. Overlapping (a fill rule or paint order could differ): apart.
  assert.equal(
    slim('<path d="M0 0h10v10z"/><path d="M20 0h10v10z"/><path d="M25 5h10v10z"/>'),
    "<path d='M0 0h10v10zm20 0h10v10z'/><path d='M25 5h10v10z'/>",
  );
  // Rects in one opaque colour are wound alike: overlapping, still one path; a rect inside
  // another of the run paints nothing new and goes.
  assert.equal(
    slim(
      '<rect width="100" height="20" fill="#ddd"/><rect y="10" width="100" height="20" fill="#ddd"/><rect x="10" y="2" width="50" height="6" fill="#ddd"/>',
    ),
    "<path d='M0 0h100v20H0zm0 10h100v20H0z' fill='#ddd'/>",
  );
  // Translucent or with group opacity: overlapping rects stay apart.
  assert.equal(
    slim(
      '<g fill-opacity=".5"><rect width="100" height="20"/><rect y="10" width="100" height="20"/></g>',
    ),
    "<g fill-opacity='.5'><path d='M0 0h100v20H0z'/><path d='M0 10h100v20H0z'/></g>",
  );
  // A colour with its own alpha is not opaque: overlapping rects stay apart.
  assert.equal(
    slim(
      '<g fill="rgba(0,0,0,.5)"><rect width="100" height="20"/><rect y="10" width="100" height="20"/></g>',
    ),
    "<g fill='rgba(0,0,0,.5)'><path d='M0 0h100v20H0z'/><path d='M0 10h100v20H0z'/></g>",
  );
  // Opaque strokes with no fill may cross: one path.
  assert.equal(
    slim(
      '<g fill="none" stroke="#000"><line x1="0" y1="0" x2="100" y2="100"/><line x1="0" y1="100" x2="100" y2="0"/></g>',
    ),
    "<path d='M0 0l100 100M0 100L100 0' fill='none' stroke='#000'/>",
  );
  // Stroked and filled: apart unless the strokes cannot meet.
  assert.equal(
    slim(
      '<g stroke="#000" stroke-width="4"><rect width="10" height="10"/><rect x="14" width="10" height="10"/><rect x="100" width="10" height="10"/></g>',
    ),
    "<g stroke='#000' stroke-width='4'><path d='M0 0h10v10H0z'/><path d='M14 0h10v10H14zm86 0h10v10h-10z'/></g>",
  );
  // Never joined: hotspots (ids), a shape's own transform, a gradient fill.
  const kept = slim(
    '<defs><linearGradient id="g"><stop offset="0" stop-color="#fff"/></linearGradient></defs><rect id="a" width="10" height="10"/><rect x="20" width="10" height="10"/><rect x="40" width="10" height="10" transform="rotate(5)"/><rect x="60" width="10" height="10" fill="url(#g)"/><rect x="80" width="10" height="10" fill="url(#g)"/>',
    new Set(['a']),
  );
  assert.match(kept, /<rect id='a' width='10' height='10'\/>/);
  assert.match(kept, /<rect x='40' width='10' height='10' transform='rotate\(5\)'\/>/);
  assert.match(kept, /<g fill='url\(#g\)'><rect x='60' width='10' height='10'\/><rect x='80' /);
  // A repeated command needs no letter when its numbers start with a sign; a curve whose
  // control points lie on its chord is that line.
  assert.equal(
    formatPathShort(parsePath('M0 0c1 2 2 2 3 3c-1 2-2 2-3 3c4 5 5 5 6 6')),
    'M0 0c1 2 2 2 3 3-1 2-2 2-3 3c4 5 5 5 6 6',
  );
  assert.equal(formatPathShort(parsePath('M0 0C0 0 5 0 10 0c2 2 3 3 5 5')), 'M0 0h10l5 5');
  // Overshooting control points are a curve that doubles back: kept.
  assert.equal(formatPathShort(parsePath('M0 0C15 0 5 0 10 0')), 'M0 0c15 0 5 0 10 0');
});

test('malformed XML is refused', () => {
  assert.throws(() => parseXml('<svg><g></svg>'), /mismatched/);
  assert.throws(() => parseXml('<svg><g>'), /unclosed/);
  assert.throws(() => parseXml('<svg x=1/>'), /bad attribute/);
});

test('hotspot geometry is in floor coordinates, with one footprint', () => {
  const doc = parseXml(NASTY);
  // A rect: its box, moved by the viewBox origin (100, 50).
  assert.deepEqual(hotspotGeometry(doc, 'room'), {
    x: 120,
    y: 60,
    bounds: [100, 50, 40, 20],
    box: [100, 50, 40, 20],
  });
  // A transformed circle: its bounds.
  const spot = hotspotGeometry(doc, 'spot');
  assert.ok(spot.box && !spot.polygon && !spot.d);
  const r = Math.SQRT1_2;
  assert.ok(Math.abs(spot.x - (r * 300 + r * 200 - 100)) < 0.5, JSON.stringify(spot));
  assert.ok(Math.abs(spot.y - (-r * 300 + r * 200 - 50)) < 0.5, JSON.stringify(spot));
  assert.equal(hotspotGeometry(doc, 'nothing'), null);
  // A rotated rect is a polygon; a straight path is a polygon; a curved one keeps its d.
  const g = (inner) => parseXml(`<svg viewBox="0 0 100 100">${inner}</svg>`);
  const rot = hotspotGeometry(
    g('<rect id="a" x="0" y="0" width="10" height="10" transform="rotate(45)"/>'),
    'a',
  );
  assert.deepEqual(rot.polygon, [
    [0, 0],
    [7.07, 7.07],
    [0, 14.14],
    [-7.07, 7.07],
  ]);
  // Turned a quarter, a rect is still a box.
  assert.ok(
    hotspotGeometry(g('<rect id="q" width="10" height="5" transform="rotate(90)"/>'), 'q').box,
  );
  assert.deepEqual(
    hotspotGeometry(g('<g transform="translate(5 5)"><path id="p" d="m0 0h10v10z"/></g>'), 'p')
      .polygon,
    [
      [5, 5],
      [15, 5],
      [15, 15],
    ],
  );
  assert.equal(
    hotspotGeometry(g('<path id="c" d="M10 10C20 0 30 0 40 10Z"/>'), 'c').d,
    'M10 10C20 0 30 0 40 10Z',
  );
  // A real LibCal drawing: Shannon's 4th floor stacks are boxes inside the 2000-wide viewBox.
  const shannon = parseXml(read('map-460.svg'));
  const stack = hotspotGeometry(shannon, 'e-col4b-04-shannon');
  assert.ok(stack.bounds[0] > 0 && stack.bounds[0] + stack.bounds[2] < 2000, JSON.stringify(stack));
});

test('paths: compact arc flags read, short output draws the same points', () => {
  const cmds = parsePath('M10,10 a5 5 0 01 10 0 l-2.5.5 H 3 v-.25 Z');
  assert.deepEqual(
    cmds.map((c) => c.cmd),
    ['M', 'A', 'L', 'L', 'L', 'Z'],
  );
  assert.deepEqual(cmds[1].arc.large, 0);
  assert.deepEqual(cmds[1].arc.sweep, 1);
  assert.deepEqual(cmds[1].pts[0], [20, 10]);
  const again = parsePath(formatPathShort(cmds));
  assert.deepEqual(
    again.map((c) => c.pts.map((p) => p.map((v) => Math.round(v * 10) / 10))),
    cmds.map((c) => c.pts.map((p) => p.map((v) => Math.round(v * 10) / 10))),
  );
  assert.throws(() => parsePath('M0 0 L x'), /bad path character/);
});

// ---------------------------------------------------------------------------------------------
// The CLI, --check and secrets

test('the sync writes deterministic data, and --check says when LibCal changed', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'libmaps-'));
  const rawFile = join(dir, 'raw.json');
  writeFileSync(rawFile, JSON.stringify(fixtureRaw()));
  const out = join(dir, 'out');
  assert.equal(await main(['--raw', rawFile, '--out', out, '--quiet']), 0);
  const files = readdirSync(out).sort();
  assert.deepEqual(files, [
    'floorplans',
    'floorplans-data.md',
    'index.json',
    'music',
    'music.json',
    'shannon',
    'shannon.json',
    'shapes.ts',
  ]);
  // The shapes the element lays out while a library loads: these two libraries only.
  const shapes = readFileSync(join(out, 'shapes.ts'), 'utf8');
  assert.match(shapes, /^\/\/ Generated by scripts\/libmaps-sync\.mjs/);
  assert.match(shapes, /^  "music": \["/m);
  assert.match(shapes, /^  "shannon": \["/m);
  // A directory per library, a drawing and its module per floor.
  assert.deepEqual(readdirSync(join(out, 'shannon')).sort(), [
    'fifth-floor.json',
    'fourth-floor.json',
  ]);
  assert.deepEqual(readdirSync(join(out, 'floorplans/shannon')).sort(), [
    'directory.ts',
    'fifth-floor.ts',
    'fourth-floor.ts',
  ]);
  // The all-in-one entry joins the directory and every floor.
  const allInOne = readFileSync(join(out, 'floorplans/shannon.ts'), 'utf8');
  assert.match(allInOne, /import directory from '.\/shannon\/directory.js';/);
  assert.match(allInOne, /import floor0 from '.\/shannon\/fourth-floor.js';/);
  assert.match(allInOne, /import floor1 from '.\/shannon\/fifth-floor.js';/);
  const directory = JSON.parse(readFileSync(join(out, 'shannon.json'), 'utf8'));
  assert.ok(directory.floors.every((f) => f.svg === undefined));
  const drawing = JSON.parse(readFileSync(join(out, 'shannon/fourth-floor.json'), 'utf8'));
  assert.deepEqual(Object.keys(drawing), ['slug', 'floor', 'svg']);
  assert.match(drawing.svg, /^<svg xmlns='http:\/\/www.w3.org\/2000\/svg'/);
  assert.match(
    readFileSync(join(out, 'floorplans/shannon/fourth-floor.ts'), 'utf8'),
    /import data from '..\/..\/data\/libmaps\/shannon\/fourth-floor.json' with \{ type: 'json' \};/,
  );
  assert.match(readFileSync(join(out, 'floorplans-data.md'), 'utf8'), /\| Shannon Library/);
  const first = readFileSync(join(out, 'shannon.json'), 'utf8');
  assert.equal(await main(['--raw', rawFile, '--out', out, '--quiet', '--check']), 0);
  // A floor LibCal no longer has: --check says so, a sync removes its files.
  writeFileSync(
    join(out, 'shannon/gone.json'),
    JSON.stringify({ slug: 'shannon', floor: 'gone', svg: '<svg/>' }),
  );
  // A file the sync did not write is never removed.
  writeFileSync(join(out, 'shannon/notes.json'), '{}');
  const quiet = console.log;
  console.log = () => {};
  try {
    assert.equal(await main(['--raw', rawFile, '--out', out, '--quiet', '--check']), 1);
  } finally {
    console.log = quiet;
  }
  assert.equal(await main(['--raw', rawFile, '--out', out, '--quiet']), 0);
  assert.equal(existsSync(join(out, 'shannon/gone.json')), false);
  assert.equal(existsSync(join(out, 'shannon/notes.json')), true);
  // LibCal renames a stack: the check fails (exit 1) and writes nothing.
  const raw = fixtureRaw();
  raw.api.stacks[1076][0].name += ' (moved)';
  writeFileSync(rawFile, JSON.stringify(raw));
  const log = console.log;
  console.log = () => {};
  try {
    assert.equal(await main(['--raw', rawFile, '--out', out, '--quiet', '--check']), 1);
  } finally {
    console.log = log;
  }
  assert.equal(readFileSync(join(out, 'shannon.json'), 'utf8'), first);
});

test('stringify keeps points on one line and is stable', () => {
  const v = {
    b: [
      [1, 2],
      [3, 4],
    ],
    a: { x: [1, 2, 3, 4] },
    list: [{ id: 1 }],
  };
  assert.equal(
    stringify(v),
    '{\n  "b": [[1,2],[3,4]],\n  "a": {\n    "x": [1,2,3,4]\n  },\n  "list": [\n    {\n      "id": 1\n    }\n  ]\n}\n',
  );
});

test('credentials: the AWS secret, else .env.libcal; errors never carry the values', async () => {
  assert.deepEqual(
    parseEnvFile('# c\nLIBCAL_CLIENT_ID=12\nexport LIBCAL_CLIENT_SECRET="s3cr3t"\n'),
    {
      LIBCAL_CLIENT_ID: '12',
      LIBCAL_CLIENT_SECRET: 's3cr3t',
    },
  );
  const dir = mkdtempSync(join(tmpdir(), 'libmaps-env-'));
  const env = join(dir, '.env.libcal');
  writeFileSync(env, 'LIBCAL_CLIENT_ID=12\nLIBCAL_CLIENT_SECRET=s3cr3t\n');
  const path = process.env.PATH;
  process.env.PATH = dir; // no aws CLI here
  try {
    const c = await loadCredentials({ secretId: 'none/such', envFile: env });
    assert.deepEqual(c, { clientId: '12', clientSecret: 's3cr3t', source: env });
    writeFileSync(env, 'LIBCAL_CLIENT_ID=12\n');
    await assert.rejects(loadCredentials({ secretId: 'none/such', envFile: env }), (err) => {
      assert.match(err.message, /no LibCal API credentials/);
      assert.doesNotMatch(err.message, /s3cr3t|=12/);
      return true;
    });
  } finally {
    process.env.PATH = path;
  }
  const ignored = readFileSync(join(root, '.gitignore'), 'utf8');
  assert.match(ignored, /^\.env\.libcal$/m);
  assert.match(ignored, /^\.cache\/$/m);
});

test('the fetcher reads only LibCal and its CDN', async () => {
  const f = createFetcher({ cacheDir: null, offline: false });
  await assert.rejects(
    f.get('https://evil.example/x'),
    /refusing to fetch from https:\/\/evil\.example/,
  );
  const off = createFetcher({
    cacheDir: mkdtempSync(join(tmpdir(), 'libmaps-cache-')),
    offline: true,
  });
  await assert.rejects(off.get('https://cal.lib.virginia.edu/maps'), /offline and not cached/);
});

// ---------------------------------------------------------------------------------------------
// The committed data

const DATA = join(root, 'src/data/libmaps');
const directories = readdirSync(DATA)
  .filter((f) => f.endsWith('.json') && f !== 'index.json')
  .map((f) => JSON.parse(readFileSync(join(DATA, f), 'utf8')));
/** A committed drawing (`src/data/libmaps/<slug>/<floor>.json`). */
const drawingOf = (slug, floor) =>
  JSON.parse(readFileSync(join(DATA, slug, `${floor}.json`), 'utf8'));
/** Each library with its drawings put back, as the converter made it. */
const committed = directories.map((d) =>
  joinLibrary(
    d,
    d.floors.map((f) => drawingOf(d.slug, f.id)),
  ),
);

test('every committed library validates against the types, and the index matches them', () => {
  assert.ok(committed.length >= 6, `${committed.length} libraries`);
  for (const lib of committed) assert.deepEqual(validateLibrary(lib), [], lib.slug);
  const index = JSON.parse(readFileSync(join(DATA, 'index.json'), 'utf8'));
  const order = index.libraries.map((l) => l.slug);
  const libs = order.map((s) => committed.find((l) => l.slug === s));
  assert.ok(libs.every(Boolean), order.join());
  assert.deepEqual(validateIndex(index, libs), []);
  for (const lib of committed) {
    const entry = readFileSync(join(root, 'src/floorplans', lib.slug, 'directory.ts'), 'utf8');
    assert.match(entry, new RegExp(`data/libmaps/${lib.slug}\\.json' with \\{ type: 'json' \\}`));
    const allInOne = readFileSync(join(root, 'src/floorplans', `${lib.slug}.ts`), 'utf8');
    for (const f of lib.floors) assert.ok(allInOne.includes(`from './${lib.slug}/${f.id}.js'`));
    for (const f of lib.floors) {
      const floorEntry = readFileSync(join(root, 'src/floorplans', lib.slug, `${f.id}.ts`), 'utf8');
      assert.match(floorEntry, new RegExp(`data/libmaps/${lib.slug}/${f.id}\\.json'`));
    }
    // Nothing left of a floor LibCal no longer has.
    assert.deepEqual(
      readdirSync(join(DATA, lib.slug)).sort(),
      lib.floors.map((f) => `${f.id}.json`).sort(),
    );
  }
});

test('a directory and any one of its floors are under 100,000 characters as raw text (issues #93, #96)', () => {
  // As shipped (compact JSON, the .json files and inside the .js modules), counted the way a tool
  // result is: raw text, not gzip. Bytes, which are never fewer than characters.
  const shipped = (v) => Buffer.byteLength(JSON.stringify(v));
  for (const d of directories) {
    assert.ok(shipped(d) < 40 * 1024, `${d.slug}: directory ${shipped(d)} B`);
    for (const f of d.floors) {
      const bytes = shipped(drawingOf(d.slug, f.id));
      assert.ok(bytes < 64 * 1024, `${d.slug}/${f.id}: ${bytes} B`);
      assert.ok(
        shipped(d) + bytes < 100_000,
        `${d.slug} directory + ${f.id}: ${shipped(d) + bytes} B`,
      );
    }
  }
});

test('every item not joined in the committed data is a known gap, every label is in use (issue #94)', () => {
  for (const lib of committed)
    for (const u of lib.unmatched)
      assert.ok(knownGap(u, lib.slug), `${lib.slug} ${u.kind} ${u.id}: add it to known-gaps.json`);
  const index = JSON.parse(readFileSync(join(DATA, 'index.json'), 'utf8'));
  for (const u of index.unmatched) assert.ok(knownGap(u, ''), `${u.kind} ${u.id}`);
  for (const g of KNOWN.gaps) assert.ok(g.id && g.summary && g.fix, g.id);
  for (const [slug, floors] of Object.entries(LABELS)) {
    if (slug.startsWith('$')) continue;
    const lib = committed.find((l) => l.slug === slug);
    for (const [floorId, shapes] of Object.entries(floors))
      for (const [shape, name] of Object.entries(shapes)) {
        const loc = lib?.floors
          .find((f) => f.id === floorId)
          ?.locations.find((l) => l.libcal.shape === shape);
        assert.equal(loc?.name, name, `${slug} ${floorId} ${shape}`);
      }
  }
  const report = readFileSync(join(root, 'docs/floorplans-data.md'), 'utf8');
  assert.match(report, /\*\*New gaps:\*\* none/);
  for (const lib of committed) assert.match(report, new RegExp(`## .+ \\(\`${lib.slug}\`\\)`));
});

test('the committed data is the converter’s own output (stable formatting)', () => {
  for (const lib of directories)
    assert.equal(readFileSync(join(DATA, `${lib.slug}.json`), 'utf8'), stringify(lib), lib.slug);
});

test('the committed shapes (the loading layout) are the sync’s own, from the committed data', () => {
  assert.equal(readFileSync(SHAPES, 'utf8'), shapesModule(directories));
});
