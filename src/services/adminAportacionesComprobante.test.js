/*
 * El servicio administrativo debe aceptar aportaciones aprobadas sin ruta
 * de comprobante (el backend las limpia al aprobar) y exponer el helper
 * `aportacionTieneComprobante` para ocultar el botón de descarga.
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
  listarAportaciones,
} = await import(
  '../admin/principal/services/adminAportacionesService.js'
)

const almacenamiento = new Map()

function instalarWindow() {
  vi.stubGlobal('window', {
    sessionStorage: {
      getItem: (clave) => almacenamiento.get(clave) ?? null,
      setItem: (clave, valor) => almacenamiento.set(clave, String(valor)),
      removeItem: (clave) => almacenamiento.delete(clave),
      clear: () => almacenamiento.clear(),
    },
    localStorage: {
      getItem: (clave) => almacenamiento.get(clave) ?? null,
      setItem: (clave, valor) => almacenamiento.set(clave, String(valor)),
      removeItem: (clave) => almacenamiento.delete(clave),
      clear: () => almacenamiento.clear(),
    },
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
    id: 9,
    num_cuenta: CUENTA,
    num_referencia: 'AP-ADMIN-DEP',
    descripcion: 'Pago aprobado',
    ruta_pdf: null,
    ruta_imagen: null,
    estado: 'Aprobado',
    meses_aprobados: 1,
    fecha_subida: '2026-02-01T10:00:00',
    comentario: 'Correcto',
    meses: [],
    primero_pendiente: null,
    cubierto_hasta: null,
    cubierto_hasta_texto: null,
    nombre_estudiante: 'Ana López',
  }
}

describe('servicio administrativo: comprobante depurado', () => {
  beforeEach(() => {
    instalarWindow()
    vi.stubGlobal('fetch', vi.fn())
  })

  afterEach(() => {
    almacenamiento.clear()
    vi.unstubAllGlobals()
  })

  it('el helper detecta que no hay comprobante', () => {
    expect(aportacionTieneComprobante(filaAprobadaDepurada())).toBe(false)
    expect(aportacionTieneComprobante({ ruta_pdf: 'uploads/x.pdf' })).toBe(
      true,
    )
  })

  it('listarAportaciones acepta una aprobada con ruta_pdf null', async () => {
    fetch.mockImplementation((url) => {
      if (url.endsWith('/aportaciones/pendientes')) {
        return Promise.resolve(respuestaJson([filaAprobadaDepurada()]))
      }
      return Promise.resolve(respuestaJson([]))
    })

    const registros = await listarAportaciones()

    expect(registros).toHaveLength(1)
    expect(registros[0].aportacion.ruta_pdf).toBeNull()
  })

  it('listarAportaciones acepta una aportación sin referencia (null)', async () => {
    const sinReferencia = {
      ...filaAprobadaDepurada(),
      num_referencia: null,
    }

    fetch.mockImplementation((url) => {
      if (url.endsWith('/aportaciones/pendientes')) {
        return Promise.resolve(respuestaJson([sinReferencia]))
      }
      return Promise.resolve(respuestaJson([]))
    })

    const registros = await listarAportaciones()

    expect(registros).toHaveLength(1)
    expect(registros[0].aportacion.num_referencia).toBeNull()
  })
})
