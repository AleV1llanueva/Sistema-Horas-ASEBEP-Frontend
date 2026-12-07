import { describe, expect, it } from 'vitest'

import { construirEnlaceAcceso } from './ActivityAccessPanel.jsx'

describe('construirEnlaceAcceso', () => {
  it('arma el enlace con el token sobre el origen actual', () => {
    expect(construirEnlaceAcceso('abc')).toBe(
      `${window.location.origin}/actividades/unirse?token=abc`,
    )
  })
})
