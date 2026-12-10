import { RotateCw } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import type { EnvioEmail } from '@/domain/entidades/integracoes'
import { CabecalhoPagina } from '@/presentation/componentes/cabecalho-pagina'
import { AtalhosLista } from '@/presentation/componentes/lista/atalhos-lista'
import { Paginador } from '@/presentation/componentes/tabela/paginador'
import { usePaginacao } from '@/presentation/componentes/tabela/use-paginacao'
import { AvisoErro } from '@/presentation/componentes/ui/aviso'
import { Botao } from '@/presentation/componentes/ui/botao'
import { EstadoVazio } from '@/presentation/componentes/ui/estado-vazio'
import { Selo } from '@/presentation/componentes/ui/selo'
import { avisarErro } from '@/presentation/lib/erros'
import { cn } from '@/presentation/lib/cn'
import { formatarData, formatarDataHora } from '@/presentation/lib/formatadores'

import { useEmailHabilitado, useEnviosEmail, useReenviarEmail } from './consultas-integracoes'

const FILTROS = [
  { valor: '', rotulo: 'Todos' },
  { valor: 'ENVIADO', rotulo: 'Enviados' },
  { valor: 'FALHOU', rotulo: 'Falharam' },
] as const

function periodo(filtros: Record<string, string>) {
  const ler = (texto?: string) => {
    if (!texto) return undefined
    const [a, m, d] = texto.split('-').map(Number)
    return formatarData(new Date(a ?? 0, (m ?? 1) - 1, d ?? 1))
  }
  const desde = ler(filtros.desde)
  const ate = ler(filtros.ate)
  return desde && ate ? `${desde} a ${ate}` : ''
}

/** Histórico de relatórios enviados por e-mail: quem enviou, para quem, se chegou ao servidor e o reenvio. */
export function PaginaEnvios() {
  const [situacao, setSituacao] = useState<'' | EnvioEmail['situacao']>('')
  const { paginacao, irParaPagina, mudarTamanho } = usePaginacao({ pagina: 0, tamanho: 10 }, situacao)
  const consulta = useEnviosEmail(situacao || undefined, paginacao)
  const habilitado = useEmailHabilitado()
  const reenvio = useReenviarEmail()

  function reenviar(envio: EnvioEmail) {
    reenvio.mutate(envio.id, {
      onSuccess: (novo) =>
        novo.situacao === 'ENVIADO'
          ? toast.success(`Reenviado para ${novo.destinatario}.`)
          : toast.error(`O reenvio também falhou${novo.erro ? `: ${novo.erro}` : '.'}`),
      onError: avisarErro,
    })
  }

  return (
    <>
      <CabecalhoPagina
        titulo="Envios por e-mail"
        descricao="Relatórios enviados pelo sistema. O que falhou pode ser reenviado com os mesmos filtros."
      />
      {habilitado.data === false && (
        <p role="status" className="mb-4 rounded-md border border-atencao/30 bg-atencao-fundo px-3.5 py-2.5 text-sm text-atencao">
          O servidor de e-mail ainda não foi configurado: novos envios e reenvios ficam indisponíveis.
        </p>
      )}
      <AtalhosLista
        rotulo="Mostrar envios"
        atalhos={FILTROS}
        valor={situacao}
        aoEscolher={(valor) => setSituacao(valor as typeof situacao)}
      />
      {consulta.isError ? (
        <AvisoErro erro={consulta.error} aoTentarDeNovo={() => void consulta.refetch()} tentando={consulta.isFetching} />
      ) : !consulta.data ? (
        <div className="h-40 rounded-xl esqueleto" aria-busy />
      ) : consulta.data.totalItens === 0 ? (
        <EstadoVazio
          motivo={situacao ? 'filtro' : 'nada'}
          titulo={situacao ? 'Nenhum envio com essa situação.' : 'Nenhum relatório enviado por e-mail ainda.'}
          descricao="Para enviar, abra Relatórios, gere o relatório e use Enviar por e-mail."
        />
      ) : (
        <>
          <div className={cn('overflow-x-auto rounded-xl border border-borda bg-superficie', consulta.isFetching && 'opacity-60')}>
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Envios por e-mail</caption>
              <thead className="bg-gelo text-xs font-semibold tracking-wide text-suave uppercase">
                <tr>
                  <th scope="col" className="px-4 py-2.5">Relatório</th>
                  <th scope="col" className="px-4 py-2.5">Destinatário</th>
                  <th scope="col" className="px-4 py-2.5">Data</th>
                  <th scope="col" className="px-4 py-2.5">Situação</th>
                  <th scope="col" className="px-4 py-2.5 text-right">
                    <span className="sr-only">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-borda">
                {consulta.data.itens.map((envio) => (
                  <tr key={envio.id} className="align-top hover:bg-gelo/60">
                    <td className="px-4 py-2.5">
                      <span className="block font-medium text-texto-forte">{envio.titulo}</span>
                      <span className="block text-rotulo text-suave numeros">
                        {periodo(envio.filtros)} · {envio.formato === 'pdf' ? 'PDF' : 'Excel'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="block text-texto">{envio.destinatario}</span>
                      {envio.enviadoPor && <span className="block text-rotulo text-suave">por {envio.enviadoPor}</span>}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap text-texto numeros">
                      {formatarDataHora(envio.enviadoEm ?? envio.criadoEm)}
                    </td>
                    <td className="px-4 py-2.5">
                      <Selo tom={envio.situacao === 'ENVIADO' ? 'sucesso' : 'perigo'}>
                        {envio.situacao === 'ENVIADO' ? 'Enviado' : 'Falhou'}
                      </Selo>
                      {envio.reenvioDeId && <span className="mt-1 block text-xs text-suave">reenvio</span>}
                      {envio.erro && <span className="mt-1 block max-w-64 text-rotulo text-perigo">{envio.erro}</span>}
                    </td>
                    <td className="px-4 py-2 text-right">
                      <Botao
                        variante="contorno"
                        tamanho="pequeno"
                        onClick={() => reenviar(envio)}
                        disabled={habilitado.data === false || (reenvio.isPending && reenvio.variables === envio.id)}
                        aria-label={`Reenviar ${envio.titulo} para ${envio.destinatario}`}
                      >
                        <RotateCw aria-hidden /> Reenviar
                      </Botao>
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
