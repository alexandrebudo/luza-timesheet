import { test, expect } from '@playwright/test';
import { abrir, linha } from './helpers.js';

test('CT-GP-01 assina Team Member disponível na atividade', async ({ page }) => {
  await abrir(page, 'gerente-projeto');
  await linha(page, 'Ana Ribeiro').getByRole('button', { name: 'Assinar' }).click();
  await expect(page.getByRole('heading', { name: 'Assinar Ana Ribeiro' })).toBeVisible();
  await page.getByRole('button', { name: 'Confirmar assinatura' }).click();
  await expect(page.getByRole('status')).toContainText('Ana Ribeiro assinado(a)');
  await expect(linha(page, 'Ana Ribeiro')).toHaveCount(0);
});

test('CT-GP-02 avisa sobrealocação ao assinar profissional sem capacidade', async ({ page }) => {
  await abrir(page, 'gerente-projeto');
  await page.getByRole('button', { name: /^Desenvolvimento frontend/ }).click();
  await linha(page, 'Pedro Alves').getByRole('button', { name: 'Assinar' }).click();
  await expect(page.getByText(/sobrealocação de \d+ h\/semana/)).toBeVisible();
});

test('CT-GP-03 reprovação exige justificativa', async ({ page }) => {
  await abrir(page, 'gerente-projeto');
  await page.getByRole('button', { name: /^Aprovações/ }).click();
  await page.getByRole('button', { name: 'Reprovar' }).first().click();
  await page.getByRole('button', { name: 'Confirmar reprovação' }).click();
  await expect(page.getByRole('alert')).toHaveText('A justificativa é obrigatória.');
  await page.getByLabel('Justificativa da reprovação *').fill('Horas acima do combinado');
  await page.getByRole('button', { name: 'Confirmar reprovação' }).click();
  await expect(page.getByRole('status')).toContainText('reprovado');
  await expect(page.locator('input[type=checkbox]')).toHaveCount(3);
});

test('CT-GP-04 aprova apontamentos em lote', async ({ page }) => {
  await abrir(page, 'gerente-projeto');
  await page.getByRole('button', { name: /^Aprovações/ }).click();
  const caixas = page.getByRole('checkbox', { name: 'Selecionar apontamento' });
  await caixas.nth(0).check();
  await caixas.nth(1).check();
  await page.getByRole('button', { name: 'Aprovar selecionados (2)' }).click();
  await expect(page.getByRole('status')).toContainText('2 apontamento(s) aprovado(s) em lote');
  await expect(caixas).toHaveCount(2);
});

test('CT-GP-05 relatório filtra por status e recalcula totais', async ({ page }) => {
  await abrir(page, 'gerente-projeto');
  await page.getByRole('button', { name: 'Relatórios' }).click();
  await page.getByLabel('Status').selectOption('Aprovado');
  const linhas = page.locator('.tr');
  await expect(linhas).toHaveCount(4);
  await expect(page.locator('.kpi').first()).toHaveText('278 h');
  await page.getByRole('button', { name: 'Exportar CSV' }).click();
  await expect(page.getByRole('status')).toContainText('4 linhas');
});
