import type { ActividadApi } from "./api";
import type { Actividad, EstadoActividad } from "./types";
import { ESTADOS_ACTIVIDAD } from "./types";


function normalizarHora(valor: string): string {
  const coincidencia = /^(\d{2}):(\d{2})/.exec(String(valor ?? '').trim())
  return coincidencia ? `${coincidencia[1]}:${coincidencia[2]}` : ''
}


function normalizarEstado(valor: string): EstadoActividad {
  const recibido = String(valor ?? '').trim().toLowerCase()

  return (
    ESTADOS_ACTIVIDAD.find(
      (estado) => estado.toLowerCase() === recibido,
    ) ?? 'Programada'
  )
}

export function normalizarActividad(api: ActividadApi): Actividad {
  return {
    id: api.id,
    titulo: api.titulo,
    descripcion: api.descripcion,
    lugar: api.ubicacion,
    fecha: api.fecha_actividad,
    horaInicio: normalizarHora(api.hora_inicio),
    horaFin: normalizarHora(api.hora_final),
    horasAcreditables: api.horas_asignar,
    cuposTotales: api.cupos,
    cuposDisponibles: api.cupos_disponibles,
    estado: normalizarEstado(api.estado),
  }
}
