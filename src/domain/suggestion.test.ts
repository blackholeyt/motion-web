import { suggestSession } from './suggestion'

const now = new Date(2026, 10, 12, 12)
const ago = (days: number) => new Date(2026, 10, 12 - days, 9).toISOString()
const routine = (id: string, createdDaysAgo = 200) => ({ id, created_at: ago(createdDaysAgo) })
const trained = (blueprint_id: string | null, daysAgo: number) => ({ blueprint_id, performed_at: ago(daysAgo) })

describe('suggested session without a plan', () => {
  it('picks the routine that has rested the longest, by its latest workout', () => {
    const workouts = [trained('push', 9), trained('push', 2), trained('pull', 4), trained('legs', 3), trained(null, 1)]
    expect(suggestSession([routine('push'), routine('pull'), routine('legs')], workouts, now)).toEqual({ blueprintID: 'pull', last: ago(4) })
  })

  it('puts a new routine first', () => {
    expect(suggestSession([routine('push'), routine('arms', 1)], [trained('push', 3)], now)).toEqual({ blueprintID: 'arms', last: null })
  })

  it('ignores routines nobody uses any more', () => {
    expect(suggestSession([routine('old'), routine('unused'), routine('push')], [trained('old', 60), trained('push', 1)], now)?.blueprintID).toBe('push')
    expect(suggestSession([routine('old')], [trained('old', 60)], now)).toBeNull()
    expect(suggestSession([], [], now)).toBeNull()
  })
})
