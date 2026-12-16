import { useMemo, useState } from 'react'
import { LoadError } from '../../components/LoadError'
import { toDayKey } from '../../data/azure/mappers'
import type { WorkItem } from '../../domain/types'
import { useCurrentSprint, useDailyUpdates, useTeam, useWorkItems } from '../../hooks/queries'
import { useToday } from '../../hooks/useToday'
import { formatDate, formatHours, workdaysLeft } from '../../lib/format'
import { burndown, sprintAlerts, sprintTasks, teamStatusToday } from '../../lib/sprintMetrics'
import { HistoryDialog } from '../my-items/HistoryDialog'
import { AlertsPanel } from './AlertsPanel'
import { BurndownChart } from './BurndownChart'
import { SprintItemsTable } from './SprintItemsTable'
import { TodayStatus } from './TodayStatus'

/** Pantalla del Scrum Master: estado del equipo y del sprint. */
export function TeamPage() {
  const today = useToday()
  const sprint = useCurrentSprint()
  const team = useTeam()
  const workItems = useWorkItems()
  const updates = useDailyUpdates()
  const [openItem, setOpenItem] = useState<WorkItem | null>(null)

  const items = useMemo(() => workItems.data ?? [], [workItems.data])
  const allUpdates = useMemo(() => updates.data ?? [], [updates.data])
  const members = useMemo(() => team.data ?? [], [team.data])
  const tasks = useMemo(() => (sprint.data ? sprintTasks(items, sprint.data) : []), [items, sprint.data])

  const points = useMemo(
    () => (sprint.data ? burndown(tasks, allUpdates, sprint.data, today) : []),
    [tasks, allUpdates, sprint.data, today],
  )
  const statuses = useMemo(() => teamStatusToday(members, tasks, allUpdates, today), [members, tasks, allUpdates, today])
  const alerts = useMemo(() => sprintAlerts(tasks, allUpdates, today), [tasks, allUpdates, today])

  if (sprint.isError || team.isError || workItems.isError || updates.isError) {
    return <LoadError errors={[sprint.error, team.error, workItems.error, updates.error]} />
  }
  if (!sprint.data || team.isLoading || workItems.isLoading || updates.isLoading) {
    return <p className="text-slate-500">Cargando…</p>
  }

  const completed = tasks.reduce((sum, t) => sum + (t.completedWork ?? 0), 0)
  const remaining = tasks.reduce((sum, t) => sum + (t.remainingWork ?? 0), 0)
  const percent = completed + remaining === 0 ? 0 : Math.round((completed / (completed + remaining)) * 100)
  const todayPoint = points.find((p) => p.day === toDayKey(today))
  // Positivo = vamos atrasados respecto de la línea ideal.
  const gap = todayPoint?.actual != null ? todayPoint.actual - todayPoint.ideal : null

  const projects = items.filter((i) => i.type === 'Epic')
  const nameOf = (id?: string) => members.find((m) => m.id === id)?.displayName ?? 'Sin asignar'

  return (
    <div className="space-y-6">
      <section>
        <p className="text-sm text-slate-500">
          {sprint.data.name} · {formatDate(sprint.data.startDate)} al {formatDate(sprint.data.finishDate)} ·{' '}
          {workdaysLeft(sprint.data.finishDate, today)} días hábiles restantes
        </p>
        <h1 className="text-2xl font-semibold">Equipo</h1>
      </section>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Avance del sprint" value={`${percent}%`} />
        <Stat label="Horas restantes" value={formatHours(remaining)} />
        <Stat
          label="Contra el ideal"
          value={gap === null ? '—' : formatHours(Math.abs(gap))}
          hint={gap === null ? undefined : gap > 0 ? 'por detrás del ideal' : 'por delante del ideal'}
        />
        <Stat label="Bloqueadas" value={String(tasks.filter((t) => t.blocked).length)} />
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-xl border border-slate-200 bg-white p-4 lg:col-span-2">
          <h2 className="font-semibold">Burndown</h2>
          <p className="mb-2 text-xs text-slate-500">Horas restantes del sprint al final de cada día hábil.</p>
          <BurndownChart points={points} todayKey={toDayKey(today)} />
        </section>
        <TodayStatus statuses={statuses} today={today} />
      </div>

      <AlertsPanel alerts={alerts} today={today} nameOf={nameOf} onOpenItem={setOpenItem} />

      <SprintItemsTable tasks={tasks} team={members} projects={projects} onOpenItem={setOpenItem} />

      {openItem && <HistoryDialog item={openItem} onClose={() => setOpenItem(null)} />}
    </div>
  )
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
      {hint && <p className="text-xs text-slate-500">{hint}</p>}
    </div>
  )
}
