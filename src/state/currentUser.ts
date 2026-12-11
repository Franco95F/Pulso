import { createContext, useContext } from 'react'
import type { TeamMember } from '../domain/types'

/**
 * Quién está "logueado". En el modo demo se elige con el selector "Ver como";
 * en el modo real vendría del login.
 */
export interface CurrentUserValue {
  user: TeamMember | undefined
  team: TeamMember[]
  setUserId: (id: string) => void
}

export const CurrentUserContext = createContext<CurrentUserValue | null>(null)

export function useCurrentUser() {
  const value = useContext(CurrentUserContext)
  if (!value) throw new Error('useCurrentUser debe usarse dentro de <CurrentUserProvider>')
  return value
}
