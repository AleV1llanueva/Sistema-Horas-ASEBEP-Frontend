/*
 * Utilidades del selector de meses de aportación.
 *
 * La regla de qué meses son cobrables (febrero a diciembre en 2024 y
 * anteriores, febrero a noviembre desde 2025, enero nunca) la calcula el
 * backend y llega en la lista de aportaciones como `meses`. Aquí solo se
 * representan y se maneja la selección lineal.
 */

export const MONTO_POR_MES = 20

export const NOMBRES_MES = Object.freeze([
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
])

export const ESTADOS_MES = Object.freeze({
  PAGADO: 'pagado',
  PENDIENTE: 'pendiente',
  NO_INICIADO: 'no_iniciado',
})

/*
 * Agrupa la lista cronológica de meses (YYYY-MM) por año para pintarla
 * con un encabezado por año.
 */
export function agruparMesesPorAnio(meses) {
  if (!Array.isArray(meses)) {
    return []
  }

  const grupos = []

  meses.forEach((mes) => {
    const anio = Number(mes?.anio)

    if (!Number.isInteger(anio)) {
      return
    }

    let grupo = grupos.find((item) => item.anio === anio)

    if (!grupo) {
      grupo = { anio, meses: [] }
      grupos.push(grupo)
    }

    grupo.meses.push(mes)
  })

  return grupos
}

export function nombreMes(mes) {
  return NOMBRES_MES[Number(mes) - 1] || ''
}

/*
 * Meses seleccionados al hacer clic en un mes.

 * Regla lineal:
 *   - los meses seleccionables son los que están desde `primeroPendiente`
 *     hasta el final de la lista (pago por adelantado permitido);
 *   - al hacer clic en un mes se selecciona desde `primeroPendiente` hasta
 *     ese mes;
 *   - al hacer clic en el último mes seleccionado se reduce la selección a
 *     ese mismo inicio (un solo mes), de modo que la selección se puede
 *     encoger clic a clic.
 *
 * `seleccion` es la lista de claves (YYYY-MM) actualmente seleccionadas.
 * Devuelve la nueva lista de claves.
 */
export function alternarSeleccionMeses({
  meses,
  primeroPendiente,
  seleccion,
  claveClic,
}) {
  const claves = Array.isArray(meses)
    ? meses.map((mes) => mes.clave)
    : []

  const indiceInicio = claves.indexOf(primeroPendiente)
  const indiceClic = claves.indexOf(claveClic)

  if (indiceInicio === -1 || indiceClic < indiceInicio) {
    return []
  }

  const actual = Array.isArray(seleccion)
    ? seleccion
    : []

  // Clic en el mes con el que arranca la selección: reducir a ese mes.
  if (indiceClic === indiceInicio && actual.length > 1) {
    return [primeroPendiente]
  }

  return claves.slice(indiceInicio, indiceClic + 1)
}

/*
 * Resumen legible de la selección, por ejemplo:
 * "Septiembre a Noviembre (3 meses, L 60)" o
 * "Septiembre (1 mes, L 20)".
 */
export function describirSeleccionMeses({
  meses,
  seleccion,
}) {
  if (
    !Array.isArray(meses) ||
    !Array.isArray(seleccion) ||
    seleccion.length === 0
  ) {
    return ''
  }

  const porClave = new Map(
    meses.map((mes) => [mes.clave, mes]),
  )

  const seleccionados = seleccion
    .map((clave) => porClave.get(clave))
    .filter(Boolean)

  if (seleccionados.length === 0) {
    return ''
  }

  const primero = seleccionados[0]
  const ultimo = seleccionados[seleccionados.length - 1]
  const cantidad = seleccionados.length
  const monto = cantidad * MONTO_POR_MES

  const rango =
    cantidad === 1
      ? nombreMes(primero.mes)
      : `${nombreMes(primero.mes)} a ${nombreMes(ultimo.mes)}`

  const textoMeses =
    cantidad === 1 ? '1 mes' : `${cantidad} meses`

  return `${rango} (${textoMeses}, L ${monto})`
}
