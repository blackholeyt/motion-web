import { currentSetIndex, indexAtScroll, nextOpenIndex, segmentGroups, setPosition } from './focus'

const row = (is_completed: boolean, is_skipped = false) => ({ set: { is_completed, is_skipped } })

describe('focus view positions', () => {
  it('opens on the first set that is neither completed nor skipped', () => {
    expect(currentSetIndex([row(true), row(true), row(false), row(false)])).toBe(2)
    expect(currentSetIndex([row(true), row(false, true), row(false)])).toBe(2)
    expect(currentSetIndex([row(false), row(false)])).toBe(0)
  })

  it('shows the last set when everything is done, and the first card for an empty workout', () => {
    expect(currentSetIndex([row(true), row(true, false), row(false, true)])).toBe(2)
    expect(currentSetIndex([])).toBe(0)
  })

  it('advances to the next open set, skipping completed and skipped ones', () => {
    expect(nextOpenIndex([row(true), row(false), row(false)], 0)).toBe(1)
    expect(nextOpenIndex([row(true), row(true), row(false, true), row(false)], 1)).toBe(3)
  })

  it('wraps to an earlier open set when nothing is left below, and gives -1 when all is done', () => {
    expect(nextOpenIndex([row(false), row(true), row(true)], 2)).toBe(0)
    expect(nextOpenIndex([row(true), row(true), row(false, true)], 1)).toBe(-1)
  })

  it('maps a scroll position to a card and stays within bounds', () => {
    expect(indexAtScroll(0, 500, 3)).toBe(0)
    expect(indexAtScroll(260, 500, 3)).toBe(1)
    expect(indexAtScroll(5000, 500, 3)).toBe(2)
    expect(indexAtScroll(-20, 500, 3)).toBe(0)
    expect(indexAtScroll(100, 0, 3)).toBe(0)
  })
})

describe('segmentGroups', () => {
  const row = (id: string, superset_group: string | null = null) => ({ exercise: { id, superset_group } })

  it('puts consecutive sets of one exercise into one block', () => {
    expect(segmentGroups([row('a'), row('a'), row('b'), row('b'), row('b')]).map((group) => group.indices)).toEqual([[0, 1], [2, 3, 4]])
  })

  it('keeps a superset together and splits an exercise that comes back later', () => {
    const rows = [row('a', 'A'), row('b', 'A'), row('a', 'A'), row('c'), row('a')]
    expect(segmentGroups(rows).map((group) => group.indices)).toEqual([[0, 1, 2], [3], [4]])
  })
})

describe('setPosition', () => {
  const row = (id: string, exercise: string, is_warm_up = false) => ({ set: { id, is_warm_up }, exercise: { id: exercise } })

  it('counts within the exercise, with warm-ups on their own', () => {
    const rows = [row('w', 'a', true), row('a1', 'a'), row('a2', 'a'), row('b1', 'b')]
    expect(rows.map((each) => setPosition(rows, each))).toEqual([{ number: 1, total: 1 }, { number: 1, total: 2 }, { number: 2, total: 2 }, { number: 1, total: 1 }])
  })

  it('ignores the other exercise between the rounds of a superset', () => {
    const rows = [row('a1', 'a'), row('b1', 'b'), row('a2', 'a'), row('b2', 'b')]
    expect(setPosition(rows, rows[2]!)).toEqual({ number: 2, total: 2 })
  })
})
