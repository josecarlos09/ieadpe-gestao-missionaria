import { CircleAlert, Lightbulb, RotateCw } from 'lucide-react'
import type { ReactNode } from 'react'

import { cn } from '@/presentation/lib/cn'
import { detalhesDoErro, mensagemDoErro, orientacaoDoErro } from '@/presentation/lib/erros'

import { Botao } from './botao'

interface AvisoErroProps {
  /** O erro da API: vira a mensagem traduzida, os detalhes por campo e o que fazer. */
  erro?: unknown
  /** Texto próprio no lugar da mensagem do erro. */
  children?: ReactNode
  className?: string
  /**
   * Quando a falha foi ao carregar (rede, API fora), mostra "Tentar de novo". Na rua, com 4G
   * instável, quase sempre a segunda tentativa dá certo, e a pessoa não sabe recarregar a página.
   */
  aoTentarDeNovo?: () => void
  /** A nova tentativa está em andamento: o botão diz "Tentando…" e ignora toques repetidos. */
  tentando?: boolean
}

/** Mensagem de erro em destaque, anunciada por leitores de tela. */
export function AvisoErro({
  erro,
  children,
  className,
  aoTentarDeNovo,
  tentando = false,
}: AvisoErroProps) {
  const detalhes = erro === undefined ? [] : detalhesDoErro(erro)
  const orientacao = erro === undefined ? undefined : orientacaoDoErro(erro)
  return (
    <div
      role="alert"
      className={cn(
        'flex items-start gap-2.5 rounded-md bg-perigo-fundo px-3.5 py-3 text-corpo font-medium text-perigo',
        className,
      )}
    >
      <CircleAlert className="mt-0.5 size-4.5 shrink-0" aria-hidden strokeWidth={2.2} />
      <div className="flex min-w-0 flex-1 flex-col items-start gap-3">
        <div>
          <p>{children ?? mensagemDoErro(erro)}</p>
          {detalhes.length > 0 && (
            <ul className="mt-1 list-disc pl-4 text-sm">
              {detalhes.map((detalhe) => (
                <li key={detalhe}>{detalhe}</li>
              ))}
            </ul>
          )}
          {orientacao && (
            <p className="mt-1.5 flex items-start gap-1.5 text-sm font-normal">
              <Lightbulb className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              {orientacao}
            </p>
          )}
        </div>
        {aoTentarDeNovo && (
          <Botao
            variante="contorno"
            tamanho="pequeno"
            // aria-disabled, e não disabled: o foco fica no botão enquanto tenta.
            aria-disabled={tentando}
            onClick={() => {
              if (!tentando) aoTentarDeNovo()
            }}
            className="aria-disabled:cursor-wait"
          >
            <RotateCw aria-hidden className={cn(tentando && 'motion-safe:animate-spin')} />
            {tentando ? 'Tentando…' : 'Tentar de novo'}
          </Botao>
        )}
      </div>
    </div>
  )
}

/** Aviso informativo (não é erro): anunciado com educação pelos leitores de tela. */
export function Aviso({
  tom = 'informativo',
  children,
  className,
}: {
  tom?: 'informativo' | 'atencao'
  children: ReactNode
  className?: string
}) {
  return (
    <p
      role="status"
      className={cn(
        'flex items-start gap-2.5 rounded-lg px-3.5 py-3 text-corpo',
        tom === 'atencao' ? 'bg-atencao-fundo text-atencao' : 'bg-acao-suave text-texto-forte',
        className,
      )}
    >
      <Lightbulb className="mt-0.5 size-4.5 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  )
}
