// Simple session history store (localStorage-backed for demo)
import type { SessionData } from "./types"

const HISTORY_KEY = "stresscare_history"

export function getSessions(userId: string): SessionData[] {
  if (typeof window === "undefined") return []
  try {
    const all: SessionData[] = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]")
    return all.filter((s) => s.userId === userId).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
  } catch {
    return []
  }
}

export function saveSession(session: SessionData): void {
  if (typeof window === "undefined") return
  try {
    const all: SessionData[] = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]")
    const idx = all.findIndex((s) => s.id === session.id)
    if (idx >= 0) {
      all[idx] = session
    } else {
      all.push(session)
    }
    localStorage.setItem(HISTORY_KEY, JSON.stringify(all))
  } catch {
    // ignore
  }
}

export function deleteSession(sessionId: string): void {
  if (typeof window === "undefined") return
  try {
    const all: SessionData[] = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]")
    const filtered = all.filter((s) => s.id !== sessionId)
    localStorage.setItem(HISTORY_KEY, JSON.stringify(filtered))
  } catch { /* ignore */ }
}

export function exportSessionsAsJSON(userId: string): void {
  const sessions = getSessions(userId)
  const blob = new Blob([JSON.stringify(sessions, null, 2)], { type: "application/json" })
  const url  = URL.createObjectURL(blob)
  const a    = document.createElement("a")
  a.href     = url
  a.download = `stresscare_historique_${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}

export function clearAllSessions(userId: string): void {
  if (typeof window === "undefined") return
  try {
    const all: SessionData[] = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]")
    const filtered = all.filter((s) => s.userId !== userId)
    localStorage.setItem(HISTORY_KEY, JSON.stringify(filtered))
  } catch { /* ignore */ }
}
