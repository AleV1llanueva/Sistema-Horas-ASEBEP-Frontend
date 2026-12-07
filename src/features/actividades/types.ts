export const ESTADOS_ACTIVIDAD = [
  'Programada',
  'En curso',
  'Completada',
  'Cancelada'
] as const

export type EstadoActividad = (typeof ESTADOS_ACTIVIDAD)[number]

export type TipoMarcacion = 'entrada' | 'salida'

export interface Actividad {
  id: number,
  titulo: string,
  descripcion: string,
  lugar: string,
  fecha: string,
  horaInicio: string,
  horaFin: string,
  horasAcreditables: number,
  cuposTotales: number,
  cuposDisponibles: number,
  estado: EstadoActividad
}

export interface ActividadEstudiante extends Actividad {
  inscrito: boolean,
  inscripcionId: number | null
  entradaRegistrada: boolean
  salidaRegistrada: boolean
  horasRegistradas: number
}

export interface DisponibilidadMarcacion {
  disponible: boolean,
  mensaje: string,
  tipo: TipoMarcacion
}
