"use client"

import { Loader2 } from "lucide-react"
import * as React from "react"

import type { LinkedInProfile } from "@/lib/linkedin/types"
import { normalizeLinkedInProfileUrl } from "@/lib/linkedin/types"
import { useResumeDispatch } from "@/lib/resume/context"
import { profileToImport } from "@/lib/resume/linkedin-import"
import { Button } from "@workspace/ui/components/button"
import { FieldDescription } from "@workspace/ui/components/field"
import { Input } from "@workspace/ui/components/input"
import { Popover, PopoverContent, PopoverTrigger } from "@workspace/ui/components/popover"
import { cn } from "@workspace/ui/lib/utils"

type Status =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "done"; message: string }

export function LinkedInImport({ className }: { className?: string }) {
  const dispatch = useResumeDispatch()
  const [open, setOpen] = React.useState(false)
  const [url, setUrl] = React.useState("")
  const [status, setStatus] = React.useState<Status>({ kind: "idle" })

  // null while unknown; checked each time the popover opens.
  const [used, setUsed] = React.useState<boolean | null>(null)

  const loading = status.kind === "loading"
  const normalized = normalizeLinkedInProfileUrl(url)
  const blocked = used === true

  async function checkUsed() {
    try {
      const res = await fetch("/api/linkedin", { cache: "no-store" })
      if (!res.ok) return
      const body = (await res.json()) as { used?: boolean }
      setUsed(Boolean(body.used))
    } catch {
      // Leave it unknown; the server still enforces the limit on POST.
    }
  }

  async function runImport() {
    if (!normalized || loading || blocked) return
    setStatus({ kind: "loading" })
    try {
      const res = await fetch("/api/linkedin", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: normalized }),
      })
      const body = (await res.json().catch(() => ({}))) as { profile?: LinkedInProfile; error?: string }
      if (res.status === 409) setUsed(true)
      if (!res.ok || !body.profile) {
        setStatus({ kind: "error", message: body.error ?? `Import failed (${res.status})` })
        return
      }
      const data = profileToImport(body.profile)
      dispatch({ type: "IMPORT_PROFILE", data })
      setUsed(true)
      const sections = data.blocks.length
      setStatus({
        kind: "done",
        message: sections
          ? `Added ${sections} section${sections === 1 ? "" : "s"} to the end of your resume. Empty personal fields were filled in; nothing was overwritten.`
          : "Filled in empty personal fields. The profile had no public experience or education to add.",
      })
    } catch {
      setStatus({ kind: "error", message: "Network error. Check your connection and try again." })
    }
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        // Keep the popover open while a (paid) request is in flight.
        if (!next && loading) return
        setOpen(next)
        if (next) {
          setStatus({ kind: "idle" })
          void checkUsed()
        }
      }}
    >
      <PopoverTrigger
        className={cn(
          "inline-flex h-8 items-center justify-center gap-1.5 rounded-md border px-3 text-xs font-medium",
          "hover:bg-secondary",
          className,
        )}
        data-no-print
      >
        <LinkedInGlyph className="size-3.5" />
        Import from LinkedIn
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80">
        <p className="text-xs text-muted-foreground">
          Paste a public LinkedIn profile URL. Imported sections are added to the end of your resume.
          You can import once per account.
        </p>
        <div className="flex items-center gap-1.5">
          <Input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault()
                void runImport()
              }
            }}
            placeholder="linkedin.com/in/your-name"
            aria-invalid={url.trim() !== "" && !normalized}
            className="h-7 flex-1 text-xs"
            disabled={loading || blocked}
            autoFocus
          />
          <Button
            type="button"
            size="sm"
            className="h-7 px-2 text-xs"
            disabled={!normalized || loading || blocked}
            onClick={() => void runImport()}
          >
            {loading ? <Loader2 className="size-3.5 animate-spin" /> : "Import"}
          </Button>
        </div>
        {loading && <FieldDescription>Fetching profile. This can take up to a minute…</FieldDescription>}
        {status.kind === "error" && <FieldDescription className="text-destructive">{status.message}</FieldDescription>}
        {status.kind === "done" && <FieldDescription>{status.message}</FieldDescription>}
        {blocked && status.kind === "idle" && (
          <FieldDescription>You&apos;ve already used your LinkedIn import on this account.</FieldDescription>
        )}
      </PopoverContent>
    </Popover>
  )
}

function LinkedInGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13ZM7.12 20.45H3.56V9h3.56v11.45ZM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0Z" />
    </svg>
  )
}
