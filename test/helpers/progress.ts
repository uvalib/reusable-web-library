import { executeServerCommand } from '@web/test-runner-commands';

/**
 * Tells the test server each test's title as it starts (test/helpers/progress-plugin.mjs), so
 * a page that hangs — WebKit has frozen in presets.test.ts a few times on CI, beyond the reach
 * of Mocha's own timeout — is reported with the test it was in. Call once at the top of a file.
 */
export function reportProgress(): void {
  beforeEach(async function () {
    await executeServerCommand('uvalib-progress', {
      title: this.currentTest?.fullTitle() ?? '',
    }).catch(() => {});
  });
}
