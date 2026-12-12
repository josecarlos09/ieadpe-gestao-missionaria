import { type ReactNode, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'

import type { Paginacao } from '@/domain/paginacao'

import { lerDataDigitada } from './data-digitada'
import { lerValorDigitado } from './valor-digitado'

/**
 * Um filtro de lista, ligado a um parâmetro de consulta da API.
 * O valor fica na URL (?chave=valor): a paginação, o voltar do navegador e um link copiado
 * mantêm a mesma busca.
 */
export interface DefinicaoFiltro {
  /** Nome do parâmetro na URL da tela (não precisa ser o da API). */
  chave: string
  rotulo: string
  tipo: 'texto' | 'opcoes' | 'dinheiro' | 'inteiro' | 'data' | 'personalizado'
  /** Para `opcoes`: o valor é o enum exato da API; o rótulo é só para leitura. */
  opcoes?: readonly { valor: string; rotulo: string }[]
  placeholder?: string
  /** O campo de busca que fica sempre à vista (no máximo um por painel). */
  principal?: boolean
  mascara?: 'cpf' | 'telefone' | 'uf'
  dica?: string
  /** A pílula do filtro em uso, quando o rótulo depende do valor (ex.: "CPF" ou "Celular"). */
  etiqueta?: (valor: string) => { rotulo: string; texto: string }
  /**
   * Lido da URL e limpo junto com os outros, mas escolhido fora do painel (nos atalhos da
   * lista): sem campo e sem pílula, porque o atalho marcado já mostra o que está valendo.
   */
  semCampo?: boolean
  /**
   * Para `personalizado`: o campo próprio (ex.: pesquisa com autocompletar). Vale ao escolher, como uma lista;
   * `aoMudar('')` tira o filtro.
   */
  campo?: (valor: string, aoMudar: (valor: string) => void) => ReactNode
  /** Para `personalizado`: o texto da pílula (ex.: o nome buscado pelo id). */
  textoDaPilula?: (valor: string) => ReactNode
}

export type ValoresFiltro = Record<string, string>

/** Lê e grava os filtros na URL, sem mexer nos outros parâmetros da tela. */
export function useFiltrosNaUrl(definicoes: readonly DefinicaoFiltro[]) {
  const [parametros, setParametros] = useSearchParams()
  const valores = useMemo<ValoresFiltro>(
    () => Object.fromEntries(definicoes.map((d) => [d.chave, parametros.get(d.chave) ?? ''])),
    [definicoes, parametros],
  )

  function aplicar(novos: ValoresFiltro) {
    const proximos = new URLSearchParams(parametros)
    for (const { chave } of definicoes) {
      const valor = (novos[chave] ?? '').trim()
      if (valor) proximos.set(chave, valor)
      else proximos.delete(chave)
    }
    setParametros(proximos, { replace: true })
  }

  return {
    valores,
    /** Texto estável dos filtros ativos: muda quando a busca muda (volta à página 1). */
    assinatura: definicoes.map((d) => `${d.chave}=${valores[d.chave]}`).join('&'),
    quantidadeAtivos: definicoes.filter((d) => valores[d.chave]).length,
    aplicar,
    limpar: () => aplicar({}),
    remover: (chave: string) => aplicar({ ...valores, [chave]: '' }),
  }
}

export type FiltrosNaUrl = ReturnType<typeof useFiltrosNaUrl>

/**
 * A página da lista volta para a primeira quando a busca muda; o tamanho e a ordem ficam.
 * (Página 3 de uma busca antiga pode nem existir na busca nova.)
 */
export function usePaginacaoDosFiltros<Campo extends string>(
  inicial: Paginacao<Campo>,
  assinatura: string,
) {
  const [estado, setEstado] = useState({ assinatura, paginacao: inicial })
  const atual =
    estado.assinatura === assinatura ? estado.paginacao : { ...estado.paginacao, pagina: 0 }

  function mudar(alterar: (paginacao: Paginacao<Campo>) => Paginacao<Campo>) {
    setEstado((anterior) => ({
      assinatura,
      paginacao: alterar(
        anterior.assinatura === assinatura
          ? anterior.paginacao
          : { ...anterior.paginacao, pagina: 0 },
      ),
    }))
  }

  return {
    paginacao: atual,
    irParaPagina: (pagina: number) => mudar((p) => ({ ...p, pagina })),
    mudarTamanho: (tamanho: number) => mudar((p) => ({ ...p, tamanho, pagina: 0 })),
    ordenar: (ordenarPor: Campo, direcao: 'asc' | 'desc') =>
      mudar((p) => ({ ...p, ordenarPor, direcao, pagina: 0 })),
  }
}

// ---- Conversão do texto da URL para o tipo que a API espera ----

export function textoDoFiltro(valor: string | undefined): string | undefined {
  const texto = valor?.trim()
  return texto ? texto : undefined
}

export function digitosDoFiltro(valor: string | undefined): string | undefined {
  const digitos = valor?.replace(/\D/g, '')
  return digitos ? digitos : undefined
}

export function opcaoDoFiltro<T extends string>(
  valor: string | undefined,
  validos: readonly T[],
): T | undefined {
  return validos.find((opcao) => opcao === valor)
}

export function dinheiroDoFiltro(valor: string | undefined): number | undefined {
  if (!valor?.trim()) return undefined
  return lerValorDigitado(valor) ?? undefined
}

export function inteiroDoFiltro(valor: string | undefined): number | undefined {
  if (!valor || !/^\d+$/.test(valor.trim())) return undefined
  return Number(valor)
}

export function dataDoFiltro(valor: string | undefined): Date | undefined {
  return valor ? (lerDataDigitada(valor) ?? undefined) : undefined
}

/** Mensagem da lista vazia: diferencia "não há nada" de "nada com esses filtros". */
export function mensagemListaVazia(filtrando: boolean, semNada: string): string {
  return filtrando
    ? 'Nenhum registro encontrado com esses filtros. Ajuste ou limpe a busca.'
    : semNada
}
