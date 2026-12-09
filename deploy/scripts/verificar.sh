#!/usr/bin/env bash
# Verificação pós-deploy (DEP-06), só com leitura no cluster: espera o Flux aplicar a tag,
# o rollout concluir e o site e a API responderem 200 pelo IP público do ambiente.
# Uso: verificar.sh <namespace> <tag>
set -euo pipefail
NS="$1"; TAG="$2"; LIMITE=$((SECONDS + 600))
for d in timesheet-api timesheet-site; do
  echo "aguardando o Flux aplicar $d:$TAG em $NS..."
  until kubectl -n "$NS" get deploy "$d" -o jsonpath='{.spec.template.spec.containers[0].image}' 2>/dev/null | grep -q ":$TAG\$"; do
    (( SECONDS < LIMITE )) || { echo "::error::Flux não aplicou $d:$TAG em 10 min"; kubectl -n "$NS" get deploy -o wide || true; exit 1; }
    sleep 15
  done
  kubectl -n "$NS" rollout status "deploy/$d" --timeout=300s
done
until IP=$(kubectl -n "$NS" get svc timesheet-site -o jsonpath='{.status.loadBalancer.ingress[0].ip}') && [[ -n "$IP" ]]; do
  (( SECONDS < LIMITE )) || { echo "::error::sem IP público para timesheet-site"; exit 1; }
  sleep 10
done
falhou=0
for caminho in /health / /api/health/ready /api/v1/usuarios; do
  c=$(curl -sS -o /dev/null -w '%{http_code}' --max-time 10 "http://$IP$caminho" || echo 000)
  echo "GET $caminho -> HTTP $c"; [[ "$c" == "200" ]] || falhou=1
done
echo "url=http://$IP" >> "${GITHUB_OUTPUT:-/dev/null}"
{ echo "### Verificação $NS ($TAG)"; echo "- Site: http://$IP"; echo "- Imagens: $(kubectl -n "$NS" get deploy -o jsonpath='{range .items[*]}{.spec.template.spec.containers[0].image} {end}')"; } >> "${GITHUB_STEP_SUMMARY:-/dev/null}"
exit $falhou
