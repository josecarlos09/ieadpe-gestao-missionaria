import type { DadosUsuario, Usuario, UsuarioLogado } from '@/domain/entidades/usuario'

import type { UsuarioDto, UsuarioEntradaDto } from '../dtos'
import { lerDataHora } from './datas'

export function lerUsuario(dto: UsuarioDto): Usuario {
  return {
    id: dto.id,
    login: dto.login,
    nome: dto.nome,
    email: dto.email ?? undefined,
    perfil: dto.perfil,
    status: dto.status,
    criadoEm: lerDataHora(dto.criadoEm),
    atualizadoEm: lerDataHora(dto.atualizadoEm),
    versao: dto.versao,
  }
}

export function lerUsuarioLogado(dto: UsuarioDto): UsuarioLogado {
  return { id: dto.id, login: dto.login, nome: dto.nome, perfil: dto.perfil }
}

export function escreverUsuario(dados: DadosUsuario): UsuarioEntradaDto {
  const email = dados.email?.trim()
  return {
    login: dados.login.trim(),
    nome: dados.nome.trim(),
    email: email ? email : undefined,
    perfil: dados.perfil,
    senha: dados.senha,
  }
}
