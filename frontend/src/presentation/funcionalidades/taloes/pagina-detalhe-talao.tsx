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
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'

import type { Associacao, Talao } from '@/domain/entidades/gestao'
import { CabecalhoPagina } from '@/presentation/componentes/cabecalho-pagina'
import { ROTULO_MOTIVO_FIM } from '@/presentation/componentes/rotulos-status'
import { SeloTalao } from '@/presentation/componentes/selos-status'
import { AvisoErro } from '@/presentation/componentes/ui/aviso'
import { Botao } from '@/presentation/componentes/ui/botao'
import { Cartao, DescricaoCartao, TituloCartao } from '@/presentation/componentes/ui/cartao'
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

/** O talão: situação, com quem está, o caminho que fez (linha do tempo) e as ações possíveis agora. */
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
        descricao={`${formatarMoeda(talao.valorFace)} por folha`}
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
          </>
        }
      />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className="grid gap-4">
          <CartaoSituacao talao={talao} aoEntregar={() => setEntregando(true)} />
          <LinhaDoTempo talao={talao} />
        </div>
        <CartaoCadastro talao={talao} />
      </div>
      {entregando && (
        <FolhaEntregarTalaoAAgente talao={talao} aberta aoFechar={() => setEntregando(false)} />
      )}
    </>
  )
}

/** Capa do talão + o que dá para fazer com ele agora. */
function CartaoSituacao({ talao, aoEntregar }: { talao: Talao; aoEntregar: () => void }) {
  const confirmar = useConfirmar()
  const encerrar = useEncerrarTalao()
  const ativo = useAtivoTalao()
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

  return (
    <Cartao className="relative grid gap-4 overflow-hidden">
      <div aria-hidden className="absolute inset-y-0 left-0 w-1.5 bg-acao" />
      <div className="flex flex-wrap items-start justify-between gap-3 pl-2">
        <div>
          <p className="text-xs font-semibold tracking-wide text-suave uppercase">Talão</p>
          <p className="font-titulo text-3xl font-semibold text-texto-forte numeros">
            {talao.numero}
          </p>
          <p className="mt-1 text-sm text-suave">
            Folhas de{' '}
            <span className="font-semibold text-tinta numeros">
              {formatarMoeda(talao.valorFace)}
            </span>
          </p>
        </div>
        <SeloTalao situacao={talao.situacao} />
      </div>
      <div className="rounded-lg bg-gelo px-4 py-3 pl-5">
        {comAgente && talao.agenteAtual ? (
          <p className="text-corpo">
            Está com{' '}
            <Link
              viewTransition
              to={`/agentes/${talao.agenteAtual.id}`}
              className="font-semibold text-tinta underline"
            >
              {talao.agenteAtual.nome}
            </Link>
            .
          </p>
        ) : (
          <p className="text-corpo text-suave">
            {talao.situacao === 'DISPONIVEL'
              ? 'No estoque, pronto para entregar.'
              : talao.situacao === 'FINALIZADO'
                ? 'Encerrado: todas as folhas foram usadas.'
                : 'Fora de uso.'}
          </p>
        )}
      </div>
      {Boolean(erro) && <AvisoErro erro={erro} />}
      <div className="flex flex-wrap gap-2 pl-2">
        {talao.situacao === 'DISPONIVEL' && (
          <Botao onClick={aoEntregar}>
            <UserRoundPlus aria-hidden /> Entregar a um agente
          </Botao>
        )}
        {comAgente && (
          <>
            <Botao variante="secundario" onClick={aoEntregar}>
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
        {(talao.situacao === 'DISPONIVEL' || talao.situacao === 'INATIVO') && (
          <Botao
            variante="fantasma"
            onClick={() => void alternarAtivo()}
            disabled={ativo.isPending}
          >
            {talao.situacao === 'INATIVO' ? (
              <CircleCheck aria-hidden />
            ) : (
              <CircleSlash aria-hidden />
            )}
            {talao.situacao === 'INATIVO' ? 'Reativar' : 'Inativar'}
          </Botao>
        )}
      </div>
    </Cartao>
  )
}

function LinhaDoTempo({ talao }: { talao: Talao }) {
  const historico = useHistoricoTalao(talao.id)
  const itens = historico.data ?? []
  return (
    <Cartao aria-labelledby="titulo-linha" className="grid gap-3">
      <div>
        <TituloCartao id="titulo-linha" icone={ArrowLeftRight}>
          Por onde passou
        </TituloCartao>
        <DescricaoCartao className="mt-0.5">
          Cada entrega, transferência e devolução, da mais recente à primeira.
        </DescricaoCartao>
      </div>
      {historico.isError ? (
        <AvisoErro erro={historico.error} aoTentarDeNovo={() => void historico.refetch()} />
      ) : itens.length === 0 ? (
        <p className="text-corpo text-suave">
          {historico.isFetching ? 'Carregando…' : 'Ainda não foi entregue a ninguém.'}
        </p>
      ) : (
        <ol aria-label="Linha do tempo do talão" className="relative grid gap-0">
          {itens.map((item, indice) => (
            <ItemLinha key={item.id} item={item} ultimo={indice === itens.length - 1} />
          ))}
        </ol>
      )}
    </Cartao>
  )
}

function ItemLinha({ item, ultimo }: { item: Associacao; ultimo: boolean }) {
  const aberto = !item.fim
  return (
    <li className="relative flex gap-3 pb-5 last:pb-0">
      {!ultimo && (
        <span aria-hidden className="absolute top-5 left-[0.4375rem] h-full w-px bg-borda-forte" />
      )}
      <span
        aria-hidden
        className={cn(
          'relative mt-1.5 size-3.5 shrink-0 rounded-full border-2',
          aberto ? 'border-acao bg-acao' : 'border-borda-forte bg-superficie',
        )}
      />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 font-semibold text-texto-forte">
          <Link viewTransition to={`/agentes/${item.agente.id}`} className="hover:underline">
            {item.agente.nome}
          </Link>
          <span
            className={cn(
              'rounded-sm px-1.5 py-0.5 text-xs font-semibold',
              aberto ? 'bg-acao-suave text-acao' : 'bg-gelo text-suave',
            )}
          >
            {aberto
              ? 'Com o agente'
              : item.motivoFim
                ? ROTULO_MOTIVO_FIM[item.motivoFim]
                : 'Encerrado'}
          </span>
        </p>
        <p className="text-sm text-suave numeros">
          {formatarDataHora(item.inicio)}
          {item.fim && ` → ${formatarDataHora(item.fim)}`}
          {item.responsavel && ` · por ${item.responsavel}`}
        </p>
      </div>
    </li>
  )
}

function CartaoCadastro({ talao }: { talao: Talao }) {
  const confirmar = useConfirmar()
  const excluir = useExcluirTalao()
  const navegar = useNavigate()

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

  return (
    <Cartao className="grid gap-3">
      <TituloCartao icone={Pencil}>Cadastro</TituloCartao>
      <dl className="grid gap-2 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-suave">Cadastrado em</dt>
          <dd className="font-medium numeros">{formatarDataHora(talao.criadoEm)}</dd>
        </div>
        {talao.observacoes && (
          <div>
            <dt className="text-suave">Observações</dt>
            <dd className="font-medium break-words">{talao.observacoes}</dd>
          </div>
        )}
      </dl>
      <Botao comoFilho variante="secundario">
        <Link viewTransition to={`/taloes/${talao.id}/editar`}>
          <Pencil aria-hidden /> Editar
        </Link>
      </Botao>
      {talao.situacao === 'DISPONIVEL' && (
        <Botao variante="fantasma" onClick={() => void apagar()} disabled={excluir.isPending}>
          <Trash2 aria-hidden /> Excluir talão
        </Botao>
      )}
    </Cartao>
  )
}
