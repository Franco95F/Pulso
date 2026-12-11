import { formatHours } from '../lib/format'

interface HoursBarProps {
  completed: number
  remaining: number
}

/** Barra de progreso: horas hechas vs. horas que faltan. */
export function HoursBar({ completed, remaining }: HoursBarProps) {
  const total = completed + remaining
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100)

  return (
    <div>
      <div
        className="h-2 overflow-hidden rounded-full bg-slate-200"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${percent}% completado`}
      >
        <div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: `${percent}%` }} />
      </div>
      <p className="mt-1 text-xs text-slate-500">
        {formatHours(completed)} hechas · {formatHours(remaining)} restantes
      </p>
    </div>
  )
}
