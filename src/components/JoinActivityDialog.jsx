import * as AlertDialog from '@radix-ui/react-alert-dialog'
import {
  KeyRound,
  LoaderCircle,
} from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'

import {
  notificarError,
  notificarExito,
} from '../services/notificationService.js'
import {
  unirseConLlave,
} from '../services/estudianteActividadesService.js'
import {
  extraerTokenDeEnlace,
} from '../utils/accesoActividad.js'

import '../styles/JoinActivityDialog.css'

export function clasificarAcceso(texto) {
  const valor = String(texto ?? '').trim()
  const token = extraerTokenDeEnlace(valor)

  if (token) {
    return { tipo: 'enlace', token }
  }

  return { tipo: 'llave', llave: valor }
}

function JoinActivityDialog({ onUnido }) {
  const navigate = useNavigate()

  const [abierto, setAbierto] = useState(false)
  const [texto, setTexto] = useState('')
  const [procesando, setProcesando] = useState(false)

  function cambiarApertura(valor) {
    if (procesando && !valor) {
      return
    }

    setAbierto(valor)

    if (!valor) {
      setTexto('')
    }
  }

  async function continuar(evento) {
    evento.preventDefault()

    if (procesando) {
      return
    }

    const clasificado = clasificarAcceso(texto)

    if (clasificado.tipo === 'enlace') {
      setAbierto(false)
      setTexto('')

      navigate(
        `/actividades/unirse?token=${encodeURIComponent(
          clasificado.token,
        )}`,
      )

      return
    }

    if (!clasificado.llave) {
      notificarError({
        id: 'llave-acceso-vacia',
        titulo: 'Falta la llave',
        descripcion:
          'Escribe una llave o pega el enlace de acceso.',
      })

      return
    }

    setProcesando(true)

    try {
      await unirseConLlave(clasificado.llave)

      setAbierto(false)
      setTexto('')

      notificarExito({
        id: 'unirse-con-llave',
        titulo: 'Inscripción realizada',
        descripcion: 'Te inscribiste correctamente.',
      })

      onUnido?.()
    } catch (error) {
      notificarError({
        id: 'error-unirse-con-llave',
        titulo: 'No fue posible inscribirte',
        descripcion:
          error instanceof Error
            ? error.message
            : 'Revisa la llave e intenta nuevamente.',
      })
    } finally {
      setProcesando(false)
    }
  }

  return (
    <AlertDialog.Root
      open={abierto}
      onOpenChange={cambiarApertura}
    >
      <AlertDialog.Trigger asChild>
        <button
          className="student-activities-key-button"
          type="button"
        >
          <KeyRound aria-hidden="true" />
          Tengo una llave
        </button>
      </AlertDialog.Trigger>

      <AlertDialog.Portal>
        <AlertDialog.Overlay className="join-activity-dialog__overlay" />

        <AlertDialog.Content className="join-activity-dialog__content">
          <div className="join-activity-dialog__icon">
            <KeyRound aria-hidden="true" />
          </div>

          <AlertDialog.Title>
            Tengo una llave
          </AlertDialog.Title>

          <AlertDialog.Description className="join-activity-dialog__description">
            Escribe la llave de la actividad o pega el enlace que te
            compartió el administrador.
          </AlertDialog.Description>

          <form onSubmit={continuar}>
            <input
              type="text"
              value={texto}
              autoComplete="off"
              placeholder="Llave o enlace de acceso"
              onChange={(evento) =>
                setTexto(evento.target.value)
              }
            />

            <div className="join-activity-dialog__actions">
              <AlertDialog.Cancel asChild>
                <button
                  className="join-activity-dialog__cancel"
                  type="button"
                  disabled={procesando}
                >
                  Cancelar
                </button>
              </AlertDialog.Cancel>

              <button
                className="join-activity-dialog__confirm"
                type="submit"
                disabled={procesando}
              >
                {procesando ? (
                  <LoaderCircle aria-hidden="true" />
                ) : (
                  <KeyRound aria-hidden="true" />
                )}

                {procesando
                  ? 'Inscribiendo...'
                  : 'Continuar'}
              </button>
            </div>
          </form>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}

export default JoinActivityDialog
