// Test the shipping file in a fresh offline profile.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const { readFileSync } = require('node:fs')
const { pathToFileURL } = require('node:url')
const url = pathToFileURL(process.argv[2] || 'Counter.html').href
const errors = []
async function run(browser, width) {
  const p = await browser.newPage({
    viewport: { width, height: 820 },
    offline: true,
    reducedMotion: 'reduce',
  })
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push('unexpected network request')
  })
  p.setDefaultTimeout(4500)
  const q = (s) => p.locator(s)
  const click = (s) => q(s).click()
  const btn = (name) => p.getByRole('button', { name, exact: true }).click()
  const text = (s) => q(s).innerText()
  const input = async (s, v) => {
    await q(s).fill(v)
    await q(s).press('Tab')
  }
  const fit = async () =>
    assert.ok(
      await p.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          (!document.querySelector('dialog').open ||
            document.querySelector('dialog').scrollWidth <=
              document.querySelector('dialog').clientWidth + 1),
      ),
      'overflow at ' + width,
    )
  await p.goto(url)
  await p.evaluate(() => document.fonts.ready.then(() => 1))
  assert.equal(await text('#profit'), '$24,000')
  await fit()
  await click('#scopeView')
  await fit()
  assert.match(await text('#floors'), /\$4,500/)
  assert.match(await text('#floors'), /\$52,500/)
  assert.equal(await text('#version'), 'Buyer request')
  await q('#floors button').nth(1).press('Enter')
  assert.equal(await text('#version'), 'Guided')
  assert.equal(await text('#profit'), '$31,500')
  await click('#back')
  assert.equal(await text('#version'), 'Buyer request')
  await p.goto(url + '#tour')
  await fit()
  await q('.choice').nth(1).click()
  assert.match(await text('#tour-metrics'), /60%/)
  await q('.choice').nth(2).click()
  assert.match(await text('#tour-metrics'), /62.5%/)
  await q('.pitch a').click()
  await q('#history').waitFor()
  assert.equal(await text('#profit'), '$24,000')
  const record = async (kind) => {
    await btn('Record round')
    await q('[name=kind]').selectOption(kind)
    await q('[name=factor]').selectOption('Onboarding')
    await q('[name=note]').fill('INTERNAL_ROUND')
    await fit()
    await btn('Save round')
  }
  await click('#history')
  await record('Buyer request')
  await click('#dismiss')
  await input('#price', '50000')
  await click('#history')
  await record('Offer sent')
  await record('Won')
  await fit()
  await click('#dismiss')
  await input('#price', '48000')
  await p.reload()
  await click('#history')
  assert.match(await text('.round-summary'), /50,000/)
  assert.equal(await q('.round').count(), 3)
  await q('.round summary').nth(1).click()
  assert.match(await text('.round[open]'), /INTERNAL_ROUND/)
  await fit()
  await btn('Results')
  assert.match(await text('#body'), /100%/)
  assert.match(await text('#body'), /26,000/)
  assert.match(await text('#body'), /Onboarding/)
  if (width === 1280) {
    const download = p.waitForEvent('download')
    await btn('Export results CSV')
    const csv = readFileSync(await (await download).path(), 'utf8')
    assert.match(csv, /USD,Won,Onboarding,Full service,50000.00,0.00,26000.00/)
    assert.doesNotMatch(csv, /Northstar|INTERNAL_ROUND/)
  }
  await fit()
  await click('#dismiss')
  await click('#proposal')
  await btn('Customize')
  await q('[name=seller]').fill('Example Studio')
  await q('[name=brand]').selectOption('Plum')
  await q('[name=validUntil]').fill('2030-06-01')
  await btn('Preview changes')
  await fit()
  assert.match(await text('#body .quote'), /Valid through 2030-06-01/)
  assert.equal(await text('#body .monogram'), 'ES')
  if (width === 1280) {
    const pdf = await p.pdf({ printBackground: true, preferCSSPageSize: true })
    const extracted = execFileSync('pdftotext', ['-layout', '-', '-'], {
      input: pdf,
      encoding: 'utf8',
    })
    assert.match(extracted, /2030-06-01/)
    assert.doesNotMatch(extracted, /INTERNAL_ROUND|margin|profit|50,000|18,000/i)
    const wait = p.waitForEvent('download')
    await btn('Save text')
    const txt = readFileSync(await (await wait).path(), 'utf8')
    assert.match(txt, /Valid through 2030-06-01/)
    assert.doesNotMatch(txt, /INTERNAL_ROUND|margin|profit|50,000|18,000/i)
  }
  await click('#dismiss')
  await click('#history')
  await btn('Reopen deal')
  await btn('Reopen')
  await btn('Results')
  assert.match(await text('#body'), /0 won · 0 lost/)
  await click('#dismiss')
  await q('.tour-link').click()
  await q('#tour').waitFor()
  await p.keyboard.press('h')
  assert.equal(await q('dialog').isVisible(), false)
  await q('.pitch a').click()
  await q('#history').waitFor()
  await click('#history')
  assert.equal(await q('.round').count(), 4)
  await click('#dismiss')
  await click('#discount')
  await q('#discount').press('Home')
  assert.equal(await text('#profit'), '$36,000')
  await input('#price', '48000')
  await click('#compare')
  await fit()
  assert.equal(await q('.cut').count(), 4)
  await q('.cut').nth(2).getByRole('button').click()
  assert.equal(await text('#version'), 'Guided')
  assert.equal(await text('#badge'), '60% margin')
  await p.reload()
  assert.equal(await q('#price').inputValue(), '52,500')
  await click('#versions')
  await q('.entry .item').first().click()
  assert.equal(await text('#version'), 'Buyer request')
  await btn('Try self-serve')
  assert.equal(await text('#badge'), '62.5% margin')
  await click('#back')
  assert.equal(await text('#version'), 'Buyer request')
  await click('#billing')
  await q('[name=delay]').selectOption('2')
  await btn('View payment schedule')
  assert.match(await text('#badge'), /9,000 cash gap/)
  await q('#timeline input').press('End')
  assert.match(await text('.month'), /24,000/)
  await btn('Invoice schedule')
  assert.match(await text('table'), /Month 3/)
  await fit()
  await p.keyboard.press('Escape')
  await click('#stackView')
  await click('#details')
  await q('[name=notes]').fill('INTERNAL_DRAFT')
  await btn('Save details')
  await click('#proposal')
  await fit()
  await btn('Add alternative')
  await q('.entry button').first().click()
  assert.equal(await q('#body .twin').count(), 1)
  await fit()
  if (width === 1280) {
    const file = await p.pdf({ printBackground: true, preferCSSPageSize: true })
    const extract = execFileSync('pdftotext', ['-layout', '-', '-'], {
      input: file,
      encoding: 'utf8',
    })
    assert.match(extract, /Northstar/)
    assert.match(extract, /52,500/)
    assert.match(extract, /48,000/)
    assert.doesNotMatch(
      extract,
      /INTERNAL_DRAFT|INTERNAL_ROUND|margin|profit|Buyer request|18,000|24,000|31,500/i,
    )
    const wait = p.waitForEvent('download')
    await btn('Save text')
    const content = readFileSync(await (await wait).path(), 'utf8')
    assert.match(content, /Option B/)
    assert.doesNotMatch(content, /INTERNAL_DRAFT|INTERNAL_ROUND|margin|profit|18,000/i)
  }
  await btn('Remove option B')
  await btn('Customize')
  await q('[name=seller]').fill('Studio <North>')
  await q('[name=message]').fill('Includes training for administrators.')
  await btn('Preview changes')
  assert.match(await text('#body .quote'), /Studio <North>/)
  assert.equal(await q('#body north').count(), 0)
  await p.keyboard.press('Escape')
  await click('#new')
  await q('[name=buyer]').fill('Lumen')
  await q('[name=currency]').selectOption('EUR')
  await btn('Create deal')
  assert.equal(await text('#buyer'), 'Lumen')
  await click('#costs')
  await q('[name="1"]').fill('750')
  await btn('Apply costs')
  await q('#levels button').nth(1).click()
  assert.equal(await text('#profit'), '€6,250')
  await fit()
  if (width === 1280) {
    await click('#deals')
    await btn('Backups')
    const wait = p.waitForEvent('download')
    await btn('Export backup')
    const file = await (await wait).path()
    const data = JSON.parse(readFileSync(file, 'utf8'))
    assert.equal(data.deals.length, 2)
    assert.equal(data.deals[1].rounds.length, 4)
    const upload = q('input[type=file]')
    await upload.setInputFiles({
      name: 'bad.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{}'),
    })
    await q('#body .error').waitFor({ state: 'visible' })
    await upload.setInputFiles(file)
    await btn('Import copies')
    await click('#deals')
    assert.equal(await q('.entry').count(), 4)
    await p.keyboard.press('Escape')
    await p.evaluate(() => localStorage.setItem('counter.deals.v1', 'bad data'))
    await p.reload()
    assert.ok(await q('#warning').isVisible())
    await q('#discount').press('Home')
    assert.equal(await p.evaluate(() => localStorage.getItem('counter.deals.v1')), 'bad data')
  }
  assert.deepEqual(errors, [])
  console.log('Passed at ' + width + 'px')
  await p.close()
}
;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined })
  try {
    for (const w of [1280, 800, 390, 320]) await run(browser, w)
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
