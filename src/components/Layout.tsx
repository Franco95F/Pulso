import { NavLink, Outlet } from 'react-router'
import { isAzureMode } from '../data/instance'
import { can } from '../domain/permissions'
import type { Action } from '../domain/permissions'
import { ROLE_LABELS } from '../domain/types'
import { useCurrentUser } from '../state/currentUser'

/** Secciones del menú. Cada una se muestra solo si el rol tiene el permiso. */
const NAV_ITEMS: { to: string; label: string; requires: Action }[] = [
  { to: '/', label: 'Mis ítems', requires: 'workItem.view' },
  { to: '/equipo', label: 'Equipo', requires: 'team.viewMissingUpdates' },
  { to: '/proyectos', label: 'Proyectos', requires: 'project.viewSummary' },
]

export function Layout() {
  const { user, team, setUserId } = useCurrentUser()

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {isAzureMode ? (
        <div className="bg-emerald-100 px-4 py-1.5 text-center text-xs text-emerald-900">
          Conectado a Azure DevOps: los cambios se guardan en el proyecto real.
        </div>
      ) : (
        <div className="bg-amber-100 px-4 py-1.5 text-center text-xs text-amber-900">
          Modo demo: datos ficticios. Los cambios se pierden al recargar la página.
        </div>
      )}

      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-3">
          <div className="flex items-center gap-6">
            <span className="text-lg font-bold tracking-tight text-blue-700">Pulso</span>
            <nav className="flex gap-1">
              {user &&
                NAV_ITEMS.filter((item) => can(user, item.requires)).map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end
                    className={({ isActive }) =>
                      `rounded-md px-3 py-1.5 text-sm font-medium ${
                        isActive ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-100'
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
            </nav>
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-600">
            Ver como
            <select
              value={user?.id ?? ''}
              onChange={(e) => setUserId(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-900"
            >
              {team.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.displayName} · {ROLE_LABELS[m.role]}
                </option>
              ))}
            </select>
          </label>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}
