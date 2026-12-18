# ADR-002: Entrega no AKS no padrão comum da LUZA e plataforma de ingress compartilhada
Status: Aceito
Data: 2026-12-10
Autor: Martin (revisado por: Alexandre Budó, Uncle)

## Contexto
Três serviços da LUZA vão para o AKS do budo-lab: este Timesheet (site), o cadastro de usuários
(`luza-users`) e o cadastro de projetos (`LUZA-projetos`). O primeiro rascunho deste repositório criava uma
API de usuários própria (duplicando o `luza-users`) e promovia por um repositório `gitops` no Azure Repos,
com token. Cada serviço também abria um IP público por ambiente e todos disputavam os namespaces
`dev`, `hml` e `prd`.

## Decisão
1. **Sem API de usuários aqui**: o Timesheet consome o `luza-users` e o `LUZA-projetos`.
2. **Padrão comum de entrega** (o do `luza-users`, ADR-003 de lá): manifestos em `gitops/` de cada
   repositório, Flux lendo o GitHub (`main` para dev e hml; branch `prd` protegida). CD automático em dev
   com revert se a verificação falhar; hml manual; prd por PR com aprovação humana. OIDC sem segredo.
3. **Namespace por serviço e ambiente**: `timesheet-site-<amb>`, `luza-users-<amb>`, `cadastro-projetos-<amb>`.
4. **Plataforma de ingress neste repositório** (`gitops/plataforma`, `infra/provisionar-plataforma.sh`):
   um controlador NGINX do add-on de roteamento por ambiente (`nginx-dev`, `nginx-hml`, `nginx-prd`), um IP
   público cada. Caminhos: `/` → Timesheet, `/usuarios` → luza-users, `/projetos` → LUZA-projetos.
5. **Acesso restrito por IP de origem** nos controladores (os serviços não têm login): gerado por
   `scripts/plataforma.py`, que recusa vazio, `0.0.0.0/0` e faixas maiores que /16. O repositório nasce com
   um IP de documentação (ninguém acessa até o provisionamento).

## Exceção consciente: NGINX gerenciado sem suporte
O NGINX gerenciado do add-on de roteamento perdeu o suporte da Microsoft em novembro de 2026 (o projeto
upstream Ingress-NGINX foi arquivado em março de 2026). O sucessor suportado é a implementação com Gateway
API do mesmo add-on (`approuting-istio`, GA em abril de 2026), que exige no mínimo 2 réplicas por Gateway
e o istiod, o que não cabe no nó único do lab (2 vCPU, 4 GiB). O Alexandre escolheu manter o NGINX no lab, ciente de que:
- não há mais patches de segurança: uma vulnerabilidade nova no NGINX fica aberta;
- a restrição por IP reduz a exposição, mas não substitui patches.

**Gatilhos para migrar para a Gateway API** (ADR próprio): qualquer dado real; qualquer usuário fora da
lista de IPs; CVE relevante no ingress-nginx; ou o cluster crescer o suficiente para o istiod.

## Alternativas consideradas
- Gateway API do add-on (1 Gateway, ou 1 por ambiente): suportada, mas exige nó maior (custo).
- Envoy Gateway instalado pelo Flux: leve, mas sem suporte da Microsoft e mais uma peça para operar.
- Um IP por serviço: 9 IPs, sem ganho no lab.
- Repositório `gitops` central no Azure Repos: credencial entre plataformas e divergência do `luza-users`.

## Consequências
- Ordem de provisionamento: plataforma → Timesheet → luza-users → LUZA-projetos (`docs/runbook-azure.md`).
- Um problema no controlador de um ambiente afeta os três serviços daquele ambiente (prd isolado dos testes).
- As faixas de IP permitidas ficam visíveis no repositório público.
- O bot do Actions faz commits de promoção em `main`; a proteção da `main` precisa permitir isso.

## Guardrails relacionados
DEP-02, DEP-03, DEP-04, DEP-06, DEP-07, DEP-10; OPS-03, OPS-05; SEC-01, SEC-02, SEC-03 (pendente: login).
