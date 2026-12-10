import { BookOpen, CircleAlert, CircleCheck } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'

import { expandirNumeros } from '@/application/casos-de-uso/gestao/gestao'
import { ErroValidacao } from '@/application/erros'
import { type Talao, type ValorFace, VALORES_FACE } from '@/domain/entidades/gestao'
import { CabecalhoPagina } from '@/presentation/componentes/cabecalho-pagina'
import { CartaoResumo, LayoutFormulario } from '@/presentation/componentes/layout-formulario'
import { AvisoErro } from '@/presentation/componentes/ui/aviso'
import { Botao } from '@/presentation/componentes/ui/botao'
import { AreaTexto, CampoTexto, GrupoCampo } from '@/presentation/componentes/ui/campos'
import { Cartao, DescricaoCartao, TituloCartao } from '@/presentation/componentes/ui/cartao'
import { EsqueletoFormulario } from '@/presentation/componentes/ui/esqueleto'
import { cn } from '@/presentation/lib/cn'
import { mensagemDoErro } from '@/presentation/lib/erros'
import { formatarMoeda } from '@/presentation/lib/formatadores'

import { useCadastrarTaloesEmLote, useSalvarTalao, useTalao } from '../gestao/consultas-gestao'

function mensagemDaFalha(erro: unknown): string {
  if (erro instanceof ErroValidacao)
    return erro.campos.numero ?? erro.campos.valorFace ?? erro.message
  return mensagemDoErro(erro)
}

/**
 * Cadastro (/taloes/novo) e edição (/taloes/:id/editar). O número é o impresso no talão (nunca gerado). No cadastro
 * dá para lançar vários de uma vez, todos do mesmo valor: "101, 102, 110-120".
 */
export function PaginaFormularioTalao() {
  const { id } = useParams()
  const talao = useTalao(id)
  if (id && talao.isError)
    return (
      <AvisoErro
        erro={talao.error}
        aoTentarDeNovo={() => void talao.refetch()}
        tentando={talao.isFetching}
      />
    )
  if (id && !talao.data) return <EsqueletoFormulario campos={3} />
  return <FormularioTalao key={talao.data?.id ?? 'novo'} talao={talao.data} />
}

function FormularioTalao({ talao }: { talao?: Talao }) {
  const id = talao?.id
  const editando = Boolean(talao)
  const navegar = useNavigate()
  const salvar = useSalvarTalao(talao ? { id: talao.id, versao: talao.versao } : undefined)
  const lote = useCadastrarTaloesEmLote()

  const [numeros, setNumeros] = useState(talao?.numero ?? '')
  const [valor, setValor] = useState<ValorFace | undefined>(
    talao?.valorFace as ValorFace | undefined,
  )
  const [observacoes, setObservacoes] = useState(talao?.observacoes ?? '')
  const [erros, setErros] = useState<{ numeros?: string; valor?: string }>({})
  const [resultado, setResultado] = useState<{
    criados: string[]
    falhas: { numero: string; mensagem: string }[]
  }>()

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    const novos: typeof erros = {}
    let lista: string[] = []
    try {
      lista = editando ? [numeros.trim()] : expandirNumeros(numeros)
      if (editando && !lista[0]) throw new Error('Informe o número.')
    } catch (e) {
      novos.numeros = (e as Error).message
    }
    if (!valor) novos.valor = 'Escolha o valor do talão.'
    setErros(novos)
    if (novos.numeros || novos.valor || !valor) return
    const obs = observacoes.trim() || undefined

    if (editando) {
      salvar.mutate(
        { numero: lista[0]!, valorFace: valor, observacoes: obs },
        {
          onSuccess: (salvo) => {
            toast.success('Talão atualizado.')
            navegar(`/taloes/${salvo.id}`)
          },
          onError: (e) => {
            if (e instanceof ErroValidacao && (e.campos.numero || e.campos.valorFace))
              setErros({ numeros: e.campos.numero, valor: e.campos.valorFace })
          },
        },
      )
      return
    }
    lote.mutate(
      { numeros: lista, dados: { valorFace: valor, observacoes: obs } },
      {
        onSuccess: (r) => {
          const falhas = r.falhas.map((f) => ({
            numero: f.numero,
            mensagem: mensagemDaFalha(f.erro),
          }))
          setResultado({ criados: r.criados, falhas })
          if (falhas.length === 0) {
            toast.success(
              r.criados.length === 1
                ? 'Talão cadastrado.'
                : `${r.criados.length} talões cadastrados.`,
            )
            navegar('/taloes')
          } else {
            // Ficam no campo só os que falharam, para corrigir e tentar de novo.
            setNumeros(falhas.map((f) => f.numero).join(', '))
          }
        },
      },
    )
  }

  const enviando = salvar.isPending || lote.isPending
  return (
    <>
      <CabecalhoPagina
        titulo={editando ? `Editar talão ${talao?.numero ?? ''}` : 'Novos talões'}
        descricao={
          editando
            ? 'Número e valor só mudam enquanto o talão nunca foi entregue.'
            : 'Digite o número impresso em cada talão. Vários do mesmo valor podem entrar juntos.'
        }
      />
      <form noValidate onSubmit={enviar}>
        <LayoutFormulario
          resumo={
            <CartaoResumo titulo="Como numerar">
              <DescricaoCartao>
                Separe por vírgula e use hífen para faixas:{' '}
                <span className="font-semibold numeros">101, 102, 110-120</span>. Zeros à esquerda
                são mantidos. No máximo 200 por vez.
              </DescricaoCartao>
            </CartaoResumo>
          }
          erro={
            salvar.isError && !(salvar.error instanceof ErroValidacao)
              ? salvar.error
              : lote.isError
                ? lote.error
                : undefined
          }
          acoes={
            <>
              <Botao type="submit" disabled={enviando} aria-busy={enviando}>
                {enviando ? 'Salvando…' : editando ? 'Salvar alterações' : 'Cadastrar talões'}
              </Botao>
              <Botao comoFilho variante="contorno">
                <Link viewTransition to={editando ? `/taloes/${id}` : '/taloes'}>
                  Cancelar
                </Link>
              </Botao>
            </>
          }
        >
          {resultado && resultado.falhas.length > 0 && <ResultadoLote resultado={resultado} />}

          <Cartao aria-labelledby="titulo-talao" className="grid gap-5">
            <TituloCartao id="titulo-talao" icone={BookOpen}>
              Talão
            </TituloCartao>
            <GrupoCampo
              rotulo={editando ? 'Número' : 'Números dos talões'}
              obrigatorio
              erro={erros.numeros}
              dica={editando ? undefined : 'Ex.: 0457 ou 101, 102, 110-120'}
            >
              {(a11y) => (
                <CampoTexto
                  autoComplete="off"
                  inputMode="text"
                  value={numeros}
                  onChange={(e) => setNumeros(e.target.value)}
                  className="numeros"
                  {...a11y}
                />
              )}
            </GrupoCampo>
            <EscolhaValor valor={valor} aoEscolher={setValor} erro={erros.valor} />
            <GrupoCampo rotulo="Observações" dica="Opcional.">
              {(a11y) => (
                <AreaTexto
                  rows={2}
                  maxLength={500}
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                  {...a11y}
                />
              )}
            </GrupoCampo>
          </Cartao>
        </LayoutFormulario>
      </form>
    </>
  )
}

/** Os cinco valores de folha que existem, como fichas: nada de digitar valor. */
function EscolhaValor({
  valor,
  aoEscolher,
  erro,
}: {
  valor?: ValorFace
  aoEscolher: (valor: ValorFace) => void
  erro?: string
}) {
  return (
    <div className="grid gap-2">
      <p id="rotulo-valor" className="text-sm font-semibold text-texto-forte">
        Valor de cada folha <span className="text-perigo">*</span>
      </p>
      <div
        role="radiogroup"
        aria-labelledby="rotulo-valor"
        aria-describedby={erro ? 'erro-valor' : undefined}
        className="grid grid-cols-3 gap-2 sm:grid-cols-5"
      >
        {VALORES_FACE.map((opcao) => (
          <label
            key={opcao}
            className={cn(
              'flex min-h-14 cursor-pointer flex-col items-center justify-center rounded-lg border border-borda-campo bg-superficie px-2 py-2 transition-colors hover:bg-gelo',
              'has-[:checked]:border-acao has-[:checked]:bg-acao-suave has-[:checked]:text-acao has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-acao/40',
            )}
          >
            <input
              type="radio"
              name="valorFace"
              value={opcao}
              checked={valor === opcao}
              onChange={() => aoEscolher(opcao)}
              className="sr-only"
            />
            <span className="text-lg font-semibold numeros">{formatarMoeda(opcao)}</span>
          </label>
        ))}
      </div>
      {erro && (
        <p id="erro-valor" className="text-sm font-medium text-perigo">
          {erro}
        </p>
      )}
    </div>
  )
}

function ResultadoLote({
  resultado,
}: {
  resultado: { criados: string[]; falhas: { numero: string; mensagem: string }[] }
}) {
  return (
    <Cartao className="grid gap-3 border-atencao/40" role="status">
      {resultado.criados.length > 0 && (
        <p className="flex items-center gap-2 font-semibold text-sucesso">
          <CircleCheck aria-hidden className="size-5" />
          {resultado.criados.length === 1
            ? '1 talão cadastrado'
            : `${resultado.criados.length} talões cadastrados`}
          .
        </p>
      )}
      <p className="flex items-center gap-2 font-semibold text-texto-forte">
        <CircleAlert aria-hidden className="size-5 text-atencao" />
        Não entraram ({resultado.falhas.length}). Corrija no campo e cadastre de novo:
      </p>
      <ul aria-label="Números que não entraram" className="grid gap-1 text-sm">
        {resultado.falhas.map((falha) => (
          <li key={falha.numero} className="flex gap-2">
            <span className="w-16 shrink-0 font-semibold numeros">{falha.numero}</span>
            <span className="text-suave">{falha.mensagem}</span>
          </li>
        ))}
      </ul>
    </Cartao>
  )
}
