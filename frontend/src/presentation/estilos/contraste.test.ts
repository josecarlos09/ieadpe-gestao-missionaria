import { describe, expect, it } from 'vitest'

import css from './global.css?raw'

/**
 * Contraste das cores do design system, medido a partir do próprio global.css: se alguém trocar
 * um token, o teste diz se o texto continua legível (WCAG 2.1 AA). Texto pede 4,5:1; ícone e
 * contorno de controle, 3:1.
 */

/** Os tokens de :root, com os `var(--x)` já resolvidos. */
function lerTokens(): Record<string, string> {
  const raiz = css.slice(css.indexOf(':root {'), css.indexOf('}', css.indexOf(':root {')))
  const brutos: Record<string, string> = {}
  for (const [, nome, valor] of raiz.matchAll(/--([\w-]+):\s*([^;]+);/g)) {
    if (nome && valor) brutos[nome] = valor.trim()
  }
  const resolver = (valor: string, profundidade = 0): string => {
    const referencia = /^var\(--([\w-]+)\)$/.exec(valor)
    if (!referencia?.[1] || profundidade > 5) return valor
    return resolver(brutos[referencia[1]] ?? valor, profundidade + 1)
  }
  return Object.fromEntries(Object.entries(brutos).map(([nome, valor]) => [nome, resolver(valor)]))
}

function luminancia(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((inicio) => {
    const canal = parseInt(hex.slice(inicio, inicio + 2), 16) / 255
    return canal <= 0.04045 ? canal / 12.92 : ((canal + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contraste(frente: string, fundo: string): number {
  const [clara, escura] = [luminancia(frente), luminancia(fundo)].sort((a, b) => b - a) as [
    number,
    number,
  ]
  return (clara + 0.05) / (escura + 0.05)
}

const tokens: Record<string, string> = { ...lerTokens(), branco: '#ffffff' }

function cor(nome: string): string {
  const valor = tokens[nome]
  if (!valor || !/^#[0-9a-f]{6}$/i.test(valor)) throw new Error(`Token sem cor hex: --${nome}`)
  return valor
}

/** [texto, fundo] que aparecem juntos nas telas. */
const TEXTO: [string, string][] = [
  ['texto', 'superficie'],
  ['texto', 'chao'],
  ['texto-forte', 'superficie'],
  ['texto-forte', 'chao'],
  ['suave', 'superficie'],
  ['suave', 'chao'],
  // O cliente escolhido na venda e a sugestão destacada: texto de apoio sobre o azul-claro.
  ['suave', 'acao-suave'],
  ['suave', 'acao-suave-hover'],
  ['acao', 'superficie'],
  ['acao', 'chao'],
  ['acao', 'acao-suave'],
  ['acao', 'acao-suave-hover'],
  ['branco', 'acao'],
  ['branco', 'acao-forte'],
  ['perigo', 'superficie'],
  ['perigo', 'perigo-fundo'],
  ['branco', 'perigo'],
  ['branco', 'perigo-forte'],
  ['atencao', 'superficie'],
  ['atencao', 'atencao-fundo'],
  ['sucesso', 'superficie'],
  ['sucesso', 'sucesso-fundo'],
  ['branco', 'tinta'],
  ['prata', 'tinta'],
  ['acao-sobre-tinta', 'tinta'],
  // A moldura em marinho: cartões mais claros por cima, número em ceu, apoio em prata.
  ['branco', 'marinho-2'],
  ['prata', 'marinho-2'],
  ['ceu', 'tinta'],
  ['ceu', 'marinho-2'],
  ['tinta', 'ceu'],
  // Laranja como texto no claro (link "Ver todas", valor que falta).
  ['ceu-texto', 'superficie'],
  ['ceu-texto', 'chao'],
  ['ceu-texto', 'acao-suave'],
]

/** [ícone ou contorno, fundo]: 3:1 basta (WCAG 1.4.11). */
const NAO_TEXTO: [string, string][] = [
  ['aco', 'superficie'],
  ['borda-campo', 'superficie'],
  ['borda-campo', 'chao'],
  ['acao', 'superficie'],
]

describe('Contraste dos tokens (WCAG AA)', () => {
  it.each(TEXTO)('texto --%s sobre --%s tem pelo menos 4,5:1', (frente, fundo) => {
    expect(contraste(cor(frente), cor(fundo))).toBeGreaterThanOrEqual(4.5)
  })

  it.each(NAO_TEXTO)('ícone ou contorno --%s sobre --%s tem pelo menos 3:1', (frente, fundo) => {
    expect(contraste(cor(frente), cor(fundo))).toBeGreaterThanOrEqual(3)
  })
})
