import { HoursBar } from '../../components/HoursBar'
import type { DailyUpdate, WorkItem } from '../../domain/types'
import { daysAgo, relativeDay, STATE_LABELS, STATE_STYLES } from '../../lib/format'

/** Días sin novedad a partir de los cuales una tarea en curso se marca como "quieta". */
export const STALE_AFTER_DAYS = 2

interface WorkItemCardProps {
  item: WorkItem
  today: Date
  storyTitle?: string
  lastUpdate?: DailyUpdate
  canUpdate: boolean
  onUpdate: () => void
  onShowHistory: () => void
}

export function WorkItemCard({
  item,
  today,
  storyTitle,
  lastUpdate,
  canUpdate,
  onUpdate,
  onShowHistory,
}: WorkItemCardProps) {
  const lastActivity = lastUpdate?.date ?? item.changedDate
  const idleDays = daysAgo(lastActivity, today)
  const isStale = item.state === 'Active' && idleDays > STALE_AFTER_DAYS
  const isClosed = item.state === 'Closed'

  return (
    <article
      className={`min-w-0 rounded-xl border bg-white p-4 shadow-sm ${
        isClosed ? 'border-slate-200 opacity-70' : 'border-slate-200'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          {storyTitle && <p className="truncate text-xs text-slate-500">{storyTitle}</p>}
          <h3 className="font-medium text-slate-900">
            <span className="mr-1 text-slate-400">#{item.id}</span>
            {item.title}
          </h3>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {item.blocked && (
            <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-800">
              Bloqueada
            </span>
          )}
          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATE_STYLES[item.state]}`}>
            {STATE_LABELS[item.state]}
          </span>
        </div>
      </div>

      <div className="mt-3">
        <HoursBar completed={item.completedWork ?? 0} remaining={item.remainingWork ?? 0} />
      </div>

      {isStale && (
        <p className="mt-3 rounded-md bg-amber-50 px-2 py-1 text-xs text-amber-800">
          Sin novedades {relativeDay(lastActivity, today)}. ¿Sigue en curso?
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="min-w-0 flex-1 truncate text-xs text-slate-500">
          {lastUpdate ? (
            <>
              Último parte {relativeDay(lastUpdate.date, today)}: <span className="italic">“{lastUpdate.comment}”</span>
            </>
          ) : (
            'Todavía sin partes'
          )}
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onShowHistory}
            className="rounded-md px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100"
          >
            Historial
          </button>
          {canUpdate && !isClosed && (
            <button
              type="button"
              onClick={onUpdate}
              className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
            >
              Cargar parte
            </button>
          )}
        </div>
      </div>
    </article>
  )
}
