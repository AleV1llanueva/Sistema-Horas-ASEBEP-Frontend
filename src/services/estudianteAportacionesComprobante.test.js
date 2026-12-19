/*
 * Tras aprobar una aportación el backend elimina el comprobante del disco
 * y limpia `ruta_pdf`/`ruta_imagen` (quedan en null). El servicio del
 * estudiante debe aceptar esas filas aprobadas sin ruta y exponer el helper
 * `aportacionTieneComprobante` para que la interfaz oculte el botón.
 */
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

process.env.VITE_API_BASE_URL = 'http://backend:8000'

const CUENTA = '20211000001'

const {
  aportacionTieneComprobante,
  listarAportacionesEstudiante,
} = await import('./estudianteAportacionesService.js')

function crearTokenPrueba(numeroCuenta) {
  const codificar = (valor) =>
    Buffer.from(JSON.stringify(valor)).toString('base64url')

  const cabecera = codificar({ alg: 'HS256', typ: 'JWT' })
  const payload = codificar({
    num_cuenta: numeroCuenta,
    rol: 'becario',
    exp: Math.floor(Date.now() / 1000) + 3600,
  })

  return `${cabecera}.${payload}.firma-no-verificada`
}

function iniciarSesion() {
  const token = crearTokenPrueba(CUENTA)

  almacenamientoSesion.set(
    'asebep_sesion',
    JSON.stringify({
      accessToken: token,
      tipoToken: 'Bearer',
      numeroCuenta: CUENTA,
      rol: 'becario',
      expiraEn: Math.floor(Date.now() / 1000) + 3600,
    }),
  )
}

/*
 * Las pruebas de servicios corren en Node: se simula el mínimo de `window`
 * que usa `sesionService` (sessionStorage y atob para decodificar el JWT).
 */
const almacenamientoSesion = new Map()

function instalarWindow() {
  const sessionStorage = {
    getItem: (clave) => almacenamientoSesion.get(clave) ?? null,
    setItem: (clave, valor) => almacenamientoSesion.set(clave, String(valor)),
    removeItem: (clave) => almacenamientoSesion.delete(clave),
    clear: () => almacenamientoSesion.clear(),
  }

  vi.stubGlobal('window', {
    sessionStorage,
    atob: (valor) => Buffer.from(valor, 'base64').toString('binary'),
    dispatchEvent: () => true,
  })
}

function respuestaJson(cuerpo, status = 200) {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function filaAprobadaDepurada() {
  return {
    id: 7,
    num_cuenta: CUENTA,
    num_referencia: 'AP-DEP-1',
    descripcion: 'Pago aprobado',
    ruta_pdf: null,
    ruta_imagen: null,
    estado: 'Aprobado',
    meses_aprobados: 2,
    fecha_subida: '2026-01-10T10:00:00',
    comentario: 'Correcto',
  }
}

describe('aportaciones aprobadas sin comprobante', () => {
  beforeEach(() => {
    instalarWindow()
    iniciarSesion()
    vi.stubGlobal('fetch', vi.fn())
  })

  afterEach(() => {
    almacenamientoSesion.clear()
    vi.unstubAllGlobals()
  })

  it('el helper indica que no hay comprobante cuando las rutas son null', () => {
    expect(aportacionTieneComprobante(filaAprobadaDepurada())).toBe(false)
    expect(
      aportacionTieneComprobante({ ruta_pdf: 'uploads/a.pdf' }),
    ).toBe(true)
  })

  it('listarAportacionesEstudiante acepta una aprobada con ruta_pdf null', async () => {
    fetch.mockImplementation(() =>
      Promise.resolve(respuestaJson([filaAprobadaDepurada()])),
    )

    const aportaciones = await listarAportacionesEstudiante()

    expect(aportaciones).toHaveLength(1)
    expect(aportaciones[0].ruta_pdf).toBeNull()
    expect(aportaciones[0].estado).toBe('Aprobado')
  })

  it('listarAportacionesEstudiante acepta una aportación sin referencia (null)', async () => {
    const sinReferencia = {
      ...filaAprobadaDepurada(),
      num_referencia: null,
    }

    fetch.mockImplementation(() =>
      Promise.resolve(respuestaJson([sinReferencia])),
    )

    const aportaciones = await listarAportacionesEstudiante()

    expect(aportaciones).toHaveLength(1)
    expect(aportaciones[0].num_referencia).toBeNull()
  })
})
