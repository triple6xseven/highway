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
