import {
  ArrowLeftRight,
  BookCheck,
  CircleCheck,
  CircleSlash,
  FileDown,
  HandCoins,
  Pencil,
  Trash2,
  Undo2,
  UserRoundPlus,
} from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'

import type { Associacao, Talao } from '@/domain/entidades/gestao'
import { CabecalhoPagina } from '@/presentation/componentes/cabecalho-pagina'
import { ROTULO_MOTIVO_FIM } from '@/presentation/componentes/rotulos-status'
import { SeloTalao } from '@/presentation/componentes/selos-status'
import { AvisoErro } from '@/presentation/componentes/ui/aviso'
import { Botao } from '@/presentation/componentes/ui/botao'
import { EsqueletoFormulario } from '@/presentation/componentes/ui/esqueleto'
import { useCasosDeUso } from '@/presentation/contexto/casos-de-uso'
import { useConfirmar } from '@/presentation/contexto/confirmacao'
import { abrirArquivoEmAba } from '@/presentation/lib/abrir-arquivo'
import { cn } from '@/presentation/lib/cn'
import { avisarErro } from '@/presentation/lib/erros'
import { formatarDataHora, formatarMoeda } from '@/presentation/lib/formatadores'

import {
  useAtivoTalao,
  useEncerrarTalao,
  useExcluirTalao,
  useHistoricoTalao,
  useTalao,
} from '../gestao/consultas-gestao'
import { FolhaEntregarTalaoAAgente } from '../gestao/folhas-entrega'

/**
 * O talão: no cabeçalho, número, valor e as ações sobre o documento (prestações, extrato, editar); embaixo, a folha
 * da situação (dados e o que fazer agora) e o histórico de entregas em colunas.
 */
export function PaginaDetalheTalao() {
  const { id } = useParams()
  const talao = useTalao(id)
  if (talao.isError)
    return (
      <AvisoErro
        erro={talao.error}
        aoTentarDeNovo={() => void talao.refetch()}
        tentando={talao.isFetching}
      />
    )
  if (!talao.data) return <EsqueletoFormulario campos={3} />
  return <FichaTalao talao={talao.data} />
}

function FichaTalao({ talao }: { talao: Talao }) {
  const [entregando, setEntregando] = useState(false)
  const { taloes } = useCasosDeUso().gestao
  const [baixando, setBaixando] = useState(false)

  async function baixarExtrato() {
    setBaixando(true)
    try {
      await abrirArquivoEmAba(() => taloes.extrato(talao.id))
    } catch (erro) {
      avisarErro(erro)
    } finally {
      setBaixando(false)
    }
  }

  return (
    <>
      <CabecalhoPagina
        titulo={`Talão ${talao.numero}`}
        tituloVisivelNoCelular
        descricao={`Folhas de ${formatarMoeda(talao.valorFace)}`}
        acoes={
          <>
            <Botao comoFilho variante="contorno">
              <Link viewTransition to={`/contribuicoes?talaoId=${talao.id}`}>
                <HandCoins aria-hidden /> Ver prestações de contas
              </Link>
            </Botao>
            <Botao
              variante="contorno"
              onClick={() => void baixarExtrato()}
              disabled={baixando}
              aria-busy={baixando}
            >
              <FileDown aria-hidden /> Extrato em PDF
            </Botao>
            <Botao comoFilho variante="contorno">
              <Link viewTransition to={`/taloes/${talao.id}/editar`}>
                <Pencil aria-hidden /> Editar
              </Link>
            </Botao>
          </>
        }
      />
      <div className="grid max-w-[75rem] gap-5">
        <FolhaSituacao talao={talao} aoEntregar={() => setEntregando(true)} />
        <LinhaDoTempo talao={talao} />
      </div>
      {entregando && (
        <FolhaEntregarTalaoAAgente talao={talao} aberta aoFechar={() => setEntregando(false)} />
      )}
    </>
  )
}

/** Um dado da faixa de identificação: rótulo pequeno em cima, valor embaixo. */
function Dado({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="min-w-0 py-4 lg:px-5 lg:first:pl-0">
      <dt className="text-mini font-semibold tracking-maiusculas text-suave uppercase">{rotulo}</dt>
      <dd className="mt-1.5 text-corpo font-medium break-words text-texto-forte">{children}</dd>
    </div>
  )
}

const FRASE_SITUACAO: Record<Talao['situacao'], string> = {
  DISPONIVEL: 'No estoque, pronto para entregar a um agente.',
  COM_AGENTE: 'Com o agente: ele presta contas das folhas ao fim do mês ou do talão.',
  FINALIZADO: 'Encerrado: todas as folhas foram usadas.',
  INATIVO: 'Fora de uso (perdido ou danificado): não pode ser entregue.',
}

/**
 * A folha do talão: a faixa com os dados (situação, com quem está, desde quando, valor e cadastro), as
 * observações e, embaixo, o que dá para fazer agora. As ações do dia a dia ficam à esquerda; inativar e
 * excluir, à direita, separadas.
 */
function FolhaSituacao({ talao, aoEntregar }: { talao: Talao; aoEntregar: () => void }) {
  const confirmar = useConfirmar()
  const navegar = useNavigate()
  const encerrar = useEncerrarTalao()
  const ativo = useAtivoTalao()
  const excluir = useExcluirTalao()
  const comAgente = talao.situacao === 'COM_AGENTE'
  const erro = encerrar.isError ? encerrar.error : ativo.isError ? ativo.error : undefined

  async function encerrarCom(motivo: 'DEVOLUCAO' | 'FINALIZACAO') {
    const devolucao = motivo === 'DEVOLUCAO'
    const ok = await confirmar({
      titulo: devolucao
        ? `Devolução do talão ${talao.numero}?`
        : `Finalizar o talão ${talao.numero}?`,
      mensagem: devolucao
        ? `${talao.agenteAtual?.nome} devolve o talão, que volta para o estoque.`
        : `Todas as folhas foram usadas. O talão sai de ${talao.agenteAtual?.nome} e é encerrado de vez.`,
      acao: devolucao ? 'Registrar devolução' : 'Finalizar talão',
      perigo: !devolucao,
    })
    if (!ok) return
    encerrar.mutate(
      { id: talao.id, motivo },
      { onSuccess: () => toast.success(devolucao ? 'Devolução registrada.' : 'Talão finalizado.') },
    )
  }

  async function alternarAtivo() {
    const inativar = talao.situacao !== 'INATIVO'
    const ok = await confirmar({
      titulo: inativar ? `Inativar o talão ${talao.numero}?` : `Reativar o talão ${talao.numero}?`,
      mensagem: inativar
        ? 'Para talão perdido ou danificado. Ele sai do estoque e não pode ser entregue.'
        : 'Ele volta para o estoque, disponível para entrega.',
      acao: inativar ? 'Inativar' : 'Reativar',
      perigo: inativar,
    })
    if (!ok) return
    ativo.mutate(
      { id: talao.id, ativo: !inativar },
      { onSuccess: () => toast.success(inativar ? 'Talão inativado.' : 'Talão reativado.') },
    )
  }

  async function apagar() {
    const ok = await confirmar({
      titulo: `Excluir o talão ${talao.numero}?`,
      mensagem:
        'Só é possível para talão que nunca foi entregue (cadastrado por engano). Não tem volta.',
      acao: 'Excluir',
      perigo: true,
    })
    if (!ok) return
    excluir.mutate(talao.id, {
      onSuccess: () => {
        toast.success('Talão excluído.')
        navegar('/taloes')
      },
      onError: avisarErro,
    })
  }

  const podeAlternar = talao.situacao === 'DISPONIVEL' || talao.situacao === 'INATIVO'
  const temAcoes = talao.situacao !== 'FINALIZADO'

  return (
    <section
      aria-labelledby="titulo-situacao"
      className="overflow-hidden rounded-xl border border-borda bg-superficie shadow-cartao"
    >
      <div className="px-5 pt-5 sm:px-6 xl:px-8 xl:pt-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2
            id="titulo-situacao"
            className="font-titulo text-destaque font-semibold text-texto-forte"
          >
            Situação agora
          </h2>
          <SeloTalao situacao={talao.situacao} />
        </div>
        <p className="mt-1 text-sm text-suave">{FRASE_SITUACAO[talao.situacao]}</p>

        <dl className="mt-2 grid grid-cols-2 divide-borda max-lg:gap-x-5 lg:grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))] lg:divide-x">
          <Dado rotulo="Com quem está">
            {comAgente && talao.agenteAtual ? (
              <Link
                viewTransition
                to={`/agentes/${talao.agenteAtual.id}`}
                className="text-acao underline-offset-2 hover:underline"
              >
                {talao.agenteAtual.nome}
              </Link>
            ) : (
              <span className="font-normal text-suave">Com ninguém</span>
            )}
          </Dado>
          <Dado rotulo="Entregue em">
            {talao.entregueEm ? (
              <span className="numeros">{formatarDataHora(talao.entregueEm)}</span>
            ) : (
              <span className="font-normal text-suave">—</span>
            )}
          </Dado>
          <Dado rotulo="Valor da folha">
            <span className="numeros">{formatarMoeda(talao.valorFace)}</span>
          </Dado>
          <Dado rotulo="Cadastrado em">
            <span className="numeros">{formatarDataHora(talao.criadoEm)}</span>
          </Dado>
        </dl>
        {talao.observacoes && (
          <div className="border-t border-borda py-4">
            <p className="text-mini font-semibold tracking-maiusculas text-suave uppercase">
              Observações
            </p>
            <p className="mt-1.5 text-corpo break-words text-texto">{talao.observacoes}</p>
          </div>
        )}
      </div>

      {temAcoes && (
        <div className="flex flex-col gap-3 border-t border-borda bg-chao/70 px-5 py-4 sm:px-6 xl:px-8">
          {Boolean(erro) && <AvisoErro erro={erro} />}
          <div className="flex flex-wrap items-center gap-2">
            {talao.situacao === 'DISPONIVEL' && (
              <Botao onClick={aoEntregar}>
                <UserRoundPlus aria-hidden /> Entregar a um agente
              </Botao>
            )}
            {comAgente && (
              <>
                <Botao onClick={aoEntregar}>
                  <ArrowLeftRight aria-hidden /> Transferir
                </Botao>
                <Botao
                  variante="contorno"
                  onClick={() => void encerrarCom('DEVOLUCAO')}
                  disabled={encerrar.isPending}
                >
                  <Undo2 aria-hidden /> Registrar devolução
                </Botao>
                <Botao
                  variante="contorno"
                  onClick={() => void encerrarCom('FINALIZACAO')}
                  disabled={encerrar.isPending}
                >
                  <BookCheck aria-hidden /> Finalizar talão
                </Botao>
              </>
            )}
            {talao.situacao === 'INATIVO' && (
              <Botao
                variante="secundario"
                onClick={() => void alternarAtivo()}
                disabled={ativo.isPending}
              >
                <CircleCheck aria-hidden /> Reativar
              </Botao>
            )}
            {talao.situacao === 'DISPONIVEL' && (
              <div className="flex flex-wrap gap-2 sm:ml-auto">
                {podeAlternar && (
                  <Botao
                    variante="fantasma"
                    onClick={() => void alternarAtivo()}
                    disabled={ativo.isPending}
                  >
                    <CircleSlash aria-hidden /> Inativar
                  </Botao>
                )}
                <Botao
                  variante="fantasma"
                  className="text-perigo hover:bg-perigo-fundo hover:text-perigo"
                  onClick={() => void apagar()}
                  disabled={excluir.isPending}
                >
                  <Trash2 aria-hidden /> Excluir talão
                </Botao>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  )
}

const GRADE_HISTORICO =
  'lg:grid lg:grid-cols-[minmax(0,1.7fr)_9rem_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)] lg:items-center lg:gap-5'

/**
 * Por onde passou: uma linha por entrega, da mais recente à primeira, em colunas no computador (agente,
 * situação, de, até e quem registrou), no mesmo desenho do histórico do extrato em PDF.
 */
function LinhaDoTempo({ talao }: { talao: Talao }) {
  const historico = useHistoricoTalao(talao.id)
  const itens = historico.data ?? []
  return (
    <section
      aria-labelledby="titulo-linha"
      className="overflow-hidden rounded-xl border border-borda bg-superficie shadow-cartao"
    >
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-5 pt-5 pb-4 sm:px-6 xl:px-8 xl:pt-6">
        <h2 id="titulo-linha" className="font-titulo text-destaque font-semibold text-texto-forte">
          Por onde passou
        </h2>
        <p className="text-sm text-suave">
          Cada entrega, transferência e devolução, da mais recente à primeira.
        </p>
      </div>
      {historico.isError ? (
        <div className="px-5 pb-5 sm:px-6 xl:px-8">
          <AvisoErro erro={historico.error} aoTentarDeNovo={() => void historico.refetch()} />
        </div>
      ) : itens.length === 0 ? (
        <p className="border-t border-borda px-5 py-8 text-center text-corpo text-suave sm:px-6 xl:px-8">
          {historico.isFetching ? 'Carregando…' : 'Ainda não foi entregue a ninguém.'}
        </p>
      ) : (
        <>
          <div
            aria-hidden
            className={cn(
              'hidden border-y border-borda bg-chao px-5 py-2.5 text-xs font-semibold tracking-wide text-suave sm:px-6 xl:px-8',
              GRADE_HISTORICO,
            )}
          >
            <span>Agente</span>
            <span>Situação</span>
            <span>Entregue em</span>
            <span>Até</span>
            <span>Registrado por</span>
          </div>
          <ol
            aria-label="Linha do tempo do talão"
            className="divide-y divide-borda max-lg:border-t max-lg:border-borda"
          >
            {itens.map((item) => (
              <ItemLinha key={item.id} item={item} />
            ))}
          </ol>
        </>
      )}
    </section>
  )
}

function ItemLinha({ item }: { item: Associacao }) {
  const aberto = !item.fim
  return (
    <li
      className={cn(
        'grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 px-5 py-3.5 text-sm sm:px-6 xl:px-8',
        GRADE_HISTORICO,
      )}
    >
      <Link
        viewTransition
        to={`/agentes/${item.agente.id}`}
        className="min-w-0 font-semibold break-words text-texto-forte hover:underline"
      >
        {item.agente.nome}
      </Link>
      <span className="max-lg:col-start-2 max-lg:row-start-1 max-lg:justify-self-end">
        <span
          className={cn(
            'inline-flex rounded-sm px-1.5 py-0.5 text-xs font-semibold',
            aberto ? 'bg-acao-suave text-acao' : 'bg-gelo text-suave',
          )}
        >
          {aberto
            ? 'Com o agente'
            : item.motivoFim
              ? ROTULO_MOTIVO_FIM[item.motivoFim]
              : 'Encerrado'}
        </span>
      </span>
      <span className="text-texto numeros max-lg:col-span-2">
        <span className="text-suave lg:hidden">De </span>
        {formatarDataHora(item.inicio)}
        {item.fim && (
          <span className="lg:hidden">
            <span className="text-suave"> até </span>
            {formatarDataHora(item.fim)}
          </span>
        )}
      </span>
      <span className="text-texto numeros max-lg:hidden">
        {item.fim ? formatarDataHora(item.fim) : <span className="text-suave">—</span>}
      </span>
      <span className="min-w-0 break-words text-suave max-lg:col-span-2">
        {item.responsavel ? (
          <>
            <span className="lg:hidden">Registrado por </span>
            {item.responsavel}
          </>
        ) : (
          <span className="max-lg:hidden">—</span>
        )}
      </span>
    </li>
  )
}
