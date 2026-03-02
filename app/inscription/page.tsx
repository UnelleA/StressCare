"use client"

import Link from "next/link"
import { AuthForm } from "@/components/stresscare/auth-form"
import { HeartPulse } from "lucide-react"

export default function InscriptionPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4">
      <Link href="/" className="mb-8 flex items-center gap-2">
        <div className="flex size-9 items-center justify-center rounded-lg bg-primary">
          <HeartPulse className="size-5 text-primary-foreground" />
        </div>
        <span className="text-lg font-bold text-foreground">StressCare</span>
      </Link>
      
      <AuthForm mode="register" />
      
      <p className="mt-6 text-sm text-muted-foreground">
        Deja un compte ?{" "}
        <Link href="/connexion" className="font-medium text-primary hover:underline">
          Se connecter
        </Link>
      </p>
    </div>
  )
}
