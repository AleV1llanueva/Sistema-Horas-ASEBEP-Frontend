
/// <reference types="vite/client" />

/*
 * Variables de entorno utilizadas por el proyecto.
 *
 * Vite solo expone las que empiezan por VITE_ y siempre
 * llegan como string. Si añades una nueva al .env, declárala
 * aquí o TypeScript la marcará como inexistente.
 */
interface ImportMetaEnv {
  readonly VITE_API_BASE_URL: string
  readonly VITE_USAR_DATOS_SIMULADOS: string
  readonly VITE_USAR_DATOS_ADMIN_SIMULADOS: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
