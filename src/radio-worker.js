// One stateful decoder per station. Pulling one block at a time bounds both
// the number of messages in transit and the amount of scheduled Web Audio.
const frames = 16384
let mp3, compressed, interleaved, reader, chunk
let start = 0, end = 0, cursor = 0
let outputRate, sourceRate = 0, phase = 0, remaining = 0
// An archive is a sequence of finite files, not a live MP3 broadcast. The
// active reader and the decoder still belong to this single worker.
let playlist, track = -1, moduleForPlaylist, eof = false, decoded = false, cue = false
const left = new Float32Array(1155)
const right = new Float32Array(1155)

// The equal-rate middle sample starts at index 1 (two carried samples).
// Full MPEG frames dominate a pull. Reuse these views of the private
// decoder scratch; partial output-block seams still need an exact slice.
const fullFrames=[]

function bindDecoder(instance) {
  mp3 = instance.exports
  compressed = new Uint8Array(mp3.memory.buffer, mp3.input(), 32768)
  interleaved = new Float32Array(mp3.memory.buffer, mp3.output(), 2304)
}

async function nextTrack() {
  // At EOF the old read is complete (including the decoder's tail).
  // Never retain another reader or synthesis reservoir from the old song.
  reader?.releaseLock()
  reader = chunk = mp3 = compressed = interleaved = null
  start = end = cursor = sourceRate = phase = remaining = 0
  left.fill(0); right.fill(0)
  eof = decoded = false
  track = (track+1)%playlist.length
  const stream = await fetch(playlist[track], {cache:'no-store'})
  if (!stream.ok || !stream.body) throw Error('Track unavailable')
  reader = stream.body.getReader()
  // The bytecode is compiled once. A fresh instance resets MP3 reservoir
  // and synthesis state just as opening a wholly independent file should.
  bindDecoder(await WebAssembly.instantiate(moduleForPlaylist))
  cue = true
}

async function connect({url, urls, decoder, rate}) {
  if (urls) {
    playlist = urls
    outputRate = rate
    const response = await fetch(decoder)
    moduleForPlaylist = await WebAssembly.compile(await response.arrayBuffer())
    return nextTrack()
  }
  const [stream, module] = await Promise.all([
    fetch(url, {cache:'no-store'}),
    fetch(decoder).then(response => response.arrayBuffer()).then(bytes => WebAssembly.instantiate(bytes))
  ])
  if (!stream.ok || !stream.body) throw Error('Station unavailable')
  reader = stream.body.getReader()
  bindDecoder(module.instance)
  outputRate = rate
}

async function refill() {
  compressed.copyWithin(0, start, end)
  end -= start
  start = 0
  // Leave enough lookahead to confirm the next header after a partial frame.
  while (end < 4096) {
    if (!chunk || cursor === chunk.length) {
      const result = await reader.read()
      if (result.done) {
        if (!playlist) throw Error('Stream ended')
        eof = true
        // At a known file end ID3v1 metadata is not MPEG lookahead. Feeding
        // it to the header synchronizer can discard the last valid frame.
        if (end>=128&&compressed[end-128]===84&&compressed[end-127]===65&&compressed[end-126]===71) end-=128
        break
      }
      chunk = result.value
      cursor = 0
    }
    const size = Math.min(chunk.length - cursor, compressed.length - end)
    compressed.set(chunk.subarray(cursor, cursor + size), end)
    cursor += size
    end += size
  }
}

function nextFrame() {
  while (!remaining) {
    if (end - start < 4096&&!eof) return refill().then(nextFrame)
    if (eof&&end===start) return advanceTrack()
    const consumed = mp3.decode(start, end - start)
    if (!consumed) {
      if(eof) return advanceTrack()
      throw Error('Invalid MP3')
    }
    start += consumed
    remaining = mp3.samples()
    if(remaining&&playlist)decoded=true
  }
  sourceRate = mp3.rate()
  const stride = mp3.channels()
  for (let i=0, j=0; i<remaining; i++, j+=stride) {
    left[i+3] = interleaved[j]
    right[i+3] = interleaved[j+stride-1]
  }
}

function advanceTrack() {
  // A genuinely empty/broken file must not spin the playlist or pass a
  // watchdog as successful playback. A short decoded tail is still valid.
  if (!decoded) throw Error('Empty MP3 track')
  return nextTrack().then(nextFrame)
}

// Carry three input samples and an integer fractional position across MP3
// frames. A 44.1 kHz station can then drive a 48 kHz context without a
// separate resampler starting over at each AudioBufferSourceNode boundary.
function cubic(data, i, t) {
  const a=data[i], b=data[i+1], c=data[i+2], d=data[i+3]
  return b + .5*t*((c-a)+t*((2*a-5*b+4*c-d)+t*(3*(b-c)+d-a)))
}

async function readBlock(l = new Float32Array(frames), r = new Float32Array(frames)) {
  let written = 0
  const changes = playlist ? [] : null
  while (written < frames) {
    if (!remaining) {
      // Most decoder frames already have compressed data in memory. Keep
      // consuming those in this pull rather than yielding per MP3 frame.
      const reading=nextFrame()
      if(reading)await reading
      if(cue){
        changes.push({index:track,offset:written})
        cue=false
      }
    }
    const limit = remaining * outputRate
    // If the station and mixer rates match, the cubic at integral phase
    // is simply its middle sample (including the carried history). Avoid
    // per-sample divisions and interpolation on this common playback path.
    // A previous differently-rated frame may leave fractional phase; that
    // case must still use the resampler until the stream is aligned again.
    if(sourceRate===outputRate&&phase%outputRate===0&&phase<limit){
      const index=phase/outputRate+1
      const count=Math.min(remaining-index+1,frames-written)
      if(index===1&&(count===576||count===1152)){
        const key=count===1152?1:0
        const pair=fullFrames[key]??=[left.subarray(1,count+1),right.subarray(1,count+1)]
        l.set(pair[0],written)
        r.set(pair[1],written)
      }else{
        l.set(left.subarray(index,index+count),written)
        r.set(right.subarray(index,index+count),written)
      }
      written+=count
      phase+=count*sourceRate
    }else while (phase < limit && written < frames) {
      const index = Math.floor(phase / outputRate)
      const t = (phase - index * outputRate) / outputRate
      l[written] = cubic(left, index, t)
      r[written] = cubic(right, index, t)
      written++
      phase += sourceRate
    }
    if (phase >= limit) {
      phase -= limit
      left.copyWithin(0, remaining, remaining+3)
      right.copyWithin(0, remaining, remaining+3)
      remaining = 0
    }
  }
  self.postMessage(changes ? {l,r,changes} : {l,r}, [l.buffer,r.buffer])
}

self.onmessage = async ({data}) => {
  try {
    if (data?.url || data?.urls) await connect(data)
    await readBlock(data?.l,data?.r)
  } catch {
    self.postMessage(null)
  }
}
