import { useMutation } from '@tanstack/react-query'
import { type FormEvent, useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'

import { ErroRegraNegocio, ErroValidacao } from '@/application/erros'
import type { TrocaDeSenha } from '@/application/casos-de-uso/autenticacao/alterar-senha'
import {
  CartaoResumo,
  LayoutFormulario,
  SecaoFormulario,
} from '@/presentation/componentes/layout-formulario'
import { AvisoErro } from '@/presentation/componentes/ui/aviso'
import { Botao } from '@/presentation/componentes/ui/botao'
import { CampoSenhaOculta } from '@/presentation/componentes/ui/campo-senha-oculta'
import { GrupoCampo } from '@/presentation/componentes/ui/campos'
import { useCasosDeUso } from '@/presentation/contexto/casos-de-uso'

import { CampoSenha } from '../usuarios/campo-senha'

type Campo = keyof TrocaDeSenha

const VAZIO: TrocaDeSenha = { senhaAtual: '', novaSenha: '', confirmacao: '' }

/**
 * Troca da própria senha (PUT /usuarios/me/senha), liberada aos quatro perfis.
 * A API devolve um token novo; a sessão segue aberta com ele.
 */
export function PaginaAlterarSenha() {
  const { alterarSenha } = useCasosDeUso().autenticacao
  const navegar = useNavigate()
  const [valores, setValores] = useState<TrocaDeSenha>(VAZIO)
  const [erros, setErros] = useState<Partial<Record<Campo, string>>>({})

  const envio = useMutation({
    mutationFn: (troca: TrocaDeSenha) => alterarSenha.executar(troca),
    onSuccess: () => {
      toast.success('Senha alterada. Use a nova senha no próximo acesso.')
      navegar('/')
    },
    onError: (erro) => {
      if (erro instanceof ErroValidacao && Object.keys(erro.campos).length > 0) {
        setErros(erro.campos as Partial<Record<Campo, string>>)
      } else if (erro instanceof ErroRegraNegocio && /senha atual/i.test(erro.message)) {
        // "A SENHA ATUAL ESTÁ INCORRETA." (400 da API) vai para o campo certo.
        setErros({ senhaAtual: 'A senha atual não confere.' })
      }
    },
  })

  function mudar(campo: Campo, valor: string) {
    setValores((atual) => ({ ...atual, [campo]: valor }))
    setErros((atual) => ({ ...atual, [campo]: undefined }))
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    setErros({})
    envio.mutate(valores)
  }

  const erroGeral =
    envio.error &&
    !(envio.error instanceof ErroValidacao && Object.keys(envio.error.campos).length > 0) &&
    !(envio.error instanceof ErroRegraNegocio && /senha atual/i.test(envio.error.message))
      ? envio.error
      : undefined

  return (
    <>
      <form noValidate onSubmit={enviar}>
        <LayoutFormulario
          titulo="Alterar minha senha"
          descricao="A nova senha passa a valer na hora, em todos os aparelhos."
          resumo={<ComoUsar />}
          acoes={
            <>
              <Botao type="submit" disabled={envio.isPending}>
                {envio.isPending ? 'Salvando…' : 'Salvar nova senha'}
              </Botao>
              <Botao type="button" variante="contorno" onClick={() => navegar(-1)}>
                Cancelar
              </Botao>
            </>
          }
        >
          {erroGeral && <AvisoErro erro={erroGeral} />}
          <SecaoFormulario titulo="Senha atual" descricao="Para confirmar que é você.">
            <GrupoCampo rotulo="Senha atual" erro={erros.senhaAtual} obrigatorio>
              {(a11y) => (
                <CampoSenhaOculta
                  {...a11y}
                  autoComplete="current-password"
                  value={valores.senhaAtual}
                  onChange={(e) => mudar('senhaAtual', e.target.value)}
                />
              )}
            </GrupoCampo>
          </SecaoFormulario>
          <SecaoFormulario
            titulo="Nova senha"
            descricao="Escolha uma nova, seguindo a regra abaixo do campo, e repita para conferir."
          >
            <GrupoCampo rotulo="Nova senha" erro={erros.novaSenha} obrigatorio>
              {(a11y) => (
                <CampoSenha
                  {...a11y}
                  autoComplete="new-password"
                  valor={valores.novaSenha}
                  value={valores.novaSenha}
                  onChange={(e) => mudar('novaSenha', e.target.value)}
                  aoGerar={(nova) => {
                    mudar('novaSenha', nova)
                    mudar('confirmacao', nova)
                  }}
                />
              )}
            </GrupoCampo>
            <GrupoCampo rotulo="Repita a nova senha" erro={erros.confirmacao} obrigatorio>
              {(a11y) => (
                <CampoSenhaOculta
                  {...a11y}
                  autoComplete="new-password"
                  value={valores.confirmacao}
                  onChange={(e) => mudar('confirmacao', e.target.value)}
                />
              )}
            </GrupoCampo>
          </SecaoFormulario>
        </LayoutFormulario>
      </form>
    </>
  )
}

/** "Como usar", no painel: os passos, a regra da nova senha e os cuidados de segurança. */
function ComoUsar() {
  return (
    <CartaoResumo titulo="Como usar">
      <div className="flex flex-col gap-4 pt-2 text-sm text-texto">
        <ol className="flex list-decimal flex-col gap-1.5 pl-5 marker:text-suave">
          <li>Digite a senha que você usa hoje, para confirmar que é você.</li>
          <li>Escolha a nova senha, seguindo a regra abaixo.</li>
          <li>Repita a nova senha, para conferir que não houve erro de digitação.</li>
          <li>Salve. Os outros aparelhos conectados vão pedir para entrar de novo.</li>
        </ol>
        <div className="flex flex-col gap-1.5">
          <p className="font-semibold text-texto-forte">A nova senha precisa ter</p>
          <ul className="flex list-disc flex-col gap-1 pl-5 marker:text-suave">
            <li>Pelo menos 8 caracteres, sem espaço</li>
            <li>Letras e números</li>
            <li>Diferente da senha atual</li>
          </ul>
        </div>
        <p>
          A senha é pessoal: não a compartilhe nem a anote em lugar à vista. A Secretaria nunca pede
          a sua senha por telefone ou mensagem.
        </p>
      </div>
    </CartaoResumo>
  )
}
