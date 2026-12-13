// Emerald's LCD artwork is baked once. Only lit segments and indicators are
// composited during play, independently of the rotating wheel.
export function createEmerald({ gradient, vertical, radial, shape, arc, box, text, grain }) {
  const panel = document.createElement('canvas')
  let density

  function release() {
    if (density) panel.width = panel.height = 1
    density = 0
  }

  function bake(bg, rim, half, bottom, scale, columnX=0, columnY=0, fullRim=false) {
    density = Math.min(3, Math.max(1.5, scale))
    panel.width = Math.ceil(400 * density)
    panel.height = Math.ceil(148 * density)
    const lcd = panel.getContext('2d')
    lcd.scale(density, density)
    atlas(lcd)
    dashboard(bg, half, bottom, columnX, columnY)
    if(fullRim)bridge(rim)
    wheel(rim)
  }

  // Seven segments, clockwise from the top, then the centre crossbar.
  const masks = [63, 6, 91, 79, 102, 109, 125, 7, 127, 111]
  const segments = [
    'M1 0 H27 L22 5 H6Z',
    'M28 1 V24 L23 21 V6Z',
    'M28 26 V49 L23 44 V29Z',
    'M1 50 H27 L22 45 H6Z',
    'M0 26 V49 L5 44 V29Z',
    'M0 1 V24 L5 21 V6Z',
    'M1 25 L6 22.4 H22 L27 25 L22 27.6 H6Z'
  ]
  const mint = '#5fffa3'
  const coral = '#ff6085'
  const amber = '#ffe578'

  function digit(c, number, x, y, color, size = 1) {
    c.save()
    c.translate(x, y)
    c.transform(size, 0, -.078 * size, size, 8 * size, 5 * size)
    for (let i = 0; i < 7; i++) {
      if (masks[number] & (1 << i)) shape(c, segments[i], color)
    }
    c.restore()
  }

  function rpmBars(c, active) {
    for (let i = 0; i < 45; i++) {
      const x = i * 8 + 20
      const h = 6 + 17 * Math.min(1, i / 31)
      const color = i < 32 ? mint : i < 37 ? amber : coral
      const dim = i < 32 ? '#124632' : i < 37 ? '#484329' : '#411e35'
      c.save()
      c.transform(1, 0, -.23, 1, x, 107)
      box(c, 0, -h, 6.1, h, active ? color : dim)
      if (active) box(c, 0, -h, 6.1, 1.8, '#ffffffb0')
      c.restore()
    }
  }

  function arrow(c, side, color) {
    c.save()
    c.translate(174 * side, -105)
    c.scale(side, 1)
    shape(c, 'M-12 -3 H1 V-8 L12 0 1 8 V3 H-12Z', color)
    c.restore()
  }

  function atlas(c) {
    // A tiny sprite sheet for the active digits, the growing tach and bar lights.
    c.shadowBlur = 3.8 * density
    c.shadowColor = '#24ff91bd'
    const phosphor = vertical(c, 5, 55, '#f2fff8', '#95ffc7', '#39ff9e')
    for (let i = 0; i < 10; i++) digit(c, i, i * 40, 0, phosphor)
    c.shadowBlur = 0
    rpmBars(c, true)
    c.shadowColor = '#3fff98'
    c.shadowBlur = 3 * density
    for (let i = 0; i < 10; i++) box(c, 125 + i * 9, 125, 7, 6, mint, .7)
    c.shadowColor = '#ff2369'
    box(c, 246, 120, 18, 19, coral, 2)
    c.shadowBlur = 0
    text(c, '!', 255, 130, 14, '#35051c')
    c.shadowColor = '#32ff91'
    c.shadowBlur = 3 * density
    c.translate(200, 235)
    for (const side of [-1, 1]) arrow(c, side, '#9effb8')
  }

  function stamp(c, sx, sy, w, h, x, y, size = 1) {
    c.drawImage(panel, sx * density, sy * density, w * density, h * density, x, y, w * size, h * size)
  }

  function digits(c, number, places, x, y, size, zeros = false) {
    for (let i = places - 1; i >= 0; i--) {
      stamp(c, (number % 10) * 40, 0, 40, 60, x + i * 35 * size, y, size)
      number = Math.floor(number / 10)
      if (!number && !zeros) break
    }
  }

  function face(c) {
    const edge = 'M-218 -155 L-205 -170 H205 L218 -155 204 -48 169 -27 H-169 L-204 -48Z'
    shape(c, edge, vertical(c, -170, -25, '#0f2927', '#010a0b', '#041c18'), '#010609', 9)
    shape(c, edge, null, '#56817a', 1.4)
    c.save()
    c.translate(-200, -234)
    rpmBars(c, false)
    c.restore()
    for (let i = 0; i < 10; i++) {
      const x = i * 40 - 177
      text(c, i, x, -159, 13, i < 7 ? '#b5ffce' : i === 7 ? amber : coral)
      box(c, x - 1, -151, 2, 2, '#c1ffe4')
    }
    box(c, -197, -122, 394, 1.2, '#308367')
    for (const side of [-1, 1]) {
      arrow(c, side, '#15503e')
      box(c, 68 * side, -109, 1.4, 55, '#286454')
      box(c, 145 * side, -109, 1, 34, '#286454')
    }
    for (let i = 0; i < 3; i++) digit(c, 8, -56 + 35 * i, -114, '#0a3024')
    text(c, 'KM/H', 0, -44, 11, '#b7ffda')
    text(c, 'RPM', -106, -104, 11, '#9eecc2')
    text(c, 'GEAR', 106, -104, 11, '#9eecc2')
    text(c, 'NITRO', -106, -59, 9.5, '#abffea')
    for (let i = 0; i < 10; i++) box(c, -136 + i * 6.1, -52, 4.7, 4, '#144b3c', .5)
    box(c, 122, -88, 18, 19, '#40132b', 2)
    text(c, '!', 131, -78, 14, '#823150')
    // Deep, smoked glass with the faint alternating rows of an old VFD.
    for (let y = -167; y < -45; y += 3) box(c, -201, y, 402, .7, '#0317216b')
    shape(c, 'M-212 -153 L-202 -166 H175 L-207 -116Z', '#8affcb0d')
  }
  function vent(c) {
    // Recessed, slanted vents and a tiny machined thumbwheel.
    c.save()
    c.transform(1,0,-.17,1,266,-66)
    box(c,-2,-2,121,68,'#263637',6)
    box(c,0,0,117,64,'#090d15',5)
    for (let i=0;i<6;i++) {
      const y=5+i*9
      box(c,5,y,107,6,vertical(c,y,y+6,'#426258','#202e36','#0a0e17'),1)
    }
    box(c,41,23,35,13,'#040b13',3)
    box(c,43,24,31,9,vertical(c,24,33,'#749e99','#29383e','#13151e'),2)
    box(c,47,26,23,1.5,mint)
    c.restore()
  }

  function sunset(c) {
    c.save()
    c.translate(266,-66)
    c.transform(1,0,-.17,1,0,0)
    box(c,-2,-2,154,68,'#334838',6)
    box(c,0,0,150,64,'#071219',5)
    const area = new Path2D('M5 5H145V59H5Z')
    c.clip(area)
    box(c,0,0,150,62,vertical(c,4,50,'#181531','#43184d','#0d3631'))
    c.shadowColor='#ff527f'
    c.shadowBlur=15
    arc(c,75,27,19,vertical(c,8,47,'#ffe876','#ff7a91','#df29ab'))
    c.shadowBlur=0
    for(let i=0;i<5;i++) box(c,54,22+4.4*i,42,1+i*.36,'#471636')
    shape(c,'M-2 36 L12 30 17 31 29 24 40 31 46 28 59 35 64 34 71 38 84 36 96 29 102 32 116 22 125 27 133 25 155 32 V50 H-2Z','#15192e','#9f6bca',.8)
    box(c,0,39,150,21,vertical(c,39,60,'#235b58','#0f1630'))
    for(let i=-6;i<=6;i++)shape(c,`M${75+7*i} 39 L${75+28*i} 65`,null,'#47fbd292',.8)
    for(const y of [39,41,44,49,56]) box(c,0,y,150,.9,'#41f3c7ba')
    for(let y=5;y<59;y+=3)box(c,3,y,145,.7,'#09071b64')
    c.restore()
  }

  function dashboard(c, half, bottom, columnX, columnY) {
    const left=-half-28,right=-left
    // Low bonnet, reflected sky and the two A-pillars framing the road.
    shape(c,`M${left} -73 Q0 -186 ${right} -73 V30 H${left}Z`,
      vertical(c,-122,-58,'#ffa0fb','#774277','#202037','#0a0d18'))
    for (const side of [-1,1]) {
      c.save()
      c.translate(half*side,0)
      c.scale(side,1)
      shape(c,'M26 -288 L-113 -63 L-86 20 H42 V-288Z',
        gradient(c.createLinearGradient(-64,-136,-28,-116),['#080c19','#463d5b','#182229','#040a13']))
      shape(c,'M20 -272 L-106 -64',null,'#89ffcc67',2)
      c.restore()
    }
    box(c,left,-68,right*2,bottom+116,vertical(c,-68,159,'#272033','#171827','#050811','#090d13'))
    shape(c,`M${left} -65 Q0 -182 ${right} -65 V-24 H${left}Z`,
      vertical(c,-124,-65,'#251d35','#49374f','#283539','#161b28'),'#080712',6)
    box(c,left,-76,2*right,87,vertical(c,-76,11,'#385149','#151c26','#141728','#252633'))
    box(c,left,-73,2*right,2,'#0e151d')
    for(const side of [-1,1]){
      c.save()
      c.scale(side,1)
      shape(c,`M216 -71 H${right} V-50 H235Z`,'#0a1119')
      for(let x=256;x<half+44;x+=10){
        shape(c,`M${x} -68h5l-8 15h-5Z`,'#334e47')
      }
      box(c,0,-46,right,2,'#89fbca')
      box(c,0,-43,right,4,'#16d67b55')
      box(c,0,11,right,3,'#060813')
      box(c,0,15,right,1,'#30f692')
      if(side===1)c.translate(165,0)
      vent(c)
      c.restore()
    }
    sunset(c)
    const surround='M-256 3 L-239 -151 -211 -181 H211 L239 -151 256 3 231 14 H-231Z'
    shape(c,surround,vertical(c,-181,-15,'#605067','#202c32','#121520','#152b2a'),'#060a12',5)
    shape(c,'M-236 -151 L-210 -179 H210 L236 -151',null,'#b4ecd4',1.8)
    shape(c,'M-247 -23 L-227 -155 -208 -173 H208 L227 -155 247 -23',null,'#080c14',5)
    face(c)
    c.save()
    c.translate(columnX,columnY)
    if(columnX)c.scale(.67,.67)
    arc(c,0,77,102,radial(c,0,74,45,103,'#05080f','#182331','#080b11'))
    for(const side of [-1,1]){
      c.save()
      c.scale(side,1)
      shape(c,'M219 -43 L241 -22 H204Z','#243333','#0c1117',1)
      for(let i=0;i<3;i++)shape(c,`M${197+i*9} -17l5 8h-5l-5 -8Z`,null,'#77bb9b',1.5)
      shape(c,'M52 56L164 -24H203V66Z','#111c24','#40504f',2)
      box(c,153,-38,37,42,vertical(c,-38,4,'#587474','#202731','#090a0d'),6)
      text(c,side===1?'+':'−',171,-27,18,mint)
      c.restore()
    }
    c.restore()
    grain(c,.038)
  }

  // A continuous top grip for thumb rotation on the touch version of the yoke.
  function bridge(c){
    c.save()
    c.lineCap='round'
    const hoop='M-176 -59 C-124 -220 124 -220 176 -59'
    shape(c,hoop,null,'#030910',40)
    shape(c,hoop,null,vertical(c,-196,-82,'#819795','#284140','#0b1720','#1b2b37'),34)
    shape(c,'M-165 -56 C-117 -209 117 -209 165 -56',null,'#07151c',6)
    c.setLineDash([4,3])
    shape(c,'M-166 -56 C-117 -207 117 -207 166 -56',null,'#60eeab',1.45)
    c.setLineDash([])
    shape(c,'M-8 -198H8L7 -163H-7Z',vertical(c,-197,-166,'#e5fff7','#6dffba','#258561'))
    c.restore()
  }

  function wheel(c) {
    // Open-top yoke. The body, perforations and stitching all rotate together.
    const bottom='M-177 66 Q-153 182 -99 187 L-32 194 H32 L99 187 Q153 182 177 66 L148 63 Q124 147 91 151 L31 158 H-31 L-91 151 Q-124 147 -148 63Z'
    shape(c,bottom,vertical(c,76,193,'#0b111c','#243737','#172630','#39494e','#08111a'),'#040610',5)
    shape(c,'M-146 89 Q-121 156 -95 157 L-30 164 H30 L95 157 Q121 156 146 89',null,'#5affac',1.8)
    box(c,-19,153,38,44,vertical(c,153,197,'#298661','#96ffd1','#33e492','#147156'),5)
    shape(c,'M-44 19 L-71 41 -31 163 H31 L71 41 44 19Z',vertical(c,28,165,'#475957','#071015','#272e3d','#445557'),'#040914',5)
    shape(c,'M-22 75 L-12 146 H12 L22 75Z','#050915','#172733',3)
    for (const side of [-1,1]) {
      c.save()
      c.scale(side,1)
      const spoke='M30 -8 L157 -6 168 79 48 53Z'
      shape(c,spoke,vertical(c,-8,76,'#7d958f','#364347','#111521','#263136','#080c17'),'#030812',4)
      shape(c,'M56 -3 H154 L157 31 72 26Z',vertical(c,-5,31,'#151e23','#04070c'),'#0b1217',3)
      shape(c,'M63 6 L155 7',null,'#567369',1)
      for(let i=0;i<3;i++){
        const x=77+23*i
        box(c,x,5,21,16,vertical(c,5,22,'#425c58','#19202a','#0d151d'),2)
        box(c,x+5,9,11,2,i===0?'#ff648b':'#8affce')
        box(c,x+6,15,9,1,'#506659')
      }
      shape(c,'M60 38 L149 53',null,'#071416',7)
      shape(c,'M60 38 L149 53',null,'#51eba0',2)
      const grip='M156 -72 Q157 -83 180 -83 Q198 -79 198 -39 L197 47 Q189 96 158 130 L125 111 Q148 60 136 32 L128 17 Q123 6 144 -8Z'
      shape(c,grip,gradient(c.createLinearGradient(130,20,199,26),['#04090f','#1a2730','#101b22','#28313c','#36474c','#0c111b']),'#040612',5)
      c.save()
      c.clip(new Path2D(grip))
      for(let y=-62;y<108;y+=6)for(let x=138+y%12/2;x<185;x+=6)arc(c,x,y,1.45,'#040912cb')
      c.restore()
      c.setLineDash([4,3])
      shape(c,'M168 -64 Q174 38 141 108',null,'#59e599',1.5)
      c.setLineDash([])
      shape(c,'M154 -62 L159 -80 Q180 -90 192 -72 L196 -58Z',vertical(c,-81,-56,'#bcffe5','#64fbb2','#27c489','#17654d'),'#051a17',2)
      shape(c,'M157 -71 Q178 -77 194 -66',null,'#ebfff6',1.5)
      shape(c,'M184 -45 Q194 45 159 88',null,'#98aeb575',2)
      c.restore()
    }
    const hub='M-57 2 L-39 -24 H39 L57 2 47 53 24 73 H-24 L-47 53Z'
    shape(c,hub,vertical(c,-24,74,'#738e82','#293434','#111922','#3c4248'),'#020810',4)
    shape(c,'M-50 5 L-36 -18 H36 L50 5 41 48 19 67 H-19 L-41 48Z',radial(c,0,17,0,52,'#28443f','#14202a','#0b111c'),'#182427',2)
    arc(c,0,21,31,'#040b10')
    arc(c,0,21,29,vertical(c,-8,50,'#344e4a','#0b181e','#060a11'),'#55f9ac',1.5)
    for(let i=0;i<3;i++){
      c.save()
      c.translate(-9+i*9,21)
      shape(c,'M-8 9 L1 -9 H8 L-1 9Z',i===2?'#ff6693':'#9dffd6')
      c.restore()
    }
    for(const x of [-35,35])for(const y of [-5,42]){
      arc(c,x,y,4.7,'#010614')
      arc(c,x,y,3.8,vertical(c,y-4,y+4,'#a1aeb5','#364348','#434849'))
      arc(c,x,y,1.9,'#13181d')
    }
    grain(c,.046)
  }
  function draw(c, speed, rpm, gear, steer, p) {
    // The 45-segment bar ends at 9,000. Vesper can rev past the last
    // marking, so only the four-digit field sets the numeric limit.
    const rev = Math.max(0, Math.min(9999, Math.round(rpm)))
    const lit = Math.min(45, Math.round(rev / 200))
    if (lit) stamp(c, 17, 81, lit * 8 + 4, 29, -183, -153)
    digits(c, Math.round(speed), 3, -56, -114, 1)
    digits(c, rev, 4, -132, -94, .42, true)
    if(p?.reverse)text(c,'R',95,-78,33,mint)
    else digits(c, gear, 1, 84, -98, .81)
    const tank = Math.max(0, Math.min(10, Math.round((p?.tank ?? 1) * 10)))
    if (tank) stamp(c, 124, 122, tank * 9, 12, -136.7, -54, .68)
    if (p?.nitro > .2) box(c, -136, -46, 60, 2, '#57fffa')
    if (p?.brake > .16) stamp(c, 242, 116, 26, 27, 118, -92)
    if (Math.abs(steer) > .12) {
      const x = 174 * Math.sign(steer)
      stamp(c, x + 182, 117, 36, 26, x - 18, -118)
    }
  }

  return { bake, draw, release }
}
