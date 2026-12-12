import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { criarCasosDeUsoFalsos, renderizarEm, sessaoDe } from '@/testes/renderizar'

describe('Alterar minha senha', () => {
  it('"Como usar" orienta os passos, a regra da senha e os cuidados de segurança', async () => {
    const { casos } = criarCasosDeUsoFalsos(sessaoDe('COORDENACAO'))
    renderizarEm('/minha-senha', casos)
    const ajuda = await screen.findByRole('region', { name: 'Como usar' })
    const [passos, requisitos] = within(ajuda).getAllByRole('list')
    expect(within(passos!).getAllByRole('listitem')).toHaveLength(4)
    expect(passos).toHaveTextContent(/senha que você usa hoje/)
    expect(passos).toHaveTextContent(/Repita a nova senha/)
    expect(requisitos).toHaveTextContent(/Pelo menos 8 caracteres/)
    expect(requisitos).toHaveTextContent(/Letras e números/)
    expect(requisitos).toHaveTextContent(/Diferente da senha atual/)
    expect(ajuda).toHaveTextContent(/A senha é pessoal/)
    // O formulário continua o mesmo.
    expect(screen.getByLabelText(/^Senha atual/, { selector: 'input' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Salvar nova senha' })).toBeInTheDocument()
  })
})
