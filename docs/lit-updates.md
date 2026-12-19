# Lit update profile for #131

Run `node scripts/profile-updates.mjs` from the repository root with dependencies and Playwright Chromium installed. Set `UVALIB_PROFILE_SAMPLES` to change the default of 25 measured samples. To repeat the baseline, copy the script into the `scripts` directory of a checkout at `78056fd` and run it there.

The script uses a 1200 × 800 browser viewport. It discards one warmup repetition per DOM mode and creates fresh component instances for each measured sample. It counts each host's completed Lit commit and sums synchronous times inside `performUpdate()`, including hooks and any layout they force. The interaction timing starts at append, state assignment, or `open(0)`, and ends when the expected DOM or focus state is observable. It excludes the two animation frames used to count follow-up header and confirm commits. For comparison opening, it times a fresh instance after another instance has loaded the lazy module, with commits sampled before asynchronous image completion. It excludes child components' own Lit commits, paint, media transfer, and the confirm panel's deliberate live-announcement delay.

| Interaction | DOM | Host commits, before → after | Median update work (ms), before → after | Median interaction (ms), before → after |
| --- | --- | ---: | ---: | ---: |
| Named header with custom links, first render | Shadow | 2 → 1 | 0.80 → 0.50 | 1.20 → 0.70 |
| Named header with custom links, first render | Light | 2 → 1 | 0.70 → 0.50 | 1.00 → 0.70 |
| Confirm with a summary item, first render | Shadow | 2 → 1 | 0.40 → 0.30 | 0.50 → 0.40 |
| Confirm with a summary item, first render | Light | 2 → 1 | 0.30 → 0.30 | 0.40 → 0.40 |
| Focused confirm outcome after a busy announcement | Shadow | 2 → 1 | 0.50 → 0.30 | 0.50 → 0.40 |
| Focused confirm outcome after a busy announcement | Light | 2 → 1 | 0.40 → 0.30 | 0.40 → 0.40 |
| Open a versioned photo with the comparison module cached | Shadow | 2 → 1 | 1.60 → 1.40 | 2.00 → 1.60 |
| Open a versioned photo with the comparison module cached | Light | 2 → 1 | 1.00 → 1.10 | 1.30 → 1.20 |

These local Chromium 158.0.8127.18 runs show a consistent reduction in host commits. The baseline logged Lit follow-up warnings for all three hosts. The updated run logged none in the profiled interactions. Timing changes are small and vary across repeated runs, so the measurements do not establish a general latency improvement. A separate warning in the nested site-page navigation suite reproduced on the baseline. Reading main navigation just before rendering lets the parent forward markup after connection and removes that warning. The regression test also covers this timing directly. The remaining `site-header-main` warning comes from the frozen pre-change fixture used to compare raw markup.

- The header derives links from its source children before the first commit. Observers still pick up changes to slot assignments and author markup. Equivalent link edits retain the rendered header. Site-name fitting still reads the rendered row on update, after font loading, and after width changes.
- Confirm derives initial row visibility from the supplied children and clears the previous live message with the state transition. The deferred announcement still lets repeated messages be read and selects the live region based on visibility when the message is written. Outcome focus and light-DOM slot placement still run after the panel renders.
- A warm lightbox prepares its comparison UI during the opening commit. A cold import and asynchronous image readiness still get later commits as needed. Dialog focus, image readiness checks and region-list placement still use rendered DOM. Viewport resize continues to debounce IIIF size changes.
