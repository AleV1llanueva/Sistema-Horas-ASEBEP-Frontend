/*
 * Pruebas de apiFetch.
 *
 * Las respuestas que no son JSON (HTML del proxy, texto plano, etc.) se
 * tratan como error interno y exponen un mensaje genérico, sin detalles
 * técnicos. Los 5xx también se enmascaran; los 4xx conservan su detalle.
 *
 * Como cada archivo de prueba es un módulo aislado, se fija la variable de
 * entorno antes del import dinámico.
 */
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

const MENSAJE_GENERICO =
  'Ocurrió un error inesperado. Intenta nuevamente más tarde.'

process.env.VITE_API_BASE_URL = 'http://backend:8000'

const { ApiError, apiFetch } = await import('./api.js')
const { guardarSesion } = await import('./sesionService.js')

/*
 * API_BASE_URL y `tokenEnviado` se calculan en cada llamada, pero la sesión
 * se lee de sessionStorage. Node no lo provee, así que se simula el mínimo.
 */
function window_session() {
  const datos = new Map()

  globalThis.window = {
    sessionStorage: {
      getItem: (clave) => datos.get(clave) ?? null,
      setItem: (clave, valor) => datos.set(clave, String(valor)),
      removeItem: (clave) => datos.delete(clave),
    },
    dispatchEvent: () => true,
    atob: (valor) => Buffer.from(valor, 'base64').toString('binary'),
  }

  const codificar = (valor) =>
    Buffer.from(JSON.stringify(valor)).toString('base64url')

  const token = [
    codificar({ alg: 'HS256', typ: 'JWT' }),
    codificar({
      num_cuenta: '20211000001',
      rol: 'Becario',
      exp: Math.floor(Date.now() / 1000) + 3600,
    }),
    'firma',
  ].join('.')

  guardarSesion({ access_token: token })
}

function respuestaJson(cuerpo, { status = 200, tipo = 'application/json' } = {}) {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { 'content-type': tipo },
  })
}

describe('apiFetch', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    delete globalThis.window
  })

  it('devuelve el objeto cuando la respuesta es JSON', async () => {
    fetch.mockResolvedValue(
      respuestaJson({ id: 7, estado: 'Pendiente' }),
    )

    await expect(apiFetch('/becario/aportaciones')).resolves.toEqual({
      id: 7,
      estado: 'Pendiente',
    })
  })

  it.each([
    ['error 404 del proxy en HTML', { status: 404, tipo: 'text/html' }],
    ['respuesta 200 del SPA en HTML', { status: 200, tipo: 'text/html' }],
    ['texto plano', { status: 500, tipo: 'text/plain' }],
    ['sin content-type', { status: 502, tipo: '' }],
    ['proxy que devuelve la petición cruda', { status: 405, tipo: 'multipart/form-data' }],
  ])(
    'lanza un mensaje genérico con %s, aunque el status sea %s',
    async (_caso, { status, tipo }) => {
      fetch.mockResolvedValue(
        new Response('<html>proxy</html>', {
          status,
          headers: tipo ? { 'content-type': tipo } : {},
        }),
      )

      const error = await apiFetch('/aportaciones').catch((e) => e)

      expect(error).toBeInstanceOf(ApiError)
      expect(error.message).toBe(MENSAJE_GENERICO)
      expect(error.status).toBe(status)
    },
  )

  it('lanza un mensaje genérico cuando el content-type es JSON pero el cuerpo no lo es', async () => {
    fetch.mockResolvedValue(
      new Response('{no-es-json', {
        status: 502,
        headers: { 'content-type': 'application/json' },
      }),
    )

    const error = await apiFetch('/aportaciones').catch((e) => e)

    expect(error.message).toBe(MENSAJE_GENERICO)
    expect(error.status).toBe(502)
  })

  it('enmascara el detalle no controlado de un 500', async () => {
    fetch.mockResolvedValue(
      respuestaJson(
        { detail: [{ msg: 'KeyError' }, { msg: "'fecha_subida'" }] },
        { status: 500 },
      ),
    )

    const error = await apiFetch('/aportaciones').catch((e) => e)

    expect(error.message).toBe(MENSAJE_GENERICO)
    expect(error.status).toBe(500)
    expect(error.details).toEqual({
      detail: [{ msg: 'KeyError' }, { msg: "'fecha_subida'" }],
    })
  })

  it('respeta el mensaje controlado aunque el status sea 500', async () => {
    fetch.mockResolvedValue(
      respuestaJson(
        { detail: 'No hay periodos abiertos para registrar' },
        { status: 500 },
      ),
    )

    const error = await apiFetch('/aportaciones').catch((e) => e)

    expect(error.message).toBe('No hay periodos abiertos para registrar')
    expect(error.status).toBe(500)
  })

  it('usa el detail de FastAPI en respuestas JSON de error', async () => {
    fetch.mockResolvedValue(
      respuestaJson(
        { detail: 'El número de referencia ya fue utilizado' },
        { status: 400 },
      ),
    )

    const error = await apiFetch('/aportaciones').catch((e) => e)

    expect(error.message).toBe('El número de referencia ya fue utilizado')
    expect(error.status).toBe(400)
  })

  it('en 401 JSON con sesión previa informa que la sesión expiró', async () => {
    window_session()

    fetch.mockResolvedValue(
      respuestaJson(
        { detail: 'Token inválido o expirado' },
        { status: 401 },
      ),
    )

    const error = await apiFetch('/becario/aportaciones').catch((e) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(401)
    expect(error.message).toBe('Tu sesión expiró. Inicia sesión nuevamente.')
  })

  it('en 401 sin JSON con sesión previa informa la sesión expirada, no el content-type', async () => {
    window_session()

    fetch.mockResolvedValue(
      new Response('<html>401 del proxy</html>', {
        status: 401,
        headers: { 'content-type': 'text/html' },
      }),
    )

    const error = await apiFetch('/becario/aportaciones').catch((e) => e)

    expect(error.status).toBe(401)
    expect(error.message).toBe('Tu sesión expiró. Inicia sesión nuevamente.')
  })

  it('en 401 de login (sin sesión previa) conserva el detail del backend', async () => {
    fetch.mockResolvedValue(
      respuestaJson(
        { detail: 'La cuenta está inactiva' },
        { status: 401 },
      ),
    )

    const error = await apiFetch('/auth/login').catch((e) => e)

    expect(error.status).toBe(401)
    expect(error.message).toBe('La cuenta está inactiva')
  })

  it('usa el mensaje de un detail estructurado', async () => {
    fetch.mockResolvedValue(
      respuestaJson(
        { detail: { codigo: 'SIN_ESTADO', mensaje: 'Falta el estado' } },
        { status: 500 },
      ),
    )

    const error = await apiFetch('/aportaciones').catch((e) => e)

    expect(error.message).toBe('Falta el estado')
    expect(error.details).toEqual({
      detail: { codigo: 'SIN_ESTADO', mensaje: 'Falta el estado' },
    })
  })

  it('une los mensajes de las validaciones 422 de FastAPI', async () => {
    fetch.mockResolvedValue(
      respuestaJson(
        { detail: [{ msg: 'Field required' }, { msg: 'Not a valid string' }] },
        { status: 422 },
      ),
    )

    const error = await apiFetch('/aportaciones').catch((e) => e)

    expect(error.message).toBe('Field required Not a valid string')
  })

  it('lanza un mensaje legible cuando el fetch falla por red', async () => {
    fetch.mockRejectedValue(new TypeError('Failed to fetch'))

    const error = await apiFetch('/aportaciones').catch((e) => e)

    expect(error.message).toBe('No fue posible conectarse con el servidor.')
    expect(error.status).toBe(0)
  })

  it('devuelve null en 204 sin cuerpo', async () => {
    fetch.mockResolvedValue(new Response(null, { status: 204 }))

    await expect(apiFetch('/aportaciones/1')).resolves.toBeNull()
  })
})
