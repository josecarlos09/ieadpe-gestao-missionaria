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
import { type FormEvent, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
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
import { Iniciais } from '@/presentation/componentes/ui/iniciais'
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
  return (
    <Cartao aria-labelledby="titulo-taloes" className="grid gap-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <TituloCartao id="titulo-taloes" icone={BookOpen}>
            Talões em mãos
          </TituloCartao>
          <DescricaoCartao className="mt-0.5">
            Talões que estão com o agente agora. A prestação de contas é feita ao fim do mês ou do
            talão.
          </DescricaoCartao>
          <Link
            viewTransition
            to={`/contribuicoes?agenteId=${agente.id}`}
            className="mt-1 inline-block text-sm font-semibold text-tinta underline"
          >
            Ver prestações de contas
          </Link>
        </div>
      </div>
      {taloes.isError ? (
        <AvisoErro erro={taloes.error} aoTentarDeNovo={() => void taloes.refetch()} />
      ) : itens.length === 0 ? (
        <EstadoVazio
          embutido
          icone={BookOpen}
          titulo={taloes.isFetching ? 'Carregando…' : 'Nenhum talão com o agente.'}
          acao={
            agente.situacao === 'ATIVO' && !taloes.isFetching
              ? { rotulo: 'Entregar talão', icone: Plus, aoClicar: aoEntregar }
              : undefined
          }
        />
      ) : (
        <ul aria-label="Talões com o agente" className="grid gap-2 sm:grid-cols-2">
          {itens.map((talao) => (
            <li key={talao.id}>
              <Link
                viewTransition
                to={`/taloes/${talao.id}`}
                className="flex items-center justify-between gap-3 rounded-lg border border-borda bg-superficie px-4 py-3 transition-colors hover:border-borda-forte hover:bg-gelo"
              >
                <span>
                  <span className="block text-xs font-semibold tracking-wide text-suave uppercase">
                    Talão
                  </span>
                  <span className="block text-lg font-semibold text-texto-forte numeros">
                    {talao.numero}
                  </span>
                </span>
                <span className="text-right">
                  <span className="block font-semibold text-tinta numeros">
                    {formatarMoeda(talao.valorFace)}
                  </span>
                  <SeloTalao situacao={talao.situacao} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Cartao>
  )
}

function CartaoDados({ agente }: { agente: Agente }) {
  return (
    <Cartao className="grid gap-4">
      <div className="flex items-center gap-3">
        <Iniciais nome={agente.nome} apagado={agente.situacao === 'INATIVO'} />
        <div className="min-w-0">
          <p className="font-semibold break-words text-texto-forte">{agente.nome}</p>
          <SeloAgente situacao={agente.situacao} />
        </div>
      </div>
      <dl className="grid gap-3 text-sm">
        <Dado icone={MapPinned} rotulo="Congregação / Área">
          {agente.congregacao.nome} · {agente.area.nome}
        </Dado>
        <Dado icone={Phone} rotulo="Telefone">
          {ouTraco(formatarTelefone(agente.telefone))}
        </Dado>
        <Dado icone={Mail} rotulo="E-mail">
          {ouTraco(agente.email)}
        </Dado>
        <Dado rotulo="CPF">{ouTraco(formatarCpf(agente.cpf))}</Dado>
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

  return (
    <Cartao className="grid gap-3">
      <TituloCartao icone={KeyRound}>Acesso ao sistema</TituloCartao>
      {agente.usuarioLogin ? (
        <DescricaoCartao>
          Entra com o login <strong className="text-texto-forte">{agente.usuarioLogin}</strong> e vê
          só os próprios talões e contribuições. Senha esquecida? Redefina em Usuários.
        </DescricaoCartao>
      ) : (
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
