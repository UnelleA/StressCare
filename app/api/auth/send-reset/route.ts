import { NextRequest, NextResponse } from "next/server"

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"
const RESEND_API_KEY = process.env.RESEND_API_KEY
const FROM_EMAIL = process.env.FROM_EMAIL || "StressCare <onboarding@resend.dev>"

export async function POST(req: NextRequest) {
  const { email, firstName, token } = await req.json()
  const resetUrl = `${BASE_URL}/reset-password?token=${token}`

  if (!RESEND_API_KEY || RESEND_API_KEY.trim() === "") {
    console.log(`\n[StressCare] ══ RÉINITIALISATION MDP (mode développement) ══`)
    console.log(`Destinataire : ${email}`)
    console.log(`Lien : ${resetUrl}\n`)
    return NextResponse.json({ success: true, devMode: true, resetUrl })
  }

  try {
    const html = `<!DOCTYPE html>
<html lang="fr"><head><meta charset="UTF-8"/></head>
<body style="font-family:'Segoe UI',sans-serif;background:#f8fafc;margin:0;padding:40px 20px;">
  <div style="max-width:520px;margin:0 auto;background:#fff;border-radius:12px;box-shadow:0 4px 20px rgba(0,0,0,.08);">
    <div style="background:linear-gradient(135deg,#0f766e,#10b981);padding:32px 40px;text-align:center;border-radius:12px 12px 0 0;">
      <h1 style="color:#fff;margin:0;font-size:24px;">💚 StressCare</h1>
    </div>
    <div style="padding:40px;">
      <h2 style="color:#1e293b;font-size:20px;margin:0 0 12px;">Réinitialisation de votre mot de passe</h2>
      <p style="color:#64748b;line-height:1.7;margin:0 0 24px;">
        Bonjour ${firstName},<br/>Cliquez ci-dessous pour définir un nouveau mot de passe.
      </p>
      <div style="text-align:center;margin:32px 0;">
        <a href="${resetUrl}" style="display:inline-block;background:#dc2626;color:#fff;text-decoration:none;padding:14px 36px;border-radius:8px;font-weight:600;font-size:15px;">
          🔑 Réinitialiser mon mot de passe
        </a>
      </div>
      <p style="color:#94a3b8;font-size:13px;">Ce lien est valable 1 heure.</p>
      <hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0;"/>
      <p style="color:#94a3b8;font-size:12px;text-align:center;">StressCare · Université de Caen Normandie · Master 1 IA &amp; Santé</p>
    </div>
  </div>
</body></html>`

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: FROM_EMAIL, to: email, subject: "🔑 Réinitialisation de votre mot de passe — StressCare", html }),
    })

    if (!res.ok) {
      console.warn("[StressCare] Resend error, fallback dev. Lien reset :", resetUrl)
      return NextResponse.json({ success: true, devMode: true, resetUrl })
    }
    return NextResponse.json({ success: true, devMode: false })

  } catch {
    console.warn("[StressCare] Réseau bloqué, fallback dev. Lien reset :", resetUrl)
    return NextResponse.json({ success: true, devMode: true, resetUrl })
  }
}
