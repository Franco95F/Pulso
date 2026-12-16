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
 * Convierte las revisiones de UN work item en partes diarios.
 *
 * Una revisión es un parte si sumó horas completadas. Azure solo incluye en cada
 * revisión los campos que cambiaron: si el restante no cambió, no viene. Por eso
 * recorremos las revisiones en orden y vamos recordando el último restante conocido.
 */
export function toDailyUpdates(updates: AdoWorkItemUpdate[]): DailyUpdate[] {
  const result: DailyUpdate[] = []
  let remaining = 0

  for (const update of [...updates].sort((a, b) => a.rev - b.rev)) {
    const fields = update.fields
    const remainingChange = fields?.['Microsoft.VSTS.Scheduling.RemainingWork']
    if (remainingChange?.newValue !== undefined) remaining = remainingChange.newValue

    const completed = fields?.['Microsoft.VSTS.Scheduling.CompletedWork']
    const date = fields?.['System.ChangedDate']?.newValue
    const hoursWorked = (completed?.newValue ?? 0) - (completed?.oldValue ?? 0)
    if (!completed || !date || hoursWorked <= 0) continue

    result.push({
      id: `${update.workItemId}-${update.rev}`,
      workItemId: update.workItemId,
      authorId: update.revisedBy.id,
      date,
      hoursWorked,
      remainingAfter: remaining,
      comment: htmlToText(fields?.['System.History']?.newValue ?? ''),
    })
  }
  return result
}

const HTML_ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&nbsp;': ' ',
}

/** Azure DevOps guarda los comentarios como HTML: lo pasamos a texto plano. */
function htmlToText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (entity) => HTML_ENTITIES[entity])
    .trim()
}

/** "2026-12-11" en hora local (para comparar días sin líos de zona horaria). */
export function toDayKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}
