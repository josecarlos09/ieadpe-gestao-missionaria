import { BookOpen, ChevronRight, MapPinned } from 'lucide-react'
import { Link } from 'react-router'

import { ErroNaoEncontrado } from '@/application/erros'
import type { MeuTalao } from '@/domain/entidades/gestao'
import { AvisoErro } from '@/presentation/componentes/ui/aviso'
import { Cartao, DescricaoCartao, TituloCartao } from '@/presentation/componentes/ui/cartao'
import { EsqueletoCartoes } from '@/presentation/componentes/ui/esqueleto'
import { EstadoVazio } from '@/presentation/componentes/ui/estado-vazio'
import { MotivoMeridianos } from '@/presentation/componentes/ui/motivo-meridianos'
import { useSessao } from '@/presentation/contexto/sessao'
import { formatarMoeda } from '@/presentation/lib/formatadores'

import { useMeuResumo } from '../contribuicoes/consultas-financeiro'
import { useMeuCadastro, useMeusTaloes } from '../gestao/consultas-gestao'
import { AvisoSemCadastro } from './aviso-sem-cadastro'

/** Talões com o agente agrupados pelo valor da folha: "2 talões de R$ 10,00". */
function somarPorValor(taloes: readonly MeuTalao[]) {
  const grupos = new Map<number, number>()
  for (const t of taloes) grupos.set(t.valorFace, (grupos.get(t.valorFace) ?? 0) + 1)
  return [...grupos.entries()]
    .sort(([a], [b]) => a - b)
    .map(([valor, quantidade]) => ({ valor, quantidade }))
}

/** Primeira tela do agente: o que está com ele agora. Só leitura; quem lança é a coordenação. */
export function PaginaMeuPainel() {
  const sessao = useSessao()
  const cadastro = useMeuCadastro()
  const taloes = useMeusTaloes('COM_AGENTE')
  const resumo = useMeuResumo()
  const primeiroNome = sessao?.usuario.nome.split(' ')[0] ?? ''
  const comigo = (taloes.data?.itens ?? []).filter((t) => t.comigo)
  const semCadastro = cadastro.error instanceof ErroNaoEncontrado

  return (
    <div className="flex flex-col gap-5">
      <section className="relative overflow-hidden rounded-2xl bg-tinta px-5 py-6 text-white md:px-8 md:py-8">
        <MotivoMeridianos className="pointer-events-none absolute -top-16 -right-20 size-72 text-white/10" />
        <p className="text-sm font-medium text-white/70">
          Departamento de Missões · Filial Caruaru
        </p>
        <h1 className="mt-1 font-titulo text-2xl font-semibold md:text-3xl">Olá, {primeiroNome}</h1>
        {cadastro.data && (
          <p className="mt-2 flex items-center gap-2 text-white/80">
            <MapPinned aria-hidden className="size-4" />
            {cadastro.data.congregacao.nome} · {cadastro.data.area.nome}
          </p>
        )}
      </section>

      {semCadastro ? (
        <AvisoSemCadastro mensagem={(cadastro.error as Error).message} />
      ) : taloes.isError ? (
        <AvisoErro erro={taloes.error} aoTentarDeNovo={() => void taloes.refetch()} />
      ) : taloes.isPending ? (
        <EsqueletoCartoes />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
          <Cartao aria-labelledby="titulo-comigo" className="grid gap-3">
            <div>
              <TituloCartao id="titulo-comigo" icone={BookOpen}>
                Talões com você
              </TituloCartao>
              <DescricaoCartao className="mt-0.5">
                Ao fim do mês, ou quando o talão acabar, leve as folhas e o valor arrecadado à
                coordenação.
              </DescricaoCartao>
            </div>
            {comigo.length === 0 ? (
              <EstadoVazio embutido icone={BookOpen} titulo="Nenhum talão com você agora." />
            ) : (
              <ul aria-label="Talões com você" className="grid gap-2 sm:grid-cols-2">
                {comigo.map((t) => (
                  <li key={t.id}>
                    <Link
                      viewTransition
                      to={`/meu-talao/${t.id}`}
                      className="flex items-center justify-between gap-3 rounded-lg border border-borda bg-superficie px-4 py-3 transition-colors hover:border-borda-forte hover:bg-gelo"
                    >
                      <span>
                        <span className="block text-xs font-semibold tracking-wide text-suave uppercase">
                          Talão
                        </span>
                        <span className="block text-lg font-semibold text-texto-forte numeros">
                          {t.numero}
                        </span>
                      </span>
                      <span className="flex items-center gap-2 font-semibold text-tinta numeros">
                        {formatarMoeda(t.valorFace)}
                        <ChevronRight aria-hidden className="size-4 text-aco" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Cartao>
          <Cartao className="grid gap-3">
            <TituloCartao>Resumo</TituloCartao>
            <p className="font-titulo text-4xl font-semibold text-texto-forte numeros">
              {comigo.length}
              <span className="ml-2 text-base font-medium text-suave">
                {comigo.length === 1 ? 'talão' : 'talões'}
              </span>
            </p>
            <ul aria-label="Talões por valor" className="grid gap-1.5 text-sm">
              {somarPorValor(comigo).map(({ valor, quantidade }) => (
                <li key={valor} className="flex justify-between gap-3 rounded-md bg-gelo px-3 py-2">
                  <span>
                    <span className="font-semibold numeros">{quantidade}</span>{' '}
                    {quantidade === 1 ? 'talão' : 'talões'} de {formatarMoeda(valor)}
                  </span>
                </li>
              ))}
            </ul>
            <Link
              viewTransition
              to="/meu-talao"
              className="text-sm font-semibold text-tinta underline"
            >
              Ver todos os meus talões
            </Link>
            {resumo.data && (
              <dl aria-label="Suas contribuições" className="mt-1 grid grid-cols-2 gap-2 border-t border-borda pt-3">
                <div>
                  <dt className="text-xs text-suave">Neste mês</dt>
                  <dd className="font-semibold text-texto-forte numeros">{formatarMoeda(resumo.data.valorMes)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-suave">Neste ano</dt>
                  <dd className="font-semibold text-texto-forte numeros">{formatarMoeda(resumo.data.valorAno)}</dd>
                </div>
                <Link viewTransition to="/minhas-contribuicoes" className="col-span-2 text-sm font-semibold text-tinta underline">
                  Ver minhas contribuições
                </Link>
              </dl>
            )}
          </Cartao>
        </div>
      )}
    </div>
  )
}
