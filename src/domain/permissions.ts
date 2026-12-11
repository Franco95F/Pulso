import type { Role, TeamMember, WorkItem } from './types'

/**
 * Permisos por rol, sacados de las historias de usuario.
 * Cada rol hereda lo del anterior: PM ⊃ Scrum Master ⊃ Desarrollador.
 */
export type Action =
  // Desarrollador
  | 'workItem.view'
  | 'dailyUpdate.create' // sobre ítems propios (ver `can`)
  | 'workItem.changeState' // sobre ítems propios (ver `can`)
  // Scrum Master
  | 'team.viewMissingUpdates'
  | 'sprint.viewBurndown'
  | 'workItem.setBlocked'
  | 'daily.viewSummary'
  // PM
  | 'project.viewSummary'
  | 'workItem.reassign'
  | 'workItem.setPriority'
  | 'sprint.compareVelocity'

const DEVELOPER: Action[] = ['workItem.view', 'dailyUpdate.create', 'workItem.changeState']

const SCRUM_MASTER: Action[] = [
  ...DEVELOPER,
  'team.viewMissingUpdates',
  'sprint.viewBurndown',
  'workItem.setBlocked',
  'daily.viewSummary',
]

const PM: Action[] = [
  ...SCRUM_MASTER,
  'project.viewSummary',
  'workItem.reassign',
  'workItem.setPriority',
  'sprint.compareVelocity',
]

export const PERMISSIONS: Record<Role, ReadonlySet<Action>> = {
  developer: new Set(DEVELOPER),
  scrumMaster: new Set(SCRUM_MASTER),
  pm: new Set(PM),
}

/** Acciones que un desarrollador solo puede hacer sobre sus propios ítems. */
const OWN_ITEMS_ONLY_FOR_DEVELOPERS: ReadonlySet<Action> = new Set([
  'dailyUpdate.create',
  'workItem.changeState',
])

/**
 * ¿Puede `user` hacer `action`? Si la acción es sobre un ítem, pasalo en `item`.
 *
 * @example
 * can(user, 'dailyUpdate.create', item) // dev: solo si el ítem es suyo
 * can(user, 'workItem.reassign')        // solo PM
 */
export function can(user: TeamMember, action: Action, item?: WorkItem): boolean {
  if (!PERMISSIONS[user.role].has(action)) return false

  if (user.role === 'developer' && OWN_ITEMS_ONLY_FOR_DEVELOPERS.has(action)) {
    return item !== undefined && item.assignedToId === user.id
  }
  return true
}
