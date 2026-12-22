// One stateful decoder per station. Pulling one block at a time bounds both
// the number of messages in transit and the amount of scheduled Web Audio.
const frames = 16384
let mp3, compressed, interleaved, reader, chunk
let start = 0, end = 0, cursor = 0
let outputRate, sourceRate = 0, phase = 0, remaining = 0
const left = new Float32Array(1155)
const right = new Float32Array(1155)

// The equal-rate middle sample starts at index 1 (two carried samples).
// Full MPEG frames dominate a pull. Reuse these views of the private
// decoder scratch; partial output-block seams still need an exact slice.
const fullFrames=[]

async function connect({url, decoder, rate}) {
  const [stream, module] = await Promise.all([
    fetch(url, {cache:'no-store'}),
    fetch(decoder).then(response => response.arrayBuffer()).then(bytes => WebAssembly.instantiate(bytes))
  ])
  if (!stream.ok || !stream.body) throw Error('Station unavailable')
  reader = stream.body.getReader()
  mp3 = module.instance.exports
  compressed = new Uint8Array(mp3.memory.buffer, mp3.input(), 32768)
  interleaved = new Float32Array(mp3.memory.buffer, mp3.output(), 2304)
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
      if (result.done) throw Error('Stream ended')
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
    if (end - start < 4096) return refill().then(nextFrame)
    const consumed = mp3.decode(start, end - start)
    if (!consumed) throw Error('Invalid MP3')
    start += consumed
    remaining = mp3.samples()
  }
  sourceRate = mp3.rate()
  const stride = mp3.channels()
  for (let i=0, j=0; i<remaining; i++, j+=stride) {
    left[i+3] = interleaved[j]
    right[i+3] = interleaved[j+stride-1]
  }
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
  while (written < frames) {
    if (!remaining) {
      // Most decoder frames already have compressed data in memory. Keep
      // consuming those in this pull rather than yielding per MP3 frame.
      const reading=nextFrame()
      if(reading)await reading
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
  self.postMessage({l,r}, [l.buffer,r.buffer])
}

self.onmessage = async ({data}) => {
  try {
    if (data?.url) await connect(data)
    await readBlock(data?.l,data?.r)
  } catch {
    self.postMessage(null)
  }
}
