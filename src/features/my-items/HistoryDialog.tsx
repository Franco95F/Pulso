import { Dialog } from '../../components/Dialog'
import type { WorkItem } from '../../domain/types'
import { useDailyUpdates } from '../../hooks/queries'
import { formatDateTime, formatHours } from '../../lib/format'
import { useCurrentUser } from '../../state/currentUser'

interface HistoryDialogProps {
  item: WorkItem
  onClose: () => void
}

/** Todos los partes de un ítem, del más nuevo al más viejo. */
export function HistoryDialog({ item, onClose }: HistoryDialogProps) {
  const { team } = useCurrentUser()
  const { data: updates = [], isLoading } = useDailyUpdates(item.id)
  const nameOf = (id: string) => team.find((m) => m.id === id)?.displayName ?? 'Alguien'

  // Reestimación = el restante SUBIÓ respecto del parte anterior (o de la estimación original).
  const rows = updates.map((update, index) => {
    const before = index === 0 ? (item.originalEstimate ?? 0) : updates[index - 1].remainingAfter
    return { update, reestimated: update.remainingAfter > before }
  })

  return (
    <Dialog open onClose={onClose} title="Historial de novedades" description={`#${item.id} · ${item.title}`}>
      {isLoading ? (
        <p className="text-sm text-slate-500">Cargando…</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-slate-500">Esta tarea todavía no tiene partes.</p>
      ) : (
        <ol className="max-h-[60vh] space-y-3 overflow-y-auto pr-1">
          {[...rows].reverse().map(({ update, reestimated }) => (
            <li key={update.id} className="rounded-lg border border-slate-200 p-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs text-slate-500">
                <span className="font-medium text-slate-700">{nameOf(update.authorId)}</span>
                <time dateTime={update.date}>{formatDateTime(update.date)}</time>
              </div>
              <p className="mt-1 text-sm text-slate-900">{update.comment}</p>
              <p className="mt-1 text-xs text-slate-500">
                +{formatHours(update.hoursWorked)} · quedan {formatHours(update.remainingAfter)}
                {reestimated && (
                  <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-amber-800">reestimación</span>
                )}
              </p>
            </li>
          ))}
        </ol>
      )}
      {item.originalEstimate !== undefined && (
        <p className="mt-4 text-xs text-slate-500">Estimación original: {formatHours(item.originalEstimate)}</p>
      )}
    </Dialog>
  )
}
