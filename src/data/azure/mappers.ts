import type {
  DailyUpdate,
  Role,
  Sprint,
  SprintTimeFrame,
  TeamMember,
  WorkItem,
  WorkItemState,
} from '../../domain/types'
import type { AdoIteration, AdoTeamMember, AdoWorkItem, AdoWorkItemUpdate } from './types'

/** Traducciones de la forma de Azure DevOps a la forma del dominio. */

const BLOCKED_TAG = 'Bloqueado'

export function toTeamMember(member: AdoTeamMember, roles: Record<string, Role>): TeamMember {
  const { id, displayName, uniqueName } = member.identity
  return {
    id,
    displayName,
    email: uniqueName,
    // Azure DevOps no sabe quién es PM o Scrum Master: lo definimos nosotros.
    role: roles[uniqueName.toLowerCase()] ?? 'developer',
  }
}

/** El timeFrame lo calculamos con la fecha de hoy (el de la API puede quedar viejo en los mocks). */
export function toSprint(iteration: AdoIteration, today: Date): Sprint {
  const { startDate, finishDate } = iteration.attributes
  return {
    id: iteration.id,
    name: iteration.name,
    path: iteration.path,
    startDate,
    finishDate,
    timeFrame: getTimeFrame(startDate, finishDate, today),
  }
}

function getTimeFrame(start: string, finish: string, today: Date): SprintTimeFrame {
  const day = toDayKey(today)
  if (day < start.slice(0, 10)) return 'future'
  if (day > finish.slice(0, 10)) return 'past'
  return 'current'
}

export function toWorkItem(item: AdoWorkItem): WorkItem {
  const f = item.fields
  const tags = f['System.Tags']
    ? f['System.Tags'].split(';').map((t) => t.trim()).filter(Boolean)
    : []

  return {
    id: item.id,
    type: f['System.WorkItemType'],
    title: f['System.Title'],
    state: f['System.State'] as WorkItemState,
    assignedToId: f['System.AssignedTo']?.id,
    parentId: f['System.Parent'],
    sprintPath: f['System.IterationPath'],
    priority: f['Microsoft.VSTS.Common.Priority'] ?? 2,
    storyPoints: f['Microsoft.VSTS.Scheduling.StoryPoints'],
    originalEstimate: f['Microsoft.VSTS.Scheduling.OriginalEstimate'],
    remainingWork: f['Microsoft.VSTS.Scheduling.RemainingWork'],
    completedWork: f['Microsoft.VSTS.Scheduling.CompletedWork'],
    blocked: tags.includes(BLOCKED_TAG),
    tags,
    changedDate: f['System.ChangedDate'],
  }
}

/** Completa `projectId` subiendo por los padres hasta encontrar la épica. */
export function assignProjects(items: WorkItem[]): WorkItem[] {
  const byId = new Map(items.map((i) => [i.id, i]))

  const findEpic = (item: WorkItem): number | undefined => {
    let current: WorkItem | undefined = item
    while (current) {
      if (current.type === 'Epic') return current.id
      current = current.parentId !== undefined ? byId.get(current.parentId) : undefined
    }
    return undefined
  }

  return items.map((i) => ({ ...i, projectId: findEpic(i) }))
}

/**
 * Convierte una revisión en parte diario. Devuelve null si la revisión no es un
 * parte (por ejemplo, solo cambió el estado o el título).
 */
export function toDailyUpdate(update: AdoWorkItemUpdate): DailyUpdate | null {
  const fields = update.fields
  const completed = fields?.['Microsoft.VSTS.Scheduling.CompletedWork']
  const remaining = fields?.['Microsoft.VSTS.Scheduling.RemainingWork']
  const date = fields?.['System.ChangedDate']?.newValue
  if (!completed || !remaining || !date) return null

  return {
    id: `${update.workItemId}-${update.rev}`,
    workItemId: update.workItemId,
    authorId: update.revisedBy.id,
    date,
    hoursWorked: (completed.newValue ?? 0) - (completed.oldValue ?? 0),
    remainingAfter: remaining.newValue ?? 0,
    comment: stripHtml(fields?.['System.History']?.newValue ?? ''),
  }
}

/** Azure DevOps guarda los comentarios como HTML. */
function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, '').trim()
}

/** "2026-12-11" en hora local (para comparar días sin líos de zona horaria). */
export function toDayKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}
