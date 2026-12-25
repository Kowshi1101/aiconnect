// The five modules and the page of the Web Components, read by axe against the WCAG 2.2 AA rules it can check, in the
// light and the dark theme, in English and in Hebrew. The scans cover a visitor who needs to connect an AI,
// answered questions and the invitation to sign in that follows the last free answer.

import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { asVisitorBrowser, playFreeAnswers, playGateway, signedIn, SITE_KEY } from './playedGateway.ts';

const THEMES = ['light', 'dark'];
const LANGUAGES = ['en', 'he'];
const WCAG_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

// The free answers the played gateway gives, each asked for in turn.
const FREE_ANSWERS = 3;

const CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) '
  + 'Chrome/143.0.0.0 Safari/537.36';

// Each chat module, with the button that opens it where it starts closed.
const CHATS = [
  { module: 'panel', opener: '.aic-launcher' },
  { module: 'popup', opener: '.aic-fab' },
  { module: 'page', opener: '.aic-launcher' },
  { module: 'inline', opener: null },
];

const LOOKS = THEMES.flatMap((theme) => LANGUAGES.map((lang) => ({ theme, lang })));

// Avoid reading the half-drawn colours of a module while it is opening.
async function waitForOpening(module: Locator) {
  await module.evaluate((element) => Promise.all(element.getAnimations().map((animation) => animation.finished)));
}

async function expectNoViolation(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG_AA).analyze();
  expect(violations).toEqual([]);
}

test.describe('a visitor with the free answers', () => {
  test.use({ userAgent: CHROME });

  for (const { theme, lang } of LOOKS) {
    for (const { module, opener } of CHATS) {
      test(`the ${module} module, ${theme}, ${lang}`, async ({ page, context }) => {
        await playFreeAnswers(context, { left: FREE_ANSWERS });
        await asVisitorBrowser(page);
        await page.goto(`/?module=${module}&siteKey=${SITE_KEY}&theme=${theme}&lang=${lang}`);
        if (opener) {
          await page.locator(opener).click();
        }
        const chat = page.locator(`.aic-${module}`);
        await waitForOpening(chat);
        for (let asked = 1; asked <= FREE_ANSWERS; asked += 1) {
          await chat.getByRole('textbox').fill('A calm book');
          await chat.locator('button[type="submit"]').click();
          await expect(chat.locator('.aic-answer')).toHaveCount(asked);
          await expect(chat.locator('.aic-answer').last()).toContainText('Try Piranesi.');
        }
        await expect(chat.locator('.aic-invite')).toBeVisible();
        await expectNoViolation(page);
      });
    }

    test(`the search module, ${theme}, ${lang}`, async ({ page, context }) => {
      await playFreeAnswers(context, { left: FREE_ANSWERS });
      await asVisitorBrowser(page);
      await page.goto(`/?module=search&siteKey=${SITE_KEY}&theme=${theme}&lang=${lang}`);
      const field = page.locator('.aic-search-input');
      await field.fill('A calm book');
      await field.press('Enter');
      await expect(page.locator('.aic-search-result .aic-answer')).toContainText('Try Piranesi.');
      await expectNoViolation(page);
    });
  }
});

test.describe('a visitor who needs to connect an AI', () => {
  test.use({ userAgent: CHROME });

  for (const { theme, lang } of LOOKS) {
    for (const { module, opener } of [...CHATS, { module: 'search', opener: null }]) {
      test(`the ${module} connection step, ${theme}, ${lang}`, async ({ page }) => {
        // Without a site key, there are no free answers to hide the connection step.
        await page.goto(`/?module=${module}&theme=${theme}&lang=${lang}`);
        if (opener) {
          await page.locator(opener).click();
        }
        if (module === 'search' || module === 'inline') {
          const field = page.locator(module === 'search' ? '.aic-search-input' : '.aic-inline .aic-field-input');
          await field.fill('A calm book');
          await field.press('Enter');
        }
        const chat = page.locator(`.aic-${module}`);
        const card = chat.locator('.aic-connect-card');
        await expect(card).toBeVisible();
        await waitForOpening(chat);
        await waitForOpening(card);
        await expectNoViolation(page);
      });
    }
  }
});

for (const { theme, lang } of LOOKS) {
  test(`the page of the Web Components, ${theme}, ${lang}`, async ({ page }) => {
    await page.goto(`/elements.html?theme=${theme}&lang=${lang}`);
    await expect(page.locator('.aic-search-input').first()).toBeVisible();
    await expectNoViolation(page);

    const panel = page.locator('aiconnect-chat[variant="panel"]');
    await panel.locator('.aic-launcher').click();
    const card = panel.locator('.aic-connect-card');
    await expect(card).toBeVisible();
    await waitForOpening(panel.locator('.aic-panel'));
    await waitForOpening(card);
    await expectNoViolation(page);
  });

  test(`an answered question in the Web Components, ${theme}, ${lang}`, async ({ page, context }) => {
    await playGateway(context, { active: true });
    await signedIn(page);
    // The plain HTML page, given a site key on its script tag like a site's integration.
    await page.route(/\/elements\.html(?:\?.*)?$/, async (route) => {
      const html = await (await route.fetch()).text();
      const body = html.replace('<script src=', `<script data-site-key="${SITE_KEY}" src=`);
      await route.fulfill({ contentType: 'text/html', body });
    });
    await page.goto(`/elements.html?theme=${theme}&lang=${lang}`);
    const chat = page.locator('aiconnect-chat[variant="inline"]');
    const field = chat.locator('.aic-field-input');
    await field.fill('A calm book');
    await field.press('Enter');
    await expect(chat.locator('.aic-answer')).toHaveText('Try Piranesi.');
    await expectNoViolation(page);
  });
}
