import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react'

import AdminPagination from './AdminPagination.jsx'

afterEach(cleanup)

function paginasRenderizadas() {
  return screen
    .getAllByRole('button')
    .map((boton) => boton.textContent.trim())
    .filter((texto) => /^\d+$/.test(texto))
}

describe('AdminPagination', () => {
  it('muestra todos los números cuando hay pocas páginas', () => {
    render(
      <AdminPagination
        paginaActual={2}
        totalPaginas={4}
        cambiarPagina={() => {}}
      />,
    )

    expect(paginasRenderizadas()).toEqual([
      '1',
      '2',
      '3',
      '4',
    ])
  })

  it('acota la ventana con elipsis cuando hay muchas páginas', () => {
    render(
      <AdminPagination
        paginaActual={15}
        totalPaginas={29}
        cambiarPagina={() => {}}
      />,
    )

    const paginas = paginasRenderizadas()

    expect(paginas[0]).toBe('1')
    expect(paginas[paginas.length - 1]).toBe('29')
    expect(paginas).toContain('15')
    expect(paginas.length).toBeLessThanOrEqual(7)
    expect(
      screen.getAllByText('…').length,
    ).toBeGreaterThanOrEqual(2)
  })

  it('deshabilita anterior en la primera página y siguiente en la última', () => {
    const { rerender } = render(
      <AdminPagination
        paginaActual={1}
        totalPaginas={29}
        cambiarPagina={() => {}}
      />,
    )

    expect(
      screen.getByLabelText('Ir a la página anterior'),
    ).toHaveProperty('disabled', true)

    rerender(
      <AdminPagination
        paginaActual={29}
        totalPaginas={29}
        cambiarPagina={() => {}}
      />,
    )

    expect(
      screen.getByLabelText('Ir a la página siguiente'),
    ).toHaveProperty('disabled', true)
  })

  it('notifica la página seleccionada', () => {
    const cambiarPagina = vi.fn()

    render(
      <AdminPagination
        paginaActual={5}
        totalPaginas={29}
        cambiarPagina={cambiarPagina}
      />,
    )

    fireEvent.click(
      screen.getByLabelText('Ir a la página 6'),
    )

    expect(cambiarPagina).toHaveBeenCalledWith(6)
  })
})
