import { toDayKey } from '../data/azure/mappers'
import type { DailyUpdate, Sprint, TeamMember, WorkItem } from '../domain/types'

/**
 * Cálculos del sprint para la pantalla Equipo. Son funciones puras (sin React):
 * fáciles de probar y de reutilizar.
 */

/** Días sin novedad a partir de los cuales una tarea en curso se marca como "quieta". */
export const STALE_AFTER_DAYS = 2

/** Las tareas (no historias ni épicas) del sprint. */
export function sprintTasks(items: WorkItem[], sprint: Sprint): WorkItem[] {
  return items.filter((i) => i.type === 'Task' && i.sprintPath === sprint.path)
}

/** Días hábiles del sprint como "AAAA-MM-DD". */
export function sprintWorkdays(sprint: Sprint): string[] {
  const days: string[] = []
  const day = new Date(`${sprint.startDate.slice(0, 10)}T12:00:00`)
  const end = new Date(`${sprint.finishDate.slice(0, 10)}T12:00:00`)
  while (day <= end) {
    const weekday = day.getDay()
    if (weekday !== 0 && weekday !== 6) days.push(toDayKey(day))
    day.setDate(day.getDate() + 1)
  }
  return days
}

export interface BurndownPoint {
  day: string
  /** Horas que deberían quedar si el equipo avanzara parejo. */
  ideal: number
  /** Horas que realmente quedaban al final del día (null = día futuro). */
  actual: number | null
}

/**
 * Burndown en horas. Para cada día, el restante de cada tarea es el de su último
 * parte hasta ese día (o la estimación original, si todavía no tenía partes).
 */
export function burndown(
  tasks: WorkItem[],
  updates: DailyUpdate[],
  sprint: Sprint,
  today: Date,
): BurndownPoint[] {
  const days = sprintWorkdays(sprint)
  const todayKey = toDayKey(today)
  const taskIds = new Set(tasks.map((t) => t.id))

  // Partes de estas tareas, agrupados por tarea y en orden cronológico.
  const updatesByTask = new Map<number, DailyUpdate[]>()
  for (const u of [...updates].sort((a, b) => a.date.localeCompare(b.date))) {
    if (!taskIds.has(u.workItemId)) continue
    const list = updatesByTask.get(u.workItemId) ?? []
    list.push(u)
    updatesByTask.set(u.workItemId, list)
  }

  const initial = (t: WorkItem) => t.originalEstimate ?? t.remainingWork ?? 0
  const total = tasks.reduce((sum, t) => sum + initial(t), 0)
  const lastIndex = Math.max(days.length - 1, 1)

  return days.map((day, index) => {
    const ideal = Math.round(total * (1 - index / lastIndex) * 10) / 10
    if (day > todayKey) return { day, ideal, actual: null }

    const actual = tasks.reduce((sum, task) => {
      const upToDay = (updatesByTask.get(task.id) ?? []).filter(
        (u) => toDayKey(new Date(u.date)) <= day,
      )
      const last = upToDay[upToDay.length - 1]
      return sum + (last ? last.remainingAfter : initial(task))
    }, 0)
    return { day, ideal, actual }
  })
}

export interface MemberStatus {
  member: TeamMember
  activeTasks: number
  loadedToday: boolean
  lastUpdate?: DailyUpdate
}

/** Para cada persona: si tiene tareas en curso y si ya cargó el parte de hoy. */
export function teamStatusToday(
  team: TeamMember[],
  tasks: WorkItem[],
  updates: DailyUpdate[],
  today: Date,
): MemberStatus[] {
  const todayKey = toDayKey(today)
  return team.map((member) => {
    const mine = updates.filter((u) => u.authorId === member.id)
    return {
      member,
      activeTasks: tasks.filter((t) => t.assignedToId === member.id && t.state === 'Active').length,
      loadedToday: mine.some((u) => toDayKey(new Date(u.date)) === todayKey),
      lastUpdate: mine.reduce<DailyUpdate | undefined>(
        (latest, u) => (!latest || u.date > latest.date ? u : latest),
        undefined,
      ),
    }
  })
}

export type AlertKind = 'blocked' | 'stale' | 'reestimate'

export interface SprintAlert {
  kind: AlertKind
  item: WorkItem
  detail: string
  date?: string
}

/** Lo que el Scrum Master debería mirar antes de la daily. */
export function sprintAlerts(tasks: WorkItem[], updates: DailyUpdate[], today: Date): SprintAlert[] {
  const alerts: SprintAlert[] = []
  const todayKey = toDayKey(today)
  const dayMs = 24 * 60 * 60 * 1000

  for (const task of tasks) {
    const history = updates
      .filter((u) => u.workItemId === task.id)
      .sort((a, b) => a.date.localeCompare(b.date))
    const last = history[history.length - 1]

    if (task.blocked) {
      alerts.push({ kind: 'blocked', item: task, detail: last?.comment ?? 'Sin motivo cargado', date: last?.date })
    } else if (task.state === 'Active') {
      const since = last?.date ?? task.changedDate
      const idle = Math.round(
        (new Date(`${todayKey}T00:00:00`).getTime() -
          new Date(`${toDayKey(new Date(since))}T00:00:00`).getTime()) /
          dayMs,
      )
      if (idle > STALE_AFTER_DAYS) {
        alerts.push({ kind: 'stale', item: task, detail: `${idle} días sin novedades`, date: since })
      }
    }

    // Reestimación = el restante subió respecto del parte anterior.
    history.forEach((u, i) => {
      const before = i === 0 ? (task.originalEstimate ?? 0) : history[i - 1].remainingAfter
      if (u.remainingAfter > before) {
        alerts.push({
          kind: 'reestimate',
          item: task,
          detail: `El restante subió de ${before} h a ${u.remainingAfter} h: “${u.comment}”`,
          date: u.date,
        })
      }
    })
  }

  const order: Record<AlertKind, number> = { blocked: 0, stale: 1, reestimate: 2 }
  return alerts.sort((a, b) => order[a.kind] - order[b.kind] || (b.date ?? '').localeCompare(a.date ?? ''))
}
