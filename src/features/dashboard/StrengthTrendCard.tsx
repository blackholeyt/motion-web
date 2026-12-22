import { ChevronDown, ChevronRight, Minus, TrendingDown, TrendingUp } from 'lucide-react'
import { useId, useState } from 'react'
import type { WeightUnit } from '../../data/types'
import { exerciseLabel, muscleLabel } from '../../domain/catalogue'
import { formatNumber, fromKilograms, loadTolerance } from '../../domain/measurement'
import { trendWeeks, type StrengthTrend, type TrendSeries } from '../../domain/strengthTrend'
import { useT, type Translate } from '../../i18n'
import { TrendChart } from './TrendChart'
import styles from './trend.module.css'

type Mode = 'muscle' | 'exercise'

const signed = (value: number, locale: string, digits = 1) =>
  new Intl.NumberFormat(locale, { maximumFractionDigits: digits, minimumFractionDigits: 0, signDisplay: 'exceptZero', useGrouping: false }).format(value)

/**
 * StrengthTrendCard: one line per muscle group or exercise, starting with whatever moved the most.
 * Muscle series are an index in percent, exercise series the load in the display unit.
 */
export function StrengthTrendCard({ trend, unit, onOpen }: { trend: StrengthTrend; unit: WeightUnit; onOpen: (exerciseID: string) => void }) {
  const { t, locale } = useT()
  const selectID = useId()
  const [mode, setMode] = useState<Mode>('muscle')
  const [chosen, setChosen] = useState<Record<Mode, string | null>>({ muscle: null, exercise: null })
  const list = mode === 'muscle' ? trend.muscles : trend.exercises
  const selected = list.find((series) => series.id === chosen[mode]) ?? list[0]
  const name = (series: TrendSeries) => (mode === 'muscle' ? muscleLabel(t, series.name) : exerciseLabel(t, series.name))
  const percent = (value: number) => `${signed(value, locale)} %`

  return (
    <section className={styles.card} data-testid="strengthTrend">
      <div className={styles.segmented} role="group" aria-label={t('Show trend by')}>
        {(['muscle', 'exercise'] as const).map((option) => (
          <button key={option} type="button" aria-pressed={mode === option} className={mode === option ? styles.selected : ''} onClick={() => setMode(option)} data-testid={`trendMode-${option}`}>
            {option === 'muscle' ? t('By muscle') : t('By exercise')}
          </button>
        ))}
      </div>
      {!selected ? (
        <div className={styles.empty}>
          <TrendingUp size={24} className={styles.muted} aria-hidden="true" />
          <h3>{t('No strength trend yet.')}</h3>
          <p className={styles.muted}>{t('Finish two workouts with the same exercise within {0} weeks to see its trend here.', [trendWeeks])}</p>
        </div>
      ) : (
        <>
          <div className={styles.subject}>
            <label htmlFor={selectID} className={styles.visuallyHidden}>
              {mode === 'muscle' ? t('Muscle') : t('Exercise')}
            </label>
            <select id={selectID} value={selected.id} onChange={(event) => setChosen({ ...chosen, [mode]: event.target.value })} data-testid="trendSubject">
              {list.map((series) => (
                <option key={series.id} value={series.id}>
                  {`${name(series)} · ${percent(series.percent)}`}
                </option>
              ))}
            </select>
            <ChevronDown size={16} aria-hidden="true" />
          </div>
          <Summary series={selected} mode={mode} unit={unit} locale={locale} t={t} />
          <TrendChart
            points={selected.points.map(({ date, value }) => ({ date, value: mode === 'exercise' ? fromKilograms(unit, value) : value }))}
            unit={mode === 'exercise' ? unit : '%'}
            label={t('Strength trend of {0} in {1}', [name(selected), mode === 'exercise' ? unit : '%'])}
          />
          {mode === 'exercise' && (
            <button type="button" className={styles.more} onClick={() => onOpen(selected.id)} data-testid="trendDetails">
              {t('All sessions')} <ChevronRight size={16} aria-hidden="true" />
            </button>
          )}
        </>
      )}
    </section>
  )
}

function Summary({ series, mode, unit, locale, t }: { series: TrendSeries; mode: Mode; unit: WeightUnit; locale: string; t: Translate }) {
  const direction = mode === 'exercise' ? (Math.abs(series.change) <= loadTolerance ? 0 : Math.sign(series.change)) : Math.sign(series.change)
  const Icon = direction > 0 ? TrendingUp : direction < 0 ? TrendingDown : Minus
  const title = direction > 0 ? t('Strength gain') : direction < 0 ? t('Strength loss') : t('No change')
  const headline = mode === 'exercise' ? `${signed(fromKilograms(unit, series.change), locale, 2)} ${unit}` : `${signed(series.change, locale)} %`
  const load = (kilograms: number) => formatNumber(fromKilograms(unit, kilograms), locale)
  const range = `${load(series.points[0]!.value)} → ${load(series.points.at(-1)!.value)} ${unit}`
  return (
    <div className={styles.summary} data-testid="trendSummary" data-direction={direction > 0 ? 'gain' : direction < 0 ? 'loss' : 'flat'}>
      <span className={direction < 0 ? styles.iconLoss : styles.icon} aria-hidden="true">
        <Icon size={20} />
      </span>
      <span className={styles.summaryText}>
        <small>{title}</small>
        <strong>{headline}</strong>
      </span>
      {mode === 'exercise' ? (
        <span className={styles.detail}>
          <span>{range}</span>
          <span>{`${signed(series.percent, locale)} %`}</span>
        </span>
      ) : (
        <span className={styles.detail}>{t('Average of {0} exercises', [series.exerciseCount])}</span>
      )}
    </div>
  )
}
