import { type Page, type Locator, expect } from '@playwright/test';

/**
 * Page Object : les sélecteurs et les intentions, pas les clics éparpillés.
 * Règle : un test ne doit jamais contenir de sélecteur CSS.
 */
export class LoginPage {
  readonly user: Locator;
  readonly pass: Locator;
  readonly submit: Locator;
  readonly error: Locator;

  constructor(private readonly page: Page) {
    this.user = page.getByLabel('Utilisateur');
    this.pass = page.getByLabel('Mot de passe');
    this.submit = page.getByRole('button', { name: 'Se connecter' });
    this.error = page.getByRole('alert');
  }

  async open() {
    await this.page.goto('/');
  }

  async login(user: string, pass: string) {
    await this.user.fill(user);
    await this.pass.fill(pass);
    await this.submit.click();
  }

  async expectLoggedIn() {
    await expect(this.page.getByRole('region', { name: 'inventaire' })).toBeVisible();
  }
}
