import { useMutation } from '@tanstack/react-query'
import { MailCheck } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { Link, useSearchParams } from 'react-router'

import { MENSAGEM_REGRA_SENHA } from '@/application/casos-de-uso/autenticacao/alterar-senha'
import { MarcaMissoes, NomeMissoes } from '@/presentation/componentes/layout/marca'
import { AvisoErro } from '@/presentation/componentes/ui/aviso'
import { Botao } from '@/presentation/componentes/ui/botao'
import { CampoSenhaOculta } from '@/presentation/componentes/ui/campo-senha-oculta'
import { CampoTexto, GrupoCampo } from '@/presentation/componentes/ui/campos'
import { useCasosDeUso } from '@/presentation/contexto/casos-de-uso'

/** Moldura das telas públicas de senha: a marca, o título e um painel estreito ao centro. */
function TelaPublica({ titulo, descricao, children }: { titulo: string; descricao: string; children: ReactNode }) {
  return (
    <main className="flex min-h-dvh items-start justify-center bg-chao px-4 pt-16 pb-10 sm:items-center sm:pt-10">
      <div className="w-full max-w-[420px]">
        <div className="mb-6 flex items-center gap-3">
          <MarcaMissoes sobreClaro />
          <NomeMissoes sobreClaro className="text-base" />
        </div>
        <section className="rounded-xl border border-borda bg-superficie p-6">
          <h1 className="font-titulo text-titulo font-semibold tracking-titulo text-texto-forte">{titulo}</h1>
          <p className="mt-1 mb-5 text-sm text-suave">{descricao}</p>
          {children}
        </section>
        <p className="mt-4 text-center text-sm">
          <Link to="/login" className="font-medium text-acao hover:underline">
            Voltar para o login
          </Link>
        </p>
      </div>
    </main>
  )
}

/** Pede o link de redefinição. A resposta é sempre a mesma, exista ou não o cadastro. */
export function PaginaRecuperarSenha() {
  const { recuperacao } = useCasosDeUso().integracoes
  const [identificador, setIdentificador] = useState('')
  const pedido = useMutation({ mutationFn: (valor: string) => recuperacao.solicitar(valor) })

  if (pedido.isSuccess) {
    return (
      <TelaPublica titulo="Confira seu e-mail" descricao="O link vale por 30 minutos e só pode ser usado uma vez.">
        <p role="status" className="flex items-start gap-2.5 rounded-md bg-acao-suave px-3.5 py-3 text-sm text-texto-forte">
          <MailCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
          Se houver um cadastro com esse usuário ou e-mail, enviamos um link para criar uma nova senha. Não chegou?
          Olhe a caixa de spam ou fale com a coordenação.
        </p>
      </TelaPublica>
    )
  }

  return (
    <TelaPublica titulo="Recuperar a senha" descricao="Informe seu usuário ou o e-mail cadastrado. Enviaremos um link para criar uma nova senha.">
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (!pedido.isPending) pedido.mutate(identificador)
        }}
      >
        {pedido.isError && <AvisoErro erro={pedido.error} />}
        <GrupoCampo rotulo="Usuário ou e-mail" obrigatorio>
          {(a11y) => (
            <CampoTexto
              {...a11y}
              autoComplete="username"
              autoCapitalize="none"
              autoFocus
              value={identificador}
              onChange={(e) => setIdentificador(e.target.value)}
            />
          )}
        </GrupoCampo>
        <Botao type="submit" largo disabled={pedido.isPending} aria-busy={pedido.isPending}>
          {pedido.isPending ? 'Enviando…' : 'Enviar link'}
        </Botao>
      </form>
    </TelaPublica>
  )
}

/** Cria a nova senha a partir do link recebido por e-mail (?token=…). */
export function PaginaRedefinirSenha() {
  const { recuperacao } = useCasosDeUso().integracoes
  const token = useSearchParams()[0].get('token') ?? ''
  const [novaSenha, setNovaSenha] = useState('')
  const [confirmacao, setConfirmacao] = useState('')
  const redefinicao = useMutation({
    mutationFn: () => recuperacao.redefinir(token, novaSenha, confirmacao),
  })

  if (redefinicao.isSuccess) {
    return (
      <TelaPublica titulo="Senha alterada" descricao="Use a nova senha para entrar. As sessões abertas com a senha antiga foram encerradas.">
        <Botao comoFilho largo>
          <Link to="/login">Entrar</Link>
        </Botao>
      </TelaPublica>
    )
  }

  return (
    <TelaPublica titulo="Criar nova senha" descricao={MENSAGEM_REGRA_SENHA}>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (!redefinicao.isPending) redefinicao.mutate()
        }}
      >
        {!token && <AvisoErro>Link incompleto. Abra de novo o link do e-mail ou peça um novo.</AvisoErro>}
        {redefinicao.isError && <AvisoErro erro={redefinicao.error} />}
        <GrupoCampo rotulo="Nova senha" obrigatorio>
          {(a11y) => (
            <CampoSenhaOculta
              {...a11y}
              autoComplete="new-password"
              autoFocus
              value={novaSenha}
              onChange={(e) => setNovaSenha(e.target.value)}
            />
          )}
        </GrupoCampo>
        <GrupoCampo rotulo="Repita a nova senha" obrigatorio>
          {(a11y) => (
            <CampoSenhaOculta
              {...a11y}
              autoComplete="new-password"
              value={confirmacao}
              onChange={(e) => setConfirmacao(e.target.value)}
            />
          )}
        </GrupoCampo>
        <Botao type="submit" largo disabled={redefinicao.isPending || !token} aria-busy={redefinicao.isPending}>
          {redefinicao.isPending ? 'Salvando…' : 'Salvar nova senha'}
        </Botao>
        {redefinicao.isError && (
          <p className="text-center text-sm">
            <Link to="/recuperar-senha" className="font-medium text-acao hover:underline">
              Pedir um novo link
            </Link>
          </p>
        )}
      </form>
    </TelaPublica>
  )
}
