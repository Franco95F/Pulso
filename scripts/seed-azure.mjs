/**
 * Carga en tu organización real de Azure DevOps los mismos datos de la demo:
 * estados, horas, partes diarios (comentarios) y la tarea bloqueada.
 *
 * Usa los JSON de src/data/mock/json como fuente, y busca cada ítem real por título.
 *
 * Uso:
 *   npm run seed:azure -- --dry-run   → solo muestra lo que haría (no escribe nada)
 *   npm run seed:azure                → aplica los cambios
 *   npm run seed:azure -- --force     → vuelve a aplicar aunque ya se haya cargado
 *
 * Necesita un archivo .env en la raíz del proyecto (ver .env.example).
 * Nota: la API no permite cambiar fechas, así que todos los partes quedan con la fecha de hoy.
 */
import { readFile } from 'node:fs/promises'

// Errores con un mensaje claro, sin el stack trace de Node.
process.on('uncaughtException', (error) => {
  console.error(`\n✗ ${error.message}`)
  process.exit(1)
})

const args = new Set(process.argv.slice(2))
const DRY_RUN = args.has('--dry-run')
const FORCE = args.has('--force')

const { AZDO_ORG, AZDO_PROJECT, AZDO_PAT, AZDO_ASSIGNEE } = process.env
const BASE_URL = process.env.AZDO_BASE_URL ?? 'https://dev.azure.com'
const API = 'api-version=7.1'

if (!AZDO_ORG || !AZDO_PROJECT || !AZDO_PAT) {
  console.error('Faltan variables en .env: AZDO_ORG, AZDO_PROJECT y AZDO_PAT son obligatorias.')
  process.exit(1)
}

const projectUrl = `${BASE_URL}/${encodeURIComponent(AZDO_ORG)}/${encodeURIComponent(AZDO_PROJECT)}`
// El PAT va como "Basic" con usuario vacío: base64(":" + PAT)
const authHeader = `Basic ${Buffer.from(`:${AZDO_PAT}`).toString('base64')}`

async function api(method, url, body, contentType = 'application/json') {
  const response = await fetch(url, {
    method,
    headers: { Authorization: authHeader, 'Content-Type': contentType, Accept: 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await response.text()
  if (!response.ok) {
    const hint =
      response.status === 401 || response.status === 203
        ? ' → Revisá que el PAT sea correcto, no esté vencido y tenga permiso Work Items (Read & write).'
        : response.status === 404
          ? ' → Revisá AZDO_ORG y AZDO_PROJECT en el .env.'
          : ''
    throw new Error(`${method} ${url} → ${response.status}${hint}\n${text.slice(0, 500)}`)
  }
  // Con un PAT inválido, Azure a veces responde 200/203 con la página de login en HTML.
  if (!text.trim().startsWith('{')) {
    throw new Error('Azure DevOps devolvió HTML en vez de JSON: el PAT probablemente es inválido o vencido.')
  }
  return JSON.parse(text)
}

const patch = (id, operations) =>
  api('PATCH', `${projectUrl}/_apis/wit/workitems/${id}?${API}`, operations, 'application/json-patch+json')

const set = (field, value) => ({ op: 'add', path: `/fields/${field}`, value })

// ---------- 1. Datos de la demo ----------
const readJson = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf-8'))
const mockItems = (await readJson('../src/data/mock/json/workitems.json')).value
const mockUpdates = await readJson('../src/data/mock/json/updates.json')

// ---------- 2. Ítems reales del proyecto ----------
console.log(`Conectando con ${projectUrl} ...`)
const wiql = await api('POST', `${projectUrl}/_apis/wit/wiql?${API}`, {
  query: `SELECT [System.Id] FROM workitems WHERE [System.TeamProject] = @project`,
})
const ids = wiql.workItems.map((w) => w.id)
if (ids.length === 0) {
  console.error('El proyecto no tiene work items. ¿Importaste el CSV?')
  process.exit(1)
}

const realItems = []
for (let i = 0; i < ids.length; i += 200) {
  const batch = await api('POST', `${projectUrl}/_apis/wit/workitemsbatch?${API}`, {
    ids: ids.slice(i, i + 200),
    fields: [
      'System.Id',
      'System.Title',
      'System.WorkItemType',
      'System.State',
      'Microsoft.VSTS.Scheduling.CompletedWork',
    ],
  })
  realItems.push(...batch.value)
}
console.log(`✓ Conexión OK: ${realItems.length} work items encontrados.\n`)

const realByTitle = new Map(realItems.map((item) => [item.fields['System.Title'], item]))

// ---------- 3. Plan de cambios ----------
let changed = 0
let skipped = 0
const missing = []

for (const mock of mockItems) {
  const title = mock.fields['System.Title']
  const real = realByTitle.get(title)
  if (!real) {
    missing.push(title)
    continue
  }

  const type = mock.fields['System.WorkItemType']
  const targetState = mock.fields['System.State']
  const label = `#${real.id} ${type}: ${title}`
  const operations = [] // lista de PATCH a aplicar, en orden

  // Si ya tiene horas cargadas, asumimos que el script ya corrió.
  const alreadySeeded = (real.fields['Microsoft.VSTS.Scheduling.CompletedWork'] ?? 0) > 0
  if (alreadySeeded && !FORCE) {
    skipped++
    continue
  }

  // Datos generales: responsable y etiquetas (ej. "Bloqueado")
  const general = []
  if (AZDO_ASSIGNEE) general.push(set('System.AssignedTo', AZDO_ASSIGNEE))
  if (mock.fields['System.Tags']) general.push(set('System.Tags', mock.fields['System.Tags']))
  if (general.length) operations.push({ description: 'responsable/etiquetas', ops: general })

  if (type === 'Task') {
    // Cada parte diario de la demo = un PATCH con horas + comentario (igual que hará la app).
    const revisions = mockUpdates[String(mock.id)]?.value ?? []
    let state = real.fields['System.State']
    for (const rev of revisions) {
      const f = rev.fields ?? {}
      const completed = f['Microsoft.VSTS.Scheduling.CompletedWork']
      const remaining = f['Microsoft.VSTS.Scheduling.RemainingWork']
      if (!completed || !remaining || completed.oldValue === undefined) continue // revisión de creación

      const ops = [
        set('Microsoft.VSTS.Scheduling.CompletedWork', completed.newValue),
        set('Microsoft.VSTS.Scheduling.RemainingWork', remaining.newValue),
        set('System.History', f['System.History']?.newValue ?? ''),
      ]
      if (state === 'New') {
        ops.push(set('System.State', 'Active'))
        state = 'Active'
      }
      operations.push({ description: `parte: ${completed.newValue - completed.oldValue} h, quedan ${remaining.newValue} h`, ops })
    }
    if (targetState === 'Closed' && state !== 'Closed') {
      operations.push({ description: 'cerrar tarea', ops: [set('System.State', 'Closed')] })
    }
  } else if (targetState !== real.fields['System.State'] && targetState !== 'New') {
    // Historias, features y épicas: pasan por Active antes de cerrarse.
    if (real.fields['System.State'] === 'New') {
      operations.push({ description: 'activar', ops: [set('System.State', 'Active')] })
    }
    if (targetState !== 'Active') {
      operations.push({ description: `estado → ${targetState}`, ops: [set('System.State', targetState)] })
    }
  }

  if (operations.length === 0) continue
  console.log(label)
  for (const op of operations) {
    console.log(`   · ${op.description}`)
    if (!DRY_RUN) await patch(real.id, op.ops)
  }
  changed++
}

// ---------- 4. Resumen ----------
console.log('')
if (missing.length) {
  console.warn(`⚠ ${missing.length} ítems de la demo no se encontraron por título en Azure:`)
  for (const t of missing) console.warn(`   - ${t}`)
}
if (skipped) console.log(`↷ ${skipped} ítems ya tenían horas cargadas y se saltearon (usá --force para repetir).`)
console.log(
  DRY_RUN
    ? `Simulación terminada: se modificarían ${changed} ítems. Corré sin --dry-run para aplicar.`
    : `✓ Listo: ${changed} ítems actualizados.`,
)
