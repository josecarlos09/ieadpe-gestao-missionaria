import { BookOpen, UserRound } from 'lucide-react'
import { type FormEvent, type ReactNode, useState } from 'react'
import { toast } from 'sonner'

import type { Agente, Talao } from '@/domain/entidades/gestao'
import { AvisoErro } from '@/presentation/componentes/ui/aviso'
import { Botao } from '@/presentation/componentes/ui/botao'
import { Combobox } from '@/presentation/componentes/ui/combobox'
import { Folha } from '@/presentation/componentes/ui/folha'
import { useConfirmar } from '@/presentation/contexto/confirmacao'
import { formatarMoeda } from '@/presentation/lib/formatadores'
import { useAtrasado } from '@/presentation/lib/use-atrasado'

import { useEntregarTalao, useListaAgentes, useListaTaloes } from './consultas-gestao'

/** Folha com uma busca e um botão: escolhe um item e confirma. */
function FolhaEscolha<T>({
  aberta,
  aoFechar,
  titulo,
  explicacao,
  rotulo,
  busca,
  aoBuscar,
  itens,
  carregando,
  vazio,
  chave,
  mostrar,
  textoEscolhido,
  escolhido,
  aoEscolher,
  acao,
  enviando,
  erro,
  aoConfirmar,
}: {
  aberta: boolean
  aoFechar: () => void
  titulo: string
  explicacao: ReactNode
  rotulo: string
  busca: string
  aoBuscar: (texto: string) => void
  itens: readonly T[]
  carregando: boolean
  vazio: string
  chave: (item: T) => string
  mostrar: (item: T) => ReactNode
  textoEscolhido: (item: T) => string
  escolhido?: T
  aoEscolher: (item?: T) => void
  acao: string
  enviando: boolean
  erro?: unknown
  aoConfirmar: () => void
}) {
  function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (escolhido) aoConfirmar()
  }
  return (
    <Folha aberta={aberta} aoFechar={aoFechar} titulo={titulo} sujo={Boolean(escolhido)}>
      <form onSubmit={enviar} className="grid gap-4">
        <p className="text-corpo text-suave">{explicacao}</p>
        <Combobox
          rotulo={rotulo}
          obrigatorio
          valor={busca}
          aoDigitar={(texto) => {
            aoBuscar(texto)
            aoEscolher(undefined)
          }}
          itens={itens}
          chaveDoItem={chave}
          mostrarItem={mostrar}
          aoEscolher={(item) => {
            aoEscolher(item)
            aoBuscar(textoEscolhido(item))
          }}
          carregando={carregando}
          vazio={vazio}
        />
        {Boolean(erro) && <AvisoErro erro={erro} />}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Botao type="button" variante="contorno" onClick={aoFechar}>
            Voltar
          </Botao>
          <Botao type="submit" disabled={!escolhido || enviando} aria-busy={enviando}>
            {enviando ? 'Entregando…' : acao}
          </Botao>
        </div>
      </form>
    </Folha>
  )
}

/** No detalhe do agente: escolhe um talão disponível (pelo número) e entrega a ele. */
export function FolhaEntregarTalaoAoAgente({
  agente,
  aberta,
  aoFechar,
}: {
  agente: Agente
  aberta: boolean
  aoFechar: () => void
}) {
  const [busca, setBusca] = useState('')
  const [escolhido, setEscolhido] = useState<Talao>()
  const numero = useAtrasado(busca.trim())
  const taloes = useListaTaloes(
    { numero: numero || undefined, situacao: 'DISPONIVEL' },
    { pagina: 0, tamanho: 20, ordenarPor: 'numero', direcao: 'asc' },
  )
  const entregar = useEntregarTalao()

  return (
    <FolhaEscolha<Talao>
      aberta={aberta}
      aoFechar={aoFechar}
      titulo="Entregar talão"
      explicacao={
        <>
          O talão escolhido passa a ficar com{' '}
          <strong className="text-texto-forte">{agente.nome}</strong> a partir de agora. Só aparecem
          talões disponíveis no estoque.
        </>
      }
      rotulo="Número do talão"
      busca={busca}
      aoBuscar={setBusca}
      itens={taloes.data?.itens ?? []}
      carregando={taloes.isFetching}
      vazio="Nenhum talão disponível com esse número."
      chave={(t) => t.id}
      mostrar={(t) => (
        <span className="flex items-center gap-2">
          <BookOpen aria-hidden className="size-4 text-acao" />
          <span className="font-semibold numeros">Nº {t.numero}</span>
          <span className="text-suave">· {formatarMoeda(t.valorFace)} por folha</span>
        </span>
      )}
      textoEscolhido={(t) => t.numero}
      escolhido={escolhido}
      aoEscolher={setEscolhido}
      acao="Entregar talão"
      enviando={entregar.isPending}
      erro={entregar.isError ? entregar.error : undefined}
      aoConfirmar={() =>
        escolhido &&
        entregar.mutate(
          { id: escolhido.id, agenteId: agente.id },
          {
            onSuccess: () => {
              toast.success(`Talão ${escolhido.numero} entregue a ${agente.nome}.`)
              setBusca('')
              setEscolhido(undefined)
              aoFechar()
            },
          },
        )
      }
    />
  )
}

/**
 * No detalhe do talão: escolhe um agente ativo. Se o talão já está com alguém, é uma transferência e pede
 * confirmação com os dois nomes (a API só transfere com `transferir: true`).
 */
export function FolhaEntregarTalaoAAgente({
  talao,
  aberta,
  aoFechar,
}: {
  talao: Talao
  aberta: boolean
  aoFechar: () => void
}) {
  const [busca, setBusca] = useState('')
  const [escolhido, setEscolhido] = useState<Agente>()
  const nome = useAtrasado(busca.trim())
  const agentes = useListaAgentes(
    { nome: nome || undefined, situacao: 'ATIVO' },
    { pagina: 0, tamanho: 20, ordenarPor: 'nome', direcao: 'asc' },
  )
  const entregar = useEntregarTalao()
  const confirmar = useConfirmar()
  const transferencia = talao.situacao === 'COM_AGENTE' && talao.agenteAtual
  const itens = (agentes.data?.itens ?? []).filter((a) => a.id !== talao.agenteAtual?.id)

  async function confirmarEntrega() {
    if (!escolhido) return
    if (transferencia) {
      const ok = await confirmar({
        titulo: `Transferir o talão ${talao.numero}?`,
        mensagem: `Ele sai de ${talao.agenteAtual!.nome} e passa para ${escolhido.nome}. O histórico guarda os dois períodos.`,
        acao: 'Transferir',
      })
      if (!ok) return
    }
    entregar.mutate(
      { id: talao.id, agenteId: escolhido.id, transferir: Boolean(transferencia) },
      {
        onSuccess: () => {
          toast.success(
            transferencia
              ? `Talão transferido para ${escolhido.nome}.`
              : `Talão entregue a ${escolhido.nome}.`,
          )
          setBusca('')
          setEscolhido(undefined)
          aoFechar()
        },
      },
    )
  }

  return (
    <FolhaEscolha<Agente>
      aberta={aberta}
      aoFechar={aoFechar}
      titulo={transferencia ? 'Transferir talão' : 'Entregar talão'}
      explicacao={
        transferencia ? (
          <>
            Hoje o talão está com{' '}
            <strong className="text-texto-forte">{talao.agenteAtual!.nome}</strong>. Escolha quem
            vai recebê-lo.
          </>
        ) : (
          'Escolha o agente missionário que vai levar este talão. Só aparecem agentes ativos.'
        )
      }
      rotulo="Agente"
      busca={busca}
      aoBuscar={setBusca}
      itens={itens}
      carregando={agentes.isFetching}
      vazio="Nenhum agente ativo com esse nome."
      chave={(a) => a.id}
      mostrar={(a) => (
        <span className="flex items-center gap-2">
          <UserRound aria-hidden className="size-4 text-acao" />
          <span className="font-semibold">{a.nome}</span>
          <span className="text-suave">· {a.congregacao.nome}</span>
        </span>
      )}
      textoEscolhido={(a) => a.nome}
      escolhido={escolhido}
      aoEscolher={setEscolhido}
      acao={transferencia ? 'Transferir' : 'Entregar talão'}
      enviando={entregar.isPending}
      erro={entregar.isError ? entregar.error : undefined}
      aoConfirmar={() => void confirmarEntrega()}
    />
  )
}
