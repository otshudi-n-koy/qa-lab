import { test, expect } from '../src/fixtures';

/**
 * Mock réseau : on ne teste plus « le serveur répond bien », on teste
 * « l'écran se comporte bien quand le serveur répond ceci ».
 */
test.describe('comportement face aux réponses serveur', () => {
  test('affiche la source quand le serveur répond', async ({ page, inventoryPage }) => {
    await page.route('**/api/items.json', route =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ source: 'mock', items: [{ id: 9, label: 'Simulé' }] }),
      }),
    );
    await inventoryPage.loadDetails();
    await expect(inventoryPage.detail).toHaveText('Source : mock — 1 article(s)');
  });

  test('affiche une erreur quand le serveur tombe', async ({ page, inventoryPage }) => {
    await page.route('**/api/items.json', route => route.fulfill({ status: 500, body: 'boom' }));
    await inventoryPage.loadDetails();
    await expect(inventoryPage.detail).toHaveText('Erreur de chargement');
  });

  test('affiche une erreur quand la réponse est illisible', async ({ page, inventoryPage }) => {
    await page.route('**/api/items.json', route =>
      route.fulfill({ status: 200, contentType: 'application/json', body: '{pas du json' }),
    );
    await inventoryPage.loadDetails();
    await expect(inventoryPage.detail).toHaveText('Erreur de chargement');
  });
});
