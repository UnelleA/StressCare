"use client"

import { useMemo } from "react"
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ReferenceLine, Area, AreaChart,
} from "recharts"
import type { SessionData } from "@/lib/types"
import { format } from "date-fns"
import { fr } from "date-fns/locale"

interface StressChartProps {
  sessions: SessionData[]
}

const modeColors: Record<string, string> = {
  urgence:       "#dc2626",
  planification: "#d97706",
  recuperation:  "#059669",
}

// Tooltip personnalisé
function CustomTooltip({ active, payload, label }: {
  active?: boolean
  payload?: Array<{ value: number; payload: { mode: string; context: string } }>
  label?: string
}) {
  if (!active || !payload?.length) return null
  const d = payload[0]
  const modeLabel: Record<string, string> = {
    urgence: "Urgence", planification: "Planification", recuperation: "Récupération"
  }
  return (
    <div className="rounded-xl border bg-background p-3 shadow-lg text-xs">
      <p className="font-semibold text-foreground mb-1">{label}</p>
      <p className="text-foreground">Stress : <span className="font-bold">{d.value}/10</span></p>
      <p className="text-muted-foreground">
        Mode : <span style={{ color: modeColors[d.payload.mode] }} className="font-medium">
          {modeLabel[d.payload.mode] || d.payload.mode}
        </span>
      </p>
      {d.payload.context && (
        <p className="text-muted-foreground mt-1 max-w-[160px] truncate">
          {d.payload.context}
        </p>
      )}
    </div>
  )
}

export function StressChart({ sessions }: StressChartProps) {
  const chartData = useMemo(() => {
    return [...sessions]
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      .map((s) => ({
        date:    format(new Date(s.date), "d MMM", { locale: fr }),
        stress:  s.stressLevel,
        mode:    s.actionPlan?.mode || "planification",
        context: s.caseState?.main_context || "",
      }))
  }, [sessions])

  if (chartData.length === 0) {
    return (
      <p className="text-sm text-muted-foreground text-center py-8">
        Pas encore de données à afficher.
      </p>
    )
  }

  // Couleur du point selon le mode
  const dotColor = (mode: string) => modeColors[mode] || "#6366f1"

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={chartData} margin={{ top: 8, right: 16, left: -10, bottom: 5 }}>
          <defs>
            <linearGradient id="stressGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%"  stopColor="#6366f1" stopOpacity={0.15} />
              <stop offset="95%" stopColor="#6366f1" stopOpacity={0}    />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.12)" />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 11, fill: "var(--muted-foreground, #888)" }}
            tickLine={false} axisLine={false}
          />
          <YAxis
            domain={[0, 10]} ticks={[0, 2, 4, 6, 8, 10]}
            tick={{ fontSize: 11, fill: "var(--muted-foreground, #888)" }}
            tickLine={false} axisLine={false}
          />
          <Tooltip content={<CustomTooltip />} />
          <ReferenceLine
            y={7} stroke="#ef4444" strokeDasharray="5 3"
            label={{ value: "Seuil critique", position: "insideTopRight", fontSize: 10, fill: "#ef4444" }}
          />
          <Area
            type="monotone" dataKey="stress"
            stroke="#6366f1" strokeWidth={2.5}
            fill="url(#stressGradient)"
            dot={(props) => {
              const { cx, cy, payload } = props as { cx: number; cy: number; payload: { mode: string } }
              return (
                <circle key={`dot-${cx}-${cy}`}
                  cx={cx} cy={cy} r={5}
                  fill={dotColor(payload.mode)}
                  stroke="#fff" strokeWidth={2}
                />
              )
            }}
            activeDot={{ r: 7, stroke: "#fff", strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
      {/* Légende */}
      <div className="mt-2 flex flex-wrap gap-3 justify-center">
        {Object.entries({ urgence: "Urgence", planification: "Planification", recuperation: "Récupération" }).map(([k, v]) => (
          <div key={k} className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <div className="size-2.5 rounded-full" style={{ background: modeColors[k] }} />
            {v}
          </div>
        ))}
      </div>
    </div>
  )
}
