"use client"

import * as React from "react"

import { useSession } from "@/lib/auth/client"
import { useResumeDispatch, useResumeState } from "./context"
import { createDefaultResumeData } from "./default-state"
import type { ResumeData } from "./types"

/**
 * `load-error`: the initial DB load failed. The local cache is shown, but
 * autosave stays off so it can't overwrite the real (unloaded) resume.
 */
export type SaveStatus = "idle" | "loading" | "saving" | "saved" | "error" | "load-error"

export interface ResumeSyncState {
  status: SaveStatus
  /** True once the initial DB load (or seed) has completed and it's safe to render. */
  ready: boolean
  /** Saves any pending edits now. Resolves to false if they couldn't be saved. */
  flush: () => Promise<boolean>
}

const SAVE_DEBOUNCE_MS = 1000
// Saves are queued, so a request that never settles would block every later one.
const SAVE_TIMEOUT_MS = 20_000

async function putResume(data: ResumeData): Promise<void> {
  const res = await fetch("/api/resume", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ data }),
    signal: AbortSignal.timeout(SAVE_TIMEOUT_MS),
  })
  if (!res.ok) throw new Error(`Save failed (${res.status})`)
}

/**
 * Syncs the resume with the database for the signed-in user.
 *
 * - On first load, the DB is the source of truth. If the user has no saved
 *   resume yet, the current (localStorage-hydrated) state is seeded into the DB.
 * - After the initial load, every change is autosaved (debounced). localStorage
 *   still runs in parallel as an instant local cache/offline fallback.
 */
export function useResumeDbSync(): ResumeSyncState {
  const state = useResumeState()
  const dispatch = useResumeDispatch()
  const { data: session, isPending } = useSession()

  const [status, setStatus] = React.useState<SaveStatus>("idle")
  const [ready, setReady] = React.useState(false)

  const loadedRef = React.useRef(false)
  // The LOAD_STATE/RESET we dispatch from the DB shouldn't immediately save back.
  const skipNextSaveRef = React.useRef(false)
  // The newest state, and the one the DB is known to hold. Every edit produces a
  // new object, so "are there unsaved edits" is just an identity check.
  const latestRef = React.useRef(state)
  const savedRef = React.useRef<ResumeData | null>(null)
  const queueRef = React.useRef<Promise<unknown>>(Promise.resolve())

  const userId = session?.user?.id

  // Initial load / seed. The DB is the source of truth: we do NOT seed from
  // localStorage (that could leak another account's resume) -- a user with no
  // saved resume gets a fresh default.
  React.useEffect(() => {
    if (isPending || !userId || loadedRef.current) return
    let cancelled = false
    setStatus("loading")
    ;(async () => {
      try {
        const res = await fetch("/api/resume")
        if (!res.ok) throw new Error(`Load failed (${res.status})`)
        const json = (await res.json()) as { data: ResumeData | null }
        if (cancelled) return

        skipNextSaveRef.current = true
        if (json.data) {
          dispatch({ type: "LOAD_STATE", data: json.data })
        } else {
          const fresh = createDefaultResumeData()
          dispatch({ type: "RESET", data: fresh })
          await putResume(fresh)
        }
        loadedRef.current = true
        if (!cancelled) {
          setReady(true)
          setStatus("saved")
        }
      } catch {
        // Don't trap the user on the loader if the DB is unreachable: show the
        // local cache instead. Leave `loadedRef` unset so autosave stays off --
        // the cache may be stale or a blank default, and saving it would
        // overwrite the user's real resume in the DB. Reloading retries.
        if (!cancelled) {
          setReady(true)
          setStatus("load-error")
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [isPending, userId, dispatch])

  // Saves the newest state if it isn't in the DB yet. Saves run one at a time so
  // a slow older request can't land after, and overwrite, a newer one.
  const flush = React.useCallback((): Promise<boolean> => {
    const run = queueRef.current.then(async () => {
      const data = latestRef.current
      if (!loadedRef.current || data === savedRef.current) return true
      setStatus("saving")
      try {
        await putResume(data)
        savedRef.current = data
        // Edits made while the request was in flight are still waiting to save.
        if (latestRef.current === data) setStatus("saved")
        return true
      } catch {
        setStatus("error")
        return false
      }
    })
    queueRef.current = run
    return run
  }, [])

  // Debounced autosave after the initial load.
  React.useEffect(() => {
    latestRef.current = state
    // Checked before `loadedRef`: seeding a new user's resume renders the RESET
    // while the first PUT is still running, and a flag left set until later
    // would swallow that user's first real edit.
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false
      savedRef.current = state
      return
    }
    if (!loadedRef.current) return
    setStatus("saving")
    const timeout = window.setTimeout(() => void flush(), SAVE_DEBOUNCE_MS)
    return () => window.clearTimeout(timeout)
  }, [state, flush])

  // The DB copy wins on the next load, so an edit that never reached it is lost.
  // Save early when the tab is hidden, retry when the connection returns, and
  // have the browser ask before closing on top of unsaved edits.
  React.useEffect(() => {
    function onVisibilityChange() {
      if (document.visibilityState === "hidden") void flush()
    }
    function onOnline() {
      void flush()
    }
    function onBeforeUnload(event: BeforeUnloadEvent) {
      if (loadedRef.current && latestRef.current !== savedRef.current) event.preventDefault()
    }
    document.addEventListener("visibilitychange", onVisibilityChange)
    window.addEventListener("online", onOnline)
    window.addEventListener("beforeunload", onBeforeUnload)
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange)
      window.removeEventListener("online", onOnline)
      window.removeEventListener("beforeunload", onBeforeUnload)
    }
  }, [flush])

  // If there's genuinely no user (shouldn't happen on the gated route), don't
  // block the UI forever waiting on a DB load that will never run.
  const effectiveReady = ready || (!isPending && !userId)

  return { status, ready: effectiveReady, flush }
}
