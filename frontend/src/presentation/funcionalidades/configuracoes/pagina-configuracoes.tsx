import { Check, CircleCheck, CircleSlash, MapPinned, Pencil, Plus, Search, X } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { toast } from 'sonner'

import { ErroValidacao } from '@/application/erros'
import type { CadastroApoio, TipoCadastroApoio } from '@/domain/entidades/gestao'
import { CabecalhoPagina } from '@/presentation/componentes/cabecalho-pagina'
import { Paginador } from '@/presentation/componentes/tabela/paginador'
import { Abas, PainelAbas } from '@/presentation/componentes/ui/abas'
import { AvisoErro } from '@/presentation/componentes/ui/aviso'
import { Botao } from '@/presentation/componentes/ui/botao'
import { CampoTexto } from '@/presentation/componentes/ui/campos'
import { EsqueletoCartoes } from '@/presentation/componentes/ui/esqueleto'
import { EstadoVazio } from '@/presentation/componentes/ui/estado-vazio'
import { Selo } from '@/presentation/componentes/ui/selo'
import { useConfirmar } from '@/presentation/contexto/confirmacao'
import { cn } from '@/presentation/lib/cn'
import { avisarErro, mensagemDoErro } from '@/presentation/lib/erros'
import { useAtrasado } from '@/presentation/lib/use-atrasado'

import {
  useAtivoCadastroApoio,
  useListaCadastroApoio,
  useSalvarCadastroApoio,
} from '../gestao/consultas-gestao'

const TEXTOS: Record<TipoCadastroApoio, { plural: string; singular: string; vazio: string }> = {
  areas: { plural: 'Áreas', singular: 'área', vazio: 'Nenhuma área cadastrada ainda.' },
  congregacoes: {
    plural: 'Congregações',
    singular: 'congregação',
    vazio: 'Nenhuma congregação cadastrada ainda.',
  },
}

/**
 * Configurações do departamento: áreas e congregações que aparecem no cadastro do agente (escolhidas de forma
 * independente). Nada é excluído: o que deixa de existir é inativado e some das opções de cadastro, mas continua
 * nos agentes e nos relatórios antigos.
 */
export function PaginaConfiguracoes() {
  const [tipo, setTipo] = useState<TipoCadastroApoio>('areas')
  return (
    <>
      <CabecalhoPagina
        titulo="Configurações"
        descricao="Áreas e congregações usadas no cadastro dos agentes missionários."
      />
      <Abas
        modo="abas"
        id="configuracoes"
        rotulo="Cadastros de apoio"
        valor={tipo}
        aoMudar={setTipo}
        opcoes={[
          { valor: 'areas', rotulo: 'Áreas' },
          { valor: 'congregacoes', rotulo: 'Congregações' },
        ]}
        className="mb-4"
      />
      <PainelAbas id="configuracoes" valor={tipo}>
        <ListaCadastroApoio key={tipo} tipo={tipo} />
      </PainelAbas>
    </>
  )
}

function ListaCadastroApoio({ tipo }: { tipo: TipoCadastroApoio }) {
  const textos = TEXTOS[tipo]
  const [busca, setBusca] = useState('')
  const [pagina, setPagina] = useState(0)
  const buscaAtrasada = useAtrasado(busca.trim())
  const consulta = useListaCadastroApoio(tipo, buscaAtrasada ? { nome: buscaAtrasada } : {}, {
    pagina,
    tamanho: 20,
    ordenarPor: 'nome',
    direcao: 'asc',
  })
  const itens = consulta.data?.itens ?? []

  return (
    <div className="overflow-hidden rounded-xl border border-borda/80 bg-superficie shadow-cartao">
      <div className="flex flex-col gap-3 border-b border-borda p-4 md:flex-row md:items-start md:justify-between lg:px-6">
        <label className="relative block md:w-80">
          <span className="sr-only">Buscar {textos.singular}</span>
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-aco"
          />
          <CampoTexto
            type="search"
            value={busca}
            onChange={(e) => {
              setBusca(e.target.value)
              setPagina(0)
            }}
            placeholder={`Buscar ${textos.singular}`}
            className="pl-9 lg:pl-9"
          />
        </label>
        <NovoCadastro tipo={tipo} />
      </div>

      {consulta.isError ? (
        <div className="p-4">
          <AvisoErro erro={consulta.error} aoTentarDeNovo={() => void consulta.refetch()} />
        </div>
      ) : itens.length === 0 ? (
        consulta.isFetching ? (
          <EsqueletoCartoes className="p-4" />
        ) : (
          <EstadoVazio
            embutido
            icone={MapPinned}
            motivo={buscaAtrasada ? 'filtro' : 'nada'}
            titulo={buscaAtrasada ? `Nenhuma ${textos.singular} com esse nome.` : textos.vazio}
          />
        )
      ) : (
        <ul
          aria-label={textos.plural}
          aria-busy={consulta.isFetching}
          className={cn(
            'divide-y divide-borda transition-opacity',
            consulta.isFetching && 'opacity-60',
          )}
        >
          {itens.map((item) => (
            <LinhaCadastroApoio key={item.id} tipo={tipo} item={item} />
          ))}
        </ul>
      )}
      {consulta.data && consulta.data.totalPaginas > 1 && (
        <div className="border-t border-borda px-4">
          <Paginador
            pagina={consulta.data}
            aoMudarPagina={setPagina}
            aoMudarTamanho={() => setPagina(0)}
          />
        </div>
      )}
    </div>
  )
}

function NovoCadastro({ tipo }: { tipo: TipoCadastroApoio }) {
  const textos = TEXTOS[tipo]
  const [nome, setNome] = useState('')
  const [erro, setErro] = useState<string>()
  const salvar = useSalvarCadastroApoio(tipo)

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (!nome.trim()) {
      setErro(`Informe o nome da ${textos.singular}.`)
      return
    }
    salvar.mutate(
      { nome },
      {
        onSuccess: (item) => {
          setNome('')
          setErro(undefined)
          toast.success(
            `${textos.singular[0]!.toUpperCase()}${textos.singular.slice(1)} “${item.nome}” cadastrada.`,
          )
        },
        onError: (e) =>
          setErro(e instanceof ErroValidacao ? (e.campos.nome ?? e.message) : mensagemDoErro(e)),
      },
    )
  }

  const idErro = `erro-novo-${tipo}`
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-1.5 md:w-[26rem]">
      <div className="flex gap-2">
        <CampoTexto
          aria-label={`Nova ${textos.singular}`}
          placeholder={`Nova ${textos.singular}`}
          value={nome}
          maxLength={120}
          onChange={(e) => setNome(e.target.value)}
          aria-invalid={Boolean(erro)}
          aria-describedby={erro ? idErro : undefined}
        />
        <Botao type="submit" disabled={salvar.isPending} aria-busy={salvar.isPending}>
          <Plus aria-hidden /> Adicionar
        </Botao>
      </div>
      {erro && (
        <p id={idErro} className="text-sm font-medium text-perigo">
          {erro}
        </p>
      )}
    </form>
  )
}

function LinhaCadastroApoio({ tipo, item }: { tipo: TipoCadastroApoio; item: CadastroApoio }) {
  const textos = TEXTOS[tipo]
  const [editando, setEditando] = useState(false)
  const [nome, setNome] = useState(item.nome)
  const [erro, setErro] = useState<string>()
  const salvar = useSalvarCadastroApoio(tipo)
  const ativo = useAtivoCadastroApoio(tipo)
  const confirmar = useConfirmar()

  async function alternarAtivo() {
    const inativar = item.ativo
    const ok = await confirmar({
      titulo: inativar
        ? `Inativar a ${textos.singular} “${item.nome}”?`
        : `Reativar “${item.nome}”?`,
      mensagem: inativar
        ? 'Ela deixa de aparecer no cadastro de agentes. Os agentes e relatórios que já usam continuam iguais.'
        : 'Ela volta a aparecer no cadastro de agentes.',
      acao: inativar ? 'Inativar' : 'Reativar',
      perigo: inativar,
    })
    if (!ok) return
    ativo.mutate(
      { id: item.id, ativo: !inativar },
      {
        onSuccess: () => toast.success(inativar ? 'Inativada.' : 'Reativada.'),
        onError: avisarErro,
      },
    )
  }

  function renomear(evento: FormEvent) {
    evento.preventDefault()
    if (!nome.trim() || nome.trim() === item.nome) {
      setEditando(false)
      return
    }
    salvar.mutate(
      { nome, edicao: { id: item.id, versao: item.versao } },
      {
        onSuccess: () => {
          setEditando(false)
          setErro(undefined)
          toast.success('Nome atualizado.')
        },
        onError: (e) =>
          setErro(e instanceof ErroValidacao ? (e.campos.nome ?? e.message) : mensagemDoErro(e)),
      },
    )
  }

  if (editando) {
    return (
      <li className="px-4 py-3 lg:px-6">
        <form onSubmit={renomear} className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2">
            <CampoTexto
              aria-label={`Novo nome de ${item.nome}`}
              autoFocus
              value={nome}
              maxLength={120}
              onChange={(e) => setNome(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && setEditando(false)}
            />
            <Botao
              type="submit"
              tamanho="icone"
              aria-label="Salvar nome"
              disabled={salvar.isPending}
            >
              <Check aria-hidden />
            </Botao>
            <Botao
              type="button"
              variante="fantasma"
              tamanho="icone"
              aria-label="Cancelar"
              onClick={() => {
                setNome(item.nome)
                setErro(undefined)
                setEditando(false)
              }}
            >
              <X aria-hidden />
            </Botao>
          </div>
          {erro && <p className="text-sm font-medium text-perigo">{erro}</p>}
        </form>
      </li>
    )
  }

  return (
    <li className="flex items-center gap-3 px-4 py-3 lg:px-6">
      <span
        className={cn(
          'min-w-0 flex-1 font-medium break-words',
          item.ativo ? 'text-texto-forte' : 'text-suave',
        )}
      >
        {item.nome}
      </span>
      <Selo tom={item.ativo ? 'sucesso' : 'neutro'}>{item.ativo ? 'Ativa' : 'Inativa'}</Selo>
      <Botao
        variante="fantasma"
        tamanho="pequeno"
        aria-label={`Renomear ${item.nome}`}
        onClick={() => setEditando(true)}
      >
        <Pencil aria-hidden /> <span className="max-md:sr-only">Renomear</span>
      </Botao>
      <Botao
        variante="fantasma"
        tamanho="pequeno"
        aria-label={`${item.ativo ? 'Inativar' : 'Reativar'} ${item.nome}`}
        onClick={() => void alternarAtivo()}
        disabled={ativo.isPending}
      >
        {item.ativo ? <CircleSlash aria-hidden /> : <CircleCheck aria-hidden />}
        <span className="max-md:sr-only">{item.ativo ? 'Inativar' : 'Reativar'}</span>
      </Botao>
    </li>
  )
}
