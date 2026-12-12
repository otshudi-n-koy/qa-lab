import { test as base, expect, type Page } from '@playwright/test';
import { LoginPage } from './pages/LoginPage';
import { InventoryPage } from './pages/InventoryPage';
import { ItemsApi } from './api/client';

/**
 * Fixtures personnalisées : trois intérêts par rapport aux helpers.
 * 1. Elles se composent (inventory dépend de login dépend de page).
 * 2. Elles sont paresseuses : rien n'est créé si le test ne l'utilise pas.
 * 3. Elles ont un teardown automatique, même si le test échoue.
 */
type Fixtures = {
  loginPage: LoginPage;
  inventoryPage: InventoryPage;
  loggedInPage: Page;
  itemsApi: ItemsApi;
};

export const test = base.extend<Fixtures>({
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },

  inventoryPage: async ({ loggedInPage }, use) => {
    await use(new InventoryPage(loggedInPage));
  },

  // La session est déjà valide grâce à storageState (projet `setup`) :
  // la fixture vérifie l'état, elle ne rejoue pas la connexion.
  // Si la session casse, c'est ici que ça se voit — et pas dans les 9 tests.
  loggedInPage: async ({ page, loginPage }, use) => {
    await loginPage.open();
    await loginPage.expectLoggedIn();
    await use(page);
  },

  itemsApi: async ({ request, baseURL }, use) => {
    await use(new ItemsApi(request, baseURL ?? ''));
  },
});

export { expect };
