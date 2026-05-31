import { NextRequest, NextResponse } from "next/server"

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData()
    const audioFile = formData.get("audio") as File | null

    if (!audioFile) {
      return NextResponse.json({ error: "Aucun fichier audio fourni." }, { status: 400 })
    }

    const apiKey = process.env.OPENAI_API_KEY

    // If no API key, use mock transcription
    if (!apiKey) {
      console.log("[v0] No OPENAI_API_KEY set, using mock transcription")
      // Simulate a small delay
      await new Promise((r) => setTimeout(r, 800))
      return NextResponse.json({
        text: "Je me sens stressé(e) par mes examens et la charge de travail est importante. J'ai du mal à dormir et à me concentrer sur mes révisions.",
        language: "fr",
        mock: true,
      })
    }

    // Use OpenAI Whisper API
    const whisperFormData = new FormData()
    whisperFormData.append("file", audioFile, "recording.webm")
    whisperFormData.append("model", "whisper-1")
    whisperFormData.append("language", "fr")
    whisperFormData.append("response_format", "json")

    const response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: whisperFormData,
    })

    if (!response.ok) {
      const errorData = await response.text()
      console.error("[v0] Whisper API error:", errorData)
      return NextResponse.json(
        { error: "Erreur de transcription. Veuillez reessayer ou saisir votre texte manuellement." },
        { status: 500 }
      )
    }

    const data = await response.json()
    return NextResponse.json({
      text: data.text,
      language: "fr",
      mock: false,
    })
  } catch (error) {
    console.error("[v0] Transcription error:", error)
    return NextResponse.json(
      { error: "Erreur interne. Veuillez saisir votre texte manuellement." },
      { status: 500 }
    )
  }
}
