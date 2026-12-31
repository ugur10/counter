// Monetary inputs are integer minor units. The margin floor applies to year one.
const Desk = (() => {
  const currencies = [
    'USD',
    'EUR',
    'GBP',
    'CAD',
    'AUD',
    'CHF',
    'INR',
    'TRY',
    'BRL',
    'SGD',
    'NZD',
    'AED',
  ]
  const scope = ['Self-serve', 'Guided', 'Full service']
  const limit = 9999999999
  const finite = (x, lo, hi) => Number.isSafeInteger(x) && x >= lo && x <= hi
  const validText = (x, n, required = false) =>
    typeof x === 'string' && x.length <= n && (!required || x.trim().length > 0)
  function blankDeal(buyer, currency = 'USD') {
    return {
      buyer,
      currency,
      seller: '',
      product: 'Software subscription',
      notes: '',
      message: '',
      active: 0,
      offers: [
        {
          name: 'Initial offer',
          list: 1000000,
          cost: 300000,
          price: 1000000,
          costs: [0, 0, 0],
          tier: 0,
          years: 1,
          recurring: false,
          bills: 1,
          delay: 0,
          floor: 60,
        },
      ],
    }
  }
  function sample() {
    const deal = blankDeal('Northstar Co.')
    deal.product = 'Annual software subscription'
    deal.offers[0] = {
      ...deal.offers[0],
      name: 'Buyer request',
      list: 6000000,
      price: 4800000,
      cost: 1800000,
      costs: [0, 300000, 600000],
      tier: 2,
    }
    return deal
  }
  function parseBook(raw) {
    const book = JSON.parse(raw)
    function check(ok) {
      if (!ok) throw new Error('Unrecognized Counter file')
    }
    check(
      book?.version === 1 &&
        Array.isArray(book.deals) &&
        book.deals.length <= 100 &&
        finite(book.current, 0, book.deals.length - 1),
    )
    for (const d of book.deals) {
      check(
        validText(d.buyer, 55, true) &&
          validText(d.seller, 60) &&
          validText(d.product, 70, true) &&
          currencies.includes(d.currency),
      )
      check(validText(d.notes, 2000) && validText(d.message, 220))
      check(
        Array.isArray(d.offers) &&
          d.offers.length <= 12 &&
          finite(d.active, 0, d.offers.length - 1),
      )
      for (const o of d.offers) {
        check(
          validText(o.name, 36, true) &&
            finite(o.list, 100, limit) &&
            finite(o.cost, 0, limit) &&
            finite(o.price, 1, o.list),
        )
        check(
          finite(o.delay, 0, 2) &&
            [1, 4, 12].includes(o.bills) &&
            finite(o.years, 1, 3) &&
            finite(o.floor, 0, 95) &&
            typeof o.recurring === 'boolean',
        )
        check(
          finite(o.tier, 0, 2) &&
            Array.isArray(o.costs) &&
            o.costs.length === 3 &&
            o.costs.every((x) => finite(x, 0, limit)),
        )
      }
    }
    return book
  }
  const minimum = (cost, floor) => Math.ceil((cost * 100) / (100 - floor))
  function installments(cents, count) {
    // The earlier installments receive any extra cents.
    return Array.from(
      { length: count },
      (_, i) => Math.floor(cents / count) + (i < cents % count ? 1 : 0),
    )
  }
  function measure(o) {
    const setup = o.costs[o.tier],
      expenses = o.cost + setup,
      profit = o.price - expenses
    const floorPrice = minimum(expenses, o.floor),
      margin = (profit * 100) / o.price
    const next = o.recurring ? o.price : o.list
    const value = o.price + (o.years - 1) * next
    const totalProfit = value - o.cost * o.years - setup
    const periods = Array.from({ length: o.years }, (_, i) =>
      installments(i ? next : o.price, o.bills),
    )
    const invoices = periods.flat().map((amount, i) => {
      const issued = 1 + (i * 12) / o.bills
      return { issued, due: issued + o.delay, amount }
    })
    // Costs accrue evenly. Cash arrives at the assumed end of each due month.
    const service = installments(o.cost, 12)
    const length = Math.max(12 * o.years, invoices.at(-1).due)
    let paid = 0,
      spent = setup,
      exposure = 0
    const cash = Array.from({ length }, (_, i) => {
      const month = i + 1
      paid += invoices.find((b) => b.due === month)?.amount || 0
      if (i < o.years * 12) spent += service[i % 12]
      const balance = paid - spent
      exposure = Math.max(exposure, -balance)
      return { month, paid, spent, balance }
    })
    return {
      invoices,
      cash,
      exposure,
      profit,
      margin,
      expenses,
      setup,
      credit: o.list - o.price,
      floorPrice,
      ok: o.price >= floorPrice,
      next,
      value,
      totalProfit,
      periods,
    }
  }
  function options(o) {
    const result = []
    // Don't offer less service for the same price on an already viable deal.
    if (o.price >= minimum(o.cost + o.costs[o.tier], o.floor)) return result
    for (let i = o.tier; i >= 0; i--) {
      const price = Math.max(o.price, minimum(o.cost + o.costs[i], o.floor))
      if (price > o.list || result.some((x) => x.price <= price)) continue
      if (price !== o.price || i !== o.tier)
        result.push({ ...o, costs: [...o.costs], name: scope[i], tier: i, price })
    }
    return result
  }
  // Deliberately project only terms that are appropriate for the buyer.
  function proposal(d, o) {
    const m = measure(o)
    return {
      buyer: d.buyer,
      seller: d.seller,
      product: d.product,
      message: d.message,
      currency: d.currency,
      onboarding: scope[o.tier],
      years: o.years,
      bills: o.bills,
      delay: o.delay,
      list: o.list,
      credit: m.credit,
      first: o.price,
      next: m.next,
      recurring: o.recurring,
      total: m.value,
      periods: m.periods,
    }
  }
  return {
    currencies,
    scope,
    limit,
    sample,
    blankDeal,
    parseBook,
    installments,
    minimum,
    measure,
    options,
    proposal,
  }
})()
if (typeof module !== 'undefined') module.exports = Desk
