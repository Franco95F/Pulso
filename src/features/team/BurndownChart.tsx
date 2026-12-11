import { useState } from 'react'
import type { BurndownPoint } from '../../lib/sprintMetrics'
import { formatHours } from '../../lib/format'

/**
 * Burndown en SVG, sin librerías.
 * - Línea azul (2px): horas que realmente quedaban cada día.
 * - Línea gris punteada: referencia "ideal" (avance parejo hasta 0).
 * Al pasar el mouse por un día se ve el detalle; también hay vista de tabla.
 */

const WIDTH = 640
const HEIGHT = 240
const PAD = { top: 16, right: 56, bottom: 28, left: 40 }
const PLOT_W = WIDTH - PAD.left - PAD.right
const PLOT_H = HEIGHT - PAD.top - PAD.bottom

const dayLabel = new Intl.DateTimeFormat('es-AR', { weekday: 'short', day: 'numeric' })
const formatDay = (day: string) => dayLabel.format(new Date(`${day}T12:00:00`)).replace('.', '')

/** Paso "redondo" para las líneas de la grilla (5, 10, 20, 50...). */
function niceStep(max: number): number {
  const rough = max / 4
  const power = 10 ** Math.floor(Math.log10(rough || 1))
  return [1, 2, 5, 10].map((m) => m * power).find((s) => s >= rough) ?? rough
}

interface BurndownChartProps {
  points: BurndownPoint[]
  todayKey: string
}

export function BurndownChart({ points, todayKey }: BurndownChartProps) {
  const [hover, setHover] = useState<number | null>(null)
  if (points.length === 0) return null

  const maxValue = Math.max(...points.map((p) => Math.max(p.ideal, p.actual ?? 0)), 1)
  const step = niceStep(maxValue)
  const yMax = Math.ceil(maxValue / step) * step
  const ticks = Array.from({ length: yMax / step + 1 }, (_, i) => i * step)

  const x = (i: number) => PAD.left + (points.length === 1 ? 0 : (i / (points.length - 1)) * PLOT_W)
  const y = (v: number) => PAD.top + PLOT_H - (v / yMax) * PLOT_H
  const columnW = PLOT_W / Math.max(points.length - 1, 1)

  const actualPoints = points.flatMap((p, i) => (p.actual === null ? [] : [{ i, v: p.actual }]))
  const lastActual = actualPoints[actualPoints.length - 1]
  const todayIndex = points.findIndex((p) => p.day === todayKey)
  const last = points.length - 1

  const hovered = hover !== null ? points[hover] : null

  return (
    <figure>
      <div className="relative">
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="w-full" role="img" aria-label="Burndown del sprint">
          {/* Grilla y eje Y: finos y discretos */}
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={PAD.left + PLOT_W} y1={y(t)} y2={y(t)} stroke="#e2e8f0" strokeWidth={1} />
              <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-slate-500 text-[11px]">
                {t}
              </text>
            </g>
          ))}

          {/* Eje X: días hábiles */}
          {points.map((p, i) => (
            <text
              key={p.day}
              x={x(i)}
              y={HEIGHT - 8}
              textAnchor="middle"
              className={`text-[11px] ${p.day === todayKey ? 'fill-slate-900 font-semibold' : 'fill-slate-500'}`}
            >
              {formatDay(p.day)}
            </text>
          ))}

          {/* Marca de "hoy" */}
          {todayIndex >= 0 && (
            <g>
              <line x1={x(todayIndex)} x2={x(todayIndex)} y1={PAD.top} y2={PAD.top + PLOT_H} stroke="#cbd5e1" strokeWidth={1} />
              <text x={x(todayIndex) + 4} y={PAD.top + 10} className="fill-slate-500 text-[11px]">
                hoy
              </text>
            </g>
          )}

          {/* Referencia ideal: punteada, gris, con su nombre al final */}
          <polyline
            points={points.map((p, i) => `${x(i)},${y(p.ideal)}`).join(' ')}
            fill="none"
            stroke="#64748b"
            strokeWidth={1.5}
            strokeDasharray="6 4"
          />
          <text x={x(last) + 6} y={y(points[last].ideal)} dy="0.32em" className="fill-slate-500 text-[11px]">
            Ideal
          </text>

          {/* Línea real */}
          {actualPoints.length > 0 && (
            <>
              <polyline
                points={actualPoints.map((p) => `${x(p.i)},${y(p.v)}`).join(' ')}
                fill="none"
                stroke="#2563eb"
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              <circle cx={x(lastActual.i)} cy={y(lastActual.v)} r={4} fill="#2563eb" stroke="white" strokeWidth={2} />
              <text
                x={x(lastActual.i) + 8}
                // La etiqueta va del lado opuesto a la línea ideal para no pisarla.
                y={y(lastActual.v) + (lastActual.v < points[lastActual.i].ideal ? 16 : -8)}
                className="fill-slate-900 text-[11px] font-semibold"
                stroke="white"
                strokeWidth={3}
                paintOrder="stroke"
              >
                Real · {formatHours(lastActual.v)}
              </text>
            </>
          )}

          {/* Línea vertical del día bajo el mouse */}
          {hover !== null && (
            <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + PLOT_H} stroke="#94a3b8" strokeWidth={1} />
          )}
          {hovered?.actual != null && (
            <circle cx={x(hover!)} cy={y(hovered.actual)} r={4} fill="#2563eb" stroke="white" strokeWidth={2} />
          )}

          {/* Zonas invisibles para el hover: más anchas que la línea */}
          {points.map((p, i) => (
            <rect
              key={p.day}
              x={x(i) - columnW / 2}
              y={PAD.top}
              width={columnW}
              height={PLOT_H}
              fill="transparent"
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
            />
          ))}
        </svg>

        {hovered && hover !== null && (
          <div
            className="pointer-events-none absolute top-2 z-10 -translate-x-1/2 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs shadow-md"
            style={{ left: `${(x(hover) / WIDTH) * 100}%` }}
          >
            <p className="font-semibold text-slate-900">{formatDay(hovered.day)}</p>
            <p className="text-slate-700">
              Real: {hovered.actual === null ? '—' : formatHours(hovered.actual)}
            </p>
            <p className="text-slate-500">Ideal: {formatHours(hovered.ideal)}</p>
          </div>
        )}
      </div>

      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-slate-500">Ver como tabla</summary>
        <table className="mt-2 w-full text-left text-xs">
          <thead className="text-slate-500">
            <tr>
              <th className="py-1 font-medium">Día</th>
              <th className="py-1 font-medium">Real</th>
              <th className="py-1 font-medium">Ideal</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.day} className="border-t border-slate-100">
                <td className="py-1">{formatDay(p.day)}</td>
                <td className="py-1">{p.actual === null ? '—' : formatHours(p.actual)}</td>
                <td className="py-1">{formatHours(p.ideal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  )
}
