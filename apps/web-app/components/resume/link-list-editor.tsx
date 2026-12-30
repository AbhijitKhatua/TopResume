"use client"

import * as React from "react"
import { Plus, X } from "lucide-react"

import { useResumeDispatch, useResumeState } from "@/lib/resume/context"
import { toLinkUrl } from "@/lib/resume/link-url"
import { Button } from "@workspace/ui/components/button"
import { FieldDescription } from "@workspace/ui/components/field"
import { Input } from "@workspace/ui/components/input"

export function LinkListEditor() {
  const { personal } = useResumeState()
  const dispatch = useResumeDispatch()
  // A half-typed address is always invalid, so hold the error until focus leaves.
  const [editingId, setEditingId] = React.useState<string | null>(null)

  function handleUrlBlur(id: string, raw: string) {
    setEditingId(null)
    const url = toLinkUrl(raw)
    if (url !== null && url !== raw) dispatch({ type: "UPDATE_LINK", id, patch: { url } })
  }

  return (
    <div className="flex flex-col items-start gap-2">
      {personal.links.map((link) => {
        const invalid = editingId !== link.id && toLinkUrl(link.url) === null
        const errorId = `link-error-${link.id}`
        return (
          <div key={link.id} className="flex w-full flex-col gap-1">
            <div className="flex items-center gap-1.5">
              <Input
                type="text"
                value={link.label}
                onChange={(e) => dispatch({ type: "UPDATE_LINK", id: link.id, patch: { label: e.target.value } })}
                placeholder="GitHub"
                aria-label="Link label"
                className="w-24 shrink-0"
                maxLength={100}
              />
              <Input
                type="text"
                inputMode="url"
                autoCapitalize="none"
                spellCheck={false}
                value={link.url}
                onChange={(e) => dispatch({ type: "UPDATE_LINK", id: link.id, patch: { url: e.target.value } })}
                onFocus={() => setEditingId(link.id)}
                onBlur={(e) => handleUrlBlur(link.id, e.target.value)}
                placeholder="github.com/jane"
                aria-label="Link address"
                aria-invalid={invalid}
                aria-describedby={invalid ? errorId : undefined}
                className="flex-1"
                maxLength={500}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="text-muted-foreground hover:text-destructive"
                aria-label={`Remove ${link.label || "link"}`}
                onClick={() => dispatch({ type: "REMOVE_LINK", id: link.id })}
              >
                <X className="size-3.5" />
              </Button>
            </div>
            {invalid && (
              <FieldDescription id={errorId} className="text-destructive">
                That doesn&apos;t look like a web address. Try something like github.com/jane.
              </FieldDescription>
            )}
          </div>
        )
      })}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="text-muted-foreground"
        onClick={() => dispatch({ type: "ADD_LINK" })}
      >
        <Plus className="size-3.5" />
        Add link
      </Button>
    </div>
  )
}
