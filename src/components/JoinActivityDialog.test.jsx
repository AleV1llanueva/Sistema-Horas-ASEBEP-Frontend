import { describe, expect, it } from 'vitest'

import { clasificarAcceso } from './JoinActivityDialog.jsx'

describe('clasificarAcceso', () => {
  it('detecta un enlace con token', () => {
    expect(
      clasificarAcceso(
        'https://x.test/actividades/unirse?token=abc',
      ),
    ).toEqual({
      tipo: 'enlace',
      token: 'abc',
    })
  })

  it('detecta una llave', () => {
    expect(clasificarAcceso('medicina-2026')).toEqual({
      tipo: 'llave',
      llave: 'medicina-2026',
    })
  })
})
