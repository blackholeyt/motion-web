import type { Measurement, SetLog, WeightUnit } from '../data/types'
import { formatNumber, loadLabel } from './measurement'
import { identityKey, type StoredWorkout } from './progress'
import { isWorkingResult } from './sets'

/* Everything recorded for one library exercise. Recorded results only, no strength estimate. */

export interface ExerciseSession {
  workoutID: string
  workoutName: string
  date: string
  measurement: Measurement
  /** Completed working sets in the order they were done. */
  sets: SetLog[]
  /** The best set of the session. */
  best: SetLog
}

/** What a set is measured by: load in kg, seconds, or repetitions. */
export function setValue(set: SetLog, measurement: Measurement): number {
  if (measurement === 'Load & reps') return set.weight_kg
  return (measurement === 'Duration' ? set.duration_seconds : set.reps) ?? 0
}

const better = (set: SetLog, than: SetLog, measurement: Measurement) =>
  setValue(set, measurement) - setValue(than, measurement) || (set.reps ?? 0) - (than.reps ?? 0)

/** Sessions with at least one completed working set, newest first. */
export function exerciseSessions(history: StoredWorkout[], exerciseID: string, now: Date): ExerciseSession[] {
  const sessions: ExerciseSession[] = []
  for (const { workout, exercises, sets } of history) {
    if (!workout.is_completed || workout.deleted_at !== null || new Date(workout.performed_at) > now) continue
    const own = exercises.filter((exercise) => exercise.deleted_at === null && !exercise.is_history_only && identityKey(exercise) === exerciseID)
    const first = own[0]
    if (!first) continue
    const done = own.flatMap((exercise) =>
      sets
        .filter((set) => set.workout_exercise_id === exercise.id && set.deleted_at === null && exercise.measurement === first.measurement && isWorkingResult(set, exercise))
        .sort((a, b) => a.set_index - b.set_index),
    )
    if (done.length === 0) continue
    const best = done.reduce((top, set) => (better(set, top, first.measurement) > 0 ? set : top))
    sessions.push({ workoutID: workout.id, workoutName: workout.name, date: workout.performed_at, measurement: first.measurement, sets: done, best })
  }
  return sessions.sort((a, b) => b.date.localeCompare(a.date))
}

/** The session that holds the best set; of equal ones the earliest, when it was first reached. */
export function bestSession(sessions: ExerciseSession[]): ExerciseSession | undefined {
  return [...sessions].reverse().reduce<ExerciseSession | undefined>((top, session) => (!top || better(session.best, top.best, session.measurement) > 0 ? session : top), undefined)
}

/** "65 kg × 8, 8, 6", with a new load named only where it changes. */
export function setsText(session: ExerciseSession, unit: WeightUnit, locale: string, t: (text: string, values?: (string | number)[]) => string): string {
  const { sets, measurement } = session
  if (measurement === 'Duration') return t('{0} seconds', [sets.map((set) => formatNumber(set.duration_seconds ?? 0, locale)).join(', ')])
  const groups: { load: number; reps: string[] }[] = []
  for (const set of sets) {
    const last = groups.at(-1)
    if (last && last.load === set.weight_kg) last.reps.push(String(set.reps ?? '–'))
    else groups.push({ load: set.weight_kg, reps: [String(set.reps ?? '–')] })
  }
  // Sessions without tracked repetitions list the load and how often it was moved.
  const tracked = sets.some((set) => set.reps !== null)
  return groups
    .map(({ load, reps }) => {
      if (!tracked) return `${reps.length} × ${loadLabel(unit, load, locale)}`
      if (load === 0 && measurement !== 'Load & reps') return t('{0} reps', [reps.join(', ')])
      return `${loadLabel(unit, load, locale)} × ${reps.join(', ')}`
    })
    .join(' / ')
}
