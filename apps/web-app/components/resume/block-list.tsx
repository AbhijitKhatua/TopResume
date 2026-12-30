"use client"

import * as React from "react"
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core"
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable"
import { Plus } from "lucide-react"

import { BlockCard } from "@/components/resume/block-card"
import { useResumeDispatch, useResumeState } from "@/lib/resume/context"
import { createBlock } from "@/lib/resume/default-state"
import { Button } from "@workspace/ui/components/button"

export function BlockList() {
  const { blocks } = useResumeState()
  const dispatch = useResumeDispatch()

  const [addedId, setAddedId] = React.useState<string | null>(null)

  function addBlock() {
    const block = createBlock()
    setAddedId(block.id)
    dispatch({ type: "ADD_BLOCK", block })
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (over && active.id !== over.id) {
      dispatch({ type: "REORDER_BLOCKS", activeId: String(active.id), overId: String(over.id) })
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={blocks.map((b) => b.id)} strategy={verticalListSortingStrategy}>
          {blocks.map((block) => (
            <BlockCard key={block.id} block={block} autoFocusTitle={block.id === addedId} />
          ))}
        </SortableContext>
      </DndContext>

      <Button
        type="button"
        variant="outline"
        size="sm"
        className="gap-1 self-start"
        onClick={addBlock}
        data-no-print
      >
        <Plus className="size-4" />
        Add section
      </Button>
    </div>
  )
}
