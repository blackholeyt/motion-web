import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { dropIndex, moved, type Span } from '../domain/reorder'

interface Drag {
  id: string
  from: number
  to: number
  offset: number
  rows: Span[]
}

/** Within this distance of the screen's edge (below the top, above the bars at the bottom) the page scrolls along. */
const edge = { top: 90, bottom: 190 }

/**
 * Reordering a list by a handle on each row: drag with finger or mouse, or press the arrow keys.
 * `ids` is the saved order, `onOrder` stores a new one. It shows at once and stays until the saved one has caught up.
 */
export function useReorder(ids: string[], onOrder: (ids: string[]) => Promise<unknown>) {
  const list = useRef<HTMLElement>(null)
  const [drag, showDrag] = useState<Drag | null>(null)
  // The handlers read the ref: a quick release can come before the last movement is rendered.
  const live = useRef<Drag | null>(null)
  const setDrag = (value: Drag | null) => {
    live.current = value
    showDrag(value)
  }
  const [pending, setPending] = useState<string[] | null>(null)
  const start = useRef({ pointer: 0, y: 0, scroll: 0 })
  const refocus = useRef<string | null>(null)
  const saved = ids.join()

  // The list changed. An earlier step of several quick ones may arrive first; the last one stays on screen.
  useEffect(() => {
    setPending((current) => (current && current.join() !== saved && [...current].sort().join() === [...ids].sort().join() ? current : null))
    setDrag(null)
  }, [saved])
  const order = pending ?? ids

  // Moving a row in the document takes the focus off its handle.
  useLayoutEffect(() => {
    if (!refocus.current) return
    list.current?.querySelector<HTMLElement>(`[data-handle="${refocus.current}"]`)?.focus()
    refocus.current = null
  })

  const commit = (from: number, to: number) => {
    if (from === to) return
    const next = moved(order, from, to)
    setPending(next)
    onOrder(next).catch(() => setPending(null))
  }

  const follow = () => {
    const travelled = start.current.y - start.current.pointer + window.scrollY - start.current.scroll
    const current = live.current
    if (!current) return
    const row = current.rows[current.from]!
    const last = current.rows.at(-1)!
    const offset = Math.min(Math.max(travelled, current.rows[0]!.top - row.top), last.top + last.height - row.top - row.height)
    setDrag({ ...current, offset, to: dropIndex(current.rows, current.from, offset) })
  }

  // Dragging near an edge scrolls the page, also while the finger rests.
  const dragging = drag !== null
  useEffect(() => {
    if (!dragging) return
    let frame = 0
    const step = () => {
      const { y } = start.current
      const speed = y < edge.top ? y - edge.top : Math.max(0, y - (window.innerHeight - edge.bottom))
      if (speed !== 0) {
        const before = window.scrollY
        window.scrollBy(0, Math.max(-12, Math.min(12, speed / 6)))
        if (window.scrollY !== before) follow()
      }
      frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    const cancel = (event: globalThis.KeyboardEvent) => event.key === 'Escape' && setDrag(null)
    window.addEventListener('keydown', cancel)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('keydown', cancel)
    }
  }, [dragging])

  const handleProps = (id: string) => ({
    'data-handle': id,
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (event.button !== 0 || !event.isPrimary) return
      const rows = [...(list.current?.children ?? [])].map((row) => {
        const { top, height } = row.getBoundingClientRect()
        return { top, height }
      })
      const from = order.indexOf(id)
      if (rows.length !== order.length || from < 0) return
      event.currentTarget.setPointerCapture(event.pointerId)
      start.current = { pointer: event.clientY, y: event.clientY, scroll: window.scrollY }
      setDrag({ id, from, to: from, offset: 0, rows })
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      if (!live.current) return
      start.current.y = event.clientY
      follow()
    },
    onPointerUp: () => {
      const dropped = live.current
      if (!dropped) return
      setDrag(null)
      commit(dropped.from, dropped.to)
    },
    onPointerCancel: () => setDrag(null),
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      const step = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0
      if (step === 0) return
      event.preventDefault()
      const from = order.indexOf(id)
      if (from + step < 0 || from + step >= order.length) return
      refocus.current = id
      commit(from, from + step)
    },
  })

  /** Where a row is drawn during a drag: the dragged one follows the finger, the others make room. */
  const rowStyle = (id: string): CSSProperties | undefined => {
    if (!drag) return undefined
    if (id === drag.id) return { transform: `translateY(${drag.offset}px)` }
    const index = order.indexOf(id)
    const height = drag.rows[drag.from]!.height
    if (index > drag.from && index <= drag.to) return { transform: `translateY(${-height}px)` }
    if (index < drag.from && index >= drag.to) return { transform: `translateY(${height}px)` }
    return { transform: 'none' }
  }

  return { list, order, draggedID: drag?.id ?? null, handleProps, rowStyle }
}
