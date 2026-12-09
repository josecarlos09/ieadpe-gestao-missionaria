import { act, render, renderHook, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Pencil, Trash2 } from 'lucide-react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it, vi } from 'vitest'

import { useAtrasado } from '@/presentation/lib/use-atrasado'

import { MenuAcoes } from './menu-acoes'
import { Paginador } from './paginador'
import { criarColunas } from './recursos-tabela'
import { TabelaDados } from './tabela-dados'
import { alternarOrdenacao } from './use-paginacao'

interface Linha {
  id: string
  nome: string
}

const colunas = criarColunas<Linha>()
const COLUNAS = colunas.columns([
  colunas.accessor('nome', { header: 'Nome' }),
  colunas.display({
    id: 'acoes',
    header: 'Ações',
    cell: ({ row }) => (
      <MenuAcoes
        nome={row.original.nome}
        acoes={[
          { rotulo: 'Excluir', icone: Trash2, perigo: true, aoEscolher: vi.fn() },
          { rotulo: 'Editar', icone: Pencil, para: `/itens/${row.original.id}/editar` },
        ]}
      />
    ),
  }),
])

function montar(elemento: React.ReactNode) {
  const roteador = createMemoryRouter(
    [
      { path: '/', element: elemento },
      { path: '/itens/:id', element: <p>Detalhe</p> },
      { path: '/itens/:id/editar', element: <p>Edição</p> },
    ],
    { initialEntries: ['/'] },
  )
  render(<RouterProvider router={roteador} />)
  return roteador
}

describe('TabelaDados', () => {
  it('cabeçalho ordenável mostra a direção e pede o campo da API', async () => {
    const aoOrdenar = vi.fn()
    montar(
      <TabelaDados
        colunas={COLUNAS}
        dados={[{ id: '1', nome: 'Ana' }]}
        idDaLinha={(linha) => linha.id}
        ordenacao={{ colunas: { nome: 'nome' }, campo: 'nome', direcao: 'asc', aoOrdenar }}
      />,
    )
    const cabecalho = screen.getByRole('columnheader', { name: /Nome/ })
    expect(cabecalho).toHaveAttribute('aria-sort', 'ascending')
    await userEvent.click(within(cabecalho).getByRole('button'))
    expect(aoOrdenar).toHaveBeenCalledWith('nome')
    // Coluna que a API não ordena fica sem botão.
    expect(
      within(screen.getByRole('columnheader', { name: 'Ações' })).queryByRole('button'),
    ).not.toBeInTheDocument()
  })

  it('clicar na linha abre o destino; clicar no "⋯" só abre o menu', async () => {
    const roteador = montar(
      <TabelaDados
        colunas={COLUNAS}
        dados={[{ id: '7', nome: 'Ana' }]}
        idDaLinha={(linha) => linha.id}
        linkDaLinha={(linha) => `/itens/${linha.id}`}
      />,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Mais ações: Ana' }))
    expect(roteador.state.location.pathname).toBe('/')
    expect(screen.getByRole('menu')).toBeInTheDocument()

    await userEvent.keyboard('{Escape}')
    await userEvent.click(screen.getByRole('cell', { name: 'Ana' }))
    expect(roteador.state.location.pathname).toBe('/itens/7')
  })
})

describe('MenuAcoes', () => {
  it('abre com o foco no primeiro item, deixa Excluir por último e fecha no Esc', async () => {
    montar(
      <MenuAcoes
        nome="Ana"
        acoes={[
          { rotulo: 'Excluir', icone: Trash2, perigo: true, aoEscolher: vi.fn() },
          { rotulo: 'Editar', icone: Pencil, para: '/itens/1/editar' },
        ]}
      />,
    )
    const botao = screen.getByRole('button', { name: 'Mais ações: Ana' })
    await userEvent.click(botao)
    const itens = within(screen.getByRole('menu')).getAllByRole('menuitem')
    expect(itens.map((item) => item.textContent)).toEqual(['Editar', 'Excluir'])
    expect(itens[0]).toHaveFocus()

    await userEvent.keyboard('{ArrowDown}')
    expect(itens[1]).toHaveFocus()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(botao).toHaveFocus()
  })
})

describe('Paginador', () => {
  it('diz o que está à vista mesmo com uma página só', () => {
    render(
      <Paginador
        pagina={{ numero: 0, tamanho: 10, totalItens: 5, totalPaginas: 1 }}
        aoMudarPagina={vi.fn()}
        aoMudarTamanho={vi.fn()}
      />,
    )
    expect(screen.getByRole('navigation', { name: 'Paginação' })).toHaveTextContent('1–5 de 5')
    expect(screen.queryByRole('button', { name: /Próxima/ })).not.toBeInTheDocument()
  })

  it('na segunda página: "11–20 de 42" e as setas', () => {
    render(
      <Paginador
        pagina={{ numero: 1, tamanho: 10, totalItens: 42, totalPaginas: 5 }}
        aoMudarPagina={vi.fn()}
        aoMudarTamanho={vi.fn()}
      />,
    )
    expect(screen.getByRole('navigation', { name: 'Paginação' })).toHaveTextContent('11–20 de 42')
    expect(screen.getByRole('button', { name: /Próxima/ })).toBeEnabled()
  })
})

describe('alternarOrdenacao', () => {
  it('o mesmo campo inverte; outro começa pela direção pedida e volta à primeira página', () => {
    expect(alternarOrdenacao({ ordenarPor: 'nome', direcao: 'asc' }, 'nome')).toEqual({
      ordenarPor: 'nome',
      direcao: 'desc',
      pagina: 0,
    })
    expect(alternarOrdenacao({ ordenarPor: 'nome', direcao: 'asc' }, 'valor', 'desc')).toEqual({
      ordenarPor: 'valor',
      direcao: 'desc',
      pagina: 0,
    })
  })
})

describe('useAtrasado', () => {
  it('espera parar de digitar; apagar passa na hora', () => {
    vi.useFakeTimers()
    const { result, rerender } = renderHook(({ valor }) => useAtrasado(valor), {
      initialProps: { valor: '' },
    })
    rerender({ valor: 'an' })
    expect(result.current).toBe('')
    act(() => vi.advanceTimersByTime(300))
    expect(result.current).toBe('an')
    rerender({ valor: '' })
    expect(result.current).toBe('')
    vi.useRealTimers()
  })
})
