import { expect, test, type Page } from '@playwright/test';

/** Ouvre le jeu avec le point d'accès de test (?e2e) et collecte les erreurs JavaScript. */
async function openGame(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('./?e2e');
  await page.waitForFunction(() => window.__orbitHopper !== undefined);
  return errors;
}

function readState(page: Page) {
  return page.evaluate(() => {
    const g = window.__orbitHopper!;
    return { phase: g.phase, mode: g.player.mode, lives: g.lives, score: g.score };
  });
}

test('la page se charge sans erreur JavaScript', async ({ page }) => {
  const errors = await openGame(page);
  await expect(page).toHaveTitle('Orbit Hopper');
  await expect(page.locator('#game')).toBeVisible();
  await page.waitForTimeout(500); // quelques images de la boucle de jeu
  expect(errors).toEqual([]);
});

test('le canvas est réellement dessiné', async ({ page }) => {
  await openGame(page);
  await page.waitForTimeout(300);
  const info = await page.evaluate(() => {
    const c = document.querySelector<HTMLCanvasElement>('#game')!;
    const ctx = c.getContext('2d')!;
    const { data } = ctx.getImageData(0, 0, c.width, c.height);
    const colors = new Set<number>();
    for (let i = 0; i < data.length; i += 4 * 97) {
      colors.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
    }
    return { width: c.width, height: c.height, dpr: Math.min(devicePixelRatio || 1, 2), colors: colors.size };
  });
  // Taille logique 480 × 800, multipliée par la densité de pixels (plafonnée à 2).
  expect(info.width).toBe(480 * info.dpr);
  expect(info.height).toBe(800 * info.dpr);
  // Un écran vide n'aurait qu'une couleur ; fond, étoiles, planètes et texte en donnent beaucoup.
  expect(info.colors).toBeGreaterThan(20);
});

test('une action lance le joueur', async ({ page }, testInfo) => {
  await openGame(page);
  expect(await readState(page)).toMatchObject({ phase: 'ready', mode: 'orbit' });
  if (testInfo.project.name === 'mobile') {
    await page.locator('#game').tap();
  } else {
    await page.keyboard.press('Space');
  }
  expect(await readState(page)).toMatchObject({ phase: 'playing', mode: 'flight' });
});

test('la partie se termine sans vies, puis un clic relance', async ({ page }) => {
  await openGame(page);
  // Position déterministe : dernier vol, lancé vers la droite, donc hors de l'écran.
  await page.evaluate(() => {
    const g = window.__orbitHopper!;
    g.phase = 'playing';
    g.lives = 1;
    g.player = { mode: 'flight', from: 0, pos: { x: 240, y: 0 }, vel: { x: 2000, y: 0 }, time: 0 };
  });
  await page.waitForFunction(() => window.__orbitHopper!.phase === 'over');

  await page.locator('#game').click();
  expect(await readState(page)).toMatchObject({ phase: 'playing', lives: 3, score: 0 });
});

test('aucun défilement horizontal, le jeu tient dans l’écran', async ({ page }) => {
  await openGame(page);
  const m = await page.evaluate(() => {
    const r = document.querySelector('#game')!.getBoundingClientRect();
    return {
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      bottom: r.bottom,
      innerHeight: window.innerHeight,
    };
  });
  expect(m.scrollWidth).toBeLessThanOrEqual(m.innerWidth);
  expect(m.bottom).toBeLessThanOrEqual(m.innerHeight);
});
