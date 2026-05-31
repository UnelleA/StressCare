import { NextRequest, NextResponse } from "next/server"
import type { ActionPlan, CaseState } from "@/lib/types"

const RESEND_API_KEY = process.env.RESEND_API_KEY
const FROM_EMAIL = process.env.FROM_EMAIL || "StressCare <onboarding@resend.dev>"

function buildPlanHtml(actionPlan: ActionPlan, stressLevel: number, caseState: CaseState, firstName: string): string {
  const dateStr = new Date().toLocaleDateString("fr-FR", { weekday: "long", year: "numeric", month: "long", day: "numeric" })
  const modeColors: Record<string, string> = { urgence: "#dc2626", planification: "#d97706", recuperation: "#059669" }
  const modeLabels: Record<string, string> = { urgence: "Mode Urgence", planification: "Mode Planification", recuperation: "Mode Récupération" }
  const color = modeColors[actionPlan.mode] || "#6366f1"

  const actionsHtml = actionPlan.actions.map((a, i) => `
    <tr>
      <td style="padding:10px 12px;vertical-align:top;width:32px;">
        <div style="width:26px;height:26px;border-radius:50%;background:${color}20;color:${color};font-weight:700;font-size:12px;text-align:center;line-height:26px;">${i + 1}</div>
      </td>
      <td style="padding:10px 12px;font-size:14px;color:#374151;line-height:1.6;">${a}</td>
    </tr>`).join("")

  return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="UTF-8"/></head>
<body style="font-family:'Segoe UI',sans-serif;background:#f8fafc;margin:0;padding:40px 20px;">
  <div style="max-width:600px;margin:0 auto;background:#fff;border-radius:12px;box-shadow:0 4px 20px rgba(0,0,0,.08);">
    <div style="background:linear-gradient(135deg,#0f766e,#10b981);padding:28px 40px;border-radius:12px 12px 0 0;">
      <h1 style="color:#fff;margin:0;font-size:22px;">💚 StressCare</h1>
      <p style="color:rgba(255,255,255,.8);font-size:12px;margin:4px 0 0;">${dateStr}</p>
    </div>
    <div style="padding:36px 40px;">
      <p style="color:#64748b;margin:0 0 24px;">Bonjour <strong>${firstName}</strong>, voici votre plan d'action personnalisé.</p>
      <div style="background:${color}10;border-left:4px solid ${color};padding:16px 20px;margin-bottom:24px;">
        <span style="background:${color};color:#fff;font-size:11px;font-weight:600;padding:3px 10px;border-radius:20px;margin-right:8px;">${modeLabels[actionPlan.mode]}</span>
        <span style="background:#f3f4f6;color:#374151;font-size:11px;font-weight:600;padding:3px 10px;border-radius:20px;">Stress : ${stressLevel}/10</span>
        <h2 style="font-size:18px;font-weight:700;color:#111827;margin:10px 0 6px;">${actionPlan.title}</h2>
        <p style="font-size:14px;color:#6b7280;margin:0;">${actionPlan.description}</p>
      </div>
      <h3 style="font-size:15px;font-weight:600;color:#111827;margin:0 0 12px;">✅ Actions recommandées</h3>
      <table style="width:100%;border-collapse:collapse;margin-bottom:24px;">${actionsHtml}</table>
      <div style="background:#fef3c7;border:1px solid #fcd34d;border-radius:8px;padding:12px 16px;margin-bottom:24px;">
        <p style="font-size:12px;color:#92400e;margin:0;">⚠️ <strong>Avertissement :</strong> StressCare est un outil d'accompagnement, pas un diagnostic médical. En cas de détresse persistante, appelez le <strong>3114</strong>.</p>
      </div>
      <hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0;"/>
      <p style="color:#94a3b8;font-size:12px;text-align:center;">StressCare · Université de Caen Normandie · Master 1 IA &amp; Santé</p>
    </div>
  </div>
</body></html>`
}

export async function POST(req: NextRequest) {
  const { email, firstName, actionPlan, stressLevel, caseState } = await req.json()

  if (!RESEND_API_KEY || RESEND_API_KEY.trim() === "") {
    console.log(`[StressCare] PDF email (mode dev) — destinataire : ${email}`)
    return NextResponse.json({ success: true, devMode: true })
  }

  try {
    const html = buildPlanHtml(actionPlan as ActionPlan, stressLevel, caseState as CaseState, firstName)
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: FROM_EMAIL,
        to: email,
        subject: `💚 Votre plan StressCare — ${new Date().toLocaleDateString("fr-FR")}`,
        html,
      }),
    })
    if (!res.ok) return NextResponse.json({ success: true, devMode: true })
    return NextResponse.json({ success: true, devMode: false })
  } catch {
    console.warn("[StressCare] Réseau bloqué pour send-pdf, fallback dev.")
    return NextResponse.json({ success: true, devMode: true })
  }
}
