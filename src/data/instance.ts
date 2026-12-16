import type { DataSource } from './DataSource'
import { AzureDataSource, parseRoles } from './azure/AzureDataSource'
import { MockDataSource } from './mock/MockDataSource'

/**
 * Única instancia de la fuente de datos que usa toda la app.
 * Se elige con VITE_DATA_SOURCE en el .env: "azure" = datos reales, otro valor = demo.
 */
export const isAzureMode = import.meta.env.VITE_DATA_SOURCE === 'azure'

export const dataSource: DataSource = isAzureMode
  ? new AzureDataSource({
      baseUrl: '/ado',
      project: import.meta.env.VITE_AZDO_PROJECT ?? 'DemoScrum',
      team: import.meta.env.VITE_AZDO_TEAM ?? `${import.meta.env.VITE_AZDO_PROJECT ?? 'DemoScrum'} Team`,
      roles: parseRoles(import.meta.env.VITE_AZDO_ROLES),
    })
  : new MockDataSource()
