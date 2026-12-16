// The last test each browser session started, as the page reports it with the
// `uvalib-progress` server command (test/helpers/progress.ts). A page that hangs can't say
// which test it was in, and web-test-runner only says the file "did not finish": this is kept
// on the server, so the reporter (scripts/report/wtr-reporter.mjs) can name the test.

const last = new Map();

/** The web-test-runner plugin that answers `uvalib-progress`. */
export function progressPlugin() {
  return {
    name: 'uvalib-progress',
    executeCommand({ command, payload, session }) {
      if (command !== 'uvalib-progress') return undefined;
      last.set(session.id, { title: String(payload?.title ?? ''), at: Date.now() });
      return true;
    },
  };
}

/** `{ title, at }` of the last test the session started, if it reported any. */
export function lastProgress(sessionId) {
  return last.get(sessionId);
}
