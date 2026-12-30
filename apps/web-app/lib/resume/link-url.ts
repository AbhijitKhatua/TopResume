/**
 * Turns whatever the user typed into a full http(s) address, which is what
 * browsers need to autolink and what the PDF export turns into an anchor href.
 * A missing scheme is filled in, so `github.com/jane` is as good as the full URL.
 *
 * Returns "" for blank input and null when it can't be a web address.
 */
export function toLinkUrl(raw: string): string | null {
  const value = raw.trim()
  if (!value) return ""

  const hasScheme = /^https?:\/\//i.test(value)
  const candidate = hasScheme ? value : `https://${value}`
  try {
    const { hostname, username } = new URL(candidate)
    // Without an explicit scheme, `new URL` accepts nearly anything: insist on a
    // dotted host, and don't mistake an email address for a site.
    if (!hasScheme && (username || !/[^.]\.[^.]/.test(hostname))) return null
    return candidate
  } catch {
    return null
  }
}
