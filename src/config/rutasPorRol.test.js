import { describe, expect, it } from 'vitest'

import {
  esDestinoPermitidoParaRol,
} from './rutasPorRol.js'

describe('esDestinoPermitidoParaRol', () => {
  it('permite al becario volver a la ruta de unirse', () => {
    expect(
      esDestinoPermitidoParaRol(
        'Becario',
        '/actividades/unirse?token=abc',
      ),
    ).toBe(true)
  })

  it('no permite al becario volver al panel administrativo', () => {
    expect(
      esDestinoPermitidoParaRol(
        'Becario',
        '/admin-principal/dashboard',
      ),
    ).toBe(false)
  })

  it('permite al administrador volver al panel', () => {
    expect(
      esDestinoPermitidoParaRol(
        'Admin General',
        '/admin-principal/actividades',
      ),
    ).toBe(true)
  })

  it('rechaza rutas externas o relativas', () => {
    expect(
      esDestinoPermitidoParaRol('Becario', '//evil.test'),
    ).toBe(false)
    expect(
      esDestinoPermitidoParaRol('Becario', 'actividades'),
    ).toBe(false)
  })
})
