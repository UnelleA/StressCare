"use client"

import { useState, useRef, useEffect } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { Play, Pause, Volume2, VolumeX, Music } from "lucide-react"

interface MusicPlayerProps {
  category: "focus" | "relax" | "motivation"
  track: string
  className?: string
}

const CATEGORY_LABELS = {
  focus: "Concentration",
  relax: "Relaxation",
  motivation: "Motivation",
}

const CATEGORY_COLORS = {
  focus: "bg-blue-500/10 text-blue-700 border-blue-200",
  relax: "bg-green-500/10 text-green-700 border-green-200",
  motivation: "bg-orange-500/10 text-orange-700 border-orange-200",
}

// Map tracks to local audio files (placeholders)
function getAudioSrc(category: string, track: string): string {
  // In production, these would be real audio files in /public/audio/
  // For now, we use placeholder paths
  const categoryMap: Record<string, string> = {
    focus: "/audio/focus-1.mp3",
    relax: "/audio/relax-1.mp3",
    motivation: "/audio/motivation-1.mp3",
  }
  return categoryMap[category] || "/audio/relax-1.mp3"
}

export function MusicPlayer({ category, track, className }: MusicPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [volume, setVolume] = useState(0.7)
  const [isMuted, setIsMuted] = useState(false)
  const [progress, setProgress] = useState(0)
  const [duration, setDuration] = useState(0)
  const [isLoaded, setIsLoaded] = useState(false)
  const [error, setError] = useState(false)

  const audioSrc = getAudioSrc(category, track)

  useEffect(() => {
    const audio = new Audio()
    audioRef.current = audio
    
    audio.volume = volume
    audio.src = audioSrc
    
    audio.onloadedmetadata = () => {
      setDuration(audio.duration)
      setIsLoaded(true)
    }
    
    audio.ontimeupdate = () => {
      setProgress((audio.currentTime / audio.duration) * 100 || 0)
    }
    
    audio.onended = () => {
      setIsPlaying(false)
      setProgress(0)
    }
    
    audio.onerror = () => {
      setError(true)
    }

    return () => {
      audio.pause()
      audio.src = ""
    }
  }, [audioSrc, volume])

  const togglePlay = () => {
    if (!audioRef.current) return
    if (isPlaying) {
      audioRef.current.pause()
    } else {
      audioRef.current.play().catch(() => setError(true))
    }
    setIsPlaying(!isPlaying)
  }

  const toggleMute = () => {
    if (!audioRef.current) return
    audioRef.current.muted = !isMuted
    setIsMuted(!isMuted)
  }

  const handleVolumeChange = (value: number[]) => {
    const newVolume = value[0]
    setVolume(newVolume)
    if (audioRef.current) {
      audioRef.current.volume = newVolume
    }
    if (newVolume > 0 && isMuted) {
      setIsMuted(false)
      if (audioRef.current) audioRef.current.muted = false
    }
  }

  const handleProgressChange = (value: number[]) => {
    if (!audioRef.current || !duration) return
    const newProgress = value[0]
    setProgress(newProgress)
    audioRef.current.currentTime = (newProgress / 100) * duration
  }

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60)
    const s = Math.floor(seconds % 60)
    return `${m}:${s.toString().padStart(2, "0")}`
  }

  if (error) {
    return (
      <Card className={className}>
        <CardContent className="flex items-center gap-3 p-4">
          <Music className="size-5 text-muted-foreground" />
          <div className="flex-1">
            <p className="text-sm font-medium">{track}</p>
            <p className="text-xs text-muted-foreground">
              Fichier audio non disponible. Utilisez votre application de musique preferee.
            </p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className={className}>
      <CardContent className="flex flex-col gap-3 p-4">
        <div className="flex items-center gap-3">
          <div className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${CATEGORY_COLORS[category]}`}>
            <Music className="size-5" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="truncate text-sm font-medium text-foreground">{track}</p>
            <p className="text-xs text-muted-foreground">{CATEGORY_LABELS[category]}</p>
          </div>
          <Button 
            variant="outline" 
            size="icon" 
            onClick={togglePlay}
            disabled={!isLoaded}
            className="shrink-0"
          >
            {isPlaying ? <Pause className="size-4" /> : <Play className="size-4" />}
          </Button>
        </div>

        {/* Progress bar */}
        <div className="flex items-center gap-2">
          <span className="w-10 text-xs tabular-nums text-muted-foreground">
            {formatTime((progress / 100) * duration)}
          </span>
          <Slider
            value={[progress]}
            onValueChange={handleProgressChange}
            max={100}
            step={0.1}
            className="flex-1"
          />
          <span className="w-10 text-xs tabular-nums text-muted-foreground">
            {formatTime(duration)}
          </span>
        </div>

        {/* Volume control */}
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={toggleMute} className="size-8">
            {isMuted || volume === 0 ? (
              <VolumeX className="size-4" />
            ) : (
              <Volume2 className="size-4" />
            )}
          </Button>
          <Slider
            value={[isMuted ? 0 : volume]}
            onValueChange={handleVolumeChange}
            max={1}
            step={0.01}
            className="w-24"
          />
        </div>
      </CardContent>
    </Card>
  )
}
