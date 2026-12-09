import { Usuario, type EstadoUsuario } from '../dominio/usuario.js';
import { ConflitoDeVersao, EmailJaCadastrado } from '../dominio/erros.js';
import type { FiltroUsuarios, Pagina, RepositorioDeUsuarios } from '../aplicacao/portas.js';

/**
 * Adaptador em memória. Provisório (ADR-002): os dados se perdem a cada reinício do pod.
 * Será trocado por um adaptador de banco sem mudar domínio nem casos de uso.
 */
export class RepositorioEmMemoria implements RepositorioDeUsuarios {
  private readonly dados = new Map<string, EstadoUsuario>();

  async obter(id: string) { const s = this.dados.get(id); return s ? Usuario.restaurar(s) : null; }

  async obterPorEmail(email: string) {
    for (const s of this.dados.values()) if (s.email.valor === email) return Usuario.restaurar(s);
    return null;
  }

  async listar(f: FiltroUsuarios): Promise<Pagina<Usuario>> {
    const busca = f.busca?.trim().toLowerCase();
    const todos = [...this.dados.values()]
      .filter((s) => (!f.status || s.status === f.status) && (!f.perfil || s.perfis.includes(f.perfil)))
      .filter((s) => !busca || s.nome.toLowerCase().includes(busca) || s.email.valor.includes(busca))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR') || a.id.localeCompare(b.id));
    const inicio = (f.pagina - 1) * f.tamanho;
    return { itens: todos.slice(inicio, inicio + f.tamanho).map((s) => Usuario.restaurar(s)), total: todos.length, pagina: f.pagina, tamanho: f.tamanho };
  }

  async inserir(u: Usuario) {
    if (await this.obterPorEmail(u.email.valor)) throw new EmailJaCadastrado();
    this.dados.set(u.id, u.estado());
  }

  async salvar(u: Usuario, versaoAnterior: number) {
    const atual = this.dados.get(u.id);
    if (!atual || atual.versao !== versaoAnterior) throw new ConflitoDeVersao(versaoAnterior, atual?.versao ?? 0);
    this.dados.set(u.id, u.estado());
  }

  async excluir(id: string) { this.dados.delete(id); }

  async disponivel() { return true; }
}
