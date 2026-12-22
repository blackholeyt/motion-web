import { expect, test, type Page } from '@playwright/test'

test.use({ locale: 'de-DE' })

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => {
    localStorage.setItem('motion.onboarding.v1.motion-local', JSON.stringify({ status: 'skipped', profileStepDone: true }))
    localStorage.setItem('motion.consent.v1', JSON.stringify({ version: 1, accepted_at: new Date().toISOString(), cloud_accepted_at: null }))
  })
})

async function openDemo(page: Page) {
  await page.goto('./#/settings')
  await expect(page.getByTestId('opening')).toBeHidden({ timeout: 5_000 })
  const hint = page.getByTestId('install-hint')
  if (await hint.isVisible()) await hint.getByRole('button', { name: 'Nicht jetzt' }).first().click()
  await page.getByTestId('enterDemo').click()
  await expect(page.getByTestId('sandboxPreparing')).toBeVisible()
  await expect(page.getByTestId('sandboxPreparing')).toBeHidden({ timeout: 15_000 })
}

test('catalogue exercises, dates and finished sets read German', async ({ page }) => {
  await openDemo(page)

  await page.getByRole('link', { name: 'Verlauf' }).click()
  const latest = page.getByTestId('history-Legs · Demo').first()
  await expect(latest).toContainText('Kniebeugen')
  // Weekday and time only; day, month and year already stand next to it and above.
  await expect(latest).toContainText(/(Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag|Sonntag), \d{2}:\d{2}/)
  await expect(latest).not.toContainText(/20\d\d/)
  await page.getByRole('searchbox').fill('Kreuzheben')
  await expect(page.getByTestId('history-Pull · Demo').first()).toBeVisible()
  await expect(page.getByTestId('history-Legs · Demo')).toHaveCount(0)

  await page.getByRole('link', { name: 'Routinen' }).click()
  await page.getByRole('button', { name: /^Push/ }).click()
  await expect(page.getByText('nach links wischen')).toHaveCount(0)
  await page.getByTestId('startWorkout').click()
  const card = page.getByTestId('set-Bench Press-1')
  await expect(card.getByRole('heading', { name: 'Bankdrücken' })).toBeVisible()
  await expect(card.getByTestId('complete-1')).toHaveText('Satz abschließen')
  await card.getByTestId('complete-1').click()
  await expect(card.getByTestId('complete-1')).toHaveText('Satz erledigt')
  // The rest timer appears at the same moment and must not hold the view back.
  await expect(page.getByTestId('restStage')).toBeVisible()
  // The demo banner takes room above the workout; nothing may be pushed off the screen below.
  await expect(page.getByTestId('restSkip')).toBeInViewport({ ratio: 1 })
  await expect(page.locator('[data-testid="focusSlide"][data-active="true"]')).toHaveAttribute('data-index', '1')
})

test('the strength trend uses the full width of its card', async ({ page }) => {
  await openDemo(page)
  await page.getByRole('link', { name: 'Fortschritt' }).click()
  const chart = page.getByTestId('strengthTrend').locator('svg[role="img"]')
  await expect(chart).toBeVisible()
  const share = () => chart.evaluate((svg) => svg.querySelector('polyline')!.getBoundingClientRect().width / svg.getBoundingClientRect().width)
  await expect.poll(share).toBeGreaterThan(0.9)
})
