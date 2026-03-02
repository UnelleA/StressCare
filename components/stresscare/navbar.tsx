"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/lib/auth-context"
import { HeartPulse, Menu, X, LogOut, User } from "lucide-react"
import { useState } from "react"
import { cn } from "@/lib/utils"

const NAV_LINKS = [
  { href: "/", label: "Accueil" },
  { href: "/parcours", label: "Parcours" },
  { href: "/historique", label: "Historique" },
]

export function Navbar() {
  const { user, logout } = useAuth()
  const pathname = usePathname()
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <header className="sticky top-0 z-50 border-b bg-card/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2">
          <div className="flex size-8 items-center justify-center rounded-lg bg-primary">
            <HeartPulse className="size-4 text-primary-foreground" />
          </div>
          <span className="text-base font-bold text-foreground">StressCare</span>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-1 md:flex" aria-label="Navigation principale">
          {NAV_LINKS.map((link) => (
            <Link key={link.href} href={link.href}>
              <Button
                variant="ghost"
                size="sm"
                className={cn(
                  "text-sm",
                  pathname === link.href && "bg-secondary text-foreground font-semibold"
                )}
              >
                {link.label}
              </Button>
            </Link>
          ))}

          <div className="mx-2 h-5 w-px bg-border" aria-hidden="true" />

          {user ? (
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1.5">
                <User className="size-3.5 text-muted-foreground" />
                <span className="text-xs font-medium text-foreground">
                  {user.name || user.email}
                </span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={logout}
                className="text-muted-foreground hover:text-foreground"
                aria-label="Se deconnecter"
              >
                <LogOut className="size-4" />
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link href="/connexion">
                <Button variant="ghost" size="sm">Se connecter</Button>
              </Link>
              <Link href="/inscription">
                <Button size="sm">S{"'"}inscrire</Button>
              </Link>
            </div>
          )}
        </nav>

        {/* Mobile burger */}
        <Button
          variant="ghost"
          size="sm"
          className="md:hidden"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Menu"
        >
          {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
        </Button>
      </div>

      {/* Mobile menu */}
      {mobileOpen && (
        <nav className="flex flex-col border-t bg-card px-4 py-3 md:hidden" aria-label="Navigation mobile">
          {NAV_LINKS.map((link) => (
            <Link key={link.href} href={link.href} onClick={() => setMobileOpen(false)}>
              <Button
                variant="ghost"
                className={cn(
                  "w-full justify-start text-sm",
                  pathname === link.href && "bg-secondary text-foreground font-semibold"
                )}
              >
                {link.label}
              </Button>
            </Link>
          ))}

          <div className="my-2 h-px bg-border" aria-hidden="true" />

          {user ? (
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2 px-3 py-2">
                <User className="size-4 text-muted-foreground" />
                <span className="text-sm font-medium text-foreground">
                  {user.name || user.email}
                </span>
              </div>
              <Button
                variant="ghost"
                className="w-full justify-start gap-2 text-sm text-muted-foreground"
                onClick={() => {
                  logout()
                  setMobileOpen(false)
                }}
              >
                <LogOut className="size-4" />
                Se deconnecter
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              <Link href="/connexion" onClick={() => setMobileOpen(false)}>
                <Button variant="ghost" className="w-full justify-start text-sm">
                  Se connecter
                </Button>
              </Link>
              <Link href="/inscription" onClick={() => setMobileOpen(false)}>
                <Button className="w-full justify-start text-sm">
                  S{"'"}inscrire
                </Button>
              </Link>
            </div>
          )}
        </nav>
      )}
    </header>
  )
}
