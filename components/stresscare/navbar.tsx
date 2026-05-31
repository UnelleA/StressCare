"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/lib/auth-context"
import { HeartPulse, Menu, X, LogOut, User, Sun, Moon } from "lucide-react"
import { useState, useEffect } from "react"
import { cn } from "@/lib/utils"

const NAV_LINKS = [
  { href: "/",          label: "Accueil"    },
  { href: "/parcours",  label: "Parcours"   },
  { href: "/historique", label: "Historique" },
]

export function Navbar() {
  const { user, logout } = useAuth()
  const pathname          = usePathname()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [dark, setDark]             = useState(false)

  useEffect(() => {
    const stored = localStorage.getItem("stresscare_theme")
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches
    const isDark = stored === "dark" || (!stored && prefersDark)
    setDark(isDark)
    document.documentElement.classList.toggle("dark", isDark)
  }, [])

  const toggleTheme = () => {
    const next = !dark
    setDark(next)
    document.documentElement.classList.toggle("dark", next)
    localStorage.setItem("stresscare_theme", next ? "dark" : "light")
  }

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
              <Button variant="ghost" size="sm" className={cn("text-sm", pathname === link.href && "bg-secondary text-foreground font-semibold")}>
                {link.label}
              </Button>
            </Link>
          ))}

          <div className="mx-2 h-5 w-px bg-border" aria-hidden="true" />

          {/* Toggle thème */}
          <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label={dark ? "Passer en mode clair" : "Passer en mode sombre"} className="text-muted-foreground hover:text-foreground">
            {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </Button>

          {user ? (
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1.5">
                <User className="size-3.5 text-muted-foreground" />
                <span className="text-xs font-medium text-foreground">
                  {user.firstName ? `${user.firstName} ${user.lastName}` : user.email}
                </span>
              </div>
              <Button variant="ghost" size="sm" onClick={logout} className="text-muted-foreground hover:text-foreground" aria-label="Se déconnecter">
                <LogOut className="size-4" />
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link href="/connexion"><Button variant="ghost" size="sm">Se connecter</Button></Link>
              <Link href="/inscription"><Button size="sm">S&apos;inscrire</Button></Link>
            </div>
          )}
        </nav>

        {/* Mobile toggle */}
        <div className="flex items-center gap-1 md:hidden">
          <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label="Changer le thème">
            {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </Button>
          <Button variant="ghost" size="icon" onClick={() => setMobileOpen((o) => !o)} aria-label="Menu de navigation">
            {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </Button>
        </div>
      </div>

      {/* Mobile nav */}
      {mobileOpen && (
        <div className="border-t bg-card px-4 py-3 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Navigation mobile">
            {NAV_LINKS.map((link) => (
              <Link key={link.href} href={link.href} onClick={() => setMobileOpen(false)}>
                <Button variant="ghost" size="sm" className={cn("w-full justify-start text-sm", pathname === link.href && "bg-secondary font-semibold")}>
                  {link.label}
                </Button>
              </Link>
            ))}
            <div className="my-2 h-px bg-border" />
            {user ? (
              <div className="flex flex-col gap-2">
                <p className="text-xs text-muted-foreground px-2">{user.firstName ? `${user.firstName} ${user.lastName}` : user.email}</p>
                <Button variant="ghost" size="sm" onClick={() => { logout(); setMobileOpen(false) }} className="w-full justify-start text-muted-foreground gap-2">
                  <LogOut className="size-4" /> Se déconnecter
                </Button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <Link href="/connexion" onClick={() => setMobileOpen(false)}><Button variant="ghost" size="sm" className="w-full justify-start">Se connecter</Button></Link>
                <Link href="/inscription" onClick={() => setMobileOpen(false)}><Button size="sm" className="w-full">S&apos;inscrire</Button></Link>
              </div>
            )}
          </nav>
        </div>
      )}
    </header>
  )
}
