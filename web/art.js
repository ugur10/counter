// A stack of machined discs. The visible wall of each disc encodes dollars.
// Keep the ellipses at a fixed angle so the bars remain comparable.
const ledgerArt = (() => {
  const svg = document.getElementById('art')
  const palette = [
    ['#bb441f', '#fd7740', '#ffb779', '#ff8951', '#ffdec0'],
    ['#112684', '#2b43f4', '#8496ff', '#465ffc', '#c1ccff'],
    ['#626fb6', '#a7b3f5', '#e9eeff', '#cbd5ff', '#f4f6ff'],
    ['#111a26', '#384457', '#73869b', '#465468', '#9eafc0'],
  ]
  let defs =
    '<radialGradient id="shadow"><stop stop-color="#0b172b" stop-opacity=".52"/><stop offset="1" stop-color="#304561" stop-opacity="0"/></radialGradient>'
  const ring = (rx, ry, c, w = 1) =>
    '<ellipse fill="none" stroke="' +
    c +
    '" stroke-width="' +
    w +
    '" rx="' +
    rx +
    '" ry="' +
    ry +
    '"/>'
  let face = ''
  for (const [i, [dark, base, light, top, hi]] of palette.entries()) {
    const stops = [dark, base, light, base, base, dark, base]
    defs +=
      '<linearGradient id="wall' +
      i +
      '">' +
      stops
        .map(
          (color, k) =>
            '<stop offset="' +
            [0, 0.13, 0.34, 0.53, 0.69, 0.92, 1][k] +
            '" stop-color="' +
            color +
            '"/>',
        )
        .join('') +
      '</linearGradient>'
    defs +=
      '<linearGradient id="face' +
      i +
      '" x1="0" y1="0" x2="0.4" y2="1"><stop stop-color="' +
      light +
      '"/><stop offset=".68" stop-color="' +
      top +
      '"/><stop offset="1" stop-color="' +
      base +
      '"/></linearGradient>'
    const ticks = Array.from(
      { length: 120 },
      (_, j) =>
        '<path transform="rotate(' + j * 3 + ')" d="M0 -111v' + (j % 5 === 0 ? 9 : 4) + '"/>',
    ).join('')
    const mark =
      '<g transform="scale(1 .45) rotate(-20)" fill="' +
      dark +
      '" opacity=".61"><path d="M0-53 61-21 0 11-61-21ZM-61-7 0 25 61-7V9L0 42-61 9ZM-61 23 0 55 61 23V31L0 63-61 31Z"/></g>'
    face +=
      '<g id="disc' +
      i +
      '"><ellipse rx="127" ry="53" fill="url(#face' +
      i +
      ')" stroke="' +
      dark +
      '" stroke-width=".6"/>' +
      ring(125, 52, hi, 1.3) +
      ring(117, 48.7, dark, 0.5) +
      '<g transform="scale(1 .417)" stroke="' +
      dark +
      '" stroke-width="1.8" opacity=".45">' +
      ticks +
      '</g>' +
      ring(92, 38.4, hi, 0.85) +
      ring(90, 37.5, dark, 0.45) +
      mark +
      '</g>'
  }
  svg.innerHTML =
    '<defs>' +
    defs +
    face +
    '</defs><ellipse cx="167" cy="268" rx="168" ry="62" fill="url(#shadow)"/>' +
    [3, 2, 1, 0]
      .map(
        (i) =>
          '<g data-disc="' +
          i +
          '"><path/><path fill="none" stroke="#101a42" stroke-opacity=".39" stroke-width=".84"/><path fill="none" stroke="white" stroke-opacity=".31" stroke-width=".67"/><use href="#disc' +
          i +
          '"/></g>',
      )
      .join('')
  const nodes = [...svg.querySelectorAll('[data-disc]')].reverse()
  const ribs = Array.from({ length: 131 }, (_, i) => {
    const theta = (Math.PI * (i + 1)) / 132
    return [(Math.cos(theta) * 127).toFixed(2), (Math.sin(theta) * 53).toFixed(2)]
  })
  function paint(parts) {
    let bottom = 252
    const total = parts.reduce((a, b) => a + b, 0) || 1
    for (let i = 3; i >= 0; i--) {
      const h = +((parts[i] / total) * 151).toFixed(3),
        node = nodes[i]
      node.style.display = h ? '' : 'none'
      if (!h) continue
      const [wall, shade, shine] = node.children
      bottom -= h
      node.setAttribute('transform', 'translate(165 ' + bottom + ')')
      wall.setAttribute('d', 'M-127 0v' + h + 'a127 53 0 0 0 254 0v-' + h + 'Z')
      wall.setAttribute('fill', 'url(#wall' + i + ')')
      const grooves = ribs.map(([x, y]) => 'M' + x + ' ' + y + 'v' + h).join('')
      shade.setAttribute('d', grooves)
      shine.setAttribute('transform', 'translate(.78 0)')
      shine.setAttribute('d', grooves)
      bottom -= 13
    }
  }
  let visible, frame
  function update(values) {
    const start = performance.now(),
      target = values.map((v) => v / values.reduce((a, b) => a + b, 0)),
      from = visible || target
    const animate = visible && !matchMedia('(prefers-reduced-motion: reduce)').matches
    cancelAnimationFrame(frame)
    const draw = (t) => {
      const elapsed = animate ? Math.min(Math.max(0, t - start) / 280, 1) : 1
      visible = target.map((v, i) => v + (from[i] - v) * (1 - elapsed) ** 3)
      paint(visible)
      if (elapsed < 1) frame = requestAnimationFrame(draw)
    }
    draw(start)
  }
  function highlight(index) {
    nodes.forEach((n, i) => {
      n.classList.toggle('fade', index >= 0 && i !== index)
      n.classList.toggle('raised', index === i)
    })
  }
  return { update, highlight }
})()
