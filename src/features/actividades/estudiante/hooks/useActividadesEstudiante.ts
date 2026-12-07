
import { useCallback, useEffect, useState } from 'react'
import type { ActividadEstudiante } from '../../types'
import { listarActividadesDisponiblesApi } from '../api'

export function useActividadesEstudiante() {
  const [actividades, setActividades] = useState<ActividadEstudiante[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  const cargar = useCallback(async (activo: { actual: boolean }) => {
    setCargando(true)
    setError('')

    try {
      const obtenidas = await listarActividadesDisponiblesApi()

      if (activo.actual) {
        setActividades(obtenidas)
      }
    } catch (causa) {
      if (!activo.actual) return

      setActividades([])
      setError(causa instanceof Error ? causa.message : 'No fue posible cargar las actividades.')
    } finally {
      if (activo.actual) {
        setCargando(false)
      }
    }
  }, [])

  useEffect(() => {
    const activo = { actual: true }
    void cargar(activo)

    return () => {
      activo.actual = false
    }
  }, [cargar])

  return { actividades, cargando, error }
}
