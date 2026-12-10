import { FileUp } from 'lucide-react'
import { Link } from 'react-router'

import { ROTULO_TIPO_IMPORTACAO, type SituacaoImportacao } from '@/domain/entidades/integracoes'
import { CabecalhoPagina } from '@/presentation/componentes/cabecalho-pagina'
import { Paginador } from '@/presentation/componentes/tabela/paginador'
import { usePaginacao } from '@/presentation/componentes/tabela/use-paginacao'
import { AvisoErro } from '@/presentation/componentes/ui/aviso'
import { Botao } from '@/presentation/componentes/ui/botao'
import { EstadoVazio } from '@/presentation/componentes/ui/estado-vazio'
import { Selo } from '@/presentation/componentes/ui/selo'
import { cn } from '@/presentation/lib/cn'
import { formatarDataHora, formatarQuantidade } from '@/presentation/lib/formatadores'

import { useImportacoes } from './consultas-integracoes'

export const SITUACAO_IMPORTACAO: Record<
  SituacaoImportacao,
  { rotulo: string; tom: 'neutro' | 'acao' | 'sucesso' | 'perigo' }
> = {
  ENVIADA: { rotulo: 'Aguardando colunas', tom: 'neutro' },
  VALIDADA: { rotulo: 'Aguardando confirmação', tom: 'acao' },
  CONCLUIDA: { rotulo: 'Concluída', tom: 'sucesso' },
  DESCARTADA: { rotulo: 'Descartada', tom: 'neutro' },
}

/** Importações feitas: o que entrou, quando, por quem; as não concluídas podem ser retomadas. */
export function PaginaImportacoes() {
  const { paginacao, irParaPagina, mudarTamanho } = usePaginacao({ pagina: 0, tamanho: 10 }, null)
  const consulta = useImportacoes(paginacao)

  return (
    <>
      <CabecalhoPagina
        titulo="Importação de planilhas"
        descricao="Cadastro em lote de agentes, talões e prestações de contas a partir de planilhas do Excel."
        acoes={
          <Botao comoFilho>
            <Link to="/importacoes/nova" viewTransition>
              <FileUp aria-hidden /> Nova importação
            </Link>
          </Botao>
        }
      />
      {consulta.isError ? (
        <AvisoErro erro={consulta.error} aoTentarDeNovo={() => void consulta.refetch()} tentando={consulta.isFetching} />
      ) : !consulta.data ? (
        <div className="h-40 rounded-xl esqueleto" aria-busy />
      ) : consulta.data.totalItens === 0 ? (
        <EstadoVazio
          titulo="Nenhuma planilha importada ainda."
          descricao="Baixe o modelo, preencha e envie: o sistema confere cada linha antes de gravar."
        />
      ) : (
        <>
          <div className={cn('overflow-x-auto rounded-xl border border-borda bg-superficie', consulta.isFetching && 'opacity-60')}>
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Importações</caption>
              <thead className="bg-gelo text-xs font-semibold tracking-wide text-suave uppercase">
                <tr>
                  <th scope="col" className="px-4 py-2.5">Arquivo</th>
                  <th scope="col" className="px-4 py-2.5">Tipo</th>
                  <th scope="col" className="px-4 py-2.5">Enviada em</th>
                  <th scope="col" className="px-4 py-2.5 text-right">Linhas</th>
                  <th scope="col" className="px-4 py-2.5 text-right">Importadas</th>
                  <th scope="col" className="px-4 py-2.5">Situação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-borda">
                {consulta.data.itens.map((i) => (
                  <tr key={i.id} className="hover:bg-gelo/60">
                    <td className="px-4 py-2.5">
                      <Link to={`/importacoes/${i.id}`} className="font-medium text-acao hover:underline">
                        {i.arquivoNome}
                      </Link>
                      {i.enviadoPor && <span className="block text-rotulo text-suave">por {i.enviadoPor}</span>}
                    </td>
                    <td className="px-4 py-2.5 text-texto">{ROTULO_TIPO_IMPORTACAO[i.tipo]}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap text-texto numeros">{formatarDataHora(i.criadoEm)}</td>
                    <td className="px-4 py-2.5 text-right numeros">{formatarQuantidade(i.linhasTotal)}</td>
                    <td className="px-4 py-2.5 text-right numeros">{formatarQuantidade(i.linhasImportadas)}</td>
                    <td className="px-4 py-2.5">
                      <Selo tom={SITUACAO_IMPORTACAO[i.situacao].tom}>{SITUACAO_IMPORTACAO[i.situacao].rotulo}</Selo>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3">
            <Paginador pagina={consulta.data} aoMudarPagina={irParaPagina} aoMudarTamanho={mudarTamanho} />
          </div>
        </>
      )}
    </>
  )
}
