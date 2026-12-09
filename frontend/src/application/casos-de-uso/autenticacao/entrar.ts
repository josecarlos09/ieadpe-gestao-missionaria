import { ErroValidacao } from '@/application/erros'
import type { ArmazenamentoSessao, Sessao } from '@/application/portas/armazenamento-sessao'
import type {
  Credenciais,
  RepositorioAutenticacao,
} from '@/application/portas/repositorio-autenticacao'

/** Entra no sistema: o login já devolve o usuário (perfil incluso), sem uma segunda chamada. */
export class Entrar {
  private readonly repositorio: RepositorioAutenticacao
  private readonly armazenamento: ArmazenamentoSessao

  constructor(repositorio: RepositorioAutenticacao, armazenamento: ArmazenamentoSessao) {
    this.repositorio = repositorio
    this.armazenamento = armazenamento
  }

  async executar(credenciais: Credenciais): Promise<Sessao> {
    const login = credenciais.login.trim()
    if (!login || !credenciais.senha) {
      throw new ErroValidacao('Informe o usuário e a senha.', {
        ...(login ? {} : { login: 'Informe o usuário.' }),
        ...(credenciais.senha ? {} : { senha: 'Informe a senha.' }),
      })
    }
    const sessao: Sessao = await this.repositorio.autenticar({ login, senha: credenciais.senha })
    this.armazenamento.salvar(sessao)
    return sessao
  }
}
