import type { BlueprintExercise, Guidance } from '../data/types'
import { translate } from '../i18n'
import { entrySummary } from './guidance'

const line = (sets: number, warmUps: number, guidance: Partial<Guidance> | null, language: 'en' | 'de' = 'en') =>
  entrySummary({ target_sets: sets, warm_up_sets: warmUps, guidance } as BlueprintExercise, 90, (text, values) => translate(language, text, values))

describe('summary of a routine entry', () => {
  it('names sets, targets, warm-ups and rest', () => {
    expect(line(3, 0, null)).toBe('3 sets, rest 90 s')
    expect(line(3, 2, { minimumReps: 6, maximumReps: 10 })).toBe('3 × 6–10 reps, 2 warm-up, rest 90 s')
    expect(line(4, 0, { minimumReps: 5, maximumReps: 5 })).toBe('4 × 5 reps, rest 90 s')
    expect(line(3, 0, { durationSeconds: 45 })).toBe('3 × 45 s, rest 90 s')
  })

  it('reads well in German', () => {
    expect(line(3, 1, { minimumReps: 6, maximumReps: 10 }, 'de')).toBe('3 × 6–10 Wdh., 1 Aufwärmsatz, 90 s Pause')
    expect(line(1, 0, null, 'de')).toBe('1 Satz, 90 s Pause')
  })
})
