import { History, Save, Trash2 } from 'lucide-react'

import { useConfirmar } from '@/presentation/contexto/confirmacao'
import { cn } from '@/presentation/lib/cn'
import { formatarDataHora } from '@/presentation/lib/formatadores'
import type { Rascunho } from '@/presentation/lib/rascunho'

import { Botao } from './ui/botao'

/**
 * Mostra que o formulário tem rascunho: restaurado ao abrir (com a opção de descartar) ou
 * salvo enquanto se digita. Fica no topo do formulário.
 */
export function AvisoRascunho({ rascunho, className }: { rascunho: Rascunho; className?: string }) {
  const confirmar = useConfirmar()
  const { situacao } = rascunho

  async function descartar() {
    if (
      await confirmar({
        titulo: 'Descartar o rascunho?',
        mensagem: 'O que foi preenchido e ainda não foi salvo será apagado deste navegador.',
        acao: 'Descartar rascunho',
        perigo: true,
      })
    ) {
      rascunho.descartar()
    }
  }

  if (situacao.tipo === 'nenhum') return null
  if (situacao.tipo === 'desatualizado') {
    return (
      <p
        role="status"
        className={cn(
          'flex items-start gap-2 rounded-md border border-atencao/30 bg-atencao-fundo px-3.5 py-2.5 text-sm text-atencao',
          className,
        )}
      >
        <History className="mt-0.5 size-4 shrink-0" aria-hidden />
        Havia um rascunho deste cadastro, mas o registro foi alterado depois dele. O rascunho antigo
        foi descartado para não sobrescrever a versão atual.
      </p>
    )
  }

  const restaurado = situacao.tipo === 'restaurado'
  const Icone = restaurado ? History : Save
  return (
    <div
      role="status"
      className={cn(
        'flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg border px-4 py-2.5 text-sm',
        restaurado
          ? 'border-acao/30 bg-acao-suave text-texto-forte'
          : 'border-borda bg-superficie text-suave',
        className,
      )}
    >
      <Icone className={cn('size-4 shrink-0', restaurado && 'text-acao')} aria-hidden />
      {/* basis: no celular o texto fica com a largura toda e o botão desce para a linha de baixo. */}
      <span className="min-w-0 flex-1 basis-56">
        {restaurado ? (
          <>
            <span className="font-semibold">Rascunho restaurado.</span> Você continuou de onde parou
            (salvo em <span className="numeros">{formatarDataHora(situacao.salvoEm)}</span>). Ainda
            não foi enviado ao sistema.
          </>
        ) : (
          <>
            Rascunho salvo automaticamente neste navegador às{' '}
            <span className="numeros">{formatarDataHora(situacao.salvoEm).split(' ').pop()}</span>.
          </>
        )}
      </span>
      <Botao variante="fantasma" tamanho="pequeno" onClick={descartar} className="-my-1">
        <Trash2 aria-hidden /> Descartar rascunho
      </Botao>
    </div>
  )
}
