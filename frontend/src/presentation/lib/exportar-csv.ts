/**
 * Exporta linhas para CSV (aberto direto no Excel/LibreOffice em português):
 * separador ";", BOM UTF-8 para os acentos e números com vírgula decimal.
 */
export type CelulaCsv = string | number | Date | undefined | null

/**
 * Texto que começa com =, +, -, @, TAB ou CR vira fórmula no Excel e no LibreOffice (injeção de fórmula, PP-38).
 * Nomes, endereços e observações são digitados pela equipe; esses textos ganham um apóstrofo na frente e abrem
 * como texto. Números não passam por aqui: saem como número (inclusive negativos).
 */
function neutralizarFormula(texto: string): string {
  return /^[=+\-@\t\r]/.test(texto) ? `'${texto}` : texto
}

function escrever(celula: CelulaCsv): string {
  if (celula === undefined || celula === null) return ''
  let texto: string
  if (celula instanceof Date) {
    const dois = (n: number) => String(n).padStart(2, '0')
    texto = `${dois(celula.getDate())}/${dois(celula.getMonth() + 1)}/${celula.getFullYear()}`
  } else if (typeof celula === 'number') {
    texto = String(Math.round(celula * 100) / 100).replace('.', ',')
  } else {
    texto = neutralizarFormula(celula)
  }
  return /[";\n\r]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto
}

export function montarCsv(cabecalhos: string[], linhas: CelulaCsv[][]): string {
  return [cabecalhos, ...linhas].map((linha) => linha.map(escrever).join(';')).join('\r\n')
}

export function baixarCsv(nomeArquivo: string, cabecalhos: string[], linhas: CelulaCsv[][]): void {
  const conteudo = new Blob(['﻿', montarCsv(cabecalhos, linhas)], {
    type: 'text/csv;charset=utf-8',
  })
  const endereco = URL.createObjectURL(conteudo)
  const link = document.createElement('a')
  link.href = endereco
  link.download = nomeArquivo
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(endereco), 10_000)
}
