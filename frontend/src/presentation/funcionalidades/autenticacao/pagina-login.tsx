import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import {
  ArrowBigUp,
  FileText,
  Loader2,
  Lock,
  type LucideIcon,
  ReceiptText,
  User,
  Users,
} from 'lucide-react'
import { type KeyboardEvent, type ReactNode, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { z } from 'zod'
import type { Credenciais } from '@/application/portas/repositorio-autenticacao'
import { AvisoConexao } from '@/presentation/componentes/layout/aviso-conexao'
import {
  INSTITUICAO,
  LEMA,
  MarcaMissoes,
  NomeMissoes,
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

/** O que o sistema organiza, em três linhas (painel institucional, só no computador). */
const DESTAQUES: { icone: LucideIcon; titulo: string; texto: string }[] = [
  {
    icone: Users,
    titulo: 'Agentes missionários',
    texto: 'Cadastro, congregação e área de atuação.',
  },
  {
    icone: ReceiptText,
    titulo: 'Talões e prestações de contas',
    texto: 'Cada contribuição registrada e conferida.',
  },
  {
    icone: FileText,
    titulo: 'Relatórios do departamento',
    texto: 'Arrecadação por agente, área e congregação.',
  },
]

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
 * - Computador: à esquerda o painel institucional em azul royal (cor do impresso do talão), com o nome do
 *   departamento, o lema e três destaques; à direita o formulário.
 * - Celular: o painel vira uma faixa azul no topo e o formulário fica logo abaixo, sem rolagem.
 * Depois de entrar: administrativos vão para o Início; agentes, para Meus dados.
 */
export function PaginaLogin() {
  const { entrar } = useCasosDeUso().autenticacao
  const sessao = useSessao()
  const navegar = useNavigate()
  const pedido = (useLocation().state as { de?: string } | null)?.de
  const sessaoEncerrada = useSessaoEncerrada()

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
    <main className="flex min-h-dvh flex-col bg-chao lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:bg-superficie">
      <AvisoConexao className="fixed inset-x-0 top-0 z-50" />

      {/* Área institucional: faixa no celular, metade da tela no computador. */}
      <section
        aria-label="Departamento de Missões"
        className="moldura relative isolate overflow-hidden bg-tinta px-6 pt-9 pb-14 text-white lg:m-3 lg:flex lg:flex-col lg:justify-between lg:rounded-3xl lg:px-14 lg:py-12 xl:px-20"
      >
        {/* Elementos gráficos discretos: círculos em tons do próprio azul, sem ilustração. */}
        <span
          aria-hidden
          className="absolute -top-24 -right-20 -z-10 size-72 rounded-full bg-marinho-2 lg:size-[26rem]"
        />
        <span
          aria-hidden
          className="absolute -bottom-32 -left-24 -z-10 size-80 rounded-full border-[28px] border-marinho-2/70 max-lg:hidden"
        />
        <span
          aria-hidden
          className="absolute top-1/2 right-[12%] -z-10 size-24 rounded-full border border-white/10 max-lg:hidden"
        />

        <div className="flex items-center gap-3">
          <MarcaMissoes />
          <NomeMissoes className="text-lg" />
        </div>

        <div className="mt-7 max-w-md lg:mt-0">
          <p className="font-titulo text-2xl leading-tight font-semibold tracking-titulo text-balance lg:text-vitrine">
            Gestão dos agentes missionários, talões de contribuição e arrecadação do departamento.
          </p>
          <p className="mt-4 text-base font-medium text-ceu italic">{LEMA}</p>
          <ul className="mt-10 hidden flex-col gap-5 lg:flex">
            {DESTAQUES.map(({ icone: Icone, titulo, texto }) => (
              <li key={titulo} className="flex items-start gap-3.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/8 text-ceu ring-1 ring-white/10 ring-inset">
                  <Icone className="size-5" aria-hidden />
                </span>
                <span>
                  <span className="block font-semibold text-white">{titulo}</span>
                  <span className="block text-sm text-prata">{texto}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="hidden text-xs text-prata lg:block">
          Assembleia de Deus em Pernambuco · {INSTITUICAO.replace('IEADPE · ', '')}
        </p>
      </section>

      {/* Área de autenticação: o centro da tela. No celular sobe sobre a faixa azul. */}
      <div className="relative z-10 -mt-7 flex flex-1 justify-center rounded-t-3xl bg-superficie px-6 pt-8 pb-10 lg:mt-0 lg:items-center lg:rounded-none lg:px-10">
        <form
          noValidate
          onSubmit={formulario.handleSubmit((valores) => {
            // Um envio por vez: o botão já fica desativado, e isto cobre o Enter repetido.
            if (!login.isPending) login.mutate(valores)
          })}
          className="flex w-full max-w-[400px] flex-col gap-5"
        >
          {/* A marca acima do título, no fundo claro (referência de 04/12/2026). Só no computador:
              no celular a faixa azul logo acima já mostra a marca. */}
          <div className="hidden items-center gap-3 lg:flex">
            <MarcaMissoes sobreClaro />
            <NomeMissoes sobreClaro className="text-lg" />
          </div>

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
          {/* Só informa (não é link): não há "esqueci a senha" nem "criar conta"; quem cuida das
              senhas e dos acessos é a coordenação. */}
          <p className="text-center text-sm text-balance text-suave">
            Esqueceu a senha ou ainda não tem acesso? Fale com a coordenação do departamento.
          </p>
          <p className="text-center text-xs text-suave italic lg:hidden">{LEMA}</p>
        </form>
      </div>
    </main>
  )
}

/**
 * Para onde ir depois de entrar: a página pedida, se o perfil puder abri-la; senão o Início (ou Meus dados, para o
 * agente). A página pedida pode ter ficado de outra pessoa que saiu nesta mesma aba.
 */
function destinoDe(perfil: PerfilUsuario, pedido: string | undefined): string {
  const inicio = administrativo(perfil) ? '/' : '/meus-dados'
  if (!pedido || pedido === '/') return inicio
  const area = ITENS_MENU.filter(
    (item) => item.caminho !== '/' && pedido.startsWith(item.caminho),
  ).sort((a, b) => b.caminho.length - a.caminho.length)[0]
  return area?.acao && !podeExecutar(perfil, area.acao) ? inicio : pedido
}
