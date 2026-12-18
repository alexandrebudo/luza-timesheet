"""scripts/plataforma.py: define quem consegue chegar aos serviços sem login. Erro aqui = cadastro exposto."""

import importlib.util
import shutil
import subprocess
from pathlib import Path

import pytest

RAIZ = Path(__file__).resolve().parents[1]
_spec = importlib.util.spec_from_file_location("plataforma", RAIZ / "scripts" / "plataforma.py")
plataforma = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(plataforma)


def test_um_controlador_por_ambiente_com_a_classe_do_ambiente():
    texto = plataforma.controladores(["203.0.113.10/32"])
    for amb in ("dev", "hml", "prd"):
        assert f"metadata: {{name: nginx-{amb}}}" in texto
        assert f"ingressClassName: nginx-{amb}" in texto
    assert texto.count("kind: NginxIngressController") == 3


def test_a_restricao_de_ip_vai_para_os_tres_controladores():
    texto = plataforma.controladores(plataforma.normalizar_ips("203.0.113.10/32, 198.51.100.0/24"))
    assert texto.count('azure-allowed-ip-ranges: "198.51.100.0/24,203.0.113.10/32"') == 3


@pytest.mark.parametrize(
    "ips",
    [
        "",  # sem restrição: proibido enquanto não houver login
        "0.0.0.0/0",
        "::/0",
        "10.0.0.0/8",  # larga demais
        "203.0.113.10/32,0.0.0.0/0",  # uma ruim contamina o conjunto
        "999.1.1.1/32",
        "203.0.113.10/32; rm -rf /",
    ],
)
def test_recusa_acesso_aberto_ou_faixas_invalidas(ips):
    with pytest.raises(ValueError):
        plataforma.normalizar_ips(ips)


def test_normaliza_endereco_sem_mascara_e_remove_duplicadas():
    assert plataforma.normalizar_ips("203.0.113.10, 203.0.113.10/32") == ["203.0.113.10/32"]


def test_cli_nao_escreve_nada_quando_recusa(tmp_path):
    antes = (RAIZ / "gitops/plataforma/controladores.yaml").read_text()
    assert plataforma.main(["gerar", "--ips", "0.0.0.0/0"]) == 2
    assert (RAIZ / "gitops/plataforma/controladores.yaml").read_text() == antes


def test_gera_e_le_as_faixas_em_vigor(tmp_path):
    plataforma.gerar("198.51.100.7", tmp_path)
    assert plataforma.ips_em_vigor(tmp_path) == "198.51.100.7/32"
    assert (tmp_path / "kustomization.yaml").read_text().endswith("  - controladores.yaml\n")


def test_versionado_esta_como_o_gerador_produziria_e_fecha_por_padrao():
    """O repositório nasce com um IP de documentação (TEST-NET-3): ninguém acessa até o provisionamento."""
    ips = plataforma.ips_em_vigor()
    assert ips
    assert (RAIZ / "gitops/plataforma/controladores.yaml").read_text() == plataforma.controladores(ips.split(","))


@pytest.mark.skipif(not shutil.which("kustomize") and not shutil.which("kubectl"), reason="sem kustomize/kubectl")
def test_plataforma_renderiza():
    cmd = ["kustomize", "build"] if shutil.which("kustomize") else ["kubectl", "kustomize"]
    saida = subprocess.run([*cmd, str(RAIZ / "gitops/plataforma")], capture_output=True, text=True, check=True).stdout  # noqa: S603
    assert saida.count("kind: NginxIngressController") == 3
