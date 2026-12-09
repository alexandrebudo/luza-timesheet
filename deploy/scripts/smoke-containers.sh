#!/usr/bin/env bash
# Testa as imagens como vão rodar no cluster: site e API na mesma rede, site repassando /api.
# Uso: smoke-containers.sh <imagem-api> <imagem-site>
set -euo pipefail
API="$1"; SITE="$2"
trap 'docker logs timesheet-api 2>&1 | tail -20; docker rm -f timesheet-api timesheet-site >/dev/null 2>&1 || true; docker network rm ts-smoke >/dev/null 2>&1 || true' EXIT
docker network create ts-smoke >/dev/null
docker run -d --name timesheet-api --network ts-smoke --read-only --cap-drop ALL "$API" >/dev/null
docker run -d --name timesheet-site --network ts-smoke --cap-drop ALL -p 8080:8080 "$SITE" >/dev/null
for i in $(seq 1 30); do curl -sf localhost:8080/api/health/ready >/dev/null && break; sleep 1; done
ok(){ echo "ok  - $1"; }; falha(){ echo "FALHOU - $1"; exit 1; }
[[ $(curl -s -o /dev/null -w '%{http_code}' localhost:8080/health) == 200 ]] && ok "site /health 200" || falha "site /health"
curl -s localhost:8080/ | grep -q '<div id="root">' && ok "site serve o index" || falha "site index"
[[ $(curl -s -o /dev/null -w '%{http_code}' localhost:8080/pmo-rota-qualquer) == 200 ]] && ok "fallback de rota do SPA" || falha "fallback SPA"
ASSET=$(curl -s localhost:8080/ | grep -o '/assets/[^"]*\.js' | head -1)
for c in / "$ASSET" /health; do
  h=$(curl -sI "localhost:8080$c")
  for k in 'x-content-type-options: nosniff' 'x-frame-options: deny' 'content-security-policy:' 'referrer-policy:'; do
    echo "$h" | grep -qi "$k" || falha "cabeçalho '$k' ausente em $c"
  done
done; ok "cabeçalhos de segurança em /, assets e /health"
[[ $(curl -s -o /dev/null -w '%{http_code}' localhost:8080/api/health/ready) == 200 ]] && ok "proxy /api -> API" || falha "proxy /api"
c=$(curl -s -o /tmp/r.json -w '%{http_code}' -X POST localhost:8080/api/v1/usuarios -H 'content-type: application/json' \
  -d '{"nome":"Teste Smoke","email":"smoke@exemplo.com","vinculo":"CLT","perfis":["TEAM_MEMBER"],"jornadaDiariaMinutos":480}')
[[ "$c" == 201 ]] && ok "POST /api/v1/usuarios 201" || { cat /tmp/r.json; falha "POST usuario ($c)"; }
curl -s localhost:8080/api/v1/usuarios | grep -q '"total":1' && ok "GET lista com 1 usuário" || falha "GET lista"
[[ $(curl -s -o /dev/null -w '%{http_code}' localhost:8080/api/openapi.yaml) == 200 ]] && ok "OpenAPI publicado" || falha "OpenAPI"
[[ $(docker exec timesheet-api id -u) == 1000 ]] && ok "API roda como usuário 1000 (não root)" || falha "API como root"
[[ $(docker exec timesheet-site id -u) != 0 ]] && ok "site não roda como root" || falha "site como root"
docker logs timesheet-api 2>&1 | grep -q '"severity":"INFO"' && ok "logs da API em JSON estruturado" || falha "logs estruturados"
docker logs timesheet-api 2>&1 | grep -q 'smoke@exemplo.com' && falha "e-mail apareceu no log (LOG-04)" || ok "sem dado pessoal no log"
t0=$(date +%s); docker stop -t 20 timesheet-api >/dev/null; t=$(( $(date +%s) - t0 ))
(( t < 10 )) && ok "graceful shutdown em ${t}s" || falha "shutdown demorou ${t}s"
