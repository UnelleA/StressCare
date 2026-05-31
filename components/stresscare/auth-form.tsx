"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { useAuth, type RegisterData } from "@/lib/auth-context"
import { Loader2, AlertCircle, Eye, EyeOff, CheckCircle, Info } from "lucide-react"
import Link from "next/link"

interface AuthFormProps {
  mode: "login" | "register"
}

function PasswordStrength({ password }: { password: string }) {
  const checks = [
    { label: "8 caractères minimum", ok: password.length >= 8 },
    { label: "Une majuscule", ok: /[A-Z]/.test(password) },
    { label: "Un chiffre", ok: /[0-9]/.test(password) },
  ]
  if (!password) return null
  return (
    <div className="flex flex-col gap-1 mt-1">
      {checks.map((c) => (
        <div key={c.label} className="flex items-center gap-1.5">
          <div className={`size-1.5 rounded-full ${c.ok ? "bg-emerald-500" : "bg-muted-foreground/40"}`} />
          <span className={`text-xs ${c.ok ? "text-emerald-600" : "text-muted-foreground"}`}>{c.label}</span>
        </div>
      ))}
    </div>
  )
}

export function AuthForm({ mode }: AuthFormProps) {
  const [firstName, setFirstName] = useState("")
  const [lastName, setLastName]   = useState("")
  const [email, setEmail]         = useState("")
  const [password, setPassword]   = useState("")
  const [confirm, setConfirm]     = useState("")
  const [showPwd, setShowPwd]     = useState(false)
  const [showCfm, setShowCfm]     = useState(false)
  const [error, setError]         = useState("")
  const [registered, setRegistered] = useState(false)
  const [devVerifyUrl, setDevVerifyUrl] = useState<string | undefined>()
  const [isSubmitting, setIsSubmitting] = useState(false)

  const { login, register } = useAuth()
  const router = useRouter()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setIsSubmitting(true)

    try {
      if (mode === "login") {
        const result = await login(email, password)
        if (result.success) {
          router.push("/parcours")
        } else {
          setError(result.error || "Identifiants incorrects.")
        }
      } else {
        if (!firstName.trim() || !lastName.trim()) {
          setError("Le prénom et le nom sont obligatoires.")
          setIsSubmitting(false)
          return
        }
        if (password !== confirm) {
          setError("Les mots de passe ne correspondent pas.")
          setIsSubmitting(false)
          return
        }
        if (password.length < 8) {
          setError("Le mot de passe doit contenir au moins 8 caractères.")
          setIsSubmitting(false)
          return
        }
        const data: RegisterData = { email, password, firstName, lastName }
        const result = await register(data)
        if (result.success) {
          setDevVerifyUrl(result.devVerifyUrl)
          setRegistered(true)
        } else {
          setError(result.error || "Erreur lors de l'inscription.")
        }
      }
    } catch {
      setError("Une erreur est survenue. Veuillez réessayer.")
    } finally {
      setIsSubmitting(false)
    }
  }

  // ── Confirmation d'inscription ──────────────────────────────────────────────
  if (registered) {
    return (
      <Card className="w-full max-w-md border-0 shadow-lg">
        <CardContent className="flex flex-col items-center gap-4 py-10 text-center">
          <CheckCircle className="size-14 text-emerald-600" />
          <h2 className="text-xl font-bold">Inscription réussie !</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Un email de confirmation a été envoyé à <strong>{email}</strong>.
            Cliquez sur le lien dans cet email pour activer votre compte.
          </p>
          {devVerifyUrl && (
            <div className="w-full rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
              <p className="font-semibold mb-2 flex items-center gap-1">
                <Info className="size-4" /> Mode développement — lien de vérification direct :
              </p>
              <a
                href={devVerifyUrl}
                className="block break-all text-blue-700 underline hover:text-blue-900 font-medium"
              >
                Cliquer ici pour vérifier mon compte
              </a>
            </div>
          )}
          <div className="rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-800">
            <Info className="inline size-4 mr-1 mb-0.5" />
            {devVerifyUrl
              ? "Aucune clé Resend configurée. Utilisez le lien ci-dessus pour activer votre compte."
              : "En mode développement, le lien s'affiche dans la console du serveur."}
          </div>
          <Link href="/connexion">
            <Button variant="outline" className="mt-2">Aller à la connexion</Button>
          </Link>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="w-full max-w-md border-0 shadow-lg">
      <CardHeader className="text-center">
        <CardTitle className="text-2xl">
          {mode === "login" ? "Connexion" : "Créer un compte"}
        </CardTitle>
        <CardDescription>
          {mode === "login"
            ? "Connectez-vous pour accéder à votre historique et sauvegarder vos parcours."
            : "Renseignez vos informations pour commencer."}
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">

          {/* Prénom + Nom */}
          {mode === "register" && (
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-2">
                <Label htmlFor="firstName">Prénom <span className="text-destructive">*</span></Label>
                <Input
                  id="firstName"
                  type="text"
                  placeholder="Marie"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  required
                  autoComplete="given-name"
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="lastName">Nom <span className="text-destructive">*</span></Label>
                <Input
                  id="lastName"
                  type="text"
                  placeholder="Dupont"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  required
                  autoComplete="family-name"
                />
              </div>
            </div>
          )}

          {/* Email */}
          <div className="flex flex-col gap-2">
            <Label htmlFor="email">Adresse email <span className="text-destructive">*</span></Label>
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

          {/* Mot de passe */}
          <div className="flex flex-col gap-2">
            <Label htmlFor="password">
              Mot de passe <span className="text-destructive">*</span>
            </Label>
            <div className="relative">
              <Input
                id="password"
                type={showPwd ? "text" : "password"}
                placeholder={mode === "register" ? "Minimum 8 caractères" : "Votre mot de passe"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPwd(!showPwd)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                aria-label={showPwd ? "Masquer le mot de passe" : "Afficher le mot de passe"}
              >
                {showPwd ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
            {mode === "register" && <PasswordStrength password={password} />}
          </div>

          {/* Confirmation mot de passe */}
          {mode === "register" && (
            <div className="flex flex-col gap-2">
              <Label htmlFor="confirm">Confirmer le mot de passe <span className="text-destructive">*</span></Label>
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
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  aria-label={showCfm ? "Masquer la confirmation" : "Afficher la confirmation"}
                >
                  {showCfm ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
              {confirm && password !== confirm && (
                <p className="text-xs text-destructive">Les mots de passe ne correspondent pas.</p>
              )}
              {confirm && password === confirm && confirm.length >= 8 && (
                <p className="text-xs text-emerald-600 flex items-center gap-1">
                  <CheckCircle className="size-3" /> Les mots de passe correspondent.
                </p>
              )}
            </div>
          )}

          {/* Erreur */}
          {error && (
            <div className="flex items-start gap-2 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              {error}
            </div>
          )}

          {/* Submit */}
          <Button type="submit" disabled={isSubmitting} className="mt-1 w-full">
            {isSubmitting && <Loader2 className="mr-2 size-4 animate-spin" />}
            {mode === "login" ? "Se connecter" : "Créer mon compte"}
          </Button>

          {/* Mot de passe oublié */}
          {mode === "login" && (
            <div className="text-center">
              <Link href="/mot-de-passe-oublie" className="text-sm text-primary hover:underline">
                Mot de passe oublié ?
              </Link>
            </div>
          )}
        </form>
      </CardContent>
    </Card>
  )
}
