import QRCode from 'qrcode'
import jsQR from 'jsqr'

const highway = value => typeof value === 'string' && value.length <= 1400 && /^HW1[AO]\.[!-~]+$/.test(value)
const sessions = new WeakMap()

export async function paintQR(canvas, code) {
  if (!highway(code)) throw new Error('Invalid Highway connection code.')
  // Use one segment for compressed signalling data. Splitting a long invite
  // into many little numeric segments increases the encoder's memory cost.
  const segments = [{ data: code, mode: 'byte' }]
  let matrix
  try {
    matrix = QRCode.create(segments, { errorCorrectionLevel: 'M' }).modules
  } catch {
    throw new Error('This connection code is too long for QR. Copy the text instead.')
  }
  // Square integer modules, including the four-module quiet zone. Keep CSS
  // sizing under the menu's control even when code lengths change.
  const scale = Math.max(3, Math.round(512 / (matrix.size + 8)))
  const size = scale * (matrix.size + 8)
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Cannot draw this QR code. Copy the text instead.')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, size, size)
  ctx.fillStyle = '#000'
  for (let y = 0; y < matrix.size; y++) {
    for (let x = 0; x < matrix.size; x++) {
      if (matrix.get(y, x)) ctx.fillRect((4 + x) * scale, (4 + y) * scale, scale, scale)
    }
  }
}

function reader() {
  let detector, canvas, ctx
  try {
    if (globalThis.BarcodeDetector) detector = new BarcodeDetector({ formats: ['qr_code'] })
  } catch { /* The browser may expose the API without QR support. */ }

  async function native(source) {
    if (!detector) return
    try {
      const codes = await detector.detect(source)
      return codes.find(item => highway(item.rawValue))?.rawValue
    } catch { detector = null }
  }

  function pixels(source, w, h, limit, square = false) {
    const sw = square ? Math.min(w, h) : w
    const sh = square ? sw : h
    const scale = Math.min(1, limit / Math.max(sw, sh))
    const width = Math.max(1, Math.round(sw * scale))
    const height = Math.max(1, Math.round(sh * scale))
    if (!canvas) {
      canvas = document.createElement('canvas')
      ctx = canvas.getContext('2d', { willReadFrequently: true, alpha: false })
      if (!ctx) throw new Error('Cannot read image data.')
    }
    if (canvas.width !== width) canvas.width = width
    if (canvas.height !== height) canvas.height = height
    ctx.drawImage(source, (w - sw) / 2, (h - sh) / 2, sw, sh, 0, 0, width, height)
    const frame = ctx.getImageData(0, 0, width, height)
    const code = jsQR(frame.data, width, height, { inversionAttempts: 'dontInvert' })?.data
    return highway(code) ? code : undefined
  }

  function release() {
    if (canvas) canvas.width = canvas.height = 1
    detector = canvas = ctx = null
  }
  return { native, pixels, release, hasNative: () => !!detector }
}

export function scanQR(video, accept, fail) {
  sessions.get(video)?.()
  const decode = reader()
  let stopped = false, stream, timer, expiry, attempt = 0

  function cleanup() {
    if (stopped) return
    stopped = true
    sessions.delete(video)
    clearTimeout(timer)
    clearTimeout(expiry)
    document.removeEventListener('visibilitychange', hidden)
    window.removeEventListener('pagehide', hidden)
    if (stream) {
      for (const track of stream.getTracks()) {
        track.removeEventListener('ended', ended)
        track.stop()
      }
      if (video.srcObject === stream) {
        video.pause()
        video.srcObject = null
      }
      stream = null
    }
    decode.release()
  }
  function finish(callback, result) {
    if (stopped) return
    cleanup()
    callback(result)
  }
  function ended() {
    finish(fail, 'Camera stopped. Scan again or choose a screenshot.')
  }
  function hidden(event) {
    if (event.type === 'pagehide' || document.hidden) ended()
  }

  // Serial, throttled decoding avoids queued native frames and keeps at most
  // one small readback canvas alive. Nothing leaves the device.
  async function readFrame() {
    if (stopped) return
    let code
    try {
      if (video.readyState >= 2 && video.videoWidth && video.videoHeight) {
        code = await decode.native(video)
        if (stopped) return
        if (!code && (!decode.hasNative() || attempt++ % 3 === 0)) {
          code = decode.pixels(video, video.videoWidth, video.videoHeight, 720, true)
        }
      }
    } catch {
      return finish(fail, 'Cannot read camera frames. Choose a QR screenshot instead.')
    }
    if (code) return finish(accept, code)
    timer = setTimeout(readFrame, 165)
  }

  async function start() {
    if (!navigator.mediaDevices?.getUserMedia) {
      finish(fail, 'Camera unavailable. Open Highway over HTTPS or choose a screenshot.')
      return
    }
    try {
      const camera = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } }
      })
      // Permission may arrive after leaving the menu or starting another scan.
      if (stopped) {
        for (const track of camera.getTracks()) track.stop()
        return
      }
      stream = camera
      for (const track of stream.getTracks()) track.addEventListener('ended', ended)
      video.playsInline = true
      video.muted = true
      video.srcObject = stream
      await video.play()
    } catch (error) {
      const denied = error.name === 'NotAllowedError' || error.name === 'SecurityError'
      return finish(fail, denied
        ? 'Camera access denied. Allow camera access or choose a screenshot.'
        : 'Cannot open the camera. Choose a QR screenshot instead.')
    }
    if (!stopped) readFrame()
  }

  sessions.set(video, cleanup)
  document.addEventListener('visibilitychange', hidden)
  window.addEventListener('pagehide', hidden)
  expiry = setTimeout(() => finish(fail, 'Scan timed out. Try again or choose a screenshot.'), 90000)
  // Even an unavailable camera must return a cleanup function before callbacks run.
  Promise.resolve().then(() => { if (!stopped) return start() })
  return cleanup
}

export async function readQRFile(file) {
  if (!file?.size || (file.type && !/^image\/(png|jpe?g|webp|heic|heif|avif|gif)$/i.test(file.type))) {
    throw new Error('Choose a QR screenshot or photo.')
  }
  if (file.size > 20 * 1024 * 1024) throw new Error('Choose an image smaller than 20 MB.')
  const source = new Image()
  const url = URL.createObjectURL(file)
  const decode = reader()
  try {
    source.src = url
    await source.decode()
    const w = source.naturalWidth, h = source.naturalHeight
    if (!w || !h) throw new Error()
    // Try the entire screenshot first, then a higher-density central crop on
    // tall phones. Neither fallback allocates a full-size iPhone framebuffer.
    const limit = Math.min(1800, Math.sqrt(1400000 / (w * h)) * Math.max(w, h))
    const code = await decode.native(source) || decode.pixels(source, w, h, limit) ||
      (w !== h && decode.pixels(source, w, h, 1080, true))
    if (code) return code
  } catch {
    throw new Error('Cannot read this image. Try a PNG screenshot of the QR code.')
  } finally {
    decode.release()
    source.removeAttribute('src')
    URL.revokeObjectURL(url)
  }
  throw new Error('No Highway QR found. Choose a clear screenshot of the game code.')
}
