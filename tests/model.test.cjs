const test = require('node:test')
const assert = require('node:assert/strict')
const {
  sample,
  measure,
  minimum,
  options,
  installments,
  parseBook,
  proposal,
  blankDeal,
} = require('../web/model.js')
const d = sample(),
  ask = d.offers[0]
test('Northstar preserves the ask and finds three viable paths', () => {
  const first = measure(ask)
  assert.equal(first.profit, 2400000)
  assert.equal(first.margin, 50)
  assert.equal(first.floorPrice, 6000000)
  const before = JSON.stringify(ask)
  const paths = options(ask)
  assert.deepEqual(
    paths.map((o) => [o.tier, o.price]),
    [
      [2, 6000000],
      [1, 5250000],
      [0, 4800000],
    ],
  )
  assert.ok(paths.every((x) => measure(x).ok))
  assert.equal(JSON.stringify(ask), before)
  assert.equal(measure(paths[2]).margin, 62.5)
})
test('an extra cent of costs never quietly rounds down the minimum', () => {
  for (let cost = 0; cost < 100000; cost += 171)
    for (let floor = 0; floor <= 95; floor += 5) {
      const p = minimum(cost, floor)
      assert.ok(p * (100 - floor) >= cost * 100)
      assert.ok((p - 1) * (100 - floor) < cost * 100)
    }
})
test('loss, no costs, and a floor above list', () => {
  const bad = { ...ask, cost: 8000000 }
  assert.equal(measure(bad).profit, -3800000)
  assert.equal(options(bad).length, 0)
  assert.equal(measure({ ...ask, cost: 0, tier: 0 }).margin, 100)
})
test('year-one credit and ongoing discount affect renewal, not first-year margin', () => {
  const offer = { ...ask, years: 3, bills: 4 }
  assert.equal(measure(offer).value, 16800000)
  const ongoing = { ...offer, recurring: true }
  assert.equal(measure(ongoing).value, 14400000)
  assert.equal(measure(ongoing).margin, measure(offer).margin)
  assert.equal(measure(offer).totalProfit, 10800000)
})
test('installments distribute fractional cents without losing money', () => {
  for (const n of [1, 4, 12])
    for (const p of [11, 101, 120000, 3493271]) {
      const amounts = installments(p, n)
      assert.equal(amounts.length, n)
      assert.equal(
        amounts.reduce((x, y) => x + y, 0),
        p,
      )
      assert.ok(Math.max(...amounts) - Math.min(...amounts) <= 1)
    }
})
test('backups round trip and validate all records before import', () => {
  const book = { version: 1, current: 0, deals: [d, blankDeal('A', 'EUR')] }
  const json = JSON.stringify(book)
  assert.deepEqual(parseBook(json), book)
  for (const v of [null, {}, { ...book, current: 2 }, { ...book, version: 2 }])
    assert.throws(() => parseBook(JSON.stringify(v)))
  for (const changes of [
    { price: 0 },
    { price: 0.01 },
    { price: ask.list + 1 },
    { cost: -1 },
    { floor: 100 },
    { years: 10 },
    { bills: 3 },
    { tier: 3 },
    { costs: [0, -3, 20] },
    { name: [] },
    { recurring: 1 },
  ]) {
    const invalid = JSON.parse(json)
    Object.assign(invalid.deals[0].offers[0], changes)
    assert.throws(() => parseBook(JSON.stringify(invalid)))
  }
})
test('proposal is an explicit allowlist and excludes negotiation details', () => {
  const copy = proposal(
    { ...d, notes: 'CONFIDENTIAL' },
    { ...ask, name: 'floor risk', price: 4800000 },
  )
  const text = JSON.stringify(copy)
  assert.match(text, /Northstar/)
  assert.doesNotMatch(text, /CONFIDENTIAL|floor risk|margin|profit|1800000/i)
})
test('net 60 exposes two months of spend before the first receipt', () => {
  const offer = { ...ask, delay: 2 }
  const flow = measure(offer).cash
  assert.deepEqual(
    flow.slice(0, 3).map((p) => p.balance),
    [-750000, -900000, 3750000],
  )
  assert.equal(measure(offer).exposure, 900000)
  assert.equal(flow.at(-1).balance, measure(offer).totalProfit)
  assert.equal(measure(offer).invoices[0].due, 3)
})
test('cash balance reconciles to contract profit for every term and cadence', () => {
  for (const bills of [1, 4, 12])
    for (const years of [1, 2, 3])
      for (const delay of [0, 1, 2]) {
        const m = measure({ ...ask, cost: 1234567, price: 3876543, bills, years, delay })
        assert.equal(m.cash.at(-1).balance, m.totalProfit)
        assert.equal(m.cash.at(-1).paid, m.value)
        assert.equal(m.invoices.length, years * bills)
      }
})
test('a viable offer never suggests reducing service for the same price', () => {
  const guided = options(ask)[1]
  assert.deepEqual(options(guided), [])
})

const desk = require('../web/model.js')
const event = (deal, kind, factor = 'Price') =>
  desk.record(deal, kind, factor, 'Internal detail', '2026-10-01T12:30:00.000Z')
test('A record preserves quoted terms as the draft changes and survives a backup', () => {
  const item = sample()
  event(item, 'Buyer request')
  item.offers[0].costs[2] = 500
  item.offers[0].price = 5000000
  event(item, 'Offer sent')
  item.brand = 'Plum'
  item.validUntil = '2027-01-05'
  const book = { version: 1, current: 0, deals: [item] }
  const copy = parseBook(JSON.stringify(book)).deals[0]
  assert.equal(copy.rounds[0].offer.costs[2], 600000)
  assert.equal(copy.rounds[0].offer.price, 4800000)
  assert.equal(copy.rounds[1].offer.price, 5000000)
  const publicData = proposal(copy, copy.offers[0])
  assert.equal(publicData.brand, 'Plum')
  assert.doesNotMatch(JSON.stringify(publicData), /Internal detail|rounds|factor/)
  for (const invalid of [
    { brand: 'unknown' },
    { validUntil: '2027-02-30' },
    { rounds: null },
    { rounds: [{ ...copy.rounds[0], offer: {} }] },
    { rounds: [{ ...copy.rounds[0], kind: 'Won', at: 'bad' }] },
  ]) {
    assert.throws(() => parseBook(JSON.stringify({ ...book, deals: [{ ...item, ...invalid }] })))
  }
})
test('Only final outcomes count, using the booked economics in each currency', () => {
  const a = sample(),
    b = sample(),
    c = blankDeal('C', 'EUR')
  event(a, 'Won')
  a.offers[0].price = 2
  event(b, 'Lost')
  event(c, 'Won')
  const deals = [a, b, c, sample()]
  const usd = desk.results(deals, 'USD')
  assert.deepEqual([usd.won, usd.lost, usd.revenue, usd.profit], [1, 1, 4800000, 2400000])
  assert.deepEqual(usd.factors.Price, { won: 1, lost: 1 })
  assert.equal(desk.results(deals, 'EUR').revenue, 1000000)
  assert.throws(() => event(a, 'Won'))
  event(a, 'Reopened')
  assert.equal(desk.results(deals, 'USD').revenue, 0)
  event(a, 'Lost', 'Onboarding')
  assert.equal(desk.results(deals, 'USD').lost, 2)
  assert.equal(desk.results(deals, 'USD').factors.Onboarding.lost, 1)
})
test('Results CSV uses signed terms, with price movement only from the first seller quote', () => {
  const item = sample()
  event(item, 'Buyer request')
  item.offers[0].price = 5600000
  event(item, 'Offer sent')
  item.offers[0].price = 5250000
  item.offers[0].tier = 1
  event(item, 'Won', 'Onboarding')
  const csv = desk.resultsCSV([item, sample()], 'USD')
  assert.match(csv, /Won,Onboarding,Guided,52500.00,-3500.00,31500.00/)
  assert.doesNotMatch(csv, /Internal detail|Northstar/)
  assert.equal(csv.trim().split('\n').length, 2)
  assert.equal(desk.resultsCSV([item], 'EUR').trim().split('\n').length, 1)
})

test('compare every onboarding floor, including impossible and zero cost scopes', () => {
  const { floors } = require('../web/model.js')
  const baseline = structuredClone(ask)
  const rows = floors(ask)
  assert.deepEqual(rows.map(r => r.minimum), [4500000, 5250000, 6000000])
  assert.deepEqual(rows.map(r => r.offer.price), [4800000, 5250000, 6000000])
  rows.forEach(r => assert.ok(measure(r.offer).ok))
  rows[0].offer.costs[0] = 99
  assert.deepEqual(ask, baseline)
  assert.equal(floors({ ...ask, floor: 95 })[2].offer, null)
  assert.equal(floors({ ...ask, cost: 0 })[0].minimum, 1)
})

test('discount comparison isolates committed years and keeps cents and costs intact', () => {
  const { discountTerms } = require('../web/model.js')
  const original = structuredClone(ask)
  const [once, annual] = discountTerms(ask, 3, ask.price)
  assert.deepEqual(once.prices, [4800000, 6000000, 6000000])
  assert.equal(once.metrics.totalProfit, 10800000)
  assert.equal(annual.metrics.totalProfit, 8400000)
  assert.equal(once.metrics.value - annual.metrics.value, 2400000)
  assert.equal(annual.metrics.ok, false)
  assert.equal(once.metrics.ok, false)
  once.offer.costs[0] = 3
  assert.deepEqual(ask, original)
  const [a, b] = discountTerms({ ...ask, bills: 12 }, 1, 10001)
  assert.equal(a.metrics.value, b.metrics.value)
  assert.equal(a.metrics.value, 10001)
  assert.equal(a.metrics.next, ask.list)
  assert.equal(b.metrics.next, 10001)
  for (const [years, price] of [[0,1],[4,1],[1,0],[1,0.5],[2,ask.list+1]])
    assert.throws(() => discountTerms(ask, years, price))
})
