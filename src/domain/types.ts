/**
 * Tipos de dominio: lo que usa la interfaz.
 * Son simples y no dependen de Azure DevOps (los mappers hacen la traducción).
 */

export type Role = 'developer' | 'scrumMaster' | 'pm'

export const ROLE_LABELS: Record<Role, string> = {
  developer: 'Desarrollador',
  scrumMaster: 'Scrum Master',
  pm: 'PM',
}

export interface TeamMember {
  id: string
  displayName: string
  email: string
  role: Role
}

export type SprintTimeFrame = 'past' | 'current' | 'future'

export interface Sprint {
  id: string
  name: string
  /** Ruta completa, ej: "DemoScrum\\Sprint 2". Es lo que guardan los work items. */
  path: string
  startDate: string // ISO
  finishDate: string // ISO
  timeFrame: SprintTimeFrame
}

export type WorkItemType = 'Epic' | 'Feature' | 'User Story' | 'Task' | 'Bug'

/** Estados del proceso Agile. */
export type WorkItemState = 'New' | 'Active' | 'Resolved' | 'Closed' | 'Removed'

export interface WorkItem {
  id: number
  type: WorkItemType
  title: string
  state: WorkItemState
  assignedToId?: string
  parentId?: number
  /** Id de la épica a la que pertenece (= "proyecto" en la interfaz). */
  projectId?: number
  sprintPath?: string
  priority: number
  storyPoints?: number
  originalEstimate?: number
  remainingWork?: number
  completedWork?: number
  blocked: boolean
  tags: string[]
  changedDate: string // ISO
}

/** Una novedad diaria sobre un ítem (en Azure DevOps = una revisión). */
export interface DailyUpdate {
  id: string
  workItemId: number
  authorId: string
  date: string // ISO
  hoursWorked: number
  remainingAfter: number
  comment: string
}

/** Lo que envía el formulario de "cargar parte diario". */
export interface DailyUpdateInput {
  workItemId: number
  hoursWorked: number
  remainingAfter: number
  comment: string
}
