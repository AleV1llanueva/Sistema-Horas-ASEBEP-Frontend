
import { apiFetch } from '../../../services/api'
import { normalizarActividad } from '../normalizar'
import type { ActividadApi } from '../api'
import type { Actividad } from '../types'

export async function listarActividadesAdminApi(): Promise<Actividad[]> {
  const respuesta = await apiFetch<ActividadApi[]>('/actividades?incluir_pasadas=true')

  /*
   * El admin ve también las pasadas, igual que
   * listarActividades en adminActividadesService.
   */
  return respuesta.map(normalizarActividad)
}
