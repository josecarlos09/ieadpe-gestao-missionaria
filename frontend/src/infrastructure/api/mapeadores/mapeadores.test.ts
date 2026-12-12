import { describe, expect, it } from 'vitest'

import { ErroValidacao } from '@/application/erros'

import type { AuditoriaDetalheDto, UsuarioDto } from '../dtos'
import { lerDetalheAuditoria, lerResumoAuditoria } from './auditoria'
import { escreverData, escreverDataHora, lerData, lerDataHora } from './datas'
import { escreverPaginacao } from './paginacao'
import { escreverUsuario, lerUsuario } from './usuario'
import { comCamposDoDominio } from './validacao'

describe('datas', () => {
  it('lê data e hora da API como horário local', () => {
    const data = lerDataHora('2026-11-17T22:09:10')
    expect([data.getHours(), data.getMinutes(), data.getDate()]).toEqual([22, 9, 17])
  })

  it('lê LocalDate como meia-noite local (e não UTC)', () => {
    const data = lerData('2026-11-14')
    expect([data.getFullYear(), data.getMonth(), data.getDate(), data.getHours()]).toEqual([
      2026, 10, 14, 0,
    ])
  })

  it('escreve sem fuso e sem "Z", como a API espera', () => {
    const data = new Date(2026, 10, 14, 10, 30, 0)
    expect(escreverDataHora(data)).toBe('2026-11-14T10:30:00')
    expect(escreverData(data)).toBe('2026-11-14')
  })
})

describe('usuario', () => {
  const dto: UsuarioDto = {
    id: 'u1',
    login: 'maria.silva',
    nome: 'Maria da Silva',
    email: 'maria@exemplo.org',
    perfil: 'COORDENACAO',
    status: 'ATIVO',
    criadoEm: '2026-12-09T10:30:00',
    atualizadoEm: '2026-12-09T11:00:00',
    versao: 3,
  }

  it('converte o DTO no formato do domínio', () => {
    const usuario = lerUsuario(dto)
    expect(usuario).toMatchObject({
      id: 'u1',
      login: 'maria.silva',
      perfil: 'COORDENACAO',
      versao: 3,
    })
    expect(usuario.criadoEm.getHours()).toBe(10)
  })

  it('escreve só os campos que a API recebe, sem e-mail vazio', () => {
    expect(
      escreverUsuario({
        login: ' ana ',
        nome: 'Ana',
        email: '',
        perfil: 'AGENTE',
        senha: 'Senha123',
      }),
    ).toEqual({ login: 'ana', nome: 'Ana', email: undefined, perfil: 'AGENTE', senha: 'Senha123' })
  })

  it('mantém os nomes de campo dos erros de validação (API e domínio usam os mesmos)', async () => {
    const operacao = () => Promise.reject(new ErroValidacao('x', { login: 'já existe' }))
    const erro = await comCamposDoDominio(operacao, {}).catch((e: unknown) => e)
    expect((erro as ErroValidacao).campos).toEqual({ login: 'já existe' })
  })
})

describe('auditoria', () => {
  it('lê o resumo da lista, sem estado', () => {
    const resumo = lerResumoAuditoria({
      id: 'a0',
      dataHora: '2026-12-09T13:05:00-03:00',
      usuarioLogin: null,
      operacao: 'LOGIN',
      entidade: 'USUARIO',
      resultado: 'SUCESSO',
      temDetalhes: false,
      alteracao: false,
    })
    expect(resumo.usuarioLogin).toBeUndefined()
    expect(resumo.temDetalhes).toBe(false)
  })

  it('lê data com fuso e o estado em JSON', () => {
    const dto: AuditoriaDetalheDto = {
      id: 'a1',
      dataHora: '2026-12-09T13:05:00-03:00',
      usuarioLogin: 'admin',
      operacao: 'USUARIO_INATIVADO',
      entidade: 'USUARIO',
      registroId: 'u1',
      antes: '{"status":"ATIVO"}',
      depois: '{"status":"INATIVO"}',
      resultado: 'SUCESSO',
    }
    const registro = lerDetalheAuditoria(dto)
    expect(registro.dataHora.toISOString()).toBe('2026-12-09T16:05:00.000Z')
    expect(registro.antes).toEqual({ status: 'ATIVO' })
    expect(registro.depois).toEqual({ status: 'INATIVO' })
  })

  it('tolera estado ausente ou malformado', () => {
    const registro = lerDetalheAuditoria({
      id: 'a2',
      dataHora: '2026-12-09T13:05:00-03:00',
      operacao: 'LOGIN_FALHA',
      entidade: 'USUARIO',
      antes: 'não é json',
      resultado: 'FALHA',
    })
    expect(registro.antes).toBeUndefined()
    expect(registro.depois).toBeUndefined()
  })
})

describe('escreverPaginacao', () => {
  it('traduz o campo de ordenação para o nome da API', () => {
    expect(
      escreverPaginacao(
        { pagina: 2, tamanho: 20, ordenarPor: 'criadoEm', direcao: 'desc' },
        { criadoEm: 'criadoEm' },
      ),
    ).toEqual({ page: 2, size: 20, sort: 'criadoEm,desc' })
  })
})
