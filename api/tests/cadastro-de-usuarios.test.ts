import { describe, it, expect, beforeEach } from 'vitest';
import { CadastroDeUsuarios } from '../src/aplicacao/cadastro-de-usuarios.js';
import { RepositorioEmMemoria } from '../src/infra/repositorio-em-memoria.js';
import { ConflitoDeVersao, EmailJaCadastrado, ErroDeValidacao, UsuarioNaoEncontrado } from '../src/dominio/erros.js';
import type { DadosUsuario } from '../src/dominio/usuario.js';

// Relógio e IDs determinísticos (DI-04, TST-07).
function montar() {
  let n = 0;
  let t = Date.parse('2026-12-09T12:00:00Z');
  const repo = new RepositorioEmMemoria();
  const cadastro = new CadastroDeUsuarios(repo, { agora: () => new Date((t += 1000)) }, { novo: () => `u${++n}` });
  return { cadastro, repo };
}
const base = (email: string, extra: Partial<DadosUsuario> = {}): DadosUsuario =>
  ({ nome: 'Pessoa Teste', email, vinculo: 'CLT', perfis: ['TEAM_MEMBER'], jornadaDiariaMinutos: 480, ...extra });

describe('CadastroDeUsuarios', () => {
  let s: ReturnType<typeof montar>;
  beforeEach(() => { s = montar(); });

  it('cadastra e obtém', async () => {
    const u = await s.cadastro.cadastrar(base('a@empresa.com'));
    expect((await s.cadastro.obter(u.id)).email.valor).toBe('a@empresa.com');
  });

  it('recusa e-mail duplicado, sem diferenciar maiúsculas', async () => {
    await s.cadastro.cadastrar(base('a@empresa.com'));
    await expect(s.cadastro.cadastrar(base('A@Empresa.com'))).rejects.toBeInstanceOf(EmailJaCadastrado);
  });

  it('exige gestor existente e ativo', async () => {
    await expect(s.cadastro.cadastrar(base('a@empresa.com', { gestorId: 'nao-existe' }))).rejects.toBeInstanceOf(ErroDeValidacao);
    const g = await s.cadastro.cadastrar(base('g@empresa.com', { perfis: ['GERENTE_PROJETO'] }));
    await s.cadastro.inativar(g.id, 1);
    await expect(s.cadastro.cadastrar(base('b@empresa.com', { gestorId: g.id }))).rejects.toThrow('o gestor está inativo');
  });

  it('atualização com versão desatualizada é recusada (lock otimista)', async () => {
    const u = await s.cadastro.cadastrar(base('a@empresa.com'));
    await s.cadastro.atualizar(u.id, { cargo: 'Dev' }, 1);
    await expect(s.cadastro.atualizar(u.id, { cargo: 'QA' }, 1)).rejects.toBeInstanceOf(ConflitoDeVersao);
    expect((await s.cadastro.obter(u.id)).cargo).toBe('Dev');
  });

  it('trocar e-mail para um já usado é recusado', async () => {
    await s.cadastro.cadastrar(base('a@empresa.com'));
    const b = await s.cadastro.cadastrar(base('b@empresa.com'));
    await expect(s.cadastro.atualizar(b.id, { email: 'a@empresa.com' }, 1)).rejects.toBeInstanceOf(EmailJaCadastrado);
  });

  it('lista com filtros, busca e paginação estável por nome', async () => {
    await s.cadastro.cadastrar(base('c@empresa.com', { nome: 'Carla' }));
    await s.cadastro.cadastrar(base('a@empresa.com', { nome: 'Ana', perfis: ['PMO'] }));
    await s.cadastro.cadastrar(base('b@empresa.com', { nome: 'Bruno' }));
    const p1 = await s.cadastro.listar({ pagina: 1, tamanho: 2 });
    expect(p1.itens.map((u) => u.nome)).toEqual(['Ana', 'Bruno']);
    expect(p1.total).toBe(3);
    expect((await s.cadastro.listar({ pagina: 2, tamanho: 2 })).itens.map((u) => u.nome)).toEqual(['Carla']);
    expect((await s.cadastro.listar({ pagina: 1, tamanho: 10, perfil: 'PMO' })).itens.map((u) => u.nome)).toEqual(['Ana']);
    expect((await s.cadastro.listar({ pagina: 1, tamanho: 10, busca: 'BRU' })).total).toBe(1);
  });

  it('exclui definitivamente (LGPD)', async () => {
    const u = await s.cadastro.cadastrar(base('a@empresa.com'));
    await s.cadastro.excluir(u.id);
    await expect(s.cadastro.obter(u.id)).rejects.toBeInstanceOf(UsuarioNaoEncontrado);
    await expect(s.cadastro.excluir(u.id)).rejects.toBeInstanceOf(UsuarioNaoEncontrado);
  });
});
