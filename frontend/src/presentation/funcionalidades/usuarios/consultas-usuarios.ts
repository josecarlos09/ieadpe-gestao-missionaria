import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import type { Edicao } from '@/application/casos-de-uso/usuarios/salvar-usuario'
import type {
  CampoOrdenacaoUsuario,
  FiltrosUsuarios,
} from '@/application/portas/repositorio-usuarios'
import type { StatusUsuario } from '@/domain/entidades/enumeracoes'
import type { DadosUsuario, Usuario } from '@/domain/entidades/usuario'
import type { Paginacao } from '@/domain/paginacao'
import { useCasosDeUso } from '@/presentation/contexto/casos-de-uso'
import { aposGravar } from '@/presentation/lib/cache-listas'

/** Chaves de cache dos usuários. Invalidar `todas` recarrega listas e detalhes. */
export const chavesUsuarios = {
  todas: ['usuarios'] as const,
  lista: (filtros: FiltrosUsuarios, paginacao: Paginacao<CampoOrdenacaoUsuario>) =>
    ['usuarios', 'lista', filtros, paginacao] as const,
  detalhe: (id: string) => ['usuarios', 'detalhe', id] as const,
}

export function useListaUsuarios(
  filtros: FiltrosUsuarios,
  paginacao: Paginacao<CampoOrdenacaoUsuario>,
) {
  const { listar } = useCasosDeUso().usuarios
  return useQuery({
    queryKey: chavesUsuarios.lista(filtros, paginacao),
    queryFn: () => listar.executar(filtros, paginacao),
    placeholderData: keepPreviousData,
  })
}

export function useUsuario(id: string | undefined) {
  const { buscar } = useCasosDeUso().usuarios
  return useQuery({
    queryKey: chavesUsuarios.detalhe(id ?? ''),
    queryFn: () => buscar.executar(id as string),
    enabled: Boolean(id),
  })
}

function useAoMudarUsuario() {
  const clienteConsultas = useQueryClient()
  return (usuario?: Usuario) => aposGravar(clienteConsultas, chavesUsuarios.todas, usuario)
}

export function useSalvarUsuario(edicao?: Edicao) {
  const { salvar } = useCasosDeUso().usuarios
  const aoMudar = useAoMudarUsuario()
  return useMutation({
    mutationFn: (dados: DadosUsuario) => salvar.executar(dados, edicao),
    onSuccess: aoMudar,
  })
}

export function useAlterarStatusUsuario() {
  const { alterarStatus } = useCasosDeUso().usuarios
  const aoMudar = useAoMudarUsuario()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: StatusUsuario }) =>
      alterarStatus.executar(id, status),
    onSuccess: aoMudar,
  })
}

export function useRedefinirSenhaUsuario() {
  const { redefinirSenha } = useCasosDeUso().usuarios
  return useMutation({
    mutationFn: ({ id, novaSenha }: { id: string; novaSenha: string }) =>
      redefinirSenha.executar(id, novaSenha),
  })
}
