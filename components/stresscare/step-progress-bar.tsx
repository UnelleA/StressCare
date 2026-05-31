"use client"

import { cn } from "@/lib/utils"
import { Check } from "lucide-react"

interface StepProgressBarProps {
  currentStep: number
  totalSteps: number
  labels: string[]
  percentage?: number
}

const PHASE_COLORS = [
  "bg-blue-500",
  "bg-violet-500",
  "bg-amber-500",
  "bg-emerald-500",
  "bg-primary",
  "bg-primary",
  "bg-primary",
]

export function StepProgressBar({ currentStep, totalSteps, labels, percentage }: StepProgressBarProps) {
  const pct = percentage ?? Math.round((Math.max(0, currentStep - 1) / totalSteps) * 100)

  return (
    <div className="flex flex-col gap-3 w-full">
      {/* Barre de progression linéaire */}
      <div className="flex items-center justify-between text-xs text-muted-foreground mb-0.5">
        <span className="font-medium text-foreground">
          {labels[currentStep - 1] || labels[labels.length - 1]}
        </span>
        <span>{pct}%</span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-secondary overflow-hidden">
        <div
          className="h-full rounded-full bg-primary transition-all duration-500 ease-in-out"
          style={{ width: `${pct}%` }}
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Progression du parcours : ${pct}%`}
        />
      </div>

      {/* Étapes */}
      <nav aria-label="Progression du parcours">
        <ol className="flex items-center justify-between">
          {Array.from({ length: totalSteps }, (_, i) => {
            const step      = i + 1
            const isCompleted = step < currentStep
            const isCurrent   = step === currentStep
            const color       = PHASE_COLORS[i] || "bg-primary"

            return (
              <li key={step} className="flex flex-1 items-center">
                <div className="flex flex-col items-center gap-1.5">
                  <div
                    className={cn(
                      "flex size-9 items-center justify-center rounded-full text-xs font-semibold transition-all duration-300",
                      isCompleted && `${color} text-white`,
                      isCurrent  && `${color} text-white ring-4 ring-offset-1 ring-primary/20 scale-110`,
                      !isCompleted && !isCurrent && "bg-secondary text-muted-foreground"
                    )}
                    aria-current={isCurrent ? "step" : undefined}
                  >
                    {isCompleted ? <Check className="size-4" /> : step}
                  </div>
                  <span className={cn(
                    "hidden text-xs md:block transition-colors",
                    isCurrent  ? "font-semibold text-foreground" : "text-muted-foreground"
                  )}>
                    {labels[i]}
                  </span>
                </div>
                {step < totalSteps && (
                  <div className={cn(
                    "mx-1.5 h-0.5 flex-1 rounded-full transition-all duration-500",
                    isCompleted ? color.replace("bg-", "bg-") : "bg-secondary"
                  )} />
                )}
              </li>
            )
          })}
        </ol>
      </nav>
    </div>
  )
}
