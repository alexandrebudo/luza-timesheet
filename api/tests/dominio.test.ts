import { describe, it, expect } from 'vitest';
import { Usuario, Email, CustoHora, type DadosUsuario } from '../src/dominio/usuario.js';
import { ErroDeValidacao } from '../src/dominio/erros.js';

const agora = new Date('2026-12-09T12:00:00Z');
const depois = new Date('2026-12-09T13:00:00Z');
const dados = (extra: Partial<DadosUsuario> = {}): DadosUsuario => ({
  nome: 'Camila Rocha', email: 'Camila.Rocha@Empresa.com.br', vinculo: 'PJ', perfis: ['TEAM_MEMBER'],
  jornadaDiariaMinutos: 480, ...extra,
});

function erroDe(fn: () => unknown): ErroDeValidacao {
  try { fn(); } catch (e) { if (e instanceof ErroDeValidacao) return e; throw e; }
  throw new Error('era esperado ErroDeValidacao');
}

describe('Email', () => {
  it('normaliza para minúsculas e sem espaços', () => {
    expect(Email.criar('  Ana@Empresa.COM ').valor).toBe('ana@empresa.com');
  });
  it.each(['', 'sem-arroba', 'a@b', 'a b@c.com'])('recusa e-mail inválido: "%s"', (v) => {
    expect(() => Email.criar(v)).toThrow(ErroDeValidacao);
  });
});

describe('CustoHora', () => {
  it('guarda centavos inteiros (CC-06)', () => {
    expect(CustoHora.deCentavos(15050).centavos).toBe(15050);
  });
  it.each([-1, 10.5, Number.NaN])('recusa valor inválido: %s', (v) => {
    expect(() => CustoHora.deCentavos(v)).toThrow(ErroDeValidacao);
  });
});

describe('Usuario.criar', () => {
  it('cria usuário ativo, versão 1, com e-mail normalizado', () => {
    const u = Usuario.criar('u1', dados(), agora);
    expect(u.status).toBe('ATIVO');
    expect(u.versao).toBe(1);
    expect(u.email.valor).toBe('camila.rocha@empresa.com.br');
    expect(u.criadoEm).toEqual(agora);
  });

  it('acumula todos os erros de validação de uma vez', () => {
    const e = erroDe(() => Usuario.criar('u1', dados({ nome: 'A', email: 'x', perfis: [], jornadaDiariaMinutos: 0 }), agora));
    expect(e.campos.map((c) => c.campo).sort()).toEqual(['email', 'jornadaDiariaMinutos', 'nome', 'perfis']);
  });

  it('recusa vínculo desconhecido', () => {
    const e = erroDe(() => Usuario.criar('u1', dados({ vinculo: 'ESTAGIO' as never }), agora));
    expect(e.campos[0]?.campo).toBe('vinculo');
  });

  it('recusa perfil desconhecido e perfis repetidos', () => {
    expect(erroDe(() => Usuario.criar('u1', dados({ perfis: ['DONO' as never] }), agora)).campos[0]?.campo).toBe('perfis');
    expect(erroDe(() => Usuario.criar('u1', dados({ perfis: ['PMO', 'PMO'] }), agora)).campos[0]?.campo).toBe('perfis');
  });

  it('recusa data de início inválida', () => {
    expect(erroDe(() => Usuario.criar('u1', dados({ dataInicio: '2026-02-30' }), agora)).campos[0]?.campo).toBe('dataInicio');
  });

  it('não permite ser gestor de si mesmo', () => {
    expect(erroDe(() => Usuario.criar('u1', dados({ gestorId: 'u1' }), agora)).campos[0]?.campo).toBe('gestorId');
  });
});

describe('Usuario — ciclo de vida', () => {
  it('atualizar gera nova versão e preserva o que não mudou', () => {
    const u = Usuario.criar('u1', dados({ cargo: 'Dev' }), agora);
    const v2 = u.atualizar({ cargo: 'Dev sênior' }, depois);
    expect(v2.versao).toBe(2);
    expect(v2.cargo).toBe('Dev sênior');
    expect(v2.nome).toBe('Camila Rocha');
    expect(v2.atualizadoEm).toEqual(depois);
    expect(u.cargo).toBe('Dev');
  });

  it('atualizar valida os novos dados', () => {
    const u = Usuario.criar('u1', dados(), agora);
    expect(() => u.atualizar({ email: 'ruim' }, depois)).toThrow(ErroDeValidacao);
  });

  it('inativar e reativar mudam status e versão', () => {
    const u = Usuario.criar('u1', dados(), agora);
    const i = u.inativar(depois);
    expect(i.status).toBe('INATIVO');
    expect(i.versao).toBe(2);
    expect(i.reativar(depois).status).toBe('ATIVO');
  });

  it('inativar usuário já inativo é recusado', () => {
    const i = Usuario.criar('u1', dados(), agora).inativar(depois);
    expect(() => i.inativar(depois)).toThrow(ErroDeValidacao);
  });
});
