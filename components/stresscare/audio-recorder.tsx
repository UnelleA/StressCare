"use client"

import { useState, useRef, useCallback, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Mic, Square, Loader2, AlertCircle, Play, Pause, RefreshCw, Check, Replace } from "lucide-react"

type RecorderState = "idle" | "requesting" | "recording" | "processing" | "ready" | "error"

interface AudioRecorderProps {
  onTranscription: (text: string) => void
  existingText?: string
  onReplaceText?: (text: string) => void
}

export function AudioRecorder({ onTranscription, existingText, onReplaceText }: AudioRecorderProps) {
  const [state, setState] = useState<RecorderState>("idle")
  const [errorMsg, setErrorMsg] = useState("")
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [transcribedText, setTranscribedText] = useState<string | null>(null)
  const [permissionDenied, setPermissionDenied] = useState(false)

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const streamRef = useRef<MediaStream | null>(null)
  const audioBlobRef = useRef<Blob | null>(null)
  const audioElRef = useRef<HTMLAudioElement | null>(null)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop())
      }
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl)
      }
      if (timerRef.current) {
        clearInterval(timerRef.current)
      }
    }
  }, [audioUrl])

  const requestPermission = useCallback(async () => {
    setState("requesting")
    setErrorMsg("")
    setPermissionDenied(false)

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      })
      // Permission granted, stop immediately and proceed to recording
      stream.getTracks().forEach((t) => t.stop())
      return true
    } catch (err) {
      console.error("[AudioRecorder] Permission denied:", err)
      setPermissionDenied(true)
      setErrorMsg("Acces au microphone refuse. Veuillez autoriser l'acces dans les parametres de votre navigateur.")
      setState("error")
      return false
    }
  }, [])

  const startRecording = useCallback(async () => {
    setErrorMsg("")
    setAudioUrl(null)
    audioBlobRef.current = null
    setElapsed(0)
    setTranscribedText(null)

    // First request permission
    const hasPermission = await requestPermission()
    if (!hasPermission) return

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      })
      streamRef.current = stream

      // Choose the best supported mimeType for cross-browser compatibility
      let mimeType = "audio/webm"
      if (MediaRecorder.isTypeSupported("audio/webm;codecs=opus")) {
        mimeType = "audio/webm;codecs=opus"
      } else if (MediaRecorder.isTypeSupported("audio/mp4")) {
        mimeType = "audio/mp4"
      } else if (MediaRecorder.isTypeSupported("audio/ogg")) {
        mimeType = "audio/ogg"
      }

      const mr = new MediaRecorder(stream, { mimeType })
      mediaRecorderRef.current = mr
      chunksRef.current = []

      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data)
      }

      mr.onstop = async () => {
        // Stop all tracks
        stream.getTracks().forEach((t) => t.stop())
        streamRef.current = null

        if (timerRef.current) {
          clearInterval(timerRef.current)
          timerRef.current = null
        }

        const blob = new Blob(chunksRef.current, { type: mimeType })
        audioBlobRef.current = blob
        const url = URL.createObjectURL(blob)
        setAudioUrl(url)

        // Now transcribe
        setState("processing")
        try {
          const formData = new FormData()
          formData.append("audio", blob, "recording.webm")

          const res = await fetch("/api/transcribe", {
            method: "POST",
            body: formData,
          })

          if (!res.ok) {
            const err = await res.json().catch(() => ({ error: "Erreur inconnue" }))
            throw new Error(err.error || "Erreur de transcription")
          }

          const data = await res.json()
          if (data.text) {
            setTranscribedText(data.text)
            // Auto-fill if no existing text
            if (!existingText || existingText.trim() === "") {
              onTranscription(data.text)
            }
          }
          setState("ready")
        } catch (err) {
          console.error("[AudioRecorder] Transcription error:", err)
          setErrorMsg(
            err instanceof Error
              ? err.message
              : "Erreur de transcription. Vous pouvez saisir le texte manuellement."
          )
          setState("error")
        }
      }

      mr.onerror = (event) => {
        console.error("[AudioRecorder] MediaRecorder error:", event)
        stream.getTracks().forEach((t) => t.stop())
        setErrorMsg("Erreur lors de l'enregistrement. Verifiez que votre microphone fonctionne correctement.")
        setState("error")
      }

      mr.start(250) // collect chunks every 250ms
      setState("recording")

      // Timer
      timerRef.current = setInterval(() => {
        setElapsed((prev) => prev + 1)
      }, 1000)
    } catch (err) {
      console.error("[AudioRecorder] Start recording error:", err)
      setErrorMsg("Impossible d'acceder au microphone. Verifiez les permissions de votre navigateur.")
      setState("error")
    }
  }, [requestPermission, existingText, onTranscription])

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
      mediaRecorderRef.current.stop()
    }
  }, [])

  const togglePlayback = useCallback(() => {
    if (!audioUrl) return
    if (!audioElRef.current) {
      const audio = new Audio(audioUrl)
      audioElRef.current = audio
      audio.onended = () => setIsPlaying(false)
    }
    if (isPlaying) {
      audioElRef.current.pause()
      setIsPlaying(false)
    } else {
      audioElRef.current.play()
      setIsPlaying(true)
    }
  }, [audioUrl, isPlaying])

  const handleReplaceText = useCallback(() => {
    if (transcribedText && onReplaceText) {
      onReplaceText(transcribedText)
    } else if (transcribedText) {
      onTranscription(transcribedText)
    }
  }, [transcribedText, onReplaceText, onTranscription])

  const resetRecorder = useCallback(() => {
    if (audioUrl) URL.revokeObjectURL(audioUrl)
    if (audioElRef.current) {
      audioElRef.current.pause()
      audioElRef.current = null
    }
    setAudioUrl(null)
    audioBlobRef.current = null
    setState("idle")
    setErrorMsg("")
    setElapsed(0)
    setIsPlaying(false)
    setTranscribedText(null)
    setPermissionDenied(false)
  }, [audioUrl])

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60)
    const sec = s % 60
    return `${m}:${sec.toString().padStart(2, "0")}`
  }

  return (
    <div className="flex flex-col items-center gap-3">
      {state === "idle" && (
        <Button onClick={startRecording} variant="outline" className="gap-2">
          <Mic className="size-4" />
          Enregistrer un message vocal
        </Button>
      )}

      {state === "requesting" && (
        <Button disabled variant="outline" className="gap-2">
          <Loader2 className="size-4 animate-spin" />
          Demande d{"'"}acces au microphone...
        </Button>
      )}

      {state === "recording" && (
        <div className="flex flex-col items-center gap-3">
          <div className="flex items-center gap-3">
            <div className="size-3 animate-pulse rounded-full bg-red-500" />
            <span className="text-sm font-medium tabular-nums text-foreground">
              {formatTime(elapsed)}
            </span>
          </div>
          <Button onClick={stopRecording} variant="destructive" className="gap-2">
            <Square className="size-4" />
            Arreter l{"'"}enregistrement
          </Button>
          <p className="text-xs text-muted-foreground">Parlez clairement...</p>
        </div>
      )}

      {state === "processing" && (
        <div className="flex flex-col items-center gap-3">
          {audioUrl && (
            <Button variant="ghost" size="sm" className="gap-2" onClick={togglePlayback}>
              {isPlaying ? <Pause className="size-4" /> : <Play className="size-4" />}
              {isPlaying ? "Pause" : "Ecouter"}
            </Button>
          )}
          <div className="flex items-center gap-2">
            <Loader2 className="size-4 animate-spin text-primary" />
            <span className="text-sm text-muted-foreground">Transcription en cours...</span>
          </div>
        </div>
      )}

      {state === "ready" && (
        <div className="flex flex-col items-center gap-3">
          {/* Success message */}
          <Alert className="border-green-200 bg-green-50">
            <Check className="size-4 text-green-600" />
            <AlertDescription className="text-green-800">
              Transcription terminee !
            </AlertDescription>
          </Alert>

          {/* Transcribed text preview */}
          {transcribedText && (
            <div className="w-full max-w-md rounded-lg bg-muted/50 p-3">
              <p className="text-xs font-medium text-muted-foreground mb-1">Texte transcrit :</p>
              <p className="text-sm text-foreground">{transcribedText}</p>
            </div>
          )}

          {/* Action buttons */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            {audioUrl && (
              <Button variant="ghost" size="sm" className="gap-2" onClick={togglePlayback}>
                {isPlaying ? <Pause className="size-4" /> : <Play className="size-4" />}
                {isPlaying ? "Pause" : "Reecouter"}
              </Button>
            )}

            {/* Show replace button if there's existing text different from transcription */}
            {transcribedText && existingText && existingText.trim() !== "" && existingText !== transcribedText && (
              <Button variant="secondary" size="sm" className="gap-2" onClick={handleReplaceText}>
                <Replace className="size-4" />
                Remplacer le texte
              </Button>
            )}

            <Button variant="outline" size="sm" className="gap-2" onClick={resetRecorder}>
              <RefreshCw className="size-4" />
              Nouvel enregistrement
            </Button>
          </div>
        </div>
      )}

      {state === "error" && (
        <div className="flex flex-col items-center gap-3">
          <Alert variant="destructive" className="max-w-md">
            <AlertCircle className="size-4" />
            <AlertDescription>{errorMsg}</AlertDescription>
          </Alert>

          {permissionDenied && (
            <p className="text-xs text-muted-foreground text-center max-w-md">
              Pour autoriser l{"'"}acces : cliquez sur l{"'"}icone de cadenas dans la barre d{"'"}adresse de votre navigateur, puis autorisez le microphone.
            </p>
          )}

          {/* Show audio playback if we have it (transcription failed but recording worked) */}
          {audioUrl && (
            <Button variant="ghost" size="sm" className="gap-2" onClick={togglePlayback}>
              {isPlaying ? <Pause className="size-4" /> : <Play className="size-4" />}
              Ecouter l{"'"}enregistrement
            </Button>
          )}

          <Button variant="outline" size="sm" onClick={resetRecorder}>
            Reessayer
          </Button>
        </div>
      )}
    </div>
  )
}
