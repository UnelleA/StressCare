"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Navbar } from "@/components/stresscare/navbar"
import { useAuth } from "@/lib/auth-context"
import { getSessions } from "@/lib/session-store"
import { HistoryCard } from "@/components/stresscare/history-card"
import { StressChart } from "@/components/stresscare/stress-chart"
import type { SessionData } from "@/lib/types"
import { ClipboardList, Lock } from "lucide-react"

export default function HistoriquePage() {
  const { user, isLoading } = useAuth()
  const [sessions, setSessions] = useState<SessionData[]>([])

  useEffect(() => {
    if (user) {
      setSessions(getSessions(user.id))
    }
  }, [user])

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
                Vous devez etre connecte pour acceder a votre historique de sessions.
                Creez un compte pour sauvegarder et consulter vos parcours.
              </p>
              <div className="flex gap-3">
                <Link href="/connexion">
                  <Button variant="outline">Se connecter</Button>
                </Link>
                <Link href="/inscription">
                  <Button>S{"'"}inscrire</Button>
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
        <h1 className="text-2xl font-bold text-foreground">Historique des sessions</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Retrouvez ici l{"'"}ensemble de vos sessions et suivez l{"'"}evolution de votre stress.
        </p>

        {sessions.length === 0 ? (
          <Card className="mt-8 border-0 shadow-sm">
            <CardContent className="flex flex-col items-center gap-4 py-12">
              <div className="flex size-16 items-center justify-center rounded-2xl bg-secondary">
                <ClipboardList className="size-8 text-muted-foreground" />
              </div>
              <h2 className="text-lg font-semibold text-foreground">Aucune session</h2>
              <p className="text-center text-sm text-muted-foreground">
                Vous n{"'"}avez pas encore complete de parcours. Commencez votre premiere
                evaluation pour voir apparaitre vos donnees ici.
              </p>
              <Link href="/parcours">
                <Button>Commencer un parcours</Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="mt-8 flex flex-col gap-8">
            <Card className="border-0 shadow-md">
              <CardHeader>
                <CardTitle className="text-lg">Evolution du stress</CardTitle>
                <CardDescription>
                  Visualisez l{"'"}evolution de votre niveau de stress au fil de vos sessions.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <StressChart sessions={sessions} />
              </CardContent>
            </Card>

            <div className="flex flex-col gap-4">
              <h2 className="text-lg font-semibold text-foreground">
                Vos sessions ({sessions.length})
              </h2>
              {sessions.map((session) => (
                <HistoryCard key={session.id} session={session} />
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
