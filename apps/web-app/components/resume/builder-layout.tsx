"use client"

import * as React from "react"

import { BuilderSidebar } from "@/components/resume/builder-sidebar"
import { PrintButton } from "@/components/resume/print-button"
import { ResumeLoading } from "@/components/resume/resume-loading"
import { ResumePreview } from "@/components/resume/resume-preview"
import { SaveStatus } from "@/components/resume/save-status"
import { WordButton } from "@/components/resume/word-button"
import Image from "next/image"
import { useResumeSync } from "@/lib/resume/sync-context"
import { cn } from "@workspace/ui/lib/utils"
import logo from "@/app/logo.svg"
import logoWhite from "@/app/logo-white.svg"

const MIN_SIDEBAR_WIDTH = 320
const MAX_SIDEBAR_WIDTH = 640
const DEFAULT_SIDEBAR_WIDTH = 360
const SIDEBAR_KEYBOARD_STEP = 20

function clampSidebarWidth(width: number) {
  return Math.min(MAX_SIDEBAR_WIDTH, Math.max(MIN_SIDEBAR_WIDTH, width))
}

export function BuilderLayout() {
  // dnd-kit and Tiptap generate ids/state that can differ between the
  // server-rendered markup and the client's first render. This is a purely
  // client-side, localStorage-backed tool, so we skip SSR for the interactive
  // parts entirely rather than fight hydration mismatches.
  const [mounted, setMounted] = React.useState(false)
  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional client-mount gate, not state sync
    setMounted(true)
  }, [])

  const { ready } = useResumeSync()

  const [sidebarWidth, setSidebarWidth] = React.useState(DEFAULT_SIDEBAR_WIDTH)
  // Below `md` there is only room for one pane at a time.
  const [mobilePane, setMobilePane] = React.useState<"edit" | "preview">("edit")
  const [isResizing, setIsResizing] = React.useState(false)

  React.useEffect(() => {
    if (!isResizing) return

    function onPointerMove(e: PointerEvent) {
      setSidebarWidth(clampSidebarWidth(e.clientX))
    }
    function onPointerUp() {
      setIsResizing(false)
    }

    document.body.style.cursor = "col-resize"
    document.body.style.userSelect = "none"
    window.addEventListener("pointermove", onPointerMove)
    window.addEventListener("pointerup", onPointerUp)
    return () => {
      document.body.style.cursor = ""
      document.body.style.userSelect = ""
      window.removeEventListener("pointermove", onPointerMove)
      window.removeEventListener("pointerup", onPointerUp)
    }
  }, [isResizing])

  return (
    <div className="flex h-svh flex-col" data-print-passthrough>
      <div
        className="flex h-12 shrink-0 items-center justify-between gap-3 border-b bg-background px-3 md:px-4"
        data-no-print
      >
        <div className="flex items-center gap-2">
          <Image src={logo} alt="" width={24} height={24} className="size-6 dark:hidden" />
          <Image src={logoWhite} alt="" width={24} height={24} className="hidden size-6 dark:block" />
          <span className="text-sm font-semibold max-md:sr-only">Top Resume</span>
        </div>
        <div className="flex shrink-0 border md:hidden" role="group" aria-label="View">
          {(["edit", "preview"] as const).map((pane) => (
            <button
              key={pane}
              type="button"
              aria-pressed={mobilePane === pane}
              onClick={() => setMobilePane(pane)}
              className={cn(
                "px-2.5 py-1 text-xs capitalize",
                mobilePane === pane ? "bg-secondary font-medium" : "text-muted-foreground",
              )}
            >
              {pane}
            </button>
          ))}
        </div>
        <div className="flex min-w-0 items-center gap-3">
          {mounted && <SaveStatus />}
          {/* {mounted && <WordButton />} */}
          {mounted && <PrintButton />}
        </div>
      </div>

      <div className="relative flex min-h-0 flex-1" data-print-passthrough>
        {!mounted || !ready ? (
          <ResumeLoading />
        ) : (
          <>
            <div
              className={cn(
                "relative shrink-0 border-r bg-background max-md:absolute max-md:inset-0 max-md:z-10 md:w-(--sidebar-width)",
                mobilePane === "preview" && "max-md:hidden",
              )}
              style={{ "--sidebar-width": `${sidebarWidth}px` } as React.CSSProperties}
              data-no-print
            >
              <BuilderSidebar />
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label="Resize sidebar"
                aria-valuenow={sidebarWidth}
                aria-valuemin={MIN_SIDEBAR_WIDTH}
                aria-valuemax={MAX_SIDEBAR_WIDTH}
                tabIndex={0}
                onKeyDown={(e) => {
                  const step = { ArrowLeft: -SIDEBAR_KEYBOARD_STEP, ArrowRight: SIDEBAR_KEYBOARD_STEP }[e.key]
                  if (!step) return
                  e.preventDefault()
                  setSidebarWidth((width) => clampSidebarWidth(width + step))
                }}
                onPointerDown={(e) => {
                  e.preventDefault()
                  setIsResizing(true)
                }}
                className={cn(
                  "absolute top-0 right-0 z-10 h-full w-1.5 -mr-0.5 cursor-col-resize touch-none outline-none hover:bg-primary/30 focus-visible:bg-primary/40 max-md:hidden",
                  isResizing && "bg-primary/40",
                )}
              />
            </div>
            {/* While editing on mobile this stays laid out behind the editor rather
                than `display: none`, because pagination measures the rendered page. */}
            <div
              className={cn(
                "relative min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto bg-muted/40 p-3 md:p-8",
                mobilePane === "edit" && "max-md:invisible print:visible",
              )}
              data-print-passthrough
            >
              <ResumePreview />
            </div>
          </>
        )}
      </div>
    </div>
  )
}
