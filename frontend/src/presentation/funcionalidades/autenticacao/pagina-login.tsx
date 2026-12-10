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
  FaixaInstitucional,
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
const ESTILO_CAMPO_LOGIN = 'h-12 pl-11 lg:h-12 lg:pl-11 lg:text-base'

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
    <main className="flex min-h-dvh flex-col bg-superficie lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <AvisoConexao className="fixed inset-x-0 top-0 z-50" />

      <FaixaInstitucional className="fixed inset-x-0 top-0 z-40" />

      {/* Área institucional. Quando houver fotografia autorizada, ela entra aqui (FOTO_INSTITUCIONAL). */}
      <section
        aria-label={NOME_MARCA}
        className="relative flex flex-col items-center border-borda px-6 pt-10 pb-6 text-center lg:items-start lg:justify-center lg:border-r lg:bg-gelo lg:px-14 lg:py-16 lg:text-left xl:px-20"
      >
        <div className="flex max-w-lg flex-col items-center gap-5 lg:items-start lg:gap-9">
          <MarcaMissoes tamanho="grande" />
          <div>
            <p className="text-xs font-semibold tracking-maiusculas text-balance text-ceu-texto uppercase">
              {INSTITUICAO_COMPLETA}
            </p>
            <p className="mt-2 font-titulo text-2xl leading-tight font-semibold tracking-titulo text-tinta lg:text-vitrine-grande">
              {NOME_MARCA}
            </p>
          </div>
          <figure className="lg:border-t lg:border-borda lg:pt-8">
            <blockquote className="text-sm leading-relaxed text-balance text-suave italic lg:text-xl lg:leading-snug lg:font-medium lg:text-texto-forte lg:not-italic">
              <span aria-hidden>“</span>
              {LEMA}
              <span aria-hidden>”</span>
            </blockquote>
          </figure>
        </div>
        <p className="absolute bottom-8 hidden text-rotulo text-suave lg:block">
          Gestão de agentes missionários, talões, contribuições e relatórios.
        </p>
      </section>

      {/* Área de autenticação: o centro da tela. No celular sobe sobre a faixa azul. */}
      <div className="flex flex-1 justify-center px-6 pt-2 pb-10 lg:items-center lg:px-10 lg:pt-10">
        <form
          noValidate
          onSubmit={formulario.handleSubmit((valores) => {
            // Um envio por vez: o botão já fica desativado, e isto cobre o Enter repetido.
            if (!login.isPending) login.mutate(valores)
          })}
          className="flex w-full max-w-[400px] flex-col gap-5"
        >
          <div>
            <h1 className="font-titulo text-titulo leading-tight font-semibold tracking-titulo text-texto-forte lg:text-titulo-grande">
              Entrar no sistema
            </h1>
            <p className="mt-1.5 text-corpo text-suave">
              Use o usuário e a senha que a coordenação cadastrou.
            </p>
          </div>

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
          <Botao
            type="submit"
            tamanho="grande"
            largo
            disabled={login.isPending}
            aria-busy={login.isPending}
            className="mt-1 h-12 lg:h-12"
          >
            {login.isPending ? (
              <>
                <Loader2 className="animate-spin" aria-hidden /> Entrando…
              </>
            ) : (
              'Entrar'
            )}
          </Botao>
          {/* Com o e-mail configurado, a própria pessoa recupera a senha; sem ele, quem cuida das
              senhas e dos acessos é a coordenação. Não há "criar conta". */}
          {recuperacaoDisponivel.data ? (
            <p className="flex flex-col items-center gap-1 text-center text-sm text-suave">
              <Link to="/recuperar-senha" className="font-medium text-acao hover:underline">
                Esqueceu a senha?
              </Link>
              <span>Ainda não tem acesso? Fale com a coordenação do departamento.</span>
            </p>
          ) : (
            <p className="text-center text-sm text-balance text-suave">
              Esqueceu a senha ou ainda não tem acesso? Fale com a coordenação do departamento.
            </p>
          )}
        </form>
      </div>
    </main>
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
