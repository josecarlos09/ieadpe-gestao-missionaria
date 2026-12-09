import { ErroValidacao } from '@/application/erros'
import type { ArmazenamentoSessao } from '@/application/portas/armazenamento-sessao'
import type { RepositorioAutenticacao } from '@/application/portas/repositorio-autenticacao'
import { senhaForte } from '@/domain/entidades/usuario'

export const MENSAGEM_REGRA_SENHA =
  'Use pelo menos 8 caracteres, com letras e números, sem espaços.'

export interface TrocaDeSenha {
  senhaAtual: string
  novaSenha: string
  confirmacao: string
}

/**
 * Troca a própria senha. A API invalida todas as sessões do usuário, inclusive a atual: a sessão local é encerrada e
 * a pessoa entra de novo com a senha nova.
 */
export class AlterarSenha {
  private readonly repositorio: RepositorioAutenticacao
  private readonly armazenamento: ArmazenamentoSessao

  constructor(repositorio: RepositorioAutenticacao, armazenamento: ArmazenamentoSessao) {
    this.repositorio = repositorio
    this.armazenamento = armazenamento
  }

  async executar(troca: TrocaDeSenha): Promise<void> {
    const campos: Record<string, string> = {}
    if (!troca.senhaAtual) campos.senhaAtual = 'Informe a senha atual.'
    if (!senhaForte(troca.novaSenha)) campos.novaSenha = MENSAGEM_REGRA_SENHA
    else if (troca.novaSenha === troca.senhaAtual)
      campos.novaSenha = 'A nova senha precisa ser diferente da atual.'
    if (troca.confirmacao !== troca.novaSenha) campos.confirmacao = 'As senhas não conferem.'
    if (Object.keys(campos).length > 0) {
      throw new ErroValidacao('Revise os campos da senha.', campos)
    }
    await this.repositorio.alterarSenha(troca.senhaAtual, troca.novaSenha)
    this.armazenamento.limpar()
  }
}
