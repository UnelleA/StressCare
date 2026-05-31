"use client"

import { useEffect, useState } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import Link from "next/link"
import { useAuth } from "@/lib/auth-context"
import { HeartPulse, CheckCircle, XCircle, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"

export default function VerifyEmailPage() {
  const params  = useSearchParams()
  const router  = useRouter()
  const { verifyEmail } = useAuth()
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading")

  useEffect(() => {
    const token = params.get("token")
    if (!token) { setStatus("error"); return }

    verifyEmail(token).then((ok) => {
      setStatus(ok ? "success" : "error")
      if (ok) setTimeout(() => router.push("/parcours"), 2500)
    })
  }, [params, verifyEmail, router])

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4">
      <Link href="/" className="mb-8 flex items-center gap-2">
        <div className="flex size-9 items-center justify-center rounded-lg bg-primary">
          <HeartPulse className="size-5 text-primary-foreground" />
        </div>
        <span className="text-lg font-bold">StressCare</span>
      </Link>

      <div className="flex w-full max-w-md flex-col items-center gap-4 rounded-2xl border-0 bg-card p-8 shadow-lg text-center">
        {status === "loading" && (
          <>
            <Loader2 className="size-12 animate-spin text-primary" />
            <h2 className="text-xl font-bold">Vérification en cours…</h2>
            <p className="text-sm text-muted-foreground">Veuillez patienter quelques instants.</p>
          </>
        )}
        {status === "success" && (
          <>
            <CheckCircle className="size-12 text-emerald-600" />
            <h2 className="text-xl font-bold text-emerald-700">Email vérifié avec succès !</h2>
            <p className="text-sm text-muted-foreground">
              Votre compte est maintenant actif. Vous allez être redirigé(e) vers le parcours…
            </p>
            <Link href="/parcours">
              <Button className="mt-2">Commencer le parcours</Button>
            </Link>
          </>
        )}
        {status === "error" && (
          <>
            <XCircle className="size-12 text-destructive" />
            <h2 className="text-xl font-bold">Lien invalide ou expiré</h2>
            <p className="text-sm text-muted-foreground">
              Ce lien de vérification est invalide ou a déjà été utilisé. Veuillez vous réinscrire ou contacter le support.
            </p>
            <Link href="/inscription">
              <Button variant="outline" className="mt-2">Retour à l&apos;inscription</Button>
            </Link>
          </>
        )}
      </div>
    </div>
  )
}
