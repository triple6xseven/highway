import {drawMedia} from '../capture.js'

function recordingType(sound=false){
  try{
    if(!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream)return ''
    const types=sound?['video/webm;codecs=vp8,opus','video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/mp4','video/webm']:
      ['video/webm;codecs=vp8','video/webm;codecs=vp9','video/mp4;codecs=avc1.42E01E','video/mp4','video/webm']
    return types.find(type=>MediaRecorder.isTypeSupported(type))||''
  }catch{return ''}
}

// First-use WebM encoder startup can lose more than a second of frames even
// while the browser is drawing at 60 Hz. Keep playback paused until the
// encoder has accepted a still. Discard its bytes and start a fresh timeline.
let primed=false
function prepare(s,mimeType,ready){
  if(primed||!mimeType.includes('webm'))return ready()
  const probe=new MediaRecorder(s.stream,{mimeType,videoBitsPerSecond:4500000})
  s.probe=probe
  const stop=()=>{if(probe.state==='recording')probe.stop()}
  const done=()=>{
    if(!s.probe)return
    clearTimeout(s.timer)
    clearInterval(s.redraw)
    s.probe=null
    if(!s.discard)ready()
  }
  probe.ondataavailable=()=>{primed=true;stop()}
  probe.onerror=done
  probe.onstop=done
  probe.start(100)
  s.redraw=setInterval(()=>s.context.fillRect(0,0,1,1),50)
  s.timer=setTimeout(()=>{stop();done()},3000)
}

// Encoding exists only on an explicit export. Neither the live loop nor
// still photography ever leaves a video encoder running.
export function clipRecorder(canvas,dash,deliver,failed,radio){
  const mimeType=recordingType()
  let session=null
  function release(s){
    clearTimeout(s.timer)
    clearInterval(s.redraw)
    if(s.probe?.state==='recording')s.probe.stop()
    s.probe=null
    s.sound?.close()
    s.sound=null
    for(const track of s.stream.getTracks())track.stop()
    s.canvas.width=s.canvas.height=1
    if(session===s)session=null
  }
  function stop(discard=false){
    if(!session)return
    const s=session
    s.discard=discard||s.discard||!s.encoder
    if(s.encoder?.state==='recording')s.encoder.stop()
    if(s.discard)release(s)
  }
  function frame(){
    if(session?.encoder?.state!=='recording')return
    const s=session
    drawMedia(s.context,canvas,dash,s.stamp)
    if(performance.now()-s.start>30000)stop()
  }
  function fail(s){
    if(s.discard||s!==session)return
    stop(true)
    failed()
  }
  function encode(s,ready){
    if(s.discard||s!==session)return
    try{
      const mixed=recordingType(true)
      if(mixed)s.sound=radio.clipAudio()
      if(s.sound?.track)s.stream.addTrack(s.sound.track)
      const type=s.sound?.track?mixed:mimeType
      const recorder=s.encoder=new MediaRecorder(s.stream,{mimeType:type,videoBitsPerSecond:4500000})
      const chunks=[]
      recorder.ondataavailable=event=>{
        if(!s.discard&&event.data?.size)chunks.push(event.data)
      }
      recorder.onerror=()=>fail(s)
      recorder.onstop=()=>{
        if(s.discard)return
        release(s)
        const video=new Blob(chunks,{type:recorder.mimeType||type})
        if(video.size<256){failed();return}
        deliver(video,video.type.includes('mp4')?'mp4':'webm')
      }
      s.start=performance.now()
      recorder.start(600)
      ready()
    }catch{fail(s)}
  }
  function begin(stamp,ready){
    if(session||!mimeType)return
    const copy=document.createElement('canvas')
    const ratio=Math.min(1,1280/Math.max(canvas.width,canvas.height))
    copy.width=2*Math.ceil(canvas.width*ratio*.5)
    copy.height=2*Math.ceil(canvas.height*ratio*.5)
    try{
      const context=copy.getContext('2d',{alpha:false})
      const stream=copy.captureStream(30)
      const s=session={canvas:copy,context,stream,stamp,discard:false,encoder:null}
      drawMedia(context,canvas,dash,stamp)
      prepare(s,mimeType,()=>encode(s,ready))
    }catch{
      stop(true)
      failed()
    }
  }
  return {ready:!!mimeType,begin,stop,frame,get recording(){return !!session}}
}
