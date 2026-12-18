import { expect } from '@playwright/test';
/** Abre um perfil e falha o teste se a página lançar erro de JavaScript. */
export async function abrir(page, rota) {
  const erros = [];
  page.on('pageerror', (e) => erros.push(String(e)));
  // Bloqueios da Content-Security-Policy aparecem só no console: contam como erro.
  page.on('console', (m) => { if (m.type() === 'error' && /Content Security Policy/i.test(m.text())) erros.push(m.text()); });
  await page.goto(`/#/${rota}`);
  await expect(page.locator('h1').first()).toBeVisible();
  return erros;
}
export const linha = (page, texto) => page.locator('.tr', { hasText: texto });
