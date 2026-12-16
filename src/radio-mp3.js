// Decode short batches of complete MP3 frames. On iOS this keeps live audio
// inside Web Audio, where the mixer controls the samples sent to the speakers.
const highRates=[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320]
const lowRates=[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160]
const sampleRates=[44100,48000,32000]
function header(bytes,i){
  if(bytes[i]!==255||(bytes[i+1]&0xe6)!==0xe2)return null
  const version=(bytes[i+1]>>3)&3
  if(version===1)return null
  const high=version===3
  const rate=sampleRates[(bytes[i+2]>>2)&3]/(high?1:version===2?2:4)
  const bitrate=(high?highRates:lowRates)[bytes[i+2]>>4]
  if(!rate||!bitrate)return null
  return {
    size:Math.floor((high?144000:72000)*bitrate/rate)+((bytes[i+2]>>1)&1),
    seconds:(high?1152:576)/rate
  }
}

export async function playMp3(url,context,destination,signal,onPlaying){
  const response=await fetch(url,{signal,cache:'no-store'})
  if(!response.ok||!response.body)throw new Error('Station unavailable')
  const reader=response.body.getReader()
  const playing=new Set()
  const stop=()=>{for(const node of playing)node.stop();playing.clear()}
  signal.addEventListener('abort',stop,{once:true})
  let rest=new Uint8Array(),frames=[],warmup=[],seconds=0,skip=0,next=0
  try{
    while(!signal.aborted){
      const {value,done}=await reader.read()
      if(done)break
      const bytes=new Uint8Array(rest.length+value.length)
      bytes.set(rest)
      bytes.set(value,rest.length)
      let i=0
      while(i+4<=bytes.length&&!signal.aborted){
        const frame=header(bytes,i)
        if(!frame){i++;continue}
        if(i+frame.size>bytes.length)break
        frames.push({...frame,bytes:bytes.subarray(i,i+frame.size)})
        i+=frame.size
        seconds+=frame.seconds
        // Keep a full decode interval in reserve even on a paced stream.
        if(seconds<.55)continue
        // A server can send several seconds in its initial burst.
        while(next-context.currentTime>2.65&&!signal.aborted){
          await new Promise(resolve=>setTimeout(resolve,150))
        }
        if(signal.aborted)return
        // Retain a few earlier frames for the Layer III bit reservoir.
        const batch=[...warmup,...frames]
        const encoded=new Uint8Array(batch.reduce((sum,item)=>sum+item.size,0))
        let offset=0
        for(const item of batch){encoded.set(item.bytes,offset);offset+=item.size}
        const decoded=await context.decodeAudioData(encoded.buffer)
        if(signal.aborted)return
        const node=context.createBufferSource()
        node.buffer=decoded
        node.connect(destination)
        const duration=decoded.duration-skip
        if(duration<=0)throw new Error('Invalid MP3 batch')
        // Re-prime after starvation instead of repeating short gaps.
        if(next<=context.currentTime)next=context.currentTime+(next?1.25:.84)
        node.start(next,skip)
        next+=duration
        playing.add(node)
        node.onended=()=>{playing.delete(node);node.disconnect()}
        onPlaying()
        warmup=batch.slice(-6)
        skip=warmup.reduce((sum,item)=>sum+item.seconds,0)
        frames=[]
        seconds=0
      }
      rest=bytes.slice(i)
    }
    if(!signal.aborted)throw new Error('Live stream ended')
  }finally{
    stop()
    signal.removeEventListener('abort',stop)
    reader.cancel().catch(()=>{})
  }
}
