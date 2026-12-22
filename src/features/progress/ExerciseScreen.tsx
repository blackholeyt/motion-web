import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, ChevronRight, Target } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { db } from '../../data/db'
import { exerciseLabel, muscleLabel } from '../../domain/catalogue'
import { bestSession, exerciseSessions, setsText, setValue, type ExerciseSession } from '../../domain/exerciseHistory'
import { formatNumber, fromKilograms, loadLabel } from '../../domain/measurement'
import { useT } from '../../i18n'
import { useProfile } from '../../store/profile'
import { completedHistory } from '../../store/progress'
import { Loading, SkeletonBlock } from '../../ui/Skeleton'
import { TextButton } from '../../ui/controls'
import { TrendChart } from '../dashboard/TrendChart'
import { GoalEditor } from '../exercises/GoalEditor'
import { GoalBar } from './Celebration'
import styles from './exercise.module.css'

const firstSessions = 10

/** One exercise: its best set, the load goal, the trend over all sessions, and every session. */
export function ExerciseScreen() {
  const { id = '' } = useParams()
  const { t, locale } = useT()
  const navigate = useNavigate()
  const unit = useProfile()?.load_unit ?? 'kg'
  const exercise = useLiveQuery(async () => (await db.exercises.get(id)) ?? null, [id])
  const history = useLiveQuery(completedHistory, [])
  const [editing, setEditing] = useState(false)
  const [all, setAll] = useState(false)
  const sessions = useMemo(() => exerciseSessions(history ?? [], id, new Date()), [history, id])

  const back = (
    <TextButton onClick={() => navigate('/progress')}>
      <ChevronLeft size={20} aria-hidden="true" /> {t('Progress')}
    </TextButton>
  )
  if (exercise === undefined || history === undefined)
    return (
      <Loading>
        <SkeletonBlock height={34} width="60%" />
        <SkeletonBlock height={150} radius="var(--radius-l)" />
        <SkeletonBlock height={220} radius="var(--radius-l)" />
      </Loading>
    )
  if (exercise === null || exercise.deleted_at !== null)
    return (
      <div className={styles.screen}>
        <div className={styles.top}>{back}</div>
        <p>{t('This exercise is no longer in your library.')}</p>
      </div>
    )

  const date = (value: string) => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value))
  const best = bestSession(sessions)
  const load = (kilograms: number) => loadLabel(unit, kilograms, locale)
  // A changed measurement starts a new trend: kilograms and seconds do not share an axis.
  const measurement = sessions[0]?.measurement
  const comparable = sessions.filter((session) => session.measurement === measurement).reverse()
  const loaded = measurement === 'Load & reps'
  const axis = loaded ? unit : measurement === 'Duration' ? 'sec' : t('Reps')
  const goal = exercise.goal_weight_kg
  const topLoad = loaded && best ? best.best.weight_kg : 0
  const name = exerciseLabel(t, exercise.name)
  const headline = ({ best: set, measurement: kind }: ExerciseSession) =>
    kind === 'Load & reps' ? load(set.weight_kg) : kind === 'Duration' ? t('{0} seconds', [formatNumber(setValue(set, kind), locale)]) : t('{0} reps', [setValue(set, kind)])

  return (
    <div className={styles.screen} data-testid="exerciseScreen">
      <div className={styles.top}>{back}</div>
      <header className={styles.header}>
        <h1>{name}</h1>
        <p>{[exercise.muscle && muscleLabel(t, exercise.muscle), exercise.equipment && t(exercise.equipment)].filter(Boolean).join(', ')}</p>
      </header>

      {best ? (
        <section className={styles.card} data-testid="exerciseBest">
          <p className={styles.label}>{t('Best set')}</p>
          <p className={styles.best}>
            <strong>{headline(best)}</strong>
            {best.measurement === 'Load & reps' && best.best.reps !== null && <span>{t(' × {0} reps', [best.best.reps]).trim()}</span>}
          </p>
          <p className={styles.label}>{date(best.date)}</p>
          {loaded && goal != null && goal > 0 && (
            <div className={styles.goal}>
              <GoalBar weight={topLoad} goal={goal} label={t('Goal progress')} />
              <p>
                <span>{t('Goal · {0}', [load(goal)])}</span>
                <span>{topLoad >= goal ? t('Goal reached') : t('{0} to go', [load(goal - topLoad)])}</span>
              </p>
            </div>
          )}
          {loaded && (
            <button type="button" className={styles.goalButton} onClick={() => setEditing(true)} data-testid="editGoal">
              <Target size={18} aria-hidden="true" /> {t(goal != null && goal > 0 ? 'Change goal' : 'Set a goal')}
            </button>
          )}
        </section>
      ) : (
        <p className={styles.empty}>{t('No completed working set yet. Finish a workout with this exercise to see it here.')}</p>
      )}

      {comparable.length > 1 && (
        <section className={styles.section}>
          <h2>{t(loaded ? 'Top load per session' : 'Best set per session')}</h2>
          <div className={styles.card}>
            <TrendChart
              points={comparable.map((session) => ({ date: session.date, value: loaded ? fromKilograms(unit, session.best.weight_kg) : setValue(session.best, session.measurement) }))}
              unit={axis}
              label={t('Strength trend of {0} in {1}', [name, axis])}
            />
          </div>
        </section>
      )}

      {sessions.length > 0 && (
        <section className={styles.section}>
          <h2>{t('Sessions')}</h2>
          <ul className={styles.sessions}>
            {sessions.slice(0, all ? undefined : firstSessions).map((session) => (
              <li key={session.workoutID}>
                <button type="button" onClick={() => navigate('/history', { state: { open: session.workoutID } })} data-testid="exerciseSession">
                  <span>
                    <strong>{setsText(session, unit, locale, t)}</strong>
                    <small>
                      {date(session.date)}, {t(session.workoutName)}
                    </small>
                  </span>
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
          {!all && sessions.length > firstSessions && <TextButton onClick={() => setAll(true)}>{t('Show all {0} sessions', [sessions.length])}</TextButton>}
        </section>
      )}
      <GoalEditor exercise={editing ? exercise : null} onClose={() => setEditing(false)} />
    </div>
  )
}
