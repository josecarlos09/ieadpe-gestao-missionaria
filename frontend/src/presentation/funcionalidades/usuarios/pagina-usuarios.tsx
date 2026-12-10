import { CircleCheck, CircleSlash, Pencil, Plus, Users } from 'lucide-react'
import { useCallback, useMemo } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'

import type {
  CampoOrdenacaoUsuario,
  FiltrosUsuarios,
} from '@/application/portas/repositorio-usuarios'
import { PERFIS_USUARIO, STATUS_USUARIO } from '@/domain/entidades/enumeracoes'
import type { Usuario } from '@/domain/entidades/usuario'
import { type Paginacao, TAMANHO_PAGINA_PADRAO } from '@/domain/paginacao'
import { CabecalhoPagina } from '@/presentation/componentes/cabecalho-pagina'
import { PainelFiltros } from '@/presentation/componentes/filtros/painel-filtros'
import { AlternarModoLista } from '@/presentation/componentes/lista/modo-lista'
import { useModoLista } from '@/presentation/componentes/lista/use-modo-lista'
import { ROTULO_PERFIL, ROTULO_STATUS_USUARIO } from '@/presentation/componentes/rotulos-status'
import { SeloUsuario } from '@/presentation/componentes/selos-status'
import { type AcaoDaLinha, MenuAcoes } from '@/presentation/componentes/tabela/menu-acoes'
import { Paginador } from '@/presentation/componentes/tabela/paginador'
import { criarColunas } from '@/presentation/componentes/tabela/recursos-tabela'
import { TabelaDados } from '@/presentation/componentes/tabela/tabela-dados'
import { usePaginacao } from '@/presentation/componentes/tabela/use-paginacao'
import { AvisoErro } from '@/presentation/componentes/ui/aviso'
import { Botao } from '@/presentation/componentes/ui/botao'
import { EsqueletoCartoes } from '@/presentation/componentes/ui/esqueleto'
import { EstadoVazio, type EstadoVazioProps } from '@/presentation/componentes/ui/estado-vazio'
import { usePode, useSessao } from '@/presentation/contexto/sessao'
import { cn } from '@/presentation/lib/cn'
import {
  type DefinicaoFiltro,
  opcaoDoFiltro,
  textoDoFiltro,
  useFiltrosNaUrl,
  type ValoresFiltro,
} from '@/presentation/lib/filtros-url'
import { avisarErro } from '@/presentation/lib/erros'
import { useConfirmar } from '@/presentation/contexto/confirmacao'

import { useAlterarStatusUsuario, useListaUsuarios } from './consultas-usuarios'

const SEM_USUARIOS: Usuario[] = []
const PAGINACAO_INICIAL: Paginacao<CampoOrdenacaoUsuario> = {
  pagina: 0,
  tamanho: TAMANHO_PAGINA_PADRAO,
  ordenarPor: 'nome',
  direcao: 'asc',
}
/** Coluna da tabela → campo que a API ordena. */
const ORDENAVEIS = { nome: 'nome', login: 'login' } as const

/** Os filtros da lista, todos os que a API aceita (GET /usuarios). */
const FILTROS: DefinicaoFiltro[] = [
  {
    chave: 'nome',
    rotulo: 'Nome',
    tipo: 'texto',
    principal: true,
    placeholder: 'Buscar pelo nome',
  },
  { chave: 'login', rotulo: 'Login', tipo: 'texto' },
  {
    chave: 'perfil',
    rotulo: 'Perfil',
    tipo: 'opcoes',
    opcoes: PERFIS_USUARIO.map((valor) => ({ valor, rotulo: ROTULO_PERFIL[valor] })),
  },
  {
    chave: 'status',
    rotulo: 'Situação',
    tipo: 'opcoes',
    opcoes: STATUS_USUARIO.map((valor) => ({ valor, rotulo: ROTULO_STATUS_USUARIO[valor] })),
  },
]

function paraFiltros(valores: ValoresFiltro): FiltrosUsuarios {
  const filtros: FiltrosUsuarios = {
    nome: textoDoFiltro(valores.nome),
    login: textoDoFiltro(valores.login),
    perfil: opcaoDoFiltro(valores.perfil, PERFIS_USUARIO),
    status: opcaoDoFiltro(valores.status, STATUS_USUARIO),
  }
  return Object.fromEntries(
    Object.entries(filtros).filter(([, v]) => v !== undefined),
  ) as FiltrosUsuarios
}

/** Quem entra no sistema e com que perfil. Somente perfis administrativos veem esta tela. */
export function PaginaUsuarios() {
  const filtrosUrl = useFiltrosNaUrl(FILTROS)
  const filtros = useMemo(() => paraFiltros(filtrosUrl.valores), [filtrosUrl.valores])
  const { paginacao, irParaPagina, mudarTamanho, ordenar } = usePaginacao(
    PAGINACAO_INICIAL,
    filtros,
  )
  const consulta = useListaUsuarios(filtros, paginacao)
  const [modo, escolherModo] = useModoLista('usuarios')
  const meuId = useSessao()?.usuario.id
  const acoes = useAcoesUsuario(meuId)
  const colunas = useColunasUsuarios(meuId, acoes)
  const usuarios = consulta.data?.itens ?? SEM_USUARIOS
  const filtrando = Object.values(filtros).some((valor) => valor !== undefined)
  const podeCadastrar = usePode('usuarios:gerenciar')

  const limparFiltros = filtrosUrl.limpar

  const vazio: EstadoVazioProps = filtrando
    ? {
        motivo: 'filtro',
        titulo: 'Ninguém com esses filtros.',
        descricao: 'Confira o nome ou limpe a busca.',
        acao: { rotulo: 'Limpar a busca', aoClicar: limparFiltros },
      }
    : {
        icone: Users,
        titulo: 'Ninguém cadastrado ainda.',
        acao: podeCadastrar
          ? { rotulo: 'Cadastrar um acesso', icone: Plus, para: '/usuarios/novo' }
          : undefined,
      }

  return (
    <>
      <CabecalhoPagina
        titulo="Usuários"
        descricao="Quem entra no sistema e o que cada um pode fazer."
        acoes={
          <Botao comoFilho tamanho="grande" className="lg:h-10 lg:text-corpo">
            <Link viewTransition to="/usuarios/novo">
              <Plus aria-hidden /> Novo usuário
            </Link>
          </Botao>
        }
      />

      <PainelFiltros
        rotulo="Buscar usuários"
        definicoes={FILTROS}
        filtros={filtrosUrl}
        acessorio={<AlternarModoLista modo={modo} aoEscolher={escolherModo} />}
      />

      {consulta.isError ? (
        <AvisoErro
          erro={consulta.error}
          aoTentarDeNovo={() => void consulta.refetch()}
          tentando={consulta.isFetching}
        />
      ) : (
        <>
          <ListaUsuarios
            usuarios={usuarios}
            meuId={meuId}
            carregando={consulta.isFetching}
            vazio={vazio}
            acoes={acoes}
            soNoCelular={modo === 'tabela'}
          />
          {modo === 'tabela' && (
            <TabelaDados
              className="max-lg:hidden"
              colunas={colunas}
              dados={usuarios}
              idDaLinha={(usuario) => usuario.id}
              linkDaLinha={(usuario) => `/usuarios/${usuario.id}/editar`}
              ordenacao={{
                colunas: ORDENAVEIS,
                campo: paginacao.ordenarPor,
                direcao: paginacao.direcao,
                aoOrdenar: (campo) => ordenar(campo),
              }}
              carregando={consulta.isFetching}
              vazio={<EstadoVazio {...vazio} embutido />}
            />
          )}
          {consulta.data && (
            <Paginador
              pagina={consulta.data}
              aoMudarPagina={irParaPagina}
              aoMudarTamanho={mudarTamanho}
            />
          )}
        </>
      )}
    </>
  )
}

/**
 * O "⋯" de um usuário: inativar ou reativar o acesso, com confirmação. Nunca na própria conta (ninguém se tranca
 * fora; a API também recusa). Usuários não são excluídos: o histórico deles fica na auditoria.
 */
function useAcoesUsuario(meuId: string | undefined) {
  const alterarStatus = useAlterarStatusUsuario()
  const confirmar = useConfirmar()

  return useCallback(
    (usuario: Usuario): AcaoDaLinha[] => {
      if (usuario.id === meuId) return []
      const ativo = usuario.status === 'ATIVO'
      return [
        {
          rotulo: ativo ? 'Inativar acesso' : 'Reativar acesso',
          icone: ativo ? CircleSlash : CircleCheck,
          perigo: ativo,
          desabilitada: alterarStatus.isPending,
          aoEscolher: async () => {
            const ok = await confirmar({
              titulo: ativo
                ? `Inativar o acesso de “${usuario.nome}”?`
                : `Reativar o acesso de “${usuario.nome}”?`,
              mensagem: ativo
                ? 'A pessoa sai do sistema na hora e não consegue mais entrar. O histórico continua preservado.'
                : 'A pessoa volta a entrar com a senha que já tinha.',
              acao: ativo ? 'Inativar' : 'Reativar',
              perigo: ativo,
            })
            if (!ok) return
            alterarStatus.mutate(
              { id: usuario.id, status: ativo ? 'INATIVO' : 'ATIVO' },
              {
                onSuccess: () => toast.success(ativo ? 'Acesso inativado.' : 'Acesso reativado.'),
                onError: avisarErro,
              },
            )
          },
        },
      ]
    },
    [meuId, alterarStatus, confirmar],
  )
}

function MarcaVoce() {
  return (
    <span className="ml-1.5 rounded-sm bg-acao-suave px-1.5 py-0.5 align-middle text-xs font-semibold text-acao">
      Você
    </span>
  )
}

/** Celular: um cartão por usuário, com Editar à vista; inativar ou reativar no "⋯". */
function ListaUsuarios({
  usuarios,
  meuId,
  carregando,
  vazio,
  acoes,
  soNoCelular,
}: {
  usuarios: Usuario[]
  meuId: string | undefined
  carregando: boolean
  vazio: EstadoVazioProps
  acoes: (usuario: Usuario) => AcaoDaLinha[]
  /** No computador a tabela está à vista: os cartões ficam só para o celular. */
  soNoCelular: boolean
}) {
  const visibilidade = soNoCelular ? 'lg:hidden' : undefined
  if (usuarios.length === 0) {
    if (carregando) return <EsqueletoCartoes className={visibilidade} />
    return <EstadoVazio {...vazio} className={visibilidade} />
  }
  return (
    <ul
      className={cn(
        'animar-aparecer transition-opacity overflow-hidden rounded-xl border border-borda bg-superficie shadow-cartao divide-y divide-borda',
        carregando && 'opacity-55',
        visibilidade,
      )}
      aria-busy={carregando}
    >
      {usuarios.map((usuario) => {
        const euMesmo = usuario.id === meuId
        const doCartao = acoes(usuario)
        return (
          <li
            key={usuario.id}
            className="px-4 py-3.5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-corpo leading-snug font-semibold break-words text-texto-forte">
                  {usuario.nome}
                  {euMesmo && <MarcaVoce />}
                </p>
                <p className="mt-0.5 text-sm text-suave">
                  {usuario.login} · {ROTULO_PERFIL[usuario.perfil]}
                </p>
              </div>
              <SeloUsuario status={usuario.status} />
            </div>
            <div className="mt-3.5 flex gap-2">
              <Botao comoFilho variante="secundario" className="flex-1">
                <Link viewTransition to={`/usuarios/${usuario.id}/editar`}>
                  <Pencil aria-hidden /> Editar
                  <span className="sr-only"> {usuario.nome}</span>
                </Link>
              </Botao>
              {doCartao.length > 0 && <MenuAcoes nome={usuario.nome} acoes={doCartao} />}
            </div>
          </li>
        )
      })}
    </ul>
  )
}

const colunasUsuario = criarColunas<Usuario>()

function useColunasUsuarios(meuId: string | undefined, acoes: (usuario: Usuario) => AcaoDaLinha[]) {
  return useMemo(
    () =>
      colunasUsuario.columns([
        colunasUsuario.accessor('nome', {
          header: 'Nome',
          cell: ({ row, getValue }) => (
            <>
              <Link
                viewTransition
                to={`/usuarios/${row.original.id}/editar`}
                className="text-corpo font-semibold text-texto-forte hover:underline"
              >
                {getValue()}
              </Link>
              {row.original.id === meuId && <MarcaVoce />}
            </>
          ),
        }),
        colunasUsuario.accessor('perfil', {
          header: 'Perfil',
          cell: ({ getValue }) => ROTULO_PERFIL[getValue()],
        }),
        colunasUsuario.accessor('login', {
          header: 'Login',
          cell: ({ getValue }) => <span className="text-suave">{getValue()}</span>,
        }),
        colunasUsuario.accessor('status', {
          header: 'Situação',
          cell: ({ getValue }) => <SeloUsuario status={getValue()} />,
        }),
        colunasUsuario.display({
          id: 'acoes',
          header: () => <span className="sr-only">Ações</span>,
          cell: ({ row }) => {
            const doMenu = acoes(row.original)
            return (
              <div className="flex items-center justify-end gap-1">
                <Botao comoFilho variante="fantasma" tamanho="pequeno">
                  <Link viewTransition to={`/usuarios/${row.original.id}/editar`}>
                    <Pencil aria-hidden /> Editar
                    <span className="sr-only"> {row.original.nome}</span>
                  </Link>
                </Botao>
                {doMenu.length > 0 ? (
                  <MenuAcoes nome={row.original.nome} acoes={doMenu} />
                ) : (
                  // A própria conta não tem "⋯": guarda o lugar para os botões alinharem.
                  <span className="size-9" aria-hidden />
                )}
              </div>
            )
          },
        }),
      ]),
    [meuId, acoes],
  )
}
