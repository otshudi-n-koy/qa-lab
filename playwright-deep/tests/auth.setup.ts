import { test as setup, expect } from '@playwright/test';
import { LoginPage } from '../src/pages/LoginPage';
import fs from 'node:fs';

const FILE = '.auth/user.json';

setup('authentification réutilisable', async ({ page }) => {
  fs.mkdirSync('.auth', { recursive: true });
  await page.goto('/');
  const login = new LoginPage(page);
  await login.login('nkoy', 'secret');
  await login.expectLoggedIn();
  await page.context().storageState({ path: FILE });
  expect(fs.existsSync(FILE)).toBeTruthy();
});
