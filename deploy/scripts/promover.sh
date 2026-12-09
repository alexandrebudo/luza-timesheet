#!/usr/bin/env bash
# Troca a imagem do site e da API num overlay do repositório GitOps. Não mexe em mais nada.
# Uso: promover.sh <caminho/envs/AMBIENTE/kustomization.yaml> <acr-login-server> <tag>
set -euo pipefail
ARQ="$1"; ACR="$2"; TAG="$3"
[[ -f "$ARQ" ]] || { echo "::error::overlay não encontrado: $ARQ"; exit 1; }
[[ "$TAG" =~ ^[0-9a-f]{7,40}$ ]] || { echo "::error::tag inválida: $TAG"; exit 1; }
for app in timesheet-api timesheet-site; do
  n=$(APP="$app" yq '[.images[] | select(.name == strenv(APP))] | length' "$ARQ")
  [[ "$n" == "1" ]] || { echo "::error::$ARQ precisa de exatamente uma entrada images para $app (achou $n)"; exit 1; }
done
TAG="$TAG" ACR="$ACR" yq -i '(.images[] | select(.name == "timesheet-api" or .name == "timesheet-site")) |= (.newTag = strenv(TAG) | .newName = strenv(ACR) + "/" + .name)' "$ARQ"
echo "promovido: $ARQ -> $TAG"
