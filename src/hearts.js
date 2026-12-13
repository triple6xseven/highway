import './hearts.css'

// A single pixel silhouette for the live, broken and empty states.
const heart = `<svg aria-hidden="true" viewBox="0 0 17 15" shape-rendering="crispEdges">
  <path fill="#13072f" d="M2 0h5v1h1v1h1V1h1V0h5v1h1v1h1v5h-1v1h-1v1h-1v1h-1v1h-1v1h-1v1h-1v1H9v1H8v-1H7v-1H6v-1H5v-1H4v-1H3V9H2V8H1V7H0V2h1V1h1z"/>
  <path class="life-rim" fill="#ffb6e4" d="M3 1h3v1h1v1h3V2h1V1h3v1h1v1h1v4h-1v1h-1v1h-1v1h-1v1h-1v1h-1v1H9v1H8v-1H7v-1H6v-1H5v-1H4V9H3V8H2V7H1V3h1V2h1z"/>
  <path class="life-core" fill="#ff1175" d="M3 2h3v1h1v1h3V3h1V2h3v1h1v4h-1v1h-1v1h-1v1h-1v1h-1v1H9v1H8v-1H7v-1H6v-1H5V9H4V8H3V7H2V3h1z"/>
  <g class="life-light">
    <path fill="#ff599b" d="M3 2h3v1h1v1h3V3h1V2h3v1h1v3H2V3h1z"/>
    <path fill="#c5076b" d="M5 9h7v1h-1v1h-1v1H9v1H8v-1H7v-1H6v-1H5z"/>
    <path fill="#fff3ff" d="M4 3h2v1H4v2H3V4h1zm8 0h1v1h-1z"/>
    <path fill="#ff69ad" d="M13 7h1v1h-1v1h-1V8h1z"/>
  </g>
</svg>`

function element(parent, name) {
  const part = document.createElement('div')
  part.className = name
  parent.append(part)
  return part
}

export function installHearts(hud) {
  const layer = element(hud, 'duel-hearts')
  layer.hidden = true
  const halo = element(layer, 'duel-impact')
  halo.setAttribute('aria-hidden', 'true')
  const row = element(layer, 'duel-lives')
  row.setAttribute('role', 'img')
  const hearts = Array.from({ length: 3 }, (_, i) => {
    const item = element(row, 'duel-life')
    item.innerHTML = heart
    item.style.setProperty('--delay', (-i * .11) + 's')
    return item
  })
  // Reuse a single explosion, including when a second hit arrives mid-flash.
  const burst = element(layer, 'duel-burst')
  burst.setAttribute('aria-hidden', 'true')
  for (let i = 0; i < 18; i++) {
    const pixel = element(burst, 'duel-pixel')
    const angle = i * 2.4
    const radius = 23 + 31 * (i % 7) / 6
    pixel.style.setProperty('--x', Math.cos(angle) * radius + 'px')
    pixel.style.setProperty('--y', Math.sin(angle) * radius + 24 + 'px')
    pixel.style.setProperty('--spin', (i % 2 ? 1 : -1) * (120 + 17 * i) + 'deg')
  }
  for (let i = 0; i < 16; i++) {
    const shard = element(halo, 'duel-shard')
    shard.style.setProperty('--side', i % 2 ? -1 : 1)
    shard.style.top = (i * 37 % 98) + '%'
    shard.style.width = (3 + i * 13 % 8) + 'vmin'
    shard.style.setProperty('--tilt', (i * 41 % 99) - 48 + 'deg')
  }

  let previous = -1, low = false
  return function update(lives, max, reduced, active) {
    if (!active || max !== 3) {
      if (!layer.hidden) {
        layer.hidden = true
        layer.classList.remove('life-hit')
        previous = -1
      }
      return
    }
    const n = Math.min(3, Math.max(0, Math.trunc(lives)))
    if (previous === n && low === reduced) return
    layer.hidden = false
    low = !!reduced
    layer.classList.toggle('life-calm', low)
    row.setAttribute('aria-label', n + ' of 3 lives remaining')
    for (let i = 0; i < 3; i++) hearts[i].classList.toggle('life-empty', i >= n)
    layer.classList.remove('life-hit')
    if (n < previous && !low) {
      hearts[previous - 1].append(burst)
      // Re-arm just the impact keyframes on a hit, never on a frame tick.
      void halo.offsetWidth
      layer.classList.add('life-hit')
    }
    previous = n
  }
}
