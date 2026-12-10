import { HandCoins } from 'lucide-react'
import { useState } from 'react'

import { ErroNaoEncontrado } from '@/application/erros'
import { type Paginacao, TAMANHO_PAGINA_PADRAO } from '@/domain/paginacao'
import { CabecalhoPagina } from '@/presentation/componentes/cabecalho-pagina'
import { Paginador } from '@/presentation/componentes/tabela/paginador'
import { AvisoErro } from '@/presentation/componentes/ui/aviso'
import { Dinheiro } from '@/presentation/componentes/ui/dinheiro'
import { EsqueletoCartoes } from '@/presentation/componentes/ui/esqueleto'
import { EstadoVazio } from '@/presentation/componentes/ui/estado-vazio'
import { cn } from '@/presentation/lib/cn'
import { formatarData, formatarMoeda, formatarQuantidade } from '@/presentation/lib/formatadores'

import { useMeuResumo, useMinhasPrestacoes } from '../contribuicoes/consultas-financeiro'
import { SeloPrestacao } from '../contribuicoes/pagina-contribuicoes'
import { AvisoSemCadastro } from './aviso-sem-cadastro'

const INICIAL: Paginacao<'dataPrestacao'> = {
  pagina: 0,
  tamanho: TAMANHO_PAGINA_PADRAO,
  ordenarPor: 'dataPrestacao',
  direcao: 'desc',
}

/** O que o agente já prestou de contas: totais do mês, do ano e de sempre, e cada lançamento. Só leitura. */
export function PaginaMinhasContribuicoes() {
  const [paginacao, setPaginacao] = useState(INICIAL)
  const resumo = useMeuResumo()
  const consulta = useMinhasPrestacoes(paginacao)

  if (resumo.error instanceof ErroNaoEncontrado) {
    return <AvisoSemCadastro mensagem={resumo.error.message} />
  }

  return (
    <>
      <CabecalhoPagina
        titulo="Minhas contribuições"
        descricao="O que você entregou à coordenação, talão por talão. Quem lança é a coordenação."
      />
      <dl className="mb-5 grid gap-3 sm:grid-cols-3" aria-label="Seus totais">
        <Total rotulo="Neste mês" valor={resumo.data?.valorMes} detalhe={resumo.data && `${formatarQuantidade(resumo.data.folhasMes)} folhas`} destaque />
        <Total rotulo="Neste ano" valor={resumo.data?.valorAno} detalhe={resumo.data && `${formatarQuantidade(resumo.data.folhasAno)} folhas`} />
        <Total rotulo="Desde o início" valor={resumo.data?.valorTotal} />
      </dl>
      {consulta.isError ? (
        <AvisoErro erro={consulta.error} aoTentarDeNovo={() => void consulta.refetch()} />
      ) : consulta.isPending ? (
        <EsqueletoCartoes />
      ) : consulta.data.itens.length === 0 ? (
        <EstadoVazio
          icone={HandCoins}
          titulo="Nenhuma prestação de contas ainda."
          descricao="Quando você entregar as folhas vendidas à coordenação, o lançamento aparece aqui."
        />
      ) : (
        <>
          <ul aria-label="Minhas prestações de contas" className="grid gap-2">
            {consulta.data.itens.map((p) => (
              <li
                key={p.id}
                className={cn(
                  'flex items-center justify-between gap-3 rounded-xl border border-borda/80 bg-superficie px-4 py-3 shadow-cartao',
                  p.estornada && 'opacity-75',
                )}
              >
                <span className="min-w-0">
                  <span className="block font-medium text-texto-forte numeros">
                    {formatarData(p.dataPrestacao)} · talão nº {p.talao.numero}
                  </span>
                  <span className="block text-sm text-suave numeros">
                    {p.quantidadeFolhas} {p.quantidadeFolhas === 1 ? 'folha' : 'folhas'} × {formatarMoeda(p.valorUnitario)}
                    {p.estornada && p.motivoEstorno && <> · estornada: {p.motivoEstorno}</>}
                  </span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1">
                  <Dinheiro valor={p.valorTotal} className={cn(p.estornada && 'text-suave line-through')} />
                  <SeloPrestacao prestacao={p} />
                </span>
              </li>
            ))}
          </ul>
          <Paginador
            pagina={consulta.data}
            aoMudarPagina={(pagina) => setPaginacao((p) => ({ ...p, pagina }))}
            aoMudarTamanho={(tamanho) => setPaginacao((p) => ({ ...p, tamanho, pagina: 0 }))}
          />
        </>
      )}
    </>
  )
}

function Total({
  rotulo,
  valor,
  detalhe,
  destaque,
}: {
  rotulo: string
  valor?: number
  detalhe?: string
  destaque?: boolean
}) {
  return (
    <div
      className={cn(
        'flex flex-col gap-1 rounded-xl border p-4 shadow-cartao',
        destaque ? 'tema-escuro border-transparent bg-marinho text-white' : 'border-borda/80 bg-superficie',
      )}
    >
      <dt className={cn('text-sm', destaque ? 'text-prata' : 'text-suave')}>{rotulo}</dt>
      <dd>
        {valor === undefined ? (
          <span className="inline-block h-6 w-24 animate-pulse rounded bg-gelo/40" />
        ) : (
          <Dinheiro valor={valor} tamanho="grande" className="text-inherit" />
        )}
        {detalhe && <span className={cn('mt-1 block text-sm numeros', destaque ? 'text-ceu' : 'text-suave')}>{detalhe}</span>}
      </dd>
    </div>
  )
}
