/*
 * Reproduction of the reported symptom:
 *
 *   Contributions.jsx muestra
 *   "El servidor no devolvió una respuesta JSON..."
 *
 * Ese texto no lo produce la página: lo lanza apiFetch cuando el
 * content-type de la respuesta no es JSON. Con FastAPI eso ocurre cuando
 * el endpoint responde 500 (ResponseValidationError devuelve texto plano),
 * cuando el router deja pasar la solicitud sin interceptarla y la responde
 * el backend real (404/405, también texto plano) o cuando algo delante de
 * FastAPI responde HTML.
 *
 * Aquí se simulan respuestas que tienen el MISMO content-type que produce
 * FastAPI en esos casos, y se comprueba que el mensaje llega hasta la página.
 */
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'

import UsuarioContext from '../context/UsuarioContext.js'

process.env.VITE_API_BASE_URL = 'http://backend:8000'

const CUENTA = '20211000001'

const { default: Contributions } = await import('./Contributions.jsx')

/*
 * Contributions solo consume `usuario` y `cargarUsuario` del contexto.
 * Se provee un valor mínimo para no depender de UsuarioProvider ni de
 * GET /usuario/{cuenta}.
 */
const contextoUsuario = {
  usuario: {
    num_cuenta: CUENTA,
    numeroCuenta: CUENTA,
    monto_acumulado: 0,
    mesesSinPagar: 0,
  },
  cargarUsuario: () => Promise.resolve(null),
  cargandoUsuario: false,
  errorUsuario: null,
  sesion: { numeroCuenta: CUENTA, rol: 'becario' },
  sesionComprobada: true,
}

/*
 * Al importar sesionService el token se lee de sessionStorage. La sesión se
 * reconstruye desde el payload del JWT, por eso el fixture arma un token con
 * tres segmentos y `exp` futuro. La firma no se verifica en el frontend.
 */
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

  window.sessionStorage.setItem(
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

function respuestaTexto(cuerpo, { status, tipo }) {
  return new Response(cuerpo, {
    status,
    headers: { 'content-type': tipo },
  })
}

/* Respuesta real de un 500 no manejado de FastAPI/Starlette. */
function error500DeFastAPI() {
  return respuestaTexto(
    'Internal Server Error',
    { status: 500, tipo: 'text/plain; charset=utf-8' },
  )
}

/* Respuesta de FastAPI cuando el router no tiene la ruta solicitada. */
function error404DeFastAPI() {
  return respuestaTexto(
    '{"detail":"Not Found"}',
    { status: 404, tipo: 'text/plain; charset=utf-8' },
  )
}

function montar() {
  return render(
    <UsuarioContext.Provider value={contextoUsuario}>
      <MemoryRouter initialEntries={['/aportaciones']}>
        <Contributions />
      </MemoryRouter>
    </UsuarioContext.Provider>,
  )
}

describe('Contributions.jsx -> mensajes de error aptos para producción', () => {
  const MENSAJE_GENERICO =
    /Ocurrió un error inesperado/
  beforeEach(() => {
    iniciarSesion()
    vi.stubGlobal('fetch', vi.fn())
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    window.sessionStorage.clear()
  })

  it('muestra el mensaje cuando GET /becario/aportaciones responde 500 en texto plano', async () => {
    fetch.mockImplementation((url) => {
      if (url.endsWith('/becario/aportaciones')) {
        return Promise.resolve(error500DeFastAPI())
      }

      return Promise.resolve(
        new Response(JSON.stringify({ id: 1 }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      )
    })

    montar()

    expect(
      await screen.findByText(MENSAJE_GENERICO),
    ).toBeTruthy()
  })

  it('muestra el mensaje cuando la ruta no existe en el backend (404 de FastAPI)', async () => {
    fetch.mockImplementation((url) => {
      if (url.endsWith('/becario/aportaciones')) {
        return Promise.resolve(error404DeFastAPI())
      }

      return Promise.resolve(
        new Response(JSON.stringify({ id: 1 }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      )
    })

    montar()

    expect(
      await screen.findByText(MENSAJE_GENERICO),
    ).toBeTruthy()
  })

  it('muestra el detail real del backend cuando el error es JSON 400', async () => {
    fetch.mockImplementation((url) => {
      if (url.endsWith('/becario/aportaciones')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              detail:
                'El estado pendiente no está configurado en la base de datos',
            }),
            {
              status: 400,
              headers: { 'content-type': 'application/json' },
            },
          ),
        )
      }

      return Promise.resolve(
        new Response(JSON.stringify({ id: 1 }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      )
    })

    montar()

    expect(
      await screen.findByText(
        /El estado pendiente no está configurado en la base de datos/,
      ),
    ).toBeTruthy()

    expect(
      screen.queryByText(/no devolvió una respuesta JSON/),
    ).toBeNull()
  })

  it('no muestra el mensaje cuando el historial llega como lista vacía', async () => {
    fetch.mockImplementation((url) => {
      if (url.endsWith('/becario/aportaciones')) {
        return Promise.resolve(
          new Response('[]', {
            status: 200,
            headers: { 'content-type': 'application/json' },
          }),
        )
      }

      return Promise.resolve(
        new Response(JSON.stringify({ id: 1 }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      )
    })

    montar()

    // Se espera a que el historial resuelva y luego se comprueba la ausencia.
    await vi.waitFor(() => {
      expect(fetch).toHaveBeenCalled()
    })

    expect(
      screen.queryByText(/no devolvió una respuesta JSON/),
    ).toBeNull()
  })
})

describe('Contributions.jsx -> historial y modal de envío', () => {
  beforeEach(() => {
    iniciarSesion()
    vi.stubGlobal('fetch', vi.fn())
    fetch.mockImplementation((url) => {
      if (url.endsWith('/becario/aportaciones')) {
        return Promise.resolve(
          new Response('[]', {
            status: 200,
            headers: { 'content-type': 'application/json' },
          }),
        )
      }

      return Promise.resolve(
        new Response(JSON.stringify({ id: 1 }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      )
    })
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    window.sessionStorage.clear()
  })

  it('muestra el historial directamente sin pestañas', async () => {
    montar()

    expect(
      await screen.findByRole('heading', {
        name: 'Historial de aportaciones',
      }),
    ).toBeTruthy()

    expect(screen.queryByRole('tablist')).toBeNull()
    expect(screen.queryByRole('tab')).toBeNull()
  })

  it('abre el formulario en un modal al pulsar "Enviar aportación"', async () => {
    montar()

    const cta = await screen.findByRole('button', {
      name: /Enviar aportación/i,
    })

    fireEvent.click(cta)

    const dialog = await screen.findByRole('dialog')

    expect(dialog).toBeTruthy()
    expect(
      within(dialog).getByLabelText(/Número de referencia/i),
    ).toBeTruthy()
    expect(
      within(dialog).getByRole('heading', { name: 'Enviar aportación' }),
    ).toBeTruthy()
    expect(
      within(dialog).getByRole('button', { name: /Enviar aportación/i }),
    ).toBeTruthy()
  })

  it('solo muestra "Limpiar filtros" cuando hay un filtro activo', async () => {
    montar()

    await screen.findByRole('heading', {
      name: 'Historial de aportaciones',
    })

    expect(
      screen.queryByRole('button', { name: /Limpiar filtros/i }),
    ).toBeNull()

    fireEvent.change(
      screen.getByLabelText('Estado'),
      { target: { value: 'pendiente' } },
    )

    expect(
      screen.getByRole('button', { name: /Limpiar filtros/i }),
    ).toBeTruthy()
  })
})


describe('Contributions.jsx -> envío de aportación', () => {
  beforeEach(() => {
    iniciarSesion()
    vi.stubGlobal('fetch', vi.fn())
    fetch.mockImplementation((url) => {
      if (url.endsWith('/becario/aportaciones')) {
        return Promise.resolve(
          new Response('[]', {
            status: 200,
            headers: { 'content-type': 'application/json' },
          }),
        )
      }

      return Promise.resolve(
        new Response(
          JSON.stringify({
            id: 10,
            num_cuenta: CUENTA,
            num_referencia: null,
            descripcion: 'pago',
            ruta_pdf: 'uploads/aportaciones/x.pdf',
            ruta_imagen: null,
            estado: 'Pendiente',
            meses_aprobados: 0,
            fecha_subida: '2026-12-19T10:00:00',
            comentario: null,
          }),
          {
            status: 200,
            headers: { 'content-type': 'application/json' },
          },
        ),
      )
    })
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    window.sessionStorage.clear()
  })

  function dentro(contenedor) {
    return within(contenedor)
  }

  async function abrirModal() {
    montar()

    const cta = await screen.findByRole('button', {
      name: /Enviar aportación/i,
    })

    fireEvent.click(cta)

    await screen.findByRole('dialog')
  }

  it('no pierde el foco al escribir en "Número de referencia"', async () => {
    await abrirModal()

    const input = screen.getByLabelText(/Número de referencia/i)

    // Se deja correr el efecto de apertura del modal antes de enfocar.
    await vi.waitFor(() => {
      expect(
        document.activeElement,
      ).toBe(screen.getByRole('dialog'))
    })

    input.focus()
    fireEvent.change(input, { target: { value: 'AP-1' } })

    expect(document.activeElement).toBe(input)
    expect(input.value).toBe('AP-1')

    // Un segundo tecleo tampoco debe robar el foco.
    fireEvent.change(input, { target: { value: 'AP-12' } })
    expect(document.activeElement).toBe(input)
  })

  it('tiene un solo input de comprobante obligatorio que acepta PDF e imagen', async () => {
    await abrirModal()

    const inputs = document.querySelectorAll(
      'input[type="file"]',
    )

    expect(inputs).toHaveLength(1)
    expect(inputs[0].getAttribute('accept')).toContain('.pdf')
    expect(inputs[0].getAttribute('accept')).toContain('.webp')
  })

  it('no envía sin comprobante y muestra el error correspondiente', async () => {
    await abrirModal()

    fireEvent.change(
      screen.getByLabelText(/Descripción/i),
      { target: { value: 'Pago de diciembre' } },
    )

    const dialog = screen.getByRole('dialog')
    fireEvent.click(
      dentro(dialog).getByRole('button', { name: /Enviar aportación/i }),
    )

    expect(
      await screen.findByText(
        /Adjunta el comprobante en PDF o en imagen/i,
      ),
    ).toBeTruthy()
  })

  it('envía con referencia opcional vacía y un solo comprobante PDF', async () => {
    await abrirModal()

    fireEvent.change(
      screen.getByLabelText(/Descripción/i),
      { target: { value: 'Pago de diciembre' } },
    )

    const archivo = new File(['%PDF-1.4'], 'recibo.pdf', {
      type: 'application/pdf',
    })

    fireEvent.change(
      screen.getByLabelText(/Comprobante/i),
      { target: { files: [archivo] } },
    )

    const dialog = screen.getByRole('dialog')
    fireEvent.click(
      dentro(dialog).getByRole('button', { name: /Enviar aportación/i }),
    )

    await vi.waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/aportaciones'),
        expect.objectContaining({ method: 'POST' }),
      )
    })

    const llamada = fetch.mock.calls.find(([, opciones]) =>
      opciones?.method === 'POST',
    )
    const formData = llamada[1].body

    expect(formData.get('archivo_pdf')).toBeTruthy()
    expect(formData.get('archivo_imagen')).toBeNull()
    expect(formData.get('num_referencia')).toBeNull()
  })

  it('conserva los datos escritos si el envío falla', async () => {
    fetch.mockImplementation((url) => {
      if (url.endsWith('/becario/aportaciones')) {
        return Promise.resolve(
          new Response('[]', {
            status: 200,
            headers: { 'content-type': 'application/json' },
          }),
        )
      }

      return Promise.resolve(
        new Response(
          JSON.stringify({ detail: 'Error al registrar la aportación' }),
          {
            status: 500,
            headers: { 'content-type': 'application/json' },
          },
        ),
      )
    })

    await abrirModal()

    const referencia = screen.getByLabelText(/Número de referencia/i)
    const descripcion = screen.getByLabelText(/Descripción/i)
    const archivo = new File(['%PDF-1.4'], 'recibo.pdf', {
      type: 'application/pdf',
    })

    fireEvent.change(referencia, { target: { value: 'AP-KEEP' } })
    fireEvent.change(descripcion, { target: { value: 'Pago que falla' } })
    fireEvent.change(screen.getByLabelText(/Comprobante/i), {
      target: { files: [archivo] },
    })

    const dialog = screen.getByRole('dialog')
    fireEvent.click(
      dentro(dialog).getByRole('button', { name: /Enviar aportación/i }),
    )

    expect(
      await screen.findByText('Error al registrar la aportación'),
    ).toBeTruthy()

    // El modal sigue abierto y los datos no se pierden.
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(screen.getByLabelText(/Número de referencia/i).value).toBe('AP-KEEP')
    expect(screen.getByLabelText(/Descripción/i).value).toBe('Pago que falla')
    expect(screen.getByText('recibo.pdf')).toBeTruthy()
  })
})
