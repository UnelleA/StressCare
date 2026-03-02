"use client"

import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from "react"
import type { User } from "./types"

interface AuthContextType {
  user: User | null
  isLoading: boolean
  login: (email: string, password: string) => Promise<boolean>
  register: (email: string, password: string, name?: string) => Promise<boolean>
  logout: () => void
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

// Simple in-memory user store (for demonstration / soutenance)
const STORAGE_KEY = "stresscare_users"
const SESSION_KEY = "stresscare_session"

function getUsers(): Array<{ email: string; password: string; name?: string; id: string }> {
  if (typeof window === "undefined") return []
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]")
  } catch {
    return []
  }
}

function saveUsers(users: Array<{ email: string; password: string; name?: string; id: string }>) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(users))
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    // Restore session on mount
    try {
      const session = localStorage.getItem(SESSION_KEY)
      if (session) {
        setUser(JSON.parse(session))
      }
    } catch {
      // ignore
    }
    setIsLoading(false)
  }, [])

  const login = useCallback(async (email: string, password: string): Promise<boolean> => {
    const users = getUsers()
    const found = users.find((u) => u.email === email && u.password === password)
    if (found) {
      const userData: User = { id: found.id, email: found.email, name: found.name }
      setUser(userData)
      localStorage.setItem(SESSION_KEY, JSON.stringify(userData))
      return true
    }
    return false
  }, [])

  const register = useCallback(async (email: string, password: string, name?: string): Promise<boolean> => {
    const users = getUsers()
    if (users.find((u) => u.email === email)) {
      return false
    }
    const newUser = { id: crypto.randomUUID(), email, password, name: name || email.split("@")[0] }
    users.push(newUser)
    saveUsers(users)
    const userData: User = { id: newUser.id, email: newUser.email, name: newUser.name }
    setUser(userData)
    localStorage.setItem(SESSION_KEY, JSON.stringify(userData))
    return true
  }, [])

  const logout = useCallback(() => {
    setUser(null)
    localStorage.removeItem(SESSION_KEY)
  }, [])

  return (
    <AuthContext.Provider value={{ user, isLoading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}
