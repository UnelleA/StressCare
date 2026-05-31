"use client"

import { useState } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import Link from "next/link"
import { useAuth } from "@/lib/auth-context"
import { HeartPulse, Eye, EyeOff, CheckCircle, XCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"

export default function ResetPasswordPage() {
  const params  = useSearchParams()
  const router  = useRouter()
  const { resetPassword } = useAuth()

  const [password, setPassword]     = useState("")
  const [confirm, setConfirm]       = useState("")
  const [showPwd, setShowPwd]       = useState(false)
  const [showCfm, setShowCfm]       = useState(false)
  const [status, setStatus]         = useState<"idle" | "success" | "error">("idle")
  const [errorMsg, setErrorMsg]     = useState("")
  const [isLoading, setIsLoading]   = useState(false)

  const token = params.get("token") || ""

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg("")
    if (password.length < 8) { setErrorMsg("Le mot de passe doit contenir au moins 8 caractères."); return }
    if (password !== confirm) { setErrorMsg("Les mots de passe ne correspondent pas."); return }

    setIsLoading(true)
    const ok = await resetPassword(token, password)
    setStatus(ok ? "success" : "error")
    if (ok) setTimeout(() => router.push("/connexion"), 2500)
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
          <CardTitle className="text-xl">Nouveau mot de passe</CardTitle>
          <CardDescription>Choisissez un nouveau mot de passe sécurisé.</CardDescription>
        </CardHeader>
        <CardContent>
          {status === "success" && (
            <div className="flex flex-col items-center gap-3 py-4 text-center">
              <CheckCircle className="size-12 text-emerald-600" />
              <p className="font-medium text-emerald-700">Mot de passe modifié avec succès !</p>
              <p className="text-sm text-muted-foreground">Redirection vers la connexion…</p>
            </div>
          )}
          {status === "error" && (
            <div className="flex flex-col items-center gap-3 py-4 text-center">
              <XCircle className="size-12 text-destructive" />
              <p className="font-medium text-destructive">Lien invalide ou expiré.</p>
              <Link href="/mot-de-passe-oublie">
                <Button variant="outline">Faire une nouvelle demande</Button>
              </Link>
            </div>
          )}
          {status === "idle" && (
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="password">Nouveau mot de passe</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPwd ? "text" : "password"}
                    placeholder="Minimum 8 caractères"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={8}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd(!showPwd)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showPwd ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="confirm">Confirmer le mot de passe</Label>
                <div className="relative">
                  <Input
                    id="confirm"
                    type={showCfm ? "text" : "password"}
                    placeholder="Répétez le mot de passe"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    required
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCfm(!showCfm)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showCfm ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </div>
              {errorMsg && (
                <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{errorMsg}</p>
              )}
              <Button type="submit" disabled={isLoading} className="w-full">
                {isLoading ? "Modification…" : "Modifier mon mot de passe"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
