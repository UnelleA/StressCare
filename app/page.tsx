"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Navbar } from "@/components/stresscare/navbar"
import {
  Brain, ClipboardList, History, Shield,
  ArrowRight, Zap, Phone, BookOpen, Users, HeartPulse,
} from "lucide-react"

export default function HomePage() {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      <main>
        {/* Hero */}
        <section className="mx-auto max-w-5xl px-4 py-16 md:py-24">
          <div className="mx-auto max-w-2xl text-center">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-1.5 text-sm font-medium text-primary">
              <Brain className="size-4" />
              Interface intelligente Humain/IA
            </div>
            <h1 className="text-balance text-4xl font-bold leading-tight tracking-tight text-foreground md:text-5xl">
              Gérez votre stress étudiant de manière personnalisée
            </h1>
            <p className="mt-6 text-pretty text-lg leading-relaxed text-muted-foreground">
              StressCare vous guide à travers un parcours structuré pour évaluer votre stress,
              comprendre votre contexte académique, et construire un plan d&apos;action personnalisé
              grâce à l&apos;intelligence artificielle.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link href="/parcours">
                <Button size="lg" className="gap-2 px-8">
                  Commencer le parcours
                  <ArrowRight className="size-4" />
                </Button>
              </Link>
              <Link href="/parcours?mode=sos">
                <Button size="lg" variant="outline" className="gap-2 px-8 border-red-200 text-red-700 hover:bg-red-50">
                  <Zap className="size-4" />
                  Mode SOS rapide
                </Button>
              </Link>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Le mode SOS génère un plan de stabilisation en moins de 2 minutes.
            </p>
          </div>
        </section>

        {/* Features */}
        <section className="border-t bg-card/50">
          <div className="mx-auto max-w-5xl px-4 py-16">
            <h2 className="mb-10 text-center text-2xl font-bold text-foreground">
              Un parcours structuré en étapes claires
            </h2>
            <div className="grid gap-6 md:grid-cols-3">
              {[
                {
                  icon: ClipboardList,
                  title: "Évaluation progressive",
                  description: "Évaluez votre niveau de stress et exprimez-vous librement par texte ou par voix. L'IA s'adapte à chaque réponse.",
                },
                {
                  icon: Brain,
                  title: "Analyse contextualisée",
                  description: "Un modèle de langage analyse votre situation académique en temps réel et génère des questions personnalisées selon votre cas.",
                },
                {
                  icon: History,
                  title: "Suivi dans le temps",
                  description: "Consultez l'évolution de votre stress session après session, avec statistiques, tendances et export PDF de vos plans.",
                },
              ].map((f) => (
                <Card key={f.title} className="border-0 shadow-sm">
                  <CardContent className="flex flex-col items-center gap-4 pt-6 text-center">
                    <div className="flex size-12 items-center justify-center rounded-xl bg-primary/10">
                      <f.icon className="size-6 text-primary" />
                    </div>
                    <h3 className="font-semibold text-foreground">{f.title}</h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">{f.description}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Ressources universitaires */}
        <section className="border-t">
          <div className="mx-auto max-w-5xl px-4 py-14">
            <h2 className="mb-2 text-center text-xl font-bold text-foreground">
              Ressources disponibles à l&apos;Université de Caen
            </h2>
            <p className="mb-8 text-center text-sm text-muted-foreground">
              Des services gratuits et confidentiels pour vous accompagner.
            </p>
            <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
              {[
                {
                  icon: HeartPulse,
                  title: "SIUMPPS",
                  desc: "Service de santé universitaire — suivi médical et psychologique gratuit",
                  href: "https://www.unicaen.fr/vie-universitaire/sante-handicap/sante/",
                  color: "text-rose-600 bg-rose-50",
                },
                {
                  icon: Phone,
                  title: "3114",
                  desc: "Numéro national de prévention du suicide — disponible 24h/24",
                  href: "https://www.3114.fr",
                  color: "text-red-600 bg-red-50",
                },
                {
                  icon: Users,
                  title: "Vie étudiante",
                  desc: "Associations étudiantes, services sociaux, aide d'urgence",
                  href: "https://www.unicaen.fr/vie-universitaire/",
                  color: "text-blue-600 bg-blue-50",
                },
                {
                  icon: BookOpen,
                  title: "BU — Espace calme",
                  desc: "Bibliothèques universitaires avec espaces de travail et de détente",
                  href: "https://www.unicaen.fr/bibliotheques/",
                  color: "text-emerald-600 bg-emerald-50",
                },
              ].map((r) => (
                <a key={r.title} href={r.href} target="_blank" rel="noopener noreferrer"
                  className="flex flex-col gap-3 rounded-xl border-0 bg-card p-4 shadow-sm transition-shadow hover:shadow-md">
                  <div className={cn("flex size-10 items-center justify-center rounded-lg", r.color)}>
                    <r.icon className="size-5" />
                  </div>
                  <div>
                    <p className="font-semibold text-sm text-foreground">{r.title}</p>
                    <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{r.desc}</p>
                  </div>
                </a>
              ))}
            </div>
          </div>
        </section>

        {/* Disclaimer */}
        <section className="border-t">
          <div className="mx-auto max-w-5xl px-4 py-10">
            <div className="flex items-start gap-3 rounded-xl bg-secondary/50 p-6">
              <Shield className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
              <div>
                <p className="text-sm font-semibold text-foreground">Avertissement important</p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  StressCare est un outil d&apos;accompagnement et ne constitue en aucun cas un diagnostic médical.
                  Si vous ressentez un mal-être profond ou des pensées sombres, veuillez consulter un professionnel
                  de santé ou contacter le <span className="font-semibold text-foreground">3114</span> (numéro national de prévention du suicide).
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t bg-card/50 py-6">
        <div className="mx-auto max-w-5xl px-4 text-center text-sm text-muted-foreground">
          StressCare · Interface intelligente de gestion contextualisée du stress étudiant · Université de Caen Normandie · Master 1 IA &amp; Santé
        </div>
      </footer>
    </div>
  )
}

function cn(...classes: (string | undefined | false)[]) {
  return classes.filter(Boolean).join(" ")
}
