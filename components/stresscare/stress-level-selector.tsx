"use client"

import { cn } from "@/lib/utils"
import { Slider } from "@/components/ui/slider"

interface StressLevelSelectorProps {
  value: number
  onChange: (value: number) => void
}

const stressLabels: Record<number, { label: string; color: string }> = {
  1:  { label: "Très calme",        color: "text-emerald-600" },
  2:  { label: "Calme",             color: "text-emerald-500" },
  3:  { label: "Légèrement tendu",  color: "text-lime-600"    },
  4:  { label: "Un peu stressé(e)", color: "text-yellow-600"  },
  5:  { label: "Stress modéré",     color: "text-amber-600"   },
  6:  { label: "Stress notable",    color: "text-orange-500"  },
  7:  { label: "Très stressé(e)",   color: "text-orange-600"  },
  8:  { label: "Stress intense",    color: "text-red-500"     },
  9:  { label: "Stress extrême",    color: "text-red-600"     },
  10: { label: "Surcharge totale",  color: "text-red-700"     },
}

export function StressLevelSelector({ value, onChange }: StressLevelSelectorProps) {
  const info = stressLabels[value] || stressLabels[5]

  return (
    <div className="flex flex-col gap-6">
      <div className="text-center">
        <div className={cn("text-5xl font-bold tabular-nums transition-colors duration-300", info.color)}>
          {value}
        </div>
        <p className={cn("mt-1 text-sm font-medium transition-colors duration-300", info.color)}>
          {info.label}
        </p>
      </div>

      <div className="px-2">
        <Slider
          value={[value]}
          onValueChange={(v) => onChange(v[0])}
          min={1}
          max={10}
          step={1}
          aria-label="Niveau de stress"
        />
        <div className="mt-2 flex justify-between text-xs text-muted-foreground">
          <span>1 — Calme</span>
          <span>10 — Surcharge</span>
        </div>
      </div>

      <div className="flex flex-wrap justify-center gap-2">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((level) => (
          <button
            key={level}
            type="button"
            onClick={() => onChange(level)}
            className={cn(
              "flex size-9 items-center justify-center rounded-lg text-sm font-medium transition-all duration-200",
              value === level
                ? "bg-primary text-primary-foreground shadow-md"
                : "bg-secondary text-secondary-foreground hover:bg-secondary/80"
            )}
            aria-label={`Niveau de stress ${level}`}
          >
            {level}
          </button>
        ))}
      </div>
    </div>
  )
}
