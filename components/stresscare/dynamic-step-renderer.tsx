"use client"

import { useState, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Slider } from "@/components/ui/slider"
import { cn } from "@/lib/utils"
import { Check, Volume2, VolumeX, AlertCircle } from "lucide-react"
import type { QuestionType } from "@/lib/types"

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
  question,
  questionType,
  options = [],
  minLength = 0,
  maxLength = 500,
  minValue = 0,
  maxValue = 100,
  assistantGuidance,
  whyThisQuestion,
  onAnswer,
  isSubmitting,
}: DynamicStepRendererProps) {
  const [freeText, setFreeText] = useState("")
  const [numberValue, setNumberValue] = useState("")
  const [scaleValue, setScaleValue] = useState(5)
  const [selectedSingle, setSelectedSingle] = useState<string | null>(null)
  const [selectedMulti, setSelectedMulti] = useState<Set<string>>(new Set())
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [validationError, setValidationError] = useState("")

  // TTS for question and guidance
  const speakText = useCallback((text: string) => {
    if ("speechSynthesis" in window) {
      if (isSpeaking) {
        window.speechSynthesis.cancel()
        setIsSpeaking(false)
        return
      }
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.lang = "fr-FR"
      utterance.rate = 0.9
      utterance.pitch = 1
      utterance.onend = () => setIsSpeaking(false)
      utterance.onerror = () => setIsSpeaking(false)
      setIsSpeaking(true)
      window.speechSynthesis.speak(utterance)
    }
  }, [isSpeaking])

  const fullTextToSpeak = `${assistantGuidance}. ${question}`

  // Validation
  const validate = useCallback((): { valid: boolean; error: string } => {
    switch (questionType) {
      case "free_text": {
        const len = freeText.trim().length
        if (len === 0) return { valid: false, error: "Ce champ est obligatoire." }
        if (minLength > 0 && len < minLength) return { valid: false, error: `Minimum ${minLength} caracteres requis (${len} actuellement).` }
        if (maxLength > 0 && len > maxLength) return { valid: false, error: `Maximum ${maxLength} caracteres autorises (${len} actuellement).` }
        return { valid: true, error: "" }
      }
      case "number": {
        if (numberValue === "") return { valid: false, error: "Ce champ est obligatoire." }
        const num = parseFloat(numberValue)
        if (isNaN(num)) return { valid: false, error: "Veuillez entrer un nombre valide." }
        if (num < minValue) return { valid: false, error: `La valeur minimale est ${minValue}.` }
        if (num > maxValue) return { valid: false, error: `La valeur maximale est ${maxValue}.` }
        return { valid: true, error: "" }
      }
      case "scale":
        return { valid: true, error: "" }
      case "single_choice":
        if (!selectedSingle) return { valid: false, error: "Veuillez selectionner une option." }
        return { valid: true, error: "" }
      case "multi_choice":
        if (selectedMulti.size === 0) return { valid: false, error: "Veuillez selectionner au moins une option." }
        return { valid: true, error: "" }
      default:
        return { valid: true, error: "" }
    }
  }, [questionType, freeText, numberValue, selectedSingle, selectedMulti, minLength, maxLength, minValue, maxValue])

  const handleSubmit = useCallback(() => {
    const { valid, error } = validate()
    if (!valid) {
      setValidationError(error)
      return
    }
    setValidationError("")

    let answer = ""
    switch (questionType) {
      case "free_text":
        answer = freeText.trim()
        break
      case "number":
        answer = numberValue
        break
      case "scale":
        answer = String(scaleValue)
        break
      case "single_choice":
        answer = selectedSingle || ""
        break
      case "multi_choice":
        answer = Array.from(selectedMulti).join(", ")
        break
    }
    
    onAnswer(answer)
    
    // Reset
    setFreeText("")
    setNumberValue("")
    setScaleValue(5)
    setSelectedSingle(null)
    setSelectedMulti(new Set())
  }, [validate, questionType, freeText, numberValue, scaleValue, selectedSingle, selectedMulti, onAnswer])

  const canSubmit = () => {
    const { valid } = validate()
    return valid
  }

  // Handle number input - only allow digits and decimal
  const handleNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    // Allow only numbers, decimal point, and empty string
    if (value === "" || /^-?\d*\.?\d*$/.test(value)) {
      setNumberValue(value)
      setValidationError("")
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Assistant guidance with TTS */}
      {assistantGuidance && (
        <div className="rounded-xl bg-primary/5 p-4">
          <div className="flex items-start justify-between gap-3">
            <p className="flex-1 text-sm leading-relaxed text-foreground">{assistantGuidance}</p>
            <Button
              variant="ghost"
              size="icon"
              className="shrink-0 text-muted-foreground hover:text-foreground"
              onClick={() => speakText(fullTextToSpeak)}
              aria-label={isSpeaking ? "Arreter la lecture" : "Ecouter la question"}
            >
              {isSpeaking ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
            </Button>
          </div>
        </div>
      )}

      {/* Question */}
      <h3 className="text-lg font-semibold text-foreground">{question}</h3>

      {/* Answer input based on type */}
      {questionType === "free_text" && (
        <div className="flex flex-col gap-2">
          <Textarea
            placeholder="Votre reponse..."
            value={freeText}
            onChange={(e) => {
              setFreeText(e.target.value)
              setValidationError("")
            }}
            rows={4}
            className="resize-none bg-secondary/30"
            maxLength={maxLength > 0 ? maxLength : undefined}
          />
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              {minLength > 0 && `Min: ${minLength} caracteres`}
            </span>
            <span>
              {freeText.length}/{maxLength} caracteres
            </span>
          </div>
        </div>
      )}

      {questionType === "number" && (
        <div className="flex flex-col gap-2">
          <Input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            placeholder={`Entrez un nombre (${minValue}-${maxValue})`}
            value={numberValue}
            onChange={handleNumberChange}
            className="bg-secondary/30"
          />
          <p className="text-xs text-muted-foreground">
            Valeur acceptee : {minValue} a {maxValue}
          </p>
        </div>
      )}

      {questionType === "scale" && (
        <div className="flex flex-col gap-4">
          <div className="text-center text-4xl font-bold tabular-nums text-primary">
            {scaleValue}
          </div>
          <div className="px-2">
            <Slider
              value={[scaleValue]}
              onValueChange={(v) => setScaleValue(v[0])}
              min={minValue || 1}
              max={maxValue || 10}
              step={1}
            />
            <div className="mt-2 flex justify-between text-xs text-muted-foreground">
              <span>{minValue || 1} - Minimum</span>
              <span>{maxValue || 10} - Maximum</span>
            </div>
          </div>
        </div>
      )}

      {questionType === "single_choice" && (
        <div className="flex flex-col gap-2">
          {options.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => {
                setSelectedSingle(opt)
                setValidationError("")
              }}
              className={cn(
                "flex items-center gap-3 rounded-xl border p-4 text-left text-sm transition-colors",
                selectedSingle === opt
                  ? "border-primary bg-primary/5 font-medium text-foreground"
                  : "border-border bg-card text-card-foreground hover:bg-secondary/50"
              )}
            >
              <div
                className={cn(
                  "flex size-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
                  selectedSingle === opt
                    ? "border-primary bg-primary"
                    : "border-muted-foreground/40"
                )}
              >
                {selectedSingle === opt && <Check className="size-3 text-primary-foreground" />}
              </div>
              <span>{opt}</span>
            </button>
          ))}
        </div>
      )}

      {questionType === "multi_choice" && (
        <div className="flex flex-col gap-2">
          <p className="text-xs text-muted-foreground">Vous pouvez selectionner plusieurs reponses.</p>
          {options.map((opt) => {
            const isSelected = selectedMulti.has(opt)
            return (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  setSelectedMulti((prev) => {
                    const next = new Set(prev)
                    if (next.has(opt)) next.delete(opt)
                    else next.add(opt)
                    return next
                  })
                  setValidationError("")
                }}
                className={cn(
                  "flex items-center gap-3 rounded-xl border p-4 text-left text-sm transition-colors",
                  isSelected
                    ? "border-primary bg-primary/5 font-medium text-foreground"
                    : "border-border bg-card text-card-foreground hover:bg-secondary/50"
                )}
              >
                <div
                  className={cn(
                    "flex size-5 shrink-0 items-center justify-center rounded-md border-2 transition-colors",
                    isSelected
                      ? "border-primary bg-primary"
                      : "border-muted-foreground/40"
                  )}
                >
                  {isSelected && <Check className="size-3 text-primary-foreground" />}
                </div>
                <span>{opt}</span>
              </button>
            )
          })}
        </div>
      )}

      {/* Validation error */}
      {validationError && (
        <div className="flex items-center gap-2 text-sm text-destructive">
          <AlertCircle className="size-4" />
          <span>{validationError}</span>
        </div>
      )}

      {/* Why this question (collapsible hint) */}
      {whyThisQuestion && (
        <details className="group">
          <summary className="cursor-pointer text-xs text-muted-foreground hover:text-foreground">
            Pourquoi cette question ?
          </summary>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {whyThisQuestion}
          </p>
        </details>
      )}

      {/* Submit */}
      <Button 
        onClick={handleSubmit} 
        disabled={!canSubmit() || isSubmitting} 
        className="self-end gap-2"
      >
        {isSubmitting ? "Chargement..." : "Valider"}
      </Button>
    </div>
  )
}
