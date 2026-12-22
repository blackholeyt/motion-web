import { FlaskConical } from 'lucide-react'
import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { exitSandbox, useSandbox } from '../../app/sandbox'
import { useT } from '../../i18n'
import styles from './demo.module.css'

/** DemoChrome: a persistent label and exit while the demo or onboarding test runs. */
export function DemoBanner() {
  const { t } = useT()
  const sandbox = useSandbox()
  const navigate = useNavigate()
  // Full-screen views (celebrations, introduction) leave room for the banner.
  useEffect(() => {
    document.documentElement.style.setProperty('--banner-height', sandbox ? '61px' : '0px')
    // Views as tall as the screen subtract all of it, the status bar included.
    document.documentElement.style.setProperty('--banner-space', sandbox ? 'calc(61px + var(--safe-top))' : '0px')
    if (sandbox) window.scrollTo(0, 0)
  }, [sandbox])
  if (!sandbox) return null
  const leave = async () => {
    await exitSandbox()
    navigate('/settings', { replace: true })
  }
  return (
    <div className={styles.banner} role="region" aria-label={t('Demo')}>
      <span className={styles.label}>
        <FlaskConical size={16} aria-hidden="true" /> {t(sandbox.kind === 'demo' ? 'DEMO · Synthetic data' : 'Onboarding test · Changes are not saved')}
      </span>
      <button type="button" onClick={leave} data-testid={sandbox.kind === 'demo' ? 'exitDemo' : 'closeOnboardingTest'}>
        {t(sandbox.kind === 'demo' ? 'Exit demo' : 'Close')}
      </button>
    </div>
  )
}
