import * as AlertDialog from '@radix-ui/react-alert-dialog'
import {
  ArrowLeft,
  CalendarDays,
  Check,
  CheckCircle2,
  CircleX,
  Clock3,
  Download,
  ExternalLink,
  FileText,
  Hash,
  Layers3,
  LoaderCircle,
  UserRound,
  X,
} from 'lucide-react'

import {
  useEffect,
  useState,
} from 'react'

import {
  Link,
  useParams,
} from 'react-router'

import {
  notificarError,
  notificarExito,
} from '../../../services/notificationService.js'

import {
  AportacionAdminError,
  ESTADOS_APORTACION,
  descargarComprobanteAportacion,
  obtenerAportacion,
  revisarAportacion,
} from '../services/adminAportacionesService.js'

import {
  agruparMesesPorAnio,
  alternarSeleccionMeses,
  describirSeleccionMeses,
  ESTADOS_MES,
  nombreMes,
} from '../services/mesesAportacion.js'

import '../styles/AdminPrincipalContributionsDetail.css'

const ACCIONES_REVISION =
  Object.freeze({
    APROBAR: 'aprobar',
    RECHAZAR: 'rechazar',
  })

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
 * Obtiene el nombre relacionado con
 * la cuenta de la aportación.
 */
function obtenerNombreEstudiante(
  registro,
) {
  return (
    prepararTexto(
      registro?.estudiante
        ?.nombre_completo,
    ) ||
    'Estudiante sin nombre'
  )
}

/*
 * Obtiene las dos primeras iniciales
 * utilizadas dentro del avatar.
 */
function obtenerIniciales(nombre) {
  const palabras =
    prepararTexto(nombre)
      .split(/\s+/)
      .filter(Boolean)

  if (palabras.length === 0) {
    return 'ES'
  }

  return palabras
    .slice(0, 2)
    .map(
      (palabra) =>
        palabra
          .charAt(0)
          .toUpperCase(),
    )
    .join('')
}

/*
 * Presenta fecha_subida sin provocar
 * cambios por zona horaria.
 */
function formatearFecha(fecha) {
  const fechaCalendario =
    prepararTexto(fecha)
      .split(/[T\s]/)[0]

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(
      fechaCalendario,
    )
  ) {
    return 'Fecha no disponible'
  }

  const [
    anio,
    mes,
    dia,
  ] = fechaCalendario.split('-')

  return `${dia}/${mes}/${anio}`
}

/*
 * Extrae únicamente el nombre del archivo.
 *
 * La ruta completa es interna del servidor
 * y no debe mostrarse como enlace.
 */
function obtenerNombreArchivo(rutaPdf) {
  const ruta =
    prepararTexto(rutaPdf)

  if (!ruta) {
    return 'Archivo no disponible'
  }

  const partes =
    ruta.split(/[\\/]/)

  return (
    partes.at(-1) ||
    'Archivo no disponible'
  )
}

/*
 * Devuelve el texto, icono y clase visual
 * correspondientes al estado del backend.
 */
function obtenerPresentacionEstado(
  estado,
) {
  if (
    estado ===
    ESTADOS_APORTACION.APROBADO
  ) {
    return {
      texto: 'Aprobada',
      clase: 'aprobada',
      Icono: CheckCircle2,
    }
  }

  if (
    estado ===
    ESTADOS_APORTACION.RECHAZADO
  ) {
    return {
      texto: 'Rechazada',
      clase: 'rechazada',
      Icono: CircleX,
    }
  }

  return {
    texto: 'Pendiente',
    clase: 'pendiente',
    Icono: Clock3,
  }
}

function AdminPrincipalContributionDetail() {
  const { aportacionId } = useParams()

  const [
    registro,
    setRegistro,
  ] = useState(null)

  const [
    cargando,
    setCargando,
  ] = useState(true)

  const [
    mensajeError,
    setMensajeError,
  ] = useState('')

  const [
    numeroRecarga,
    setNumeroRecarga,
  ] = useState(0)

  const [
    dialogoAbierto,
    setDialogoAbierto,
  ] = useState(false)

  /*
   * Conservamos la acción elegida durante
   * la animación de cierre del diálogo.
   */
  const [
    accionPendiente,
    setAccionPendiente,
  ] = useState(null)

  const [
    mesesSeleccionados,
    setMesesSeleccionados,
  ] = useState([])

  const [
    justificacion,
    setJustificacion,
  ] = useState('')

  const [
    procesandoRevision,
    setProcesandoRevision,
  ] = useState(false)

  const [
    descargandoComprobante,
    setDescargandoComprobante,
  ] = useState(false)

  /*
   * Vista previa del comprobante: el blob descargado y su URL de
   * objeto. La URL se revoca al salir o al cambiar de aportación.
   */
  const [
    vistaPrevia,
    setVistaPrevia,
  ] = useState(null)

  const [
    cargandoVistaPrevia,
    setCargandoVistaPrevia,
  ] = useState(false)

  const [
    errorVistaPrevia,
    setErrorVistaPrevia,
  ] = useState('')

  /*
   * Carga la aportación seleccionada.
   *
   * El servicio utiliza el listado porque el backend
   * todavía no dispone de un GET individual.
   */
  useEffect(
    () => {
      let componenteMontado = true

      async function cargarDetalle() {
        setCargando(true)
        setMensajeError('')

        try {
          const registroObtenido =
            await obtenerAportacion(
              aportacionId,
            )

          if (!componenteMontado) {
            return
          }

          if (!registroObtenido) {
            setRegistro(null)

            setMensajeError(
              'No encontramos la aportación solicitada.',
            )

            return
          }

          setRegistro(
            registroObtenido,
          )
        } catch (error) {
          if (!componenteMontado) {
            return
          }

          setRegistro(null)

          setMensajeError(
            error instanceof
            AportacionAdminError
              ? error.message
              : 'No fue posible cargar el detalle de la aportación.',
          )
        } finally {
          if (componenteMontado) {
            setCargando(false)
          }
        }
      }

      cargarDetalle()

      return () => {
        componenteMontado = false
      }
    },
    [
      aportacionId,
      numeroRecarga,
    ],
  )

  function reintentarCarga() {
    setNumeroRecarga(
      (valorActual) =>
        valorActual + 1,
    )
  }

  /*
   * Selección lineal de meses en el diálogo de aprobación:
   * clic en un pendiente selecciona desde el primer pendiente hasta él;
   * clic en el primero pendiente reduce la selección a ese mes.
   */
  function alternarMes(clave) {
    if (procesandoRevision) {
      return
    }

    setMesesSeleccionados((actual) =>
      alternarSeleccionMeses({
        meses: mesesCobrables,
        primeroPendiente,
        seleccion: actual,
        claveClic: clave,
      }),
    )
  }

  /*
   * Abre la confirmación correspondiente.
   *
   * Las acciones solamente están disponibles
   * mientras el estado sea Pendiente.
   */
  function abrirConfirmacion(accion) {
    if (
      !registro ||
      procesandoRevision ||
      registro.aportacion.estado !==
        ESTADOS_APORTACION.PENDIENTE
    ) {
      return
    }

    setAccionPendiente(accion)
    setMesesSeleccionados([])
    setJustificacion('')
    setDialogoAbierto(true)
  }

  /*
   * Impide cerrar el diálogo mientras
   * se está enviando una decisión.
   */
  function manejarCambioDialogo(
    abierto,
  ) {
    if (
      procesandoRevision &&
      !abierto
    ) {
      return
    }

    setDialogoAbierto(abierto)
  }

  const esAprobacion =
    accionPendiente ===
    ACCIONES_REVISION.APROBAR

  const mesesCobrables =
    registro?.aportacion?.meses ?? []

  const primeroPendiente =
    registro?.aportacion?.primero_pendiente ??
    null

  const cantidadMeses =
    mesesSeleccionados.length

  const mesesValidos =
    esAprobacion
      ? cantidadMeses > 0
      : true

  const justificacionPreparada =
    justificacion.trim()

  const justificacionValida =
    justificacionPreparada.length > 0 &&
    justificacionPreparada.length <= 500

  const confirmacionDeshabilitada =
    procesandoRevision ||
    !justificacionValida ||
    (
      esAprobacion &&
      !mesesValidos
    )

  /*
   * Vista previa del comprobante.
   *
   * Se descarga una sola vez el comprobante de la aportación abierta y se
   * muestra incrustado según su tipo MIME: imagen o PDF. La URL del blob
   * se libera al desmontar o al cambiar de aportación.
   */
  useEffect(() => {
    if (!registro?.aportacion?.id) {
      setVistaPrevia(null)
      return undefined
    }

    let componenteMontado = true
    let urlCreada = null

    async function cargarVistaPrevia() {
      setCargandoVistaPrevia(true)
      setErrorVistaPrevia('')

      try {
        const { archivo, nombre } =
          await descargarComprobanteAportacion(
            registro.aportacion.id,
          )

        if (!componenteMontado) {
          return
        }

        urlCreada = URL.createObjectURL(
          archivo,
        )

        const tipoMime =
          archivo.type || ''

        setVistaPrevia({
          url: urlCreada,
          nombre,
          tipoMime,
          esImagen:
            tipoMime.startsWith('image/'),
          esPdf:
            tipoMime === 'application/pdf' ||
            (!tipoMime.startsWith('image/') &&
              nombre.toLowerCase().endsWith('.pdf')),
        })
      } catch (errorVista) {
        if (!componenteMontado) {
          return
        }

        setVistaPrevia(null)
        setErrorVistaPrevia(
          errorVista instanceof Error
            ? errorVista.message
            : 'No fue posible cargar la vista previa.',
        )
      } finally {
        if (componenteMontado) {
          setCargandoVistaPrevia(false)
        }
      }
    }

    cargarVistaPrevia()

    return () => {
      componenteMontado = false

      if (urlCreada) {
        URL.revokeObjectURL(urlCreada)
      }
    }
  }, [registro?.aportacion?.id])

  /*
   * Descarga el PDF del comprobante y lo guarda con el
   * nombre que sugiere el servidor.
   */
  async function descargarComprobante() {
    if (
      descargandoComprobante ||
      !aportacion?.id
    ) {
      return
    }

    setDescargandoComprobante(true)

    try {
      const { archivo, nombre } =
        await descargarComprobanteAportacion(
          aportacion.id,
        )

      const url = URL.createObjectURL(archivo)
      const enlace =
        document.createElement('a')

      enlace.href = url
      enlace.download = nombre
      document.body.appendChild(enlace)
      enlace.click()
      enlace.remove()

      /*
       * Se libera después del clic para que el navegador
       * ya tenga el contenido del archivo.
       */
      setTimeout(() => {
        URL.revokeObjectURL(url)
      }, 0)
    } catch (errorDescarga) {
      notificarError({
        id: 'error-descargar-comprobante',
        titulo:
          'No fue posible descargar el comprobante',
        descripcion:
          errorDescarga instanceof Error
            ? errorDescarga.message
            : 'Ocurrió un error inesperado.',
      })
    } finally {
      setDescargandoComprobante(false)
    }
  }

  /*
   * Envía el cuerpo exacto aceptado
   * por RevisionAportacionInput.
   */
  async function confirmarRevision(
    evento,
  ) {
    /*
     * Radix cerraría el diálogo inmediatamente.
     * Lo mantenemos abierto hasta recibir una respuesta.
     */
    evento.preventDefault()

    if (
      !registro ||
      confirmacionDeshabilitada
    ) {
      return
    }

    const estado =
      esAprobacion
        ? ESTADOS_APORTACION.APROBADO
        : ESTADOS_APORTACION.RECHAZADO

    const revision = {
      estado,

      meses_aprobados:
        esAprobacion
          ? cantidadMeses
          : 0,

      comentario:
        justificacionPreparada,
    }

    setProcesandoRevision(true)

    try {
      const resultado =
        await revisarAportacion(
          registro.aportacion.id,
          revision,
        )

      notificarExito({
        id:
          'revision-aportacion-exitosa',

        titulo:
          esAprobacion
            ? 'Aportación aprobada'
            : 'Aportación rechazada',

        descripcion:
          resultado.mensaje,
      })

      setDialogoAbierto(false)

      /*
       * Consultamos nuevamente el servicio para que
       * la pantalla refleje el estado almacenado.
       */
      setNumeroRecarga(
        (valorActual) =>
          valorActual + 1,
      )
    } catch (error) {
      notificarError({
        id:
          'error-revision-aportacion',

        titulo:
          'No se pudo guardar la decisión',

        descripcion:
          error instanceof
          AportacionAdminError
            ? error.message
            : 'Ocurrió un error al revisar la aportación.',
      })
    } finally {
      setProcesandoRevision(false)
    }
  }

  // Estado de carga inicial
  if (cargando) {
    return (
      <section className="admin-contribution-detail-page">
        <div className="admin-contribution-detail-state">
          <LoaderCircle
            className="admin-contribution-detail-state__loader"
            aria-hidden="true"
          />

          <h1>
            Cargando aportación
          </h1>

          <p>
            Estamos consultando la
            información seleccionada.
          </p>
        </div>
      </section>
    )
  }

  // Error o aportación inexistente.
  if (
    mensajeError ||
    !registro
  ) {
    return (
      <section className="admin-contribution-detail-page">
        <div className="admin-contribution-detail-state admin-contribution-detail-state--error">
          <CircleX aria-hidden="true" />

          <h1>
            No pudimos abrir la aportación
          </h1>

          <p>
            {mensajeError ||
              'La aportación solicitada no está disponible.'}
          </p>

          <div className="admin-contribution-detail-state__actions">
            <button
              type="button"
              onClick={reintentarCarga}
            >
              Reintentar
            </button>

            <Link to="/admin-principal/aportaciones">
              Volver al listado
            </Link>
          </div>
        </div>
      </section>
    )
  }

  const { aportacion } = registro

  const nombreEstudiante =
    obtenerNombreEstudiante(
      registro,
    )

  const estado =
    obtenerPresentacionEstado(
      aportacion.estado,
    )

  const IconoEstado =
    estado.Icono

  const aportacionPendiente =
    aportacion.estado ===
    ESTADOS_APORTACION.PENDIENTE

  const aportacionAprobada =
    aportacion.estado ===
    ESTADOS_APORTACION.APROBADO

  /*
   * Cuando el estudiante adjuntó una imagen, se descarga
   * como comprobante principal y el botón lo indica.
   */
  const tieneImagen =
    Boolean(
      prepararTexto(
        aportacion.ruta_imagen,
      ),
    )

  return (
    <section className="admin-contribution-detail-page">
      {/* Regreso al listado administrativo. */}
      <Link
        className="admin-contribution-detail-back"
        to="/admin-principal/aportaciones"
      >
        <ArrowLeft aria-hidden="true" />

        Volver a aportaciones
      </Link>

      {/* Encabezado de la página. */}
      <header className="admin-contribution-detail-heading">
        <div>
          <p className="admin-contribution-detail-heading__eyebrow">
            Gestión de aportaciones
          </p>

          <h1>
            Detalle de aportación
          </h1>

          <p>
            Revisa la información enviada
            por el estudiante antes de tomar
            una decisión.
          </p>
        </div>
      </header>

      {/* Información general y comprobante. */}
      <div className="admin-contribution-detail-overview">
        <article className="admin-contribution-detail-card">
          <header className="admin-contribution-detail-card__header">
            <div>
              <p>
                Información recibida
              </p>

              <h2>
                {
                  aportacion
                    .num_referencia
                }
              </h2>
            </div>

            <span
              className={
                `admin-contribution-status admin-contribution-status--${estado.clase}`
              }
            >
              <IconoEstado
                aria-hidden="true"
              />

              {estado.texto}
            </span>
          </header>

          {/* Identidad obtenida mediante num_cuenta. */}
          <div className="admin-contribution-detail-student">
            <span
              className="admin-contribution-detail-student__avatar"
              aria-hidden="true"
            >
              {obtenerIniciales(
                nombreEstudiante,
              )}
            </span>

            <div>
              <strong>
                {nombreEstudiante}
              </strong>

              <small>
                N.º{' '}
                {
                  aportacion
                    .num_cuenta
                }
              </small>
            </div>
          </div>

          {/* Descripción proporcionada por el estudiante. */}
          <section className="admin-contribution-detail-description">
            <h3>Descripción</h3>

            <p>
              {
                aportacion.descripcion ||
                'El estudiante no agregó una descripción.'
              }
            </p>
          </section>

          {/* Campos disponibles en AportacionResponse. */}
          <dl className="admin-contribution-detail-facts">
            <div className="admin-contribution-detail-fact">
              <span
                className="admin-contribution-detail-fact__icon"
                aria-hidden="true"
              >
                <UserRound />
              </span>

              <div>
                <dt>Número de cuenta</dt>

                <dd>
                  {
                    aportacion
                      .num_cuenta
                  }
                </dd>
              </div>
            </div>

            <div className="admin-contribution-detail-fact">
              <span
                className="admin-contribution-detail-fact__icon"
                aria-hidden="true"
              >
                <Hash />
              </span>

              <div>
                <dt>
                  Número de referencia
                </dt>

                <dd>
                  {
                    aportacion
                      .num_referencia
                  }
                </dd>
              </div>
            </div>

            <div className="admin-contribution-detail-fact">
              <span
                className="admin-contribution-detail-fact__icon"
                aria-hidden="true"
              >
                <CalendarDays />
              </span>

              <div>
                <dt>Fecha de envío</dt>

                <dd>
                  {formatearFecha(
                    aportacion
                      .fecha_subida,
                  )}
                </dd>
              </div>
            </div>

            <div className="admin-contribution-detail-fact">
              <span
                className="admin-contribution-detail-fact__icon"
                aria-hidden="true"
              >
                <Clock3 />
              </span>

              <div>
                <dt>Estado actual</dt>

                <dd>{estado.texto}</dd>
              </div>
            </div>

            {aportacionAprobada &&
              aportacion
                .meses_aprobados > 0 && (
                <div className="admin-contribution-detail-fact">
                  <span
                    className="admin-contribution-detail-fact__icon"
                    aria-hidden="true"
                  >
                    <Layers3 />
                  </span>

                  <div>
                    <dt>
                      Meses aprobados
                    </dt>

                    <dd>
                      {
                        aportacion
                          .meses_aprobados
                      }
                    </dd>
                  </div>
                </div>
              )}
          </dl>

          {/* Estado de los meses cobrables del becario. */}
          {mesesCobrables.length > 0 && (
            <section className="admin-contribution-detail-description">
              <h3>
                Estado de los meses
              </h3>

              <div className="admin-contribution-detail-months">
                {agruparMesesPorAnio(
                  mesesCobrables,
                ).map((grupo) => (
                  <div
                    key={grupo.anio}
                    className="admin-contribution-detail-months__group"
                  >
                    <p className="admin-contribution-detail-months__year">
                      {grupo.anio}
                    </p>

                    <ul className="admin-contribution-detail-months__list">
                      {grupo.meses.map((mes) => (
                        <li
                          key={mes.clave}
                          className={
                            `admin-contribution-detail-month admin-contribution-detail-month--${mes.estado}`
                          }
                          title={
                            mes.estado === ESTADOS_MES.PAGADO
                              ? 'Mes pagado'
                              : mes.estado === ESTADOS_MES.NO_INICIADO
                                ? 'Mes por adelantado'
                                : 'Mes pendiente'
                          }
                        >
                          {mes.estado ===
                            ESTADOS_MES.PAGADO && (
                            <Check
                              className="admin-contribution-detail-month__icon"
                              aria-label="Pagado"
                            />
                          )}

                          <span>
                            {nombreMes(mes.mes)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/*
            Justificación registrada por el administrador
            al aprobar o rechazar la aportación.
          */}
          {aportacion.comentario && (
            <section className="admin-contribution-detail-description admin-contribution-detail-justification">
              <h3>
                Justificación de la
                decisión
              </h3>

              <p>
                {aportacion.comentario}
              </p>
            </section>
          )}
        </article>

        {/* Vista previa y descarga del comprobante. */}
        <aside className="admin-contribution-detail-card admin-contribution-detail-file">
          <header>
            <FileText aria-hidden="true" />

            <div>
              <p>Comprobante</p>

              <h2>
                {tieneImagen
                  ? 'Imagen adjunta'
                  : 'Archivo PDF'}
              </h2>
            </div>
          </header>

          <div className="admin-contribution-detail-file__preview">
            {cargandoVistaPrevia && (
              <div className="admin-contribution-detail-file__unavailable">
                <LoaderCircle
                  className="admin-contribution-detail-file__loader"
                  aria-hidden="true"
                />

                <p>
                  Cargando vista previa...
                </p>
              </div>
            )}

            {!cargandoVistaPrevia &&
              vistaPrevia?.esImagen && (
                <img
                  className="admin-contribution-detail-file__image"
                  src={vistaPrevia.url}
                  alt={`Comprobante ${vistaPrevia.nombre}`}
                />
              )}

            {!cargandoVistaPrevia &&
              vistaPrevia?.esPdf && (
                <iframe
                  className="admin-contribution-detail-file__pdf"
                  src={vistaPrevia.url}
                  title={`Comprobante ${vistaPrevia.nombre}`}
                />
              )}

            {!cargandoVistaPrevia &&
              !vistaPrevia && (
                <div className="admin-contribution-detail-file__unavailable">
                  <FileText aria-hidden="true" />

                  <h3>
                    {errorVistaPrevia
                      ? 'No se pudo mostrar la vista previa'
                      : 'Descarga el comprobante'}
                  </h3>

                  <p>
                    {errorVistaPrevia ||
                      (tieneImagen
                        ? 'La imagen del comprobante está disponible para revisión y descarga.'
                        : 'El archivo PDF está disponible para revisión y descarga.')}
                  </p>
                </div>
              )}
          </div>

          <div className="admin-contribution-detail-file__actions">
            <button
              className="admin-contribution-detail-button admin-contribution-detail-button--download"
              type="button"
              disabled={descargandoComprobante}
              onClick={descargarComprobante}
            >
              {descargandoComprobante ? (
                <LoaderCircle
                  className="admin-contribution-detail-file__loader"
                  aria-hidden="true"
                />
              ) : (
                <Download aria-hidden="true" />
              )}

              {descargandoComprobante
                ? 'Descargando...'
                : tieneImagen
                  ? 'Descargar imagen'
                  : 'Descargar PDF'}
            </button>

            {vistaPrevia && (
              <a
                className="admin-contribution-detail-button admin-contribution-detail-button--open"
                href={vistaPrevia.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink aria-hidden="true" />

                Abrir en pestaña nueva
              </a>
            )}
          </div>

          <div className="admin-contribution-detail-file__name">
            <span>
              Nombre registrado
            </span>

            <strong>
              {obtenerNombreArchivo(
                aportacion.ruta_imagen ||
                  aportacion.ruta_pdf,
              )}
            </strong>
          </div>
        </aside>
      </div>

      {/* Decisión administrativa. */}
      <section className="admin-contribution-detail-decision">
        <div className="admin-contribution-detail-decision__copy">
          <p>Revisión administrativa</p>

          <h2>
            {aportacionPendiente
              ? 'Selecciona una decisión'
              : 'Esta aportación ya fue revisada'}
          </h2>

          <span>
            {aportacionPendiente
              ? 'La aprobación o el rechazo serán definitivos.'
              : `El comprobante fue marcado como ${estado.texto.toLowerCase()}.`}
          </span>
        </div>

        {aportacionPendiente ? (
          <div className="admin-contribution-detail-decision__actions">
            <button
              className="admin-contribution-detail-button admin-contribution-detail-button--approve"
              type="button"
              disabled={
                procesandoRevision
              }
              onClick={() =>
                abrirConfirmacion(
                  ACCIONES_REVISION.APROBAR,
                )
              }
            >
              <CheckCircle2
                aria-hidden="true"
              />

              Aprobar
            </button>

            <button
              className="admin-contribution-detail-button admin-contribution-detail-button--reject"
              type="button"
              disabled={
                procesandoRevision
              }
              onClick={() =>
                abrirConfirmacion(
                  ACCIONES_REVISION.RECHAZAR,
                )
              }
            >
              <CircleX
                aria-hidden="true"
              />

              Rechazar
            </button>
          </div>
        ) : (
          <span
            className={
              `admin-contribution-status admin-contribution-status--${estado.clase}`
            }
          >
            <IconoEstado
              aria-hidden="true"
            />

            Decisión final
          </span>
        )}
      </section>

      {/* Confirmación de aprobación o rechazo. */}
      <AlertDialog.Root
        open={dialogoAbierto}
        onOpenChange={
          manejarCambioDialogo
        }
      >
        <AlertDialog.Portal>
          <AlertDialog.Overlay className="admin-contribution-review-overlay" />

          <AlertDialog.Content className="admin-contribution-review-dialog">
            {/* Permite cerrar la modal desde la esquina superior derecha. */}
            <AlertDialog.Cancel asChild>
                <button className="admin-contribution-review-dialog__close"
                        type="button"
                        disabled={procesandoRevision}
                        aria-label="Cerrar confirmación"
                >
                    <X aria-hidden="true" />
                </button>
            </AlertDialog.Cancel>
            
            <div
              className={
                esAprobacion
                  ? 'admin-contribution-review-dialog__icon admin-contribution-review-dialog__icon--approve'
                  : 'admin-contribution-review-dialog__icon admin-contribution-review-dialog__icon--reject'
              }
            >
              {esAprobacion ? (
                <CheckCircle2
                  aria-hidden="true"
                />
              ) : (
                <CircleX
                  aria-hidden="true"
                />
              )}
            </div>

            <AlertDialog.Title className="admin-contribution-review-dialog__title">
              {esAprobacion
                ? 'Aprobar aportación'
                : 'Rechazar aportación'}
            </AlertDialog.Title>

            <AlertDialog.Description className="admin-contribution-review-dialog__description">
              {esAprobacion
                ? 'Indica cuántos meses cubre el comprobante y la justificación de la aprobación. Después de aprobarlo, la decisión será definitiva.'
                : 'Indica la justificación del rechazo. El comprobante será marcado como rechazado y esta decisión será definitiva.'}
            </AlertDialog.Description>

            {esAprobacion && (
              <div className="admin-contribution-review-dialog__field">
                <span>
                  Meses que serán aprobados
                </span>

                {mesesCobrables.length === 0 ? (
                  <small>
                    El becario no tiene un periodo de beca válido; no se
                    pueden seleccionar meses.
                  </small>
                ) : (
                  <>
                    <div className="admin-contribution-review-dialog__months">
                      {agruparMesesPorAnio(
                        mesesCobrables,
                      ).map((grupo) => (
                        <div
                          key={grupo.anio}
                          className="admin-contribution-review-dialog__month-group"
                        >
                          <p className="admin-contribution-review-dialog__year">
                            {grupo.anio}
                          </p>

                          <div className="admin-contribution-review-dialog__month-list">
                            {grupo.meses.map((mes) => {
                              const pagado =
                                mes.estado ===
                                ESTADOS_MES.PAGADO

                              const seleccionado =
                                mesesSeleccionados.includes(
                                  mes.clave,
                                )

                              /*
                               * Se pueden seleccionar los meses pendientes y
                               * los que aún no inician (pago por adelantado).
                               */
                              const seleccionable =
                                !pagado &&
                                primeroPendiente !==
                                  null &&
                                mes.clave >=
                                  primeroPendiente

                              return (
                                <button
                                  key={mes.clave}
                                  type="button"
                                  className={
                                    `admin-contribution-review-dialog__month admin-contribution-review-dialog__month--${mes.estado}` +
                                    (seleccionado
                                      ? ' admin-contribution-review-dialog__month--selected'
                                      : '')
                                  }
                                  disabled={
                                    pagado ||
                                    !seleccionable ||
                                    procesandoRevision
                                  }
                                  aria-pressed={
                                    seleccionado
                                  }
                                  title={
                                    pagado
                                      ? 'Mes ya pagado'
                                      : mes.estado ===
                                          ESTADOS_MES.NO_INICIADO
                                        ? 'Mes por adelantado'
                                        : 'Seleccionar'
                                  }
                                  onClick={() =>
                                    alternarMes(
                                      mes.clave,
                                    )
                                  }
                                >
                                  {pagado && (
                                    <Check
                                      className="admin-contribution-review-dialog__month-icon"
                                      aria-label="Pagado"
                                    />
                                  )}

                                  {nombreMes(
                                    mes.mes,
                                  )}
                                </button>
                              )
                            })}
                          </div>
                        </div>
                      ))}
                    </div>

                    <p
                      className="admin-contribution-review-dialog__summary"
                      aria-live="polite"
                    >
                      {mesesSeleccionados.length >
                      0
                        ? describirSeleccionMeses(
                          {
                            meses:
                              mesesCobrables,
                            seleccion:
                              mesesSeleccionados,
                          },
                        )
                        : 'Selecciona hasta qué mes se aprueba el comprobante. Los meses con ✓ ya están pagados; los meses futuros se pagan por adelantado.'}
                    </p>
                  </>
                )}
              </div>
            )}

            <label className="admin-contribution-review-dialog__field">
              <span>
                Justificación de la decisión
              </span>

              <textarea
                rows="4"
                maxLength="500"
                value={justificacion}
                disabled={
                  procesandoRevision
                }
                aria-invalid={
                  justificacion.length >
                    0 &&
                  !justificacionValida
                }
                placeholder={
                  esAprobacion
                    ? 'Explica por qué se aprueba este comprobante.'
                    : 'Explica por qué se rechaza este comprobante.'
                }
                onChange={(evento) =>
                  setJustificacion(
                    evento.target.value,
                  )
                }
              />

              <small>
                {justificacionPreparada
                  .length}
                /500 caracteres. Este texto
                es obligatorio.
              </small>
            </label>

            <div className="admin-contribution-review-dialog__actions">
              <AlertDialog.Cancel asChild>
                <button
                  className="admin-contribution-review-dialog__cancel"
                  type="button"
                  disabled={
                    procesandoRevision
                  }
                >
                  Cancelar
                </button>
              </AlertDialog.Cancel>

              <AlertDialog.Action asChild>
                <button
                  className={
                    esAprobacion
                      ? 'admin-contribution-review-dialog__confirm admin-contribution-review-dialog__confirm--approve'
                      : 'admin-contribution-review-dialog__confirm admin-contribution-review-dialog__confirm--reject'
                  }
                  type="button"
                  disabled={
                    confirmacionDeshabilitada
                  }
                  onClick={
                    confirmarRevision
                  }
                >
                  {procesandoRevision && (
                    <LoaderCircle
                      className="admin-contribution-review-dialog__loader"
                      aria-hidden="true"
                    />
                  )}

                  {procesandoRevision
                    ? 'Guardando...'
                    : esAprobacion
                      ? 'Confirmar aprobación'
                      : 'Confirmar rechazo'}
                </button>
              </AlertDialog.Action>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </section>
  )
}

export default AdminPrincipalContributionDetail