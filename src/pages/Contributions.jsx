import {
  CalendarDays,
  ChevronDown,
  CircleAlert,
  CircleCheck,
  Clock3,
  Eye,
  FileText,
  GraduationCap,
  Info,
  Plus,
  RotateCcw,
  Send,
  UploadCloud,
  WalletCards,
  X,
} from 'lucide-react'

import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import {
  createPortal,
} from 'react-dom'

import {
  useNavigate,
  useSearchParams,
} from 'react-router'

import AppSidebar from '../components/AppSidebar.jsx'
import MobileNavigation from '../components/MobileNavigation.jsx'

import {
  useUsuario,
} from '../hooks/useUsuario.js'

import {
  calcularResumenDeuda,
  CUOTA_MENSUAL_APORTACION,
  ESTADOS_APORTACION,
  listarAportacionesEstudiante,
  registrarAportacionEstudiante,
  validarComprobante,
  validarComprobantePdf,
} from '../services/estudianteAportacionesService.js'

/*
 * Valores del atributo `accept` de cada selector.
 *
 * El usuario puede adjuntar un PDF, una imagen o ambos.
 */
const FORMATOS_PDF_ACEPTADOS =
  '.pdf,application/pdf'

const FORMATOS_IMAGEN_ACEPTADOS =
  '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp'

import {
  notificarError,
  notificarExito,
} from '../services/notificationService.js'

import '../styles/AppLayout.css'
import '../styles/Contributions.css'

/* =========================================================
 * CONFIGURACIÓN GENERAL
 * ======================================================= */

/*
 * El historial es el contenido principal de la página.
 * El formulario para enviar una aportación se abre en un
 * modal (bottom sheet en móvil) desde la acción principal.
 */
const FILTRO_TODOS =
  'todos'

/*
 * Permite detectar cambios realizados por el administrador
 * desde otra pestaña durante las pruebas con localStorage.
 */
const CLAVE_APORTACIONES_COMPARTIDAS =
  'asebep_aportaciones_simuladas_v1'

/*
 * Configuración visual de los estados exactos
 * definidos actualmente por el backend.
 */
const INFORMACION_ESTADOS =
  Object.freeze({
    [
      ESTADOS_APORTACION
        .PENDIENTE
    ]: {
      texto: 'Pendiente',
      clase:
        'student-contribution-status--pending',
      Icono: Clock3,
    },

    [
      ESTADOS_APORTACION
        .APROBADO
    ]: {
      texto: 'Aprobada',
      clase:
        'student-contribution-status--approved',
      Icono: CircleCheck,
    },

    [
      ESTADOS_APORTACION
        .RECHAZADO
    ]: {
      texto: 'Rechazada',
      clase:
        'student-contribution-status--correction',
      Icono: CircleAlert,
    },
  })

/* =========================================================
 * FUNCIONES GENERALES
 * ======================================================= */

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
 * Crea el estado limpio del formulario.
 */
function crearFormularioInicial() {
  return {
    numeroReferencia: '',
    descripcion: '',
    archivo: null,
    archivoImagen: null,
  }
}

/*
 * Crea el estado limpio de los errores.
 */
function crearErroresIniciales() {
  return {
    numeroReferencia: '',
    descripcion: '',
    archivo: '',
    archivoImagen: '',
  }
}

/*
 * Acepta los parámetros antiguos de la URL.
 *
 * Si otra vista todavía dirige a:
 * ?vista=enviar, ?vista=un_mes o ?vista=varios_meses
 *
 * el formulario se abrirá automáticamente.
 */
function solicitaAbrirFormulario(valor) {
  return (
    valor === 'enviar' ||
    valor === 'un_mes' ||
    valor === 'varios_meses'
  )
}

/*
 * Convierte una cantidad numérica al formato monetario
 * utilizado por el portal.
 */
function formatearMoneda(valor) {
  const monto = Number(valor)

  if (!Number.isFinite(monto)) {
    return 'No disponible'
  }

  return (
    `L ${monto.toLocaleString(
      'es-HN',
      {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      },
    )}`
  )
}

/*
 * Devuelve el año de una fecha válida.
 */
function obtenerAnioFecha(valor) {
  const fecha =
    new Date(valor)

  if (
    Number.isNaN(
      fecha.getTime(),
    )
  ) {
    return null
  }

  return fecha.getFullYear()
}

/*
 * Prepara las partes visuales de fecha y hora
 * utilizadas dentro de cada tarjeta.
 */
function obtenerPartesFecha(valor) {
  const fecha =
    new Date(valor)

  if (
    Number.isNaN(
      fecha.getTime(),
    )
  ) {
    return {
      mes: '---',
      anio: '----',
      fechaHora:
        'Fecha no disponible',
      dateTime: undefined,
    }
  }

  const mes =
    new Intl.DateTimeFormat(
      'es-HN',
      {
        month: 'short',
      },
    )
      .format(fecha)
      .replace('.', '')
      .toLocaleUpperCase('es')

  const fechaHora =
    new Intl.DateTimeFormat(
      'es-HN',
      {
        dateStyle: 'medium',
        timeStyle: 'short',
      },
    ).format(fecha)

  return {
    mes,
    anio:
      String(
        fecha.getFullYear(),
      ),

    fechaHora,

    dateTime:
      fecha.toISOString(),
  }
}

/*
 * Convierte el tamaño del PDF a una unidad
 * fácil de interpretar.
 */
function formatearTamanioArchivo(
  cantidadBytes,
) {
  const bytes =
    Number(cantidadBytes)

  if (
    !Number.isFinite(bytes) ||
    bytes < 0
  ) {
    return 'Tamaño no disponible'
  }

  if (bytes < 1024) {
    return `${bytes} B`
  }

  const kilobytes =
    bytes / 1024

  if (kilobytes < 1024) {
    return `${kilobytes.toFixed(1)} KB`
  }

  return (
    `${(
      kilobytes / 1024
    ).toFixed(1)} MB`
  )
}

/*
 * Muestra la cantidad acreditada únicamente
 * cuando la aportación fue aprobada.
 */
function obtenerTextoMesesAprobados(
  aportacion,
) {
  if (
    aportacion.estado !==
    ESTADOS_APORTACION.APROBADO
  ) {
    return 'Sin acreditar'
  }

  const meses =
    Number(
      aportacion.meses_aprobados,
    )

  if (
    !Number.isInteger(meses) ||
    meses <= 0
  ) {
    return 'Sin acreditar'
  }

  return (
    meses === 1
      ? '1 mes aprobado'
      : `${meses} meses aprobados`
  )
}

/* =========================================================
 * SELECTOR DEL COMPROBANTE (PDF O IMAGEN)
 * ======================================================= */

/*
 * Genera una URL temporal para previsualizar la imagen
 * seleccionada y la libera al desmontar o cambiar el archivo.
 */
function useVistaPreviaImagen(
  archivo,
) {
  const [urlVista, setUrlVista] =
    useState('')

  useEffect(() => {
    if (
      !archivo ||
      typeof URL === 'undefined' ||
      typeof URL.createObjectURL !==
        'function'
    ) {
      setUrlVista('')
      return undefined
    }

    const url =
      URL.createObjectURL(archivo)

    setUrlVista(url)

    return () => {
      URL.revokeObjectURL(url)
    }
  }, [archivo])

  return urlVista
}

function SelectorComprobante({
  tipo,
  archivo,
  error,
  deshabilitado,
  onSeleccionar,
  onQuitar,
  onError,
}) {
  const referenciaInput =
    useRef(null)

  const [
    arrastrando,
    setArrastrando,
  ] = useState(false)

  const esImagen =
    tipo === 'imagen'

  const idCampo =
    esImagen
      ? 'comprobante-imagen-aportacion'
      : 'comprobante-aportacion'

  const idAyuda =
    `ayuda-${idCampo}`

  const idError =
    `error-${idCampo}`

  const urlVistaPrevia =
    useVistaPreviaImagen(
      esImagen ? archivo : null,
    )

  /*
   * Valida el archivo antes de entregarlo
   * al formulario principal.
   */
  function procesarArchivo(
    archivoSeleccionado,
  ) {
    if (!archivoSeleccionado) {
      return
    }

    try {
      validarComprobante(
        archivoSeleccionado,
        esImagen
          ? 'imagen'
          : 'pdf',
      )

      onError('')
      onSeleccionar(
        archivoSeleccionado,
      )
    } catch (errorValidacion) {
      const mensaje =
        errorValidacion instanceof Error
          ? errorValidacion.message
          : 'El archivo seleccionado no es válido.'

      onSeleccionar(null)
      onError(mensaje)
    }
  }

  function manejarCambioArchivo(
    evento,
  ) {
    const archivoSeleccionado =
      evento.target.files?.[0]

    procesarArchivo(
      archivoSeleccionado,
    )
  }

  function manejarArrastre(
    evento,
  ) {
    evento.preventDefault()

    if (!deshabilitado) {
      setArrastrando(true)
    }
  }

  function manejarSalidaArrastre(
    evento,
  ) {
    evento.preventDefault()
    setArrastrando(false)
  }

  function manejarArchivoSoltado(
    evento,
  ) {
    evento.preventDefault()
    setArrastrando(false)

    if (deshabilitado) {
      return
    }

    const archivoSeleccionado =
      evento.dataTransfer
        .files?.[0]

    procesarArchivo(
      archivoSeleccionado,
    )
  }

  function quitarArchivo() {
    if (deshabilitado) {
      return
    }

    if (referenciaInput.current) {
      referenciaInput.current.value =
        ''
    }

    onError('')
    onQuitar()
  }

  const clasesZonaCarga = [
    'student-contributions-dropzone',

    arrastrando
      ? 'student-contributions-dropzone--dragging'
      : '',

    error
      ? 'student-contributions-dropzone--invalid'
      : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className="student-contributions-upload-field">
      <label htmlFor={idCampo}>
        {esImagen
          ? 'Comprobante en imagen (JPG, PNG o WEBP, opcional)'
          : 'Comprobante PDF (opcional)'}
      </label>

      {!archivo && (
        <label
          className={clasesZonaCarga}
          htmlFor={idCampo}
          onDragEnter={manejarArrastre}
          onDragOver={manejarArrastre}
          onDragLeave={
            manejarSalidaArrastre
          }
          onDrop={
            manejarArchivoSoltado
          }
        >
          <UploadCloud
            aria-hidden="true"
          />

          <strong>
            {esImagen
              ? 'Arrastra la imagen aquí o selecciónala'
              : 'Arrastra el PDF aquí o selecciónalo'}
          </strong>

          <span>
            {esImagen
              ? 'Formatos aceptados: JPG, PNG o WEBP.'
              : 'Formato aceptado: PDF.'}
          </span>

          <span className="student-contributions-select-file">
            {esImagen
              ? 'Seleccionar imagen'
              : 'Seleccionar PDF'}
          </span>

          <input
            ref={referenciaInput}
            id={idCampo}
            className="student-contributions-file-input"
            type="file"
            accept={
              esImagen
                ? FORMATOS_IMAGEN_ACEPTADOS
                : FORMATOS_PDF_ACEPTADOS
            }
            disabled={deshabilitado}
            aria-invalid={
              Boolean(error)
            }
            aria-describedby={
              error
                ? idError
                : idAyuda
            }
            onChange={
              manejarCambioArchivo
            }
          />
        </label>
      )}

      {!archivo && !error && (
        <p
          id={idAyuda}
          className="student-contributions-field__help"
        >
          {esImagen
            ? 'Solo se aceptan imágenes JPG, PNG o WEBP.'
            : 'Solo se aceptan comprobantes en formato PDF.'}
        </p>
      )}

      {error && (
        <p
          id={idError}
          className="student-contributions-field__error"
          role="alert"
        >
          <CircleAlert
            aria-hidden="true"
          />

          <span>{error}</span>
        </p>
      )}

      {archivo && (
        <div className="student-contributions-file-preview">
          <div className="student-contributions-file-thumbnail">
            {esImagen && urlVistaPrevia ? (
              <img
                src={urlVistaPrevia}
                alt={`Vista previa de ${archivo.name}`}
              />
            ) : (
              <FileText
                aria-hidden="true"
              />
            )}
          </div>

          <div className="student-contributions-file-copy">
            <strong title={archivo.name}>
              {archivo.name}
            </strong>

            <span>
              {
                formatearTamanioArchivo(
                  archivo.size,
                )
              }
            </span>

            <small>
              <CircleCheck
                aria-hidden="true"
              />

              {esImagen
                ? 'Imagen lista para enviar'
                : 'PDF listo para enviar'}
            </small>
          </div>

          <button
            className="student-contributions-remove-file"
            type="button"
            disabled={deshabilitado}
            aria-label={
              `Quitar ${archivo.name}`
            }
            title="Quitar archivo"
            onClick={quitarArchivo}
          >
            <X aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  )
}

/* =========================================================
 * INFORMACIÓN LATERAL
 * ======================================================= */

function InformacionAntesDeEnviar() {
  const recomendaciones = [
    'Verifica que el número de referencia sea correcto.',
    'Describe brevemente a qué corresponde el comprobante.',
    'Confirma que el comprobante sea legible y esté en formato PDF o imagen.',
    'Los meses serán determinados por el administrador durante la revisión.',
  ]

  return (
    <aside className="student-contributions-form-aside">
      <section className="student-contributions-checklist">
        <h3>Antes de enviar</h3>

        <ul>
          {recomendaciones.map(
            (recomendacion) => (
              <li key={recomendacion}>
                <CircleCheck
                  aria-hidden="true"
                />

                <span>
                  {recomendacion}
                </span>
              </li>
            ),
          )}
        </ul>
      </section>

      <div className="student-contributions-account-note">
        <Info aria-hidden="true" />

        <span>
          Tu número de cuenta se
          obtiene automáticamente de
          la sesión y no se envía como
          un campo editable.
        </span>
      </div>
    </aside>
  )
}

/* =========================================================
 * TARJETA DEL HISTORIAL
 * ======================================================= */

function TarjetaAportacion({
  aportacion,
  onVerDetalle,
}) {
  const {
    mes,
    anio,
    fechaHora,
    dateTime,
  } = obtenerPartesFecha(
    aportacion.fecha_subida,
  )

  const informacionEstado =
    INFORMACION_ESTADOS[
      aportacion.estado
    ] ?? {
      texto:
        'Estado no disponible',

      clase:
        'student-contribution-status--pending',

      Icono: Info,
    }

  const {
    Icono: IconoEstado,
  } = informacionEstado

  return (
    <article className="student-contribution-card">
      {/* Fecha real en que se envió el comprobante. */}
      <time
        className="student-contribution-date"
        dateTime={dateTime}
        aria-label={fechaHora}
      >
        <strong>{mes}</strong>
        <span>{anio}</span>
      </time>

      <div className="student-contribution-upload">
        <CalendarDays
          aria-hidden="true"
        />

        <span>{fechaHora}</span>
      </div>

      {/* Los meses aparecen solamente después de aprobar. */}
      <strong className="student-contribution-amount">
        {
          obtenerTextoMesesAprobados(
            aportacion,
          )
        }
      </strong>

      <div className="student-contribution-reference">
        <small>
          Número de referencia
        </small>

        <strong
          title={
            aportacion
              .num_referencia
          }
        >
          {
            aportacion
              .num_referencia
          }
        </strong>
      </div>

      <span
        className={
          `student-contribution-status ${informacionEstado.clase}`
        }
      >
        <IconoEstado
          aria-hidden="true"
        />

        {informacionEstado.texto}
      </span>

      <button
        className="student-contribution-view-button"
        type="button"
        aria-label={
          `Ver detalle de la aportación con referencia ${aportacion.num_referencia}`
        }
        title="Ver detalle"
        onClick={() =>
          onVerDetalle(
            aportacion.id,
          )
        }
      >
        <Eye aria-hidden="true" />
      </button>
    </article>
  )
}

/* =========================================================
 * FORMULARIO DE APORTACIÓN (MODAL)
 * ======================================================= */

function FormularioAportacion({
  formulario,
  erroresFormulario,
  errorGeneral,
  enviando,
  onCambioCampo,
  onSeleccionarArchivo,
  onSeleccionarImagen,
  onErrorArchivo,
  onErrorImagen,
  onQuitarArchivo,
  onQuitarImagen,
  onCancelar,
  onEnviar,
}) {
  return (
    <>
      <header className="student-contributions-form-heading">
        <h2 id="titulo-dialog-aportacion">
          Enviar aportación
        </h2>

        <p id="descripcion-dialog-aportacion">
          Completa los datos y adjunta el
          comprobante en formato PDF o imagen.
        </p>
      </header>

      <form
        className="student-contributions-form"
        noValidate
        onSubmit={onEnviar}
      >
        <div className="student-contributions-form-grid">
          <div
            className={
              erroresFormulario
                .numeroReferencia
                ? 'student-contributions-field student-contributions-field--full student-contributions-field--invalid'
                : 'student-contributions-field student-contributions-field--full'
            }
          >
            <label htmlFor="numero-referencia-aportacion">
              Número de referencia
            </label>

            <input
              id="numero-referencia-aportacion"
              name="numeroReferencia"
              type="text"
              value={
                formulario
                  .numeroReferencia
              }
              disabled={enviando}
              autoComplete="off"
              aria-invalid={
                Boolean(
                  erroresFormulario
                    .numeroReferencia,
                )
              }
              aria-describedby={
                erroresFormulario
                  .numeroReferencia
                  ? 'error-numero-referencia-aportacion'
                  : 'ayuda-numero-referencia-aportacion'
              }
              placeholder="Ejemplo: AP-2026-0004"
              onChange={onCambioCampo}
            />

            {erroresFormulario
              .numeroReferencia ? (
              <p
                id="error-numero-referencia-aportacion"
                className="student-contributions-field__error"
                role="alert"
              >
                <CircleAlert
                  aria-hidden="true"
                />

                <span>
                  {
                    erroresFormulario
                      .numeroReferencia
                  }
                </span>
              </p>
            ) : (
              <p
                id="ayuda-numero-referencia-aportacion"
                className="student-contributions-field__help"
              >
                Debe coincidir con
                la referencia visible
                en el comprobante.
              </p>
            )}
          </div>

          <div
            className={
              erroresFormulario
                .descripcion
                ? 'student-contributions-field student-contributions-field--full student-contributions-field--invalid'
                : 'student-contributions-field student-contributions-field--full'
            }
          >
            <label htmlFor="descripcion-aportacion">
              Descripción
            </label>

            <textarea
              id="descripcion-aportacion"
              className="student-contributions-textarea"
              name="descripcion"
              rows="4"
              value={
                formulario
                  .descripcion
              }
              disabled={enviando}
              aria-invalid={
                Boolean(
                  erroresFormulario
                    .descripcion,
                )
              }
              aria-describedby={
                erroresFormulario
                  .descripcion
                  ? 'error-descripcion-aportacion'
                  : 'ayuda-descripcion-aportacion'
              }
              placeholder="Describe brevemente a qué corresponde el comprobante."
              onChange={onCambioCampo}
            />

            {erroresFormulario
              .descripcion ? (
              <p
                id="error-descripcion-aportacion"
                className="student-contributions-field__error"
                role="alert"
              >
                <CircleAlert
                  aria-hidden="true"
                />

                <span>
                  {
                    erroresFormulario
                      .descripcion
                  }
                </span>
              </p>
            ) : (
              <p
                id="ayuda-descripcion-aportacion"
                className="student-contributions-field__help"
              >
                No es necesario indicar
                la cantidad de meses pagados;
                el administrador lo
                establecerá conforme al monto que aparezca
                en el comprobante.
              </p>
            )}
          </div>

          <div className="student-contributions-field--full">
            <SelectorComprobante
              tipo="pdf"
              archivo={formulario.archivo}
              error={
                erroresFormulario.archivo
              }
              deshabilitado={enviando}
              onSeleccionar={
                onSeleccionarArchivo
              }
              onQuitar={onQuitarArchivo}
              onError={onErrorArchivo}
            />
          </div>

          <div className="student-contributions-field--full">
            <SelectorComprobante
              tipo="imagen"
              archivo={
                formulario.archivoImagen
              }
              error={
                erroresFormulario.archivoImagen
              }
              deshabilitado={enviando}
              onSeleccionar={
                onSeleccionarImagen
              }
              onQuitar={onQuitarImagen}
              onError={onErrorImagen}
            />
          </div>
        </div>

        {errorGeneral && (
          <div
            className="student-contributions-form-error"
            role="alert"
          >
            <CircleAlert aria-hidden="true" />

            <span>{errorGeneral}</span>
          </div>
        )}

        <div className="student-contributions-form-actions">
          <button
            className="student-contributions-button student-contributions-button--secondary"
            type="button"
            disabled={enviando}
            onClick={onCancelar}
          >
            Cancelar
          </button>

          <button
            className="student-contributions-button student-contributions-button--primary"
            type="submit"
            disabled={enviando}
          >
            {enviando ? (
              <Clock3 aria-hidden="true" />
            ) : (
              <Send aria-hidden="true" />
            )}

            {enviando
              ? 'Enviando...'
              : 'Enviar aportación'}
          </button>
        </div>

        <p className="student-contributions-submit-note">
          La aportación quedará
          pendiente hasta que un
          administrador la revise.
        </p>
      </form>
    </>
  )
}

/* =========================================================
 * MODAL DE APORTACIÓN
 * ======================================================= */

/*
 * Modal accesible basado en portal nativo. En móvil se presenta
 * como bottom sheet (ver Contributions.css) y en escritorio como
 * diálogo centrado.
 */
function ModalAportacion({
  abierto,
  enviando,
  onCerrar,
  children,
}) {
  const contenidoRef =
    useRef(null)

  const [nodoMontaje, setNodoMontaje] =
    useState(null)

  useEffect(() => {
    setNodoMontaje(
      typeof document !== 'undefined'
        ? document.body
        : null,
    )
  }, [])

  /*
   * Cierra con Escape (salvo mientras se envía), enfoca el
   * modal al abrir y bloquea el scroll del documento.
   */
  useEffect(() => {
    if (!abierto) {
      return undefined
    }

    function manejarTecla(evento) {
      if (
        evento.key === 'Escape' &&
        !enviando
      ) {
        onCerrar()
      }
    }

    document.addEventListener(
      'keydown',
      manejarTecla,
    )

    const scrollPrevio =
      document.body.style.overflow

    document.body.style.overflow =
      'hidden'

    const elementoFoco =
      contenidoRef.current

    elementoFoco?.focus()

    return () => {
      document.removeEventListener(
        'keydown',
        manejarTecla,
      )

      document.body.style.overflow =
        scrollPrevio
    }
  }, [abierto, enviando, onCerrar])

  if (!abierto || !nodoMontaje) {
    return null
  }

  return createPortal(
    <div className="student-contributions-dialog__root">
      <div
        className="student-contributions-dialog__overlay"
        aria-hidden="true"
        onClick={enviando ? undefined : onCerrar}
      />

      <div
        ref={contenidoRef}
        className="student-contributions-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-dialog-aportacion"
        aria-describedby="descripcion-dialog-aportacion"
        tabIndex={-1}
      >
        <div
          className="student-contributions-dialog__handle"
          aria-hidden="true"
        />

        <button
          className="student-contributions-dialog__close"
          type="button"
          disabled={enviando}
          aria-label="Cerrar formulario"
          title="Cerrar"
          onClick={onCerrar}
        >
          <X aria-hidden="true" />
        </button>

        <div className="student-contributions-dialog__body">
          {children}
        </div>
      </div>
    </div>,
    nodoMontaje,
  )
}

/* =========================================================
 * COMPONENTE PRINCIPAL
 * ======================================================= */

function Contributions() {
  const navigate =
    useNavigate()

  const [
    parametrosBusqueda,
    setParametrosBusqueda,
  ] = useSearchParams()

  const {
    usuario,
    cargarUsuario,
  } = useUsuario()

  const vistaSolicitada =
    parametrosBusqueda.get(
      'vista',
    )

  const [
    formularioAbierto,
    setFormularioAbierto,
  ] = useState(
    () =>
      solicitaAbrirFormulario(
        vistaSolicitada,
      ),
  )

  const [
    aportaciones,
    setAportaciones,
  ] = useState([])

  const [
    cargando,
    setCargando,
  ] = useState(true)

  const [
    errorCarga,
    setErrorCarga,
  ] = useState('')

  const [
    intentoCarga,
    setIntentoCarga,
  ] = useState(0)

  const [
    filtroAnio,
    setFiltroAnio,
  ] = useState(
    FILTRO_TODOS,
  )

  const [
    filtroEstado,
    setFiltroEstado,
  ] = useState(
    FILTRO_TODOS,
  )

  const [
    formulario,
    setFormulario,
  ] = useState(
    crearFormularioInicial,
  )

  const [
    erroresFormulario,
    setErroresFormulario,
  ] = useState(
    crearErroresIniciales,
  )

  const [
    errorGeneral,
    setErrorGeneral,
  ] = useState('')

  const [
    enviando,
    setEnviando,
  ] = useState(false)

  /*
   * Carga el historial desde localStorage o desde
   * GET /becario/aportaciones.
   */
  useEffect(() => {
    let componenteActivo = true

    async function cargarAportaciones() {
      setCargando(true)
      setErrorCarga('')

      try {
        const historial =
          await listarAportacionesEstudiante()

        if (!componenteActivo) {
          return
        }

        setAportaciones(
          Array.isArray(historial)
            ? historial
            : [],
        )
      } catch (error) {
        if (!componenteActivo) {
          return
        }

        setAportaciones([])

        setErrorCarga(
          error instanceof Error
            ? error.message
            : 'No fue posible cargar el historial de aportaciones.',
        )
      } finally {
        if (componenteActivo) {
          setCargando(false)
        }
      }
    }

    cargarAportaciones()

    return () => {
      componenteActivo = false
    }
  }, [intentoCarga])

  useEffect(() => {
    cargarUsuario()
      .catch(() => undefined)
  }, [
    cargarUsuario,
    intentoCarga,
  ])

  /*
   * Sincroniza el modal con enlaces externos que incluyen
   * ?vista=enviar (por ejemplo, "Enviar nueva aportación"
   * desde el detalle de una aportación rechazada).
   */
  useEffect(() => {
    if (
      solicitaAbrirFormulario(
        vistaSolicitada,
      )
    ) {
      setFormularioAbierto(true)
    }
  }, [vistaSolicitada])

  /*
   * Vuelve a consultar cuando el usuario regresa a la
   * pestaña o el administrador modifica localStorage
   * desde otra pestaña del navegador.
   */
  useEffect(() => {
    function actualizarAlEnfocar() {
      setIntentoCarga(
        (intentoActual) =>
          intentoActual + 1,
      )
    }

    function actualizarPorAlmacenamiento(
      evento,
    ) {
      if (
        evento.key ===
          CLAVE_APORTACIONES_COMPARTIDAS ||
        evento.key === null
      ) {
        setIntentoCarga(
          (intentoActual) =>
            intentoActual + 1,
        )
      }
    }

    window.addEventListener(
      'focus',
      actualizarAlEnfocar,
    )

    window.addEventListener(
      'storage',
      actualizarPorAlmacenamiento,
    )

    return () => {
      window.removeEventListener(
        'focus',
        actualizarAlEnfocar,
      )

      window.removeEventListener(
        'storage',
        actualizarPorAlmacenamiento,
      )
    }
  }, [])

  /*
   * Limpia el parámetro `vista` de la URL para que al cerrar
   * el modal la página regrese al historial.
   */
  function limpiarVistaUrl() {
    if (!parametrosBusqueda.has('vista')) {
      return
    }

    const nuevosParametros =
      new URLSearchParams(
        parametrosBusqueda,
      )

    nuevosParametros.delete('vista')

    setParametrosBusqueda(
      nuevosParametros,
      {
        replace: true,
      },
    )
  }

  function abrirFormulario() {
    setFormularioAbierto(true)
  }

  function cerrarFormulario() {
    setFormularioAbierto(false)

    limpiarVistaUrl()
  }

  function reintentarCarga() {
    setIntentoCarga(
      (intentoActual) =>
        intentoActual + 1,
    )
  }

  /*
   * Obtiene los años disponibles desde fecha_subida.
   */
  const aniosDisponibles =
    useMemo(() => {
      const anios =
        aportaciones
          .map(
            (aportacion) =>
              obtenerAnioFecha(
                aportacion
                  .fecha_subida,
              ),
          )
          .filter(
            (anio) =>
              Number.isInteger(anio),
          )

      return [
        ...new Set(anios),
      ].sort(
        (primerAnio, segundoAnio) =>
          segundoAnio - primerAnio,
      )
    }, [aportaciones])

  const hayFiltrosActivos =
    filtroAnio !==
      FILTRO_TODOS ||
    filtroEstado !==
      FILTRO_TODOS

  /*
   * Filtra por año de envío y estado.
   */
  const aportacionesFiltradas =
    useMemo(() => {
      return aportaciones.filter(
        (aportacion) => {
          const anio =
            obtenerAnioFecha(
              aportacion
                .fecha_subida,
            )

          const coincideAnio =
            filtroAnio ===
              FILTRO_TODOS ||
            String(anio) ===
              filtroAnio

          const coincideEstado =
            filtroEstado ===
              FILTRO_TODOS ||
            aportacion.estado ===
              filtroEstado

          return (
            coincideAnio &&
            coincideEstado
          )
        },
      )
    }, [
      aportaciones,
      filtroAnio,
      filtroEstado,
    ])

  function limpiarFiltros() {
    setFiltroAnio(
      FILTRO_TODOS,
    )

    setFiltroEstado(
      FILTRO_TODOS,
    )
  }

  /*
   * Calcula el saldo visual desde los datos
   * generales del becario.
   */
  const resumenDeuda =
    useMemo(() => {
      const mesesSinPagar =
        usuario
          ?.datosBecario
          ?.mesesSinPagar ??
        usuario
          ?.datos_becario
          ?.meses_sin_pagar

      try {
        return {
          ...calcularResumenDeuda(
            mesesSinPagar,
          ),

          disponible: true,
        }
      } catch {
        return {
          mesesPendientes: 0,
          montoPendiente: 0,
          disponible: false,
        }
      }
    }, [usuario])

  const textoCantidadPendiente =
    resumenDeuda
      .mesesPendientes === 1
      ? '1 mes pendiente'
      : `${resumenDeuda.mesesPendientes} meses pendientes`

  /*
   * Actualiza los campos de texto.
   */
  function manejarCambioCampo(
    evento,
  ) {
    const {
      name,
      value,
    } = evento.target

    setFormulario(
      (formularioActual) => ({
        ...formularioActual,
        [name]: value,
      }),
    )

    setErroresFormulario(
      (erroresActuales) => ({
        ...erroresActuales,
        [name]: '',
      }),
    )

    setErrorGeneral('')
  }

  function seleccionarArchivo(
    archivo,
  ) {
    setFormulario(
      (formularioActual) => ({
        ...formularioActual,
        archivo,
      }),
    )

    setErrorGeneral('')
  }

  function seleccionarImagen(
    archivo,
  ) {
    setFormulario(
      (formularioActual) => ({
        ...formularioActual,
        archivoImagen: archivo,
      }),
    )

    setErrorGeneral('')
  }

  function establecerErrorArchivo(
    mensaje,
  ) {
    setErroresFormulario(
      (erroresActuales) => ({
        ...erroresActuales,
        archivo: mensaje,
      }),
    )
  }

  function establecerErrorImagen(
    mensaje,
  ) {
    setErroresFormulario(
      (erroresActuales) => ({
        ...erroresActuales,
        archivoImagen: mensaje,
      }),
    )
  }

  function quitarArchivo() {
    setFormulario(
      (formularioActual) => ({
        ...formularioActual,
        archivo: null,
      }),
    )

    establecerErrorArchivo('')
  }

  function quitarImagen() {
    setFormulario(
      (formularioActual) => ({
        ...formularioActual,
        archivoImagen: null,
      }),
    )

    establecerErrorImagen('')
  }

  /*
   * Limpia el formulario y cierra el modal.
   */
  function cancelarFormulario() {
    if (enviando) {
      return
    }

    setFormulario(
      crearFormularioInicial(),
    )

    setErroresFormulario(
      crearErroresIniciales(),
    )

    setErrorGeneral('')

    cerrarFormulario()
  }

  /*
   * Valida los campos aceptados por POST /aportaciones.
   *
   * El backend exige al menos un comprobante: PDF, imagen o ambos.
   */
  function validarFormulario() {
    const nuevosErrores =
      crearErroresIniciales()

    const numeroReferencia =
      prepararTexto(
        formulario
          .numeroReferencia,
      )

    const descripcion =
      prepararTexto(
        formulario.descripcion,
      )

    if (!numeroReferencia) {
      nuevosErrores
        .numeroReferencia =
        'Ingresa el número de referencia.'
    }

    if (!descripcion) {
      nuevosErrores.descripcion =
        'Escribe una descripción para la aportación.'
    }

    if (
      !formulario.archivo &&
      !formulario.archivoImagen
    ) {
      nuevosErrores.archivo =
        'Adjunta el comprobante en PDF o en imagen.'
    } else {
      if (formulario.archivo) {
        try {
          validarComprobantePdf(
            formulario.archivo,
          )
        } catch (error) {
          nuevosErrores.archivo =
            error instanceof Error
              ? error.message
              : 'Selecciona un comprobante PDF válido.'
        }
      }

      if (formulario.archivoImagen) {
        try {
          validarComprobante(
            formulario.archivoImagen,
            'imagen',
          )
        } catch (error) {
          nuevosErrores.archivoImagen =
            error instanceof Error
              ? error.message
              : 'Selecciona una imagen válida.'
        }
      }
    }

    setErroresFormulario(
      nuevosErrores,
    )

    return (
      !nuevosErrores
        .numeroReferencia &&
      !nuevosErrores.descripcion &&
      !nuevosErrores.archivo &&
      !nuevosErrores.archivoImagen
    )
  }

  /*
   * Envía exclusivamente:
   *
   * - num_referencia
   * - descripcion
   * - archivo_pdf (opcional)
   * - archivo_imagen (opcional)
   */
  async function enviarAportacion(
    evento,
  ) {
    evento.preventDefault()

    if (
      enviando ||
      !validarFormulario()
    ) {
      return
    }

    setEnviando(true)
    setErrorGeneral('')

    try {
      const nuevaAportacion =
        await registrarAportacionEstudiante({
          numeroReferencia:
            formulario
              .numeroReferencia,

          descripcion:
            formulario.descripcion,

          archivoPdf:
            formulario.archivo,

          archivoImagen:
            formulario.archivoImagen,
        })

      setAportaciones(
        (historialActual) => [
          nuevaAportacion,

          ...historialActual.filter(
            (aportacion) =>
              aportacion.id !==
              nuevaAportacion.id,
          ),
        ],
      )

      setFormulario(
        crearFormularioInicial(),
      )

      setErroresFormulario(
        crearErroresIniciales(),
      )

      cerrarFormulario()

      notificarExito({
        titulo:
          'Comprobante enviado',

        descripcion:
          'La aportación quedó pendiente de revisión por ASEBEP.',

        id:
          'aportacion-enviada',
      })
    } catch (error) {
      const mensaje =
        error instanceof Error
          ? error.message
          : 'No fue posible enviar el comprobante.'

      setErrorGeneral(mensaje)

      notificarError({
        titulo:
          'No se pudo enviar el comprobante',

        descripcion: mensaje,

        id:
          'error-aportacion-enviada',
      })
    } finally {
      setEnviando(false)
    }
  }

  function abrirDetalle(
    aportacionId,
  ) {
    navigate(
      `/aportaciones/${aportacionId}`,
    )
  }

  return (
    <div className="app-layout">
      {/* Navegación lateral de escritorio. */}
      <AppSidebar />

      <section className="app-content">
        {/* Barra superior del portal estudiantil. */}
        <header className="app-topbar">
          <div className="app-topbar__brand">
            <GraduationCap
              aria-hidden="true"
            />

            <strong>ASEBEP</strong>
          </div>

          <span className="app-topbar__section">
            Aportaciones
          </span>
        </header>

        <main className="student-contributions-main">
          {/* Presentación principal del módulo. */}
          <header className="student-contributions-heading">
            <div className="student-contributions-heading__copy">
              <p>
                Gestión de aportaciones
              </p>

              <h1>Aportaciones</h1>

              <span>
                Envía tu comprobante en
                formato PDF o imagen y consulta el
                estado de revisión de cada
                aportación.
              </span>
            </div>

            {/* Acción principal: abre el formulario en un modal. */}
            <button
              className="student-contributions-cta"
              type="button"
              onClick={abrirFormulario}
            >
              <Plus aria-hidden="true" />

              Enviar aportación
            </button>
          </header>

          {/* Resumen informativo del saldo pendiente. */}
          <section
            className={
              resumenDeuda.disponible &&
              resumenDeuda
                .mesesPendientes === 0
                ? 'student-contributions-debt student-contributions-debt--clear'
                : 'student-contributions-debt'
            }
            aria-labelledby="titulo-deuda-aportaciones"
          >
            <div className="student-contributions-debt__icon">
              {resumenDeuda.disponible &&
              resumenDeuda
                .mesesPendientes === 0 ? (
                <CircleCheck
                  aria-hidden="true"
                />
              ) : (
                <WalletCards
                  aria-hidden="true"
                />
              )}
            </div>

            <div className="student-contributions-debt__content">
              <h2 id="titulo-deuda-aportaciones">
                {resumenDeuda.disponible &&
                resumenDeuda
                  .mesesPendientes === 0
                  ? 'Tus aportaciones están al día'
                  : 'Aportaciones pendientes'}
              </h2>

              <p>
                {resumenDeuda.disponible
                  ? resumenDeuda
                      .mesesPendientes === 0
                    ? 'Actualmente no tienes meses pendientes de pago.'
                    : `Tu cuenta registra ${textoCantidadPendiente}.`
                  : 'No fue posible calcular el saldo pendiente con la información disponible.'}
              </p>
            </div>

            <div className="student-contributions-debt__values">
              <span>
                Saldo equivalente
              </span>

              <strong>
                {resumenDeuda.disponible
                  ? formatearMoneda(
                      resumenDeuda
                        .montoPendiente,
                    )
                  : 'No disponible'}
              </strong>

              {resumenDeuda.disponible && (
                <small>
                  {textoCantidadPendiente}
                  {' · '}
                  Cuota mensual de{' '}
                  {
                    formatearMoneda(
                      CUOTA_MENSUAL_APORTACION,
                    )
                  }
                </small>
              )}
            </div>
          </section>

          <section className="student-contributions-panel">
            {/* Filtros del historial. */}
            <div className="student-contributions-filters">
              <div className="student-contributions-field">
                <label htmlFor="filtro-anio-aportaciones">
                  Año
                </label>

                <div className="student-contributions-select">
                  <select
                    id="filtro-anio-aportaciones"
                    value={filtroAnio}
                    onChange={(evento) =>
                      setFiltroAnio(
                        evento
                          .target
                          .value,
                      )
                    }
                  >
                    <option value={FILTRO_TODOS}>
                      Todos
                    </option>

                    {aniosDisponibles.map(
                      (anio) => (
                        <option
                          key={anio}
                          value={anio}
                        >
                          {anio}
                        </option>
                      ),
                    )}
                  </select>

                  <ChevronDown
                    aria-hidden="true"
                  />
                </div>
              </div>

              <div className="student-contributions-field">
                <label htmlFor="filtro-estado-aportaciones">
                  Estado
                </label>

                <div className="student-contributions-select">
                  <select
                    id="filtro-estado-aportaciones"
                    value={
                      filtroEstado
                    }
                    onChange={(evento) =>
                      setFiltroEstado(
                        evento
                          .target
                          .value,
                      )
                    }
                  >
                    <option value={FILTRO_TODOS}>
                      Todos
                    </option>

                    <option
                      value={
                        ESTADOS_APORTACION
                          .PENDIENTE
                      }
                    >
                      Pendientes
                    </option>

                    <option
                      value={
                        ESTADOS_APORTACION
                          .APROBADO
                      }
                    >
                      Aprobadas
                    </option>

                    <option
                      value={
                        ESTADOS_APORTACION
                          .RECHAZADO
                      }
                    >
                      Rechazadas
                    </option>
                  </select>

                  <ChevronDown
                    aria-hidden="true"
                  />
                </div>
              </div>

              {/* Solo aparece cuando hay al menos un filtro activo. */}
              {hayFiltrosActivos && (
                <button
                  className="student-contributions-clear"
                  type="button"
                  onClick={limpiarFiltros}
                >
                  <RotateCcw
                    aria-hidden="true"
                  />

                  Limpiar filtros
                </button>
              )}
            </div>

            <section className="student-contributions-history">
                    <header className="student-contributions-history__heading">
                      <div>
                        <h2>
                          Historial de aportaciones
                        </h2>

                        <p>
                          Consulta los comprobantes
                          que has enviado a ASEBEP.
                        </p>
                      </div>

                      {!cargando &&
                        !errorCarga && (
                          <span className="student-contributions-history__count">
                            {
                              aportacionesFiltradas.length
                            }{' '}

                            {
                              aportacionesFiltradas.length ===
                              1
                                ? 'registro'
                                : 'registros'
                            }
                          </span>
                        )}
                    </header>

                    {cargando && (
                      <div
                        className="student-contributions-state"
                        role="status"
                        aria-live="polite"
                      >
                        <Clock3
                          aria-hidden="true"
                        />

                        <h3>
                          Cargando aportaciones
                        </h3>

                        <p>
                          Estamos consultando
                          tu historial de
                          comprobantes.
                        </p>
                      </div>
                    )}

                    {!cargando &&
                      errorCarga && (
                        <div
                          className="student-contributions-state student-contributions-state--error"
                          role="alert"
                        >
                          <CircleAlert
                            aria-hidden="true"
                          />

                          <h3>
                            No fue posible cargar
                            las aportaciones
                          </h3>

                          <p>
                            {errorCarga}
                          </p>

                          <button
                            type="button"
                            onClick={
                              reintentarCarga
                            }
                          >
                            <RotateCcw
                              aria-hidden="true"
                            />

                            Intentar nuevamente
                          </button>
                        </div>
                      )}

                    {!cargando &&
                      !errorCarga &&
                      aportacionesFiltradas.length ===
                        0 && (
                        <div className="student-contributions-state">
                          <WalletCards
                            aria-hidden="true"
                          />

                          <h3>
                            No encontramos
                            aportaciones
                          </h3>

                          <p>
                            {aportaciones.length >
                            0
                              ? 'No existen comprobantes que coincidan con los filtros seleccionados.'
                              : 'Todavía no has enviado comprobantes de aportaciones.'}
                          </p>
                        </div>
                      )}

                    {!cargando &&
                      !errorCarga &&
                      aportacionesFiltradas.length >
                        0 && (
                        <div className="student-contributions-list">
                          {aportacionesFiltradas.map(
                            (aportacion) => (
                              <TarjetaAportacion
                                key={
                                  aportacion.id
                                }
                                aportacion={
                                  aportacion
                                }
                                onVerDetalle={
                                  abrirDetalle
                                }
                              />
                            ),
                          )}
                        </div>
                      )}
                  </section>
          </section>

          {/* Modal con el formulario para enviar una aportación. */}
          <ModalAportacion
            abierto={formularioAbierto}
            enviando={enviando}
            onCerrar={cerrarFormulario}
          >
            <FormularioAportacion
              formulario={formulario}
              erroresFormulario={erroresFormulario}
              errorGeneral={errorGeneral}
              enviando={enviando}
              onCambioCampo={manejarCambioCampo}
              onSeleccionarArchivo={seleccionarArchivo}
              onSeleccionarImagen={seleccionarImagen}
              onErrorArchivo={establecerErrorArchivo}
              onErrorImagen={establecerErrorImagen}
              onQuitarArchivo={quitarArchivo}
              onQuitarImagen={quitarImagen}
              onCancelar={cancelarFormulario}
              onEnviar={enviarAportacion}
            />

            <InformacionAntesDeEnviar />
          </ModalAportacion>
        </main>

        <MobileNavigation />
      </section>
    </div>
  )
}

export default Contributions