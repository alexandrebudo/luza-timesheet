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
| `prototipo/` | Protótipo navegável com 5 perfis e testes E2E (Playwright) |

## Rodar o protótipo

```bash
cd prototipo
npm install
npm run dev        # http://localhost:5173
npm test           # 26 testes E2E (na primeira vez: npx playwright install chromium)
```

Detalhes em [`prototipo/README.md`](prototipo/README.md).

## Integração contínua

O workflow `.github/workflows/prototipo.yml` roda em cada push e pull request que toque `prototipo/`: instala as dependências, gera o build e executa os testes E2E. O relatório do Playwright fica como artefato da execução. Um pull request só deve ser integrado com o workflow verde.

## Próximos passos

1. Validar as hipóteses de `docs/hipoteses.md` com as áreas de negócio.
2. Fechar o escopo do MVP.
3. Épicos, histórias e critérios de aceite em Gherkin, rastreáveis até as telas e os testes.
4. Proposta de arquitetura do produto (ADRs).
