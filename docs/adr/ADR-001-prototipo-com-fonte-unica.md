# ADR-001: Rodar o protótipo a partir dos mesmos arquivos do canvas de design
Status: Aceito
Data: 2026-12-09
Autor: Martin (revisado por: Uncle)

## Contexto
O protótipo navegável foi desenhado num canvas de design, em arquivos `.dc.html` (uma tela por perfil). Precisamos rodá-lo localmente e no CI para validação com usuários e testes E2E, sem manter duas versões das telas que divergem a cada ajuste.

## Decisão
Os arquivos `.dc.html` do canvas são a fonte única das telas (`prototipo/src/screens`). Um runtime mínimo em React (`prototipo/src/dc-runtime.js`) interpreta esse formato, e o Vite serve a aplicação. Cada perfil é uma rota (`#/admin`, `#/pmo`, `#/gerente-projeto`, `#/team-member`, `#/gerente-recursos`).

## Alternativas consideradas
- Reescrever as telas em React: duplicaria o trabalho e criaria divergência entre canvas e código a cada rodada de validação.
- Exportar HTML estático do canvas: perderia a interatividade (estado, validações) que os testes E2E exercitam.

## Consequências
- Positivas: ajuste feito no canvas vira ajuste local copiando um arquivo; os 26 testes E2E validam o que o usuário vê no canvas.
- Negativas: o runtime cobre só o subconjunto do formato usado hoje (holes, `sc-for`, `sc-if`, eventos, links). Recurso novo do formato pode exigir ajuste no runtime.
- O protótipo **não** é a base do produto: não tem backend, autenticação, persistência nem auditoria. A arquitetura do produto terá ADRs próprios.
- Gatilho para revisitar: fim da fase de validação, ou quando o protótipo precisar de dados reais.

## Guardrails relacionados
TST-05 (pirâmide: poucos E2E nos fluxos críticos), TST-06 (o defeito do passo "Revisão" ganhou teste: CT-PMO-03), OPS-03 (pipeline com build e testes).
