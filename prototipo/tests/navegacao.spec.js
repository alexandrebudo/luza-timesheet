import { test, expect } from '@playwright/test';
import { abrir } from './helpers.js';

test('CT-NAV-01 seletor "Ver como" navega pelos 5 perfis sem erro de JavaScript', async ({ page }) => {
  const erros = await abrir(page, 'admin');
  const nav = page.getByRole('navigation', { name: 'Ver como perfil' });
  const esperado = [['PMO', 'Projetos'], ['Gerente de Projeto', 'Atividades e equipe'], ['Team Member', 'Timesheet'], ['Gerente de Recursos', 'Disponibilidade de recursos'], ['Administrador', 'Usuários']];
  for (const [perfil, titulo] of esperado) {
    await nav.getByRole('link', { name: perfil, exact: true }).click();
    await expect(page.locator('h1').first()).toHaveText(titulo);
  }
  expect(erros).toEqual([]);
});
