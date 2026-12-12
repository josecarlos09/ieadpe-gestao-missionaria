import { zodResolver } from '@hookform/resolvers/zod'
import { useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'

import type { CadastroApoio, TipoCadastroApoio } from '@/domain/entidades/gestao'
import { AvisoRascunho } from '@/presentation/componentes/aviso-rascunho'
import {
  LayoutFormulario,
  LinhaAcaoFormulario,
  SecaoFormulario,
} from '@/presentation/componentes/layout-formulario'
import { SeloAtivo } from '@/presentation/componentes/selos-status'
import { AvisoErro } from '@/presentation/componentes/ui/aviso'
import { Botao } from '@/presentation/componentes/ui/botao'
import { CampoTexto, GrupoCampo, Selecao } from '@/presentation/componentes/ui/campos'
import { EsqueletoFormulario } from '@/presentation/componentes/ui/esqueleto'
import { aplicarErrosNoFormulario } from '@/presentation/lib/erros'
import { useRascunho } from '@/presentation/lib/rascunho'

import { useCadastroApoio, useSalvarCadastroApoio, useTodosApoio } from '../gestao/consultas-gestao'
import { useAcoesApoio } from './acoes-apoio'
import { CAMINHO_APOIO, TEXTOS_TELA_APOIO } from './textos-apoio'

/** Espelha a validação da API (CadastroApoioRecordDto e CongregacaoRecordDto). */
function esquemaApoio(tipo: TipoCadastroApoio) {
  return z.object({
    nome: z
      .string()
      .trim()
      .min(1, 'Informe o nome.')
      .max(120, 'Nome com no máximo 120 caracteres.'),
    areaId: z.string().refine((valor) => tipo === 'areas' || valor.length > 0, 'Escolha a área.'),
  })
}

type ValoresApoio = z.infer<ReturnType<typeof esquemaApoio>>

const CAMPOS_FORMULARIO = ['nome', 'areaId'] as const
const VALORES_INICIAIS: ValoresApoio = { nome: '', areaId: '' }

function paraValores(item: CadastroApoio): ValoresApoio {
  return { nome: item.nome, areaId: item.area?.id ?? '' }
}

/**
 * Cadastro (/areas-congregacoes/{areas|congregacoes}/nova) e edição (/…/:id/editar), no padrão do formulário de
 * usuário. Numa congregação, a área é obrigatória e escolhida entre as ativas (a atual, se inativada, continua
 * aparecendo). Na edição, situação e exclusão têm ações próprias, com confirmação.
 */
export function PaginaFormularioApoio({ tipo }: { tipo: TipoCadastroApoio }) {
  const { id } = useParams()
  const editando = Boolean(id)
  const navegar = useNavigate()
  const textos = TEXTOS_TELA_APOIO[tipo]
  const lista = CAMINHO_APOIO[tipo]
  const item = useCadastroApoio(tipo, id)
  const salvar = useSalvarCadastroApoio(tipo)
  const areas = useTodosApoio('areas', true)

  const esquema = useMemo(() => esquemaApoio(tipo), [tipo])
  const formulario = useForm<ValoresApoio>({
    mode: 'onTouched',
    resolver: zodResolver(esquema),
    defaultValues: VALORES_INICIAIS,
  })
  const { errors } = formulario.formState

  // Rascunho automático: sair para outra tela (ou recarregar) não perde o que foi digitado.
  const rascunho = useRascunho({
    chave: `apoio:${tipo}:${id ?? 'nova'}`,
    formulario,
    pronto: !editando || Boolean(item.data),
    valoresIniciais: item.data ? paraValores(item.data) : undefined,
    versao: item.data ? String(item.data.versao) : undefined,
  })

  function enviar(valores: ValoresApoio) {
    salvar.mutate(
      {
        dados: { nome: valores.nome, areaId: valores.areaId || undefined },
        edicao: id && item.data ? { id, versao: item.data.versao } : undefined,
      },
      {
        onSuccess: () => {
          rascunho.concluir()
          toast.success(
            editando ? `${textos.Singular} atualizada.` : `${textos.Singular} cadastrada.`,
          )
          navegar(lista)
        },
        onError: (erro) => aplicarErrosNoFormulario(erro, formulario.setError, CAMPOS_FORMULARIO),
      },
    )
  }

  if (editando && item.isError)
    return (
      <AvisoErro
        erro={item.error}
        aoTentarDeNovo={() => void item.refetch()}
        tentando={item.isFetching}
      />
    )
  if (editando && item.isPending) return <EsqueletoFormulario campos={tipo === 'areas' ? 1 : 2} />

  const campo = formulario.register
  const atual = item.data?.area
  const atualForaDasOpcoes = atual && !(areas.data ?? []).some((area) => area.id === atual.id)

  return (
    <>
      <form noValidate onSubmit={formulario.handleSubmit(enviar)}>
        <LayoutFormulario
          titulo={editando ? textos.editar : textos.novo}
          descricao={editando ? item.data?.nome : undefined}
          semPainel
          abaixo={<ArteIde />}
          erro={salvar.isError ? salvar.error : undefined}
          acoes={
            <>
              <Botao type="submit" disabled={salvar.isPending} aria-busy={salvar.isPending}>
                {salvar.isPending ? 'Salvando…' : editando ? 'Salvar alterações' : 'Cadastrar'}
              </Botao>
              <Botao comoFilho variante="contorno">
                <Link viewTransition to={lista}>
                  Cancelar
                </Link>
              </Botao>
            </>
          }
        >
          <AvisoRascunho rascunho={rascunho} />

          <SecaoFormulario
            titulo="Identificação"
            descricao={
              tipo === 'areas'
                ? 'O nome da área do campo missionário.'
                : 'O nome da congregação e a área a que ela pertence.'
            }
            colunas={2}
          >
            <GrupoCampo
              rotulo="Nome"
              obrigatorio
              erro={errors.nome?.message}
              className={tipo === 'areas' ? 'sm:col-span-2' : undefined}
            >
              {(a11y) => (
                <CampoTexto autoComplete="off" maxLength={120} {...a11y} {...campo('nome')} />
              )}
            </GrupoCampo>
            {tipo === 'congregacoes' && (
              <GrupoCampo
                rotulo="Área"
                obrigatorio
                erro={errors.areaId?.message}
                dica={
                  areas.data?.length === 0
                    ? 'Nenhuma área ativa. Cadastre uma na aba Áreas.'
                    : 'A área do agente vem da congregação.'
                }
              >
                {(a11y) => (
                  <Selecao {...a11y} {...campo('areaId')} disabled={!areas.data}>
                    <option value="">{areas.data ? 'Escolha a área…' : 'Carregando…'}</option>
                    {atualForaDasOpcoes && <option value={atual.id}>{atual.nome} (inativa)</option>}
                    {(areas.data ?? []).map((area) => (
                      <option key={area.id} value={area.id}>
                        {area.nome}
                      </option>
                    ))}
                  </Selecao>
                )}
              </GrupoCampo>
            )}
          </SecaoFormulario>

          {editando && item.data && (
            <AcoesDoCadastro tipo={tipo} item={item.data} aoExcluir={() => navegar(lista)} />
          )}
        </LayoutFormulario>
      </form>
    </>
  )
}

/** Inativar/reativar e excluir: ações imediatas, cada uma com confirmação e registro no histórico. */
function AcoesDoCadastro({
  tipo,
  item,
  aoExcluir,
}: {
  tipo: TipoCadastroApoio
  item: CadastroApoio
  aoExcluir: () => void
}) {
  const acoes = useAcoesApoio(tipo, aoExcluir)(item)
  const [mudarSituacao, excluir] = acoes
  return (
    <SecaoFormulario titulo="Situação" descricao="Ações imediatas, registradas no histórico.">
      <LinhaAcaoFormulario
        titulo={
          <>
            Situação <SeloAtivo ativo={item.ativo} />
          </>
        }
        descricao={
          item.ativo
            ? 'Aparece nas opções de cadastro.'
            : 'Fora das opções de cadastro; continua nos registros que já a usam.'
        }
      >
        <Botao
          type="button"
          variante={item.ativo ? 'perigo-contorno' : 'secundario'}
          onClick={() => void mudarSituacao?.aoEscolher?.()}
          disabled={mudarSituacao?.desabilitada}
        >
          {mudarSituacao?.rotulo}
        </Botao>
      </LinhaAcaoFormulario>
      <LinhaAcaoFormulario titulo="Excluir" descricao={TEXTOS_TELA_APOIO[tipo].aoExcluir}>
        <Botao
          type="button"
          variante="perigo-contorno"
          onClick={() => void excluir?.aoEscolher?.()}
          disabled={excluir?.desabilitada}
        >
          Excluir
        </Botao>
      </LinhaAcaoFormulario>
    </SecaoFormulario>
  )
}

/**
 * A arte "IDE — por todo mundo e pregai o evangelho" (pasta desing), sem o fundo e no azul institucional:
 * grande, centralizada embaixo do formulário, que ocupa a largura toda (pedido de 11/12/2026).
 */
function ArteIde() {
  return (
    <img
      src="/marca/ide-azul.png"
      alt="IDE: por todo mundo e pregai o evangelho"
      width={615}
      height={642}
      loading="lazy"
      className="mx-auto mt-2 block h-auto w-32 opacity-90 select-none sm:w-40 lg:w-44"
    />
  )
}
