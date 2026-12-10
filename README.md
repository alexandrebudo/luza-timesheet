# LUZA Timesheet

Sistema de gestão de horas e timesheet para consultoria e serviços de tecnologia: projetos, alocações, apontamento de horas, aprovações, horas billable e non-billable, capacidade e rentabilidade.

## Estado atual

Fase de **validação de requisitos**. Ainda não há código de produto: o repositório guarda os requisitos, as hipóteses a validar e um protótipo navegável usado para validar fluxos com os usuários.

## Estrutura

| Pasta | Conteúdo |
|---|---|
| `docs/requisitos-originais.md` | Documento de requisitos de origem |
| `docs/hipoteses.md` | Hipóteses e perguntas em aberto, a validar antes do MVP |
| `docs/adr/` | Decisões de arquitetura (ADR-001 protótipo; ADR-002 entrega e plataforma de ingress) |
| `docs/runbook-azure.md` | Provisionamento e publicação dos três serviços no AKS do budo-lab |
| `prototipo/` | Protótipo navegável com 5 perfis e testes E2E (Playwright); publicado como site |
| `gitops/apps`, `gitops/envs` | Manifestos do site e de cada ambiente (o Flux lê daqui) |
| `gitops/plataforma` | Controladores de ingress por ambiente, compartilhados pelos serviços da LUZA |
| `scripts/` | Geradores de ambiente e plataforma, verificação pós-deploy e smoke test |
| `infra/` | Provisionamento único: plataforma e serviço |
| `tests-entrega/` | Testes dos geradores, do render dos manifestos e da verificação |

## Rodar o protótipo

```bash
cd prototipo
npm install
npm run dev        # http://localhost:5173
npm test           # 26 testes E2E (na primeira vez: npx playwright install chromium)
```

Detalhes em [`prototipo/README.md`](prototipo/README.md). Os cadastros de usuários e de projetos são os
serviços [`luza-users`](https://github.com/alexandrebudo/luza-users) e
[`LUZA-projetos`](https://github.com/alexandrebudo/LUZA-projetos).

## CI/CD

Mesmo padrão nos três repositórios (ADR-002):

- **CI** em cada PR: site (build e E2E), entrega (geradores, render, verificação, lint) e imagem (smoke e
  E2E contra o container de produção).
- **CD** a cada merge na `main`: imagem no ACR → commit em `gitops/envs/dev` → Flux → verificação (revert
  automático se falhar). **Promover** leva a hml e abre o PR de release para `prd`, que só entra com sua
  aprovação. Fica desligado até o provisionamento (`docs/runbook-azure.md`).

## Próximos passos

1. Validar as hipóteses de `docs/hipoteses.md` com as áreas de negócio.
2. Fechar o escopo do MVP.
3. Épicos, histórias e critérios de aceite em Gherkin, rastreáveis até as telas e os testes.
4. Proposta de arquitetura do produto (ADRs).
