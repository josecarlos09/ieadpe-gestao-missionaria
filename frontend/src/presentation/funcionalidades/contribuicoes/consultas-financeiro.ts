import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import type { FiltrosPainel, FiltrosPrestacoes } from '@/application/portas/repositorio-financeiro'
import type { FiltrosRelatorio, NovaPrestacao, TipoRelatorio } from '@/domain/entidades/financeiro'
import type { Paginacao } from '@/domain/paginacao'
import { useCasosDeUso } from '@/presentation/contexto/casos-de-uso'

import { chavesGestao } from '../gestao/consultas-gestao'

export const chavesFinanceiro = {
  prestacoes: ['prestacoes'] as const,
  painel: ['painel'] as const,
  relatorios: ['relatorios'] as const,
  meu: ['me', 'financeiro'] as const,
}

export function useListaPrestacoes(
  filtros: FiltrosPrestacoes,
  paginacao: Paginacao<'dataPrestacao'>,
) {
  const { prestacoes } = useCasosDeUso().financeiro
  return useQuery({
    queryKey: [...chavesFinanceiro.prestacoes, 'lista', filtros, paginacao],
    queryFn: () => prestacoes.listar(filtros, paginacao),
    placeholderData: keepPreviousData,
  })
}

export function useTotalPrestacoes(filtros: FiltrosPrestacoes) {
  const { prestacoes } = useCasosDeUso().financeiro
  return useQuery({
    queryKey: [...chavesFinanceiro.prestacoes, 'total', filtros],
    queryFn: () => prestacoes.total(filtros),
    placeholderData: keepPreviousData,
  })
}

/** Lançar ou excluir mexe em talões, agentes, painel e relatórios: tudo recarrega. */
function useRecarregarDepoisDePrestacao() {
  const cliente = useQueryClient()
  return () =>
    Promise.all(
      [
        chavesFinanceiro.prestacoes,
        chavesFinanceiro.painel,
        chavesFinanceiro.relatorios,
        chavesGestao.taloes,
        chavesGestao.agentes,
        chavesGestao.me,
      ].map((queryKey) => cliente.invalidateQueries({ queryKey })),
    )
}

export function useRegistrarPrestacao() {
  const { prestacoes } = useCasosDeUso().financeiro
  const recarregar = useRecarregarDepoisDePrestacao()
  return useMutation({
    mutationFn: (nova: NovaPrestacao) => prestacoes.registrar(nova),
    onSettled: recarregar,
  })
}

export function useExcluirPrestacao() {
  const { prestacoes } = useCasosDeUso().financeiro
  const recarregar = useRecarregarDepoisDePrestacao()
  return useMutation({
    mutationFn: (id: string) => prestacoes.excluir(id),
    onSettled: recarregar,
  })
}

export function usePainel(filtros: FiltrosPainel) {
  const { painel } = useCasosDeUso().financeiro
  return useQuery({
    queryKey: [...chavesFinanceiro.painel, filtros],
    queryFn: () => painel.carregar(filtros),
    placeholderData: keepPreviousData,
  })
}

export function useRelatorio(tipo: TipoRelatorio, filtros: FiltrosRelatorio | undefined) {
  const { relatorios } = useCasosDeUso().financeiro
  return useQuery({
    queryKey: [...chavesFinanceiro.relatorios, tipo, filtros],
    queryFn: () => relatorios.gerar(tipo, filtros as FiltrosRelatorio),
    enabled: Boolean(filtros),
    placeholderData: keepPreviousData,
  })
}

export function useMinhasPrestacoes(
  paginacao: Paginacao<'dataPrestacao'>,
  desde?: Date,
  ate?: Date,
) {
  const { meu } = useCasosDeUso().financeiro
  return useQuery({
    queryKey: [...chavesFinanceiro.meu, 'prestacoes', paginacao, desde, ate],
    queryFn: () => meu.minhasPrestacoes(paginacao, desde, ate),
    placeholderData: keepPreviousData,
  })
}

/** Todas as prestações do agente (para a linha do tempo), página por página, até 500. */
export function useTodasMinhasPrestacoes() {
  const { meu } = useCasosDeUso().financeiro
  return useQuery({
    queryKey: [...chavesFinanceiro.meu, 'prestacoes', 'todas'],
    queryFn: async () => {
      const itens = []
      for (let pagina = 0; pagina < 25; pagina++) {
        const r = await meu.minhasPrestacoes({
          pagina,
          tamanho: 20,
          ordenarPor: 'dataPrestacao',
          direcao: 'desc',
        })
        itens.push(...r.itens)
        if (pagina + 1 >= r.totalPaginas) break
      }
      return itens
    },
  })
}

export function useMinhasEntregas() {
  const { meu } = useCasosDeUso().financeiro
  return useQuery({
    queryKey: [...chavesFinanceiro.meu, 'entregas'],
    queryFn: () => meu.minhasEntregas(),
  })
}

export function useMeuResumo() {
  const { meu } = useCasosDeUso().financeiro
  return useQuery({ queryKey: [...chavesFinanceiro.meu, 'resumo'], queryFn: () => meu.meuResumo() })
}
