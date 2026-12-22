import { formatNumber } from '../../domain/measurement'
import { useT } from '../../i18n'
import { useElementWidth } from '../../ui/useElementWidth'
import styles from './trend.module.css'

const height = 150

/** Values over time as one line, against the first value as the baseline. Values are already in the display unit. */
export function TrendChart({ points: data, unit, label }: { points: { date: string; value: number }[]; unit: string; label: string }) {
  const { t, locale } = useT()
  const [svg, width] = useElementWidth<SVGSVGElement>(320)
  const values = data.map((point) => point.value)
  const baseline = values[0] ?? 0
  const low = Math.min(...values)
  const high = Math.max(...values)
  const padding = Math.max((high - low) * 0.2, 2)
  const min = low - padding
  const max = high + padding
  const times = data.map((point) => new Date(point.date).getTime())
  const first = Math.min(...times)
  const span = Math.max(Math.max(...times) - first, 1)
  const x = (time: number) => 8 + ((time - first) / span) * (width - 16)
  const y = (value: number) => height - 8 - ((value - min) / (max - min)) * (height - 16)
  const points = times.map((time, index) => [x(time), y(values[index]!)] as const)
  const date = (value: string) => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(new Date(value))
  const amount = (value: number) => `${formatNumber(value, locale)} ${unit}`
  const area = `${points.map(([px, py]) => `${px},${py}`).join(' ')} ${points.at(-1)![0]},${y(baseline)} ${points[0]![0]},${y(baseline)}`
  return (
    <div className={styles.chart}>
      <svg ref={svg} viewBox={`0 0 ${width} ${height}`} className={styles.svg} role="img" aria-label={label}>
        <polygon points={area} className={styles.area} />
        <line x1={0} x2={width} y1={y(baseline)} y2={y(baseline)} className={styles.baseline} />
        <polyline points={points.map(([px, py]) => `${px},${py}`).join(' ')} className={styles.line} />
        {points.map(([px, py], index) => (
          <circle key={data[index]!.date} cx={px} cy={py} r={points.length > 20 ? 2.5 : 3.5} className={styles.point}>
            <title>{`${date(data[index]!.date)}: ${amount(values[index]!)}`}</title>
          </circle>
        ))}
      </svg>
      <div className={styles.axis} aria-hidden="true">
        <span>{date(data[0]!.date)}</span>
        <span>{t('Baseline · {0}', [amount(baseline)])}</span>
        <span>{date(data.at(-1)!.date)}</span>
      </div>
    </div>
  )
}
