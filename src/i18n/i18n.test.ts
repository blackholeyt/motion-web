import { catalogue, exerciseLabel, storedExerciseName } from '../domain/catalogue'
import { resolveLanguage, translate } from '.'
import { de } from './de'
import iosCatalog from './de-ios.json'

describe('i18n', () => {
  it('follows the device language unless chosen explicitly', () => {
    expect(resolveLanguage('device', ['de-DE', 'en'])).toBe('de')
    expect(resolveLanguage('device', ['fr-FR'])).toBe('en')
    expect(resolveLanguage('en', ['de-DE'])).toBe('en')
  })

  it('uses English text as key and fills placeholders', () => {
    expect(translate('en', '{count} saved sessions', { count: 3 })).toBe('3 saved sessions')
    expect(translate('de', '{count} saved sessions', { count: 3 })).toBe('3 gespeicherte Trainings')
    expect(translate('de', 'Blueprints')).toBe('Routinen')
  })

  it('has a German name for every catalogue exercise', () => {
    const known: Record<string, string> = { ...iosCatalog, ...de }
    expect(catalogue.filter((movement) => !known[movement.name]).map((movement) => movement.name)).toEqual([])
  })

  it('translates catalogue exercises for display only and leaves own names alone', () => {
    const german = (text: string) => translate('de', text)
    expect(exerciseLabel(german, 'Deadlift')).toBe('Kreuzheben')
    // "Back" is a navigation term in the dictionary, but not a catalogue exercise.
    expect(exerciseLabel(german, 'Back')).toBe('Back')
    expect(exerciseLabel((text) => translate('en', text), 'Deadlift')).toBe('Deadlift')
  })

  it('finds the saved exercise behind a typed German name', () => {
    const german = (text: string) => translate('de', text)
    expect(storedExerciseName(german, ' kreuzheben ', [{ name: 'Deadlift' }])).toBe('Deadlift')
    // An exercise saved under exactly that name wins; unknown names stay as typed.
    expect(storedExerciseName(german, 'Kreuzheben', [{ name: 'Deadlift' }, { name: 'Kreuzheben' }])).toBe('Kreuzheben')
    expect(storedExerciseName(german, 'Kreuzheben', [])).toBe('Kreuzheben')
  })
})
