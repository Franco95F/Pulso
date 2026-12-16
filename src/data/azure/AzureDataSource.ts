import type {
  DailyUpdate,
  DailyUpdateInput,
  Role,
  Sprint,
  TeamMember,
  WorkItem,
} from '../../domain/types'
import type { DataSource, WorkItemPatch } from '../DataSource'
import {
  assignProjects,
  toDailyUpdates,
  toSprint,
  toTeamMember,
  toWorkItem,
} from './mappers'
import type {
  AdoIdentityRef,
  AdoIteration,
  AdoList,
  AdoTeamMember,
  AdoWorkItem,
  AdoWorkItemUpdate,
} from './types'

/**
 * Fuente de datos real: habla con la API REST de Azure DevOps a través de un
 * proxy (/ado) que agrega el token. El navegador nunca ve el PAT.
 */

const API = 'api-version=7.1'
const BLOCKED_TAG = 'Bloqueado'

const WORK_ITEM_FIELDS = [
  'System.Id',
  'System.WorkItemType',
  'System.Title',
  'System.State',
  'System.IterationPath',
  'System.AreaPath',
  'System.ChangedDate',
  'System.AssignedTo',
  'System.Parent',
  'System.Tags',
  'Microsoft.VSTS.Common.Priority',
  'Microsoft.VSTS.Scheduling.StoryPoints',
  'Microsoft.VSTS.Scheduling.OriginalEstimate',
  'Microsoft.VSTS.Scheduling.RemainingWork',
  'Microsoft.VSTS.Scheduling.CompletedWork',
]

type PatchOperation = { op: 'add' | 'test' | 'remove'; path: string; value?: unknown }

export class AzureApiError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export interface AzureConfig {
  /** Ruta del proxy (en desarrollo, la de Vite). */
  baseUrl: string
  project: string
  team: string
  /** email (en minúsculas) → rol. */
  roles: Record<string, Role>
}

/** "ana@x.com=pm, juan@x.com=scrumMaster" → { 'ana@x.com': 'pm', ... } */
export function parseRoles(raw = ''): Record<string, Role> {
  const valid: Role[] = ['developer', 'scrumMaster', 'pm']
  return Object.fromEntries(
    raw
      .split(',')
      .map((pair) => pair.split('=').map((s) => s.trim()))
      .filter((pair): pair is [string, Role] => pair.length === 2 && valid.includes(pair[1] as Role))
      .map(([email, role]) => [email.toLowerCase(), role]),
  )
}

export class AzureDataSource implements DataSource {
  private readonly config: AzureConfig
  private readonly projectUrl: string
  /** Últimos datos leídos: sirven para armar los PATCH sin pedir todo de nuevo. */
  private team: TeamMember[] = []
  private teamIdentities = new Map<string, AdoIdentityRef>()
  private taskIds: number[] | null = null

  constructor(config: AzureConfig) {
    this.config = config
    this.projectUrl = `${config.baseUrl}/${encodeURIComponent(config.project)}`
  }

  // ---------- Lecturas ----------

  async getTeam(): Promise<TeamMember[]> {
    const { project, team } = this.config
    let identities: AdoIdentityRef[]
    try {
      const url = `${this.config.baseUrl}/_apis/projects/${encodeURIComponent(project)}/teams/${encodeURIComponent(team)}/members?${API}`
      const members = await this.request<AdoList<AdoTeamMember>>('GET', url)
      identities = members.value.map((m) => m.identity)
    } catch (error) {
      // Si el PAT no tiene permiso "Project and Team (Read)", armamos el equipo
      // con las personas asignadas a los work items.
      if (!(error instanceof AzureApiError) || ![401, 403].includes(error.status)) throw error
      const items = await this.fetchWorkItems()
      const byId = new Map<string, AdoIdentityRef>()
      for (const item of items) {
        const assigned = item.fields['System.AssignedTo']
        if (assigned) byId.set(assigned.id, assigned)
      }
      identities = [...byId.values()]
    }

    this.teamIdentities = new Map(identities.map((i) => [i.id, i]))
    this.team = identities.map((identity) => toTeamMember({ identity }, this.config.roles))
    return this.team
  }

  async getSprints(): Promise<Sprint[]> {
    const url = `${this.projectUrl}/${encodeURIComponent(this.config.team)}/_apis/work/teamsettings/iterations?${API}`
    const iterations = await this.request<AdoList<AdoIteration>>('GET', url)
    const today = new Date()
    return iterations.value
      .filter((i) => i.attributes.startDate && i.attributes.finishDate) // sprints sin fechas no sirven
      .map((i) => toSprint(i, today))
  }

  async getWorkItems(): Promise<WorkItem[]> {
    const items = (await this.fetchWorkItems()).map(toWorkItem)
    this.taskIds = items.filter((i) => i.type === 'Task').map((i) => i.id)
    return assignProjects(items)
  }

  async getDailyUpdates(workItemId?: number): Promise<DailyUpdate[]> {
    if (workItemId === undefined && this.taskIds === null) await this.getWorkItems()
    const ids = workItemId !== undefined ? [workItemId] : (this.taskIds ?? [])

    // Una llamada por tarea; en grupos de 6 para no saturar la API.
    const all: DailyUpdate[] = []
    for (let i = 0; i < ids.length; i += 6) {
      const lists = await Promise.all(
        ids.slice(i, i + 6).map((id) =>
          this.request<AdoList<AdoWorkItemUpdate>>('GET', `${this.projectUrl}/_apis/wit/workitems/${id}/updates?${API}`),
        ),
      )
      for (const list of lists) all.push(...toDailyUpdates(list.value))
    }
    return all.sort((a, b) => a.date.localeCompare(b.date))
  }

  // ---------- Escrituras ----------

  /**
   * Un parte diario = UN PATCH con horas, restante y comentario.
   * La operación "test" sobre /rev evita pisar cambios de otra persona:
   * si alguien modificó el ítem desde que lo leímos, Azure rechaza el PATCH.
   */
  async submitDailyUpdate(authorId: string, input: DailyUpdateInput): Promise<DailyUpdate> {
    const current = await this.fetchWorkItem(input.workItemId)
    const completed = current.fields['Microsoft.VSTS.Scheduling.CompletedWork'] ?? 0
    const state = input.remainingAfter === 0 ? 'Closed' : 'Active'

    const operations: PatchOperation[] = [
      { op: 'test', path: '/rev', value: current.rev },
      { op: 'add', path: '/fields/Microsoft.VSTS.Scheduling.CompletedWork', value: completed + input.hoursWorked },
      { op: 'add', path: '/fields/Microsoft.VSTS.Scheduling.RemainingWork', value: input.remainingAfter },
      { op: 'add', path: '/fields/System.History', value: `<div>${escapeHtml(input.comment.trim())}</div>` },
    ]
    if (current.fields['System.State'] !== state) {
      operations.push({ op: 'add', path: '/fields/System.State', value: state })
    }

    const updated = await this.patch(input.workItemId, operations)
    return {
      id: `${updated.id}-${updated.rev}`,
      workItemId: updated.id,
      // Ojo: con un PAT, Azure registra el cambio a nombre del dueño del token.
      authorId,
      date: updated.fields['System.ChangedDate'],
      hoursWorked: input.hoursWorked,
      remainingAfter: input.remainingAfter,
      comment: input.comment.trim(),
    }
  }

  async updateWorkItem(id: number, patch: WorkItemPatch): Promise<WorkItem> {
    const current = await this.fetchWorkItem(id)
    const operations: PatchOperation[] = [{ op: 'test', path: '/rev', value: current.rev }]

    if (patch.state) operations.push({ op: 'add', path: '/fields/System.State', value: patch.state })
    if (patch.priority !== undefined) {
      operations.push({ op: 'add', path: '/fields/Microsoft.VSTS.Common.Priority', value: patch.priority })
    }
    if (patch.assignedToId !== undefined) {
      const identity = this.teamIdentities.get(patch.assignedToId)
      if (!identity) throw new Error('La persona elegida no está en el equipo.')
      operations.push({ op: 'add', path: '/fields/System.AssignedTo', value: identity.uniqueName })
    }
    if (patch.blocked !== undefined) {
      const tags = (current.fields['System.Tags'] ?? '')
        .split(';')
        .map((t) => t.trim())
        .filter((t) => t && t !== BLOCKED_TAG)
      if (patch.blocked) tags.push(BLOCKED_TAG)
      operations.push({ op: 'add', path: '/fields/System.Tags', value: tags.join('; ') })
    }

    return toWorkItem(await this.patch(id, operations))
  }

  // ---------- Ayudantes ----------

  private async fetchWorkItems(): Promise<AdoWorkItem[]> {
    const wiql = await this.request<{ workItems: { id: number }[] }>('POST', `${this.projectUrl}/_apis/wit/wiql?${API}`, {
      query: "SELECT [System.Id] FROM workitems WHERE [System.TeamProject] = @project AND [System.State] <> 'Removed'",
    })
    const ids = wiql.workItems.map((w) => w.id)
    const items: AdoWorkItem[] = []
    for (let i = 0; i < ids.length; i += 200) {
      const batch = await this.request<AdoList<AdoWorkItem>>('POST', `${this.projectUrl}/_apis/wit/workitemsbatch?${API}`, {
        ids: ids.slice(i, i + 200),
        fields: WORK_ITEM_FIELDS,
      })
      items.push(...batch.value)
    }
    return items
  }

  private fetchWorkItem(id: number): Promise<AdoWorkItem> {
    return this.request<AdoWorkItem>('GET', `${this.projectUrl}/_apis/wit/workitems/${id}?fields=${WORK_ITEM_FIELDS.join(',')}&${API}`)
  }

  private patch(id: number, operations: PatchOperation[]): Promise<AdoWorkItem> {
    return this.request<AdoWorkItem>(
      'PATCH',
      `${this.projectUrl}/_apis/wit/workitems/${id}?${API}`,
      operations,
      'application/json-patch+json',
    )
  }

  private async request<T>(method: string, url: string, body?: unknown, contentType = 'application/json'): Promise<T> {
    const response = await fetch(url, {
      method,
      headers: { 'Content-Type': contentType, Accept: 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const text = await response.text()

    if (!response.ok) {
      if (response.status === 412 || /test operation failed/i.test(text)) {
        throw new AzureApiError(412, 'Alguien modificó este ítem recién. Recargá la página y volvé a intentar.')
      }
      const hint = STATUS_HINTS[response.status] ?? ''
      throw new AzureApiError(response.status, `Azure DevOps respondió ${response.status}. ${hint} ${text.slice(0, 200)}`.trim())
    }
    // Con un PAT inválido, Azure puede devolver la página de login (HTML) con código 203.
    if (!text.trim().startsWith('{')) {
      throw new AzureApiError(401, 'Azure DevOps no aceptó el token (¿PAT vencido o sin permisos?).')
    }
    return JSON.parse(text) as T
  }
}

/** Pistas para los errores más comunes al configurar la conexión. */
const STATUS_HINTS: Record<number, string> = {
  401: 'El token (PAT) no es válido o venció.',
  403: 'El token no tiene permiso para esta operación (necesita Work Items: Read & write).',
  404: 'Revisá VITE_AZDO_PROJECT y VITE_AZDO_TEAM en el .env, y que vite.config.ts tenga el proxy /ado.',
  502: 'El proxy no pudo conectarse con Azure DevOps. ¿Hay conexión a internet?',
  504: 'Azure DevOps tardó demasiado en responder. Probá de nuevo.',
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}
