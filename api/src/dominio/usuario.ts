import { ErroDeValidacao, type ErroDeCampo } from './erros.js';

export const VINCULOS = ['CLT', 'PJ'] as const;
export type Vinculo = (typeof VINCULOS)[number];

export const PERFIS = ['ADMINISTRADOR', 'PMO', 'GERENTE_PROJETO', 'TEAM_MEMBER', 'GERENTE_RECURSOS'] as const;
export type Perfil = (typeof PERFIS)[number];

export type StatusUsuario = 'ATIVO' | 'INATIVO';

/** E-mail corporativo, normalizado na construção (CC-05). */
export class Email {
  private constructor(readonly valor: string) {}
  static criar(bruto: string): Email {
    const v = String(bruto ?? '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) || v.length > 254) throw ErroDeValidacao.de('email', 'e-mail inválido');
    return new Email(v);
  }
}

/** Custo por hora em centavos inteiros; nunca ponto flutuante (CC-06). */
export class CustoHora {
  private constructor(readonly centavos: number) {}
  static deCentavos(c: number): CustoHora {
    if (!Number.isInteger(c) || c < 0) throw ErroDeValidacao.de('custoHoraCentavos', 'deve ser um inteiro de centavos, maior ou igual a zero');
    return new CustoHora(c);
  }
}

/** Dados de cadastro de um usuário (campos de PSA). */
export interface DadosUsuario {
  nome: string;
  email: string;
  vinculo: Vinculo;
  perfis: Perfil[];
  jornadaDiariaMinutos: number;
  cargo?: string | null;
  unidadeNegocio?: string | null;
  gestorId?: string | null;
  centroCusto?: string | null;
  custoHoraCentavos?: number | null;
  dataInicio?: string | null;
}

interface Estado {
  id: string; nome: string; email: Email; vinculo: Vinculo; perfis: Perfil[]; jornadaDiariaMinutos: number;
  cargo: string | null; unidadeNegocio: string | null; gestorId: string | null; centroCusto: string | null;
  custoHora: CustoHora | null; dataInicio: string | null; status: StatusUsuario; versao: number; criadoEm: Date; atualizadoEm: Date;
}

const opcional = (v: string | null | undefined): string | null => {
  const t = typeof v === 'string' ? v.trim() : '';
  return t ? t : null;
};

function dataValida(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const d = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso;
}

function validar(id: string, d: DadosUsuario): Omit<Estado, 'id' | 'status' | 'versao' | 'criadoEm' | 'atualizadoEm'> {
  const erros: ErroDeCampo[] = [];
  const nome = String(d.nome ?? '').trim();
  if (nome.length < 2 || nome.length > 120) erros.push({ campo: 'nome', mensagem: 'deve ter entre 2 e 120 caracteres' });

  let email: Email | null = null;
  try { email = Email.criar(d.email); } catch (e) { if (e instanceof ErroDeValidacao) erros.push(...e.campos); else throw e; }

  if (!VINCULOS.includes(d.vinculo)) erros.push({ campo: 'vinculo', mensagem: `deve ser um de: ${VINCULOS.join(', ')}` });

  const perfis = Array.isArray(d.perfis) ? d.perfis : [];
  if (perfis.length === 0) erros.push({ campo: 'perfis', mensagem: 'informe ao menos um perfil' });
  else if (perfis.some((p) => !PERFIS.includes(p))) erros.push({ campo: 'perfis', mensagem: `perfis válidos: ${PERFIS.join(', ')}` });
  else if (new Set(perfis).size !== perfis.length) erros.push({ campo: 'perfis', mensagem: 'perfis repetidos' });

  const jornada = d.jornadaDiariaMinutos;
  if (!Number.isInteger(jornada) || jornada < 60 || jornada > 720) erros.push({ campo: 'jornadaDiariaMinutos', mensagem: 'deve ser um inteiro entre 60 e 720' });

  let custoHora: CustoHora | null = null;
  if (d.custoHoraCentavos != null) {
    try { custoHora = CustoHora.deCentavos(d.custoHoraCentavos); } catch (e) { if (e instanceof ErroDeValidacao) erros.push(...e.campos); else throw e; }
  }

  const dataInicio = opcional(d.dataInicio);
  if (dataInicio && !dataValida(dataInicio)) erros.push({ campo: 'dataInicio', mensagem: 'data inválida (use AAAA-MM-DD)' });

  const gestorId = opcional(d.gestorId);
  if (gestorId && gestorId === id) erros.push({ campo: 'gestorId', mensagem: 'o usuário não pode ser gestor de si mesmo' });

  if (erros.length) throw new ErroDeValidacao(erros);
  return {
    nome, email: email as Email, vinculo: d.vinculo, perfis: [...perfis], jornadaDiariaMinutos: jornada,
    cargo: opcional(d.cargo), unidadeNegocio: opcional(d.unidadeNegocio), gestorId, centroCusto: opcional(d.centroCusto),
    custoHora, dataInicio,
  };
}

/** Usuário do Timesheet. Imutável: cada mudança devolve uma nova versão (lock otimista, TXD-04). */
export class Usuario {
  private constructor(private readonly s: Estado) {}

  static criar(id: string, dados: DadosUsuario, agora: Date): Usuario {
    return new Usuario({ id, ...validar(id, dados), status: 'ATIVO', versao: 1, criadoEm: agora, atualizadoEm: agora });
  }

  /** Reconstrói a partir da persistência, sem gerar nova versão. */
  static restaurar(estado: Estado): Usuario { return new Usuario({ ...estado, perfis: [...estado.perfis] }); }

  get id() { return this.s.id; }
  get nome() { return this.s.nome; }
  get email() { return this.s.email; }
  get vinculo() { return this.s.vinculo; }
  get perfis(): readonly Perfil[] { return this.s.perfis; }
  get jornadaDiariaMinutos() { return this.s.jornadaDiariaMinutos; }
  get cargo() { return this.s.cargo; }
  get unidadeNegocio() { return this.s.unidadeNegocio; }
  get gestorId() { return this.s.gestorId; }
  get centroCusto() { return this.s.centroCusto; }
  get custoHora() { return this.s.custoHora; }
  get dataInicio() { return this.s.dataInicio; }
  get status() { return this.s.status; }
  get versao() { return this.s.versao; }
  get criadoEm() { return this.s.criadoEm; }
  get atualizadoEm() { return this.s.atualizadoEm; }

  dados(): DadosUsuario {
    return {
      nome: this.nome, email: this.email.valor, vinculo: this.vinculo, perfis: [...this.perfis], jornadaDiariaMinutos: this.jornadaDiariaMinutos,
      cargo: this.cargo, unidadeNegocio: this.unidadeNegocio, gestorId: this.gestorId, centroCusto: this.centroCusto,
      custoHoraCentavos: this.custoHora?.centavos ?? null, dataInicio: this.dataInicio,
    };
  }

  estado(): Estado { return { ...this.s, perfis: [...this.s.perfis] }; }

  atualizar(alteracoes: Partial<DadosUsuario>, agora: Date): Usuario {
    const validos = validar(this.id, { ...this.dados(), ...alteracoes });
    return new Usuario({ ...this.s, ...validos, versao: this.versao + 1, atualizadoEm: agora });
  }

  inativar(agora: Date): Usuario {
    if (this.status === 'INATIVO') throw ErroDeValidacao.de('status', 'o usuário já está inativo');
    return new Usuario({ ...this.s, status: 'INATIVO', versao: this.versao + 1, atualizadoEm: agora });
  }

  reativar(agora: Date): Usuario {
    if (this.status === 'ATIVO') throw ErroDeValidacao.de('status', 'o usuário já está ativo');
    return new Usuario({ ...this.s, status: 'ATIVO', versao: this.versao + 1, atualizadoEm: agora });
  }
}

export type EstadoUsuario = Estado;
