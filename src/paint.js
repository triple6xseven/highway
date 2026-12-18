// An optional 24-bit sRGB finish travels once in the room profile. Retain
// a palette index as a compatible approximation for older peers.
export const paints=[['Flare',0xff3527],['Solar',0xffb521],['Lagoon',0x1af9ec],['Plasma',0x8841ff],['Sakura',0xff319e],['Pearl',0xfffaff],['Onyx',0x222033]]
export const validCoat=value=>Number.isInteger(value)&&value>=0&&value<=0xffffff
export const paintOf=driver=>validCoat(driver.coat)?driver.coat:paints[driver.paint]?.[1]??paints[0][1]
export const swatch=color=>'#'+color.toString(16).padStart(6,'0').toUpperCase()
export const paintLabel=driver=>validCoat(driver.coat)?swatch(driver.coat):paints[driver.paint][0]

export function nearestPaint(color){
  let index=0,score=Infinity
  for(let i=0;i<paints.length;i++){
    const c=paints[i][1]
    const d=2*((color>>16)-(c>>16))**2+4*((color>>8&255)-(c>>8&255))**2+((color&255)-(c&255))**2
    if(d<score){index=i;score=d}
  }
  return index
}

// Keep a short custom plate legible on a phone when the actual mesh is
// only a few pixels across. Only write the label on a range/profile change.
export function driverMark(tag,driver,distance){
  const plate=distance<34&&driver?.plate||''
  if((tag.dataset.plate||'')!==plate){
    if(plate)tag.dataset.plate=plate
    else delete tag.dataset.plate
  }
  const coat=driver?paintOf(driver):-1
  if(tag.carColor===coat)return
  tag.carColor=coat
  if(driver)tag.style.setProperty('--coat',swatch(coat))
  else tag.style.removeProperty('--coat')
}

// Keep three convoy tags separate on a hairpin or when following in line.
// Use CSS pixels so viewport rotation, resolution scaling and other drivers
// never require synchronous DOM measurements inside the render loop.
export function positionDriver(slots,i,tag,w,h,ndcX,ndcY){
  const slot=slots[i]
  let x=(1+ndcX)*w*.5,y=(1-ndcY)*h*.5
  const half=Math.min(w*.42,9+tag.textContent.length*4.4+(tag.dataset.plate?.length||0)*4.3)
  x=Math.max(half,Math.min(w-half,x))
  let side=0
  for(let j=0;j<i;j++){
    const other=slots[j]
    const space=other.half+half
    if(!other.tag||Math.abs(other.x-x)>=space||Math.abs(other.y-y)>=23)continue
    // A tall stack would cover the radar on a landscape phone. Fan
    // followers out from the centre, pointing back towards their cars.
    if(w>h&&y<160&&w>=560&&i){
      const offset=other.half+half+4
      const dir=j===0&&i!==1?-1:1
      const trial=other.x+offset*dir
      if(trial+half<w-8&&trial-half>8&&(!side||side===dir)){
        side=dir
        x=trial
        j=-1
        continue
      }
    }
    y=other.y-24
    j=-1
  }
  if(tag.markSide!==side){
    tag.markSide=side
    tag.classList.toggle('leftTag',side<0)
    tag.classList.toggle('rightTag',side>0)
  }
  slot.tag=true
  slot.x=x
  slot.y=y
  slot.half=half
  x=Math.round(x*10)/10
  y=Math.round(y*10)/10
  if(x===tag.markX&&y===tag.markY)return
  tag.markX=x
  tag.markY=y
  tag.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-100%)'
}
