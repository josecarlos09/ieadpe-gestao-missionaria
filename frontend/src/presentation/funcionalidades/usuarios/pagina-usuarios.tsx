import { ChevronRight, CircleCheck, CircleSlash, Pencil, Plus, Users } from 'lucide-react'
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
import { PainelFiltros } from '@/presentation/componentes/filtros/painel-filtros'
import { AlternarModoLista } from '@/presentation/componentes/lista/modo-lista'
import {
  CabecalhoLista,
  SecaoConsulta,
  SecaoListagem,
} from '@/presentation/componentes/lista/secoes-lista'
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
import { useConfirmar } from '@/presentation/contexto/confirmacao'
import { avisarErro } from '@/presentation/lib/erros'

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

/**
 * Quem entra no sistema e com que perfil, no mesmo padrão de Agentes e Talões: título com "Novo usuário", a consulta
 * numa seção própria e a listagem (Lista ou Tabela) em outra. Somente perfis administrativos veem esta tela.
 */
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
  const filtrando = Object.keys(filtros).length > 0
  const podeCadastrar = usePode('usuarios:gerenciar')

  const vazio: EstadoVazioProps = filtrando
    ? {
        motivo: 'filtro',
        titulo: 'Nenhum usuário encontrado.',
        descricao: 'Confira o nome ou o login, ou tire algum filtro.',
        acao: { rotulo: 'Limpar filtros', aoClicar: filtrosUrl.limpar },
      }
    : {
        icone: Users,
        titulo: 'Nenhum usuário cadastrado ainda.',
        acao: podeCadastrar
          ? { rotulo: 'Cadastrar um acesso', icone: Plus, para: '/usuarios/novo' }
          : undefined,
      }

  return (
    <>
      <CabecalhoLista
        titulo="Usuários"
        acao={
          podeCadastrar && (
            <Botao comoFilho className="px-4 max-md:h-11 md:h-10">
              <Link viewTransition to="/usuarios/novo">
                <Plus aria-hidden /> Novo usuário
              </Link>
            </Botao>
          )
        }
      />

      <SecaoConsulta titulo="Consultar usuários">
        <PainelFiltros
          buscando={consulta.isFetching}
          rotulo="Buscar usuários"
          definicoes={FILTROS}
          filtros={filtrosUrl}
          comBotoes
          aoPesquisar={() => void consulta.refetch()}
          // Nome mais largo, Login em seguida, Perfil e Situação mais estreitos e os botões no fim, numa linha só
          // no computador; no notebook, 3 em cima e 2 embaixo.
          grade="lg:grid-cols-3 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,0.9fr)_auto]"
        />
      </SecaoConsulta>

      <SecaoListagem
        titulo={filtrando ? 'Resultado da consulta' : 'Usuários cadastrados'}
        total={consulta.data?.totalItens}
        acessorio={<AlternarModoLista modo={modo} aoEscolher={escolherModo} className="lg:mt-0" />}
        rodape={
          !consulta.isError &&
          consulta.data &&
          consulta.data.totalItens > 0 && (
            <Paginador
              pagina={consulta.data}
              aoMudarPagina={irParaPagina}
              aoMudarTamanho={mudarTamanho}
            />
          )
        }
      >
        {consulta.isError ? (
          <div className="px-4 pb-4 lg:px-5 lg:pb-5">
            <AvisoErro
              erro={consulta.error}
              aoTentarDeNovo={() => void consulta.refetch()}
              tentando={consulta.isFetching}
            />
          </div>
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
                leve
                className="rounded-none border-0 shadow-none max-lg:hidden"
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
          </>
        )}
      </SecaoListagem>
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

const GRADE_LISTA =
  'lg:grid lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_7rem_6.5rem] lg:items-center lg:gap-5'

/**
 * Modo Lista (e o celular, sempre): uma linha por usuário, sem divisórias — o espaço e o realce ao passar o mouse
 * separam os registros. No computador, colunas alinhadas: nome, login, perfil, situação e as ações; no celular, o
 * nome e a situação em cima, login e perfil embaixo. A linha inteira abre a edição; Editar e o "⋯" ficam por cima.
 */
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
  /** No computador a tabela está à vista: a lista fica só para o celular. */
  soNoCelular: boolean
}) {
  const visibilidade = soNoCelular ? 'lg:hidden' : undefined
  if (usuarios.length === 0) {
    if (carregando) return <EsqueletoCartoes className={cn('p-4', visibilidade)} />
    return <EstadoVazio {...vazio} embutido className={cn('py-12', visibilidade)} />
  }
  return (
    <div className={visibilidade}>
      <div
        aria-hidden
        className={cn(
          'hidden bg-chao px-5 py-2.5 text-xs font-medium tracking-wide text-suave',
          GRADE_LISTA,
        )}
      >
        <span>Nome</span>
        <span>Login</span>
        <span>Perfil</span>
        <span>Situação</span>
        <span />
      </div>
      <ul
        aria-label="Lista de usuários"
        aria-busy={carregando}
        className={cn('animar-aparecer transition-opacity', carregando && 'opacity-55')}
      >
        {usuarios.map((usuario) => {
          const euMesmo = usuario.id === meuId
          const doMenu = acoes(usuario)
          const inativo = usuario.status !== 'ATIVO'
          return (
            <li
              key={usuario.id}
              className="group relative transition-colors duration-150 hover:bg-gelo/80"
            >
              <div
                className={cn(
                  'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3.5 lg:px-5',
                  GRADE_LISTA,
                )}
              >
                <p className="min-w-0 max-lg:col-start-1 max-lg:row-start-1">
                  <Link
                    viewTransition
                    to={`/usuarios/${usuario.id}/editar`}
                    className={cn(
                      'leading-snug font-semibold break-words outline-none after:absolute after:inset-0 after:content-[""] focus-visible:after:ring-2 focus-visible:after:ring-acao/40 focus-visible:after:ring-inset',
                      inativo ? 'text-suave' : 'text-texto-forte',
                    )}
                  >
                    {usuario.nome}
                  </Link>
                  {euMesmo && <MarcaVoce />}
                </p>
                <span className="min-w-0 text-sm break-words text-suave max-lg:col-start-1 max-lg:row-start-2">
                  <span className="sr-only">Login: </span>
                  {usuario.login}
                  <span className="lg:hidden"> · {ROTULO_PERFIL[usuario.perfil]}</span>
                </span>
                <span className="text-sm text-texto max-lg:hidden">
                  {ROTULO_PERFIL[usuario.perfil]}
                </span>
                <span className="max-lg:col-start-2 max-lg:row-start-1 max-lg:justify-self-end">
                  <SeloUsuario status={usuario.status} />
                </span>
                <div className="relative z-10 flex items-center justify-end gap-1 max-lg:col-start-2 max-lg:row-start-2">
                  <Botao comoFilho variante="fantasma" tamanho="pequeno">
                    <Link viewTransition to={`/usuarios/${usuario.id}/editar`}>
                      <Pencil aria-hidden /> Editar
                      <span className="sr-only"> {usuario.nome}</span>
                    </Link>
                  </Botao>
                  {doMenu.length > 0 ? (
                    <MenuAcoes nome={usuario.nome} acoes={doMenu} />
                  ) : (
                    // A própria conta não tem "⋯": guarda o lugar para os botões alinharem.
                    <span className="size-9" aria-hidden />
                  )}
                </div>
              </div>
              <ChevronRight
                aria-hidden
                className="pointer-events-none absolute top-1/2 right-1 size-3.5 -translate-y-1/2 text-acao opacity-0 transition-opacity group-hover:opacity-100 max-lg:hidden"
              />
            </li>
          )
        })}
      </ul>
    </div>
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
                className="font-semibold text-texto-forte hover:underline"
              >
                {getValue()}
              </Link>
              {row.original.id === meuId && <MarcaVoce />}
            </>
          ),
        }),
        colunasUsuario.accessor('login', {
          header: 'Login',
          cell: ({ getValue }) => <span className="text-suave">{getValue()}</span>,
        }),
        colunasUsuario.accessor('perfil', {
          header: 'Perfil',
          cell: ({ getValue }) => ROTULO_PERFIL[getValue()],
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
