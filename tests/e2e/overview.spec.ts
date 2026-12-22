import { expect, test, type Page } from '@playwright/test'
import { openSettings } from './helpers'

test.use({ locale: 'en-US' })

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => {
    const key = 'motion.onboarding.v1.motion-local'
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ status: 'skipped', profileStepDone: true }))
    if (!localStorage.getItem('motion.consent.v1')) localStorage.setItem('motion.consent.v1', JSON.stringify({ version: 1, accepted_at: new Date().toISOString(), cloud_accepted_at: null }))
  })
})

async function openDemo(page: Page) {
  await page.goto('./')
  await expect(page.getByTestId('opening')).toBeHidden({ timeout: 5_000 })
  const hint = page.getByTestId('install-hint')
  if (await hint.isVisible()) await hint.getByRole('button', { name: 'Not now' }).first().click()
  await openSettings(page)
  await page.getByTestId('enterDemo').click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Demo Alex')
}

test('the dashboard names a concrete session, starts it and still offers the others', async ({ page }) => {
  await openDemo(page)
  // Push was trained 6 days ago, Pull 4 and Legs 2.
  const card = page.getByTestId('sessionCard')
  await expect(card.getByRole('heading')).toHaveText('Push')
  await expect(card).toContainText('last trained 6 days ago')
  await expect(card).toContainText('3 exercises · 9 sets')
  await expect(card).toContainText('Bench Press, Overhead Press, Triceps Pushdown')

  await page.getByTestId('chooseOther').click()
  await expect(page.getByTestId('chooseBlueprint-Legs')).toBeVisible()
  await page.getByRole('button', { name: 'Cancel' }).click()

  await page.getByTestId('startSuggestedSession').click()
  await expect(page).toHaveURL(/#\/workout\//)
  await expect(page.getByText('Bench Press').first()).toBeVisible()
})

test('the week strip shows seven days and opens a trained one', async ({ page }) => {
  await openDemo(page)
  const strip = page.getByTestId('weekStrip')
  await expect(strip.getByRole('listitem')).toHaveCount(7)
  await expect(strip.locator('[aria-current=date]')).toHaveCount(1)
  // The demo trains 6, 4 and 2 days ago, so how many fall into this week depends on the weekday.
  const today = (new Date().getDay() + 6) % 7
  const expected = [6, 4, 2].filter((days) => days <= today).length
  await expect(strip.locator('[data-state=trained]')).toHaveCount(expected)
  if (expected > 0) {
    await strip.getByRole('button').last().click()
    await expect(page).toHaveURL(/#\/history/)
  }
})

test('a record opens the exercise with its best set, goal and sessions', async ({ page }) => {
  await openDemo(page)
  await page.getByRole('link', { name: 'Progress' }).click()
  await page.getByTestId('record-Deadlift').click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Deadlift')
  // The list was scrolled down; the page starts at its top.
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  const best = page.getByTestId('exerciseBest')
  await expect(best).toContainText('115 kg')
  await expect(page.getByRole('img', { name: 'Strength trend of Deadlift in kg' })).toBeVisible()
  await expect(page.getByTestId('exerciseSession')).toHaveCount(6)
  await expect(page.getByTestId('exerciseSession').first()).toContainText('115 kg × 8, 8, 6')

  await page.getByTestId('editGoal').click()
  await page.getByRole('textbox', { name: 'Goal in kg' }).fill('120')
  await page.getByTestId('saveGoal').click()
  await expect(best).toContainText('5 kg to go')

  // The goal also shows in the list.
  await page.getByRole('main').getByRole('button', { name: 'Progress' }).click()
  await expect(page.getByTestId('record-Deadlift')).toContainText('5 kg to go')

  await page.goto('./#/progress/unknown')
  await expect(page.getByText('This exercise is no longer in your library.')).toBeVisible()
})

test('an active plan names its session and marks its days in the week', async ({ page }) => {
  await openDemo(page)
  await page.getByTestId('editTrainingPlan').click()
  await page.getByRole('switch', { name: 'Training plan active' }).check()
  await page.getByTestId('addPlanBlueprint').click()
  await page.getByRole('button', { name: /^Pull/ }).click()
  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
  for (const day of days) await page.getByRole('switch', { name: day }).check()
  await page.getByTestId('saveTrainingPlan').click()

  const card = page.getByTestId('sessionCard')
  await expect(card).toContainText('Today')
  await expect(card.getByRole('heading')).toHaveText('Pull')
  await expect(page.getByTestId('startPlannedSession')).toHaveText('Start workout')
  // Today and every day left in this week.
  const today = (new Date().getDay() + 6) % 7
  await expect(page.getByTestId('weekStrip').locator('[data-state=planned]')).toHaveCount(7 - today)

  await page.getByRole('button', { name: 'Plan options' }).click()
  await page.getByRole('menuitem', { name: 'Skip session' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Skip session' }).click()
  await expect(page.getByTestId('startPlannedSession')).toHaveText('Start early')
  if (process.env.PLAN_SHOT) await page.screenshot({ path: process.env.PLAN_SHOT })
})
