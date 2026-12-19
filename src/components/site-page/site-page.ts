import type { PropertyValues } from 'lit';
import { define } from '../../base/define.js';
import { SitePage } from './SitePage.js';
import '../site-header/site-header.js';

let footer: Promise<unknown> | undefined;
function loadFooter() {
  footer ??= import('../site-footer/site-footer.js').catch((err) =>
    console.error('site-page: failed to load site-footer', err),
  );
}

// A native module fragment selects the opt-in entry without splitting the shared
// page into another request. The normal entry also registers standalone footers.
// Bundlers that omit the module URL keep the default behavior.
if (import.meta.url?.endsWith('#defer-footer')) {
  class DeferredSitePage extends SitePage {
    protected override willUpdate(changed: PropertyValues): void {
      super.willUpdate(changed);
      if (!this.noFooter && (!this.hasUpdated || changed.has('noFooter'))) loadFooter();
    }
  }
  define('site-page', DeferredSitePage);
} else {
  loadFooter();
  define('site-page', SitePage);
}
