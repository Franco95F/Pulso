/** A partir de este porcentaje, la tarea se considera "por completarse". */
export const NEAR_DONE_PERCENT = 75

export type ProgressTone = 'blocked' | 'notStarted' | 'inProgress' | 'nearDone' | 'done'

/** Estado visual de la barra según el avance. Bloqueada gana siempre. */
export function getProgressTone(percent: number, blocked: boolean): ProgressTone {
  if (blocked) return 'blocked'
  if (percent >= 100) return 'done'
  if (percent >= NEAR_DONE_PERCENT) return 'nearDone'
  if (percent === 0) return 'notStarted'
  return 'inProgress'
}

/** Clases de Tailwind del relleno de la barra. */
export const TONE_STYLES: Record<ProgressTone, string> = {
  blocked: 'bg-red-500',
  notStarted: 'bg-slate-300',
  inProgress: 'bg-amber-400',
  nearDone: 'bg-emerald-500',
  done: 'bg-emerald-500',
}

/** Texto para lectores de pantalla (el color solo no alcanza). */
export const TONE_LABELS: Record<ProgressTone, string> = {
  blocked: 'bloqueada',
  notStarted: 'sin empezar',
  inProgress: 'en progreso',
  nearDone: 'por completarse',
  done: 'completada',
}
