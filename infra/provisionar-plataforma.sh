#!/usr/bin/env bash
# Provisiona a plataforma de ingress do budo-lab, compartilhada pelos serviços da LUZA (ADR-002), uma vez,
# por uma pessoa (DEP-02). Rode antes do infra/provisionar.sh de cada serviço.
#
# Cria ou reaproveita: grupo, ACR, AKS (1 nó D2als_v6), extensão do Flux, add-on de roteamento (NGINX gerenciado)
# sem o controlador padrão, e a configuração do Flux "luza-plataforma", que aplica gitops/plataforma: um
# controlador NGINX por ambiente (nginx-dev, nginx-hml, nginx-prd), cada um com IP público próprio e acesso
# restrito aos IPs de origem informados.
#
# ATENÇÃO: o NGINX gerenciado do AKS está sem suporte da Microsoft desde nov/2026 (sem patches de segurança).
# Decisão consciente do Alexandre para o lab; migração para a Gateway API registrada no ADR-002.
#
# Pré-requisitos: az (logado), gh (logado), git e python3, rodando de um clone deste repositório na branch main.
# Uso:  IPS_PERMITIDOS=203.0.113.10/32 ./infra/provisionar-plataforma.sh [--sim]
set -euo pipefail

RG="${RG:-rg-budo-lab-shared}"
LOC="${LOC:-brazilsouth}"
AKS="${AKS:-aks-budo-lab}"
VM_SIZE="${VM_SIZE:-Standard_D2als_v6}"   # 2 vCPU, 4 GiB (B2s não é liberado em assinaturas novas no brazilsouth)
REPO="${REPO:-alexandrebudo/luza-timesheet}"
TAGS=(solucao=budo-lab ambiente=shared dono=alexandre gerenciado-por=humano custo=lab)
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"

log() { printf '\n\033[1m==> %s\033[0m\n' "$*"; }
existe() { "$@" >/dev/null 2>&1; }

for cmd in az gh git python3; do
  command -v "$cmd" >/dev/null || { echo "Falta o comando '$cmd'."; exit 1; }
done
az account show >/dev/null || { echo "Rode 'az login' antes."; exit 1; }
gh auth status >/dev/null 2>&1 || { echo "Rode 'gh auth login' antes."; exit 1; }
[[ "$(git -C "$RAIZ" rev-parse --abbrev-ref HEAD)" == "main" ]] || { echo "Rode a partir da branch main."; exit 1; }

# ---------- IPs de origem permitidos (obrigatório: os serviços ainda não têm login) ----------
if [[ -z "${IPS_PERMITIDOS:-}" ]]; then
  SUGESTAO=$(curl -s --max-time 5 https://api.ipify.org || true)
  read -r -p "IPs de origem permitidos (CIDR, separados por vírgula) [${SUGESTAO:+$SUGESTAO/32}]: " IPS_PERMITIDOS
  IPS_PERMITIDOS="${IPS_PERMITIDOS:-${SUGESTAO:+$SUGESTAO/32}}"
fi
# Valida antes de qualquer custo: recusa vazio, 0.0.0.0/0 e faixas largas demais.
python3 - "$IPS_PERMITIDOS" <<'PY' || exit 1
import importlib.util, sys
s = importlib.util.spec_from_file_location("p", "scripts/plataforma.py"); m = importlib.util.module_from_spec(s); s.loader.exec_module(m)
try:
    print("Faixas permitidas:", ", ".join(m.normalizar_ips(sys.argv[1])))
except ValueError as e:
    sys.exit(f"erro: {e}")
PY

log "Preparando a CLI e a assinatura (extensões e provedores)"
az config set extension.use_dynamic_install=yes_without_prompt extension.dynamic_install_allow_preview=false -o none
for ext in k8s-configuration k8s-extension; do
  az extension add --name "$ext" --upgrade --yes -o none
done
for ns in Microsoft.ContainerService Microsoft.ContainerRegistry Microsoft.KubernetesConfiguration Microsoft.Kubernetes; do
  estado=$(az provider show -n "$ns" --query registrationState -o tsv 2>/dev/null || echo NotRegistered)
  [[ "$estado" == "Registered" ]] || az provider register -n "$ns" --wait -o none
done

SUB_NOME=$(az account show --query name -o tsv)
ACR="${ACR:-}"
if [[ -z "$ACR" ]] && existe az group show -n "$RG"; then
  ACR=$(az acr list -g "$RG" --query "[0].name" -o tsv 2>/dev/null || true)
fi
ACR="${ACR:-acrbudolab$(printf '%02d' $((RANDOM % 100)))}"

cat <<EOF

Plano da plataforma do budo-lab
  Assinatura ........ $SUB_NOME
  Grupo ............. $RG ($LOC)
  ACR ............... $ACR                (Basic: custo baixo)
  AKS ............... $AKS ($VM_SIZE, 1 nó, tier free)   (custo relevante enquanto ligado)
  Roteamento ........ add-on NGINX gerenciado, sem o controlador padrão   (SEM SUPORTE desde nov/2026)
  Controladores ..... nginx-dev, nginx-hml, nginx-prd (1 a 2 réplicas cada)
  IPs públicos ...... 3, um por ambiente   (custo por IP)
  Acesso ............ só de: $IPS_PERMITIDOS
  Flux .............. configuração luza-plataforma lendo gitops/plataforma de https://github.com/$REPO (main)
  Git ............... commit em main com as faixas de IP (o repositório é público: elas ficam visíveis)

EOF
if [[ "${1:-}" != "--sim" ]]; then
  read -r -p "Confirma? (digite sim) " resposta
  [[ "$resposta" == "sim" ]] || { echo "Cancelado."; exit 1; }
fi

log "Grupo, ACR e AKS"
az group create -n "$RG" -l "$LOC" --tags "${TAGS[@]}" -o none
existe az acr show -n "$ACR" -g "$RG" || az acr create -n "$ACR" -g "$RG" -l "$LOC" --sku Basic --tags "${TAGS[@]}" -o none
if ! existe az aks show -n "$AKS" -g "$RG"; then
  az aks create -n "$AKS" -g "$RG" -l "$LOC" --tier free \
    --node-count 1 --node-vm-size "$VM_SIZE" \
    --enable-managed-identity --enable-oidc-issuer --enable-workload-identity \
    --enable-aad --enable-azure-rbac \
    --attach-acr "$ACR" --generate-ssh-keys --tags "${TAGS[@]}" -o none
else
  estado=$(az aks show -n "$AKS" -g "$RG" --query powerState.code -o tsv)
  [[ "$estado" == "Running" ]] || { log "AKS parado; ligando"; az aks start -n "$AKS" -g "$RG"; }
fi

log "Add-on de roteamento (sem o controlador padrão, que abriria um 4º IP)"
habilitado=$(az aks show -n "$AKS" -g "$RG" --query "ingressProfile.webAppRouting.enabled" -o tsv 2>/dev/null || echo false)
if [[ "$habilitado" != "true" ]]; then
  az aks approuting enable -g "$RG" -n "$AKS" --nginx None -o none ||
    { az aks approuting enable -g "$RG" -n "$AKS" -o none && az aks approuting update -g "$RG" -n "$AKS" --nginx None -o none; }
else
  az aks approuting update -g "$RG" -n "$AKS" --nginx None -o none || true
fi

log "Extensão do Flux"
existe az k8s-extension show -g "$RG" -c "$AKS" -t managedClusters -n flux ||
  az k8s-extension create -g "$RG" -c "$AKS" -t managedClusters --name flux --extension-type microsoft.flux -o none

log "Faixas de IP na plataforma (gitops/plataforma)"
cd "$RAIZ"
git pull -q --ff-only
python3 scripts/plataforma.py gerar --ips "$IPS_PERMITIDOS"
if ! git diff --quiet -- gitops/plataforma; then
  git add gitops/plataforma
  git commit -q -m "plataforma: acesso restrito a $(python3 scripts/plataforma.py ips)"
  git push -q origin main
fi

log "Flux: luza-plataforma (branch main, gitops/plataforma)"
if existe az k8s-configuration flux show -g "$RG" -c "$AKS" -t managedClusters -n luza-plataforma; then
  echo "já existe"
else
  az k8s-configuration flux create -g "$RG" -c "$AKS" -t managedClusters -n luza-plataforma \
    --namespace flux-system --scope cluster \
    -u "https://github.com/$REPO" --branch main --interval 1m \
    --kustomization name=plataforma path=./gitops/plataforma prune=true sync_interval=1m -o none
fi

cat <<EOF

Plataforma pronta. Os IPs aparecem em alguns minutos:
  az aks get-credentials -g $RG -n $AKS && kubectl get svc -n app-routing-system
Próximos passos (em cada repositório, nesta ordem):
  1. luza-timesheet:  ./infra/provisionar.sh
  2. luza-users:      ./infra/provisionar.sh
  3. LUZA-projetos:   ./infra/provisionar.sh
Para trocar os IPs permitidos depois: IPS_PERMITIDOS=... ./infra/provisionar-plataforma.sh
Para economizar no fim do dia: az aks stop -g $RG -n $AKS
EOF
