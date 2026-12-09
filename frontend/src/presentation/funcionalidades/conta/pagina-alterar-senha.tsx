import { useMutation } from '@tanstack/react-query'
import { KeyRound } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'

import { ErroRegraNegocio, ErroValidacao } from '@/application/erros'
import type { TrocaDeSenha } from '@/application/casos-de-uso/autenticacao/alterar-senha'
import { CabecalhoPagina } from '@/presentation/componentes/cabecalho-pagina'
import { CartaoResumo, LayoutFormulario } from '@/presentation/componentes/layout-formulario'
import { AvisoErro } from '@/presentation/componentes/ui/aviso'
import { Botao } from '@/presentation/componentes/ui/botao'
import { CampoSenhaOculta } from '@/presentation/componentes/ui/campo-senha-oculta'
import { GrupoCampo } from '@/presentation/componentes/ui/campos'
import { Cartao, DescricaoCartao, TituloCartao } from '@/presentation/componentes/ui/cartao'
import { useCasosDeUso } from '@/presentation/contexto/casos-de-uso'
import { useSessao } from '@/presentation/contexto/sessao'

import { CampoSenha } from '../usuarios/campo-senha'

type Campo = keyof TrocaDeSenha

const VAZIO: TrocaDeSenha = { senhaAtual: '', novaSenha: '', confirmacao: '' }

/**
 * Troca da própria senha (PUT /usuarios/me/senha), liberada aos quatro perfis.
 * A API devolve um token novo; a sessão segue aberta com ele.
 */
export function PaginaAlterarSenha() {
  const { alterarSenha } = useCasosDeUso().autenticacao
  const usuario = useSessao()?.usuario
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
      <CabecalhoPagina
        titulo="Alterar minha senha"
        descricao="A nova senha passa a valer na hora, em todos os aparelhos."
      />
      <form noValidate onSubmit={enviar}>
        <LayoutFormulario
          resumo={
            <CartaoResumo titulo="Sua conta">
              <p className="text-sm text-texto">
                Entrando como <strong className="text-texto-forte">{usuario?.nome}</strong>.
              </p>
              <p className="mt-2 text-sm text-suave">
                Depois da troca, os outros aparelhos conectados com a senha antiga precisam entrar
                de novo.
              </p>
            </CartaoResumo>
          }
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
          <Cartao aria-labelledby="titulo-senha" className="flex flex-col gap-4">
            <TituloCartao id="titulo-senha" icone={KeyRound}>
              Senha
            </TituloCartao>
            <DescricaoCartao>
              Confirme a senha atual e escolha uma nova, seguindo a regra abaixo.
            </DescricaoCartao>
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
          </Cartao>
        </LayoutFormulario>
      </form>
    </>
  )
}
