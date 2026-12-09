import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

const apiFetchMock = vi.fn()

vi.mock('./api.js', () => ({
  apiFetch: (...args) => apiFetchMock(...args),
}))

vi.mock('./sesionService.js', () => ({
  obtenerNumeroCuentaSesion: () => '20190001',
}))

import {
  listarActividadesDisponibles,
} from './estudianteActividadesService.js'

describe('contrato de GET /actividades', () => {
  beforeEach(() => {
    apiFetchMock.mockReset()
  })

  it('acepta que la API responda con un arreglo plano', async () => {
    apiFetchMock.mockImplementation((endpoint) => {
      if (endpoint.startsWith('/actividades')) {
        return Promise.resolve([
          {
            id: 1,
            titulo: 'Jornada de limpieza',
            fecha_actividad: '2099-01-15',
            hora_inicio: '08:00:00',
            hora_final: '10:00:00',
            cupos: 20,
            cupos_disponibles: 10,
            estado: 'programada',
          },
        ])
      }

      return Promise.resolve([])
    })

    const actividades =
      await listarActividadesDisponibles()

    expect(actividades).toHaveLength(1)
    expect(actividades[0].id).toBe('1')
    expect(actividades[0].titulo).toBe(
      'Jornada de limpieza',
    )
  })
})
