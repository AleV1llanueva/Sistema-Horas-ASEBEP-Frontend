
import { apiFetch } from '../../../services/api'
import { normalizarActividad } from '../normalizar'
import type { ActividadApi } from '../api'
import type { ActividadEstudiante } from '../types'


export async function listarActividadesDisponiblesApi(): Promise<
  ActividadEstudiante[]
> {
  const respuesta = await apiFetch<ActividadApi[]>('/actividades')
  const actividades = respuesta.map(normalizarActividad)

  return actividades.map((actividad) => ({
    ...actividad,
    inscrito: false,
    inscripcionId: null,
    entradaRegistrada: false,
    salidaRegistrada: false,
    horasRegistradas: 0,
  }))
}
