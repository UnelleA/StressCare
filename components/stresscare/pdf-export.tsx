"use client"

import { useCallback, useState } from "react"
import { Button } from "@/components/ui/button"
import { Download, Mail, Loader2, Check } from "lucide-react"
import type { ActionPlan, CaseState, User } from "@/lib/types"

interface PdfExportProps {
  actionPlan: ActionPlan
  stressLevel: number
  caseState: CaseState
  planType?: "A" | "B"
  user?: User | null
}

export function PdfExport({ actionPlan, stressLevel, caseState, planType = "A", user }: PdfExportProps) {
  const [emailSent, setEmailSent]       = useState(false)
  const [emailLoading, setEmailLoading] = useState(false)

  const handleSendEmail = useCallback(async () => {
    if (!user) return
    setEmailLoading(true)
    try {
      await fetch("/api/auth/send-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: user.email,
          firstName: user.firstName,
          actionPlan,
          stressLevel,
          caseState,
        }),
      })
      setEmailSent(true)
      setTimeout(() => setEmailSent(false), 4000)
    } catch (err) {
      console.error("[PdfExport] Erreur envoi email :", err)
    } finally {
      setEmailLoading(false)
    }
  }, [user, actionPlan, stressLevel, caseState])

  const handleExport = useCallback(() => {
    const now = new Date()
    const dateStr = now.toLocaleDateString("fr-FR", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    })

    const modeLabels: Record<string, string> = {
      urgence: "Mode Urgence",
      planification: "Mode Planification",
      recuperation: "Mode Récupération",
    }

    const modeColors: Record<string, string> = {
      urgence: "#dc2626",
      planification: "#d97706",
      recuperation: "#059669",
    }

    const color = modeColors[actionPlan.mode] || "#6366f1"
    const modeLabel = modeLabels[actionPlan.mode] || actionPlan.mode

    const actionsHtml = actionPlan.actions
      .map(
        (action, i) => `
        <div style="display:flex; align-items:flex-start; gap:12px; margin-bottom:12px;">
          <div style="min-width:28px; height:28px; border-radius:50%; background:${color}20;
                      color:${color}; font-weight:700; font-size:13px;
                      display:flex; align-items:center; justify-content:center;">
            ${i + 1}
          </div>
          <p style="margin:0; font-size:14px; line-height:1.6; color:#374151; padding-top:4px;">${action}</p>
        </div>`
      )
      .join("")

    const contextRows = [
      { label: "Contexte principal", value: caseState.main_context },
      { label: "Détail académique", value: caseState.academic_detail },
      { label: "Urgence / Délai", value: caseState.urgency },
      { label: "Sommeil / Fatigue", value: caseState.sleep_fatigue },
      { label: "Entourage", value: caseState.support_system },
      { label: "Émotions dominantes", value: caseState.emotions },
    ]
      .filter((r) => r.value)
      .map(
        (r) => `
        <tr>
          <td style="padding:8px 12px; font-size:12px; color:#6b7280; font-weight:500;
                     background:#f9fafb; border:1px solid #e5e7eb; width:35%;">${r.label}</td>
          <td style="padding:8px 12px; font-size:13px; color:#374151;
                     border:1px solid #e5e7eb;">${r.value}</td>
        </tr>`
      )
      .join("")

    const html = `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8"/>
  <title>Plan d'action StressCare — ${dateStr}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Inter', sans-serif;
      background: #ffffff;
      color: #111827;
      padding: 40px;
      max-width: 780px;
      margin: 0 auto;
    }
    @media print {
      body { padding: 20px; }
      .no-print { display: none; }
    }
  </style>
</head>
<body>

  <!-- En-tête -->
  <div style="display:flex; align-items:center; justify-content:space-between;
              border-bottom:3px solid ${color}; padding-bottom:20px; margin-bottom:28px;">
    <div>
      <div style="display:flex; align-items:center; gap:10px; margin-bottom:6px;">
        <div style="width:36px; height:36px; border-radius:8px; background:${color};
                    display:flex; align-items:center; justify-content:center;">
          <span style="color:white; font-size:18px;">💚</span>
        </div>
        <span style="font-size:22px; font-weight:700; color:#111827;">StressCare</span>
      </div>
      <p style="font-size:12px; color:#6b7280;">Interface adaptative d'accompagnement du stress académique</p>
    </div>
    <div style="text-align:right;">
      <p style="font-size:12px; color:#6b7280;">Généré le</p>
      <p style="font-size:13px; font-weight:600; color:#374151;">${dateStr}</p>
    </div>
  </div>

  <!-- Titre plan -->
  <div style="background:${color}10; border-left:4px solid ${color};
              border-radius:0 8px 8px 0; padding:16px 20px; margin-bottom:24px;">
    <div style="display:flex; align-items:center; gap:10px; margin-bottom:6px;">
      <span style="background:${color}; color:white; font-size:11px; font-weight:600;
                   padding:3px 10px; border-radius:20px;">${modeLabel}</span>
      <span style="background:#f3f4f6; color:#374151; font-size:11px; font-weight:600;
                   padding:3px 10px; border-radius:20px;">Plan ${planType}</span>
      <span style="background:#f3f4f6; color:#374151; font-size:11px; font-weight:600;
                   padding:3px 10px; border-radius:20px;">Stress : ${stressLevel}/10</span>
    </div>
    <h1 style="font-size:20px; font-weight:700; color:#111827; margin-bottom:6px;">${actionPlan.title}</h1>
    <p style="font-size:14px; color:#6b7280; line-height:1.5;">${actionPlan.description}</p>
  </div>

  <!-- Actions -->
  <div style="margin-bottom:28px;">
    <h2 style="font-size:16px; font-weight:600; color:#111827; margin-bottom:16px;
               padding-bottom:8px; border-bottom:1px solid #e5e7eb;">
      ✅ Actions recommandées
    </h2>
    ${actionsHtml}
  </div>

  <!-- Justification -->
  <div style="background:#f9fafb; border-radius:8px; padding:16px 20px; margin-bottom:28px;
              border:1px solid #e5e7eb;">
    <h2 style="font-size:14px; font-weight:600; color:#374151; margin-bottom:8px;">
      Pourquoi ce plan ?
    </h2>
    <p style="font-size:13px; color:#6b7280; line-height:1.6;">${actionPlan.justification}</p>
  </div>

  <!-- Contexte -->
  ${contextRows ? `
  <div style="margin-bottom:28px;">
    <h2 style="font-size:16px; font-weight:600; color:#111827; margin-bottom:12px;
               padding-bottom:8px; border-bottom:1px solid #e5e7eb;">
      📋 Contexte de la session
    </h2>
    <table style="width:100%; border-collapse:collapse;">
      ${contextRows}
    </table>
  </div>` : ""}

  <!-- Avertissement -->
  <div style="background:#fef3c7; border:1px solid #fcd34d; border-radius:8px;
              padding:12px 16px; margin-bottom:24px;">
    <p style="font-size:12px; color:#92400e; line-height:1.5;">
      ⚠️ <strong>Avertissement important :</strong> StressCare est un outil d'accompagnement
      et ne constitue en aucun cas un diagnostic médical. Si vous vous sentez en danger
      ou si votre état ne s'améliore pas, consultez un professionnel de santé ou
      appelez le <strong>3114</strong> (numéro national de prévention du suicide).
    </p>
  </div>

  <!-- Bouton impression -->
  <div class="no-print" style="text-align:center; margin-top:20px;">
    <button onclick="window.print()"
      style="background:${color}; color:white; border:none; padding:12px 32px;
             border-radius:8px; font-size:15px; font-weight:600; cursor:pointer;">
      🖨️ Imprimer / Enregistrer en PDF
    </button>
  </div>

</body>
</html>`

    const blob = new Blob([html], { type: "text/html;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const win = window.open(url, "_blank")
    if (win) {
      win.focus()
      // Déclencher l'impression automatiquement après chargement
      win.onload = () => {
        setTimeout(() => win.print(), 500)
      }
    }
    setTimeout(() => URL.revokeObjectURL(url), 10000)
  }, [actionPlan, stressLevel, caseState, planType])

  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" className="gap-2" onClick={handleExport}>
        <Download className="size-4" />
        Exporter en PDF
      </Button>
      {user && (
        <Button
          variant="outline"
          className="gap-2"
          onClick={handleSendEmail}
          disabled={emailLoading || emailSent}
        >
          {emailLoading ? (
            <Loader2 className="size-4 animate-spin" />
          ) : emailSent ? (
            <Check className="size-4 text-emerald-600" />
          ) : (
            <Mail className="size-4" />
          )}
          {emailSent ? "Envoyé !" : "Recevoir par email"}
        </Button>
      )}
    </div>
  )
}
