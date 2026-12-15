/**
 * Provider-neutral shape of an imported LinkedIn profile. The API route maps
 * whatever the upstream provider returns onto this, so the client never sees
 * vendor field names and the provider can be swapped in one place.
 */

export interface ProfileDate {
  year: number
  /** 1-12, when known. */
  month?: number
}

export interface ProfileExperience {
  title: string
  company: string
  location: string
  description: string
  start: ProfileDate | null
  /** null means "Present" (or unknown when `start` is null too). */
  end: ProfileDate | null
}

export interface ProfileEducation {
  school: string
  degree: string
  fieldOfStudy: string
  description: string
  start: ProfileDate | null
  end: ProfileDate | null
}

export interface ProfileCertification {
  name: string
  authority: string
  start: ProfileDate | null
}

export interface LinkedInProfile {
  profileUrl: string
  firstName: string
  lastName: string
  headline: string
  summary: string
  location: string
  experiences: ProfileExperience[]
  education: ProfileEducation[]
  skills: string[]
  certifications: ProfileCertification[]
  languages: string[]
}

/**
 * Accepts `linkedin.com/in/<id>` in any of its common forms (with or without
 * scheme, `www.`, country subdomain, trailing path or query) and returns the
 * canonical `https://www.linkedin.com/in/<id>/`, or null when it isn't a
 * personal profile URL.
 */
export function normalizeLinkedInProfileUrl(input: string): string | null {
  const trimmed = input.trim()
  if (!trimmed) return null
  let url: URL
  try {
    url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`)
  } catch {
    return null
  }
  const host = url.hostname.toLowerCase()
  if (host !== "linkedin.com" && !host.endsWith(".linkedin.com")) return null
  const match = url.pathname.match(/^\/in\/([^/]+)\/?/)
  if (!match?.[1]) return null
  return `https://www.linkedin.com/in/${match[1]}/`
}
