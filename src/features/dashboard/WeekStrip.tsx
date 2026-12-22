import { Check } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { addDays, dayKey, startOfDay } from '../../domain/measurement'
import type { StoredWorkout } from '../../domain/progress'
import { plannedDays, type TrainingSchedule } from '../../domain/schedule'
import { useT } from '../../i18n'
import styles from './week.module.css'

/** This week, Monday to Sunday: what was trained, what is planned. A trained day opens its workout. */
export function WeekStrip({ history, schedule, now }: { history: StoredWorkout[]; schedule: TrainingSchedule | null; now: Date }) {
  const { t, locale } = useT()
  const navigate = useNavigate()
  const today = startOfDay(now)
  const monday = addDays(today, -((today.getDay() + 6) % 7))
  const planned = new Set(schedule ? plannedDays(schedule, now, addDays(monday, 7)) : [])
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = addDays(monday, index)
    const key = dayKey(date)
    const workouts = history.filter(({ workout }) => new Date(workout.performed_at) <= now && dayKey(new Date(workout.performed_at)) === key)
    return { date, key, workouts, planned: planned.has(key), today: date.getTime() === today.getTime() }
  })
  const total = days.reduce((sum, day) => sum + day.workouts.length, 0)
  const short = new Intl.DateTimeFormat(locale, { weekday: 'short' })
  const long = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' })
  return (
    <section className={styles.week} aria-label={t('This week')} data-testid="weekStrip">
      <p>{total === 0 ? t('No workout yet this week') : t('{0} workouts this week', [total])}</p>
      <ol>
        {days.map((day) => {
          const latest = day.workouts.at(-1)?.workout
          const state = latest ? 'trained' : day.planned ? 'planned' : 'free'
          const label = `${long.format(day.date)}: ${latest ? day.workouts.map(({ workout }) => t(workout.name)).join(', ') : t(day.planned ? 'Planned' : 'No workout')}`
          const content = (
            <>
              <span className={styles.name}>{short.format(day.date).replace('.', '')}</span>
              <span className={`${styles.day} ${styles[state]}`}>{latest ? <Check size={18} strokeWidth={2.5} /> : day.date.getDate()}</span>
            </>
          )
          return (
            <li key={day.key} className={day.today ? styles.today : ''} aria-current={day.today ? 'date' : undefined} data-state={state}>
              {latest ? (
                <button type="button" aria-label={label} onClick={() => navigate('/history', { state: { open: latest.id } })}>
                  {content}
                </button>
              ) : (
                <>
                  <span className="visually-hidden">{label}</span>
                  <span className={styles.plain} aria-hidden="true">
                    {content}
                  </span>
                </>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
