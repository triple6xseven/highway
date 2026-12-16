// A public gateway is only a rendezvous hint. Different networks can share
// one, and two devices on a single hotspot may have different exit addresses.
const unavailable = 'Nearby unavailable. Try a short code or Hotspot QR.'

function publicV4(address) {
  const octets = address.split('.')
  if (octets.length !== 4 || octets.some(n => !/^(?:0|[1-9]\d{0,2})$/.test(n) || +n > 255)) return
  const [a,b,c] = octets.map(Number)
  // Local, shared, documentation, benchmark, multicast and reserved ranges.
  if (!a || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b < 128) || (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b < 32) ||
    (a === 192 && (b === 168 || (b === 0 && (c === 0 || c === 2)) || (b === 88 && c === 99))) ||
    (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
    (a === 203 && b === 0 && c === 113)) return
  return '4/' + address
}

function publicNetwork(address) {
  if (typeof address !== 'string' || address.length > 45) return
  if (!address.includes(':')) return publicV4(address)
  if (!/^[\da-f:.]+$/i.test(address)) return
  // URL parses the literal locally, rejecting malformed IPv6 and normalising
  // embedded IPv4 and zero runs. No name lookup or HTTP request is made.
  let host
  try { host = new URL('http://[' + address + ']/').hostname.slice(1,-1) } catch { return }
  const [left,right] = host.split('::')
  const head = left ? left.split(':') : []
  const tail = right ? right.split(':') : []
  const words = [...head, ...Array(8-head.length-tail.length).fill('0'), ...tail].map(n => parseInt(n,16))
  if (words.slice(0,5).every(n => !n) && words[5] === 0xffff) {
    const [x,y] = words.slice(6)
    return publicV4([x >> 8, x & 255, y >> 8, y & 255].join('.'))
  }
  const [a,b] = words
  if (a < 0x2000 || a >= 0x4000 || a === 0x2002 ||
    (a === 0x2001 && (b < 0x200 || b === 0xdb8)) ||
    (a === 0x3fff && b < 0x1000)) return
  return '6/' + words.slice(0,4).map(n => n.toString(16)).join(':')
}

// Inspect only the advertised endpoint. Related addresses and relay addresses
// must never be used to group players.
function candidateNetwork(candidate) {
  let {address,type} = candidate
  if (candidate.candidate) {
    const fields = candidate.candidate.trim().split(/\s+/)
    const [foundation,component,transport,priority,host,port,typ,kind] = fields
    if (!/^(a=)?candidate:.+/.test(foundation) || component !== '1' ||
      !/^(udp|tcp)$/i.test(transport) || !/^\d{1,10}$/.test(priority) || +priority > 4294967295 ||
      !/^\d{1,5}$/.test(port) || !+port || +port > 65535 || typ !== 'typ') return
    address = host
    type = kind
  }
  if (type !== 'srflx' && type !== 'host') return
  const network = publicNetwork(address)
  if (!network) return
  return {network, rank:(network[0] === '4' ? 2 : 0) + Number(type === 'srflx')}
}

async function gather(signal) {
  const pc = new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun.cloudflare.com:3478'}]})
  let timer, abort
  try {
    return await new Promise((resolve,reject) => {
      let best
      function consider(candidate) {
        const found = candidateNetwork(candidate)
        if (found && (!best || found.rank > best.rank ||
          (found.rank === best.rank && found.network < best.network))) best = found
      }
      function finish() {
        for (const line of pc.localDescription?.sdp?.split(/\r?\n/) ?? []) {
          if (line.startsWith('a=candidate:')) consider({candidate:line})
        }
        resolve(best?.network)
      }
      abort = () => reject()
      signal?.addEventListener('abort', abort, {once:true})
      timer = setTimeout(finish, 3200)
      pc.onicecandidate = event => {
        if (event.candidate) consider(event.candidate)
        else finish()
      }
      pc.onicegatheringstatechange = () => {
        if (pc.iceGatheringState === 'complete') finish()
      }
      pc.createDataChannel('highway-nearby')
      pc.createOffer().then(offer => {
        if (!signal?.aborted && pc.signalingState !== 'closed') return pc.setLocalDescription(offer)
      }).catch(reject)
    })
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', abort)
    pc.onicecandidate = pc.onicegatheringstatechange = null
    pc.close()
  }
}

export async function networkKey(signal) {
  try {
    if (signal?.aborted || globalThis.navigator?.onLine === false || !globalThis.crypto?.subtle) throw new Error()
    const network = await gather(signal)
    if (!network || signal?.aborted) throw new Error()
    const data = new TextEncoder().encode('highway:nearby:v1|' + network)
    const hash = await crypto.subtle.digest('SHA-256', data)
    if (!signal?.aborted) return Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2,'0')).join('')
  } catch {
    // Platform errors can contain network information. Do not expose them.
  }
  if (signal?.aborted) throw new DOMException('Nearby search cancelled.', 'AbortError')
  throw new Error(unavailable)
}
