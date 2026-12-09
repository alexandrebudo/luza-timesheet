# Runbook — publicar o Timesheet no AKS do budo-lab

Fluxo: **GitHub Actions** testa e constrói → imagens no **ACR** → commit da tag no repositório **GitOps** (Azure Repos) → o **Flux** aplica no AKS → o pipeline verifica dev e hml → abre **PR para `prd`**, que só você aprova.

O pipeline nunca aplica nada direto no cluster: só faz commit no GitOps e lê o cluster para verificar.

Tudo abaixo é feito uma vez, por você. Os itens marcados **[custo]** geram cobrança recorrente no Azure.

## 1. Lab (se ainda não existir)

Siga a Parte A da skill `deploy-azure-aks-gitops` (A1 a A3): grupo `rg-budo-lab-shared`, ACR **[custo baixo]**, AKS `aks-budo-lab` **[custo]** e extensão do Flux. Anote o nome do ACR:

```bash
RG=rg-budo-lab-shared; AKS=aks-budo-lab
ACR=$(az acr list -g $RG --query "[0].name" -o tsv); echo $ACR
```

## 2. Repositório GitOps (Azure Repos `budo-lab/harness/gitops`)

1. Copie `deploy/gitops/apps/timesheet-api` e `deploy/gitops/apps/timesheet-site` deste repositório para `apps/` do GitOps.
2. Em `envs/dev`, `envs/hml` e `envs/prd`:
   - se o `kustomization.yaml` ainda não existe, copie o deste repositório (com o `namespace.yaml`);
   - se já existe (outras aplicações), acrescente as duas linhas em `resources` e as duas entradas em `images`.
3. Troque `ACR_LOGIN_SERVER` por `<seu-acr>.azurecr.io` nos três ambientes.
4. Faça commit em `main`. Crie a branch `prd` a partir de `main` e aplique a branch policy da skill (A4): 1 revisor, autor não aprova, reset em novo push.
5. Se o Flux ainda não está ligado ao GitOps, rode a A5 da skill (PAT **somente leitura**, digitado por você).

Até o primeiro deploy, os pods ficam com erro de imagem (`inicial` não existe no ACR). É esperado.

**[custo]** Cada ambiente cria um IP público (o site). Para restringir o acesso ao seu IP enquanto a API não tem autenticação, acrescente ao overlay do ambiente:

```yaml
patches:
  - target: {kind: Service, name: timesheet-site}
    patch: |
      - op: add
        path: /spec/loadBalancerSourceRanges
        value: ["<seu-ip>/32"]
```

## 3. Identidade do GitHub Actions no Azure (OIDC, sem segredo)

```bash
SUB=$(az account show --query id -o tsv); TENANT=$(az account show --query tenantId -o tsv)
APP=$(az ad app create --display-name gh-luza-timesheet --query appId -o tsv)
az ad sp create --id $APP -o none
for s in "ref:refs/heads/main" "environment:dev" "environment:hml"; do
  n=$(echo $s | tr ':/' '--')
  az ad app federated-credential create --id $APP --parameters "{\"name\":\"gh-$n\",\"issuer\":\"https://token.actions.githubusercontent.com\",\"subject\":\"repo:alexandrebudo/luza-timesheet:$s\",\"audiences\":[\"api://AzureADTokenExchange\"]}" -o none
done

# Privilégio mínimo: publicar imagens e LER o cluster (A6)
az role assignment create --assignee $APP --role AcrPush --scope $(az acr show -n $ACR --query id -o tsv)
AKS_ID=$(az aks show -g $RG -n $AKS --query id -o tsv)
az role assignment create --assignee $APP --role "Azure Kubernetes Service Cluster User Role" --scope $AKS_ID
az role assignment create --assignee $APP --role "Azure Kubernetes Service RBAC Reader" --scope $AKS_ID
az role assignment create --assignee $APP --role Reader --scope $AKS_ID   # estado do Flux
echo "AZURE_CLIENT_ID=$APP AZURE_TENANT_ID=$TENANT AZURE_SUBSCRIPTION_ID=$SUB"
```

## 4. PAT do pipeline no Azure DevOps

Crie você mesmo um PAT em `dev.azure.com/budo-lab` com escopo **Code (Read & Write)**, só para promover tags e abrir o PR de produção. O pipeline não consegue mesclar em `prd` por causa da branch policy. Guarde-o direto no GitHub, sem colar em chat:

```bash
gh secret set AZDO_GITOPS_PAT -R alexandrebudo/luza-timesheet   # o gh pede o valor
```

Anote a validade do PAT: quando vencer, o deploy falha no passo "Commit de promoção".

## 5. Variáveis do repositório no GitHub

```bash
R=alexandrebudo/luza-timesheet
gh variable set AZURE_CLIENT_ID -R $R -b "<APP>"
gh variable set AZURE_TENANT_ID -R $R -b "<TENANT>"
gh variable set AZURE_SUBSCRIPTION_ID -R $R -b "<SUB>"
gh variable set ACR_NAME -R $R -b "$ACR"
gh variable set AKS_RESOURCE_GROUP -R $R -b "$RG"
gh variable set AKS_NAME -R $R -b "$AKS"
gh variable set GITOPS_REPO_URL -R $R -b "https://dev.azure.com/budo-lab/harness/_git/gitops"
gh variable set DEPLOY_HABILITADO -R $R -b "true"   # por último: liga a publicação
```

Crie os environments `dev` e `hml` em Settings → Environments (sem revisores; a aprovação humana fica no PR de `prd`).

## 6. Proteção da `main`

Settings → Branches → `main`: exigir pull request e os checks `API — tipos, arquitetura e testes`, `Site — build e E2E`, `Manifestos GitOps` e `Imagens — build e smoke test`.

## 7. Primeiro deploy

Mescle um PR na `main` (ou rode o workflow **CD** manualmente). Acompanhe em Actions: dev e hml mostram a URL pública ao concluir. Em seguida aprove o PR `release(timesheet): prd -> <tag>` no Azure Repos. Depois de mesclado, confira prd:

```bash
kubectl -n prd rollout status deploy/timesheet-site && kubectl -n prd get svc timesheet-site
```

## Falhas e rollback

| Sintoma | O que fazer |
|---|---|
| CI vermelho | Nada é publicado. Corrija no PR. |
| "Commit de promoção" falha | PAT vencido ou sem escopo de escrita; gere outro (passo 4). |
| Verificação: "Flux não aplicou" | `az k8s-configuration flux show ... -n gitops-dev` e leia `errorMessage`. |
| Rollout ou HTTP ≠ 200 | `git revert` do commit `deploy(timesheet): <amb> -> <tag>` no GitOps; o Flux volta à tag anterior. |
| Problema em prd após o merge | PR de revert para `prd` no Azure Repos. Nunca force push. |

## Custos

- Ao fim do dia: `az aks stop -g $RG -n $AKS` (retomar com `az aks start`). Com o cluster parado, o CD falha na verificação, e isso é esperado.
- 3 IPs públicos (um por ambiente). Para desligar um ambiente, remova as apps do overlay pelo git, não pelo kubectl.
