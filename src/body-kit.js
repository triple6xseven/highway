// Four independent two-bit slots. Browser profiles never carry geometry.
export const bodySlots=[
  ['Front','Stock','Chin','Blade','Attack'],
  ['Skirts','Stock','Satin','Arrow','Sprint'],
  ['Arches','Stock','Carbon','Flare','Rally'],
  ['Rear','Stock','Sport','Venom','Jet']
]
export const kitValue=x=>Number.isInteger(x)&&x>=0&&x<=255?x:0
export const partAt=(code,slot)=>(kitValue(code)>>(slot*2))&3
export const fitPart=(code,slot,part)=>(kitValue(code)&~(3<<(slot*2)))|(part<<(slot*2))

// Calculate from the body alone. Ignore the mirrors, spoilers and wheels.
// This accounts for individual shoulder flares, including the open rod.
function measure(base){
  if(base.userData.sills)return base.userData.sills
  const p=base.attributes.position
  let front=.962,rear=.988,waist=.88,nose=2.16,tail=2.2
  for(let i=0;i<p.count;i++){
    const y=p.getY(i)
    if(y<.075||y>.73)continue
    const x=Math.abs(p.getX(i)),z=p.getZ(i)
    if(z<-1.02&&z>-1.73)front=Math.max(x,front)
    if(z>1.02&&z<1.73)rear=Math.max(x,rear)
    if(y<.32){
      if(z>-.87&&z<.87)waist=Math.max(x,waist)
      nose=Math.max(nose,-z)
      tail=Math.max(tail,z)
    }
  }
  return base.userData.sills={front,rear,waist,nose,tail}
}

// Append the kit once on a change, keeping the stock shape untouched. A
// different wheel colour can tint the inlays without rebuilding the kit.
function combine(base,parts){
  const g=new base.constructor()
  for(const name in base.attributes){
    const a=base.attributes[name],b=parts.attributes[name]
    const joined=new a.constructor(a.array.length+b.array.length,a.itemSize,a.normalized)
    joined.array.set(a.array)
    joined.array.set(b.array,a.array.length)
    g.setAttribute(name,joined)
  }
  const n=base.index.count,offset=base.attributes.position.count
  const index=new base.index.constructor(n+parts.index.count,1)
  index.array.set(base.index.array)
  for(let j=0;j<parts.index.count;j++)index.array[n+j]=offset+parts.index.array[j]
  g.setIndex(index)
  g.computeBoundingSphere()
  return g
}

export function tailoredBody(base,code,shape,{Panels,paint,alloy,black,carbon,silver,trim}){
  if(!kitValue(code))return base
  const {front,rear,nose,tail,waist}=measure(base),rod=shape===30
  const p=new Panels()
  const chin=partAt(code,0),skirt=partAt(code,1),flair=partAt(code,2),diffuser=partAt(code,3)
  const stripe=alloy(.74,.37),body=paint(.94,.54),edge=paint(1.17,.65)
  const shade=trim(0x28213c,.17)
  for(const s of [-1,1]){
    if(chin){
      const z=-(nose+[0,.045,.077,.098][chin]),w=rod?.598:front-.042
      // An air dam wraps the apron. The raised ends turn into dive planes.
      const arc=[[0,.01,0],[.45,0,0],[.83,.078,.01],[.993,.223,.037],[1.014,.416,.074]]
      p.sweep(arc.map(([x,d,y])=>{
        const pt=(a,b,c)=>[s*(w*x+a*x),y+b,z+c+d]
        return [pt(-.08,.199,.23),pt(-.015,.15,.059),pt(.026,.139,.014),
          pt(.024,.121,0),pt(.013,.094,.009),pt(-.104,.094,.22)]
      }),[chin===1?body:shade,chin===2?carbon:edge,chin===1?carbon:stripe,carbon,black])
      if(rod){
        p.box(black,s*.241,.229,z+.286,.071,.15,.476)
        p.box(silver,s*.243,.244,z+.084,.038,.111,.084)
      }
      if(chin===3){
        const x=s*(w+.026)
        for(let i=0;i<2;i++){
          const y=.18+.067*i
          p.quad(carbon,[x*.79,y,z+.118],[x*1.03,y+.026,z+.158],
            [x*1.045,y+.116,z+.41],[x*.86,y+.064,z+.35])
        }
        const a=[x*1.029,.142,z+.125],b=[x*1.032,.164,z+.089]
        const c=[x*1.056,.306,z+.378],d=[x*1.041,.173,z+.452]
        p.quad(carbon,a,b,c,d)
        p.quad(stripe,b,[x*1.033,.178,z+.096],[x*1.057,.316,z+.371],c)
      }
    }
    if(skirt){
      const wide=skirt===3?.106:.058
      const root=rod?.708:waist-.122
      const sections=[[-.981,.026,.03],[-.81,0,.81],[-.57,.002,.96],[.42,.004,1],[.77,.044,1],[.964,.113,.62]]
      p.sweep(sections.map(([z,r,q])=>{
        const w=waist+wide*q,drop=rod?.132:0
        const pt=(x,y)=>[s*x,y+drop,z]
        const rise=r*(skirt===2?1.67:1)
        return [pt(root,.22+rise),pt(w-.024,.188+rise),
          pt(w+.006,.149+rise*.44),pt(w+.011,.136+rise*.44),
          pt(w,.099+r*.38),pt(root,.101+r*.23)]
      }),[skirt===1?body:carbon,skirt===3?shade:edge,skirt===1?shade:stripe,carbon,black])
      if(skirt===3){
        for(let j=0;j<3;j++){
          const x=s*(waist+.102),y=rod?.26:.13,z=.38+.122*j
          p.quad(shade,[x,y,z],[x*1.053,y-.012,z+.019],[x*1.046,y+.074,z+.196],[x*.925,y+.071,z+.178])
        }
      }
    }
    if(flair){
      for(const z of [-1.38,1.38]){
        const baseWidth=z<0?front:rear,tall=rod&&z>0
        const w=baseWidth+[0,.038,.071,.079][flair]
        const skin=flair===1?carbon:flair===2?body:shade
        const arch=Array.from({length:15},(_,j)=>{
          const a=Math.PI*(j/14*1.21-.105)
          const point=(x,r)=>[s*x,.34+(r+(tall?.04:0))*Math.sin(a),z+r*Math.cos(a)]
          const crown=Math.cos(a)**2*.023
          return [point(baseWidth-.122,.442),point(w-.036-crown,.446),
            point(w-crown,.417),point(w-.005-crown,.392),point(baseWidth-.139,.389)]
        })
        p.sweep(arch,[skin,flair===2?edge:skin,flair===3?stripe:skin,black])
        for(const row of [arch[0],arch[14]])p.quad(skin,row[0],row[1],row[3],row[4])
        if(flair===3)for(let j=1;j<14;j+=3){
          const [x,y,z]=arch[j][2]
          p.quad(silver,[x,y+.014,z],[x,y,z+.014],[x,y-.014,z],[x,y,z-.014])
        }
      }
    }
    if(diffuser){
      const depth=[0,.024,.044,.062][diffuser]
      const w=rod?.625:rear
      const lip=[[0,.008,0],[.44,.016,.004],[.59,.188,.002],[.84,.184,.01],[.977,.242,.077]]
      p.sweep(lip.map(([x,d,r])=>{
        const pt=(y,z)=>[s*x*w,y+r,tail+depth+z-d]
        return [pt(.102,-.421),pt(.174,-.089),pt(.164,-.018),pt(.136,0),pt(.09,-.058),pt(.098,-.421)]
      }),[black,diffuser===2?body:shade,diffuser===1?carbon:stripe,carbon,black])
      const count=diffuser===1?2:diffuser===2?3:4
      for(let j=0;j<count;j++){
        const x=w*(.46*(j+.45)/count),z=tail+depth-.145
        const fin=(dx,h,d)=>[s*(x+dx),h,z+d]
        p.sweep([-.013,.013].map(dx=>[fin(dx,.161,-.196),fin(dx,.064,-.074),
          fin(dx,.067,.117),fin(dx,.13,.177),fin(dx,.171,.156)]),[black,black,diffuser===3?stripe:shade,carbon])
        for(const dx of [-.013,.013]){
          p.quad(shade,fin(dx,.161,-.196),fin(dx,.064,-.074),fin(dx,.067,.117),fin(dx,.13,.177))
        }
      }
      if(diffuser===3)for(const d of [0,.064]){
        const x=s*(w-.074+d)
        p.quad(carbon,[x,.098,tail-.164],[x,.114,tail-.012],[x*.985,.268,tail-.187],[x*.866,.22,tail-.43])
      }
    }
  }
  return combine(base,p.geometry())
}
