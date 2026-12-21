import {lanternSlopeY} from './course-design/lantern-rest-forms.js'

// Lantern Rest's small, hand-laid landmarks use the ordinary shoulder
// triangle and lamp batches. Nothing here changes the course or collision.
const colours={
  granite:0x33394c,snow:0x888d9f,ice:0x656e88,
  coal:0x282233,plank:0x6c4a43,beam:0x52382f,cut:0x92624e,
  tin:0x51566a,trim:0x734741,amber:0xffae5b,ember:0xb76c45,paper:0xffc991
}

// Width uses the same lateral scale as paintLookouts. marks are
// [station in metres, side -1/+1, kiosk/kiln/gallery/benches].
export function paintLanternRestAssets(first,end,width,api,marks=[]){
  const {anchor,box,v,tri,glow,isTunnel}=api
  const C=colours
  let side=1
  // Author every landmark on the right, with a positive offset along
  // the course. Reflection is geom-only; the live terrain stays unchanged.
  const block=(x,y,z,w,h,d,c)=>box(side*x/width,y,z,w/width,h,d,c)
  const vertex=(x,y,z,c,t=1)=>v(side*x/width,y,z,c,t)
  const panel=(a,b,c,d,ink)=>{
    const A=vertex(...a,ink,.88),B=vertex(...b,ink),D=vertex(...d,ink,.91)
    if(!c)tri(A,B,D)
    else{
      const V=vertex(...c,ink,1.07)
      tri(A,B,V);tri(A,V,D)
    }
  }
  const lamp=(x,y,z,colour,size)=>glow(side*x/width,y,z,colour,size)
  const post=(x,z,h,thickness=.23)=>block(x,h*.5,z,thickness,h,thickness,C.beam)
  function roof(x,z,w,d,y,rise,ox=0){
    const L=x-w*.5,R=x+w*.5,Z=z-d*.5,U=z+d*.5,X=x+ox
    panel([L,y,Z],[X,y+rise,Z],[X,y+rise,U],[L,y,U],C.tin)
    panel([X,y+rise,Z],[R,y,Z],[R,y,U],[X,y+rise,U],C.granite)
    panel([L,y,Z],[R,y,Z],null,[X,y+rise,Z],C.coal)
    panel([R,y,U],[L,y,U],null,[X,y+rise,U],C.coal)
    // Narrow cold drifts just below the ridge and along the far eave.
    panel([X-.30,y+rise-rise*.30/(X-L)+.018,Z+.16],[X,y+rise+.018,Z+.16],
      [X,y+rise+.018,U-.16],[X-.30,y+rise-rise*.30/(X-L)+.018,U-.16],C.snow)
    panel([X,y+rise+.018,Z+.16],[X+.22,y+rise-rise*.22/(R-X)+.018,Z+.16],
      [X+.22,y+rise-rise*.22/(R-X)+.018,U-.16],[X,y+rise+.018,U-.16],C.ice)
    block(L,y-.075,z,.14,.18,d,C.beam)
    block(R,y-.075,z,.14,.18,d,C.beam)
  }

  function footing(x,z,w,d,top=-.30){
    // Sink the face into the lowest corner of this sloping shoulder,
    // with an allowance for road grade along the deck's length.
    const bottom=lanternSlopeY(x+w*.5,width)-.45-Math.abs(z)*.074
    block(x,(top+bottom)*.5,z,w,top-bottom,d,C.granite)
  }

  // First warm window appears immediately on the dark shoulder. The
  // gable faces approaching drivers; the porch faces the road, not the void.
  function keeper(){
    const x=14.1,z=0
    const wood=0x59483c,bronze=0xab6d40,window=0xffbb79
    block(x-.61,-.17,z,6.42,.40,9.3,C.granite)
    for(const a of [-2.62,1.67])for(const b of [-3.16,3.16])footing(x+a,b,1.42,1.32,-.35)
    block(x,1.60,0,4.59,3.1,6.55,wood)
    roof(x,z,5.86,7.44,3.19,1.46,.08)
    block(x+1.24,4.12,1.80,.69,2.18,.75,C.granite)
    block(x+1.24,5.12,1.80,.94,.18,1.04,C.coal)
    // Segmented paper lantern and lintel on the gable, not emissive terrain.
    block(x,2.34,-3.308,2.77,1.58,.12,C.beam)
    block(x,2.37,-3.378,2.49,1.32,.081,window)
    for(const d of [-.87,-.28,.28,.87])block(x+d,2.37,-3.43,.063,1.36,.091,C.beam)
    block(x,2.24,-3.44,2.57,.063,.071,C.beam)
    block(x,1.65,-3.49,2.81,.16,.34,bronze)
    block(x,3.42,-3.80,.56,.47,.12,C.cut)
    for(const p of [-2.33,2.33]){
      block(x+p,1.31,-3.34,.16,2.62,.17,C.beam)
      block(x+p,1.31,3.34,.16,2.62,.17,C.beam)
    }
    for(const d of [-3.5,0,3.5])post(x-3.18,d,2.47,.28)
    panel([x-2.27,2.89,-4.01],[x-3.72,2.30,-4.01],[x-3.72,2.30,4.01],[x-2.27,2.89,4.01],C.trim)
    block(x-3.72,2.25,0,.15,.13,8.05,bronze)
    block(x-2.37,1.73,.54,.12,1.25,3.84,C.paper)
    for(const d of [-1.40,-.72,.03,.77,1.51,2.26])block(x-2.47,1.74,d,.090,1.36,.077,C.beam)
    block(x-2.48,1.79,.52,.085,.081,4.03,C.beam)
    for(const d of [-2.63,2.89]){
      block(x-3.01,2.19,d,.20,.33,.23,C.paper)
      lamp(x-3.02,2.15,d,C.amber,.91)
    }
    for(let i=0;i<6;i++)block(x-3.02,.087,-3.53+i*1.41,.84,.16,1.25,i%2?C.cut:C.plank)
  }

  function kiosk(){
    const x=14.75,z=0
    block(x-.38,-.16,z,5.75,.34,6.65,C.granite)
    for(const a of [-2.11,1.66])for(const b of [-2.20,2.20])footing(x+a,b,1.04,1.09)
    block(x,1.34,z,4.18,2.50,5.08,C.plank)
    roof(x,z,4.84,5.92,2.73,.79,.43)
    for(const t of [-2.27,2.27])post(x-2.03,t,2.78)
    // Shutters face the road. Only the paper transom and the two
    // strings under the awning are warm; the shop itself is asleep.
    block(x-2.124,1.33,-.46,.17,1.28,2.84,C.coal)
    for(let i=0;i<8;i++)block(x-2.24,1.35,-1.69+i*.362,.09,1.08,.31,i&1?C.plank:C.cut)
    block(x-2.225,2.15,-.46,.12,.23,2.67,C.paper)
    block(x-2.28,.73,-.46,.27,.15,2.92,C.beam)
    panel([x-2.10,2.51,-2.62],[x-3.57,2.16,-2.62],
      [x-3.57,2.16,2.62],[x-2.10,2.51,2.62],C.trim)
    block(x-3.57,2.13,0,.10,.10,5.28,C.ember)
    for(const t of [-1.77,1.53]){
      post(x-3.48,t,2.16,.13)
      block(x-3.46,1.95,t,.17,.31,.17,C.paper)
      lamp(x-3.48,1.95,t,C.amber,.83)
    }
    block(x-2.51,.22,1.99,.53,.44,.60,C.beam)
    block(x-2.46,.49,2.08,.41,.13,.43,C.cut)
    block(x-.37,1.77,-2.61,1.53,.81,.07,C.coal)
    block(x-.37,1.78,-2.66,1.38,.67,.06,C.paper)
    for(const e of [-.72,-.15,.42])block(x+e,1.78,-2.71,.075,.73,.079,C.beam)
    for(let i=0;i<5;i++)block(x-2.7,.03,-2.85+i*1.4,.61,.12,1.26,i%2?C.plank:C.cut)
  }
  function kiln(){
    const x=14.2,z=0
    block(x,.04,z,4.83,.43,4.63,C.granite)
    footing(x,0,3.8,3.6,-.15)
    block(x,.35,z,4.20,.26,4.00,C.coal)
    for(let i=0;i<4;i++){
      const y=.86+i*.73,w=3.45-i*.63
      block(x,y,z,w,.73,w,i&1?C.beam:C.plank)
      block(x,y+.27,z,w+.19,.12,w+.21,C.tin)
      // Three faces have inset unlit ribs around a narrow amber slit.
      block(x-.5*w-.015,y-.015,z,.042,.20,w*.68,i&1?C.paper:C.amber)
      for(const d of [-1,1])block(x-.06,y-.015,z+d*(.5*w+.018),w*.62,.20,.045,i&1?C.ember:C.amber)
      for(const d of [-.26,0,.26])block(x-.5*w-.06,y,z+d*w,.046,.28,.036,C.beam)
    }
    const h=3.68,w=.93
    roof(x,z,w,1.15,3.54,.48)
    block(x,h,z,.23,.49,.25,C.paper)
    block(x,4.10,z,.17,.29,.17,C.coal)
    lamp(x-.41,2.00,z,C.amber,1.33)
  }
  function gallery(){
    const x=15.4,d=18.4
    block(x,-.20,0,5.9,.45,d,C.granite)
    for(const a of [-2.22,2.22])for(const b of [-7.78,0,7.78])footing(x+a,b,1.32,1.48,-.4)
    roof(x,0,6.5,d+.7,3.28,.77,.48)
    for(const z of [-8.45,-4.22,0,4.22,8.45]){
      for(const k of [-1,1]){
        const a=x+k*2.65
        post(a,z,3.38,.29)
        const b=a-k*.77
        panel([a,2.18,z-.097],[b,3.16,z-.097],[b,3.35,z-.097],[a,2.49,z-.097],C.cut)
      }
      block(x,3.12,z,5.45,.21,.23,C.beam)
      block(x+2.72,.38,z,.36,.78,.39,C.granite)
    }
    for(const z of [-6.25,2.1,6.25])block(x+2.69,1.05,z,.12,1.06,3.93,C.plank)
    for(const y of [.68,1.20])block(x+2.60,y,0,.16,.12,d,C.beam)
    for(const e of [-8.71,0,8.71]){
      block(x,3.18,e,6.02,.27,.12,C.cut)
      block(x,2.95,e,3.82,.13,.095,C.plank)
      for(const k of [-1,1])block(x+k*2.06,2.71,e,.24,.68,.21,C.trim)
    }
    for(const z of [-7.3,6.15]){
      block(x-2.5,2.81,z,.16,.21,.18,C.paper)
      lamp(x-2.47,2.80,z,C.amber,.71)
    }
  }
  function benches(){
    block(13.17,-.22,0,5.86,.46,20.72,C.granite)
    for(const a of [11.16,15.1])for(const b of [-8.8,0,8.8])footing(a,b,.89,1.04,-.43)
    block(10.21,.021,0,.16,.072,20.59,C.ice)
    for(const z of [-5.5,0,5.5]){
      const x=12.52
      for(const k of [-.72,.72]){
        block(x,.27,z+k,.61,.52,.11,C.beam)
        block(x-.27,.63,z+k,.08,1.09,.09,C.coal)
      }
      for(let j=0;j<3;j++){
        block(x-.22+j*.21,.54,z,.18,.073,1.96,j===1?C.cut:C.plank)
        block(x-.28,.76+j*.137,z,.069,.11,1.96,C.plank)
      }
    }
    for(const z of [-9.55,9.55])block(10.52,.38,z,.18,.84,.18,C.beam)
    block(10.52,.86,-9.55,.29,.14,.30,C.ember)
  }

  for(const [station,sideAt,kind] of marks){
    if(station<first||station>=end||isTunnel?.(station))continue
    side=sideAt<0?-1:1
    anchor(station)
    if(kind==='keeper')keeper()
    else if(kind==='kiosk')kiosk()
    else if(kind==='kiln')kiln()
    else if(kind==='gallery')gallery()
    else if(kind==='benches')benches()
  }
}
