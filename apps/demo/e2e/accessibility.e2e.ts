
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { asVisitorBrowser, playFreeAnswers, SITE_KEY } from './playedGateway.ts';

const MODULES = ['panel', 'popup', 'inline', 'page', 'search'] as const;
const THEMES = ['light', 'dark'] as const;
const LANGUAGES = ['en', 'he'] as const;

const CHROME =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';

async function askQuestion(page: Page, module: typeof MODULES[number]) {
  if (module === 'search') {
    await page.getByRole('searchbox').first().fill('A calm book');
  } else {
    await page.getByRole('textbox').first().fill('A calm book');
  }

  await page.locator('button[type="submit"]').last().click();

  await expect(page.locator('.aic-answer').last()).toContainText('Try Piranesi.');
}

async function checkAccessibility(page: Page, label: string) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();

  expect(results.violations, `${label}: accessibility violations`).toEqual([]);
}


test.describe('WCAG 2.2 AA accessibility', () => {
  test.use({ userAgent: CHROME });

  for (const module of MODULES) {
    for (const theme of THEMES) {
      for (const lang of LANGUAGES) {
        test(`${module} - ${theme} - ${lang}`, async ({ page, context }) => {
          await playFreeAnswers(context, { left: 3 });
          await asVisitorBrowser(page);

          await page.goto(
            `/?module=${module}&siteKey=${SITE_KEY}&theme=${theme}&lang=${lang}`,
          );

          const opener = {
            popup: '.aic-fab',
            panel: '.aic-launcher',
            page: '.aic-launcher',
            inline: null,
            search: null,
          }[module];

          if (opener) {
            await page.locator(opener).click();
          }

          if (module !== 'search') {
            const moduleLocator = page.locator(`.aic-${module}`);
            await moduleLocator.evaluate((element) =>
              Promise.all(
                element.getAnimations().map((animation) => animation.finished),
              ),
            );
          }

          if (module === 'search') {
            await askQuestion(page, module);
            await expect(
              page.locator('.aic-search-result .aic-answer'),
            ).toContainText('Try Piranesi.');
          } else {
            await askQuestion(page, module);
            await askQuestion(page, module);
            await askQuestion(page, module);

            await expect(page.locator('.aic-answer')).toHaveCount(3);
            await expect(page.locator('.aic-invite')).toBeVisible();
          }

          await checkAccessibility(page, `${module}-${theme}-${lang}`);
        });
      }
    }
  }

  for (const theme of THEMES) {
    for (const lang of LANGUAGES) {
      test(`elements - ${theme} - ${lang}`, async ({ page }) => {
        await page.goto(`/elements.html?theme=${theme}&lang=${lang}`);
        await checkAccessibility(page, `elements-${theme}-${lang}`);
      });
    }
  }
});
