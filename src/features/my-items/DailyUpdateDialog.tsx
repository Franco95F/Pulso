import { useState } from 'react'
import type { FormEvent } from 'react'
import { Dialog } from '../../components/Dialog'
import type { WorkItem } from '../../domain/types'
import { useSubmitDailyUpdate } from '../../hooks/queries'
import { formatHours } from '../../lib/format'
import { useCurrentUser } from '../../state/currentUser'

interface DailyUpdateDialogProps {
  item: WorkItem
  onClose: () => void
  onSaved: () => void
}

const MIN_COMMENT_LENGTH = 5

/** Formulario del parte diario: horas de hoy, horas restantes y novedad. */
export function DailyUpdateDialog({ item, onClose, onSaved }: DailyUpdateDialogProps) {
  const { user } = useCurrentUser()
  const submit = useSubmitDailyUpdate()

  const currentRemaining = item.remainingWork ?? 0
  const [hoursWorked, setHoursWorked] = useState('')
  const [remaining, setRemaining] = useState('')
  // Mientras la persona no toque "restantes", lo calculamos solos.
  const [remainingTouched, setRemainingTouched] = useState(false)
  const [comment, setComment] = useState('')
  const [error, setError] = useState<string>()

  const worked = Number(hoursWorked)
  const suggestedRemaining = Math.max(currentRemaining - (worked || 0), 0)
  const remainingValue = remainingTouched ? Number(remaining) : suggestedRemaining
  // Reestimación = el restante sube en vez de bajar.
  const isReestimate = remainingValue > currentRemaining

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!user) return

    if (!(worked > 0 && worked <= 24)) return setError('Las horas de hoy tienen que estar entre 0,5 y 24.')
    if (!(remainingValue >= 0)) return setError('Las horas restantes no pueden ser negativas.')
    if (comment.trim().length < MIN_COMMENT_LENGTH)
      return setError('Contá brevemente qué hiciste (al menos 5 caracteres).')

    setError(undefined)
    submit.mutate(
      {
        authorId: user.id,
        input: { workItemId: item.id, hoursWorked: worked, remainingAfter: remainingValue, comment },
      },
      { onSuccess: onSaved },
    )
  }

  const inputClass =
    'mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-200 focus:outline-none'

  return (
    <Dialog
      open
      onClose={onClose}
      title="Cargar parte diario"
      description={`#${item.id} · ${item.title}`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm font-medium text-slate-700">
            Horas trabajadas hoy
            <input
              type="number"
              min={0.5}
              max={24}
              step={0.5}
              required
              autoFocus
              value={hoursWorked}
              onChange={(e) => setHoursWorked(e.target.value)}
              className={inputClass}
            />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Horas restantes
            <input
              type="number"
              min={0}
              step={0.5}
              required
              value={remainingTouched ? remaining : String(suggestedRemaining)}
              onChange={(e) => {
                setRemainingTouched(true)
                setRemaining(e.target.value)
              }}
              className={inputClass}
            />
          </label>
        </div>

        <p className="text-xs text-slate-500">
          Antes de este parte quedaban {formatHours(currentRemaining)}.
          {remainingValue === 0 && ' Con 0 h restantes, la tarea se cierra.'}
        </p>

        {isReestimate && (
          <p className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">
            El restante sube de {formatHours(currentRemaining)} a {formatHours(remainingValue)}: va a
            quedar registrado como una reestimación. Contá el motivo en la novedad.
          </p>
        )}

        <label className="block text-sm font-medium text-slate-700">
          Novedad del día
          <textarea
            rows={3}
            required
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Qué hiciste, qué falta o qué te está frenando"
            className={inputClass}
          />
        </label>

        {(error || submit.isError) && (
          <p role="alert" className="text-sm text-red-700">
            {error ?? submit.error?.message ?? 'No se pudo guardar el parte. Probá de nuevo.'}
          </p>
        )}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md px-4 py-2 text-sm text-slate-600 hover:bg-slate-100"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submit.isPending}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {submit.isPending ? 'Guardando…' : 'Guardar parte'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
