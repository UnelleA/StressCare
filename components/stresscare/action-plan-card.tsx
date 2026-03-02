"use client"

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { AudioPlayer } from "./audio-player"
import type { Strategy } from "@/lib/types"
import { cn } from "@/lib/utils"
import { AlertTriangle, Calendar, RefreshCw, CheckCircle2 } from "lucide-react"

interface ActionPlanCardProps {
  strategy: Strategy
  stressLevel: number
}

const modeConfig = {
  urgence: {
    icon: AlertTriangle,
    badgeClass: "bg-red-100 text-red-700 border-red-200",
    label: "Mode Urgence",
  },
  planification: {
    icon: Calendar,
    badgeClass: "bg-amber-100 text-amber-700 border-amber-200",
    label: "Mode Planification",
  },
  recuperation: {
    icon: RefreshCw,
    badgeClass: "bg-emerald-100 text-emerald-700 border-emerald-200",
    label: "Mode Recuperation",
  },
}

export function ActionPlanCard({ strategy, stressLevel }: ActionPlanCardProps) {
  const config = modeConfig[strategy.mode]
  const Icon = config.icon

  const fullText = `${strategy.title}. ${strategy.description}. Actions recommandees: ${strategy.actions.join(". ")}. ${strategy.justification}`

  return (
    <div className="flex flex-col gap-6">
      {/* Header Card */}
      <Card className="border-0 shadow-md">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex size-12 items-center justify-center rounded-xl bg-primary/10">
              <Icon className="size-6 text-primary" />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <CardTitle className="text-xl">{strategy.title}</CardTitle>
              </div>
              <CardDescription className="mt-1">{strategy.description}</CardDescription>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <Badge variant="outline" className={cn("text-xs", config.badgeClass)}>
              {config.label}
            </Badge>
            <Badge variant="outline" className="text-xs">
              Stress : {stressLevel}/10
            </Badge>
            <AudioPlayer text={fullText} />
          </div>
        </CardHeader>
      </Card>

      {/* Actions */}
      <Card className="border-0 shadow-md">
        <CardHeader>
          <CardTitle className="text-lg">Actions recommandees</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="flex flex-col gap-3">
            {strategy.actions.map((action, i) => (
              <li key={i} className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-primary" />
                <span className="text-sm leading-relaxed text-foreground">{action}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {/* Justification */}
      <Card className="border-0 bg-secondary/50 shadow-sm">
        <CardHeader>
          <CardTitle className="text-base">Pourquoi cette strategie ?</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {strategy.justification}
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
