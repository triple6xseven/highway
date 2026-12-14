// A shared compositor keeps video framing, live gauges and photographs aligned.
export function drawMedia(ctx,canvas,dash,stamp=false){
  const width=ctx.canvas.width,height=ctx.canvas.height
  const factor=Math.max(width/canvas.width,height/canvas.height)
  const w=canvas.width*factor,h=canvas.height*factor
  const x=(width-w)*.5,y=(height-h)*.5
  ctx.drawImage(canvas,x,y,w,h)
  if(dash&&!dash.hidden)ctx.drawImage(dash,x,y,w,h)
  if(!stamp)return
  ctx.save()
  const size=Math.round(Math.min(width,height)*.044)
  ctx.font='italic 900 '+size+'px Arial, sans-serif'
  ctx.textAlign='right'
  ctx.fillStyle='rgba(255,255,255,.82)'
  ctx.shadowColor='#210937'
  ctx.shadowBlur=6
  ctx.fillText('HIGHWAY',width*.96,height*.94)
  ctx.restore()
}

// Capture the frame in the same task as the WebGL draw. The live renderer
// can discard its back buffer normally between draws.
export function snapshot(canvas,dash,ratio=0,stamp=false){
  const w=canvas.width,h=canvas.height
  const width=ratio?Math.min(w,Math.round(h*ratio)):w
  const height=ratio?Math.min(h,Math.round(w/ratio)):h
  const copy=document.createElement('canvas')
  copy.width=width
  copy.height=height
  const ctx=copy.getContext('2d',{alpha:false})
  drawMedia(ctx,canvas,dash,stamp)
  return new Promise((resolve,reject)=>copy.toBlob(blob=>{
    copy.width=copy.height=1
    if(blob)resolve(blob)
    else reject(Error('Could not capture this view.'))
  },'image/jpeg',.955))
}

export function saveMedia(blob,name){
  const url=URL.createObjectURL(blob)
  const link=document.createElement('a')
  link.download=name
  link.href=url
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(()=>URL.revokeObjectURL(url),20000)
}

export async function shareMedia(blob,name){
  const file=new File([blob],name,{type:blob.type})
  if(navigator.share&&navigator.canShare?.({files:[file]})){
    try{
      await navigator.share({files:[file]})
      return
    }catch(error){if(error.name==='AbortError')return}
  }
  saveMedia(blob,name)
}
