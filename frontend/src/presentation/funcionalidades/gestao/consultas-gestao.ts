import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import type {
  CampoOrdenacaoAgente,
  CampoOrdenacaoTalao,
  FiltrosAgentes,
  FiltrosCadastroApoio,
  FiltrosTaloes,
} from '@/application/portas/repositorio-gestao'
import type {
  AcessoAgente,
  DadosAgente,
  DadosCadastroApoio,
  DadosTalao,
  SituacaoAgente,
  SituacaoTalao,
  TipoCadastroApoio,
} from '@/domain/entidades/gestao'
import type { Paginacao } from '@/domain/paginacao'
import { useCasosDeUso } from '@/presentation/contexto/casos-de-uso'
import { aposExcluir, aposGravar } from '@/presentation/lib/cache-listas'

/**
 * Consultas e gravações da gestão operacional. Talões e agentes se afetam (entregar um talão muda a contagem do
 * agente), então gravar em um recarrega o outro.
 */
export const chavesGestao = {
  apoio: (tipo: TipoCadastroApoio) => ['apoio', tipo] as const,
  agentes: ['agentes'] as const,
  taloes: ['taloes'] as const,
  me: ['me'] as const,
}

export function useListaCadastroApoio(
  tipo: TipoCadastroApoio,
  filtros: FiltrosCadastroApoio,
  paginacao: Paginacao<'nome'>,
) {
  const { apoio } = useCasosDeUso().gestao
  return useQuery({
    queryKey: [...chavesGestao.apoio(tipo), 'lista', filtros, paginacao],
    queryFn: () => apoio.listar(tipo, filtros, paginacao),
    placeholderData: keepPreviousData,
  })
}

/** Áreas ou congregações ativas para escolher num formulário (até 20, buscando pelo nome). */
export function useOpcoesApoio(tipo: TipoCadastroApoio, busca: string) {
  return useListaCadastroApoio(
    tipo,
    { nome: busca, ativo: true },
    { pagina: 0, tamanho: 20, ordenarPor: 'nome', direcao: 'asc' },
  )
}

/** Quantas letras esperar antes de pesquisar áreas e congregações. */
export const MINIMO_PESQUISA_APOIO = 2
/** Quantas sugestões pedir à API (o resto aparece digitando mais). */
export const LIMITE_SUGESTOES_APOIO = 8

/**
 * Sugestões da pesquisa de área ou congregação. O termo já chega com a pausa da digitação aplicada; abaixo do
 * mínimo de letras não consulta nada. Cada termo é uma consulta própria: o React Query cancela a anterior
 * (o sinal vai até o fetch) e nunca mostra a resposta de um termo antigo. O mesmo termo não se repete
 * enquanto a resposta for recente.
 */
export function useSugestoesApoio(tipo: TipoCadastroApoio, termo: string) {
  const { apoio } = useCasosDeUso().gestao
  const limpo = termo.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR')
  return useQuery({
    queryKey: [...chavesGestao.apoio(tipo), 'sugestoes', limpo],
    queryFn: ({ signal }) => apoio.sugerir(tipo, limpo, LIMITE_SUGESTOES_APOIO, signal),
    enabled: limpo.length >= MINIMO_PESQUISA_APOIO,
    staleTime: 60_000,
    retry: false,
  })
}

/** Uma área ou congregação pelo id (o nome de um filtro que veio na URL). */
export function useCadastroApoio(tipo: TipoCadastroApoio, id: string | undefined) {
  const { apoio } = useCasosDeUso().gestao
  return useQuery({
    queryKey: [...chavesGestao.apoio(tipo), 'detalhe', id ?? ''],
    queryFn: () => apoio.buscar(tipo, id as string),
    enabled: Boolean(id),
    staleTime: 5 * 60_000,
  })
}

/** Todas as áreas ou congregações (para filtros e para o cadastro do agente). */
export function useTodosApoio(tipo: TipoCadastroApoio, soAtivas = false) {
  const { apoio } = useCasosDeUso().gestao
  return useQuery({
    queryKey: [...chavesGestao.apoio(tipo), 'todos', soAtivas],
    queryFn: () => apoio.todos(tipo, soAtivas),
    staleTime: 60_000,
  })
}

/**
 * Áreas e congregações se afetam (a congregação mostra a área; a área conta as congregações) e aparecem nos
 * agentes: gravar em uma recarrega as duas listas e a dos agentes.
 */
function useAoMudarApoio(tipo: TipoCadastroApoio) {
  const cliente = useQueryClient()
  return {
    gravado: (item?: { id: string }) => {
      if (item) cliente.setQueryData([...chavesGestao.apoio(tipo), 'detalhe', item.id], item)
      void cliente.invalidateQueries({ queryKey: ['apoio'] })
      void cliente.invalidateQueries({ queryKey: chavesGestao.agentes })
    },
    excluido: (id: string) => {
      aposExcluir(cliente, chavesGestao.apoio(tipo), id)
      void cliente.invalidateQueries({ queryKey: ['apoio'] })
    },
  }
}

export function useSalvarCadastroApoio(tipo: TipoCadastroApoio) {
  const { apoio } = useCasosDeUso().gestao
  const aoMudar = useAoMudarApoio(tipo)
  return useMutation({
    mutationFn: ({
      dados,
      edicao,
    }: {
      dados: DadosCadastroApoio
      edicao?: { id: string; versao: number }
    }) => apoio.salvar(tipo, dados, edicao),
    onSuccess: aoMudar.gravado,
  })
}

export function useAtivoCadastroApoio(tipo: TipoCadastroApoio) {
  const { apoio } = useCasosDeUso().gestao
  const aoMudar = useAoMudarApoio(tipo)
  return useMutation({
    mutationFn: ({ id, ativo }: { id: string; ativo: boolean }) =>
      apoio.alterarAtivo(tipo, id, ativo),
    onSuccess: aoMudar.gravado,
  })
}

export function useExcluirCadastroApoio(tipo: TipoCadastroApoio) {
  const { apoio } = useCasosDeUso().gestao
  const aoMudar = useAoMudarApoio(tipo)
  return useMutation({
    mutationFn: (id: string) => apoio.excluir(tipo, id),
    onSuccess: (_resposta, id) => aoMudar.excluido(id),
  })
}

export function useListaAgentes(
  filtros: FiltrosAgentes,
  paginacao: Paginacao<CampoOrdenacaoAgente>,
) {
  const { agentes } = useCasosDeUso().gestao
  return useQuery({
    queryKey: [...chavesGestao.agentes, 'lista', filtros, paginacao],
    queryFn: () => agentes.listar(filtros, paginacao),
    placeholderData: keepPreviousData,
  })
}

/**
 * Sugestões de agente para um campo de pesquisa (ativos e inativos): só consulta a partir de 2 letras e traz
 * poucos nomes.
 */
export function useSugestoesAgentes(termo: string) {
  const { agentes } = useCasosDeUso().gestao
  const limpo = termo.trim().replace(/\s+/g, ' ')
  return useQuery({
    queryKey: [...chavesGestao.agentes, 'sugestoes', limpo.toLocaleLowerCase('pt-BR')],
    queryFn: () =>
      agentes.listar(
        { nome: limpo },
        { pagina: 0, tamanho: 8, ordenarPor: 'nome', direcao: 'asc' },
      ),
    enabled: limpo.length >= 2,
    staleTime: 60_000,
    retry: false,
  })
}

export function useAgente(id: string | undefined) {
  const { agentes } = useCasosDeUso().gestao
  return useQuery({
    queryKey: [...chavesGestao.agentes, 'detalhe', id ?? ''],
    queryFn: () => agentes.buscar(id as string),
    enabled: Boolean(id),
  })
}

function useAoMudarAgente() {
  const cliente = useQueryClient()
  return (agente?: { id: string }) => {
    aposGravar(cliente, chavesGestao.agentes, agente)
    void cliente.invalidateQueries({ queryKey: chavesGestao.taloes })
  }
}

export function useSalvarAgente(edicao?: { id: string; versao: number }) {
  const { agentes } = useCasosDeUso().gestao
  const aoMudar = useAoMudarAgente()
  return useMutation({
    mutationFn: (dados: DadosAgente) => agentes.salvar(dados, edicao),
    onSuccess: aoMudar,
  })
}

export function useSituacaoAgente() {
  const { agentes } = useCasosDeUso().gestao
  const aoMudar = useAoMudarAgente()
  return useMutation({
    mutationFn: ({ id, situacao }: { id: string; situacao: SituacaoAgente }) =>
      agentes.alterarSituacao(id, situacao),
    onSuccess: aoMudar,
  })
}

export function useCriarAcessoAgente() {
  const { agentes } = useCasosDeUso().gestao
  const aoMudar = useAoMudarAgente()
  return useMutation({
    mutationFn: ({ id, acesso }: { id: string; acesso: AcessoAgente }) =>
      agentes.criarAcesso(id, acesso),
    onSuccess: aoMudar,
  })
}

export function useExcluirAgente() {
  const { agentes } = useCasosDeUso().gestao
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => agentes.excluir(id),
    onSuccess: (_, id) => aposExcluir(cliente, chavesGestao.agentes, id),
  })
}

/**
 * Todos os talões que estão com o agente agora (a API pagina de 20 em 20: busca página por página). Sem agente, não
 * busca nada, e sem dado anterior de outro agente aparecendo enquanto carrega.
 */
export function useTaloesComAgente(agenteId: string | undefined) {
  const { taloes } = useCasosDeUso().gestao
  return useQuery({
    queryKey: [...chavesGestao.taloes, 'com-agente', agenteId ?? ''],
    enabled: Boolean(agenteId),
    queryFn: async () => {
      const itens = []
      for (let pagina = 0; pagina < 50; pagina++) {
        const r = await taloes.listar(
          { agenteAtualId: agenteId, situacao: 'COM_AGENTE' },
          { pagina, tamanho: 20, ordenarPor: 'numero', direcao: 'asc' },
        )
        itens.push(...r.itens)
        if (pagina + 1 >= r.totalPaginas) break
      }
      return itens
    },
  })
}

export function useListaTaloes(filtros: FiltrosTaloes, paginacao: Paginacao<CampoOrdenacaoTalao>) {
  const { taloes } = useCasosDeUso().gestao
  return useQuery({
    queryKey: [...chavesGestao.taloes, 'lista', filtros, paginacao],
    queryFn: () => taloes.listar(filtros, paginacao),
    placeholderData: keepPreviousData,
  })
}

export function useTalao(id: string | undefined) {
  const { taloes } = useCasosDeUso().gestao
  return useQuery({
    queryKey: [...chavesGestao.taloes, 'detalhe', id ?? ''],
    queryFn: () => taloes.buscar(id as string),
    enabled: Boolean(id),
  })
}

export function useHistoricoTalao(id: string | undefined) {
  const { taloes } = useCasosDeUso().gestao
  return useQuery({
    queryKey: [...chavesGestao.taloes, 'historico', id ?? ''],
    queryFn: () => taloes.historico(id as string),
    enabled: Boolean(id),
  })
}

function useAoMudarTalao() {
  const cliente = useQueryClient()
  return (talao?: { id: string }) => {
    aposGravar(cliente, chavesGestao.taloes, talao)
    void cliente.invalidateQueries({ queryKey: chavesGestao.agentes })
  }
}

/** Recusa por conflito (alguém mexeu no talão antes): a tela recarrega para mostrar como ele está agora. */
function useAoFalharTalao() {
  const cliente = useQueryClient()
  return () => void cliente.invalidateQueries({ queryKey: chavesGestao.taloes })
}

export function useSalvarTalao(edicao?: { id: string; versao: number }) {
  const { taloes } = useCasosDeUso().gestao
  const aoMudar = useAoMudarTalao()
  return useMutation({
    mutationFn: (dados: DadosTalao) => taloes.salvar(dados, edicao),
    onSuccess: aoMudar,
  })
}

export function useCadastrarTaloesEmLote() {
  const { taloes } = useCasosDeUso().gestao
  const aoMudar = useAoMudarTalao()
  return useMutation({
    mutationFn: ({ numeros, dados }: { numeros: string[]; dados: Omit<DadosTalao, 'numero'> }) =>
      taloes.cadastrarEmLote(numeros, dados),
    onSuccess: () => aoMudar(),
  })
}

export function useEntregarTalao() {
  const { taloes } = useCasosDeUso().gestao
  const aoMudar = useAoMudarTalao()
  const aoFalhar = useAoFalharTalao()
  return useMutation({
    mutationFn: ({
      id,
      agenteId,
      transferir,
    }: {
      id: string
      agenteId: string
      transferir?: boolean
    }) => taloes.entregar(id, agenteId, transferir),
    onSuccess: aoMudar,
    onError: aoFalhar,
  })
}

export function useEncerrarTalao() {
  const { taloes } = useCasosDeUso().gestao
  const aoMudar = useAoMudarTalao()
  const aoFalhar = useAoFalharTalao()
  return useMutation({
    mutationFn: ({ id, motivo }: { id: string; motivo: 'DEVOLUCAO' | 'FINALIZACAO' }) =>
      taloes.encerrar(id, motivo),
    onSuccess: aoMudar,
    onError: aoFalhar,
  })
}

export function useAtivoTalao() {
  const { taloes } = useCasosDeUso().gestao
  const aoMudar = useAoMudarTalao()
  const aoFalhar = useAoFalharTalao()
  return useMutation({
    mutationFn: ({ id, ativo }: { id: string; ativo: boolean }) => taloes.alterarAtivo(id, ativo),
    onSuccess: aoMudar,
    onError: aoFalhar,
  })
}

export function useExcluirTalao() {
  const { taloes } = useCasosDeUso().gestao
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => taloes.excluir(id),
    onSuccess: (_, id) => aposExcluir(cliente, chavesGestao.taloes, id),
  })
}

export function useMeuCadastro() {
  const { me } = useCasosDeUso().gestao
  return useQuery({
    queryKey: [...chavesGestao.me, 'cadastro'],
    queryFn: () => me.meuCadastro(),
    retry: false,
  })
}

export function useMeusTaloes(situacao: SituacaoTalao | undefined, pagina = 0) {
  const { me } = useCasosDeUso().gestao
  const paginacao: Paginacao<'numero'> = {
    pagina,
    tamanho: 20,
    ordenarPor: 'numero',
    direcao: 'asc',
  }
  return useQuery({
    queryKey: [...chavesGestao.me, 'taloes', situacao ?? 'todos', pagina],
    queryFn: () => me.meusTaloes(situacao, paginacao),
    placeholderData: keepPreviousData,
    retry: false,
  })
}

export function useMeuTalao(id: string | undefined) {
  const { me } = useCasosDeUso().gestao
  return useQuery({
    queryKey: [...chavesGestao.me, 'talao', id ?? ''],
    queryFn: () => me.meuTalao(id as string),
    enabled: Boolean(id),
    retry: false,
  })
}

export function useMinhasAssociacoes(id: string | undefined) {
  const { me } = useCasosDeUso().gestao
  return useQuery({
    queryKey: [...chavesGestao.me, 'associacoes', id ?? ''],
    queryFn: () => me.minhasAssociacoes(id as string),
    enabled: Boolean(id),
    retry: false,
  })
}
