"use client"

import { useState, useCallback, useEffect } from "react"
import { useSearchParams } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Navbar } from "@/components/stresscare/navbar"
import { StressLevelSelector } from "@/components/stresscare/stress-level-selector"
import { AudioRecorder } from "@/components/stresscare/audio-recorder"
import { AudioPlayer } from "@/components/stresscare/audio-player"
import { DynamicStepRenderer } from "@/components/stresscare/dynamic-step-renderer"
import { CaseSummary } from "@/components/stresscare/case-summary"
import { ActionPlanCard } from "@/components/stresscare/action-plan-card"
import { PdfExport } from "@/components/stresscare/pdf-export"
import { AuthModal } from "@/components/stresscare/auth-modal"
import { MusicPlayer } from "@/components/stresscare/music-player"
import { saveSession } from "@/lib/session-store"
import { useAuth } from "@/lib/auth-context"
import { createInitialCaseState } from "@/lib/types"
import type { CaseState, AIStepResponse, ActionPlan, FollowUp, SessionData, Phase as AIPhase } from "@/lib/types"
import { toast } from "sonner"
import {
  ArrowRight,
  ThumbsUp,
  Minus,
  ThumbsDown,
  CheckCircle2,
  Loader2,
  Save,
  AlertCircle,
  Info,
  Zap,
  Wind,
} from "lucide-react"

type WizardPhase = "triage" | "intro" | "ai-steps" | "plan" | "followup" | "planb" | "done"

type TriageStatus = "ACADEMIC_OK" | "NON_ACADEMIC" | "UNCLEAR" | null

interface TriageResult {
  status: "ACADEMIC_OK" | "NON_ACADEMIC" | "UNCLEAR"
  reason: string
  suggestedRephrase: string | null
  academicContextHint: string[] | null
}

export default function ParcoursPage() {
  const { user } = useAuth()

  // Core state
  const [phase, setPhase] = useState<WizardPhase>("triage")
  const [stressLevel, setStressLevel] = useState(5)
  const [stressDescription, setStressDescription] = useState("")
  const [caseState, setCaseState] = useState<CaseState>(createInitialCaseState())
  const [currentAIStep, setCurrentAIStep] = useState<AIStepResponse | null>(null)
  const [stepIndex, setStepIndex] = useState(0)
  const [actionPlan, setActionPlan] = useState<ActionPlan | null>(null)
  const [planB, setPlanB] = useState<ActionPlan | null>(null)
  const [musicSuggestion, setMusicSuggestion] = useState<{ category: "focus" | "relax" | "motivation"; track: string } | null>(null)
  const [followUp, setFollowUp] = useState<FollowUp | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [showAuthModal, setShowAuthModal] = useState(false)
  const [sessionSaved, setSessionSaved] = useState(false)
  const [conversationHistory, setConversationHistory] = useState<Array<{q: string, a: string}>>([])
  const [retryCount, setRetryCount] = useState(0)
  const [loadingMessage, setLoadingMessage] = useState("Analyse en cours...")

  // Mode SOS
  const searchParams = useSearchParams()
  const [isSosMode, setIsSosMode] = useState(false)
  const [sosInput, setSosInput] = useState("")
  const [sosLoading, setSosLoading] = useState(false)

  useEffect(() => {
    if (searchParams.get("mode") === "sos") {
      setIsSosMode(true)
    }
  }, [searchParams])

  // Triage state
  const [triageInput, setTriageInput] = useState("")
  const [triageStatus, setTriageStatus] = useState<TriageStatus>(null)
  const [triageMessage, setTriageMessage] = useState("")
  const [triageSuggestion, setTriageSuggestion] = useState<string | null>(null)

  // Perform triage classification
  const performTriage = useCallback(async () => {
    if (!triageInput.trim()) {
      toast.error("Veuillez décrire votre situation avant de continuer.")
      return
    }

    setIsLoading(true)
    setTriageStatus(null)
    setTriageMessage("")
    setTriageSuggestion(null)

    try {
      const res = await fetch("/api/triage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: triageInput }),
      })

      const data: TriageResult = await res.json()

      setTriageStatus(data.status)
      setTriageMessage(data.reason)
      setTriageSuggestion(data.suggestedRephrase)

      if (data.status === "ACADEMIC_OK") {
        // Store the description and move to intro
        setStressDescription(triageInput)
        setCaseState((prev) => ({ ...prev, stress_description: triageInput }))
        toast.success("Contexte académique confirmé — passons à l'évaluation.")
        setTimeout(() => setPhase("intro"), 500)
      }
    } catch (err) {
      console.error("[Parcours] Triage error:", err)
      toast.error("Erreur de connexion. Veuillez réessayer.")
    } finally {
      setIsLoading(false)
    }
  }, [triageInput])

  // Handle transcription from audio (triage phase)
  const handleTriageTranscription = useCallback((text: string) => {
    setTriageInput(text)
    toast.success("Transcription ajoutée.")
  }, [])

  const handleTriageReplaceText = useCallback((text: string) => {
    setTriageInput(text)
    toast.success("Texte remplacé par la transcription.")
  }, [])

  // Start the AI-driven flow (from intro)
  const startAIFlow = useCallback(async () => {
    const updatedCase: CaseState = {
      ...caseState,
      stress_level: stressLevel,
      stress_description: stressDescription,
    }
    setCaseState(updatedCase)
    setIsLoading(true)

    try {
      const res = await fetch("/api/next-step", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userInputText: stressDescription || `Mon niveau de stress est de ${stressLevel}/10.`,
          caseState: updatedCase,
          stepIndex: 0,
          conversationHistory: [],
        }),
      })

      if (!res.ok) throw new Error("Erreur API")

      const data: AIStepResponse = await res.json()
      setCurrentAIStep(data)
      setCaseState(data.updatedCaseState)
      setStepIndex(data.stepIndex)
      setPhase("ai-steps")
    } catch {
      toast.error("Erreur de connexion. Veuillez réessayer.")
    } finally {
      setIsLoading(false)
    }
  }, [caseState, stressLevel, stressDescription])

  // Handle answer to AI question
  const handleAIAnswer = useCallback(async (answer: string) => {
    if (!currentAIStep) return

    // Mettre à jour l'historique
    const updatedHistory = [...conversationHistory, { q: currentAIStep.question, a: answer }]
    setConversationHistory(updatedHistory)

    // Construire le caseState mis à jour localement IMMÉDIATEMENT
    // (sans attendre le setState asynchrone de React)
    const fieldMap: Record<number, string> = {
      0: "stress_description", 1: "main_context", 2: "academic_detail",
      3: "urgency", 4: "daily_impact", 5: "sleep_fatigue",
      6: "support_system", 7: "emotions", 8: "coping_habits",
      9: "constraints", 10: "past_strategies", 11: "history_summary",
    }
    const fieldToUpdate = fieldMap[stepIndex]
    const immediateCase = fieldToUpdate
      ? { ...caseState, [fieldToUpdate]: answer }
      : { ...caseState }

    setIsLoading(true)

    try {
      const nextStepIdx = stepIndex + 1
      const loadingMessages = [
        "Analyse de votre réponse…",
        "Génération de la prochaine question…",
        "Adaptation au contexte…",
        "Personnalisation en cours…",
      ]
      setLoadingMessage(loadingMessages[Math.floor(Math.random() * loadingMessages.length)])

      let res: Response | null = null
      let lastError: Error | null = null
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          res = await fetch("/api/next-step", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              userInputText: answer,
              caseState: immediateCase,
              stepIndex: nextStepIdx,
              conversationHistory: updatedHistory,
            }),
          })
          if (res.ok) { lastError = null; break }
          lastError = new Error("Erreur API " + res.status)
        } catch (e) {
          lastError = e instanceof Error ? e : new Error("Erreur réseau")
          if (attempt < 1) await new Promise(r => setTimeout(r, 1000))
        }
      }
      if (!res || !res.ok) throw lastError || new Error("Erreur API")

      const data: AIStepResponse = await res.json()
      setCaseState(data.updatedCaseState)
      // Utiliser nextStepIdx local — ne pas dépendre du stepIndex retourné par le mock
      // qui peut ne pas être séquentiel
      setStepIndex(nextStepIdx)

      if (data.isComplete && data.actionPlan) {
        setActionPlan(data.actionPlan)
        if (data.musicSuggestion) {
          setMusicSuggestion(data.musicSuggestion)
        }
        setPhase("plan")
      } else {
        setCurrentAIStep(data)
      }
    } catch {
      toast.error("Erreur lors de la communication. Veuillez réessayer.")
    } finally {
      setIsLoading(false)
    }
  }, [currentAIStep, stepIndex, caseState])

  // Handle transcription from audio (intro phase)
  const handleIntroTranscription = useCallback((text: string) => {
    setStressDescription((prev) => (prev ? prev + " " + text : text))
    toast.success("Transcription ajoutee au champ texte.")
  }, [])

  const handleIntroReplaceText = useCallback((text: string) => {
    setStressDescription(text)
    toast.success("Texte remplacé par la transcription.")
  }, [])

  // Handle save session
  const handleSave = useCallback(() => {
    if (!user) {
      setShowAuthModal(true)
      return
    }

    if (actionPlan) {
      const session: SessionData = {
        id: crypto.randomUUID(),
        userId: user.id,
        date: new Date().toISOString(),
        stressLevel,
        stressDescription,
        caseState,
        actionPlan: planB || actionPlan,
        followUp,
      }
      saveSession(session)
      setSessionSaved(true)
      toast.success("Session sauvegardée dans votre historique.")
    }
  }, [user, actionPlan, planB, stressLevel, stressDescription, caseState, followUp])

  // Handle follow-up
  // Generate Plan B via API — actions différentes du Plan A
  const generatePlanB = useCallback(async () => {
    if (!actionPlan) return

    setIsLoading(true)

    try {
      const res = await fetch("/api/next-step", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userInputText: "Le premier plan n'a pas amélioré mon état.",
          caseState,
          stepIndex: 99,
          isPlanB: true,
        }),
      })

      if (!res.ok) throw new Error("Erreur API Plan B")

      const data = await res.json()

      const alternativePlan: ActionPlan = {
        mode: "urgence",
        title: data.title || "Plan B — Actions alternatives",
        description: data.description || "Le premier plan n'a pas suffi. Voici des approches différentes.",
        actions: data.actions || [],
        justification: data.justification || "Ce plan alternatif propose des techniques de régulation émotionnelle adaptées à votre profil.",
      }

      setPlanB(alternativePlan)
      setMusicSuggestion({ category: "relax", track: "Deep Relaxation — Calme profond" })
      setPhase("planb")
    } catch {
      // Fallback local si l'API échoue
      const isIsolated =
        (caseState.support_system || "").toLowerCase().includes("isolé") ||
        (caseState.support_system || "").toLowerCase().includes("isole")
      const hasSport = (caseState.coping_habits || "").toLowerCase().includes("sport")

      const fallbackActions = [
        "Exercice de respiration carrée : 4s inspiration, 4s pause, 4s expiration, 4s pause — répéter 5 cycles",
        "Technique de grounding 5-4-3-2-1 : nommer 5 choses visibles, 4 touchables, 3 audibles, 2 odeurs, 1 goût",
        isIsolated
          ? "Appeler le 3114 (numéro national de prévention du suicide) — écoute bienveillante 24h/24"
          : "Envoyer un message à un(e) ami(e) ou un(e) proche pour partager ce que vous ressentez",
        hasSport
          ? "Effectuer une séance de sport plus intense pour libérer les endorphines"
          : "Faire une marche de 15 minutes dehors pour changer d'environnement",
        "Écouter de la musique relaxante pendant 10 minutes les yeux fermés",
        "Prendre une douche chaude pour détendre les muscles et l'esprit",
        "Écrire pendant 5 minutes dans un journal ce qui vous pèse le plus en ce moment",
      ]

      const fallbackPlan: ActionPlan = {
        mode: "urgence",
        title: "Plan B — Actions alternatives",
        description: "Le premier plan n'a pas suffi. Voici des approches différentes, davantage axées sur le soulagement émotionnel immédiat.",
        actions: fallbackActions,
        justification: "Ce plan alternatif propose des techniques de régulation émotionnelle et des ressources d'aide adaptées à votre profil.",
      }

      setPlanB(fallbackPlan)
      setMusicSuggestion({ category: "relax", track: "Deep Relaxation — Calme profond" })
      setPhase("planb")
    } finally {
      setIsLoading(false)
    }
  }, [actionPlan, caseState])

  const handleFollowUp = useCallback(async (feeling: "mieux" | "pareil" | "pire") => {
    const fu: FollowUp = { feeling, timestamp: new Date().toISOString() }
    setFollowUp(fu)

    if (feeling === "mieux") {
      if (user && actionPlan && !sessionSaved) {
        const session: SessionData = {
          id: crypto.randomUUID(),
          userId: user.id,
          date: new Date().toISOString(),
          stressLevel,
          stressDescription,
          caseState,
          actionPlan,
          followUp: fu,
        }
        saveSession(session)
        setSessionSaved(true)
      }
      setPhase("done")
    } else if (feeling === "pire") {
      // Plan B uniquement si l'état s'est dégradé
      await generatePlanB()
    } else {
      // "pareil" : encourager et aller vers done
      if (user && actionPlan && !sessionSaved) {
        const session: SessionData = {
          id: crypto.randomUUID(),
          userId: user.id,
          date: new Date().toISOString(),
          stressLevel,
          stressDescription,
          caseState,
          actionPlan,
          followUp: fu,
        }
        saveSession(session)
        setSessionSaved(true)
      }
      setPhase("done")
    }
  }, [user, actionPlan, stressLevel, stressDescription, caseState, sessionSaved, generatePlanB])

  // Accept Plan B and go to done
  const acceptPlanB = useCallback(() => {
    if (user && planB && !sessionSaved) {
      const session: SessionData = {
        id: crypto.randomUUID(),
        userId: user.id,
        date: new Date().toISOString(),
        stressLevel,
        stressDescription,
        caseState,
        actionPlan: planB,
        followUp,
      }
      saveSession(session)
      setSessionSaved(true)
    }
    setPhase("done")
  }, [user, planB, stressLevel, stressDescription, caseState, followUp, sessionSaved])

  // ── MODE SOS ─────────────────────────────────────────────────────────────
  const handleSOS = useCallback(async () => {
    if (!sosInput.trim()) {
      toast.error("Décrivez brièvement votre situation pour recevoir un plan d'urgence.")
      return
    }
    setSosLoading(true)
    try {
      const sosCase: CaseState = {
        ...createInitialCaseState(),
        stress_level: 9,
        stress_description: sosInput,
        urgency: "dans les 3 prochains jours",
        emotions: "sentiment d'être dépassé, anxiété",
      }
      const res = await fetch("/api/next-step", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userInputText: sosInput,
          caseState: sosCase,
          stepIndex: 8,
          conversationHistory: [],
        }),
      })
      if (!res.ok) throw new Error("Erreur API")
      const data: AIStepResponse = await res.json()

      const plan: ActionPlan = data.actionPlan ?? {
        title: "Plan SOS — Stabilisation immédiate",
        description: "Actions immédiates pour retrouver un calme suffisant.",
        mode: "urgence",
        actions: [
          "Respiration 4-7-8 : inspirez 4s, maintenez 7s, expirez 8s — répétez 3 fois maintenant",
          "Grounding 5-4-3-2-1 : nommez 5 choses visibles, 4 touchables, 3 sons, 2 odeurs, 1 goût",
          "Posez tout — faites une pause de 10 minutes loin de votre travail",
          "Buvez un verre d'eau, debout, en regardant par la fenêtre",
          "Identifiez UNE seule tâche prioritaire et ne faites que celle-là",
        ],
        justification: "Plan de stabilisation express généré en mode SOS.",
      }

      setActionPlan(plan)
      setCaseState({ ...sosCase, ...data.updatedCaseState })
      setStressLevel(9)
      setStressDescription(sosInput)
      setMusicSuggestion({ category: "relax", track: "Ambient Calm — Urgence calme" })
      setPhase("plan")
      setIsSosMode(false)
    } catch {
      toast.error("Erreur lors de la génération du plan SOS. Veuillez réessayer.")
    } finally {
      setSosLoading(false)
    }
  }, [sosInput])

  // Reset everything
  const resetParcours = () => {
    setPhase("triage")
    setStressLevel(5)
    setStressDescription("")
    setCaseState(createInitialCaseState())
    setCurrentAIStep(null)
    setStepIndex(0)
    setActionPlan(null)
    setPlanB(null)
    setMusicSuggestion(null)
    setFollowUp(null)
    setIsLoading(false)
    setSessionSaved(false)
    setConversationHistory([])
    setTriageInput("")
    setTriageStatus(null)
    setTriageMessage("")
    setTriageSuggestion(null)
  }

  // Progress indicator
  const totalExpectedSteps = 12
  const aiPhase: AIPhase | null = currentAIStep?.phase || null
  const progressPercent = phase === "triage" ? 0 
    : phase === "intro" ? 5 
    : phase === "plan" ? 85 
    : phase === "followup" ? 90 
    : phase === "planb" ? 95
    : phase === "done" ? 100 
    : Math.min(80, (stepIndex / totalExpectedSteps) * 80 + 10)
  
  const phases: { key: AIPhase; label: string; range: [number, number] }[] = [
    { key: "collecte", label: "Collecte", range: [1, 4] },
    { key: "synthese", label: "Synthese", range: [5, 7] },
    { key: "plan", label: "Plan", range: [8, 10] },
    { key: "suivi", label: "Suivi", range: [11, 12] },
  ]
  const currentPhaseIdx = phases.findIndex(
    (p) => aiPhase === p.key || (stepIndex >= p.range[0] && stepIndex <= p.range[1])
  )

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* Progress Bar */}
      <div className="mx-auto max-w-3xl px-4 pt-6">
        <div className="flex items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <span className="text-xs tabular-nums text-muted-foreground">
            {Math.round(progressPercent)}%
          </span>
        </div>
        <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
          <span className={phase === "triage" ? "font-semibold text-foreground" : ""}>Triage</span>
          <span className={phase === "intro" ? "font-semibold text-foreground" : ""}>Evaluation</span>
          {phases.map((p, i) => (
            <span
              key={p.key}
              className={
                (phase === "ai-steps" && currentPhaseIdx === i) || (phase === "plan" && p.key === "suivi")
                  ? "font-semibold text-foreground"
                  : currentPhaseIdx > i && phase === "ai-steps"
                    ? "text-primary"
                    : ""
              }
            >
              {p.label}
            </span>
          ))}
          <span className={phase === "followup" || phase === "planb" || phase === "done" ? "font-semibold text-foreground" : ""}>Ressenti</span>
        </div>
      </div>

      {/* Main Content */}
      <div className="mx-auto max-w-3xl px-4 pb-24 pt-6">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
          {/* Main column */}
          <div className="flex-1 flex flex-col gap-6">

            {/* ===== MODE SOS ===== */}
            {isSosMode && (
              <div className="flex flex-col gap-4">
                <div className="flex items-center gap-3 rounded-xl bg-red-50 border border-red-200 p-4">
                  <div className="flex size-10 items-center justify-center rounded-full bg-red-100 shrink-0">
                    <Zap className="size-5 text-red-600" />
                  </div>
                  <div>
                    <h2 className="font-bold text-red-800">Mode SOS — Plan express</h2>
                    <p className="text-sm text-red-700">
                      Décrivez votre situation en 1 à 2 phrases. Vous recevrez un plan de stabilisation immédiat en moins de 30 secondes.
                    </p>
                  </div>
                </div>

                {/* Musique de relaxation immédiate */}
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                  <p className="text-xs font-medium text-emerald-700 mb-3 flex items-center gap-1.5">
                    <span>🎵</span>
                    Commencez par écouter cette musique apaisante pendant que vous décrivez votre situation
                  </p>
                  <MusicPlayer category="relax" track="Weightless" />
                </div>

                <Card className="border-0 shadow-md">
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Wind className="size-5 text-primary" />
                      Qu&apos;est-ce qui vous stresse en ce moment ?
                    </CardTitle>
                    <CardDescription>
                      Pas besoin de détails — quelques mots suffisent pour générer votre plan d&apos;urgence.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-4">
                    <div className="relative">
                      <Textarea
                        placeholder="Ex : j'ai un examen demain et je panique, je n'arrive pas à me concentrer..."
                        value={sosInput}
                        onChange={(e) => setSosInput(e.target.value)}
                        rows={3}
                        className="resize-none bg-secondary/30"
                        maxLength={300}
                      />
                      <div className="absolute bottom-2 right-2 text-xs text-muted-foreground">
                        {sosInput.length}/300
                      </div>
                    </div>

                    {/* Enregistrement audio SOS */}
                    <div className="rounded-xl border border-dashed border-border bg-secondary/20 p-4">
                      <p className="mb-3 text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                        <span>🎤</span>
                        Ou décrivez votre situation à voix haute
                      </p>
                      <AudioRecorder
                        onTranscription={(text) => setSosInput(text)}
                        existingText={sosInput}
                        onReplaceText={(text) => setSosInput(text)}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <Button
                        variant="outline"
                        onClick={() => setIsSosMode(false)}
                        className="text-muted-foreground"
                      >
                        Utiliser le parcours complet
                      </Button>
                      <Button
                        onClick={handleSOS}
                        disabled={sosLoading || sosInput.trim().length < 5}
                        className="gap-2 bg-red-600 hover:bg-red-700 text-white"
                        size="lg"
                      >
                        {sosLoading ? (
                          <><Loader2 className="size-4 animate-spin" /> Génération du plan…</>
                        ) : (
                          <><Zap className="size-4" /> Générer mon plan SOS</>
                        )}
                      </Button>
                    </div>
                    <div className="rounded-lg bg-secondary/50 p-3 text-xs text-muted-foreground">
                      <p className="font-medium mb-1">Le mode SOS va :</p>
                      <ul className="space-y-0.5 list-disc list-inside">
                        <li>Analyser votre situation immédiatement</li>
                        <li>Générer 5 actions de stabilisation concrètes</li>
                        <li>Proposer un exercice de respiration guidée</li>
                      </ul>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* ===== PHASE: TRIAGE ===== */}
            {!isSosMode && phase === "triage" && (
              <>
                <Card className="border-0 shadow-md">
                  <CardHeader>
                    <CardTitle className="text-xl">Bienvenue sur StressCare</CardTitle>
                    <CardDescription>
                      Ce parcours est dédié au stress lié aux études. Décrivez en quelques phrases pourquoi vous êtes stressé(e) en ce moment.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-4">
                    <Alert className="border-primary/20 bg-primary/5">
                      <Info className="size-4 text-primary" />
                      <AlertDescription className="text-sm">
                        Exemples de sujets : examens, projets, rendus, memoire, stage, charge de travail, organisation des etudes, etc.
                      </AlertDescription>
                    </Alert>

                    <div className="flex flex-col gap-2">
                      <Label htmlFor="triage-input">Votre situation</Label>
                      <Textarea
                        id="triage-input"
                        placeholder="Par exemple : Je suis stressé(e) par mes examens de fin de semestre, j'ai du mal à m'organiser avec tous les rendus à faire..."
                        value={triageInput}
                        onChange={(e) => setTriageInput(e.target.value)}
                        rows={4}
                        className="resize-none bg-secondary/30"
                      />
                      <p className="text-xs text-muted-foreground">
                        Minimum 8 mots pour une bonne analyse.
                      </p>
                    </div>

                    <div className="flex justify-center">
                      <AudioRecorder 
                        onTranscription={handleTriageTranscription} 
                        existingText={triageInput}
                        onReplaceText={handleTriageReplaceText}
                      />
                    </div>

                    {/* Triage feedback */}
                    {triageStatus === "NON_ACADEMIC" && (
                      <Alert variant="destructive">
                        <AlertCircle className="size-4" />
                        <AlertDescription>
                          <p className="font-medium">{triageMessage}</p>
                          {triageSuggestion && (
                            <p className="mt-2 text-sm">{triageSuggestion}</p>
                          )}
                        </AlertDescription>
                      </Alert>
                    )}

                    {triageStatus === "UNCLEAR" && (
                      <Alert className="border-amber-200 bg-amber-50">
                        <AlertCircle className="size-4 text-amber-600" />
                        <AlertDescription className="text-amber-800">
                          <p className="font-medium">{triageMessage}</p>
                          {triageSuggestion && (
                            <p className="mt-2 text-sm">{triageSuggestion}</p>
                          )}
                        </AlertDescription>
                      </Alert>
                    )}
                  </CardContent>
                </Card>

                <div className="flex justify-end">
                  <Button
                    onClick={performTriage}
                    disabled={isLoading || triageInput.trim().length < 10}
                    size="lg"
                    className="gap-2"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="size-4 animate-spin" />
                        Analyse en cours...
                      </>
                    ) : (
                      <>
                        Continuer
                        <ArrowRight className="size-4" />
                      </>
                    )}
                  </Button>
                </div>
              </>
            )}

            {/* ===== PHASE: INTRO ===== */}
            {!isSosMode && phase === "intro" && (
              <>
                <Card className="border-0 shadow-md">
                  <CardHeader>
                    <CardTitle className="text-xl">Evaluation de votre stress</CardTitle>
                    <CardDescription>
                      Sur une echelle de 1 a 10, comment evaluez-vous votre niveau de stress actuel ?
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <StressLevelSelector value={stressLevel} onChange={setStressLevel} />
                  </CardContent>
                </Card>

                <Card className="border-0 shadow-md">
                  <CardHeader>
                    <CardTitle className="text-lg">Completez ou modifiez votre description</CardTitle>
                    <CardDescription>
                      Vous pouvez ajouter des details ou enregistrer un complement vocal.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-4">
                    <div className="flex flex-col gap-2">
                      <Label htmlFor="description" className="sr-only">Description de votre stress</Label>
                      <Textarea
                        id="description"
                        placeholder="Ajoutez des details sur votre situation..."
                        value={stressDescription}
                        onChange={(e) => setStressDescription(e.target.value)}
                        rows={4}
                        className="resize-none bg-secondary/30"
                      />
                    </div>
                    <div className="flex justify-center">
                      <AudioRecorder 
                        onTranscription={handleIntroTranscription}
                        existingText={stressDescription}
                        onReplaceText={handleIntroReplaceText}
                      />
                    </div>
                  </CardContent>
                </Card>

                <div className="flex justify-end">
                  <Button
                    onClick={startAIFlow}
                    disabled={isLoading}
                    size="lg"
                    className="gap-2"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="size-4 animate-spin" />
                        Analyse en cours...
                      </>
                    ) : (
                      <>
                        Continuer
                        <ArrowRight className="size-4" />
                      </>
                    )}
                  </Button>
                </div>
              </>
            )}

            {/* ===== PHASE: AI STEPS ===== */}
            {phase === "ai-steps" && currentAIStep && (
              <>
                {conversationHistory.length > 0 && (
                  <div className="flex flex-col gap-3">
                    {conversationHistory.map((item, i) => (
                      <div key={i} className="rounded-xl bg-muted/50 p-3">
                        <p className="text-xs font-medium text-muted-foreground">{item.q}</p>
                        <p className="mt-1 text-sm text-foreground">{item.a}</p>
                      </div>
                    ))}
                  </div>
                )}

                <Card className="border-0 shadow-md">
                  <CardHeader>
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="text-lg">Question {stepIndex}</CardTitle>
                      <Badge variant="outline" className="text-xs">
                        {currentAIStep.phaseLabel || "Étape"} {stepIndex}/{totalExpectedSteps}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <DynamicStepRenderer
                      key={`step-${stepIndex}-${currentAIStep.question.slice(0, 20)}`}
                      question={currentAIStep.question}
                      questionType={currentAIStep.questionType}
                      options={currentAIStep.options}
                      minLength={currentAIStep.minLength}
                      maxLength={currentAIStep.maxLength}
                      minValue={currentAIStep.minValue}
                      maxValue={currentAIStep.maxValue}
                      assistantGuidance={currentAIStep.assistantGuidance}
                      whyThisQuestion={currentAIStep.whyThisQuestion}
                      onAnswer={handleAIAnswer}
                      isSubmitting={isLoading}
                    />
                  </CardContent>
                </Card>
              </>
            )}

            {/* ===== PHASE: PLAN ===== */}
            {phase === "plan" && actionPlan && (
              <>
                <ActionPlanCard
                  strategy={actionPlan}
                  stressLevel={stressLevel}
                />

                {musicSuggestion && (
                  <MusicPlayer
                    category={musicSuggestion.category}
                    track={musicSuggestion.track}
                    className="border-0 shadow-md"
                  />
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-2">
                    <Button
                      onClick={handleSave}
                      variant="outline"
                      className="gap-2"
                      disabled={sessionSaved}
                    >
                      <Save className="size-4" />
                      {sessionSaved ? "Sauvegardé" : "Enregistrer l'analyse"}
                    </Button>
                    <PdfExport
                      actionPlan={actionPlan}
                      stressLevel={stressLevel}
                      caseState={caseState}
                      planType="A"
                      user={user}
                    />
                  </div>
                  <Button onClick={() => setPhase("followup")} size="lg" className="gap-2">
                    Évaluer mon ressenti
                    <ArrowRight className="size-4" />
                  </Button>
                </div>
              </>
            )}

            {/* ===== PHASE: FOLLOW-UP ===== */}
            {!isSosMode && phase === "followup" && (
              <div className="flex flex-col gap-4">
                {/* Suggestion musicale pendant la réflexion */}
                {musicSuggestion && (
                  <MusicPlayer
                    category={musicSuggestion.category}
                    track={musicSuggestion.track}
                    className="border-0 shadow-sm"
                  />
                )}

                <Card className="border-0 shadow-md">
                  <CardHeader className="text-center">
                    <CardTitle className="text-xl">Comment vous sentez-vous après avoir consulté ce plan ?</CardTitle>
                    <CardDescription>
                      Votre retour nous permet d{"'"}adapter ou de proposer des alternatives si nécessaire.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-col gap-3">
                      <button
                        className="flex items-center gap-4 rounded-xl border-2 border-emerald-200 bg-emerald-50 p-4 text-left transition-all hover:border-emerald-400 hover:shadow-sm"
                        onClick={() => handleFollowUp("mieux")}
                        disabled={isLoading}
                      >
                        <ThumbsUp className="size-6 shrink-0 text-emerald-600" />
                        <div>
                          <p className="font-semibold text-emerald-800">Je me sens mieux</p>
                          <p className="text-sm text-emerald-700">Le plan m{"'"}a aidé à y voir plus clair et à reprendre confiance.</p>
                        </div>
                      </button>
                      <button
                        className="flex items-center gap-4 rounded-xl border-2 border-amber-200 bg-amber-50 p-4 text-left transition-all hover:border-amber-400 hover:shadow-sm"
                        onClick={() => handleFollowUp("pareil")}
                        disabled={isLoading}
                      >
                        <Minus className="size-6 shrink-0 text-amber-600" />
                        <div>
                          <p className="font-semibold text-amber-800">Je me sens pareil</p>
                          <p className="text-sm text-amber-700">La situation n{"'"}a pas encore changé, mais je vais appliquer les actions.</p>
                        </div>
                      </button>
                      <button
                        className="flex items-center gap-4 rounded-xl border-2 border-red-200 bg-red-50 p-4 text-left transition-all hover:border-red-400 hover:shadow-sm"
                        onClick={() => handleFollowUp("pire")}
                        disabled={isLoading}
                      >
                        {isLoading ? (
                          <Loader2 className="size-6 shrink-0 animate-spin text-red-600" />
                        ) : (
                          <ThumbsDown className="size-6 shrink-0 text-red-600" />
                        )}
                        <div>
                          <p className="font-semibold text-red-800">Je me sens pire</p>
                          <p className="text-sm text-red-700">Je veux un plan alternatif avec des actions différentes.</p>
                        </div>
                      </button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* ===== PHASE: PLAN B ===== */}
            {phase === "planb" && planB && (
              <>
                <Card className="border-0 bg-amber-50 shadow-md">
                  <CardHeader>
                    <CardTitle className="text-lg text-amber-800">
                      Nous comprenons que le premier plan n'a pas suffi.
                    </CardTitle>
                    <CardDescription className="text-amber-700">
                      Voici des actions alternatives adaptées à votre situation. N'hésitez pas à consulter un professionnel si nécessaire.
                    </CardDescription>
                  </CardHeader>
                </Card>

                <ActionPlanCard
                  strategy={planB}
                  stressLevel={stressLevel}
                />

                {musicSuggestion && (
                  <MusicPlayer
                    category={musicSuggestion.category}
                    track={musicSuggestion.track}
                    className="border-0 shadow-md"
                  />
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-2">
                    <Button
                      onClick={handleSave}
                      variant="outline"
                      className="gap-2"
                      disabled={sessionSaved}
                    >
                      <Save className="size-4" />
                      {sessionSaved ? "Sauvegardé" : "Enregistrer"}
                    </Button>
                    {planB && (
                      <PdfExport
                        actionPlan={planB}
                        stressLevel={stressLevel}
                        caseState={caseState}
                        planType="B"
                        user={user}
                      />
                    )}
                  </div>
                  <Button onClick={acceptPlanB} size="lg" className="gap-2">
                    Terminer le parcours
                    <ArrowRight className="size-4" />
                  </Button>
                </div>
              </>
            )}

            {/* ===== PHASE: DONE ===== */}
            {!isSosMode && phase === "done" && (
              <div className="flex flex-col gap-4">
                {/* Musique de récupération */}
                {followUp?.feeling === "mieux" && musicSuggestion && (
                  <MusicPlayer
                    category={musicSuggestion.category}
                    track={musicSuggestion.track}
                    className="border-0 shadow-sm"
                  />
                )}
                {followUp?.feeling !== "mieux" && (
                  <MusicPlayer
                    category="relax"
                    track="Ambient Calm — Détente guidée"
                    className="border-0 shadow-sm"
                  />
                )}

                <Card className="border-0 shadow-md">
                  <CardContent className="flex flex-col items-center gap-5 py-10">
                    {followUp?.feeling === "mieux" && (
                      <CheckCircle2 className="size-16 text-emerald-600" />
                    )}
                    {followUp?.feeling === "pareil" && (
                      <Minus className="size-16 text-amber-500" />
                    )}
                    {followUp?.feeling === "pire" && (
                      <Info className="size-16 text-blue-500" />
                    )}
                    {!followUp && (
                      <CheckCircle2 className="size-16 text-primary" />
                    )}

                    <h2 className="text-xl font-bold text-foreground">
                      {followUp?.feeling === "mieux" && "Bonne continuation !"}
                      {followUp?.feeling === "pareil" && "Continuez vos efforts"}
                      {followUp?.feeling === "pire" && "Vous n'êtes pas seul(e)"}
                      {!followUp && "Parcours terminé"}
                    </h2>

                    <p className="text-center text-sm leading-relaxed text-muted-foreground max-w-md">
                      {followUp?.feeling === "mieux" &&
                        "Excellent ! Continuez à appliquer les actions recommandées une par une. Revenez faire un nouveau bilan si le stress revient."}
                      {followUp?.feeling === "pareil" &&
                        "Les effets prennent souvent un peu de temps. Appliquez les actions sur 24 à 48 heures et revenez faire un nouveau parcours pour un bilan actualisé."}
                      {followUp?.feeling === "pire" &&
                        "Un plan alternatif vous a été proposé avec des approches différentes. Si la situation persiste, le SIUMPPS de votre université et le 3114 sont disponibles pour vous écouter."}
                      {!followUp && "Votre parcours est terminé."}
                    </p>

                    {followUp && (
                      <AudioPlayer
                        text={
                          followUp.feeling === "mieux"
                            ? "Bonne continuation. Continuez à appliquer les actions recommandées. Revenez si le stress revient."
                            : followUp.feeling === "pareil"
                              ? "Continuez vos efforts. Les effets prennent du temps. Revenez demain pour un nouveau bilan."
                              : "Vous n'êtes pas seul. Un plan alternatif vous a été proposé. Le 3114 est disponible si besoin."
                        }
                      />
                    )}

                    {sessionSaved && (
                      <div className="flex items-center gap-2 rounded-lg bg-secondary/50 px-4 py-2 text-xs text-muted-foreground">
                        <CheckCircle2 className="size-3.5 text-primary" />
                        Session sauvegardée dans votre historique.
                      </div>
                    )}

                    <div className="flex flex-wrap justify-center gap-3 mt-2">
                      <Button variant="outline" onClick={resetParcours}>
                        Nouveau parcours
                      </Button>
                      {user && (
                        <Link href="/historique">
                          <Button>Voir l{"'"}historique</Button>
                        </Link>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}
          </div>

          {/* Side column: Case Summary (visible during AI steps and plan) */}
          {(phase === "ai-steps" || phase === "plan" || phase === "planb") && (
            <div className="hidden w-72 shrink-0 lg:block">
              <div className="sticky top-20">
                <CaseSummary caseState={caseState} className="border-0 shadow-sm" />
              </div>
            </div>
          )}
        </div>

        {/* Mobile case summary (collapsible at bottom) */}
        {(phase === "ai-steps" || phase === "plan" || phase === "planb") && (
          <details className="mt-6 lg:hidden">
            <summary className="cursor-pointer text-sm font-medium text-muted-foreground hover:text-foreground">
              Voir le résumé du cas
            </summary>
            <div className="mt-2">
              <CaseSummary caseState={caseState} className="border-0 shadow-sm" />
            </div>
          </details>
        )}
      </div>

      <AuthModal open={showAuthModal} onOpenChange={setShowAuthModal} />
    </div>
  )
}
