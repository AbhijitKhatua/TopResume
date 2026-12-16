import { eq } from "drizzle-orm"
import { headers } from "next/headers"
import { type NextRequest, NextResponse } from "next/server"

import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { linkedinImport } from "@/lib/db/schema"
import { fetchLinkedInProfile, ProfileProviderError } from "@/lib/linkedin/enrichlayer"
import { normalizeLinkedInProfileUrl } from "@/lib/linkedin/types"

export const dynamic = "force-dynamic"
// Uncached provider lookups can take tens of seconds.
export const maxDuration = 90

const ALREADY_USED = "You've already used your LinkedIn import. Edit the imported sections by hand instead."

async function requireUserId(): Promise<string | null> {
  const session = await auth.api.getSession({ headers: await headers() })
  return session?.user?.id ?? null
}

// Whether this user has already used their one import.
export async function GET() {
  const userId = await requireUserId()
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const rows = await db
    .select({ createdAt: linkedinImport.createdAt })
    .from(linkedinImport)
    .where(eq(linkedinImport.userId, userId))
    .limit(1)
  return NextResponse.json({ used: rows.length > 0, importedAt: rows[0]?.createdAt ?? null })
}

// Fetch a LinkedIn profile by URL and return it in our provider-neutral shape.
// Signed-in users only, once per user: every call spends a paid provider credit.
export async function POST(request: NextRequest) {
  const userId = await requireUserId()
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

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

  // Claim the user's single import slot atomically, before spending a credit.
  // Concurrent requests race on the primary key; only one insert wins.
  const claimed = await db
    .insert(linkedinImport)
    .values({ userId, profileUrl })
    .onConflictDoNothing({ target: linkedinImport.userId })
    .returning({ userId: linkedinImport.userId })
  if (claimed.length === 0) return NextResponse.json({ error: ALREADY_USED }, { status: 409 })

  try {
    const profile = await fetchLinkedInProfile(profileUrl)
    return NextResponse.json({ profile })
  } catch (error) {
    // Nothing was imported, so give the slot back and let the user retry.
    await db
      .delete(linkedinImport)
      .where(eq(linkedinImport.userId, userId))
      .catch((e: unknown) => console.error("[linkedin-import] failed to release import slot", e))

    if (error instanceof ProfileProviderError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    console.error("[linkedin-import] unexpected error", error)
    return NextResponse.json({ error: "Import failed. Try again later." }, { status: 500 })
  }
}
