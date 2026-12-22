/** Moves the item at `from` to `to`; everything in between makes room. */
export function moved<T>(items: readonly T[], from: number, to: number): T[] {
  const result = [...items]
  const [item] = result.splice(from, 1)
  result.splice(to, 0, item!)
  return result
}

export interface Span {
  top: number
  height: number
}

/** Where a row dragged by `offset` pixels would land: it passes a neighbour once it covers that row's middle. */
export function dropIndex(rows: Span[], from: number, offset: number): number {
  const row = rows[from]!
  const top = row.top + offset
  const bottom = top + row.height
  let index = from
  while (index < rows.length - 1 && bottom > rows[index + 1]!.top + rows[index + 1]!.height / 2) index++
  while (index > 0 && top < rows[index - 1]!.top + rows[index - 1]!.height / 2) index--
  return index
}
