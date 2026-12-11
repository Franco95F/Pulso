import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { useTeam } from '../hooks/queries'
import { CurrentUserContext } from './currentUser'

const STORAGE_KEY = 'pulso.demoUserId'

function readStoredId(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null // el navegador puede bloquear el almacenamiento
  }
}

export function CurrentUserProvider({ children }: { children: ReactNode }) {
  const { data: team = [] } = useTeam()
  const [userId, setUserId] = useState<string | null>(readStoredId)

  useEffect(() => {
    if (!userId) return
    try {
      localStorage.setItem(STORAGE_KEY, userId)
    } catch {
      /* sin almacenamiento: solo se pierde la preferencia */
    }
  }, [userId])

  // Por defecto, la primera persona con rol de desarrollador.
  const user =
    team.find((m) => m.id === userId) ?? team.find((m) => m.role === 'developer') ?? team[0]

  return (
    <CurrentUserContext.Provider value={{ user, team, setUserId }}>
      {children}
    </CurrentUserContext.Provider>
  )
}
