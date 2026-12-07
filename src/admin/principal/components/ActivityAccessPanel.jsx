import { Copy, Download, KeyRound } from 'lucide-react'
import { useState } from 'react'

import {
  notificarError,
  notificarExito,
} from '../../../services/notificationService.js'
import {
  obtenerQrAccesoActividad,
} from '../services/adminActividadesService.js'

import '../styles/ActivityAccessPanel.css'

export function construirEnlaceAcceso(token) {
  const origen =
    typeof window !== 'undefined'
      ? window.location.origin
      : ''

  return `${origen}/actividades/unirse?token=${encodeURIComponent(
    token,
  )}`
}

function ActivityAccessPanel({ actividad }) {
  const [descargando, setDescargando] = useState(false)

  if (!actividad?.esPrivada) {
    return null
  }

  const token = actividad.tokenAcceso
  const enlace = token
    ? construirEnlaceAcceso(token)
    : ''

  async function copiarEnlace() {
    if (!enlace) {
      return
    }

    try {
      await navigator.clipboard.writeText(enlace)

      notificarExito({
        id: `enlace-acceso-${actividad.id}`,
        titulo: 'Enlace copiado',
        descripcion:
          'Compártelo con los estudiantes que deben unirse.',
      })
    } catch {
      notificarError({
        id: `error-enlace-acceso-${actividad.id}`,
        titulo: 'No fue posible copiar',
        descripcion:
          'Selecciona el enlace y cópialo manualmente.',
      })
    }
  }

  async function descargarQr() {
    if (descargando) {
      return
    }

    setDescargando(true)

    try {
      const blob = await obtenerQrAccesoActividad(actividad.id)
      const url = URL.createObjectURL(blob)
      const enlaceDescarga = document.createElement('a')

      enlaceDescarga.href = url
      enlaceDescarga.download = `qr_acceso_${actividad.id}.png`
      document.body.appendChild(enlaceDescarga)
      enlaceDescarga.click()
      enlaceDescarga.remove()
      URL.revokeObjectURL(url)
    } catch (error) {
      notificarError({
        id: `error-qr-acceso-${actividad.id}`,
        titulo: 'No fue posible descargar el QR',
        descripcion:
          error instanceof Error
            ? error.message
            : 'Intenta nuevamente.',
      })
    } finally {
      setDescargando(false)
    }
  }

  return (
    <section
      className="admin-activity-access"
      aria-labelledby="activity-access-title"
    >
      <div className="admin-activity-access__heading">
        <div>
          <p className="admin-activity-access__eyebrow">
            Acceso privado
          </p>
          <h2 id="activity-access-title">
            Enlace de acceso
          </h2>
        </div>

        <span
          className={
            actividad.tieneLlave
              ? 'admin-activity-access__key admin-activity-access__key--on'
              : 'admin-activity-access__key'
          }
        >
          <KeyRound aria-hidden="true" />
          {actividad.tieneLlave
            ? 'Con llave'
            : 'Sin llave'}
        </span>
      </div>

      {enlace ? (
        <>
          <div className="admin-activity-access__link">
            <code>{enlace}</code>

            <button
              type="button"
              onClick={copiarEnlace}
            >
              <Copy aria-hidden="true" />
              Copiar
            </button>
          </div>

          <button
            className="admin-activity-access__qr"
            type="button"
            disabled={descargando}
            onClick={descargarQr}
          >
            <Download aria-hidden="true" />
            {descargando
              ? 'Generando QR...'
              : 'Descargar QR'}
          </button>
        </>
      ) : (
        <p className="admin-activity-access__empty">
          Esta actividad no tiene enlace de acceso.
        </p>
      )}
    </section>
  )
}

export default ActivityAccessPanel
