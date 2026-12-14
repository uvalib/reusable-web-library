// Network side of scripts/libmaps-sync.mjs: polite, cached GETs from LibCal's public pages and
// CDN, and the LibCal API 1.1 with client credentials read from AWS Secrets Manager (or an
// ignored .env.libcal). Secret values and the access token are kept in memory only: never
// printed, logged, cached or written.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { CDN_ORIGIN, LIBCAL_ORIGIN } from './source.mjs';

const run = promisify(execFile);
export const API_BASE = `${LIBCAL_ORIGIN}/api/1.1`;
/** A generic User-Agent naming the script (no personal contact). */
export const USER_AGENT =
  'uvalib-web-components-libmaps-sync/1.0 (+https://github.com/uvalib/reusable-web-library)';
const ALLOWED = new Set([LIBCAL_ORIGIN, CDN_ORIGIN]);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * A fetcher: sequential requests at least `delay` ms apart, responses cached under `cacheDir`
 * (keyed by URL; a cached copy is used unless `refresh`), only from LibCal and its CDN, no
 * redirects followed. `offline` reads the cache only.
 */
export function createFetcher({
  cacheDir,
  delay = 400,
  refresh = false,
  offline = false,
  log = () => {},
}) {
  if (cacheDir) mkdirSync(cacheDir, { recursive: true, mode: 0o700 });
  let last = 0;
  let requests = 0;
  const keyOf = (url) => createHash('sha256').update(url).digest('hex').slice(0, 24);
  async function get(url, { headers = {}, cache = true } = {}) {
    const u = new URL(url);
    if (!ALLOWED.has(u.origin)) throw new Error(`refusing to fetch from ${u.origin}`);
    const file = cacheDir && cache ? join(cacheDir, keyOf(u.href)) : null;
    if (file && !refresh && existsSync(file)) return readFileSync(file, 'utf8');
    if (offline) throw new Error(`offline and not cached: ${u.pathname}${u.search}`);
    for (let attempt = 1; ; attempt++) {
      const wait = last + delay - Date.now();
      if (wait > 0) await sleep(wait);
      last = Date.now();
      requests++;
      log(`GET ${u.pathname}${u.search}`);
      const res = await fetch(u, {
        headers: { 'user-agent': USER_AGENT, ...headers },
        redirect: 'manual',
      });
      if ((res.status === 429 || res.status >= 500) && attempt < 4) {
        const after = Number(res.headers.get('retry-after'));
        await sleep(
          Number.isFinite(after) && after > 0 ? Math.min(after, 60) * 1000 : 2000 * attempt,
        );
        continue;
      }
      if (!res.ok) throw new Error(`${res.status} ${res.statusText} from ${u.pathname}${u.search}`);
      const text = await res.text();
      if (file) writeFileSync(file, text, { mode: 0o600 });
      return text;
    }
  }
  return {
    get,
    get requests() {
      return requests;
    },
  };
}

/** Parses KEY=value lines (no shell expansion), for the .env.libcal fallback. */
export function parseEnvFile(text) {
  const out = {};
  for (const line of text.split(/\r?\n/)) {
    const m = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (!m || line.trim().startsWith('#')) continue;
    out[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return out;
}

/**
 * LibCal API credentials `{ clientId, clientSecret, source }`: from AWS Secrets Manager
 * (`LIBCAL_SECRET_ID`, default library-mcp/staging/libcal; JSON client_id/client_secret), else
 * from `envFile` (LIBCAL_CLIENT_ID/LIBCAL_CLIENT_SECRET). Errors never include the values.
 */
export async function loadCredentials({ secretId, envFile }) {
  try {
    const { stdout } = await run(
      'aws',
      [
        'secretsmanager',
        'get-secret-value',
        '--secret-id',
        secretId,
        '--query',
        'SecretString',
        '--output',
        'text',
      ],
      { encoding: 'utf8', timeout: 30000, maxBuffer: 1024 * 1024 },
    );
    const s = JSON.parse(stdout);
    if (s.client_id && s.client_secret)
      return {
        clientId: String(s.client_id),
        clientSecret: String(s.client_secret),
        source: `AWS secret ${secretId}`,
      };
  } catch {
    // Fall through to the env file; the AWS error text is not shown (it can echo the secret).
  }
  if (envFile && existsSync(envFile)) {
    const env = parseEnvFile(readFileSync(envFile, 'utf8'));
    if (env.LIBCAL_CLIENT_ID && env.LIBCAL_CLIENT_SECRET)
      return {
        clientId: env.LIBCAL_CLIENT_ID,
        clientSecret: env.LIBCAL_CLIENT_SECRET,
        source: envFile,
      };
  }
  throw new Error(
    `no LibCal API credentials: the AWS secret ${secretId} could not be read (aws CLI signed in?) and ` +
      `${envFile ?? '.env.libcal'} has no LIBCAL_CLIENT_ID/LIBCAL_CLIENT_SECRET`,
  );
}

/**
 * An API 1.1 client: `get(path)` → parsed JSON. The token is requested once (POST /oauth/token)
 * and kept in memory; the Authorization header is not part of a cache key and never cached.
 */
export function createApi(fetcher, credentials) {
  let token = null;
  async function auth() {
    if (token) return token;
    const res = await fetch(`${API_BASE}/oauth/token`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': USER_AGENT },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: credentials.clientId,
        client_secret: credentials.clientSecret,
      }),
      redirect: 'manual',
    });
    if (!res.ok) throw new Error(`LibCal API token request failed: ${res.status}`);
    let body;
    try {
      body = await res.json();
    } catch {
      // Never the parser's message: it can quote the body, and so part of a token.
      throw new Error('LibCal API token response is not JSON');
    }
    if (!body.access_token) throw new Error('LibCal API token response has no access_token');
    token = body.access_token;
    return token;
  }
  return {
    async get(path) {
      const t = await auth();
      const text = await fetcher.get(`${API_BASE}${path}`, {
        headers: { authorization: `Bearer ${t}` },
      });
      return JSON.parse(text);
    },
  };
}

/** An API stand-in that reads only the cache (for --offline). */
export function createCachedApi(fetcher) {
  return { get: async (path) => JSON.parse(await fetcher.get(`${API_BASE}${path}`)) };
}
