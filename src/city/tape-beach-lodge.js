// Tape Beach, behind the middle Sunset Flight shelter. Bind the architecture
// to this address rather than to an unstable index in the obstacle table.
const blue=0x465575,plaster=0xcabda9,concrete=0x978c83,cedar=0xab7961
const reveals=0x515164,frame=0x45495b,sea=0x487477,shade=0x354858
export function paintTapeLodge(mesh,b){
  if(b.kind!=='house'||Math.abs(b.x-87.19)>.08||Math.abs(b.z-563.57)>.08)return false
  const {x,y,z,w,d,top}=b
  const l=x-w/2,r=x+w/2,n=z-d/2,s=z+d/2,street=y+6
  const quad=(a,b,c,d,ink)=>mesh.quad(a,b,c,d,ink)
  // The old solid and roof outline stay put. Replace the two walls seen
  // from the beach, rather than drawing coplanar decoration over a box.
  quad([l,y,n],[r,y,n],[r,top,n],[l,top,n],blue)
  quad([r,y,n],[r,y,s],[r,top,s],[r,top,n],blue)
  for(const height of [y,top])quad([l,height,n],[l,height,s],[r,height,s],[r,height,n],blue)

  // Two recessed loggias open toward the water, with a shorter return
  // around the corner. Deep cedar soffits, solid sills and wide panes
  // read from the road without signs, glowing windows or a texture sheet.
  function wall(at,length,start,end,inks){
    const sheet=(a,b,h,t,ink,inset=0)=>quad(at(a,h,inset),at(b,h,inset),at(b,t,inset),at(a,t,inset),ink)
    sheet(0,length,y,street+1.05,concrete)
    // The bathhouse's glazed tide frieze continues around the corner.
    // Recess its backing by a few centimetres so the glazed silhouettes
    // have real depth without protruding beyond the traced west wall.
    sheet(0,length,street+1.05,street+4.4,0x35485e,.08)
    const front=inks.length===3,sun=start+.55*(end-start),radius=1.42,water=street+1.94
    if(front)for(let i=0;i<4;i++){
      const left=-1+i/2,right=-1+(i+1)/2
      const rim=q=>water+radius*Math.sqrt(Math.max(0,1-q*q))
      // First/last endpoints retain a small visible lip above the water.
      quad(at(sun+left*radius,water-.11,.048),at(sun+right*radius,water-.11,.048),
        at(sun+right*radius,rim(right),.048),at(sun+left*radius,rim(left),.048),0xc68368)
    }
    const crest=front?[.30,.60,.24,.49,.30]:[.30,.61,.30]
    for(let i=0;i<crest.length-1;i++){
      const pitch=length/(crest.length-1),u=i*pitch,v=(i+1)*pitch
      quad(at(u,street+1.05,.03),at(v,street+1.05,.03),at(v,street+1.46+crest[i+1],.03),
        at(u,street+1.46+crest[i],.03),0x6ba29f)
    }
    let last=street+4.4
    for(let i=0;i<2;i++){
      const lo=street+5.9+i*6.05,hi=lo+3.75
      const depth=.52
      sheet(0,length,last,lo-.40,plaster)
      sheet(0,length,lo-.40,lo,concrete)
      sheet(0,start,lo,hi,plaster)
      sheet(end,length,lo,hi,plaster)
      quad(at(start,lo,0),at(end,lo,0),at(end,lo,depth),at(start,lo,depth),concrete)
      quad(at(start,hi,depth),at(end,hi,depth),at(end,hi,0),at(start,hi,0),cedar)
      for(const edge of [start,end])quad(at(edge,lo,0),at(edge,lo,depth),at(edge,hi,depth),at(edge,hi,0),reveals)
      const span=(end-start)/inks.length
      for(let j=0;j<inks.length;j++){
        const a=start+j*span,b=j===inks.length-1?end:a+span
        sheet(a,b,lo,hi,inks[(j+i)%inks.length],depth)
        if(j) sheet(a-.09,a+.09,lo,hi,frame,depth-.08)
        if(front&&j===0){
          // A pair of angled cedar screens keeps the afternoon sun off
          // this bay; neighbouring panes stay open, not a repeated grid.
          for(const fraction of [.35,.66]){
            const u=a+span*fraction
            quad(at(u-.16,lo,.07),at(u+.18,lo,.47),at(u+.18,hi,.47),at(u-.16,hi,.07),cedar)
          }
        }
      }
      last=hi
    }
    sheet(0,length,last,top-.62,plaster)
    sheet(0,length,top-.62,top,cedar)
  }
  wall((u,h,depth)=>[l+depth,h,n+u],d,3.8,d-1.05,[sea,shade,0x697b7d])
  wall((u,h,depth)=>[l+u,h,s-depth],w,.86,w*.48,[shade,sea])
  return true
}
