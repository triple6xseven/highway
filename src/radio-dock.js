import {meterDock} from './fps-meter.js'

const visible=box=>box?.width>0&&box.height>0

// A fresh full station readout belongs near the controls, not on the car.
// Work in measured viewport coordinates so notches and custom-sized
// controls are respected. User-saved radio positions don't use this helper.
export function stationTopDock(box,safe,occupied,{height,right=true,host,toolbar,belowTools=false}){
  const gap=8,pad=5.5,w=box.width,h=box.height
  const side=(safe.left+safe.right)/2
  const x=right?safe.right-w:safe.left
  const y=Math.max(safe.top,visible(toolbar)?toolbar.bottom+gap:safe.top)
  const band={left:safe.left,right:safe.right,top:safe.top,
    bottom:Math.min(safe.bottom,safe.top+height*.25+h)}
  const center=([left,top])=>[left+w/2,top+h/2]
  const fits=(left,top)=>left>=band.left&&left+w<=band.right&&top>=band.top&&top+h<=band.bottom&&
    !occupied.some(b=>left<b.right+pad&&left+w>b.left-pad&&top<b.bottom+pad&&top+h>b.top-pad)
  if(belowTools&&fits(x,y))return center([x,y])
  if(right&&visible(host)&&host.left+host.width/2>side){
    const beside=[host.left-gap-w,host.top+(host.height-h)/2]
    if(fits(...beside))return center(beside)
    const below=[x,host.bottom+gap]
    if(fits(...below))return center(below)
  }
  if(fits(x,y))return center([x,y])
  const wanted={left:x,top:y,width:w,height:h}
  const dock=right?{...band,left:side-w/2}:{...band,right:side+w/2}
  const fitFrom=clearance=>meterDock(wanted,dock,occupied,false,clearance)??
    meterDock(wanted,band,occupied,false,clearance)
  const roomy=fitFrom(pad)
  // A phone can have a 50px opening between Host and the read-only drift
  // gauge. A 43px pill fits there without overlap, but not with 5px each
  // side. Keep the roomy dock unless tighter spacing moves it meaningfully
  // higher. Half a pixel protects against CSS subpixel rounding.
  const tight=fitFrom(1.5)
  const fit=roomy&&(!tight||roomy[1]<=tight[1]+gap)?roomy:tight
  return fit?center(fit):null
}
