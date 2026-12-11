/**
 * Pantalla de PRUEBA: sirve para ver que los datos y los permisos funcionan.
 * Después la reemplazamos por la interfaz real.
 */
import { useEffect, useMemo, useState } from 'react'
import { MockDataSource } from './data/mock/MockDataSource'
import { toDayKey } from './data/azure/mappers'
import { can } from './domain/permissions'
import { ROLE_LABELS } from './domain/types'
import type { DailyUpdate, Sprint, TeamMember, WorkItem } from './domain/types'

const dataSource = new MockDataSource()

export default function App() {
  const [team, setTeam] = useState<TeamMember[]>([])
  const [sprints, setSprints] = useState<Sprint[]>([])
  const [items, setItems] = useState<WorkItem[]>([])
  const [updates, setUpdates] = useState<DailyUpdate[]>([])
  const [userId, setUserId] = useState<string>()

  useEffect(() => {
    Promise.all([
      dataSource.getTeam(),
      dataSource.getSprints(),
      dataSource.getWorkItems(),
      dataSource.getDailyUpdates(),
    ]).then(([t, s, i, u]) => {
      setTeam(t)
      setSprints(s)
      setItems(i)
      setUpdates(u)
      setUserId(t.find((m) => m.role === 'developer')?.id)
    })
  }, [])

  const user = team.find((m) => m.id === userId)
  const sprint = sprints.find((s) => s.timeFrame === 'current')
  const nameOf = (id?: string) => team.find((m) => m.id === id)?.displayName ?? '—'

  const tasks = useMemo(
    () => items.filter((i) => i.type === 'Task' && i.sprintPath === sprint?.path),
    [items, sprint],
  )
  const projects = items.filter((i) => i.type === 'Epic')

  const todayKey = toDayKey(new Date())
  const loadedToday = new Set(
    updates.filter((u) => toDayKey(new Date(u.date)) === todayKey).map((u) => u.authorId),
  )
  const withActiveWork = new Set(tasks.filter((t) => t.state === 'Active').map((t) => t.assignedToId))
  const missing = team.filter((m) => withActiveWork.has(m.id) && !loadedToday.has(m.id))

  if (!user || !sprint) return <p style={{ padding: 24 }}>Cargando datos de la demo…</p>

  return (
    <main style={{ maxWidth: 1000, margin: '0 auto', padding: 24, fontFamily: 'system-ui', textAlign: 'left' }}>
      <h1 style={{ fontSize: 24 }}>Pantalla de prueba de datos</h1>

      <label>
        Ver como:{' '}
        <select value={userId} onChange={(e) => setUserId(e.target.value)}>
          {team.map((m) => (
            <option key={m.id} value={m.id}>
              {m.displayName} ({ROLE_LABELS[m.role]})
            </option>
          ))}
        </select>
      </label>

      <p>
        <strong>{sprint.name}</strong> (en curso): {sprint.startDate.slice(0, 10)} al{' '}
        {sprint.finishDate.slice(0, 10)}
      </p>

      {can(user, 'team.viewMissingUpdates') ? (
        <p style={{ background: '#fff4e5', padding: 8, borderRadius: 6, color: '#222' }}>
          Sin parte de hoy: {missing.map((m) => m.displayName).join(', ') || 'nadie 🎉'}
        </p>
      ) : (
        <p style={{ color: '#888' }}>(Tu rol no ve quién falta cargar el parte.)</p>
      )}

      {projects.map((project) => {
        const projectTasks = tasks.filter((t) => t.projectId === project.id)
        if (projectTasks.length === 0) return null
        return (
          <section key={project.id}>
            <h2 style={{ fontSize: 18 }}>{project.title}</h2>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ textAlign: 'left' }}>
                  <th>Tarea</th><th>Asignada a</th><th>Estado</th>
                  <th>Hecho</th><th>Resta</th><th>¿Puedo cargar parte?</th>
                </tr>
              </thead>
              <tbody>
                {projectTasks.map((t) => (
                  <tr key={t.id} style={{ borderTop: '1px solid #ddd' }}>
                    <td>{t.blocked && '⛔ '}{t.title}</td>
                    <td>{nameOf(t.assignedToId)}</td>
                    <td>{t.state}</td>
                    <td>{t.completedWork ?? 0} h</td>
                    <td>{t.remainingWork ?? 0} h</td>
                    <td>{can(user, 'dailyUpdate.create', t) ? 'Sí' : 'No'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )
      })}
    </main>
  )
}
