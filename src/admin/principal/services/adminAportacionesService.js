import {
  ApiError,
  apiDescargarArchivo,
  apiFetch,
} from '../../../services/api.js'

import {
  ESTADOS_APORTACION_BACKEND,
  usuarioMock,
} from '../../../mocks/usuarioMock.js'

/*
 * Servicio administrativo de aportaciones.
 *
 * true  -> usuario mock y localStorage.
 * false -> backend.
 */

const CLAVE_APORTACIONES_SIMULADAS =
  'asebep_aportaciones_simuladas_v1'

const usarDatosAdminSimulados =
  import.meta.env.DEV &&
  import.meta.env
    .VITE_USAR_DATOS_ADMIN_SIMULADOS ===
  'true'

/*
 * Reexportamos los estados para que las páginas
 * no dependan directamente del archivo mock.
 */
export const ESTADOS_APORTACION =
  ESTADOS_APORTACION_BACKEND

// Error propio del módulo administrativo.
export class AportacionAdminError
  extends Error {
  constructor(mensaje) {
    super(mensaje)

    this.name = 'AportacionAdminError'
  }
}

/*
 * Indica si la aportación todavía conserva un comprobante descargable.
 *
 * Al aprobar una aportación el backend elimina el archivo del disco y
 * limpia `ruta_pdf`/`ruta_imagen` (quedan en null), por lo que no existe
 * nada que descargar y la interfaz debe ocultar/deshabilitar el botón.
 */
export function aportacionTieneComprobante(aportacion) {
  if (!esObjeto(aportacion)) {
    return false
  }

  return Boolean(
    prepararTexto(aportacion.ruta_pdf) ||
      prepararTexto(aportacion.ruta_imagen),
  )
}

// Funciones generales del servicio.
function esObjeto(valor) {
  return (
    valor !== null &&
    typeof valor === 'object' &&
    !Array.isArray(valor)
  )
}

function prepararTexto(valor) {
  if (
    valor === null ||
    valor === undefined
  ) {
    return ''
  }

  return String(valor).trim()
}

/*
 * Crea una copia independiente para evitar
 * modificaciones accidentales de los datos.
 */
function clonarDatos(datos) {
  return JSON.parse(
    JSON.stringify(datos),
  )
}

/*
 * Valida el identificador numérico utilizado
 * por el backend.
 */
function prepararIdentificador(valor) {
  const identificador = Number(valor)

  if (
    !Number.isInteger(identificador) ||
    identificador <= 0
  ) {
    throw new AportacionAdminError(
      'La aportación tiene un identificador inválido.',
    )
  }

  return identificador
}

/*
 * Valida cantidades enteras que no pueden
 * ser menores que cero.
 */
function prepararEnteroNoNegativo(
  valor,
  nombreCampo,
) {
  const numero = Number(valor)

  if (
    !Number.isInteger(numero) ||
    numero < 0
  ) {
    throw new AportacionAdminError(
      `${nombreCampo} debe ser un número entero mayor o igual a cero.`,
    )
  }

  return numero
}

/*
 * Convierte posibles variantes visuales al valor
 * exacto reconocido por el backend.
 */
function normalizarEstado(valor) {
  const estado =
    prepararTexto(valor)
      .toLocaleLowerCase('es')

  const equivalencias = {
    pendiente:
      ESTADOS_APORTACION.PENDIENTE,

    aprobado:
      ESTADOS_APORTACION.APROBADO,

    aprobada:
      ESTADOS_APORTACION.APROBADO,

    rechazado:
      ESTADOS_APORTACION.RECHAZADO,

    rechazada:
      ESTADOS_APORTACION.RECHAZADO,
  }

  const estadoNormalizado =
    equivalencias[estado]

  if (!estadoNormalizado) {
    throw new AportacionAdminError(
      `El estado "${prepararTexto(valor)}" no pertenece al contrato de aportaciones.`,
    )
  }

  return estadoNormalizado
}

/*
 * Comprueba que fecha_subida pueda
 * interpretarse correctamente.
 */
function normalizarFechaSubida(valor) {
  const fechaSubida =
    prepararTexto(valor)

  if (
    !fechaSubida ||
    Number.isNaN(
      Date.parse(fechaSubida),
    )
  ) {
    throw new AportacionAdminError(
      'Una aportación contiene una fecha de subida inválida.',
    )
  }

  return fechaSubida
}

/*
 * Normaliza la lista de meses cobrables que envía el backend.
 * El backend ya aplica la regla (2024: feb-dic; 2025+: feb-nov; enero
 * nunca; hasta noviembre del año actual), así que aquí solo se valida
 * la forma.
 */
function normalizarMeses(meses) {
  if (!Array.isArray(meses)) {
    return []
  }

  return meses
    .filter(
      (mes) =>
        esObjeto(mes) &&
        /^\d{4}-\d{2}$/.test(
          prepararTexto(mes.clave),
        ),
    )
    .map((mes) => ({
      clave: prepararTexto(mes.clave),
      anio: Number(mes.anio),
      mes: Number(mes.mes),
      estado: prepararTexto(mes.estado),
    }))
}

/*
 * Normaliza únicamente los campos definidos
 * por AportacionResponse en el backend.
 */
function normalizarAportacion(
  aportacion,
) {
  if (!esObjeto(aportacion)) {
    throw new AportacionAdminError(
      'Una aportación tiene un formato inválido.',
    )
  }

  const numeroCuenta =
    prepararTexto(
      aportacion.num_cuenta,
    )

  const numeroReferencia =
    prepararTexto(
      aportacion.num_referencia,
    )

  const rutaPdf =
    prepararTexto(
      aportacion.ruta_pdf,
    )

  const rutaImagen =
    prepararTexto(
      aportacion.ruta_imagen,
    ) || null

  if (!numeroCuenta) {
    throw new AportacionAdminError(
      'Una aportación no contiene número de cuenta.',
    )
  }

  if (!numeroReferencia) {
    throw new AportacionAdminError(
      'Una aportación no contiene número de referencia.',
    )
  }

  if (!rutaPdf) {
    /*
     * El backend limpia las rutas cuando aprueba una aportación (el
     * comprobante se depura del servidor). Una aportación aprobada sin
     * ruta es válida; pendiente o rechazada sí deben traerla.
     */
    if (
      normalizarEstado(
        aportacion.estado,
      ) !==
      ESTADOS_APORTACION.APROBADO
    ) {
      throw new AportacionAdminError(
        'Una aportación no contiene la ruta de su comprobante.',
      )
    }
  }

  return {
    id:
      prepararIdentificador(
        aportacion.id,
      ),

    num_cuenta: numeroCuenta,

    num_referencia:
      numeroReferencia,

    descripcion:
      prepararTexto(
        aportacion.descripcion,
      ) || null,

    ruta_pdf: rutaPdf || null,

    ruta_imagen: rutaImagen,

    estado:
      normalizarEstado(
        aportacion.estado,
      ),

    /*
     * El listado actual del backend puede omitir este
     * campo y el esquema lo completa con cero.
     */
    meses_aprobados:
      prepararEnteroNoNegativo(
        aportacion.meses_aprobados ?? 0,
        'Los meses aprobados',
      ),

    fecha_subida:
      normalizarFechaSubida(
        aportacion.fecha_subida,
      ),

    /*
     * El backend envía null mientras no se haya
     * registrado una justificación.
     */
    comentario:
      prepararTexto(
        aportacion.comentario,
      ) || null,

    meses: normalizarMeses(
      aportacion.meses,
    ),

    primero_pendiente:
      prepararTexto(
        aportacion.primero_pendiente,
      ) || null,

    /*
     * Hasta qué mes cubren las aportaciones del becario
     * (clave YYYY-MM y texto legible, p. ej. "Noviembre 2026").
     */
    cubierto_hasta:
      prepararTexto(
        aportacion.cubierto_hasta,
      ) || null,

    cubierto_hasta_texto:
      prepararTexto(
        aportacion.cubierto_hasta_texto,
      ) || null,

    nombre_estudiante:
      prepararTexto(
        aportacion.nombre_estudiante,
      ) || null,
  }
}

/*
 * Valida el cuerpo permitido por
 * RevisionAportacionInput.
 */
function normalizarRevision(
  revision,
) {
  if (!esObjeto(revision)) {
    throw new AportacionAdminError(
      'La revisión indicada no es válida.',
    )
  }

  const estado =
    normalizarEstado(
      revision.estado,
    )

  if (
    estado !==
    ESTADOS_APORTACION.APROBADO &&
    estado !==
    ESTADOS_APORTACION.RECHAZADO
  ) {
    throw new AportacionAdminError(
      'Una aportación solamente puede aprobarse o rechazarse.',
    )
  }

  /*
   * Al rechazar siempre se envía cero.
   *
   * Al aprobar, el backend exige una cantidad
   * de meses mayor que cero.
   */
  const mesesAprobados =
    estado ===
      ESTADOS_APORTACION.RECHAZADO
      ? 0
      : prepararEnteroNoNegativo(
        revision.meses_aprobados ?? 0,
        'Los meses aprobados',
      )

  if (
    estado ===
    ESTADOS_APORTACION.APROBADO &&
    mesesAprobados <= 0
  ) {
    throw new AportacionAdminError(
      'Debes indicar al menos un mes para aprobar la aportación.',
    )
  }

  /*
   * El backend exige justificar tanto la aprobación
   * como el rechazo.
   */
  const comentario =
    prepararTexto(
      revision.comentario,
    )

  if (!comentario) {
    throw new AportacionAdminError(
      'Debes indicar la justificación de la decisión.',
    )
  }

  /*
   * RevisiónAportacionInput limita el campo
   * a 500 caracteres.
   */
  if (comentario.length > 500) {
    throw new AportacionAdminError(
      'La justificación no puede superar los 500 caracteres.',
    )
  }

  return {
    estado,
    meses_aprobados:
      mesesAprobados,
    comentario,
  }
}

/*
 * Obtiene el nombre completo desde un usuario
 * simulado o desde GET /usuarios.
 */
function normalizarIdentidadEstudiante(
  usuario,
) {
  if (!esObjeto(usuario)) {
    return null
  }

  const datosPersonales =
    esObjeto(usuario.datosPersonales)
      ? usuario.datosPersonales
      : esObjeto(
        usuario.datos_personales,
      )
        ? usuario.datos_personales
        : {}

  const numeroCuenta =
    prepararTexto(
      datosPersonales.numeroCuenta ??
      datosPersonales.num_cuenta ??
      usuario.numeroCuenta ??
      usuario.num_cuenta,
    )

  if (!numeroCuenta) {
    return null
  }

  const primerNombre =
    prepararTexto(
      datosPersonales.primerNombre ??
      datosPersonales.p_nombre,
    )

  const segundoNombre =
    prepararTexto(
      datosPersonales.segundoNombre ??
      datosPersonales.s_nombre,
    )

  const primerApellido =
    prepararTexto(
      datosPersonales.primerApellido ??
      datosPersonales.p_apellido,
    )

  const segundoApellido =
    prepararTexto(
      datosPersonales.segundoApellido ??
      datosPersonales.s_apellido,
    )

  const nombreCompleto =
    prepararTexto(
      datosPersonales.nombreCompleto ??
      datosPersonales.nombre_completo,
    ) ||
    [
      primerNombre,
      segundoNombre,
      primerApellido,
      segundoApellido,
    ]
      .filter(Boolean)
      .join(' ')

  return {
    num_cuenta: numeroCuenta,

    nombre_completo:
      nombreCompleto || null,
  }
}

/*
 * Relaciona cada aportación con el estudiante
 * correspondiente mediante num_cuenta.
 */
function relacionarAportacionesConEstudiantes(
  aportaciones,
  estudiantes,
) {
  const estudiantesPorCuenta =
    new Map(
      estudiantes
        .filter(Boolean)
        .map(
          (estudiante) => [
            estudiante.num_cuenta,
            estudiante,
          ],
        ),
    )

  return aportaciones.map(
    (aportacion) => ({
      aportacion,

      estudiante:
        estudiantesPorCuenta.get(
          aportacion.num_cuenta,
        ) ?? {
          num_cuenta:
            aportacion.num_cuenta,

          nombre_completo: null,
        },
    }),
  )
}

/*
 * Ordena primero las aportaciones
 * enviadas más recientemente.
 */
function ordenarAportaciones(
  registros,
) {
  return [...registros].sort(
    (registroA, registroB) => {
      const fechaA =
        Date.parse(
          registroA
            .aportacion
            .fecha_subida,
        )

      const fechaB =
        Date.parse(
          registroB
            .aportacion
            .fecha_subida,
        )

      if (fechaA !== fechaB) {
        return fechaB - fechaA
      }

      return (
        registroB.aportacion.id -
        registroA.aportacion.id
      )
    },
  )
}

// Almacenamiento del modo simulado.
function obtenerAlmacenamiento() {
  if (typeof window === 'undefined') {
    return null
  }

  try {
    return window.localStorage
  } catch {
    return null
  }
}

/*
 * Obtiene las aportaciones iniciales
 * declaradas dentro del usuario mock.
 */
function obtenerAportacionesIniciales() {
  if (
    !Array.isArray(
      usuarioMock.aportaciones,
    )
  ) {
    throw new AportacionAdminError(
      'El usuario mock no contiene una lista válida de aportaciones.',
    )
  }

  return usuarioMock.aportaciones.map(
    normalizarAportacion,
  )
}

// Guarda exclusivamente las aportaciones.
function guardarAportacionesSimuladas(
  aportaciones,
) {
  const almacenamiento =
    obtenerAlmacenamiento()

  if (!almacenamiento) {
    return
  }

  try {
    almacenamiento.setItem(
      CLAVE_APORTACIONES_SIMULADAS,
      JSON.stringify(aportaciones),
    )
  } catch {
    throw new AportacionAdminError(
      'No fue posible guardar las aportaciones simuladas en el navegador.',
    )
  }
}

/*
 * Lee localStorage y utiliza el usuario mock
 * cuando todavía no existen datos guardados.
 */
function leerAportacionesSimuladas() {
  const almacenamiento =
    obtenerAlmacenamiento()

  if (!almacenamiento) {
    return obtenerAportacionesIniciales()
  }

  let contenido

  try {
    contenido =
      almacenamiento.getItem(
        CLAVE_APORTACIONES_SIMULADAS,
      )
  } catch {
    throw new AportacionAdminError(
      'No fue posible consultar las aportaciones simuladas.',
    )
  }

  if (contenido === null) {
    const aportacionesIniciales =
      obtenerAportacionesIniciales()

    guardarAportacionesSimuladas(
      aportacionesIniciales,
    )

    return aportacionesIniciales
  }

  let aportacionesGuardadas

  try {
    aportacionesGuardadas =
      JSON.parse(contenido)
  } catch {
    throw new AportacionAdminError(
      'Las aportaciones guardadas tienen un formato JSON inválido.',
    )
  }

  if (!Array.isArray(aportacionesGuardadas)) {
    throw new AportacionAdminError(
      'Las aportaciones guardadas no contienen una lista válida.',
    )
  }

  return aportacionesGuardadas.map(
    normalizarAportacion,
  )
}

/*
 * Actualiza una aportación dentro
 * del almacenamiento simulado.
 */
function revisarAportacionSimulada(
  aportacionId,
  revision,
) {
  const aportaciones =
    leerAportacionesSimuladas()

  const indiceAportacion =
    aportaciones.findIndex(
      (aportacion) =>
        aportacion.id ===
        aportacionId,
    )

  if (indiceAportacion === -1) {
    throw new AportacionAdminError(
      'La aportación que deseas revisar no existe.',
    )
  }

  const aportacionActual =
    aportaciones[indiceAportacion]

  /*
   * Las decisiones son finales.
   *
   * Esta segunda comprobación evita modificar un registro
   * que haya cambiado después de abrir el detalle.
   */
  if (
    aportacionActual.estado !==
    ESTADOS_APORTACION.PENDIENTE
  ) {
    throw new AportacionAdminError(
      'Esta aportación ya fue revisada y no puede modificarse nuevamente.',
    )
  }

  aportaciones[indiceAportacion] = {
    ...aportacionActual,
    estado: revision.estado,

    meses_aprobados:
      revision.meses_aprobados,

    comentario:
      revision.comentario,
  }

  guardarAportacionesSimuladas(
    aportaciones,
  )
}

/* Consumo protegido del backend. */

async function peticionApi(
  endpoint,
  opciones = {},
) {
  try {
    return await apiFetch(
      endpoint,
      opciones,
    )
  } catch (error) {
    if (error instanceof ApiError) {
      throw new AportacionAdminError(
        error.message,
      )
    }

    throw new AportacionAdminError(
      'No fue posible conectar. Intenta nuevamente.',
    )
  }
}

/*
 * Obtiene las aportaciones y los estudiantes
 * utilizando los contratos actuales del backend.
 */
async function listarAportacionesBackend() {
  const [
    aportacionesRecibidas,
    estudiantesRecibidos,
  ] = await Promise.all([
    peticionApi(
      '/aportaciones/pendientes',
    ),

    peticionApi('/usuarios'),
  ])

  if (
    !Array.isArray(
      aportacionesRecibidas,
    )
  ) {
    throw new AportacionAdminError(
      'El servidor no devolvió una lista válida de aportaciones.',
    )
  }

  if (
    !Array.isArray(
      estudiantesRecibidos,
    )
  ) {
    throw new AportacionAdminError(
      'El servidor no devolvió una lista válida de estudiantes.',
    )
  }

  const aportaciones =
    aportacionesRecibidas.map(
      normalizarAportacion,
    )

  const estudiantes =
    estudiantesRecibidos
      .map(
        normalizarIdentidadEstudiante,
      )
      .filter(Boolean)

  return ordenarAportaciones(
    relacionarAportacionesConEstudiantes(
      aportaciones,
      estudiantes,
    ),
  )
}

/*
 * En modo simulado no hay backend que calcule los meses cobrables.
 * Se derivan con la misma regla (2024: feb-dic; 2025+: feb-nov; enero
 * nunca; hasta noviembre del año actual) a partir del inicio del mock,
 * descontando los meses de las aportaciones aprobadas.
 */
function mesesCobrablesSimulados(anio) {
  return anio <= 2024
    ? [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
    : [2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
}

function calcularMesesSimulados(aportacion, todas) {
  const anioInicio = Number(
    usuarioMock.datosBecario?.anioInicio,
  )
  const mesInicio = Number(
    usuarioMock.datosBecario?.mesInicio ?? 2,
  )

  if (!Number.isInteger(anioInicio)) {
    return { meses: [], primero_pendiente: null }
  }

  const ahora = new Date()
  const meses = []
  let anio = anioInicio
  let mes = mesInicio

  // Un año de adelanto, igual que el backend.
  const ultimoAnio = ahora.getFullYear() + 1

  while (
    anio < ultimoAnio ||
    (anio === ultimoAnio && mes <= 11)
  ) {
    const cobrables = mesesCobrablesSimulados(anio)

    if (cobrables.includes(mes)) {
      meses.push({
        clave: `${anio}-${String(mes).padStart(2, '0')}`,
        anio,
        mes,
      })
    }

    if (mes === 12) {
      mes = 1
      anio += 1
    } else {
      mes += 1
    }
  }

  const lista = meses
  const pagados = new Set()

  // Las aportaciones aprobadas se acumulan en orden cronológico.
  todas
    .filter(
      (otra) =>
        otra.estado ===
        ESTADOS_APORTACION.APROBADO,
    )
    .sort((a, b) => a.id - b.id)
    .forEach((otra) => {
      const cantidad = Number(otra.meses_aprobados) || 0
      const primerPendiente = lista.find(
        (item) => !pagados.has(item.clave),
      )
      const inicio = primerPendiente
        ? lista.indexOf(primerPendiente)
        : lista.length

      lista
        .slice(inicio, inicio + cantidad)
        .forEach((item) => pagados.add(item.clave))
    })

  const mesActual = {
    anio: ahora.getFullYear(),
    mes: ahora.getMonth() + 1,
  }

  const mesesConEstado = lista.map((item) => ({
    ...item,
    estado: pagados.has(item.clave)
      ? 'pagado'
      : item.anio > mesActual.anio ||
          (item.anio === mesActual.anio &&
            item.mes > mesActual.mes)
        ? 'no_iniciado'
        : 'pendiente',
  }))

  const pendiente = mesesConEstado.find(
    (item) => item.estado !== 'pagado',
  )

  const pagadosLista = mesesConEstado.filter(
    (item) => item.estado === 'pagado',
  )
  const ultimoPagado =
    pagadosLista[pagadosLista.length - 1] ?? null

  const NOMBRES_MES = [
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
  ]

  return {
    meses: mesesConEstado,
    primero_pendiente: pendiente?.clave ?? null,
    cubierto_hasta: ultimoPagado?.clave ?? null,
    cubierto_hasta_texto: ultimoPagado
      ? `${NOMBRES_MES[ultimoPagado.mes - 1]} ${ultimoPagado.anio}`
      : null,
  }
}

/*
 * Prepara cantidades enteras para la paginación.
 */
function prepararCantidadTotal(valor) {
  const numero = Number(valor)

  return Number.isFinite(numero) && numero >= 0
    ? Math.trunc(numero)
    : 0
}

function prepararPagina(valor) {
  const numero = Math.trunc(Number(valor))

  return Number.isFinite(numero) && numero > 0
    ? numero
    : 1
}

function prepararLimite(valor) {
  const numero = Math.trunc(Number(valor))

  return Number.isFinite(numero) && numero > 0
    ? Math.min(numero, 100)
    : 4
}

/*
 * Filtra y pagina en cliente para el modo simulado,
 * manteniendo el mismo contrato que el backend.
 */
function listarAportacionesPaginadasMock({
  pagina,
  limite,
  busqueda,
  estado,
}) {
  const registros = listarAportacionesMock()

  const texto = prepararTexto(busqueda)
    .toLocaleLowerCase('es')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

  const filtrados = registros.filter(
    (registro) => {
      if (estado && registro.aportacion.estado !== estado) {
        return false
      }

      if (!texto) {
        return true
      }

      const nombre = prepararTexto(
        registro.estudiante?.nombre_completo,
      )
        .toLocaleLowerCase('es')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')

      const cuenta = prepararTexto(
        registro.aportacion.num_cuenta,
      )

      return nombre.includes(texto) || cuenta.includes(texto)
    },
  )

  const total = filtrados.length
  const inicio = (pagina - 1) * limite

  return {
    elementos: filtrados.slice(inicio, inicio + limite),
    total,
    pagina,
    limite,
    total_paginas: total ? Math.ceil(total / limite) : 0,
  }
}

/*
 * Obtiene una página de aportaciones desde el backend,
 * con el estado y la búsqueda resueltos en el servidor.
 */
async function listarAportacionesPaginadasBackend({
  pagina,
  limite,
  busqueda,
  estado,
}) {
  const parametros = new URLSearchParams({
    pagina: String(pagina),
    limite: String(limite),
  })

  if (estado) {
    parametros.set('estado', estado)
  }

  const texto = prepararTexto(busqueda)

  if (texto) {
    parametros.set('busqueda', texto)
  }

  const respuesta = await peticionApi(
    `/aportaciones/pendientes?${parametros.toString()}`,
  )

  if (!Array.isArray(respuesta?.elementos)) {
    throw new AportacionAdminError(
      'El servidor no devolvió una página válida de aportaciones.',
    )
  }

  const aportaciones = respuesta.elementos.map(normalizarAportacion)

  const elementos = aportaciones.map((aportacion) => ({
    aportacion,

    estudiante: {
      num_cuenta: aportacion.num_cuenta,

      nombre_completo:
        aportacion.nombre_estudiante || null,
    },
  }))

  return {
    elementos,
    total: prepararCantidadTotal(respuesta.total),
    pagina: prepararPagina(respuesta.pagina),
    limite: prepararLimite(respuesta.limite),
    totalPaginas: Math.max(
      1,
      prepararCantidadTotal(respuesta.total_paginas),
    ),
  }
}

/*
 * Obtiene las aportaciones del único
 * usuario mock habilitado actualmente.
 */
function listarAportacionesMock() {
  const identidadEstudiante =
    normalizarIdentidadEstudiante(
      usuarioMock,
    )

  const estudiantes =
    identidadEstudiante
      ? [identidadEstudiante]
      : []

  const aportaciones =
    leerAportacionesSimuladas()

  const conMeses =
    aportaciones.map((aportacion) => ({
      ...aportacion,
      ...calcularMesesSimulados(
        aportacion,
        aportaciones,
      ),
    }))

  return ordenarAportaciones(
    relacionarAportacionesConEstudiantes(
      conMeses,
      estudiantes,
    ),
  )
}

// Funciones públicas del servicio.
//Devuelve todas las aportaciones disponibles.
export async function listarAportaciones() {
  const registros =
    usarDatosAdminSimulados
      ? listarAportacionesMock()
      : await listarAportacionesBackend()

  return clonarDatos(registros)
}

/*
 * Devuelve una página de aportaciones.
 * La paginación, el estado y los totales los resuelve el backend;
 * el frontend no descarga el listado completo.
 */
export async function listarAportacionesPaginadas({
  pagina = 1,
  limite = 4,
  busqueda = '',
  estado = null,
} = {}) {
  const paginaPreparada = prepararPagina(pagina)
  const limitePreparado = prepararLimite(limite)
  const texto = prepararTexto(busqueda)
  const estadoTexto = prepararTexto(estado) || null

  const resultado = usarDatosAdminSimulados
    ? listarAportacionesPaginadasMock({
        pagina: paginaPreparada,
        limite: limitePreparado,
        busqueda: texto,
        estado: estadoTexto,
      })
    : await listarAportacionesPaginadasBackend({
        pagina: paginaPreparada,
        limite: limitePreparado,
        busqueda: texto,
        estado: estadoTexto,
      })

  return clonarDatos(resultado)
}

// Devuelve unicamente las aportaciones pertenecientes al estudiante identificado por su numero de cuenta.
// El nombre es opcional: si el llamador ya lo conoce, se conserva en el registro.
export async function listarAportacionesPorEstudiante(numeroCuenta, nombreCompleto = '') {
  const cuenta = prepararTexto(numeroCuenta);

  if (!/^\d{11}$/.test(cuenta)) {
    throw new AportacionAdminError(
      'El número de cuenta del estudiante no es válido.',
    );
  }

  /*
   * Filtra por número de cuenta en el servidor y recorre las páginas
   * necesarias, en lugar de descargar el listado administrativo completo.
   */
  const aportacionesRecibidas = [];
  const limite = 100;

  for (let pagina = 1; ; pagina += 1) {
    const respuesta = await peticionApi(
      `/aportaciones/pendientes?${new URLSearchParams({
        pagina: String(pagina),
        limite: String(limite),
        busqueda: cuenta,
      }).toString()}`,
    );

    if (!Array.isArray(respuesta?.elementos)) {
      throw new AportacionAdminError(
        'El servidor no devolvió una lista válida de aportaciones.',
      );
    }

    aportacionesRecibidas.push(...respuesta.elementos);

    if (pagina >= Number(respuesta.total_paginas || 0)) {
      break;
    }
  }

  const aportacionesEstudiante = aportacionesRecibidas.filter(
    (aportacion) => String(aportacion.num_cuenta) === cuenta
  );

  return aportacionesEstudiante.map((aportacion) => ({
    aportacion: normalizarAportacion(aportacion),
    estudiante: {
      num_cuenta: cuenta,
      nombre_completo: prepararTexto(nombreCompleto) || null
    }
  }));
}
/*
 * Busca una aportación por su identificador.
 *
 * El backend no ofrece todavía una ruta GET individual,
 * por lo que se utiliza el listado administrativo.
 */
export async function obtenerAportacion(
  identificador,
) {
  const aportacionId =
    prepararIdentificador(
      identificador,
    )

  const registros =
    await listarAportaciones()

  const registro =
    registros.find(
      (registroActual) =>
        registroActual.aportacion.id ===
        aportacionId,
    )

  return registro
    ? clonarDatos(registro)
    : null
}

/*
 * Descarga el comprobante PDF de una aportación.
 *
 * Devuelve el Blob junto con un nombre de archivo sugerido,
 * que la interfaz utiliza para iniciar la descarga.
 */
export async function descargarComprobanteAportacion(
  identificador,
) {
  const aportacionId =
    prepararIdentificador(
      identificador,
    )

  if (usarDatosAdminSimulados) {
    throw new AportacionAdminError(
      'La descarga de comprobantes no está disponible en este momento.',
    )
  }

  try {
    const descarga =
      await apiDescargarArchivo(
        `/aportaciones/${aportacionId}/comprobante`,
      )

    return {
      archivo: descarga.archivo,
      nombre:
        descarga.nombre ||
        `comprobante-aportacion-${aportacionId}.pdf`,
    }
  } catch (error) {
    if (error instanceof ApiError) {
      throw new AportacionAdminError(
        error.message,
      )
    }

    throw new AportacionAdminError(
      'No fue posible descargar el comprobante.',
    )
  }
}

/*
 * Aprueba o rechaza una aportación.
 *
 * Antes de enviar la operación se comprueba que
 * la aportación continúe pendiente.
 */
export async function revisarAportacion(
  identificador,
  revisionRecibida,
) {
  const aportacionId =
    prepararIdentificador(
      identificador,
    )

  const revision =
    normalizarRevision(
      revisionRecibida,
    )

  const registroActual =
    await obtenerAportacion(
      aportacionId,
    )

  if (!registroActual) {
    throw new AportacionAdminError(
      'La aportación que deseas revisar no existe.',
    )
  }

  // La interfaz considera las decisiones finales.
  if (
    registroActual.aportacion.estado !==
    ESTADOS_APORTACION.PENDIENTE
  ) {
    throw new AportacionAdminError(
      'Esta aportación ya fue revisada y no puede modificarse nuevamente.',
    )
  }

  if (usarDatosAdminSimulados) {
    revisarAportacionSimulada(
      aportacionId,
      revision,
    )

    return {
      id: aportacionId,
      estado: revision.estado,

      meses_aprobados:
        revision.meses_aprobados,

      mensaje:
        revision.estado ===
          ESTADOS_APORTACION.APROBADO
          ? 'La aportación fue aprobada correctamente.'
          : 'La aportación fue rechazada correctamente.',
    }
  }

  const respuesta =
    await peticionApi(
      `/aportaciones/${encodeURIComponent(
        aportacionId,
      )}`,
      {
        method: 'PUT',

        headers: {
          'Content-Type':
            'application/json',
        },

        body: JSON.stringify({
          estado: revision.estado,

          meses_aprobados:
            revision.meses_aprobados,

          comentario:
            revision.comentario,
        }),
      },
    )

  return {
    id: aportacionId,
    estado: revision.estado,

    meses_aprobados:
      revision.meses_aprobados,

    mensaje:
      prepararTexto(
        respuesta?.mensaje,
      ) ||
      (
        revision.estado ===
          ESTADOS_APORTACION.APROBADO
          ? 'La aportación fue aprobada correctamente.'
          : 'La aportación fue rechazada correctamente.'
      ),
  }
}

/*
 * Restaura las aportaciones originales
 * del usuario mock.
 */
export async function restablecerAportacionesSimuladas() {
  if (!usarDatosAdminSimulados) {
    throw new AportacionAdminError(
      'El restablecimiento solo está disponible en modo simulado.',
    )
  }

  const aportacionesIniciales =
    obtenerAportacionesIniciales()

  guardarAportacionesSimuladas(
    aportacionesIniciales,
  )

  return listarAportaciones()
}
