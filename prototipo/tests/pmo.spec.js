import { test, expect } from '@playwright/test';
import { abrir } from './helpers.js';

test('CT-PMO-01 novo projeto exige campos obrigatórios', async ({ page }) => {
  await abrir(page, 'pmo');
  await page.getByRole('button', { name: '+ Novo projeto' }).click();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('alert')).toHaveText('Preencha nome, cliente, início e término.');
});

test('CT-PMO-02 término anterior ao início é recusado', async ({ page }) => {
  await abrir(page, 'pmo');
  await page.getByRole('button', { name: '+ Novo projeto' }).click();
  await page.getByLabel('Nome do projeto *').fill('Projeto Datas');
  await page.getByLabel('Cliente *').selectOption('Banco Alfa');
  await page.getByLabel('Início *').fill('2027-03-01');
  await page.getByLabel('Término *').fill('2027-01-01');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('alert')).toHaveText('O término deve ser posterior ao início.');
});

test('CT-PMO-03 cria projeto em 3 passos e cai nas atividades, sem linha de base', async ({ page }) => {
  await abrir(page, 'pmo');
  await page.getByRole('button', { name: '+ Novo projeto' }).click();
  await page.getByLabel('Nome do projeto *').fill('Cockpit de Seguros');
  await page.getByLabel('Cliente *').selectOption('Seguradora Gama');
  await page.getByLabel('Início *').fill('2027-02-01');
  await page.getByLabel('Término *').fill('2027-07-30');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByLabel('Orçamento de horas').fill('1200');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByText('Cockpit de Seguros').first()).toBeVisible();
  await page.getByRole('button', { name: 'Criar projeto' }).click();
  await expect(page.getByRole('status')).toContainText('criado');
  await expect(page.getByRole('heading', { name: 'Cockpit de Seguros' })).toBeVisible();
  await expect(page.getByText('Sem linha de base').first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Atividades e estimativas' })).toBeVisible();
});

test('CT-PMO-04 nova linha de base exige motivo e substitui a vigente', async ({ page }) => {
  await abrir(page, 'pmo');
  await page.getByRole('button', { name: 'Portal de Investimentos' }).click();
  await page.getByRole('tab', { name: 'Linha de base' }).click();
  await page.getByRole('button', { name: 'Criar v3' }).click();
  await page.getByRole('button', { name: 'Congelar como v3' }).click();
  await expect(page.getByRole('alert')).toHaveText('Informe o motivo da nova linha de base.');
  await page.getByLabel('Motivo / solicitação de mudança *').fill('CR-04 — inclusão do módulo de câmbio');
  await page.getByRole('button', { name: 'Congelar como v3' }).click();
  await expect(page.getByRole('status')).toContainText('v3 congelada');
  await expect(page.getByText('Linha de base v3 vigente')).toBeVisible();
  await expect(page.getByText('CR-03 — inclusão do módulo de renda fixa').locator('..')).toContainText('Substituída');
});

test('CT-PMO-05 desvio entre plano e linha de base é recalculado ao editar horas', async ({ page }) => {
  await abrir(page, 'pmo');
  await page.getByRole('button', { name: 'Portal de Investimentos' }).click();
  await page.getByRole('tab', { name: 'Atividades' }).click();
  await page.getByLabel('Horas planejadas').first().fill('420');
  await page.getByRole('tab', { name: 'Linha de base' }).click();
  await expect(page.locator('.tr', { hasText: 'Discovery e especificação' })).toContainText('+31.3%');
});
