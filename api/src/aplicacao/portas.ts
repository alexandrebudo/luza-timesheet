import type { Perfil, StatusUsuario, Usuario } from '../dominio/usuario.js';

export interface FiltroUsuarios {
  status?: StatusUsuario;
  perfil?: Perfil;
  busca?: string;
  pagina: number;
  tamanho: number;
}

export interface Pagina<T> { itens: T[]; total: number; pagina: number; tamanho: number }

/** Porta de persistência (ARQ-03). salvar() falha com ConflitoDeVersao se a versão anterior não for a esperada. */
export interface RepositorioDeUsuarios {
  obter(id: string): Promise<Usuario | null>;
  obterPorEmail(email: string): Promise<Usuario | null>;
  listar(filtro: FiltroUsuarios): Promise<Pagina<Usuario>>;
  inserir(usuario: Usuario): Promise<void>;
  salvar(usuario: Usuario, versaoAnterior: number): Promise<void>;
  excluir(id: string): Promise<void>;
  /** Readiness: a dependência está disponível? */
  disponivel(): Promise<boolean>;
}

export interface Relogio { agora(): Date }
export interface GeradorDeId { novo(): string }
