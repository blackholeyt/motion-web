import { ChevronRight, Crown, GripVertical } from 'lucide-react'
import { useState, type Ref } from 'react'
import { exerciseLabel } from '../../domain/catalogue'
import { entrySummary } from '../../domain/guidance'
import { useT } from '../../i18n'
import { orderEntries, type BlueprintEntry } from '../../store/blueprints'
import { usePreferences } from '../../store/profile'
import { useReorder } from '../../ui/useReorder'
import { EntryEditor } from './EntryEditor'
import styles from './detail.module.css'

/** The exercises of a routine, one line each: tap to edit, drag the handle to reorder. */
export function EntryList({ entries }: { entries: BlueprintEntry[] }) {
  const { t } = useT()
  const { restTimerSeconds } = usePreferences()
  const [editing, setEditing] = useState<string | null>(null)
  const { list, order, draggedID, handleProps, rowStyle } = useReorder(
    entries.map(({ entry }) => entry.id),
    orderEntries,
  )
  const name = ({ exercise }: BlueprintEntry) => (exercise ? exerciseLabel(t, exercise.name) : '')
  const edited = entries.find(({ entry }) => entry.id === editing)
  return (
    <>
      <ol className={styles.entries} ref={list as Ref<HTMLOListElement>} data-dragging={draggedID !== null}>
        {order.map((id, index) => {
          const item = entries.find(({ entry }) => entry.id === id)
          if (!item) return null
          const { entry, exercise } = item
          return (
            <li key={id} className={id === draggedID ? styles.dragged : ''} style={rowStyle(id)} data-testid={`entry-${exercise?.name}`}>
              <button type="button" className={styles.entry} onClick={() => setEditing(id)}>
                <span className={styles.entryText}>
                  <strong>
                    {name(item)}
                    {exercise?.is_pr_tracked && <Crown size={14} className={styles.crown} aria-label={t('PR tracking enabled in exercise library')} />}
                  </strong>
                  <small>{entrySummary(entry, entry.guidance?.restSeconds ?? exercise?.rest_seconds ?? restTimerSeconds, t)}</small>
                  {entry.superset_group && <span className={styles.group}>{t('Superset {0}', [entry.superset_group])}</span>}
                </span>
                <ChevronRight size={16} aria-hidden="true" />
              </button>
              {entries.length > 1 && (
                <button type="button" className={styles.handle} aria-label={t('Move {0}, position {1} of {2}', [name(item), index + 1, order.length])} aria-description={t('Drag, or use the up and down arrow keys')} {...handleProps(id)}>
                  <GripVertical size={20} aria-hidden="true" />
                </button>
              )}
            </li>
          )
        })}
      </ol>
      {edited && <EntryEditor key={edited.entry.id} item={edited} entries={entries} onClose={() => setEditing(null)} />}
    </>
  )
}
