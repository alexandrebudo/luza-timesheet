# LUZA Timesheet

Sistema de gestão de horas e timesheet para consultoria e serviços de tecnologia: projetos, alocações, apontamento de horas, aprovações, horas billable e non-billable, capacidade e rentabilidade.

## Estado atual

Fase de **validação de requisitos**. Ainda não há código de produto: o repositório guarda os requisitos, as hipóteses a validar e um protótipo navegável usado para validar fluxos com os usuários.

## Estrutura

| Pasta | Conteúdo |
|---|---|
| `docs/requisitos-originais.md` | Documento de requisitos de origem |
| `docs/hipoteses.md` | Hipóteses e perguntas em aberto, a validar antes do MVP |
| `docs/adr/` | Registros de decisão de arquitetura (ADR) |
| `prototipo/` | Protótipo navegável com 5 perfis e testes E2E (Playwright); publicado como site |
| `api/` | API de cadastro de usuários (TypeScript, Clean Architecture, OpenAPI) |
| `deploy/gitops/` | Manifestos Kubernetes (Kustomize) a copiar para o repositório GitOps do budo-lab |
| `deploy/scripts/` | Promoção de tag, verificação pós-deploy e smoke test das imagens |
| `docs/runbook-azure.md` | Passo a passo do provisionamento e do primeiro deploy no Azure |

## Rodar o protótipo

```bash
cd prototipo
npm install
npm run dev        # http://localhost:5173
npm test           # 26 testes E2E (na primeira vez: npx playwright install chromium)
```

Detalhes em [`prototipo/README.md`](prototipo/README.md).

## Rodar a API

```bash
cd api
npm install
npm run dev        # http://localhost:8080/v1/usuarios  (contrato em /openapi.yaml)
npm run check      # tipos + teste de arquitetura + testes
```

## CI/CD

- **CI** (`.github/workflows/ci.yml`), em cada PR: API (tipos, camadas, testes, auditoria de dependências), site (build e E2E), manifestos GitOps e build + smoke test das duas imagens.
- **CD** (`.github/workflows/cd.yml`), a cada merge na `main`: imagens no ACR → dev → hml (promoção por commit no GitOps, aplicada pelo Flux e verificada) → PR para `prd`, aprovado por pessoa. Fica desligado até a variável `DEPLOY_HABILITADO` ser `true` (veja `docs/runbook-azure.md`).

## Próximos passos

1. Validar as hipóteses de `docs/hipoteses.md` com as áreas de negócio.
2. Fechar o escopo do MVP.
3. Épicos, histórias e critérios de aceite em Gherkin, rastreáveis até as telas e os testes.
4. Proposta de arquitetura do produto (ADRs).
