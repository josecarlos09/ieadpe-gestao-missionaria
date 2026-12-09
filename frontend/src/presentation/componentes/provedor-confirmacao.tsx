import { type ReactNode, useCallback, useRef, useState } from 'react'

import {
  type Confirmar,
  ContextoConfirmacao,
  type PedidoConfirmacao,
} from '@/presentation/contexto/confirmacao'

import { Botao } from './ui/botao'
import { Folha } from './ui/folha'

/** Dá `useConfirmar()` a toda a área logada. Uma pergunta por vez. */
export function ProvedorConfirmacao({ children }: { children: ReactNode }) {
  const [pedido, setPedido] = useState<PedidoConfirmacao>()
  const [aberta, setAberta] = useState(false)
  const responder = useRef<(sim: boolean) => void>(undefined)

  const confirmar = useCallback<Confirmar>(
    (novo) =>
      new Promise<boolean>((resolver) => {
        responder.current?.(false)
        responder.current = resolver
        setPedido(novo)
        setAberta(true)
      }),
    [],
  )

  function decidir(sim: boolean) {
    responder.current?.(sim)
    responder.current = undefined
    // A folha desce; quando terminar de fechar, aoFechar limpa o pedido.
    setAberta(false)
  }

  return (
    <ContextoConfirmacao value={confirmar}>
      {children}
      {pedido && (
        <Folha
          aberta={aberta}
          titulo={pedido.titulo}
          aoFechar={() => {
            decidir(false)
            setPedido(undefined)
          }}
        >
          <div className="flex flex-col gap-5 px-2 pt-3 pb-1">
            {pedido.mensagem && <p className="text-corpo text-texto">{pedido.mensagem}</p>}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Botao
                variante="contorno"
                tamanho="grande"
                onClick={() => decidir(false)}
                data-autofocus
                className="sm:h-11"
              >
                {pedido.desistir ?? 'Voltar'}
              </Botao>
              <Botao
                variante={pedido.perigo ? 'perigo' : 'primario'}
                tamanho="grande"
                onClick={() => decidir(true)}
                className="sm:h-11"
              >
                {pedido.acao}
              </Botao>
            </div>
          </div>
        </Folha>
      )}
    </ContextoConfirmacao>
  )
}
