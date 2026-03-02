"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Navbar } from "@/components/stresscare/navbar"
import {
  Brain,
  ClipboardList,
  History,
  Shield,
  ArrowRight,
} from "lucide-react"

export default function HomePage() {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* Hero */}
      <main>
        <section className="mx-auto max-w-5xl px-4 py-16 md:py-24">
          <div className="mx-auto max-w-2xl text-center">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-1.5 text-sm font-medium text-primary">
              <Brain className="size-4" />
              Interface intelligente
            </div>
            <h1 className="text-balance text-4xl font-bold leading-tight tracking-tight text-foreground md:text-5xl">
              Gerez votre stress etudiant de maniere personnalisee
            </h1>
            <p className="mt-6 text-pretty text-lg leading-relaxed text-muted-foreground">
              StressCare est une interface adaptative qui vous guide a travers un parcours
              structure pour evaluer votre stress, comprendre votre contexte, et construire
              un plan d'action personnalise.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Link href="/parcours">
                <Button size="lg" className="gap-2 px-8">
                  Commencer le parcours
                  <ArrowRight className="size-4" />
                </Button>
              </Link>
            </div>
          </div>
        </section>

        {/* Features */}
        <section className="border-t bg-card/50">
          <div className="mx-auto max-w-5xl px-4 py-16">
            <h2 className="mb-10 text-center text-2xl font-bold text-foreground">
              Un parcours structure en etapes claires
            </h2>
            <div className="grid gap-6 md:grid-cols-3">
              {[
                {
                  icon: ClipboardList,
                  title: "Evaluation progressive",
                  description:
                    "Evaluez votre niveau de stress et exprimez-vous librement par texte ou par voix.",
                },
                {
                  icon: Brain,
                  title: "Analyse contextualisee",
                  description:
                    "Un moteur decisionnel analyse votre situation academique et personnelle pour adapter sa reponse.",
                },
                {
                  icon: History,
                  title: "Suivi dans le temps",
                  description:
                    "Suivez l'evolution de votre stress et conservez un historique complet de vos sessions.",
                },
              ].map((feature) => (
                <Card key={feature.title} className="border-0 shadow-sm">
                  <CardContent className="flex flex-col items-center gap-4 pt-6 text-center">
                    <div className="flex size-12 items-center justify-center rounded-xl bg-primary/10">
                      <feature.icon className="size-6 text-primary" />
                    </div>
                    <h3 className="font-semibold text-foreground">{feature.title}</h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {feature.description}
                    </p>
                  </CardContent>
                </Card>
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
                  StressCare est un outil d'accompagnement et ne constitue en aucun cas un diagnostic
                  medical. Si vous ressentez un mal-etre profond ou des pensees sombres, veuillez
                  consulter un professionnel de sante ou contacter le{" "}
                  <span className="font-semibold text-foreground">3114</span> (numero national de
                  prevention du suicide).
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t bg-card/50 py-6">
        <div className="mx-auto max-w-5xl px-4 text-center text-sm text-muted-foreground">
          StressCare - Interface intelligente de gestion contextualisee du stress etudiant
        </div>
      </footer>
    </div>
  )
}
