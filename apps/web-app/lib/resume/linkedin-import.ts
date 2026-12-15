import type { JSONContent } from "@tiptap/core"

import type { LinkedInProfile, ProfileDate } from "@/lib/linkedin/types"
import type { Block, ContentElement, LinkItem } from "./types"
import { MAX_ELEMENTS_PER_BLOCK } from "./types"

/** Matches the Summary textarea's `maxLength` in personal-form.tsx. */
const SUMMARY_MAX = 150

/** What an import contributes; applied append-only by the IMPORT_PROFILE action. */
export interface ProfileImport {
  /** Only filled into personal fields that are currently empty. */
  personal: {
    firstName: string
    lastName: string
    title: string
    location: string
    summary: string
  }
  /** Added unless a link with the same URL already exists. */
  links: LinkItem[]
  /** Appended after the existing blocks. */
  blocks: Block[]
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

function formatDate(date: ProfileDate): string {
  return date.month ? `${MONTHS[date.month - 1]} ${date.year}` : String(date.year)
}

function formatRange(start: ProfileDate | null, end: ProfileDate | null, openEnded: boolean): string {
  if (!start) return end ? formatDate(end) : ""
  const to = end ? formatDate(end) : openEnded ? "Present" : ""
  const from = formatDate(start)
  return to && to !== from ? `${from} – ${to}` : from
}

function text(value: string, marks?: JSONContent["marks"]): JSONContent {
  return marks ? { type: "text", text: value, marks } : { type: "text", text: value }
}

function paragraph(...content: JSONContent[]): JSONContent {
  return content.length ? { type: "paragraph", content } : { type: "paragraph" }
}

const BULLET = /^\s*(?:[-•*▪●◦–]|\d+[.)])\s+/

// LinkedIn descriptions are plain text with newlines; lines that start with a
// bullet glyph become a bullet list, everything else stays a paragraph.
function descriptionNodes(description: string): JSONContent[] {
  const nodes: JSONContent[] = []
  let bullets: string[] = []
  const flush = () => {
    if (!bullets.length) return
    nodes.push({
      type: "bulletList",
      content: bullets.map((b) => ({ type: "listItem", content: [paragraph(text(b))] })),
    })
    bullets = []
  }
  for (const line of description.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed) {
      flush()
      continue
    }
    if (BULLET.test(trimmed)) {
      bullets.push(trimmed.replace(BULLET, ""))
    } else {
      flush()
      nodes.push(paragraph(text(trimmed)))
    }
  }
  flush()
  return nodes
}

function element(content: JSONContent[], tag?: string): ContentElement {
  return {
    id: crypto.randomUUID(),
    contentJSON: { type: "doc", content: content.length ? content : [paragraph()] },
    ...(tag ? { tag } : {}),
  }
}

function heading(value: string): JSONContent {
  return { type: "heading", attrs: { level: 3 }, content: [text(value)] }
}

const italic = [{ type: "italic" }]

function block(title: string, elements: ContentElement[]): Block {
  return {
    id: crypto.randomUUID(),
    title,
    width: "full",
    align: "left",
    elements: elements.slice(0, MAX_ELEMENTS_PER_BLOCK),
  }
}

function truncate(value: string, max: number): string {
  if (value.length <= max) return value
  const cut = value.slice(0, max - 1)
  const lastSpace = cut.lastIndexOf(" ")
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`
}

export function profileToImport(profile: LinkedInProfile): ProfileImport {
  const blocks: Block[] = []

  // The personal Summary field is capped; keep the full "About" text as its
  // own section when it doesn't fit, so nothing is silently dropped.
  const summary = profile.summary.replace(/\s+/g, " ").trim()
  if (summary.length > SUMMARY_MAX) {
    blocks.push(block("About", [element(descriptionNodes(profile.summary))]))
  }

  if (profile.experiences.length) {
    blocks.push(
      block(
        "Work Experience",
        profile.experiences.map((exp) => {
          const sub = [exp.company, exp.location].filter(Boolean).join(" · ")
          return element(
            [
              heading(exp.title || exp.company),
              ...(exp.title && sub ? [paragraph(text(sub, italic))] : []),
              ...descriptionNodes(exp.description),
            ],
            formatRange(exp.start, exp.end, true),
          )
        }),
      ),
    )
  }

  if (profile.education.length) {
    blocks.push(
      block(
        "Education",
        profile.education.map((edu) => {
          const degree = [edu.degree, edu.fieldOfStudy].filter(Boolean).join(", ")
          return element(
            [
              heading(edu.school || degree),
              ...(edu.school && degree ? [paragraph(text(degree, italic))] : []),
              ...descriptionNodes(edu.description),
            ],
            formatRange(edu.start, edu.end, false),
          )
        }),
      ),
    )
  }

  if (profile.certifications.length) {
    blocks.push(
      block(
        "Certifications",
        profile.certifications.map((cert) =>
          element(
            [paragraph(text(cert.name, [{ type: "bold" }]), ...(cert.authority ? [text(` · ${cert.authority}`)] : []))],
            cert.start ? formatDate(cert.start) : undefined,
          ),
        ),
      ),
    )
  }

  if (profile.skills.length) {
    blocks.push(block("Skills", [element([paragraph(text(profile.skills.join(" · ")))])]))
  }

  if (profile.languages.length) {
    blocks.push(block("Languages", [element([paragraph(text(profile.languages.join(" · ")))])]))
  }

  return {
    personal: {
      firstName: profile.firstName,
      lastName: profile.lastName,
      title: profile.headline,
      location: profile.location,
      summary: truncate(summary, SUMMARY_MAX),
    },
    links: [{ id: crypto.randomUUID(), label: "LinkedIn", url: profile.profileUrl }],
    blocks,
  }
}
