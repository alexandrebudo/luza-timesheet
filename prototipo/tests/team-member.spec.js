import { test, expect } from '@playwright/test';
import { abrir } from './helpers.js';

test('CT-TM-01 dias fora do período da assinatura ficam bloqueados', async ({ page }) => {
  await abrir(page, 'team-member');
  await expect(page.getByLabel('Testes integrados — Seg 07')).toBeDisabled();
  await expect(page.getByLabel('Testes integrados — Qui 10')).toBeEnabled();
});

test('CT-TM-02 totais por atividade e por dia acompanham o apontamento (h:mm e decimal)', async ({ page }) => {
  await abrir(page, 'team-member');
  await page.getByLabel('Desenvolvimento backend — Qua 09').fill('6:30');
  await page.getByLabel('Trilha FDE — Qua 09').fill('1,5');
  await expect(page.locator('.tr', { hasText: 'Desenvolvimento backend' })).toContainText('18:00');
  await expect(page.locator('.tr', { hasText: 'Total do dia' })).toContainText('8:00');
});

test('CT-TM-03 não submete semana com dia acima do limite diário; corrige e submete', async ({ page }) => {
  await abrir(page, 'team-member');
  const quinta = page.getByLabel('Desenvolvimento backend — Qui 10');
  await quinta.fill('13');
  await page.getByRole('button', { name: 'Submeter semana' }).click();
  await expect(page.getByRole('alert')).toContainText('Qui 10');
  await quinta.fill('8');
  await page.getByRole('button', { name: 'Submeter semana' }).click();
  await expect(page.getByRole('status')).toContainText('Semana submetida');
  await expect(page.getByText('Aguardando aprovação').first()).toBeVisible();
  await expect(quinta).toBeDisabled();
  await page.getByRole('button', { name: 'Retirar envio' }).click();
  await expect(quinta).toBeEnabled();
});

test('CT-TM-04 Minhas atividades mostra só as atividades assinadas', async ({ page }) => {
  await abrir(page, 'team-member');
  await page.getByRole('button', { name: 'Minhas atividades' }).click();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Desenvolvimento backend', 'Testes integrados', 'Trilha FDE', 'Guilda de Backend']);
  await expect(page.getByText('Começa em 10/12/26')).toBeVisible();
});
