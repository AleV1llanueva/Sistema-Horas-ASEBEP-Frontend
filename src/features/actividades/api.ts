import { apiFetch } from "../../services/api";

export interface ActividadApi {
  id: number
  titulo: string
  descripcion: string
  ubicacion: string
  fecha_actividad: string
  horas_asignar: number
  hora_inicio: string
  hora_final: string
  cupos: number
  cupos_disponibles: number
  estado: string
}

export function listarActividadesApi(incluirPasadas = false):Promise<ActividadApi[]> {
  const query = incluirPasadas ? "?incluir_pasadas=true" : ''
  return apiFetch<ActividadApi[]>(`/actividades${query}`)
}
