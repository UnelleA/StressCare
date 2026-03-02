"use client"

import { cn } from "@/lib/utils"
import { Check } from "lucide-react"

interface StepProgressBarProps {
  currentStep: number
  totalSteps: number
  labels: string[]
}

export function StepProgressBar({ currentStep, totalSteps, labels }: StepProgressBarProps) {
  return (
    <nav aria-label="Progression du parcours" className="w-full">
      <ol className="flex items-center justify-between">
        {Array.from({ length: totalSteps }, (_, i) => {
          const step = i + 1
          const isCompleted = step < currentStep
          const isCurrent = step === currentStep
          return (
            <li key={step} className="flex flex-1 items-center">
              <div className="flex flex-col items-center gap-2">
                <div
                  className={cn(
                    "flex size-10 items-center justify-center rounded-full text-sm font-semibold transition-all duration-300",
                    isCompleted && "bg-primary text-primary-foreground",
                    isCurrent && "bg-primary text-primary-foreground ring-4 ring-primary/20",
                    !isCompleted && !isCurrent && "bg-muted text-muted-foreground"
                  )}
                  aria-current={isCurrent ? "step" : undefined}
                >
                  {isCompleted ? <Check className="size-5" /> : step}
                </div>
                <span
                  className={cn(
                    "hidden text-xs font-medium md:block",
                    isCurrent ? "text-foreground" : "text-muted-foreground"
                  )}
                >
                  {labels[i]}
                </span>
              </div>
              {step < totalSteps && (
                <div
                  className={cn(
                    "mx-2 h-0.5 flex-1 transition-all duration-300",
                    isCompleted ? "bg-primary" : "bg-muted"
                  )}
                />
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
