// Layout 3: Neon district is a real street through a valley, not painted
// lane decoration. All coordinates are canonical road metres; every tower
// is clearance-tested against the THREE physical roads before stamping.
const ink={basalt:0x211c42,glass:0x263855,plinth:0x3c3157,chrome:0x91aabf,rose:0xff83c4,cyan:0x65ecee,violet:0xa995df,roof:0x4c4875}
const motif=[ink.cyan,ink.rose,ink.violet]
const clearance=(profile,s,x,w,d)=>{
  for(let t=s-d*.5-3;t<=s+d*.5+3;t+=3){
    for(const lane of profile(t))if(x+w*.5+1.6>lane.min&&x-w*.5-1.6<lane.max)return false
  }
  return true
}
export function* paintNeonSteps(first,end,api,pause){
  const {anchor,p,tri,quad,block,prism,glow,profile,isSeparated,terrain}=api
  const face=(a,b,c,d,paint,shade=1)=>quad(p(...a,paint,shade),p(...b,paint,shade),p(...c,paint,shade),p(...d,paint,shade))
  function hotel(s,x,w,h,d,phase){
    anchor(s)
    const floor=terrain(s,x),light=motif[phase%3],letter=motif[(phase+1)%3]
    // Stepped foundation engages the hill rather than resting on a slab.
    prism(x,floor-.16,0,w+2.2,1.3,d+2,.45,ink.basalt,ink.plinth)
    const low=floor+.6,high=low+h,edge=d*.5
    prism(x,low+h*.40,0,w,h*.80,d,.42,ink.basalt,ink.glass)
    prism(x,high-h*.10,0,w*.76,h*.26,d*.80,.30,ink.glass,ink.roof)
    prism(x,high+.28,0,w*.86,.34,d*.84,.20,ink.chrome,light)
    prism(x,high+1.15,0,w*.52,1.45,d*.52,.24,ink.basalt,ink.roof)
    const streetSide=x<profile(s)[1].center?1:-1
    // Actual alternating recessed vertical facade bays, with illuminated
    // glazing only on selected floors. No transparent alpha overdraw.
    const cols=w>9?5:3,floors=Math.max(3,Math.floor(h*.55/1.82))
    for(const sign of [-1,1]){
      const z=sign*(edge+.035),front=sign===1
      face([x-w*.44,low+1.1,z],[x+w*.44,low+1.1,z],[x+w*.44,high-h*.24,z],[x-w*.44,high-h*.24,z],ink.glass,.88)
      for(let j=0;j<=cols;j++){
        const X=x-w*.44+w*.88*j/cols
        block(X,low+h*.35,z,.12,h*.58,.17,ink.chrome,.65)
      }
      for(let floorIndex=0;floorIndex<floors;floorIndex++){
        const Y=low+1.8+floorIndex*1.73
        for(let j=0;j<cols;j++){
          const X=x-w*.44+w*.88*(j+.5)/cols
          const color=(phase*13+j*5+floorIndex*3)%7<4?((j+floorIndex)%4===0?letter:0x81b3d2):0x182439
          const Z=z+sign*.085,W=w*.68/cols*.5
          face([X-W,Y-.275,Z],[X+W,Y-.275,Z],[X+W,Y+.275,Z],[X-W,Y+.275,Z],color,front?1:.86)
        }
        block(x,Y-.53,z,w*.88,.12,.16,ink.plinth)
      }
      block(x,low+.55,z,w*.74,.28,.36,light,.8)
    }
    const sideX=x+streetSide*(w*.5+.04)
    // Street-facing glass has actual geometry and deep horizontal ledges.
    for(let i=0;i<floors;i++){
      const Y=low+1.8+i*1.73
      for(let k=0;k<3;k++){
        const Z=-d*.35+d*.35*k
        const X=sideX+streetSide*.06,D=d*.125
        face([X,Y-.275,Z-D],[X,Y-.275,Z+D],[X,Y+.275,Z+D],[X,Y+.275,Z-D],(i+k+phase)%5<3?light:0x172b46,.84)
      }
      block(sideX,Y-.5,0,.24,.14,d*.77,ink.chrome,.58)
    }
    const X=x+streetSide*(w*.5+.26)
    block(X,low+h*.75,0,.38,h*.35,.7,ink.basalt)
    block(X+streetSide*.25,low+h*.75,0,.09,h*.30,.56,light)
    // Roof crown with a distinctly shaped neon sign, not just windows.
    const y=high+2.1,r=w*.23
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,b=a+Math.PI/4
      face([x+r*Math.cos(a),y+r*.50*Math.sin(a),0],[x+r*Math.cos(b),y+r*.50*Math.sin(b),0],
        [x+(r-.12)*Math.cos(b),y+(r*.50-.12)*Math.sin(b),0],[x+(r-.12)*Math.cos(a),y+(r*.50-.12)*Math.sin(a),0],light)
    }
    glow(x,high+.45,0,light,2.4)
  }
  function arcade(s,x,side,w,d,phase){
    anchor(s);const y=terrain(s,x),light=motif[phase%3]
    block(x,y+.12,0,w+.8,.45,d+.8,ink.plinth)
    for(const k of [-1,1]){
      prism(x+k*w*.37,y+2.05,0,.6,3.8,.7,.08,ink.basalt,ink.chrome)
      block(x+k*w*.37,y+3.45,0,.84,.16,.9,light)
    }
    prism(x,y+3.95,0,w,1.15,d,.28,ink.glass,ink.roof)
    block(x,y+4.40,side*d*.5,w*.9,.12,.04,light)
    // Small illuminated kiosk and planter form a coherent arcade frontage.
    prism(x,y+.75,side*d*.24,w*.42,1.2,d*.23,.11,ink.basalt,ink.chrome)
    block(x,y+1.44,side*d*.24,w*.39,.10,d*.24,light)
    glow(x,y+3.68,side*d*.48,light,1.8)
  }
  for(let s=Math.floor(first/44)*44+19;s<end;s+=44){
    if(s<first||!isSeparated(s,1))continue
    const lane=profile(s)[1],part=Math.floor(s/44)
    // Across both streets a progressively higher Art Deco skyline; vary
    // height, bay count, roof motif and setbacks instead of repeated pylons.
    for(const side of [-1,1]){
      const size=part%4===0?13.5:part%3===0?9.5:8.0
      const x=lane.center+side*((lane.max-lane.min)*.5+size*.5+4.6+(part%3)*1.25)
      const depth=part%4===0?18:12.5
      if(!clearance(profile,s,x,size+2.4,depth+2.4))continue
      if((part+side)%5===0)arcade(s,x,side,size,depth,part)
      else hotel(s,x,size,part%4===0?32:17+(part%5)*3.3,depth,part+(side>0?2:0))
      if(pause?.())yield
    }
  }
  // Wayfinding frames over the central route only: open clearance ≥8.4 m,
  // small-scale trim instead of a wall. Never obstruct the shared plaza.
  for(const s of [500,630,1660,1810]){
    if(s<first||s>=end||!isSeparated(s,1))continue
    const lane=profile(s)[1],w=lane.max-lane.min,x=lane.center
    anchor(s)
    for(const k of [-1,1]){
      const X=x+k*(w*.5+1.7)
      if(clearance(profile,s,X,1.1,2.2)){
        prism(X,4.7,0,1.1,9.5,1.6,.15,ink.basalt,ink.chrome)
        block(X,6.6,0,1.15,2.8,.20,ink.cyan)
      }
    }
    block(x,9.5,0,w+4.0,.65,1.5,ink.glass)
    for(const k of [-1,1])block(x,9.5,k*.79,w+3.8,.12,.08,k<0?ink.rose:ink.cyan)
    if(pause?.())yield
  }
}
