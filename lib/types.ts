// StressCare application types

export interface User {
  id: string
  email: string
  name?: string
}

export interface CaseState {
  stress_level: number
  stress_description: string
  main_context: string
  urgency: string
  sleep_fatigue: string
  support_system: string
  coping_habits: string
  constraints: string
  history_summary: string
  academic_detail?: string
  daily_impact?: string
  emotions?: string
  past_strategies?: string
  [key: string]: string | number | undefined
}

export function createInitialCaseState(): CaseState {
  return {
    stress_level: 5,
    stress_description: "",
    main_context: "",
    urgency: "",
    sleep_fatigue: "",
    support_system: "",
    coping_habits: "",
    constraints: "",
    history_summary: "",
    academic_detail: "",
    daily_impact: "",
    emotions: "",
    past_strategies: "",
  }
}

export type QuestionType = "single_choice" | "multi_choice" | "scale" | "free_text" | "number"

export type Phase = "collecte" | "synthese" | "plan" | "suivi"

export interface AIStepResponse {
  stepIndex: number
  phase?: Phase
  phaseLabel?: string
  question: string
  questionType: QuestionType
  options?: string[]
  // Validation fields
  minLength?: number
  maxLength?: number
  minValue?: number
  maxValue?: number
  // Guidance
  assistantGuidance: string
  whyThisQuestion: string
  // Music suggestion
  musicSuggestion?: {
    category: "focus" | "relax" | "motivation"
    track: string
  }
  updatedCaseState: CaseState
  isComplete: boolean
  actionPlan?: ActionPlan
}

export interface ActionPlan {
  title: string
  description: string
  actions: string[]
  justification: string
  mode: "urgence" | "planification" | "recuperation"
}

export interface SessionData {
  id: string
  userId: string
  date: string
  stressLevel: number
  stressDescription: string
  caseState: CaseState
  actionPlan?: ActionPlan
  followUp?: FollowUp
}

export interface FollowUp {
  feeling: "mieux" | "pareil" | "pire"
  timestamp: string
}

// Legacy types kept for backward compatibility with history
export interface AcademicContext {
  problemType: string
  deadlineClose: boolean
  freeTimePerWeek: string
}

export interface PersonalContext {
  hasCloseFriends: boolean
  hasFamilyInFrance: boolean
  doesSport: boolean
  hasRelaxation: boolean
}

export type StrategyMode = "urgence" | "planification" | "recuperation"

export interface Strategy {
  mode: StrategyMode
  title: string
  description: string
  actions: string[]
  justification: string
}

export interface WizardState {
  currentStep: number
  stressLevel: number
  stressDescription: string
  audioBlob: Blob | null
  academicContext: AcademicContext
  personalContext: PersonalContext
  strategy: Strategy | null
  followUp: FollowUp | null
}
