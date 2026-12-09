import type {
  CampoOrdenacaoUsuario,
  FiltrosUsuarios,
  RepositorioUsuarios,
} from '@/application/portas/repositorio-usuarios'
import type { Usuario } from '@/domain/entidades/usuario'
import type { Pagina, Paginacao } from '@/domain/paginacao'

import { dentroDosLimites, semCamposVazios } from '../comum'

export class ListarUsuarios {
  private readonly repositorio: RepositorioUsuarios

  constructor(repositorio: RepositorioUsuarios) {
    this.repositorio = repositorio
  }

  executar(
    filtros: FiltrosUsuarios,
    paginacao: Paginacao<CampoOrdenacaoUsuario>,
  ): Promise<Pagina<Usuario>> {
    return this.repositorio.listar(semCamposVazios(filtros), dentroDosLimites(paginacao))
  }
}
