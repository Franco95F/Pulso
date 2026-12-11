import type {
  DailyUpdate,
  DailyUpdateInput,
  Role,
  Sprint,
  TeamMember,
  WorkItem,
} from '../../domain/types'
import type { DataSource, WorkItemPatch } from '../DataSource'
import type {
  AdoIteration,
  AdoList,
  AdoTeamMember,
  AdoWorkItem,
  AdoWorkItemUpdate,
} from '../azure/types'
import {
  assignProjects,
  toDailyUpdate,
  toSprint,
  toTeamMember,
  toWorkItem,
} from '../azure/mappers'

import iterationsJson from './json/iterations.json'
import rolesJson from './json/roles.json'
import teamJson from './json/team-members.json'
import updatesJson from './json/updates.json'
import workItemsJson from './json/workitems.json'

/** El día que representan los mocks: Sprint 2 en curso, viernes de la primera semana. */
const MOCK_TODAY = '2026-12-11'
const DAY_MS = 24 * 60 * 60 * 1000
const ISO_DATE = /^\d{4}-\d{2}-\d{2}T/

/**
 * Corre todas las fechas para que "hoy" en los mocks coincida con el día real.
 * Así la demo siempre tiene un sprint en curso, sin importar cuándo se mire.
 * (Puede hacer que algún parte caiga en fin de semana; para una demo no importa.)
 */
function rebaseDates<T>(data: T, offsetMs: number): T {
  if (typeof data === 'string') {
    return (ISO_DATE.test(data) ? new Date(Date.parse(data) + offsetMs).toISOString() : data) as T
  }
  if (Array.isArray(data)) return data.map((d) => rebaseDates(d, offsetMs)) as T
  if (data && typeof data === 'object') {
    return Object.fromEntries(
      Object.entries(data).map(([k, v]) => [k, rebaseDates(v, offsetMs)]),
    ) as T
  }
  return data
}

/** Días enteros entre MOCK_TODAY y hoy (en hora local). */
function daysSinceMockToday(today: Date): number {
  const [y, m, d] = MOCK_TODAY.split('-').map(Number)
  const mockDay = new Date(y, m - 1, d)
  const realDay = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  return Math.round((realDay.getTime() - mockDay.getTime()) / DAY_MS)
}

/** Simula la latencia de red para que se vean los estados de carga. */
const delay = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms))

export class MockDataSource implements DataSource {
  private team: TeamMember[]
  private sprints: Sprint[]
  private workItems: WorkItem[]
  private updates: DailyUpdate[]
  private readonly today: Date

  constructor(today: Date = new Date()) {
    this.today = today
    const offset = daysSinceMockToday(today) * DAY_MS
    const roles = rolesJson as Record<string, Role>

    const team = teamJson as AdoList<AdoTeamMember>
    const iterations = rebaseDates(iterationsJson as AdoList<AdoIteration>, offset)
    const items = rebaseDates(workItemsJson as unknown as AdoList<AdoWorkItem>, offset)
    const updates = rebaseDates(
      updatesJson as unknown as Record<string, AdoList<AdoWorkItemUpdate>>,
      offset,
    )

    this.team = team.value.map((m) => toTeamMember(m, roles))
    this.sprints = iterations.value.map((i) => toSprint(i, today))
    this.workItems = assignProjects(items.value.map(toWorkItem))
    this.updates = Object.values(updates)
      .flatMap((list) => list.value)
      .map(toDailyUpdate)
      .filter((u): u is DailyUpdate => u !== null)
      .sort((a, b) => a.date.localeCompare(b.date))
  }

  async getTeam() {
    await delay()
    return [...this.team]
  }

  async getSprints() {
    await delay()
    return [...this.sprints]
  }

  async getWorkItems() {
    await delay()
    return [...this.workItems]
  }

  async getDailyUpdates(workItemId?: number) {
    await delay()
    return workItemId === undefined
      ? [...this.updates]
      : this.updates.filter((u) => u.workItemId === workItemId)
  }

  async submitDailyUpdate(authorId: string, input: DailyUpdateInput) {
    await delay()
    const item = this.findItem(input.workItemId)

    const update: DailyUpdate = {
      id: `${item.id}-${Date.now()}`,
      workItemId: item.id,
      authorId,
      date: new Date().toISOString(),
      hoursWorked: input.hoursWorked,
      remainingAfter: input.remainingAfter,
      comment: input.comment.trim(),
    }
    this.updates.push(update)

    // Lo mismo que haría el PATCH real sobre el work item.
    this.replaceItem({
      ...item,
      completedWork: (item.completedWork ?? 0) + input.hoursWorked,
      remainingWork: input.remainingAfter,
      state: input.remainingAfter === 0 ? 'Closed' : 'Active',
      changedDate: update.date,
    })
    return update
  }

  async updateWorkItem(id: number, patch: WorkItemPatch) {
    await delay()
    const item = this.findItem(id)
    const updated: WorkItem = { ...item, ...patch, changedDate: new Date().toISOString() }

    if (patch.blocked !== undefined) {
      const others = item.tags.filter((t) => t !== 'Bloqueado')
      updated.tags = patch.blocked ? [...others, 'Bloqueado'] : others
    }
    this.replaceItem(updated)
    return updated
  }

  /** Fecha que la demo considera "hoy" (útil para tests). */
  getToday() {
    return this.today
  }

  private findItem(id: number) {
    const item = this.workItems.find((i) => i.id === id)
    if (!item) throw new Error(`No existe el work item ${id}`)
    return item
  }

  private replaceItem(item: WorkItem) {
    this.workItems = this.workItems.map((i) => (i.id === item.id ? item : i))
  }
}
