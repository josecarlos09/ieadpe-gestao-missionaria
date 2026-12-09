import { ErroValidacao } from '@/application/erros'
import type { RepositorioUsuarios } from '@/application/portas/repositorio-usuarios'
import type { StatusUsuario } from '@/domain/entidades/enumeracoes'
import { senhaForte, type Usuario } from '@/domain/entidades/usuario'

import { MENSAGEM_REGRA_SENHA } from '../autenticacao/alterar-senha'

/** Ativa ou inativa um usuário. A API impede alterar a si mesmo e inativar o último ADMIN ativo. */
export class AlterarStatusUsuario {
  private readonly repositorio: RepositorioUsuarios

  constructor(repositorio: RepositorioUsuarios) {
    this.repositorio = repositorio
  }

  executar(id: string, status: StatusUsuario): Promise<Usuario> {
    return this.repositorio.alterarStatus(id, status)
  }
}

/** Redefine a senha de outro usuário (esqueceu a senha). As sessões dele são encerradas pela API. */
export class RedefinirSenhaUsuario {
  private readonly repositorio: RepositorioUsuarios

  constructor(repositorio: RepositorioUsuarios) {
    this.repositorio = repositorio
  }

  async executar(id: string, novaSenha: string): Promise<void> {
    if (!senhaForte(novaSenha)) {
      throw new ErroValidacao('A senha não segue a regra.', { novaSenha: MENSAGEM_REGRA_SENHA })
    }
    await this.repositorio.redefinirSenha(id, novaSenha)
  }
}
