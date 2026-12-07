import { describe, expect, it } from 'vitest'

import { extraerTokenDeEnlace } from './accesoActividad.js'

describe('extraerTokenDeEnlace', () => {
  it('devuelve el token de un enlace completo', () => {
    expect(
      extraerTokenDeEnlace(
        'https://app.test/actividades/unirse?token=abc123',
      ),
    ).toBe('abc123')
  })

  it('devuelve null si el texto no es un enlace con token', () => {
    expect(extraerTokenDeEnlace('medicina-2026')).toBeNull()
    expect(extraerTokenDeEnlace('')).toBeNull()
  })
})
