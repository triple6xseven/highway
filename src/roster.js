import './roster.css'

const format = new Intl.NumberFormat('en-US', {maximumFractionDigits:0})
function text(node, value) {
  if (node.textContent !== value) node.textContent = value
}

function row(list, rival) {
  const el = rival || document.createElement('div')
  if (!rival) el.innerHTML = '<i></i><span></span><b></b>'
  const state = document.createElement('em')
  const detail = document.createElement('strong')
  el.append(state, detail)
  el.classList.add('roster-row')
  el.setAttribute('role', 'listitem')
  list.append(el)
  return {el, badge:el.querySelector('i'), name:el.querySelector('span'),
    value:el.querySelector('b'), state, detail}
}

function paint(row, car, name, metres, score, result, lives, parked = false) {
  const alive = result?.alive ?? car.alive
  const status = !alive ? 'Crashed' : result?.done ? 'Finished' :
    car.invulnerable > 0 || car.impact > 0 ? 'Hit' : parked ? 'Parked' : 'Rolling'
  if (row.state.textContent !== status) {
    row.state.textContent = status
    row.el.dataset.state = status
  }
  text(row.name, name)
  const distance = format.format(Math.floor(metres)) + ' m'
  text(row.value, score == null ? distance : format.format(Math.floor(score)) + ' pts')
  text(row.detail, score != null ? distance : lives ? '♥ ' + Math.round(car.lives) : '')
  row.progress = score ?? metres
}

export function installRoster(hud, saved, save) {
  const toggle = document.createElement('button')
  toggle.type = 'button'
  toggle.id = 'rosterToggle'
  toggle.className = 'round'
  toggle.setAttribute('aria-controls', 'roster')
  toggle.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="9" cy="8" r="3.5"/><path d="M2 19v-1a7 5 0 0 1 14 0v1M16 5a3 3 0 0 1 0 6m2 3c3 1 4 2.5 4 5"/>
  </svg>`
  const list = document.createElement('div')
  list.id = 'roster'
  list.setAttribute('role', 'list')
  list.setAttribute('aria-label', 'Race standings')
  hud.querySelector('.stats').append(toggle, list)
  const me = row(list)
  me.el.classList.add('roster-you')
  const peer = row(list, hud.querySelector('#rival'))
  const bots = Array.from({length:3}, () => row(list))
  for (const bot of bots) bot.badge.textContent = 'AI'

  let current = null, entries = [], nextPaint = 0
  function visibility() {
    toggle.hidden = !current
    list.hidden = !current || saved.rosterCollapsed === true
    hud.classList.toggle('roster-open', !list.hidden)
    toggle.setAttribute('aria-expanded', String(!list.hidden))
    toggle.setAttribute('aria-label', list.hidden ? 'Show race standings' : 'Hide race standings')
    nextPaint = 0
  }
  visibility()
  function toggleList() {
    saved.rosterCollapsed = !list.hidden
    visibility()
    save()
  }
  toggle.addEventListener('click', toggleList)
  list.addEventListener('click', toggleList)

  return function update(race, playing, arcade, slide) {
    const match = race?.match
    const active = playing && (!slide || match || arcade) ? race : null
    if (active !== current) {
      current = active
      visibility()
      if (current) {
        entries = [me]
        peer.el.hidden = !match
        if (match) entries.push(peer)
        bots.forEach((bot, i) => {
          bot.el.hidden = !!match || arcade || !race.bots[i]
          if (!bot.el.hidden) entries.push(bot)
        })
      }
    }
    if (!active || list.hidden) return
    // Keep sampling even when the local simulation stops to wait for a friend.
    const now = performance.now()
    if (now < nextPaint) return
    nextPaint = now + 100
    const drift = match && slide
    const hearts = match?.rules.lives > 1 && !drift
    const p = race.player
    const name = saved.nick || p.name || 'You'
    text(me.badge, /^you$/i.test(name) ? '★' : 'You')
    paint(me, p, name, p.s, drift ? race.score : null, match?.mine, hearts,
      arcade && Math.round(p.v * 3.6) === 0)
    if (match) {
      paint(peer, match.previous?.car ?? match.remote, match.friend.nick, match.remoteDistance,
        drift ? match.theirs?.value ?? 0 : null, match.theirs ?? match.remote, hearts)
    } else if (!arcade) {
      for (let i = 0; i < entries.length - 1; i++) {
        const car = race.bots[i]
        paint(bots[i], car, car.name, car.s)
      }
    }
    // Stable tie order. Only change layout when a driver actually overtakes.
    for (const entry of entries) {
      let order = 0
      for (const other of entries) if (other.progress > entry.progress) order++
      if (entry.order !== order) {
        entry.order = order
        entry.el.style.order = order
      }
    }
  }
}
