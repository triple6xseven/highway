import {DataTexture,LinearFilter,LinearMipmapLinearFilter,RepeatWrapping,RGBAFormat,SRGBColorSpace} from 'three'

// Stylized shorelines in degrees, authored for a low-resolution space view.
// No image download. Keeping the surface in a local DataTexture also makes
// offline first launch and the emulated WebGL smoke test use the same planet.
const shapes=[
  [[-168,62],[-165,69],[-152,72],[-136,69],[-124,73],[-108,72],[-96,73],[-77,70],[-62,62],[-65,54],[-58,52],[-61,45],[-72,46],[-78,40],[-76,34],[-81,25],[-89,29],[-97,26],[-99,20],[-93,17],[-85,21],[-83,15],[-76,9],[-80,8],[-90,14],[-101,19],[-109,23],[-114,30],[-124,42],[-126,50],[-136,58],[-147,60],[-154,58]],
  [[-83,10],[-74,12],[-63,10],[-57,6],[-51,4],[-49,0],[-36,-5],[-35,-9],[-39,-17],[-42,-22],[-47,-26],[-53,-35],[-62,-40],[-65,-49],[-71,-54],[-74,-49],[-76,-41],[-73,-31],[-71,-18],[-79,-8],[-81,2]],
  [[-73,78],[-62,83],[-31,83],[-19,79],[-18,73],[-25,68],[-34,62],[-45,60],[-54,66],[-64,70]],
  [[-82,72],[-77,76],[-89,82],[-105,81],[-115,76],[-111,74],[-95,77],[-91,73]],
  [[-22,64],[-20,67],[-15,67],[-13,64]],
  [[-11,51],[-7,55],[-5,58],[-2,56],[1,51]],
  [[-10,52],[-11,55],[-7,56],[-6,52]],
  [[-10,36],[-6,44],[-1,46],[-5,48],[3,52],[8,55],[6,58],[11,63],[19,70],[26,71],[31,67],[31,60],[27,57],[34,56],[38,60],[42,68],[55,69],[62,73],[83,73],[91,76],[105,76],[111,73],[126,73],[144,72],[159,72],[172,68],[179,67],[179,62],[168,60],[163,57],[156,62],[151,60],[151,55],[142,53],[140,47],[135,42],[129,43],[127,39],[123,39],[121,32],[120,26],[111,22],[109,16],[105,9],[104,4],[100,6],[99,14],[97,16],[93,21],[92,22],[88,21],[84,18],[79,9],[77,8],[73,16],[68,23],[59,25],[57,22],[53,25],[51,26],[47,30],[43,36],[40,39],[32,41],[29,40],[25,36],[22,40],[18,39],[14,45],[11,45],[13,39],[7,44],[4,43],[0,42],[-4,36]],
  [[-17,14],[-15,23],[-8,29],[-5,36],[3,37],[10,37],[11,33],[19,31],[26,32],[33,31],[35,28],[39,19],[43,13],[51,11],[47,3],[42,-4],[41,-12],[35,-22],[34,-25],[26,-34],[19,-34],[15,-28],[12,-17],[13,-11],[8,-4],[2,4],[-5,5],[-9,6]],
  [[34,29],[43,30],[49,29],[57,24],[57,18],[48,13],[44,12],[40,16],[38,23]],
  [[48,-13],[50,-15],[49,-25],[45,-26],[44,-22],[46,-17]],
  [[111,-24],[115,-20],[122,-18],[129,-14],[138,-17],[141,-12],[144,-14],[147,-20],[151,-24],[154,-29],[151,-37],[145,-40],[141,-38],[137,-35],[130,-31],[124,-32],[115,-36],[113,-32]],
  [[130,-4],[136,-2],[142,-3],[147,-7],[152,-10],[144,-10],[140,-7],[134,-7]],
  [[96,5],[101,3],[105,-4],[107,-7],[103,-5],[100,-2]],
  [[108,1],[110,5],[116,7],[119,4],[116,-4],[111,-4]],
  [[117,17],[121,20],[123,14],[124,11],[123,6],[120,10]],
  [[130,33],[135,35],[139,36],[141,42],[145,45],[144,42],[142,39],[138,35],[133,32]],
  [[167,-45],[174,-38],[177,-36],[178,-39],[175,-43],[170,-47]],
  [[-180,62],[-174,65],[-170,66],[-172,63],[-180,61]]
].map(points=>({points,minX:Math.min(...points.map(([x])=>x)),maxX:Math.max(...points.map(([x])=>x)),
  minY:Math.min(...points.map(([,y])=>y)),maxY:Math.max(...points.map(([,y])=>y))}))

export function earthLand(lon,lat){
  if(lat < -73+3*Math.sin(lon*Math.PI/45)+2*Math.cos(lon*Math.PI/27))return true
  for(const {points,minX,maxX,minY,maxY} of shapes){
    if(lon<minX||lon>maxX||lat<minY||lat>maxY)continue
    let inside=false
    for(let i=0,j=points.length-1;i<points.length;j=i++){
      const [x,y]=points[i],[X,Y]=points[j]
      if((y>lat)!==(Y>lat)&&lon<(X-x)*(lat-y)/(Y-y)+x)inside=!inside
    }
    if(inside)return true
  }
  return false
}

export function paintEarth(width=384,height=192){
  const area=new Uint8Array(width*height),rgba=new Uint8Array(width*height*4)
  const phi=(x,n)=>x/n*Math.PI*2
  for(let y=0;y<height;y++)for(let x=0;x<width;x++)
    area[y*width+x]=+earthLand(360*(x+.5)/width-180,180*(y+.5)/height-90)
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=y*width+x,n=i*4,a=phi(x,width),b=phi(y,height),lat=180*(y+.5)/height-90
    const l=area[i],coast=area[y*width+(x+1)%width]+area[y*width+(x+width-1)%width]+
      area[Math.min(height-1,y+1)*width+x]+area[Math.max(0,y-1)*width+x]
    const terrain=.48*Math.sin(a*7+b*12)+.27*Math.cos(a*16-b*9)+.25*Math.sin(a*31+b*23)
    const frost=Math.max(0,(Math.abs(lat)-55)*.018)+(lat>42?.16*Math.max(0,terrain):0)
    const sand=Math.max(0,1-Math.abs(lat-24)/19)*(.65+.25*Math.sin(a*2-1.6))
    const cloud=Math.max(0,Math.sin(a*6+b*10+1.6*Math.sin(a*4-b*9))*.52+
      Math.sin(a*14-b*15)*.27+Math.cos(a*19+b*36)*.21-.48)
    let r,g,z
    if(l){
      r=58+96*sand+64*frost+18*terrain
      g=113+28*sand+63*frost+23*terrain
      z=79+15*sand+78*frost+16*terrain
    }else{
      r=22+coast*8+23*frost+6*terrain
      g=72+coast*15+23*frost+17*terrain
      z=139+coast*9+22*frost+16*terrain
    }
    const haze=.38*cloud
    rgba.set([r+(233-r)*haze,g+(243-g)*haze,z+(252-z)*haze,255],n)
  }
  return rgba
}
export function earthTexture(){
  const width=384,height=192
  const map=new DataTexture(paintEarth(width,height),width,height,RGBAFormat)
  map.colorSpace=SRGBColorSpace
  map.wrapS=RepeatWrapping
  map.magFilter=LinearFilter
  map.minFilter=LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}
