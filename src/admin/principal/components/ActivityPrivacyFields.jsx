import { LoaderCircle } from 'lucide-react'

import '../styles/ActivityPrivacyFields.css'

export function validarPrivacidad({ llaveAcceso }) {
  const errores = []
  const llave = String(llaveAcceso ?? '').trim()

  if (llave && (llave.length < 4 || llave.length > 64)) {
    errores.push(
      'La llave de acceso debe tener entre 4 y 64 caracteres.',
    )
  }

  return errores
}

function ActivityPrivacyFields({
  valores,
  onCambio,
  carreras,
  cargandoCarreras = false,
  llaveExistente = false,
}) {
  const esPrivada = valores.esPrivada === true
  const seleccionadas = Array.isArray(valores.carreras)
    ? valores.carreras
    : []
  const llaveAcceso = valores.llaveAcceso

  function alternarCarrera(id) {
    const existe = seleccionadas.includes(id)

    onCambio(
      'carreras',
      existe
        ? seleccionadas.filter((carrera) => carrera !== id)
        : [...seleccionadas, id],
    )
  }

  return (
    <fieldset className="activity-privacy">
      <legend>Privacidad y alcance</legend>

      <label className="activity-privacy__toggle">
        <input
          type="checkbox"
          checked={esPrivada}
          onChange={(evento) =>
            onCambio('esPrivada', evento.target.checked)
          }
        />

        <span>
          <strong>Actividad privada</strong>
          <small>
            No aparecerá en el listado general. Los estudiantes
            entran con una llave o un enlace de acceso.
          </small>
        </span>
      </label>

      {esPrivada && (
        <div className="activity-privacy__field">
          <label htmlFor="actividad-llave-acceso">
            Llave de acceso (opcional)
          </label>

          <input
            id="actividad-llave-acceso"
            type="text"
            autoComplete="off"
            value={llaveAcceso ?? ''}
            placeholder={
              llaveExistente
                ? 'Escribe una nueva llave o deja vacío'
                : 'Ej. medicina-2026'
            }
            onChange={(evento) =>
              onCambio('llaveAcceso', evento.target.value)
            }
          />

          <small>
            {llaveExistente
              ? 'Ya existe una llave. Si no quieres cambiarla, deja el campo vacío.'
              : 'Entre 4 y 64 caracteres. También puedes compartir solo el enlace.'}
          </small>
        </div>
      )}

      <div className="activity-privacy__field">
        <span className="activity-privacy__label">
          Limitada a carreras (opcional)
        </span>

        {cargandoCarreras ? (
          <p className="activity-privacy__loading">
            <LoaderCircle aria-hidden="true" />
            Cargando carreras...
          </p>
        ) : carreras.length === 0 ? (
          <p className="activity-privacy__hint">
            No hay carreras activas configuradas.
          </p>
        ) : (
          <>
            <div className="activity-privacy__carreras">
              {carreras.map((carrera) => (
                <label
                  key={carrera.id}
                  className="activity-privacy__carrera"
                >
                  <input
                    type="checkbox"
                    checked={seleccionadas.includes(carrera.id)}
                    onChange={() => alternarCarrera(carrera.id)}
                  />
                  {carrera.nombre}
                </label>
              ))}
            </div>

            <small>
              Si no eliges ninguna, la actividad queda abierta a todas las
              carreras.
            </small>
          </>
        )}
      </div>
    </fieldset>
  )
}

export default ActivityPrivacyFields
