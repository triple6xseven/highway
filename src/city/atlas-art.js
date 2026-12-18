// An illustrated night atlas under the real, independently selectable
// streets. Paint once when the map first opens. No texture in the 3D scene.
const palettes=[
  ['301752','ba4baf','432269','ffb0f3'],['071839','0d829f','113767','61ffff'],['301356','e95399','562b99','ffbcec'],
  ['352655','ffaf78','6f4178','fff5ad'],['251154','ac4fab','49318b','79ffe4'],['131e55','695bdb','312675','7ffffe'],
  ['282153','ed7178','4f348b','ffcd94'],['532064','ff649e','783aa0','ffda94'],['170e49','7143bd','402077','efaaff']
]
export function paintAtlas(grid){
  if(grid.querySelector('.nightAtlas'))return
  const chart=document.createElement('canvas')
  chart.className='nightAtlas'
  chart.width=chart.height=864
  chart.setAttribute('aria-hidden','true')
  const c=chart.getContext('2d',{alpha:false})
  c.scale(1.2,1.2)
  const dark='#110d34'
  let seed=762
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  function box(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
  function oval(x,y,r,h,col){
    c.fillStyle=col;c.beginPath();c.ellipse(x,y,r,h,0,0,Math.PI*2);c.fill()
  }
  function path(d,col,width=0){
    const p=new Path2D(d)
    if(width){c.strokeStyle=col;c.lineWidth=width;c.stroke(p)}
    else{c.fillStyle=col;c.fill(p)}
  }
  function wash(y,h,...colors){
    const g=c.createLinearGradient(0,y,0,y+h)
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v))
    return g
  }
  function mist(x,y,r,col){
    const g=c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00')
    box(x-r,y-r,r*2,r*2,g)
  }
  const glyph=(x,y,k,draw)=>{
    c.save();c.translate(x,y);c.scale(k,k);draw();c.restore()
  }
  function sun(x,y,r,light,base){
    mist(x,y,1.66*r,light+'bb')
    c.save()
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.clip()
    const g=wash(y-r,r*2,light,'#ffb666','#ff4b8a')
    box(x-r,y-r,r*2,r,g)
    for(let i=0;i<5;i++)box(x-r,y+i*.2*r,r*2,(.18-i*.024)*r,base||g)
    c.restore()
  }
  function palms(){
    path('M-3 92Q8 38 0 0Q15 35 6 92Z',dark)
    path('M0 0Q-25-13-41 22L-22 8L-27 17ZM0 0Q-11-25 23-26L8-17L15-17ZM0 0Q25-20 47 11L24 2L30 9ZM0 0Q-23-33-46-14L-26-12L-34-8ZM0 0Q22-5 25 30L15 14L18 24ZM0 0Q-18 2-17 33L-10 15L-11 24Z',dark)
  }
  function mushroom(){
    path('M-18 92Q4 54 -4 0H6Q7 67 21 92',wash(0,90,'#ffd3c4','#ab56b5',dark))
    oval(0,0,52,15,'#ff97e4')
    for(let i=-40;i<=40;i+=10)path('M0 3L'+i+' 6','#fff09e',2)
    path('M-55 0C-35-64 39-58 55 0Q0-8-55 0',wash(-42,45,'#ffc6d9','#ec5cb8','#882ab2'))
    for(let i=0;i<13;i++)oval((rand()-.5)*53,-12-rand()*18,rand()*3+1,2.4,'#ffe9b6')
  }
  function jelly(){
    for(let n=-2;n<=2;n++){
      c.save();c.translate(n*13,0)
      path('M0-3 Q-14 15 0 32 T-8 71',n%2?'#ff8bdf':'#8fffff',2.4)
      c.restore()
    }
    path('M-46 0C-48-61 44-68 46 0Q18 19 0 0Q-20 19-46 0',wash(-50,60,'#a8ffff','#4fe5ec','#7b50df'))
    path('M-42-5Q-4-25 42-5M-24-11 Q-24-51 0-46Q25-46 24-11','#d0fffc',2.2)
    oval(-17,-31,10,5,'#fff9')
  }
  function pine(){
    path('M0-66L-20-23L-11-26L-26 0H26L11-26L20-23Z',dark)
    path('M0-66L-7-40L-3-45L-9-33L-2-36Z','#f1dbff')
  }
  function skyline(ink,light,high){
    for(let x=-5;x<245;){
      const w=10+Math.floor(rand()*21),y=144-(.15+rand()*.84)*high
      box(x,y,w,171-y,ink)
      if(rand()<.6)box(x+w*.5,y-12,2,12,ink)
      box(x+1,y,w*.8,1.9,light)
      for(let j=x+3;j<x+w-3;j+=6)for(let k=y+6;k<153;k+=7)if(rand()>.43)box(j,k,3,3,rand()>.5?light:'#e5b3ff')
      x+=w+2
    }
  }
  function tower(){
    box(-14,-49,28,64,dark)
    path('M-18-48L-8-64L0-108L7-64L18-48ZM-15-55L-15-80L-10-49H10L15-80L15-55Z',dark)
    for(let n=-1;n<=1;n++)box(n*7-1,-40,3,27,'#f99eec')
    oval(0,-54,4,4,'#ffdcac')
  }
  for(const [i,palette] of palettes.entries()){
    c.save()
    c.translate(i%3*240,Math.floor(i/3)*240)
    c.beginPath();c.rect(0,0,240,240);c.clip()
    const [sky,haze,middle,light]=palette.map(t=>'#'+t)
    box(0,0,240,240,wash(0,237,sky,haze,middle,dark))
    mist(130,92,95,haze)
    for(let j=0;j<90;j++)oval(rand()*240,rand()*152,rand()*1.7,.9,light+'b2')
    if(i===1){
      for(let x=28;x<236;x+=57)path('M'+x+' 0l32 0 -95 178Z','#6affff1f')
      glyph(39,112,.51,jelly);glyph(196,74,.64,jelly);glyph(115,89,1,jelly)
      for(let x=0;x<240;x+=14){
        const y=114+rand()*55
        box(x,y,9,180,dark+'aa')
        box(x-1,y,11,2,light)
      }
    }else{
      if(i===2||i===7)sun(i===2?83:130,97,i===7?68:50,'#fff69c')
      else{mist(154,75,78,light+'75');oval(154,75,i===8?44:32,i===8?44:32,light)}
      path('M-5 118L32 83L84 112L142 81L209 104L255 59V240H-5Z',middle)
      path('M-5 157L34 138L73 145L115 108L146 133L222 119L250 139V240H-5Z',dark+'a6')
    }
    if(i===0){
      glyph(44,118,.57,mushroom);glyph(179,113,.75,mushroom);glyph(103,92,1.03,mushroom)
      for(let j=0;j<30;j++)oval(rand()*238,rand()*78+86,1.7,1.7,'#fff7a7')
    }
    if(i===2||i===5){
      skyline(dark,light,i===2?89:119)
      if(i===5){
        for(let n=0;n<3;n++)glyph(68+n*43,167,n===1?1.32:1,()=>{
          path('M-20 0V-97L12-113V0Z',wash(-120,110,'#391d6b','#16529b',dark))
          path('M-18-3V-95L10-109V-5',light,3)
          box(-7,-80,5,50,'#dd72ff')
        })
      }else{
        path('M-10 145L250 98',dark,12)
        path('M-10 142L250 95',light,2)
        c.save();c.translate(55,123);c.rotate(-.179)
        box(0,-9,131,12,'#f3d9fa')
        for(let x=8;x<129;x+=11)box(x,-7,7,5,'#321659')
        c.restore()
      }
    }
    if(i===3){
      path('M26 86L104 41L185 86Z',dark)
      path('M45 79L105 48L164 79Z',middle)
      for(let x=47;x<177;x+=30){
        box(x-7,86,14,83,'#fec782');box(x+1,86,6,83,middle)
        box(x-11,90,22,6,'#ffe2ac')
      }
      box(31,83,151,6,light);box(25,160,169,8,'#fdac7c')
      glyph(212,117,.66,palms)
    }
    if(i===4){
      mist(120,87,98,'#67ffed')
      oval(120,86,63,63,'#7dfff8')
      oval(120,86,58,58,'#49bee5')
      oval(120,86,51,51,'#181755')
      oval(124,80,48,48,dark)
      path('M120 45L130 79L151 88L130 94L120 128L110 94L89 88L110 80Z','#fff9ec')
      skyline(dark,light,39)
    }
    if(i===6){
      path('M0 146L70 57L95 98L139 26L231 141V181H0Z','#322153')
      path('M70 57L42 94L63 83L71 88L80 78ZM139 26L95 98L129 73L138 92L151 65L179 76Z','#ffcbab')
      path('M126 172C16 149 199 140 128 125Q88 114 128 96',light,4)
      for(let j=0;j<5;j++){glyph(j*15,170,rand()+.41,pine);glyph(235-j*14,183,rand()+.47,pine)}
    }
    if(i===7){
      box(0,138,240,53,'#39206d')
      for(let j=0;j<15;j++)box(68+rand()*75,140+rand()*39,rand()*57,2,light)
      glyph(42,91,1,palms);glyph(62,115,.78,palms);glyph(201,122,.66,palms)
    }
    if(i===8){
      for(const [x,k] of [[37,.68],[78,.95],[162,.91],[207,.61],[120,1.33]])glyph(x,162,k,tower)
      path('M34 166L117 120L207 166Z',dark)
      oval(120,150,11,11,'#eb79f2');oval(120,150,7,7,middle)
    }
    box(0,139,240,102,wash(139,101,'#100d3000','#110d34ee','#0d0a21'))
    for(let n=0;n<4;n++)box(0,236-n*5,240,1,light+'39')
    c.restore()
  }
  grid.prepend(chart)
}
