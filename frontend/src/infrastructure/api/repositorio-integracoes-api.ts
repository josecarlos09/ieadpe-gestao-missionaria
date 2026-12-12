import type { RepositorioRecuperacaoSenha } from '@/application/portas/repositorio-integracoes'

import type { ClienteHttp } from '../http/cliente-http'

export class RepositorioRecuperacaoSenhaApi implements RepositorioRecuperacaoSenha {
  private readonly http: ClienteHttp

  constructor(http: ClienteHttp) {
    this.http = http
  }

  async disponivel() {
    try {
      const r = await this.http.requisitar<{ habilitado: boolean }>(
        '/autenticacao/recuperacao/disponivel',
      )
      return r.habilitado
    } catch {
      return false
    }
  }

  async solicitar(identificador: string) {
    await this.http.requisitar<void>('/autenticacao/recuperacao', {
      metodo: 'POST',
      corpo: { identificador },
    })
  }

  async redefinir(token: string, novaSenha: string) {
    await this.http.requisitar<void>('/autenticacao/recuperacao/redefinir', {
      metodo: 'POST',
      corpo: { token, novaSenha },
    })
  }
}
