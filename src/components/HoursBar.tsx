import { formatHours } from '../lib/format'
import { getProgressTone, TONE_LABELS, TONE_STYLES } from '../lib/progress'

interface HoursBarProps {
  completed: number
  remaining: number
  blocked?: boolean
}

/**
 * Barra de progreso: horas hechas vs. horas que faltan.
 * Rojo = bloqueada · Amarillo = en progreso · Verde = 75% o más.
 */
export function HoursBar({ completed, remaining, blocked = false }: HoursBarProps) {
  const total = completed + remaining
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100)
  const tone = getProgressTone(percent, blocked)

  return (
    <div>
      <div
        className="h-2 overflow-hidden rounded-full bg-slate-200"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${percent}% completado, ${TONE_LABELS[tone]}`}
      >
        <div
          className={`h-full rounded-full transition-all ${TONE_STYLES[tone]}`}
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="mt-1 text-xs text-slate-500">
        {percent}% · {formatHours(completed)} hechas · {formatHours(remaining)} restantes
      </p>
    </div>
  )
}
