import { type APIRequestContext, expect } from '@playwright/test';

/**
 * Client d'API : le contrat est vérifié à un seul endroit.
 * Si le format change, un seul fichier casse — et il le dit clairement.
 */
export class ItemsApi {
  constructor(private readonly request: APIRequestContext, private readonly baseURL = '') {}

  async list() {
    const res = await this.request.get(`${this.baseURL}/api/items.json`);
    expect(res, 'GET /api/items.json doit répondre 200').toBeOK();
    expect(res.headers()['content-type']).toContain('application/json');
    return (await res.json()) as { source: string; items: Array<{ id: number; label: string }> };
  }
}
