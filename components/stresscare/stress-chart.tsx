"use client"

import { useMemo } from "react"
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts"
import type { SessionData } from "@/lib/types"
import { format } from "date-fns"
import { fr } from "date-fns/locale"

interface StressChartProps {
  sessions: SessionData[]
}

export function StressChart({ sessions }: StressChartProps) {
  const chartData = useMemo(() => {
    return [...sessions]
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      .map((session) => {
        const plan = session.actionPlan || (session as Record<string, unknown>).strategy as SessionData["actionPlan"]
        return {
          date: format(new Date(session.date), "d MMM", { locale: fr }),
          stress: session.stressLevel,
          mode: plan?.mode || "planification",
        }
      })
  }, [sessions])

  if (chartData.length === 0) {
    return <p className="text-sm text-muted-foreground">Pas encore de donnees a afficher.</p>
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.9 0.01 240)" />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 12, fill: "oklch(0.5 0.02 245)" }}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            domain={[0, 10]}
            tick={{ fontSize: 12, fill: "oklch(0.5 0.02 245)" }}
            tickLine={false}
            axisLine={false}
            ticks={[0, 2, 4, 6, 8, 10]}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "oklch(1 0 0)",
              border: "1px solid oklch(0.9 0.01 240)",
              borderRadius: "0.75rem",
              boxShadow: "0 4px 6px -1px oklch(0 0 0 / 0.1)",
              fontSize: "0.875rem",
            }}
            formatter={(value: number) => [`${value}/10`, "Stress"]}
          />
          <ReferenceLine
            y={7}
            stroke="oklch(0.577 0.245 27.325)"
            strokeDasharray="3 3"
            label={{ value: "Seuil critique", position: "insideTopRight", fontSize: 11, fill: "oklch(0.577 0.245 27.325)" }}
          />
          <Line
            type="monotone"
            dataKey="stress"
            stroke="oklch(0.35 0.08 245)"
            strokeWidth={2.5}
            dot={{
              fill: "oklch(0.35 0.08 245)",
              strokeWidth: 2,
              r: 5,
              stroke: "oklch(1 0 0)",
            }}
            activeDot={{
              r: 7,
              fill: "oklch(0.35 0.08 245)",
              stroke: "oklch(1 0 0)",
              strokeWidth: 2,
            }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
