import { ErroValidacao } from '@/application/erros'
import type { RepositorioUsuarios } from '@/application/portas/repositorio-usuarios'
import { type DadosUsuario, senhaForte, type Usuario } from '@/domain/entidades/usuario'

import { MENSAGEM_REGRA_SENHA } from '../autenticacao/alterar-senha'

export interface Edicao {
  id: string
  /** Versão lida do registro (If-Match). */
  versao: number
}

export class SalvarUsuario {
  private readonly repositorio: RepositorioUsuarios

  constructor(repositorio: RepositorioUsuarios) {
    this.repositorio = repositorio
  }

  async executar(dados: DadosUsuario, edicao?: Edicao): Promise<Usuario> {
    const email = dados.email?.trim()
    const normalizados: DadosUsuario = {
      login: dados.login.trim(),
      nome: dados.nome.trim(),
      email: email ? email : undefined,
      perfil: dados.perfil,
      senha: undefined,
    }
    if (edicao) {
      return this.repositorio.atualizar(edicao.id, normalizados, edicao.versao)
    }
    // A senha não é aparada: espaço é proibido e a pessoa precisa entrar com o que foi digitado.
    if (!dados.senha) {
      throw new ErroValidacao('Defina uma senha.', {
        senha: 'Defina uma senha para o primeiro acesso.',
      })
    }
    if (!senhaForte(dados.senha)) {
      throw new ErroValidacao('A senha não segue a regra.', { senha: MENSAGEM_REGRA_SENHA })
    }
    return this.repositorio.cadastrar({ ...normalizados, senha: dados.senha })
  }
}
