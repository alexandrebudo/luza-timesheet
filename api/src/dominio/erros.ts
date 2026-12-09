/** Erros de domínio explícitos (CC-04). A camada HTTP traduz cada um para Problem Details. */
export interface ErroDeCampo { campo: string; mensagem: string }

export class ErroDeDominio extends Error {
  constructor(mensagem: string) { super(mensagem); this.name = new.target.name; }
}

export class ErroDeValidacao extends ErroDeDominio {
  constructor(readonly campos: ErroDeCampo[]) {
    super(campos.map((c) => `${c.campo}: ${c.mensagem}`).join('; '));
  }
  static de(campo: string, mensagem: string): ErroDeValidacao { return new ErroDeValidacao([{ campo, mensagem }]); }
}

export class UsuarioNaoEncontrado extends ErroDeDominio {
  constructor(readonly id: string) { super(`Usuário ${id} não encontrado.`); }
}

export class EmailJaCadastrado extends ErroDeDominio {
  constructor() { super('Já existe um usuário com este e-mail.'); }
}

export class ConflitoDeVersao extends ErroDeDominio {
  constructor(readonly esperada: number, readonly atual: number) {
    super(`O usuário foi alterado por outra pessoa (versão atual ${atual}, enviada ${esperada}).`);
  }
}
