import { CalendarDays, CalendarPlus, Ellipsis, Info, Play } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { exerciseLabel } from '../../domain/catalogue'
import { startOfDay } from '../../domain/measurement'
import type { StoredWorkout } from '../../domain/progress'
import { consume, nextTicket } from '../../domain/schedule'
import { suggestSession } from '../../domain/suggestion'
import { useT } from '../../i18n'
import { entriesFor, isStartable } from '../../store/blueprints'
import { useBlueprints } from '../../store/hooks'
import { currentPlan, planProblem, savePlan } from '../../store/plan'
import { ConfirmDialog } from '../../ui/Sheet'
import { Menu } from '../../ui/controls'
import { TrainingBlueprintChoices, TrainingPlanEditor } from '../plan/TrainingPlanEditor'
import styles from './dashboard.module.css'
import { SkeletonBlock } from '../../ui/Skeleton'

/** One concrete session: when, what, and a single button to start it. */
function SessionCard({ label, title, detail, exercises, action, onStart, testID, menu, onChoose }: { label: string; title: string; detail?: string | undefined; exercises?: string | undefined; action: string; onStart: () => void; testID: string; menu?: ReactNode; onChoose?: () => void }) {
  const { t } = useT()
  return (
    <section className={styles.session} data-testid="sessionCard">
      <div className={styles.sessionTop}>
        <p>{label}</p>
        {menu}
      </div>
      <h2>{title}</h2>
      {detail && <p className={styles.sessionDetail}>{detail}</p>}
      {exercises && <p className={styles.sessionExercises}>{exercises}</p>}
      <div className={styles.sessionActions}>
        <button type="button" className={styles.sessionStart} onClick={onStart} data-testid={testID}>
          <Play size={18} fill="currentColor" aria-hidden="true" /> {action}
        </button>
        {onChoose && (
          <button type="button" className={styles.sessionOther} onClick={onChoose} data-testid="chooseOther">
            {t('Another')}
          </button>
        )}
      </div>
    </section>
  )
}

/**
 * TrainingPlanDashboard.swift: the planned session when a plan is active. Without a plan it suggests
 * the routine that has rested the longest; without routines it opens the picker.
 */
export function StartCard({ now, history, onChoose, onLogPast }: { now: Date; history: StoredWorkout[] | undefined; onChoose: () => void; onLogPast: () => void }) {
  const { t, locale } = useT()
  const navigate = useNavigate()
  // undefined while loading, null without a plan.
  const plan = useLiveQuery(async () => (await currentPlan()) ?? null, [])
  const loadedBlueprints = useBlueprints()
  const blueprints = loadedBlueprints ?? []
  const [editing, setEditing] = useState(false)
  const [replacing, setReplacing] = useState(false)
  const [skipping, setSkipping] = useState(false)
  const state = plan?.schedule
  const problem = useLiveQuery(async () => (state?.enabled ? planProblem(state, blueprints) : null), [state, blueprints])
  const contents = useLiveQuery(async () => {
    const result: Record<string, { names: string[]; sets: number; startable: boolean }> = {}
    for (const item of loadedBlueprints ?? []) {
      const entries = await entriesFor(item.id)
      result[item.id] = {
        names: entries.map(({ exercise: movement }) => movement!.name),
        sets: entries.reduce((sum, { entry: planned }) => sum + planned.target_sets, 0),
        startable: isStartable(item, entries),
      }
    }
    return loadedBlueprints ? result : undefined
  }, [loadedBlueprints])
  // Plan, blueprints, their contents, the history and the plan check load separately. Until all are in for the first time,
  // a placeholder keeps the generic "Start workout" card from flashing before the planned session.
  const loaded = useRef(false)
  if (plan !== undefined && loadedBlueprints !== undefined && problem !== undefined && contents !== undefined && history !== undefined) loaded.current = true
  const ticket = state ? nextTicket(state, now) : null
  const entry = ticket && state?.entries.find((candidate) => candidate.id === ticket.entryID)
  const blueprint = entry && blueprints.find((candidate) => candidate.id === entry.blueprintID)

  const launch = (blueprintID: string) => {
    const cardio = blueprints.find((candidate) => candidate.id === blueprintID)?.cardio_type
    navigate(cardio ? `/cardio?blueprint=${blueprintID}` : `/workout/new?blueprint=${blueprintID}`, { state: { planTicket: ticket, returnTo: '/' } })
  }

  const describe = (blueprintID: string) => {
    const content = contents?.[blueprintID]
    if (!content || content.names.length === 0) return {}
    return { detail: t('{0} exercises · {1} sets', [content.names.length, content.sets]), exercises: content.names.map((name) => exerciseLabel(t, name)).join(', ') }
  }
  const strength = blueprints.filter((candidate) => !candidate.cardio_type && contents?.[candidate.id]?.startable)
  const suggestion = suggestSession(strength, (history ?? []).map(({ workout }) => workout), now)
  const suggested = suggestion && blueprints.find((candidate) => candidate.id === suggestion.blueprintID)
  const lastTrained = () => {
    if (!suggestion?.last) return t('Suggestion')
    const days = Math.round((startOfDay(now).getTime() - startOfDay(new Date(suggestion.last)).getTime()) / 86_400_000)
    return t('Suggestion, last trained {0}', [new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(-days, 'day')])
  }
  const planned = state?.enabled && problem === null && ticket && blueprint ? { ticket, blueprint } : null

  if (!loaded.current) return <SkeletonBlock height={168} radius="var(--radius-l)" testID="startCardLoading" />

  return (
    <div className={styles.startCard}>
      {planned ? (
        <SessionCard
          label={
            state!.mode === 'rotation' && state!.weekdays.length === 0 && new Date(planned.ticket.date) <= startOfDay(now)
              ? t("Whenever you're ready")
              : startOfDay(new Date(planned.ticket.date)).getTime() === startOfDay(now).getTime()
                ? t('Today')
                : new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'short' }).format(new Date(planned.ticket.date))
          }
          title={planned.blueprint.name}
          {...(planned.blueprint.cardio_type ? { detail: t(planned.blueprint.cardio_type) } : describe(planned.blueprint.id))}
          action={new Date(planned.ticket.date) > startOfDay(now) ? t('Start early') : t('Start workout')}
          onStart={() => launch(planned.blueprint.id)}
          testID="startPlannedSession"
          menu={
            <Menu
              label={t('Plan options')}
              icon={<Ellipsis size={20} />}
              items={[
                { label: t('Choose another workout'), onSelect: onChoose },
                { label: t('Edit training plan'), onSelect: () => setEditing(true) },
                { label: t('Replace planned session'), onSelect: () => setReplacing(true) },
                { label: t('Skip session'), onSelect: () => setSkipping(true) },
              ]}
            />
          }
        />
      ) : suggested ? (
        <SessionCard label={lastTrained()} title={suggested.name} {...describe(suggested.id)} action={t('Start workout')} onStart={() => launch(suggested.id)} testID="startSuggestedSession" onChoose={onChoose} />
      ) : (
        <SessionCard label={t('Your next session')} title={t('What would you like to train?')} action={t('Start workout')} onStart={onChoose} testID="dashboardStartWorkout" />
      )}
      {problem && (
        <p className={styles.problem}>
          <Info size={16} aria-hidden="true" /> {t(problem)}
        </p>
      )}
      <div className={styles.startLinks}>
        {!planned && (
          <button type="button" className={styles.link} onClick={() => setEditing(true)} data-testid="editTrainingPlan">
            <CalendarDays size={18} aria-hidden="true" /> {t(state ? 'Training plan' : 'Plan your training')}
          </button>
        )}
        <button type="button" className={styles.link} onClick={onLogPast} data-testid="logPastWorkout">
          <CalendarPlus size={18} aria-hidden="true" /> {t('Log past workout')}
        </button>
      </div>
      <TrainingPlanEditor open={editing} onClose={() => setEditing(false)} />
      <TrainingBlueprintChoices
        open={replacing}
        onClose={() => setReplacing(false)}
        onSelect={(choice) => {
          setReplacing(false)
          launch(choice.id)
        }}
      />
      <ConfirmDialog
        open={skipping}
        title={t('Skip this planned session?')}
        message={t('Moves to the following session without saving a workout or awarding XP.')}
        onDismiss={() => setSkipping(false)}
        actions={[
          {
            label: t('Skip session'),
            onSelect: async () => {
              setSkipping(false)
              const next = state && ticket ? consume(state, ticket, now) : null
              if (next) await savePlan(next)
            },
          },
          { label: t('Cancel'), role: 'cancel', onSelect: () => setSkipping(false) },
        ]}
      />
    </div>
  )
}
