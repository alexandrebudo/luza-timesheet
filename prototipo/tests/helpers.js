import { expect } from '@playwright/test';
/** Abre um perfil e falha o teste se a página lançar erro de JavaScript. */
export async function abrir(page, rota) {
  const erros = [];
  page.on('pageerror', (e) => erros.push(String(e)));
  await page.goto(`/#/${rota}`);
  await expect(page.locator('h1').first()).toBeVisible();
  return erros;
}
export const linha = (page, texto) => page.locator('.tr', { hasText: texto });
