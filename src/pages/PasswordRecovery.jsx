import { useState } from 'react'
import {
  OTPInput,
  REGEXP_ONLY_DIGITS,
} from 'input-otp'
import {
  ArrowLeft,
  Circle,
  CircleCheck,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  LockKeyhole,
  Mail,
  ShieldCheck,
  UserRound,
} from 'lucide-react'
import { Link } from 'react-router'
import '../styles/PasswordRecovery.css'
import {
  actualizarContrasenaConPin,
  solicitarPinCambioContrasena,
} from '../services/authService.js'
import {
  notificarError,
  notificarExito,
} from '../services/notificationService.js'

const ID_SOLICITUD_PIN = 'solicitud-pin'
const ID_VERIFICACION_PIN = 'verificacion-pin'
const ID_NUEVA_CONTRASENA = 'nueva-contrasena'

/*
- Cada slot representa visualmente un dígito.
- input-otp mantiene internamente un único input accesible.
*/
function PinSlot({
  char,
  hasFakeCaret,
  isActive,
}) {
  const clase = isActive
    ? 'pin-slot pin-slot--active'
    : 'pin-slot'

  return (
    <div className={clase}>
      {char}

      {hasFakeCaret && (
        <span
          className="pin-slot__caret"
          aria-hidden="true"
        />
      )}
    </div>
  )
}


/*
* Convierte los errores de los endpoints de PIN en mensajes
* comprensibles para el estudiante.
*/
function mensajeErrorPin(error) {
  if (error?.status === 0 || !error?.status) {
    return (
      'No fue posible conectarse con el servidor. ' +
      'Verifica tu conexión e intenta de nuevo.'
    )
  }

  /*
  * Los 4xx traen mensajes de negocio controlados (PIN inválido,
  * cuenta inactiva, límite diario). Los 5xx ya se ocultan en apiFetch.
  */
  if (error?.status >= 400 && error?.status < 500) {
    return (
      error.message ||
      'No fue posible procesar la solicitud.'
    )
  }

  return 'Ocurrió un error inesperado. Intenta nuevamente más tarde.'
}

// Representa cada requisito de seguridad.
function Requisito({ cumplido, children }) {
  return (
    <li
      className={
        cumplido
          ? 'password-requirement password-requirement--complete'
          : 'password-requirement'
      }
    >
      {cumplido ? (
        <CircleCheck aria-hidden="true" />
      ) : (
        <Circle aria-hidden="true" />
      )}

      <span>{children}</span>
    </li>
  )
}

function PasswordRecovery() {
  const [numeroCuenta, setNumeroCuenta] =
    useState('')
  const [pin, setPin] = useState('')
  const [contrasena, setContrasena] =
    useState('')
  const [confirmacion, setConfirmacion] =
    useState('')

  const [mostrarContrasena, setMostrarContrasena] =
    useState(false)
  const [mostrarConfirmacion, setMostrarConfirmacion] =
    useState(false)

  const [solicitandoPin, setSolicitandoPin] =
    useState(false)
  const [actualizando, setActualizando] =
    useState(false)

  /*
  - Permanece en false hasta que el backend confirme
  - el PIN junto con la nueva contraseña.
  */
  const [pinVerificado, setPinVerificado] =
    useState(false)

  const requisitos = {
    longitud: contrasena.length >= 8,

    mayusculaMinuscula:
    /[a-z]/.test(contrasena) &&
    /[A-Z]/.test(contrasena),

    numero: /\d/.test(contrasena),

    coinciden:
      Boolean(contrasena) &&
      contrasena === confirmacion,
  }

  const totalCumplidos = Object.values(requisitos).filter(Boolean).length

  const requisitosCumplidos = totalCumplidos === 4
  const porcentajeFortaleza = (totalCumplidos / 4) * 100

  let etiquetaFortaleza = 'Sin evaluar'

  if (totalCumplidos === 1) {
    etiquetaFortaleza = 'Débil'
  }

  if (totalCumplidos === 2) {
    etiquetaFortaleza = 'Media'
  }

  if (totalCumplidos === 3) {
    etiquetaFortaleza = 'Buena'
  }

  if (totalCumplidos === 4) {
    etiquetaFortaleza = 'Fuerte'
  }

  // El backend localiza la cuenta por su número de cuenta.
  function validarNumeroCuenta() {
    const numeroNormalizado = numeroCuenta.trim()

    if (!numeroNormalizado) {
      return 'Ingresa tu número de cuenta.'
    }

    if (!/^\d{11}$/.test(numeroNormalizado)) {
      return (
        'El número de cuenta debe tener ' +
        'exactamente 11 dígitos.'
      )
    }

    return ''
  }

  /*
  * Solicita o reenvía el PIN al correo institucional.
  */
  async function solicitarPin(event) {
    event.preventDefault()

    if (solicitandoPin) {
      return
    }

    const errorCuenta = validarNumeroCuenta()

    if (errorCuenta) {
      notificarError({
        id: ID_SOLICITUD_PIN,
        titulo: 'Revisa el número de cuenta',
        descripcion: errorCuenta,
      })

      return
    }

    setSolicitandoPin(true)

    try {
      const respuesta =
        await solicitarPinCambioContrasena({
          numeroCuenta,
        })

      // Un PIN nuevo invalida el anterior.
      setPin('')

      notificarExito({
        id: ID_SOLICITUD_PIN,
        titulo: 'PIN enviado',
        descripcion:
          respuesta?.mensaje ||
          'Revisa tu correo institucional.',
      })
    } catch (error) {
      notificarError({
        id: ID_SOLICITUD_PIN,
        titulo: 'No fue posible enviar el PIN',
        descripcion: mensajeErrorPin(error),
      })
    } finally {
      setSolicitandoPin(false)
    }
  }

  /*
  - Comprueba únicamente que el PIN tenga seis dígitos.
  - El backend verifica si es correcto al confirmar
  - junto con la nueva contraseña.
  */
  function verificarPin() {
    if (pin.length !== 6) {
      notificarError({
        id: ID_VERIFICACION_PIN,
        titulo: 'PIN incompleto',
        descripcion:
          'Ingresa los seis dígitos enviados a tu correo.',
      })

      return
    }

    if (!pinVerificado) {
      setPinVerificado(true)

      notificarExito({
        id: ID_VERIFICACION_PIN,
        titulo: 'PIN listo',
        descripcion:
          'Ahora ingresa tu nueva contraseña.',
      })
    }
  }

  /*
  - Solo se ejecuta si el usuario ya confirmó el PIN
  - y cumple los requisitos de contraseña.
  - El backend valida el PIN definitivamente y
  - guarda la nueva contraseña.
  */
  async function actualizarContrasena(event) {
    event.preventDefault()

    if (!pinVerificado || actualizando) {
      return
    }

    if (!requisitosCumplidos) {
      notificarError({
        id: ID_NUEVA_CONTRASENA,
        titulo: 'Revisa la contraseña',
        descripcion: 'Debes cumplir todos los requisitos de seguridad.',
      })
      return
    }

    setActualizando(true)

    try {
      const respuesta = await actualizarContrasenaConPin({
        numeroCuenta,
        pin,
        nuevaContrasena: contrasena,
      })

      setPin('')
      setContrasena('')
      setConfirmacion('')
      setPinVerificado(false)

      notificarExito({
        id: ID_NUEVA_CONTRASENA,
        titulo: 'Contraseña actualizada',
        descripcion:
          respuesta?.mensaje ||
          'Ya puedes iniciar sesión con tu nueva contraseña.',
      })
    } catch (error) {
      notificarError({
        id: ID_NUEVA_CONTRASENA,
        titulo: 'No fue posible actualizar la contraseña',
        descripcion: mensajeErrorPin(error),
      })
    } finally {
      setActualizando(false)
    }
  }

  return (
    <div className="security-page">
      <header className="security-topbar">
        <Link
          className="security-brand"
          to="/login"
          aria-label="Volver al inicio de sesión"
        >
          <span className="security-brand__icon">
            <GraduationCap aria-hidden="true" />
          </span>

          <strong>ASEBEP</strong>
        </Link>

        <span>Configuración de seguridad</span>
      </header>

      <main className="security-main">
        <Link
          className="security-back"
          to="/login"
        >
          <ArrowLeft aria-hidden="true" />
          Volver al inicio de sesión
        </Link>

        <header className="security-heading">
          <p>Protección de la cuenta</p>
          <h1>Seguridad de la cuenta</h1>

          <span>
            Actualiza tu contraseña para mantener tu
            cuenta ASEBEP protegida.
          </span>
        </header>

        {/* Primer paso: solicitud y verificacion del PIN. */}
        <section
          className="security-card"
          aria-labelledby="verification-title"
        >
          <header className="security-card__header">
            <span className="security-step">
              1
            </span>

            <div>
              <h2 id="verification-title">
                Verificación de identidad
              </h2>

              <p>
                Recibe y confirma un PIN en tu correo
                institucional.
              </p>
            </div>
          </header>

          <div className="security-card__body">
            <form
              className="pin-request"
              onSubmit={solicitarPin}
            >
              <div className="security-field">
                <label htmlFor="numero-cuenta">
                  Número de cuenta
                </label>

                <div className="password-input">
                  <UserRound aria-hidden="true" />

                  <input
                    id="numero-cuenta"
                    type="text"
                    inputMode="numeric"
                    autoComplete="username"
                    placeholder="Ingresa tu número de cuenta"
                    maxLength={11}
                    value={numeroCuenta}
                    onChange={(event) =>
                      setNumeroCuenta(
                        event.target.value.replace(/\D/g, ''),
                      )
                    }
                    disabled={solicitandoPin}
                  />
                </div>
              </div>

              {/**
              * El backend envía el PIN al correo institucional
              * asociado al número de cuenta.
              */}
              <button
                className={
                  'security-button ' +
                  'security-button--secondary ' +
                  'security-button--request'
                }
                type="submit"
                disabled={solicitandoPin}
              >
                <Mail aria-hidden="true" />

                {solicitandoPin
                  ? 'Enviando…'
                  : 'Enviar PIN'}
              </button>
            </form>
            <div
              className="security-divider"
              aria-hidden="true"
            />

            <div className="pin-section">
              <div className="pin-section__heading">
                <KeyRound aria-hidden="true" />

                <div>
                  <h3>Ingresa el PIN</h3>
                  <p>
                    Escribe el código de seis dígitos
                    enviado a tu correo.
                  </p>
                </div>
              </div>

              <OTPInput
                maxLength={6}
                value={pin}
                onChange={setPin}
                pattern={REGEXP_ONLY_DIGITS}
                inputMode="numeric"
                autoComplete="one-time-code"
                aria-label="Código PIN de seis dígitos"
                containerClassName="pin-input"
                render={({ slots }) => (
                  <>
                    <div className="pin-group">
                      {slots
                        .slice(0, 3)
                        .map((slot, index) => (
                          <PinSlot
                            key={`pin-first-${index}`}
                            {...slot}
                          />
                        ))}
                    </div>

                    <span
                      className="pin-separator"
                      aria-hidden="true"
                    >
                      –
                    </span>

                    <div className="pin-group">
                      {slots
                        .slice(3)
                        .map((slot, index) => (
                          <PinSlot
                            key={`pin-second-${index}`}
                            {...slot}
                          />
                        ))}
                    </div>
                  </>
                )}
              />

              <button
                className="security-button security-button--primary"
                type="button"
                onClick={verificarPin}
                disabled={pin.length !== 6}
              >
                <ShieldCheck aria-hidden="true" />
                Verificar PIN
              </button>

              <p className="resend-pin">
                ¿No recibiste el código?

                <button
                  type="button"
                  onClick={solicitarPin}
                  disabled={solicitandoPin}
                >
                  Reenviar PIN
                </button>
              </p>
            </div>
          </div>
        </section>

        {/* Segundo paso: creación de la contraseña. */}
        <section
          className={
            pinVerificado
              ? 'security-card'
              : 'security-card security-card--disabled'
          }
          aria-labelledby="password-title"
          aria-disabled={!pinVerificado}
        >
          <header className="security-card__header">
            <span className="security-step security-step--secondary">
              2
            </span>

            <div>
              <h2 id="password-title">
                Nueva contraseña
              </h2>

              <p>
                Crea una contraseña segura para tu
                cuenta.
              </p>
            </div>
          </header>

          <form
            className="password-layout"
            onSubmit={actualizarContrasena}
          >
            <fieldset
              className="password-fields"
              disabled={!pinVerificado}
            >
              <div className="security-field">
                <label htmlFor="new-password">
                  Nueva contraseña
                </label>

                <div className="password-input">
                  <LockKeyhole aria-hidden="true" />

                  <input
                    id="new-password"
                    type={
                      mostrarContrasena
                        ? 'text'
                        : 'password'
                    }
                    autoComplete="new-password"
                    placeholder="Ingresa tu contraseña"
                    value={contrasena}
                    onChange={(event) =>
                      setContrasena(
                        event.target.value,
                      )
                    }
                  />

                  <button
                    type="button"
                    aria-label={
                      mostrarContrasena
                        ? 'Ocultar contraseña'
                        : 'Mostrar contraseña'
                    }
                    onClick={() =>
                      setMostrarContrasena(
                        (valor) => !valor,
                      )
                    }
                  >
                    {mostrarContrasena ? (
                      <EyeOff aria-hidden="true" />
                    ) : (
                      <Eye aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <div className="security-field">
                <label htmlFor="confirm-password">
                  Confirmar contraseña
                </label>

                <div className="password-input">
                  <LockKeyhole aria-hidden="true" />

                  <input
                    id="confirm-password"
                    type={
                      mostrarConfirmacion
                        ? 'text'
                        : 'password'
                    }
                    autoComplete="new-password"
                    placeholder="Repite tu contraseña"
                    value={confirmacion}
                    onChange={(event) =>
                      setConfirmacion(
                        event.target.value,
                      )
                    }
                  />

                  <button
                    type="button"
                    aria-label={
                      mostrarConfirmacion
                        ? 'Ocultar confirmación'
                        : 'Mostrar confirmación'
                    }
                    onClick={() =>
                      setMostrarConfirmacion(
                        (valor) => !valor,
                      )
                    }
                  >
                    {mostrarConfirmacion ? (
                      <EyeOff aria-hidden="true" />
                    ) : (
                      <Eye aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <button
                className="security-button security-button--primary security-button--full"
                type="submit"
                disabled={
                  !pinVerificado ||
                  !requisitosCumplidos
                }
              >
                Actualizar contraseña
              </button>
            </fieldset>

            <aside
              className="password-security"
              aria-label="Requisitos de seguridad"
            >
              <h3>Requisitos de seguridad</h3>

              <ul>
                <Requisito
                  cumplido={requisitos.longitud}
                >
                  Mínimo 8 caracteres
                </Requisito>

                <Requisito
                  cumplido={
                    requisitos.mayusculaMinuscula
                  }
                >
                  Mayúsculas y minúsculas
                </Requisito>

                <Requisito
                  cumplido={requisitos.numero}
                >
                  Al menos un número
                </Requisito>

                <Requisito
                  cumplido={requisitos.coinciden}
                >
                  Las contraseñas coinciden
                </Requisito>
              </ul>

              <div className="password-strength">
                <div>
                  <span>Fortaleza</span>
                  <strong>
                    {etiquetaFortaleza}
                  </strong>
                </div>

                <div
                  className="password-strength__track"
                  aria-label={`Fortaleza: ${etiquetaFortaleza}`}
                >
                  <span
                    style={{
                      width: `${porcentajeFortaleza}%`,
                    }}
                  />
                </div>
              </div>
            </aside>
          </form>
        </section>
      </main>
    </div>
  )
}

export default PasswordRecovery