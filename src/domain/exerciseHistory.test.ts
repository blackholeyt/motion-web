import type { Measurement, SetLog, Workout, WorkoutExercise } from '../data/types'
import { bestSession, exerciseSessions, setsText } from './exerciseHistory'
import type { StoredWorkout } from './progress'

const now = new Date(2026, 10, 12, 12)
const base = { user_id: null, created_at: '', updated_at: '', deleted_at: null }
type Values = { weight?: number; reps?: number | null; seconds?: number; warmUp?: boolean; open?: boolean }

function stored(id: string, daysAgo: number, sets: Values[], options: { measurement?: Measurement; historyOnly?: boolean; exerciseID?: string } = {}): StoredWorkout {
  const exercise = { ...base, id: `${id}-x`, workout_id: id, exercise_id: options.exerciseID ?? 'bench', exercise_name: 'Bench Press', measurement: options.measurement ?? 'Load & reps', guidance: null, superset_group: null, rest_seconds: null, acknowledged_record_kg: null, is_history_only: options.historyOnly ?? false, is_removed: false, sort_order: 0 } as WorkoutExercise
  return {
    workout: { ...base, id, name: 'Push', performed_at: new Date(2026, 10, 12 - daysAgo, 9).toISOString(), is_completed: true } as Workout,
    exercises: [exercise],
    sets: sets.map((set, index) => ({ ...base, id: `${id}-${index}`, workout_id: id, workout_exercise_id: exercise.id, set_index: index + 1, weight_kg: set.weight ?? 0, reps: set.reps === undefined ? 8 : set.reps, duration_seconds: set.seconds ?? null, is_completed: !set.open, is_warm_up: set.warmUp ?? false, is_skipped: false, is_removed: false }) as SetLog),
  }
}
const t = (text: string, values: (string | number)[] = []) => text.replace(/\{(\d)\}/g, (_, index) => String(values[Number(index)]))

describe('sessions of one exercise', () => {
  it('lists completed working sets, newest first', () => {
    const history = [
      stored('a', 7, [{ weight: 40, warmUp: true }, { weight: 60 }, { weight: 60, open: true }]),
      stored('b', 1, [{ weight: 65 }]),
      stored('other', 2, [{ weight: 90 }], { exerciseID: 'squat' }),
      stored('hidden', 3, [{ weight: 99 }], { historyOnly: true }),
      stored('later', -2, [{ weight: 99 }]),
      stored('empty', 4, [{ weight: 99, open: true }]),
    ]
    const sessions = exerciseSessions(history, 'bench', now)
    expect(sessions.map((session) => [session.workoutID, session.sets.length])).toEqual([['b', 1], ['a', 1]])
  })

  it('finds the heaviest set, then the most repetitions, then the earliest day', () => {
    const sessions = exerciseSessions([stored('a', 9, [{ weight: 60, reps: 10 }]), stored('b', 5, [{ weight: 65, reps: 6 }, { weight: 65, reps: 8 }]), stored('c', 1, [{ weight: 65, reps: 8 }])], 'bench', now)
    expect(bestSession(sessions)).toMatchObject({ workoutID: 'b', best: { weight_kg: 65, reps: 8 } })
    expect(bestSession([])).toBeUndefined()
  })

  it('writes the sets of a session in one line', () => {
    const line = (sets: Values[], measurement?: Measurement) => setsText(exerciseSessions([stored('a', 1, sets, measurement ? { measurement } : {})], 'bench', now)[0]!, 'kg', 'en', t)
    expect(line([{ weight: 65 }, { weight: 65 }, { weight: 60, reps: 6 }])).toBe('65 kg × 8, 8 / 60 kg × 6')
    expect(line([{ weight: 65, reps: null }, { weight: 65, reps: null }])).toBe('2 × 65 kg')
    expect(line([{ reps: 12 }, { reps: 10 }], 'Bodyweight reps')).toBe('12, 10 reps')
    expect(line([{ seconds: 45, reps: null }, { seconds: 30, reps: null }], 'Duration')).toBe('45, 30 seconds')
  })
})
