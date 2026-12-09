import { useMemo, useState } from 'react'
import {
  Check,
  Globe2,
  LoaderCircle,
  Lock,
  Search,
} from 'lucide-react'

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
  const [busqueda, setBusqueda] = useState('')

  const esPrivada = valores.esPrivada === true
  const seleccionadas = Array.isArray(valores.carreras)
    ? valores.carreras
    : []
  const llaveAcceso = valores.llaveAcceso

  const carrerasFiltradas = useMemo(() => {
    const termino = busqueda.trim().toLowerCase()

    if (!termino) {
      return carreras
    }

    return carreras.filter((carrera) =>
      carrera.nombre.toLowerCase().includes(termino),
    )
  }, [carreras, busqueda])

  function alternarCarrera(id) {
    const existe = seleccionadas.includes(id)

    onCambio(
      'carreras',
      existe
        ? seleccionadas.filter((carrera) => carrera !== id)
        : [...seleccionadas, id],
    )
  }

  function limpiarSeleccion() {
    onCambio('carreras', [])
  }

  return (
    <fieldset className="activity-privacy">
      <div className="activity-privacy__heading">
        <div>
          <legend>Privacidad y alcance</legend>

          <p>Decide quién puede ver e inscribirse a la actividad.</p>
        </div>

        <span
          className={`activity-privacy__mode ${
            esPrivada
              ? 'activity-privacy__mode--private'
              : 'activity-privacy__mode--public'
          }`}
        >
          {esPrivada ? (
            <Lock aria-hidden="true" />
          ) : (
            <Globe2 aria-hidden="true" />
          )}
          {esPrivada ? 'Privada' : 'Pública'}
        </span>
      </div>

      {/* VISIBILIDAD */}
      <div className="activity-privacy__block">
        <span className="activity-privacy__block-title">
          Visibilidad
        </span>

        <div
          className="activity-privacy__segmented"
          role="radiogroup"
          aria-label="Visibilidad de la actividad"
        >
          <button
            type="button"
            role="radio"
            aria-checked={!esPrivada}
            className={`activity-privacy__option ${
              !esPrivada
                ? 'activity-privacy__option--active'
                : ''
            }`}
            onClick={() => onCambio('esPrivada', false)}
          >
            <Globe2 aria-hidden="true" />

            <span>
              <strong>Pública</strong>
              <small>Visible para los estudiantes de las carreras elegidas.</small>
            </span>
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={esPrivada}
            className={`activity-privacy__option ${
              esPrivada
                ? 'activity-privacy__option--active'
                : ''
            }`}
            onClick={() => onCambio('esPrivada', true)}
          >
            <Lock aria-hidden="true" />

            <span>
              <strong>Privada</strong>
              <small>Ocultas del listado. Se accede con llave o enlace.</small>
            </span>
          </button>
        </div>

        {esPrivada && (
          <div className="activity-privacy__field">
            <label htmlFor="actividad-llave-acceso">
              Llave de acceso
              <em>opcional</em>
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
                : 'Entre 4 y 64 caracteres. También puedes compartir solo el enlace de acceso.'}
            </small>
          </div>
        )}
      </div>

      {/* ALCANCE */}
      <div className="activity-privacy__block">
        <div className="activity-privacy__block-header">
          <span className="activity-privacy__block-title">
            Carreras con acceso
          </span>

          {carreras.length > 0 && (
            <span className="activity-privacy__count">
              {seleccionadas.length === 0
                ? 'Todas'
                : `${seleccionadas.length} de ${carreras.length}`}
            </span>
          )}
        </div>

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
            <div className="activity-privacy__toolbar">
              <label className="activity-privacy__search">
                <Search aria-hidden="true" />

                <input
                  type="search"
                  placeholder="Buscar carrera..."
                  value={busqueda}
                  onChange={(evento) => setBusqueda(evento.target.value)}
                />
              </label>

              {seleccionadas.length > 0 && (
                <button
                  type="button"
                  className="activity-privacy__clear"
                  onClick={limpiarSeleccion}
                >
                  Limpiar
                </button>
              )}
            </div>

            <div
              className="activity-privacy__carreras"
              role="group"
              aria-label="Carreras con acceso"
            >
              {carrerasFiltradas.length === 0 ? (
                <p className="activity-privacy__hint">
                  Ninguna carrera coincide con “{busqueda.trim()}”.
                </p>
              ) : (
                carrerasFiltradas.map((carrera) => {
                  const activa = seleccionadas.includes(carrera.id)

                  return (
                    <button
                      key={carrera.id}
                      type="button"
                      aria-pressed={activa}
                      className={`activity-privacy__carrera ${
                        activa
                          ? 'activity-privacy__carrera--active'
                          : ''
                      }`}
                      onClick={() => alternarCarrera(carrera.id)}
                    >
                      <span className="activity-privacy__carrera-check">
                        {activa && <Check aria-hidden="true" />}
                      </span>

                      <span>{carrera.nombre}</span>
                    </button>
                  )
                })
              )}
            </div>

            <small className="activity-privacy__footnote">
              {seleccionadas.length === 0
                ? 'No elegiste carreras: la actividad quedará abierta a todas.'
                : 'Solo los estudiantes de las carreras marcadas podrán verla e inscribirse.'}
            </small>
          </>
        )}
      </div>
    </fieldset>
  )
}

export default ActivityPrivacyFields
