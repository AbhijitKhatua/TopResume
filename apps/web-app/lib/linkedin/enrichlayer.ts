import type {
  LinkedInProfile,
  ProfileCertification,
  ProfileDate,
  ProfileEducation,
  ProfileExperience,
} from "./types"

/**
 * Enrich Layer person-profile API (Proxycurl-compatible successor).
 * Docs: https://enrichlayer.com/docs/api/v2 — GET /api/v2/profile, Bearer auth.
 * Costs 1 credit per successful request; `use_cache=if-present` avoids the
 * extra freshness credit that the default `if-recent` charges.
 *
 * Server-only: reads ENRICHLAYER_API_KEY. Never import from a client component.
 */
const ENDPOINT = "https://enrichlayer.com/api/v2/profile"
const TIMEOUT_MS = 60_000

export class ProfileProviderError extends Error {
  constructor(
    message: string,
    /** HTTP status to surface to our client. */
    readonly status: number,
  ) {
    super(message)
  }
}

// Only the fields we read; everything is nullable upstream.
interface ELDate {
  day?: number | null
  month?: number | null
  year?: number | null
}
interface ELExperience {
  starts_at?: ELDate | null
  ends_at?: ELDate | null
  company?: string | null
  title?: string | null
  description?: string | null
  location?: string | null
}
interface ELEducation {
  starts_at?: ELDate | null
  ends_at?: ELDate | null
  field_of_study?: string | null
  degree_name?: string | null
  school?: string | null
  description?: string | null
}
interface ELCertification {
  starts_at?: ELDate | null
  name?: string | null
  authority?: string | null
}
interface ELProfile {
  first_name?: string | null
  last_name?: string | null
  full_name?: string | null
  headline?: string | null
  occupation?: string | null
  summary?: string | null
  city?: string | null
  state?: string | null
  country_full_name?: string | null
  location_str?: string | null
  experiences?: ELExperience[] | null
  education?: ELEducation[] | null
  skills?: string[] | null
  certifications?: ELCertification[] | null
  languages?: string[] | null
}

const str = (value: string | null | undefined) => (value ?? "").trim()

function toDate(date: ELDate | null | undefined): ProfileDate | null {
  if (!date?.year) return null
  return date.month ? { year: date.year, month: date.month } : { year: date.year }
}

function mapProfile(profileUrl: string, raw: ELProfile): LinkedInProfile {
  let firstName = str(raw.first_name)
  let lastName = str(raw.last_name)
  if (!firstName && !lastName && raw.full_name) {
    const [first = "", ...rest] = str(raw.full_name).split(/\s+/)
    firstName = first
    lastName = rest.join(" ")
  }

  const location =
    str(raw.location_str) ||
    [raw.city, raw.state, raw.country_full_name].map(str).filter(Boolean).join(", ")

  const experiences: ProfileExperience[] = (raw.experiences ?? [])
    .map((e) => ({
      title: str(e.title),
      company: str(e.company),
      location: str(e.location),
      description: str(e.description),
      start: toDate(e.starts_at),
      end: toDate(e.ends_at),
    }))
    .filter((e) => e.title || e.company)

  const education: ProfileEducation[] = (raw.education ?? [])
    .map((e) => ({
      school: str(e.school),
      degree: str(e.degree_name),
      fieldOfStudy: str(e.field_of_study),
      description: str(e.description),
      start: toDate(e.starts_at),
      end: toDate(e.ends_at),
    }))
    .filter((e) => e.school || e.degree)

  const certifications: ProfileCertification[] = (raw.certifications ?? [])
    .map((c) => ({ name: str(c.name), authority: str(c.authority), start: toDate(c.starts_at) }))
    .filter((c) => c.name)

  return {
    profileUrl,
    firstName,
    lastName,
    headline: str(raw.headline) || str(raw.occupation),
    summary: str(raw.summary),
    location,
    experiences,
    education,
    skills: (raw.skills ?? []).map((s) => s.trim()).filter(Boolean),
    certifications,
    languages: (raw.languages ?? []).map((s) => s.trim()).filter(Boolean),
  }
}

export function isProfileProviderConfigured(): boolean {
  return Boolean(process.env.ENRICHLAYER_API_KEY)
}

/** `profileUrl` must already be normalized (see `normalizeLinkedInProfileUrl`). */
export async function fetchLinkedInProfile(profileUrl: string): Promise<LinkedInProfile> {
  const apiKey = process.env.ENRICHLAYER_API_KEY
  if (!apiKey) throw new ProfileProviderError("LinkedIn import is not configured on this server.", 503)

  const url = new URL(ENDPOINT)
  url.searchParams.set("profile_url", profileUrl)
  url.searchParams.set("use_cache", "if-present")
  url.searchParams.set("fallback_to_cache", "on-error")
  url.searchParams.set("skills", "include")

  let res: Response
  try {
    res = await fetch(url, {
      headers: { Authorization: `Bearer ${apiKey}` },
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch {
    throw new ProfileProviderError("Couldn't reach the LinkedIn data provider. Try again.", 504)
  }

  if (res.ok) return mapProfile(profileUrl, (await res.json()) as ELProfile)

  switch (res.status) {
    case 404:
      throw new ProfileProviderError("No public LinkedIn profile found at that URL.", 404)
    case 400:
      throw new ProfileProviderError("That LinkedIn URL wasn't accepted.", 400)
    case 429:
      throw new ProfileProviderError("Too many imports right now. Wait a minute and try again.", 429)
    case 401:
    case 403:
      // Bad key or out of credits: an operator problem, not the user's.
      console.error(`[linkedin-import] provider rejected the API key (${res.status})`)
      throw new ProfileProviderError("LinkedIn import is temporarily unavailable.", 503)
    default:
      console.error(`[linkedin-import] provider error ${res.status}`)
      throw new ProfileProviderError("The LinkedIn data provider failed. Try again later.", 502)
  }
}
