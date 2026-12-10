import { type FormEvent, useState } from 'react'
import { toast } from 'sonner'

import type { Prestacao } from '@/domain/entidades/financeiro'
import { AvisoErro } from '@/presentation/componentes/ui/aviso'
import { Botao } from '@/presentation/componentes/ui/botao'
import { AreaTexto, GrupoCampo } from '@/presentation/componentes/ui/campos'
import { Folha } from '@/presentation/componentes/ui/folha'
import { formatarData, formatarMoeda } from '@/presentation/lib/formatadores'

import { useEstornarPrestacao } from './consultas-financeiro'

/**
 * Estorno: a prestação não some, fica marcada (com motivo, quem e quando) e sai das somas. Se ela tinha finalizado o
 * talão, o talão volta a ficar com o agente. Para corrigir, estorna e lança de novo.
 */
export function FolhaEstorno({
  prestacao,
  aberta,
  aoFechar,
}: {
  prestacao: Prestacao
  aberta: boolean
  aoFechar: () => void
}) {
  const [motivo, setMotivo] = useState('')
  const [erro, setErro] = useState<string>()
  const estornar = useEstornarPrestacao()

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (!motivo.trim()) {
      setErro('Informe o motivo do estorno.')
      return
    }
    estornar.mutate(
      { id: prestacao.id, motivo },
      {
        onSuccess: () => {
          toast.success(`Prestação do talão ${prestacao.talao.numero} estornada.`)
          aoFechar()
        },
      },
    )
  }

  return (
    <Folha aberta={aberta} aoFechar={aoFechar} titulo="Estornar prestação de contas" sujo={Boolean(motivo)}>
      <form onSubmit={enviar} className="grid gap-4" noValidate>
        <p className="text-corpo text-suave">
          <strong className="text-texto-forte">{formatarMoeda(prestacao.valorTotal)}</strong> do talão nº{' '}
          {prestacao.talao.numero}, de {prestacao.agente.nome}, em {formatarData(prestacao.dataPrestacao)}. O
          lançamento continua no histórico, marcado como estornado, e deixa de contar nos totais.
          {prestacao.finalizaTalao && ' O talão volta a ficar com o agente.'}
        </p>
        <GrupoCampo rotulo="Motivo do estorno" obrigatorio erro={erro}>
          {(a11y) => (
            <AreaTexto
              {...a11y}
              rows={3}
              maxLength={300}
              value={motivo}
              onChange={(e) => {
                setMotivo(e.target.value)
                setErro(undefined)
              }}
              placeholder="Ex.: quantidade de folhas lançada errada"
            />
          )}
        </GrupoCampo>
        {estornar.isError && <AvisoErro erro={estornar.error} />}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Botao type="button" variante="contorno" onClick={aoFechar}>
            Voltar
          </Botao>
          <Botao type="submit" variante="perigo" disabled={estornar.isPending} aria-busy={estornar.isPending}>
            {estornar.isPending ? 'Estornando…' : 'Estornar'}
          </Botao>
        </div>
      </form>
    </Folha>
  )
}
