
import {
  invalidarSesion,
  obtenerTokenAcceso,
} from './sesionService.js'

/*
 * Mensaje genérico apto para el usuario final. Se usa cuando el problema
 * no se puede explicar con lenguaje de negocio (fallos internos del
 * servidor, respuestas no-JSON del proxy, etc.).
 */
const MENSAJE_ERROR_GENERICO =
  'Ocurrió un error inesperado. Intenta nuevamente más tarde.'

// URL principal. Vite solo expone variables que empiezan por VITE_.
const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || ''
).replace(/\/$/, '')

export class ApiError extends Error {
  status: number
  details: unknown

  constructor(
    message: string,
    status: number,
    details: unknown = null,
  ) {
    super(message)

    this.name = 'ApiError'
    this.status = status
    this.details = details
  }
}

/*
 * Respuesta de error estándar de FastAPI.
 *
 * - detail: string            -> error simple
 * - detail: { mensaje, ... }  -> error estructurado
 * - detail: Array<{ msg }>    -> validación 422
 */
interface ErrorDetalleEstructurado {
  mensaje?: unknown
  codigo?: unknown
}

interface ErrorValidacion {
  msg?: unknown
}

interface RespuestaErrorApi {
  detail?: unknown
  message?: unknown
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return valor !== null && typeof valor === 'object' && !Array.isArray(valor)
}

// Construye los encabezados de cada solicitud.
function construirHeaders(
  headersIniciales: HeadersInit | undefined,
): Headers {
  const headers = new Headers(headersIniciales)

  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json')
  }

  const token = obtenerTokenAcceso()

  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  return headers
}

// Consigue un mensaje comprensible desde una respuesta de error de FastAPI.
function obtenerMensajeError(data: unknown): string {
  if (!esObjeto(data)) {
    return 'No fue posible completar la solicitud.'
  }

  const { detail, message } = data as RespuestaErrorApi

  if (typeof detail === 'string') {
    return detail
  }

  /*
   * Algunos errores traen detalle estructurado, por ejemplo
   * { mensaje, codigo }. Se usa el mensaje legible y el código
   * queda disponible en `details`.
   */
  if (esObjeto(detail)) {
    const { mensaje } = detail as ErrorDetalleEstructurado

    if (typeof mensaje === 'string') {
      return mensaje
    }
  }

  if (Array.isArray(detail)) {
    const mensajes = (detail as ErrorValidacion[])
      .map((item) => (esObjeto(item) ? item.msg : undefined))
      .filter((m): m is string => typeof m === 'string')

    if (mensajes.length > 0) {
      return mensajes.join(' ')
    }
  }

  if (typeof message === 'string') {
    return message
  }

  return 'No fue posible completar la solicitud.'
}

/*
 * Indica si la respuesta trae un mensaje redactado a propósito para
 * el usuario (detail de negocio, detail.mensaje o message), frente a
 * texto crudo del servidor o trazas que no deben mostrarse.
 */
function tieneMensajeControlado(data: unknown): boolean {
  if (!esObjeto(data)) {
    return false
  }

  const { detail, message } = data as RespuestaErrorApi

  if (typeof detail === 'string' && detail.trim()) {
    return true
  }

  if (esObjeto(detail)) {
    const { mensaje } = detail as ErrorDetalleEstructurado

    if (typeof mensaje === 'string' && mensaje.trim()) {
      return true
    }
  }

  return typeof message === 'string' && Boolean(message.trim())
}

/**
 * Realiza una solicitud autenticada y devuelve el JSON parseado.
 *
 * El tipo `T` describe lo que espera el llamador; no se valida en runtime.
 * La validación de forma vive en los normalizadores de cada feature.
 */
export async function apiFetch<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  if (!API_BASE_URL) {
    throw new ApiError(MENSAJE_ERROR_GENERICO, 0)
  }

  const headers = construirHeaders(options.headers)

  const tokenEnviado = Boolean(obtenerTokenAcceso())

  let response: Response

  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    })
  } catch (error) {
    // fetch entra aquí cuando existe un problema de red/CORS/conexión.
    throw new ApiError(
      'No fue posible conectarse con el servidor.',
      0,
      error,
    )
  }

  /*
   * Un 401 indica que el token no existe, es inválido o está vencido.
   *
   * El login también responde 401 (credenciales incorrectas, cuenta
   * inactiva), pero en ese caso no hay sesión previa: se conserva el
   * `detail` de FastAPI para que Login muestre el motivo real.
   */
  if (response.status === 401 && tokenEnviado) {
    invalidarSesion()

    throw new ApiError(
      'Tu sesión expiró. Inicia sesión nuevamente.',
      401,
    )
  }

  if (response.status === 401) {
    invalidarSesion()
  }

  // Algunas respuestas exitosas no contienen cuerpo.
  if (response.status === 204) {
    return null as T
  }

  const contentType = response.headers.get('content-type') || ''

  if (!contentType.includes('application/json')) {
    throw new ApiError(MENSAJE_ERROR_GENERICO, response.status)
  }

  let data: unknown

  try {
    data = await response.json()
  } catch (error) {
    throw new ApiError(MENSAJE_ERROR_GENERICO, response.status, error)
  }

  // fetch no produce automáticamente un error con 400, 401, 404, 422, 500.
  if (!response.ok) {
    /*
     * En los 5xx se enmascara el detalle del servidor, salvo que traiga un
     * mensaje redactado intencionalmente para el usuario. Así no exponemos
     * trazas ni texto crudo, pero sí respetamos mensajes de negocio.
     * El payload completo queda en `details` para depuración.
     */
    const esErrorInterno = response.status >= 500
    const mensajeControlado = tieneMensajeControlado(data)

    throw new ApiError(
      esErrorInterno && !mensajeControlado
        ? MENSAJE_ERROR_GENERICO
        : obtenerMensajeError(data),
      response.status,
      data,
    )
  }

  return data as T
}

/**
 * Extrae el nombre de archivo de la cabecera Content-Disposition.
 */
function obtenerNombreDesdeDisposicion(
  cabecera: string | null,
): string {
  if (!cabecera) {
    return ''
  }

  const coincidencia = /filename\*?=(?:"[^"]*''|")?([^";]+)/.exec(cabecera)

  if (!coincidencia) {
    return ''
  }

  try {
    return decodeURIComponent(coincidencia[1].trim())
  } catch {
    return coincidencia[1].trim()
  }
}

export interface DescargaArchivo {
  archivo: Blob
  nombre: string
}

/**
 * Descarga un archivo binario del backend (por ejemplo un PDF).
 *
 * Devuelve el Blob y el nombre sugerido por el servidor en
 * `Content-Disposition`, para que la interfaz pueda guardarlo
 * con un nombre legible.
 */
export async function apiDescargarArchivo(
  endpoint: string,
  options: RequestInit = {},
): Promise<DescargaArchivo> {
  if (!API_BASE_URL) {
    throw new ApiError(MENSAJE_ERROR_GENERICO, 0)
  }

  const headers = construirHeaders(options.headers)

  headers.set('Accept', 'application/pdf, */*')

  let response: Response

  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    })
  } catch (error) {
    throw new ApiError(
      'No fue posible conectarse con el servidor.',
      0,
      error,
    )
  }

  if (response.status === 401) {
    invalidarSesion()
  }

  if (!response.ok) {
    let detalles: unknown = null
    const esErrorInterno = response.status >= 500
    let mensaje = esErrorInterno
      ? MENSAJE_ERROR_GENERICO
      : 'No fue posible descargar el archivo.'

    const contentType = response.headers.get('content-type') || ''

    if (!esErrorInterno && contentType.includes('application/json')) {
      try {
        detalles = await response.json()
        mensaje = obtenerMensajeError(detalles)
      } catch {
        // Conservamos el mensaje general.
      }
    }

    throw new ApiError(mensaje, response.status, detalles)
  }

  const archivo = await response.blob()

  if (archivo.size === 0) {
    throw new ApiError(
      'El archivo descargado está vacío.',
      response.status,
    )
  }

  return {
    archivo,
    nombre: obtenerNombreDesdeDisposicion(
      response.headers.get('content-disposition'),
    ),
  }
}

/**
 * Descarga una imagen PNG del backend (códigos QR).
 *
 * Se separa de apiFetch porque el endpoint devuelve binario,
 * no JSON. Si el backend responde un error, se rescata el
 * mensaje legible para mostrarlo en la interfaz.
 */
export async function apiFetchBlob(
  endpoint: string,
  options: RequestInit = {},
): Promise<Blob> {
  if (!API_BASE_URL) {
    throw new ApiError(MENSAJE_ERROR_GENERICO, 0)
  }

  const headers = construirHeaders(options.headers)

  headers.set('Accept', 'image/png')

  let response: Response

  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    })
  } catch (error) {
    throw new ApiError(
      'No fue posible conectarse con el servidor.',
      0,
      error,
    )
  }

  if (response.status === 401) {
    invalidarSesion()
  }

  const contentType = response.headers.get('content-type') || ''

  /*
   * Aunque esperamos una imagen, FastAPI devuelve JSON
   * cuando ocurre un error 4xx controlado. Los 5xx se tratan
   * como fallo interno para no exponer detalles técnicos.
   */
  if (!response.ok) {
    let detalles: unknown = null
    const esErrorInterno = response.status >= 500
    let mensaje = esErrorInterno
      ? MENSAJE_ERROR_GENERICO
      : 'No fue posible generar el código QR.'

    if (!esErrorInterno && contentType.includes('application/json')) {
      try {
        detalles = await response.json()
        mensaje = obtenerMensajeError(detalles)
      } catch {
        // Conservamos el mensaje general.
      }
    }

    throw new ApiError(mensaje, response.status, detalles)
  }

  if (!contentType.includes('image/png')) {
    throw new ApiError(
      'No fue posible generar el código QR.',
      response.status,
    )
  }

  const imagen = await response.blob()

  if (imagen.size === 0) {
    throw new ApiError(
      'No fue posible generar el código QR.',
      response.status,
    )
  }

  return imagen
}
