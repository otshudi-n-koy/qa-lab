import { type Page, type Locator, expect } from '@playwright/test';

export class InventoryPage {
  readonly items: Locator;
  readonly filter: Locator;
  readonly detail: Locator;
  readonly load: Locator;

  constructor(private readonly page: Page) {
    this.items = page.getByRole('list', { name: 'articles' }).getByRole('listitem');
    this.filter = page.getByLabel('Filtrer');
    this.detail = page.locator('#detail');
    this.load = page.getByRole('button', { name: 'Charger les détails' });
  }

  async expectCount(n: number) {
    await expect(this.items).toHaveCount(n);
  }

  async filterBy(q: string) {
    await this.filter.fill(q);
  }

  async expectVisibleLabels(labels: string[]) {
    for (const l of labels) {
      await expect(this.items.filter({ hasText: l })).toBeVisible();
    }
  }

  async loadDetails() {
    await this.load.click();
  }
}
