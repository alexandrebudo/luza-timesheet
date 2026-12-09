/** ARQ-01 / ARQ-07: dependências apontam para dentro (infra → aplicação → domínio). */
module.exports = {
  forbidden: [
    { name: 'dominio-isolado', severity: 'error', comment: 'O domínio não depende de aplicação, infraestrutura nem de pacotes externos.',
      from: { path: '^src/dominio' }, to: { pathNot: ['^src/dominio'], dependencyTypesNot: ['core'] } },
    { name: 'dominio-sem-node', severity: 'error', comment: 'O domínio não usa módulos do Node.',
      from: { path: '^src/dominio' }, to: { dependencyTypes: ['core'] } },
    { name: 'aplicacao-sem-infra', severity: 'error', comment: 'A aplicação conhece só o domínio e as próprias portas.',
      from: { path: '^src/aplicacao' }, to: { path: ['^src/infra', 'node_modules'] } },
    { name: 'sem-ciclos', severity: 'error', from: {}, to: { circular: true } },
  ],
  options: { doNotFollow: { path: 'node_modules' }, tsConfig: { fileName: 'tsconfig.json' }, enhancedResolveOptions: { extensions: ['.ts', '.js'] } },
};
