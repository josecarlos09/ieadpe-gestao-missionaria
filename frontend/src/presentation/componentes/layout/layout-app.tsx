import { useIsFetching, useIsMutating, useQueryClient } from '@tanstack/react-query'
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  KeyRound,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react'
import { useRef, useState } from 'react'
import {
  generatePath,
  Link,
  NavLink,
  Outlet,
  ScrollRestoration,
  useLocation,
  useMatches,
  useNavigate,
  useNavigation,
} from 'react-router'

import type { UsuarioLogado } from '@/domain/entidades/usuario'
import { podeExecutar } from '@/domain/permissoes'
import { useCasosDeUso } from '@/presentation/contexto/casos-de-uso'
import { useSessao } from '@/presentation/contexto/sessao'
import { cn } from '@/presentation/lib/cn'
import { apagarRascunhosDoUsuario } from '@/presentation/lib/rascunho'

import { ProvedorConfirmacao } from '../provedor-confirmacao'
import { ROTULO_PERFIL } from '../rotulos-status'
import { Folha } from '../ui/folha'
import { MenuSuspenso } from '../ui/menu-suspenso'
import { AvisoConexao } from './aviso-conexao'
import { useFocoNaTrocaDeTela } from './foco-de-tela'
import { BARRA_INFERIOR, type GrupoMenu, ITENS_MENU, type ItemMenu } from './itens-menu'
import { MarcaMissoes, NOME_MARCA } from './marca'
import { ProvedorTrilha, Trilha } from './trilha'

const GRUPOS: readonly GrupoMenu[] = ['Departamento', 'Administração']

export interface DadosRota {
  titulo?: string
  /**
   * Telas de detalhe e formulário: para onde o "Voltar" leva se não houver de onde voltar.
   * Aceita os parâmetros da rota (ex.: "/fichas/:id" volta para a ficha que se edita).
   */
  voltar?: string
  /** Formulário: a barra inferior some (é hora de preencher, não de navegar). */
  tarefa?: boolean
}

/**
 * Casca do app.
 * Celular (até 767px): cabeçalho branco com o título da tela + barra inferior fixa.
 * Tablet e computador (md+): barra lateral clara com borda fina (recolhida no tablet; no
 * computador, aberta ou recolhida, como a pessoa preferir) e um cabeçalho de 56px com a trilha,
 * a busca, os alertas e o menu de quem está usando.
 */
export function LayoutApp() {
  const sessao = useSessao()
  if (!sessao) return null
  return <Casca usuario={sessao.usuario} />
}

function Casca({ usuario }: { usuario: UsuarioLogado }) {
  const { sair } = useCasosDeUso().autenticacao
  const clienteConsultas = useQueryClient()
  const navegar = useNavigate()
  const { pathname } = useLocation()
  const { titulo, voltar, tarefa } = useDadosDaRota()
  const [menuAberto, setMenuAberto] = useState(false)
  const [recolhida, alternarBarra] = useBarraRecolhida()
  const itens = ITENS_MENU.filter((item) => !item.acao || podeExecutar(usuario.perfil, item.acao))
  const conteudo = useRef<HTMLElement>(null)
  useFocoNaTrocaDeTela(pathname, conteudo)

  function encerrarSessao() {
    setMenuAberto(false)
    // Rascunhos têm dados pessoais digitados: saem junto com a sessão.
    apagarRascunhosDoUsuario(usuario.id)
    void sair.executar()
    clienteConsultas.clear()
    navegar('/login', { replace: true })
  }

  return (
    <ProvedorConfirmacao>
      <ProvedorTrilha>
        <div
          className={cn(
            'min-h-dvh md:flex',
            // Quanto a barra inferior do celular ocupa; os botões fixos dos formulários sobem
            // esse tanto. Do tablet em diante não há barra inferior.
            tarefa
              ? '[--folga-inferior:env(safe-area-inset-bottom)]'
              : '[--folga-inferior:calc(4.75rem_+_env(safe-area-inset-bottom))]',
            'md:[--folga-inferior:env(safe-area-inset-bottom)]',
          )}
        >
          {/* Primeiro do Tab: quem usa teclado pula o menu e vai direto ao conteúdo. */}
          <a
            href="#conteudo"
            onClick={(evento) => {
              evento.preventDefault()
              conteudo.current?.focus()
            }}
            className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-60 focus:rounded-md focus:bg-superficie focus:px-4 focus:py-3 focus:text-corpo focus:font-semibold focus:text-tinta focus:shadow-folha"
          >
            Pular para o conteúdo
          </a>
          <BarraLateral
            itens={itens}
            usuario={usuario}
            recolhida={recolhida}
            aoAlternar={alternarBarra}
          />

          <div className="flex min-w-0 flex-1 flex-col">
            <header
              className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-borda bg-superficie px-4 text-texto-forte md:hidden"
              style={{ viewTransitionName: 'cabecalho' }}
            >
              {voltar ? (
                <BotaoVoltar para={voltar} naCasca />
              ) : (
                <MarcaMissoes tamanho="pequena" className="h-9" />
              )}
              <p className="truncate text-base font-semibold">{titulo ?? NOME_MARCA}</p>
              <BarraProgresso />
            </header>

            <header className="sticky top-0 z-20 hidden h-14 items-center gap-2 border-b border-borda bg-superficie px-5 md:flex lg:gap-3 lg:px-8">
              <div className="min-w-0 flex-1">
                <Trilha titulo={titulo ?? NOME_MARCA} voltar={voltar} caminho={pathname} />
              </div>
              <MenuUsuario usuario={usuario} aoSair={encerrarSessao} />
              <BarraProgresso />
            </header>

            {/* Logo abaixo do cabeçalho e presa a ele ao rolar: não cobre os botões de baixo. */}
            <AvisoConexao className="sticky top-14 z-10" />

            <main
              id="conteudo"
              ref={conteudo}
              tabIndex={-1}
              className="min-w-0 flex-1 px-4 pt-5 pb-[calc(var(--folga-inferior)+2.25rem)] md:px-6 md:pt-6 md:pb-10 lg:px-8"
            >
              <div className="mx-auto max-w-[96rem]">
                <Outlet />
              </div>
            </main>
          </div>
          {/* Tela nova começa do topo; voltar devolve a pessoa ao ponto onde estava. */}
          <ScrollRestoration />

          {!tarefa && (
            <BarraInferior
              itens={BARRA_INFERIOR[usuario.perfil].flatMap((caminho) =>
                itens.filter((item) => item.caminho === caminho),
              )}
              aoAbrirMenu={() => setMenuAberto(true)}
              menuAberto={menuAberto}
            />
          )}

          <Folha aberta={menuAberto} aoFechar={() => setMenuAberto(false)} titulo="Menu">
            <CartaoUsuario usuario={usuario} />
            <nav aria-label="Todas as áreas" className="mt-2 flex flex-col">
              {itens.map((item) => (
                <LinkFolha key={item.caminho} item={item} aoNavegar={() => setMenuAberto(false)} />
              ))}
            </nav>
            <Link
              viewTransition
              to="/minha-senha"
              onClick={() => setMenuAberto(false)}
              className="mt-2 flex min-h-12 w-full items-center gap-3 rounded-md border-t border-borda px-3 text-corpo font-medium text-texto hover:bg-gelo"
            >
              <KeyRound className="size-4.5 text-suave" aria-hidden /> Alterar minha senha
            </Link>
            <button
              type="button"
              onClick={encerrarSessao}
              className="mt-2 flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-md border-t border-borda px-3 text-corpo font-semibold text-texto hover:bg-gelo"
            >
              <LogOut className="size-4.5 text-suave" aria-hidden /> Sair do sistema
            </button>
          </Folha>
        </div>
      </ProvedorTrilha>
    </ProvedorConfirmacao>
  )
}

/** Quem está usando, no canto do cabeçalho: dicas de uso e o Sair, onde se costuma procurar. */
function MenuUsuario({ usuario, aoSair }: { usuario: UsuarioLogado; aoSair: () => void }) {
  const classeItem =
    'flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-md px-2.5 text-left text-corpo text-texto hover:bg-gelo'
  return (
    <MenuSuspenso
      rotulo={`${usuario.nome}, ${ROTULO_PERFIL[usuario.perfil]}: menu da conta`}
      classeGatilho="h-10 pr-2 pl-1 lg:pr-2.5"
      gatilho={
        <>
          <Iniciais nome={usuario.nome} />
          <span className="sr-only">
            <span className="block max-w-36 truncate text-rotulo font-medium text-texto-forte">
              {usuario.nome}
            </span>
            <span className="block text-rotulo text-suave">{ROTULO_PERFIL[usuario.perfil]}</span>
          </span>
          <ChevronDown className="size-3.5 text-suave" aria-hidden />
        </>
      }
    >
      {(fechar) => (
        <div className="flex flex-col">
          <div className="px-2.5 pt-2 pb-2.5">
            <p className="truncate text-sm font-medium text-texto-forte">{usuario.nome}</p>
            <p className="text-xs text-suave">{ROTULO_PERFIL[usuario.perfil]}</p>
          </div>
          <Link
            viewTransition
            to="/minha-senha"
            className={cn(classeItem, 'border-t border-borda')}
            onClick={() => fechar()}
          >
            <KeyRound className="size-4 text-suave" aria-hidden /> Alterar minha senha
          </Link>
          <button
            type="button"
            className={classeItem}
            onClick={() => {
              fechar()
              aoSair()
            }}
          >
            <LogOut className="size-4 text-suave" aria-hidden /> Sair do sistema
          </button>
        </div>
      )}
    </MenuSuspenso>
  )
}

/**
 * "Voltar" com a palavra, porque quem tem pouca prática não usa o voltar do navegador.
 * Volta para a tela anterior do app; aberta por um link direto, vai para a lista (`para`).
 */
function BotaoVoltar({
  para,
  naCasca = false,
  className,
}: {
  para: string
  naCasca?: boolean
  className?: string
}) {
  const navegar = useNavigate()
  const veioDoApp = useLocation().key !== 'default'
  return (
    <button
      type="button"
      onClick={() => (veioDoApp ? navegar(-1) : navegar(para))}
      className={cn(
        'inline-flex shrink-0 cursor-pointer items-center gap-0.5 rounded-md pr-2.5 pl-1 font-medium transition-colors duration-150',
        naCasca
          ? '-ml-1.5 h-11 text-corpo text-acao hover:bg-acao-suave active:bg-acao-suave'
          : 'h-9 text-sm text-acao hover:bg-acao-suave active:bg-acao-suave',
        className,
      )}
    >
      <ChevronLeft className="size-5" aria-hidden strokeWidth={2.4} />
      Voltar
    </button>
  )
}

const CHAVE_BARRA_RECOLHIDA = 'missoes:barra-recolhida'

/** A barra lateral do computador abre ou recolhe, e o aparelho lembra a escolha. */
function useBarraRecolhida(): [boolean, () => void] {
  const [recolhida, setRecolhida] = useState(() => {
    try {
      return localStorage.getItem(CHAVE_BARRA_RECOLHIDA) === '1'
    } catch {
      return false
    }
  })
  function alternar() {
    setRecolhida((agora) => {
      try {
        localStorage.setItem(CHAVE_BARRA_RECOLHIDA, agora ? '0' : '1')
      } catch {
        // Sem armazenamento: vale só até recarregar.
      }
      return !agora
    })
  }
  return [recolhida, alternar]
}

/**
 * Barra lateral no modelo da pasta "desing" (modelo05.png): um trilho de ícones em azul mais claro à
 * esquerda e o painel azul da IEADPE com os nomes. O item atual vira uma "aba" da cor do fundo da
 * página, ligada ao conteúdo por cantos curvos, com um fio vermelho (a chama do emblema) no trilho.
 * No tablet, e quando a pessoa recolhe, fica só o trilho de ícones, com o nome numa dica.
 */
function BarraLateral({
  itens,
  recolhida,
  aoAlternar,
  contagens = {},
  usuario,
}: {
  usuario?: UsuarioLogado
  itens: ItemMenu[]
  recolhida: boolean
  aoAlternar: () => void
  /** Contadores ao lado de itens do menu (pendências). */
  contagens?: Record<string, number | undefined>
}) {
  // Classes de "só com a barra larga": no tablet nunca; no computador, se não estiver recolhida.
  const soLarga = recolhida ? 'hidden' : 'hidden lg:block'
  const soEstreita = recolhida ? '' : 'lg:hidden'
  // O nome do item: visível só com a barra larga (senão, fica para o leitor de tela).
  const rotuloVisivel = recolhida ? 'sr-only' : 'max-lg:sr-only'
  return (
    <aside
      className={cn(
        'moldura sticky top-0 hidden h-dvh shrink-0 flex-col bg-tinta text-white md:flex',
        recolhida ? 'w-[4.75rem]' : 'w-[4.75rem] lg:w-[17rem]',
        'transition-[width] duration-300 ease-saida',
      )}
      style={{ viewTransitionName: 'barra-lateral' }}
    >
      {/* Só a logomarca, sem texto, em fundo transparente sobre o azul do menu, centrada na largura toda
          do menu (coluna dos ícones incluída). */}
      <div
        className={cn(
          // Logo um pouco abaixo do topo (11/12/2026); a navegação desce junto.
          'relative shrink-0 px-1.5 pt-5 pb-3',
          !recolhida &&
            'lg:px-4 lg:pt-8 lg:pb-5 lg:[@media(max-height:820px)]:pt-5 lg:[@media(max-height:820px)]:pb-3',
        )}
      >
        <NavLink
          to="/"
          viewTransition
          aria-label={`${NOME_MARCA} — Início`}
          className="group/marca flex items-center justify-center rounded-xl py-1 outline-none focus-visible:ring-2 focus-visible:ring-ceu"
        >
          <MarcaMissoes
            tamanho="pequena"
            decorativa
            fundo="escuro"
            className={cn(
              // Pela largura, nunca pela altura: a logo cabe sempre dentro do menu, na proporção original.
              'mx-auto h-auto w-full max-w-[3.25rem] object-contain transition-[filter] duration-300 group-hover/marca:brightness-110',
              !recolhida &&
                'lg:max-w-[11.5rem] lg:[@media(max-height:700px)]:max-w-[6.5rem] lg:[@media(max-height:820px)]:max-w-[8.5rem]',
            )}
          />
        </NavLink>
      </div>

      <nav
        aria-label="Menu principal"
        className="relative flex min-h-0 flex-1 [scrollbar-width:thin] [scrollbar-color:rgb(255_255_255/0.25)_transparent] flex-col gap-4 pt-1 pb-3 [@media(max-height:640px)]:overflow-y-auto [@media(max-height:640px)]:overscroll-contain [@media(max-height:760px)]:gap-2"
      >
        {/* Coluna dos ícones: um tom mais claro, com cantos arredondados, só na altura da navegação. */}
        <span
          aria-hidden
          className="pointer-events-none absolute top-0 bottom-2 left-2 w-12 rounded-2xl bg-marinho-3/45"
        />
        {GRUPOS.map((grupo) => {
          const doGrupo = itens.filter((item) => item.grupo === grupo)
          if (doGrupo.length === 0) return null
          return (
            <div key={grupo}>
              <p
                className={cn(
                  'mb-1.5 pl-[4.75rem] text-[0.6875rem] font-semibold tracking-wider text-white/50 uppercase',
                  soLarga,
                )}
              >
                {grupo}
              </p>
              <div aria-hidden className={cn('mx-3 mb-1.5 h-px bg-white/15', soEstreita)} />
              <ul className="flex flex-col gap-1">
                {doGrupo.map(({ caminho, rotulo, icone: Icone }) => {
                  const contagem = contagens[caminho]
                  return (
                    <li key={caminho}>
                      <NavLink
                        to={caminho}
                        end={caminho === '/'}
                        viewTransition
                        title={recolhida ? rotulo : undefined}
                        className="group relative flex h-11 items-stretch outline-none [@media(max-height:760px)]:h-10"
                      >
                        {({ isActive }) => (
                          <>
                            {/* Ícone no trilho; o fio vermelho marca o item atual. */}
                            <span
                              className={cn(
                                'relative grid w-16 shrink-0 place-items-center transition-colors duration-200',
                                'before:absolute before:top-1/2 before:left-2 before:h-6 before:w-[3px] before:-translate-y-1/2 before:rounded-r-full before:bg-brasa before:transition-transform before:duration-300',
                                isActive ? 'before:scale-y-100' : 'before:scale-y-0',
                              )}
                            >
                              <span
                                className={cn(
                                  'relative grid size-10 place-items-center rounded-lg transition-[background-color,color,transform] duration-200 group-hover:scale-110 group-focus-visible:ring-2 group-focus-visible:ring-ceu group-active:scale-95',
                                  isActive
                                    ? cn(
                                        'text-white',
                                        recolhida
                                          ? 'bg-superficie text-tinta'
                                          : 'max-lg:bg-superficie max-lg:text-tinta',
                                      )
                                    : 'text-white/70 group-hover:bg-white/10 group-hover:text-white',
                                )}
                              >
                                <Icone className="size-5" aria-hidden />
                                {contagem ? (
                                  <span
                                    aria-hidden
                                    className={cn(
                                      'absolute -top-1 -right-1 grid min-w-4 place-items-center rounded-sm bg-brasa px-1 text-mini leading-4 font-semibold text-white numeros',
                                      soEstreita,
                                    )}
                                  >
                                    {contagem > 99 ? '99+' : contagem}
                                  </span>
                                ) : null}
                              </span>
                            </span>
                            {/* O nome; no item atual, a aba clara que se liga ao conteúdo. */}
                            <span
                              className={cn(
                                'relative ml-1.5 flex min-w-0 flex-1 items-center gap-2 pr-3 pl-3.5 text-[0.875rem] transition-[background-color,color,padding] duration-200',
                                rotuloVisivel,
                                isActive
                                  ? [
                                      'rounded-l-xl bg-chao font-semibold text-tinta',
                                      // Cantos curvos acima e abaixo da aba, como no modelo.
                                      "before:absolute before:-top-3 before:right-0 before:size-3 before:bg-[radial-gradient(circle_at_0_0,transparent_0.72rem,var(--chao)_0.75rem)] before:content-['']",
                                      "after:absolute after:right-0 after:-bottom-3 after:size-3 after:bg-[radial-gradient(circle_at_0_100%,transparent_0.72rem,var(--chao)_0.75rem)] after:content-['']",
                                    ]
                                  : 'mr-3 rounded-xl font-medium text-white/80 group-hover:bg-white/10 group-hover:pl-5 group-hover:text-white',
                              )}
                            >
                              <span className="min-w-0 flex-1 truncate">
                                {rotulo}
                                {contagem ? (
                                  <span className="sr-only"> ({contagem} pedindo atenção)</span>
                                ) : null}
                              </span>
                              {contagem ? (
                                <span
                                  aria-hidden
                                  className={cn(
                                    'rounded-sm px-1.5 py-px text-xs font-semibold numeros',
                                    isActive
                                      ? 'bg-acao-suave text-tinta'
                                      : 'bg-white/15 text-white',
                                  )}
                                >
                                  {contagem > 999 ? '999+' : contagem}
                                </span>
                              ) : null}
                            </span>
                            {/* Dica com o nome quando só o ícone aparece. */}
                            <span
                              aria-hidden
                              className={cn(
                                'pointer-events-none absolute top-1/2 left-full z-30 ml-2 -translate-x-1 -translate-y-1/2 rounded-md bg-ardosia px-2.5 py-1.5 text-xs font-medium whitespace-nowrap text-white opacity-0 shadow-menu transition-[opacity,transform] duration-150 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100',
                                soEstreita || 'hidden',
                              )}
                            >
                              {rotulo}
                            </span>
                          </>
                        )}
                      </NavLink>
                    </li>
                  )
                })}
              </ul>
            </div>
          )
        })}
      </nav>

      {/* Rodapé: quem está usando e o botão de recolher. */}
      <div
        className={cn(
          'relative flex shrink-0 items-center gap-2 border-t border-white/12 py-2.5',
          recolhida ? 'flex-col' : 'max-lg:flex-col lg:pr-3',
        )}
      >
        {usuario && (
          <div
            className="flex min-w-0 flex-1 items-center"
            title={recolhida ? `${usuario.nome} · ${ROTULO_PERFIL[usuario.perfil]}` : undefined}
          >
            <span className="grid w-16 shrink-0 place-items-center">
              <Iniciais
                nome={usuario.nome}
                className="size-8 bg-superficie text-[0.6875rem] text-tinta"
              />
            </span>
            <span className={cn('ml-1.5 min-w-0 pl-3.5 leading-tight', rotuloVisivel)}>
              <span className="block truncate text-rotulo font-semibold text-white">
                {usuario.nome}
              </span>
              <span className="block text-xs text-white/65">{ROTULO_PERFIL[usuario.perfil]}</span>
            </span>
          </div>
        )}
        <button
          type="button"
          onClick={aoAlternar}
          aria-label={recolhida ? 'Abrir a barra lateral' : 'Recolher a barra lateral'}
          title={recolhida ? 'Abrir menu' : 'Recolher menu'}
          className="hidden size-9 shrink-0 cursor-pointer place-items-center rounded-lg text-white/70 transition-[background-color,color,transform] duration-200 hover:bg-white/10 hover:text-white active:scale-95 lg:grid"
        >
          {recolhida ? (
            <PanelLeftOpen className="size-[1.125rem]" aria-hidden />
          ) : (
            <PanelLeftClose className="size-[1.125rem]" aria-hidden />
          )}
        </button>
      </div>
    </aside>
  )
}

function BarraInferior({
  itens,
  aoAbrirMenu,
  menuAberto,
}: {
  itens: ItemMenu[]
  aoAbrirMenu: () => void
  menuAberto: boolean
}) {
  // Item ativo: o ícone ganha uma pílula azul-clara (toque confirmado antes da tela trocar).
  const classeItem =
    'group flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold transition-colors duration-150'
  const classeIcone =
    'grid h-7 w-12 place-items-center rounded-full transition-colors duration-150 group-active:bg-gelo'

  return (
    <nav
      aria-label="Menu principal"
      style={{ viewTransitionName: 'barra-inferior' }}
      className="fixed inset-x-0 bottom-0 z-20 border-t border-borda bg-superficie/95 px-2 pt-1 pb-[max(0.375rem,env(safe-area-inset-bottom))] backdrop-blur-md md:hidden"
    >
      <ul className="mx-auto flex max-w-lg">
        {itens.map(({ caminho, rotuloCurto, icone: Icone }) => (
          <li key={caminho} className="flex flex-1">
            <NavLink
              to={caminho}
              end={caminho === '/'}
              viewTransition
              className={({ isActive }) =>
                cn(classeItem, isActive ? 'text-texto-forte' : 'text-suave')
              }
            >
              {({ isActive }) => (
                <>
                  <span className={cn(classeIcone, isActive && 'bg-acao-suave text-acao')}>
                    <Icone className="size-5" aria-hidden strokeWidth={isActive ? 2.2 : 1.8} />
                  </span>
                  {rotuloCurto}
                </>
              )}
            </NavLink>
          </li>
        ))}
        <li className="flex flex-1">
          <button
            type="button"
            onClick={aoAbrirMenu}
            aria-expanded={menuAberto}
            className={cn(classeItem, 'cursor-pointer text-suave')}
          >
            <span className={classeIcone}>
              <Menu className="size-5" aria-hidden />
            </span>
            Menu
          </button>
        </li>
      </ul>
    </nav>
  )
}

function LinkFolha({ item, aoNavegar }: { item: ItemMenu; aoNavegar: () => void }) {
  const { caminho, rotulo, descricao, icone: Icone } = item
  const ativo = useLocation().pathname === caminho
  return (
    <Link
      to={caminho}
      viewTransition
      onClick={aoNavegar}
      aria-current={ativo ? 'page' : undefined}
      className={cn(
        'flex min-h-14 items-center gap-3 rounded-xl px-3 py-2 transition-colors duration-150 hover:bg-gelo active:bg-gelo',
        ativo && 'bg-gelo',
      )}
    >
      <span
        className={cn(
          'grid size-9 shrink-0 place-items-center rounded-lg',
          ativo ? 'bg-acao text-white' : 'bg-acao-suave text-acao',
        )}
      >
        <Icone className="size-4.5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-corpo font-semibold text-texto-forte">{rotulo}</span>
        <span className="block truncate text-rotulo text-suave">{descricao}</span>
      </span>
      <ChevronRight className="size-4 text-aco" aria-hidden />
    </Link>
  )
}

/**
 * Barra fina sob o cabeçalho enquanto a API responde (consulta ou gravação) ou enquanto a tela
 * aberta ainda está chegando (as telas vêm sob demanda). Só aparece se demorar mais de 250ms:
 * na resposta rápida, não pisca nada.
 */
function BarraProgresso() {
  const buscando = useIsFetching()
  const gravando = useIsMutating()
  const abrindoTela = useNavigation().state !== 'idle'
  if (buscando + gravando === 0 && !abrindoTela) return null
  return (
    <div
      aria-hidden
      className="barra-progresso pointer-events-none absolute inset-x-0 -bottom-0.5 z-30 h-0.5 overflow-hidden"
    >
      <span className="block h-full w-2/5 rounded-full bg-ceu" />
    </div>
  )
}

function CartaoUsuario({ usuario }: { usuario: UsuarioLogado }) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-gelo p-3">
      <Iniciais nome={usuario.nome} />
      <div className="min-w-0">
        <p className="truncate text-corpo font-semibold text-texto-forte">{usuario.nome}</p>
        <p className="text-rotulo text-suave">{ROTULO_PERFIL[usuario.perfil]}</p>
      </div>
    </div>
  )
}

function Iniciais({ nome, className }: { nome: string; className?: string }) {
  const iniciais = nome
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0]?.toUpperCase())
    .join('')
  return (
    <span
      aria-hidden
      className={cn(
        'grid size-8 shrink-0 place-items-center rounded-full bg-acao-suave text-xs font-semibold text-tinta',
        className,
      )}
    >
      {iniciais}
    </span>
  )
}

/** O handle da rota mais funda: título do cabeçalho, para onde voltar e se é formulário. */
function useDadosDaRota(): DadosRota {
  const rotas = useMatches()
  for (let i = rotas.length - 1; i >= 0; i--) {
    const rota = rotas[i]
    const dados = rota?.handle as DadosRota | undefined
    if (dados?.titulo) {
      return dados.voltar?.includes(':')
        ? { ...dados, voltar: generatePath(dados.voltar, rota?.params) }
        : dados
    }
  }
  return {}
}
