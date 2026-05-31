"use client"

import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from "react"
import type { User, StoredUser } from "./types"
import { hashPassword, verifyPassword } from "./crypto"

interface AuthContextType {
  user: User | null
  isLoading: boolean
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>
  register: (data: RegisterData) => Promise<{ success: boolean; error?: string; devVerifyUrl?: string }>
  logout: () => void
  verifyEmail: (token: string) => Promise<boolean>
  requestPasswordReset: (email: string) => Promise<boolean>
  resetPassword: (token: string, newPassword: string) => Promise<boolean>
  updateUser: (updates: Partial<Pick<User, "firstName" | "lastName">>) => void
}

export interface RegisterData {
  email: string
  password: string
  firstName: string
  lastName: string
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

const STORAGE_KEY = "stresscare_users_v2"
const SESSION_KEY = "stresscare_session_v2"

function getStoredUsers(): StoredUser[] {
  if (typeof window === "undefined") return []
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]")
  } catch {
    return []
  }
}

function saveStoredUsers(users: StoredUser[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(users))
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser]       = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    try {
      const session = localStorage.getItem(SESSION_KEY)
      if (session) setUser(JSON.parse(session))
    } catch { /* ignore */ }
    setIsLoading(false)
  }, [])

  // ── Connexion ───────────────────────────────────────────────────────────────
  const login = useCallback(async (
    email: string,
    password: string
  ): Promise<{ success: boolean; error?: string }> => {
    const users = getStoredUsers()
    const found = users.find((u) => u.email.toLowerCase() === email.toLowerCase())

    if (!found) return { success: false, error: "Aucun compte trouvé avec cet email." }

    const valid = await verifyPassword(password, found.passwordHash)
    if (!valid) return { success: false, error: "Mot de passe incorrect." }

    if (!found.emailVerified) {
      return { success: false, error: "Veuillez vérifier votre email avant de vous connecter." }
    }

    const userData: User = {
      id: found.id,
      email: found.email,
      firstName: found.firstName,
      lastName: found.lastName,
      emailVerified: found.emailVerified,
      createdAt: found.createdAt,
    }
    setUser(userData)
    localStorage.setItem(SESSION_KEY, JSON.stringify(userData))
    return { success: true }
  }, [])

  // ── Inscription ─────────────────────────────────────────────────────────────
  const register = useCallback(async (
    data: RegisterData
  ): Promise<{ success: boolean; error?: string }> => {
    const { email, password, firstName, lastName } = data
    const users = getStoredUsers()

    if (users.find((u) => u.email.toLowerCase() === email.toLowerCase())) {
      return { success: false, error: "Un compte avec cet email existe déjà." }
    }
    if (password.length < 8) {
      return { success: false, error: "Le mot de passe doit contenir au moins 8 caractères." }
    }
    if (!firstName.trim() || !lastName.trim()) {
      return { success: false, error: "Le prénom et le nom sont obligatoires." }
    }

    const passwordHash      = await hashPassword(password)
    const verificationToken = crypto.randomUUID().replace(/-/g, "")

    const newUser: StoredUser = {
      id: crypto.randomUUID(),
      email: email.toLowerCase().trim(),
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      passwordHash,
      emailVerified: false,
      verificationToken,
      createdAt: new Date().toISOString(),
    }

    users.push(newUser)
    saveStoredUsers(users)

    // Envoyer l'email de vérification via l'API
    let devVerifyUrl: string | undefined
    try {
      const res = await fetch("/api/auth/send-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: newUser.email,
          firstName: newUser.firstName,
          token: verificationToken,
        }),
      })
      const data = await res.json()
      // En mode dev (pas de clé Resend), l'API retourne le lien directement
      if (data.devMode && data.verifyUrl) {
        devVerifyUrl = data.verifyUrl
      }
    } catch (err) {
      console.warn("[Auth] Impossible d'envoyer l'email de vérification :", err)
    }

    return { success: true, devVerifyUrl }
  }, [])

  // ── Vérification email ──────────────────────────────────────────────────────
  const verifyEmail = useCallback(async (token: string): Promise<boolean> => {
    const users = getStoredUsers()
    const idx = users.findIndex((u) => u.verificationToken === token)
    if (idx === -1) return false

    users[idx].emailVerified = true
    users[idx].verificationToken = ""
    saveStoredUsers(users)

    const found = users[idx]
    const userData: User = {
      id: found.id,
      email: found.email,
      firstName: found.firstName,
      lastName: found.lastName,
      emailVerified: true,
      createdAt: found.createdAt,
    }
    setUser(userData)
    localStorage.setItem(SESSION_KEY, JSON.stringify(userData))
    return true
  }, [])

  // ── Demande de réinitialisation ─────────────────────────────────────────────
  const requestPasswordReset = useCallback(async (email: string): Promise<boolean> => {
    const users = getStoredUsers()
    const idx = users.findIndex((u) => u.email.toLowerCase() === email.toLowerCase())
    if (idx === -1) return true // Ne pas révéler si l'email existe

    const resetToken  = crypto.randomUUID().replace(/-/g, "")
    const resetExpiry = Date.now() + 3600000 // 1 heure

    users[idx].resetToken       = resetToken
    users[idx].resetTokenExpiry = resetExpiry
    saveStoredUsers(users)

    try {
      await fetch("/api/auth/send-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: users[idx].email,
          firstName: users[idx].firstName,
          token: resetToken,
        }),
      })
    } catch (err) {
      console.warn("[Auth] Impossible d'envoyer l'email de réinitialisation :", err)
    }
    return true
  }, [])

  // ── Réinitialisation du mot de passe ────────────────────────────────────────
  const resetPassword = useCallback(async (
    token: string,
    newPassword: string
  ): Promise<boolean> => {
    const users = getStoredUsers()
    const idx = users.findIndex(
      (u) => u.resetToken === token && u.resetTokenExpiry && u.resetTokenExpiry > Date.now()
    )
    if (idx === -1) return false
    if (newPassword.length < 8) return false

    users[idx].passwordHash     = await hashPassword(newPassword)
    users[idx].resetToken       = undefined
    users[idx].resetTokenExpiry = undefined
    saveStoredUsers(users)
    return true
  }, [])

  // ── Mise à jour profil ───────────────────────────────────────────────────────
  const updateUser = useCallback((updates: Partial<Pick<User, "firstName" | "lastName">>) => {
    if (!user) return
    const updated = { ...user, ...updates }
    setUser(updated)
    localStorage.setItem(SESSION_KEY, JSON.stringify(updated))

    const users = getStoredUsers()
    const idx = users.findIndex((u) => u.id === user.id)
    if (idx !== -1) {
      if (updates.firstName) users[idx].firstName = updates.firstName
      if (updates.lastName)  users[idx].lastName  = updates.lastName
      saveStoredUsers(users)
    }
  }, [user])

  // ── Déconnexion ─────────────────────────────────────────────────────────────
  const logout = useCallback(() => {
    setUser(null)
    localStorage.removeItem(SESSION_KEY)
  }, [])

  return (
    <AuthContext.Provider value={{
      user, isLoading,
      login, register, logout,
      verifyEmail, requestPasswordReset, resetPassword, updateUser,
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error("useAuth must be used within an AuthProvider")
  return context
}
