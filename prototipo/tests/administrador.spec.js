import { test, expect } from '@playwright/test';
import { abrir, linha } from './helpers.js';

test.describe('Administrador — usuários', () => {
  test('CT-ADM-01 cria usuário com perfil e grupo e ele aparece na lista', async ({ page }) => {
    await abrir(page, 'admin');
    await page.getByRole('button', { name: '+ Novo usuário' }).click();
    const d = page.getByRole('dialog');
    await d.getByLabel('Nome completo').fill('Renata Souza');
    await d.getByLabel('E-mail corporativo').fill('renata.souza@empresa.com.br');
    await d.getByLabel('Vínculo').selectOption('PJ');
    await d.getByLabel('PMO', { exact: true }).check();
    await d.getByLabel(/^Squad Dados/).check();
    await d.getByRole('button', { name: 'Salvar usuário' }).click();
    await expect(page.getByRole('status')).toContainText('Usuário criado');
    const r = linha(page, 'Renata Souza');
    await expect(r).toContainText('PJ');
    await expect(r).toContainText('PMO');
    await expect(r).toContainText('Squad Dados');
    await expect(page.getByText('9 de 9 usuários')).toBeVisible();
  });

  test('CT-ADM-02 recusa e-mail inválido e não cria usuário', async ({ page }) => {
    await abrir(page, 'admin');
    await page.getByRole('button', { name: '+ Novo usuário' }).click();
    const d = page.getByRole('dialog');
    await d.getByLabel('Nome completo').fill('Sem Email');
    await d.getByLabel('E-mail corporativo').fill('sem-arroba');
    await d.getByRole('button', { name: 'Salvar usuário' }).click();
    await expect(d.getByRole('alert')).toHaveText('Informe um e-mail válido.');
    await d.getByRole('button', { name: 'Cancelar' }).click();
    await expect(page.getByText('8 de 8 usuários')).toBeVisible();
  });

  test('CT-ADM-03 recusa e-mail já cadastrado', async ({ page }) => {
    await abrir(page, 'admin');
    await page.getByRole('button', { name: '+ Novo usuário' }).click();
    const d = page.getByRole('dialog');
    await d.getByLabel('Nome completo').fill('Duplicado');
    await d.getByLabel('E-mail corporativo').fill('bruno.tavares@empresa.com.br');
    await d.getByRole('button', { name: 'Salvar usuário' }).click();
    await expect(d.getByRole('alert')).toHaveText('Já existe um usuário com este e-mail.');
  });

  test('CT-ADM-04 exige ao menos um perfil', async ({ page }) => {
    await abrir(page, 'admin');
    await page.getByRole('button', { name: '+ Novo usuário' }).click();
    const d = page.getByRole('dialog');
    await d.getByLabel('Nome completo').fill('Sem Perfil');
    await d.getByLabel('E-mail corporativo').fill('sem.perfil@empresa.com.br');
    await d.getByLabel('Team Member').uncheck();
    await d.getByRole('button', { name: 'Salvar usuário' }).click();
    await expect(d.getByRole('alert')).toHaveText('Atribua ao menos um perfil.');
  });

  test('CT-ADM-05 edição de usuário altera o vínculo', async ({ page }) => {
    await abrir(page, 'admin');
    await linha(page, 'Diego Martins').getByRole('button', { name: 'Editar' }).click();
    const d = page.getByRole('dialog', { name: 'Editar usuário' });
    await d.getByLabel('Vínculo').selectOption('PJ');
    await d.getByRole('button', { name: 'Salvar usuário' }).click();
    await expect(linha(page, 'Diego Martins')).toContainText('PJ');
  });
});

test.describe('Administrador — grupos e hierarquia', () => {
  test('CT-ADM-06 grupo não pode ter um descendente como pai (evita ciclo)', async ({ page }) => {
    await abrir(page, 'admin');
    await page.getByRole('button', { name: 'Grupos e hierarquia' }).click();
    await page.getByRole('button', { name: /^Diretoria de Tecnologia/ }).first().click();
    const pais = page.locator('.lbl', { hasText: 'Grupo pai' }).getByRole('button');
    await expect(pais).toHaveText(['Nenhum (raiz)', 'Empresa', 'PMO Corporativo']);
  });

  test('CT-ADM-07 mover grupo para outro pai atualiza o caminho', async ({ page }) => {
    await abrir(page, 'admin');
    await page.getByRole('button', { name: 'Grupos e hierarquia' }).click();
    await page.getByRole('button', { name: /^Squad Dados/ }).first().click();
    await page.locator('.lbl', { hasText: 'Grupo pai' }).getByRole('button', { name: 'Delivery Varejo', exact: true }).click();
    await expect(page.getByText('Empresa  ›  Diretoria de Tecnologia  ›  Delivery Varejo  ›  Squad Dados')).toBeVisible();
  });

  test('CT-ADM-08 adicionar e remover membro do grupo', async ({ page }) => {
    await abrir(page, 'admin');
    await page.getByRole('button', { name: 'Grupos e hierarquia' }).click();
    await page.getByRole('button', { name: '+ Camila Rocha' }).click();
    await expect(page.getByText('Membros (2)')).toBeVisible();
    await page.locator('div', { hasText: /^Camila Rocha/ }).getByRole('button', { name: 'Remover' }).last().click();
    await expect(page.getByText('Membros (1)')).toBeVisible();
  });
});
