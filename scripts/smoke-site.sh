#!/usr/bin/env bash
# Testa a imagem do site como vai rodar no cluster: nginx sem root, cabeçalhos de segurança e rotas do SPA.
# Uso: scripts/smoke-site.sh <imagem>
set -euo pipefail
IMG="$1"
trap 'docker rm -f timesheet-site >/dev/null 2>&1 || true' EXIT
docker run -d --name timesheet-site --cap-drop ALL -p 8080:8080 "$IMG" >/dev/null
for _ in $(seq 1 30); do curl -sf localhost:8080/health >/dev/null && break; sleep 1; done

checar() {  # checar "descrição" comando...
  local desc="$1"; shift
  if "$@"; then echo "ok  - $desc"; else echo "FALHOU - $desc"; exit 1; fi
}
status() { curl -s -o /dev/null -w '%{http_code}' "localhost:8080$1"; }
tem_cabecalhos() {
  local h; h=$(curl -sI "localhost:8080$1")
  for k in 'x-content-type-options: nosniff' 'x-frame-options: deny' 'content-security-policy:' 'referrer-policy:'; do
    grep -qi "$k" <<<"$h" || { echo "cabeçalho '$k' ausente em $1"; return 1; }
  done
}

checar "/health 200" test "$(status /health)" = 200
checar "serve o index" grep -q '<div id="root">' <(curl -s localhost:8080/)
checar "fallback de rota do SPA" test "$(status /pmo)" = 200
ASSET=$(curl -s localhost:8080/ | grep -o '/assets/[^"]*\.js' | head -1)
for c in / "$ASSET" /health; do checar "cabeçalhos de segurança em $c" tem_cabecalhos "$c"; done
checar "não roda como root" test "$(docker exec timesheet-site id -u)" != 0
