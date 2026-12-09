import type { RepositorioUsuarios } from '@/application/portas/repositorio-usuarios'
import type { Usuario } from '@/domain/entidades/usuario'

export class BuscarUsuario {
  private readonly repositorio: RepositorioUsuarios

  constructor(repositorio: RepositorioUsuarios) {
    this.repositorio = repositorio
  }

  executar(id: string): Promise<Usuario> {
    return this.repositorio.buscarPorId(id)
  }
}
