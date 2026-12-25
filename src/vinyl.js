// One transparent 512-square atlas for the entire car. Coordinates are
// thousandths of the selected print area. Layers are stored back to front.
// [motif, face, x, y, width %, angle degrees, sRGB, optional type]
export const motifs=['Horizon','Flash','Raptor','Blossom','Race flag','Comet','Flames','Monogram','Shooting star','Vector','Ring','Stripes','Peak','Number disc','Diamond','Band','Type',
  'Breaker','Palm','Crescent','Moth','Circuit','Skyline','Nova','Koi','Flight','Crown','СЕЛА ДАЛА']
export const faces=['Both','Left','Right','Top','Nose','Tail']
export const inkColors=[0xfdf6ee,0x151026,0xf43a70,0xff8844,0xffd24b,0x20ffd9,0x4794ff,0xa273ff]
// Persisted layer IDs never move when the library grows.
export const typeMark=16,selaDalaMark=27
export const atlasSize=512
// x, y, width, height. Keep the two end caps in their own short row.
const panes=[[0,0,512,128],[0,0,512,128],[0,128,512,128],[0,256,512,192],[0,448,256,64],[256,448,256,64]]
export const pane=side=>panes[side]
export const inkHex=n=>'#'+n.toString(16).padStart(6,'0')
const limit=(n,min,max)=>Math.max(min,Math.min(max,n))
export const words=t=>typeof t==='string'?Array.from(t.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\ud800-\udfff]/gu,'')).slice(0,20).join(''):''
export const cleanLayer=a=>Array.isArray(a)&&a.length>=7&&a.length<=8&&
  a.slice(0,7).every(Number.isInteger)&&a[0]>=0&&a[0]<motifs.length&&a[1]>=0&&a[1]<faces.length&&
  a[2]>=0&&a[2]<=1000&&a[3]>=0&&a[3]<=1000&&a[4]>=2&&a[4]<=160&&
  a[5]>=-180&&a[5]<=180&&a[6]>=0&&a[6]<=0xffffff&&
  (a.length===7?a[0]!==typeMark:a[0]===typeMark&&typeof a[7]==='string'&&a[7]===words(a[7]))

const snow=0xfff8ea,night=0x17122b,rose=0xff357d,aqua=0x28ffeb
const gold=0xffc64a,navy=0x15215f,sky=0x499eff,lilac=0xb48cff,lime=0xcaff44
export const collections=['Sunset','Grid','Midnight','Arcade']
export const liveries=[
  {name:'Palm Drive',colors:[rose,0xff9a48],layers:[
    [2,0,529,708,83,2,night],[2,0,528,695,78,2,rose],[11,0,515,780,79,0,aqua],
    [0,0,500,594,16,0,0xffbc53],[16,0,640,550,16,-7,snow,'AFTERGLOW'],
    [0,3,155,500,18,90,rose],[11,3,598,265,90,0,aqua],[11,3,598,736,90,0,aqua],
    [16,3,137,503,15,90,snow,'HIGHWAY'],[11,5,490,819,78,0,aqua]
  ]},
  {name:'Night Rally',colors:[0x46ffe3,0x4f80ff],layers:[
    [9,0,515,620,92,-4,night],[9,0,529,672,91,-4,aqua],[4,0,677,667,30,0,snow],
    [13,0,452,622,13,0,snow],[16,0,454,622,9,0,night,'77'],
    [16,0,451,342,14,0,snow,'R A L L Y'],[11,3,500,360,109,0,night],[15,3,500,485,108,0,aqua],
    [16,3,161,500,16,90,snow,'77'],[4,5,285,487,28,0,snow]
  ]},
  {name:'Bloom',colors:[0xff9bdb,0xd78aff],layers:[
    [5,0,501,582,80,-6,night],[5,0,511,601,78,-6,0xf64896],
    [3,0,606,535,17,17,snow],[3,0,455,648,11,-21,0xffbbdc],[3,0,390,525,6,9,0xffbedd],
    [3,0,694,697,7,5,0xffa4cb],[3,3,139,371,18,14,0xff73ab],[3,3,189,633,10,34,snow],
    [3,5,784,714,12,17,0xffbedd]
  ]},
  {name:'Backfire',colors:[0xffc33c,0xff5222],layers:[
    [6,0,320,568,60,0,night],[6,0,306,568,59,0,0xff4821],[6,0,242,605,45,0,0xffd328],
    [8,0,602,548,19,-12,snow],[16,0,602,655,13,-9,night,'TURBO'],
    [6,3,158,500,34,0,night],[6,3,124,500,29,0,0xff8f25],[7,5,713,757,13,0,snow]
  ]},
  {name:'Tidal Echo',colors:[aqua,0x2362ee],layers:[
    [5,0,500,700,105,-2,navy],[17,0,525,552,22,0,navy],[17,0,510,542,19,3,sky],
    [17,0,390,684,12,-10,aqua],[17,0,618,642,10,-10,snow],[5,0,465,817,90,-4,snow],
    [17,3,172,510,21,90,navy],[17,3,170,510,17,90,aqua],[11,5,500,790,81,0,snow]
  ]},
  {name:'Late Checkout',colors:[0xff9647,rose],layers:[
    [0,0,521,498,20,0,gold],[0,0,520,590,17,0,rose],[22,0,480,692,43,0,night],
    [18,0,604,471,21,0,night],[18,0,395,589,14,-20,night],[11,0,504,871,81,0,aqua],
    [0,3,160,526,21,90,rose],[18,3,176,565,18,80,night],[16,5,501,700,29,0,gold,'SUNDOWN']
  ]},
  {name:'Club 62',colors:[gold,night],layers:[
    [15,0,518,603,113,0,night],[11,0,500,376,110,0,gold],[11,0,500,835,110,0,gold],
    [13,0,468,594,16,0,snow],[16,0,465,598,11,0,night,'62'],[16,0,635,615,14,0,gold,'CLUB'],
    [15,3,500,320,109,0,night],[11,3,500,510,109,0,gold],[13,3,158,500,17,0,snow],[16,3,160,500,12,90,night,'62']
  ]},
  {name:'Pit Viper',colors:[lime,navy],layers:[
    [9,0,565,525,107,-5,night],[1,0,581,545,33,16,lime],[1,0,504,601,30,15,night],
    [2,0,453,736,94,-3,lime],[16,0,391,592,14,-8,snow,'VPR'],[1,3,282,484,49,61,lime],[1,3,256,532,46,61,night],
    [1,5,495,540,24,0,lime]
  ]},
  {name:'Ice Section',colors:[sky,snow],layers:[
    [12,0,621,563,36,0,navy],[12,0,420,651,26,0,snow],[12,0,509,715,21,0,sky],
    [11,0,530,849,94,0,navy],[16,0,653,698,13,0,snow,'ALPINE'],[12,3,140,498,23,90,snow],
    [15,3,514,205,107,0,sky],[11,3,494,802,103,0,sky],[12,5,720,600,18,0,snow]
  ]},
  {name:'Slipstream',colors:[0xff5221,snow],layers:[
    [25,0,553,565,88,-3,night],[25,0,547,569,80,-3,0xff5221],[25,0,536,535,64,-3,snow],
    [7,0,411,610,13,-5,night],[16,0,534,821,22,-4,snow,'REFLEXCORE'],
    [25,3,226,237,42,0,0xff5221],[25,3,246,714,42,0,night],[7,3,152,496,14,90,snow],[25,5,510,690,43,0,snow]
  ]},
  {name:'Pole Position',colors:[rose,night],layers:[
    [4,0,495,660,67,-9,night],[4,0,515,690,57,-9,snow],[15,0,461,657,36,-9,rose],
    [16,0,466,652,16,-9,snow,'01'],[11,0,500,356,83,-9,rose],[4,3,434,443,86,0,night],
    [11,3,496,746,115,0,rose],[16,3,153,494,19,90,snow,'01'],[4,5,511,789,59,0,rose]
  ]},
  {name:'Long Division',colors:[0xffd351,sky],layers:[
    [15,0,423,821,96,0,navy],[15,0,473,694,56,-23,navy],[15,0,554,647,56,-23,gold],
    [15,0,621,666,46,-23,sky],[16,0,385,547,18,0,snow,'DIV / 03'],[15,3,475,278,98,0,navy],
    [15,3,475,533,98,0,gold],[11,3,475,759,99,0,sky],[16,5,510,429,22,0,sky,'03']
  ]},
  {name:'Moonwater',colors:[lilac,aqua],layers:[
    [19,0,515,509,18,-16,lilac],[17,0,472,702,15,0,snow],[5,0,532,762,83,0,aqua],
    [23,0,610,370,6,0,snow],[23,0,383,459,5,0,sky],[19,3,155,542,19,90,snow],
    [17,3,190,418,14,90,sky],[11,5,498,762,66,0,lilac]
  ]},
  {name:'Silk Night',colors:[0xffabc8,lilac],layers:[
    [20,0,504,547,23,0,night],[20,0,506,552,20,0,0xffabc8],[20,0,380,420,9,-25,lilac],
    [20,0,655,690,11,26,lilac],[23,0,595,355,5,9,snow],[23,0,366,694,4,0,snow],
    [20,3,142,500,24,90,night],[20,3,142,500,21,90,lilac],[20,5,320,709,12,10,snow]
  ]},
  {name:'Night Market',colors:[rose,gold],layers:[
    [13,0,560,486,17,0,rose],[22,0,517,631,66,0,night],[22,0,475,711,49,0,0x7140bd],
    [16,0,475,730,24,0,snow,'NIGHT MARKET'],[11,0,500,877,83,0,gold],[0,3,144,514,20,90,rose],
    [22,3,146,534,35,90,night],[16,5,476,654,38,0,snow,'OPEN 24H']
  ]},
  {name:'Koi Garden',colors:[0xf34a20,snow],layers:[
    [10,0,522,553,21,0,gold],[24,0,500,563,18,21,night],[24,0,505,554,16,21,0xff4a21],
    [24,0,571,578,10,-143,snow],[3,0,389,649,8,7,gold],[3,0,676,483,7,-21,gold],
    [24,3,151,459,22,82,0xff4a21],[24,3,212,607,16,-87,snow],[3,5,718,636,16,0,gold]
  ]},
  {name:'Black Crown',colors:[0xdd9943,night],layers:[
    [25,0,560,580,80,0,night],[25,0,553,563,66,0,gold],[13,0,442,558,19,0,night],
    [10,0,442,558,16,0,gold],[26,0,440,555,12,0,gold],[16,0,581,507,14,0,night,'REGENT'],
    [15,3,510,500,107,0,night],[26,3,148,496,18,90,gold],[26,5,500,518,19,0,gold]
  ]},
  {name:'Vespers',colors:[0xef174d,0xcac6ee],layers:[
    [2,0,476,642,91,-4,0xef174d],[14,0,510,557,23,0,night],[14,0,510,556,17,0,0xef174d],
    [14,0,425,617,12,0,0xef174d],[14,0,598,502,12,0,0xef174d],[23,0,510,553,8,0,snow],
    [14,3,141,490,24,90,night],[14,3,147,490,17,90,0xef174d],[14,5,704,450,16,0,0xef174d]
  ]},
  {name:'Bit Crush',colors:[lime,aqua],layers:[
    [21,0,532,562,81,-2,night],[21,0,516,527,79,-2,lime],[21,0,480,630,65,-2,aqua],
    [13,0,497,608,13,0,night],[16,0,496,608,8,0,lime,'1UP'],
    [21,3,400,381,74,0,night],[21,3,480,507,99,0,lime],[21,5,496,542,82,0,aqua]
  ]},
  {name:'Supernova',colors:[lilac,gold],layers:[
    [5,0,455,631,88,-2,night],[8,0,470,565,24,0,lilac],[23,0,546,556,23,7,night],
    [23,0,547,545,18,7,gold],[23,0,412,349,7,0,snow],[23,0,650,702,8,12,lilac],
    [8,3,155,489,24,100,lilac],[23,3,152,533,21,100,gold],[23,5,522,612,14,0,snow]
  ]},
  {name:'After Hours',colors:[0x673aed,rose],layers:[
    [15,0,526,626,98,-2,night],[21,0,455,652,66,-2,0x7139ff],[16,0,477,598,28,-2,aqua,'AFTER HOURS'],
    [0,0,665,509,13,0,rose],[11,0,472,846,98,-2,rose],[16,3,156,508,22,90,aqua,'02:00'],
    [11,3,510,290,98,0,rose],[11,3,510,720,98,0,lilac],[0,5,300,634,16,0,rose]
  ]},
  {name:'Gold Rush',colors:[gold,0xe73929],layers:[
    [6,0,615,583,68,180,0xd63121],[6,0,715,536,58,180,gold],
    [26,0,444,507,16,-9,night],[26,0,447,483,13,-9,snow],[16,0,442,693,22,-9,gold,'GOLD RUSH'],
    [6,3,301,344,52,180,gold],[6,3,289,646,49,180,0xd63121],[26,5,490,577,17,0,snow]
  ]},
  {name:'Air Mail',colors:[sky,rose],layers:[
    [25,0,584,575,61,1,sky],[25,0,572,630,58,1,rose],[25,0,566,689,53,1,snow],
    [13,0,446,570,19,0,navy],[8,0,439,535,16,4,snow],[16,0,440,733,14,0,snow,'AIR MAIL'],
    [8,3,157,493,23,90,snow],[11,3,490,267,101,0,sky],[11,3,490,735,101,0,rose],[8,5,482,449,17,0,snow]
  ]},
  {name:'Coin Op',colors:[0xffaf00,aqua],layers:[
    [13,0,480,580,21,0,night],[10,0,481,580,18,0,gold],[23,0,481,580,13,0,gold],
    [13,0,616,502,12,0,night],[10,0,616,502,10,0,aqua],[23,0,616,502,7,0,aqua],
    [16,0,344,620,12,0,gold,'x 99'],[10,3,158,536,23,90,gold],[23,3,158,536,18,90,gold],
    [16,5,499,734,32,0,snow,'PLAY AGAIN']
  ]}
]

const shapes=new Map()
function plot(c,d){
  if(!shapes.has(d))shapes.set(d,new Path2D(d))
  c.fill(shapes.get(d),'evenodd')
}

// Die-cut Cyrillic lettering, not canvas fonts: the letterforms and their
// counters are identical on every phone and when reconstructed by a LAN peer.
const lettering={
  С:'M2 0H8V2.6H3.5L2.7 3.4V8.6L3.5 9.4H8V12H2L0 10V2Z',
  Е:'M0 0H8V2.6H2.7V4.7H7.2V7.1H2.7V9.4H8V12H0Z',
  Л:'M3.3 0H8V12H5.3V2.7H5L2.8 12H0Z',
  А:'M3.2 0H6L9.1 12H6.3L5.8 9.6H3.3L2.7 12H0ZM3.8 7.3H5.4L4.6 3.7Z',
  Д:'M2.8 0H9V9.4H10V14H7.6V12H2.5V14H0V9.4H1.1ZM3.7 9.4H6.3V2.6H4.9Z'
}
const doorScript=[['С',0],['Е',9.5],['Л',19],['А',28.5],['Д',42],['А',53.5],['Л',64],['А',73.5]]
function selaDala(c,color){
  c.save()
  // Light backing for dark inks; dark plum backing for bright inks.
  const dark=(color>>16)*.2126+(color>>8&255)*.7152+(color&255)*.0722<115
  c.fillStyle='#ff4c85'
  plot(c,'M-49 10L-42 -8L-34 -11H49L44 5L39 10H17L12 13H-27L-23 10Z')
  c.fillStyle=dark?'#fff1d2':'#21132c'
  plot(c,'M-49 6L-43 -9L-35 -12H49L44 3L39 8H16L12 10H-20L-17 8H-45Z')
  c.fillStyle=dark?'#ad1a54':'#ffb852'
  plot(c,'M-42 -10L-31 -14H-9L-13 -12H-33ZM20 5H40L37 7H17Z')
  c.fillStyle=inkHex(color)
  c.translate(-40.5,-8.4)
  c.transform(1,0,-.17,1,0,0)
  for(const [letter,x] of doorScript){
    c.save();c.translate(x,0);plot(c,lettering[letter]);c.restore()
  }
  c.restore()
}

// Normalized 100-unit motifs. Paths are authored locally. Peers supply a
// motif index and numeric parameters only, never markup or drawing code.
export function mark(c,id,color,label){
  c.fillStyle=inkHex(color)
  const disc=(x,y,r)=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
  switch(id){
    case 0:
      c.save()
      c.beginPath();c.arc(0,0,49,0,Math.PI*2);c.clip()
      c.fillRect(-50,-50,100,47)
      for(let j=0;j<6;j++)c.fillRect(-50,j*8,100,6-j*.68)
      c.restore()
      break
    case 1:plot(c,'M6 -50H47L6 -8H35L-45 50L-9 5H-36Z');break
    case 2:plot(c,'M-50 9L50 -8L13 5H-5L27 -2ZM-47 13L4 6L-7 11Z');break
    case 3:
      c.save()
      for(let n=0;n<5;n++){
        plot(c,'M0 -7C-17 -11 -28 -32 -8 -49L0 -41L7 -49C24 -39 21 -20 0 -7Z')
        c.rotate(Math.PI*.4)
      }
      c.restore();disc(0,0,4)
      break
    case 4:
      for(let j=0;j<3;j++)for(let i=j%2;i<10;i+=2)c.fillRect(i*10-50,10*j-15,10.05,10.05)
      break
    case 5:plot(c,'M-50 7Q-5 -3 13 1Q22 2 50 -11Q27 3 12 4Q-4 0 -50 7ZM-27 6Q14 2 27 5Q7 5 -34 9Z');break
    case 6:plot(c,'M-50 -11C-22 -13 -27 -1 -3 -12Q-15 -4 -24 -5C-3 6 8 -9 36 -7Q19 -7 11 -1C29 -5 33 2 50 0C11 10 18 -4 -4 5Q19 3 26 12C-6 3 -12 16 -30 8Q-27 12 -23 13L-50 9Z');break
    case 7:plot(c,'M-28 -44H26L46 -25L40 -2L17 11L31 43H6L-12 0H10L21 -8L22 -21H-12L-34 43H-50ZM-6 -15H14L3 -6H-10Z');break
    case 8:plot(c,'M50 -39L35 -5L46 9L24 8L1 34L8 9L-50 18L13 -3L-29 -6L21 -12Z');break
    case 9:plot(c,'M-50 9L-17 -9H-10L-27 1H5L31 -9L19 0L50 -3L14 9ZM-32 0L-16 -5L-24 0Z');break
    case 10:
      c.beginPath();c.arc(0,0,50,0,Math.PI*2);c.arc(0,0,43,0,Math.PI*2);c.fill('evenodd');break
    case 11:c.fillRect(-50,-3,100,3.8);c.fillRect(-50,2,100,1);break
    case 12:plot(c,'M-50 24L-7 -30L9 -10L17 -19L50 24H-30L4 -1L-7 -16ZM-9 15H31L17 -5Z');break
    case 13:disc(0,0,50);break
    case 14:plot(c,'M0 -50L42 0L0 50L-42 0ZM0 -29L-22 0L0 29L22 0ZM0 -16L9 0L0 16L-9 0Z');break
    case 15:c.fillRect(-50,-5,100,10);break
    case 17: // Curl with a hollow crest
      plot(c,'M-50 24Q-20 23 -15 -3C-9 -30 16 -45 39 -17Q23 -24 20 -13Q42 -12 47 4Q38 -3 32 0Q35 8 44 14Q27 14 20 3C10 1 4 25 21 29Q-10 38 -50 24ZM-27 25Q-10 17 -8 3Q-7 19 -19 25ZM0 28Q-6 14 6 2Q-1 16 6 28Z')
      disc(38,-26,4);disc(27,-38,3);disc(0,-29,2);break
    case 18: // Windblown palm
      plot(c,'M-14 49Q8 10 -6 -16Q-11 13 -25 16L-22 -8L-26 -3L-25 -14Q-39 -8 -48 4Q-48 -22 -12 -24Q-34 -26 -45 -18Q-33 -42 -7 -28Q-5 -44 10 -50Q9 -37 2 -30C21 -42 37 -41 47 -22L30 -28L33 -24L10 -25Q39 -22 38 7L24 -5L22 -2L16 -11L13 -8L2 -20Q16 14 -1 49Z')
      break
    case 19:
      plot(c,'M14 -46A47 47 0 1 0 44 16Q17 33 -4 7Q-22 -17 14 -46ZM27 -37L31 -23L45 -19L31 -16L27 -2L23 -16L9 -19L23 -23Z');break
    case 20:
      plot(c,'M0 -13Q-7 -35 -16 -37Q-8 -35 0 -21Q8 -35 16 -37Q7 -35 0 -13L-3 -8Q-28 -38 -50 -32Q-50 8 -25 6Q-43 22 -23 44L-21 27Q-7 26 -3 8L0 28L3 8Q7 26 21 27L23 44Q43 22 25 6Q50 8 50 -32Q28 -38 3 -8ZM-12 -4Q-37 -2 -39 -23Q-20 -17 -12 -4ZM12 -4Q37 -2 39 -23Q20 -17 12 -4ZM-9 5Q-11 21 -25 18ZM9 5Q11 21 25 18Z')
      disc(-28,-13,4);disc(28,-13,4);break
    case 21:
      plot(c,'M-50 5H-21L-9 -7H28V-5H-8L-20 7H-50ZM-47 10H-17L-8 1H9L16 -6H19L10 3H-7L-16 12H-47ZM-5 9H15L27 -3H50V-1H28L16 11H-5Z')
      disc(28,-6,2.4);disc(-5,10,2.4);disc(-39,1,2.6);break
    case 22:
      plot(c,'M-50 11H50V9H46V-1H40V5H35V-7H31V-4H28V0H21V-9H19V-17H17V-9H15V4H10V-2H8V-6H2V-3H0V6H-5V1H-9V-10H-16V8H-19V-4H-23V3H-28V-1H-35V4H-40V-5H-43V7H-50ZM-14 -7H-12V1H-14ZM3 -3H5V2H3ZM-50 13H50V14H-50Z');break
    case 23:
      plot(c,'M-50 0L-13 -6L-32 -32L-6 -13L0 -50L6 -13L32 -32L13 -6L50 0L13 6L32 32L6 13L0 50L-6 13L-32 32L-13 6ZM0 -12L-7 0L0 12L7 0Z');break
    case 24:
      plot(c,'M-45 41Q-43 26 -26 26Q-11 26 -5 14Q-14 14 -21 20Q-21 11 -9 5Q-39 -13 -14 -34Q6 -50 32 -32Q48 -17 35 -2Q34 -9 23 -10Q23 3 14 7Q14 -9 1 -11Q16 26 -22 30Q-21 47 -35 49L-30 33ZM-16 -23Q-22 -9 -6 -2Q-13 -9 -16 -23ZM12 -37Q4 -29 14 -19Q-2 -26 12 -37Z')
      c.beginPath();c.arc(27,-24,5,0,Math.PI*2);c.arc(27,-24,2.4,0,Math.PI*2);c.fill('evenodd');break
    case 25:
      plot(c,'M-50 5Q-28 1 -14 -10H50L39 -5H0L34 -4L22 1H-8L17 2L5 7H-16L-1 8L-21 13Z');break
    case 26:
      plot(c,'M-48 18Q-16 13 -5 -33L10 -13L29 -36L26 -11L48 -26L30 19H-42ZM-20 12L-4 -14L-3 5L18 -16L9 9L34 -11L24 13ZM-36 24H30L26 32H-43Z');break
    case selaDalaMark:selaDala(c,color);break
    case 16:
      c.save()
      c.font='italic 900 60px Arial, sans-serif'
      c.textBaseline='middle'
      c.textAlign='center'
      const scale=100/Math.max(1,c.measureText(label).width)
      c.scale(scale,limit(scale,.12,1))
      c.fillText(label,0,3)
      c.restore()
      break
  }
}

function lay(c,layer,f){
  const [id,face,cx,cy,size,angle,color,label]=layer
  const [x,y,w,h]=panes[f]
  const mirror=face===0&&f===2
  c.save()
  c.beginPath()
  c.rect(x+1,y+1,w-2,h-2)
  c.clip()
  c.translate(x+(mirror?1000-cx:cx)*w*.001,y+cy*h*.001)
  c.rotate(angle*(mirror?-1:1)*Math.PI/180)
  const factor=w*size/10000
  c.scale(mirror&&id!==typeMark&&id!==selaDalaMark?-factor:factor,factor)
  mark(c,id,color,label)
  c.restore()
}

export function paintSheet(canvas,layers,start=0,end=layers.length,under,over){
  const c=canvas.getContext('2d')
  c.clearRect(0,0,atlasSize,atlasSize)
  if(under)c.drawImage(under,0,0)
  for(let i=start;i<end;i++){
    const entry=layers[i]
    if(entry[1]===0){lay(c,entry,1);lay(c,entry,2)}
    else lay(c,entry,entry[1])
  }
  if(over)c.drawImage(over,0,0)
}

// Collection cards crop exactly the left pane. Mirrored, roof and end-cap
// ink cannot enter it because every lay is clipped inside its own pane.
export function paintLeftCover(canvas,layers){
  const c=canvas.getContext('2d')
  c.clearRect(0,0,canvas.width,canvas.height)
  for(const entry of layers)if(entry[1]===0||entry[1]===1)lay(c,entry,1)
}

export function canvasSheet(layers){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=atlasSize
  if(layers)paintSheet(canvas,layers)
  return canvas
}
