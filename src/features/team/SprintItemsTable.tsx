import { useState } from 'react'
import type { TeamMember, WorkItem, WorkItemState } from '../../domain/types'
import { formatHours, STATE_LABELS, STATE_STYLES } from '../../lib/format'
import { getProgressTone, TONE_STYLES } from '../../lib/progress'

interface SprintItemsTableProps {
  tasks: WorkItem[]
  team: TeamMember[]
  projects: WorkItem[]
  onOpenItem: (item: WorkItem) => void
}

const ALL = 'all'

/** Todas las tareas del sprint, filtrables por persona, proyecto y estado. */
export function SprintItemsTable({ tasks, team, projects, onOpenItem }: SprintItemsTableProps) {
  const [person, setPerson] = useState(ALL)
  const [project, setProject] = useState(ALL)
  const [state, setState] = useState<WorkItemState | typeof ALL>(ALL)

  const nameOf = (id?: string) => team.find((m) => m.id === id)?.displayName ?? 'Sin asignar'
  const states = [...new Set(tasks.map((t) => t.state))]

  const filtered = tasks.filter(
    (t) =>
      (person === ALL || t.assignedToId === person) &&
      (project === ALL || String(t.projectId) === project) &&
      (state === ALL || t.state === state),
  )

  const selectClass = 'rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm'

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">Tareas del sprint</h2>
        {/* Filtros en una sola fila, arriba de la tabla */}
        <div className="flex flex-wrap gap-2">
          <select aria-label="Filtrar por persona" value={person} onChange={(e) => setPerson(e.target.value)} className={selectClass}>
            <option value={ALL}>Todas las personas</option>
            {team.map((m) => (
              <option key={m.id} value={m.id}>{m.displayName}</option>
            ))}
          </select>
          <select aria-label="Filtrar por proyecto" value={project} onChange={(e) => setProject(e.target.value)} className={selectClass}>
            <option value={ALL}>Todos los proyectos</option>
            {projects.map((p) => (
              <option key={p.id} value={String(p.id)}>{p.title}</option>
            ))}
          </select>
          <select
            aria-label="Filtrar por estado"
            value={state}
            onChange={(e) => setState(e.target.value as WorkItemState | typeof ALL)}
            className={selectClass}
          >
            <option value={ALL}>Todos los estados</option>
            {states.map((s) => (
              <option key={s} value={s}>{STATE_LABELS[s]}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="text-xs text-slate-500">
            <tr>
              <th className="py-2 font-medium">Tarea</th>
              <th className="py-2 font-medium">Persona</th>
              <th className="py-2 font-medium">Estado</th>
              <th className="py-2 font-medium">Avance</th>
              <th className="py-2 text-right font-medium">Restante</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((t) => {
              const done = t.completedWork ?? 0
              const left = t.remainingWork ?? 0
              const percent = done + left === 0 ? 0 : Math.round((done / (done + left)) * 100)
              return (
                <tr
                  key={t.id}
                  onClick={() => onOpenItem(t)}
                  className="cursor-pointer border-t border-slate-100 hover:bg-slate-50"
                >
                  <td className="py-2 pr-3">
                    <button type="button" className="text-left hover:underline">
                      <span className="text-slate-400">#{t.id}</span> {t.title}
                    </button>
                    {t.blocked && <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-xs text-red-800">Bloqueada</span>}
                  </td>
                  <td className="py-2 pr-3 whitespace-nowrap text-slate-700">{nameOf(t.assignedToId)}</td>
                  <td className="py-2 pr-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATE_STYLES[t.state]}`}>
                      {STATE_LABELS[t.state]}
                    </span>
                  </td>
                  <td className="py-2 pr-3">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-200">
                        <div
                          className={`h-full rounded-full ${TONE_STYLES[getProgressTone(percent, t.blocked)]}`}
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                      <span className="text-xs text-slate-500">{percent}%</span>
                    </div>
                  </td>
                  <td className="py-2 text-right whitespace-nowrap">{formatHours(left)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {filtered.length === 0 && <p className="py-6 text-center text-sm text-slate-500">No hay tareas con esos filtros.</p>}
      </div>
    </section>
  )
}
