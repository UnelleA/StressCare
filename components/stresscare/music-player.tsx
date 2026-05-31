"use client"

import { useState, useRef, useEffect, useCallback } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Play, Pause, Volume2, VolumeX, SkipForward } from "lucide-react"
import { cn } from "@/lib/utils"

interface MusicPlayerProps {
  category: "focus" | "relax" | "motivation"
  track?: string
  className?: string
}

// Configuration des ambiances sonores générées par Web Audio API
const PRESETS: Record<string, Array<{ title: string; artist: string; config: SoundConfig }>> = {
  relax: [
    {
      title: "Onde apaisante — Sol",
      artist: "Relaxation guidée",
      config: { baseFreq: 196, harmonics: [1, 1.5, 2, 3], volumes: [0.18, 0.08, 0.04, 0.02], lfoFreq: 0.08, lfoDepth: 0.03, type: "sine" },
    },
    {
      title: "Respiration sonore — Fa",
      artist: "Méditation douce",
      config: { baseFreq: 174, harmonics: [1, 2, 3], volumes: [0.16, 0.06, 0.02], lfoFreq: 0.05, lfoDepth: 0.04, type: "sine" },
    },
    {
      title: "Bourdonnement calme — La",
      artist: "Détente profonde",
      config: { baseFreq: 220, harmonics: [1, 1.333, 1.5], volumes: [0.15, 0.05, 0.03], lfoFreq: 0.06, lfoDepth: 0.025, type: "sine" },
    },
  ],
  focus: [
    {
      title: "Concentration — Do",
      artist: "Travail actif",
      config: { baseFreq: 256, harmonics: [1, 2, 3, 4], volumes: [0.12, 0.05, 0.03, 0.01], lfoFreq: 0.12, lfoDepth: 0.02, type: "sine" },
    },
    {
      title: "Clarté mentale — Ré",
      artist: "Flux créatif",
      config: { baseFreq: 288, harmonics: [1, 1.5, 2], volumes: [0.13, 0.04, 0.02], lfoFreq: 0.10, lfoDepth: 0.015, type: "sine" },
    },
    {
      title: "Profondeur — Si♭",
      artist: "Immersion totale",
      config: { baseFreq: 233, harmonics: [1, 2, 2.5], volumes: [0.14, 0.05, 0.02], lfoFreq: 0.09, lfoDepth: 0.02, type: "sine" },
    },
  ],
  motivation: [
    {
      title: "Élan — Mi",
      artist: "Énergie positive",
      config: { baseFreq: 329, harmonics: [1, 2, 3], volumes: [0.14, 0.06, 0.03], lfoFreq: 0.18, lfoDepth: 0.02, type: "triangle" },
    },
    {
      title: "Dynamisme — Sol",
      artist: "Confiance",
      config: { baseFreq: 392, harmonics: [1, 1.5, 2, 3], volumes: [0.12, 0.05, 0.03, 0.015], lfoFreq: 0.20, lfoDepth: 0.025, type: "triangle" },
    },
    {
      title: "Force — La",
      artist: "Dépassement",
      config: { baseFreq: 440, harmonics: [1, 2, 3], volumes: [0.12, 0.05, 0.02], lfoFreq: 0.15, lfoDepth: 0.02, type: "triangle" },
    },
  ],
}

interface SoundConfig {
  baseFreq: number
  harmonics: number[]
  volumes: number[]
  lfoFreq: number
  lfoDepth: number
  type: OscillatorType
}

const CATEGORY_CONFIG = {
  relax:      { label: "Relaxation",    desc: "Sons méditatifs générés" },
  focus:      { label: "Concentration", desc: "Ondes de concentration" },
  motivation: { label: "Motivation",    desc: "Tonalités dynamisantes" },
}

interface AudioNodes {
  ctx: AudioContext
  gainMaster: GainNode
  oscillators: OscillatorNode[]
  lfo: OscillatorNode
  lfoGain: GainNode
}

export function MusicPlayer({ category, className }: MusicPlayerProps) {
  const presets = PRESETS[category] || PRESETS.relax
  const config  = CATEGORY_CONFIG[category] || CATEGORY_CONFIG.relax

  const [presetIdx, setPresetIdx]   = useState(0)
  const [isPlaying, setIsPlaying]   = useState(false)
  const [volume, setVolume]         = useState(0.7)
  const [isMuted, setIsMuted]       = useState(false)
  const [elapsed, setElapsed]       = useState(0)

  const nodesRef    = useRef<AudioNodes | null>(null)
  const timerRef    = useRef<ReturnType<typeof setInterval> | null>(null)
  const current     = presets[presetIdx]

  // Nettoyer au démontage
  useEffect(() => {
    return () => {
      stopSound()
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [])

  // Sync volume
  useEffect(() => {
    if (nodesRef.current) {
      nodesRef.current.gainMaster.gain.value = isMuted ? 0 : volume
    }
  }, [volume, isMuted])

  const stopSound = useCallback(() => {
    if (nodesRef.current) {
      try {
        nodesRef.current.oscillators.forEach(o => { o.stop(); o.disconnect() })
        nodesRef.current.lfo.stop()
        nodesRef.current.lfo.disconnect()
        nodesRef.current.lfoGain.disconnect()
        nodesRef.current.gainMaster.disconnect()
        nodesRef.current.ctx.close()
      } catch { /* ignore */ }
      nodesRef.current = null
    }
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null }
    setIsPlaying(false)
    setElapsed(0)
  }, [])

  const startSound = useCallback(() => {
    stopSound()
    const cfg = current.config

    try {
      const ctx         = new AudioContext()
      const gainMaster  = ctx.createGain()
      gainMaster.gain.value = isMuted ? 0 : volume
      gainMaster.connect(ctx.destination)

      // LFO pour modulation douce du volume
      const lfo     = ctx.createOscillator()
      const lfoGain = ctx.createGain()
      lfo.frequency.value  = cfg.lfoFreq
      lfoGain.gain.value   = cfg.lfoDepth
      lfo.connect(lfoGain)
      lfoGain.connect(gainMaster.gain)
      lfo.start()

      // Oscillateurs harmoniques
      const oscillators = cfg.harmonics.map((ratio, i) => {
        const osc  = ctx.createOscillator()
        const gain = ctx.createGain()

        osc.type            = i === 0 ? cfg.type : "sine"
        osc.frequency.value = cfg.baseFreq * ratio

        // Légère désaccordage pour richesse sonore
        if (i > 0) osc.detune.value = (Math.random() - 0.5) * 4

        gain.gain.value = cfg.volumes[i] || 0.01
        osc.connect(gain)
        gain.connect(gainMaster)
        osc.start()
        return osc
      })

      nodesRef.current = { ctx, gainMaster, oscillators, lfo, lfoGain }
      setIsPlaying(true)

      // Timer d'affichage
      const start = Date.now()
      timerRef.current = setInterval(() => {
        setElapsed(Math.floor((Date.now() - start) / 1000))
      }, 1000)

    } catch (e) {
      console.error("[MusicPlayer] Web Audio error:", e)
    }
  }, [current, volume, isMuted, stopSound])

  const togglePlay = useCallback(() => {
    if (isPlaying) stopSound()
    else startSound()
  }, [isPlaying, stopSound, startSound])

  const nextPreset = useCallback(() => {
    stopSound()
    setPresetIdx(i => (i + 1) % presets.length)
  }, [stopSound, presets.length])

  const formatTime = (s: number) => `${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`

  return (
    <Card className={cn("border-0 shadow-sm", className)}>
      <CardContent className="p-4">
        <div className="flex flex-col gap-3">

          {/* En-tête */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-secondary border border-border text-sm">
                🎵
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-foreground truncate">{current.title}</p>
                <p className="text-xs text-muted-foreground truncate">{current.artist}</p>
              </div>
            </div>
            <span className="text-xs font-medium px-2 py-0.5 rounded-full border border-border bg-secondary text-muted-foreground shrink-0">
              {config.label}
            </span>
          </div>

          {/* Timer et état */}
          <div className="flex items-center gap-2">
            <div className="h-1 flex-1 rounded-full bg-secondary overflow-hidden">
              {isPlaying && (
                <div
                  className="h-full bg-primary rounded-full transition-none"
                  style={{ width: `${Math.min((elapsed % 60) / 60 * 100, 100)}%`, transition: "width 1s linear" }}
                />
              )}
            </div>
            <span className="text-xs tabular-nums text-muted-foreground min-w-[36px] text-right">
              {isPlaying ? formatTime(elapsed) : "0:00"}
            </span>
          </div>

          {/* Contrôles */}
          <div className="flex items-center justify-between">
            {/* Volume */}
            <div className="flex items-center gap-2">
              <Button
                variant="ghost" size="icon"
                className="size-7 text-muted-foreground hover:text-foreground"
                onClick={() => setIsMuted(m => !m)}
                aria-label={isMuted ? "Réactiver le son" : "Couper le son"}
              >
                {isMuted ? <VolumeX className="size-3.5" /> : <Volume2 className="size-3.5" />}
              </Button>
              <input
                type="range" min={0} max={100} step={5}
                value={Math.round((isMuted ? 0 : volume) * 100)}
                onChange={e => { setVolume(Number(e.target.value) / 100); setIsMuted(false) }}
                className="w-20 accent-primary cursor-pointer"
                aria-label="Volume"
              />
            </div>

            {/* Play / Pause */}
            <Button
              onClick={togglePlay}
              variant="outline"
              size="icon"
              className={cn("size-10 rounded-full transition-colors", isPlaying && "bg-primary text-primary-foreground hover:bg-primary/90 border-primary")}
              aria-label={isPlaying ? "Pause" : "Lire"}
            >
              {isPlaying ? <Pause className="size-4" /> : <Play className="size-4 ml-0.5" />}
            </Button>

            {/* Suivant */}
            <Button
              variant="ghost" size="icon"
              className="size-7 text-muted-foreground hover:text-foreground"
              onClick={nextPreset}
              title="Ambiance suivante"
            >
              <SkipForward className="size-3.5" />
            </Button>
          </div>

          {/* Note explicative */}
          {!isPlaying && (
            <p className="text-xs text-center text-muted-foreground">
              {config.desc} — fonctionne sans connexion internet
            </p>
          )}
          {isPlaying && (
            <p className="text-xs text-center text-muted-foreground">
              En cours de lecture… Réglez le volume selon votre confort.
            </p>
          )}

          {/* Sélecteur de preset */}
          <div className="flex justify-center gap-1.5">
            {presets.map((_, i) => (
              <button
                key={i}
                onClick={() => { stopSound(); setPresetIdx(i) }}
                className={cn(
                  "size-1.5 rounded-full transition-colors",
                  i === presetIdx ? "bg-primary" : "bg-muted-foreground/30 hover:bg-muted-foreground/60"
                )}
                aria-label={`Ambiance ${i + 1}`}
              />
            ))}
          </div>

        </div>
      </CardContent>
    </Card>
  )
}
