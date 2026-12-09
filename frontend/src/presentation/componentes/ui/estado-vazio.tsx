import { Inbox, type LucideIcon, SearchX } from 'lucide-react'
import { Link } from 'react-router'

import { cn } from '@/presentation/lib/cn'

import { Botao } from './botao'

interface AcaoVazio {
  rotulo: string
  icone?: LucideIcon
  /** Leva a outra tela ("Cadastrar a primeira cesta"). */
  para?: string
  /** Age na própria tela ("Limpar a busca"). */
  aoClicar?: () => void
}

export interface EstadoVazioProps {
  /**
   * Por que a lista está vazia, o que muda o ícone e o peso da ação:
   * - "nada": ainda não há nada cadastrado. A ação, se houver, é criar o primeiro (secundário:
   *   o botão principal da tela continua sendo o do cabeçalho).
   * - "filtro": há registros, mas nenhum bate com a busca ou a visão. A ação desfaz o filtro.
   */
  motivo?: 'nada' | 'filtro'
  /** Troca o ícone padrão do motivo. */
  icone?: LucideIcon
  /** Uma frase curta, dita como se fala. */
  titulo: string
  /** O que fazer agora, quando ajuda. */
  descricao?: string
  acao?: AcaoVazio
  /** Sem a moldura de cartão: dentro de uma tabela ou de outro cartão (nunca cartão em cartão). */
  embutido?: boolean
  className?: string
}

/** Lista vazia: ícone, a frase e, quando der, o próximo passo à mão. */
export function EstadoVazio({
  motivo = 'nada',
  icone,
  titulo,
  descricao,
  acao,
  embutido = false,
  className,
}: EstadoVazioProps) {
  const Icone = icone ?? (motivo === 'filtro' ? SearchX : Inbox)
  const IconeAcao = acao?.icone
  const variante = motivo === 'filtro' ? 'contorno' : 'secundario'

  return (
    <div
      className={cn(
        'flex flex-col items-center gap-3 text-center',
        !embutido &&
          'rounded-xl border border-borda/80 bg-superficie px-5 py-10 shadow-cartao lg:px-6',
        className,
      )}
    >
      <span className="grid size-12 place-items-center rounded-xl bg-acao-suave text-acao">
        <Icone className="size-5.5" aria-hidden strokeWidth={1.75} />
      </span>
      <div className="flex max-w-sm flex-col gap-1">
        <p className="text-base font-semibold text-texto-forte">{titulo}</p>
        {descricao && <p className="text-sm text-suave">{descricao}</p>}
      </div>
      {acao &&
        (acao.para ? (
          <Botao comoFilho variante={variante} className="mt-1">
            <Link viewTransition to={acao.para}>
              {IconeAcao && <IconeAcao aria-hidden />}
              {acao.rotulo}
            </Link>
          </Botao>
        ) : (
          <Botao variante={variante} className="mt-1" onClick={acao.aoClicar}>
            {IconeAcao && <IconeAcao aria-hidden />}
            {acao.rotulo}
          </Botao>
        ))}
    </div>
  )
}
