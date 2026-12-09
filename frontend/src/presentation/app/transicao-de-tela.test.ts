import { afterEach, describe, expect, it, vi } from 'vitest'

import { comTransicaoDeTela, direcaoDaTroca, mudaDeCaminho } from './transicao-de-tela'

describe('direcaoDaTroca', () => {
  it('avança ao abrir um detalhe da mesma área', () => {
    expect(direcaoDaTroca('/fichas', '/fichas/f1')).toBe('avanca')
    expect(direcaoDaTroca('/fichas/f1', '/fichas/f1/editar')).toBe('avanca')
    expect(direcaoDaTroca('/clientes', '/clientes/novo')).toBe('avanca')
  })

  it('volta ao sair do detalhe para a área de cima', () => {
    expect(direcaoDaTroca('/fichas/f1', '/fichas')).toBe('volta')
    expect(direcaoDaTroca('/clientes/novo', '/clientes')).toBe('volta')
  })

  it('é "lado" pelo menu, do Início ou entre detalhes', () => {
    expect(direcaoDaTroca('/fichas', '/clientes')).toBe('lado')
    expect(direcaoDaTroca('/', '/fichas')).toBe('lado')
    expect(direcaoDaTroca('/fichas', '/')).toBe('lado')
    expect(direcaoDaTroca('/fichas/nova', '/fichas/f9')).toBe('lado')
  })
})

describe('mudaDeCaminho', () => {
  it('filtro, busca e página (só o "?…") não animam', () => {
    expect(mudaDeCaminho('?busca=jo', '/fichas')).toBe(false)
    expect(mudaDeCaminho('#topo', '/fichas')).toBe(false)
    expect(mudaDeCaminho('/fichas?ver=vencidas', '/fichas')).toBe(false)
    expect(mudaDeCaminho({ search: '?pagina=2' }, '/fichas')).toBe(false)
  })

  it('outra tela anima, inclusive por caminho relativo', () => {
    expect(mudaDeCaminho('/fichas/f1', '/fichas')).toBe(true)
    expect(mudaDeCaminho({ pathname: '/clientes' }, '/fichas')).toBe(true)
    expect(mudaDeCaminho('editar', '/fichas/f1')).toBe(true)
  })
})

describe('comTransicaoDeTela', () => {
  type Assinante = (estado: { location: { pathname: string } }) => void

  function roteadorFalso() {
    let assinante: Assinante = () => {}
    const navigate = vi.fn()
    const roteador = {
      state: { location: { pathname: '/fichas' } },
      navigate,
      subscribe: (fn: Assinante) => {
        assinante = fn
        return () => {}
      },
    }
    return {
      roteador,
      navigate,
      avisar: (pathname: string) => assinante({ location: { pathname } }),
    }
  }

  afterEach(() => {
    delete (document as Partial<Document>).startViewTransition
    delete document.documentElement.dataset.trocaTela
  })

  it('sem suporte no navegador, deixa o roteador como está', () => {
    const { roteador, navigate } = roteadorFalso()
    // @ts-expect-error roteador de mentira, só com o que o módulo usa
    comTransicaoDeTela(roteador)
    expect(roteador.navigate).toBe(navigate)
  })

  it('liga a transição ao trocar de tela, respeita quem escolheu e marca a direção', () => {
    document.startViewTransition = vi.fn() as unknown as Document['startViewTransition']
    const { roteador, navigate, avisar } = roteadorFalso()
    // @ts-expect-error roteador de mentira, só com o que o módulo usa
    comTransicaoDeTela(roteador)

    void roteador.navigate('/fichas/f1', { replace: false })
    expect(navigate).toHaveBeenLastCalledWith('/fichas/f1', {
      replace: false,
      viewTransition: true,
    })

    void roteador.navigate('?busca=jo', { replace: true })
    expect(navigate).toHaveBeenLastCalledWith('?busca=jo', { replace: true, viewTransition: false })

    void roteador.navigate('/clientes', { viewTransition: false })
    expect(navigate).toHaveBeenLastCalledWith('/clientes', { viewTransition: false })

    void roteador.navigate(-1)
    expect(navigate).toHaveBeenLastCalledWith(-1)

    avisar('/fichas/f1')
    expect(document.documentElement.dataset.trocaTela).toBe('avanca')
    avisar('/fichas/f1')
    expect(document.documentElement.dataset.trocaTela).toBe('avanca')
    avisar('/fichas')
    expect(document.documentElement.dataset.trocaTela).toBe('volta')
    avisar('/clientes')
    expect(document.documentElement.dataset.trocaTela).toBe('lado')
  })
})
