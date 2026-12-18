// One transparent 512-square atlas for the entire car. Coordinates are
// thousandths of the selected print area. Layers are stored back to front.
// [motif, face, x, y, width %, angle degrees, sRGB, optional type]
export const motifs=['Horizon','Flash','Raptor','Blossom','Race flag','Comet','Flames','Monogram','Shooting star','Vector','Ring','Stripes','Peak','Number disc','Diamond','Band','Type']
export const faces=['Both','Left','Right','Top','Nose','Tail']
export const inkColors=[0xfdf6ee,0x151026,0xf43a70,0xff8844,0xffd24b,0x20ffd9,0x4794ff,0xa273ff]
export const typeMark=motifs.length-1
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
  ]}
]

const shapes=new Map()
function plot(c,d){
  if(!shapes.has(d))shapes.set(d,new Path2D(d))
  c.fill(shapes.get(d),'evenodd')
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
  c.scale(mirror&&id!==typeMark?-factor:factor,factor)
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

export function canvasSheet(layers){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=atlasSize
  if(layers)paintSheet(canvas,layers)
  return canvas
}
