// Diagnostic only: check Playwright's native wheel dispatch independently of AI Connect.
import { expect, test } from '@playwright/test';
import { wheelUp } from './nativeWheelInput.ts';

for (const overflow of [false, true]) {
  test(`native scroll containment in a plain ${overflow ? 'overflowing' : 'empty'} element`, async ({ page }) => {
    await page.setContent(`<style>
      body { height: 2200px; margin: 0; }
      #scroller { position: fixed; left: 50px; top: 50px; width: 300px; height: 180px;
        overflow: auto; overscroll-behavior: contain; background: white; }
      #child { height: ${overflow ? 600 : 20}px; }
      </style><div id="scroller"><div id="child">Wheel target</div></div>`);
    const box = page.locator('#scroller');
    await expect(box).toHaveCSS('overscroll-behavior-y', 'contain');
    expect(await box.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(overflow);
    await page.evaluate(() => window.scrollTo(0, 1000));
    await box.hover();
    await wheelUp(page, box);
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => window.scrollY)).toBe(1000);

    await box.evaluate((element) => { element.style.overscrollBehavior = 'auto'; });
    await expect(box).toHaveCSS('overscroll-behavior-y', 'auto');
    await wheelUp(page, box);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(1000);
  });
}
