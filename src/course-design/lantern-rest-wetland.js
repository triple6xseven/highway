// A quiet night under the headlights, not a second lighting system. These
// station-authored profiles are the distant and middle silhouettes of Lantern
// Rest; the road and traffic never query them. All art goes through the
// existing opaque section batch. No trees are planted in front of landmarks.
const pineInk=[0x243633,0x35473f,0x455b52], alderInk=[0x233d38,0x38594b,0x597362]
const roots=0x342f2b,slate=0x3e4b47,pale=0x61736a,rush=0x657861
export const lanternWetlandInk=Object.freeze({silt:0x323d38, bank:0x424e42, peat:0x4b594b, upland:0x344946, horizon:0x203636})

// Stands wrap the outside of curves, pull back at the tea house and covered
// gallery, then return after the wet crossing. Numbers are [entry, exit, side,
// near/mid/far tree rows, height gain]. Keep no wall of identical silhouettes.
const stands=[
  [18,332,-1,[18,33,57],1.13],[48,234,1,[19,39,68],1.07],
  [242,492,1,[32,51,74],.87],[328,480,-1,[20,38,61],1.04],
  [466,810,1,[19,37,63],1.03],[512,672,-1,[19,36,57],.88],
  [968,1174,1,[19,38,64],1.08],[1002,1280,-1,[21,38,65],.99],
  [1182,1468,1,[21,42,70],1.03],[1206,1500,-1,[19,35,59],1.05],
  [1812,2056,1,[22,40,63],1],[1808,2192,-1,[18,35,58],1.09],
  [2062,2372,1,[23,46,71],.90],[2180,2390,-1,[18,35,59],1.08]
]
// Each shoulder is physically tied back to the existing cliff at 13 m.
// This also gives trees a measured planting plane (not a floating base).
const banks=[
  [0,810,-1,1.05],[0,818,1,.92],[962,1512,-1,1.09],[968,1488,1,.91],
  [1512,1760,-1,.73],[1760,2400,-1,1.10],[1840,2400,1,.80]
]
const depth=[14,23,36,54,77,104], tones=[0x384944,0x4a5b50,0x43574c,0x364b46,0x2d443e,0x213633]
const pools=[[6,91,-1,-5.7],[70,164,1,-9.6],[105,173,-1,-10.0]]
const poolDepth=[14,17.4,19.5,23.4,28.5,33.6,36.8,40.5,54,77,104]
const dryPoolInk=[0x384944,0x405249,0x49584b,0x4a5b50,0x455945,0x43574c,0x3a5349,0x364b46,0x364b46,0x2d443e,0x213633]
const wetPoolInk=[0x384944,0x464a3c,0x797662,0x516a60,0x304c52,0x425f60,0x5b5949,0x3b4d43]
const ease=t=>t*t*(3-2*t)
const lerp=(a,b,t)=>a+(b-a)*t
const clamp=t=>Math.max(0,Math.min(1,t))
const curve=(s,k)=>.59*Math.sin(s*.023+k*.9)+.32*Math.cos(s*.053-k*2.7)
function blendInk(a,b,t){
  let rgb=0
  for(const shift of [16,8,0])rgb|=Math.round(lerp((a>>shift)&255,(b>>shift)&255,t))<<shift
  return rgb
}
const entryPool=(s,k)=>pools.find(([a,b,side])=>side===k&&a<=s&&s<=b)
const fullness=([a,b],s)=>ease(clamp((s-a)/12))*ease(clamp((b-s)/14))

export function* paintLanternWetlandSteps(first,end,width,api,slope,tarn,shoreEdge,pause){
  const {anchor,v,tri,box,routePoint,isTunnel}=api
  const origin={}
  const quad=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d)}
  const point=(x,y,z,ink,shade)=>v(x/width,y,z,ink,shade)
  const at=s=>{anchor(s);routePoint(s,0,origin)}
  const rockRows=[[-.48,-.38],[.13,-.54],[.52,-.22],[.44,.36],[-.12,.51],[-.54,.12]]
  function rock(x,y,z,w,h,d,m){
    const A=[],B=[]
    for(let i=0;i<6;i++){
      const [a,b]=rockRows[i],lean=k=>Math.sin(i*3.2+m+k)
      A[i]=point(x+w*a,y-.22,z+d*b,slate,.65+.12*(i%3))
      B[i]=point(x+w*(a*.59+lean(0)*.05),y+h*(.62+lean(1)*.19),z+d*(b*.67+lean(2)*.08),i%3?pale:slate,.76+.12*(i%2))
    }
    const crown=point(x+w*.07,y+h*.89,z+d*.08,pale,.82)
    for(let i=0;i<6;i++){const j=(i+1)%6;quad(A[i],A[j],B[j],B[i]);tri(B[i],B[j],crown)}
  }
  function ground(b,s,x){
    const [a,z,k,relief]=b,t=ease(clamp((s-a)/29))*ease(clamp((z-s)/36)),wave=curve(s,k)
    const y=[slope(14,width)-.032,-8.5+(7.1+wave*1.6)*t,-10.4+(13.2+wave*5.2)*relief*t,
      -13.6+(21+wave*7.9)*relief*t,-17.4+(25.8+wave*8.4)*relief*t,-24+11.5*t]
    let i=1
    while(i<depth.length-1&&x>depth[i])i++
    return lerp(y[i-1],y[i],clamp((x-depth[i-1])/(depth[i]-depth[i-1])))
  }
  // Reuse every boundary row. Frames on either side of a 120 m stream seam
  // issue identical vertices, even when the terrain layer starts mid-chunk.
  function ribbon(a,z,spacing,row){
    const start=Math.max(first,a),stop=Math.min(end,z)
    if(stop<=start)return
    let prev=row(start)
    for(let s=start;s<stop;){
      s=Math.min(stop,a+(Math.floor((s-a)/spacing)+1)*spacing)
      const next=row(s)
      for(let j=1;j<next.length;j++)quad(prev[j-1],prev[j],next[j],next[j-1])
      prev=next
    }
  }
  // Shallow bog bowls flank the first two bends. The same row defines the
  // flattened pool and its raised, broken shore rather than laying a second
  // face over a slope. Appearance and position coincide at a stream join.
  function poolProfile(bank,s){
    const k=bank[2],pool=entryPool(s,k),t=pool?fullness(pool,s):0,wetY=pool?pool[3]-origin.y:0
    const swell=Math.sin(s*.087+k*.35),scallop=Math.cos(.117*s+k*1.9)
    const across=[14,16.9+.66*swell,19.0+.95*swell,22.2+1.41*swell,27.7+1.81*swell,33.2+2.2*scallop,36.1+1.60*scallop,41.1,54,77,104]
    const heights=[0,wetY+1.52+scallop*.38,wetY+.32+swell*.24,wetY,wetY,wetY,wetY+.87+scallop*.41,wetY+2.38+scallop*.51]
    return poolDepth.map((d,i)=>{
      const x=lerp(d,across[i],t),dry=ground(bank,s,d),wet=heights[i]
      const y=i===0||i>7?dry:lerp(dry,wet,t)
      const color=wetPoolInk[i]?blendInk(dryPoolInk[i],wetPoolInk[i],t):dryPoolInk[i]
      return {x,y,color}
    })
  }
  function plantedY(bank,s,x){
    if(bank[0]!==0||s>=180||!entryPool(s,bank[2]))return ground(bank,s,x)
    const row=poolProfile(bank,s)
    let i=1
    while(i<row.length-1&&x>row[i].x)i++
    const a=row[i-1],b=row[i]
    return lerp(a.y,b.y,clamp((x-a.x)/(b.x-a.x)))
  }
  for(const bank of banks){
    const [a,z,k]=bank
    if(pause?.())yield
    if(a===0)ribbon(0,180,8,s=>{at(s);return poolProfile(bank,s).map(({x,y,color},i)=>point(k*x,y,0,color,1+.12*Math.sin(s*.27+i*1.8)**2))})
    ribbon(a===0?180:a,z,12,s=>{at(s);return depth.map((x,i)=>point(k*x,ground(bank,s,x),0,tones[i],.86+.11*Math.sin(s*.041+i*1.1)**2))})
  }
  function snag(x,y,z,h,k){
    const taper=(a,b,w,ink)=>{
      const row=(p,r)=>[point(p[0]-r,p[1],p[2]-r*.66,ink,.68),point(p[0]+r,p[1],p[2]-r*.66,ink,.86),
        point(p[0]+r,p[1],p[2]+r*.66,ink,1.08),point(p[0]-r,p[1],p[2]+r*.66,ink,.87)]
      const l=row(a,w),r=row(b,w*.44)
      for(let j=0;j<4;j++)quad(l[j],l[(j+1)%4],r[(j+1)%4],r[j])
    }
    const wood=0x5a554a
    const a=[x,y-.62,z],b=[x+k*.51,y+h*.52,z+.54],c=[x+k*.93,y+h,z+1.20]
    taper(a,b,.40,wood);taper(b,c,.19,wood)
    for(const [t,dx,dz] of [[.35,-1.92,-.92],[.57,2.1,1.3],[.74,-1.42,.77]]){
      const j=[x+k*t,y+h*t,z+t]
      taper(j,[j[0]+k*dx,j[1]+h*.22,j[2]+dz],.136,wood)
    }
    for(let i=0;i<4;i++){
      const p=i*Math.PI*.5+.17
      taper([x,y+.56,z],[x+2.15*Math.cos(p),y-.18,z+1.64*Math.sin(p)],.149,0x494138)
    }
  }
  // Trunks are tapered and face-varying. Near trees have low branches and
  // buttresses; far trees are two broad silhouettes in the same mesh.
  // A tree's angular profile is identical at every tier. Keep two index
  // rows local to this section; a suspended neighbouring build cannot alias them.
  const rings=[new Int32Array(5),new Int32Array(5)],angles=new Float64Array(25)
  function tree(x,y,z,h,w,lean,key,row,wet=false){
    const bark=wet?0x493f3b:roots,palette=wet?alderInk:pineInk,step=key*.71,twist=key*.85
    const profile=count=>{
      for(let i=0,k=0;i<count;i++,k+=5){
        const a=i/count*Math.PI*2+twist,b=(i+.45)/count*Math.PI*2+twist
        angles[k]=Math.cos(a);angles[k+1]=Math.sin(a);angles[k+2]=1+.22*Math.sin(step+i*2.3)
        angles[k+3]=Math.cos(b);angles[k+4]=Math.sin(b)
      }
    }
    const treeRing=(out,cx,cy,cz,r,count,ink,strength)=>{
      for(let i=0,k=0;i<count;i++,k+=5)out[i]=point(cx+r*angles[k]*angles[k+2],cy,
        cz+r*angles[k+1]*angles[k+2]*.77,ink?ink[i%ink.length]:bark,strength*(.76+.18*(i%3)))
    }
    const [root,stump]=rings
    profile(4)
    treeRing(root,x,y-.75,z,w*.16,4,null,.88)
    treeRing(stump,x+lean*.27,y+h*.36,z+.26,w*.078,4,null,1.24)
    for(let i=0;i<4;i++){const j=(i+1)%4;quad(root[i],root[j],stump[j],stump[i])}
    if(row===0){
      for(let i=0;i<3;i++){
        const a=i*2.094+twist,d=w*(wet?.73:.45),ex=x+Math.sin(a)*d,ez=z+Math.cos(a)*d
        tri(point(x,y+h*.10,z,bark,1.10),point(ex,y-.47,ez,bark,.62),point(x+.36*Math.cos(a),y-.50,z+.33*Math.sin(a),bark,.79))
      }
    }
    const tiers=row===2?2:3,n=row===2?4:5
    if(n!==4)profile(n)
    for(let t=0;t<tiers;t++){
      const b=y+h*((wet?.40:.24)+.20*t),top=y+h*(.71+t*.147),r=w*(1-.227*t)
      const lower=root
      treeRing(lower,x+lean*(t+.8)*.21,b,z+.17*t,r,n,palette,.80+t*.045)
      const apex=point(x+lean*(t+1)*.30,top,z+.41*t,palette[2],.80+t*.05)
      for(let i=0;i<n;i++){
        const q=(i+1)%n,k=i*5
        const ridge=point(x+lean*.36+r*.59*angles[k+3],b+h*.105,z+r*.61*angles[k+4],palette[(i+1)%3],.93+t*.035)
        tri(lower[i],lower[q],ridge);tri(lower[i],ridge,apex);tri(ridge,lower[q],apex)
      }
    }
  }
  function grass(x,y,z,h,m){
    for(let i=0;i<4;i++){
      const d=(i-1.5)*.37,s=.8+.30*Math.sin(m+i*1.3),b=y-.14
      const a=point(x+d,b,z+i*.15,rush,.49),c=point(x+d+.19,b,z+i*.15-.18,rush,.82)
      const t=point(x+d+.29*Math.sin(i+m),b+h*s,z+i*.15+.31,rush,1.15)
      tri(a,c,t)
    }
  }
  for(const [a,z,k,rows,size] of stands)for(let row=0;row<rows.length;row++){
    const step=[17,22,29][row],start=a+[0,7,13][row]
    for(let i=Math.max(0,Math.ceil((first-start)/step));start+i*step<Math.min(end,z);i++){
      const s=start+i*step
      if(isTunnel(s))continue
      const bank=banks.find(([a,z,side])=>side===k&&a<=s&&s<=z)
      if(!bank)continue
      if(pause?.())yield
      at(s)
      const key=i+row*7+Math.floor(a/21),x=rows[row]+Math.sin(key*2.14)*(row===0?1.5:row*2.6)
      const y=plantedY(bank,s,x),h=(10.9+.9*row+2.9*Math.sin(key*.94))*size
      if(row===0&&[18,86,99,137].includes(s))snag(k*x,y,0,h*.73,k)
      else tree(k*x,y,0,h,(2.50+.32*row+.32*Math.sin(key*1.4))*size,k*.89*Math.sin(key*.7),key,row)
      if(row===0){
        const out=x+.75,newY=plantedY(bank,s,out)
        grass(k*out,newY,2.1,1.55,key)
        if(i%2===0)rock(k*(out+1.6),plantedY(bank,s,out+1.6),-1.9,3.8,1.37,2.8,key)
      }
    }
  }

  // Offsets are deliberately unbalanced: a broken foreground on the left,
  // then muddy water and the reeds are revealed once past the keeper's porch.
  for(const [s,k,x,h] of [[14,-1,18.1,2.8],[29,-1,21.1,3.8],[48,-1,18.2,2.7],[66,-1,19.6,3.5],
    [79,1,18.3,2.9],[92,1,20.3,3.2],[106,1,19.2,3.8],[125,1,22.1,3.6],
    [116,-1,18.5,3.3],[137,-1,21.4,3.7],[157,-1,18.8,2.9]])if(first<=s&&s<end){
    if(pause?.())yield
    at(s)
    const slot=banks.find(([a,,side])=>a===0&&side===k),y=plantedY(slot,s,x)
    grass(k*x,y,-.92,h,s)
    grass(k*(x+.83),plantedY(slot,s,x+.83),2.75,h*.83,s+3)
    if(s%2===0)rock(k*(x-1.6),plantedY(slot,s,x-1.6),-1.9,3.4,1.21,3.26,s)
  }

  // The tarn has a broken, muddy near rim, reed coves below the deck, and
  // layered willow/alder silhouettes on higher mud islands and the far bank.
  // Vertices sit in world space at the flat water level (not the race grade).
  const {from,to,height}=tarn,{silt,bank,peat,upland,horizon}=lanternWetlandInk
  const rim=s=>shoreEdge(s)+.8
  const gap=s=>Math.sin((s-from)*.042)*.55+Math.sin((s-from)*.019+1.8)*.45
  const basin=s=>62+gap(s)*7.4
  const tide=s=>ease(clamp((s-from)/20))*ease(clamp((to-s)/28))
  const farGround=(s,x)=>{
    const start=basin(s),r=clamp((x-start)/38),t=tide(s)
    return height+(-.24+(1.6+(3.8+gap(s)*2.1)*t)*Math.sin(r*Math.PI*.72))
  }
  if(pause?.())yield
  ribbon(from,to,10,s=>{
    at(s)
    const x=rim(s),y=height-origin.y,t=tide(s),g=gap(s)
    return [point(9.0,Math.max(y+1.9,Math.min(-8.1,y+13.8)),0,upland,.69),point(x-4.1,y+(2.68+g*1.26)*t,0,bank,.72),
      point(x-.8,y+(.44+g*.67)*t,0,peat,.81),point(x+1.38,y-.11,0,silt,.92)]
  })
  ribbon(from,to,12,s=>{
    at(s)
    const x=basin(s),y=height-origin.y
    return [point(x-2.7,y-.10,0,silt,.89),point(x+1.5,farGround(s,x+1.5)-origin.y,0,bank,.92),
      point(x+14,farGround(s,x+14)-origin.y,0,peat,.87),point(x+32,farGround(s,x+32)-origin.y,0,upland,.83),
      point(x+47,y+1.72*tide(s),0,horizon,.82)]
  })
  // Closely spaced features cluster at bends/coves rather than underneath
  // every metre of bridge. Mid islands remain back from the skiff channel.
  // On two tarn islands the three little conifers read as a single triangle
  // from the bridge. Use their existing budget for one wind-split willow.
  // Unequal crown lobes and drooping tips leave the water open underneath.
  function islandWillow(x,y,lean){
    const wood=0x5d554c,dark=0x35463f,sage=0x617b65
    function limb(a,b,r,R){
      const ring=(v,r)=>[[1,.68],[-.65,.91],[-.78,-.77],[.76,-.83]].map(([c,d],i)=>
        point(x+v[0]+c*r,y+v[1],v[2]+d*r,wood,.68+i*.105))
      const A=ring(a,r),B=ring(b,R)
      for(let i=0;i<4;i++){const j=(i+1)%4;quad(A[i],A[j],B[j],B[i])}
    }
    const root=[0,-.8,0],knuckle=[lean*1.9,8,1.3],fork=[lean*.7,13.3,-.4]
    limb(root,knuckle,1.18,.72);limb(knuckle,fork,.72,.44)
    for(const [dx,dy,z,r] of [[-5.3,17.1,-.8,5.6],[1.5,20.8,3.8,6.1],[6.4,16.9,-2.5,4.8]]){
      const X=lean*dx,top=[X,dy,z],base=[lean*(dx*.51+.5),dy-5.9,z*.69]
      limb(fork,base,.43,.27);limb(base,top,.29,.12)
      const rim=[],crown=point(x+X+.7*lean,y+dy+2.55,z-.6,sage,.88)
      for(let j=0;j<6;j++){
        const a=(j+.33*dx)*Math.PI/3,cs=Math.cos(a),sn=Math.sin(a)
        rim.push(point(x+X+cs*r,y+dy-.8+1.18*sn,z+sn*r*.72,j%3===1?sage:dark,.88+.047*j))
      }
      for(let j=0;j<6;j++){
        const a=(j+.33*dx+.42)*Math.PI/3
        const tip=point(x+X+Math.cos(a)*r*.87,y+dy-3.1-(j%3)*1.13,z+Math.sin(a)*r*.65,dark,.72)
        const n=rim[(j+1)%6]
        tri(rim[j],n,crown);tri(rim[j],tip,n)
      }
    }
  }
  const islands=[[1539,43,9,13],[1603,41,9,21],[1665,51,8,17],[1742,42,9,15],[1807,31,9,14]]
  for(const [s,x,w,d] of islands)if(first<=s&&s<end){
    at(s)
    const floor=height-origin.y
    const mound=point(x,floor+1.34,0,peat,1.02),r=[]
    for(let i=0;i<8;i++){
      const a=i*Math.PI*.25,f=.79+.23*Math.sin(s*.13+i*2)
      r[i]=point(x+w*Math.cos(a)*f,floor-.13,d*Math.sin(a)*f,silt,.91)
    }
    for(let i=0;i<8;i++)tri(r[i],r[(i+1)%8],mound)
    const willow=s===1539||s===1742
    if(willow)islandWillow(x,floor+.65,s===1539?-1:1)
    for(const [i,z] of [[0,-3.5],[1,1.5],[2,5.1]]){
      const side=x+(i-1)*1.76,y=floor+.77
      if(!willow)tree(side,y,z,8.5+i*1.53,2.24+i*.23,.49*Math.sin(i+s),i+s,1,true)
      grass(x+i*1.6,floor+.25,z+2,1.8,s+i)
    }
    rock(x-w*.59,floor+.08,1.9,w*.33,1.32,3.9,s)
  }
  for(const [a,z,spacing] of [[1494,1603,16],[1626,1743,19],[1765,1836,14]])
    for(let s=a,i=0;s<z;s+=spacing,i++)if(first<=s&&s<end){
      at(s)
      const x=basin(s)+8+(i%3)*7.5
      tree(x,farGround(s,x)-origin.y,0,11.8+2.82*Math.sin(i*3.2+s),2.56+(i%3)*.74,.34*Math.sin(i*.72),i+s,2,true)
    }
  for(const [a,z] of [[1504,1570],[1606,1701],[1732,1828]])for(let s=a,i=0;s<z;s+=11,i++)if(first<=s&&s<end){
    at(s)
    const y=height-origin.y,x=rim(s)-1.4+.68*Math.sin(i*.67)
    grass(x,y+.34,0,1.43+.58*Math.sin(i*1.7)**2,i)
    grass(x+3.1,y+.21,3.35,1.38,i+2)
    if(i%2===0)rock(x-1.2,y+.91,-3.3,3.5,1.05,2.58,i+s)
  }
}
