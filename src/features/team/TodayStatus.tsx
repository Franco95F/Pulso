import { ROLE_LABELS } from '../../domain/types'
import type { MemberStatus } from '../../lib/sprintMetrics'
import { formatDateTime, relativeDay } from '../../lib/format'

interface TodayStatusProps {
  statuses: MemberStatus[]
  today: Date
}

/** Quién cargó el parte de hoy y quién no. */
export function TodayStatus({ statuses, today }: TodayStatusProps) {
  // Solo importa quien tiene tareas en curso; los demás van al final.
  const sorted = [...statuses].sort(
    (a, b) =>
      Number(b.activeTasks > 0) - Number(a.activeTasks > 0) ||
      Number(a.loadedToday) - Number(b.loadedToday),
  )
  const pending = statuses.filter((s) => s.activeTasks > 0 && !s.loadedToday).length

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="font-semibold">Parte de hoy</h2>
        <span className="text-xs text-slate-500">
          {pending === 0 ? 'Todos al día' : `${pending} pendiente${pending > 1 ? 's' : ''}`}
        </span>
      </div>
      <ul className="divide-y divide-slate-100">
        {sorted.map(({ member, activeTasks, loadedToday, lastUpdate }) => (
          <li key={member.id} className="flex items-center justify-between gap-3 py-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-slate-900">{member.displayName}</p>
              <p className="text-xs text-slate-500">
                {ROLE_LABELS[member.role]} · {activeTasks} en curso
                {lastUpdate && (
                  <span title={formatDateTime(lastUpdate.date)}> · último parte {relativeDay(lastUpdate.date, today)}</span>
                )}
              </p>
            </div>
            {activeTasks === 0 ? (
              <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">Sin tareas en curso</span>
            ) : loadedToday ? (
              <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-800">✓ Cargado</span>
            ) : (
              <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-900">⏳ Pendiente</span>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
