"use client"

import { useState, useRef, useCallback, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Mic, Square, Loader2, AlertCircle, RefreshCw, Check } from "lucide-react"

type RecorderState = "idle" | "requesting" | "recording" | "ready" | "error"

interface AudioRecorderProps {
  onTranscription: (text: string) => void
  existingText?: string
  onReplaceText?: (text: string) => void
}

// Déclaration des types Web Speech API (non inclus dans les types TypeScript de base)
interface SpeechRecognitionEvent extends Event {
  results: SpeechRecognitionResultList
  resultIndex: number
}
interface SpeechRecognitionErrorEvent extends Event {
  error: string
}
interface SpeechRecognition extends EventTarget {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  start(): void
  stop(): void
  abort(): void
  onstart: ((e: Event) => void) | null
  onend: ((e: Event) => void) | null
  onresult: ((e: SpeechRecognitionEvent) => void) | null
  onerror: ((e: SpeechRecognitionErrorEvent) => void) | null
}
declare global {
  interface Window {
    SpeechRecognition: new () => SpeechRecognition
    webkitSpeechRecognition: new () => SpeechRecognition
  }
}

export function AudioRecorder({ onTranscription, existingText, onReplaceText }: AudioRecorderProps) {
  const [state, setState]                   = useState<RecorderState>("idle")
  const [errorMsg, setErrorMsg]             = useState("")
  const [interimText, setInterimText]       = useState("")
  const [finalText, setFinalText]           = useState("")
  const [elapsed, setElapsed]               = useState(0)
  const [browserSupported, setBrowserSupported] = useState(true)

  const recognitionRef = useRef<SpeechRecognition | null>(null)
  const timerRef       = useRef<ReturnType<typeof setInterval> | null>(null)
  const finalTextRef   = useRef("")

  // Vérifier le support du navigateur au montage
  useEffect(() => {
    const supported = !!(window.SpeechRecognition || window.webkitSpeechRecognition)
    setBrowserSupported(supported)
  }, [])

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60)
    const sec = s % 60
    return `${m}:${sec.toString().padStart(2, "0")}`
  }

  const startRecording = useCallback(async () => {
    setErrorMsg("")
    setInterimText("")
    setFinalText("")
    finalTextRef.current = ""
    setElapsed(0)
    setState("requesting")

    // Vérifier la permission microphone
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      stream.getTracks().forEach((t) => t.stop())
    } catch {
      setErrorMsg(
        "Accès au microphone refusé. Veuillez autoriser l'accès dans les paramètres de votre navigateur."
      )
      setState("error")
      return
    }

    // Initialiser Web Speech API
    const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognitionAPI) {
      setErrorMsg("Votre navigateur ne supporte pas la reconnaissance vocale. Utilisez Chrome ou Edge.")
      setState("error")
      return
    }

    const recognition = new SpeechRecognitionAPI()
    recognition.lang            = "fr-FR"
    recognition.continuous      = true   // continuer à écouter sans s'arrêter
    recognition.interimResults  = true   // afficher les résultats en temps réel
    recognition.maxAlternatives = 1

    recognition.onstart = () => {
      setState("recording")
      // Démarrer le timer
      timerRef.current = setInterval(() => {
        setElapsed((prev) => prev + 1)
      }, 1000)
    }

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let interim = ""
      let final   = finalTextRef.current

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript
        if (event.results[i].isFinal) {
          final += (final ? " " : "") + transcript.trim()
        } else {
          interim += transcript
        }
      }

      finalTextRef.current = final
      setFinalText(final)
      setInterimText(interim)
    }

    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      console.error("[AudioRecorder] Erreur reconnaissance :", event.error)

      if (timerRef.current) {
        clearInterval(timerRef.current)
        timerRef.current = null
      }

      if (event.error === "not-allowed") {
        setErrorMsg("Accès au microphone refusé. Veuillez vérifier les permissions de votre navigateur.")
      } else if (event.error === "network") {
        setErrorMsg("Erreur réseau. La reconnaissance vocale nécessite une connexion internet.")
      } else if (event.error === "no-speech") {
        // Pas une vraie erreur — l'utilisateur n'a pas parlé
        if (finalTextRef.current) {
          setFinalText(finalTextRef.current)
          setState("ready")
        } else {
          setErrorMsg("Aucune parole détectée. Veuillez réessayer en parlant clairement.")
          setState("error")
        }
        return
      } else {
        setErrorMsg(`Erreur de reconnaissance vocale : ${event.error}. Veuillez réessayer.`)
      }
      setState("error")
    }

    recognition.onend = () => {
      if (timerRef.current) {
        clearInterval(timerRef.current)
        timerRef.current = null
      }
      setInterimText("")

      if (finalTextRef.current.trim()) {
        setFinalText(finalTextRef.current)
        setState("ready")
        // Injecter automatiquement si pas de texte existant
        if (!existingText || existingText.trim() === "") {
          onTranscription(finalTextRef.current)
        }
      } else if (state !== "error") {
        setErrorMsg("Aucun texte transcrit. Vérifiez que votre microphone fonctionne et parlez clairement.")
        setState("error")
      }
    }

    recognitionRef.current = recognition
    recognition.start()
  }, [existingText, onTranscription, state])

  const stopRecording = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop()
      recognitionRef.current = null
    }
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const handleUseText = useCallback(() => {
    if (finalText) {
      if (existingText && existingText.trim() !== "" && onReplaceText) {
        onReplaceText(finalText)
      } else {
        onTranscription(finalText)
      }
    }
  }, [finalText, existingText, onReplaceText, onTranscription])

  const reset = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.abort()
      recognitionRef.current = null
    }
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
    setState("idle")
    setErrorMsg("")
    setInterimText("")
    setFinalText("")
    finalTextRef.current = ""
    setElapsed(0)
  }, [])

  // Nettoyage au démontage
  useEffect(() => {
    return () => {
      if (recognitionRef.current) recognitionRef.current.abort()
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [])

  if (!browserSupported) {
    return (
      <Alert className="max-w-md border-amber-200 bg-amber-50">
        <AlertCircle className="size-4 text-amber-600" />
        <AlertDescription className="text-amber-800 text-sm">
          La reconnaissance vocale n&apos;est pas disponible sur ce navigateur.
          Utilisez <strong>Chrome</strong> ou <strong>Edge</strong> pour cette fonctionnalité.
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <div className="flex flex-col items-center gap-3 w-full">

      {/* ── IDLE ── */}
      {state === "idle" && (
        <Button onClick={startRecording} variant="outline" className="gap-2">
          <Mic className="size-4" />
          Enregistrer un message vocal
        </Button>
      )}

      {/* ── REQUESTING ── */}
      {state === "requesting" && (
        <Button disabled variant="outline" className="gap-2">
          <Loader2 className="size-4 animate-spin" />
          Demande d&apos;accès au microphone…
        </Button>
      )}

      {/* ── RECORDING ── */}
      {state === "recording" && (
        <div className="flex flex-col items-center gap-3 w-full">
          {/* Indicateur d'enregistrement */}
          <div className="flex items-center gap-3">
            <div className="size-3 animate-pulse rounded-full bg-red-500" />
            <span className="text-sm font-medium tabular-nums text-foreground">
              {formatTime(elapsed)}
            </span>
            <span className="text-xs text-muted-foreground">En cours d&apos;écoute…</span>
          </div>

          {/* Transcription en temps réel */}
          {(finalText || interimText) && (
            <div className="w-full max-w-md rounded-lg border border-primary/20 bg-primary/5 p-3">
              <p className="text-xs font-medium text-muted-foreground mb-1">
                Transcription en direct :
              </p>
              <p className="text-sm text-foreground leading-relaxed">
                {finalText}
                {interimText && (
                  <span className="text-muted-foreground italic"> {interimText}</span>
                )}
              </p>
            </div>
          )}

          <Button onClick={stopRecording} variant="destructive" className="gap-2">
            <Square className="size-4" />
            Arrêter l&apos;enregistrement
          </Button>
          <p className="text-xs text-muted-foreground">Parlez clairement, près du microphone.</p>
        </div>
      )}

      {/* ── READY ── */}
      {state === "ready" && (
        <div className="flex flex-col items-center gap-3 w-full">
          <Alert className="max-w-md border-green-200 bg-green-50">
            <Check className="size-4 text-green-600" />
            <AlertDescription className="text-green-800">
              Transcription terminée avec succès !
            </AlertDescription>
          </Alert>

          {/* Aperçu du texte transcrit */}
          {finalText && (
            <div className="w-full max-w-md rounded-lg bg-muted/50 p-3">
              <p className="text-xs font-medium text-muted-foreground mb-1">
                Texte transcrit :
              </p>
              <p className="text-sm text-foreground leading-relaxed">{finalText}</p>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2">
            {/* Bouton utiliser / remplacer */}
            {finalText && existingText && existingText.trim() !== "" && existingText !== finalText && (
              <Button variant="secondary" size="sm" className="gap-2" onClick={handleUseText}>
                Remplacer le texte existant
              </Button>
            )}

            <Button variant="outline" size="sm" className="gap-2" onClick={reset}>
              <RefreshCw className="size-4" />
              Nouvel enregistrement
            </Button>
          </div>
        </div>
      )}

      {/* ── ERROR ── */}
      {state === "error" && (
        <div className="flex flex-col items-center gap-3">
          <Alert variant="destructive" className="max-w-md">
            <AlertCircle className="size-4" />
            <AlertDescription>{errorMsg}</AlertDescription>
          </Alert>
          <Button variant="outline" size="sm" onClick={reset} className="gap-2">
            <RefreshCw className="size-4" />
            Réessayer
          </Button>
        </div>
      )}
    </div>
  )
}
