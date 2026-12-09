import { Slot } from '@radix-ui/react-slot'
import {
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent,
  type ReactElement,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'

/** Espera antes de mostrar no mouse: passar por cima de uma tabela não acende dica em tudo. */
const ESPERA_MOUSE = 300
/** Folga para o mouse ir do botão até a dica sem ela sumir (WCAG 1.4.13). */
const ESPERA_FECHAR = 120
const AFASTAMENTO = 8
const MARGEM_TELA = 8

interface DicaProps {
  /** A palavra que aparece na dica ("Excluir"). */
  texto: string
  /**
   * Nome do botão para o leitor de tela, quando dá para ser mais preciso ("Excluir Maria").
   * Precisa começar pelo `texto`, para quem fala o comando por voz achar o botão.
   */
  nome?: string
  /** O botão só com ícone. Recebe o nome acessível e os eventos da dica. */
  children: ReactElement
}

/**
 * Dica para botão só com ícone: aparece ao passar o mouse e ao chegar pelo teclado, some com
 * Esc, ao sair ou ao perder o foco. Não usa o `title` do navegador, que não aparece no
 * teclado nem no toque e demora a surgir. A palavra da dica é também o nome do botão.
 */
export function Dica({ texto, nome, children }: DicaProps) {
  const gatilho = useRef<HTMLElement>(null)
  const balao = useRef<HTMLSpanElement>(null)
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined)
  const [aberta, setAberta] = useState(false)

  function agendar(abrir: boolean, atraso: number) {
    clearTimeout(espera.current)
    espera.current = setTimeout(() => setAberta(abrir), atraso)
  }

  function abrirAgora() {
    clearTimeout(espera.current)
    setAberta(true)
  }

  function fecharAgora() {
    clearTimeout(espera.current)
    setAberta(false)
  }

  useEffect(() => () => clearTimeout(espera.current), [])

  // Fixa a dica acima do botão (abaixo, se não couber), sem passar das bordas da tela. Fica no
  // <body> para não ser cortada pela rolagem da tabela.
  useLayoutEffect(() => {
    const elemento = balao.current
    const alvo = gatilho.current?.getBoundingClientRect()
    if (!aberta || !elemento || !alvo) return
    const dica = elemento.getBoundingClientRect()
    const centro = alvo.left + alvo.width / 2 - dica.width / 2
    const left = Math.min(
      Math.max(centro, MARGEM_TELA),
      window.innerWidth - dica.width - MARGEM_TELA,
    )
    const acima = alvo.top - dica.height - AFASTAMENTO
    const top = acima >= MARGEM_TELA ? acima : alvo.bottom + AFASTAMENTO
    elemento.style.top = `${top}px`
    elemento.style.left = `${left}px`
    elemento.style.visibility = 'visible'
  }, [aberta])

  // Fixa na tela, a dica ficaria para trás ao rolar: some, como a do navegador.
  useEffect(() => {
    if (!aberta) return
    const fechar = () => setAberta(false)
    window.addEventListener('scroll', fechar, true)
    window.addEventListener('resize', fechar)
    return () => {
      window.removeEventListener('scroll', fechar, true)
      window.removeEventListener('resize', fechar)
    }
  }, [aberta])

  function aoFocar(evento: FocusEvent<HTMLElement>) {
    // Só o foco do teclado: o toque também foca o botão, e a dica ficaria presa na tela.
    let peloTeclado = true
    try {
      peloTeclado = evento.currentTarget.matches(':focus-visible')
    } catch {
      // Navegador sem :focus-visible: na dúvida, mostra.
    }
    if (peloTeclado) abrirAgora()
  }

  function aoEntrar(evento: PointerEvent<HTMLElement>) {
    if (evento.pointerType === 'mouse') agendar(true, ESPERA_MOUSE)
  }

  function aoTeclar(evento: KeyboardEvent<HTMLElement>) {
    if (evento.key === 'Escape' && aberta) {
      // Fecha só a dica, não a folha ou o menu em volta.
      evento.stopPropagation()
      fecharAgora()
    }
  }

  return (
    <>
      <Slot
        ref={gatilho}
        aria-label={nome ?? texto}
        onFocus={aoFocar}
        onBlur={fecharAgora}
        onPointerEnter={aoEntrar}
        onPointerLeave={() => agendar(false, ESPERA_FECHAR)}
        onPointerDown={fecharAgora}
        onKeyDown={aoTeclar}
      >
        {children}
      </Slot>
      {aberta &&
        createPortal(
          <span
            ref={balao}
            // O nome do botão já diz a mesma palavra: o leitor de tela não precisa ouvir duas vezes.
            aria-hidden
            data-dica
            onPointerEnter={() => clearTimeout(espera.current)}
            onPointerLeave={() => agendar(false, ESPERA_FECHAR)}
            // Escondida até a medida acima a pôr no lugar, antes de a tela ser pintada.
            style={{ visibility: 'hidden', top: 0, left: 0 }}
            className="fixed z-50 rounded-md bg-tinta px-2.5 py-1.5 text-sm font-medium whitespace-nowrap text-white shadow-flutuante"
          >
            {texto}
          </span>,
          document.body,
        )}
    </>
  )
}
