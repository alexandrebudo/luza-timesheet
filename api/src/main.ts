import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { CadastroDeUsuarios } from './aplicacao/cadastro-de-usuarios.js';
import { RepositorioEmMemoria } from './infra/repositorio-em-memoria.js';
import { criarServidor, lerOpenApi } from './infra/http/servidor.js';

// Raiz de composição (DI-03): o único lugar que conhece as implementações concretas.
const porta = Number(process.env.PORT ?? 8080);
const repositorio = new RepositorioEmMemoria();
const cadastro = new CadastroDeUsuarios(repositorio, { agora: () => new Date() }, { novo: () => randomUUID() });
const openapi = lerOpenApi(fileURLToPath(new URL('../openapi.yaml', import.meta.url)));
const app = criarServidor({ cadastro, repositorio, openapi });

// RES-06: graceful shutdown — sai do readiness, termina o que está em andamento e fecha.
let saindo = false;
async function encerrar(sinal: string) {
  if (saindo) return;
  saindo = true;
  app.log.info({ sinal }, 'encerrando');
  (app as unknown as { marcarEncerramento: () => void }).marcarEncerramento();
  setTimeout(() => process.exit(1), 10_000).unref();
  await app.close();
  process.exit(0);
}
process.on('SIGTERM', () => void encerrar('SIGTERM'));
process.on('SIGINT', () => void encerrar('SIGINT'));

app.listen({ port: porta, host: '0.0.0.0' }).catch((e) => {
  app.log.error({ err: { type: (e as Error).name } }, 'falha ao iniciar');
  process.exit(1);
});
