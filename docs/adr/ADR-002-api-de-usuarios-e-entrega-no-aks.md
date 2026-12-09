# ADR-002: API de usuários inicial e entrega no AKS do budo-lab por GitHub Actions + GitOps
Status: Aceito
Data: 2026-12-09
Autor: Martin (revisado por: Uncle)

## Contexto
O Timesheet precisa publicar no Azure o site (protótipo) e um primeiro serviço: o cadastro de usuários com campos de PSA, consumível por outros sistemas. O lab budo-lab já define o padrão de entrega (skill `deploy-azure-aks-gitops`): imagens no ACR, Flux aplicando a partir de um repositório GitOps no Azure Repos, promoção dev → hml automática e prd só por PR aprovado. O código do Timesheet está no GitHub. Ainda não há decisão de banco de dados nem de autenticação.

## Decisão
1. **API em TypeScript (Node 22 + Fastify)**, Clean Architecture: `dominio` (Usuario, Email, CustoHora, erros), `aplicacao` (casos de uso e portas), `infra` (HTTP e repositório). Camadas verificadas por dependency-cruiser no CI (ARQ-07).
2. **Repositório em memória** atrás da porta `RepositorioDeUsuarios`. Uma réplica só. Trocar por banco é um adaptador novo, sem mexer em domínio e casos de uso.
3. **Contrato**: OpenAPI 3.1 em `api/openapi.yaml`, Problem Details, paginação, Idempotency-Key no cadastro, If-Match/ETag para alterar (lock otimista), exclusão definitiva para pedidos LGPD.
4. **Exposição**: só o site tem IP público; o nginx do site repassa `/api/` para o serviço interno da API. Um IP por ambiente.
5. **Pipeline no GitHub Actions** com OIDC no Azure (sem segredo de nuvem). O pipeline publica a imagem, faz commit da tag no GitOps e **só lê** o cluster para verificar. Produção: o pipeline abre o PR para `prd`; o merge é humano.

## Alternativas consideradas
- **Azure DevOps Pipelines**: padrão da LUZA, mas exigiria espelhar o repositório do GitHub. Descartado agora; o fluxo GitOps é o mesmo e a migração é só do executor.
- **Container Apps + Static Web Apps**: mais simples e barato, mas foge do padrão do harness (Flux, promoção por git, aprovação por PR).
- **Banco já agora (PostgreSQL Flexible Server)**: custo recorrente e decisões de modelo antes da validação do MVP. Adiado.
- **IP público próprio para a API**: dobraria IPs e custo; o proxy pelo site resolve o acesso externo.

## Consequências
- Positivas: deploy rastreável por commit, rollback por `git revert`, mesma imagem em todos os ambientes, nenhuma credencial de nuvem no GitHub.
- **Negativas e riscos (aceitos para o lab):**
  - **Sem autenticação**: qualquer pessoa com a URL lê, altera e exclui usuários. Só dados fictícios até a autenticação corporativa. Recomendado restringir o IP de origem (runbook, passo 2).
  - **Dados em memória**: somem a cada reinício ou deploy.
  - O PAT do Azure DevOps com escrita fica como segredo no GitHub; tem validade e precisa ser renovado.
- Passa a ser exigido: CI verde (tipos, arquitetura, testes, E2E, smoke das imagens) para mesclar na `main`.
- Gatilhos para revisitar: antes de qualquer dado real (exige ADR de autenticação com Entra ID e ADR de banco); quando o Timesheet migrar para Azure DevOps.

## Guardrails relacionados
ARQ-01, ARQ-03, ARQ-07, CC-04, CC-05, CC-06, TST-01, TST-02, TST-07, DI-01, DI-03, DI-04, TXD-03, TXD-04, RES-04, RES-06, LOG-01, LOG-04, SEC-01, SEC-02, SEC-05, API-01, API-02, API-03, API-04, OPS-03, OPS-05. Pendentes: LOG-03 (OpenTelemetry), SEC-03 (autenticação), OPS-01 (Terraform do lab), OPS-04 (deploy progressivo).
