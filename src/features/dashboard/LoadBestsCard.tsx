import { ChevronRight, Crown } from 'lucide-react'
import type { Exercise, WeightUnit } from '../../data/types'
import { byExerciseLabel, exerciseLabel } from '../../domain/catalogue'
import { loadLabel } from '../../domain/measurement'
import type { LoadBest } from '../../domain/statistics'
import { useT } from '../../i18n'
import { GoalBar } from '../progress/Celebration'
import styles from './stats.module.css'

/** PersonalRecordsCard: one line per best; a tap opens the exercise with its sessions and goal. */
export function LoadBestsCard({ bests, library, unit, onOpen }: { bests: LoadBest[]; library: Exercise[]; unit: WeightUnit; onOpen: (exerciseID: string) => void }) {
  const { t, locale } = useT()
  const load = (kg: number) => loadLabel(unit, kg, locale)
  if (bests.length === 0) {
    return (
      <section className={styles.card}>
        <Crown size={24} className={styles.muted} aria-hidden="true" />
        <h3>{t('No recorded load best yet.')}</h3>
        <p className={styles.muted}>{t('Enable the crown on an exercise and finish a workout to see its best weight here.')}</p>
      </section>
    )
  }
  const sorted = [...bests].sort(byExerciseLabel(t))
  return (
    <ul className={styles.records}>
      {sorted.map((best) => {
        const goal = library.find((candidate) => candidate.id === best.id)?.goal_weight_kg
        return (
          <li key={best.id}>
            <button type="button" className={styles.record} onClick={() => onOpen(best.id)} data-testid={`record-${best.name}`}>
              <span className={styles.recordName}>
                <strong>{exerciseLabel(t, best.name)}</strong>
                <small>
                  {goal != null && goal > 0
                    ? best.weight >= goal
                      ? t('Goal reached')
                      : t('{0} to go', [load(goal - best.weight)])
                    : new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(best.date))}
                </small>
              </span>
              <strong className={styles.recordWeight}>{load(best.weight)}</strong>
              <ChevronRight size={16} className={styles.muted} aria-hidden="true" />
              {goal != null && goal > 0 && (
                <span className={styles.recordGoal}>
                  <GoalBar weight={best.weight} goal={goal} label={t('Goal progress')} />
                </span>
              )}
            </button>
          </li>
        )
      })}
    </ul>
  )
}
