"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Lock } from "lucide-react"

interface AuthModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function AuthModal({ open, onOpenChange }: AuthModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm text-center sm:max-w-md">
        <DialogHeader className="flex flex-col items-center gap-3">
          <div className="flex size-12 items-center justify-center rounded-full bg-primary/10">
            <Lock className="size-6 text-primary" />
          </div>
          <DialogTitle className="text-lg">Compte requis</DialogTitle>
          <DialogDescription className="text-sm leading-relaxed">
            Vous devez créer un compte pour sauvegarder votre progression et accéder
            à votre historique de sessions.
          </DialogDescription>
        </DialogHeader>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link href="/connexion" className="w-full sm:w-auto">
            <Button variant="outline" className="w-full">
              Se connecter
            </Button>
          </Link>
          <Link href="/inscription" className="w-full sm:w-auto">
            <Button className="w-full">
              S&apos;inscrire
            </Button>
          </Link>
        </div>
      </DialogContent>
    </Dialog>
  )
}
