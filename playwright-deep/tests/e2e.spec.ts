import { test, expect } from '../src/fixtures';

test.describe('parcours connecté', () => {
  test('la liste affiche les trois articles', async ({ inventoryPage }) => {
    await inventoryPage.expectCount(3);
  });

  test('le filtre réduit la liste', async ({ inventoryPage }) => {
    await inventoryPage.filterBy('capteur');
    await inventoryPage.expectVisibleLabels(['Capteur A', 'Capteur B']);
    await expect(inventoryPage.items.filter({ hasText: 'Sonde C' })).toBeHidden();
  });

  test('la session survit au rechargement', async ({ page, inventoryPage }) => {
    await page.reload();
    await expect(page.getByRole('region', { name: 'inventaire' })).toBeVisible();
    await inventoryPage.expectCount(3);
  });
});

test.describe('parcours non connecté', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('un mot de passe faux affiche une erreur', async ({ page }) => {
    const { LoginPage } = await import('../src/pages/LoginPage');
    const login = new LoginPage(page);
    await login.open();
    await login.login('nkoy', 'faux');
    await expect(login.error).toBeVisible();
  });
});
