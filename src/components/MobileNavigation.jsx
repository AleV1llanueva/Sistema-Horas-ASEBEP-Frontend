import {
  CalendarDays,
  LayoutDashboard,
  WalletCards,
} from 'lucide-react'
import { NavLink } from 'react-router'

import UserProfileMenu from './UserProfileMenu.jsx'

function MobileNavigation() {
  /*
   * NavLink informa si la dirección actual coincide
   * con cada opción del menú.
   */
  function obtenerClase({
    isActive,
  }) {
    return isActive
      ? 'mobile-menu__link mobile-menu__link--active'
      : 'mobile-menu__link'
  }

  return (
    <>
      <UserProfileMenu />

      {/*
       * El cierre de sesión vive en el menú de perfil
       * (arriba a la derecha) para evitar toques
       * accidentales en la barra inferior.
       */}
      <nav
        className="mobile-menu"
        aria-label="Navegación móvil"
        style={{
          /*
           * El menú móvil tendrá exactamente:
           * Dashboard, Actividades y Aportes.
           */
          gridTemplateColumns:
            'repeat(3, minmax(0, 1fr))',
        }}
      >
        {/* Acceso al resumen personal del usuario. */}
        <NavLink
          className={obtenerClase}
          to="/dashboard"
        >
          <LayoutDashboard
            aria-hidden="true"
          />

          <span>Dashboard</span>
        </NavLink>

        {/* Acceso a las actividades del estudiante. */}
        <NavLink
          className={obtenerClase}
          to="/actividades"
        >
          <CalendarDays
            aria-hidden="true"
          />

          <span>Actividades</span>
        </NavLink>

        {/*
         * Acceso abreviado al historial y los formularios
         * de aportaciones.
         */}
        <NavLink
          className={obtenerClase}
          to="/aportaciones"
        >
          <WalletCards
            aria-hidden="true"
          />

          <span>Aportes</span>
        </NavLink>
      </nav>
    </>
  )
}

export default MobileNavigation