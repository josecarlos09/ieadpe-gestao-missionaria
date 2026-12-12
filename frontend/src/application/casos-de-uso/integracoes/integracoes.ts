import { MENSAGEM_REGRA_SENHA } from '@/application/casos-de-uso/autenticacao/alterar-senha'
import type { RepositorioRecuperacaoSenha } from '@/application/portas/repositorio-integracoes'
import { senhaForte } from '@/domain/entidades/usuario'

/** Recuperação de senha pelo e-mail cadastrado. */
export class RecuperarSenha {
  private readonly repositorio: RepositorioRecuperacaoSenha

  constructor(repositorio: RepositorioRecuperacaoSenha) {
    this.repositorio = repositorio
  }

  disponivel() {
    return this.repositorio.disponivel()
  }

  solicitar(identificador: string) {
    const valor = identificador.trim()
    if (!valor) throw new Error('Informe o seu usuário ou e-mail.')
    return this.repositorio.solicitar(valor)
  }

  redefinir(token: string, novaSenha: string, confirmacao: string) {
    if (!token) throw new Error('Link de redefinição incompleto. Abra de novo o link do e-mail.')
    if (!senhaForte(novaSenha)) throw new Error(MENSAGEM_REGRA_SENHA)
    if (novaSenha !== confirmacao) throw new Error('A confirmação não é igual à nova senha.')
    return this.repositorio.redefinir(token, novaSenha)
  }
}
