import {
  BookOpen,
  CircleCheck,
  CircleSlash,
  KeyRound,
  Mail,
  MapPinned,
  Pencil,
  Phone,
  Plus,
  Trash2,
} from 'lucide-react'
import { type FormEvent, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'

import type { Agente } from '@/domain/entidades/gestao'
import { CabecalhoPagina } from '@/presentation/componentes/cabecalho-pagina'
import { SeloAgente, SeloTalao } from '@/presentation/componentes/selos-status'
import { AvisoErro } from '@/presentation/componentes/ui/aviso'
import { Botao } from '@/presentation/componentes/ui/botao'
import { CampoTexto, GrupoCampo } from '@/presentation/componentes/ui/campos'
import { Cartao, DescricaoCartao, TituloCartao } from '@/presentation/componentes/ui/cartao'
import { EsqueletoFormulario } from '@/presentation/componentes/ui/esqueleto'
import { EstadoVazio } from '@/presentation/componentes/ui/estado-vazio'
import { Folha } from '@/presentation/componentes/ui/folha'
import { useConfirmar } from '@/presentation/contexto/confirmacao'
import { avisarErro } from '@/presentation/lib/erros'
import { formatarData, formatarMoeda, ouTraco } from '@/presentation/lib/formatadores'
import { formatarCpf, formatarTelefone } from '@/presentation/lib/mascaras'

import {
  useAgente,
  useCriarAcessoAgente,
  useExcluirAgente,
  useTaloesComAgente,
  useSituacaoAgente,
} from '../gestao/consultas-gestao'
import { FolhaEntregarTalaoAoAgente } from '../gestao/folhas-entrega'
import { CampoSenha } from '../usuarios/campo-senha'
import { type AcessoCriado, FolhaAcessoCriado } from '../usuarios/folha-acesso-criado'

/** A ficha do agente: quem é, onde atua, os talões que estão com ele e as ações sobre o cadastro. */
export function PaginaDetalheAgente() {
  const { id } = useParams()
  const agente = useAgente(id)

  if (agente.isError)
    return (
      <AvisoErro
        erro={agente.error}
        aoTentarDeNovo={() => void agente.refetch()}
        tentando={agente.isFetching}
      />
    )
  if (!agente.data) return <EsqueletoFormulario campos={4} />
  return <Ficha agente={agente.data} />
}

function Ficha({ agente }: { agente: Agente }) {
  const [entregando, setEntregando] = useState(false)
  const ativo = agente.situacao === 'ATIVO'
  return (
    <>
      <CabecalhoPagina
        titulo={agente.nome}
        tituloVisivelNoCelular
        descricao={`${agente.congregacao.nome} · ${agente.area.nome}`}
        acoes={
          <>
            <Botao comoFilho variante="contorno">
              <Link viewTransition to={`/agentes/${agente.id}/editar`}>
                <Pencil aria-hidden /> Editar
              </Link>
            </Botao>
            {ativo && (
              <Botao onClick={() => setEntregando(true)}>
                <Plus aria-hidden /> Entregar talão
              </Botao>
            )}
          </>
        }
      />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className="grid gap-4">
          <TaloesDoAgente agente={agente} aoEntregar={() => setEntregando(true)} />
        </div>
        <div className="grid gap-4">
          <CartaoDados agente={agente} />
          <CartaoAcesso agente={agente} />
          <CartaoSituacao agente={agente} />
        </div>
      </div>
      <FolhaEntregarTalaoAoAgente
        agente={agente}
        aberta={entregando}
        aoFechar={() => setEntregando(false)}
      />
    </>
  )
}

function TaloesDoAgente({ agente, aoEntregar }: { agente: Agente; aoEntregar: () => void }) {
  const taloes = useTaloesComAgente(agente.id)
  const itens = taloes.data ?? []
  const secao = useRef<HTMLElement>(null)
  const { hash } = useLocation()

  // Vindo do número de talões na lista (#taloes-vinculados): rola até aqui quando os talões chegam.
  useEffect(() => {
    if (hash === '#taloes-vinculados' && taloes.data)
      secao.current?.scrollIntoView({ block: 'start' })
  }, [hash, taloes.data])

  return (
    <Cartao
      ref={secao}
      id="taloes-vinculados"
      aria-labelledby="titulo-taloes"
      className="grid scroll-mt-4 gap-3 overflow-hidden p-0 lg:p-0"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 px-4 pt-4 sm:px-5 sm:pt-5">
        <div>
          <TituloCartao id="titulo-taloes" icone={BookOpen}>
            Talões vinculados
            {taloes.data && (
              <span className="ml-2 rounded-full bg-acao-suave px-2 py-0.5 text-xs font-semibold text-acao numeros">
                {itens.length}
              </span>
            )}
          </TituloCartao>
          <DescricaoCartao className="mt-0.5">
            Todos os talões que estão com o agente agora. A prestação de contas é feita ao fim do
            mês ou do talão.
          </DescricaoCartao>
        </div>
        <Link
          viewTransition
          to={`/contribuicoes?agenteId=${agente.id}`}
          className="text-sm font-semibold text-tinta underline-offset-2 hover:underline"
        >
          Ver prestações de contas
        </Link>
      </div>
      {taloes.isError ? (
        <div className="px-4 pb-4 sm:px-5 sm:pb-5">
          <AvisoErro erro={taloes.error} aoTentarDeNovo={() => void taloes.refetch()} />
        </div>
      ) : itens.length === 0 ? (
        <EstadoVazio
          embutido
          icone={BookOpen}
          titulo={taloes.isFetching ? 'Carregando talões…' : 'Nenhum talão com o agente.'}
          descricao={
            taloes.isFetching
              ? undefined
              : 'Os talões entregues a ele aparecem aqui, quantos forem.'
          }
          acao={
            agente.situacao === 'ATIVO' && !taloes.isFetching
              ? { rotulo: 'Entregar talão', icone: Plus, aoClicar: aoEntregar }
              : undefined
          }
        />
      ) : (
        <div>
          <div
            aria-hidden
            className="hidden grid-cols-[minmax(0,1fr)_7rem_8.5rem_7.5rem] gap-4 border-y border-borda bg-chao/60 px-5 py-2 text-xs font-medium text-suave sm:grid"
          >
            <span>Talão</span>
            <span className="text-right">Valor</span>
            <span>Situação</span>
            <span>Entregue em</span>
          </div>
          <ul
            aria-label="Talões vinculados"
            className="divide-y divide-borda max-sm:border-t max-sm:border-borda"
          >
            {itens.map((talao) => (
              <li key={talao.id}>
                <Link
                  viewTransition
                  to={`/taloes/${talao.id}`}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3 transition-colors hover:bg-gelo/70 focus-visible:bg-gelo focus-visible:outline-none sm:grid-cols-[minmax(0,1fr)_7rem_8.5rem_7.5rem] sm:px-5"
                >
                  <span className="font-semibold text-texto-forte numeros">
                    <span className="sr-only">Talão </span>
                    {talao.numero}
                  </span>
                  <span className="text-right font-semibold text-tinta numeros">
                    {formatarMoeda(talao.valorFace)}
                  </span>
                  <span>
                    <SeloTalao situacao={talao.situacao} />
                  </span>
                  <span className="text-right text-sm text-suave numeros sm:text-left">
                    {talao.entregueEm ? (
                      <>
                        <span className="sm:sr-only">Entregue em </span>
                        {formatarData(talao.entregueEm)}
                      </>
                    ) : (
                      '—'
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Cartao>
  )
}

function CartaoDados({ agente }: { agente: Agente }) {
  return (
    <Cartao className="grid gap-4">
      <div className="flex items-start justify-between gap-3">
        <TituloCartao>Dados do agente</TituloCartao>
        <SeloAgente situacao={agente.situacao} />
      </div>
      <dl className="grid gap-3 text-sm">
        <Dado icone={MapPinned} rotulo="Congregação / Área">
          {agente.congregacao.nome} · {agente.area.nome}
        </Dado>
        <Dado icone={Phone} rotulo="Telefone">
          <span data-sensivel>{ouTraco(formatarTelefone(agente.telefone))}</span>
        </Dado>
        <Dado icone={Mail} rotulo="E-mail">
          <span data-sensivel>{ouTraco(agente.email)}</span>
        </Dado>
        <Dado rotulo="CPF">
          <span data-sensivel>{ouTraco(formatarCpf(agente.cpf))}</span>
        </Dado>
        <Dado rotulo="Cadastrado em">{formatarData(agente.dataCadastro)}</Dado>
        {agente.observacoes && <Dado rotulo="Observações">{agente.observacoes}</Dado>}
      </dl>
    </Cartao>
  )
}

function Dado({
  rotulo,
  icone: Icone,
  children,
}: {
  rotulo: string
  icone?: typeof Phone
  children: React.ReactNode
}) {
  return (
    <div className="flex gap-2.5">
      {Icone ? (
        <Icone aria-hidden className="mt-0.5 size-4 shrink-0 text-aco" />
      ) : (
        <span className="w-4 shrink-0" />
      )}
      <div className="min-w-0">
        <dt className="text-xs text-suave">{rotulo}</dt>
        <dd className="font-medium break-words text-texto-forte">{children}</dd>
      </div>
    </div>
  )
}

function CartaoAcesso({ agente }: { agente: Agente }) {
  const [aberta, setAberta] = useState(false)
  const [login, setLogin] = useState('')
  const [senha, setSenha] = useState('')
  const [criado, setCriado] = useState<AcessoCriado>()
  const criar = useCriarAcessoAgente()

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    criar.mutate(
      { id: agente.id, acesso: { login, senha } },
      {
        onSuccess: () => {
          setAberta(false)
          setCriado({ login: login.trim(), senha })
          setSenha('')
        },
      },
    )
  }

  // Quem já tem acesso não ganha cartão nenhum (o login e a senha se cuidam em Usuários). O cartão só
  // aparece para criar o acesso, e continua montado até fechar o aviso com a senha recém-criada.
  if (agente.usuarioLogin && !criado) return null

  return (
    <Cartao className="grid gap-3">
      <TituloCartao icone={KeyRound}>Acesso ao sistema</TituloCartao>
      {agente.usuarioLogin ? null : (
        <>
          <DescricaoCartao>
            Sem acesso. Com ele, o agente acompanha os próprios talões pelo celular.
          </DescricaoCartao>
          <Botao
            variante="secundario"
            onClick={() => setAberta(true)}
            disabled={agente.situacao !== 'ATIVO'}
          >
            Criar acesso
          </Botao>
        </>
      )}
      <Folha
        aberta={aberta}
        aoFechar={() => setAberta(false)}
        titulo="Criar acesso do agente"
        sujo={Boolean(login)}
      >
        <form onSubmit={enviar} noValidate className="grid gap-4">
          <GrupoCampo rotulo="Login" obrigatorio dica="Ex.: maria.dores">
            {(a11y) => (
              <CampoTexto
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                value={login}
                onChange={(e) => setLogin(e.target.value)}
                {...a11y}
              />
            )}
          </GrupoCampo>
          <GrupoCampo rotulo="Senha inicial" obrigatorio>
            {(a11y) => (
              <CampoSenha
                valor={senha}
                aoGerar={setSenha}
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                {...a11y}
              />
            )}
          </GrupoCampo>
          {criar.isError && <AvisoErro erro={criar.error} />}
          <Botao
            type="submit"
            disabled={criar.isPending || !login.trim() || !senha}
            aria-busy={criar.isPending}
          >
            Criar acesso
          </Botao>
        </form>
      </Folha>
      {criado && <FolhaAcessoCriado acesso={criado} aoFechar={() => setCriado(undefined)} />}
    </Cartao>
  )
}

function CartaoSituacao({ agente }: { agente: Agente }) {
  const confirmar = useConfirmar()
  const situacao = useSituacaoAgente()
  const excluir = useExcluirAgente()
  const navegar = useNavigate()
  const ativo = agente.situacao === 'ATIVO'

  async function mudar() {
    const ok = await confirmar(
      ativo
        ? {
            titulo: `Inativar ${agente.nome}?`,
            mensagem:
              'O agente deixa de receber talões e, se tiver acesso, não entra mais no sistema. O histórico continua.',
            acao: 'Inativar',
            perigo: true,
          }
        : {
            titulo: `Reativar ${agente.nome}?`,
            mensagem: 'Ele volta a poder receber talões.',
            acao: 'Reativar',
          },
    )
    if (!ok) return
    situacao.mutate(
      { id: agente.id, situacao: ativo ? 'INATIVO' : 'ATIVO' },
      { onSuccess: () => toast.success(ativo ? 'Agente inativado.' : 'Agente reativado.') },
    )
  }

  async function apagar() {
    const ok = await confirmar({
      titulo: `Excluir o cadastro de ${agente.nome}?`,
      mensagem:
        'Só é possível para quem nunca recebeu talão. O cadastro some de vez; se houver acesso, ele é inativado.',
      acao: 'Excluir',
      perigo: true,
    })
    if (!ok) return
    excluir.mutate(agente.id, {
      onSuccess: () => {
        toast.success('Cadastro excluído.')
        navegar('/agentes')
      },
      onError: avisarErro,
    })
  }

  return (
    <Cartao className="grid gap-3">
      <TituloCartao icone={ativo ? CircleCheck : CircleSlash}>Situação</TituloCartao>
      {situacao.isError && <AvisoErro erro={situacao.error} />}
      <Botao
        variante={ativo ? 'perigo-contorno' : 'secundario'}
        onClick={() => void mudar()}
        disabled={situacao.isPending}
      >
        {ativo ? 'Inativar agente' : 'Reativar agente'}
      </Botao>
      <Botao variante="fantasma" onClick={() => void apagar()} disabled={excluir.isPending}>
        <Trash2 aria-hidden /> Excluir cadastro
      </Botao>
    </Cartao>
  )
}
