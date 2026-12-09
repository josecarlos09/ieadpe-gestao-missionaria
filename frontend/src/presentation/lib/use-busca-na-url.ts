import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'

import { ESPERA_BUSCA } from './use-atrasado'

/**
 * Busca ao digitar que mora na URL (o voltar do celular e um link mandado abrem a mesma lista).
 * O campo responde na hora; a URL, e com ela a lista, segue depois de uma pausa curta. Apagar
 * vale na hora.
 *
 * `mudarNaUrl` muda outros filtros da URL sem perder a busca em andamento: parte sempre da URL
 * de agora, e não da que existia quando o relógio começou.
 *
 * Se a URL muda por fora (pílula removida, "Limpar filtros", voltar do navegador), o campo passa
 * a mostrar o que vale. O que a própria busca mandou não volta para o campo: quem continuou
 * digitando não perde letras.
 */
export function useBuscaNaUrl(parametro: string) {
  const [parametros, setParametros] = useSearchParams()
  const [busca, setBusca] = useState(() => parametros.get(parametro) ?? '')
  const relogio = useRef<number>(undefined)
  const atuais = useRef(parametros)
  const naUrl = parametros.get(parametro) ?? ''
  const [vistoNaUrl, setVistoNaUrl] = useState(naUrl)
  const [enviado, setEnviado] = useState(naUrl)
  if (naUrl !== vistoNaUrl) {
    setVistoNaUrl(naUrl)
    if (naUrl !== enviado) {
      setEnviado(naUrl)
      setBusca(naUrl)
    }
  }

  useEffect(() => {
    atuais.current = parametros
  }, [parametros])
  useEffect(() => () => window.clearTimeout(relogio.current), [])

  /** Valor vazio tira o parâmetro. */
  const mudarNaUrl = useCallback(
    (mudancas: Record<string, string>) => {
      const novos = new URLSearchParams(atuais.current)
      for (const [chave, valor] of Object.entries(mudancas)) {
        if (valor) novos.set(chave, valor)
        else novos.delete(chave)
      }
      setParametros(novos, { replace: true })
    },
    [setParametros],
  )

  const digitar = useCallback(
    (texto: string) => {
      setBusca(texto)
      window.clearTimeout(relogio.current)
      const limpo = texto.trim()
      if (!limpo) {
        setEnviado('')
        mudarNaUrl({ [parametro]: '' })
      } else
        relogio.current = window.setTimeout(() => {
          setEnviado(limpo)
          mudarNaUrl({ [parametro]: limpo })
        }, ESPERA_BUSCA)
    },
    [mudarNaUrl, parametro],
  )

  /** Só esvazia o campo (e cancela a busca pendente); quem chama tira o parâmetro da URL. */
  const esvaziar = useCallback(() => {
    window.clearTimeout(relogio.current)
    setBusca('')
  }, [])

  return { busca, digitar, esvaziar, mudarNaUrl }
}
