import { NextRequest, NextResponse } from "next/server"
import type { CaseState, AIStepResponse } from "@/lib/types"
import { createInitialCaseState } from "@/lib/types"

const SYSTEM_PROMPT = `Tu es un assistant bien-etre specialise pour les etudiants universitaires en Master IA. Tu poses des questions une par une pour comprendre leur situation de stress de maniere progressive et empathique. Tu ne fais JAMAIS de diagnostic medical.

REGLES STRICTES :
- UNE seule question a la fois
- Langage empathique mais neutre (non medical)
- Pas de diagnostic medical
- Ne jamais proposer de contenu dangereux
- Adapter les questions au contexte deja collecte (ne pas proposer "va chez tes parents" si pas de famille en France)
- Ne jamais repeter une question deja posee (utiliser l'historique dans caseState)
- Repondre en francais

Le parcours suit 4 PHASES avec 10 a 12 questions au total :

PHASE 1 - COLLECTE (questions 1-4) : Identifier la source du stress, le contexte academique, l'urgence temporelle
- Q1: Contexte principal (examens/projet/solitude/surcharge/problemes perso)
- Q2: Detail du contexte academique specifique
- Q3: Urgence / deadline
- Q4: Impact sur le quotidien (cours, repas, vie sociale)

PHASE 2 - SYNTHESE (questions 5-7) : Etat physique et emotionnel, entourage
- Q5: Sommeil / fatigue
- Q6: Systeme de soutien et entourage
- Q7: Emotions dominantes (anxiete, colere, tristesse, demotivation)

PHASE 3 - PLAN (questions 8-10) : Habitudes, ressources, contraintes
- Q8: Habitudes de coping actuelles
- Q9: Temps libre disponible et contraintes
- Q10: Ce qui a fonctionne dans le passe ou preferences pour le plan

PHASE 4 - SUIVI (questions 11-12, optionnelles) : Confirmation et ajustement
- Q11: Confirmation des priorites identifiees
- Q12: Generer le plan final (isComplete: true)

Tu dois retourner un JSON valide avec EXACTEMENT cette structure :
{
  "stepIndex": number,
  "phase": "collecte" | "synthese" | "plan" | "suivi",
  "phaseLabel": "string - label court pour afficher dans le progress bar",
  "question": "string - la prochaine question a poser",
  "questionType": "single_choice" | "multi_choice" | "scale" | "free_text",
  "options": ["option1", "option2", ...] (seulement si questionType est single_choice ou multi_choice),
  "assistantGuidance": "string - un court message d'empathie ou de guidance contextualise",
  "whyThisQuestion": "string - explication pedagogique de pourquoi cette question est posee (pour la soutenance)",
  "updatedCaseState": { le caseState mis a jour avec les infos de la reponse de l'etudiant },
  "isComplete": boolean - true seulement apres 10-12 questions quand assez d'infos pour generer un plan,
  "actionPlan": null ou { "title": "string", "description": "string", "actions": ["action1", ...], "justification": "string", "mode": "urgence" | "planification" | "recuperation" } si isComplete est true
}

IMPORTANT : A chaque etape, mets a jour le caseState avec les informations recueillies de la reponse precedente. Le champ "phase" doit correspondre a l'etape actuelle dans la progression.`

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { userInputText, caseState, stepIndex } = body as {
      userInputText: string
      caseState: CaseState
      stepIndex: number
    }

    const apiKey = process.env.MISTRAL_API_KEY

    // If no Mistral key, use mock AI
    if (!apiKey) {
      console.log("[v0] No MISTRAL_API_KEY set, using mock AI response")
      const mockResponse = getMockResponse(userInputText, caseState, stepIndex)
      return NextResponse.json(mockResponse)
    }

    // Use Mistral Chat API
    const response = await fetch("https://api.mistral.ai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "mistral-small-latest",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          {
            role: "user",
            content: `Etat actuel du cas (caseState):
${JSON.stringify(caseState, null, 2)}

Etape actuelle: ${stepIndex}
Reponse de l'etudiant: "${userInputText}"

Genere la prochaine etape du parcours. Tu dois suivre la progression des 4 phases (collecte -> synthese -> plan -> suivi). Si l'etape actuelle est >= 10 et que tu as assez d'informations, genere le plan d'action final avec isComplete: true.`,
          },
        ],
        temperature: 0.7,
        max_tokens: 1200,
        response_format: { type: "json_object" },
      }),
    })

    if (!response.ok) {
      const errorData = await response.text()
      console.error("[v0] Mistral API error:", errorData)
      // Fall back to mock
      const mockResponse = getMockResponse(userInputText, caseState, stepIndex)
      return NextResponse.json(mockResponse)
    }

    const data = await response.json()
    const content = data.choices?.[0]?.message?.content

    if (!content) {
      const mockResponse = getMockResponse(userInputText, caseState, stepIndex)
      return NextResponse.json(mockResponse)
    }

    try {
      const parsed = JSON.parse(content) as AIStepResponse
      // Ensure phase field exists
      if (!parsed.phase) {
        if (parsed.stepIndex <= 4) parsed.phase = "collecte"
        else if (parsed.stepIndex <= 7) parsed.phase = "synthese"
        else if (parsed.stepIndex <= 10) parsed.phase = "plan"
        else parsed.phase = "suivi"
      }
      return NextResponse.json(parsed)
    } catch (parseError) {
      console.error("[v0] JSON parse error from Mistral:", parseError)
      const mockResponse = getMockResponse(userInputText, caseState, stepIndex)
      return NextResponse.json(mockResponse)
    }
  } catch (error) {
    console.error("[v0] next-step error:", error)
    const mockResponse = getMockResponse("", createInitialCaseState(), 0)
    return NextResponse.json(mockResponse)
  }
}

// ---- MOCK AI ENGINE (works without API key) ----

function getMockResponse(
  userInput: string,
  caseState: CaseState,
  stepIndex: number
): AIStepResponse {
  const updated = { ...caseState }

  // Update caseState based on user input and step
  if (stepIndex === 0 && userInput) {
    updated.stress_description = userInput
  }

  const steps: AIStepResponse[] = [
    // PHASE 1: COLLECTE (questions 1-4)
    {
      stepIndex: 1,
      phase: "collecte",
      phaseLabel: "Collecte",
      question: "Quel est le contexte principal de votre stress en ce moment ?",
      questionType: "single_choice",
      options: [
        "Examens ou evaluations a venir",
        "Projet ou rendu de groupe",
        "Sentiment de solitude ou d'isolement",
        "Surcharge de travail generale",
        "Problemes personnels ou financiers",
      ],
      assistantGuidance: "Merci pour votre confiance. Comprendre la source principale de votre stress va me permettre de mieux vous accompagner dans ce parcours.",
      whyThisQuestion: "Identifier la source principale de stress pour orienter l'arbre de decision vers les bonnes branches de contextualisation.",
      updatedCaseState: { ...updated, stress_description: userInput || updated.stress_description },
      isComplete: false,
    },
    {
      stepIndex: 2,
      phase: "collecte",
      phaseLabel: "Collecte",
      question: "Pouvez-vous preciser votre situation academique actuelle ?",
      questionType: "single_choice",
      options: [
        "Je suis en periode de partiels ou examens",
        "J'ai un memoire ou projet de fin d'etude en cours",
        "J'ai un travail de groupe difficile a gerer",
        "La charge de cours quotidienne est trop importante",
        "J'ai des difficultes de comprehension dans certaines matieres",
      ],
      assistantGuidance: "Chaque contexte academique a ses propres defis. Votre reponse m'aide a personnaliser les conseils.",
      whyThisQuestion: "Detailler le contexte academique specifique pour proposer des strategies adaptees (revision vs. gestion de groupe vs. planification).",
      updatedCaseState: { ...updated, main_context: userInput || updated.main_context },
      isComplete: false,
    },
    {
      stepIndex: 3,
      phase: "collecte",
      phaseLabel: "Collecte",
      question: "Avez-vous une echeance ou deadline importante dans les prochains jours ?",
      questionType: "single_choice",
      options: [
        "Oui, dans les 3 prochains jours",
        "Oui, dans la semaine",
        "Dans 2 a 3 semaines",
        "Pas de deadline immediate",
      ],
      assistantGuidance: "La pression du temps est un facteur important. Votre reponse va m'aider a calibrer l'urgence de la situation.",
      whyThisQuestion: "Evaluer le niveau d'urgence temporelle pour determiner si le plan doit etre en mode 'urgence' ou 'planification'.",
      updatedCaseState: { ...updated, academic_detail: userInput || updated.academic_detail || "" },
      isComplete: false,
    },
    {
      stepIndex: 4,
      phase: "collecte",
      phaseLabel: "Collecte",
      question: "Comment ce stress affecte-t-il votre quotidien actuellement ?",
      questionType: "multi_choice",
      options: [
        "Difficulte a me concentrer en cours",
        "Je saute des repas ou mange mal",
        "Je me suis isole(e) socialement",
        "J'ai du mal a commencer mes taches",
        "Ca affecte mon humeur avec les autres",
        "Pas d'impact majeur pour l'instant",
      ],
      assistantGuidance: "Il n'y a pas de mauvaise reponse. Comprendre l'impact concret du stress permet de cibler les actions les plus utiles.",
      whyThisQuestion: "Mesurer l'impact fonctionnel du stress sur la vie quotidienne pour evaluer la severite et adapter la priorite des actions.",
      updatedCaseState: { ...updated, urgency: userInput || updated.urgency },
      isComplete: false,
    },

    // PHASE 2: SYNTHESE (questions 5-7)
    {
      stepIndex: 5,
      phase: "synthese",
      phaseLabel: "Synthese",
      question: "Comment evaluez-vous votre sommeil et votre niveau de fatigue ces derniers jours ?",
      questionType: "single_choice",
      options: [
        "Je dors bien et je me sens repose(e)",
        "Sommeil correct mais un peu fatigue(e)",
        "Sommeil perturbe et fatigue notable",
        "Tres mal dormi, epuise(e)",
      ],
      assistantGuidance: "Le sommeil est un indicateur cle de votre bien-etre global. Cette information est precieuse pour votre plan d'action.",
      whyThisQuestion: "Le sommeil affecte directement la capacite cognitive et emotionnelle. Un mauvais sommeil necessite des actions specifiques en priorite.",
      updatedCaseState: { ...updated, daily_impact: userInput || updated.daily_impact || "" },
      isComplete: false,
    },
    {
      stepIndex: 6,
      phase: "synthese",
      phaseLabel: "Synthese",
      question: "Pouvez-vous compter sur des personnes autour de vous en ce moment ?",
      questionType: "single_choice",
      options: [
        "Oui, j'ai des amis proches et/ou de la famille ici",
        "J'ai quelques contacts mais pas de proches",
        "Ma famille est a l'etranger, mais j'ai des amis",
        "Je me sens assez isole(e)",
      ],
      assistantGuidance: "L'entourage joue un role important. Quelle que soit votre situation, les conseils seront adaptes a votre realite.",
      whyThisQuestion: "Evaluer le reseau de soutien disponible pour ne pas proposer de solutions inaccessibles (ex: ne pas dire 'allez voir vos parents' si la famille est loin).",
      updatedCaseState: { ...updated, sleep_fatigue: userInput || updated.sleep_fatigue },
      isComplete: false,
    },
    {
      stepIndex: 7,
      phase: "synthese",
      phaseLabel: "Synthese",
      question: "Quelles emotions dominent chez vous en ce moment ?",
      questionType: "multi_choice",
      options: [
        "Anxiete ou nervosete",
        "Tristesse ou moral bas",
        "Colere ou frustration",
        "Demotivation ou apathie",
        "Sentiment d'etre depasse(e)",
        "Un melange de plusieurs emotions",
      ],
      assistantGuidance: "Identifier ses emotions est une etape importante. Il est tout a fait normal de ressentir plusieurs choses a la fois.",
      whyThisQuestion: "Les emotions dominantes orientent le type de strategies : l'anxiete appelle la relaxation, la demotivation appelle la structure, etc.",
      updatedCaseState: { ...updated, support_system: userInput || updated.support_system },
      isComplete: false,
    },

    // PHASE 3: PLAN (questions 8-10)
    {
      stepIndex: 8,
      phase: "plan",
      phaseLabel: "Plan",
      question: "Quelles activites pratiquez-vous actuellement pour vous detendre ou decompresser ?",
      questionType: "multi_choice",
      options: [
        "Sport ou activite physique",
        "Meditation ou exercices de respiration",
        "Musique, lecture ou loisirs creatifs",
        "Sorties avec des amis",
        "Jeux video ou series",
        "Rien de particulier en ce moment",
      ],
      assistantGuidance: "Connaitre vos habitudes actuelles permet de construire un plan realiste qui s'appuie sur ce que vous faites deja.",
      whyThisQuestion: "Identifier les strategies de coping existantes pour les renforcer dans le plan plutot que d'imposer des choses nouvelles.",
      updatedCaseState: { ...updated, emotions: userInput || updated.emotions || "" },
      isComplete: false,
    },
    {
      stepIndex: 9,
      phase: "plan",
      phaseLabel: "Plan",
      question: "Combien d'heures par semaine estimez-vous pouvoir consacrer a votre bien-etre ?",
      questionType: "number",
      minValue: 0,
      maxValue: 40,
      assistantGuidance: "Entrez un nombre d'heures realiste. Des petites actions regulieres valent mieux qu'un grand plan irrealiste.",
      whyThisQuestion: "Evaluer les contraintes temporelles reelles pour ne proposer que des actions faisables dans le temps disponible.",
      updatedCaseState: { ...updated, coping_habits: userInput || updated.coping_habits },
      isComplete: false,
    },
    {
      stepIndex: 10,
      phase: "plan",
      phaseLabel: "Plan",
      question: "Y a-t-il quelque chose qui a bien fonctionne pour vous par le passe en periode de stress, ou une preference pour le type de conseils ?",
      questionType: "free_text",
      minLength: 10,
      maxLength: 300,
      assistantGuidance: "Derniere question avant de construire votre plan personnalise. Toute information, meme simple, est precieuse.",
      whyThisQuestion: "Exploiter l'experience passee de l'etudiant et ses preferences pour maximiser l'adherence au plan d'action propose.",
      updatedCaseState: { ...updated, constraints: userInput || updated.constraints },
      isComplete: false,
    },

    // PHASE 4: SUIVI (question 11 - confirmation)
    {
      stepIndex: 11,
      phase: "suivi",
      phaseLabel: "Suivi",
      question: "D'apres ce que j'ai compris, votre stress est principalement lie a " + (caseState.main_context || "votre situation academique") + ". Est-ce que ce resume vous semble correct, ou souhaitez-vous ajouter quelque chose ?",
      questionType: "single_choice",
      options: [
        "Oui, c'est bien ca",
        "C'est globalement correct, mais j'ajouterais quelque chose",
        "Non, je voudrais preciser",
      ],
      assistantGuidance: "Avant de generer votre plan, je veux m'assurer que j'ai bien compris votre situation. N'hesitez pas a corriger.",
      whyThisQuestion: "Phase de validation pour s'assurer que le modele de cas est fidele a la realite de l'etudiant avant de generer le plan.",
      updatedCaseState: { ...updated, past_strategies: userInput || updated.past_strategies || "" },
      isComplete: false,
    },
  ]

  // If stepIndex >= 11, generate action plan
  if (stepIndex >= 11) {
    const finalCaseState = { ...updated, history_summary: userInput || updated.history_summary }
    const plan = generateMockActionPlan(finalCaseState)
    const hasAnxiety = (finalCaseState.emotions || "").toLowerCase().includes("anxie")
    const hasDeMotivation = (finalCaseState.emotions || "").toLowerCase().includes("demotiv")
    
    // Choose music based on emotional state
    const musicCategory = hasAnxiety ? "relax" : hasDeMotivation ? "motivation" : "focus"
    const musicTracks = {
      relax: "Ambient Calm - Meditation douce",
      focus: "Lo-Fi Study Beats - Concentration",
      motivation: "Uplifting Piano - Energie positive",
    }
    
    return {
      stepIndex: 12,
      phase: "suivi",
      phaseLabel: "Suivi",
      question: "",
      questionType: "free_text",
      assistantGuidance: "Voici votre plan d'action personnalise base sur l'ensemble de vos reponses au cours des 4 phases du parcours.",
      whyThisQuestion: "Toutes les informations necessaires ont ete recueillies a travers les 4 phases. Generation du plan contextualise.",
      musicSuggestion: {
        category: musicCategory,
        track: musicTracks[musicCategory],
      },
      updatedCaseState: finalCaseState,
      isComplete: true,
      actionPlan: plan,
    }
  }

  const idx = Math.min(stepIndex, steps.length - 1)
  return steps[idx]
}

function generateMockActionPlan(cs: CaseState) {
  const stressLevel = cs.stress_level || 5
  const isUrgent = (cs.urgency || "").toLowerCase().includes("3 prochains jours") || stressLevel >= 8
  const isTired = (cs.sleep_fatigue || "").toLowerCase().includes("epuise") || (cs.sleep_fatigue || "").toLowerCase().includes("perturbe")
  const isIsolated = (cs.support_system || "").toLowerCase().includes("isole")
  const hasAnxiety = (cs.emotions || "").toLowerCase().includes("anxie") || (cs.emotions || "").toLowerCase().includes("nervos")
  const hasDeMotivation = (cs.emotions || "").toLowerCase().includes("demotiv") || (cs.emotions || "").toLowerCase().includes("apathie")

  let mode: "urgence" | "planification" | "recuperation" = "planification"
  if (isUrgent && stressLevel >= 7) mode = "urgence"
  else if (stressLevel <= 3) mode = "recuperation"

  const actions: string[] = []

  if (mode === "urgence") {
    actions.push("Action immediate : exercice de respiration 4-7-8 (inspirer 4s, maintenir 7s, expirer 8s) - faire 3 cycles maintenant")
    actions.push("Identifier les 2 taches les plus urgentes et se concentrer exclusivement sur celles-ci")
    if (isTired) {
      actions.push("Micro-sieste reparatrice de 20 minutes maximum pour restaurer votre concentration")
    }
  }

  if (hasAnxiety) {
    actions.push("Pratiquer la technique de grounding 5-4-3-2-1 : nommer 5 choses visibles, 4 touchables, 3 audibles, 2 odeurs, 1 gout")
  }

  if (isTired) {
    actions.push("Hygiene de sommeil : ecran eteint 30 min avant le coucher, horaires reguliers, eviter la cafeine apres 14h")
  }

  if (hasDeMotivation) {
    actions.push("Technique des micro-objectifs : decouvrir chaque tache en actions de 15 minutes maximum")
    actions.push("Recompense apres chaque bloc de travail complete (pause, snack, musique)")
  }

  const hasSport = (cs.coping_habits || "").toLowerCase().includes("sport")
  if (hasSport) {
    actions.push("Continuer votre activite sportive reguliere - c'est un excellent regulateur de stress")
  } else {
    actions.push("Integrer 20 minutes de marche ou d'exercice physique leger chaque jour, meme une courte balade")
  }

  if (isIsolated) {
    actions.push("Rejoindre un groupe d'etude ou une association etudiante pour rompre l'isolement")
    actions.push("Contacter le service d'accompagnement psychologique de votre universite (gratuit et confidentiel)")
  } else {
    actions.push("Planifier un moment de detente avec un ami ou un proche cette semaine")
  }

  if (mode === "planification") {
    actions.push("Creer un planning hebdomadaire avec des creneaux dedies travail et repos")
    actions.push("Utiliser la technique Pomodoro : 25 min de travail concentre, 5 min de pause")
  }

  if (mode === "recuperation") {
    actions.push("Profiter de cette periode calme pour renforcer vos habitudes positives")
    actions.push("Preparer un plan d'anticipation leger pour les prochaines echeances")
  }

  // Add a past strategy reference if available
  if (cs.past_strategies) {
    actions.push(`S'appuyer sur ce qui a fonctionne pour vous : "${cs.past_strategies}"`)
  }

  const titles = {
    urgence: "Plan d'action urgent - Mode crise",
    planification: "Plan de gestion structuree",
    recuperation: "Plan de maintien et prevention",
  }
  const descriptions = {
    urgence: "Votre niveau de stress est eleve avec une pression temporelle forte. Voici des actions immediates et concretes pour reprendre le controle.",
    planification: "Votre stress est modere. Un plan structure et progressif vous aidera a mieux gerer la charge et prevenir l'escalade.",
    recuperation: "Votre stress est faible. C'est le moment ideal pour consolider vos ressources et anticiper sereinement les prochaines periodes.",
  }

  return {
    title: titles[mode],
    description: descriptions[mode],
    actions,
    justification: `Ce plan a ete genere en mode "${mode}" en tenant compte de : niveau de stress (${stressLevel}/10), contexte (${cs.main_context || "non precise"}), detail academique (${cs.academic_detail || "non precise"}), urgence (${cs.urgency || "non precise"}), sommeil (${cs.sleep_fatigue || "non precise"}), entourage (${cs.support_system || "non precise"}), emotions (${cs.emotions || "non precise"}), habitudes (${cs.coping_habits || "non precise"}), temps disponible (${cs.constraints || "non precise"}).`,
    mode,
  }
}
