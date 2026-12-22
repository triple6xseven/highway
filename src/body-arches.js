// Each entry is fitted to the actual garage chassis, not its handling donor.
// name, construction, flare (cm), outline exponent, rear flare bias (cm).
const designs=[
  ['V12 Air Bridge','vent',6.9,.94,.9], ['Club Rivet','rivet',5.9,.83,.5],
  ['Trans-Am Shoulder','bolt',8,.69,.8], ['Gravel Fold','rally',6.8,.72,.2],
  ['Coachline Return','bead',4.8,1.08,.7], ['Stratos Relief','vent',7.9,.92,1],
  ['Knife-Lip Fenders','edge',5.4,.99,1], ['Barchetta Lips','bead',4.1,1.25,1.8],
  ['Col de Neige','rally',7.3,.57,.6], ['Grand Tour Bead','bead',5.3,1.19,.4],
  ['Endurance Extraction','vent',8.4,.79,.8], ['Pillarless Trim','bead',5,.97,.4],
  ['Tsukuba Bolt-Ons','bolt',8,.47,1.2], ['Baja Rock Guards','utility',8,.61,1.1],
  ['Touring Sirocco','edge',5.5,.87,1], ['VHS Step Arches','bolt',6.8,.58,.4],
  ['Longtail Gills','vent',7.6,1.04,1.4], ['Harbour Rolled Lips','bead',4.4,1.24,1.4],
  ['Ice Stage Guards','rally',7.6,.68,.4], ['Monza Shadow Lip','edge',6.1,.89,1],
  ['Summit Split Relief','vent',9.1,.71,.3], ['Nightline Bead','bead',4.7,1.05,1],
  ['Ebisu Dished Rivets','rivet',7.1,.55,1], ['Sierra Rock Guards','utility',8.3,.5,1.3],
  ['Overnight Shoulders','edge',5.8,.78,.6], ['Spectral Fold','edge',6.7,.58,1.1],
  ['Transept Vents','vent',7.7,.85,1.5], ['Oval Seam Flares','rivet',7.8,.73,1.1],
  ['Skyfin Step Flares','bolt',7.3,.67,1.6], ['Quarter-Mile Bulge','bolt',8.9,.66,1.4],
  ['Cycle Guard Crown','cycle',3.3,1.16,1.8], ['Touring Box Flares','bolt',7.6,.54,1.5],
  ['Depot Repair Arches','utility',5.8,.82,1.4]
]
export const archNames=Object.freeze(designs.map(([label])=>label))

export function signatureArches(p,variant,{front,rear},{body,edge,stripe,shade,carbon,black,silver}){
  const [,kind,cm,section,bias]=designs[variant],rod=kind==='cycle'
  const race=kind==='vent',trail=kind==='rally'||kind==='utility'
  const period=kind==='bead'||rod,bolt=kind==='rivet'||kind==='bolt'
  const sections=kind==='utility'?12:period?18:16
  for(const s of [-1,1])for(const end of [-1,1]){
    const z0=end*1.38,base=end<0?front:rear
    const width=base+(cm+(end>0?bias:0))*.01
    const rad=end>0&&rod?.481:.453
    const rise=period?.045:trail?.103:race?.096:.074
    const coord=(a,x,r)=>{
      // Flatten the shoulder on box-bodied cars without shrinking the
      // physical wheel opening. The limits are independent of wheel stance.
      const nz=Math.cos(a),ny=Math.sin(a)
      const curve=k=>Math.sign(k)*Math.abs(k)**section
      return [s*x,.34+(r+(end>0&&rod?.018:0))*(ny<0?ny:curve(ny)),z0+(r+.013)*curve(nz)]
    }
    const aFor=i=>Math.PI*(-.083+1.166*i/sections)
    const rows=Array.from({length:sections+1},(_,i)=>{
      const a=aFor(i),u=i/sections,shoulder=Math.sin(Math.PI*u)**.7
      const w=width-(1-shoulder)*(period?.022:.039)
      const notch=variant===32&&s===1&&end===-1?Math.max(0,1-Math.abs(u-.43)*9)*.018:0
      return [coord(a,base-.11,rad+rise*.83),coord(a,w-.042,rad+rise),
        coord(a,w-notch,rad+rise*.45),coord(a,w-.002-notch,rad+.013),
        coord(a,w-.017,rad),coord(a,base-.087,rad)]
    })
    const face=trail?carbon:kind==='rivet'?shade:body
    const seam=kind==='edge'||race?stripe:period?silver:edge
    p.sweep(s<0?rows:[...rows].reverse(),[face,edge,seam,shade,black])
    for(const j of [0,sections]){
      const r=rows[j]
      const cap=(j===0)===(s>0)
      const a=[r[0],r[1],r[2],r[3]],b=[r[0],r[3],r[4],r[5]]
      p.quad(face,...(cap?a:a.reverse()))
      p.quad(shade,...(cap?b:b.reverse()))
    }
    if(bolt||trail){
      const picks=kind==='rivet'?[2,5,8,11,14]:kind==='bolt'?[2,6,10,14]:[2,Math.floor(sections/2),sections-2]
      for(const i of picks){
        const [x,y,z]=rows[i][2],h=kind==='utility'?.014:.009
        const x1=x+s*.003
        const face=[[x1,y+h,z],[x1,y,z+h],[x1,y-h,z],[x1,y,z-h]]
        p.quad(kind==='utility'?edge:silver,...(s<0?face:face.reverse()))
      }
    }
    if(race){
      // Three metallic louvre edges follow the opening, on the outside
      // of the painted strip instead of crossing the wheel surface.
      const order=end<0?[3,4,5]:[sections-5,sections-4,sections-3]
      for(const i of order){
        const [x,y,z]=rows[i][2],dx=s*.003
        const l=[[x+dx,y-.016,z-end*.026],[x+dx,y-.003,z+end*.015],
          [x+dx,y+.009,z+end*.019],[x+dx,y-.002,z-end*.022]]
        p.quad(carbon,...(s===end?l:l.reverse()))
      }
    }
  }
}
