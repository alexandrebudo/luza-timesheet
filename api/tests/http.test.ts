import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { CadastroDeUsuarios } from '../src/aplicacao/cadastro-de-usuarios.js';
import { RepositorioEmMemoria } from '../src/infra/repositorio-em-memoria.js';
import { criarServidor } from '../src/infra/http/servidor.js';

let app: FastifyInstance;
let repo: RepositorioEmMemoria;
beforeEach(() => {
  let n = 0;
  repo = new RepositorioEmMemoria();
  const cadastro = new CadastroDeUsuarios(repo, { agora: () => new Date('2026-12-09T12:00:00Z') }, { novo: () => `u${++n}` });
  app = criarServidor({ cadastro, repositorio: repo, openapi: 'openapi: 3.1.0', logger: false });
});
afterEach(() => app.close());

const novo = { nome: 'Camila Rocha', email: 'camila@empresa.com', vinculo: 'PJ', perfis: ['TEAM_MEMBER'], jornadaDiariaMinutos: 480 };
const criar = (body: unknown = novo, headers: Record<string, string> = {}) => app.inject({ method: 'POST', url: '/v1/usuarios', payload: body as object, headers });

describe('saúde e contrato', () => {
  it('liveness, readiness e /health respondem 200', async () => {
    for (const url of ['/health/live', '/health/ready', '/health']) expect((await app.inject(url)).statusCode).toBe(200);
  });
  it('readiness responde 503 quando o repositório está indisponível', async () => {
    repo.disponivel = async () => false;
    expect((await app.inject('/health/ready')).statusCode).toBe(503);
  });
  it('publica o OpenAPI', async () => {
    const r = await app.inject('/openapi.yaml');
    expect(r.statusCode).toBe(200);
    expect(r.headers['content-type']).toContain('yaml');
  });
  it('rota inexistente devolve Problem Details 404', async () => {
    const r = await app.inject('/v1/nada');
    expect(r.statusCode).toBe(404);
    expect(r.headers['content-type']).toContain('application/problem+json');
  });
  it('propaga o x-correlation-id recebido', async () => {
    const r = await app.inject({ url: '/health', headers: { 'x-correlation-id': 'abc-123' } });
    expect(r.headers['x-correlation-id']).toBe('abc-123');
  });
});

describe('POST /v1/usuarios', () => {
  it('cria e devolve 201 com Location e ETag, sem expor a entidade', async () => {
    const r = await criar();
    expect(r.statusCode).toBe(201);
    expect(r.headers.location).toBe('/v1/usuarios/u1');
    expect(r.headers.etag).toBe('W/"1"');
    expect(r.json()).toMatchObject({ id: 'u1', email: 'camila@empresa.com', status: 'ATIVO', versao: 1 });
    expect(r.json()).not.toHaveProperty('s');
  });
  it('422 com todos os campos obrigatórios faltando', async () => {
    const r = await criar({});
    expect(r.statusCode).toBe(422);
    expect(r.json().erros.map((e: { campo: string }) => e.campo)).toEqual(['nome', 'email', 'vinculo', 'perfis', 'jornadaDiariaMinutos']);
  });
  it('422 para campo desconhecido (não aceita lixo silenciosamente)', async () => {
    const r = await criar({ ...novo, senha: 'x' });
    expect(r.statusCode).toBe(422);
    expect(r.json().erros[0]).toEqual({ campo: 'senha', mensagem: 'campo desconhecido' });
  });
  it('409 para e-mail duplicado', async () => {
    await criar();
    expect((await criar()).statusCode).toBe(409);
  });
  it('JSON malformado devolve 400 em Problem Details', async () => {
    const r = await app.inject({ method: 'POST', url: '/v1/usuarios', payload: '{ruim', headers: { 'content-type': 'application/json' } });
    expect(r.statusCode).toBe(400);
    expect(r.headers['content-type']).toContain('application/problem+json');
  });
  it('corpo acima de 16 KB é recusado', async () => {
    const r = await criar({ ...novo, cargo: 'x'.repeat(20_000) });
    expect(r.statusCode).toBe(413);
  });
  it('Idempotency-Key: repetição devolve a mesma resposta sem duplicar', async () => {
    const a = await criar(novo, { 'idempotency-key': 'k1' });
    const b = await criar(novo, { 'idempotency-key': 'k1' });
    expect(b.statusCode).toBe(201);
    expect(b.headers['idempotent-replay']).toBe('true');
    expect(b.json()).toEqual(a.json());
    expect((await app.inject('/v1/usuarios')).json().total).toBe(1);
  });
  it('Idempotency-Key reutilizada com outro corpo é recusada', async () => {
    await criar(novo, { 'idempotency-key': 'k1' });
    expect((await criar({ ...novo, email: 'outro@empresa.com' }, { 'idempotency-key': 'k1' })).statusCode).toBe(422);
  });
});

describe('leitura e alteração', () => {
  it('GET por id inexistente devolve 404', async () => {
    expect((await app.inject('/v1/usuarios/nao-existe')).statusCode).toBe(404);
  });
  it('lista com paginação e valida parâmetros', async () => {
    await criar();
    const r = await app.inject('/v1/usuarios?pagina=1&tamanho=10&status=ATIVO');
    expect(r.json()).toMatchObject({ total: 1, pagina: 1, tamanho: 10 });
    const ruim = await app.inject('/v1/usuarios?tamanho=1000&perfil=DONO');
    expect(ruim.statusCode).toBe(422);
    expect(ruim.json().erros.map((e: { campo: string }) => e.campo)).toEqual(['tamanho', 'perfil']);
  });
  it('PATCH sem If-Match devolve 428', async () => {
    await criar();
    expect((await app.inject({ method: 'PATCH', url: '/v1/usuarios/u1', payload: { cargo: 'Dev' } })).statusCode).toBe(428);
  });
  it('PATCH com versão antiga devolve 412 e não altera', async () => {
    await criar();
    const ok = await app.inject({ method: 'PATCH', url: '/v1/usuarios/u1', payload: { cargo: 'Dev' }, headers: { 'if-match': 'W/"1"' } });
    expect(ok.statusCode).toBe(200);
    expect(ok.headers.etag).toBe('W/"2"');
    const velho = await app.inject({ method: 'PATCH', url: '/v1/usuarios/u1', payload: { cargo: 'QA' }, headers: { 'if-match': 'W/"1"' } });
    expect(velho.statusCode).toBe(412);
    expect(velho.json().versaoAtual).toBe(2);
    expect((await app.inject('/v1/usuarios/u1')).json().cargo).toBe('Dev');
  });
  it('inativa, recusa inativar de novo e reativa', async () => {
    await criar();
    const i = await app.inject({ method: 'POST', url: '/v1/usuarios/u1/inativacao', headers: { 'if-match': 'W/"1"' } });
    expect(i.json().status).toBe('INATIVO');
    expect((await app.inject({ method: 'POST', url: '/v1/usuarios/u1/inativacao', headers: { 'if-match': 'W/"2"' } })).statusCode).toBe(422);
    expect((await app.inject({ method: 'POST', url: '/v1/usuarios/u1/reativacao', headers: { 'if-match': 'W/"2"' } })).json().status).toBe('ATIVO');
  });
  it('DELETE remove definitivamente', async () => {
    await criar();
    expect((await app.inject({ method: 'DELETE', url: '/v1/usuarios/u1' })).statusCode).toBe(204);
    expect((await app.inject('/v1/usuarios/u1')).statusCode).toBe(404);
  });
});
