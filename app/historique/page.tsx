"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Navbar } from "@/components/stresscare/navbar"
import { useAuth } from "@/lib/auth-context"
import { getSessions, exportSessionsAsJSON, deleteSession } from "@/lib/session-store"
import { HistoryCard } from "@/components/stresscare/history-card"
import { StressChart } from "@/components/stresscare/stress-chart"
import type { SessionData } from "@/lib/types"
import {
  ClipboardList,
  Lock,
  TrendingDown,
  TrendingUp,
  Minus,
  AlertTriangle,
  Calendar,
  RefreshCw,
  ThumbsUp,
  Download,
  Trash2,
} from "lucide-react"
import { cn } from "@/lib/utils"

// ─── Statistiques calculées depuis les sessions ─────────────────────────────
function computeStats(sessions: SessionData[]) {
  if (sessions.length === 0) return null

  const levels = sessions.map((s) => s.stressLevel)
  const average = Math.round((levels.reduce((a, b) => a + b, 0) / levels.length) * 10) / 10
  const max = Math.max(...levels)
  const min = Math.min(...levels)

  // Tendance : comparer la première et la dernière moitié
  let trend: "amélioration" | "stabilité" | "dégradation" = "stabilité"
  if (sessions.length >= 2) {
    const first = levels.slice(0, Math.ceil(levels.length / 2))
    const second = levels.slice(Math.floor(levels.length / 2))
    const avgFirst = first.reduce((a, b) => a + b, 0) / first.length
    const avgSecond = second.reduce((a, b) => a + b, 0) / second.length
    if (avgSecond < avgFirst - 0.5) trend = "amélioration"
    else if (avgSecond > avgFirst + 0.5) trend = "dégradation"
  }

  // Comptage des modes
  const modes = { urgence: 0, planification: 0, recuperation: 0 }
  sessions.forEach((s) => {
    const mode = s.actionPlan?.mode
    if (mode && mode in modes) modes[mode as keyof typeof modes]++
  })

  // Comptage des feedbacks
  const feedbacks = { mieux: 0, pareil: 0, pire: 0 }
  sessions.forEach((s) => {
    const f = s.followUp?.feeling
    if (f && f in feedbacks) feedbacks[f as keyof typeof feedbacks]++
  })

  return { average, max, min, trend, modes, feedbacks, total: sessions.length }
}

export default function HistoriquePage() {
  const { user, isLoading } = useAuth()
  const router = useRouter()
  const [sessions, setSessions] = useState<SessionData[]>([])
  const [filter, setFilter] = useState<"tous" | "urgence" | "planification" | "recuperation">("tous")
  const [expandedId, setExpandedId] = useState<string | null>(null)

  // Redirection automatique si non connecté
  useEffect(() => {
    if (!isLoading && !user) {
      router.push("/connexion?redirect=/historique")
    }
  }, [user, isLoading, router])

  useEffect(() => {
    if (user) {
      const all = getSessions(user.id)
      // Trier du plus récent au plus ancien
      setSessions(all.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()))
    }
  }, [user])

  const stats = computeStats(sessions)

  const filteredSessions = filter === "tous"
    ? sessions
    : sessions.filter((s) => s.actionPlan?.mode === filter)

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="flex items-center justify-center py-24">
          <div className="text-muted-foreground">Chargement...</div>
        </div>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <main className="mx-auto max-w-3xl px-4 py-16">
          <Card className="border-0 shadow-md">
            <CardContent className="flex flex-col items-center gap-4 py-12">
              <div className="flex size-16 items-center justify-center rounded-2xl bg-primary/10">
                <Lock className="size-8 text-primary" />
              </div>
              <h2 className="text-xl font-bold text-foreground">Connexion requise</h2>
              <p className="text-center text-sm leading-relaxed text-muted-foreground">
                Vous devez être connecté(e) pour accéder à votre historique de sessions.
                Créez un compte pour sauvegarder et consulter vos parcours.
              </p>
              <div className="flex gap-3">
                <Link href="/connexion">
                  <Button variant="outline">Se connecter</Button>
                </Link>
                <Link href="/inscription">
                  <Button>S&apos;inscrire</Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      <main className="mx-auto max-w-4xl px-4 py-8">
        {/* En-tête */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-foreground">Historique des sessions</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Retrouvez ici l&apos;ensemble de vos sessions et suivez l&apos;évolution de votre stress au fil du temps.
          </p>
        </div>

        {sessions.length === 0 ? (
          <Card className="border-0 shadow-sm">
            <CardContent className="flex flex-col items-center gap-4 py-12">
              <div className="flex size-16 items-center justify-center rounded-2xl bg-secondary">
                <ClipboardList className="size-8 text-muted-foreground" />
              </div>
              <h2 className="text-lg font-semibold text-foreground">Aucune session enregistrée</h2>
              <p className="text-center text-sm text-muted-foreground">
                Vous n&apos;avez pas encore complété de parcours. Commencez votre première
                évaluation pour voir apparaître vos données ici.
              </p>
              <Link href="/parcours">
                <Button>Commencer un parcours</Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="flex flex-col gap-8">

            {/* ── Statistiques globales ── */}
            {stats && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {/* Moyenne */}
                <Card className="border-0 shadow-sm">
                  <CardContent className="flex flex-col items-center gap-1 py-4">
                    <span className="text-3xl font-bold text-primary">{stats.average}</span>
                    <span className="text-xs text-muted-foreground text-center">Niveau moyen /10</span>
                  </CardContent>
                </Card>

                {/* Tendance */}
                <Card className="border-0 shadow-sm">
                  <CardContent className="flex flex-col items-center gap-1 py-4">
                    {stats.trend === "amélioration" && (
                      <TrendingDown className="size-8 text-emerald-600" />
                    )}
                    {stats.trend === "dégradation" && (
                      <TrendingUp className="size-8 text-red-600" />
                    )}
                    {stats.trend === "stabilité" && (
                      <Minus className="size-8 text-amber-600" />
                    )}
                    <span className={cn(
                      "text-xs font-medium",
                      stats.trend === "amélioration" && "text-emerald-600",
                      stats.trend === "dégradation" && "text-red-600",
                      stats.trend === "stabilité" && "text-amber-600",
                    )}>
                      {stats.trend === "amélioration" ? "En amélioration" :
                       stats.trend === "dégradation" ? "En dégradation" : "Stable"}
                    </span>
                    <span className="text-xs text-muted-foreground">Tendance</span>
                  </CardContent>
                </Card>

                {/* Sessions */}
                <Card className="border-0 shadow-sm">
                  <CardContent className="flex flex-col items-center gap-1 py-4">
                    <span className="text-3xl font-bold text-foreground">{stats.total}</span>
                    <span className="text-xs text-muted-foreground">Sessions totales</span>
                  </CardContent>
                </Card>

                {/* Améliorations */}
                <Card className="border-0 shadow-sm">
                  <CardContent className="flex flex-col items-center gap-1 py-4">
                    <div className="flex items-center gap-1">
                      <ThumbsUp className="size-5 text-emerald-600" />
                      <span className="text-2xl font-bold text-emerald-600">{stats.feedbacks.mieux}</span>
                    </div>
                    <span className="text-xs text-muted-foreground text-center">Retours positifs</span>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* ── Graphique d'évolution ── */}
            <Card className="border-0 shadow-md">
              <CardHeader>
                <CardTitle className="text-lg">Évolution du niveau de stress</CardTitle>
                <CardDescription>
                  Visualisez l&apos;évolution de votre niveau de stress au fil de vos sessions.
                  Le seuil critique (7/10) est indiqué en pointillés.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <StressChart sessions={sessions} />
              </CardContent>
            </Card>

            {/* ── Répartition des modes ── */}
            {stats && (
              <Card className="border-0 shadow-md">
                <CardHeader>
                  <CardTitle className="text-base">Répartition par mode d&apos;intervention</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-3">
                    <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2">
                      <AlertTriangle className="size-4 text-red-600" />
                      <span className="text-sm font-medium text-red-700">
                        Urgence : {stats.modes.urgence} session{stats.modes.urgence > 1 ? "s" : ""}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2">
                      <Calendar className="size-4 text-amber-600" />
                      <span className="text-sm font-medium text-amber-700">
                        Planification : {stats.modes.planification} session{stats.modes.planification > 1 ? "s" : ""}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2">
                      <RefreshCw className="size-4 text-emerald-600" />
                      <span className="text-sm font-medium text-emerald-700">
                        Récupération : {stats.modes.recuperation} session{stats.modes.recuperation > 1 ? "s" : ""}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* ── Liste des sessions avec filtre ── */}
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-semibold text-foreground">
                  Vos sessions ({filteredSessions.length})
                </h2>
                <div className="flex flex-wrap gap-2">
                  {/* Filtres */}
                  {(["tous", "urgence", "planification", "recuperation"] as const).map((f) => (
                    <button
                      key={f}
                      onClick={() => setFilter(f)}
                      className={cn(
                        "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                        filter === f
                          ? "bg-primary text-primary-foreground"
                          : "bg-secondary text-muted-foreground hover:bg-secondary/80"
                      )}
                    >
                      {f === "tous" ? "Tous" :
                       f === "urgence" ? "Urgence" :
                       f === "planification" ? "Planification" : "Récupération"}
                    </button>
                  ))}
                  {/* Export */}
                  {user && sessions.length > 0 && (
                    <Button variant="outline" size="sm" className="gap-1.5" onClick={() => exportSessionsAsJSON(user.id)}>
                      <Download className="size-3.5" />
                      Exporter
                    </Button>
                  )}
                </div>
              </div>

              {filteredSessions.length === 0 ? (
                <Card className="border-0 shadow-sm">
                  <CardContent className="py-8 text-center text-sm text-muted-foreground">
                    Aucune session pour ce filtre.
                  </CardContent>
                </Card>
              ) : (
                filteredSessions.map((session) => (
                  <div key={session.id}>
                    <div
                      className="cursor-pointer"
                      onClick={() =>
                        setExpandedId(expandedId === session.id ? null : session.id)
                      }
                    >
                      <HistoryCard session={session} />
                    </div>

                    {/* Détail session expandable */}
                    {expandedId === session.id && session.caseState && (
                      <Card className="mt-1 border-0 border-t bg-secondary/30 shadow-sm">
                        <CardContent className="py-4">
                          <h3 className="mb-3 text-sm font-semibold text-foreground">
                            Détail de la session
                          </h3>
                          <div className="grid gap-2 sm:grid-cols-2">
                            {[
                              { label: "Contexte", value: session.caseState.main_context },
                              { label: "Urgence", value: session.caseState.urgency },
                              { label: "Sommeil", value: session.caseState.sleep_fatigue },
                              { label: "Entourage", value: session.caseState.support_system },
                              { label: "Émotions", value: session.caseState.emotions },
                              { label: "Habitudes", value: session.caseState.coping_habits },
                            ]
                              .filter((r) => r.value)
                              .map((row) => (
                                <div key={row.label} className="rounded-lg bg-background p-3">
                                  <p className="text-xs font-medium text-muted-foreground">
                                    {row.label}
                                  </p>
                                  <p className="mt-1 text-sm text-foreground">{row.value}</p>
                                </div>
                              ))}
                          </div>
                          {session.actionPlan && (
                            <div className="mt-3">
                              <p className="mb-2 text-xs font-medium text-muted-foreground">
                                Actions recommandées
                              </p>
                              <ul className="space-y-1">
                                {session.actionPlan.actions.map((a, i) => (
                                  <li key={i} className="flex items-start gap-2 text-sm text-foreground">
                                    <span className="mt-0.5 text-primary">•</span>
                                    {a}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* ── Nouveau parcours ── */}
            <div className="flex justify-center pb-4">
              <Link href="/parcours">
                <Button variant="outline" className="gap-2">
                  <RefreshCw className="size-4" />
                  Commencer un nouveau parcours
                </Button>
              </Link>
            </div>

          </div>
        )}
      </main>
    </div>
  )
}
