"use client"

import type { ReactNode } from "react"

import { LinkedInImport } from "@/components/resume/linkedin-import"
import { LinkListEditor } from "@/components/resume/link-list-editor"
import { PhotoUpload } from "@/components/resume/photo-upload"
import { useResumeDispatch, useResumeState } from "@/lib/resume/context"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import { Textarea } from "@workspace/ui/components/textarea"

const SUMMARY_MAX_LENGTH = 150

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={htmlFor} className="text-xs text-muted-foreground">
        {label}
      </Label>
      {children}
    </div>
  )
}

export function PersonalForm() {
  const { personal } = useResumeState()
  const dispatch = useResumeDispatch()

  return (
    <div className="flex flex-col gap-4 p-4">
      <LinkedInImport className="self-start" />

      <div className="flex items-start gap-4">
        <PhotoUpload className="shrink-0" />

        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="First name" htmlFor="first-name">
              <Input
                id="first-name"
                autoComplete="given-name"
                type="text"
                value={personal.firstName}
                onChange={(e) => dispatch({ type: "SET_PERSONAL", patch: { firstName: e.target.value } })}
                placeholder="Jane"
              />
            </Field>
            <Field label="Last name" htmlFor="last-name">
              <Input
                id="last-name"
                autoComplete="family-name"
                type="text"
                value={personal.lastName}
                onChange={(e) => dispatch({ type: "SET_PERSONAL", patch: { lastName: e.target.value } })}
                placeholder="Doe"
              />
            </Field>
          </div>

          <Field label="Professional title" htmlFor="professional-title">
            <Input
              id="professional-title"
              autoComplete="organization-title"
              type="text"
              value={personal.title}
              onChange={(e) => dispatch({ type: "SET_PERSONAL", patch: { title: e.target.value } })}
              placeholder="Senior Product Designer"
            />
          </Field>
        </div>
      </div>

      <Field label="Email" htmlFor="email">
        <Input
          id="email"
          autoComplete="email"
          type="email"
          value={personal.email}
          onChange={(e) => dispatch({ type: "SET_PERSONAL", patch: { email: e.target.value } })}
          placeholder="jane@example.com"
        />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Phone" htmlFor="phone">
          <Input
            id="phone"
            autoComplete="tel"
            type="tel"
            value={personal.phone}
            onChange={(e) => dispatch({ type: "SET_PERSONAL", patch: { phone: e.target.value } })}
            placeholder="+1 555 0100"
          />
        </Field>
        <Field label="Location" htmlFor="location">
          <Input
            id="location"
            type="text"
            value={personal.location}
            onChange={(e) => dispatch({ type: "SET_PERSONAL", patch: { location: e.target.value } })}
            placeholder="New York, NY"
          />
        </Field>
      </div>

      <div role="group" aria-labelledby="links-label" className="flex flex-col gap-1.5">
        <span id="links-label" className="text-xs leading-none text-muted-foreground">
          Links
        </span>
        <LinkListEditor />
      </div>

      <Field label="Summary" htmlFor="summary">
        <Textarea
          id="summary"
          aria-describedby="summary-count"
          value={personal.summary}
          onChange={(e) => dispatch({ type: "SET_PERSONAL", patch: { summary: e.target.value } })}
          placeholder="Product designer with 8 years in fintech…"
          className="min-h-24 resize-none"
          maxLength={SUMMARY_MAX_LENGTH}
        />
        <span id="summary-count" className="self-end text-xs text-muted-foreground tabular-nums">
          {personal.summary.length}/{SUMMARY_MAX_LENGTH}
        </span>
      </Field>
    </div>
  )
}

