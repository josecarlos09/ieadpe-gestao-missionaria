import { describe, expect, it, vi } from 'vitest'

import type { ErroValidacao } from '@/application/erros'
import { repositorioUsuariosFalso, usuarioExemplo } from '@/testes/falsos'

import { SalvarUsuario } from './salvar-usuario'

const dados = { login: ' ana.souza ', nome: ' Ana Souza ', email: '', perfil: 'AGENTE' as const }

describe('SalvarUsuario', () => {
  it('cadastra com a senha inicial e dados aparados', async () => {
    const repositorio = repositorioUsuariosFalso({
      cadastrar: vi.fn().mockResolvedValue(usuarioExemplo()),
    })
    await new SalvarUsuario(repositorio).executar({ ...dados, senha: 'Inicial123' })
    expect(repositorio.cadastrar).toHaveBeenCalledWith({
      login: 'ana.souza',
      nome: 'Ana Souza',
      email: undefined,
      perfil: 'AGENTE',
      senha: 'Inicial123',
    })
  })

  it('no cadastro, exige senha que siga a regra', async () => {
    const repositorio = repositorioUsuariosFalso()
    const semSenha = await new SalvarUsuario(repositorio).executar(dados).catch((e: unknown) => e)
    expect((semSenha as ErroValidacao).campos.senha).toBe(
      'Defina uma senha para o primeiro acesso.',
    )
    const fraca = await new SalvarUsuario(repositorio)
      .executar({ ...dados, senha: 'abc' })
      .catch((e: unknown) => e)
    expect((fraca as ErroValidacao).campos.senha).toBe(
      'Use pelo menos 8 caracteres, com letras e números, sem espaços.',
    )
    expect(repositorio.cadastrar).not.toHaveBeenCalled()
  })

  it('na edição, envia a versão lida e nunca a senha', async () => {
    const repositorio = repositorioUsuariosFalso({
      atualizar: vi.fn().mockResolvedValue(usuarioExemplo()),
    })
    await new SalvarUsuario(repositorio).executar(
      { ...dados, senha: 'Ignorada123' },
      { id: 'u1', versao: 4 },
    )
    expect(repositorio.atualizar).toHaveBeenCalledWith(
      'u1',
      {
        login: 'ana.souza',
        nome: 'Ana Souza',
        email: undefined,
        perfil: 'AGENTE',
        senha: undefined,
      },
      4,
    )
  })
})
