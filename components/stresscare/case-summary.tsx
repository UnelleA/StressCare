"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import type { CaseState } from "@/lib/types"
import { FileText } from "lucide-react"

interface CaseSummaryProps {
  caseState: CaseState
  className?: string
}

const FIELD_LABELS: Record<string, string> = {
  stress_level: "Niveau de stress",
  stress_description: "Description",
  main_context: "Contexte principal",
  academic_detail: "Detail academique",
  urgency: "Urgence / Deadline",
  daily_impact: "Impact quotidien",
  sleep_fatigue: "Sommeil / Fatigue",
  support_system: "Soutien social",
  emotions: "Emotions",
  coping_habits: "Activites de detente",
  constraints: "Temps disponible",
  past_strategies: "Strategies passees",
}

export function CaseSummary({ caseState, className }: CaseSummaryProps) {
  const filledFields = Object.entries(FIELD_LABELS).filter(([key]) => {
    const val = caseState[key]
    if (typeof val === "number") return true
    if (typeof val === "string") return val.trim().length > 0
    return false
  })

  if (filledFields.length === 0) return null

  return (
    <Card className={className}>
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <FileText className="size-4 text-muted-foreground" />
          <CardTitle className="text-sm font-semibold">Resume du cas</CardTitle>
          <Badge variant="outline" className="ml-auto text-xs">
            {filledFields.length}/{Object.keys(FIELD_LABELS).length}
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <dl className="flex flex-col gap-2">
          {filledFields.map(([key, label]) => {
            const val = caseState[key]
            const display =
              key === "stress_level"
                ? `${val}/10`
                : typeof val === "string" && val.length > 80
                  ? val.slice(0, 80) + "..."
                  : String(val)

            return (
              <div key={key} className="flex items-start gap-2">
                <dt className="min-w-[120px] shrink-0 text-xs font-medium text-muted-foreground">
                  {label}
                </dt>
                <dd className="text-xs text-foreground">{display}</dd>
              </div>
            )
          })}
        </dl>
      </CardContent>
    </Card>
  )
}
