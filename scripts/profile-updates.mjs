import { chromium } from 'playwright';
import { createServer } from 'vite';

const samples = Number(process.env.UVALIB_PROFILE_SAMPLES ?? 25);
if (!Number.isInteger(samples) || samples < 1)
  throw new Error('UVALIB_PROFILE_SAMPLES must be a positive integer');
const port = Number(process.env.UVALIB_PROFILE_PORT ?? 8131);
const server = await createServer({
  configFile: false,
  server: { host: '127.0.0.1', port, strictPort: true, watch: null },
  plugins: [
    {
      name: 'lit-update-profile',
      configureServer({ middlewares }) {
        middlewares.use('/lit-update-profile', (_request, response) => {
          response.setHeader('Content-Type', 'text/html');
          response.end('<!doctype html><html lang="en"><title>Lit update profile</title></html>');
        });
      },
    },
  ],
});

let browser;
try {
  await server.listen();
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  const followUps = new Set();
  page.on('console', (message) => {
    const tag = /^Element (\S+) scheduled an update/.exec(message.text())?.[1];
    if (tag) followUps.add(tag);
  });
  // Measure the dialog shell and version controls independently from image I/O.
  await page.route('**/profile-image/*', (route) => route.fulfill({ status: 204 }));
  await page.route('https://www.library.virginia.edu/**', (route) =>
    route.fulfill({ status: 204 }),
  );
  await page.goto(`http://127.0.0.1:${port}/lit-update-profile`);
  const results = await page.evaluate(async (samples) => {
    const ignoreVariableImports = (path) => import(path);
    await Promise.all(
      [
        '/src/components/site-header/site-header.ts',
        '/src/components/uvalib-confirm/uvalib-confirm.ts',
        '/src/components/uvalib-lightbox/uvalib-lightbox.ts',
      ].map(ignoreVariableImports),
    );
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
    const afterFrame = async () => {
      await frame();
      await frame();
    };
    const root = (el) => el.shadowRoot ?? el;
    const records = [];

    const measure = async (name, mode, el, act, ready) => {
      const updates = [];
      const performUpdate = el.performUpdate;
      const start = performance.now();
      el.performUpdate = function () {
        const before = performance.now();
        performUpdate.call(this);
        updates.push(performance.now() - before);
      };
      act();
      // Allow follow-up update/slotchange/MutationObserver microtasks to run while
      // polling for the interaction's DOM result. The second frame is a separate
      // boundary for counting stray commits, not part of the interaction timing.
      for (let tries = 0; !ready() && tries < 100; tries++) await Promise.resolve();
      const interactionMs = performance.now() - start;
      if (!ready()) throw new Error(`Timed out: ${name} (${mode})`);
      if (name === 'lightbox comparison') {
        // The route's error settles the image asynchronously. Count only the
        // shell and controller commits, before the browser delivers that event.
        await el.updateComplete;
      } else {
        await afterFrame();
      }
      delete el.performUpdate;
      records.push({
        name,
        mode,
        count: updates.length,
        updateMs: updates.reduce((sum, n) => sum + n, 0),
        interactionMs,
      });
    };

    const make = (tag, mode, html) => {
      const el = document.createElement(tag);
      el.toggleAttribute('no-shadow-dom', mode === 'light');
      el.innerHTML = html;
      return el;
    };
    const lightbox = (mode) =>
      make(
        'uvalib-lightbox',
        mode,
        `<a href="/profile-image/base.png" data-versions='[{"label":"Original"},{"label":"Restored","href":"/profile-image/other.png"}]'>Photograph</a>`,
      );
    const open = (el) => el.open(0);
    const versionControls = (el) => root(el).querySelector('[part="compare"]');

    // Cache the lazy module while timing each new instance's controller separately.
    const warm = lightbox('shadow');
    document.body.append(warm);
    await warm.updateComplete;
    open(warm);
    const deadline = performance.now() + 3000;
    while (!versionControls(warm) && performance.now() < deadline) await frame();
    if (!versionControls(warm)) throw new Error('Comparison module did not load');
    warm.close();
    warm.remove();

    for (const mode of ['shadow', 'light']) {
      for (let i = 0; i <= samples; i++) {
        const header = make(
          'site-header',
          mode,
          '<a slot="site-links" href="#account">Account</a><a slot="site-links" href="#hours">Hours</a>',
        );
        header.setAttribute('site-name', 'Library Collections');
        header.setAttribute('no-main-nav', '');
        await measure(
          'header first render',
          mode,
          header,
          () => document.body.append(header),
          () => root(header).querySelector('nav.inline a')?.textContent.trim() === 'Account',
        );
        header.remove();

        const confirm = make('uvalib-confirm', mode, '<span slot="item">Seminar room</span>');
        await measure(
          'confirm first render',
          mode,
          confirm,
          () => document.body.append(confirm),
          () => root(confirm).querySelector('.row:not([hidden])'),
        );
        confirm.querySelector('[slot="item"]').textContent = 'Reading room';
        await afterFrame();
        // A focused outcome is read on focus and cancels any previous announcement.
        // Seed a previous live message to exercise the clear as part of the state commit.
        confirm.state = 'busy';
        const status = () => root(confirm).querySelector('.panel [role="status"]');
        const busyDeadline = performance.now() + 3000;
        while (!status()?.textContent.trim() && performance.now() < busyDeadline) await frame();
        if (!status()?.textContent.trim()) throw new Error('Busy message did not arrive');
        root(confirm).querySelector('.heading').focus();
        await measure(
          'confirm focused outcome',
          mode,
          confirm,
          () => {
            confirm.state = 'done';
          },
          () => {
            const active = confirm.shadowRoot?.activeElement ?? document.activeElement;
            return active?.matches('.outcome-done') && !status()?.textContent.trim();
          },
        );
        confirm.remove();

        const viewer = lightbox(mode);
        document.body.append(viewer);
        await viewer.updateComplete;
        await afterFrame();
        await measure(
          'lightbox comparison',
          mode,
          viewer,
          () => open(viewer),
          () => root(viewer).querySelector('dialog')?.open && versionControls(viewer),
        );
        viewer.close();
        viewer.remove();

        // Discard the first repetition in each mode.
        if (i === 0) records.splice(-4, 4);
      }
    }
    return records;
  }, samples);

  const median = (values) => {
    const sorted = values.toSorted((a, b) => a - b);
    return (
      (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.ceil((sorted.length - 1) / 2)]) / 2
    );
  };
  const summary = [];
  for (const name of new Set(results.map((row) => row.name))) {
    for (const mode of ['shadow', 'light']) {
      const rows = results.filter((row) => row.name === name && row.mode === mode);
      summary.push({
        interaction: name,
        mode,
        commits: [...new Set(rows.map((row) => row.count))].sort().join(', '),
        'update ms p50': median(rows.map((row) => row.updateMs)).toFixed(2),
        'interaction ms p50': median(rows.map((row) => row.interactionMs)).toFixed(2),
      });
    }
  }
  console.log(`Chromium ${browser.version()}, ${samples} samples per interaction and DOM mode`);
  console.table(summary);
  console.log('Lit follow-up warnings:', [...followUps].sort().join(', ') || 'none');
} finally {
  await browser?.close();
  await server.close();
}
