import { headers } from "next/headers"
import { type NextRequest, NextResponse } from "next/server"

import { auth } from "@/lib/auth"
import { fetchLinkedInProfile, ProfileProviderError } from "@/lib/linkedin/enrichlayer"
import { normalizeLinkedInProfileUrl } from "@/lib/linkedin/types"

export const dynamic = "force-dynamic"
// Uncached provider lookups can take tens of seconds.
export const maxDuration = 90

// Fetch a LinkedIn profile by URL and return it in our provider-neutral shape.
// Signed-in users only: every call spends a paid provider credit.
export async function POST(request: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }

  const raw = typeof body === "object" && body !== null ? (body as { url?: unknown }).url : undefined
  const profileUrl = typeof raw === "string" ? normalizeLinkedInProfileUrl(raw) : null
  if (!profileUrl) {
    return NextResponse.json(
      { error: "Enter a LinkedIn profile URL like https://www.linkedin.com/in/your-name" },
      { status: 400 },
    )
  }

  try {
    const profile = await fetchLinkedInProfile(profileUrl)
    return NextResponse.json({ profile })
  } catch (error) {
    if (error instanceof ProfileProviderError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    console.error("[linkedin-import] unexpected error", error)
    return NextResponse.json({ error: "Import failed. Try again later." }, { status: 500 })
  }
}
