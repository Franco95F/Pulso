import type {
  DailyUpdate,
  DailyUpdateInput,
  Sprint,
  TeamMember,
  WorkItem,
} from '../domain/types'

/** Cambios que se pueden hacer sobre un ítem (cada uno lo habilita un permiso). */
export type WorkItemPatch = Partial<
  Pick<WorkItem, 'state' | 'assignedToId' | 'priority' | 'blocked'>
>

/**
 * El "contrato" de los datos. La interfaz solo conoce esto.
 *
 * - MockDataSource: datos de ejemplo en memoria (modo demo).
 * - AzureDataSource (más adelante): llama a la Azure Function, que guarda el PAT
 *   y habla con la API real de Azure DevOps.
 */
export interface DataSource {
  getTeam(): Promise<TeamMember[]>
  getSprints(): Promise<Sprint[]>
  getWorkItems(): Promise<WorkItem[]>
  /** Sin `workItemId` devuelve todos los partes (para burndown y vista de daily). */
  getDailyUpdates(workItemId?: number): Promise<DailyUpdate[]>
  submitDailyUpdate(authorId: string, input: DailyUpdateInput): Promise<DailyUpdate>
  updateWorkItem(id: number, patch: WorkItemPatch): Promise<WorkItem>
}
