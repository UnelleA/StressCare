import { NextRequest, NextResponse } from "next/server"
import type { CaseState, AIStepResponse } from "@/lib/types"
import { createInitialCaseState } from "@/lib/types"
import { validateAIResponse, validateActionPlan } from "@/lib/validators"

// ─────────────────────────────────────────────────────────────────────────────
// SYSTEM PROMPT — approche conversationnelle et contextuelle
// ─────────────────────────────────────────────────────────────────────────────
const SYSTEM_PROMPT = `Tu es un psychologue bienveillant spécialisé dans le stress académique des étudiants universitaires. Tu mènes un entretien d'évaluation personnalisé pour comprendre la situation UNIQUE de chaque étudiant et lui proposer un plan d'action sur mesure.

TON RÔLE :
- Poser UNE question à la fois, pertinente selon ce que l'étudiant vient de dire
- Adapter chaque question aux réponses précédentes — JAMAIS de questions génériques répétitives
- Si l'étudiant mentionne un examen dans 2 jours, tu ne lui demandes pas s'il a un examen
- Si l'étudiant dit qu'il est isolé, tu adaptes les suggestions en conséquence
- Montrer de l'empathie authentique, pas des formules génériques
- Ne JAMAIS faire de diagnostic médical

RÈGLES STRICTES :
- Une seule question à la fois
- Les questions et options doivent être DIRECTEMENT liées au cas de l'étudiant
- Utiliser les informations déjà collectées dans caseState pour personnaliser
- Ne jamais répéter une information déjà connue
- Construire progressivement une compréhension complète du cas
- Toujours répondre en français correct avec accents

STRATÉGIE DE QUESTIONNEMENT ADAPTATIF :
Tu dois explorer ces dimensions dans l'ordre le plus naturel selon le contexte :
1. SOURCE & CONTEXTE : Qu'est-ce qui stresse exactement ? Quel cours, quel rendu, quel examen ?
2. URGENCE TEMPORELLE : Dans combien de temps ? Quelle est la deadline précise ?
3. IMPACT FONCTIONNEL : Comment ça affecte le quotidien (sommeil, concentration, repas) ?
4. ÉTAT ÉMOTIONNEL : Quelles émotions dominent ? (formuler selon le contexte décrit)
5. RESSOURCES SOCIALES : Entourage disponible ? (adapter si étudiant étranger/isolé)
6. STRATÉGIES ACTUELLES : Qu'est-ce que l'étudiant fait déjà ? Qu'est-ce qui a marché avant ?
7. CONTRAINTES PRATIQUES : Temps disponible, obligations, contraintes spécifiques

IMPORTANT : Si l'étudiant a mentionné son contexte dans sa description initiale, COMMENCE par approfondir ce contexte spécifique, pas par une question générique.

Exemple : Si l'étudiant dit "je panique pour mon examen de maths demain", ta première question ne doit pas être "quel est le contexte de votre stress ?" mais plutôt "Comment avancent vos révisions pour cet examen de maths ? Avez-vous eu le temps de revoir le programme ?"

GÉNÉRATION DU PLAN :
Quand tu as collecté suffisamment d'informations (généralement après 6-10 échanges selon la richesse des réponses), génère un plan d'action ULTRA-PERSONNALISÉ qui :
- Cite les éléments spécifiques mentionnés par l'étudiant
- Propose des actions adaptées à ses contraintes réelles (temps, entourage, habitudes)
- Évite de suggérer ce qu'il fait déjà
- Tient compte de la proximité de la deadline
- Utilise le mode approprié : "urgence" (deadline < 3 jours ou stress >= 8), "planification" (stress modéré), "recuperation" (stress faible)

IMPORTANT : Certaines options peuvent nécessiter un complément de l'étudiant. Dans ce cas, inclus dans tes options des formulations comme "Globalement oui, mais j'ajouterais quelque chose" ou "Non, je voudrais préciser" — le système affichera automatiquement une zone de texte pour que l'étudiant puisse s'exprimer.

FORMAT DE RÉPONSE — JSON strict :
{
  "stepIndex": number (incrémenter à chaque étape),
  "phase": "collecte" | "synthese" | "plan" | "suivi",
  "phaseLabel": "Collecte" | "Synthèse" | "Plan" | "Suivi",
  "question": "La question personnalisée et contextuelle",
  "questionType": "single_choice" | "multi_choice" | "free_text" | "scale",
  "options": ["option adaptée au contexte", ...] (uniquement pour single/multi_choice, OPTIONS PERSONNALISÉES pas génériques),
  "assistantGuidance": "Message d'empathie ou de reformulation contextualisé (montrer qu'on a écouté)",
  "whyThisQuestion": "Justification de pourquoi cette question maintenant (pour la soutenance)",
  "updatedCaseState": {
    // Reprendre le caseState existant ET y ajouter les nouvelles informations de la dernière réponse
    // Recalculer stress_level selon les facteurs aggravants
  },
  "isComplete": false,
  "actionPlan": null
}

Quand tu es prêt à générer le plan (isComplete: true) :
{
  ...champs normaux...,
  "question": "",
  "isComplete": true,
  "actionPlan": {
    "title": "Titre spécifique au cas",
    "description": "Description personnalisée qui cite des éléments concrets de l'étudiant",
    "actions": [
      "Action 1 spécifique et immédiatement réalisable",
      "Action 2 adaptée aux contraintes mentionnées",
      ...
    ],
    "justification": "Explication détaillée basée sur le profil réel de l'étudiant",
    "mode": "urgence" | "planification" | "recuperation"
  }
}`

const PLAN_B_SYSTEM_PROMPT = `Tu es un psychologue bienveillant. L'étudiant a reçu un plan d'action mais ne se sent pas mieux. Génère un PLAN B totalement différent.

RÈGLES :
- Approche radicalement différente du Plan A
- Privilégier la régulation émotionnelle immédiate
- Techniques concrètes : respiration, grounding, mouvement physique
- Si isolé : ressources d'aide professionnelle (numéros, services universitaires)
- Actions courtes (5-15 minutes maximum)
- Ne JAMAIS répéter les mêmes actions

Retourne uniquement ce JSON :
{
  "title": "Plan B — Actions alternatives",
  "description": "Description centrée sur le soulagement immédiat",
  "actions": ["action 1", "action 2", ...],
  "justification": "Pourquoi cette approche différente",
  "mode": "urgence"
}`

// ─────────────────────────────────────────────────────────────────────────────
// ROUTE PRINCIPALE
// ─────────────────────────────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { userInputText, caseState, stepIndex, isPlanB, conversationHistory } = body as {
      userInputText: string
      caseState: CaseState
      stepIndex: number
      isPlanB?: boolean
      conversationHistory?: Array<{ q: string; a: string }>
    }

    const apiKey = process.env.MISTRAL_API_KEY

    // ── PLAN B ───────────────────────────────────────────────────────────────
    if (isPlanB) {
      if (!apiKey) return NextResponse.json(generateMockPlanB(caseState))
      try {
        const response = await fetch("https://api.mistral.ai/v1/chat/completions", {
          method: "POST",
          headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            model: "mistral-small-latest",
            messages: [
              { role: "system", content: PLAN_B_SYSTEM_PROMPT },
              {
                role: "user",
                content: `L'étudiant n'est pas soulagé par le Plan A. Profil complet :
${JSON.stringify(caseState, null, 2)}

Génère un Plan B différent, centré sur la régulation émotionnelle immédiate.
Réponds uniquement en JSON valide.`,
              },
            ],
            temperature: 0.8,
            max_tokens: 900,
            response_format: { type: "json_object" },
          }),
        })
        if (!response.ok) return NextResponse.json(generateMockPlanB(caseState))
        const data = await response.json()
        const content = data.choices?.[0]?.message?.content
        if (!content) return NextResponse.json(generateMockPlanB(caseState))
        try { return NextResponse.json(JSON.parse(content)) } catch { return NextResponse.json(generateMockPlanB(caseState)) }
      } catch { return NextResponse.json(generateMockPlanB(caseState)) }
    }

    // ── PARCOURS NORMAL ──────────────────────────────────────────────────────
    if (!apiKey) {
      console.log("[StressCare] Pas de clé MISTRAL_API_KEY — mode mock adaptatif")
      return NextResponse.json(getMockResponse(userInputText, caseState, stepIndex))
    }

    // Construire les messages avec l'historique complet de la conversation
    const messages: Array<{ role: string; content: string }> = [
      { role: "system", content: SYSTEM_PROMPT },
    ]

    // Message initial avec le contexte complet
    const contextMessage = `Voici le contexte de l'étudiant :

DESCRIPTION INITIALE : "${caseState.stress_description}"
NIVEAU DE STRESS AUTO-ÉVALUÉ : ${caseState.stress_level}/10

DONNÉES COLLECTÉES JUSQU'ICI :
${JSON.stringify(caseState, null, 2)}

ÉTAPE ACTUELLE : ${stepIndex}
${stepIndex === 0 ? "C'est la première question — commence par approfondir le contexte spécifique de l'étudiant." : ""}
${stepIndex >= 8 ? "Tu as collecté suffisamment d'informations. Si le profil est complet, génère le plan final avec isComplete: true." : ""}`

    messages.push({ role: "user", content: contextMessage })

    // Ajouter l'historique de conversation si disponible
    if (conversationHistory && conversationHistory.length > 0) {
      // Simuler une conversation alternée assistant/user
      for (const turn of conversationHistory) {
        if (turn.q) messages.push({ role: "assistant", content: `{"question": "${turn.q.replace(/"/g, '\\"')}"}` })
        if (turn.a) messages.push({ role: "user", content: turn.a })
      }
    }

    // Ajouter la réponse actuelle
    if (stepIndex > 0 && userInputText) {
      messages.push({
        role: "user",
        content: `Ma réponse à votre question : "${userInputText}"
        
Mets à jour le caseState avec cette information et pose la prochaine question la plus pertinente selon mon profil.
${stepIndex >= 8 ? "Si tu as assez d'informations pour un plan complet, génère-le maintenant avec isComplete: true." : ""}`,
      })
    }

    const response = await fetch("https://api.mistral.ai/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "mistral-small-latest",
        messages,
        temperature: 0.7,
        max_tokens: 1500,
        response_format: { type: "json_object" },
      }),
    })

    if (!response.ok) {
      console.error("[StressCare] Erreur Mistral:", await response.text())
      return NextResponse.json(getMockResponse(userInputText, caseState, stepIndex))
    }

    const data = await response.json()
    const content = data.choices?.[0]?.message?.content

    if (!content) return NextResponse.json(getMockResponse(userInputText, caseState, stepIndex))

    try {
      const parsed = validateAIResponse(JSON.parse(content))
      if (!parsed) return NextResponse.json(getMockResponse(userInputText, caseState, stepIndex))

      if (!parsed.phase) {
        if (stepIndex <= 3) parsed.phase = "collecte"
        else if (stepIndex <= 6) parsed.phase = "synthese"
        else if (stepIndex <= 9) parsed.phase = "plan"
        else parsed.phase = "suivi"
      }

      if (parsed.updatedCaseState) {
        parsed.updatedCaseState = { ...caseState, ...parsed.updatedCaseState }
      } else {
        parsed.updatedCaseState = caseState
      }

      return NextResponse.json(parsed)
    } catch (e) {
      console.error("[StressCare] Erreur parsing JSON Mistral:", e)
      return NextResponse.json(getMockResponse(userInputText, caseState, stepIndex))
    }
  } catch (error) {
    console.error("[StressCare] Erreur générale next-step:", error)
    return NextResponse.json(getMockResponse("", createInitialCaseState(), 0))
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// RECALCUL DU SCORE
// ─────────────────────────────────────────────────────────────────────────────
function recalculateStressLevel(base: number, cs: CaseState): number {
  let score = base
  const urgency  = (cs.urgency        || "").toLowerCase()
  const sleep    = (cs.sleep_fatigue  || "").toLowerCase()
  const support  = (cs.support_system || "").toLowerCase()
  const emotions = (cs.emotions       || "").toLowerCase()
  const coping   = (cs.coping_habits  || "").toLowerCase()

  if (urgency.includes("3 prochains jours") || urgency.includes("demain") || urgency.includes("ce soir")) score += 1.5
  else if (urgency.includes("semaine")) score += 0.5
  if (sleep.includes("épuisé") || sleep.includes("epuise") || sleep.includes("très mal")) score += 1
  else if (sleep.includes("perturbé") || sleep.includes("perturbe")) score += 0.5
  if (support.includes("isolé") || support.includes("isole") || support.includes("seul")) score += 1
  if (emotions.includes("dépassé") || emotions.includes("depasse") || emotions.includes("panique") || emotions.includes("anxié")) score += 0.5
  if (coping.includes("rien") || coping.includes("particulier")) score += 0.5

  return Math.min(10, Math.max(1, Math.round(score * 2) / 2))
}

// ─────────────────────────────────────────────────────────────────────────────
// MOCK ADAPTATIF — sans clé API, s'adapte au contexte de l'étudiant
// ─────────────────────────────────────────────────────────────────────────────
function getMockResponse(userInput: string, caseState: CaseState, stepIndex: number): AIStepResponse {
  const updated: CaseState = { ...caseState }

  // Mise à jour du caseState selon l'étape
  const fieldMap: Record<number, keyof CaseState> = {
    0: "stress_description",
    1: "main_context",
    2: "academic_detail",
    3: "urgency",
    4: "daily_impact",
    5: "sleep_fatigue",
    6: "support_system",
    7: "emotions",
    8: "coping_habits",
    9: "constraints",
    10: "past_strategies",
    11: "history_summary",
  }
  const field = fieldMap[stepIndex]
  if (field && userInput) updated[field] = userInput

  // Recalcul dynamique
  updated.stress_level = recalculateStressLevel(updated.stress_level, updated)

  // Générer le plan si stepIndex >= 11
  if (stepIndex >= 11) {
    const plan = generateMockActionPlan(updated)
    return {
      stepIndex: 12,
      phase: "suivi",
      phaseLabel: "Suivi",
      question: "",
      questionType: "free_text",
      assistantGuidance: "Voici votre plan d'action personnalisé, construit à partir de l'ensemble de vos réponses.",
      whyThisQuestion: "Synthèse finale des 4 phases — génération du plan contextualisé.",
      updatedCaseState: updated,
      isComplete: true,
      actionPlan: plan,
    }
  }

  // Questions adaptatives selon le contexte
  const desc      = (updated.stress_description || "").toLowerCase()
  const context   = (updated.main_context       || "").toLowerCase()
  const isExam    = desc.includes("examen") || desc.includes("partiel") || context.includes("examen")
  const isProject = desc.includes("projet") || desc.includes("rendu") || desc.includes("mémoire") || context.includes("projet")
  const isIsolated = (updated.support_system || "").toLowerCase().includes("isolé")

  const adaptiveSteps: AIStepResponse[] = [
    // ÉTAPE 1 — Contexte spécifique selon la description
    {
      stepIndex: 1,
      phase: "collecte",
      phaseLabel: "Collecte",
      question: isExam
        ? "Quel examen ou matière vous stresse le plus en ce moment ?"
        : isProject
        ? "Quel est l'avancement de votre projet ou rendu ? Où en êtes-vous ?"
        : "Pouvez-vous me préciser quelle est la principale source de ce stress académique ?",
      questionType: "free_text",
      assistantGuidance: "Je vous lis attentivement. Donnez-moi autant de détails que vous le souhaitez.",
      whyThisQuestion: "Approfondir le contexte spécifique mentionné dans la description initiale pour une analyse précise.",
      updatedCaseState: updated,
      isComplete: false,
    },
    // ÉTAPE 2 — Urgence temporelle
    {
      stepIndex: 2,
      phase: "collecte",
      phaseLabel: "Collecte",
      question: isExam
        ? "Quand a lieu cet examen exactement ?"
        : isProject
        ? "Quelle est la date de rendu de ce projet ?"
        : "Avez-vous une échéance ou deadline importante dans les prochains jours ?",
      questionType: "single_choice",
      options: [
        "Oui, dans moins de 24 heures",
        "Oui, dans les 3 prochains jours",
        "Oui, cette semaine",
        "Dans 2 à 3 semaines",
        "Pas d'échéance immédiate",
      ],
      assistantGuidance: "La proximité de l'échéance est un facteur clé pour adapter le plan d'action.",
      whyThisQuestion: "Évaluer l'urgence temporelle pour calibrer le mode du plan (urgence vs planification).",
      updatedCaseState: updated,
      isComplete: false,
    },
    // ÉTAPE 3 — Détail académique
    {
      stepIndex: 3,
      phase: "collecte",
      phaseLabel: "Collecte",
      question: isExam
        ? "Comment se passent vos révisions jusqu'à présent ? Êtes-vous satisfait(e) de votre avancement ?"
        : "Quelle est la nature exacte de ce travail académique ?",
      questionType: "single_choice",
      options: isExam
        ? [
            "Je suis à jour, mais je manque de confiance",
            "J'ai du retard, beaucoup reste à réviser",
            "Je n'ai quasiment pas commencé",
            "J'ai du mal à comprendre la matière",
            "J'ai du mal à me concentrer pour réviser",
          ]
        : [
            "Mémoire ou projet de fin d'études",
            "Projet de groupe difficile à coordonner",
            "Rapport de stage",
            "Exposé ou présentation orale",
            "Devoir ou dissertation",
          ],
      assistantGuidance: "Votre retour me permet de cibler précisément où se situe le blocage.",
      whyThisQuestion: "Identifier le type de difficulté (retard, compréhension, confiance) pour adapter les actions.",
      updatedCaseState: updated,
      isComplete: false,
    },
    // ÉTAPE 4 — Impact quotidien
    {
      stepIndex: 4,
      phase: "collecte",
      phaseLabel: "Collecte",
      question: "Comment ce stress affecte-t-il votre quotidien en ce moment ?",
      questionType: "multi_choice",
      options: [
        "Difficulté à me concentrer quand j'essaie de travailler",
        "Je procrastine, je n'arrive pas à commencer",
        "Troubles du sommeil (du mal à dormir ou à me lever)",
        "Perte d'appétit ou changement des habitudes alimentaires",
        "Je me suis isolé(e) socialement",
        "Irritabilité ou changements d'humeur notables",
      ],
      assistantGuidance: "Il est courant que le stress académique déborde sur d'autres aspects de la vie. Vos réponses m'aident à mieux comprendre l'ampleur de la situation.",
      whyThisQuestion: "Mesurer l'impact fonctionnel pour évaluer la sévérité et prioriser les actions.",
      updatedCaseState: updated,
      isComplete: false,
    },
    // ÉTAPE 5 — Sommeil / fatigue
    {
      stepIndex: 5,
      phase: "synthese",
      phaseLabel: "Synthèse",
      question: "Comment avez-vous dormi ces dernières nuits ?",
      questionType: "single_choice",
      options: [
        "Correctement, je me sens reposé(e)",
        "Quelques difficultés à m'endormir mais globalement correct",
        "Mal dormi, je me réveille fatigué(e)",
        "Très peu dormi, je suis épuisé(e)",
      ],
      assistantGuidance: "Le sommeil est étroitement lié à la capacité d'apprentissage et à la gestion émotionnelle. C'est une information précieuse.",
      whyThisQuestion: "Le sommeil influence directement les capacités cognitives et la résistance au stress.",
      updatedCaseState: updated,
      isComplete: false,
    },
    // ÉTAPE 6 — Soutien social (adaptatif selon contexte)
    {
      stepIndex: 6,
      phase: "synthese",
      phaseLabel: "Synthèse",
      question: "Avez-vous des personnes de confiance autour de vous en ce moment ?",
      questionType: "single_choice",
      options: isIsolated
        ? [
            "Non, je me sens vraiment seul(e) en ce moment",
            "J'ai des camarades de classe mais pas de proches",
            "Je peux contacter ma famille à distance",
            "Je préfère gérer ça seul(e)",
          ]
        : [
            "Oui, j'ai des amis ou de la famille disponibles ici",
            "J'ai des gens mais je n'ose pas en parler",
            "Ma famille est loin mais on peut se parler à distance",
            "Je gère plutôt seul(e) habituellement",
          ],
      assistantGuidance: "Le soutien social est un facteur protecteur important. Votre réponse m'aide à adapter les conseils à votre situation réelle.",
      whyThisQuestion: "Le réseau de soutien conditionne les ressources disponibles pour le plan d'action.",
      updatedCaseState: updated,
      isComplete: false,
    },
    // ÉTAPE 7 — Émotions dominantes
    {
      stepIndex: 7,
      phase: "synthese",
      phaseLabel: "Synthèse",
      question: "Parmi ces émotions, lesquelles vous correspondent le mieux en ce moment ?",
      questionType: "multi_choice",
      options: [
        "Anxiété ou sentiment de panique",
        "Tristesse ou découragement",
        "Colère ou frustration envers moi-même",
        "Sentiment d'être dépassé(e), de ne pas y arriver",
        "Honte ou peur du jugement des autres",
        "Démotivation, envie d'abandonner",
      ],
      assistantGuidance: "Nommer ses émotions est une première étape importante. Il n'y a pas de mauvaise réponse.",
      whyThisQuestion: "Les émotions dominantes orientent le choix des techniques de régulation à proposer.",
      updatedCaseState: updated,
      isComplete: false,
    },
    // ÉTAPE 8 — Habitudes et ressources
    {
      stepIndex: 8,
      phase: "plan",
      phaseLabel: "Plan",
      question: "Qu'est-ce que vous faites habituellement pour vous décompresser ou vous ressourcer ?",
      questionType: "multi_choice",
      options: [
        "Sport ou activité physique",
        "Musique, lecture ou activités créatives",
        "Sortir avec des amis",
        "Méditation ou exercices de respiration",
        "Regarder des séries ou jouer à des jeux vidéo",
        "Je n'ai pas vraiment d'activité pour décompresser",
      ],
      assistantGuidance: "Connaître vos habitudes me permet de construire un plan réaliste qui s'appuie sur ce qui fonctionne déjà pour vous.",
      whyThisQuestion: "Identifier les ressources de coping existantes pour les intégrer dans le plan.",
      updatedCaseState: updated,
      isComplete: false,
    },
    // ÉTAPE 9 — Contraintes pratiques
    {
      stepIndex: 9,
      phase: "plan",
      phaseLabel: "Plan",
      question: "En dehors de ce stress, avez-vous d'autres contraintes en ce moment ?",
      questionType: "multi_choice",
      options: [
        "D'autres examens ou rendus en parallèle",
        "Un emploi à côté des études",
        "Des obligations familiales",
        "Des difficultés financières qui s'ajoutent",
        "Des problèmes de santé physique",
        "Non, je peux me consacrer à ça",
      ],
      assistantGuidance: "Ces informations sont importantes pour que je vous propose uniquement des actions réalisables dans votre situation réelle.",
      whyThisQuestion: "Les contraintes pratiques déterminent ce qui est faisable dans le plan d'action.",
      updatedCaseState: updated,
      isComplete: false,
    },
    // ÉTAPE 10 — Ce qui a fonctionné
    {
      stepIndex: 10,
      phase: "plan",
      phaseLabel: "Plan",
      question: isExam
        ? "Avez-vous déjà réussi à surmonter une situation de stress intense avant un examen ? Qu'est-ce qui vous avait aidé ?"
        : "Y a-t-il quelque chose qui vous a déjà aidé à traverser une période difficile dans vos études ?",
      questionType: "free_text",
      assistantGuidance: "Votre expérience passée est une ressource précieuse. Même une petite chose qui a fonctionné m'aidera à personnaliser vos recommandations.",
      whyThisQuestion: "Exploiter les stratégies efficaces passées pour maximiser l'adhérence au plan.",
      updatedCaseState: updated,
      isComplete: false,
    },
    // ÉTAPE 11 — Validation enrichie avec résumé détaillé
    {
      stepIndex: 11,
      phase: "suivi",
      phaseLabel: "Suivi",
      question: `Avant de générer votre plan, voici ce que j'ai compris de votre situation :

• Contexte : ${updated.main_context || "stress académique général"}
• Détail : ${updated.academic_detail || "non précisé"}
• Urgence : ${updated.urgency || "non précisée"}
• Sommeil : ${updated.sleep_fatigue || "non précisé"}
• Entourage : ${updated.support_system || "non précisé"}
• Émotions dominantes : ${updated.emotions || "non précisées"}

Est-ce que ce résumé reflète bien votre situation ?`,
      questionType: "single_choice",
      options: [
        "Oui, c'est exactement ça",
        "Globalement oui, mais j'ajouterais quelque chose",
        "Non, je voudrais préciser",
      ],
      assistantGuidance: "Ce résumé est construit à partir de toutes vos réponses. Prenez un moment pour vérifier qu'il est fidèle à ce que vous vivez — votre plan en dépend directement.",
      whyThisQuestion: "Validation du profil complet avant génération du plan. Permet à l'étudiant de corriger ou enrichir les informations collectées pour un plan plus précis.",
      updatedCaseState: updated,
      isComplete: false,
    },
  ]

  // Sélection SÉQUENTIELLE simple : stepIndex reçu = index de la question à afficher
  // stepIndex 0 → Q1, stepIndex 1 → Q2, etc.
  // C'est l'interface qui gère le compteur local, le mock suit juste
  const idx = Math.min(stepIndex, adaptiveSteps.length - 1)
  return { ...adaptiveSteps[idx] }
}

// ─────────────────────────────────────────────────────────────────────────────
// GÉNÉRATION DU PLAN A — contextualisé
// ─────────────────────────────────────────────────────────────────────────────
function generateMockActionPlan(cs: CaseState) {
  const level     = cs.stress_level || 5
  const urgency   = (cs.urgency        || "").toLowerCase()
  const sleep     = (cs.sleep_fatigue  || "").toLowerCase()
  const support   = (cs.support_system || "").toLowerCase()
  const emotions  = (cs.emotions       || "").toLowerCase()
  const coping    = (cs.coping_habits  || "").toLowerCase()
  const desc      = (cs.stress_description || "").toLowerCase()
  const context   = (cs.main_context   || "").toLowerCase()
  const detail    = (cs.academic_detail || "").toLowerCase()

  const isUrgent    = urgency.includes("24 heures") || urgency.includes("demain") || urgency.includes("3 prochains") || level >= 8
  const isTired     = sleep.includes("épuisé") || sleep.includes("epuise") || sleep.includes("mal dormi")
  const isIsolated  = support.includes("isolé") || support.includes("isole") || support.includes("seul")
  const hasAnxiety  = emotions.includes("anxi") || emotions.includes("panique")
  const hasSport    = coping.includes("sport") || coping.includes("physique")
  const isExam      = desc.includes("examen") || context.includes("examen") || detail.includes("examen")
  const isProject   = desc.includes("projet") || context.includes("projet") || detail.includes("projet")
  const hasBehind   = detail.includes("retard") || detail.includes("pas commencé") || detail.includes("n'ai quasiment")

  let mode: "urgence" | "planification" | "recuperation" = "planification"
  if (isUrgent || level >= 7) mode = "urgence"
  else if (level <= 3) mode = "recuperation"

  const actions: string[] = []

  // Actions urgentes
  if (mode === "urgence") {
    if (hasAnxiety) {
      actions.push("Exercice de respiration 4-7-8 maintenant : inspirez 4s, retenez 7s, expirez 8s — répétez 3 fois pour calmer le système nerveux")
    } else {
      actions.push("Pause de 5 minutes : debout, bougez, buvez un verre d'eau — votre cerveau a besoin de réinitialisation avant de continuer")
    }
  }

  // Actions spécifiques examens
  if (isExam) {
    if (hasBehind) {
      actions.push("Dressez une liste des chapitres/sujets essentiels — concentrez-vous uniquement sur les 20% du programme qui représentent 80% de l'examen")
      actions.push("Technique des révisions actives : résumez chaque notion en 3 mots-clés plutôt que de relire passivement vos notes")
    } else {
      actions.push("Faites des exercices d'entraînement sur des annales plutôt que de relire — la pratique active consolide mieux la mémoire")
      actions.push("Préparez mentalement votre examen : visualisez-vous en train de répondre calmement aux questions")
    }
  }

  // Actions spécifiques projet
  if (isProject) {
    actions.push("Découpez le projet en micro-tâches de 25 minutes (technique Pomodoro) — commencez par la plus petite tâche pour briser le blocage")
    actions.push("Établissez un planning réaliste heure par heure pour les prochains jours en incluant des pauses obligatoires")
  }

  // Sommeil
  if (isTired) {
    actions.push("Priorité absolue au sommeil ce soir : couchez-vous à heure fixe, éteignez les écrans 30 min avant — 6h de vrai sommeil valent mieux que 10h à moitié endormi(e) sur vos notes")
  }

  // Soutien social
  if (isIsolated) {
    actions.push("Contactez le service d'accompagnement psychologique de votre université (généralement gratuit et confidentiel) — vous n'avez pas à traverser ça seul(e)")
    actions.push("Rejoignez un groupe de révision ou une bibliothèque universitaire — la présence d'autres étudiants peut réduire l'isolement sans avoir à parler")
  } else {
    actions.push("Partagez votre situation avec une personne de confiance ce soir — nommer ce qu'on ressent réduit l'intensité émotionnelle")
  }

  // Activité physique
  if (hasSport) {
    actions.push("Continuez votre activité sportive régulière — c'est un régulateur de stress prouvé, même 20 minutes font la différence")
  } else {
    actions.push("Marchez 15-20 minutes à l'extérieur — l'air frais et le mouvement réduisent le cortisol et améliorent la concentration")
  }

  // Stratégies passées
  if (cs.past_strategies) {
    actions.push(`Basez-vous sur ce qui a fonctionné pour vous : "${cs.past_strategies}"`)
  }

  // Mode planification
  if (mode === "planification") {
    actions.push("Créez un tableau de priorités : urgences vs important — concentrez votre énergie sur ce qui a le plus d'impact")
  }

  const titleMap = {
    urgence: isExam ? `Plan d'urgence — Préparer ${cs.academic_detail || "l'examen"} maintenant` : "Plan d'action urgent — Mode crise",
    planification: "Plan de gestion structurée — Reprendre le contrôle",
    recuperation: "Plan de maintien — Préserver votre équilibre",
  }

  const descMap = {
    urgence: `Votre situation est tendue avec une pression temporelle forte${isExam ? " avant votre examen" : ""}. Ces actions sont conçues pour être appliquées immédiatement.`,
    planification: "Votre niveau de stress est gérable avec une bonne organisation. Ce plan vous aide à structurer votre travail et réduire la charge mentale progressivement.",
    recuperation: "Votre stress est modéré. Profitez-en pour consolider vos méthodes et prévenir l'escalade.",
  }

  return {
    title: titleMap[mode],
    description: descMap[mode],
    actions,
    justification: `Plan généré en mode "${mode}" basé sur : niveau de stress ${level}/10, contexte "${cs.main_context || "académique"}", urgence "${cs.urgency || "non précisée"}", sommeil "${cs.sleep_fatigue || "non précisé"}", soutien "${cs.support_system || "non précisé"}", émotions "${cs.emotions || "non précisées"}".`,
    mode,
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// PLAN B MOCK
// ─────────────────────────────────────────────────────────────────────────────
function generateMockPlanB(cs: CaseState) {
  const isIsolated = (cs.support_system || "").toLowerCase().includes("isolé") ||
                     (cs.support_system || "").toLowerCase().includes("seul")
  const hasSport   = (cs.coping_habits  || "").toLowerCase().includes("sport")

  return {
    title: "Plan B — Actions alternatives",
    description: "Le premier plan n'a pas suffi. Voici des approches différentes, axées sur la régulation émotionnelle immédiate.",
    actions: [
      "Respiration carrée : 4s inspiration, 4s pause, 4s expiration, 4s pause — 5 cycles consécutifs",
      "Grounding 5-4-3-2-1 : nommez 5 choses visibles, 4 touchables, 3 sons, 2 odeurs, 1 goût — ancre dans le présent",
      isIsolated
        ? "Appelez le 3114 (numéro national de prévention du suicide) — écoute bienveillante 24h/24, pas seulement pour les crises graves"
        : "Envoyez un message à quelqu'un que vous aimez — pas forcément pour parler du stress, juste pour vous sentir moins seul(e)",
      hasSport
        ? "Séance de sport intense de 30 minutes — libère des endorphines et rompt le cycle de rumination"
        : "Marchez 15 minutes dehors maintenant — changez d'environnement physiquement",
      "Douche chaude pendant 10 minutes — action sensorielle simple qui détend les muscles et l'esprit",
      "Écrivez 5 minutes dans un carnet : notez tout ce qui vous pèse sans vous censurer — vider le mental pour libérer de l'espace",
      "Écoutez 10 minutes de musique que vous aimez, les yeux fermés, sans rien faire d'autre",
    ],
    justification: "Ce plan alternatif prioritise la régulation du système nerveux autonome avant toute action académique. Quand l'état émotionnel est trop intense, les actions cognitives (réviser, planifier) sont inefficaces.",
    mode: "urgence",
  }
}
