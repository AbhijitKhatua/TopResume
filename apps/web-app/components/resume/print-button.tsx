"use client"

import * as React from "react"
import { Printer } from "lucide-react"

import { useResumeState } from "@/lib/resume/context"
import { Button } from "@workspace/ui/components/button"

export function PrintButton() {
  const { personal } = useResumeState()
  const name = [personal.firstName, personal.lastName].map((part) => part.trim()).filter(Boolean).join(" ")

  // Browsers name the PDF after the page title. Swapping it on the print events,
  // rather than on click, covers Cmd/Ctrl+P as well.
  React.useEffect(() => {
    if (!name) return
    let original: string | null = null
    function onBeforePrint() {
      original ??= document.title
      document.title = `${name} - Resume`
    }
    function onAfterPrint() {
      if (original !== null) document.title = original
      original = null
    }
    window.addEventListener("beforeprint", onBeforePrint)
    window.addEventListener("afterprint", onAfterPrint)
    return () => {
      onAfterPrint()
      window.removeEventListener("beforeprint", onBeforePrint)
      window.removeEventListener("afterprint", onAfterPrint)
    }
  }, [name])

  return (
    <div data-no-print>
      <Button
        type="button"
        size="sm"
        className="gap-1.5"
        title="Opens the print dialog. Choose “Save as PDF” as the destination."
        onClick={() => window.print()}
      >
        <Printer className="size-4" />
        <span>
          <span className="max-md:sr-only">Download </span>PDF
        </span>
      </Button>
    </div>
  )
}
