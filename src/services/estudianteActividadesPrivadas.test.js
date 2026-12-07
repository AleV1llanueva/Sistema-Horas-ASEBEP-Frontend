import { describe, expect, it } from 'vitest'

import {
  normalizarAccesoActividad,
} from './estudianteActividadesService.js'

describe('normalizarAccesoActividad', () => {
  it('conserva puedeUnirse y el motivo', () => {
    const acceso = normalizarAccesoActividad({
      id: 1,
      titulo: 'Jornada',
      puede_unirse: false,
      motivo: 'carrera',
    })

    expect(acceso.puedeUnirse).toBe(false)
    expect(acceso.motivo).toBe('carrera')
  })

  it('normaliza carreras y datos de la actividad', () => {
    const acceso = normalizarAccesoActividad({
      id: 1,
      titulo: 'Jornada',
      fecha_actividad: '2026-12-20',
      hora_inicio: '08:00:00',
      hora_final: '10:00:00',
      horas_asignar: 4,
      cupos: 20,
      cupos_disponibles: 18,
      es_privada: true,
      carreras: [1, '2', 'x'],
      puede_unirse: true,
    })

    expect(acceso.carreras).toEqual([1, 2])
    expect(acceso.esPrivada).toBe(true)
    expect(acceso.cuposDisponibles).toBe(18)
    expect(acceso.horasAcreditables).toBe(4)
  })
})
