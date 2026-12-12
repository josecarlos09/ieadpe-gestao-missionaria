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
            {pedido.detalhes && pedido.detalhes.length > 0 && (
              <dl
                aria-label="Registro"
                className="grid grid-cols-2 gap-x-5 gap-y-3 rounded-lg border border-borda bg-chao/60 px-4 py-3.5"
              >
                {pedido.detalhes.map((d) => (
                  <div key={d.rotulo} className="min-w-0">
                    <dt className="text-mini font-semibold tracking-maiusculas text-suave uppercase">
                      {d.rotulo}
                    </dt>
                    <dd className="mt-0.5 font-medium break-words text-texto-forte numeros">
                      {d.valor}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            {pedido.consequencias && pedido.consequencias.length > 0 && (
              <div>
                <p className="text-sm font-semibold text-texto-forte">O que acontece</p>
                <ul className="mt-1.5 grid gap-1.5 text-sm text-texto">
                  {pedido.consequencias.map((c) => (
                    <li key={c} className="flex gap-2">
                      <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-suave" />
                      <span>{c}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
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
