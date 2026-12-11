import type { ReactNode } from 'react'
import { can } from '../domain/permissions'
import type { Action } from '../domain/permissions'
import { ROLE_LABELS } from '../domain/types'
import { useCurrentUser } from '../state/currentUser'

/** Muestra la pantalla solo si el rol actual tiene el permiso (por si alguien entra por URL). */
export function RequirePermission({ action, children }: { action: Action; children: ReactNode }) {
  const { user } = useCurrentUser()
  if (!user) return <p className="text-slate-500">Cargando…</p>

  if (!can(user, action)) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
        <h1 className="text-xl font-semibold">Sin acceso</h1>
        <p className="mt-2 text-slate-500">
          Tu rol ({ROLE_LABELS[user.role]}) no puede ver esta sección. Probá cambiar de persona en “Ver como”.
        </p>
      </div>
    )
  }
  return children
}
