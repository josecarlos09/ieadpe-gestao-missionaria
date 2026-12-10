import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import type {
  EnvioEmail,
  PedidoEnvioEmail,
  SituacaoLinha,
  TipoImportacao,
} from '@/domain/entidades/integracoes'
import type { Paginacao } from '@/domain/paginacao'
import { useCasosDeUso } from '@/presentation/contexto/casos-de-uso'

import { chavesGestao } from '../gestao/consultas-gestao'
import { chavesFinanceiro } from '../contribuicoes/consultas-financeiro'

export const chavesIntegracoes = {
  emailHabilitado: ['emails', 'habilitado'] as const,
  emails: ['emails'] as const,
  importacoes: ['importacoes'] as const,
  recuperacao: ['recuperacao', 'disponivel'] as const,
}

export function useEmailHabilitado() {
  const { emails } = useCasosDeUso().integracoes
  return useQuery({
    queryKey: chavesIntegracoes.emailHabilitado,
    queryFn: () => emails.habilitado(),
    staleTime: 5 * 60_000,
  })
}

export function useEnviarEmail() {
  const { emails } = useCasosDeUso().integracoes
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (pedido: PedidoEnvioEmail) => emails.enviar(pedido),
    onSettled: () => cliente.invalidateQueries({ queryKey: chavesIntegracoes.emails }),
  })
}

export function useReenviarEmail() {
  const { emails } = useCasosDeUso().integracoes
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => emails.reenviar(id),
    onSettled: () => cliente.invalidateQueries({ queryKey: chavesIntegracoes.emails }),
  })
}

export function useEnviosEmail(situacao: EnvioEmail['situacao'] | undefined, paginacao: Paginacao) {
  const { emails } = useCasosDeUso().integracoes
  return useQuery({
    queryKey: [...chavesIntegracoes.emails, 'lista', situacao ?? '', paginacao],
    queryFn: () => emails.listar(situacao, paginacao),
    placeholderData: keepPreviousData,
  })
}

export function useImportacoes(paginacao: Paginacao) {
  const { importacoes } = useCasosDeUso().integracoes
  return useQuery({
    queryKey: [...chavesIntegracoes.importacoes, 'lista', paginacao],
    queryFn: () => importacoes.listar(paginacao),
    placeholderData: keepPreviousData,
  })
}

export function useImportacao(id: string | undefined) {
  const { importacoes } = useCasosDeUso().integracoes
  return useQuery({
    queryKey: [...chavesIntegracoes.importacoes, id],
    queryFn: () => importacoes.buscar(id as string),
    enabled: Boolean(id),
  })
}

export function useLinhasImportacao(id: string | undefined, situacao: SituacaoLinha | undefined, paginacao: Paginacao) {
  const { importacoes } = useCasosDeUso().integracoes
  return useQuery({
    queryKey: [...chavesIntegracoes.importacoes, id, 'linhas', situacao ?? '', paginacao],
    queryFn: () => importacoes.linhas(id as string, situacao, paginacao),
    enabled: Boolean(id),
    placeholderData: keepPreviousData,
  })
}

/** Depois de importar, as listas de agentes, talões e prestações mudaram. */
export function useRecarregarDepoisDeImportar() {
  const cliente = useQueryClient()
  return () => {
    void cliente.invalidateQueries({ queryKey: [...chavesIntegracoes.importacoes, 'lista'] })
    for (const chave of [chavesGestao.agentes, chavesGestao.taloes, chavesGestao.me, ['apoio']])
      void cliente.invalidateQueries({ queryKey: chave })
    for (const chave of Object.values(chavesFinanceiro)) void cliente.invalidateQueries({ queryKey: chave })
  }
}

export function useEnviarPlanilha() {
  const { importacoes } = useCasosDeUso().integracoes
  return useMutation({
    mutationFn: ({ tipo, arquivo }: { tipo: TipoImportacao; arquivo: File }) => importacoes.enviar(tipo, arquivo),
  })
}

export function useRecuperacaoDisponivel() {
  const { recuperacao } = useCasosDeUso().integracoes
  return useQuery({
    queryKey: chavesIntegracoes.recuperacao,
    queryFn: () => recuperacao.disponivel(),
    staleTime: 5 * 60_000,
  })
}
