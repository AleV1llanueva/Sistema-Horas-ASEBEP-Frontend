import { describe, expect, it } from 'vitest'

import {
  agruparMesesPorAnio,
  alternarSeleccionMeses,
  describirSeleccionMeses,
} from './mesesAportacion.js'

const meses = [
  { clave: '2025-09', anio: 2025, mes: 9, estado: 'pagado' },
  { clave: '2025-10', anio: 2025, mes: 10, estado: 'pagado' },
  { clave: '2025-11', anio: 2025, mes: 11, estado: 'pendiente' },
  { clave: '2026-02', anio: 2026, mes: 2, estado: 'pendiente' },
  { clave: '2026-03', anio: 2026, mes: 3, estado: 'no_iniciado' },
  { clave: '2026-04', anio: 2026, mes: 4, estado: 'no_iniciado' },
]

const primeroPendiente = '2025-11'

describe('alternarSeleccionMeses', () => {
  it('selecciona desde el primer pendiente hasta el mes clicado', () => {
    expect(
      alternarSeleccionMeses({
        meses,
        primeroPendiente,
        seleccion: [],
        claveClic: '2026-03',
      }),
    ).toEqual([
      '2025-11',
      '2026-02',
      '2026-03',
    ])
  })

  it('el clic en el primer pendiente deja solo ese mes (reducir)', () => {
    expect(
      alternarSeleccionMeses({
        meses,
        primeroPendiente,
        seleccion: ['2025-11', '2026-02', '2026-03'],
        claveClic: '2025-11',
      }),
    ).toEqual(['2025-11'])
  })

  it('permite seleccionar meses por adelantado (no_iniciado)', () => {
    expect(
      alternarSeleccionMeses({
        meses,
        primeroPendiente,
        seleccion: [],
        claveClic: '2026-04',
      }),
    ).toHaveLength(4)
  })

  it('ignora meses anteriores al primer pendiente', () => {
    expect(
      alternarSeleccionMeses({
        meses,
        primeroPendiente,
        seleccion: [],
        claveClic: '2025-09',
      }),
    ).toEqual([])
  })
})

describe('describirSeleccionMeses', () => {
  it('describe un rango con cantidad y monto', () => {
    expect(
      describirSeleccionMeses({
        meses,
        seleccion: ['2026-02', '2026-03', '2026-04'],
      }),
    ).toBe('Febrero a Abril (3 meses, L 60)')
  })

  it('describe un solo mes', () => {
    expect(
      describirSeleccionMeses({
        meses,
        seleccion: ['2025-11'],
      }),
    ).toBe('Noviembre (1 mes, L 20)')
  })

  it('devuelve vacío sin selección', () => {
    expect(
      describirSeleccionMeses({
        meses,
        seleccion: [],
      }),
    ).toBe('')
  })
})

describe('agruparMesesPorAnio', () => {
  it('agrupa en orden por año', () => {
    const grupos = agruparMesesPorAnio(meses)

    expect(grupos.map((g) => g.anio)).toEqual([2025, 2026])
    expect(grupos[0].meses).toHaveLength(3)
    expect(grupos[1].meses).toHaveLength(3)
  })
})
