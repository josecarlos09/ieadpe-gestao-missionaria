import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'

import type { Agente, CadastroApoio } from '@/domain/entidades/gestao'
import {
  CartaoResumo,
  LayoutFormulario,
  LinhaResumo,
  LinhasResumo,
  SecaoFormulario,
} from '@/presentation/componentes/layout-formulario'
import { SeloAgente } from '@/presentation/componentes/selos-status'
import { AvisoErro } from '@/presentation/componentes/ui/aviso'
import { Botao } from '@/presentation/componentes/ui/botao'
import {
  AreaTexto,
  CampoCpf,
  CampoTelefone,
  CampoTexto,
  GrupoCampo,
  Selecao,
} from '@/presentation/componentes/ui/campos'
import { EsqueletoFormulario } from '@/presentation/componentes/ui/esqueleto'
import { aplicarErrosNoFormulario } from '@/presentation/lib/erros'
import { formatarData } from '@/presentation/lib/formatadores'

import { useAgente, useSalvarAgente, useTodosApoio } from '../gestao/consultas-gestao'
import { CampoSenha } from '../usuarios/campo-senha'
import { type AcessoCriado, FolhaAcessoCriado } from '../usuarios/folha-acesso-criado'
import {
  CAMPOS_FORMULARIO_AGENTE,
  esquemaAgente,
  paraDadosAgente,
  paraValoresAgente,
  VALORES_INICIAIS_AGENTE,
  type ValoresAgente,
} from './esquema-agente'

/**
 * Cadastro (/agentes/novo) e edição (/agentes/:id/editar) do agente missionário. A área vem da congregação
 * escolhida (só uma congregação antiga, ainda sem área, deixa escolher a área à mão). O acesso ao sistema é opcional e só nasce aqui no cadastro (depois, pelo detalhe).
 */
export function PaginaFormularioAgente() {
  const { id } = useParams()
  const editando = Boolean(id)
  const navegar = useNavigate()
  const agente = useAgente(id)
  const salvar = useSalvarAgente(id && agente.data ? { id, versao: agente.data.versao } : undefined)
  const areas = useTodosApoio('areas', true)
  const congregacoes = useTodosApoio('congregacoes', true)
  const [acessoCriado, setAcessoCriado] = useState<{ acesso: AcessoCriado; agenteId: string }>()

  const formulario = useForm<ValoresAgente>({
    mode: 'onTouched',
    resolver: zodResolver(esquemaAgente),
    defaultValues: VALORES_INICIAIS_AGENTE,
  })
  const { errors } = formulario.formState
  const criarAcesso = useWatch({ control: formulario.control, name: 'criarAcesso' })
  const senha = useWatch({ control: formulario.control, name: 'senha' })
  const congregacaoId = useWatch({ control: formulario.control, name: 'congregacaoId' })
  const areaDaCongregacao = congregacoes.data?.find((c) => c.id === congregacaoId)?.area

  // Escolher a congregação define a área: a API recusa agente numa congregação de outra área.
  useEffect(() => {
    if (areaDaCongregacao && formulario.getValues('areaId') !== areaDaCongregacao.id) {
      formulario.setValue('areaId', areaDaCongregacao.id, {
        shouldDirty: true,
        shouldValidate: true,
      })
    }
  }, [areaDaCongregacao, formulario])

  useEffect(() => {
    if (agente.data) formulario.reset(paraValoresAgente(agente.data))
  }, [agente.data, formulario])

  function enviar(valores: ValoresAgente) {
    salvar.mutate(paraDadosAgente(valores), {
      onSuccess: (salvo) => {
        if (!editando && valores.criarAcesso) {
          setAcessoCriado({
            acesso: { login: valores.login.trim(), senha: valores.senha },
            agenteId: salvo.id,
          })
          return
        }
        toast.success(editando ? 'Cadastro atualizado.' : `${salvo.nome} cadastrado.`)
        navegar(`/agentes/${salvo.id}`)
      },
      onError: (erro) =>
        aplicarErrosNoFormulario(erro, formulario.setError, CAMPOS_FORMULARIO_AGENTE),
    })
  }

  if (editando && agente.isError)
    return (
      <AvisoErro
        erro={agente.error}
        aoTentarDeNovo={() => void agente.refetch()}
        tentando={agente.isFetching}
      />
    )
  if (editando && agente.isPending) return <EsqueletoFormulario campos={5} />

  const campo = formulario.register
  const voltar = editando ? `/agentes/${id}` : '/agentes'
  return (
    <>
      <form noValidate onSubmit={formulario.handleSubmit(enviar)}>
        <LayoutFormulario
          titulo={editando ? 'Editar agente' : 'Novo agente missionário'}
          descricao={
            editando
              ? agente.data?.nome
              : 'Dados pessoais, a congregação e a área onde o agente atua.'
          }
          resumo={agente.data && <ResumoAgente agente={agente.data} />}
          erro={salvar.isError ? salvar.error : undefined}
          acoes={
            <>
              <Botao type="submit" disabled={salvar.isPending} aria-busy={salvar.isPending}>
                {salvar.isPending
                  ? 'Salvando…'
                  : editando
                    ? 'Salvar alterações'
                    : 'Cadastrar agente'}
              </Botao>
              <Botao comoFilho variante="contorno">
                <Link viewTransition to={voltar}>
                  Cancelar
                </Link>
              </Botao>
            </>
          }
        >
          <SecaoFormulario
            titulo="Dados pessoais"
            descricao="Quem é o agente e como falar com ele."
            colunas={2}
          >
            <GrupoCampo
              rotulo="Nome completo"
              obrigatorio
              erro={errors.nome?.message}
              className="sm:col-span-2"
            >
              {(a11y) => <CampoTexto autoComplete="off" {...a11y} {...campo('nome')} />}
            </GrupoCampo>
            <GrupoCampo rotulo="CPF" erro={errors.cpf?.message}>
              {(a11y) => <CampoCpf {...a11y} {...campo('cpf')} />}
            </GrupoCampo>
            <GrupoCampo rotulo="Telefone" erro={errors.telefone?.message} dica="Com DDD.">
              {(a11y) => <CampoTelefone {...a11y} {...campo('telefone')} />}
            </GrupoCampo>
            <GrupoCampo rotulo="E-mail" erro={errors.email?.message}>
              {(a11y) => (
                <CampoTexto
                  type="email"
                  autoComplete="off"
                  data-sensivel
                  {...a11y}
                  {...campo('email')}
                />
              )}
            </GrupoCampo>
            <GrupoCampo
              rotulo="Data de cadastro"
              erro={errors.dataCadastro?.message}
              dica={editando ? undefined : 'Vazio = hoje.'}
            >
              {(a11y) => <CampoTexto type="date" {...a11y} {...campo('dataCadastro')} />}
            </GrupoCampo>
          </SecaoFormulario>

          <SecaoFormulario
            titulo="Vínculo"
            colunas={2}
            descricao={
              <>
                Onde o agente atua. A área vem da congregação. Faltando opção? Cadastre em{' '}
                <Link
                  viewTransition
                  to="/areas-congregacoes"
                  className="font-semibold text-tinta underline"
                >
                  Áreas e Congregações
                </Link>
                .
              </>
            }
          >
            <EscolhaApoio
              rotulo="Congregação"
              erro={errors.congregacaoId?.message}
              opcoes={congregacoes.data}
              atual={agente.data?.congregacao}
              registro={campo('congregacaoId')}
            />
            {areaDaCongregacao ? (
              <GrupoCampo rotulo="Área" dica="Definida pela congregação.">
                {(a11y) => (
                  <>
                    <CampoTexto
                      {...a11y}
                      value={areaDaCongregacao.nome}
                      readOnly
                      className="bg-gelo"
                    />
                    <input type="hidden" {...campo('areaId')} />
                  </>
                )}
              </GrupoCampo>
            ) : (
              <EscolhaApoio
                rotulo="Área"
                erro={errors.areaId?.message}
                opcoes={areas.data}
                atual={agente.data?.area}
                registro={campo('areaId')}
              />
            )}
            <GrupoCampo
              rotulo="Observações"
              erro={errors.observacoes?.message}

              className="sm:col-span-2"
            >
              {(a11y) => <AreaTexto rows={3} maxLength={500} {...a11y} {...campo('observacoes')} />}
            </GrupoCampo>
          </SecaoFormulario>

          {!editando && (
            <SecaoFormulario
              titulo="Acesso ao sistema"
              descricao="Opcional. Com acesso, o agente consulta os próprios talões e contribuições; nunca lança nada."
            >
              <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-borda-campo p-3.5 has-[:checked]:border-acao has-[:checked]:bg-acao-suave">
                <input type="checkbox" className="size-5 accent-acao" {...campo('criarAcesso')} />
                <span className="font-semibold text-texto-forte">Criar acesso ao sistema</span>
              </label>
              {criarAcesso && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <GrupoCampo
                    rotulo="Login"
                    obrigatorio
                    erro={errors.login?.message}
                    dica="Ex.: maria.dores"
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
                  <GrupoCampo
                    rotulo="Senha inicial"
                    obrigatorio
                    erro={errors.senha?.message}
                    className="sm:col-span-2"
                  >
                    {(a11y) => (
                      <CampoSenha
                        valor={senha}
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
                </div>
              )}
            </SecaoFormulario>
          )}
        </LayoutFormulario>
      </form>

      {acessoCriado && (
        <FolhaAcessoCriado
          acesso={acessoCriado.acesso}
          aoFechar={() => navegar(`/agentes/${acessoCriado.agenteId}`)}
        />
      )}
    </>
  )
}

/**
 * Select de área ou congregação. Só as ativas aparecem; numa edição em que a atual foi inativada, ela continua
 * listada (marcada) para o formulário não trocar sozinho.
 */
function EscolhaApoio({
  rotulo,
  erro,
  opcoes,
  atual,
  registro,
}: {
  rotulo: string
  erro?: string
  opcoes?: CadastroApoio[]
  atual?: { id: string; nome: string }
  registro: ReturnType<ReturnType<typeof useForm<ValoresAgente>>['register']>
}) {
  const lista = opcoes ?? []
  const atualInativa = atual && !lista.some((o) => o.id === atual.id)
  return (
    <GrupoCampo rotulo={rotulo} obrigatorio erro={erro}>
      {(a11y) => (
        <Selecao {...a11y} {...registro} disabled={!opcoes}>
          <option value="">{opcoes ? 'Escolha…' : 'Carregando…'}</option>
          {atualInativa && <option value={atual.id}>{atual.nome} (inativa)</option>}
          {lista.map((opcao) => (
            <option key={opcao.id} value={opcao.id}>
              {opcao.nome}
            </option>
          ))}
        </Selecao>
      )}
    </GrupoCampo>
  )
}

function ResumoAgente({ agente }: { agente: Agente }) {
  return (
    <CartaoResumo titulo="Como está agora">
      <LinhasResumo>
        <LinhaResumo rotulo="Situação">
          <SeloAgente situacao={agente.situacao} />
        </LinhaResumo>
        <LinhaResumo rotulo="Talões em mãos">
          <span className="numeros">{agente.quantidadeTaloesComAgente}</span>
        </LinhaResumo>
        <LinhaResumo rotulo="Acesso">{agente.usuarioLogin ?? 'Sem acesso'}</LinhaResumo>
        <LinhaResumo rotulo="Cadastrado em">
          <span className="numeros">{formatarData(agente.dataCadastro)}</span>
        </LinhaResumo>
      </LinhasResumo>
    </CartaoResumo>
  )
}
