"use client"

import { useState, useCallback, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Slider } from "@/components/ui/slider"
import { cn } from "@/lib/utils"
import { Check, Volume2, VolumeX, AlertCircle, ChevronRight, Mic, Square, Loader2, RefreshCw } from "lucide-react"
import type { QuestionType } from "@/lib/types"

// Options qui déclenchent une zone de texte complémentaire
const OPTIONS_NEEDING_DETAIL: Record<string, string> = {
  "Globalement oui, mais j'ajouterais quelque chose": "Qu'est-ce que vous souhaitez ajouter ou préciser ?",
  "Non, je voudrais préciser": "Pouvez-vous préciser ce qui est inexact ou incomplet ?",
  "C'est globalement correct, mais j'ajouterais quelque chose": "Qu'est-ce que vous souhaitez ajouter ?",
  "Autre (précisez)": "Précisez votre réponse :",
  "J'ai du mal à comprendre la matière": "Quelle partie vous pose le plus de difficultés ?",
  "J'ai du mal à me concentrer pour réviser": "Qu'est-ce qui vous distrait ou vous empêche de vous concentrer ?",
  "J'ai des gens mais je n'ose pas en parler": "Qu'est-ce qui vous retient d'en parler ?",
}

const CONFIRMATION_OPTIONS_WITH_DETAIL = new Set([
  "Globalement oui, mais j'ajouterais quelque chose",
  "Non, je voudrais préciser",
  "C'est globalement correct, mais j'ajouterais quelque chose",
])

// ── Composant micro inline ────────────────────────────────────────────────
function InlineMicButton({ onTranscript }: { onTranscript: (t: string) => void }) {
  const [state, setState] = useState<"idle" | "recording" | "error">("idle")
  const recRef = useRef<SpeechRecognition | null>(null)

  const toggle = useCallback(() => {
    if (state === "recording") {
      recRef.current?.stop()
      setState("idle")
      return
    }

    const SR = (window as Window & { SpeechRecognition?: new () => SpeechRecognition; webkitSpeechRecognition?: new () => SpeechRecognition }).SpeechRecognition
      || (window as Window & { webkitSpeechRecognition?: new () => SpeechRecognition }).webkitSpeechRecognition
    if (!SR) { setState("error"); return }

    const rec = new SR()
    rec.lang = "fr-FR"
    rec.continuous = false
    rec.interimResults = false

    rec.onresult = (e: SpeechRecognitionEvent) => {
      const text = e.results[0][0].transcript
      onTranscript(text)
      setState("idle")
    }
    rec.onerror = () => setState("error")
    rec.onend   = () => setState("idle")

    recRef.current = rec
    rec.start()
    setState("recording")
  }, [state, onTranscript])

  if (state === "error") return null

  return (
    <button
      type="button"
      onClick={toggle}
      title={state === "recording" ? "Arrêter l'enregistrement" : "Dicter ma réponse"}
      className={cn(
        "absolute right-2 top-2 flex size-8 items-center justify-center rounded-full border transition-colors",
        state === "recording"
          ? "border-red-300 bg-red-50 text-red-600 animate-pulse"
          : "border-border bg-background text-muted-foreground hover:text-foreground hover:border-primary"
      )}
    >
      {state === "recording" ? <Square className="size-3.5" /> : <Mic className="size-3.5" />}
    </button>
  )
}

interface DynamicStepRendererProps {
  question: string
  questionType: QuestionType
  options?: string[]
  minLength?: number
  maxLength?: number
  minValue?: number
  maxValue?: number
  assistantGuidance: string
  whyThisQuestion: string
  onAnswer: (answer: string) => void
  isSubmitting: boolean
}

export function DynamicStepRenderer({
  question, questionType, options = [],
  minLength = 0, maxLength = 600,
  minValue = 0, maxValue = 100,
  assistantGuidance, whyThisQuestion,
  onAnswer, isSubmitting,
}: DynamicStepRendererProps) {
  const [freeText, setFreeText]           = useState("")
  const [numberValue, setNumberValue]     = useState("")
  const [scaleValue, setScaleValue]       = useState(5)
  const [selectedSingle, setSelectedSingle] = useState<string | null>(null)
  const [selectedMulti, setSelectedMulti]   = useState<Set<string>>(new Set())
  const [detailText, setDetailText]         = useState("")
  const [isSpeaking, setIsSpeaking]         = useState(false)
  const [validationError, setValidationError] = useState("")

  // Réinitialiser à chaque nouvelle question
  useEffect(() => {
    setFreeText("")
    setNumberValue("")
    setScaleValue(5)
    setSelectedSingle(null)
    setSelectedMulti(new Set())
    setDetailText("")
    setValidationError("")
  }, [question])

  const needsDetail  = selectedSingle !== null && selectedSingle in OPTIONS_NEEDING_DETAIL
  const detailPrompt = selectedSingle ? OPTIONS_NEEDING_DETAIL[selectedSingle] : ""
  const detailRequired = selectedSingle !== null && CONFIRMATION_OPTIONS_WITH_DETAIL.has(selectedSingle)

  // TTS
  const speakText = useCallback((text: string) => {
    if (!("speechSynthesis" in window)) return
    if (isSpeaking) { window.speechSynthesis.cancel(); setIsSpeaking(false); return }
    const utt = new SpeechSynthesisUtterance(text)
    utt.lang = "fr-FR"; utt.rate = 0.9
    utt.onend = () => setIsSpeaking(false)
    utt.onerror = () => setIsSpeaking(false)
    setIsSpeaking(true)
    window.speechSynthesis.speak(utt)
  }, [isSpeaking])

  // Validation
  const validate = useCallback((): { valid: boolean; error: string } => {
    switch (questionType) {
      case "free_text": {
        const len = freeText.trim().length
        if (len === 0) return { valid: false, error: "Ce champ est obligatoire." }
        if (minLength > 0 && len < minLength)
          return { valid: false, error: `Minimum ${minLength} caractères requis.` }
        return { valid: true, error: "" }
      }
      case "number": {
        if (!numberValue) return { valid: false, error: "Ce champ est obligatoire." }
        const num = parseFloat(numberValue)
        if (isNaN(num)) return { valid: false, error: "Veuillez entrer un nombre valide." }
        if (num < minValue) return { valid: false, error: `Valeur minimale : ${minValue}.` }
        if (num > maxValue) return { valid: false, error: `Valeur maximale : ${maxValue}.` }
        return { valid: true, error: "" }
      }
      case "scale": return { valid: true, error: "" }
      case "single_choice":
        if (!selectedSingle) return { valid: false, error: "Veuillez sélectionner une option." }
        if (detailRequired && !detailText.trim())
          return { valid: false, error: "Veuillez préciser votre réponse dans le champ ci-dessous." }
        return { valid: true, error: "" }
      case "multi_choice":
        if (selectedMulti.size === 0)
          return { valid: false, error: "Veuillez sélectionner au moins une option." }
        return { valid: true, error: "" }
      default: return { valid: true, error: "" }
    }
  }, [questionType, freeText, numberValue, selectedSingle, selectedMulti,
      minLength, minValue, maxValue, detailRequired, detailText])

  const handleSubmit = useCallback(() => {
    const { valid, error } = validate()
    if (!valid) { setValidationError(error); return }
    setValidationError("")
    let answer = ""
    switch (questionType) {
      case "free_text":     answer = freeText.trim(); break
      case "number":        answer = numberValue; break
      case "scale":         answer = String(scaleValue); break
      case "single_choice": answer = detailText.trim()
        ? `${selectedSingle} — ${detailText.trim()}`
        : selectedSingle || ""; break
      case "multi_choice":  answer = Array.from(selectedMulti).join(", "); break
    }
    onAnswer(answer)
  }, [validate, questionType, freeText, numberValue, scaleValue,
      selectedSingle, selectedMulti, detailText, onAnswer])

  return (
    <div className="flex flex-col gap-5">

      {/* Guidance IA avec TTS */}
      {assistantGuidance && (
        <div className="rounded-xl bg-primary/5 p-4">
          <div className="flex items-start justify-between gap-3">
            <p className="flex-1 text-sm leading-relaxed text-foreground">{assistantGuidance}</p>
            <Button variant="ghost" size="icon"
              className="shrink-0 text-muted-foreground hover:text-foreground"
              onClick={() => speakText(`${assistantGuidance}. ${question}`)}
              aria-label={isSpeaking ? "Arrêter la lecture" : "Écouter la question"}
            >
              {isSpeaking ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
            </Button>
          </div>
        </div>
      )}

      {/* Question */}
      <h3 className="text-lg font-semibold text-foreground">{question}</h3>

      {/* ── TEXTE LIBRE avec micro intégré ── */}
      {questionType === "free_text" && (
        <div className="flex flex-col gap-2">
          <div className="relative">
            <Textarea
              placeholder="Écrivez votre réponse ou utilisez le micro 🎤"
              value={freeText}
              onChange={(e) => { setFreeText(e.target.value); setValidationError("") }}
              rows={4}
              className="resize-none bg-secondary/30 pr-12"
              maxLength={maxLength > 0 ? maxLength : undefined}
            />
            <InlineMicButton onTranscript={(t) => {
              setFreeText((prev) => prev ? prev + " " + t : t)
              setValidationError("")
            }} />
          </div>
          <div className="flex justify-between text-xs text-muted-foreground">
            <span className="flex items-center gap-1 text-muted-foreground/70">
              <Mic className="size-3" /> Cliquez sur le micro pour dicter
            </span>
            <span>{freeText.length}/{maxLength} car.</span>
          </div>
        </div>
      )}

      {/* ── NOMBRE avec micro ── */}
      {questionType === "number" && (
        <div className="flex flex-col gap-2">
          <div className="relative">
            <Input
              type="text" inputMode="numeric" pattern="[0-9]*"
              placeholder={`Entrez un nombre (${minValue}–${maxValue}) ou dictez`}
              value={numberValue}
              onChange={(e) => {
                if (e.target.value === "" || /^-?\d*\.?\d*$/.test(e.target.value)) {
                  setNumberValue(e.target.value); setValidationError("")
                }
              }}
              className="bg-secondary/30 pr-12"
            />
            <InlineMicButton onTranscript={(t) => {
              const match = t.match(/\d+/)
              if (match) { setNumberValue(match[0]); setValidationError("") }
            }} />
          </div>
          <p className="text-xs text-muted-foreground">Valeur acceptée : {minValue} à {maxValue}</p>
        </div>
      )}

      {/* ── ÉCHELLE ── */}
      {questionType === "scale" && (
        <div className="flex flex-col gap-4">
          <div className="text-center text-4xl font-bold tabular-nums text-primary">{scaleValue}</div>
          <div className="px-2">
            <Slider value={[scaleValue]} onValueChange={(v) => setScaleValue(v[0])}
              min={minValue || 1} max={maxValue || 10} step={1} />
            <div className="mt-2 flex justify-between text-xs text-muted-foreground">
              <span>{minValue || 1} — Minimum</span>
              <span>{maxValue || 10} — Maximum</span>
            </div>
          </div>
        </div>
      )}

      {/* ── CHOIX UNIQUE avec micro et zone de détail conditionnelle ── */}
      {questionType === "single_choice" && (
        <div className="flex flex-col gap-2">
          {options.map((opt) => (
            <button key={opt} type="button"
              onClick={() => { setSelectedSingle(opt); setDetailText(""); setValidationError("") }}
              className={cn(
                "flex items-center gap-3 rounded-xl border p-4 text-left text-sm transition-all",
                selectedSingle === opt
                  ? "border-primary bg-primary/5 font-medium text-foreground shadow-sm"
                  : "border-border bg-card text-card-foreground hover:bg-secondary/50"
              )}
            >
              <div className={cn(
                "flex size-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
                selectedSingle === opt ? "border-primary bg-primary" : "border-muted-foreground/40"
              )}>
                {selectedSingle === opt && <Check className="size-3 text-primary-foreground" />}
              </div>
              <span className="flex-1">{opt}</span>
              {opt in OPTIONS_NEEDING_DETAIL && (
                <ChevronRight className={cn("size-4 shrink-0 text-muted-foreground transition-transform",
                  selectedSingle === opt && "rotate-90 text-primary")} />
              )}
            </button>
          ))}

          {/* Zone de détail conditionnelle avec micro */}
          {needsDetail && (
            <div className="mt-1 flex flex-col gap-2 rounded-xl border border-primary/30 bg-primary/5 p-4 animate-in slide-in-from-top-2 duration-200">
              <label className="text-sm font-medium text-foreground">
                {detailPrompt}
                {detailRequired && <span className="ml-1 text-destructive">*</span>}
              </label>
              <div className="relative">
                <Textarea
                  placeholder="Écrivez ou utilisez le micro 🎤"
                  value={detailText}
                  onChange={(e) => { setDetailText(e.target.value); setValidationError("") }}
                  rows={3}
                  className="resize-none bg-background pr-12"
                  autoFocus
                />
                <InlineMicButton onTranscript={(t) => {
                  setDetailText((prev) => prev ? prev + " " + t : t)
                  setValidationError("")
                }} />
              </div>
            </div>
          )}

          {/* Option : dicter une réponse libre si aucune option ne convient */}
          <div className="mt-1 flex flex-col gap-1">
            <p className="text-xs text-muted-foreground">
              Aucune option ne correspond ? Dictez votre réponse :
            </p>
            <div className="relative">
              <Input
                type="text"
                placeholder="Autre réponse (texte libre ou micro)…"
                value={selectedSingle && !options.includes(selectedSingle) ? selectedSingle : ""}
                onChange={(e) => {
                  if (e.target.value) { setSelectedSingle(e.target.value); setValidationError("") }
                  else setSelectedSingle(null)
                }}
                className="bg-secondary/20 pr-12 text-sm"
              />
              <InlineMicButton onTranscript={(t) => {
                setSelectedSingle(t); setValidationError("")
              }} />
            </div>
          </div>
        </div>
      )}

      {/* ── CHOIX MULTIPLE avec micro pour option libre ── */}
      {questionType === "multi_choice" && (
        <div className="flex flex-col gap-2">
          <p className="text-xs text-muted-foreground">Vous pouvez sélectionner plusieurs réponses.</p>
          {options.map((opt) => {
            const isSelected = selectedMulti.has(opt)
            return (
              <button key={opt} type="button"
                onClick={() => {
                  setSelectedMulti((prev) => {
                    const next = new Set(prev)
                    if (next.has(opt)) next.delete(opt); else next.add(opt)
                    return next
                  })
                  setValidationError("")
                }}
                className={cn(
                  "flex items-center gap-3 rounded-xl border p-4 text-left text-sm transition-all",
                  isSelected
                    ? "border-primary bg-primary/5 font-medium text-foreground shadow-sm"
                    : "border-border bg-card text-card-foreground hover:bg-secondary/50"
                )}
              >
                <div className={cn(
                  "flex size-5 shrink-0 items-center justify-center rounded-md border-2 transition-colors",
                  isSelected ? "border-primary bg-primary" : "border-muted-foreground/40"
                )}>
                  {isSelected && <Check className="size-3 text-primary-foreground" />}
                </div>
                <span>{opt}</span>
              </button>
            )
          })}
          {/* Réponse libre avec micro */}
          <div className="mt-1">
            <p className="text-xs text-muted-foreground mb-1">
              Autre chose à ajouter ? Écrivez ou dictez :
            </p>
            <div className="relative">
              <Input
                type="text"
                placeholder="Autre réponse (texte libre ou micro)…"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && e.currentTarget.value.trim()) {
                    setSelectedMulti((prev) => new Set([...prev, e.currentTarget.value.trim()]))
                    e.currentTarget.value = ""
                  }
                }}
                className="bg-secondary/20 pr-12 text-sm"
              />
              <InlineMicButton onTranscript={(t) => {
                setSelectedMulti((prev) => new Set([...prev, t]))
              }} />
            </div>
          </div>
        </div>
      )}

      {/* Erreur de validation */}
      {validationError && (
        <div className="flex items-center gap-2 text-sm text-destructive">
          <AlertCircle className="size-4 shrink-0" />
          <span>{validationError}</span>
        </div>
      )}

      {/* Pourquoi cette question */}
      {whyThisQuestion && (
        <details className="group">
          <summary className="cursor-pointer text-xs text-muted-foreground hover:text-foreground">
            Pourquoi cette question ?
          </summary>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{whyThisQuestion}</p>
        </details>
      )}

      {/* Bouton valider */}
      <Button onClick={handleSubmit} disabled={!validate().valid || isSubmitting} className="self-end gap-2">
        {isSubmitting ? <><Loader2 className="size-4 animate-spin" /> Analyse en cours…</> : "Valider"}
      </Button>
    </div>
  )
}
