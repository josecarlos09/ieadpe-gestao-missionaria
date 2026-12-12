import { FUNDO_MAPA } from '@/presentation/componentes/layout/fundo-mapa'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { ArrowBigUp, Loader2, Lock, type LucideIcon, User } from 'lucide-react'
import { type KeyboardEvent, type ReactNode, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { z } from 'zod'
import type { Credenciais } from '@/application/portas/repositorio-autenticacao'
import { AvisoConexao } from '@/presentation/componentes/layout/aviso-conexao'
import {
  FOTO_LOGIN,
  INSTITUICAO_COMPLETA,
  LEMA,
  MarcaMissoes,
  NOME_MARCA,
} from '@/presentation/componentes/layout/marca'
import { Aviso, AvisoErro } from '@/presentation/componentes/ui/aviso'
import { Botao } from '@/presentation/componentes/ui/botao'
import { CampoSenhaOculta } from '@/presentation/componentes/ui/campo-senha-oculta'
import { CampoTexto, GrupoCampo } from '@/presentation/componentes/ui/campos'
import { useCasosDeUso } from '@/presentation/contexto/casos-de-uso'
import { CHAVE_SESSAO_ENCERRADA } from '@/application/portas/armazenamento-sessao'
import { useSessao } from '@/presentation/contexto/sessao'
import type { PerfilUsuario } from '@/domain/entidades/enumeracoes'
import { administrativo, podeExecutar } from '@/domain/permissoes'
import { ITENS_MENU } from '@/presentation/componentes/layout/itens-menu'
import { aplicarErrosNoFormulario } from '@/presentation/lib/erros'

import { useRecuperacaoDisponivel } from '../integracoes/consultas-integracoes'

const esquemaLogin = z.object({
  login: z.string().trim().min(1, 'Informe o usuário.'),
  senha: z.string().min(1, 'Informe a senha.'),
})

/** Campos do login: um pouco mais altos que os das outras telas, com o ícone à esquerda. */
const ESTILO_CAMPO_LOGIN =
  'h-12 rounded-lg bg-gelo/60 pl-11 hover:bg-superficie focus:bg-superficie lg:h-12 lg:pl-11 lg:text-base'

/** Ícone discreto à esquerda do campo; o rótulo visível acima é quem diz o que digitar. */
function ComIcone({ icone: Icone, children }: { icone: LucideIcon; children: ReactNode }) {
  return (
    <div className="relative">
      {children}
      <Icone
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-4 size-[1.125rem] -translate-y-1/2 text-aco"
      />
    </div>
  )
}

/** Lê (e apaga) o aviso de sessão encerrada deixado pelo cliente HTTP. */
function useSessaoEncerrada(): boolean {
  const [encerrada] = useState(() => {
    const marcada = sessionStorage.getItem(CHAVE_SESSAO_ENCERRADA) === '1'
    sessionStorage.removeItem(CHAVE_SESSAO_ENCERRADA)
    return marcada
  })
  return encerrada
}

/**
 * Login em duas áreas.
 * - Computador: à esquerda a identificação institucional sobre fundo claro (o emblema oficial só se lê
 *   sobre o claro), com a faixa das quatro cores, o nome da Secretaria de Missões e a frase; à direita
 *   o formulário.
 * - Celular: o emblema e o nome no topo, o formulário logo abaixo.
 * Depois de entrar: administrativos vão para o Início; agentes, para Meus dados.
 */
export function PaginaLogin() {
  const { entrar } = useCasosDeUso().autenticacao
  const sessao = useSessao()
  const navegar = useNavigate()
  const pedido = (useLocation().state as { de?: string } | null)?.de
  const sessaoEncerrada = useSessaoEncerrada()
  const recuperacaoDisponivel = useRecuperacaoDisponivel()

  // Caps Lock ligado é a causa mais comum de "senha inválida" (e de bloqueio após 5 erros).
  const [capsLock, setCapsLock] = useState(false)
  const conferirCapsLock = (evento: KeyboardEvent<HTMLInputElement>) =>
    setCapsLock(evento.getModifierState('CapsLock'))

  const formulario = useForm({
    resolver: zodResolver(esquemaLogin),
    defaultValues: { login: '', senha: '' },
  })
  const login = useMutation({
    mutationFn: (credenciais: Credenciais) => entrar.executar(credenciais),
    onSuccess: (nova) => navegar(destinoDe(nova.usuario.perfil, pedido), { replace: true }),
    onError: (erro) => aplicarErrosNoFormulario(erro, formulario.setError, ['login', 'senha']),
  })

  if (sessao && !login.isPending)
    return <Navigate to={destinoDe(sessao.usuario.perfil, pedido)} replace />

  const { errors } = formulario.formState
  return (
    // Composição do modelo login01.jpg (pasta "desing"): fundo azul, um cartão central com o painel
    // de boas-vindas à esquerda (borda curva e esferas em azul) e o formulário à direita; a logomarca
    // da IEADPE fica no lado branco, onde se lê com as cores originais.
    // Fundo: o mapa-múndi (Natural Earth, domínio público) em branco translúcido sobre o mesmo azul.
    <div className="flex min-h-dvh flex-col" style={FUNDO_MAPA}>
      <AvisoConexao className="fixed inset-x-0 top-0 z-50" />

      <main className="flex flex-1 items-center justify-center px-4 py-6 sm:px-6 lg:px-10 lg:py-12">
        <div className="relative isolate grid w-full max-w-md overflow-hidden rounded-2xl bg-superficie shadow-elevado lg:max-w-[60rem] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]">
          {/* Painel de boas-vindas: azul, com a borda direita curva e duas esferas, como no modelo. */}
          <div className="moldura relative isolate flex min-h-[13rem] flex-col justify-center overflow-hidden bg-[linear-gradient(160deg,var(--marinho-3),var(--marinho-2))] px-7 pt-8 pb-16 text-white sm:px-9 lg:min-h-[34rem] lg:rounded-tr-[55%_42%] lg:px-12 lg:pt-10 lg:pb-28">
            {FOTO_LOGIN && (
              <>
                <img
                  src={FOTO_LOGIN}
                  alt=""
                  className="absolute inset-0 -z-20 size-full object-cover"
                />
                <span aria-hidden className="absolute inset-0 -z-10 bg-tinta/75" />
              </>
            )}
            <span
              aria-hidden
              className="pointer-events-none absolute -bottom-24 -left-20 -z-10 size-56 rounded-full bg-[radial-gradient(circle_at_35%_30%,var(--marinho-3),var(--tinta))] opacity-90 lg:-bottom-28 lg:-left-24 lg:size-72"
            />
            <span
              aria-hidden
              className="pointer-events-none absolute -bottom-10 left-[52%] -z-10 hidden size-44 rounded-full bg-[radial-gradient(circle_at_35%_30%,var(--marinho-3),var(--tinta))] shadow-elevado lg:block"
            />
            {/* Identificação: o nome em destaque, a linha de acesso logo abaixo e o fio vermelho da chama. */}
            <div className="relative">
              <p className="text-[1.875rem] leading-none font-extrabold tracking-[0.06em] uppercase lg:text-[2.75rem]">
                IEADPE
              </p>
              <p className="mt-2.5 text-[0.8125rem] font-semibold tracking-maiusculas text-ceu uppercase lg:text-sm">
                Acesso à Secretaria de Missões
              </p>
              <span aria-hidden className="mt-5 block h-1 w-12 rounded-full bg-brasa lg:mt-6" />
            </div>

            {/* A frase missionária: aspas grandes em azul-céu, texto em peso médio e entrelinha folgada. */}
            <blockquote className="relative mt-5 max-w-[24rem] pl-7 lg:mt-7 lg:pl-9">
              <span
                aria-hidden
                className="absolute -top-2 left-0 font-serif text-[2.75rem] leading-none text-ceu/80 lg:-top-3 lg:text-[3.5rem]"
              >
                “
              </span>
              <p className="text-[1.0625rem] leading-relaxed font-medium text-balance text-white/95 lg:text-[1.25rem] lg:leading-[1.5]">
                {LEMA}
              </p>
            </blockquote>
          </div>

          {/* Esfera no canto inferior direito do lado branco, como no modelo. */}
          <span
            aria-hidden
            className="pointer-events-none absolute -right-14 -bottom-14 -z-10 hidden size-36 rounded-full bg-[radial-gradient(circle_at_35%_30%,var(--marinho-3),var(--marinho-2))] lg:block"
          />

          {/* Área de autenticação, com a logomarca da IEADPE no topo. */}
          <div
            id="formulario-login"
            className="flex justify-center px-6 py-8 sm:px-10 lg:items-center lg:px-14 lg:py-10"
          >
            <form
              noValidate
              onSubmit={formulario.handleSubmit((valores) => {
                // Um envio por vez: o botão já fica desativado, e isto cobre o Enter repetido.
                if (!login.isPending) login.mutate(valores)
              })}
              className="flex w-full max-w-[22rem] flex-col gap-4"
            >
              {/* A logomarca da igreja em destaque, centralizada sobre o formulário. */}
              <section
                aria-label={NOME_MARCA}
                className="mb-3 flex flex-col items-center gap-2.5 text-center"
              >
                <MarcaMissoes
                  tamanho="grande"
                  className="h-32 sm:h-36 lg:h-44 [@media(max-height:760px)]:lg:h-32"
                />
                <div className="leading-tight">
                  <p className="text-lg font-bold text-tinta lg:text-xl">{NOME_MARCA}</p>
                  <p className="mt-0.5 text-xs text-suave lg:text-sm">{INSTITUICAO_COMPLETA}</p>
                </div>
              </section>

              {/* O título fica só para leitores de tela: no modelo, a logomarca abre o formulário. */}
              <h1 className="sr-only">Entrar no sistema</h1>

              {sessaoEncerrada && !login.isError && (
                <Aviso tom="atencao">Sua sessão terminou. Entre novamente.</Aviso>
              )}
              {login.isError && <AvisoErro erro={login.error} />}

              <GrupoCampo rotulo="Usuário" erro={errors.login?.message}>
                {(a11y) => (
                  <ComIcone icone={User}>
                    <CampoTexto
                      autoComplete="username"
                      autoCapitalize="none"
                      autoFocus
                      className={ESTILO_CAMPO_LOGIN}
                      {...a11y}
                      {...formulario.register('login')}
                    />
                  </ComIcone>
                )}
              </GrupoCampo>
              <GrupoCampo rotulo="Senha" erro={errors.senha?.message}>
                {(a11y) => (
                  <ComIcone icone={Lock}>
                    <CampoSenhaOculta
                      autoComplete="current-password"
                      className={ESTILO_CAMPO_LOGIN}
                      onKeyDown={conferirCapsLock}
                      onKeyUp={conferirCapsLock}
                      {...a11y}
                      {...formulario.register('senha', { onBlur: () => setCapsLock(false) })}
                    />
                  </ComIcone>
                )}
              </GrupoCampo>
              {capsLock && (
                <p
                  role="status"
                  className="-mt-2 flex items-center gap-1.5 text-sm font-medium text-atencao"
                >
                  <ArrowBigUp className="size-4" aria-hidden /> Caps Lock está ligado.
                </p>
              )}
              {recuperacaoDisponivel.data && (
                <p className="-mt-1 text-right text-sm">
                  <Link to="/recuperar-senha" className="font-semibold text-acao hover:underline">
                    Esqueceu a senha?
                  </Link>
                </p>
              )}
              <Botao
                type="submit"
                tamanho="grande"
                largo
                disabled={login.isPending}
                aria-busy={login.isPending}
                className="mt-1 h-12 rounded-lg bg-tinta shadow-cartao hover:bg-marinho-2 lg:h-12"
              >
                {login.isPending ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden /> Entrando…
                  </>
                ) : (
                  'Entrar'
                )}
              </Botao>
              {/* Não há "criar conta": quem cuida dos acessos é a coordenação. */}
              <p className="text-center text-xs text-balance text-suave">
                {recuperacaoDisponivel.data
                  ? 'Ainda não tem acesso? Fale com a coordenação do departamento.'
                  : 'Esqueceu a senha ou ainda não tem acesso? Fale com a coordenação do departamento.'}
              </p>
            </form>
          </div>
        </div>
      </main>
    </div>
  )
}

/**
 * Para onde ir depois de entrar: a página pedida, se o perfil puder abri-la; senão o Início (ou o Meu painel, para o
 * agente). A página pedida pode ter ficado de outra pessoa que saiu nesta mesma aba.
 */
function destinoDe(perfil: PerfilUsuario, pedido: string | undefined): string {
  const inicio = administrativo(perfil) ? '/' : '/meu-painel'
  if (!pedido || pedido === '/') return inicio
  const area = ITENS_MENU.filter(
    (item) => item.caminho !== '/' && pedido.startsWith(item.caminho),
  ).sort((a, b) => b.caminho.length - a.caminho.length)[0]
  return area?.acao && !podeExecutar(perfil, area.acao) ? inicio : pedido
}
