import { toDayKey } from '../data/azure/mappers'
import type { WorkItemState } from '../domain/types'

const DAY_MS = 24 * 60 * 60 * 1000

/** Días de calendario entre una fecha y hoy (0 = hoy, 1 = ayer...). */
export function daysAgo(iso: string, today: Date = new Date()): number {
  const a = new Date(`${toDayKey(new Date(iso))}T00:00:00`)
  const b = new Date(`${toDayKey(today)}T00:00:00`)
  return Math.round((b.getTime() - a.getTime()) / DAY_MS)
}

export function relativeDay(iso: string, today: Date = new Date()): string {
  const days = daysAgo(iso, today)
  if (days <= 0) return 'hoy'
  if (days === 1) return 'ayer'
  return `hace ${days} días`
}

const dateFormatter = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short' })
const dateTimeFormatter = new Intl.DateTimeFormat('es-AR', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})

/** "7 dic." */
export function formatDate(iso: string): string {
  // Las fechas de sprint vienen a medianoche UTC: se usa solo el día para no correrse.
  return dateFormatter.format(new Date(`${iso.slice(0, 10)}T12:00:00`))
}

/** "jue, 10 dic., 15:20" */
export function formatDateTime(iso: string): string {
  return dateTimeFormatter.format(new Date(iso))
}

/** Días hábiles que quedan del sprint, contando hoy. */
export function workdaysLeft(finishIso: string, today: Date = new Date()): number {
  const end = new Date(`${finishIso.slice(0, 10)}T12:00:00`)
  const day = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12)
  let count = 0
  while (day <= end) {
    const weekday = day.getDay()
    if (weekday !== 0 && weekday !== 6) count++
    day.setDate(day.getDate() + 1)
  }
  return count
}

const hoursFormatter = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 })

/** "8 h", "8,5 h" */
export function formatHours(hours: number): string {
  return `${hoursFormatter.format(hours)} h`
}

export const STATE_LABELS: Record<WorkItemState, string> = {
  New: 'Nueva',
  Active: 'En curso',
  Resolved: 'Resuelta',
  Closed: 'Cerrada',
  Removed: 'Eliminada',
}

/** Clases de Tailwind para el badge de cada estado. */
export const STATE_STYLES: Record<WorkItemState, string> = {
  New: 'bg-slate-100 text-slate-700',
  Active: 'bg-blue-100 text-blue-800',
  Resolved: 'bg-violet-100 text-violet-800',
  Closed: 'bg-emerald-100 text-emerald-800',
  Removed: 'bg-slate-100 text-slate-500',
}
