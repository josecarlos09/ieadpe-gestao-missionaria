import type {
  Credenciais,
  RepositorioAutenticacao,
  ResultadoLogin,
} from '@/application/portas/repositorio-autenticacao'
import type { UsuarioLogado } from '@/domain/entidades/usuario'

import type { ClienteHttp } from '../http/cliente-http'
import type { LoginRespostaDto, UsuarioDto } from './dtos'
import { lerUsuarioLogado } from './mapeadores/usuario'

export class RepositorioAutenticacaoApi implements RepositorioAutenticacao {
  private readonly http: ClienteHttp

  constructor(http: ClienteHttp) {
    this.http = http
  }

  async autenticar(credenciais: Credenciais): Promise<ResultadoLogin> {
    const resposta = await this.http.requisitar<LoginRespostaDto>('/autenticacao/login', {
      metodo: 'POST',
      corpo: credenciais,
    })
    return { token: resposta.token, usuario: lerUsuarioLogado(resposta.usuario) }
  }

  async obterUsuarioLogado(token: string): Promise<UsuarioLogado> {
    return lerUsuarioLogado(await this.http.requisitar<UsuarioDto>('/usuarios/me', { token }))
  }

  async encerrarSessao(token: string): Promise<void> {
    await this.http.requisitar<void>('/autenticacao/logout', { metodo: 'POST', token })
  }

  async alterarSenha(senhaAtual: string, novaSenha: string): Promise<void> {
    await this.http.requisitar<void>('/usuarios/me/senha', {
      metodo: 'PUT',
      corpo: { senhaAtual, novaSenha },
    })
  }
}
