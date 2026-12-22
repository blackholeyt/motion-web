import { expect, test, type Page } from '@playwright/test'
import { openSettings } from './helpers'

test.use({ locale: 'en-US' })

test.beforeEach(async ({ context, page }) => {
  await context.addInitScript(() => {
    const key = 'motion.onboarding.v1.motion-local'
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ status: 'skipped', profileStepDone: true }))
    if (!localStorage.getItem('motion.consent.v1')) localStorage.setItem('motion.consent.v1', JSON.stringify({ version: 1, accepted_at: new Date().toISOString(), cloud_accepted_at: null }))
  })
  await page.goto('./')
  await expect(page.getByTestId('opening')).toBeHidden({ timeout: 5_000 })
  const hint = page.getByTestId('install-hint')
  if (await hint.isVisible()) await hint.getByRole('button', { name: 'Not now' }).first().click()
  await openSettings(page)
  await page.getByTestId('enterDemo').click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Demo Alex')
  await page.getByRole('link', { name: 'Blueprints' }).click()
})

const rows = (page: Page) => page.getByRole('main').locator('ol > li strong')

test('the list shows what a routine contains and when it was last trained', async ({ page }) => {
  const push = page.getByRole('button', { name: /^Push/ })
  await expect(push).toContainText('Bench Press, Overhead Press, Triceps Pushdown')
  await expect(push).toContainText('6 days ago')
})

test('exercises are reordered by dragging and by keyboard', async ({ page }) => {
  await page.getByRole('button', { name: /^Push/ }).click()
  await expect(rows(page)).toHaveText(['Bench Press', 'Overhead Press', 'Triceps Pushdown'])

  const handle = page.getByRole('button', { name: /^Move Bench Press/ })
  const from = (await handle.boundingBox())!
  const row = (await page.getByTestId('entry-Bench Press').boundingBox())!
  const x = from.x + from.width / 2
  const y = from.y + from.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, y + row.height, { steps: 6 })
  if (process.env.DRAG_SHOT) await page.screenshot({ path: process.env.DRAG_SHOT })
  await page.mouse.move(x, y + row.height * 2, { steps: 6 })
  await page.mouse.up()
  await expect(rows(page)).toHaveText(['Overhead Press', 'Triceps Pushdown', 'Bench Press'])

  // Escape leaves everything as it was.
  const first = (await page.getByRole('button', { name: /^Move Overhead Press/ }).boundingBox())!
  await page.mouse.move(first.x + 20, first.y + 20)
  await page.mouse.down()
  await page.mouse.move(first.x + 20, first.y + 20 + row.height * 2, { steps: 6 })
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await expect(rows(page)).toHaveText(['Overhead Press', 'Triceps Pushdown', 'Bench Press'])

  // The handle keeps the focus, so the arrow key can be pressed again.
  await handle.focus()
  await page.keyboard.press('ArrowUp')
  await expect(rows(page)).toHaveText(['Overhead Press', 'Bench Press', 'Triceps Pushdown'])
  await expect(handle).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(rows(page)).toHaveText(['Bench Press', 'Overhead Press', 'Triceps Pushdown'])
  // Quick presses in a row all count, even before the first one is stored.
  for (const key of ['ArrowDown', 'ArrowDown', 'ArrowUp', 'ArrowDown', 'ArrowUp', 'ArrowUp']) await page.keyboard.press(key)
  await expect(rows(page)).toHaveText(['Bench Press', 'Overhead Press', 'Triceps Pushdown'])

  // The new order is stored.
  await handle.focus()
  await page.keyboard.press('ArrowDown')
  await expect(rows(page)).toHaveText(['Overhead Press', 'Bench Press', 'Triceps Pushdown'])
  await page.getByRole('main').getByRole('button', { name: 'Blueprints' }).click()
  await expect(page.getByRole('button', { name: /^Push/ })).toContainText('Overhead Press, Bench Press')
})

test('an exercise is edited, moved and removed in one sheet', async ({ page }) => {
  await page.getByRole('button', { name: /^Push/ }).click()
  const bench = page.getByTestId('entry-Bench Press')
  await expect(bench).toContainText('3 × 6–10 reps, rest 90 s')

  await bench.getByRole('button', { name: /^Bench Press/ }).click()
  const sheet = page.getByRole('dialog', { name: 'Bench Press' })
  await sheet.getByRole('button', { name: '3 working sets +' }).click()
  await sheet.getByRole('button', { name: '0 warm-up sets +' }).click()
  await sheet.getByRole('textbox', { name: 'Rest override (seconds)' }).fill('120')
  await sheet.getByLabel('Superset').selectOption('A')
  await sheet.getByLabel('Position').selectOption('2 of 3')
  // Nothing changes before saving.
  await expect(bench).toContainText('3 × 6–10 reps, rest 90 s')
  await page.getByTestId('saveEntry').click()
  await expect(bench).toContainText('4 × 6–10 reps, 1 warm-up, rest 120 s')
  await expect(bench).toContainText('Superset A')
  await expect(rows(page)).toHaveText(['Overhead Press', 'Bench Press', 'Triceps Pushdown'])

  await bench.getByRole('button', { name: /^Bench Press/ }).click()
  await sheet.getByRole('button', { name: '4 working sets +' }).click()
  await sheet.getByRole('button', { name: 'Cancel' }).click()
  await expect(bench).toContainText('4 × 6–10')

  await bench.getByRole('button', { name: /^Bench Press/ }).click()
  await page.getByTestId('removeEntry').click()
  await expect(rows(page)).toHaveText(['Overhead Press', 'Triceps Pushdown'])

  // It can be added again from the own exercises; those already in the routine are not offered twice.
  await page.getByTestId('routineExerciseCatalogue').click()
  const own = page.getByRole('dialog', { name: 'Exercises' })
  await expect(own.getByRole('button', { name: 'Overhead Press Progress tracking' })).toHaveCount(0)
  await own.getByRole('button', { name: 'Bench Press Progress tracking' }).click()
  await expect(rows(page)).toHaveText(['Overhead Press', 'Triceps Pushdown', 'Bench Press'])
})
