import { z } from 'zod'

import { cpfValido, soDigitos, telefoneValido } from '@/domain/documentos'

/** CPF opcional: vazio passa; preenchido, precisa dos 11 números com os dígitos certos. */
export const campoCpf = z
  .string()
  .refine((cpf) => !soDigitos(cpf) || cpfValido(cpf), 'CPF inválido. Confira os 11 números.')

/** Celular opcional: vazio passa; preenchido, precisa do DDD. */
export const campoTelefone = z
  .string()
  .refine(
    (telefone) => !soDigitos(telefone) || telefoneValido(telefone),
    'Informe o DDD e o número, como (81) 99876-1234.',
  )
