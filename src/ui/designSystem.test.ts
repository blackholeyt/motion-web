import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'

const root = join(process.cwd(), 'src')
// The opening scales its wordmark to the screen; the finish screens must fit one page.
const ownSizes = ['opening.module.css', 'progress.module.css']
const sheets = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.css') && !file.endsWith('theme.css'))

test.each(sheets)('%s uses the shared type scale and radii', (file) => {
  const css = readFileSync(join(root, file), 'utf8')
  const sizes = [...css.matchAll(/font-size:\s*([^;]+);/g)].map((match) => match[1]!)
  const strays = sizes.filter((size) => !/^var\(--text-(xs|s|m|l|xl|2xl|3xl|4xl)\)$/.test(size))
  if (ownSizes.some((name) => file.endsWith(name))) expect(strays.filter((size) => !/^(clamp|min)\(|^10px$/.test(size))).toEqual([])
  else expect(strays).toEqual([])

  // Up to 4px is the rounding of bars and marks, not a corner style.
  const radii = [...css.matchAll(/border-radius:\s*([^;]+);/g)].flatMap((match) => match[1]!.split(/\s+/))
  expect(radii.filter((radius) => !/^(var\(--radius-(l|m|s|full)\)|0|[1-4]px|inherit)$/.test(radius))).toEqual([])
  expect(css).not.toMatch(/text-transform:\s*uppercase/)
})
