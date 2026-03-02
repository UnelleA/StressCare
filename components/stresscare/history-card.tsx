"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import type { SessionData } from "@/lib/types"
import { cn } from "@/lib/utils"
import { format } from "date-fns"
import { fr } from "date-fns/locale"
import { TrendingDown, TrendingUp, Minus, Calendar } from "lucide-react"

interface HistoryCardProps {
  session: SessionData
}

const modeLabels = {
  urgence: { label: "Urgence", className: "bg-red-100 text-red-700 border-red-200" },
  planification: { label: "Planification", className: "bg-amber-100 text-amber-700 border-amber-200" },
  recuperation: { label: "Recuperation", className: "bg-emerald-100 text-emerald-700 border-emerald-200" },
}

const followUpIcons = {
  mieux: { icon: TrendingDown, label: "Amelioration", className: "text-emerald-600" },
  pareil: { icon: Minus, label: "Stable", className: "text-amber-600" },
  pire: { icon: TrendingUp, label: "Deterioration", className: "text-red-600" },
}

export function HistoryCard({ session }: HistoryCardProps) {
  // Support both old (strategy) and new (actionPlan) data shapes
  const plan = session.actionPlan || (session as Record<string, unknown>).strategy as SessionData["actionPlan"]
  const mode = plan ? modeLabels[plan.mode] : null
  const followUp = session.followUp ? followUpIcons[session.followUp.feeling] : null
  const FollowUpIcon = followUp?.icon

  return (
    <Card className="border-0 shadow-sm transition-shadow hover:shadow-md">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Calendar className="size-4" />
            {format(new Date(session.date), "d MMMM yyyy 'a' HH:mm", { locale: fr })}
          </div>
          {mode && (
            <Badge variant="outline" className={cn("text-xs", mode.className)}>
              {mode.label}
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">{plan?.title || "Session"}</CardTitle>
            <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10">
              <span className="text-lg font-bold text-primary">{session.stressLevel}</span>
            </div>
          </div>
          {plan?.description && (
            <p className="text-sm text-muted-foreground line-clamp-2">
              {plan.description}
            </p>
          )}
          {followUp && FollowUpIcon && (
            <div className={cn("flex items-center gap-2 text-sm font-medium", followUp.className)}>
              <FollowUpIcon className="size-4" />
              {followUp.label}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
