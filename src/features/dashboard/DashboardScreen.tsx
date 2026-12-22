import { Settings as SettingsIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useT } from '../../i18n'
import { useLiveQuery } from 'dexie-react-hooks'
import { currentPlan } from '../../store/plan'
import { usePreferences, useProfile } from '../../store/profile'
import { completedHistory, useProgress } from '../../store/progress'
import { useIsPhone } from '../../ui/useMediaQuery'
import { ProgressCard } from '../progress/ProgressCard'
import { BodyWeightCard } from '../body/BodyWeightCard'
import { DraftLinks } from '../workout/DraftLinks'
import { LastWorkoutCard } from './LastWorkoutCard'
import { PastWorkoutPicker } from './PastWorkoutPicker'
import { StartCard } from './StartCard'
import { WeekStrip } from './WeekStrip'
import { WorkoutPicker } from './WorkoutPicker'
import styles from './dashboard.module.css'
import { SkeletonBlock } from '../../ui/Skeleton'

/** Today: start the next session, see the last one. Statistics live on the Progress tab. */
export function DashboardScreen() {
  const { t, locale } = useT()
  const profile = useProfile()
  const phone = useIsPhone()
  const [now, setNow] = useState(() => new Date())
  const [choosing, setChoosing] = useState(false)
  const [logging, setLogging] = useState(false)
  const preferences = usePreferences()
  const progress = useProgress()
  const history = useLiveQuery(completedHistory, [])
  const plan = useLiveQuery(async () => (await currentPlan()) ?? null, [])

  // Refresh once a minute, like the iOS TimelineView, so "Today" and due dates roll over.
  useEffect(() => {
    const handle = window.setInterval(() => setNow(new Date()), 60_000)
    return () => window.clearInterval(handle)
  }, [])

  const date = new Intl.DateTimeFormat(locale, { weekday: 'long', month: 'short', day: 'numeric' }).format(now)
  const greeting = profile && profile.name !== 'Motion' ? t('{0},\nyour training in perspective.', [profile.name]) : t('Your training,\nin perspective.')
  return (
    <div className={`${styles.screen} ${styles.today}`}>
      <header className={styles.header}>
        <div className={styles.headerTop}>
          <p className={styles.date}>{date}</p>
          {/* Phones have no Settings tab; the sidebar on larger screens has one. */}
          {phone && (
            <Link to="/settings" className={styles.settingsLink} aria-label={t('Settings')} title={t('Settings')}>
              <SettingsIcon size={22} strokeWidth={1.75} aria-hidden="true" />
            </Link>
          )}
        </div>
        <h1 className={styles.greeting}>{greeting}</h1>
      </header>
      <DraftLinks returnTo="/" />
      <StartCard now={now} history={history} onChoose={() => setChoosing(true)} onLogPast={() => setLogging(true)} />
      {history && plan !== undefined ? <WeekStrip history={history} schedule={plan?.schedule ?? null} now={now} /> : <SkeletonBlock height={90} radius="var(--radius-l)" />}
      {history ? <LastWorkoutCard history={history} now={now} /> : <SkeletonBlock height={76} radius="var(--radius-l)" />}
      {progress ? <ProgressCard progress={progress} compact /> : <SkeletonBlock height={104} radius="var(--radius-l)" />}
      {preferences.bodyWeightTrackingVisible && <BodyWeightCard />}
      <WorkoutPicker open={choosing} onClose={() => setChoosing(false)} />
      <PastWorkoutPicker open={logging} onClose={() => setLogging(false)} />
    </div>
  )
}
