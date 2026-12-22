import { test as base } from '@playwright/test';

export const test = base.extend<{ mobileEmulation: boolean }>({
  mobileEmulation: [false, { option: true }],
  // Firefox supports a narrow viewport and touch, but not Playwright's mobile emulation flag.
  isMobile: async ({ browserName, mobileEmulation }, run) => {
    await run(browserName !== 'firefox' && mobileEmulation);
  },
});
