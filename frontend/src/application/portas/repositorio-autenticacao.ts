import type { UsuarioLogado } from '@/domain/entidades/usuario'

export interface Credenciais {
  login: string
  senha: string
}

export interface ResultadoLogin {
  token: string
  usuario: UsuarioLogado
}

export interface RepositorioAutenticacao {
  autenticar(credenciais: Credenciais): Promise<ResultadoLogin>
  obterUsuarioLogado(token: string): Promise<UsuarioLogado>
  /** Troca a própria senha. A API encerra todas as sessões: é preciso entrar de novo. */
  alterarSenha(senhaAtual: string, novaSenha: string): Promise<void>
  encerrarSessao(token: string): Promise<void>
}
