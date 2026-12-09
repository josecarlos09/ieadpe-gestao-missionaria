import type { PerfilUsuario, StatusUsuario } from '@/domain/entidades/enumeracoes'
import type { DadosUsuario, Usuario } from '@/domain/entidades/usuario'
import type { Pagina, Paginacao } from '@/domain/paginacao'

export interface FiltrosUsuarios {
  nome?: string
  login?: string
  perfil?: PerfilUsuario
  status?: StatusUsuario
}

export type CampoOrdenacaoUsuario = 'nome' | 'login' | 'criadoEm'

export interface RepositorioUsuarios {
  listar(
    filtros: FiltrosUsuarios,
    paginacao: Paginacao<CampoOrdenacaoUsuario>,
  ): Promise<Pagina<Usuario>>
  buscarPorId(id: string): Promise<Usuario>
  cadastrar(dados: DadosUsuario): Promise<Usuario>
  /** {@code versao}: a versão lida (If-Match); se outra pessoa gravou antes, a API recusa com 412. */
  atualizar(id: string, dados: DadosUsuario, versao: number): Promise<Usuario>
  alterarStatus(id: string, status: StatusUsuario): Promise<Usuario>
  redefinirSenha(id: string, novaSenha: string): Promise<void>
}
