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
    assert.doesNotMatch(extract, /INTERNAL_DRAFT|margin|profit|Buyer request|18,000|24,000|31,500/i)
    const wait = p.waitForEvent('download')
    await btn('Save text')
    const content = readFileSync(await (await wait).path(), 'utf8')
    assert.match(content, /Option B/)
    assert.doesNotMatch(content, /INTERNAL_DRAFT|margin|profit|18,000/i)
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
