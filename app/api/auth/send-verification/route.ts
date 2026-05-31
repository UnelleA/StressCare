import { NextRequest, NextResponse } from "next/server"

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"
const RESEND_API_KEY = process.env.RESEND_API_KEY
const FROM_EMAIL = process.env.FROM_EMAIL || "StressCare <onboarding@resend.dev>"

export async function POST(req: NextRequest) {
  const { email, firstName, token } = await req.json()
  const verifyUrl = `${BASE_URL}/verify-email?token=${token}`

  // Mode dev — pas de clé ou clé vide : retourner le lien directement
  if (!RESEND_API_KEY || RESEND_API_KEY.trim() === "") {
    console.log(`\n[StressCare] ══ EMAIL DE VÉRIFICATION (mode développement) ══`)
    console.log(`Destinataire : ${email}`)
    console.log(`Lien de vérification : ${verifyUrl}\n`)
    return NextResponse.json({ success: true, devMode: true, verifyUrl })
  }

  // Mode production — tentative d'envoi via Resend
  try {
    const html = `<!DOCTYPE html>
<html lang="fr"><head><meta charset="UTF-8"/></head>
<body style="font-family:'Segoe UI',sans-serif;background:#f8fafc;margin:0;padding:40px 20px;">
  <div style="max-width:520px;margin:0 auto;background:#fff;border-radius:12px;box-shadow:0 4px 20px rgba(0,0,0,.08);">
    <div style="background:linear-gradient(135deg,#0f766e,#10b981);padding:32px 40px;text-align:center;border-radius:12px 12px 0 0;">
      <h1 style="color:#fff;margin:0;font-size:24px;">💚 StressCare</h1>
    </div>
    <div style="padding:40px;">
      <h2 style="color:#1e293b;font-size:20px;margin:0 0 12px;">Bonjour ${firstName} 👋</h2>
      <p style="color:#64748b;line-height:1.7;margin:0 0 24px;">
        Merci de vous être inscrit(e) sur StressCare. Cliquez ci-dessous pour activer votre compte.
      </p>
      <div style="text-align:center;margin:32px 0;">
        <a href="${verifyUrl}" style="display:inline-block;background:linear-gradient(135deg,#0f766e,#10b981);color:#fff;text-decoration:none;padding:14px 36px;border-radius:8px;font-weight:600;font-size:15px;">
          ✅ Confirmer mon adresse email
        </a>
      </div>
      <p style="color:#94a3b8;font-size:13px;">Ce lien est valable 24 heures.</p>
      <hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0;"/>
      <p style="color:#94a3b8;font-size:12px;text-align:center;">StressCare · Université de Caen Normandie · Master 1 IA &amp; Santé</p>
    </div>
  </div>
</body></html>`

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: FROM_EMAIL, to: email, subject: "✅ Confirmez votre inscription — StressCare", html }),
    })

    if (!res.ok) {
      // Resend accessible mais erreur (ex: domaine non vérifié) → fallback dev
      console.warn("[StressCare] Resend error, fallback dev mode. Lien :", verifyUrl)
      return NextResponse.json({ success: true, devMode: true, verifyUrl })
    }

    return NextResponse.json({ success: true, devMode: false })

  } catch (err) {
    // Réseau bloqué (ENOTFOUND, etc.) → fallback silencieux avec lien direct
    console.warn("[StressCare] Réseau bloqué (Resend inaccessible), fallback dev mode.")
    console.log(`Lien de vérification : ${verifyUrl}`)
    return NextResponse.json({ success: true, devMode: true, verifyUrl })
  }
}
