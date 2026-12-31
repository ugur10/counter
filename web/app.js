'use strict'
;(() => {
  const $ = (selector) => document.querySelector(selector)
  const el = (tag, cls, text) => {
    const node = document.createElement(tag)
    if (cls) node.className = cls
    if (text !== undefined) node.textContent = text
    return node
  }
  const icon = (name) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    const ref = document.createElementNS(node.namespaceURI, 'use')
    ref.setAttribute('href', '#' + name)
    node.setAttribute('aria-hidden', 'true')
    node.append(ref)
    return node
  }
  const button = (label, fn, cls = 'btn') => {
    const b = el('button', cls, label)
    b.type = 'button'
    b.onclick = fn
    return b
  }
  const group = (...items) => {
    const g = el('div', 'group')
    g.append(...items)
    return g
  }
  const dl = (rows) => {
    const list = el('dl')
    for (const [term, value] of rows) {
      const row = el('div')
      row.append(el('dt', '', term), el('dd', '', value))
      list.append(row)
    }
    return list
  }
  const paragraph = (s, c) => el('p', c, s)
  const modal = $('#dialog'),
    body = $('#body')
  let toastTimer,
    invalid = '',
    floors = false,
    cash = false
  function notify(text) {
    clearTimeout(toastTimer)
    $('#toast').textContent = text
    toastTimer = setTimeout(() => $('#toast').replaceChildren(), 3100)
  }
  function show(title, cls = '', ...items) {
    $('#title').textContent = title
    modal.className = cls
    body.replaceChildren(...items)
    if (!modal.open) modal.showModal()
    modal.scrollTop = 0
    $('#dismiss').focus({ preventScroll: true })
  }
  const close = () => modal.close()
  $('#dismiss').onclick = close
  modal.addEventListener('close', () => {
    if (!invalid) $('#print').replaceChildren(quote(Desk.proposal(deal(), current())))
  })
  modal.addEventListener('click', (e) => {
    const r = modal.getBoundingClientRect()
    if (
      e.target === modal &&
      (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
    )
      close()
  })
  function download(data, type, name) {
    const link = el('a')
    link.href = URL.createObjectURL(new Blob([data], { type }))
    link.download = name
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 3000)
  }
  const key = 'counter.deals.v1'
  const empty = () => ({ version: 1, current: 0, deals: [Desk.sample()] })
  let book = empty(),
    persisted = null,
    blocked = '',
    history = [],
    batch = ''
  const deal = () => book.deals[book.current]
  const current = () => deal().offers[deal().active]
  function guard(reason) {
    blocked = reason
    const bar = $('#warning')
    bar.hidden = false
    bar.replaceChildren(
      reason + ' Your changes are in memory only. ',
      button('Back up', backup, 'link'),
    )
    $('#status').textContent = 'Session only'
  }
  function report(operation, code) {
    console.error(JSON.stringify({ version: '1.2.0', operation, code }))
  }
  try {
    persisted = localStorage.getItem(key)
    if (persisted !== null) book = Desk.parseBook(persisted)
  } catch {
    report('open', 'STORAGE_UNAVAILABLE')
    guard(
      persisted
        ? 'Your saved file could not be read. It was left untouched.'
        : 'This browser did not allow local storage.',
    )
  }
  window.addEventListener('storage', (e) => {
    if (e.key === key || e.key === null)
      guard('Another tab changed your workspace. Back up here before reloading.')
  })
  function backup() {
    download(JSON.stringify(book, null, 2), 'application/json', 'counter-private.json')
  }
  function persist() {
    if (blocked) return
    try {
      if (localStorage.getItem(key) !== persisted)
        return guard('Another tab has newer data. Back up here before reloading.')
      const next = JSON.stringify(book)
      localStorage.setItem(key, next)
      persisted = next
      $('#status').replaceChildren(icon('lock'), el('span', '', 'Saved locally'))
    } catch {
      report('save', 'WRITE_FAILED')
      guard('Saving failed.')
    }
  }
  function remember(field = '') {
    if (!field || batch !== field) {
      history.push(JSON.stringify(book))
      if (history.length > 30) history.shift()
    }
    batch = field
    $('#back').disabled = false
  }
  function change(fn, msg) {
    remember()
    fn()
    persist()
    render()
    if (modal.open) close()
    if (msg) notify(msg)
  }
  function undo() {
    if (!history.length) return
    book = Desk.parseBook(history.pop())
    batch = ''
    persist()
    render()
    notify('Change undone')
  }
  $('#back').onclick = undo
  const money = (cents, currency = deal().currency) => {
    const fmt = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
      minimumFractionDigits: cents % 100 ? 2 : 0,
    })
    return fmt.format(cents / 100)
  }
  function rawMoney(cents) {
    return (cents / 100).toLocaleString('en-US', {
      minimumFractionDigits: cents % 100 ? 2 : 0,
      maximumFractionDigits: 2,
    })
  }
  function amount(s) {
    const cleaned = s.trim()
    if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{0,2})?$/.test(cleaned)) return null
    const v = Math.round(Number(cleaned.replaceAll(',', '')) * 100)
    return Number.isSafeInteger(v) && v <= Desk.limit ? v : null
  }
  const rate = (n) => Number(n.toFixed(2)) + '%'
  const marginLabel = (m, o) =>
    !m.ok && +m.margin.toFixed(2) === o.floor ? 'Under ' + o.floor + '%' : rate(m.margin)
  const frequency = (n) => ({ 1: 'Annual', 4: 'Quarterly', 12: 'Monthly' })[n]
  const labelTier = (o) => Desk.scope[o.tier]
  const payment = (o) => (o.delay ? 'Net ' + o.delay * 30 : 'On receipt')
  const activity = (o) => o.years * 12 + ' months · ' + frequency(o.bills)
  function render() {
    invalid = ''
    const d = deal(),
      o = current()
    $('#buyer').textContent = d.buyer
    if (d.buyer === 'Northstar Co.') $('#buyer').replaceChildren('Northstar ', el('i', '', 'Co.'))
    $('#eyebrow').textContent = d.product + '  /  ' + d.currency
    const decision = Desk.outcome(d)
    $('#history-label').textContent = 'History'
    $('#decision').hidden = !decision
    if (decision)
      $('#decision').replaceChildren(
        el('b', '', decision.kind + ' · ' + money(decision.offer.price)),
        ' Draft edits leave this outcome unchanged. ',
        button('Review record', journal, 'link'),
      )
    $('#history').classList.toggle('decided', !!Desk.outcome(d))
    $('#version').textContent = o.name
    $('#billtext').textContent = activity(o) + (o.delay ? ' · ' + payment(o) : '')
    $('#back').disabled = !history.length
    const symbol = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: d.currency,
      currencyDisplay: 'narrowSymbol',
    })
      .formatToParts(0)
      .find((p) => p.type === 'currency').value
    document.querySelectorAll('.amount i').forEach((i) => (i.textContent = symbol))
    for (const field of ['list', 'cost', 'price']) {
      const node = $('#' + field)
      node.value = rawMoney(o[field])
      node.removeAttribute('aria-invalid')
    }
    if (!blocked)
      $('#status').replaceChildren(
        icon('lock'),
        el('span', '', persisted ? 'Saved locally' : 'Local only'),
      )
    $('#levels').replaceChildren(
      ...Desk.scope.map((name, i) => {
        const b = button(
          '',
          () => {
            if (o.tier !== i) {
              remember()
              o.tier = i
              persist()
              economics()
            }
          },
          '',
        )
        b.append(
          el('span', '', name),
          el('small', '', o.costs[i] ? money(o.costs[i]) + ' cost' : 'No extra cost'),
        )
        return b
      }),
    )
    economics()
  }
  function setRange(id, value, display) {
    const node = $('#' + id)
    node.value = value
    node.setAttribute('aria-valuetext', display)
    node.style.setProperty('--at', (100 * value) / node.max + '%')
    $('#' + id + 'Val').textContent = display
  }
  const ribbon = $('#ribbon')
  ribbon.onclick = () =>
    $('#ledger').scrollIntoView({
      block: 'start',
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })
  const pinned = new IntersectionObserver((items) => {
    const show = items[0].boundingClientRect.bottom <= 0
    ribbon.hidden = !show
    $('body').classList.toggle('pinned', show)
  })
  pinned.observe($('.headline'))
  function enabled(ok) {
    $('#ledger').inert = !ok
    $('#invalid').hidden = ok
    $('#ledger').classList.toggle('stale', !ok)
    for (const id of ['proposal', 'compare', 'duplicate', 'history', 'term-study']) $('#' + id).disabled = !ok
    if (!ok) {
      $('#print').replaceChildren()
      $('#invalid').textContent = invalid
    }
  }
  function economics() {
    const o = current(),
      m = Desk.measure(o),
      pct = (m.credit * 100) / o.list
    enabled(!invalid)
    setRange('discount', pct, rate(pct))
    setRange('floor', o.floor, o.floor + '%')
    for (const [i, b] of [...$('#levels').children].entries())
      b.setAttribute('aria-pressed', i === o.tier)
    $('#scopeView').setAttribute('aria-pressed', floors)
    $('#stackView').setAttribute('aria-pressed', !cash && !floors)
    $('#cashView').setAttribute('aria-pressed', cash)
    $('#metric').textContent = cash
      ? 'Contract value · ' + o.years * 12 + ' mo'
      : (m.profit >= 0 ? 'Gross profit' : 'Gross loss') + ' · Year one'
    $('#profit').textContent = money(cash ? m.value : Math.abs(m.profit))
    $('#profit').classList.toggle('long', $('#profit').textContent.length > 11)
    $('#badge').textContent = cash
      ? money(m.periods[0][0]) + ' first invoice'
      : marginLabel(m, o) + ' margin'
    $('#badge').classList.toggle('miss', cash ? m.exposure > 0 : !m.ok)
    if (cash) $('#badge').textContent = m.exposure ? money(m.exposure) + ' cash gap' : 'No cash gap'
    $('#ribbon').replaceChildren(
      el('span', '', money(o.price) + ' · ' + marginLabel(m, o) + ' margin'),
      el('b', m.ok ? 'good' : 'bad', m.ok ? 'Meets floor' : 'Below floor'),
      icon('stack'),
    )
    $('#floors').hidden = !floors
    $('#layers').hidden = cash || floors
    $('#timeline').hidden = !cash
    if (floors) renderFloors(o)
    else if (cash) timeline(o, m)
    else {
      const values = [m.credit, Math.max(m.profit, 0), m.setup, o.cost]
      ledgerArt.update(values)
      ledgerArt.highlight(-1)
      const labels = [
        'Discount',
        m.profit >= 0 ? 'Gross profit' : 'Gross loss',
        'Onboarding',
        'Service cost',
      ]
      const colors = ['#f5783d', '#314af4', '#9da9e8', '#344257']
      if (!$('#keys').children.length) {
        labels.forEach((_, i) => {
          const b = button('', () => breakdown(), 'key')
          b.onpointerenter = b.onfocus = () => ledgerArt.highlight(i)
          b.onpointerleave = b.onblur = () => ledgerArt.highlight(-1)
          b.style.setProperty('--chip', colors[i])
          b.append(el('span'), el('b'))
          $('#keys').append(b)
        })
      }
      labels.forEach((label, i) => {
        const b = $('#keys').children[i]
        b.firstChild.textContent = label
        b.lastChild.textContent = money(i === 1 ? Math.abs(m.profit) : values[i])
        b.lastChild.classList.toggle('long', b.lastChild.textContent.length > 11)
        b.lastChild.classList.toggle('bad', i === 1 && m.profit < 0)
      })
    }
    if (!floors) suggestions(o, m)
    $('#print').replaceChildren(...(!invalid ? [quote(Desk.proposal(deal(), o))] : []))
  }
  function suggestions(o, m) {
    const paths = Desk.options(o),
      gap = m.floorPrice - o.price
    const actions = $('#options')
    actions.replaceChildren()
    if (cash) {
      const gap = m.exposure
      $('#verdict').textContent = gap ? money(gap) + ' to fund upfront' : 'Cash stays positive'
      if (!gap && m.cash.some((x) => !x.balance)) $('#verdict').textContent = 'No funding gap'
      $('#reason').textContent = gap
        ? 'The deepest shortfall is in month ' +
          m.cash.find((x) => x.balance === -gap).month +
          '. ' +
          (o.delay && Desk.measure({ ...o, delay: 0 }).exposure < gap
            ? 'Collect on receipt to reduce the gap to ' +
              money(Desk.measure({ ...o, delay: 0 }).exposure) +
              '.'
            : 'Review payment timing and delivery costs.')
        : 'Your first invoice is ' +
          money(m.invoices[0].amount) +
          ', due in month ' +
          m.invoices[0].due +
          '. Total gross profit is ' +
          money(m.totalProfit) +
          ' over ' +
          o.years * 12 +
          ' months.'
      actions.append(
        button('Invoice schedule', schedule, 'action'),
        button('Edit terms', contract, 'action'),
      )
      return
    }
    let title, reason
    if (m.ok) {
      const spare = Math.min(-gap, o.price - 1)
      title = spare ? money(spare) + ' of room' : 'Right at your floor'
      reason = spare
        ? 'You can offer up to ' +
          money(spare) +
          ' more off the first year and keep a ' +
          o.floor +
          '% margin.'
        : 'The offer meets your ' +
          o.floor +
          '% minimum. Any further discount needs a change in scope or costs.'
      if (spare)
        actions.append(
          button(
            'Try ' + money(o.price - spare),
            () => add({ ...o, name: 'At the floor', price: o.price - spare }),
            'action',
          ),
        )
      actions.append(
        button('Review proposal', proposal, 'action'),
        button('See math', breakdown, 'action'),
      )
    } else {
      title = money(gap) + ' below your floor'
      const hold = paths.find((p) => p.tier === o.tier),
        match = paths.find((p) => p.price === o.price)
      reason = hold
        ? 'Keep ' + labelTier(o).toLowerCase() + ' onboarding at ' + money(hold.price) + '. '
        : 'This scope needs ' + money(m.floorPrice) + ', above list price. '
      if (match)
        reason +=
          'To keep ' + money(o.price) + ', switch to ' + labelTier(match).toLowerCase() + '.'
      else if (paths.length) reason += 'Compare the available terms before you respond.'
      else reason += 'Check your delivery costs or revise the list price.'
      if (paths.length) actions.append(button('Compare options', compare, 'action'))
      if (match)
        actions.append(button('Try ' + labelTier(match).toLowerCase(), () => add(match), 'action'))
      else if (hold) actions.append(button('Try ' + money(hold.price), () => add(hold), 'action'))
      else actions.append(button('Review costs', editCosts, 'action'))
      if (!paths.length) actions.append(button('See math', breakdown, 'action'))
    }
    $('#verdict').textContent = title
    $('#reason').textContent = reason
  }
  function timeline(o, m) {
    const area = $('#timeline'),
      rows = m.cash,
      n = rows.length
    const chart = el('div', 'curve')
    const xs = (i) => Math.round((i / (n - 1)) * 480) + 10
    const high = Math.max(m.value, m.cash.at(-1).spent),
      ys = (v) => 184 - Math.round((v / high) * 167)
    const line = (field) =>
      rows.map((r, i) => (i ? 'H' + xs(i) + 'V' : 'M10 ') + ys(r[field])).join('')
    const ticks = Array.from({ length: 5 }, (_, j) => Math.round(((n - 1) * j) / 4))
    chart.innerHTML =
      '<svg width="100%" viewBox="0 0 500 209" aria-hidden="true"><defs><linearGradient id="shade" x2="0" y2="1"><stop stop-color="#3152ff" stop-opacity=".24"/><stop offset="1" stop-color="#3152ff" stop-opacity="0"/></linearGradient></defs>' +
      ticks
        .map(
          (i, j) =>
            '<path stroke="#b1c0ce" stroke-dasharray="3 4" d="M' +
            xs(i) +
            ' 10V184"/><text text-anchor="middle" x="' +
            (j === 4 ? 484 : xs(i)) +
            '" y="204" font-size="14" fill="#4c5a6b">M' +
            (i + 1) +
            '</text>',
        )
        .join('') +
      '<path d="' +
      line('paid') +
      'V184H10Z" fill="url(#shade)"/><path d="' +
      line('paid') +
      '" stroke="#2748ee" stroke-width="3" fill="none"/><path d="' +
      line('spent') +
      '" fill="none" stroke="#bd5526" stroke-width="2.5"/><g id="hair"><path stroke="#566278" d="M0 8V184"/><circle r="5" fill="#2446f5" stroke="white" stroke-width="2"/><circle r="5" fill="#c35024" stroke="white" stroke-width="2"/></g></svg>'
    const pick = el('input')
    pick.type = 'range'
    pick.min = 1
    pick.max = n
    pick.setAttribute('aria-label', 'Inspect month')
    const data = el('div', 'month')
    area.replaceChildren(data, chart, pick)
    const cursor = $('#hair')
    function inspect(i) {
      const r = rows[i]
      pick.value = r.month
      const values = [
        ['Balance · M' + r.month, money(r.balance)],
        ['Received', money(r.paid)],
        ['Costs', money(r.spent)],
      ]
      data.replaceChildren(
        ...values.map(([k, v]) => {
          const col = el('div')
          col.append(el('small', '', k), el('b', '', v))
          return col
        }),
      )
      cursor.setAttribute('transform', 'translate(' + xs(i) + ' 0)')
      cursor.children[1].setAttribute('cy', ys(r.paid))
      cursor.children[2].setAttribute('cy', ys(r.spent))
      pick.setAttribute(
        'aria-valuetext',
        'Month ' +
          r.month +
          ' balance ' +
          money(r.balance) +
          ', received ' +
          money(r.paid) +
          ', costs ' +
          money(r.spent),
      )
    }
    pick.oninput = () => inspect(+pick.value - 1)
    inspect(m.exposure ? rows.findIndex((r) => r.balance === -m.exposure) : n - 1)
  }

  function schedule() {
    const o = current(),
      m = Desk.measure(o)
    const table = el('table')
    const addRow = (vals, t = 'td') => {
      const row = el('tr')
      for (const v of vals) row.append(el(t, '', v))
      table.append(row)
    }
    addRow(['Invoice', 'Issued', 'Expected', 'Amount'], 'th')
    m.invoices.forEach((v, i) =>
      addRow([i + 1, 'Month ' + v.issued, 'Month ' + v.due, money(v.amount)]),
    )
    show(
      'Invoice schedule',
      '',
      paragraph(activity(o) + ' · ' + money(m.value) + ' ' + deal().currency),
      table,
      paragraph(
        'Receipts assume payment on time. A month represents 30 days. Service costs accrue evenly and onboarding is paid in month one. Figures are rounded to cents.',
        'small',
      ),
    )
  }
  function breakdown() {
    const o = current(),
      m = Desk.measure(o)
    show(
      'Year-one economics',
      '',
      dl([
        ['List price', money(o.list)],
        ['Discount', money(m.credit)],
        ['Net price', money(o.price)],
        ['Service cost', money(o.cost)],
        ['Onboarding cost', money(m.setup)],
        ['Gross profit', money(m.profit)],
        ['Gross margin', marginLabel(m, o)],
        ['Price at ' + o.floor + '% margin', money(m.floorPrice)],
      ]),
      paragraph(
        'Minimum price equals total delivery cost divided by one minus the margin target. Counter rounds up to the next cent.',
      ),
      button('See invoice schedule', schedule),
    )
  }
  function renderFloors(o) {
    const rows = Desk.floors(o)
    const scale = Math.max(o.list, ...rows.map(r => r.minimum))
    const pct = amount => (amount * 100 / scale) + '%'
    const box = $('#floors')
    box.style.setProperty('--ask', pct(o.price))
    const matches = rows.filter(r => r.minimum <= o.price)
    $('#metric').textContent = 'Year one · Current price'
    $('#profit').textContent = money(o.price)
    $('#profit').classList.toggle('long', money(o.price).length > 11)
    $('#badge').textContent = o.floor + '% margin floor'
    $('#badge').classList.remove('miss')
    const legend = el('div', 'floor-key')
    legend.append(el('span', '', 'Minimum price'), el('span', '', 'Current price'))
    box.replaceChildren(legend)
    rows.forEach(({minimum, offer}, tier) => {
      const gap = minimum - o.price
      const name = Desk.scope[tier]
      const row = el('div', 'floor-row' + (gap > 0 ? ' short' : ''))
      const track = el('div', 'floor-track')
      track.setAttribute('aria-hidden', 'true')
      track.style.setProperty('--min', pct(minimum))
      const delta = !offer ? 'Above list' : gap > 0 ? '+' + money(gap) + ' needed'
        : gap === 0 ? 'At floor' : money(-gap) + ' to spare'
      const label = el('div', 'floor-label')
      label.append(el('b', '', name), el('span', '', money(minimum)), el('small', '', delta))
      const active = offer && tier === o.tier && offer.price === o.price
      const action = button(!offer ? 'Unavailable' : active ? 'Current' : 'Add option', () => {
        if (invalid || !offer || active) return
        if (deal().offers.length >= 12) return full('option')
        floors = false
        add(offer)
        $('#stackView').focus({preventScroll:true})
      }, 'floor-action')
      action.disabled = !offer || active || !!invalid
      if (offer && !active) {
        const title = 'Add option · ' + name + ' at ' + money(offer.price)
        action.setAttribute('aria-label', title)
        action.title = title
      }
      row.append(label, track, action)
      box.append(row)
    })
    const fit = matches.at(-1)
    $('#verdict').textContent = fit ? Desk.scope[fit.offer.tier] + ' fits at ' + money(o.price)
      : rows.some(r => r.offer) ? 'The price needs to rise' : 'All three floors exceed list'
    $('#reason').textContent = rows.some(r => r.offer)
      ? 'Add an option at the current price or its minimum, whichever is higher. Your original offer stays intact.'
      : 'Review onboarding costs, the service cost or your list price before quoting.'
    $('#options').replaceChildren(button('Edit costs', editCosts, 'action'), button('Back to breakdown', () => {
      view(false)
      $('#stackView').focus({preventScroll:true})
    }, 'action'))
  }
  function view(showCash, showFloors = false) {
    floors = showFloors
    cash = showCash
    economics()
  }
  $('#scopeView').onclick = () => view(false, true)
  $('#stackView').onclick = () => view(false)
  $('#cashView').onclick = () => view(true)
  for (const id of ['list', 'cost', 'price']) {
    const node = $('#' + id)
    node.onfocus = () => {
      node.value = node.value.replaceAll(',', '')
      node.select()
    }
    node.oninput = () => {
      const o = current(),
        v = amount(node.value)
      if (
        v === null ||
        v < (id === 'cost' ? 0 : id === 'price' ? 1 : 100) ||
        (id === 'price' && v > o.list)
      ) {
        invalid =
          id === 'price'
            ? 'Use a positive price up to the annual list price.'
            : 'Use up to 99,999,999.99, with a list price of at least 1.'
        node.setAttribute('aria-invalid', 'true')
        enabled(false)
        return
      }
      invalid = ''
      node.removeAttribute('aria-invalid')
      if (o[id] === v) {
        economics()
        return
      }
      remember(id)
      if (id === 'list') {
        o.price = Math.min(v, Math.max(1, Math.round((o.price / o.list) * v)))
        $('#price').value = rawMoney(o.price)
      }
      o[id] = v
      persist()
      economics()
    }
    node.onblur = () => {
      batch = ''
      if (invalid) {
        node.removeAttribute('aria-invalid')
        notify('Invalid amount restored to its last valid value')
        invalid = ''
        economics()
      }
      node.value = rawMoney(current()[id])
    }
  }
  for (const id of ['floor', 'discount']) {
    const node = $('#' + id)
    node.oninput = () => {
      const o = current()
      remember(id)
      if (id === 'floor') o.floor = +node.value
      else {
        o.price = discountedPrice(o.list, node.value)
        $('#price').value = rawMoney(o.price)
      }
      persist()
      economics()
    }
    node.onchange = node.onblur = () => (batch = '')
  }

  // Dialog fields are created with textContent, including imported records.
  function field(name, caption, value, limit = 60, choices = null) {
    const lab = el('label', '', caption)
    const input = el(choices ? 'select' : limit > 150 ? 'textarea' : 'input')
    input.name = name
    if (choices) {
      for (const choice of choices) {
        const [value, label] = Array.isArray(choice) ? choice : [choice, choice]
        input.add(new Option(label, value))
      }
    } else input.maxLength = limit
    input.value = value
    lab.append(input)
    return lab
  }
  function fields(a, b) {
    const row = el('div', 'duo')
    row.append(a, b)
    return row
  }
  function moneyField(name, label, v) {
    const l = field(name, label, rawMoney(v), 18)
    l.lastChild.inputMode = 'decimal'
    return l
  }
  function editor(title, content, label, submit) {
    const form = el('form'),
      error = paragraph('', 'error')
    error.setAttribute('role', 'alert')
    error.hidden = true
    const save = el('button', 'btn primary', label)
    form.append(...content, error, save)
    form.onsubmit = (e) => {
      e.preventDefault()
      const values = Object.fromEntries(
        [...new FormData(form)].map(([k, v]) => [k, String(v).trim()]),
      )
      const message = submit(values)
      if (message) {
        error.hidden = false
        error.textContent = message
      }
    }
    show(title, '', form)
    const start = form.querySelector('input,select,textarea')
    if (start && !matchMedia('(pointer:coarse)').matches) {
      start.focus()
      start.select?.()
    }
  }
  function newDeal() {
    if (book.deals.length >= 100) return full('deal')
    editor(
      'New deal',
      [
        field('buyer', 'Buyer', '', 55),
        field('product', 'Product or service', 'Software subscription', 70),
        field('currency', 'Currency', deal().currency, 0, Desk.currencies),
        fields(
          moneyField('list', 'Annual list price', 1000000),
          moneyField('cost', 'Annual service cost', 300000),
        ),
      ],
      'Create deal',
      (v) => {
        const list = amount(v.list),
          cost = amount(v.cost)
        if (!v.buyer || !v.product) return 'Enter a buyer and product.'
        if (list < 100 || cost === null)
          return 'Use a price of at least 1 and a nonnegative cost, up to 99,999,999.99.'
        const d = Desk.blankDeal(v.buyer, v.currency)
        d.product = v.product
        d.seller = deal().seller
        d.brand = deal().brand || Desk.brands[0]
        Object.assign(d.offers[0], { list, price: list, cost })
        change(() => {
          book.deals.unshift(d)
          book.current = 0
          cash = false
          floors = false
        }, 'Deal created')
      },
    )
  }
  function details() {
    const d = deal()
    editor(
      'Deal details',
      [
        field('buyer', 'Buyer', d.buyer, 55),
        field('product', 'Product or service', d.product, 70),
        field('currency', 'Currency · Changes the label only', d.currency, 0, Desk.currencies),
        field('notes', 'Private notes · Never included in a proposal', d.notes, 2000),
        paragraph('These details apply to every option in this deal.', 'small'),
      ],
      'Save details',
      (v) => {
        if (!v.buyer || !v.product) return 'Enter a buyer and product.'
        if (d.rounds?.length && v.currency !== d.currency)
          return 'Recorded terms use ' + d.currency + '. Start a new deal for a different currency.'
        change(() => Object.assign(d, v), 'Deal updated')
      },
    )
  }
  function editCosts() {
    const o = current()
    editor(
      'Onboarding costs',
      [
        paragraph(
          'Set your one-time delivery cost for each service level. Changes apply to this option only.',
        ),
        ...Desk.scope.map((s, i) => moneyField(String(i), s + ' · ' + deal().currency, o.costs[i])),
      ],
      'Apply costs',
      (v) => {
        const costs = [0, 1, 2].map((i) => amount(v[i]))
        if (costs.includes(null)) return 'Each cost must be between 0 and 99,999,999.99.'
        change(() => (o.costs = costs), 'Onboarding costs updated')
      },
    )
  }
  function discountedPrice(list, discount) {
    return Math.max(1, Math.round(list * (1000 - Math.round(10 * discount)) / 1000))
  }
  // Changes stay inside the dialog until an alternative is explicitly added.
  $('#term-study').onclick = () => {
    if (invalid) return
    const o = current()
    let years = o.years === 1 ? 3 : o.years
    let price = o.price
    const hero = el('section', 'term-hero')
    const delta = el('h3')
    delta.id = 'discount-delta'
    const detail = paragraph('')
    const period = el('small', 'kicker')
    hero.append(period, delta, detail)
    const controls = el('div', 'term-controls')
    const terms = el('div', 'term-buttons')
    terms.setAttribute('role', 'group')
    terms.setAttribute('aria-label', 'Preview commitment')
    for (const n of [1, 2, 3]) {
      const pick = button(n * 12 + ' mo', () => {
        years = n
        update()
      }, 'term-period')
      pick.dataset.length = n
      terms.append(pick)
    }
    const preview = el('div')
    const label = el('label')
    label.htmlFor = 'trial-discount'
    const value = el('b')
    label.append('Discount', value)
    const slider = el('input')
    slider.id = label.htmlFor
    slider.type = 'range'
    slider.min = 0
    slider.max = 99.9
    slider.step = 0.1
    slider.value = 100 * (1 - price / o.list)
    slider.oninput = () => {
      price = discountedPrice(o.list, slider.value)
      update()
    }
    preview.append(label, slider)
    controls.append(terms, preview)
    const grid = el('div', 'term-grid')
    const note = paragraph('', 'term-note')
    const choices = ['First year only', 'Every year'].map((title, i) => {
      const card = el('section', 'term-path')
      const amount = el('strong')
      const chart = el('div', 'term-chart')
      const stats = el('div', 'term-stats')
      const save = button('Add option', () => {
        const option = Desk.discountTerms(o, years, price)[i].offer
        if (deal().offers.length >= 12) return full('option')
        cash = false
        floors = false
        add(option)
      }, 'btn')
      save.id = i ? 'save-annual' : 'save-once'
      save.setAttribute('aria-label', 'Add option · ' + title)
      card.append(el('h4', '', title), amount, el('small', 'muted', 'Contract value'), chart, stats, save)
      grid.append(card)
      return { chart, amount, stats, save }
    })
    function update() {
      const paths = Desk.discountTerms(o, years, price)
      const gap = paths[0].metrics.value - paths[1].metrics.value
      period.textContent = 'Discount comparison · ' + years * 12 + ' months'
      delta.textContent = gap ? money(gap) + ' more gross profit' : 'Same contract value'
      detail.textContent = !paths[0].metrics.credit
        ? 'At list price there is no discount to carry forward.'
        : years === 1
          ? 'Only the renewal price changes. Renewals are excluded from the totals.'
          : 'Ending the discount after year one protects ' + money(o.list - price) +
            ' per remaining year. Both options start at ' + money(price) + '.'
      for (const b of terms.children) b.setAttribute('aria-pressed', +b.dataset.length === years)
      const pct = 100 * (1 - price / o.list)
      const display = pct > 99.99 ? '>99.99%' : pct > 0 && pct < .01 ? '<0.01%' : rate(pct)
      value.textContent = display
      slider.setAttribute('aria-valuetext', display + ' · ' + money(price))
      slider.style.setProperty('--at', (100 * slider.value / slider.max) + '%')
      const first = paths[0].metrics
      note.classList.toggle('below', !first.ok)
      note.textContent = 'Year-one margin ' + marginLabel(first, o) + ' · ' +
        (first.ok ? 'Meets the ' + o.floor + '% floor.' :
          money(first.floorPrice - price) + ' short of the ' + o.floor + '% floor for both options.')
      paths.forEach(({ offer, prices, metrics }, i) => {
        const { chart, amount, stats, save } = choices[i]
        amount.textContent = money(metrics.value)
        if (chart.childElementCount !== prices.length) {
          chart.replaceChildren(...prices.map((_, j) => {
            const line = el('div')
            line.append(el('span', '', 'Y' + (j + 1)), el('i'), el('b'))
            return line
          }))
        }
        prices.forEach((v, j) => {
          const line = chart.children[j]
          line.children[1].style.setProperty('--paid', v / o.list)
          line.lastChild.textContent = money(v)
        })
        stats.replaceChildren(dl([
          ['Gross profit', money(metrics.totalProfit)],
          ['Discount given', money(o.list * years - metrics.value)],
          ['Renewal / yr', money(metrics.next)],
        ]))
        const same = price === o.price && years === o.years && offer.recurring === o.recurring
        save.disabled = same
        save.textContent = same ? 'Current terms' : 'Add option'
        save.setAttribute('aria-label', save.textContent + ' · ' + (i ? 'Every year' : 'First year only'))
      })
    }
    show('Compare discounts', 'term-study', hero, controls, note, grid)
    update()
    hero.setAttribute('aria-live', 'polite')
    hero.setAttribute('aria-atomic', 'true')
  }
  function contract() {
    const o = current()
    editor(
      'Contract terms',
      [
        field('years', 'Commitment', o.years, 0, [
          [1, '12 months'],
          [2, '24 months'],
          [3, '36 months'],
        ]),
        field('bills', 'Invoicing in advance', o.bills, 0, [
          [1, 'Annually'],
          [4, 'Quarterly'],
          [12, 'Monthly'],
        ]),
        field('delay', 'Payment terms', o.delay, 0, [
          [0, 'Due on receipt'],
          [1, 'Net 30'],
          [2, 'Net 60'],
        ]),
        field('recurring', 'Discount applies to', +o.recurring, 0, [
          [0, 'First year only'],
          [1, 'Every year, including renewal'],
        ]),
        paragraph(
          'The margin target always applies to the first year. The payment view shows the full contract.',
          'small',
        ),
      ],
      'View payment schedule',
      (v) =>
        change(() => {
          o.years = +v.years
          o.bills = +v.bills
          o.delay = +v.delay
          o.recurring = Boolean(+v.recurring)
          cash = true
          floors = false
        }),
    )
  }
  function full(kind) {
    show(
      'Workspace limit',
      '',
      paragraph(
        kind === 'deal'
          ? 'This browser holds up to 100 deals. Export a backup before removing one.'
          : 'A deal can have up to 12 saved options. Remove an unused option first.',
      ),
      button('Manage ' + kind + 's', () => library(kind === 'deal')),
    )
  }
  function add(offer) {
    const d = deal()
    if (d.offers.length >= 12) return full('option')
    const copy = structuredClone(offer)
    const used = new Set(d.offers.map((x) => x.name))
    let n = 2
    while (used.has(copy.name)) copy.name = offer.name.slice(0, 32) + ' ' + n++
    change(
      () => {
        d.active = d.offers.push(copy) - 1
      },
      'Added ' + copy.name + ' · Previous offer kept',
    )
  }
  function duplicate() {
    const d = deal(),
      o = current()
    if (d.offers.length >= 12) return full('option')
    editor(
      'New option',
      [
        field('name', 'Option name', 'Option ' + (d.offers.length + 1), 36),
        paragraph(
          'Start from ' + o.name + '. Changes to your new option leave the original intact.',
          'small',
        ),
      ],
      'Create a copy',
      (v) => {
        if (!v.name) return 'Name the option.'
        add({ ...o, name: v.name })
      },
    )
  }
  function rename(i) {
    const d = deal(),
      o = d.offers[i]
    editor('Rename option', [field('name', 'Name', o.name, 36)], 'Rename', (v) => {
      if (!v.name || d.offers.some((x, k) => k !== i && x.name === v.name))
        return 'Choose a unique name.'
      change(() => (o.name = v.name))
    })
  }
  function library(all) {
    const d = deal(),
      items = all ? book.deals : d.offers,
      list = el('div', 'collection')
    const active = all ? book.current : d.active
    const heading = all ? 'Deals' : 'Offer options'
    const create = button(all ? 'New deal' : 'New option', all ? newDeal : duplicate, 'btn primary')
    const pick = (i) =>
      change(() => {
        if (all) book.current = i
        else d.active = i
        cash = false
        floors = false
      })
    const remove = (i) => {
      const label = all ? items[i].buyer : items[i].name
      show(
        'Remove ' + label + '?',
        '',
        paragraph(
          'Remove ' +
            (all ? 'this deal and its offers' : 'this option') +
            ' from this browser. You can undo this while the tab stays open.',
        ),
        group(
          button('Cancel', () => library(all)),
          button(
            'Remove',
            () =>
              change(() => {
                items.splice(i, 1)
                const next = active > i ? active - 1 : Math.min(active, items.length - 1)
                if (all) {
                  if (!items.length) {
                    items.push(Desk.sample())
                    book.current = 0
                  } else book.current = next
                } else d.active = next
              }, 'Removed · Undo is available'),
            'btn primary',
          ),
        ),
      )
    }
    items.forEach((x, i) => {
      const entry = el('div', 'entry'),
        o = all ? x.offers[x.active] : x
      entry.setAttribute('aria-current', i === active)
      const go = button('', () => pick(i), 'item')
      const title = all ? x.buyer : o.name
      go.append(
        el('span', '', title),
        el(
          'small',
          '',
          money(
            all && Desk.outcome(x) ? Desk.outcome(x).offer.price : o.price,
            all ? x.currency : d.currency,
          ) +
            ' · ' +
            (all
              ? x.currency + ' · ' + (Desk.outcome(x)?.kind || 'Open') + ' · ' + x.product
              : labelTier(o) + ' · ' + marginLabel(Desk.measure(o), o)),
        ),
      )
      entry.append(go)
      if (!all) entry.append(button('Rename', () => rename(i), 'link'))
      if (all || items.length > 1) {
        const del = button('', () => remove(i), 'icon')
        del.setAttribute('aria-label', 'Remove ' + title)
        del.append(icon('close'))
        entry.append(del)
      }
      list.append(entry)
    })
    const extra = all ? button('Backups', storage) : button('Compare', compare)
    show(
      heading,
      '',
      list,
      group(extra, ...(all ? [button('Results', () => results(d.currency))] : []), create),
    )
  }
  function storage() {
    const file = el('input')
    file.type = 'file'
    file.accept = '.json,application/json'
    file.hidden = true
    const error = paragraph('', 'error')
    error.hidden = true
    file.onchange = async () => {
      const source = file.files[0]
      if (!source) return
      try {
        if (source.size > 16000000) throw Error('size')
        const other = Desk.parseBook(await source.text())
        if (book.deals.length + other.deals.length > 100) throw Error('limit')
        if (!modal.open || !file.isConnected) return
        show(
          'Import deals?',
          '',
          paragraph(
            'Add ' +
              other.deals.length +
              ' deal(s) as separate copies. Your current deals stay intact.',
          ),
          group(
            button('Cancel', storage),
            button(
              'Import copies',
              () =>
                change(() => {
                  book.deals.unshift(...other.deals)
                  book.current = other.current
                }, 'Imported deals'),
              'btn primary',
            ),
          ),
        )
      } catch (e) {
        error.hidden = false
        file.value = ''
        error.textContent =
          e.message === 'limit'
            ? 'Import would exceed 100 deals.'
            : 'Choose a valid Counter JSON backup up to 16 MB.'
      }
    }
    show(
      'Local workspace',
      '',
      paragraph(
        blocked ||
          'Deals save automatically in this browser on this device. Clearing site data removes them. Other people who use this browser profile can see them.',
      ),
      paragraph(
        'Private backups include your notes and costs. Use a proposal to share terms with a buyer.',
        'small',
      ),
      group(
        button('Export backup', backup, 'btn primary'),
        button('Import backup', () => file.click()),
      ),
      file,
      error,
      ...(blocked && persisted
        ? [
            button('Download last stored data', () =>
              download(persisted, 'application/json', 'counter-recovery.json'),
            ),
          ]
        : []),
    )
  }
  function compare() {
    const d = deal(),
      o = current()
    const cards = el('div', 'cuts')
    const ordered = [o, ...d.offers.filter((x) => x !== o)]
    const equal = (x, y) =>
      Object.keys(x).every((k) => k === 'name' || JSON.stringify(x[k]) === JSON.stringify(y[k]))
    const ideas = Desk.options(o).filter((x) => !ordered.some((y) => equal(x, y)))
    for (const option of [...ordered, ...ideas]) {
      const i = d.offers.indexOf(option),
        here = option === o,
        m = Desk.measure(option)
      const card = el('section', 'cut' + (here ? ' chosen' : ''))
      const bar = el('div', 'meter ' + (m.ok ? 'good' : 'bad'))
      bar.style.setProperty('--point', option.floor + '%')
      bar.style.setProperty('--value', Math.max(m.margin, 0) + '%')
      bar.append(el('i'))
      card.append(
        el('small', 'kicker', here ? 'Selected' : i < 0 ? 'Suggested' : 'Saved'),
        el('h4', '', option.name),
        el('strong', '', money(option.price)),
        el(
          'small',
          m.ok ? 'good' : 'bad',
          marginLabel(m, option) +
            ' margin · ' +
            (m.ok ? 'Meets' : 'Below') +
            ' ' +
            option.floor +
            '%',
        ),
        bar,
        dl([
          ['Onboarding', labelTier(option)],
          ['Year-one profit', money(m.profit)],
          ['First invoice', money(m.periods[0][0])],
          ['Commitment', option.years * 12 + ' mo'],
          ['Billing', frequency(option.bills)],
          ['Cash gap', money(m.exposure)],
          ['Contract value', money(m.value)],
          ['Renewal / year', money(m.next)],
        ]),
        button(
          here ? 'View proposal' : i < 0 ? 'Add option' : 'Select',
          () => {
            if (here) proposal()
            else if (i < 0) add(option)
            else change(() => (d.active = i))
          },
          'btn' + (i < 0 ? ' primary' : ''),
        ),
      )
      cards.append(card)
    }
    show(
      'Compare offers',
      'wide',
      paragraph(
        ideas.length
          ? 'Suggested offers keep your first-year margin at or above target. Add one to save it alongside the original.'
          : 'Compare the first-year price, profit and payment terms. Use New option to try another offer.',
        'muted',
      ),
      cards,
      button('New option', duplicate, 'link'),
    )
  }

  // Only the buyer-safe projection goes to these renderers, never the active deal.
  function terms(p) {
    const fmt = (v) => money(v, p.currency)
    const pay = p.periods[0],
      count = pay.filter((v) => v === pay[0]).length
    const invoice = count === 1 ? fmt(pay[0]) : count + ' × ' + fmt(pay[0])
    const remainder =
      count === pay.length ? '' : ' then ' + (pay.length - count) + ' × ' + fmt(pay.at(-1))
    const rows = [
      ['Service', p.product],
      ['Commitment', p.years * 12 + ' months'],
      ['Onboarding', p.onboarding],
      ['Invoicing', frequency(p.bills) + ' in advance'],
      ['Payment terms', payment(p)],
      ['Annual list price', fmt(p.list)],
    ]
    if (p.credit)
      rows.push([p.recurring ? 'Annual discount' : 'First-year credit', '−' + fmt(p.credit)])
    if (p.bills > 1) rows.push(['Year-one invoices', invoice + remainder])
    if (p.years > 1)
      rows.push(
        ['First year', fmt(p.first)],
        ['Year 2' + (p.years === 3 ? ' and 3' : '') + ' · annual', fmt(p.next)],
      )
    const total = [
      p.years > 1 ? 'Contract total' : 'First-year total',
      fmt(p.total) + ' ' + p.currency,
    ]
    const renewal =
      'Renewal price of ' +
      fmt(p.next) +
      ' ' +
      p.currency +
      ' per year.' +
      (p.credit && !p.recurring ? ' The one-time credit ends after year one.' : '')
    return { rows, total, renewal }
  }
  function isDense(p) {
    return (
      p.buyer.length > 25 || p.message.length > 100 || p.product.length > 40 || p.seller.length > 35
    )
  }
  function quote(p) {
    const paper = el('article', 'quote' + (isDense(p) ? ' dense' : ''))
    const tag = letterhead(p)
    paper.dataset.brand = p.brand
    const { rows, total, renewal } = terms(p)
    const sum = el('div', 'total', total[0])
    sum.append(el('b', '', total[1]))
    paper.append(
      tag,
      el('div', 'kicker', 'Prepared for'),
      el('h3', '', p.buyer),
      dl(rows),
      sum,
      paragraph(renewal),
    )
    if (p.message) paper.append(paragraph(p.message))
    return paper
  }
  // Internal labels may contain sensitive information. Only call the two
  // options A and B, even if the seller has named them in the deal desk.
  function pair(p, q) {
    const rows = [
      ['Onboarding', p.onboarding, q.onboarding],
      ['Commitment', p.years * 12 + ' months', q.years * 12 + ' months'],
      ['Invoicing', frequency(p.bills), frequency(q.bills)],
      ['Payment terms', payment(p), payment(q)],
      ...[
        ['Annual list', 'list'],
        ['Year one', 'first'],
        ['Renewal / year', 'next'],
        ['Contract total', 'total'],
      ].map(([label, k]) => [label, money(p[k], p.currency), money(q[k], q.currency)]),
    ]
    const paper = el('article', 'quote twin' + (isDense(p) ? ' dense' : ''))
    const tag = letterhead(p)
    paper.dataset.brand = p.brand
    const name = el('h3', '', p.buyer)
    const table = el('table')
    for (const [i, row] of [['In ' + p.currency, 'Option A', 'Option B'], ...rows].entries()) {
      const tr = el('tr')
      for (const cell of row) tr.append(el(i ? 'td' : 'th', '', cell))
      table.append(tr)
    }
    const note =
      'Billed in advance. The renewal price also applies to any committed years after year one.'
    paper.append(
      tag,
      el('div', 'kicker', 'Prepared for'),
      name,
      paragraph(p.product),
      table,
      paragraph(note),
    )
    if (p.message) paper.append(paragraph(p.message))
    const text = [
      p.seller,
      'Proposal for ' + p.buyer,
      p.product + ' · ' + p.currency,
      '',
      ...[1, 2].flatMap((i) => [
        'Option ' + (i === 1 ? 'A' : 'B'),
        ...rows.map((r) => r[0] + ' — ' + r[i]),
        '',
      ]),
      note,
      p.message,
    ]
      .join('\n')
      .trim()
    return { paper, text }
  }
  function chooseAlternative() {
    const d = deal(),
      o = current()
    const options = [...d.offers.filter((x) => x !== o), ...Desk.options(o)]
    const seen = new Set([JSON.stringify(Desk.proposal(d, o))])
    const list = el('div', 'collection')
    for (const alt of options) {
      const id = JSON.stringify(Desk.proposal(d, alt))
      if (seen.has(id)) continue
      seen.add(id)
      const card = el('div', 'entry')
      const b = button('', () => proposal(alt), 'item')
      b.append(
        el('span', '', labelTier(alt) + ' · ' + money(alt.price)),
        el(
          'small',
          '',
          activity(alt) + ' · ' + payment(alt) + ' · ' + money(Desk.measure(alt).value) + ' total',
        ),
      )
      card.append(b, icon('right'))
      list.append(card)
    }
    const info = list.childElementCount
      ? 'Select the second offer. In the proposal, the current offer will be A and this alternative will be B.'
      : 'Create another offer with different buyer terms to compare it in a proposal.'
    show(
      'Add alternative',
      '',
      paragraph(info),
      list,
      group(
        button('Back', () => proposal()),
        button('New option', duplicate),
      ),
    )
  }

  // Serialized on its own. No references to deal state or private seller data.
  function buyerReply() {
    const find = (s) => document.querySelector(s)
    const output = find('#response')
    const copy = find('button')
    const base = copy.textContent
    function sizeReply() {
      output.style.height = 'auto'
      output.style.height = output.scrollHeight + 'px'
    }
    window.addEventListener('resize', sizeReply)
    function update() {
      const selected = find('input:checked').closest('article')
      output.value = [
        'I’d like to discuss ' + (document.querySelectorAll('article').length > 1
          ? selected.querySelector('label').textContent : 'your offer') +
          ' at ' + selected.querySelector('strong').textContent + '.',
        find('#product').textContent + ' · ' + selected.querySelector('.duration').textContent +
          ' · ' + selected.querySelector('.scope').textContent + ' onboarding',
        find('#question').value.trim(),
        'This is an expression of interest only.',
      ].filter(Boolean).join('\n\n')
      sizeReply()
      copy.textContent = base
    }
    document.addEventListener('input', update)
    window.addEventListener('pageshow', update)
    update()
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(output.value)
        copy.textContent = 'Copied'
      } catch {
        output.focus()
        output.select()
        copy.textContent = 'Selected · copy manually'
      }
    }
  }

  function offerFile(options) {
    const p = options[0]
    const doc = document.implementation.createHTMLDocument('Proposal')
    doc.documentElement.lang = 'en'
    const charset = el('meta')
    charset.setAttribute('charset', 'utf-8')
    const view = el('meta')
    view.name = 'viewport'
    view.content = 'width=device-width, initial-scale=1'
    const policy = el('meta')
    policy.httpEquiv = 'Content-Security-Policy'
    policy.content = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"
    doc.head.prepend(charset, policy, view)
    doc.head.append(el('style', '', `
      *{box-sizing:border-box}
      body{--ink:#162644;--spot:#274fc3;color:var(--ink);background:#f7f6f1;font:16px/1.5 system-ui;max-width:990px;padding:clamp(16px,4vw,50px);margin:auto;overflow-wrap:anywhere}
      [data-brand=Plum]{--spot:#90355d}[data-brand=Pine]{--spot:#0b7557}[data-brand=Graphite]{--spot:#333b45}
      header,dl div,.choice{display:flex;justify-content:space-between;gap:12px;align-items:baseline}
      header{border-bottom:2px solid var(--spot);padding-bottom:14px;color:var(--spot);flex-wrap:wrap}
      h1{font:normal clamp(36px,6vw,68px)/1.05 Georgia,serif;letter-spacing:-.045em;margin:32px 0 15px}
      main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(340px,100%),1fr));gap:16px;margin:28px 0}
      article,section{background:white;border-radius:16px;padding:clamp(16px,3vw,30px);min-width:0}
      article{border:1px solid #d7d8dc;position:relative}
      article:has(:checked){border-color:var(--spot);box-shadow:0 0 0 2px var(--spot)}
      label{font-weight:650;display:block}
      article label{color:var(--spot);cursor:pointer}
      article label:after{content:'';position:absolute;inset:0}
      input{accent-color:var(--spot);width:20px;height:20px;margin:0}
      strong{font-size:clamp(23px,3vw,35px);letter-spacing:-.04em;display:block;margin-top:16px}
      small,dt,article p{color:#505d72;font-size:14px}
      dl{font-size:14px;font-variant-numeric:tabular-nums}
      dl div{border-top:1px solid #e5e6ea;padding:9px 0}
      dd{text-align:right;margin:0;font-weight:550}
      article p{margin:0}
      section{background:#e9eaf0}
      textarea,button{font:inherit;color:inherit;border:1px solid #acb1be;border-radius:8px;padding:12px}
      textarea{display:block;resize:vertical;margin:7px 0 18px;width:100%}
      textarea[readonly]{background:transparent;border:0;padding:0;resize:none;min-height:0;max-height:55vh}
      button{background:var(--spot);color:white;border:0;padding-inline:24px;cursor:pointer}
      :focus-visible{outline:3px solid var(--spot);outline-offset:4px}
      @media(prefers-reduced-motion:no-preference){article{transition:box-shadow .18s,border-color .18s}}
      @media print{section,input{display:none}body{padding:0;background:white}article{break-inside:avoid}}
    `))
    doc.body.dataset.brand = p.brand
    const header = el('header')
    header.append(el('b', '', p.seller), el('span', '', p.validUntil ? 'Valid through ' + p.validUntil : 'Proposal'))
    const main = el('main')
    const product = paragraph(p.product)
    product.id = 'product'
    doc.body.append(header, el('h1', '', 'For ' + p.buyer), product)
    if (p.message) doc.body.append(paragraph(p.message))
    if (options.length > 1) doc.body.append(paragraph('Select an option to draft your reply.'))
    options.forEach((item, i) => {
      const { rows, total, renewal } = terms(item)
      const card = el('article')
      const head = el('div', 'choice')
      const radio = el('input')
      radio.type = 'radio'
      radio.name = 'offer'
      radio.id = 'offer-' + i
      radio.defaultChecked = i === 0
      const label = el('label', '', options.length === 1 ? 'Proposed terms' : 'Option ' + (i ? 'B' : 'A'))
      label.htmlFor = radio.id
      head.append(label, radio)
      const list = dl(rows.slice(1))
      list.querySelector('dd').className = 'duration'
      list.querySelectorAll('dd')[1].className = 'scope'
      card.append(head, el('strong', '', total[1]), el('small', '', total[0]), list, paragraph(renewal))
      main.append(card)
    })
    const response = el('section')
    response.append(paragraph('Nothing is sent. Copy your reply into an email to continue the conversation.'))
    for (const [id, title, lines] of [['question', 'Question or change', 2], ['response', 'Your reply', 5]]) {
      const label = el('label', '', title)
      const field = el('textarea')
      field.id = label.htmlFor = id
      field.rows = lines
      field.readOnly = id === 'response'
      response.append(label, field)
    }
    response.append(el('button', '', 'Copy reply'))
    doc.body.append(main, response, el('script', '', '(' + buyerReply.toString() + ')()'))
    return '<!doctype html>' + doc.documentElement.outerHTML
  }

  function proposal(alternative = null) {
    if (alternative instanceof Event) alternative = null
    if (invalid) return
    const p = Desk.proposal(deal(), current()),
      { rows, total, renewal } = terms(p)
    let text = [
      p.seller,
      'Proposal for ' + p.buyer,
      '',
      ...[...rows, total].map((r) => r.join(' — ')),
      '',
      renewal,
      p.message,
    ]
      .join('\n')
      .trim()
    let paper = quote(p)
    if (alternative) {
      const dual = pair(p, Desk.proposal(deal(), alternative))
      text = dual.text
      paper = dual.paper
    }
    if (p.validUntil) text += '\nValid through ' + p.validUntil
    $('#print').replaceChildren(paper.cloneNode(true))
    const toggle = alternative
      ? button('Remove option B', () => proposal(), 'link')
      : button('Add alternative', chooseAlternative, 'link')
    const copy = button('Copy terms', async () => {
      try {
        await navigator.clipboard.writeText(text)
        copy.textContent = 'Copied'
      } catch {
        const field = el('textarea')
        field.value = text
        field.readOnly = true
        field.setAttribute('aria-label', 'Proposal text')
        copy.replaceWith(field)
        field.select()
      }
    })
    const edit = button('Customize', () => {
      const date = field('validUntil', 'Valid through', deal().validUntil || '', 10)
      date.lastChild.type = 'date'
      editor(
        'Proposal details',
        [
          field('seller', 'Your company', deal().seller, 60),
          fields(field('brand', 'Brand color', p.brand, 0, Desk.brands), date),
          field('message', 'Buyer-facing note · Applies to every option', deal().message, 220),
          paragraph(
            'Only enter information you want the buyer to see. Private notes stay in Deal details.',
            'small',
          ),
        ],
        'Preview changes',
        (v) => {
          if (v.validUntil && !Desk.validDate(v.validUntil, true))
            return 'Choose a valid expiration date.'
          remember()
          Object.assign(deal(), v)
          persist()
          render()
          proposal(alternative)
        },
      )
    })
    const save = button('Save text', () => download(text, 'text/plain', 'proposal.txt'))
    const print = button('Print / PDF', () => window.print(), 'btn primary')
    show(
      'Buyer preview',
      'proof',
      paper,
      toggle,
      group(edit, save, copy, print),
      button('Interactive offer', () => {
        const options = alternative ? [p, Desk.proposal(deal(), alternative)] : [p]
        download(offerFile(options), 'text/html;charset=utf-8', 'Proposal.html')
      }),
      paragraph('Download a buyer copy with a reply box. It works offline and sends nothing.', 'small'),
      paragraph(
        'For PDF, turn off browser headers and footers when printing.',
        'small',
      ),
    )
  }
  function logRound(reopen = false) {
    const d = deal(),
      offer = current(),
      m = Desk.measure(offer)
    const kind = field(
      'kind',
      'Record as',
      reopen ? 'Reopened' : 'Offer sent',
      0,
      reopen ? ['Reopened'] : Desk.kinds.slice(0, 4),
    )
    const factor = field('factor', 'Main factor', 'Other', 0, Desk.factors)
    const summary = dl([
      ['Option', offer.name],
      ['Year one', money(offer.price) + ' · ' + d.currency],
      ['Gross margin', marginLabel(m, offer)],
      ['Onboarding', labelTier(offer)],
      ['Contract', activity(offer) + ' · ' + payment(offer)],
    ])
    editor(
      reopen ? 'Reopen deal' : 'Record a round',
      [
        ...(reopen
          ? [paragraph('This removes the outcome from Results and keeps the full history.')]
          : [summary]),
        ...(reopen ? [kind] : [fields(kind, factor)]),
        field('note', 'Private note', '', 400),
        paragraph('Records stay in your workspace. Nothing is sent to the buyer.', 'small'),
      ],
      reopen ? 'Reopen' : 'Save round',
      (v) => {
        remember()
        Desk.record(d, v.kind, v.factor || 'Other', v.note)
        persist()
        render()
        journal()
      },
    )
  }

  function journal() {
    const d = deal(),
      rounds = d.rounds || [],
      final = Desk.outcome(d)
    const heading = el('div', 'round-summary')
    const o = final?.offer || current()
    const m = Desk.measure(o)
    heading.append(
      el('div', 'kicker', d.buyer + ' · ' + (final?.kind || 'Draft') + ' · ' + d.currency),
      el('strong', '', money(o.price)),
      el('span', '', marginLabel(m, o) + ' gross margin'),
    )
    const actions = group(button('Results', () => results(d.currency)))
    if (rounds.length < Desk.maxRounds)
      actions.append(
        button(final ? 'Reopen deal' : 'Record round', () => logRound(!!final), 'btn primary'),
      )
    else actions.append(paragraph('History full. Start a new deal to continue.', 'small'))
    const list = el('div', 'rounds')
    if (!rounds.length)
      list.append(
        paragraph(
          'Record a request, a quote or the final decision. Each round keeps its own copy of the terms.',
          'small',
        ),
      )
    const max = Math.max(...rounds.map((r) => r.offer.price), 1)
    rounds.forEach((r, i) => {
      const offer = r.offer,
        m = Desk.measure(offer)
      const entry = el('details', 'round')
      const top = el('summary')
      const date = new Date(r.at).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
      const bar = el('span', 'track')
      bar.style.setProperty('--length', (100 * offer.price) / max + '%')
      bar.dataset.kind = r.kind
      top.append(
        el('b', '', r.kind),
        el('b', '', money(offer.price)),
        bar,
        el('small', '', date),
        el('small', '', marginLabel(m, offer) + ' margin'),
      )
      const diff = offer.price - (rounds[i - 1]?.offer.price || offer.price)
      entry.append(
        top,
        dl([
          ['Option', offer.name],
          ...(i ? [['Change from prior round', (diff > 0 ? '+' : '') + money(diff)]] : []),
          ['Discount', money(m.credit)],
          ['Year-one profit', money(m.profit)],
          ['Onboarding', labelTier(offer)],
          ['Contract', activity(offer) + ' · ' + payment(offer)],
          ['Total value', money(m.value)],
          ['Main factor', r.factor],
        ]),
      )
      if (r.note) entry.append(paragraph(r.note, 'private-note'))
      entry.append(button('Use as new option', () => add(offer), 'link'))
      list.prepend(entry)
    })
    show('Deal history', 'journal', heading, actions, list)
  }

  function results(currency) {
    const s = Desk.results(book.deals, currency),
      count = s.won + s.lost
    const picker = field('reportCurrency', 'Currency', currency, 0, [
      ...new Set(book.deals.map((d) => d.currency)),
    ])
    picker.lastChild.onchange = (e) => results(e.target.value)
    const panel = el('div', 'round-summary')
    panel.append(
      el('div', 'kicker', 'Win rate · ' + currency),
      el('strong', '', count ? rate((100 * s.won) / count) : '—'),
      el('span', '', s.won + ' won · ' + s.lost + ' lost'),
    )
    const summary = dl([
      ['Year-one sales won', money(s.revenue, currency)],
      ['Gross profit', money(s.profit, currency)],
      ['Blended gross margin', s.revenue ? rate((100 * s.profit) / s.revenue) : '—'],
    ])
    const stats = el('div', 'rounds')
    for (const [factor, v] of Object.entries(s.factors)) {
      const line = el('div', 'factor')
      const bar = el('span', 'track')
      bar.style.setProperty('--length', (100 * v.won) / (v.won + v.lost) + '%')
      line.append(el('b', '', factor), el('span', '', v.won + ' won · ' + v.lost + ' lost'), bar)
      stats.append(line)
    }
    const note = count
      ? 'Grouped by the factor you recorded at close. Small samples can mislead. Only the latest outcome counts for each deal, including imported copies.'
      : 'Record a won or lost round in Deal history to see outcomes here.'
    const csv = button(
      'Export results CSV',
      () =>
        download(
          Desk.resultsCSV(book.deals, currency),
          'text/csv;charset=utf-8',
          'counter-private-' + currency + '.csv',
        ),
      'btn primary',
    )
    csv.disabled = !count
    show(
      'Results',
      'journal',
      picker,
      panel,
      summary,
      el('div', 'kicker', 'Decisions by factor'),
      stats,
      paragraph(note, 'small'),
      group(button('Deal history', journal), csv),
      paragraph(
        'Private export includes prices and profit. Buyer names and notes are omitted.',
        'small',
      ),
    )
  }

  function letterhead(p) {
    const tag = el('div', 'tag')
    const title = el('b', '', p.seller || 'Commercial proposal')
    if (p.seller) {
      const initials = p.seller
        .split(/\s+/)
        .slice(0, 2)
        .map((word) => Array.from(word)[0])
        .join('')
        .toUpperCase()
      title.prepend(el('span', 'monogram', initials))
    } else title.prepend(icon('mark'))
    tag.append(title)
    if (p.validUntil) tag.append(el('small', '', 'Valid through ' + p.validUntil))
    return tag
  }
  function guide() {
    show(
      'How Counter works',
      '',
      paragraph(
        'Model one annual subscription per deal. Adjusting list price keeps the discount percentage. Enter the exact first-year price to match a buyer’s budget.',
      ),
      paragraph(
        'Gross margin is first-year revenue less service and onboarding costs, divided by first-year revenue. Onboarding is charged once internally. Figures exclude taxes, financing, overhead and acquisition costs.',
      ),
      paragraph(
        'The stack divides list price into the discount, gross profit and costs. For a loss it shows the discount plus costs, with the loss stated separately. Invoices are scheduled amounts, not guaranteed receipts.',
      ),
      dl([
        ['New option', 'N'],
        ['Compare', 'C'],
        ['Deal history', 'H'],
        ['Buyer preview', 'P'],
        ['Undo', 'Ctrl or ⌘ Z'],
        ['Close', 'Esc'],
      ]),
      button('Backups and privacy', storage),
    )
  }
  $('#history').onclick = journal
  $('#deals').onclick = () => library(true)
  $('#versions').onclick = () => library(false)
  $('#new').onclick = newDeal
  $('#details').onclick = details
  $('#billing').onclick = contract
  $('#status').onclick = storage
  $('#costs').onclick = editCosts
  $('#duplicate').onclick = duplicate
  $('#proposal').onclick = proposal
  $('#compare').onclick = compare
  $('#guide').onclick = guide
  window.addEventListener('keydown', (e) => {
    if (
      modal.open ||
      location.hash === '#tour' ||
      e.target.matches('input,select,textarea,[contenteditable]') ||
      e.altKey ||
      e.repeat
    )
      return
    if (e.ctrlKey || e.metaKey) {
      if (e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault()
        undo()
      }
      return
    }
    const action = { n: duplicate, c: compare, p: proposal, h: journal }[e.key.toLowerCase()]
    if (action && !invalid) {
      e.preventDefault()
      action()
    }
  })
  // The tour uses a separate example. Never update the visitor's saved offer.
  function tour() {
    const ask = Desk.sample().offers[0]
    const choices = [ask, ...Desk.options(ask).filter((o) => o.tier !== ask.tier)]
    const labels = ['Full service', 'Guided', 'Self-serve']
    const tips = [
      'Full service falls 10 points short of the margin floor.',
      'Ask for $4,500 more and guide their team through setup.',
      'Hold the budget and give the buyer ownership of setup.',
    ]
    const controls = $('#choices')
    function pick(index) {
      const offer = choices[index],
        m = Desk.measure(offer)
      ledgerArt.update([m.credit, m.profit, m.setup, offer.cost])
      $('#tour-metrics').replaceChildren(
        el('small', '', 'Gross margin'),
        el('strong', '', rate(m.margin)),
        el('small', '', 'Year-one profit'),
        el('b', '', money(m.profit, 'USD')),
      )
      $('#tour-tip').textContent = tips[index]
      Array.from(controls.children).forEach((b, i) => b.setAttribute('aria-pressed', i === index))
    }
    controls.replaceChildren(
      ...choices.map((o, i) => {
        const b = button('', () => pick(i), 'choice')
        b.append(el('span', '', labels[i]), el('b', '', money(o.price, 'USD')))
        return b
      }),
    )
    ledgerArt.highlight(-1)
    pick(0)
  }
  function route() {
    const active = location.hash === '#tour'
    document.body.classList.toggle('touring', active)
    $('#tour').hidden = !active
    if (active) {
      close()
      $('#sculpture').append($('#art'))
      tour()
      document.title = 'Counter — Subscription negotiations'
    } else {
      $('#layers').prepend($('#art'))
      document.title = 'Counter — Deal desk'
      render()
    }
    window.scrollTo(0, 0)
  }
  window.addEventListener('hashchange', route)
  route()
})()
