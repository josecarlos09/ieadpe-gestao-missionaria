import { describe, expect, it } from 'vitest'

import { montarCsv } from './exportar-csv'

describe('montarCsv', () => {
  it('separa por ";", usa vírgula decimal e aspas só quando precisa', () => {
    expect(montarCsv(['Nome', 'Valor'], [['Rua A; casa 2', 10.5]])).toBe(
      'Nome;Valor\r\n"Rua A; casa 2";10,5',
    )
  })

  it('texto que viraria fórmula no Excel sai como texto, com apóstrofo (PP-38)', () => {
    expect(
      montarCsv(
        ['Nome', 'Bairro', 'Fone', 'Obs'],
        [
          ['=1+1 Auditoria CSV', '@SUM(1+1)', '+5581', '-2'],
          ['\tTab', '\rRetorno', 'Maria', ''],
        ],
      ),
    ).toBe(
      "Nome;Bairro;Fone;Obs\r\n'=1+1 Auditoria CSV;'@SUM(1+1);'+5581;'-2\r\n'\tTab;\"'\rRetorno\";Maria;",
    )
  })

  it('fórmula com aspas e ponto e vírgula: neutraliza e depois põe entre aspas', () => {
    expect(montarCsv(['X'], [['=HYPERLINK("http://x";"clique")']])).toBe(
      'X\r\n"\'=HYPERLINK(""http://x"";""clique"")"',
    )
  })

  it('números negativos continuam números (não ganham apóstrofo)', () => {
    expect(montarCsv(['Saldo'], [[-12.5]])).toBe('Saldo\r\n-12,5')
  })

  it('datas saem em dd/mm/aaaa e vazios ficam em branco', () => {
    expect(montarCsv(['Data', 'Nada'], [[new Date(2026, 11, 7), null]])).toBe(
      'Data;Nada\r\n07/12/2026;',
    )
  })
})
