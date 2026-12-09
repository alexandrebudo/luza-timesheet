import { test, expect } from '@playwright/test';
import { abrir } from './helpers.js';

test('CT-GR-01 filtro por vínculo mostra só PJ', async ({ page }) => {
  await abrir(page, 'gerente-recursos');
  await page.getByLabel('Vínculo').selectOption('PJ');
  const linhas = page.locator('.tr');
  await expect(linhas).toHaveCount(3);
  for (const n of ['Camila Rocha', 'Pedro Alves', 'Lucas Moreira']) await expect(page.locator('.tr', { hasText: n })).toBeVisible();
});

test('CT-GR-02 alterna entre % de ocupação e horas livres e conta sobrealocados', async ({ page }) => {
  await abrir(page, 'gerente-recursos');
  await expect(page.locator('.kpi').nth(4)).toHaveText('2');
  await page.getByLabel('Exibir').selectOption('h');
  await expect(page.locator('.tr', { hasText: 'Lucas Moreira' })).toContainText('40 h');
});

test('CT-GR-03 feriado e férias reduzem a capacidade', async ({ page }) => {
  await abrir(page, 'gerente-recursos');
  await expect(page.locator('.tr', { hasText: 'Diego Martins' })).toContainText('Férias');
});
