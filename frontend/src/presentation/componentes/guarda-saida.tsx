import { useRef } from 'react'
import { useBeforeUnload, useBlocker } from 'react-router'

import { Botao } from './ui/botao'
import { Folha } from './ui/folha'

/**
 * Protege um formulário com algo digitado: um toque errado na barra inferior, no "Cancelar"
 * ou no "Voltar" pergunta antes de jogar o trabalho fora. Fechar ou recarregar a aba também
 * avisa (aí com a caixa do navegador, que é a única permitida nessa hora).
 *
 * Depois de gravar, chame `liberar()` antes de navegar: a saída deixa de ser perguntada.
 * `aoDescartar` roda quando a pessoa escolhe "Sair sem salvar" (ex.: apagar o rascunho).
 */
export function useGuardaSaida(sujo: boolean, { aoDescartar }: { aoDescartar?: () => void } = {}) {
  const liberado = useRef(false)
  const bloqueio = useBlocker(
    ({ currentLocation, nextLocation }) =>
      sujo && !liberado.current && currentLocation.pathname !== nextLocation.pathname,
  )

  useBeforeUnload((evento) => {
    if (sujo && !liberado.current) evento.preventDefault()
  })

  const folha = (
    <Folha
      aberta={bloqueio.state === 'blocked'}
      titulo="Sair sem salvar?"
      aoFechar={() => bloqueio.reset?.()}
    >
      <div className="flex flex-col gap-5 px-2 pt-3 pb-1">
        <p className="text-corpo text-texto">
          O que você preencheu nesta tela ainda não foi salvo e vai se perder.
        </p>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {/* Como na confirmação: no celular o seguro fica embaixo, perto do polegar. */}
          <Botao
            tamanho="grande"
            onClick={() => bloqueio.reset?.()}
            data-autofocus
            className="sm:h-11"
          >
            Continuar preenchendo
          </Botao>
          <Botao
            variante="perigo-contorno"
            tamanho="grande"
            onClick={() => {
              aoDescartar?.()
              bloqueio.proceed?.()
            }}
            className="sm:h-11"
          >
            Sair sem salvar
          </Botao>
        </div>
      </div>
    </Folha>
  )

  return {
    folha,
    liberar: () => {
      liberado.current = true
    },
  }
}
