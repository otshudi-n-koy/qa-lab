import { test, expect } from '../src/fixtures';

test.describe('contrat API', () => {
  test('le format de la réponse est celui attendu', async ({ itemsApi }) => {
    const data = await itemsApi.list();
    expect(data.source).toBe('reel');
    expect(data.items).toHaveLength(3);
    expect(data.items[0]).toMatchObject({ id: 1, label: expect.any(String) });
  });
});
