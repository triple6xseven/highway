import {kitValue,partAt,signaturePart,workshopPart} from './body-kit-code.js'
import {stampTidalAero,workshopNames} from './tidal-aero.js'
import {signatureFront,frontNames} from './body-front.js'
import {coachworkSills,sillNames} from './coachwork-sills.js'
import {signatureArches,archNames} from './body-arches.js'
import {appendCoachRear,rearNames} from './body-rear.js'
import {signatureWing,wingNames} from './coachwork-wing.js'
export {workshopNames}
export {kitValue,partAt,fitPart,signaturePart,signatureKit,workshopPart} from './body-kit-code.js'

// Keep the factory and legacy option ordering. Model-specific pieces are
// labeled separately and encoded by body-kit-code.js.
export const bodySlots=[
  ['Front','Stock','Chin','Blade','Attack'],
  ['Skirts','Stock','Satin','Arrow','Sprint'],
  ['Arches','Stock','Carbon','Flare','Rally'],
  ['Rear','Stock','Sport','Venom','Jet'],
  ['Wing','Stock','None','Lip','GT','Twin']
]
const signatureNames=[frontNames,sillNames,archNames,rearNames,wingNames]
const signatureMeshes=[signatureFront,coachworkSills,signatureArches,appendCoachRear,signatureWing]
export const signatureName=(variant,slot)=>signatureNames[slot]?.[variant]??''

// Calculate from the body alone. Ignore the mirrors, spoilers and wheels.
// This accounts for individual shoulder flares, including the open rod.
export function measureBodyKit(base){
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
function combine(base,parts,replaceWing){
  const g=new base.constructor()
  // Append the builder's packed prefix straight into the final attributes.
  // A temporary kit mesh would copy all four buffers and compute bounds for
  // a body that is never drawn. Neither published mesh borrows scratch.
  const append=(name,buffer)=>{
    const a=base.attributes[name],count=parts.count*a.itemSize
    const joined=new a.constructor(a.array.length+count,a.itemSize,a.normalized)
    joined.array.set(a.array)
    joined.array.set(buffer.subarray(0,count),a.array.length)
    g.setAttribute(name,joined)
  }
  append('position',parts.data.positions)
  append('normal',parts.data.normals)
  append('finish',parts.data.finishes)
  const offset=base.attributes.position.count,cuts=replaceWing?base.userData.wingCuts:null
  let n=base.index.count
  if(cuts)for(let i=0;i<cuts.length;i+=2)n-=cuts[i+1]-cuts[i]
  const index=new base.index.constructor(n+parts.used,1)
  let read=0,write=0
  if(cuts)for(let i=0;i<cuts.length;i+=2){
    index.array.set(base.index.array.subarray(read,cuts[i]),write)
    write+=cuts[i]-read
    read=cuts[i+1]
  }
  index.array.set(base.index.array.subarray(read),write)
  for(let j=0;j<parts.used;j++)index.array[n+j]=offset+parts.data.indices[j]
  parts.recycle()
  g.setIndex(index)
  g.computeBoundingSphere()
  return g
}

// Trunk height at the two mounting rails, in cm in model order. A hatch
// places the lip on the roof edge instead of the glass, a pickup on the gate.
const deck=[80,90,90,96,80,77,80,70,91,75,77,83,83,97,92,83,87,74,95,70,81,88,78,100,87,80,83,89,80,97,73,93]
const lip=[80,91,90,81,81,80,79,68,90,73,76,81,82,113,91,83,86,72,94,68,80,86,77,116,87,80,82,89,80,97,68,92]

function rearWing(p,shape,style,{body,edge,stripe,shade,carbon,black,silver}){
  const rod=shape===30,pickup=shape===13||shape===23,hatch=shape===3
  const root=rod?.455:.54,foot=(pickup?lip:deck)[shape]*.01,z=pickup?2.09:2.035
  const twin=style===4,span=rod?.831:twin?1.048:.992
  for(const s of [-1,1]){
    if(style===2){
      const h=hatch?1.31:lip[shape]*.01,w=rod?.595:hatch?.754:.874,tail=hatch?1.777:2.125
      // Paint wraps over the ducktail, leaving a thin exposed carbon edge.
      const rows=[0,.41,.76,.93,1].map(u=>{
        const pt=(y,d)=>[s*u*w,h+y*(1-.41*u**4)+.01*u*u,tail+d-.078*u**4]
        return [pt(-.06,-.165),pt(.023,-.082),pt(.112,.107),pt(.106,.13),pt(.055,.105),pt(-.045,-.012),pt(-.06,-.165)]
      })
      p.sweep(rows,[body,edge,carbon,body,body,black])
      const end=rows.at(-1)
      p.quad(body,end[0],end[1],end[4],end[5])
      p.quad(edge,end[1],end[2],end[3],end[4])
      continue
    }
    const height=foot+(twin?.45:.31),back=z+(hatch?.218:.098)
    p.box(black,s*root,foot-.017,z,.116,.084,pickup?.076:.178)
    p.box(stripe,s*root,foot+.022,z,.083,.018,pickup?.063:.145)
    const rib=x=>[[s*x,foot,z-.047],[s*x,height-.014,back-.126],
      [s*x,height+.01,back+.05],[s*x,foot,z+.045]]
    const a=rib(root-.019),b=rib(root+.019)
    p.sweep([a,b],[silver,black,stripe])
    p.quad(shade,...a)
    p.quad(carbon,...b)
    const foil=(y,d,k,upper)=>{
      const rows=[0,root/span,.83,.94,1].map(u=>{
        const pt=(h,r)=>[s*u*span,y+h*k+.048*u**4,back+d+r*k-.09*u*u]
        return [pt(-.02,-.16),pt(.011,-.176),pt(.042,.041),pt(.067,.141),pt(.044,.15),pt(-.02,-.16)]
      })
      p.sweep(rows,[stripe,upper?body:carbon,upper?edge:shade,upper?stripe:body,black])
    }
    foil(height,0,1,false)
    if(twin)foil(height+.131,.052,.77,true)
    const fence=x=>{
      const pt=(h,r)=>[s*x,height+h,back+r]
      return [pt(-.059,-.273),pt(twin?.221:.126,-.158),pt(twin?.273:.163,.154),pt(-.018,.085)]
    }
    const l=fence(span-.013),r=fence(span+.013)
    p.sweep([l,r],[shade,edge,stripe])
    p.quad(carbon,...l)
    p.quad(body,...r)
    const f=s*(span+.015),band=(y,d)=>[f,height+y,back+d]
    p.quad(stripe,band(.001,-.203),band(.015,-.2),band(.086,.098),band(.065,.092))
  }
}

export function tailoredBody(base,code,shape,{Panels,paint,alloy,black,carbon,silver,trim},variant=shape){
  if(!kitValue(code))return base
  const dimensions=measureBodyKit(base),{front,rear,nose,tail,waist}=dimensions,rod=shape===30
  const p=new Panels()
  const chin=partAt(code,0),skirt=partAt(code,1),flair=partAt(code,2),diffuser=partAt(code,3)
  const stripe=alloy(.74,.37),body=paint(.94,.54),edge=paint(1.17,.65)
  const shade=trim(0x28213c,.17), finishes={body,edge,stripe,shade,carbon,black,silver}
  const wing=partAt(code,4)
  if(code>=0x1000){
    const fitted=[chin,skirt,flair,diffuser,wing]
    signatureMeshes.forEach((build,slot)=>{
      if(fitted[slot]===signaturePart(slot))build(p,variant,dimensions,finishes)
    })
  }
  if(chin===workshopPart)stampTidalAero(p,0,variant,dimensions,finishes)
  if(diffuser===workshopPart)stampTidalAero(p,3,variant,dimensions,finishes)
  for(const s of [-1,1]){
    if(chin&&chin<signaturePart(0)){
      const z=-(nose+[0,.045,.077,.098][chin]),w=rod?.598:front-.042
      // An air dam wraps the apron. The raised ends turn into dive planes.
      const arc=[[0,.01,0],[.45,0,0],[.83,.078,.01],[.993,.223,.037],[1.014,.416,.074]]
      p.sweep(arc.map(([x,d,y])=>{
        // The GTR’s deep outer return sits just in front of its steered
        // tyre. Shorten only the hidden mounting flange at the last corner;
        // the visible lip and every other chassis keep their silhouette.
        const outerMount=shape===31&&x>1
        const pt=(a,b,c)=>[s*(w*x+a*x),y+b,z+c+d]
        return [pt(-.08,.199,outerMount?.073:.23),pt(-.015,.15,.059),pt(.026,.139,.014),
          pt(.024,.121,0),pt(.013,.094,.009),pt(-.104,.094,outerMount?.063:.22)]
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
    if(skirt&&skirt<signaturePart(1)){
      const wide=skirt===3?.106:.058
      const root=rod?.708:waist-.122
      const sections=[[-.981,.026,.03],[-.81,0,.81],[-.57,.002,.96],[.42,.004,1],[.77,.044,1],[.964,.113,.62]]
      // Drop the right-hand accessory sill locally beneath both GTR tips.
      // The untouched run before/after the notch retains the kit's depth.
      const sideExit=shape===31&&s===1
      if(sideExit)sections.splice(4,1,[.465,.009,1],[.754,.042,1],[.816,.060,.91])
      p.sweep(sections.map(([z,r,q])=>{
        const w=waist+wide*q,drop=rod?.132:0
        const underPipes=sideExit&&z>=.465&&z<=.754
        const pt=(x,y)=>[s*x,underPipes ? .099+.33*(y-.099) : y+drop,z]
        const rise=r*(skirt===2?1.67:1)
        return [pt(root,.22+rise),pt(w-.024,.188+rise),
          pt(w+.006,.149+rise*.44),pt(w+.011,.136+rise*.44),
          pt(w,.099+r*.38),pt(root,.101+r*.23)]
      }),[skirt===1?body:carbon,skirt===3?shade:edge,skirt===1?shade:stripe,carbon,black])
      if(skirt===3){
        for(let j=0;j<3;j++){
          const x=s*(waist+.102),y=rod?.26:.13,z=.38+.122*j
          const h=v=>sideExit ? .099+.5*(v-.099) : v
          p.quad(shade,[x,h(y),z],[x*1.053,h(y-.012),z+.019],[x*1.046,h(y+.074),z+.196],[x*.925,h(y+.071),z+.178])
        }
      }
    }
    if(flair&&flair<signaturePart(2)){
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
    if(diffuser&&diffuser<signaturePart(3)){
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
  if(wing>=2&&wing<signaturePart(4))rearWing(p,shape,wing,finishes)
  return combine(base,p,wing!==0)
}
