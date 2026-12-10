import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { criarCasosDeUsoFalsos, renderizarEm } from '@/testes/renderizar'

describe('Recuperação de senha', () => {
  it('o login só oferece "Esqueceu a senha?" quando o e-mail está configurado', async () => {
    const { casos } = criarCasosDeUsoFalsos()
    vi.mocked(casos.integracoes.recuperacao.disponivel).mockResolvedValue(true)
    renderizarEm('/login', casos)
    expect(await screen.findByRole('link', { name: 'Esqueceu a senha?' })).toHaveAttribute('href', '/recuperar-senha')
  })

  it('sem e-mail configurado, orienta a falar com a coordenação', async () => {
    const { casos } = criarCasosDeUsoFalsos()
    renderizarEm('/login', casos)
    expect(await screen.findByText(/Fale com a coordenação/)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Esqueceu a senha?' })).not.toBeInTheDocument()
  })

  it('pede o link pelo usuário ou e-mail e responde sem revelar se existe', async () => {
    const { casos } = criarCasosDeUsoFalsos()
    vi.mocked(casos.integracoes.recuperacao.solicitar).mockResolvedValue()
    renderizarEm('/recuperar-senha', casos)
    await userEvent.type(await screen.findByRole('textbox', { name: /Usuário ou e-mail/ }), 'maria')
    await userEvent.click(screen.getByRole('button', { name: /Enviar link/ }))
    await waitFor(() => expect(casos.integracoes.recuperacao.solicitar).toHaveBeenCalledWith('maria'))
    expect(await screen.findByText(/Se houver um cadastro/)).toBeInTheDocument()
  })

  it('redefine a senha com o token do link', async () => {
    const { casos } = criarCasosDeUsoFalsos()
    vi.mocked(casos.integracoes.recuperacao.redefinir).mockResolvedValue()
    renderizarEm('/redefinir-senha?token=abc123', casos)
    await userEvent.type(await screen.findByLabelText('Nova senha'), 'NovaSenha2026')
    await userEvent.type(screen.getByLabelText('Repita a nova senha'), 'NovaSenha2026')
    await userEvent.click(screen.getByRole('button', { name: /Salvar nova senha/ }))
    await waitFor(() =>
      expect(casos.integracoes.recuperacao.redefinir).toHaveBeenCalledWith('abc123', 'NovaSenha2026', 'NovaSenha2026'),
    )
    expect(await screen.findByRole('link', { name: /Entrar/ })).toHaveAttribute('href', '/login')
  })
})
