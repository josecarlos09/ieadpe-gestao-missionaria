import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { BookCheck, BookOpen, HandCoins, History, Undo2 } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useMemo } from 'react'

import { ErroNaoEncontrado } from '@/application/erros'
import type { MinhaEntrega, Prestacao } from '@/domain/entidades/financeiro'
import { CabecalhoPagina } from '@/presentation/componentes/cabecalho-pagina'
import { AvisoErro } from '@/presentation/componentes/ui/aviso'
import { EsqueletoCartoes } from '@/presentation/componentes/ui/esqueleto'
import { EstadoVazio } from '@/presentation/componentes/ui/estado-vazio'
import { cn } from '@/presentation/lib/cn'
import { formatarData, formatarMoeda } from '@/presentation/lib/formatadores'

import { useMinhasEntregas, useMinhasPrestacoes } from '../contribuicoes/consultas-financeiro'
import { AvisoSemCadastro } from './aviso-sem-cadastro'

interface Evento {
  chave: string
  quando: Date
  icone: LucideIcon
  titulo: string
  detalhe?: string
  tom: 'acao' | 'sucesso' | 'neutro' | 'perigo'
}

const PAGINA_HISTORICO = { pagina: 0, tamanho: 100, ordenarPor: 'dataPrestacao', direcao: 'desc' } as const

const FIM: Record<NonNullable<MinhaEntrega['motivoFim']>, { titulo: string; icone: LucideIcon; tom: Evento['tom'] }> = {
  DEVOLUCAO: { titulo: 'Devolveu o talão', icone: Undo2, tom: 'neutro' },
  TRANSFERENCIA: { titulo: 'Talão transferido para outro agente', icone: Undo2, tom: 'neutro' },
  FINALIZACAO: { titulo: 'Talão finalizado', icone: BookCheck, tom: 'sucesso' },
}

function eventos(entregas: MinhaEntrega[], prestacoes: Prestacao[]): Evento[] {
  const lista: Evento[] = []
  for (const e of entregas) {
    lista.push({
      chave: `r-${e.id}`,
      quando: e.inicio,
      icone: BookOpen,
      titulo: `Recebeu o talão nº ${e.talao.numero}`,
      detalhe: `${formatarMoeda(e.talao.valorFace)} por folha`,
      tom: 'acao',
    })
    if (e.fim && e.motivoFim) {
      const fim = FIM[e.motivoFim]
      lista.push({ chave: `f-${e.id}`, quando: e.fim, icone: fim.icone, titulo: `${fim.titulo} nº ${e.talao.numero}`, tom: fim.tom })
    }
  }
  for (const p of prestacoes) {
    lista.push({
      chave: `p-${p.id}`,
      quando: p.registradoEm,
      icone: HandCoins,
      titulo: `Prestou contas de ${formatarMoeda(p.valorTotal)} · talão nº ${p.talao.numero}`,
      detalhe: p.estornada
        ? `Estornada${p.motivoEstorno ? `: ${p.motivoEstorno}` : ''}`
        : `${p.quantidadeFolhas} folhas · referente a ${formatarData(p.dataPrestacao)}`,
      tom: p.estornada ? 'perigo' : 'sucesso',
    })
  }
  return lista.sort((a, b) => b.quando.getTime() - a.quando.getTime())
}

const COR: Record<Evento['tom'], string> = {
  acao: 'bg-acao-suave text-acao',
  sucesso: 'bg-sucesso-fundo text-sucesso',
  neutro: 'bg-gelo text-ardosia',
  perigo: 'bg-perigo-fundo text-perigo',
}

/** Linha do tempo do agente: talões recebidos e devolvidos, e cada prestação de contas, mês a mês. */
export function PaginaMeuHistorico() {
  const entregas = useMinhasEntregas()
  const prestacoes = useMinhasPrestacoes(PAGINA_HISTORICO)
  const meses = useMemo(() => {
    const grupos = new Map<string, Evento[]>()
    for (const ev of eventos(entregas.data ?? [], prestacoes.data?.itens ?? [])) {
      const chave = format(ev.quando, 'yyyy-MM')
      grupos.set(chave, [...(grupos.get(chave) ?? []), ev])
    }
    return [...grupos.entries()]
  }, [entregas.data, prestacoes.data])

  if (entregas.error instanceof ErroNaoEncontrado) {
    return <AvisoSemCadastro mensagem={entregas.error.message} />
  }
  const erro = entregas.error ?? prestacoes.error

  return (
    <>
      <CabecalhoPagina titulo="Meu histórico" descricao="Tudo o que aconteceu com os seus talões, do mais recente ao mais antigo." />
      {erro ? (
        <AvisoErro erro={erro} aoTentarDeNovo={() => void Promise.all([entregas.refetch(), prestacoes.refetch()])} />
      ) : entregas.isPending || prestacoes.isPending ? (
        <EsqueletoCartoes />
      ) : meses.length === 0 ? (
        <EstadoVazio icone={History} titulo="Nada no seu histórico ainda." descricao="Quando você receber um talão, ele aparece aqui." />
      ) : (
        <div className="flex flex-col gap-6">
          {meses.map(([mes, lista]) => (
            <section key={mes} aria-labelledby={`mes-${mes}`}>
              <h2 id={`mes-${mes}`} className="mb-2 font-titulo text-sm font-semibold tracking-wide text-suave uppercase">
                {format(new Date(`${mes}-01T12:00:00`), "MMMM 'de' yyyy", { locale: ptBR })}
              </h2>
              <ol className="relative grid gap-0 rounded-xl border border-borda/80 bg-superficie shadow-cartao">
                {lista.map((ev) => (
                  <li key={ev.chave} className="flex gap-3 border-b border-borda px-4 py-3 last:border-0">
                    <span className={cn('grid size-9 shrink-0 place-items-center rounded-full', COR[ev.tom])}>
                      <ev.icone aria-hidden className="size-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-medium text-texto-forte">{ev.titulo}</span>
                      <span className="block text-sm text-suave numeros">
                        {format(ev.quando, "dd/MM 'às' HH:mm")}
                        {ev.detalhe && <> · {ev.detalhe}</>}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      )}
    </>
  )
}
