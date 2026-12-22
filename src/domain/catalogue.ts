import type { Exercise } from '../data/types'
import { catalogue, type CatalogueMovement } from './catalogueData'

export { catalogue, type CatalogueMovement }

export const equipmentOptions = ['Barbell', 'Dumbbell', 'Cable', 'Machine', 'Bodyweight', 'Other']
export const muscleOptions = ['Chest', 'Back', 'Shoulders', 'Legs', 'Posterior chain', 'Calves', 'Arms', 'Core', 'Other']

/**
 * "Back" and "Core" also exist as navigation and sleep terms in the string catalog,
 * so the muscle groups use their own keys.
 */
const muscleKeys: Record<string, string> = { Back: 'Back (muscle)', Core: 'Core (muscle)' }
export const muscleLabel = (t: (text: string) => string, muscle: string) => t(muscleKeys[muscle] ?? muscle)

export interface ExerciseFilter {
  search: string
  equipment: string
  muscle: string
  measurement: string
}

export const emptyFilter: ExerciseFilter = { search: '', equipment: '', muscle: '', measurement: '' }

interface Searchable {
  name: string
  equipment: string
  muscle: string
  guidance: string
  measurement: string
}

/** ExerciseCatalogue.matches: filters plus a case-insensitive full-text search. */
export function matches(item: Searchable, filter: ExerciseFilter): boolean {
  const search = filter.search.trim().toLocaleLowerCase()
  return (
    (!filter.equipment || item.equipment === filter.equipment) &&
    (!filter.muscle || item.muscle === filter.muscle) &&
    (!filter.measurement || item.measurement === filter.measurement) &&
    (!search || [item.name, item.equipment, item.muscle, item.guidance].join(' ').toLocaleLowerCase().includes(search))
  )
}

export const supportsLogging = (exercise: Pick<Exercise, 'measurement'>) => exercise.measurement !== 'Distance & duration'

export const sameName = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'accent' }) === 0

const catalogueNames = new Set(catalogue.map((movement) => movement.name))

/**
 * Exercises are stored under their catalogue name (English), which import, sync and history links
 * rely on. Only the display is translated; names the user made up are shown as typed.
 */
export const exerciseLabel = (t: (text: string) => string, name: string) => (catalogueNames.has(name) ? t(name) : name)

/** Alphabetical by the name on screen. */
export const byExerciseLabel = (t: (text: string) => string) => (a: { name: string }, b: { name: string }) =>
  exerciseLabel(t, a.name).localeCompare(exerciseLabel(t, b.name))

/** The stored name behind what the user typed: "Bankdrücken" finds a saved "Bench Press", so no visible duplicate appears. */
export function storedExerciseName(t: (text: string) => string, typed: string, library: Pick<Exercise, 'name'>[]): string {
  const name = typed.trim()
  const match = library.find((exercise) => sameName(exercise.name, name)) ?? library.find((exercise) => sameName(exerciseLabel(t, exercise.name), name))
  return match?.name ?? name
}
