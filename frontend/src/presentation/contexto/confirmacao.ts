import { createContext, useContext } from 'react'

/** O que perguntar antes de uma ação que não tem volta (ou que mexe em dinheiro e estoque). */
export interface PedidoConfirmacao {
  /** A pergunta, curta: "Cancelar a venda de Maria?" */
  titulo: string
  /** O que vai acontecer: "As cestas voltam ao estoque." */
  mensagem?: string
  /** O registro em jogo, em linhas "rótulo: valor" (ex.: Talão, Agente, Data, Valor). */
  detalhes?: { rotulo: string; valor: string }[]
  /** O que acontece depois, uma frase por item. */
  consequencias?: string[]
  /** O botão que faz: "Cancelar venda", "Excluir cesta". Nunca "OK". */
  acao: string
  /** O botão que desiste. Padrão: "Voltar". */
  desistir?: string
  /** Apaga ou desfaz algo: o botão da ação fica vermelho (contorno). */
  perigo?: boolean
}

export type Confirmar = (pedido: PedidoConfirmacao) => Promise<boolean>

export const ContextoConfirmacao = createContext<Confirmar | null>(null)

/**
 * Pergunta numa folha do próprio app (no lugar do window.confirm do navegador, cinza e com
 * "OK/Cancelar" ambíguos). Responde true só se a pessoa tocar na ação.
 */
export function useConfirmar(): Confirmar {
  const confirmar = useContext(ContextoConfirmacao)
  if (!confirmar) {
    throw new Error('useConfirmar precisa estar dentro de <ProvedorConfirmacao>.')
  }
  return confirmar
}
