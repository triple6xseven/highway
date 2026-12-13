import { builds } from './arcade.js'
export const models=[
  ['Veloce','Balanced · rear-mid V12',0,0],
  ['Kaido','Agile · twin-turbo six',2,2],
  ['Riot','High torque · supercharged V8',1,1],
  ['Orbit','AWD sport wagon · twin turbo',5,1],
  ['Vesper','Track special · high-rev V10',3,3]
]
export const paints=[['Flare',0xff3527],['Solar',0xffb521],['Lagoon',0x1af9ec],['Plasma',0x8841ff],['Sakura',0xff319e],['Pearl',0xfffaff],['Onyx',0x222033]]
export const rims=[['Silver',0xffffff],['Graphite',0x414358],['Gold',0xffbe5c],['Ice',0x70fffb]]
const get=id=>document.getElementById(id)
const stock=i=>({paint:models[i][2],rim:models[i][3],stripe:false})
export function garage(saved,update){
  saved.variant=models[saved.variant]?saved.variant:0
  saved.tunes=models.map((_,i)=>saved.tunes?.[i]??stock(i))
  const tabs=[...get('specs').children]
  let selected=0
  function describe(){
    const n=saved.variant
    const {power,grip,loose,top}=builds[n]
    const values=[Math.round(top*3.6)+' km/h',Math.round(power*100)+'%',grip+' m/s²',Math.round(loose*180/Math.PI)+'°']
    const details=[
      'Arcade speed limit before nitro. Hills and steering affect your pace.',
      'Acceleration compared with Veloce. Higher power gets you up to speed sooner.',
      'Lateral grip in Arcade. More grip helps you change direction faster.',
      'Maximum rear slip under braking. A wider slide takes more countersteering.'
    ]
    tabs.forEach((b,i)=>{
      b.querySelector('b').textContent=values[i]
      b.setAttribute('aria-pressed',String(i===selected))
    })
    get('specNote').textContent=details[selected]
  }
  tabs.forEach((b,i)=>b.onclick=()=>{selected=i;describe()})
  function refresh(){
    describe()
    const n=saved.variant
    const tune=saved.tunes[n]
    get('edition').textContent='0'+(n+1)+' / 0'+models.length
    get('model').textContent=models[n][0]
    get('handling').textContent=models[n][1]
    get('openGarage').querySelector('b').textContent=models[n][0]
    get('stripes').setAttribute('aria-pressed',String(tune.stripe))
    for(const [id,key] of [['paints','paint'],['wheels','rim']]){
      Array.from(get(id).children).forEach((el,i)=>el.setAttribute('aria-pressed',String(tune[key]===i)))
    }
    update(n,paints[tune.paint][1],tune.stripe,rims[tune.rim][1])
  }
  function swatches(id,key,colors){
    colors.forEach(([label,color],i)=>{
      const button=document.createElement('button')
      button.style.setProperty('--swatch','#'+color.toString(16).padStart(6,'0'))
      button.setAttribute('aria-label',label+' '+key)
      button.onclick=()=>{saved.tunes[saved.variant][key]=i;refresh()}
      get(id).append(button)
    })
  }
  swatches('paints','paint',paints)
  swatches('wheels','rim',rims)
  function change(delta){
    saved.variant=(saved.variant+models.length+delta)%models.length
    refresh()
  }
  get('next').onclick=()=>change(1)
  get('prev').onclick=()=>change(-1)
  get('stripes').onclick=()=>{
    const tune=saved.tunes[saved.variant]
    tune.stripe=!tune.stripe
    refresh()
  }
  get('resetCar').onclick=()=>{saved.tunes[saved.variant]=stock(saved.variant);refresh()}
  let drag
  get('garage').addEventListener('pointerdown',e=>{
    drag=e.target.closest('button,#workshop')?null:e.clientX
  })
  get('garage').addEventListener('pointerup',e=>{
    if(drag!=null&&Math.abs(e.clientX-drag)>48)change(Math.sign(drag-e.clientX))
    drag=null
  })
  return {change,refresh}
}
