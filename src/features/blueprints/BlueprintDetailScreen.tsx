import { ChevronLeft, Ellipsis, PencilLine, Play, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import type { Exercise } from '../../data/types'
import { storedExerciseName } from '../../domain/catalogue'
import { useT } from '../../i18n'
import { addEntry, deleteBlueprint, DuplicateEntryError, renameBlueprint } from '../../store/blueprints'
import { useBlueprint, useEntries, useLibrary } from '../../store/hooks'
import { createExercise } from '../../store/library'
import { ConfirmDialog, Sheet } from '../../ui/Sheet'
import { Loading, SkeletonBlock } from '../../ui/Skeleton'
import { Group, Menu, PrimaryButton, RowButton, Stepper, TextButton, TextRow } from '../../ui/controls'
import { ExerciseBrowser } from '../exercises/ExerciseBrowser'
import { EntryList } from './EntryList'
import styles from './detail.module.css'

export function BlueprintDetailScreen() {
  const { id } = useParams()
  const { t } = useT()
  const navigate = useNavigate()
  const blueprint = useBlueprint(id)
  const entries = useEntries(id) ?? []
  const library = useLibrary() ?? []
  const [name, setName] = useState('')
  const [browsing, setBrowsing] = useState(false)
  const [creating, setCreating] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (blueprint) setName(blueprint.name)
  }, [blueprint?.id])

  if (blueprint === undefined)
    return (
      <Loading>
        <SkeletonBlock height={34} width="55%" />
        <SkeletonBlock height={52} radius="var(--radius-m)" />
        <SkeletonBlock height={220} radius="var(--radius-m)" />
      </Loading>
    )
  if (blueprint === null || blueprint.deleted_at) return <p>{t('Workout unavailable')}</p>

  const add = async (exercise: Exercise, sets = 3) => {
    try {
      await addEntry(blueprint.id, exercise, sets)
    } catch (failure) {
      setError(failure instanceof DuplicateEntryError ? t(failure.message) : String(failure))
    }
  }

  return (
    <div className={styles.screen}>
      <header className={styles.top}>
        <TextButton onClick={() => navigate('/blueprints')}>
          <ChevronLeft size={20} aria-hidden="true" /> {t('Blueprints')}
        </TextButton>
        <Menu label={t('Edit')} icon={<Ellipsis size={22} />} items={[{ label: t('Delete'), role: 'destructive', onSelect: () => setDeleting(true) }]} />
      </header>
      <input
        className={styles.name}
        aria-label={t('Name')}
        value={name}
        placeholder={t('e.g. Push, Pull or Legs')}
        autoComplete="off"
        enterKeyHint="done"
        onChange={(event) => setName(event.target.value)}
        onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
        onBlur={() => (name.trim() ? renameBlueprint(blueprint, name) : setName(blueprint.name))}
      />
      <p className={styles.total}>{entries.length > 0 ? t('{0} exercises · {1} sets', [entries.length, entries.reduce((sum, { entry }) => sum + entry.target_sets, 0)]) : t('Add an exercise to get started.')}</p>
      {entries.length > 0 && <EntryList entries={entries} />}
      <Group>
        <RowButton onClick={() => setBrowsing(true)} testID="routineExerciseCatalogue">
          <Plus size={18} aria-hidden="true" /> {t('Add Exercise')}
        </RowButton>
        <RowButton onClick={() => setCreating(true)}>
          <PencilLine size={18} aria-hidden="true" /> {t('New Exercise')}
        </RowButton>
      </Group>
      <div className={styles.startBar}>
        <PrimaryButton onClick={() => navigate(`/workout/new?blueprint=${blueprint.id}`)} disabled={entries.length === 0} testID="startWorkout">
          <Play size={18} aria-hidden="true" /> {t('Start Workout')}
        </PrimaryButton>
      </div>

      <Sheet open={browsing} onClose={() => setBrowsing(false)} title={t('Exercises')} trailing={<TextButton onClick={() => setBrowsing(false)}>{t('Close')}</TextButton>}>
        <ExerciseBrowser
          requiresLogging
          hidden={entries.map(({ entry }) => entry.exercise_id)}
          onSelect={async (exercise) => {
            await add(exercise)
            setBrowsing(false)
          }}
        />
      </Sheet>
      {creating && (
        <ExerciseNameSheet
          onClose={() => setCreating(false)}
          onSave={async (exerciseName, sets) => {
            const existing = library.find((exercise) => exercise.name === storedExerciseName(t, exerciseName, library))
            await add(existing ?? (await createExercise(exerciseName)), sets)
          }}
        />
      )}
      <ConfirmDialog
        open={deleting}
        title={t('Delete')}
        message={blueprint.name}
        onDismiss={() => setDeleting(false)}
        actions={[
          {
            label: t('Delete'),
            role: 'destructive',
            onSelect: async () => {
              await deleteBlueprint(blueprint)
              navigate('/blueprints')
            },
          },
          { label: t('Cancel'), role: 'cancel', onSelect: () => setDeleting(false) },
        ]}
      />
      <ConfirmDialog open={error !== null} title={t('Unable to Save')} message={error ?? ''} onDismiss={() => setError(null)} actions={[{ label: t('Dismiss'), role: 'cancel', onSelect: () => setError(null) }]} />
    </div>
  )
}

function ExerciseNameSheet({ onClose, onSave }: { onClose: () => void; onSave: (name: string, sets: number) => void | Promise<void> }) {
  const { t } = useT()
  const [name, setName] = useState('')
  const [sets, setSets] = useState(3)
  return (
    <Sheet
      open
      onClose={onClose}
      title={t('New Exercise')}
      leading={<TextButton onClick={onClose}>{t('Cancel')}</TextButton>}
      trailing={
        <TextButton
          strong
          disabled={!name.trim()}
          onClick={async () => {
            await onSave(name.trim(), sets)
            onClose()
          }}
        >
          {t('Save')}
        </TextButton>
      }
    >
      <Group>
        <TextRow label={t('Exercise name')} value={name} onChange={setName} autoFocus />
        <Stepper label={t('{0} sets', [sets])} value={sets} min={1} max={100} onChange={setSets} />
      </Group>
    </Sheet>
  )
}
