"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { AudioPlayer } from "./audio-player"
import type { ActionPlan } from "@/lib/types"
import { cn } from "@/lib/utils"
import {
  AlertTriangle, Calendar, RefreshCw, CheckCircle2,
  ThumbsUp, ThumbsDown, Timer, Wind, Play, Pause, RotateCcw, X,
} from "lucide-react"

interface ActionPlanCardProps {
  strategy: ActionPlan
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
    label: "Mode Récupération",
  },
}

// ── Timer Pomodoro ─────────────────────────────────────────────────────────
function PomodoroTimer() {
  const [running, setRunning]     = useState(false)
  const [isBreak, setIsBreak]     = useState(false)
  const [seconds, setSeconds]     = useState(25 * 60)
  const [cycles, setCycles]       = useState(0)
  const intervalRef               = useRef<ReturnType<typeof setInterval> | null>(null)

  const WORK_TIME  = 25 * 60
  const BREAK_TIME = 5 * 60

  useEffect(() => {
    if (running) {
      intervalRef.current = setInterval(() => {
        setSeconds((s) => {
          if (s <= 1) {
            setIsBreak((b) => {
              const next = !b
              setSeconds(next ? BREAK_TIME : WORK_TIME)
              if (!next) setCycles((c) => c + 1)
              return next
            })
            return 0
          }
          return s - 1
        })
      }, 1000)
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
    return () => { if (intervalRef.current) clearInterval(intervalRef.current) }
  }, [running])

  const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`
  const pct = isBreak ? ((BREAK_TIME - seconds) / BREAK_TIME) * 100 : ((WORK_TIME - seconds) / WORK_TIME) * 100
  const reset = () => { setRunning(false); setIsBreak(false); setSeconds(WORK_TIME); setCycles(0) }

  return (
    <div className="flex flex-col items-center gap-3 p-4 rounded-xl bg-secondary/40 border border-border">
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <Timer className="size-3.5" />
        <span>Timer Pomodoro · {cycles} cycle{cycles > 1 ? "s" : ""} complété{cycles > 1 ? "s" : ""}</span>
        <Badge variant="outline" className={cn("text-xs", isBreak ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-primary/10 text-primary border-primary/20")}>
          {isBreak ? "Pause" : "Travail"}
        </Badge>
      </div>
      {/* Cercle de progression */}
      <div className="relative flex size-24 items-center justify-center">
        <svg className="absolute inset-0 -rotate-90" viewBox="0 0 96 96">
          <circle cx="48" cy="48" r="42" fill="none" stroke="var(--color-border-secondary)" strokeWidth="6" />
          <circle cx="48" cy="48" r="42" fill="none"
            stroke={isBreak ? "#059669" : "hsl(var(--primary))"}
            strokeWidth="6" strokeLinecap="round"
            strokeDasharray={`${2 * Math.PI * 42}`}
            strokeDashoffset={`${2 * Math.PI * 42 * (1 - pct / 100)}`}
            style={{ transition: "stroke-dashoffset 1s linear" }}
          />
        </svg>
        <span className="text-xl font-bold tabular-nums text-foreground">{fmt(seconds)}</span>
      </div>
      <div className="flex gap-2">
        <Button size="sm" variant="outline" onClick={() => setRunning((r) => !r)} className="gap-1.5">
          {running ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
          {running ? "Pause" : "Démarrer"}
        </Button>
        <Button size="sm" variant="ghost" onClick={reset}>
          <RotateCcw className="size-3.5" />
        </Button>
      </div>
      <p className="text-xs text-center text-muted-foreground">
        25 min de travail · 5 min de pause · Se répète automatiquement
      </p>
    </div>
  )
}

// ── Exercice de respiration guidée ─────────────────────────────────────────
function BreathingExercise() {
  const [active, setActive]   = useState(false)
  const [phase, setPhase]     = useState<"inspire" | "maintien" | "expire">("inspire")
  const [count, setCount]     = useState(4)
  const [cycles, setCycles]   = useState(0)
  const timerRef              = useRef<ReturnType<typeof setInterval> | null>(null)
  const phaseRef              = useRef<"inspire" | "maintien" | "expire">("inspire")
  const countRef              = useRef(4)

  const PHASES: Array<{ name: "inspire" | "maintien" | "expire"; duration: number; label: string }> = [
    { name: "inspire",  duration: 4, label: "Inspirez…"   },
    { name: "maintien", duration: 7, label: "Maintenez…"  },
    { name: "expire",   duration: 8, label: "Expirez…"    },
  ]

  const phaseIndex = PHASES.findIndex((p) => p.name === phase)
  const totalDuration = PHASES[phaseIndex]?.duration || 4
  const pct = ((totalDuration - count) / totalDuration) * 100

  const stop = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current)
    setActive(false)
    setPhase("inspire")
    setCount(4)
    phaseRef.current = "inspire"
    countRef.current = 4
  }, [])

  const start = useCallback(() => {
    setActive(true)
    setPhase("inspire")
    setCount(4)
    phaseRef.current = "inspire"
    countRef.current = 4

    timerRef.current = setInterval(() => {
      countRef.current -= 1
      setCount(countRef.current)

      if (countRef.current <= 0) {
        const currentIdx = PHASES.findIndex((p) => p.name === phaseRef.current)
        const nextIdx    = (currentIdx + 1) % PHASES.length
        const nextPhase  = PHASES[nextIdx]
        phaseRef.current = nextPhase.name
        countRef.current = nextPhase.duration
        setPhase(nextPhase.name)
        setCount(nextPhase.duration)
        if (nextIdx === 0) setCycles((c) => c + 1)
      }
    }, 1000)
  }, [])

  useEffect(() => () => { if (timerRef.current) clearInterval(timerRef.current) }, [])

  const phaseColors = { inspire: "bg-blue-100 border-blue-300", maintien: "bg-amber-100 border-amber-300", expire: "bg-emerald-100 border-emerald-300" }
  const circleScale = phase === "inspire" ? "scale-110" : phase === "expire" ? "scale-90" : "scale-100"

  return (
    <div className="flex flex-col items-center gap-3 p-4 rounded-xl bg-secondary/40 border border-border">
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <Wind className="size-3.5" />
        <span>Respiration 4-7-8 · {cycles} cycle{cycles > 1 ? "s" : ""}</span>
      </div>
      {/* Cercle animé */}
      <div className={cn("relative flex size-24 items-center justify-center rounded-full border-4 transition-all duration-1000", phaseColors[phase], circleScale)}>
        <div className="text-center">
          <span className="text-2xl font-bold tabular-nums text-foreground">{count}</span>
          <p className="text-xs font-medium text-foreground mt-0.5">{PHASES.find((p) => p.name === phase)?.label}</p>
        </div>
      </div>
      {active && (
        <div className="w-full bg-border rounded-full h-1.5">
          <div className="h-1.5 rounded-full bg-primary transition-all duration-1000" style={{ width: `${pct}%` }} />
        </div>
      )}
      <Button size="sm" variant={active ? "destructive" : "outline"} onClick={active ? stop : start} className="gap-1.5">
        {active ? <><X className="size-3.5" /> Arrêter</> : <><Wind className="size-3.5" /> Démarrer la respiration</>}
      </Button>
      <p className="text-xs text-center text-muted-foreground">
        Inspirez 4s · Maintenez 7s · Expirez 8s — Répétez 3 fois
      </p>
    </div>
  )
}

// ── Composant principal ────────────────────────────────────────────────────
export function ActionPlanCard({ strategy, stressLevel }: ActionPlanCardProps) {
  const config  = modeConfig[strategy.mode]
  const Icon    = config.icon
  const [actionFeedback, setActionFeedback] = useState<Record<number, "up" | "down">>({})
  const [showPomodoro, setShowPomodoro]     = useState(false)
  const [showBreathing, setShowBreathing]   = useState(false)

  const hasPomodoro  = strategy.actions.some((a) => a.toLowerCase().includes("pomodoro") || a.toLowerCase().includes("25 min"))
  const hasBreathing = strategy.actions.some((a) => a.toLowerCase().includes("respiration") || a.toLowerCase().includes("4-7-8") || a.toLowerCase().includes("4s"))
  const isUrgent     = strategy.mode === "urgence"

  const fullText = `${strategy.title}. ${strategy.description}. Actions recommandées : ${strategy.actions.join(". ")}. ${strategy.justification}`

  return (
    <div className="flex flex-col gap-5">

      {/* En-tête */}
      <Card className="border-0 shadow-md">
        <CardHeader>
          <div className="flex items-start gap-3">
            <div className="flex size-12 items-center justify-center rounded-xl bg-primary/10 shrink-0">
              <Icon className="size-6 text-primary" />
            </div>
            <div className="flex-1">
              <CardTitle className="text-xl leading-snug">{strategy.title}</CardTitle>
              <CardDescription className="mt-1 leading-relaxed">{strategy.description}</CardDescription>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Badge variant="outline" className={cn("text-xs", config.badgeClass)}>{config.label}</Badge>
            <Badge variant="outline" className="text-xs">Stress : {stressLevel}/10</Badge>
            <AudioPlayer text={fullText} />
          </div>
        </CardHeader>
      </Card>

      {/* Outils rapides (si urgence ou mots-clés détectés) */}
      {(isUrgent || hasBreathing) && (
        <div className="flex gap-2 flex-wrap">
          <Button
            variant="outline" size="sm"
            className={cn("gap-1.5", showBreathing && "bg-blue-50 border-blue-300 text-blue-700")}
            onClick={() => setShowBreathing((s) => !s)}
          >
            <Wind className="size-4" />
            Exercice de respiration
          </Button>
          {(hasPomodoro || strategy.mode !== "urgence") && (
            <Button
              variant="outline" size="sm"
              className={cn("gap-1.5", showPomodoro && "bg-primary/10 border-primary/30 text-primary")}
              onClick={() => setShowPomodoro((s) => !s)}
            >
              <Timer className="size-4" />
              Timer Pomodoro
            </Button>
          )}
        </div>
      )}
      {!isUrgent && !hasBreathing && (
        <div className="flex gap-2 flex-wrap">
          {hasPomodoro && (
            <Button variant="outline" size="sm" className={cn("gap-1.5", showPomodoro && "bg-primary/10 border-primary/30 text-primary")} onClick={() => setShowPomodoro((s) => !s)}>
              <Timer className="size-4" /> Timer Pomodoro
            </Button>
          )}
          <Button variant="outline" size="sm" className={cn("gap-1.5", showBreathing && "bg-blue-50 border-blue-300 text-blue-700")} onClick={() => setShowBreathing((s) => !s)}>
            <Wind className="size-4" /> Respiration guidée
          </Button>
        </div>
      )}

      {showBreathing && <BreathingExercise />}
      {showPomodoro  && <PomodoroTimer />}

      {/* Actions avec feedback */}
      <Card className="border-0 shadow-md">
        <CardHeader>
          <CardTitle className="text-lg">Actions recommandées</CardTitle>
          <CardDescription className="text-xs">Indiquez si chaque action vous a été utile.</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="flex flex-col gap-3">
            {strategy.actions.map((action, i) => (
              <li key={i} className={cn("flex items-start gap-3 rounded-lg p-3 transition-colors", actionFeedback[i] === "up" ? "bg-emerald-50 border border-emerald-200" : actionFeedback[i] === "down" ? "bg-red-50 border border-red-200" : "bg-secondary/30")}>
                <CheckCircle2 className={cn("mt-0.5 size-5 shrink-0", actionFeedback[i] === "up" ? "text-emerald-600" : actionFeedback[i] === "down" ? "text-red-400" : "text-primary")} />
                <span className="flex-1 text-sm leading-relaxed text-foreground">{action}</span>
                <div className="flex gap-1 shrink-0">
                  <button onClick={() => setActionFeedback((p) => ({ ...p, [i]: p[i] === "up" ? undefined as unknown as "up" : "up" }))}
                    className={cn("rounded p-1 transition-colors", actionFeedback[i] === "up" ? "text-emerald-600" : "text-muted-foreground hover:text-emerald-600")}>
                    <ThumbsUp className="size-3.5" />
                  </button>
                  <button onClick={() => setActionFeedback((p) => ({ ...p, [i]: p[i] === "down" ? undefined as unknown as "down" : "down" }))}
                    className={cn("rounded p-1 transition-colors", actionFeedback[i] === "down" ? "text-red-500" : "text-muted-foreground hover:text-red-500")}>
                    <ThumbsDown className="size-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {/* Justification */}
      <Card className="border-0 bg-secondary/50 shadow-sm">
        <CardHeader>
          <CardTitle className="text-base">Pourquoi cette stratégie ?</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-relaxed text-muted-foreground">{strategy.justification}</p>
        </CardContent>
      </Card>
    </div>
  )
}
