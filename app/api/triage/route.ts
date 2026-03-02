import { NextRequest, NextResponse } from "next/server"

export interface TriageResult {
  status: "ACADEMIC_OK" | "NON_ACADEMIC" | "UNCLEAR"
  reason: string
  suggestedRephrase: string | null
  academicContextHint: string[] | null
}

const TRIAGE_SYSTEM_PROMPT = `Tu es un classificateur de demandes pour une application de gestion du stress etudiant.

Ta SEULE tache est de determiner si la description fournie par l'etudiant est liee a un contexte ACADEMIQUE ou non.

CONTEXTE ACADEMIQUE (ACADEMIC_OK) - accepter si la demande mentionne :
- Examens, partiels, evaluations, revisions
- Projets, rendus, memoires, rapports de stage
- Cours, TD, TP, travaux de groupe
- Stage, alternance, recherche de stage
- Charge de travail universitaire, planning de cours
- Pression scolaire, notes, resultats
- Organisation des etudes, gestion du temps scolaire
- Relations avec professeurs ou camarades de classe
- Difficile de se concentrer pour les etudes
- Inquietude pour l'avenir professionnel lie aux etudes

HORS CONTEXTE ACADEMIQUE (NON_ACADEMIC) - refuser si la demande concerne UNIQUEMENT :
- Problemes de couple sans lien avec les etudes
- Conflits familiaux purement personnels
- Problemes financiers non lies aux etudes (ex: achats personnels)
- Sante physique sans impact sur les etudes
- Loisirs ou vie sociale sans lien academique

FLOU (UNCLEAR) - demander precision si :
- Le texte est trop court (moins de 10 mots)
- Le texte ne permet pas de determiner le lien avec les etudes
- Le texte est ambigu entre personnel et academique

Tu dois TOUJOURS repondre en JSON avec EXACTEMENT cette structure :
{
  "status": "ACADEMIC_OK" | "NON_ACADEMIC" | "UNCLEAR",
  "reason": "Explication courte de ta decision en francais",
  "suggestedRephrase": "Si NON_ACADEMIC ou UNCLEAR, une phrase d'aide pour reformuler. Sinon null.",
  "academicContextHint": ["liste", "de", "mots-cles"] si ACADEMIC_OK pour aider l'analyse suivante, sinon null
}

Sois tolerant : si la demande mentionne meme vaguement un lien avec les etudes (ex: "stress" sans precision mais contexte etudiant), considere UNCLEAR et demande une precision plutot que de refuser directement.`

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { text } = body as { text: string }

    if (!text || text.trim().length < 5) {
      return NextResponse.json({
        status: "UNCLEAR",
        reason: "Le texte est trop court pour etre analyse.",
        suggestedRephrase: "Pouvez-vous decrire votre situation en quelques phrases ? Par exemple : qu'est-ce qui vous stresse en ce moment dans vos etudes ?",
        academicContextHint: null,
      } as TriageResult)
    }

    const apiKey = process.env.MISTRAL_API_KEY

    // If no Mistral key, use rule-based triage
    if (!apiKey) {
      console.log("[v0] No MISTRAL_API_KEY set, using rule-based triage")
      const result = ruleBasedTriage(text)
      return NextResponse.json(result)
    }

    // Use Mistral for AI-based triage
    const response = await fetch("https://api.mistral.ai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "mistral-small-latest",
        messages: [
          { role: "system", content: TRIAGE_SYSTEM_PROMPT },
          {
            role: "user",
            content: `Analyse cette description d'un etudiant et determine si elle est liee au contexte academique :

"${text}"

Reponds uniquement en JSON valide.`,
          },
        ],
        temperature: 0.3,
        max_tokens: 400,
        response_format: { type: "json_object" },
      }),
    })

    if (!response.ok) {
      console.error("[v0] Mistral triage API error:", await response.text())
      // Fallback to rule-based
      const result = ruleBasedTriage(text)
      return NextResponse.json(result)
    }

    const data = await response.json()
    const content = data.choices?.[0]?.message?.content

    if (!content) {
      const result = ruleBasedTriage(text)
      return NextResponse.json(result)
    }

    try {
      const parsed = JSON.parse(content) as TriageResult
      // Validate status
      if (!["ACADEMIC_OK", "NON_ACADEMIC", "UNCLEAR"].includes(parsed.status)) {
        parsed.status = "UNCLEAR"
      }
      return NextResponse.json(parsed)
    } catch {
      console.error("[v0] JSON parse error in triage")
      const result = ruleBasedTriage(text)
      return NextResponse.json(result)
    }
  } catch (error) {
    console.error("[v0] Triage error:", error)
    return NextResponse.json({
      status: "UNCLEAR",
      reason: "Erreur lors de l'analyse. Veuillez reessayer.",
      suggestedRephrase: "Pouvez-vous reformuler votre situation en precisant le lien avec vos etudes ?",
      academicContextHint: null,
    } as TriageResult)
  }
}

// Rule-based fallback when no API key is available
function ruleBasedTriage(text: string): TriageResult {
  const lowerText = text.toLowerCase()

  // Academic keywords - very broad to be inclusive
  const academicKeywords = [
    "examen", "partiel", "revisi", "cours", "td", "tp", "projet", "rendu", "memoire",
    "stage", "alternance", "rapport", "note", "evaluation", "prof", "universite", "fac",
    "master", "licence", "etude", "etudiant", "scolaire", "academique", "deadline",
    "travail", "groupe", "expose", "present", "soutenance", "these", "recherche",
    "cours magistr", "amphi", "semestre", "partiel", "rattrapage", "controle", "devoir",
    "dissertation", "dossier", "ia", "informatique", "math", "anglais", "emploi du temps",
    "planning", "organis", "concentr", "apprendre", "comprendre", "retard", "charge",
    "pression", "stress", "anxie", "epuise", "fatigue", "dormir", "sommeil",
  ]

  // Non-academic keywords (only if NO academic keyword is present)
  const nonAcademicOnlyKeywords = [
    "couple", "copain", "copine", "petit ami", "petite amie", "rupture", "separation",
    "parent", "famille", "frere", "soeur", "dispute", "conflit familial",
  ]

  const hasAcademicKeyword = academicKeywords.some((kw) => lowerText.includes(kw))
  const hasNonAcademicOnly = nonAcademicOnlyKeywords.some((kw) => lowerText.includes(kw))

  // If text is very short
  if (text.trim().split(/\s+/).length < 8) {
    return {
      status: "UNCLEAR",
      reason: "La description est trop courte pour determiner le contexte.",
      suggestedRephrase: "Pouvez-vous developper un peu plus ? Par exemple : est-ce lie a un examen, un projet, ou une autre situation academique ?",
      academicContextHint: null,
    }
  }

  // If has academic keywords
  if (hasAcademicKeyword) {
    const hints = academicKeywords.filter((kw) => lowerText.includes(kw))
    return {
      status: "ACADEMIC_OK",
      reason: "La demande mentionne un contexte lie aux etudes.",
      suggestedRephrase: null,
      academicContextHint: hints.slice(0, 5),
    }
  }

  // If only non-academic keywords and no academic
  if (hasNonAcademicOnly && !hasAcademicKeyword) {
    return {
      status: "NON_ACADEMIC",
      reason: "La demande semble concerner un sujet personnel sans lien apparent avec les etudes.",
      suggestedRephrase: "Ce parcours est dedie au stress lie aux etudes. Si votre situation impacte vos etudes (concentration, motivation, organisation), pouvez-vous preciser comment ?",
      academicContextHint: null,
    }
  }

  // Default: unclear, ask for precision
  return {
    status: "UNCLEAR",
    reason: "Le lien avec le contexte academique n'est pas clair.",
    suggestedRephrase: "Pouvez-vous preciser si votre stress est lie a un examen, un rendu, une surcharge de cours, ou une autre situation academique ?",
    academicContextHint: null,
  }
}
