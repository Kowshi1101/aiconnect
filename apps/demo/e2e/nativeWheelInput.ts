// Playwright wheel input in Firefox bypasses scroll containment, so its wheel suite uses X11 input.
import { execFileSync } from 'node:child_process';
import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

export async function wheelUp(page: Page, box: Locator) {
  if (process.env.AICONNECT_X11_WHEEL !== '1') {
    await page.mouse.wheel(0, -300);
    return;
  }
  await page.bringToFront();
  await box.hover();
  const point = await box.evaluate((element) => {
    const firefox = window as unknown as Window & { mozInnerScreenX: number; mozInnerScreenY: number };
    const rect = element.getBoundingClientRect();
    const x = (Math.max(0, rect.left) + Math.min(innerWidth, rect.right)) / 2;
    const y = (Math.max(0, rect.top) + Math.min(innerHeight, rect.bottom)) / 2;
    element.removeAttribute('data-diagnostic-wheel');
    element.addEventListener('wheel', (event) => {
      const trustedUp = event instanceof WheelEvent && event.isTrusted && event.deltaY < 0;
      element.setAttribute('data-diagnostic-wheel', String(trustedUp));
    }, { once: true, passive: true });
    return {
      x: Math.round(firefox.mozInnerScreenX + x),
      y: Math.round(firefox.mozInnerScreenY + y),
      ratio: devicePixelRatio,
    };
  });
  // The workflow configures a 1x-scale X11 display, so CSS coordinates match native pixels.
  expect(point.ratio).toBe(1);
  expect(Number.isFinite(point.x) && Number.isFinite(point.y)).toBe(true);
  execFileSync('xdotool', ['mousemove', String(point.x), String(point.y), 'sleep', '0.2', 'click', '4'], {
    timeout: 5000,
  });
  // A no-scroll result is meaningful only if the real wheel event reached the intended element.
  await expect(box).toHaveAttribute('data-diagnostic-wheel', 'true');
}
