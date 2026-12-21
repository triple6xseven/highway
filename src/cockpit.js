import { createEmerald } from './emerald.js'
import { columnAngle } from './steering-pose.js'

// The dashboard and rotating leather wheel are baked separately on demand.
// All instruments use the same local coordinates, in units of 1/200 wheel radius.
const TAU = Math.PI * 2
const ivory = '#fff2d6'
const scarlet = '#ff4c29'
const dialX = 87, dialY = -73

function gradient(g, colors) {
  for (let i = 0; i < colors.length; i++) g.addColorStop(i / (colors.length - 1), colors[i])
  return g
}

function vertical(c, top, bottom, ...colors) {
  return gradient(c.createLinearGradient(0, top, 0, bottom), colors)
}

function radial(c, x, y, inner, outer, ...colors) {
  return gradient(c.createRadialGradient(x, y, inner, x, y, outer), colors)
}

function shape(c, data, fill, line, width = 1) {
  const p = new Path2D(data)
  if (fill) {
    c.fillStyle = fill
    c.fill(p)
  }
  if (line) {
    c.strokeStyle = line
    c.lineWidth = width
    c.stroke(p)
  }
}

function arc(c, x, y, r, color, width = 0, start = 0, end = TAU) {
  c.beginPath()
  c.arc(x, y, r, start, end)
  if (width) {
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  } else {
    c.fillStyle = color
    c.fill()
  }
}

function box(c, x, y, w, h, color, radius = 0) {
  c.fillStyle = color
  if (radius) {
    c.beginPath()
    c.roundRect(x, y, w, h, radius)
    c.fill()
  } else c.fillRect(x, y, w, h)
}

function text(c, value, x, y, size, color = ivory, weight = 'bold') {
  c.font = weight + ' ' + size + 'px Arial, sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = color
  c.fillText(value, x, y)
}

// Small, repeatable grain. Use source-atop so the windshield remains transparent.
function noiseTile() {
  const tile = document.createElement('canvas')
  tile.width = tile.height = 96
  const pixels = tile.getContext('2d')
  const im = pixels.createImageData(96, 96)
  let seed = 3862
  for (let i = 0; i < im.data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    im.data[i] = im.data[i+1] = im.data[i+2] = seed >>> 24
    im.data[i+3] = 255
  }
  pixels.putImageData(im, 0, 0)
  return tile
}

let noise
function grain(c, strength) {
  noise ??= noiseTile()
  c.save()
  c.resetTransform()
  c.globalCompositeOperation = 'source-atop'
  c.globalAlpha = strength
  c.fillStyle = c.createPattern(noise, 'repeat')
  c.fillRect(0, 0, c.canvas.width, c.canvas.height)
  c.restore()
}

function dialAngle(fraction) {
  return (0.68 * fraction + 0.41) * TAU
}

function dial(c, x, rpm) {
  c.save()
  c.translate(x, dialY)
  const divisions = rpm ? 9 : 8
  arc(c, 0, 0, 54, '#050709')
  arc(c, 0, 0, 52, vertical(c, -52, 52, '#64554a', '#0b1115', '#323a41', '#aca395'))
  arc(c, 0, 0, 50, radial(c, 0, 0, 20, 50, '#161e22', '#121719', '#090d11', '#20272a'))
  arc(c, 0, 0, 46, '#ffffff55', 0.8, dialAngle(0), dialAngle(1))
  if (rpm) {
    const start = dialAngle(7.5 / 9)
    arc(c, 0, 0, 43, '#ff351c55', 9, start, dialAngle(1))
    arc(c, 0, 0, 46, scarlet, 2, start, dialAngle(1))
  }
  c.shadowColor = '#ffb670'
  c.shadowBlur = 2
  // Composite one shadow for each ink rather than an extra blur pass
  // per notch. These are the same four rotated corners as the old ticks.
  const ticks=[new Path2D(),new Path2D()]
  for (let n = 0; n <= divisions * 5; n++) {
    const a = dialAngle(n / (divisions * 5))
    const red = rpm && n >= 38, major = n % 5 === 0
    const cs=Math.cos(a),sn=Math.sin(a),path=ticks[Number(red)]
    const x=major?38:42,y=major?1.2:.2,end=major?45:45.5
    path.moveTo(x*cs+.8*sn,x*sn-.8*cs)
    path.lineTo(end*cs+.8*sn,end*sn-.8*cs)
    path.lineTo(end*cs-y*sn,end*sn+y*cs)
    path.lineTo(x*cs-y*sn,x*sn+y*cs)
    path.closePath()
    if (major) text(c, n / 5 * (rpm ? 1 : 40),cs*29.5,sn*29.5,rpm ? 11 : 9,red?scarlet:ivory)
  }
  c.fillStyle=ivory
  c.fill(ticks[0])
  if(rpm){c.fillStyle=scarlet;c.fill(ticks[1])}
  c.shadowBlur = 0
  text(c, rpm ? '× 1000' : 'KM/H', 0, 18, 7, '#c6b7a3')
  arc(c, 0, 0, 47, vertical(c, -47, -6, '#acdfee24', '#ffffff00'))
  c.restore()
}

function instrumentHood(c) {
  // Sculpted cowl with a small stitched lip over the instruments.
  shape(c, 'M-257 -26 Q-265 -68 -236 -130 C-215 -164 -139 -173 0 -173 S215 -164 236 -130 Q265 -68 257 -26 L235 18 H-235 Z',
    vertical(c, -173, -100, '#80766e', '#343b40', '#11161b', '#080a0b'))
  shape(c, 'M-231 -135 Q-211 -171 0 -171 T231 -135', null, '#ffc89088', 2)
  const bevel = 'M-222 12 L-233 -113 Q-239 -151 -156 -155 Q0 -165 156 -155 Q239 -151 233 -113 L222 12Z'
  shape(c, bevel, '#090b0d', '#171d22', 13)
  c.setLineDash([4, 3])
  shape(c, bevel, null, '#90705ba0', 1.2)
  c.setLineDash([])
  shape(c, 'M-202 -21 L-213 -111 Q-215 -140 -165 -143 Q0 -153 165 -143 Q215 -140 213 -111 L202 -21Z',
    vertical(c, -145, -27, '#040608', '#151e24', '#0c1114'), '#000', 4)
  dial(c, -dialX, true)
  dial(c, dialX, false)
  box(c, -34, -120, 68, 71, '#1e282b', 6)
  box(c, -33, -119, 66, 68, '#070c0d', 5)
  box(c, -30, -78, 60, 1, '#28343a')
  text(c, 'KM/H', -12, -65, 10, '#d6d1bc')
  box(c, 6, -75, 24, 21, '#402017', 3)
  for (const side of [-1, 1]) {
    const x = side * 177
    for (let j = 0; j < 2; j++) {
      const y = -100 + 47 * j
      arc(c, x, y, 22, '#030508')
      arc(c, x, y, 20, '#192126')
      arc(c, x, y, 16, ivory, 1.6, 3.4, 5.9)
      arc(c, x, y, 16, scarlet, 3, 5.5, 5.9)
      text(c, ['GAS', 'BRAKE', 'SLIP', 'N₂O'][j + (side + 1)], x, y + 9, 6)
    }
  }
}

function vents(c, x, count) {
  c.save()
  c.translate(x, -61)
  const width = count * 110 + 10
  box(c, -4, -4, width + 8, 78, '#313135', 11)
  box(c, -3, -5, width + 6, 76, '#060609', 10)
  box(c, 0, 0, width, 69, vertical(c, 0, 69, '#434348', '#15191b', '#090b0d'), 8)
  for (let j = 0; j < count; j++) {
    box(c, 7, 6, 105, 57, '#07090c', 5)
    for (let i = 0; i < 6; i++) {
      const y = 10 + i * 9
      box(c, 10, y, 99, 5, vertical(c, y, y + 5, '#666263', '#303138', '#16191b'))
    }
    box(c, 46, 26, 22, 11, '#030504', 3)
    box(c, 47, 25, 20, 9, vertical(c, 25, 34, '#abaaa8', '#21262a', '#111415'), 2)
    c.translate(110, 0)
  }
  c.restore()
}

function dashboard(c, halfWidth, bottom, columnX, columnY) {
  const left = -halfWidth - 32
  const width = -left * 2
  // The bonnet catches a thin line of sunset beyond the windshield seal.
  shape(c, `M${left} -68 Q0 -207 ${-left} -68 v80 H${left}Z`,
    vertical(c, -138, -80, '#ffbaa1', '#e4553c', '#621710', '#1d1015'))
  for (const side of [-1, 1]) {
    c.save()
    c.translate(side * halfWidth, 0)
    c.scale(side, 1)
    shape(c, 'M20 -293 L-98 -71 L-76 -12 H44 V-293Z',
      gradient(c.createLinearGradient(-59, -172, -3, -145), ['#04080a','#6a605c','#2e353c','#0c1014']))
    c.restore()
  }
  box(c, left, -70, width, bottom + 110, '#0b1014')
  shape(c, `M${left} -48 Q0 -208 ${-left} -48 V-18 H${left}Z`,
    vertical(c, -128, -60, '#080708', '#584e48', '#414144', '#1c2127'), '#171518', 5)
  box(c, left, -73, width, 62, vertical(c, -73, -10, '#554d49', '#22262d', '#11171b'))
  // Two inked planes give the near sill a separate silhouette.
  shape(c,`M${left} -73 L${left*.77} -65 Q${left*.48} -53 ${left*.24} -69 L${left*.17} -64
    Q${left*.56} -44 ${left*.79} -54 L${left} -62Z`,'#92837b63','#15161d',1.8)
  box(c, left, -59, width, 2, '#0b1014')
  c.setLineDash([6, 4])
  shape(c, `M${left} -54 H${-left}`, null, '#b37154aa', 1.7)
  c.setLineDash([])
  box(c, left, -21, width, 5, '#1a1e22')
  box(c, left, -19, width, 2, '#f06038')
  box(c, left, -13, width, bottom + 64, vertical(c, -13, 151, '#191e23', '#090c11', '#03070b'))
  box(c, 251, -70, 265, bottom + 90, vertical(c, -70, 144, '#292d30', '#14171b', '#090c0e'), 8)
  vents(c, -393, 1)
  vents(c, 263, 2)
  for (let i = 0; i < 3; i++) {
    const x = 299 + 83 * i
    arc(c, x, 55, 33, '#08090b')
    arc(c, x, 55, 29, vertical(c, 26, 84, '#988879', '#20262b', '#080a0e'))
    arc(c, x, 55, 24, vertical(c, 29, 79, '#3e4345', '#121619'))
    arc(c, x, 55, 26, scarlet, 4, 3.3 + i, 3.46 + i)
  }
  c.save()
  c.translate(columnX,columnY)
  if(columnX)c.scale(.77,.77)
  arc(c, 0, 36, 90, vertical(c, -53, 56, '#24292c', '#040508'))
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    c.rotate(-0.15)
    box(c, 44, -3, 134, 20, vertical(c, -3, 17, '#3c3e42', '#121519', '#030507'), 5)
    box(c, 177, -9, 72, 32, vertical(c, -9, 23, '#66605b', '#25292d', '#07090d'), 7)
    for (let j = 0; j < 4; j++) box(c, 218 + j * 5, -8, 2, 30, '#101316')
    c.restore()
  }
  c.restore()
  instrumentHood(c)
  grain(c, 0.044)
}

// Input feedback lives on the column. Render only while the driver is
// touching it, above the leather and outside the rotating spokes.
function rimFeedback(c,touch,player){
  const braking=touch.feedback<-.025
  const tank=Math.max(0,Math.min(1,player?.tank??1))
  const boost=touch.boosting&&tank>0
  const colour=braking?'#ff7b96':boost?'#ff8edb':'#75ffef'
  const start=-Math.PI*.73,arc=Math.PI*.46
  const stroke=(r,w,f,color)=>{
    if(!f)return
    c.beginPath()
    c.strokeStyle=color
    c.lineWidth=w
    c.arc(0,0,r,start,start+arc*f)
    c.stroke()
  }
  c.save()
  c.lineCap='round'
  stroke(208,17,1,'#0b0925db')
  stroke(208,6,1,'#756280')
  stroke(208,6,Math.abs(touch.feedback),colour)
  if(!braking){
    stroke(219,4,tank,'#ffb0dd')
  }
  c.fillStyle='#0a0a23ee'
  c.beginPath()
  c.roundRect(-59,-231,118,32,14)
  c.fill()
  c.textAlign='center'
  c.textBaseline='middle'
  c.font='800 21px "Space Grotesk",sans-serif'
  c.fillStyle=colour
  c.fillText(touch.sliding?'E-BRAKE':braking?'BRAKE':touch.boosting?(tank>0?'NITRO':'EMPTY'):touch.feedback>.08?'GAS':'COAST',0,-214)
  c.restore()
}

function wheel(c) {
  // Brushed spokes with inset oval cutouts, recessed horn and six mounting screws.
  for (const angle of [0, Math.PI, Math.PI / 2]) {
    c.save()
    c.rotate(angle)
    const spoke = 'M24 -26 Q120 -16 170 -37 L170 31 Q113 23 38 38 Z'
    shape(c, spoke, vertical(c, -37, 39, '#58616a', '#b6a99b', '#766f6d', '#474c51', '#9c9991'), '#060708', 6)
    shape(c, 'M51 -19 L156 -30 M51 32 L152 25', null, '#ede9d988', 2)
    box(c, 67, -10, 64, 26, '#c2b9a7', 13)
    box(c, 67, -12, 64, 26, '#08090b', 13)
    box(c, 70, -8, 58, 21, vertical(c, -8, 13, '#171b1f', '#090b0f'), 10)
    c.restore()
  }
  arc(c, 0, 0, 180, '#05080b', 44)
  arc(c, 0, 0, 180, radial(c, 0, 0, 159, 200,
    '#10161b', '#292e33', '#13161a', '#161819', '#24272a', '#444649', '#24292d', '#111318'), 41)
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    const grip = 'M160 -118 Q204 -56 200 4 Q199 61 167 110 L135 91 Q153 46 128 35 Q139 8 130 -32 Q148 -49 131 -93Z'
    shape(c, grip, radial(c, 0, 0, 127, 200, '#030508', '#25272c', '#121317', '#2d333b', '#18191b'), '#050609', 2)
    c.save()
    c.clip(new Path2D(grip))
    c.beginPath()
    for (let y = -118; y <= 110; y += 6) {
      for (let x = 132 + y % 12 / 2; x < 198; x += 6) {
        c.moveTo(x+1.4,y)
        c.arc(x,y,1.4,0,TAU)
      }
    }
    c.fillStyle='#030507bf'
    c.fill()
    c.restore()
    shape(c, 'M153 -84 Q165 -16 148 39 M152 50 L149 61', null, '#090b10', 3)
    shape(c, 'M154 -84 Q166 -16 149 39', null, '#767d8580', 1)
    c.restore()
  }
  c.setLineDash([4.5, 3])
  arc(c, 0, 0, 165, '#b14d35', 2)
  c.setLineDash([])
  // Twelve o'clock marker rotates with the input even at very small steering angles.
  const top = -Math.PI / 2
  arc(c, 0, 0, 180, '#08070a', 43, top - 0.084, top + 0.084)
  arc(c, 0, 0, 181, vertical(c, -201, -87, '#ffc58f80', '#cca48622', '#ffaa7700'), 39, -2.76, -0.5)
  arc(c, 0, 0, 180, radial(c, 0, 0, 159, 200, '#731b0c', '#ee3516', '#ff5125', '#ff7539', '#a42a14'), 41, top - 0.069, top + 0.069)
  arc(c, 0, 0, 199, vertical(c, -200, -133, '#ffe2b7', '#ffbc8200'), 2, -2.55, -0.7)
  arc(c, 0, 0, 55, '#050709')
  arc(c, 0, 0, 53, vertical(c, -53, 53, '#b8a797', '#5b5855', '#24272b', '#a09b91'))
  arc(c, 0, 0, 50, vertical(c, -50, 50, '#3a3b3d', '#15181b', '#242728'))
  for (let n = 0; n < 6; n++) {
    const angle = TAU * n / 6
    const x = Math.cos(angle) * 44, y = Math.sin(angle) * 44
    arc(c, x, y, 4.4, '#060809')
    arc(c, x, y, 3.6, vertical(c, y - 3, y + 3, '#d3c8b1', '#62615e', '#838c91'))
    arc(c, x, y, 1.9, '#191b1d')
  }
  arc(c, 0, 0, 37, '#0b0d0e')
  arc(c, 0, 0, 34, vertical(c, -34, 34, '#474a4a', '#171d22', '#0b1014'))
  arc(c, 0, 0, 31, '#ff7042', 1.6)
  for (let i = 0; i < 3; i++) {
    shape(c, 'M-21 11 L-10 -11 L-3 -11 L-14 11 Z', i === 2 ? scarlet : ivory)
    c.translate(10, 0)
  }
  grain(c, 0.064)
}

function needle(c, x, value) {
  c.save()
  c.translate(x, dialY)
  c.rotate(dialAngle(Math.max(0, Math.min(1, value))))
  box(c, -10, -2.5, 54, 5, '#ff421d44')
  box(c, -10, -1.5, 54, 3, '#ff3b0e')
  box(c, 0, -0.8, 44, 1, '#ffdfa7')
  arc(c, 0, 0, 6, '#101215')
  arc(c, 0, 0, 3, '#777a78')
  c.restore()
}

function instruments(c, speed, rpm, gear, player) {
  // Secondary instruments are live, too. The scale of the slip dial is 45°.
  for(let i=0;i<4;i++){
    const amount=i===0?player?.boost:i===1?player?.brake:i===2?Math.abs(player?.slip||0)*4/Math.PI:player?.tank
    const a=3.4+2.5*Math.max(0,Math.min(1,amount||0))
    c.save()
    c.translate(i<2?-177:177,i%2?-53:-100)
    c.rotate(a)
    box(c,-3,-1,18,2,scarlet)
    c.restore()
  }
  needle(c, -dialX, rpm / 9000)
  needle(c, dialX, speed / 320)
  text(c, Math.round(speed), 0, -97, 34, '#ebfff9')
  text(c, gear, 18, -64, 19, '#ff8b51')
  for (let i = 0; i < 9; i++) {
    const lit = rpm >= 2500 + i * 650
    box(c, i * 8 - 35, -131, 6, 5, !lit ? '#2e3232' : i < 5 ? '#89ffdc' : i < 7 ? '#ffc25e' : scarlet)
  }
}

export function createCockpit(canvas, touch) {
  const c = canvas.getContext('2d')
  const dash = document.createElement('canvas')
  const rim = document.createElement('canvas')
  const digital = createEmerald({ gradient, vertical, radial, shape, arc, box, text, grain })
  let scale = 0, cx, cy, clearFrom, theme
  let columnX=0,columnY=0,rimScale=1,cssX=1,cssY=1,side,clean

  function resize(width, height, dpr = 1, quality = "auto") {
    // Keep a single set of bounded surfaces, independent of graphics preset history.
    const ratio = Math.min(dpr, quality==='ultra'?3:2, Math.sqrt((quality==='ultra'?3400000:1500000) / Math.max(1, width * height)))
    const w = Math.max(1, Math.round(width * ratio)), h = Math.max(1, Math.round(height * ratio))
    cssX=width/w
    cssY=height/h
    if (scale && canvas.width === w && canvas.height === h && side===touch?.side) return
    if (canvas.width !== w) canvas.width = w
    if (canvas.height !== h) canvas.height = h
    cx = w / 2
    const radius = Math.min(0.318 * h, 0.418 * w)
    cy = h * 0.665 + radius * 0.88
    scale = radius / 200
    layout()
  }

  function layout(){
    side=touch?.side
    clean=touch?.clean
    const half=cx/scale,sign=side==='right'?1:side==='left'?-1:0
    const h=canvas.height
    const stacked=half<436
    cy=h*.665+scale*176
    if(stacked&&sign){
      // A portrait phone has no room beside the dials. Put the grips
      // below them and bias the hub towards the chosen hand.
      cy=Math.min(cy,h-205*scale)
      columnX=sign*half*.336
      columnY=128
      rimScale=.78
    }else{
      columnX=sign*Math.min(477,(half+217)*.5)
      columnY=sign?-29:0
      rimScale=sign?Math.min(.94,Math.max(.61,(half-194)/400)):1
    }
    clearFrom=Math.max(0,Math.floor(cy-scale*327))
    theme=undefined
  }
  function bake(emerald) {
    const w = canvas.width, h = canvas.height
    dash.width = Math.ceil(w + 114 * scale)
    dash.height = Math.ceil(h - cy + scale * 332)
    // Bake the static panels into two small CPU bitmaps. These paths contain
    // many tiny shadowed strokes, but are only uploaded once per layout.
    const bg = dash.getContext('2d',{willReadFrequently:true})
    bg.setTransform(scale, 0, 0, scale, dash.width / 2, 300 * scale)
    rim.width = rim.height = Math.ceil(410 * scale)
    const fg = rim.getContext('2d',{willReadFrequently:true})
    fg.setTransform(scale, 0, 0, scale, rim.width / 2, rim.height / 2)
    if (emerald) {
      digital.bake(bg, fg, cx / scale, (h - cy) / scale, scale,columnX,columnY,clean)
    } else {
      digital.release()
      dashboard(bg, cx / scale, (h - cy) / scale,columnX,columnY)
      wheel(fg)
    }
    theme = emerald
  }

  function prepare(emerald){
    if(side!==touch?.side||clean!==touch?.clean)layout()
    if (theme !== emerald) bake(emerald)
  }
  function release(){
    // Canvas2D backing stores, unlike the WebGL framebuffer, survive when
    // CSS hides the cockpit. All four layers are reproducible from layout.
    if(!scale)return
    for(const layer of [canvas,dash,rim]){
      if(layer.width!==1)layer.width=1
      if(layer.height!==1)layer.height=1
    }
    digital.release()
    scale=0
    theme=undefined
  }
  function draw(rack, speedKmh, rpm, gear, roll, pitch, emerald = false, player, look) {
    if (!scale) return
    prepare(emerald)
    c.resetTransform()
    c.clearRect(0, clearFrom, canvas.width, canvas.height - clearFrom)
    // The cockpit is an asymmetric foreground cel. The nearby steering
    // column shifts more than the instrument panel beneath the windshield.
    const perspective=Math.min(canvas.width*.035,scale*38)
    const offsetX=cx+Math.max(-55*scale,Math.min(55*scale,perspective+(Math.max(-16,Math.min(16,200*roll))-76*Math.tanh(look?.yaw||0))*scale))
    const offsetY=cy+Math.max(-14,Math.min(14,210*pitch-42*(look?.pitch||0)))*scale
    c.translate(offsetX,offsetY)
    c.drawImage(dash, -dash.width / 2, -300 * scale)
    c.scale(scale, scale)
    if (emerald) digital.draw(c, speedKmh, rpm, gear, player?.steer ?? 0, player)
    else instruments(c, speedKmh, rpm, player?.reverse?'R':gear,player)
    const sx=(emerald?(columnX?1.04:1.15):1)*rimScale
    const sy=(emerald?.84:.88)*rimScale
    const wheelX=columnX+(columnX>0?-1:1)*Math.min(21,perspective/scale*.55)
    c.translate(wheelX,columnY)
    c.scale(sx,sy)
    const physical=columnAngle(rack,emerald)
    const angle=touch?touch.project((offsetX+wheelX*scale)*cssX,(offsetY+columnY*scale)*cssY,
      185*sx*scale*cssX,185*sy*scale*cssY,emerald,physical):physical
    c.save()
    c.rotate(angle)
    const size = rim.width / scale
    c.drawImage(rim, -size / 2, -size / 2, size, size)
    c.restore()
    if(touch?.id!=null)rimFeedback(c,touch,player)
  }

  return { resize, draw, prepare, release }
}
