
import { useCallback, useEffect, useState } from 'react'
import type { Actividad } from '../../types'
import { listarActividadesAdminApi } from '../api'

export function useActividadesAdmin() {
  const [actividades, setActividades] = useState<Actividad[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [recarga, setRecarga] = useState(0)

  useEffect(() => {
    let montado = true

    async function cargar() {
      setCargando(true)
      setError('')

      try {
        const obtenidas = await listarActividadesAdminApi()

        if (montado) {
          setActividades(obtenidas)
        }
      } catch (causa) {
        if (!montado) return

        setActividades([])
        setError(causa instanceof Error ? causa.message : 'No fue posible cargar las actividades.')
      } finally {
        if (montado) {
          setCargando(false)
        }
      }
    }

    void cargar()

    return () => {
      montado = false
    }
  }, [recarga])

  const reintentar = useCallback(() => setRecarga((n) => n + 1), [])

  return { actividades, cargando, error, reintentar }
}
