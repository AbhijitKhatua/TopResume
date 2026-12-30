"use client"

import { Check, CloudOff, Loader2 } from "lucide-react"

import { useResumeSync } from "@/lib/resume/sync-context"

export function SaveStatus() {
  const { status, flush } = useResumeSync()

  if (status === "idle") return null

  const content = {
    loading: { icon: <Loader2 className="size-3.5 animate-spin" />, label: "Loading…", cls: "text-muted-foreground" },
    saving: { icon: <Loader2 className="size-3.5 animate-spin" />, label: "Saving…", cls: "text-muted-foreground" },
    saved: { icon: <Check className="size-3.5" />, label: "Saved", cls: "text-muted-foreground" },
    error: { icon: <CloudOff className="size-3.5 shrink-0" />, label: "Save failed", cls: "text-destructive" },
    "load-error": {
      icon: <CloudOff className="size-3.5 shrink-0" />,
      label: "Load failed, not saving",
      cls: "text-destructive",
    },
  }[status]

  const recovery = {
    error: { label: "Retry", onClick: () => void flush() },
    "load-error": { label: "Reload", onClick: () => window.location.reload() },
  }
  const action = status === "error" || status === "load-error" ? recovery[status] : null

  return (
    <span className={`flex items-center gap-1.5 text-xs ${content.cls}`} data-no-print>
      <span className="flex items-center gap-1.5" aria-live="polite">
        {content.icon}
        {content.label}
      </span>
      {action && (
        <button type="button" onClick={action.onClick} className="font-medium underline underline-offset-4">
          {action.label}
        </button>
      )}
    </span>
  )
}
