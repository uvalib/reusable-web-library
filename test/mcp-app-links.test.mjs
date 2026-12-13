// @uvalib/web-components/mcp-app.js (issues #77, #78): the pure link helpers, from the built dist.
// Most cases are the UVA Library MCP server team's own (uvalib/mcp-server, the item-details App's
// apps/test/render.test.mjs, for their links.js), ported with the helpers; the rest cover what the
// port added (parameters and bytes in data: URLs, safer file names, credentials).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const mcp = await import('../dist/mcp-app.js');
const { downloadName, downloadRequest, parseDataUrl, routeLink } = mcp;
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

test('mcp-app.js is its own npm entry: exported with types, not on the CDN or in the package root', async () => {
  assert.deepEqual(pkg.exports['./mcp-app.js'], {
    types: './dist/mcp-app.d.ts',
    default: './dist/mcp-app.js',
  });
  assert.deepEqual(Object.keys(mcp).sort(), [
    'connectMcpApp',
    'downloadName',
    'downloadRequest',
    'parseDataUrl',
    'routeLink',
  ]);
  // npm only: an App frame's CSP allows no outside script, so the CDN has no use for it (and
  // building it there would split the color-scheme code out of the components' shared chunks)
  assert.equal(existsSync(join(root, 'dist-cdn/mcp-app.js')), false);
  assert.doesNotMatch(readFileSync(join(root, 'src/index.ts'), 'utf8'), /mcp-app/);
  // no SDK import: the App passes its own
  assert.doesNotMatch(
    readFileSync(join(root, 'dist/mcp-app.js'), 'utf8'),
    /^\s*import\b[^;]*@modelcontextprotocol/m,
  );
});

test('data: downloads: base64 (parameters allowed) as a blob, percent-encoded as text', () => {
  assert.deepEqual(parseDataUrl('data:text/csv;charset=utf-8;base64,YSxi'), {
    mimeType: 'text/csv',
    blob: 'YSxi',
  });
  assert.deepEqual(parseDataUrl('data:image/png;base64,iVBO'), {
    mimeType: 'image/png',
    blob: 'iVBO',
  });
  assert.deepEqual(parseDataUrl('data:;base64,AA=='), {
    mimeType: 'application/octet-stream',
    blob: 'AA==',
  });
  assert.deepEqual(parseDataUrl('data:text/plain;charset=utf-8,TY%20-%20BOOK'), {
    mimeType: 'text/plain',
    text: 'TY - BOOK',
  });
  assert.deepEqual(parseDataUrl('data:,hi'), { mimeType: 'text/plain', text: 'hi' });
  assert.equal(parseDataUrl('https://example.org/file.pdf'), null);
});

test('data: URLs as the fetch standard reads them: case, padding, whitespace, bytes kept', () => {
  assert.deepEqual(parseDataUrl('DATA:Image/PNG;BASE64,iVBO'), {
    mimeType: 'image/png',
    blob: 'iVBO',
  });
  // forgiving base64: missing padding and whitespace are fine, made canonical
  assert.deepEqual(parseDataUrl('data:application/octet-stream;base64,AA'), {
    mimeType: 'application/octet-stream',
    blob: 'AA==',
  });
  assert.deepEqual(parseDataUrl('data:text/plain;base64,aGk%3D'), {
    mimeType: 'text/plain',
    blob: 'aGk=',
  });
  assert.deepEqual(parseDataUrl('data:text/plain;base64, aG k='), {
    mimeType: 'text/plain',
    blob: 'aGk=',
  });
  assert.equal(parseDataUrl('data:text/plain;base64,a'), null, 'one character is not base64');
  assert.equal(parseDataUrl('data:text/plain;base64,a$b='), null);
  // percent-encoded bytes that are not UTF-8 (or a charset other than UTF-8): the bytes, as a blob
  assert.deepEqual(parseDataUrl('data:text/plain,%E0%A4%A'), {
    mimeType: 'text/plain',
    blob: Buffer.from([0xe0, 0xa4, 0x25, 0x41]).toString('base64'),
  });
  assert.deepEqual(parseDataUrl('data:text/plain;charset=iso-8859-1,caf%E9'), {
    mimeType: 'text/plain',
    blob: Buffer.from('café', 'latin1').toString('base64'),
  });
  assert.deepEqual(parseDataUrl('data:text/plain;charset=UTF-8,caf%C3%A9'), {
    mimeType: 'text/plain',
    text: 'café',
  });
  // a type that is not one: the default
  assert.deepEqual(parseDataUrl('data:nonsense,x'), { mimeType: 'text/plain', text: 'x' });
  assert.equal(parseDataUrl(null), null);
  // the fragment is not data; a byte-order mark is kept
  assert.deepEqual(parseDataUrl('data:text/plain,hi#note'), { mimeType: 'text/plain', text: 'hi' });
  assert.deepEqual(parseDataUrl('data:text/plain;base64,aGk=#x'), {
    mimeType: 'text/plain',
    blob: 'aGk=',
  });
  assert.deepEqual(parseDataUrl('data:text/csv,%EF%BB%BFa'), {
    mimeType: 'text/csv',
    text: '\ufeffa',
  });
});

test('file names: no folder parts, no dot segments or control characters', () => {
  assert.equal(downloadName('../qr code.png'), 'qr code.png');
  assert.equal(downloadName('C:\\Users\\x\\a.ris'), 'a.ris');
  assert.equal(downloadName('..'), 'download');
  assert.equal(downloadName('a/.'), 'download');
  assert.equal(downloadName(''), 'download');
  assert.equal(downloadName(null), 'download');
  assert.equal(downloadName('a\u0000b\nc.txt'), 'abc.txt');
});

test('downloadRequest: the MCP Apps request shape (an embedded resource)', () => {
  assert.deepEqual(downloadRequest('data:text/plain;charset=utf-8,TY%20-%20BOOK', 'citation.ris'), {
    contents: [
      {
        type: 'resource',
        resource: { uri: 'file:///citation.ris', mimeType: 'text/plain', text: 'TY - BOOK' },
      },
    ],
  });
  assert.equal(downloadRequest('https://example.org/a.pdf', 'a.pdf'), null);
});

test('routeLink: where each uvalib-navigate goes', () => {
  const frame = 'https://abc.claudemcpcontent.com';
  // a component's link arrives resolved against the library's website: open it
  assert.deepEqual(
    routeLink({ href: 'https://www.library.virginia.edu/hours', download: null }, frame),
    { kind: 'open', url: 'https://www.library.virginia.edu/hours' },
  );
  assert.deepEqual(
    routeLink({ href: 'https://search.lib.virginia.edu/x', download: null }, frame),
    { kind: 'open', url: 'https://search.lib.virginia.edu/x' },
  );
  // the sandbox's own address: never sent
  assert.deepEqual(routeLink({ href: `${frame}/x`, download: null }, frame), { kind: 'ignore' });
  assert.deepEqual(routeLink({ href: `${frame}/x.pdf`, download: 'x.pdf' }, frame), {
    kind: 'refuse-download',
  });
  // an opaque origin ("null") has no address of its own to leave out
  assert.deepEqual(
    routeLink({ href: 'https://www.library.virginia.edu/hours', download: null }, 'null'),
    { kind: 'open', url: 'https://www.library.virginia.edu/hours' },
  );
  // a file the App holds: the MCP Apps request shape (an embedded resource), with a safe file name
  assert.deepEqual(
    routeLink({ href: 'data:image/png;base64,iVBO', download: '../qr code.png' }, frame),
    {
      kind: 'download',
      params: {
        contents: [
          {
            type: 'resource',
            resource: { uri: 'file:///qr%20code.png', mimeType: 'image/png', blob: 'iVBO' },
          },
        ],
      },
    },
  );
  assert.equal(
    routeLink({ href: 'data:text/plain,a', download: '' }, frame).params.contents[0].resource.uri,
    'file:///download',
  );
  // a server file with download: the host opens (downloads) it like a link
  assert.deepEqual(routeLink({ href: 'https://example.org/a.pdf', download: 'a.pdf' }, frame), {
    kind: 'open',
    url: 'https://example.org/a.pdf',
  });
  // a download that can't be routed: say it couldn't be saved
  assert.deepEqual(routeLink({ href: 'blob:https://x/1', download: 'x' }, frame), {
    kind: 'refuse-download',
  });
  assert.deepEqual(routeLink({ href: 'data:text/plain;base64,a', download: 'x' }, frame), {
    kind: 'refuse-download',
  });
  // never opened: other schemes, a data: URL without download, a user name or password
  for (const href of [
    'mailto:a@b.c',
    'tel:+14349243021',
    'javascript:alert(1)',
    'data:text/html,x',
    '/relative',
    '',
    'https://www.library.virginia.edu@evil.example/',
    'https://u:p@example.org/',
  ]) {
    assert.deepEqual(routeLink({ href, download: null }, frame), { kind: 'ignore' }, href);
  }
  assert.deepEqual(routeLink(null, frame), { kind: 'ignore' });
});
