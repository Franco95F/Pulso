/// <reference types="vite/client" />

/** Variables de entorno que puede leer el navegador (solo las que empiezan con VITE_). */
interface ImportMetaEnv {
  /** "azure" = datos reales a través del proxy; cualquier otro valor = demo. */
  readonly VITE_DATA_SOURCE?: string
  readonly VITE_AZDO_PROJECT?: string
  readonly VITE_AZDO_TEAM?: string
  /** Roles por email, ej: "ana@x.com=pm,juan@x.com=scrumMaster". El resto es developer. */
  readonly VITE_AZDO_ROLES?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
