"use client"

import { useState } from "react"
import Link from "next/link"
import { useAuth } from "@/lib/auth-context"
import { HeartPulse, Mail, ArrowLeft, CheckCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"

export default function MotDePasseOubliePage() {
  const { requestPasswordReset } = useAuth()
  const [email, setEmail]       = useState("")
  const [sent, setSent]         = useState(false)
  const [isLoading, setIsLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    await requestPasswordReset(email)
    setSent(true)
    setIsLoading(false)
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4">
      <Link href="/" className="mb-8 flex items-center gap-2">
        <div className="flex size-9 items-center justify-center rounded-lg bg-primary">
          <HeartPulse className="size-5 text-primary-foreground" />
        </div>
        <span className="text-lg font-bold">StressCare</span>
      </Link>

      <Card className="w-full max-w-md border-0 shadow-lg">
        <CardHeader className="text-center">
          <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full bg-primary/10">
            {sent ? <CheckCircle className="size-6 text-emerald-600" /> : <Mail className="size-6 text-primary" />}
          </div>
          <CardTitle className="text-xl">
            {sent ? "Email envoyé !" : "Mot de passe oublié"}
          </CardTitle>
          <CardDescription>
            {sent
              ? `Un lien de réinitialisation a été envoyé à ${email}. Vérifiez votre boîte de réception (et vos spams).`
              : "Saisissez votre adresse email pour recevoir un lien de réinitialisation."}
          </CardDescription>
        </CardHeader>

        {!sent && (
          <CardContent>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="email">Adresse email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="votre@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                />
              </div>
              <Button type="submit" disabled={isLoading} className="w-full">
                {isLoading ? "Envoi en cours…" : "Envoyer le lien de réinitialisation"}
              </Button>
            </form>
          </CardContent>
        )}

        <div className="pb-6 text-center">
          <Link href="/connexion" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
            <ArrowLeft className="size-3" />
            Retour à la connexion
          </Link>
        </div>
      </Card>
    </div>
  )
}
