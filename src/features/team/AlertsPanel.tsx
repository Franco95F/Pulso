import type { WorkItem } from '../../domain/types'
import type { AlertKind, SprintAlert } from '../../lib/sprintMetrics'
import { relativeDay } from '../../lib/format'

const KIND_STYLES: Record<AlertKind, { label: string; icon: string; className: string }> = {
  blocked: { label: 'Bloqueada', icon: '⛔', className: 'bg-red-100 text-red-800' },
  stale: { label: 'Sin novedades', icon: '⏸', className: 'bg-amber-100 text-amber-900' },
  reestimate: { label: 'Reestimación', icon: '↗', className: 'bg-violet-100 text-violet-800' },
}

interface AlertsPanelProps {
  alerts: SprintAlert[]
  today: Date
  nameOf: (id?: string) => string
  onOpenItem: (item: WorkItem) => void
}

/** Bloqueos, tareas quietas y reestimaciones: lo que conviene hablar en la daily. */
export function AlertsPanel({ alerts, today, nameOf, onOpenItem }: AlertsPanelProps) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4">
      <h2 className="mb-3 font-semibold">Alertas</h2>
      {alerts.length === 0 ? (
        <p className="text-sm text-slate-500">Nada para revisar. 🎉</p>
      ) : (
        <ul className="space-y-2">
          {alerts.map((alert, index) => {
            const style = KIND_STYLES[alert.kind]
            return (
              <li key={`${alert.kind}-${alert.item.id}-${index}`}>
                <button
                  type="button"
                  onClick={() => onOpenItem(alert.item)}
                  className="w-full rounded-lg border border-slate-200 p-3 text-left hover:border-slate-300 hover:bg-slate-50"
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className={`rounded-full px-2 py-0.5 font-medium ${style.className}`}>
                      <span aria-hidden="true">{style.icon}</span> {style.label}
                    </span>
                    <span className="text-slate-500">
                      {nameOf(alert.item.assignedToId)}
                      {alert.date && ` · ${relativeDay(alert.date, today)}`}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-medium text-slate-900">
                    #{alert.item.id} {alert.item.title}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600">{alert.detail}</p>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
