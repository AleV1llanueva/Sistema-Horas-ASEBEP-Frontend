import { describe, expect, it } from 'vitest'

import { mensajeMotivo } from './JoinActivity.jsx'

describe('mensajeMotivo', () => {
  it('explica el motivo de carrera', () => {
    expect(mensajeMotivo('carrera')).toContain('carreras')
  })

  it('explica cuando no hay cupos', () => {
    expect(mensajeMotivo('cupos')).toContain('cupos')
  })

  it('devuelve vacío para un motivo desconocido', () => {
    expect(mensajeMotivo('otro')).toBe('')
  })
})
