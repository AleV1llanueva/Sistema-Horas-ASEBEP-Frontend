
import { describe, expect, it } from 'vitest'
import { normalizarActividad } from './normalizar'
import type { ActividadApi } from './api'

const apiBase: ActividadApi = {
  id: 7,
  titulo: 'Limpieza de playa',
  descripcion: 'Jornada de limpieza',
  ubicacion: 'Puerto Cortés',
  fecha_actividad: '2026-11-25',
  horas_asignar: 4,
  hora_inicio: '08:00:00',
  hora_final: '12:00:00',
  cupos: 30,
  cupos_disponibles: 28,
  estado: 'Programada',
}

describe('normalizarActividad', () => {
  it('traduce snake_case del backend a camelCase de la UI', () => {
    const actividad = normalizarActividad(apiBase)

    expect(actividad.lugar).toBe('Puerto Cortés')
    expect(actividad.horaInicio).toBe('08:00')
    expect(actividad.horaFin).toBe('12:00')
    expect(actividad.horasAcreditables).toBe(4)
    expect(actividad.cuposTotales).toBe(30)
  })

  it('recorta los segundos de las horas ISO', () => {
    const actividad = normalizarActividad({ ...apiBase, hora_inicio: '8:5:0' })
    expect(actividad.horaInicio).toMatch(/^\d{2}:\d{2}$/)
  })

  it('cae en Programada si el estado no se reconoce', () => {
    expect(normalizarActividad({ ...apiBase, estado: 'X' }).estado).toBe('Programada')
  })

  it('conserva los estados dinámicos del backend', () => {
    expect(normalizarActividad({ ...apiBase, estado: 'En curso' }).estado).toBe('En curso')
    expect(normalizarActividad({ ...apiBase, estado: 'Cancelada' }).estado).toBe('Cancelada')
  })
})
