// @uvalib/web-components/catalog.js (issue #74), from the built dist/catalog.js and dist-cdn/catalog.js.
// Most cases are the UVA Library MCP server team's own (uvalib/mcp-server, the item-details App's
// apps/test/render.test.mjs), ported with their helpers; the rest cover what the port changed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const catalog = await import('../dist/catalog.js');
const { availabilityStatus, extraCredits, floorplanFor, tidyTitle, uniqueAuthors } = catalog;
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

test('catalog.js is its own entry: exported with types, on the CDN, and not in the package root', async () => {
  assert.deepEqual(pkg.exports['./catalog.js'], {
    types: './dist/catalog.d.ts',
    default: './dist/catalog.js',
  });
  assert.deepEqual(Object.keys(catalog).sort(), [
    'answerSentence',
    'availabilityStatus',
    'extraCredits',
    'floorPhrase',
    'floorplanFor',
    'tidyTitle',
    'uniqueAuthors',
  ]);
  const cdn = await import('../dist-cdn/catalog.js');
  assert.equal(cdn.tidyTitle('George Orwell : 1984'), 'George Orwell: 1984');
  const index = readFileSync(join(root, 'src/index.ts'), 'utf8');
  assert.doesNotMatch(index, /catalog/);
  // pure: no imports at all (no Lit, no DOM helpers), so the CDN file is one request
  assert.doesNotMatch(readFileSync(join(root, 'dist-cdn/catalog.js'), 'utf8'), /\bimport\b/);
});

const variant = (availability, status) => availabilityStatus({ availability, status }).tone;

test('availability tones say the state in words and colour (the App cases)', () => {
  assert.equal(variant('On shelf', 'On shelf — available now'), 'success');
  assert.equal(variant('Online', 'Available online'), 'success');
  assert.equal(variant('Request', 'Not currently on shelf (request / checked out)'), 'warning');
  assert.equal(variant('Unknown', ''), '');
  // catalog_helper._status_note's Special Collections text: on shelf, but for the reading room only
  assert.equal(
    variant(
      'On shelf',
      'On shelf (Special Collections — request for Reading Room use; not standard checkout)',
    ),
    'info',
  );
  assert.equal(variant('Request', ''), 'warning');
  // the App gave "Online" without a status 'info'; the same state now looks the same
  assert.equal(variant('Online', ''), 'success');
});

test('availabilityStatus: state, words and the base.css classes', () => {
  assert.deepEqual(availabilityStatus({ availability: 'On shelf', library: 'Clemons' }), {
    state: 'on-shelf',
    tone: 'success',
    label: 'On shelf',
    className: 'uvalib-badge uvalib-badge--status uvalib-badge--on-shelf',
  });
  assert.deepEqual(availabilityStatus({ availability: 'Online', status: ' Available online ' }), {
    state: 'online',
    tone: 'success',
    label: 'Available online',
    className: 'uvalib-badge uvalib-badge--status uvalib-badge--online',
  });
  // the library or location alone marks Special Collections, for an item on the shelf
  const sc = availabilityStatus({ availability: 'On shelf', library: 'Special Collections' });
  assert.equal(sc.state, 'reading-room');
  assert.equal(sc.className, 'uvalib-badge uvalib-badge--status uvalib-badge--reading-room');
  assert.equal(
    availabilityStatus({ availability: 'On shelf', location: 'Special Collections Vault' }).state,
    'reading-room',
  );
  // …but not for an online copy, or one that is missing
  assert.equal(
    availabilityStatus({ availability: 'Online', library: 'Special Collections' }).state,
    'online',
  );
  assert.equal(
    availabilityStatus({ availability: 'Missing', library: 'Special Collections' }).state,
    'unavailable',
  );
  // unavailable words win
  assert.equal(
    availabilityStatus({ availability: 'On shelf', location: 'Checked out' }).state,
    'unavailable',
  );
  assert.equal(
    availabilityStatus({ availability: 'Online', status: 'Not currently available online' }).state,
    'unavailable',
  );
  assert.equal(availabilityStatus({ availability: 'Lost' }).state, 'unavailable');
  assert.equal(availabilityStatus({ availability: 'Closed stacks' }).state, 'unknown');
  // nothing said: no words, the neutral badge
  for (const input of [{}, { availability: null, status: { text: 'x' } }, null, undefined]) {
    assert.deepEqual(availabilityStatus(input), {
      state: 'unknown',
      tone: '',
      label: '',
      className: 'uvalib-badge uvalib-badge--status',
    });
  }
  assert.equal(availabilityStatus({ availability: 'Ask at desk' }).label, 'Ask at desk');
});

test('availabilityStatus: "Request" says By Request, or Checked out for a checked-out copy (#159)', () => {
  const ivy = availabilityStatus({
    availability: 'Request',
    library: 'Ivy',
    location: 'By Request',
  });
  assert.deepEqual([ivy.state, ivy.tone, ivy.label], ['unavailable', 'warning', 'By Request']);
  const out = availabilityStatus({
    availability: 'Request',
    library: 'Shannon',
    location: 'Stacks (CHECKED OUT)',
  });
  assert.deepEqual([out.state, out.tone, out.label], ['unavailable', 'warning', 'Checked out']);
  // The status alone, in either case, and with no location.
  assert.equal(availabilityStatus({ status: 'Request' }).label, 'By Request');
  assert.equal(availabilityStatus({ availability: 'request' }).label, 'By Request');
  // A status that already says By Request is the record's own words: it wins, as written.
  const own = availabilityStatus({ availability: 'Request', status: 'By Request' });
  assert.deepEqual([own.state, own.label], ['unavailable', 'By Request']);
  assert.equal(availabilityStatus({ status: 'by request' }).state, 'unavailable');
  // Other unavailable words are kept as written.
  assert.equal(
    availabilityStatus({ availability: 'Request', status: 'Not currently on shelf' }).label,
    'Not currently on shelf',
  );
});

test('availabilityStatus: the words always say the state (review)', () => {
  // the library or location changed the state: the label says the new state, not "On shelf"
  const sc = availabilityStatus({ availability: 'On shelf', library: 'Special Collections' });
  assert.equal(sc.label, 'Special Collections, reading room use');
  const out = availabilityStatus({
    availability: 'On shelf',
    status: 'On shelf — available now',
    location: 'Checked out',
  });
  assert.deepEqual([out.state, out.label], ['unavailable', 'Checked out']);
  // Virgo's values given as the status alone
  assert.equal(availabilityStatus({ status: 'Request' }).state, 'unavailable');
  assert.equal(availabilityStatus({ status: 'On shelf' }).state, 'on-shelf');
  assert.equal(availabilityStatus({ status: 'Online' }).state, 'online');
  // online from Special Collections is online; "can be checked out" is not checked out
  assert.equal(
    availabilityStatus({ status: 'Available online from the Special Collections Library' }).state,
    'online',
  );
  assert.equal(
    availabilityStatus({ availability: 'On shelf', status: 'On shelf, can be checked out' }).state,
    'on-shelf',
  );
  assert.equal(
    availabilityStatus({ availability: 'On shelf', status: 'Not checked out' }).state,
    'on-shelf',
  );
});

test('availabilityStatus: an online record stays online whatever its location says (#82)', () => {
  const pick = (input) => {
    const r = availabilityStatus(input);
    return [r.state, r.tone, r.label, r.className];
  };
  const ONLINE = [
    'online',
    'success',
    'Available online',
    'uvalib-badge uvalib-badge--status uvalib-badge--online',
  ];
  // the issue's case: a stale or physical-copy location does not say "Checked out"
  assert.deepEqual(
    pick({ availability: 'Online', status: 'Available online', location: 'Checked Out' }),
    ONLINE,
  );
  // neighbours: Online alone, an "available online" status alone, both with the location
  assert.deepEqual(pick({ availability: 'Online', location: 'Checked out' }), [
    'online',
    'success',
    'Online',
    'uvalib-badge uvalib-badge--status uvalib-badge--online',
  ]);
  assert.deepEqual(pick({ status: 'Available online', location: 'Checked out' }), ONLINE);
  assert.equal(
    availabilityStatus({ status: 'Online access', location: 'CHECKED OUT' }).state,
    'online',
  );
  // the longer words given as the availability value
  assert.deepEqual(pick({ availability: 'Available online', location: 'Checked out' }), ONLINE);
  assert.equal(
    availabilityStatus({ availability: 'Online access', location: 'Checked out' }).state,
    'online',
  );
  // a physical copy on the shelf that is checked out, but the record is also online: online
  assert.deepEqual(
    pick({ availability: 'On shelf', status: 'Available online', location: 'Checked out' }),
    ONLINE,
  );
  // physical availability keeps the location rule
  assert.deepEqual(pick({ availability: 'On shelf', location: 'Checked out' }), [
    'unavailable',
    'warning',
    'Checked out',
    'uvalib-badge uvalib-badge--status uvalib-badge--unavailable',
  ]);
  assert.deepEqual(pick({ availability: 'Ask at desk', location: 'Checked out' }).slice(0, 3), [
    'unavailable',
    'warning',
    'Checked out',
  ]);
  assert.deepEqual(
    pick({
      availability: 'On shelf',
      library: 'Special Collections',
      location: 'Checked out',
    }).slice(0, 3),
    ['unavailable', 'warning', 'Checked out'],
  );
  // the record's own words still win over online
  assert.deepEqual(
    pick({ availability: 'Online', status: 'Checked out', location: 'Checked out' }).slice(0, 3),
    ['unavailable', 'warning', 'Checked out'],
  );
  assert.deepEqual(
    pick({
      availability: 'Online',
      status: 'Not currently available online',
      location: 'Checked out',
    }).slice(0, 3),
    ['unavailable', 'warning', 'Not currently available online'],
  );
  // a location that can be (or has not been) checked out is not checked out
  for (const location of ['Can be checked out', 'Not checked out'])
    assert.equal(availabilityStatus({ availability: 'On shelf', location }).state, 'on-shelf');
  // a location that can be checked out is not checked out
  assert.deepEqual(pick({ availability: 'Online', location: 'Can be checked out' }).slice(0, 3), [
    'online',
    'success',
    'Online',
  ]);
  // an online item in Special Collections is online, not reading-room use
  assert.deepEqual(
    pick({ availability: 'Online', library: 'Special Collections', location: 'Checked out' }).slice(
      0,
      3,
    ),
    ['online', 'success', 'Online'],
  );
});

test('availabilityStatus: online means affirmative words within one field (review)', () => {
  const state = (input) => availabilityStatus(input).state;
  // negations are not online, so a checked-out location still wins
  for (const words of ['No online access', 'Not available online', 'No online access available'])
    for (const field of ['availability', 'status'])
      assert.equal(
        state({ [field]: words, location: 'Checked out' }),
        'unavailable',
        `${field}: ${words}`,
      );
  assert.notEqual(state({ status: 'No online access' }), 'online');
  assert.notEqual(state({ availability: 'No online access' }), 'online');
  // a phrase split across the two fields is said by neither
  assert.equal(
    state({ availability: 'Ask: available', status: 'online soon', location: 'Checked out' }),
    'unavailable',
  );
  assert.equal(state({ availability: 'Ask: available', status: 'online soon' }), 'unknown');
  assert.equal(state({ availability: 'Item not', status: 'available here' }), 'unknown');
  assert.equal(state({ availability: 'Ask at desk, checked', status: 'out later' }), 'unknown');
});

test('availabilityStatus: the label never contradicts the state, in either field order (review)', () => {
  const pick = (input) => {
    const r = availabilityStatus(input);
    return [r.state, r.label];
  };
  // online wins: the words that say online, not "Ask at desk"
  assert.deepEqual(
    pick({ availability: 'Online', status: 'Ask at desk', location: 'Checked out' }),
    ['online', 'Online'],
  );
  assert.deepEqual(
    pick({ availability: 'Ask at desk', status: 'Online', location: 'Checked out' }),
    ['online', 'Online'],
  );
  // unavailable wins: not "Available online"
  assert.deepEqual(pick({ availability: 'Missing', status: 'Available online' }), [
    'unavailable',
    'Missing',
  ]);
  assert.deepEqual(pick({ availability: 'Available online', status: 'Missing' }), [
    'unavailable',
    'Missing',
  ]);
  // on the shelf and online: the shelf wins, so the label says it
  assert.deepEqual(pick({ availability: 'On shelf', status: 'Available online' }), [
    'on-shelf',
    'On shelf',
  ]);
  assert.deepEqual(pick({ availability: 'Available online', status: 'On shelf' }), [
    'on-shelf',
    'On shelf',
  ]);
  // a status that says the reading room keeps its own words
  assert.deepEqual(
    pick({ availability: 'On shelf', status: 'On shelf (Special Collections — Small)' }),
    ['reading-room', 'On shelf (Special Collections — Small)'],
  );
  // no field says the state: the state in words
  assert.deepEqual(pick({ availability: 'Ask at desk', location: 'Checked out' }), [
    'unavailable',
    'Checked out',
  ]);
  assert.deepEqual(pick({ availability: 'On shelf', library: 'Special Collections' }), [
    'reading-room',
    'Special Collections, reading room use',
  ]);
});

test('each person once: inverted and direct order, dates and trailing punctuation are the same name', () => {
  assert.deepEqual(uniqueAuthors({ author: 'Lange, Bernd-Peter; Bernd-Peter Lange.' }), [
    'Lange, Bernd-Peter',
  ]);
  assert.deepEqual(
    uniqueAuthors({ authors: ['Lange, Bernd-Peter'], responsibility: 'Bernd-Peter Lange.' }),
    ['Lange, Bernd-Peter'],
  );
  assert.deepEqual(
    uniqueAuthors({
      author: 'Jefferson, Thomas, 1743-1826; Thomas Jefferson; Waldstreicher, David',
    }),
    ['Jefferson, Thomas, 1743-1826', 'Waldstreicher, David'],
  );
  // the named list comes first; the joined field adds only names it doesn't have
  assert.deepEqual(uniqueAuthors({ authors: ['Smith, Ann'], author: 'Smith, Ann; Ann Smith' }), [
    'Smith, Ann',
  ]);
  assert.deepEqual(uniqueAuthors({ author: 'Lee, Cy; Lee, Cy.' }), ['Lee, Cy']);
  assert.deepEqual(uniqueAuthors({}), []);
  // initials and abbreviations keep their period; the comparison ignores it
  assert.deepEqual(uniqueAuthors({ author: 'Rowling, J. K.; J. K. Rowling' }), ['Rowling, J. K.']);
  assert.deepEqual(uniqueAuthors({ author: 'King, Martin Luther, Jr.' }), [
    'King, Martin Luther, Jr.',
  ]);
  assert.deepEqual(uniqueAuthors({ author: 'Acme Co.' }), ['Acme Co.']);
  // inverted against direct order only: two inverted names with the same words are two people
  assert.deepEqual(uniqueAuthors({ authors: ['Li, Wei', 'Wei, Li'] }), ['Li, Wei', 'Wei, Li']);
  assert.deepEqual(uniqueAuthors({ authors: ['James, Henry', 'Henry James'] }), ['James, Henry']);
  assert.deepEqual(uniqueAuthors({ author: 'King, Martin Luther, Jr.; Martin Luther King, Jr.' }), [
    'King, Martin Luther, Jr.',
  ]);
  // a name without letters is still a name; numbered bodies stay apart
  assert.deepEqual(uniqueAuthors({ authors: ['311'] }), ['311']);
  assert.deepEqual(
    uniqueAuthors({
      authors: [
        'United States. Congress (116th : 2019-2020)',
        'United States. Congress (117th : 2021-2022)',
      ],
    }),
    ['United States. Congress (116th : 2019-2020)', 'United States. Congress (117th : 2021-2022)'],
  );
  // same name, different dates: different people (father and son)
  assert.deepEqual(
    uniqueAuthors({
      author: 'Dumas, Alexandre, 1802-1870; Dumas, Alexandre, 1824-1895; Alexandre Dumas',
    }),
    ['Dumas, Alexandre, 1802-1870', 'Dumas, Alexandre, 1824-1895'],
  );
  // a name only in the joined field (another author-type field) is kept; the responsibility statement is not a name
  assert.deepEqual(
    uniqueAuthors({
      authors: ['Lange, Bernd-Peter'],
      responsibility: 'edited by Ann Smith.',
      author: 'Lange, Bernd-Peter; Smith, Ann; edited by Ann Smith.',
    }),
    ['Lange, Bernd-Peter', 'Smith, Ann'],
  );
});

test('each person once: what the port changed', () => {
  // a form without dates before two dated people: it can't say which, so both dated forms show
  assert.deepEqual(
    uniqueAuthors({
      author: 'Alexandre Dumas; Dumas, Alexandre, 1802-1870; Dumas, Alexandre, 1824-1895',
    }),
    ['Dumas, Alexandre, 1802-1870', 'Dumas, Alexandre, 1824-1895'],
  );
  // with one dated form it is that person, and the first form is kept
  assert.deepEqual(uniqueAuthors({ author: 'Thomas Jefferson; Jefferson, Thomas, 1743-1826' }), [
    'Thomas Jefferson',
  ]);
  // the statement is taken out only where it is a whole part, never from inside a longer name
  assert.deepEqual(
    uniqueAuthors({ responsibility: 'Ann Smith', author: 'Smith, Ann; Ann Smithson; Ann Smith' }),
    ['Smith, Ann', 'Ann Smithson'],
  );
  // a statement with regular-expression characters
  assert.deepEqual(
    uniqueAuthors({
      responsibility: 'by A. (Ann) Smith [et al.]',
      author: 'Smith, Ann; by A. (Ann) Smith [et al.]',
    }),
    ['Smith, Ann'],
  );
  // a number inside a name is not a life date; a dash is a hyphen in a range
  assert.deepEqual(uniqueAuthors({ authors: ['Blink-182', 'Blink'] }), ['Blink-182', 'Blink']);
  assert.deepEqual(
    uniqueAuthors({ author: 'Dumas, Alexandre, 1802–1870; Dumas, Alexandre, 1802-1870' }),
    ['Dumas, Alexandre, 1802–1870'],
  );
  // a statement over several lines, or spaced differently, is still taken out whole
  assert.deepEqual(
    uniqueAuthors({
      responsibility: 'Ann Smith ; translated by Jane Doe.',
      author: 'Smith, Ann; Ann Smith;\n translated by  Jane Doe.',
    }),
    ['Smith, Ann'],
  );
  // extraCredits compares with the people as resolved: an undated first form took its dates
  assert.equal(
    extraCredits({
      authors: ['Alexandre Dumas', 'Dumas, Alexandre, 1802-1870'],
      responsibility: 'Dumas, Alexandre, 1824-1895',
    }),
    'Dumas, Alexandre, 1824-1895',
  );
  // other types are ignored (a number is its digits, as the App had it)
  assert.deepEqual(uniqueAuthors({ authors: ['Smith, Ann', true, null, ''], author: null }), [
    'Smith, Ann',
  ]);
  assert.deepEqual(uniqueAuthors({ authors: 'Smith, Ann' }), ['Smith, Ann']);
});

test("titles lose MARC's spaces before punctuation and its trailing separators", () => {
  assert.equal(tidyTitle('George Orwell : 1984'), 'George Orwell: 1984');
  assert.equal(tidyTitle('Notes on the State of Virginia /'), 'Notes on the State of Virginia');
  assert.equal(tidyTitle('Climate ; policy , law :'), 'Climate; policy, law');
  assert.equal(tidyTitle('  A  title  '), 'A title');
  assert.equal(tidyTitle('Title / by Someone'), 'Title / by Someone');
  assert.equal(tidyTitle('U.S.A.'), 'U.S.A.');
  assert.equal(
    tidyTitle('https://example.org/'),
    'https://example.org/',
    'only a separator after a space is dropped',
  );
  assert.equal(tidyTitle('Hamlet ='), 'Hamlet');
  assert.equal(tidyTitle(1984), '1984');
  assert.equal(tidyTitle(undefined), '');
});

test('the statement of responsibility shows only when it says more than the names shown', () => {
  assert.equal(
    extraCredits({ authors: ['Lange, Bernd-Peter'], responsibility: 'Bernd-Peter Lange.' }),
    '',
  );
  assert.equal(
    extraCredits({
      authors: ['Smith, Ann'],
      responsibility: 'Ann Smith ; translated by Jane Doe.',
    }),
    'Ann Smith ; translated by Jane Doe.',
  );
  assert.equal(extraCredits({ authors: ['Smith, Ann'] }), '');
  // the joined field holds the statement too (author-display): its parts are never names of their own
  assert.deepEqual(
    uniqueAuthors({
      authors: ['Smith, Ann'],
      responsibility: 'Ann Smith ; translated by Jane Doe.',
      author: 'Smith, Ann; Ann Smith ; translated by Jane Doe.',
    }),
    ['Smith, Ann'],
  );
});

// floorplanFor (issue #95): real Virgo holdings (library, location and call number of one item, from
// the catalog pool on 2026-12-14; record ids in the comments) to the values for <uvalib-floorplan>.
const place = (library, location, callNumber) => floorplanFor({ library, location, callNumber });

test('floorplanFor: Shannon stacks keep the call number, general stacks with no collection', () => {
  // u1308318, the MCP team's record: found on Fourth Floor East Central North
  assert.deepEqual(place('Shannon', '4th Floor Stacks', 'PR6029.R8 N63 1982'), {
    slug: 'shannon',
    collection: '',
    callNumber: 'PR6029.R8 N63 1982',
    floor: 'fourth-floor',
  });
  assert.equal(place('Shannon', '1st Floor Stacks', 'HJ4191.S4 1982').floor, 'first-floor'); // u185788
  // u25439: the fifth floor's stacks are not on LibCal's map yet; the floor still opens
  assert.deepEqual(place('Shannon', '5th Floor Stacks', 'PS3537.T4753 Z616 1983'), {
    slug: 'shannon',
    collection: '',
    callNumber: 'PS3537.T4753 Z616 1983',
    floor: 'fifth-floor',
  });
  assert.equal(place('Alderman', 'Stacks', 'PR6029.R8 N63 1982').slug, 'shannon'); // the old name
  assert.equal(
    place('Shannon', 'Alderman Stacks', 'PR6029.R8 N63 1982').callNumber,
    'PR6029.R8 N63 1982',
  );
});

test("floorplanFor: Shannon's shelf locations to LibCal collections", () => {
  const collection = (location, callNumber = 'PN6790.L29 P47 1982') =>
    place('Shannon', location, callNumber)?.collection;
  assert.equal(collection('3rd Floor Graphic Novels'), 'Graphic Novels'); // u18854
  assert.equal(collection('3rd Floor Graphic Novels - Oversize'), 'Graphic Novels Oversize'); // u305945
  // u9855390: Virgo adds "(CHECKED OUT)" to the location
  assert.equal(
    collection('3rd Floor Graphic Novels - Oversize (CHECKED OUT)'),
    'Graphic Novels Oversize',
  );
  assert.equal(
    collection(
      '1st Floor Government Documents - United States Documents',
      'S1.1:  1939-1945/Index-1',
    ),
    'Government Documents',
  ); // u164907
  assert.equal(collection('1st Floor Documents'), 'Government Documents');
  assert.equal(collection('4th Floor Reference Room - Periodicals'), 'Current Periodicals');
  assert.equal(collection('4th Floor Reference Room - Reference'), 'Reference');
  assert.equal(
    collection('4th Floor Reference Room - UVA and Local History', 'E581.5 30th.K75 1983'),
    'UVA, Local, and Virginia History Reference',
  ); // u19751
  assert.equal(collection('Tibetan Collection', 'Z3415.T5 1973'), 'Tibetan Stacks'); // u280676
  assert.equal(collection('Tibetan Collection Oversized Materials'), 'Tibetan Stacks');
  assert.equal(collection('Staff Picks Shelf', 'PS3563.A842 I3'), 'Staff Picks'); // u228292
  assert.equal(collection('Shannon New Books Shelf'), 'New Books');
});

test('floorplanFor: a room or desk opens the building and floor, with no call number to look up', () => {
  // u33306: the Weinstein Room's BQ call number would otherwise be "found" in the general stacks
  assert.deepEqual(place('Shannon', '2nd Floor Weinstein Room', 'BQ9399.E573 E5 1984'), {
    slug: 'shannon',
    collection: '',
    callNumber: '',
    floor: 'second-floor',
  });
  assert.equal(place('Shannon', '5th Floor Balcony', 'PS1').floor, 'fifth-floor');
  assert.equal(place('Shannon', 'Popular Books', 'PS1').callNumber, '');
  assert.equal(place('Shannon', 'Shannon Circulation Desk', 'PS1').callNumber, '');
  // no location: the item could be in a room, so nothing is looked up in the general stacks
  assert.deepEqual(place('Shannon', '', 'BQ9399.E573 E5 1984'), {
    slug: 'shannon',
    collection: '',
    callNumber: '',
    floor: '',
  });
  assert.equal(place('Shannon', "Scholars' Lab", 'PS1').slug, 'shannon');
  assert.equal(place('Shannon', 'Closed Reserves-', 'PS1').slug, 'shannon');
  assert.equal(place('Clemons', 'Clemons Library Total Advising Center', 'HF1').slug, 'clemons');
  assert.equal(place('Clemons', 'Vault--Ask at circulation desk', 'HF1').slug, 'clemons');
});

test('floorplanFor: the other plans open the building; their shelves have no call-number ranges', () => {
  // u153813: by call number alone, ML410 is Shannon's third floor; the item is at Music
  assert.deepEqual(place('Music', 'Music Stacks', 'ML410.M91 S33 1980'), {
    slug: 'music',
    collection: '',
    callNumber: '',
    floor: '',
  });
  assert.equal(place('Fine Arts', 'Fine Arts Stacks', 'ND196.2.P33 2011').slug, 'fine-arts'); // u5365473
  assert.equal(place('Clemons', 'Clemons Stacks', 'GN668.R45 1984').slug, 'clemons'); // u24889
  assert.equal(place('Clemons Library', 'Stacks', 'GN668.R45 1984').slug, 'clemons');
  assert.equal(
    place(
      'Brown Science and Engineering',
      'Brown Science and Engineering Stacks',
      'QL737.P9 O96 1984',
    ).slug,
    'brown',
  ); // u28337
  assert.equal(place('Brown Science & Engineering', 'Brown SEL Reserves', 'QL737').slug, 'brown');
  assert.equal(
    place('Special Collections', 'Special Collections Stacks', 'Z692.M28 A52 1983').slug,
    'harrison-small',
  ); // u28777
  assert.equal(
    place('Special Collections', 'Special Collections Stacks', 'Z692.M28 A52 1983').callNumber,
    '',
  );
});

test('floorplanFor: null when no plan shows the item, never another building', () => {
  for (const library of [
    'Law',
    'Health Sciences',
    'Darden',
    'Ivy',
    'JAG School',
    'UVA Library',
    'Kluge-Ruhe Study Center',
    'Mountain Lake Biological Station',
    '',
    undefined,
    null,
    42,
  ]) {
    assert.equal(place(library, 'Stacks', 'KF1'), null, String(library));
  }
  // in the building's catalogue, but not on a shelf there
  for (const location of [
    'By Request',
    'Request from Ivy',
    'Weinstein Room By Request',
    'Internet materials',
    'Online',
    'Missing',
    'In Process',
    'Item is on order',
    'Item being cataloged',
    'Item in transit',
    'Item has been sent to the bindery',
    'In Preservation for repairs',
    'Annex',
    'Interlibrary Lending',
    'Item routed to IVY',
    'On Hold for a Library Patron',
  ]) {
    assert.equal(place('Shannon', location, 'PR1'), null, location);
  }
  // a location in another library (a record's lists mixed up): not this building
  assert.equal(place('Shannon', 'Clemons Stacks', 'PR1'), null);
  assert.equal(place('Shannon', 'Law Stacks', 'Z232.C17 B58 1984'), null); // u27868
  assert.equal(place('Music', 'Fine Arts Stacks', 'ND1'), null);
  assert.equal(floorplanFor(undefined), null);
  assert.equal(floorplanFor({}), null);
});
