// iOS needs the station inside the Web Audio mixer for continuous volume
// control. Keep the network reader and MP3 synthesis off the render thread.
export function playMp3(url, context, destination, signal, onPlaying, stats) {
  return new Promise((resolve,reject) => {
    if (signal.aborted) return resolve()
    const worker = new Worker(new URL('./radio-worker.js', import.meta.url), {type:'module'})
    const playing = new Set()
    const rate = context.sampleRate
    let deadline = 0, timer, closed = false, spare = null
    const priming = []
    let playedBuffer = null
    function stop() {
      if (closed) return
      closed = true
      clearTimeout(timer)
      worker.onmessage=worker.onerror=worker.onmessageerror=null
      worker.terminate()
      signal.removeEventListener('abort', abort)
      context.removeEventListener('statechange',resume)
      for (const node of playing) {
        node.onended = null
        // start() can fail when iOS changes the audio context state.
        // A node that never started may also reject stop(); still release
        // every node and settle the decoder's request.
        try{node.stop()}catch{}
        try{node.disconnect()}catch{}
      }
      playing.clear()
      priming.length = 0
      playedBuffer = spare = null
      stats.until = 0
    }
    function abort() { stop(); resolve() }
    function fail() { stop(); reject(Error('Radio stream interrupted')) }
    signal.addEventListener('abort', abort, {once:true})
    worker.onerror=worker.onmessageerror=fail
    function request(message=null){
      if(closed)return
      try{
        if(spare){
          // copyToChannel owns the scheduled samples; return just the two
          // staging buffers on the existing pull, with no extra message.
          worker.postMessage(spare,[spare.l.buffer,spare.r.buffer])
          spare=null
        }else worker.postMessage(message)
      }catch{fail()}
    }
    function schedule(buffer) {
      const node = context.createBufferSource()
      node.buffer = buffer
      node.connect(destination)
      node.onended = () => {
        if (!playing.delete(node)) return
        node.onended = null
        node.disconnect()
        // Only a delivered ended event gives the decoder ownership back.
        // Keep one spare, not a growing pool after a stall or a station change.
        if (!closed) playedBuffer = buffer
      }
      playing.add(node)
      node.start(deadline / rate)
      deadline += buffer.length
    }
    function resume(){
      if(context.state!=='running')return
      context.removeEventListener('statechange',resume)
      pull()
    }
    function pull() {
      if (closed) return
      if (context.state!=='running') {
        context.addEventListener('statechange',resume)
        return
      }
      const wait = (stats.until-context.currentTime-2.6)*1000
      if (wait>0) timer = setTimeout(pull,Math.max(25,wait))
      else request()
    }
    worker.onmessage = ({data}) => {
      if (closed) return
      if (!data) return fail()
      try {
        const {l,r} = data
        const buffer = playedBuffer?.length===l.length ? playedBuffer : context.createBuffer(2,l.length,rate)
        playedBuffer = null
        buffer.copyToChannel(l,0)
        buffer.copyToChannel(r,1)
        spare=data
        if (deadline && deadline/rate <= context.currentTime) {
          stats.underruns++
          deadline = 0
        }
        if (!deadline) {
          priming.push(buffer)
          if (priming.length*l.length < rate*(stats.underruns ? 1.5 : .96)) {
            request()
            return
          }
          // Ease into a station that may start midway through a waveform.
          const fade = Math.ceil(rate*.008)
          for (let ch=0;ch<2;ch++) {
            const samples = priming[0].getChannelData(ch)
            for (let i=0;i<fade;i++) samples[i] *= i/fade
          }
          deadline = Math.ceil((context.currentTime+.06)*rate)
          for (const block of priming) schedule(block)
          priming.length = 0
        } else schedule(buffer)
        stats.until = deadline/rate
        onPlaying()
        pull()
      } catch { fail() }
    }
    request({url,rate,decoder:new URL('./radio.wasm', document.baseURI).href})
  })
}
