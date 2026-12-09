import type {
  CampoOrdenacaoUsuario,
  FiltrosUsuarios,
  RepositorioUsuarios,
} from '@/application/portas/repositorio-usuarios'
import type { StatusUsuario } from '@/domain/entidades/enumeracoes'
import type { DadosUsuario, Usuario } from '@/domain/entidades/usuario'
import type { Pagina, Paginacao } from '@/domain/paginacao'

import type { ClienteHttp } from '../http/cliente-http'
import type { PaginaDto, UsuarioDto } from './dtos'
import { escreverPaginacao, lerPagina } from './mapeadores/paginacao'
import { escreverUsuario, lerUsuario } from './mapeadores/usuario'

const CAMPOS_ORDENACAO: Record<CampoOrdenacaoUsuario, string> = {
  nome: 'nome',
  login: 'login',
  criadoEm: 'criadoEm',
}

export class RepositorioUsuariosApi implements RepositorioUsuarios {
  private readonly http: ClienteHttp

  constructor(http: ClienteHttp) {
    this.http = http
  }

  async listar(
    filtros: FiltrosUsuarios,
    paginacao: Paginacao<CampoOrdenacaoUsuario>,
  ): Promise<Pagina<Usuario>> {
    const dto = await this.http.requisitar<PaginaDto<UsuarioDto>>('/usuarios', {
      parametros: { ...filtros, ...escreverPaginacao(paginacao, CAMPOS_ORDENACAO) },
    })
    return lerPagina(dto, lerUsuario)
  }

  async buscarPorId(id: string): Promise<Usuario> {
    return lerUsuario(await this.http.requisitar<UsuarioDto>(this.caminho(id)))
  }

  async cadastrar(dados: DadosUsuario): Promise<Usuario> {
    const dto = await this.http.requisitar<UsuarioDto>('/usuarios', {
      metodo: 'POST',
      corpo: escreverUsuario(dados),
    })
    return lerUsuario(dto)
  }

  async atualizar(id: string, dados: DadosUsuario, versao: number): Promise<Usuario> {
    const dto = await this.http.requisitar<UsuarioDto>(this.caminho(id), {
      metodo: 'PUT',
      corpo: escreverUsuario({ ...dados, senha: undefined }),
      cabecalhos: { 'If-Match': `"${versao}"` },
    })
    return lerUsuario(dto)
  }

  async alterarStatus(id: string, status: StatusUsuario): Promise<Usuario> {
    const dto = await this.http.requisitar<UsuarioDto>(`${this.caminho(id)}/status`, {
      metodo: 'PATCH',
      corpo: { status },
    })
    return lerUsuario(dto)
  }

  async redefinirSenha(id: string, novaSenha: string): Promise<void> {
    await this.http.requisitar<void>(`${this.caminho(id)}/senha`, {
      metodo: 'PUT',
      corpo: { novaSenha },
    })
  }

  private caminho(id: string): string {
    return `/usuarios/${encodeURIComponent(id)}`
  }
}
