import { describe, expect, it, vi } from 'vitest'

import type {
  RepositorioEmails,
  RepositorioImportacoes,
  RepositorioRecuperacaoSenha,
} from '@/application/portas/repositorio-integracoes'

import { EnviarRelatoriosPorEmail, ImportarPlanilhas, RecuperarSenha } from './integracoes'

const hoje = new Date(2026, 11, 10)

describe('EnviarRelatoriosPorEmail', () => {
  it('recusa e-mail inválido e limpa assunto e mensagem em branco', async () => {
    const repo = { enviar: vi.fn(async (p) => p) } as unknown as RepositorioEmails
    const casos = new EnviarRelatoriosPorEmail(repo)
    const pedido = { tipo: 'geral' as const, formato: 'pdf' as const, desde: hoje, ate: hoje }
    expect(() => casos.enviar({ ...pedido, destinatario: 'pastor' })).toThrow(/e-mail válido/)
    await casos.enviar({ ...pedido, destinatario: ' pastor@igreja.org ', assunto: '  ', mensagem: ' Oi ' })
    expect(repo.enviar).toHaveBeenCalledWith(
      expect.objectContaining({ destinatario: 'pastor@igreja.org', assunto: undefined, mensagem: 'Oi' }),
    )
  })

  it('recusa período invertido antes de chamar a API', () => {
    const repo = { enviar: vi.fn() } as unknown as RepositorioEmails
    const casos = new EnviarRelatoriosPorEmail(repo)
    expect(() =>
      casos.enviar({
        tipo: 'geral',
        formato: 'pdf',
        desde: hoje,
        ate: new Date(2026, 0, 1),
        destinatario: 'a@b.org',
      }),
    ).toThrow()
    expect(repo.enviar).not.toHaveBeenCalled()
  })
})

describe('ImportarPlanilhas', () => {
  it('aceita só .xlsx de até 5 MB', () => {
    const repo = { enviar: vi.fn(async () => ({})) } as unknown as RepositorioImportacoes
    const casos = new ImportarPlanilhas(repo)
    expect(() => casos.enviar('AGENTES', new File(['x'], 'dados.csv'))).toThrow(/\.xlsx/)
    const grande = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'grande.xlsx')
    expect(() => casos.enviar('AGENTES', grande)).toThrow(/5 MB/)
    void casos.enviar('AGENTES', new File(['x'], 'Dados.XLSX'))
    expect(repo.enviar).toHaveBeenCalledTimes(1)
  })

  it('não manda campos sem coluna escolhida', async () => {
    const repo = { previa: vi.fn(async () => ({})) } as unknown as RepositorioImportacoes
    await new ImportarPlanilhas(repo).previa('i1', { nome: 'Nome', cpf: '' })
    expect(repo.previa).toHaveBeenCalledWith('i1', { nome: 'Nome' })
  })
})

describe('RecuperarSenha', () => {
  it('exige identificador e confirmação igual', () => {
    const repo = { solicitar: vi.fn(), redefinir: vi.fn() } as unknown as RepositorioRecuperacaoSenha
    const casos = new RecuperarSenha(repo)
    expect(() => casos.solicitar('  ')).toThrow()
    expect(() => casos.redefinir('tok', 'Senha12345x', 'Outra12345x')).toThrow(/confirmação/)
    expect(() => casos.redefinir('', 'Senha12345x', 'Senha12345x')).toThrow(/link/i)
    expect(repo.redefinir).not.toHaveBeenCalled()
  })
})
