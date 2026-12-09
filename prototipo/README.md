# LUZA Timesheet — protótipo local

Protótipo navegável do Sistema de Gestão de Horas, com uma tela por perfil:

| Perfil | Rota | O que dá para fazer |
|---|---|---|
| Administrador | `#/admin` | Usuários (criar, editar, perfis, grupos), grupos e hierarquia, matriz de perfis e permissões, parâmetros |
| PMO | `#/pmo` | Projetos, novo projeto em 3 passos, atividades e estimativas, linha de base com versões e desvio |
| Gerente de Projeto | `#/gerente-projeto` | Assinar Team Members nas atividades, aprovar ou reprovar apontamentos, relatório de apontamentos |
| Team Member | `#/team-member` | Timesheet semanal (atividades × dias), submissão, minhas atividades |
| Gerente de Recursos | `#/gerente-recursos` | Relatório de disponibilidade por semana, com filtros |

Os dados são fictícios e ficam só na memória do navegador: recarregar a página volta ao estado inicial.

## Como rodar

Requisito: Node.js 18 ou mais recente (`node -v`).

```bash
cd timesheet-prototipo
npm install
npm run dev
```

O navegador abre em http://localhost:5173. Use o seletor **Ver como** no topo para trocar de perfil.

## Como rodar os testes (Uncle)

```bash
npx playwright install chromium   # só na primeira vez
npm test                          # roda os 26 testes E2E (sobe o servidor sozinho)
npm run test:ui                   # modo visual: acompanhe cada teste no navegador
npm run test:report               # relatório HTML da última execução
```

| Arquivo | Casos |
|---|---|
| `tests/navegacao.spec.js` | CT-NAV-01 navegação pelos 5 perfis sem erro de JavaScript |
| `tests/administrador.spec.js` | CT-ADM-01 a 08: criar e editar usuário, e-mail inválido e duplicado, perfil obrigatório, hierarquia sem ciclo, mover grupo, membros |
| `tests/pmo.spec.js` | CT-PMO-01 a 05: campos obrigatórios, datas, criação em 3 passos, linha de base com motivo obrigatório, desvio |
| `tests/gerente-projeto.spec.js` | CT-GP-01 a 05: assinatura, alerta de sobrealocação, reprovação com justificativa, aprovação em lote, relatório |
| `tests/team-member.spec.js` | CT-TM-01 a 04: bloqueio fora do período da assinatura, totais, limite diário, minhas atividades |
| `tests/gerente-recursos.spec.js` | CT-GR-01 a 03: filtros, % ou horas livres, férias e feriados |

## Como funciona (Martin)

As telas em `src/screens/*.dc.html` são **os mesmos arquivos** do canvas de design no Claude. O arquivo `src/dc-runtime.js` interpreta esse formato com React, e o Vite serve tudo localmente. Assim o canvas e a versão local não divergem: ajustou a tela no canvas, copie o `.dc.html` para `src/screens` e pronto.

Isto é um protótipo para validar fluxos e regras com os usuários. Não é a base da aplicação definitiva: não tem backend, autenticação, persistência nem auditoria. A arquitetura do produto será proposta depois da validação das regras de negócio e do escopo do MVP.
