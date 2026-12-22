import { useState } from 'react'
import type { BlueprintExercise, Guidance, Measurement, Progression, SupersetGroup } from '../../data/types'
import { exerciseLabel } from '../../domain/catalogue'
import { emptyGuidance, entryMeasurement, preferences, validationError } from '../../domain/guidance'
import { measurements } from '../../domain/measurement'
import { moved } from '../../domain/reorder'
import { useT } from '../../i18n'
import { orderEntries, removeEntry, updateEntry, type BlueprintEntry } from '../../store/blueprints'
import { Sheet } from '../../ui/Sheet'
import { Group, RowButton, SelectRow, Stepper, TextButton, TextRow } from '../../ui/controls'
import { supersetOptions } from './supersets'
import styles from './detail.module.css'

const toText = (value: number | null | undefined) => (value == null ? '' : String(value))
const toNumber = (text: string) => (text.trim() === '' ? null : Number(text))

/** RoutineGuidanceEditor.swift: sets, targets, rest, notes and place of an exercise, for this routine only. */
export function EntryEditor({ item, entries, onClose }: { item: BlueprintEntry; entries: BlueprintEntry[]; onClose: () => void }) {
  const { entry, exercise } = item
  const { t } = useT()
  const [initial] = useState(() => ({ ...emptyGuidance(), ...entry.guidance, measurement: entryMeasurement(entry, exercise) }))
  const index = entries.findIndex((candidate) => candidate.entry.id === entry.id)
  const [sets, setSets] = useState(entry.target_sets)
  const [warmUps, setWarmUps] = useState(entry.warm_up_sets)
  const [group, setGroup] = useState<SupersetGroup | ''>(entry.superset_group ?? '')
  const [position, setPosition] = useState(index)
  const [draft, setDraft] = useState<Guidance>(initial)
  const [lower, setLower] = useState(toText(initial.minimumReps))
  const [upper, setUpper] = useState(toText(initial.maximumReps))
  const [duration, setDuration] = useState(toText(initial.durationSeconds))
  const [rest, setRest] = useState(toText(initial.restSeconds))
  const type = draft.measurement ?? 'Load & reps'
  const candidate: Guidance = { ...draft, minimumReps: toNumber(lower), maximumReps: toNumber(upper), durationSeconds: toNumber(duration), restSeconds: toNumber(rest) }
  const validation = [lower, upper, duration, rest].some((text) => text.trim() !== '' && !/^\d+$/.test(text.trim()))
    ? 'Use whole numbers, or leave optional targets blank.'
    : validationError(candidate, type)

  // Opening an exercise and changing only its sets must not turn blank targets into stored ones.
  const guided = draft !== initial || lower !== toText(initial.minimumReps) || upper !== toText(initial.maximumReps) || duration !== toText(initial.durationSeconds) || rest !== toText(initial.restSeconds)
  const save = async () => {
    const change: Partial<BlueprintExercise> = {}
    if (sets !== entry.target_sets) change.target_sets = sets
    if (warmUps !== entry.warm_up_sets) change.warm_up_sets = warmUps
    if ((group || null) !== entry.superset_group) change.superset_group = group || null
    if (guided) change.guidance = candidate
    if (Object.keys(change).length > 0) await updateEntry(entry, change)
    if (position !== index) await orderEntries(moved(entries.map((candidate) => candidate.entry.id), index, position))
    onClose()
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={exercise ? exerciseLabel(t, exercise.name) : ''}
      leading={<TextButton onClick={onClose}>{t('Cancel')}</TextButton>}
      trailing={
        <TextButton
          strong
          disabled={validation !== null}
          onClick={save}
          testID="saveEntry"
        >
          {t('Save')}
        </TextButton>
      }
    >
      <Group>
        <Stepper label={t('{0} working sets', [sets])} value={sets} min={1} max={1000} onChange={setSets} />
        <Stepper label={t('{0} warm-up sets', [warmUps])} value={warmUps} min={0} max={20} onChange={setWarmUps} />
      </Group>
      <Group
        title={t('Targets and rest')}
        footer={t('Blank targets are optional. Blank rest uses the exercise default, then the global timer setting. Targets guide working sets; they never fill logged results.')}
      >
        <SelectRow<Measurement>
          label={t('Measurement')}
          value={type}
          options={measurements.map((value) => ({ value, label: t(value) }))}
          onChange={(measurement) => {
            setDraft({ ...draft, measurement, progression: 'Not selected' })
            setLower('')
            setUpper('')
            setDuration('')
          }}
        />
        {type === 'Duration' ? (
          <TextRow label={t('Duration target (seconds)')} value={duration} onChange={setDuration} placeholder={t('Optional')} inputMode="numeric" />
        ) : (
          <>
            <TextRow label={t('Minimum reps')} value={lower} onChange={setLower} placeholder={t('Optional')} inputMode="numeric" />
            <TextRow label={t('Maximum reps')} value={upper} onChange={setUpper} placeholder={t('Optional')} inputMode="numeric" />
          </>
        )}
        <TextRow label={t('Rest override (seconds)')} value={rest} onChange={setRest} placeholder={t('Optional')} inputMode="numeric" />
      </Group>
      <Group title={t('Notes')}>
        <textarea className={styles.notes} value={draft.notes} placeholder={t('Setup or technique reminders')} onChange={(event) => setDraft({ ...draft, notes: event.target.value })} rows={4} />
      </Group>
      <Group title={t('Progression preference')} footer={t('Optional and explicitly chosen by you. This stores your preference; it does not change next-session targets.')}>
        <SelectRow<Progression> label={t('Preference')} value={draft.progression} options={preferences(type).map((value) => ({ value, label: t(value) }))} onChange={(progression) => setDraft({ ...draft, progression })} />
      </Group>
      {entries.length > 1 && (
        <Group title={t('Order')} footer={t('Same group: alternate working sets in routine order, then rest. Each exercise keeps its own results.')}>
          <SelectRow label={t('Position')} value={String(position)} options={entries.map((_, place) => ({ value: String(place), label: t('{0} of {1}', [place + 1, entries.length]) }))} onChange={(value) => setPosition(Number(value))} />
          <SelectRow<SupersetGroup | ''> label={t('Superset')} value={group} options={supersetOptions(t)} onChange={setGroup} />
        </Group>
      )}
      {validation && (
        <p className={styles.error} role="alert">
          {t(validation)}
        </p>
      )}
      <Group footer={t('Everything here applies to this routine and its future sessions only.')}>
        <RowButton
          tone="destructive"
          onClick={async () => {
            await removeEntry(entry)
            onClose()
          }}
          testID="removeEntry"
        >
          {t('Remove from routine')}
        </RowButton>
      </Group>
    </Sheet>
  )
}
