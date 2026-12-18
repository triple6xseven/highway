import {climateTarget,localFront,layers} from './climate.js'
import './weather-panel.css'

const presets=[['Cycle',[]],['Clear',[0,0,0,0]],['Neon mist',[18,0,0,78]],['Snowfall',[0,85,0,37]],['Storm',[92,0,88,45]]]
const same=(a,b)=>a.length===b.length&&a.every((n,i)=>n===b[i])
const names=['Rain','Snow','Thunder','Fog']
const icons=[
  'M4 13A4 4 0 0 1 6 5a6 6 0 0 1 11 2a4 4 0 0 1 2 7M7 13l-2 5m8-5-3 8m8-8-2 5',
  'M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3m0 16-3-3-3 3M4 10l4-1-1-4m13 9-4 1 1 4M4 14l4 1-1 4M20 10l-4-1 1-4',
  'M14 2 4 14h7l-1 8 10-13h-7Z',
  'M3 6h12m3 0h3M3 12h3m3 0h12M3 18h14'
]
const symbol=path=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>'
export const weatherTab='<button id="weatherView" aria-label="Weather" aria-pressed="false">'+symbol(icons[0])+'<span>Weather</span></button>'
export const forecastName=g=>{
  const mix=climateTarget(g)
  return presets.find(([,p])=>same(mix,p))?.[0]??(g.weather?.mode==='mist'?'Mist':g.weather?.mode==='rain'?'Rain':'Custom mix')
}

export function weatherPanel(root,game){
  root.innerHTML=`
    <div class="forecastHead"><b>Weather</b><span role="status"></span></div>
    <div class="forecastPresets">${presets.map(([n])=>'<button type="button">'+n+'</button>').join('')}</div>
    <div class="forecastMix">${layers.map((id,i)=>`<label for="mix-${id}">${symbol(icons[i])}<span>${names[i]}</span><input id="mix-${id}" type="range" min="0" max="100" step="1"><output></output></label>`).join('')}</div>
    <div class="forecastFoot"><small></small><button class="primary" type="button"></button></div>`
  const choices=[...root.querySelectorAll('.forecastPresets button')]
  const sliders=[...root.querySelectorAll('input')]
  const status=root.querySelector('[role=status]'),apply=root.querySelector('.primary'),hint=root.querySelector('small')
  let draft=[],timeout
  function render(g,info){
    clearTimeout(timeout)
    const cycle=!draft.length
    const values=cycle?layers.map(k=>Math.round((g.weather?.[k]||0)*100)):draft
    const changed=!same(draft,climateTarget(g))
    const shared=!!(g.match||g.openLAN)
    status.textContent=info||((shared?'Everyone':'Solo')+' · '+forecastName(g))
    choices.forEach((b,i)=>b.setAttribute('aria-pressed',String(same(presets[i][1],draft))))
    sliders.forEach((s,i)=>{
      s.value=values[i]
      s.style.setProperty('--level',values[i]+'%')
      s.nextElementSibling.textContent=values[i]+'%'
      s.setAttribute('aria-valuetext',values[i]+'%')
    })
    hint.textContent=changed?'Changing weather resets active runs.':cycle?'Automatic sky · Adjust a layer to mix.':
      shared?'Everyone drives in the same weather.':'This mix lasts for this ride.'
    apply.disabled=!changed
    apply.textContent=changed?(shared?'Set for all':'Apply'):'Active'
  }
  choices.forEach((b,i)=>b.onclick=()=>{
    draft=presets[i][1].slice()
    render(game())
  })
  for(const s of sliders)s.oninput=()=>{
    draft=sliders.map(slider=>Number(slider.value))
    render(game())
  }
  apply.onclick=()=>{
    const g=game()
    if(same(climateTarget(g),draft))return
    const ok=g.match?g.match.setSky(g,draft):localFront(g,draft)
    if(!ok){render(g,'Not applied · Retry');return}
    if(g.match&&!g.match.host&&!same(climateTarget(g),draft)){
      apply.disabled=true
      status.textContent='Syncing weather…'
      timeout=setTimeout(()=>{
        if(g===game()&&!root.hidden)render(g,'No reply · Retry')
      },2400)
    }
  }
  return g=>{
    draft=climateTarget(g)
    render(g)
  }
}
