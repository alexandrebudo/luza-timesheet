#!/usr/bin/env python3
"""Gera a plataforma de ingress do budo-lab (gitops/plataforma): um controlador NGINX por ambiente.

Uso:
  plataforma.py gerar --ips 203.0.113.10/32,198.51.100.0/24
  plataforma.py ips          imprime as faixas em vigor

Cada ambiente (dev, hml, prd) ganha um controlador do add-on de roteamento do AKS, com IP público próprio e
classe nginx-<ambiente>. Os serviços da LUZA publicam nele: / (Timesheet), /usuarios e /projetos.

Os serviços ainda não têm login (ADR-003 do LUZA-projetos, ADR-002 do luza-users): por isso a restrição por
IP de origem é obrigatória. Sem faixas, nada é gerado; 0.0.0.0/0 e ::/0 são recusados.

O arquivo é sempre regenerado inteiro, a partir dos parâmetros: ninguém edita YAML à mão.
"""

import argparse
import ipaddress
import re
import sys
from pathlib import Path

AMBIENTES = ("dev", "hml", "prd")
RAIZ = Path(__file__).resolve().parent.parent / "gitops" / "plataforma"
PREFIXO_MINIMO = 16  # faixa mais larga aceita: /16 (IPv4) — mais que isso não é "restringir"


def normalizar_ips(texto: str) -> list[str]:
    faixas = [p.strip() for p in (texto or "").split(",") if p.strip()]
    if not faixas:
        raise ValueError("informe ao menos uma faixa de IP de origem (--ips); sem login, o acesso aberto é proibido")
    saida = []
    for f in faixas:
        try:
            rede = ipaddress.ip_network(f, strict=False)
        except ValueError as e:
            raise ValueError(f"faixa inválida: {f}") from e
        minimo = PREFIXO_MINIMO if rede.version == 4 else 48
        if rede.prefixlen < minimo:
            raise ValueError(f"faixa larga demais: {f} (mínimo /{minimo}); 0.0.0.0/0 nunca é aceito")
        saida.append(str(rede))
    return sorted(set(saida))


def controladores(ips: list[str]) -> str:
    blocos = ["# Gerado por scripts/plataforma.py — não edite à mão."]
    for amb in AMBIENTES:
        blocos.append(
            "\n".join(
                [
                    "---",
                    "apiVersion: approuting.kubernetes.azure.com/v1alpha1",
                    "kind: NginxIngressController",
                    f"metadata: {{name: nginx-{amb}}}",
                    "spec:",
                    f"  ingressClassName: nginx-{amb}",
                    f"  controllerNamePrefix: nginx-{amb}",
                    "  loadBalancerAnnotations:",
                    f'    service.beta.kubernetes.io/azure-allowed-ip-ranges: "{",".join(ips)}"',
                    "  scaling: {minReplicas: 1, maxReplicas: 2}   # cabe no nó único do lab",
                ]
            )
        )
    return "\n".join(blocos) + "\n"


def kustomization() -> str:
    return "# Gerado por scripts/plataforma.py — não edite à mão.\nresources:\n  - controladores.yaml\n"


def ips_em_vigor(raiz: Path = RAIZ) -> str:
    arquivo = raiz / "controladores.yaml"
    if not arquivo.exists():
        return ""
    m = re.search(r'azure-allowed-ip-ranges:\s*"([^"]*)"', arquivo.read_text(encoding="utf-8"))
    return m.group(1) if m else ""


def gerar(ips_texto: str, raiz: Path = RAIZ) -> None:
    ips = normalizar_ips(ips_texto)
    raiz.mkdir(parents=True, exist_ok=True)
    (raiz / "controladores.yaml").write_text(controladores(ips), encoding="utf-8")
    (raiz / "kustomization.yaml").write_text(kustomization(), encoding="utf-8")


def main(argv: list[str]) -> int:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)
    g = sub.add_parser("gerar")
    g.add_argument("--ips", required=True, help="faixas CIDR separadas por vírgula")
    sub.add_parser("ips")
    a = p.parse_args(argv)
    if a.cmd == "ips":
        print(ips_em_vigor())
        return 0
    try:
        gerar(a.ips)
    except ValueError as e:
        print(f"erro: {e}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
