// Validation des réponses Mistral avec Zod
import { z } from "zod"

export const ActionPlanSchema = z.object({
  title:         z.string().min(1),
  description:   z.string().min(1),
  actions:       z.array(z.string().min(1)).min(1).max(12),
  justification: z.string().min(1),
  mode:          z.enum(["urgence", "planification", "recuperation"]),
})

export const CaseStateSchema = z.object({
  stress_level:        z.number().min(1).max(10),
  stress_description:  z.string(),
  main_context:        z.string(),
  academic_detail:     z.string(),
  urgency:             z.string(),
  daily_impact:        z.string(),
  sleep_fatigue:       z.string(),
  support_system:      z.string(),
  emotions:            z.string(),
  coping_habits:       z.string(),
  constraints:         z.string(),
  past_strategies:     z.string(),
  history_summary:     z.string(),
}).partial()

export const AIStepResponseSchema = z.object({
  stepIndex:          z.number().min(0),
  phase:              z.enum(["collecte", "synthese", "plan", "suivi"]).optional(),
  phaseLabel:         z.string().optional(),
  question:           z.string(),
  questionType:       z.enum(["single_choice", "multi_choice", "free_text", "scale", "number"]),
  options:            z.array(z.string()).optional(),
  assistantGuidance:  z.string(),
  whyThisQuestion:    z.string(),
  updatedCaseState:   CaseStateSchema,
  isComplete:         z.boolean(),
  actionPlan:         ActionPlanSchema.nullable().optional(),
  musicSuggestion:    z.object({
    category: z.enum(["focus", "relax", "motivation"]),
    track:    z.string(),
  }).optional(),
})

export type ValidatedAIStepResponse = z.infer<typeof AIStepResponseSchema>

export function validateAIResponse(raw: unknown): ValidatedAIStepResponse | null {
  try {
    return AIStepResponseSchema.parse(raw)
  } catch (e) {
    console.warn("[StressCare] Réponse Mistral invalide, fallback mock :", e)
    return null
  }
}

export function validateActionPlan(raw: unknown) {
  try {
    return ActionPlanSchema.parse(raw)
  } catch {
    return null
  }
}
