import { expect, fixture } from '@open-wc/testing';
import '../src/components/uvalib-loan-status/uvalib-loan-status.js';
import type { UvalibLoanStatus } from '../src/components/uvalib-loan-status/UvalibLoanStatus.js';
import { loanStatus } from '../src/loans.js';
import { CASES, EDGES, NOW } from './helpers/loan-cases.js';

// Runs twice, in wtr groups whose browser contexts use America/New_York and Asia/Tokyo (see
// web-test-runner.config.mjs). Whatever the browser's zone, the words and dates are New York's:
// "today", the year and "in N days" are New York calendar days, and a time without an offset is
// a New York time.

describe(`uvalib-loan-status in ${Intl.DateTimeFormat().resolvedOptions().timeZone} (#113)`, () => {
  it('words every state as in New York', () => {
    for (const [input, kind, text, datetimes] of CASES) {
      const s = loanStatus(input, NOW);
      const label = JSON.stringify(input);
      expect([s.kind, s.text], label).to.deep.equal([kind, text]);
      expect(
        s.parts.flatMap((p) => (typeof p === 'string' ? [] : [p.datetime])),
        label,
      ).to.deep.equal(datetimes);
    }
  });

  it('year boundaries, a now either side of New York midnight, and daylight saving', () => {
    for (const [now, input, text] of EDGES)
      expect(loanStatus(input, now).text, `${now} ${JSON.stringify(input)}`).to.equal(text);
  });

  it('the element: a now near New York midnight, which is already tomorrow in Tokyo', async () => {
    const el = await fixture<UvalibLoanStatus>(
      '<uvalib-loan-status now="2026-12-18T23:30" due="2026-12-19"></uvalib-loan-status>',
    );
    const root = el.shadowRoot!;
    expect(root.textContent).to.equal('Due tomorrow, Saturday, December 19');
    expect(root.querySelector('time')!.getAttribute('datetime')).to.equal('2026-12-19');
    el.now = '2026-12-19T00:30';
    await el.updateComplete;
    expect(root.textContent).to.equal('Due today');
  });
});
