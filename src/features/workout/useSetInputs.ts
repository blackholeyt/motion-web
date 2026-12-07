import { useEffect, useImperativeHandle, useRef, useState, type ChangeEvent, type ForwardedRef, type InputHTMLAttributes, type KeyboardEvent, type RefObject } from 'react'
import { formatNumber, loadInput, needsReps, parseNumber, quantityLabel } from '../../domain/measurement'
import { comparisonText, quantityText, repsText, setUnit, type HistoricalSet, type Row, type SetBadge } from '../../domain/sets'
import { useT, type Translate } from '../../i18n'
import type { MenuItem } from '../../ui/controls'
import type { WorkoutContext } from './engine'

export interface SetRowHandle {
  /** Writes pending keystrokes before an action that depends on them. */
  flush: () => Promise<void>
  /** Completes the set like its check button (pending input and suggestions included). */
  complete: () => Promise<void>
  focusQuantity: () => void
}

/** What a set can do. The full view and the focus view call the same engine functions through these. */
export interface SetActions {
  onInput: (quantity: string, reps: string) => Promise<void>
  onComplete: () => void | Promise<unknown>
  onUseLast: () => void | Promise<void>
  onCopyPrevious: () => void
  onClear: () => void
  onClassify: () => void
  onSkip: () => void
  onRemove: () => void
  onEnter: (field: 'quantity' | 'reps') => void
}

/** Everything a set editor (row or card) needs. */
export interface SetViewProps extends SetActions {
  row: Row
  badge: SetBadge
  previous: HistoricalSet | undefined
  canCopyPrevious: boolean
  context: WorkoutContext
}

type FieldProps = InputHTMLAttributes<HTMLInputElement> & { ref: RefObject<HTMLInputElement | null>; 'data-testid': string }

export const SAVE_DELAY_MS = 300

/**
 * Input state of one set, shared by SetRow and the focus card. Inputs keep local text and save
 * 300 ms after typing, like saveDraft; external changes (undo, "Use last") replace the text
 * unless the user is typing.
 */
export function useSetInputs(props: SetViewProps, handle: ForwardedRef<SetRowHandle>) {
  const { row, previous, context, badge } = props
  const { t } = useT()
  const { set, exercise } = row
  const measurement = exercise.measurement
  const skipped = set.is_skipped
  const showReps = needsReps(measurement, context.trackReps)
  const unit = setUnit(set, context.unit)
  const quantityUnit = measurement === 'Duration' ? 'sec' : unit

  const storedQuantity = quantityText(set, measurement, context.unit, context.locale)
  const storedReps = repsText(set)
  const [quantity, setQuantity] = useState(storedQuantity)
  const [reps, setReps] = useState(storedReps)

  const focused = useRef(false)
  const pending = useRef<number | null>(null)
  const quantityRef = useRef<HTMLInputElement>(null)
  const repsRef = useRef<HTMLInputElement>(null)
  // Always the newest values, also for the save that runs when the row unmounts.
  const latest = useRef({ quantity, reps, storedQuantity, storedReps, onInput: props.onInput })
  latest.current = { quantity, reps, storedQuantity, storedReps, onInput: props.onInput }

  useEffect(() => {
    if (!focused.current && pending.current === null) {
      setQuantity(storedQuantity)
      setReps(storedReps)
    }
  }, [storedQuantity, storedReps])

  const cancelPendingSave = () => {
    if (pending.current === null) return
    window.clearTimeout(pending.current)
    pending.current = null
  }
  const flush = async () => {
    cancelPendingSave()
    const current = latest.current
    if (current.quantity !== current.storedQuantity || current.reps !== current.storedReps) {
      await current.onInput(current.quantity, current.reps)
    }
  }
  const scheduleSave = (nextQuantity: string, nextReps: string) => {
    cancelPendingSave()
    pending.current = window.setTimeout(() => {
      pending.current = null
      void latest.current.onInput(nextQuantity, nextReps)
    }, SAVE_DELAY_MS)
  }

  /**
   * Writes pending keystrokes, fills fields that still only show last time's value (grey
   * placeholder) with that value, then toggles completion. Resolves when the toggle is done.
   */
  const complete = async () => {
    await flush()
    const { quantity: typedQuantity, reps: typedReps } = latest.current
    const open = !set.is_completed && !skipped && !!previous
    const quantityEmpty = typedQuantity.trim() === ''
    const repsEmpty = !showReps || typedReps.trim() === ''
    if (open && quantityEmpty && repsEmpty) {
      // Untouched: take last time's values exactly (no rounding through the display text).
      await props.onUseLast()
    } else if (open && ((quantityEmpty && suggestedQuantity !== null) || (showReps && typedReps.trim() === '' && suggestedReps !== null))) {
      // Partly typed, e.g. only the weight changed with ±: the other field keeps its suggestion.
      const nextQuantity = quantityEmpty && suggestedQuantity !== null ? suggestedQuantity : typedQuantity
      const nextReps = showReps && typedReps.trim() === '' && suggestedReps !== null ? suggestedReps : typedReps
      setQuantity(nextQuantity)
      setReps(nextReps)
      await props.onInput(nextQuantity, nextReps)
    }
    await props.onComplete()
  }

  useImperativeHandle(handle, () => ({ flush, complete, focusQuantity: () => quantityRef.current?.focus() }))
  useEffect(() => () => void flush(), []) // Save on unmount.

  // Shared by both inputs: track typing and save when the field is left.
  const typingEvents = {
    onFocus: () => void (focused.current = true),
    onBlur: () => {
      focused.current = false
      void flush()
    },
  }
  const onEnterKey = (action: () => void) => (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return
    event.preventDefault()
    action()
  }

  // Last time's values are suggested as placeholders; completing an empty set takes them over.
  const suggestedQuantity =
    previous && !set.is_completed
      ? measurement === 'Duration'
        ? previous.durationSeconds != null ? formatNumber(previous.durationSeconds, context.locale) : null
        : measurement === 'Bodyweight reps' && previous.weight === 0 ? null : loadInput(unit, previous.weight, context.locale)
      : null
  const suggestedReps = previous && !set.is_completed && previous.reps ? String(previous.reps) : null
  const empty = quantity.trim() === '' && (!showReps || reps.trim() === '')
  const usesSuggestion = !!previous && empty && !skipped && !set.is_completed

  /** ± buttons: change the text by `delta`, starting from the suggestion when the field is empty. */
  const stepValue = (field: 'quantity' | 'reps', delta: number) => {
    const current = field === 'quantity' ? quantity : reps
    const base = parseNumber(current.trim() === '' ? ((field === 'quantity' ? suggestedQuantity : suggestedReps) ?? '0') : current) ?? 0
    const next = Math.max(0, Math.round((base + delta) * 100) / 100)
    const text = field === 'quantity' ? formatNumber(next, context.locale) : String(Math.round(next))
    if (field === 'quantity') {
      setQuantity(text)
      scheduleSave(text, reps)
    } else {
      setReps(text)
      scheduleSave(quantity, text)
    }
  }
  const quantityStep = measurement === 'Duration' ? 5 : unit === 'lb' ? 5 : 2.5

  const kindLabel = t(set.is_warm_up ? 'Warm-up set' : 'Working set')
  const menuItems = setMenu(t, { completed: set.is_completed, skipped, warmUp: set.is_warm_up, hasPrevious: !!previous, canCopyPrevious: props.canCopyPrevious, hasValues: !!(quantity || reps) }, props)
  const hasComparison = !!(previous || set.is_warm_up)

  const quantityInput: FieldProps = {
    ref: quantityRef,
    inputMode: 'decimal',
    autoComplete: 'off',
    enterKeyHint: showReps ? 'next' : 'done',
    value: quantity,
    disabled: skipped,
    placeholder: suggestedQuantity ?? (measurement === 'Bodyweight reps' ? t('0 (optional)') : quantityUnit),
    'aria-label': t('Set {0}, {1} in {2}', [set.set_index, t(quantityLabel(measurement)), quantityUnit]),
    'data-testid': `setLoad-${set.set_index}`,
    ...typingEvents,
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      setQuantity(event.target.value)
      scheduleSave(event.target.value, reps)
    },
    onKeyDown: onEnterKey(() => (showReps ? repsRef.current?.focus() : props.onEnter('quantity'))),
  }
  const repsInput: FieldProps = {
    ref: repsRef,
    inputMode: 'numeric',
    autoComplete: 'off',
    enterKeyHint: 'next',
    value: reps,
    disabled: skipped,
    placeholder: suggestedReps ?? t('Reps'),
    'aria-label': t('Set {0}, repetitions', [set.set_index]),
    'data-testid': `setReps-${set.set_index}`,
    ...typingEvents,
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      setReps(event.target.value)
      scheduleSave(quantity, event.target.value)
    },
    onKeyDown: onEnterKey(() => props.onEnter('reps')),
  }

  return {
    set,
    exercise,
    badge,
    skipped,
    showReps,
    unit,
    quantityUnit,
    kindLabel,
    badgeText: badgeLabel(t, badge),
    menuItems,
    quantityInput,
    repsInput,
    usesSuggestion,
    quantityStep,
    stepQuantity: (direction: 1 | -1) => stepValue('quantity', direction * quantityStep),
    stepReps: (direction: 1 | -1) => stepValue('reps', direction),
    comparison: hasComparison ? comparisonText(set, measurement, previous, unit, context.trackReps, context.locale, t) : null,
    /** Writes pending keystrokes first, then toggles completion. Resolves when the toggle is done. */
    complete,
  }
}

export function badgeLabel(t: Translate, badge: SetBadge): string {
  if (badge.kind === 'warmUp') return t('Warm-up set')
  if (badge.kind === 'superset') return t('Superset {0}, working set {1}', [badge.text, badge.number ?? 1])
  return t('Working set {0}', [badge.number ?? 1])
}

/** The "…" menu of a set. Completed sets can only be undone; skip and remove are always offered. */
function setMenu(
  t: Translate,
  state: { completed: boolean; skipped: boolean; warmUp: boolean; hasPrevious: boolean; canCopyPrevious: boolean; hasValues: boolean },
  actions: Pick<SetActions, 'onComplete' | 'onUseLast' | 'onCopyPrevious' | 'onClear' | 'onClassify' | 'onSkip' | 'onRemove'>,
): MenuItem[] {
  const items: MenuItem[] = []
  if (state.completed) {
    items.push({ label: t('Undo completion'), onSelect: () => void actions.onComplete() })
  } else if (!state.skipped) {
    if (state.hasPrevious) items.push({ label: t('Use last'), onSelect: actions.onUseLast })
    if (state.canCopyPrevious) items.push({ label: t('Copy previous set'), onSelect: actions.onCopyPrevious })
    if (state.hasValues) items.push({ label: t('Clear'), onSelect: actions.onClear })
    items.push({ label: t(state.warmUp ? 'Make working set' : 'Make warm-up'), onSelect: actions.onClassify })
  }
  items.push({ label: t(state.skipped ? 'Unskip set' : 'Skip set'), onSelect: actions.onSkip })
  items.push({ label: t('Remove set'), role: 'destructive', onSelect: actions.onRemove })
  return items
}
