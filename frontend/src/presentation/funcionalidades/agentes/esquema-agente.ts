import { format, parseISO } from 'date-fns'
import { z } from 'zod'

import { MENSAGEM_REGRA_SENHA } from '@/application/casos-de-uso/autenticacao/alterar-senha'
import type { Agente, DadosAgente } from '@/domain/entidades/gestao'
import { senhaForte } from '@/domain/entidades/usuario'
import { campoCpf, campoTelefone } from '@/presentation/lib/campos-documentos'
import { formatarCpf, formatarTelefone } from '@/presentation/lib/mascaras'

/** Espelha a validação da API (AgenteRecordDto e AcessoAgenteRecordDto). */
export const esquemaAgente = z
  .object({
    nome: z
      .string()
      .trim()
      .min(1, 'Informe o nome.')
      .max(120, 'Nome com no máximo 120 caracteres.'),
    cpf: campoCpf,
    telefone: campoTelefone,
    email: z
      .string()
      .trim()
      .max(160, 'E-mail com no máximo 160 caracteres.')
      .refine((valor) => valor === '' || z.email().safeParse(valor).success, 'E-mail inválido.'),
    congregacaoId: z.string().min(1, 'Escolha a congregação.'),
    areaId: z.string().min(1, 'Escolha a área.'),
    dataCadastro: z
      .string()
      .refine(
        (valor) => !valor || valor <= format(new Date(), 'yyyy-MM-dd'),
        'A data não pode estar no futuro.',
      ),
    observacoes: z.string().max(500, 'Observações com no máximo 500 caracteres.'),
    criarAcesso: z.boolean(),
    login: z.string(),
    senha: z.string(),
  })
  .superRefine((valores, ctx) => {
    if (!valores.criarAcesso) return
    const login = valores.login.trim()
    if (!login) ctx.addIssue({ code: 'custom', path: ['login'], message: 'Informe o login.' })
    else if (!/^[A-Za-z0-9._-]+$/.test(login))
      ctx.addIssue({
        code: 'custom',
        path: ['login'],
        message: 'Use letras, números, ponto, hífen ou sublinhado no login.',
      })
    if (!valores.senha)
      ctx.addIssue({ code: 'custom', path: ['senha'], message: 'Defina a senha inicial.' })
    else if (!senhaForte(valores.senha))
      ctx.addIssue({ code: 'custom', path: ['senha'], message: MENSAGEM_REGRA_SENHA })
  })

export type ValoresAgente = z.infer<typeof esquemaAgente>

export const CAMPOS_FORMULARIO_AGENTE = [
  'nome',
  'cpf',
  'telefone',
  'email',
  'congregacaoId',
  'areaId',
  'dataCadastro',
  'observacoes',
  'login',
  'senha',
] as const

export const VALORES_INICIAIS_AGENTE: ValoresAgente = {
  nome: '',
  cpf: '',
  telefone: '',
  email: '',
  congregacaoId: '',
  areaId: '',
  dataCadastro: '',
  observacoes: '',
  criarAcesso: false,
  login: '',
  senha: '',
}

export function paraDadosAgente(valores: ValoresAgente): DadosAgente {
  return {
    nome: valores.nome,
    cpf: valores.cpf || undefined,
    telefone: valores.telefone || undefined,
    email: valores.email || undefined,
    congregacaoId: valores.congregacaoId,
    areaId: valores.areaId,
    dataCadastro: valores.dataCadastro ? parseISO(valores.dataCadastro) : undefined,
    observacoes: valores.observacoes || undefined,
    acesso: valores.criarAcesso ? { login: valores.login, senha: valores.senha } : undefined,
  }
}

export function paraValoresAgente(agente: Agente): ValoresAgente {
  return {
    ...VALORES_INICIAIS_AGENTE,
    nome: agente.nome,
    cpf: formatarCpf(agente.cpf) ?? '',
    telefone: formatarTelefone(agente.telefone) ?? '',
    email: agente.email ?? '',
    congregacaoId: agente.congregacao.id,
    areaId: agente.area.id,
    dataCadastro: format(agente.dataCadastro, 'yyyy-MM-dd'),
    observacoes: agente.observacoes ?? '',
  }
}
