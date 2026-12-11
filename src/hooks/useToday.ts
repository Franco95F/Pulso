import { useState } from 'react'

/**
 * "Hoy", fijado al montar el componente. Así el render no depende de llamar a
 * `new Date()` cada vez (React pide que el render sea predecible).
 */
export function useToday(): Date {
  const [today] = useState(() => new Date())
  return today
}
