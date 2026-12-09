import { Usuario, type DadosUsuario } from '../dominio/usuario.js';
import { ConflitoDeVersao, EmailJaCadastrado, ErroDeValidacao, UsuarioNaoEncontrado } from '../dominio/erros.js';
import type { FiltroUsuarios, GeradorDeId, Pagina, Relogio, RepositorioDeUsuarios } from './portas.js';

/** Casos de uso do cadastro de usuários (ARQ-02): orquestram; as regras ficam em Usuario. */
export class CadastroDeUsuarios {
  constructor(
    private readonly repo: RepositorioDeUsuarios,
    private readonly relogio: Relogio,
    private readonly ids: GeradorDeId,
  ) {}

  async cadastrar(dados: DadosUsuario): Promise<Usuario> {
    const usuario = Usuario.criar(this.ids.novo(), dados, this.relogio.agora());
    await this.garantirEmailLivre(usuario.email.valor, usuario.id);
    await this.garantirGestor(usuario.gestorId);
    await this.repo.inserir(usuario);
    return usuario;
  }

  async obter(id: string): Promise<Usuario> {
    const u = await this.repo.obter(id);
    if (!u) throw new UsuarioNaoEncontrado(id);
    return u;
  }

  listar(filtro: FiltroUsuarios): Promise<Pagina<Usuario>> {
    return this.repo.listar(filtro);
  }

  async atualizar(id: string, alteracoes: Partial<DadosUsuario>, versaoEsperada: number): Promise<Usuario> {
    const atual = await this.obterNaVersao(id, versaoEsperada);
    const novo = atual.atualizar(alteracoes, this.relogio.agora());
    if (novo.email.valor !== atual.email.valor) await this.garantirEmailLivre(novo.email.valor, id);
    if (novo.gestorId !== atual.gestorId) await this.garantirGestor(novo.gestorId);
    await this.repo.salvar(novo, atual.versao);
    return novo;
  }

  async inativar(id: string, versaoEsperada: number): Promise<Usuario> {
    const atual = await this.obterNaVersao(id, versaoEsperada);
    const novo = atual.inativar(this.relogio.agora());
    await this.repo.salvar(novo, atual.versao);
    return novo;
  }

  async reativar(id: string, versaoEsperada: number): Promise<Usuario> {
    const atual = await this.obterNaVersao(id, versaoEsperada);
    const novo = atual.reativar(this.relogio.agora());
    await this.repo.salvar(novo, atual.versao);
    return novo;
  }

  /** Exclusão definitiva, para atender pedidos de eliminação de dados (LGPD, SEC-05). */
  async excluir(id: string): Promise<void> {
    await this.obter(id);
    await this.repo.excluir(id);
  }

  private async obterNaVersao(id: string, versaoEsperada: number): Promise<Usuario> {
    const atual = await this.obter(id);
    if (atual.versao !== versaoEsperada) throw new ConflitoDeVersao(versaoEsperada, atual.versao);
    return atual;
  }

  private async garantirEmailLivre(email: string, idDoProprio: string): Promise<void> {
    const outro = await this.repo.obterPorEmail(email);
    if (outro && outro.id !== idDoProprio) throw new EmailJaCadastrado();
  }

  private async garantirGestor(gestorId: string | null): Promise<void> {
    if (!gestorId) return;
    const gestor = await this.repo.obter(gestorId);
    if (!gestor) throw ErroDeValidacao.de('gestorId', 'gestor não encontrado');
    if (gestor.status !== 'ATIVO') throw ErroDeValidacao.de('gestorId', 'o gestor está inativo');
  }
}
