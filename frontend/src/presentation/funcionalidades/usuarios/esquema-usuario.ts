import { z } from 'zod'

import { PERFIS_USUARIO } from '@/domain/entidades/enumeracoes'
import { type DadosUsuario, senhaForte, type Usuario } from '@/domain/entidades/usuario'
import { MENSAGEM_REGRA_SENHA } from '@/application/casos-de-uso/autenticacao/alterar-senha'

/** Espelha a validação da API (UsuarioRecordDto), para o erro aparecer antes do envio. */
export function esquemaUsuario(editando: boolean) {
  return z.object({
    login: z
      .string()
      .trim()
      .min(1, 'Informe o login.')
      .max(60, 'Login com no máximo 60 caracteres.')
      .regex(/^[A-Za-z0-9._-]+$/, 'Use letras, números, ponto, hífen ou sublinhado no login.'),
    nome: z
      .string()
      .trim()
      .min(1, 'Informe o nome.')
      .max(120, 'Nome com no máximo 120 caracteres.'),
    email: z
      .string()
      .trim()
      .max(160, 'E-mail com no máximo 160 caracteres.')
      .refine((valor) => valor === '' || z.email().safeParse(valor).success, 'E-mail inválido.'),
    perfil: z.enum(PERFIS_USUARIO, 'Escolha o perfil.'),
    senha: z
      .string()
      .refine((senha) => editando || senha.length > 0, 'Defina uma senha para o primeiro acesso.')
      .refine((senha) => editando || senha.length === 0 || senhaForte(senha), MENSAGEM_REGRA_SENHA),
  })
}

export type ValoresUsuario = z.infer<ReturnType<typeof esquemaUsuario>>

export const CAMPOS_FORMULARIO_USUARIO = ['login', 'nome', 'email', 'perfil', 'senha'] as const

export const VALORES_INICIAIS_USUARIO: Partial<ValoresUsuario> = {
  login: '',
  nome: '',
  email: '',
  senha: '',
}

export function paraDadosUsuario(valores: ValoresUsuario, editando: boolean): DadosUsuario {
  return {
    login: valores.login,
    nome: valores.nome,
    email: valores.email,
    perfil: valores.perfil,
    ...(editando ? {} : { senha: valores.senha }),
  }
}

export function paraValoresUsuario(usuario: Usuario): ValoresUsuario {
  return {
    login: usuario.login,
    nome: usuario.nome,
    email: usuario.email ?? '',
    perfil: usuario.perfil,
    senha: '',
  }
}
