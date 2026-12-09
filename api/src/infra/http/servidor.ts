import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { CadastroDeUsuarios } from '../../aplicacao/cadastro-de-usuarios.js';
import type { RepositorioDeUsuarios } from '../../aplicacao/portas.js';
import { PERFIS, type DadosUsuario, type Perfil, type Usuario } from '../../dominio/usuario.js';
import { ConflitoDeVersao, EmailJaCadastrado, ErroDeValidacao, UsuarioNaoEncontrado } from '../../dominio/erros.js';

export interface Dependencias {
  cadastro: CadastroDeUsuarios;
  repositorio: RepositorioDeUsuarios;
  openapi?: string;
  logger?: boolean;
}

/** Representação pública do usuário (API-04: não expõe a entidade). */
function paraDto(u: Usuario) {
  return {
    id: u.id, nome: u.nome, email: u.email.valor, vinculo: u.vinculo, perfis: [...u.perfis], status: u.status,
    jornadaDiariaMinutos: u.jornadaDiariaMinutos, cargo: u.cargo, unidadeNegocio: u.unidadeNegocio, gestorId: u.gestorId,
    centroCusto: u.centroCusto, custoHoraCentavos: u.custoHora?.centavos ?? null, dataInicio: u.dataInicio,
    versao: u.versao, criadoEm: u.criadoEm.toISOString(), atualizadoEm: u.atualizadoEm.toISOString(),
  };
}

/** Problem Details (RFC 9457, API-02). */
function problema(reply: FastifyReply, status: number, titulo: string, detalhe: string, extra: Record<string, unknown> = {}) {
  return reply.code(status).type('application/problem+json').send({
    type: `https://luza.com.br/problemas/${titulo.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-')}`,
    title: titulo, status, detail: detalhe, instance: reply.request.url, correlationId: reply.request.id, ...extra,
  });
}

const CAMPOS_PERMITIDOS = ['nome', 'email', 'vinculo', 'perfis', 'jornadaDiariaMinutos', 'cargo', 'unidadeNegocio', 'gestorId', 'centroCusto', 'custoHoraCentavos', 'dataInicio'] as const;

function corpoDeUsuario(corpo: unknown, parcial: boolean): Partial<DadosUsuario> {
  if (typeof corpo !== 'object' || corpo === null || Array.isArray(corpo)) throw ErroDeValidacao.de('corpo', 'envie um objeto JSON');
  const desconhecidos = Object.keys(corpo).filter((k) => !(CAMPOS_PERMITIDOS as readonly string[]).includes(k));
  if (desconhecidos.length) throw new ErroDeValidacao(desconhecidos.map((c) => ({ campo: c, mensagem: 'campo desconhecido' })));
  const dados = corpo as Partial<DadosUsuario>;
  if (!parcial) {
    const faltando = (['nome', 'email', 'vinculo', 'perfis', 'jornadaDiariaMinutos'] as const).filter((k) => dados[k] === undefined);
    if (faltando.length) throw new ErroDeValidacao(faltando.map((c) => ({ campo: c, mensagem: 'obrigatório' })));
  }
  return dados;
}

/** Versão esperada vem do cabeçalho If-Match (ETag W/"<versao>"); obrigatória para alterar (TXD-04). */
function versaoDoIfMatch(req: FastifyRequest): number | null {
  const v = req.headers['if-match'];
  if (typeof v !== 'string') return null;
  const m = v.match(/^(?:W\/)?"?(\d+)"?$/);
  return m ? Number(m[1]) : NaN;
}

export function criarServidor(deps: Dependencias): FastifyInstance {
  const app = Fastify({
    bodyLimit: 16 * 1024,
    genReqId: (req) => (typeof req.headers['x-correlation-id'] === 'string' && req.headers['x-correlation-id'].length <= 100 ? req.headers['x-correlation-id'] : randomUUID()),
    // LOG-01/LOG-04: JSON estruturado; nada de corpo, query ou cabeçalhos (podem conter dados pessoais).
    logger: deps.logger === false ? false : {
      messageKey: 'message',
      formatters: { level: (label) => ({ severity: label.toUpperCase() }) },
      serializers: {
        req: (r) => ({ method: r.method, route: r.routeOptions?.url ?? 'desconhecida', traceparent: r.headers?.traceparent }),
        res: (r) => ({ statusCode: r.statusCode }),
      },
    },
  });

  app.addHook('onSend', async (req, reply) => { reply.header('x-correlation-id', req.id); });

  app.setErrorHandler((erro, req, reply) => {
    if (erro instanceof ErroDeValidacao) return problema(reply, 422, 'Dados inválidos', erro.message, { erros: erro.campos });
    if (erro instanceof UsuarioNaoEncontrado) return problema(reply, 404, 'Não encontrado', erro.message);
    if (erro instanceof EmailJaCadastrado) return problema(reply, 409, 'E-mail já cadastrado', erro.message);
    if (erro instanceof ConflitoDeVersao) return problema(reply, 412, 'Conflito de versão', erro.message, { versaoAtual: erro.atual });
    const e = erro as { statusCode?: number; code?: string; message?: string };
    if (e.statusCode && e.statusCode < 500) return problema(reply, e.statusCode, 'Requisição inválida', e.code === 'FST_ERR_CTP_BODY_TOO_LARGE' ? 'corpo maior que 16 KB' : 'requisição malformada');
    req.log.error({ err: { type: (erro as Error).name } }, 'erro não tratado');
    return problema(reply, 500, 'Erro interno', 'Erro inesperado. Informe o correlationId ao suporte.');
  });

  app.setNotFoundHandler((req, reply) => problema(reply, 404, 'Não encontrado', `Rota ${req.method} ${req.url} não existe.`));

  // RES-04: liveness e readiness separados; /health é o atalho usado pelo padrão do budo-lab.
  app.get('/health/live', async () => ({ status: 'ok' }));
  const pronto = async (_: FastifyRequest, reply: FastifyReply) => {
    if (encerrando) return reply.code(503).send({ status: 'encerrando' });
    return (await deps.repositorio.disponivel()) ? { status: 'ok' } : reply.code(503).send({ status: 'indisponivel' });
  };
  app.get('/health/ready', pronto);
  app.get('/health', pronto);

  if (deps.openapi) {
    const spec = deps.openapi;
    app.get('/openapi.yaml', async (_, reply) => reply.type('application/yaml').send(spec));
  }

  // Idempotência do cadastro (TXD-03): mesma chave e mesmo corpo devolvem a mesma resposta.
  const idempotencia = new Map<string, { hash: string; status: number; corpo: unknown }>();

  app.post('/v1/usuarios', async (req, reply) => {
    const chave = req.headers['idempotency-key'];
    const hash = createHash('sha256').update(JSON.stringify(req.body ?? null)).digest('hex');
    if (typeof chave === 'string') {
      const anterior = idempotencia.get(chave);
      if (anterior && anterior.hash !== hash) return problema(reply, 422, 'Chave de idempotência reutilizada', 'A mesma Idempotency-Key foi usada com outro corpo.');
      if (anterior) return reply.code(anterior.status).header('idempotent-replay', 'true').send(anterior.corpo);
    }
    const usuario = await deps.cadastro.cadastrar(corpoDeUsuario(req.body, false) as DadosUsuario);
    const corpo = paraDto(usuario);
    if (typeof chave === 'string') idempotencia.set(chave, { hash, status: 201, corpo });
    req.log.info({ usuarioId: usuario.id }, 'usuario cadastrado');
    return reply.code(201).header('location', `/v1/usuarios/${usuario.id}`).header('etag', `W/"${usuario.versao}"`).send(corpo);
  });

  app.get('/v1/usuarios', async (req) => {
    const q = req.query as Record<string, string | undefined>;
    const pagina = Number(q.pagina ?? 1);
    const tamanho = Number(q.tamanho ?? 20);
    const erros = [];
    if (!Number.isInteger(pagina) || pagina < 1) erros.push({ campo: 'pagina', mensagem: 'inteiro maior ou igual a 1' });
    if (!Number.isInteger(tamanho) || tamanho < 1 || tamanho > 100) erros.push({ campo: 'tamanho', mensagem: 'inteiro entre 1 e 100' });
    if (q.status && !['ATIVO', 'INATIVO'].includes(q.status)) erros.push({ campo: 'status', mensagem: 'ATIVO ou INATIVO' });
    if (q.perfil && !(PERFIS as readonly string[]).includes(q.perfil)) erros.push({ campo: 'perfil', mensagem: `um de: ${PERFIS.join(', ')}` });
    if (erros.length) throw new ErroDeValidacao(erros);
    const r = await deps.cadastro.listar({ pagina, tamanho, status: q.status as 'ATIVO' | 'INATIVO' | undefined, perfil: q.perfil as Perfil | undefined, busca: q.busca });
    return { itens: r.itens.map(paraDto), total: r.total, pagina: r.pagina, tamanho: r.tamanho };
  });

  app.get('/v1/usuarios/:id', async (req, reply) => {
    const u = await deps.cadastro.obter((req.params as { id: string }).id);
    return reply.header('etag', `W/"${u.versao}"`).send(paraDto(u));
  });

  const comVersao = (acao: (id: string, versao: number, req: FastifyRequest) => Promise<Usuario>) =>
    async (req: FastifyRequest, reply: FastifyReply) => {
      const versao = versaoDoIfMatch(req);
      if (versao === null) return problema(reply, 428, 'If-Match obrigatório', 'Envie If-Match com o ETag recebido no GET para evitar sobrescrever alterações de outra pessoa.');
      if (Number.isNaN(versao)) return problema(reply, 400, 'If-Match inválido', 'Use o ETag recebido, por exemplo W/"3".');
      const u = await acao((req.params as { id: string }).id, versao, req);
      return reply.header('etag', `W/"${u.versao}"`).send(paraDto(u));
    };

  app.patch('/v1/usuarios/:id', comVersao((id, v, req) => deps.cadastro.atualizar(id, corpoDeUsuario(req.body, true), v)));
  app.post('/v1/usuarios/:id/inativacao', comVersao((id, v) => deps.cadastro.inativar(id, v)));
  app.post('/v1/usuarios/:id/reativacao', comVersao((id, v) => deps.cadastro.reativar(id, v)));

  app.delete('/v1/usuarios/:id', async (req, reply) => {
    await deps.cadastro.excluir((req.params as { id: string }).id);
    return reply.code(204).send();
  });

  let encerrando = false;
  app.decorate('marcarEncerramento', () => { encerrando = true; });
  return app;
}

export function lerOpenApi(caminho: string): string | undefined {
  try { return readFileSync(caminho, 'utf8'); } catch { return undefined; }
}
