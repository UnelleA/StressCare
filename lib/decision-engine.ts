/**
 * DecisionEngine - Moteur decisionnel StressCare
 * 
 * Combines stress level + academic context + personal context
 * to determine the appropriate strategy mode and generate
 * a personalized action plan.
 */

import type { AcademicContext, PersonalContext, Strategy, StrategyMode } from "./types"

export function computeStrategy(
  stressLevel: number,
  academic: AcademicContext,
  personal: PersonalContext
): Strategy {
  const mode = determineMode(stressLevel, academic)
  return buildStrategy(mode, stressLevel, academic, personal)
}

function determineMode(
  stressLevel: number,
  academic: AcademicContext
): StrategyMode {
  // High stress (7-10) with deadline = urgence
  if (stressLevel >= 7 && academic.deadlineClose) {
    return "urgence"
  }
  // Moderate stress (4-6) or high stress without deadline = planification
  if (stressLevel >= 4) {
    return "planification"
  }
  // Low stress (1-3) = recuperation
  return "recuperation"
}

function buildStrategy(
  mode: StrategyMode,
  stressLevel: number,
  academic: AcademicContext,
  personal: PersonalContext
): Strategy {
  switch (mode) {
    case "urgence":
      return buildUrgenceStrategy(stressLevel, academic, personal)
    case "planification":
      return buildPlanificationStrategy(stressLevel, academic, personal)
    case "recuperation":
      return buildRecuperationStrategy(stressLevel, academic, personal)
  }
}

function buildUrgenceStrategy(
  _stressLevel: number,
  academic: AcademicContext,
  personal: PersonalContext
): Strategy {
  const actions: string[] = []
  
  // Immediate relief
  actions.push("Exercice de respiration : 4 secondes inspirer, 7 maintenir, 8 expirer (3 cycles)")
  
  if (academic.problemType === "examens") {
    actions.push("Identifier les 3 sujets prioritaires et se concentrer uniquement sur ceux-ci")
    actions.push("Preparer des fiches de revision ultra-synthetiques (1 page par matiere)")
  } else if (academic.problemType === "projet") {
    actions.push("Decomposer le projet en micro-taches de 25 minutes (technique Pomodoro)")
    actions.push("Identifier la tache la plus critique et commencer par celle-ci")
  } else if (academic.problemType === "surcharge") {
    actions.push("Lister toutes les taches et eliminer celles qui ne sont pas essentielles")
    actions.push("Deleguer ou reporter les taches secondaires si possible")
  } else {
    actions.push("Contacter un proche ou un camarade de confiance dans les prochaines 2 heures")
    actions.push("Participer a une activite de groupe (meme courte) aujourd'hui")
  }
  
  if (personal.doesSport) {
    actions.push("Faire 20 minutes d'activite physique intense pour evacuer le stress")
  } else {
    actions.push("Marcher 15 minutes en plein air pour s'aerer l'esprit")
  }
  
  if (personal.hasCloseFriends) {
    actions.push("Appeler un ami proche pour parler de la situation (15 min max)")
  }

  return {
    mode: "urgence",
    title: "Plan d'urgence anti-stress",
    description: "Votre niveau de stress est eleve avec une echeance proche. Voici un plan d'action immediat pour reprendre le controle.",
    actions,
    justification: `Mode urgence active : stress eleve (${_stressLevel}/10) combine a une deadline proche en ${academic.problemType}. Les actions proposees ciblent un soulagement immediat puis une reorganisation rapide des priorites.`,
  }
}

function buildPlanificationStrategy(
  _stressLevel: number,
  academic: AcademicContext,
  personal: PersonalContext
): Strategy {
  const actions: string[] = []
  
  actions.push("Etablir un planning hebdomadaire avec des creneaux dedies au travail et au repos")
  
  if (academic.problemType === "examens") {
    actions.push("Creer un calendrier de revision avec des objectifs quotidiens realisables")
    actions.push("Alterner 45 min d'etude avec 15 min de pause active")
  } else if (academic.problemType === "projet") {
    actions.push("Definir des jalons intermediaires avec des dates precises")
    actions.push("Programmer des sessions de travail en groupe si possible")
  } else if (academic.problemType === "surcharge") {
    actions.push("Prioriser avec la matrice Eisenhower : urgent/important")
    actions.push("Bloquer des creneaux de 2h sans interruption pour les taches complexes")
  } else {
    actions.push("Rejoindre un groupe d'etude ou une association etudiante")
    actions.push("Planifier au moins 2 activites sociales par semaine")
  }
  
  if (!personal.doesSport) {
    actions.push("Integrer 30 minutes d'activite physique 3 fois par semaine")
  }
  
  if (!personal.hasRelaxation) {
    actions.push("Experimenter la meditation guidee (10 min par jour) ou le yoga")
  }
  
  const freeTime = academic.freeTimePerWeek
  if (freeTime === "moins-5h") {
    actions.push("Identifier et supprimer une activite non essentielle pour gagner du temps libre")
  }

  return {
    mode: "planification",
    title: "Plan de gestion organise",
    description: "Votre stress est moderee. Un plan structure vous aidera a mieux gerer votre charge et prevenir l'escalade.",
    actions,
    justification: `Mode planification : stress moderate (${_stressLevel}/10) lie a ${academic.problemType}. L'approche privilegie l'organisation et la prevention pour maintenir un equilibre sain.`,
  }
}

function buildRecuperationStrategy(
  _stressLevel: number,
  academic: AcademicContext,
  personal: PersonalContext
): Strategy {
  const actions: string[] = []
  
  actions.push("Felicitations ! Votre stress est bas. Profitez-en pour renforcer vos habitudes positives.")
  
  if (personal.doesSport) {
    actions.push("Continuer votre routine sportive, c'est un excellent regulateur de stress")
  } else {
    actions.push("C'est le bon moment pour commencer une activite physique reguliere")
  }
  
  if (personal.hasRelaxation) {
    actions.push("Maintenir vos moments de detente actuels")
  } else {
    actions.push("Explorer une activite de detente : lecture, musique, dessin, meditation")
  }
  
  if (personal.hasCloseFriends) {
    actions.push("Organiser une sortie ou une soiree avec vos amis proches")
  }
  
  if (!personal.hasFamilyInFrance) {
    actions.push("Planifier un appel regulier avec votre famille pour maintenir le lien")
  }
  
  actions.push("Preparer un plan de revision leger pour anticiper les prochaines echeances")

  return {
    mode: "recuperation",
    title: "Plan de maintien et recuperation",
    description: "Votre niveau de stress est faible. C'est le moment ideal pour consolider vos ressources et vous preparer sereinement.",
    actions,
    justification: `Mode recuperation : stress faible (${_stressLevel}/10). L'objectif est de renforcer les facteurs protecteurs et prevenir le stress futur en capitalisant sur cette periode favorable.`,
  }
}
