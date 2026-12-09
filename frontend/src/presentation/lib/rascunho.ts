import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { FieldValues, Path, UseFormReturn } from 'react-hook-form'

import { useSessao } from '@/presentation/contexto/sessao'

const PREFIXO = 'missoes:rascunho'
const ESPERA_MS = 400

interface RascunhoGuardado<V, E> {
  valores: Partial<V>
  extras?: E
  /** Versão do registro de origem quando o rascunho começou (dataAtualizacao). */
  versao?: string
  salvoEm: string
}

export interface OpcoesRascunho<V extends FieldValues, E> {
  /**
   * Identifica o formulário e o registro, para um rascunho nunca cair em outro cadastro:
   * "ficha:nova", "ficha:<id>", "cliente:novo"... `null` desliga.
   */
  chave: string | null
  formulario: UseFormReturn<V>
  /** O formulário já pode receber os valores (na edição: os dados chegaram da API). */
  pronto: boolean
  /** Na edição, os valores do registro como está na API (viram o ponto de partida). */
  valoresIniciais?: V
  /** Versão do registro (ex.: data da última atualização). Mudou? O rascunho velho é descartado. */
  versao?: string
  /** O que a tela guarda fora do formulário (ex.: o cliente escolhido, para mostrar o nome). */
  extras?: E
  aoRestaurarExtras?: (extras: E | undefined) => void
  /** Campos que nunca vão para o navegador (ex.: senha). */
  ignorar?: readonly Path<V>[]
}

export type SituacaoRascunho =
  | { tipo: 'nenhum' }
  | { tipo: 'restaurado'; salvoEm: Date }
  | { tipo: 'salvo'; salvoEm: Date }
  | { tipo: 'desatualizado' }

function lerArmazenamento(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

/**
 * Apaga todos os rascunhos de um usuário (chamado no "Sair"). Os rascunhos guardam dados pessoais
 * digitados (CPF, endereço, valores): num computador compartilhado, não podem ficar para quem usar o
 * navegador depois. Quando a sessão só expira, os rascunhos ficam, para a pessoa não perder o que digitou.
 */
export function apagarRascunhosDoUsuario(usuarioId: string): void {
  const armazenamento = lerArmazenamento()
  if (!armazenamento) return
  const prefixo = `${PREFIXO}:${usuarioId}:`
  try {
    const chaves: string[] = []
    for (let i = 0; i < armazenamento.length; i++) {
      const chave = armazenamento.key(i)
      if (chave?.startsWith(prefixo)) chaves.push(chave)
    }
    for (const chave of chaves) armazenamento.removeItem(chave)
  } catch {
    // Armazenamento bloqueado: nada a apagar.
  }
}

function semIgnorados<V extends FieldValues>(valores: V, ignorar: readonly string[]): Partial<V> {
  const copia: Record<string, unknown> = { ...valores }
  for (const campo of ignorar) delete copia[campo]
  return copia as Partial<V>
}

/**
 * Rascunho automático de formulário: o que foi digitado fica no navegador (localStorage) e volta
 * ao reabrir a tela, mesmo depois de navegar por outras telas ou recarregar a página.
 *
 * - Nada vai para a API: o cadastro só acontece quando a pessoa confirma.
 * - Um rascunho por usuário e por formulário/registro (a chave inclui o id da edição).
 * - Na edição, se o registro mudou na API depois do rascunho, o rascunho é descartado
 *   (em vez de sobrescrever a versão nova com dados velhos).
 * - `concluir()` depois de salvar com sucesso; `descartar()` quando a pessoa pede.
 */
export function useRascunho<V extends FieldValues, E = undefined>({
  chave,
  formulario,
  pronto,
  valoresIniciais,
  versao,
  extras,
  aoRestaurarExtras,
  ignorar = [],
}: OpcoesRascunho<V, E>) {
  const usuarioId = useSessao()?.usuario.id
  const chaveCompleta = chave && usuarioId ? `${PREFIXO}:${usuarioId}:${chave}` : null
  const [situacao, setSituacao] = useState<SituacaoRascunho>({ tipo: 'nenhum' })
  const iniciado = useRef<string | null>(null)
  const encerrado = useRef(false)
  const temporizador = useRef<ReturnType<typeof setTimeout>>(undefined)
  const extrasAtuais = useRef(extras)
  // Os valores mudam a cada render; só a leitura do momento (no efeito ou na gravação) importa.
  const inicio = useRef({ valoresIniciais, versao, aoRestaurarExtras, ignorar })
  // Antes dos efeitos comuns: a restauração e a gravação sempre leem o valor da última render.
  useLayoutEffect(() => {
    extrasAtuais.current = extras
    inicio.current = { valoresIniciais, versao, aoRestaurarExtras, ignorar }
  })

  const gravar = useCallback(() => {
    clearTimeout(temporizador.current)
    temporizador.current = undefined
    if (!chaveCompleta || encerrado.current || iniciado.current !== chaveCompleta) return
    const armazenamento = lerArmazenamento()
    if (!armazenamento) return
    const valores = semIgnorados(formulario.getValues(), inicio.current.ignorar)
    const partida = semIgnorados(
      (formulario.formState.defaultValues ?? {}) as V,
      inicio.current.ignorar,
    )
    // Igual ao ponto de partida: não há o que guardar.
    if (mesmoConteudo(valores, partida)) {
      armazenamento.removeItem(chaveCompleta)
      setSituacao((atual) => (atual.tipo === 'nenhum' ? atual : { tipo: 'nenhum' }))
      return
    }
    const guardado: RascunhoGuardado<V, E> = {
      valores,
      extras: extrasAtuais.current,
      versao: inicio.current.versao,
      salvoEm: new Date().toISOString(),
    }
    try {
      armazenamento.setItem(chaveCompleta, JSON.stringify(guardado))
      setSituacao((atual) =>
        atual.tipo === 'restaurado' ? atual : { tipo: 'salvo', salvoEm: new Date() },
      )
    } catch {
      // Armazenamento cheio ou bloqueado: o formulário continua funcionando sem rascunho.
    }
  }, [chaveCompleta, formulario])

  const agendar = useCallback(() => {
    clearTimeout(temporizador.current)
    temporizador.current = setTimeout(gravar, ESPERA_MS)
  }, [gravar])

  // Restaura uma vez por chave, quando o formulário fica pronto.
  useEffect(() => {
    if (!pronto || !chaveCompleta || iniciado.current === chaveCompleta) return
    const {
      valoresIniciais: partida,
      versao: versaoAtual,
      aoRestaurarExtras: restaurar,
    } = inicio.current
    if (partida) formulario.reset(partida)
    iniciado.current = chaveCompleta
    encerrado.current = false

    const bruto = lerArmazenamento()?.getItem(chaveCompleta)
    if (!bruto) return
    let guardado: RascunhoGuardado<V, E>
    try {
      guardado = JSON.parse(bruto) as RascunhoGuardado<V, E>
    } catch {
      lerArmazenamento()?.removeItem(chaveCompleta)
      return
    }
    if (guardado.versao !== versaoAtual) {
      lerArmazenamento()?.removeItem(chaveCompleta)
      setSituacao({ tipo: 'desatualizado' })
      return
    }
    // keepDefaultValues: o formulário continua sabendo o que mudou em relação à API.
    formulario.reset({ ...formulario.getValues(), ...guardado.valores } as V, {
      keepDefaultValues: true,
    })
    restaurar?.(guardado.extras)
    setSituacao({ tipo: 'restaurado', salvoEm: new Date(guardado.salvoEm) })
  }, [pronto, chaveCompleta, formulario])

  // Cada alteração no formulário agenda a gravação.
  useEffect(() => {
    const assinatura = formulario.watch(() => agendar())
    return () => assinatura.unsubscribe()
  }, [formulario, agendar])

  // O que fica fora do formulário (seleções) também conta.
  const extrasTexto = JSON.stringify(extras ?? null)
  useEffect(() => {
    if (iniciado.current) agendar()
  }, [extrasTexto, agendar])

  // Saiu da tela antes da espera acabar: grava na hora.
  useEffect(
    () => () => {
      if (temporizador.current) gravar()
    },
    [gravar],
  )

  return {
    situacao,
    /** Depois de salvar na API: o rascunho não serve mais. */
    concluir: () => {
      encerrado.current = true
      clearTimeout(temporizador.current)
      if (chaveCompleta) lerArmazenamento()?.removeItem(chaveCompleta)
    },
    /** A pessoa desistiu do que digitou: volta ao ponto de partida. */
    descartar: () => {
      clearTimeout(temporizador.current)
      if (chaveCompleta) lerArmazenamento()?.removeItem(chaveCompleta)
      formulario.reset(inicio.current.valoresIniciais ?? (formulario.formState.defaultValues as V))
      inicio.current.aoRestaurarExtras?.(undefined)
      setSituacao({ tipo: 'nenhum' })
    },
  }
}

export type Rascunho = ReturnType<typeof useRascunho>

/**
 * Os valores são os mesmos do ponto de partida? Campo vazio conta igual a campo que não existia
 * (uma lista de escolha começa sem valor e o formulário a registra com ''): abrir um formulário
 * e não digitar nada não é rascunho.
 */
export function mesmoConteudo(a: unknown, b: unknown): boolean {
  const vazio = (valor: unknown) => valor === undefined || valor === null || valor === ''
  if (vazio(a) && vazio(b)) return true
  if (typeof a === 'object' && a !== null && typeof b === 'object' && b !== null) {
    const chaves = new Set([...Object.keys(a), ...Object.keys(b)])
    return [...chaves].every((chave) =>
      mesmoConteudo((a as Record<string, unknown>)[chave], (b as Record<string, unknown>)[chave]),
    )
  }
  return JSON.stringify(a) === JSON.stringify(b)
}
