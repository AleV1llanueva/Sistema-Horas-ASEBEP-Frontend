import {
  ArrowLeft,
  CalendarDays,
  Clock3,
  KeyRound,
  LoaderCircle,
  MapPin,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  Link,
  useNavigate,
  useSearchParams,
} from 'react-router'

import {
  notificarError,
  notificarExito,
} from '../services/notificationService.js'
import {
  obtenerAccesoActividad,
  unirseConLlave,
  unirseConToken,
} from '../services/estudianteActividadesService.js'

import '../styles/JoinActivity.css'

export function mensajeMotivo(motivo) {
  const mensajes = {
    carrera:
      'Esta actividad está limitada a estudiantes de otras carreras.',
    cupos: 'Ya no hay cupos disponibles en esta actividad.',
    finalizada: 'La actividad ya finalizó.',
    ya_inscrito: 'Ya estás inscrito en esta actividad.',
  }

  return mensajes[motivo] ?? ''
}

function formatearFecha(fecha) {
  if (
    typeof fecha !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(fecha)
  ) {
    return 'Fecha no disponible'
  }

  const [anio, mes, dia] = fecha.split('-').map(Number)

  return new Intl.DateTimeFormat('es-HN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(new Date(anio, mes - 1, dia))
}

function formatearHora(hora) {
  const coincidencia =
    /^([01]\d|2[0-3]):([0-5]\d)/.exec(
      String(hora ?? ''),
    )

  if (!coincidencia) {
    return 'Hora no disponible'
  }

  return new Intl.DateTimeFormat('es-HN', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(
    new Date(
      2000,
      0,
      1,
      Number(coincidencia[1]),
      Number(coincidencia[2]),
    ),
  )
}

function JoinActivity() {
  const [parametros] = useSearchParams()
  const navigate = useNavigate()

  const token = parametros.get('token') ?? ''

  const [acceso, setAcceso] = useState(null)
  const [cargando, setCargando] = useState(Boolean(token))
  const [error, setError] = useState('')
  const [llave, setLlave] = useState('')
  const [procesando, setProcesando] = useState(false)

  useEffect(() => {
    if (!token) {
      setCargando(false)
      return undefined
    }

    let montado = true

    setCargando(true)
    setError('')

    obtenerAccesoActividad(token)
      .then((resultado) => {
        if (montado) {
          setAcceso(resultado)
        }
      })
      .catch((errorAcceso) => {
        if (montado) {
          setError(
            errorAcceso instanceof Error
              ? errorAcceso.message
              : 'No fue posible abrir el enlace.',
          )
        }
      })
      .finally(() => {
        if (montado) {
          setCargando(false)
        }
      })

    return () => {
      montado = false
    }
  }, [token])

  async function unirseConEnlace() {
    if (!acceso?.id || procesando) {
      return
    }

    setProcesando(true)

    try {
      await unirseConToken(acceso.id, token)

      notificarExito({
        id: `unirse-${acceso.id}`,
        titulo: 'Inscripción realizada',
        descripcion: `Te inscribiste en “${acceso.titulo}”.`,
      })

      navigate('/actividades')
    } catch (errorUnion) {
      notificarError({
        id: `error-unirse-${acceso.id}`,
        titulo: 'No fue posible inscribirte',
        descripcion:
          errorUnion instanceof Error
            ? errorUnion.message
            : 'Intenta nuevamente.',
      })
    } finally {
      setProcesando(false)
    }
  }

  async function unirseConLlaveManual(evento) {
    evento.preventDefault()

    if (procesando) {
      return
    }

    setProcesando(true)

    try {
      await unirseConLlave(llave)

      notificarExito({
        id: 'unirse-con-llave',
        titulo: 'Inscripción realizada',
        descripcion: 'Te inscribiste correctamente.',
      })

      navigate('/actividades')
    } catch (errorUnion) {
      notificarError({
        id: 'error-unirse-con-llave',
        titulo: 'No fue posible inscribirte',
        descripcion:
          errorUnion instanceof Error
            ? errorUnion.message
            : 'Revisa la llave e intenta nuevamente.',
      })
    } finally {
      setProcesando(false)
    }
  }

  if (cargando) {
    return (
      <main className="join-activity-page">
        <p className="join-activity-state">
          <LoaderCircle aria-hidden="true" />
          Cargando actividad...
        </p>
      </main>
    )
  }

  if (!token) {
    return (
      <main className="join-activity-page">
        <Link className="join-activity-back" to="/actividades">
          <ArrowLeft aria-hidden="true" />
          Volver a actividades
        </Link>

        <section className="join-activity-card">
          <KeyRound aria-hidden="true" />

          <h1>Tengo una llave</h1>

          <p>
            Escribe la llave que te compartió el administrador para
            inscribirte en la actividad.
          </p>

          <form onSubmit={unirseConLlaveManual}>
            <input
              type="text"
              value={llave}
              autoComplete="off"
              placeholder="Llave de acceso"
              onChange={(evento) =>
                setLlave(evento.target.value)
              }
            />

            <button type="submit" disabled={procesando}>
              {procesando
                ? 'Inscribiendo...'
                : 'Inscribirme'}
            </button>
          </form>
        </section>
      </main>
    )
  }

  if (error || !acceso) {
    return (
      <main className="join-activity-page">
        <Link className="join-activity-back" to="/actividades">
          <ArrowLeft aria-hidden="true" />
          Volver a actividades
        </Link>

        <section className="join-activity-card join-activity-card--error">
          <h1>Enlace no disponible</h1>
          <p>{error || 'No encontramos la actividad.'}</p>
        </section>
      </main>
    )
  }

  return (
    <main className="join-activity-page">
      <Link className="join-activity-back" to="/actividades">
        <ArrowLeft aria-hidden="true" />
        Volver a actividades
      </Link>

      <section className="join-activity-card">
        <p className="join-activity-eyebrow">
          Actividad privada
        </p>

        <h1>{acceso.titulo}</h1>

        <p className="join-activity-description">
          {acceso.descripcion ||
            'Esta actividad no tiene una descripción.'}
        </p>

        <dl className="join-activity-facts">
          <div>
            <CalendarDays aria-hidden="true" />
            <dt>Fecha</dt>
            <dd>{formatearFecha(acceso.fecha)}</dd>
          </div>

          <div>
            <Clock3 aria-hidden="true" />
            <dt>Horario</dt>
            <dd>
              {formatearHora(acceso.horaInicio)} –{' '}
              {formatearHora(acceso.horaFinalizacion)}
            </dd>
          </div>

          <div>
            <MapPin aria-hidden="true" />
            <dt>Lugar</dt>
            <dd>{acceso.lugar || 'Lugar no disponible'}</dd>
          </div>
        </dl>

        {!acceso.puedeUnirse && (
          <p className="join-activity-reason">
            {mensajeMotivo(acceso.motivo)}
          </p>
        )}

        <button
          className="join-activity-confirm"
          type="button"
          disabled={!acceso.puedeUnirse || procesando}
          onClick={unirseConEnlace}
        >
          {procesando ? (
            <LoaderCircle aria-hidden="true" />
          ) : null}

          {acceso.motivo === 'ya_inscrito'
            ? 'Ya estás inscrito'
            : procesando
              ? 'Inscribiendo...'
              : 'Unirme a la actividad'}
        </button>
      </section>
    </main>
  )
}

export default JoinActivity
