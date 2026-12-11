/**
 * Tipos "crudos" de la API REST de Azure DevOps (solo los campos que usamos).
 *
 * Los JSON mock tienen exactamente esta forma, así que cuando conectemos la
 * API real solo cambia de dónde vienen los datos, no cómo se procesan.
 */

/** Referencia a una identidad (persona) tal como la devuelve Azure DevOps. */
export interface AdoIdentityRef {
  id: string
  displayName: string
  /** Normalmente el email del usuario. */
  uniqueName: string
}

/** Respuesta genérica de listas: { count, value: [...] } */
export interface AdoList<T> {
  count: number
  value: T[]
}

/** Campos de un work item. Las claves son los "reference names" de Azure DevOps. */
export interface AdoWorkItemFields {
  'System.Id': number
  'System.WorkItemType': 'Epic' | 'Feature' | 'User Story' | 'Task' | 'Bug'
  'System.Title': string
  'System.State': string
  'System.IterationPath': string
  'System.AreaPath': string
  'System.ChangedDate': string
  'System.AssignedTo'?: AdoIdentityRef
  'System.Parent'?: number
  /** Separadas por "; " (ej: "Bloqueado; Backend"). */
  'System.Tags'?: string
  'Microsoft.VSTS.Common.Priority'?: number
  'Microsoft.VSTS.Scheduling.StoryPoints'?: number
  'Microsoft.VSTS.Scheduling.OriginalEstimate'?: number
  'Microsoft.VSTS.Scheduling.RemainingWork'?: number
  'Microsoft.VSTS.Scheduling.CompletedWork'?: number
}

/** GET _apis/wit/workitemsbatch → AdoList<AdoWorkItem> */
export interface AdoWorkItem {
  id: number
  rev: number
  fields: AdoWorkItemFields
}

/** Un cambio de campo dentro de una revisión. */
export interface AdoFieldChange<T> {
  oldValue?: T
  newValue?: T
}

/**
 * GET _apis/wit/workitems/{id}/updates → AdoList<AdoWorkItemUpdate>
 *
 * Cada "parte diario" que carga la app es UN solo PATCH que cambia
 * CompletedWork, RemainingWork y agrega un comentario en System.History.
 * Por eso queda guardado como una única revisión y lo leemos de acá.
 *
 * Ojo: "revisedDate" NO es la fecha del cambio (es cuándo esa revisión fue
 * reemplazada). La fecha real está en fields['System.ChangedDate'].newValue.
 */
export interface AdoWorkItemUpdate {
  id: number
  workItemId: number
  rev: number
  revisedBy: AdoIdentityRef
  fields?: {
    'System.ChangedDate'?: AdoFieldChange<string>
    'System.State'?: AdoFieldChange<string>
    'System.History'?: AdoFieldChange<string>
    'Microsoft.VSTS.Scheduling.RemainingWork'?: AdoFieldChange<number>
    'Microsoft.VSTS.Scheduling.CompletedWork'?: AdoFieldChange<number>
  }
}

/** GET {team}/_apis/work/teamsettings/iterations → AdoList<AdoIteration> */
export interface AdoIteration {
  id: string
  name: string
  path: string
  attributes: {
    startDate: string
    finishDate: string
    timeFrame: 'past' | 'current' | 'future'
  }
}

/** GET _apis/projects/{p}/teams/{t}/members → AdoList<AdoTeamMember> */
export interface AdoTeamMember {
  identity: AdoIdentityRef
}
