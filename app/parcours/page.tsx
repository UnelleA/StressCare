"use client"

import { useState, useCallback } from "react"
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

  // Triage state
  const [triageInput, setTriageInput] = useState("")
  const [triageStatus, setTriageStatus] = useState<TriageStatus>(null)
  const [triageMessage, setTriageMessage] = useState("")
  const [triageSuggestion, setTriageSuggestion] = useState<string | null>(null)

  // Perform triage classification
  const performTriage = useCallback(async () => {
    if (!triageInput.trim()) {
      toast.error("Veuillez decrire votre situation avant de continuer.")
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
        toast.success("Contexte academique confirme. Passons a l'evaluation.")
        setTimeout(() => setPhase("intro"), 500)
      }
    } catch (err) {
      console.error("[Parcours] Triage error:", err)
      toast.error("Erreur de connexion. Veuillez reessayer.")
    } finally {
      setIsLoading(false)
    }
  }, [triageInput])

  // Handle transcription from audio (triage phase)
  const handleTriageTranscription = useCallback((text: string) => {
    setTriageInput(text)
    toast.success("Transcription ajoutee.")
  }, [])

  const handleTriageReplaceText = useCallback((text: string) => {
    setTriageInput(text)
    toast.success("Texte remplace par la transcription.")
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
        }),
      })

      if (!res.ok) throw new Error("Erreur API")

      const data: AIStepResponse = await res.json()
      setCurrentAIStep(data)
      setCaseState(data.updatedCaseState)
      setStepIndex(data.stepIndex)
      setPhase("ai-steps")
    } catch {
      toast.error("Erreur de connexion. Veuillez reessayer.")
    } finally {
      setIsLoading(false)
    }
  }, [caseState, stressLevel, stressDescription])

  // Handle answer to AI question
  const handleAIAnswer = useCallback(async (answer: string) => {
    if (!currentAIStep) return

    setConversationHistory((prev) => [...prev, { q: currentAIStep.question, a: answer }])
    setIsLoading(true)

    try {
      const nextStepIdx = stepIndex + 1
      const res = await fetch("/api/next-step", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userInputText: answer,
          caseState,
          stepIndex: nextStepIdx,
        }),
      })

      if (!res.ok) throw new Error("Erreur API")

      const data: AIStepResponse = await res.json()
      setCaseState(data.updatedCaseState)
      setStepIndex(data.stepIndex)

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
      toast.error("Erreur lors de la communication. Veuillez reessayer.")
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
    toast.success("Texte remplace par la transcription.")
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
      toast.success("Session sauvegardee dans votre historique.")
    }
  }, [user, actionPlan, planB, stressLevel, stressDescription, caseState, followUp])

  // Handle follow-up
  const handleFollowUp = useCallback((feeling: "mieux" | "pareil" | "pire") => {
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
    } else {
      generatePlanB()
    }
  }, [user, actionPlan, stressLevel, stressDescription, caseState, sessionSaved])

  // Generate Plan B when user doesn't feel better
  const generatePlanB = useCallback(() => {
    if (!actionPlan) return

    const alternativeActions: string[] = []
    
    alternativeActions.push("Exercice de respiration carree : 4s inspiration, 4s pause, 4s expiration, 4s pause - 5 cycles")
    alternativeActions.push("Technique de grounding 5-4-3-2-1 : nommer 5 choses visibles, 4 touchables, 3 audibles, 2 odeurs, 1 gout")
    
    const isIsolated = (caseState.support_system || "").toLowerCase().includes("isole")
    if (isIsolated) {
      alternativeActions.push("Appeler le 3114 (numero national de prevention du suicide) - ecoute bienveillante 24h/24")
      alternativeActions.push("Contacter le service sante de votre universite pour un rendez-vous")
    } else {
      alternativeActions.push("Envoyer un message a un ami ou proche pour partager ce que vous ressentez")
    }

    const hasSport = (caseState.coping_habits || "").toLowerCase().includes("sport")
    if (hasSport) {
      alternativeActions.push("Faire une seance de sport plus intense que d'habitude pour liberer les endorphines")
    } else {
      alternativeActions.push("Faire une marche de 15 minutes dehors, meme courte, pour changer d'environnement")
    }

    alternativeActions.push("Ecouter de la musique relaxante pendant 10 minutes les yeux fermes")
    alternativeActions.push("Prendre une douche chaude ou un bain pour detendre les muscles")

    const alternativePlan: ActionPlan = {
      mode: "urgence",
      title: "Plan B - Actions alternatives",
      description: "Le premier plan n'a pas suffi. Voici des actions differentes, plus axees sur le soulagement immediat et le soutien.",
      actions: alternativeActions,
      justification: "Ce plan alternatif propose des approches differentes adaptees a votre situation. N'hesitez pas a consulter un professionnel si le stress persiste.",
    }

    setPlanB(alternativePlan)
    setMusicSuggestion({ category: "relax", track: "Deep Relaxation - Calme profond" })
    setPhase("planb")
  }, [actionPlan, caseState])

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

            {/* ===== PHASE: TRIAGE ===== */}
            {phase === "triage" && (
              <>
                <Card className="border-0 shadow-md">
                  <CardHeader>
                    <CardTitle className="text-xl">Bienvenue sur StressCare</CardTitle>
                    <CardDescription>
                      Ce parcours est dedie au stress lie aux etudes. Decrivez en quelques phrases pourquoi vous etes stresse(e) en ce moment.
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
                        placeholder="Par exemple : Je suis stresse(e) par mes examens de fin de semestre, j'ai du mal a m'organiser avec tous les rendus a faire..."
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
            {phase === "intro" && (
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
                    <div className="flex items-center gap-2">
                      <CardTitle className="text-lg">Question {stepIndex}</CardTitle>
                      <Badge variant="outline" className="text-xs">
                        {currentAIStep.phaseLabel || "Etape"} {stepIndex}/{totalExpectedSteps}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <DynamicStepRenderer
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
                  strategy={{
                    mode: actionPlan.mode,
                    title: actionPlan.title,
                    description: actionPlan.description,
                    actions: actionPlan.actions,
                    justification: actionPlan.justification,
                  }}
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
                  <Button
                    onClick={handleSave}
                    variant="outline"
                    className="gap-2"
                    disabled={sessionSaved}
                  >
                    <Save className="size-4" />
                    {sessionSaved ? "Sauvegarde" : "Enregistrer l'analyse"}
                  </Button>
                  <Button onClick={() => setPhase("followup")} size="lg" className="gap-2">
                    Evaluer mon ressenti
                    <ArrowRight className="size-4" />
                  </Button>
                </div>
              </>
            )}

            {/* ===== PHASE: FOLLOW-UP ===== */}
            {phase === "followup" && (
              <Card className="border-0 shadow-md">
                <CardHeader className="text-center">
                  <CardTitle className="text-xl">Comment vous sentez-vous maintenant ?</CardTitle>
                  <CardDescription>
                    Apres avoir consulte votre plan d{"'"}action, evaluez votre etat actuel.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
                    <Button
                      variant="outline"
                      size="lg"
                      className="w-full gap-2 sm:w-auto"
                      onClick={() => handleFollowUp("mieux")}
                    >
                      <ThumbsUp className="size-5 text-emerald-600" />
                      Mieux
                    </Button>
                    <Button
                      variant="outline"
                      size="lg"
                      className="w-full gap-2 sm:w-auto"
                      onClick={() => handleFollowUp("pareil")}
                    >
                      <Minus className="size-5 text-amber-600" />
                      Pareil
                    </Button>
                    <Button
                      variant="outline"
                      size="lg"
                      className="w-full gap-2 sm:w-auto"
                      onClick={() => handleFollowUp("pire")}
                    >
                      <ThumbsDown className="size-5 text-red-600" />
                      Pire
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* ===== PHASE: PLAN B ===== */}
            {phase === "planb" && planB && (
              <>
                <Card className="border-0 bg-amber-50 shadow-md">
                  <CardHeader>
                    <CardTitle className="text-lg text-amber-800">
                      Nous comprenons que le premier plan n{"'"}a pas suffi.
                    </CardTitle>
                    <CardDescription className="text-amber-700">
                      Voici des actions alternatives adaptees a votre situation. N{"'"}hesitez pas a consulter un professionnel si necessaire.
                    </CardDescription>
                  </CardHeader>
                </Card>

                <ActionPlanCard
                  strategy={{
                    mode: planB.mode,
                    title: planB.title,
                    description: planB.description,
                    actions: planB.actions,
                    justification: planB.justification,
                  }}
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
                  <Button
                    onClick={handleSave}
                    variant="outline"
                    className="gap-2"
                    disabled={sessionSaved}
                  >
                    <Save className="size-4" />
                    {sessionSaved ? "Sauvegarde" : "Enregistrer"}
                  </Button>
                  <Button onClick={acceptPlanB} size="lg" className="gap-2">
                    Terminer le parcours
                    <ArrowRight className="size-4" />
                  </Button>
                </div>
              </>
            )}

            {/* ===== PHASE: DONE ===== */}
            {phase === "done" && (
              <Card className="border-0 shadow-md">
                <CardContent className="flex flex-col items-center gap-4 py-10">
                  <CheckCircle2 className="size-16 text-primary" />
                  <h2 className="text-xl font-bold text-foreground">Merci pour votre retour</h2>
                  <p className="text-center text-sm text-muted-foreground">
                    {followUp?.feeling === "mieux" &&
                      "C'est encourageant ! Continuez a appliquer les actions recommandees."}
                    {followUp?.feeling === "pareil" &&
                      "Pas de panique, les effets peuvent prendre du temps. Restez constant dans vos efforts."}
                    {followUp?.feeling === "pire" &&
                      "Nous comprenons. N'hesitez pas a consulter un professionnel de sante ou a appeler le 3114."}
                  </p>
                  {followUp && (
                    <AudioPlayer
                      text={
                        followUp.feeling === "mieux"
                          ? "C'est encourageant. Continuez a appliquer les actions recommandees."
                          : followUp.feeling === "pareil"
                            ? "Pas de panique, les effets peuvent prendre du temps. Restez constant dans vos efforts."
                            : "Nous comprenons. N'hesitez pas a consulter un professionnel de sante."
                      }
                    />
                  )}
                  {sessionSaved && (
                    <p className="text-xs text-muted-foreground">
                      Session sauvegardee dans votre historique.
                    </p>
                  )}
                  <div className="mt-4 flex gap-3">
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
              Voir le resume du cas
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
