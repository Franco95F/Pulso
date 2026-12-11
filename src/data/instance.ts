import type { DataSource } from './DataSource'
import { MockDataSource } from './mock/MockDataSource'

/**
 * Única instancia de la fuente de datos que usa toda la app.
 * Cuando exista AzureDataSource, se elige acá (por ejemplo, según una variable de entorno).
 */
export const dataSource: DataSource = new MockDataSource()
