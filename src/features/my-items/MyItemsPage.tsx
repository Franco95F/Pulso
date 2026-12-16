import { useEffect, useMemo, useState } from 'react'
import { LoadError } from '../../components/LoadError'
import { toDayKey } from '../../data/azure/mappers'
import { can } from '../../domain/permissions'
import type { DailyUpdate, WorkItem, WorkItemState } from '../../domain/types'
import { useCurrentSprint, useDailyUpdates, useWorkItems } from '../../hooks/queries'
import { useToday } from '../../hooks/useToday'
import { formatDate, formatHours, workdaysLeft } from '../../lib/format'
import { useCurrentUser } from '../../state/currentUser'
import { DailyUpdateDialog } from './DailyUpdateDialog'
import { HistoryDialog } from './HistoryDialog'
import { WorkItemCard } from './WorkItemCard'

/** Orden dentro de cada proyecto: primero lo que está en curso. */
const STATE_ORDER: Record<WorkItemState, number> = { Active: 0, New: 1, Resolved: 2, Closed: 3, Removed: 4 }

type OpenDialog = { kind: 'update' | 'history'; item: WorkItem } | null

export function MyItemsPage() {
  const { user } = useCurrentUser()
  const sprint = useCurrentSprint()
  const workItems = useWorkItems()
  const updates = useDailyUpdates()
  const today = useToday()

  const [dialog, setDialog] = useState<OpenDialog>(null)
  const [hideClosed, setHideClosed] = useState(false)
  // Id de la persona que acaba de guardar un parte (para no mostrar el aviso a otra).
  const [savedBy, setSavedBy] = useState<string | null>(null)

  useEffect(() => {
    if (!savedBy) return
    const timer = setTimeout(() => setSavedBy(null), 3000)
    return () => clearTimeout(timer)
  }, [savedBy])

  const allItems = useMemo(() => workItems.data ?? [], [workItems.data])
  const byId = useMemo(() => new Map(allItems.map((i) => [i.id, i])), [allItems])

  const myTasks = useMemo(
    () =>
      allItems.filter(
        (i) => i.type === 'Task' && i.sprintPath === sprint.data?.path && i.assignedToId === user?.id,
      ),
    [allItems, sprint.data, user],
  )

  /** Último parte de cada ítem (los partes vienen ordenados por fecha). */
  const lastUpdateByItem = useMemo(() => {
    const map = new Map<number, DailyUpdate>()
    for (const u of updates.data ?? []) map.set(u.workItemId, u)
    return map
  }, [updates.data])

  if (workItems.isError || sprint.isError || updates.isError) {
    return <LoadError errors={[workItems.error, sprint.error, updates.error]} />
  }
  if (!user || !sprint.data || workItems.isLoading || updates.isLoading) {
    return <p className="text-slate-500">Cargando…</p>
  }

  const todayKey = toDayKey(today)
  const loadedToday = (updates.data ?? []).some(
    (u) => u.authorId === user.id && toDayKey(new Date(u.date)) === todayKey,
  )
  const hasActiveWork = myTasks.some((t) => t.state === 'Active')
  const completed = myTasks.reduce((sum, t) => sum + (t.completedWork ?? 0), 0)
  const remaining = myTasks.reduce((sum, t) => sum + (t.remainingWork ?? 0), 0)
  const openCount = myTasks.filter((t) => t.state !== 'Closed').length

  const visible = myTasks
    .filter((t) => !(hideClosed && t.state === 'Closed'))
    .sort((a, b) => STATE_ORDER[a.state] - STATE_ORDER[b.state] || a.priority - b.priority)

  const projectIds = [...new Set(visible.map((t) => t.projectId))]

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500">
            {sprint.data.name} · {formatDate(sprint.data.startDate)} al {formatDate(sprint.data.finishDate)} ·{' '}
            {workdaysLeft(sprint.data.finishDate, today)} días hábiles restantes
          </p>
          <h1 className="text-2xl font-semibold">Hola, {user.displayName.split(' ')[0]}</h1>
        </div>
        {hasActiveWork &&
          (loadedToday ? (
            <p className="rounded-full bg-emerald-100 px-3 py-1 text-sm text-emerald-800">✓ Parte de hoy cargado</p>
          ) : (
            <p className="rounded-full bg-amber-100 px-3 py-1 text-sm text-amber-900">
              Todavía no cargaste el parte de hoy
            </p>
          ))}
      </section>

      <section className="grid grid-cols-3 gap-3">
        <Stat label="Tareas abiertas" value={String(openCount)} />
        <Stat label="Horas hechas" value={formatHours(completed)} />
        <Stat label="Horas restantes" value={formatHours(remaining)} />
      </section>

      {savedBy === user.id && (
        <p role="status" className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          Parte guardado.
        </p>
      )}

      {myTasks.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500">
          No tenés tareas asignadas en este sprint.
        </p>
      ) : (
        <>
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={hideClosed} onChange={(e) => setHideClosed(e.target.checked)} />
            Ocultar tareas cerradas
          </label>

          {projectIds.map((projectId) => (
            <section key={projectId ?? 'sin-proyecto'}>
              <h2 className="mb-3 text-sm font-semibold tracking-wide text-slate-500 uppercase">
                {projectId !== undefined ? byId.get(projectId)?.title : 'Sin proyecto'}
              </h2>
              <div className="grid gap-3 md:grid-cols-2">
                {visible
                  .filter((t) => t.projectId === projectId)
                  .map((task) => (
                    <WorkItemCard
                      key={task.id}
                      item={task}
                      today={today}
                      storyTitle={task.parentId !== undefined ? byId.get(task.parentId)?.title : undefined}
                      lastUpdate={lastUpdateByItem.get(task.id)}
                      canUpdate={can(user, 'dailyUpdate.create', task)}
                      onUpdate={() => setDialog({ kind: 'update', item: task })}
                      onShowHistory={() => setDialog({ kind: 'history', item: task })}
                    />
                  ))}
              </div>
            </section>
          ))}
        </>
      )}

      {dialog?.kind === 'update' && (
        <DailyUpdateDialog
          item={dialog.item}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null)
            setSavedBy(user.id)
          }}
        />
      )}
      {dialog?.kind === 'history' && <HistoryDialog item={dialog.item} onClose={() => setDialog(null)} />}
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
    </div>
  )
}
