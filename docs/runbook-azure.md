# Runbook — publicar Timesheet, luza-users e LUZA-projetos no AKS do budo-lab

Os três serviços seguem o mesmo padrão (ADR-002 deste repositório). Cada ambiente tem um IP público:

| Caminho | Serviço | Repositório |
|---|---|---|
| `http://<ip>/` | Timesheet (site) | luza-timesheet |
| `http://<ip>/usuarios/` | Cadastro de usuários (tela, API, `/usuarios/docs`) | luza-users |
| `http://<ip>/projetos/` | Cadastro de projetos (tela, API, `/projetos/docs`) | LUZA-projetos |

O pipeline nunca aplica nada no cluster: faz commit em `gitops/` e o Flux aplica. Produção só entra por PR
aprovado por você na branch `prd` de cada repositório.

## Provisionar (uma vez, nesta ordem)

Na sua máquina, com `az login` (azure-cli atualizado) e `gh auth login`:

```bash
# 1. Plataforma: cluster, add-on de roteamento, 3 controladores e IPs permitidos  [custo]
git clone https://github.com/alexandrebudo/luza-timesheet && cd luza-timesheet
IPS_PERMITIDOS=<seu-ip>/32 ./infra/provisionar-plataforma.sh

# 2. Serviços: Flux, branch prd protegida, identidade OIDC e variáveis de cada repositório
./infra/provisionar.sh                                   # Timesheet
cd .. && git clone https://github.com/alexandrebudo/luza-users && (cd luza-users && ./infra/provisionar.sh)
git clone https://github.com/alexandrebudo/LUZA-projetos && (cd LUZA-projetos && ./infra/provisionar.sh)
```

Cada script mostra o plano e só segue com `sim`. Todos são idempotentes. Os passos com custo são: o AKS
(enquanto ligado), 3 IPs públicos e 1 disco de 1 GiB por ambiente para cada cadastro.

## Publicar

| Ambiente | Como |
|---|---|
| dev | Automático a cada merge na `main` com CI verde (workflow **CD**). Reverte sozinho se a verificação falhar. |
| hml | Actions ▸ **Promover** ▸ `hml` (a versão de dev). Reverte sozinho se falhar. |
| prd | Actions ▸ **Promover** ▸ `prd` abre o PR de release para a branch `prd`. Você revisa, aprova e mescla. O workflow **Verificar prd** confere. |

O resumo de cada execução traz o endereço do ambiente.

## Trocar os IPs permitidos

```bash
IPS_PERMITIDOS=<ip1>/32,<ip2>/32 ./infra/provisionar-plataforma.sh   # gera, faz commit e o Flux aplica
```

## Rollback

| Onde | Como |
|---|---|
| dev, hml | Automático se a verificação falhar; manual com `git revert` do commit `deploy(<app>): <amb> -> <tag>` |
| prd | PR de revert do último merge na branch `prd` do serviço. Nunca force push. |

## Custos

Fim do dia: `az aks stop -g rg-budo-lab-shared -n aks-budo-lab`. Retomar: `az aks start ...`; o Flux reaplica
sozinho e os dados dos cadastros ficam nos discos.

## Atenção: ingress sem suporte

O NGINX gerenciado do AKS está sem suporte da Microsoft desde nov/2026 (ADR-002). Use só dados fictícios e
mantenha a lista de IPs curta até a migração para a Gateway API.
