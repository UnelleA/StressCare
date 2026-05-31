// StressCare — Types complets v2

// ── Utilisateur ──────────────────────────────────────────────────────────────
export interface User {
  id: string
  email: string
  firstName: string
  lastName: string
  emailVerified: boolean
  createdAt: string
}

// ── État du cas clinique ─────────────────────────────────────────────────────
export interface CaseState {
  stress_level: number
  stress_description: string
  main_context: string
  academic_detail: string
  urgency: string
  daily_impact: string
  sleep_fatigue: string
  support_system: string
  emotions: string
  coping_habits: string
  constraints: string
  past_strategies: string
  history_summary: string
  [key: string]: string | number | undefined
}

export function createInitialCaseState(): CaseState {
  return {
    stress_level: 5,
    stress_description: "",
    main_context: "",
    academic_detail: "",
    urgency: "",
    daily_impact: "",
    sleep_fatigue: "",
    support_system: "",
    emotions: "",
    coping_habits: "",
    constraints: "",
    past_strategies: "",
    history_summary: "",
  }
}

// ── Types de questions ───────────────────────────────────────────────────────
export type QuestionType = "single_choice" | "multi_choice" | "scale" | "free_text" | "number"
export type Phase = "collecte" | "synthese" | "plan" | "suivi"

// ── Réponse IA ───────────────────────────────────────────────────────────────
export interface AIStepResponse {
  stepIndex: number
  phase?: Phase
  phaseLabel?: string
  question: string
  questionType: QuestionType
  options?: string[]
  minLength?: number
  maxLength?: number
  minValue?: number
  maxValue?: number
  assistantGuidance: string
  whyThisQuestion: string
  musicSuggestion?: {
    category: "focus" | "relax" | "motivation"
    track: string
  }
  updatedCaseState: CaseState
  isComplete: boolean
  actionPlan?: ActionPlan
}

// ── Plan d'action ─────────────────────────────────────────────────────────────
export interface ActionPlan {
  title: string
  description: string
  actions: string[]
  justification: string
  mode: "urgence" | "planification" | "recuperation"
}

// ── Feedback post-plan ────────────────────────────────────────────────────────
export interface FollowUp {
  feeling: "mieux" | "pareil" | "pire"
  timestamp: string
}

// ── Session enregistrée ───────────────────────────────────────────────────────
export interface SessionData {
  id: string
  userId: string
  date: string
  stressLevel: number
  stressDescription: string
  caseState: CaseState
  actionPlan?: ActionPlan
  planB?: ActionPlan
  followUp?: FollowUp
}

// ── Compte utilisateur (stockage local) ─────────────────────────────────────
export interface StoredUser {
  id: string
  email: string
  firstName: string
  lastName: string
  passwordHash: string
  emailVerified: boolean
  verificationToken: string
  resetToken?: string
  resetTokenExpiry?: number
  createdAt: string
}
