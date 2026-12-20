// Fixed fleet enamel is independent of the selected body paint. The cab,
// mismatched repair and lettering all use the existing indexed body draw.
const glyphs={
  T:[[0,1,1,1],[.5,0,.5,1]],
  A:[[0,0,.5,1],[.5,1,1,0],[.22,.42,.78,.42]],
  X:[[0,0,1,1],[0,1,1,0]],
  I:[[.5,0,.5,1],[.08,0,.92,0],[.08,1,.92,1]],
  R:[[0,0,0,1],[0,1,.86,1],[.86,1,.86,.54],[.86,.54,0,.54],[.48,.54,1,0]],
  M:[[0,0,0,1],[0,1,.5,.46],[.5,.46,1,1],[1,1,1,0]],
  N:[[0,0,0,1],[0,1,1,0],[1,0,1,1]],
  C:[[1,1,.12,1],[.12,1,0,.81],[0,.81,0,.17],[0,.17,.12,0],[.12,0,1,0]],
  H:[[0,0,0,1],[1,0,1,1],[0,.54,1,.54]],
  K:[[0,0,0,1],[0,.42,1,1],[.23,.56,1,0]]
}

function taxiRoof(p,roof,trim,carbon){
  const amber=trim(0xfaa42a),enamel=trim(0xffedb5),edge=trim(0xc56a24,.2),ink=trim(0x211425)
  const z=.20,lo=.036,hi=.435
  // A mildly crooked case looks like it was bolted on at the depot; both
  // planes still face their drivers rather than mirroring the lettering.
  const face=(s,x,y,offset=0)=>[s*x,roof+y+s*x*.034,z+s*(.216-(y-lo)*.125+offset)]
  p.box(carbon,0,roof+.017,z,1.31,.064,.35)
  for(const s of [-1,1]){
    p.quad(amber,face(s,-.818,lo),face(s,.818,lo),face(s,.778,hi),face(s,-.778,hi))
    p.quad(enamel,face(s,-.767,.062,.002),face(s,.767,.062,.002),
      face(s,.736,.409,.002),face(s,-.736,.409,.002))
    p.quad(edge,face(-s,-.818,lo),face(s,.818,lo),face(s,.778,hi),face(-s,-.778,hi))
    function line(word,pitch,width,bottom,height,thickness){
      const start=-((word.length-1)*pitch+width)*.5
      for(const [i,ch] of [...word].entries())for(const [a,b,c,d] of glyphs[ch]){
        const left=start+i*pitch,x=left+a*width,y=bottom+b*height,X=left+c*width,Y=bottom+d*height
        const scale=thickness/Math.hypot(X-x,Y-y),dx=(X-x)*scale,dy=(Y-y)*scale
        p.quad(ink,face(s,x-dx-dy,y-dy+dx,.004),face(s,X+dx-dy,Y+dy+dx,.004),
          face(s,X+dx+dy,Y+dy-dx,.004),face(s,x-dx+dy,y-dy-dx,.004))
      }
    }
    line('TAXI',.238,.177,.263,.117,.013)
    line('RAMANCHIK',.157,.112,.100,.109,.0094)
  }
  p.quad(amber,face(1,-.778,hi),face(1,.778,hi),face(-1,-.778,hi),face(-1,.778,hi))
  p.quad(edge,face(1,-.818,lo),face(1,.818,lo),face(-1,-.818,lo),face(-1,.818,lo))
}

export function buildTaxi({Panels,paint,trim,carbon,black,steel,silver,glass,red,lamp,lens,plate}){
  const p=new Panels(),signs=[-1,1],h=.91,roof=1.57
  const ivory=trim(0xf8e8cb),ink=trim(0x171323),repair=trim(0x398ba9,.19),marker=trim(0xee922f)
  const bumper=trim(0x304048,.13)
  // Narrow rounded corners on a square body, shallow bonnet and trunk,
  // high cabin, and actual circular wheel cut-outs on the standard hubs.
  const rails=[-2.205,-2.14,-1.92,-.98,-.53,.145,.92,1.39,1.92,2.14,2.205]
  for(const z of [-1.38,1.38]){
    rails.push(z-.409,z+.409)
    for(let i=0;i<=12;i++)rails.push(z-.392*Math.cos(Math.PI*i/12))
  }
  rails.sort((a,b)=>a-b)
  const width=z=>.983-.068*Math.max(0,(Math.abs(z)-1.77)/.435)
  for(const s of signs){
    const skin=rails.map(z=>{
      const w=width(z),a=Math.abs(Math.abs(z)-1.38)
      const open=a<=.39201,rim=open?.347+Math.sqrt(Math.max(0,.392**2-a*a)):.227
      return [[0,h,z],[s*(w-.086),h,z],[s*w,h-.049,z],[s*(w+.002),Math.max(rim+.03,.747),z],
        [s*(w-.018),rim,z],[s*.748,rim,z],[s*.747,.145,z]]
    })
    p.sweep(skin,[paint(1.02),paint(1.14),paint(.91),paint(.80),carbon,black])
    // The full height replacement skin has an unmistakable blue field.
    // The roadside checks and handle remain above it.
    if(s===1)p.quad(repair,[.988,.349,.16],[.988,.348,.928],[.988,.832,.925],[.988,.825,.16])
    for(let i=0;i<11;i++)for(let row=0;row<2;row++){
      const z=-.88+i*.16,y=.637+row*.084
      const pt=(d,t)=>[s*1.001,t,d]
      p.quad((i+row)%2?ivory:ink,pt(z,y),pt(z+.16,y),pt(z+.16,y+.084),pt(z,y+.084))
    }
    for(const z of [-.49,.62]){
      p.box(carbon,s*.994,.862,z,.022,.035,.206)
      p.box(silver,s*1.011,.863,z,.014,.014,.138)
    }
    p.box(black,s*.983,.299,-.01,.058,.079,1.82)
    p.box(steel,s*.962,.218,.12,.064,.052,1.67)
    // Rear quarter pillars and upright windscreens give the cab a skyline
    // of its own. Angled glass still joins the broad flat roof cleanly.
    const bottom=z=>[s*.863,.918,z],top=z=>[s*.785,roof-.045,z]
    const b0=bottom(-1.06),b1=bottom(1.45),t0=top(-.765),t1=top(1.18)
    p.quad(carbon,b0,b1,t1,t0)
    const pane=(z0,z1,a,b)=>p.quad(glass,
      [s*.861,.973,z0],[s*.861,.973,z1],[s*.797,roof-.094,b],[s*.797,roof-.094,a])
    pane(-.976,.037,-.714,.037)
    pane(.142,1.267,.142,1.108)
    p.quad(paint(.93),t0,t1,[s*.713,roof,1.163],[s*.713,roof,-.733])
    p.box(bumper,s*.806,roof-.046,.205,.048,.045,2.047)
    p.box(carbon,s*.967,1.044,-.919,.244,.065,.09)
    p.box(s===1?repair:bumper,s*1.049,s===1?1.076:1.101,-.944,.171,.148,.156)
    p.box(silver,s*1.049,s===1?1.079:1.104,-.860,.140,.098,.017)
    // Keep the existing outlet positions so exhaust and nitro originate in
    // the pipes and the mounted kits still share the standard envelope.
    lens(p,s*.69,.211,[[.085,2.162],[.079,2.287],[.067,2.293],[.059,2.285],[0,2.278]],[steel,silver,carbon,black],12)
  }
  p.quad(paint(1.02),[-.713,roof,1.163],[.713,roof,1.163],[.713,roof,-.733],[-.713,roof,-.733])
  for(const s of signs){
    const rear=s>0,lower=rear?1.45:-1.06,upper=rear?1.18:-.765
    p.quad(carbon,[-.863,.918,lower],[.863,.918,lower],[.785,roof-.045,upper],[-.785,roof-.045,upper])
    p.quad(glass,[-.762,.975,lower-.022*s],[.762,.975,lower-.022*s],
      [.701,roof-.115,upper+.039*s],[-.701,roof-.115,upper+.039*s])
    p.quad(paint(.87),[-.785,roof-.045,upper],[.785,roof-.045,upper],
      [.713,roof,rear?1.163:-.733],[-.713,roof,rear?1.163:-.733])
    p.box(paint(.92),0,.578,s*2.186,1.833,.634,.072)
    p.box(bumper,0,.259,s*2.207,1.904,.166,.146)
    p.box(carbon,0,rear?.272:.319,s*2.278,.927,.048,.018)
    for(const x of signs){
      p.box(carbon,x*.761,.292,s*2.286,.211,.202,.081)
      p.box(marker,x*.77,.300,s*2.333,.105,.044,.019)
    }
  }
  // Old rectangular lamps, crooked grille trim and a front tow loop.
  p.box(carbon,0,.666,-2.236,.752,.205,.030)
  for(let i=0;i<7;i++)p.box(steel,(i-3)*.10,.668,-2.253,.034,.165,.012)
  p.box(marker,-.075,.478,-2.253,.265,.022,.022)
  p.box(marker,-.221,.447,-2.254,.026,.067,.020)
  p.box(marker,.066,.447,-2.254,.026,.067,.020)
  p.box(marker,-.075,.412,-2.254,.264,.021,.020)
  for(const s of signs){
    p.box(carbon,s*.625,s===1?.696:.723,-2.239,.454,.262,.074)
    p.box(lamp,s*.646,s===1?.707:.736,-2.281,s===1?.333:.347,.146,.028)
    p.box(marker,s*.862,.677,-2.274,.082,.130,.024)
    p.box(carbon,s*.660,.674,2.231,.372,.315,.064)
    p.box(red,s*.660,.728,2.272,.305,.149,.030)
    p.box(marker,s*.660,.605,2.272,.305,.055,.030)
  }
  p.box(repair,.201,.698,2.239,.164,.035,.019)
  p.box(silver,-.222,.699,2.239,.234,.019,.016)
  plate(p,.391,2.245)
  taxiRoof(p,roof,trim,carbon)
  return p.geometry()
}
