import { dropIndex, moved } from './reorder'

describe('reordering a list', () => {
  it('moves an item in both directions', () => {
    expect(moved(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd'])
    expect(moved(['a', 'b', 'c', 'd'], 3, 1)).toEqual(['a', 'd', 'b', 'c'])
  })

  it('passes a neighbour once the dragged row covers its middle', () => {
    const rows = [0, 60, 120].map((top) => ({ top, height: 60 }))
    expect(dropIndex(rows, 0, 29)).toBe(0)
    expect(dropIndex(rows, 0, 31)).toBe(1)
    expect(dropIndex(rows, 0, 120)).toBe(2)
    expect(dropIndex(rows, 2, -31)).toBe(1)
    expect(dropIndex(rows, 2, -200)).toBe(0)
  })

  it('copes with rows of different heights', () => {
    const rows = [{ top: 0, height: 60 }, { top: 60, height: 100 }, { top: 160, height: 60 }]
    expect(dropIndex(rows, 0, 45)).toBe(0)
    expect(dropIndex(rows, 0, 55)).toBe(1)
  })
})
