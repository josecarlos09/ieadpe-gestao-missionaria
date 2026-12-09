import { zodResolver } from '@hookform/resolvers/zod'
import { CircleDot, KeyRound, ShieldCheck, UserRound } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'

import type { Usuario } from '@/domain/entidades/usuario'
import { AvisoRascunho } from '@/presentation/componentes/aviso-rascunho'
import { CabecalhoPagina } from '@/presentation/componentes/cabecalho-pagina'
import {
  CartaoResumo,
  LayoutFormulario,
  LinhaResumo,
  LinhasResumo,
} from '@/presentation/componentes/layout-formulario'
import { DESCRICAO_STATUS_USUARIO, ROTULO_PERFIL } from '@/presentation/componentes/rotulos-status'
import { SeloUsuario } from '@/presentation/componentes/selos-status'
import { AvisoErro } from '@/presentation/componentes/ui/aviso'
import { Botao } from '@/presentation/componentes/ui/botao'
import { CampoTexto, GrupoCampo } from '@/presentation/componentes/ui/campos'
import { Cartao, DescricaoCartao, TituloCartao } from '@/presentation/componentes/ui/cartao'
import { EsqueletoFormulario } from '@/presentation/componentes/ui/esqueleto'
import { useConfirmar } from '@/presentation/contexto/confirmacao'
import { useSessao } from '@/presentation/contexto/sessao'
import { cn } from '@/presentation/lib/cn'
import { aplicarErrosNoFormulario, avisarErro } from '@/presentation/lib/erros'
import { formatarData } from '@/presentation/lib/formatadores'
import { gerarSenha } from '@/presentation/lib/gerar-senha'
import { useRascunho } from '@/presentation/lib/rascunho'

import { CampoSenha } from './campo-senha'
import {
  useAlterarStatusUsuario,
  useRedefinirSenhaUsuario,
  useSalvarUsuario,
  useUsuario,
} from './consultas-usuarios'
import {
  CAMPOS_FORMULARIO_USUARIO,
  esquemaUsuario,
  paraDadosUsuario,
  paraValoresUsuario,
  VALORES_INICIAIS_USUARIO,
  type ValoresUsuario,
} from './esquema-usuario'
import { type AcessoCriado, FolhaAcessoCriado } from './folha-acesso-criado'
import { O_QUE_O_PERFIL_FAZ, PERFIS } from './perfis'

/**
 * Cadastro (/usuarios/novo) e edição (/usuarios/:id/editar) de um acesso ao sistema.
 * Na edição, situação e senha têm ações próprias (com confirmação); na própria conta, perfil e situação ficam
 * travados (a API também recusa).
 */
export function PaginaFormularioUsuario() {
  const { id } = useParams()
  const editando = Boolean(id)
  const navegar = useNavigate()
  const sessao = useSessao()
  const souEu = editando && id === sessao?.usuario.id
  const usuario = useUsuario(id)
  const salvar = useSalvarUsuario(
    id && usuario.data ? { id, versao: usuario.data.versao } : undefined,
  )
  const [acessoCriado, setAcessoCriado] = useState<{ acesso: AcessoCriado; titulo: string }>()

  const esquema = useMemo(() => esquemaUsuario(editando), [editando])
  const formulario = useForm<ValoresUsuario>({
    mode: 'onTouched',
    resolver: zodResolver(esquema),
    defaultValues: VALORES_INICIAIS_USUARIO,
  })
  const { errors } = formulario.formState
  const senha = useWatch({ control: formulario.control, name: 'senha' })

  // Rascunho automático: sair para outra tela (ou recarregar) não perde o que foi digitado. A senha nunca é guardada.
  const rascunho = useRascunho({
    chave: `usuario:${id ?? 'novo'}`,
    formulario,
    pronto: !editando || Boolean(usuario.data),
    valoresIniciais: usuario.data ? paraValoresUsuario(usuario.data) : undefined,
    versao: usuario.data?.atualizadoEm.toISOString(),
    ignorar: ['senha'],
  })

  function enviar(valores: ValoresUsuario) {
    salvar.mutate(paraDadosUsuario(valores, editando), {
      onSuccess: (salvo) => {
        rascunho.concluir()
        if (!editando) {
          setAcessoCriado({
            acesso: { login: salvo.login, senha: valores.senha },
            titulo: 'Acesso criado',
          })
          return
        }
        toast.success('Usuário atualizado.')
        navegar('/usuarios')
      },
      onError: (erro) =>
        aplicarErrosNoFormulario(erro, formulario.setError, CAMPOS_FORMULARIO_USUARIO),
    })
  }

  if (editando && usuario.isError)
    return (
      <AvisoErro
        erro={usuario.error}
        aoTentarDeNovo={() => void usuario.refetch()}
        tentando={usuario.isFetching}
      />
    )
  if (editando && usuario.isPending) return <EsqueletoFormulario campos={3} />

  const campo = formulario.register
  return (
    <>
      <CabecalhoPagina
        titulo={editando ? (souEu ? 'Minha conta' : 'Editar usuário') : 'Novo usuário'}
        descricao={
          editando
            ? usuario.data?.nome
            : 'Crie o acesso de alguém. O perfil define o que a pessoa vê e pode fazer.'
        }
      />
      <form noValidate onSubmit={formulario.handleSubmit(enviar)}>
        <LayoutFormulario
          resumo={<ResumoUsuario usuario={usuario.data} />}
          erro={salvar.isError ? salvar.error : undefined}
          acoes={
            <>
              <Botao type="submit" disabled={salvar.isPending} aria-busy={salvar.isPending}>
                {salvar.isPending ? 'Salvando…' : editando ? 'Salvar alterações' : 'Criar acesso'}
              </Botao>
              <Botao comoFilho variante="contorno">
                <Link viewTransition to="/usuarios">
                  Cancelar
                </Link>
              </Botao>
            </>
          }
        >
          <AvisoRascunho rascunho={rascunho} />

          <Cartao aria-labelledby="titulo-identificacao" className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <TituloCartao id="titulo-identificacao" icone={UserRound}>
                Identificação
              </TituloCartao>
            </div>
            <GrupoCampo
              rotulo="Login"
              obrigatorio
              erro={errors.login?.message}
              dica="É com ele que a pessoa entra no sistema. Ex.: maria.silva"
            >
              {(a11y) => (
                <CampoTexto
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  {...a11y}
                  {...campo('login')}
                />
              )}
            </GrupoCampo>
            <GrupoCampo rotulo="Nome completo" obrigatorio erro={errors.nome?.message}>
              {(a11y) => <CampoTexto autoComplete="off" {...a11y} {...campo('nome')} />}
            </GrupoCampo>
            <GrupoCampo
              rotulo="E-mail"
              erro={errors.email?.message}
              dica="Opcional."
              className="sm:col-span-2"
            >
              {(a11y) => (
                <CampoTexto type="email" autoComplete="off" {...a11y} {...campo('email')} />
              )}
            </GrupoCampo>
            {!editando && (
              <GrupoCampo
                rotulo="Senha do primeiro acesso"
                obrigatorio
                erro={errors.senha?.message}
                className="sm:col-span-2"
              >
                {(a11y) => (
                  <CampoSenha
                    valor={senha ?? ''}
                    aoGerar={(nova) =>
                      formulario.setValue('senha', nova, {
                        shouldDirty: true,
                        shouldValidate: true,
                      })
                    }
                    {...a11y}
                    {...campo('senha')}
                  />
                )}
              </GrupoCampo>
            )}
          </Cartao>

          <Cartao aria-labelledby="titulo-perfil" className="grid gap-3">
            <div>
              <TituloCartao id="titulo-perfil" icone={ShieldCheck}>
                Perfil
              </TituloCartao>
              <DescricaoCartao className="mt-0.5">
                {souEu
                  ? 'Para mudar o seu perfil, peça a outra pessoa da administração.'
                  : 'O que a pessoa vê e pode fazer no sistema.'}
              </DescricaoCartao>
            </div>
            {souEu && usuario.data ? (
              <p className="rounded-lg border border-borda bg-gelo px-4 py-3">
                <span className="font-semibold text-texto-forte">
                  {ROTULO_PERFIL[usuario.data.perfil]}
                </span>
                <span className="block text-sm text-suave">
                  {O_QUE_O_PERFIL_FAZ[usuario.data.perfil]}
                </span>
              </p>
            ) : (
              <fieldset
                aria-labelledby="titulo-perfil"
                aria-describedby={errors.perfil ? 'erro-perfil' : undefined}
                className="grid gap-2 sm:grid-cols-2"
              >
                {PERFIS.map((opcao) => (
                  <label
                    key={opcao}
                    className={cn(
                      'flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-borda-campo bg-superficie p-3.5 transition-colors hover:bg-gelo',
                      'has-[:checked]:border-acao has-[:checked]:bg-acao-suave has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-acao/40',
                    )}
                  >
                    <input
                      type="radio"
                      value={opcao}
                      className="mt-0.5 size-5 shrink-0 accent-acao"
                      {...campo('perfil')}
                    />
                    <span>
                      <span className="block font-semibold text-texto-forte">
                        {ROTULO_PERFIL[opcao]}
                      </span>
                      <span className="block text-sm text-suave">{O_QUE_O_PERFIL_FAZ[opcao]}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
            )}
            {errors.perfil && (
              <p id="erro-perfil" className="text-sm font-medium text-perigo">
                {errors.perfil.message}
              </p>
            )}
          </Cartao>

          {editando && usuario.data && !souEu && (
            <AcoesDeAcesso
              usuario={usuario.data}
              aoRedefinir={(novaSenha) =>
                setAcessoCriado({
                  acesso: { login: usuario.data.login, senha: novaSenha },
                  titulo: 'Senha redefinida',
                })
              }
            />
          )}
          {souEu && (
            <Cartao className="grid gap-2">
              <TituloCartao icone={CircleDot}>Situação</TituloCartao>
              <p className="text-corpo text-suave">
                Sua conta está ativa. Ninguém consegue desativar a própria conta. Para trocar a sua
                senha, use{' '}
                <Link
                  viewTransition
                  to="/minha-senha"
                  className="font-semibold text-tinta underline"
                >
                  Alterar minha senha
                </Link>
                .
              </p>
            </Cartao>
          )}
        </LayoutFormulario>
      </form>

      {acessoCriado && (
        <FolhaAcessoCriado
          acesso={acessoCriado.acesso}
          titulo={acessoCriado.titulo}
          aoFechar={() => {
            if (!editando) navegar('/usuarios')
            setAcessoCriado(undefined)
          }}
        />
      )}
    </>
  )
}

/** Inativar/reativar e redefinir senha: ações imediatas, cada uma com confirmação e registro na auditoria. */
function AcoesDeAcesso({
  usuario,
  aoRedefinir,
}: {
  usuario: Usuario
  aoRedefinir: (senha: string) => void
}) {
  const confirmar = useConfirmar()
  const alterarStatus = useAlterarStatusUsuario()
  const redefinir = useRedefinirSenhaUsuario()
  const ativo = usuario.status === 'ATIVO'

  async function mudarSituacao() {
    const ok = await confirmar(
      ativo
        ? {
            titulo: `Inativar o acesso de “${usuario.nome}”?`,
            mensagem:
              'A pessoa sai do sistema na hora e não consegue mais entrar. O histórico dela continua preservado.',
            acao: 'Inativar',
            perigo: true,
          }
        : {
            titulo: `Reativar o acesso de “${usuario.nome}”?`,
            mensagem: 'A pessoa volta a entrar com a senha que já tinha.',
            acao: 'Reativar',
          },
    )
    if (!ok) return
    alterarStatus.mutate(
      { id: usuario.id, status: ativo ? 'INATIVO' : 'ATIVO' },
      {
        onSuccess: () => toast.success(ativo ? 'Acesso inativado.' : 'Acesso reativado.'),
        onError: avisarErro,
      },
    )
  }

  async function redefinirSenha() {
    const ok = await confirmar({
      titulo: `Redefinir a senha de “${usuario.nome}”?`,
      mensagem:
        'O sistema gera uma senha nova e encerra as sessões abertas da pessoa. Você vai ver a senha para repassar.',
      acao: 'Redefinir',
    })
    if (!ok) return
    const novaSenha = gerarSenha()
    redefinir.mutate(
      { id: usuario.id, novaSenha },
      { onSuccess: () => aoRedefinir(novaSenha), onError: avisarErro },
    )
  }

  return (
    <Cartao className="grid gap-4">
      <TituloCartao icone={KeyRound}>Acesso</TituloCartao>
      {alterarStatus.isError && <AvisoErro erro={alterarStatus.error} />}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="flex items-center gap-2 font-semibold text-texto-forte">
            Situação <SeloUsuario status={usuario.status} />
          </p>
          <DescricaoCartao className="mt-0.5">
            {DESCRICAO_STATUS_USUARIO[usuario.status]}
          </DescricaoCartao>
        </div>
        <Botao
          variante={ativo ? 'perigo-contorno' : 'secundario'}
          onClick={mudarSituacao}
          disabled={alterarStatus.isPending}
        >
          {ativo ? 'Inativar acesso' : 'Reativar acesso'}
        </Botao>
      </div>
      <div className="flex flex-col gap-3 border-t border-borda pt-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-semibold text-texto-forte">Senha</p>
          <DescricaoCartao className="mt-0.5">
            Para quando a pessoa esquecer a senha.
          </DescricaoCartao>
        </div>
        <Botao variante="secundario" onClick={redefinirSenha} disabled={redefinir.isPending}>
          Redefinir senha
        </Botao>
      </div>
    </Cartao>
  )
}

/** No cadastro, o que acontece depois de criar o acesso; na edição, como a pessoa está hoje. */
function ResumoUsuario({ usuario }: { usuario?: Usuario }) {
  if (!usuario) {
    return (
      <CartaoResumo titulo="Como funciona">
        <DescricaoCartao>
          Depois de criar, a tela mostra o login e a senha para você passar à pessoa. A senha só
          aparece ali.
        </DescricaoCartao>
      </CartaoResumo>
    )
  }
  return (
    <CartaoResumo titulo="Como está agora">
      <LinhasResumo>
        <LinhaResumo rotulo="Login">{usuario.login}</LinhaResumo>
        <LinhaResumo rotulo="Perfil">{ROTULO_PERFIL[usuario.perfil]}</LinhaResumo>
        <LinhaResumo rotulo="Situação">
          <SeloUsuario status={usuario.status} />
        </LinhaResumo>
        <LinhaResumo rotulo="Cadastrado em">
          <span className="numeros">{formatarData(usuario.criadoEm)}</span>
        </LinhaResumo>
      </LinhasResumo>
    </CartaoResumo>
  )
}
