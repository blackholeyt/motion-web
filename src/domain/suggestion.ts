import { addDays } from './measurement'

/** Routines that were neither trained nor created within this time are no longer suggested. */
const currentDays = 28

export interface Suggestion {
  blueprintID: string
  /** When it was last trained; null for a new routine. */
  last: string | null
}

/**
 * The next session without a training plan: of the routines in use, the one that has rested the
 * longest. A new routine comes first, because it has not been trained at all.
 */
export function suggestSession(
  blueprints: { id: string; created_at: string }[],
  workouts: { blueprint_id: string | null; performed_at: string }[],
  now: Date,
): Suggestion | null {
  const since = addDays(now, -currentDays)
  const candidates = blueprints.flatMap(({ id, created_at }) => {
    const dates = workouts.filter((workout) => workout.blueprint_id === id && new Date(workout.performed_at) <= now).map((workout) => new Date(workout.performed_at).getTime())
    const last = dates.length > 0 ? Math.max(...dates) : null
    return new Date(last ?? created_at) >= since ? [{ blueprintID: id, last }] : []
  })
  candidates.sort((a, b) => (a.last ?? 0) - (b.last ?? 0))
  const first = candidates[0]
  return first ? { blueprintID: first.blueprintID, last: first.last === null ? null : new Date(first.last).toISOString() } : null
}
