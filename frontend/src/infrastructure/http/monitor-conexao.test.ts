import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { lerRetryAfter } from './cliente-http'
import { MonitorConexao } from './monitor-conexao'

function criar(verificar: () => Promise<boolean>, maximoTentativas = 3) {
  return new MonitorConexao({
    verificar,
    esperaInicialMs: 1000,
    esperaMaximaMs: 4000,
    maximoTentativas,
    avisoDeVoltaMs: 500,
    sortear: () => 0,
    escutarNavegador: false,
  })
}

/** Deixa as promessas pendentes (a verificação) terminarem. */
async function esvaziar() {
  await vi.advanceTimersByTimeAsync(0)
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('MonitorConexao', () => {
  it('servidor fora: tenta de novo com espera progressiva e para no limite', async () => {
    const verificar = vi.fn().mockResolvedValue(false)
    const monitor = criar(verificar)

    monitor.informarFalha('servidor')
    expect(monitor.estado().situacao).toBe('servidor-indisponivel')
    expect(monitor.estado().proximaTentativaEm).toBeDefined()

    // O pedido acabou de falhar: a 1ª conferência espera 1 s; depois 2 s, 4 s (limite) e esgota.
    await vi.advanceTimersByTimeAsync(999)
    expect(verificar).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(verificar).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1999)
    expect(verificar).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(verificar).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(4000)
    expect(verificar).toHaveBeenCalledTimes(3)
    expect(monitor.estado()).toMatchObject({ situacao: 'servidor-indisponivel', esgotou: true })

    await vi.advanceTimersByTimeAsync(60_000)
    expect(verificar).toHaveBeenCalledTimes(3)
  })

  it('"Tentar agora" confere na hora e, se voltou, avisa e recarrega as telas', async () => {
    const verificar = vi.fn().mockResolvedValue(false)
    const monitor = criar(verificar, 1)
    const recarregar = vi.fn()
    monitor.aoRestabelecer(recarregar)

    monitor.informarFalha('servidor')
    await vi.advanceTimersByTimeAsync(1000)
    expect(monitor.estado().esgotou).toBe(true)

    verificar.mockResolvedValue(true)
    monitor.tentarAgora()
    expect(monitor.estado().situacao).toBe('reconectando')
    await esvaziar()
    expect(monitor.estado()).toMatchObject({ situacao: 'restabelecida', ultimaQueda: 'servidor' })
    expect(recarregar).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(500)
    expect(monitor.estado().situacao).toBe('conectado')
  })

  it('várias falhas seguidas não abrem várias sequências de tentativa', async () => {
    const verificar = vi.fn().mockResolvedValue(false)
    const monitor = criar(verificar)
    monitor.informarFalha('servidor')
    monitor.informarFalha('servidor')
    monitor.informarFalha('servidor')
    await vi.advanceTimersByTimeAsync(1000)
    expect(verificar).toHaveBeenCalledTimes(1)
  })

  it('sem internet é diferente de servidor fora e não consulta a API', async () => {
    const verificar = vi.fn().mockResolvedValue(true)
    const monitor = criar(verificar)
    monitor.informarFalha('sem-internet')
    await vi.advanceTimersByTimeAsync(10_000)
    expect(monitor.estado().situacao).toBe('sem-internet')
    expect(verificar).not.toHaveBeenCalled()
  })

  it('uma resposta qualquer da API encerra a queda', async () => {
    const verificar = vi.fn().mockResolvedValue(false)
    const monitor = criar(verificar)
    monitor.informarFalha('servidor')
    monitor.informarSucesso()
    expect(monitor.estado().situacao).toBe('restabelecida')
    // A tentativa agendada foi cancelada: a API já respondeu.
    await vi.advanceTimersByTimeAsync(60_000)
    expect(verificar).not.toHaveBeenCalled()
  })
})

describe('lerRetryAfter', () => {
  it('lê segundos e limita a 1 minuto', () => {
    expect(lerRetryAfter('5')).toBe(5000)
    expect(lerRetryAfter('600')).toBe(60_000)
    expect(lerRetryAfter(null)).toBeUndefined()
    expect(lerRetryAfter('0')).toBeUndefined()
    expect(lerRetryAfter('abc')).toBeUndefined()
  })
})
