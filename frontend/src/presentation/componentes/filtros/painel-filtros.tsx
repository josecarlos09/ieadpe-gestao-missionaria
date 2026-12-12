import { Info, LoaderCircle, Search, SlidersHorizontal, X } from 'lucide-react'
import { type FormEvent, type ReactNode, useId, useRef, useState } from 'react'

import { FiltrosAtivos, type FiltroAtivo } from '@/presentation/componentes/tabela/filtros-ativos'
import { Botao } from '@/presentation/componentes/ui/botao'
import {
  CampoCpf,
  CampoDinheiro,
  CampoTelefone,
  CampoTexto,
  Rotulo,
  Selecao,
} from '@/presentation/componentes/ui/campos'
import { cn } from '@/presentation/lib/cn'
import { lerDataDigitada } from '@/presentation/lib/data-digitada'
import type { DefinicaoFiltro, FiltrosNaUrl } from '@/presentation/lib/filtros-url'
import { formatarData, formatarMoeda } from '@/presentation/lib/formatadores'
import { useBuscaNaUrl } from '@/presentation/lib/use-busca-na-url'
import { lerValorDigitado } from '@/presentation/lib/valor-digitado'

interface PainelFiltrosProps {
  definicoes: readonly DefinicaoFiltro[]
  filtros: FiltrosNaUrl
  /** Rótulo acessível da busca (ex.: "Buscar clientes"). */
  rotulo: string
  /** Pílulas de filtros que não moram no painel (ex.: "Vendas de Maria", vindo da ficha). */
  extras?: FiltroAtivo[]
  /** "Limpar filtros" tira também o que não mora no painel (ex.: o cliente vindo da ficha). */
  aoLimparTudo?: () => void
  /**
   * O que fica no fim da linha da busca (ex.: o "Lista | Tabela"). Mora dentro do painel para o
   * painel ocupar a largura toda do conteúdo, a mesma da tabela embaixo (28/11/2026).
   */
  acessorio?: ReactNode
  /** A lista está sendo buscada de novo: o ícone da pesquisa vira um indicador de carregamento. */
  buscando?: boolean
  /**
   * Distribui a busca e as listas numa grade (as classes das colunas, ex.: "xl:grid-cols-[...]"), em vez
   * de larguras fixas que deixam o último campo sozinho na linha de baixo. Só vale com o painel sem
   * "Mais filtros" e sem acessório.
   */
  grade?: string
  /**
   * Mostra "Limpar" e "Pesquisar" no fim dos filtros. "Pesquisar" aplica na hora o que está no campo de
   * busca (sem esperar a pausa) e chama aoPesquisar, que costuma buscar a lista de novo.
   */
  comBotoes?: boolean
  aoPesquisar?: () => void
}

/**
 * Busca de uma lista com todos os filtros que a API aceita. O campo principal fica sempre à
 * vista e a lista acompanha o que se digita (sem botão "Buscar"); os demais filtros abrem em
 * "Filtros" e valem ao tocar em "Aplicar". Tudo mora na URL. Cada filtro em uso vira uma
 * pílula que sai com um toque.
 */
export function PainelFiltros({
  definicoes,
  filtros,
  rotulo,
  extras = [],
  aoLimparTudo,
  acessorio,
  buscando = false,
  grade,
  comBotoes = false,
  aoPesquisar,
}: PainelFiltrosProps) {
  const id = useId()
  const principal = definicoes.find((d) => d.principal)
  const avancados = definicoes.filter((d) => !d.principal && !d.semCampo)
  // Escolhas (listas) valem ao escolher e ficam ao lado da busca no computador; o que se digita
  // (datas, valores, textos) fica em "Mais filtros" e vale ao tocar em "Aplicar".
  const escolhas = avancados.filter((d) => d.tipo === 'opcoes' || d.tipo === 'personalizado')
  const digitados = avancados.filter((d) => d.tipo !== 'opcoes' && d.tipo !== 'personalizado')
  // Com a grade e os botões, os campos digitados (datas etc.) ficam na mesma linha das listas e valem ao
  // tocar em "Pesquisar": não precisam do painel "Mais filtros".
  const digitadosNaLinha = Boolean(grade && comBotoes)
  const ativosAvancados = avancados.filter((d) => filtros.valores[d.chave]).length
  const ativosDigitados = digitados.filter((d) => filtros.valores[d.chave]).length
  const [aberto, setAberto] = useState(ativosAvancados > 0)
  // O campo principal responde na hora; a URL (e a lista) segue depois de uma pausa curta.
  const { busca, digitar, esvaziar } = useBuscaNaUrl(principal?.chave ?? '')
  const campoBusca = useRef<HTMLInputElement>(null)
  // Remonta só os campos digitados quando a URL muda (pílula removida, "Limpar"): eles mostram o
  // que vale, sem tirar o foco de quem digita na busca ou escolhe numa lista.
  const assinaturaDigitados = digitados
    .map((d) => `${d.chave}=${filtros.valores[d.chave]}`)
    .join('&')

  /** Grava na URL; a busca principal vai junto com o que está no campo agora. */
  function gravar(mudancas: Record<string, string>) {
    filtros.aplicar({
      ...filtros.valores,
      ...(principal && { [principal.chave]: busca.trim() }),
      ...mudancas,
    })
  }

  function aplicar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const dados = new FormData(evento.currentTarget)
    gravar(Object.fromEntries(digitados.map((d) => [d.chave, String(dados.get(d.chave) ?? '')])))
    aoPesquisar?.()
  }

  function limpar() {
    esvaziar()
    if (aoLimparTudo) aoLimparTudo()
    else filtros.limpar()
  }

  const pilulas: FiltroAtivo[] = [
    ...extras,
    ...definicoes
      .filter((d) => !d.semCampo && filtros.valores[d.chave])
      .map((d) => ({
        chave: d.chave,
        conteudo: (() => {
          const valor = filtros.valores[d.chave] ?? ''
          const { rotulo, texto } = d.etiqueta?.(valor) ?? {
            rotulo: d.rotulo,
            texto: d.textoDaPilula?.(valor) ?? textoDaEtiqueta(d, valor),
          }
          return (
            <>
              {rotulo}: <strong>{texto}</strong>
            </>
          )
        })(),
        remover: () => {
          if (d.principal) esvaziar()
          filtros.remover(d.chave)
        },
      })),
  ]

  const contador = (quantidade: number, className?: string) =>
    quantidade > 0 && (
      <span
        className={cn(
          'grid min-w-5 place-items-center rounded-full bg-ceu px-1.5 text-xs leading-5 font-semibold text-tinta numeros',
          className,
        )}
      >
        {quantidade}
        <span className="sr-only"> em uso</span>
      </span>
    )

  return (
    <>
      <form
        role="search"
        aria-label={rotulo}
        onSubmit={aplicar}
        className="mb-4 flex flex-col gap-3"
      >
        <div
          className={cn(
            'flex flex-col gap-3',
            grade ? cn('lg:grid lg:items-end', grade) : 'lg:flex-row lg:flex-wrap lg:items-end',
          )}
        >
          <div className="flex items-end gap-2 lg:contents">
            {principal && (
              <div className={cn('flex min-w-0 flex-1 flex-col gap-1.5', !grade && 'lg:min-w-64')}>
                <Rotulo htmlFor={`${id}-${principal.chave}`} className="max-lg:sr-only">
                  {principal.rotulo}
                </Rotulo>
                {/* Campo de pesquisa: ícone que acende no foco, texto confortável e um botão próprio para
                    limpar (o mesmo que apagar o texto: a lista volta a mostrar tudo). */}
                <div className="group/busca relative">
                  {buscando && busca.trim() ? (
                    <LoaderCircle
                      role="status"
                      aria-label="Pesquisando"
                      className="absolute top-1/2 left-3.5 size-[1.125rem] -translate-y-1/2 text-acao motion-safe:animate-spin"
                    />
                  ) : (
                    <Search
                      className="pointer-events-none absolute top-1/2 left-3.5 size-[1.125rem] -translate-y-1/2 text-aco transition-colors group-focus-within/busca:text-acao"
                      aria-hidden
                    />
                  )}
                  <CampoTexto
                    ref={campoBusca}
                    id={`${id}-${principal.chave}`}
                    name={principal.chave}
                    type="search"
                    placeholder={principal.placeholder}
                    value={busca}
                    onChange={(evento) => digitar(evento.target.value)}
                    autoComplete="off"
                    className="pr-10 pl-11 shadow-[0_1px_2px_rgb(var(--sombra-cor)/0.06)] placeholder:text-aco/90 focus:shadow-none lg:pl-10 [&::-webkit-search-cancel-button]:appearance-none"
                  />
                  {busca && (
                    <button
                      type="button"
                      aria-label="Limpar pesquisa"
                      onClick={() => {
                        digitar('')
                        campoBusca.current?.focus()
                      }}
                      className="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 cursor-pointer place-items-center rounded-md text-aco transition-colors hover:bg-gelo hover:text-tinta focus-visible:ring-2 focus-visible:ring-acao/40 focus-visible:outline-none lg:right-1 lg:size-7"
                    >
                      <X className="size-4" aria-hidden />
                    </button>
                  )}
                </div>
              </div>
            )}
            {avancados.length > 0 && (
              <Botao
                variante={aberto ? 'secundario' : 'contorno'}
                aria-expanded={aberto}
                aria-controls={`${id}-escolhas ${id}-avancados`}
                onClick={() => setAberto((valor) => !valor)}
                // No computador as listas já estão à vista: o botão só existe se há o que digitar.
                className={cn(
                  'px-3.5 lg:order-last',
                  (digitados.length === 0 || digitadosNaLinha) && 'lg:hidden',
                )}
              >
                <SlidersHorizontal aria-hidden />
                <span className="lg:hidden">Filtros</span>
                <span className="max-lg:hidden">Mais filtros</span>
                {contador(ativosAvancados, 'lg:hidden')}
                {contador(ativosDigitados, 'max-lg:hidden')}
              </Botao>
            )}
          </div>

          {(escolhas.length > 0 || digitadosNaLinha) && (
            <div
              id={`${id}-escolhas`}
              className={cn('grid grid-cols-2 gap-3 lg:contents', !aberto && 'max-lg:hidden')}
            >
              {digitadosNaLinha &&
                digitados.map((definicao) => (
                  <div key={`${definicao.chave}-${assinaturaDigitados}`} className="min-w-0">
                    <CampoFiltro
                      id={`${id}-${definicao.chave}`}
                      definicao={definicao}
                      valor={filtros.valores[definicao.chave] ?? ''}
                    />
                  </div>
                ))}
              {escolhas.map((definicao) =>
                definicao.tipo === 'personalizado' && definicao.campo ? (
                  // Campo próprio (ex.: autocompletar de congregação): mais largo, para o nome caber inteiro.
                  <div
                    key={definicao.chave}
                    className={cn('col-span-2 min-w-0 min-[480px]:col-span-1', !grade && 'lg:w-64')}
                  >
                    {definicao.campo(filtros.valores[definicao.chave] ?? '', (valor) =>
                      gravar({ [definicao.chave]: valor }),
                    )}
                  </div>
                ) : (
                  <div
                    key={definicao.chave}
                    className={cn('flex min-w-0 flex-col gap-1.5', !grade && 'lg:w-48')}
                  >
                    <Rotulo htmlFor={`${id}-${definicao.chave}`}>{definicao.rotulo}</Rotulo>
                    <Selecao
                      id={`${id}-${definicao.chave}`}
                      value={filtros.valores[definicao.chave] ?? ''}
                      onChange={(evento) => gravar({ [definicao.chave]: evento.target.value })}
                    >
                      <option value="">Todos</option>
                      {definicao.opcoes?.map((opcao) => (
                        <option key={opcao.valor} value={opcao.valor}>
                          {opcao.rotulo}
                        </option>
                      ))}
                    </Selecao>
                  </div>
                ),
              )}
            </div>
          )}
          {comBotoes && (
            <div className="flex gap-2 lg:justify-end max-lg:[&>*]:flex-1">
              <Botao
                variante="fantasma"
                onClick={limpar}
                disabled={pilulas.length === 0 && !busca.trim()}
              >
                Limpar
              </Botao>
              <Botao type="submit" className="lg:px-4">
                <Search aria-hidden /> Pesquisar
              </Botao>
            </div>
          )}
          {acessorio && <div className="lg:order-last lg:ml-auto">{acessorio}</div>}
        </div>

        {digitados.length > 0 && !digitadosNaLinha && (
          <div
            key={assinaturaDigitados}
            id={`${id}-avancados`}
            hidden={!aberto}
            className="rounded-xl border border-borda bg-superficie p-4 shadow-cartao"
          >
            {/*
             * Grade de colunas iguais (28/11/2026): 6 no computador largo, 3 no tablet, 2 no
             * celular largo e 1 no estreito. As ações começam na próxima célula livre e vão até o
             * fim da linha, alinhadas à direita: sem sobra à direita e sem campo sozinho.
             */}
            <div className="grid grid-cols-1 items-end gap-3 min-[480px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
              {digitados.map((definicao) => (
                <CampoFiltro
                  key={definicao.chave}
                  id={`${id}-${definicao.chave}`}
                  definicao={definicao}
                  valor={filtros.valores[definicao.chave] ?? ''}
                />
              ))}
              <div className="col-span-full flex flex-col-reverse gap-2 min-[480px]:flex-row min-[480px]:justify-end md:[grid-column:auto/-1]">
                <Botao variante="fantasma" onClick={limpar} className="min-h-11">
                  Limpar
                </Botao>
                <Botao type="submit" className="min-h-11">
                  Aplicar filtros
                </Botao>
              </div>
            </div>
          </div>
        )}
      </form>

      <FiltrosAtivos filtros={pilulas} aoLimpar={limpar} comLimpar={!comBotoes} />
    </>
  )
}

function CampoFiltro({
  id,
  definicao,
  valor,
}: {
  id: string
  definicao: DefinicaoFiltro
  valor: string
}) {
  const idDica = `${id}-dica`
  const comum = {
    id,
    name: definicao.chave,
    defaultValue: valor,
    placeholder: definicao.placeholder,
    'aria-describedby': definicao.dica ? idDica : undefined,
  }
  let campo: ReactNode
  switch (definicao.tipo) {
    case 'dinheiro':
      campo = <CampoDinheiro {...comum} />
      break
    case 'inteiro':
      campo = <CampoTexto {...comum} inputMode="numeric" pattern="\d*" className="numeros" />
      break
    case 'data':
      campo = <CampoTexto {...comum} type="date" className="numeros" />
      break
    default:
      campo =
        definicao.mascara === 'cpf' ? (
          <CampoCpf {...comum} />
        ) : definicao.mascara === 'telefone' ? (
          <CampoTelefone {...comum} />
        ) : (
          <CampoTexto
            {...comum}
            maxLength={definicao.mascara === 'uf' ? 2 : undefined}
            className={cn(definicao.mascara === 'uf' && 'uppercase')}
            autoComplete="off"
          />
        )
  }
  return (
    <div className="flex flex-col gap-1.5">
      {/*
        Rótulo numa linha só (texto inteiro no title) e a dica num ícone ao lado: nada muda a
        altura do campo, e os campos da mesma linha ficam alinhados. O leitor de tela lê a dica
        pelo aria-describedby.
      */}
      <span className="flex min-w-0 items-center gap-1">
        <Rotulo htmlFor={id} className="truncate" title={definicao.rotulo}>
          {definicao.rotulo}
        </Rotulo>
        {definicao.dica && (
          <span title={definicao.dica} className="shrink-0 text-aco">
            <Info className="size-3.5" aria-hidden />
          </span>
        )}
      </span>
      {campo}
      {definicao.dica && (
        <span id={idDica} className="sr-only">
          {definicao.dica}
        </span>
      )}
    </div>
  )
}

function textoDaEtiqueta(definicao: DefinicaoFiltro, valor: string): string {
  switch (definicao.tipo) {
    case 'opcoes':
      return definicao.opcoes?.find((opcao) => opcao.valor === valor)?.rotulo ?? valor
    case 'dinheiro': {
      const numero = lerValorDigitado(valor)
      return numero === null ? valor : formatarMoeda(numero)
    }
    case 'data': {
      const data = lerDataDigitada(valor)
      return data ? formatarData(data) : valor
    }
    default:
      return definicao.mascara === 'uf' ? valor.toUpperCase() : valor
  }
}
