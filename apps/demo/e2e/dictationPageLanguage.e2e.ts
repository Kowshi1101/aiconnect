// The language the browser's speech recognition hears on a page in a language the modules do not ship, whose
// `<html lang>` names it, and on a page in one of theirs. The recognition is played and keeps the language it was
// given, on Chromium's fake microphone.

import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

test.use({
  launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] },
  permissions: ['microphone'],
  locale: 'en-GB',
});

type HeardWindow = Window & { heardLanguages: string[] };

// Records the language of each recognition that starts, and sets the page's language as a site's own HTML does.
async function playPage(page: Page, pageLanguage: string) {
  await page.addInitScript((language) => {
    const heardLanguages: string[] = [];
    class PlayedRecognition {
      lang = '';
      onend: (() => void) | null = null;
      start() {
        heardLanguages.push(this.lang);
      }
      stop() {
        setTimeout(() => this.onend?.());
      }
      abort() {
        setTimeout(() => this.onend?.());
      }
    }
    Object.assign(window, {
      heardLanguages, SpeechRecognition: PlayedRecognition, webkitSpeechRecognition: PlayedRecognition,
    });
    document.addEventListener('DOMContentLoaded', () => {
      document.documentElement.lang = language;
    });
  }, pageLanguage);
}

for (const [pageLanguage, heard] of [['am', 'am-ET'], ['pt-BR', 'pt-BR'], ['en', 'en-GB']]) {
  test(`a page in ${pageLanguage} is dictated in ${heard}`, async ({ page }) => {
    await playPage(page, pageLanguage);
    await page.goto('/?module=inline&attachments');
    await page.getByRole('button', { name: 'Dictate' }).click();
    await expect.poll(() => page.evaluate(() => (window as unknown as HeardWindow).heardLanguages)).toEqual([heard]);
  });
}
