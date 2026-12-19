import * as T from 'three'

// Baked strips share a material. The scuttle, windshield surround and
// wheel are separate because they move in different spaces.
const ink=0x080814,shadow=0x10101e,dark=0x191729,hide=0x282638,trim=0x484255,
  edge=0x706880,steel=0x9796a8,silver=0xd4d5e0,ice=0x85e9fb,teal=0x1e667a,
  rose=0xf14677,wine=0x912551,red=0xc83959,amber=0xffac69
const tau=2*Math.PI
const finish=(color,grain=0)=>[color,grain]
const leather=finish(0x282434,1),skin=finish(0x1e1b29,1)
const brushed=finish(steel,.36),graphite=finish(0x42404d,.38),lace=finish(0xef7491,2)
const paint=finish(0xffffff,3),glow=finish(ice,2)
const steps=(n,point)=>Array.from({length:n+1},(_,i)=>point(i/n,i))

class Trim {
  points=[]
  colors=[]
  indices=[]
  tint=new T.Color()
  vertex(p,mat){
    const type=Array.isArray(mat)?mat:[mat,0]
    this.tint.setHex(type[0])
    this.colors.push(this.tint.r,this.tint.g,this.tint.b,type[1])
    this.points.push(...p)
  }
  band(rows,styles){
    for(let k=0;k<styles.length;k++){
      if(styles[k]===null)continue
      for(let j=0;j<rows.length;j++){
        this.vertex(rows[j][k],styles[k])
        this.vertex(rows[j][k+1],styles[k])
        if(j===0)continue
        const n=this.points.length/3
        this.indices.push(n-4,n-3,n-1,n-4,n-1,n-2)
      }
    }
  }
  face(mat,a,b,c,d){this.band([[a,b],[d,c]],[mat])}
  // A rounded rectangular lens or moulding in the plane facing the driver.
  ring(x,y,z,sections,mats,angle=0){
    const cs=Math.cos(angle),sn=Math.sin(angle)
    const rows=[]
    for(let j=0;j<4;j++)for(let i=0;i<=5;i++){
      const a=(j+i/5)*Math.PI*.5
      rows.push(sections.map(([w,h,r,d])=>{
        const u=(j===0||j===3?w-r:r-w)+Math.cos(a)*r
        const v=(j<2?h-r:r-h)+Math.sin(a)*r
        return [x+u*cs-v*sn,y+u*sn+v*cs,z+d]
      }))
    }
    rows.push(rows[0]);this.band(rows,mats)
  }
  mesh(material){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.points,3))
    g.setAttribute('pigment',new T.Float32BufferAttribute(this.colors,4))
    g.setIndex(this.indices)
    g.computeVertexNormals()
    const mesh=new T.Mesh(g,material)
    mesh.frustumCulled=false
    return mesh
  }
}

export function driverMaterial(){
  return new T.ShaderMaterial({
    side:T.DoubleSide,
    uniforms:{paint:{value:new T.Color()},light:{value:new T.Vector3()},shift:{value:0}},
    vertexShader:`
      attribute vec4 pigment;
      uniform vec3 light,paint;
      uniform float shift;
      varying vec3 tint;
      varying vec3 grain;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*eye;
        vec3 n=normalize(normalMatrix*normal);
        vec3 v=normalize(-eye.xyz);
        n*=dot(v,n)<0.?-1.:1.;
        float rim=1.-clamp(dot(n,v),0.,1.);
        float metal=1.-smoothstep(.0,.10,abs(pigment.a-.37));
        vec3 base=pigment.a>2.5?paint*.48:pigment.rgb;
        float cap=max(0.,dot(n,normalize(vec3(-.25,.78,.28))));
        vec3 r=reflect(-v,n);
        float glint=smoothstep(.64,.99,r.y+.28*r.x*shift);
        float line=pow(max(0.,1.-abs(r.y-.11+.16*r.x*shift)),12.);
        vec3 a=mix(vec3(1.,.34,.58),vec3(.27,.75,1.),smoothstep(-.4,.4,eye.x+shift));
        vec3 shine=(.016+.065*metal)*a*line+vec3(.033,.044,.067)*glint*(.42+.85*metal);
        tint=base*(.53+.67*cap)+rim*rim*(.014+.045*metal)*a+shine;
        tint+=light*(.1+cap*.36+rim*.45)+base*light;
        tint+=metal*.132*vec3(.69,.76,1.)*pow(max(0.,dot(r,normalize(vec3(.34+shift,.52,.71)))),12.);
        if(pigment.a>1.5&&pigment.a<2.5)tint=base*(1.+light*2.);
        grain=vec3(position.xy*vec2(2410.,2520.)+position.z*1342.,step(.8,pigment.a)*(1.-step(1.2,pigment.a)));
      }`,
    fragmentShader:`
      varying vec3 tint;
      varying vec3 grain;
      void main(){
        vec3 c=tint;
        if(grain.z>.5){
          vec3 q=fract(vec3(floor(grain.xy),floor(grain.x))*.1031);
          q+=dot(q,q.yzx+33.33);
          float detail=fract((q.x+q.y)*q.z);
          c*=.93+.14*detail;
        }
        gl_FragColor=vec4(c,1.);
      }`
  })
}

// The body-colour bonnet and door tops frame the view. Pillars sit near
// the edge of the glass, leaving the central sight line open even at 4:3.
export function windscreen(material){
  const m=new Trim()
  // A continuous headliner closes the gap between the visor and side
  // rails at maximum glance. Its back edge lies behind the eye point.
  m.face(skin,[-1.17,.379,-.657],[1.17,.379,-.657],[1.17,.379,.46],[-1.17,.379,.46])
  for(const s of [-1,1]){
    m.band([0,.27,.39,.42,.49,.53,.66,.72,.84,1].map(t=>{
      const x=s*t,rise=.017*Math.max(0,1-Math.abs(t-.45)*12)
      return [[x*1.9,-.406+rise,-2.05],[x*1.8,-.348+rise,-2.04],
        [x*1.65,-.306+rise,-1.624],[x*1.57,-.314,-1.57],[x*1.4,-.316,-1.25]]
    }),[dark,paint,graphite,shadow])
    const blade=(u,h,d)=>[s*u,-.234+.009*u+h,-1.324+d]
    m.band([.1,.37,.79].map(x=>[blade(x,0,-.013),blade(x,.009,0),blade(x,.003,.014),
      blade(x,-.004,.016)]),[shadow,trim,ink])
    m.face(shadow,blade(.38,-.005,.014),blade(.83,-.053,.052),
      blade(.88,-.053,.052),blade(.415,.005,.014))
    const pillar=(t,d,y,z)=>{
      const x=.425+.573*t+.009*Math.sin(t*Math.PI)
      return [s*(x+d),.339-.635*t+y,-.614-.464*t+z]
    }
    m.band(steps(13,t=>[
      pillar(t,-.028,-.008,-.009),pillar(t,-.025,-.002,.003),
      pillar(t,-.019,0,.011),pillar(t,-.007,0,.026),pillar(t,.018,0,.031),
      pillar(t,.039,0,.021),pillar(t,.044,0,0),pillar(t,.046,.006,-.022)
    ]),[ink,trim,shadow,skin,leather,graphite,ink])
    // A metal highlight and recessed fabric seam follow each A-pillar.
    m.band(steps(8,t=>[pillar(t,.022,0,.031),pillar(t,.024,0,.031)]),[edge])
    for(let i=0;i<22;i++){
      const t=.064+.039*i
      m.face(trim,pillar(t,.008,0,.03),pillar(t,.01,0,.03),
        pillar(t+.02,.01,0,.03),pillar(t+.02,.008,0,.03))
    }
    m.band(steps(11,t=>{
      const z=-1.16+1.49*t,x=s*(.984-.287*t),y=-.184-.053*t+.014*t*t
      return [[x,y+.016,z],[x*.99,y+.023,z],[x*.967,y+.021,z],
        [x*.937,y-.006,z],[x*.926,y-.014,z],[x*.914,y-.074,z],
        [x*.908,y-.076,z],[x*.907,y-.085,z],[x*.866,y-.111,z],[x*.843,y-.66,z]]
    }),[paint,ink,leather,graphite,skin,lace,wine,shadow,leather])
    const handle=(n,h,d)=>[s*(.746-.192*n+d),-.328+h-.012*n,-.61+.366*n]
    m.band([0,.11,.73,.96,1].map(n=>{
      const bevel=.03*Math.sin(Math.PI*n)
      return [handle(n,.027,-bevel),handle(n,.018,-bevel-.009),
        handle(n,0,-bevel-.01),handle(n,-.005,0)]
    }),[brushed,graphite,shadow])
    m.band(steps(10,t=>{
      const x=s*t*.62,y=.303-.024*t*t
      return [[x,y,-.643],[x,y,-.626],[x,y+.008,-.608],[x,y+.016,-.593],[x,.38,-.348]]
    }),[ink,trim,dark,skin])
    // Two rows of ceramic frit catch the upper edge of the windshield.
    for(let j=0;j<2;j++)for(let i=0;i<64;i++){
      const x=(i+.5*j)*.0071,d=j?.0011:.0017
      const y=.302-.024*(x/.62)**2-.004*j
      m.face(ink,[s*(x-d),y,-.644],[s*x,y+d,-.644],[s*(x+d),y,-.644],[s*x,y-d,-.644])
    }
    m.band(steps(6,t=>{
      const x=s*(.45+.35*t),z=-.623+.77*t
      return [[x,.3,z],[x+.035*s,.26,z],[x+.07*s,.255,z],[x+.11*s,.402,z]]
    }),[skin,shadow,ink])
  }
  return m.mesh(material)
}

export function driverWheel(material){
  const m=new Trim()
  // The grip is round at the crown, indented at the thumbs and flat
  // underneath. Curved seams, centre marker and pods rotate with it.
  function grip(a,r,d){
    const sn=Math.sin(a),cs=Math.cos(a),flat=Math.max(-.824,cs)
    const swell=Math.max(0,1-Math.abs(cs-.186)*5)
    return [sn*(.168+r-.009*swell),flat*(.168+r),d+.007*swell]
  }
  m.band(steps(80,t=>{
    const a=t*tau
    return [[-.02,-.016],[-.008,-.024],[.01,-.023],[.022,-.011],[.024,.004],
      [.021,.013],[.016,.019],[.005,.023],[-.008,.022],[-.017,.017],[-.021,.009],[-.022,0],[-.02,-.016]]
      .map(([r,d])=>grip(a,r,d))
  }),[shadow,ink,dark,skin,leather,leather,skin,skin,skin,leather,dark,shadow])
  for(const s of [-1,1]){
    for(let i=0;i<42;i++){
      const a=s*(.075+.068*i)
      m.face(i%2?rose:wine,grip(a,-.009,.0229),grip(a+.032*s,-.014,.0204),
        grip(a+.043*s,-.013,.0208),grip(a+.01*s,-.008,.0234))
    }
    for(const a of [.92,2.1]){
      m.band([-.018,.018].map(offset=>[grip(s*(a+offset),-.021,.011),grip(s*(a+offset),-.012,.023),
        grip(s*(a+offset),.012,.024),grip(s*(a+offset),.022,.014),grip(s*(a+offset),.024,-.006)]),
      [shadow,graphite,trim,dark])
    }
    // Thumb shelf and the brushed alloy return along the lower spoke.
    const pt=(x,y,z)=>[x*s,y,z]
    m.band([[pt(.021,.002,.001),pt(.03,-.015,.026),pt(.034,-.04,.024),pt(.024,-.062,.018),pt(.016,-.075,.008)],
      [pt(.084,.004,.012),pt(.083,-.014,.023),pt(.074,-.039,.02),pt(.055,-.065,.017),pt(.042,-.067,.006)],
      [pt(.144,.034,.007),pt(.154,.013,.024),pt(.153,-.016,.024),pt(.138,-.046,.016),pt(.138,-.049,-.003)]],
    [skin,graphite,brushed,shadow])
    m.band([[pt(.043,-.043,.019),pt(.032,-.039,.022),pt(.022,-.049,.017),pt(.018,-.058,.01)],
      [pt(.028,-.099,.02),pt(.021,-.085,.024),pt(.009,-.092,.014),pt(.011,-.081,.006)],
      [pt(.043,-.147,.017),pt(.033,-.149,.022),pt(.017,-.15,.011),pt(.014,-.15,.004)]],
    [edge,graphite,dark])
    const x=s*.104,y=-.013,z=.027
    m.ring(x,y,z,[[.043,.028,.011,-.011],[.04,.025,.009,.003],[.038,.023,.008,.004]], [skin,trim],s*.154)
    m.face(shadow,pt(.065,.004,z+.003),pt(.142,.016,z+.003),pt(.142,-.03,z+.003),pt(.065,-.042,z+.003))
    for(const j of [0,1,2]){
      const u=.082+j*.021,v=-.020+.003*j
      m.face(graphite,pt(u-.009,v+.014,.032),pt(u+.009,v+.017,.032),pt(u+.009,v-.01,.032),pt(u-.009,v-.013,.032))
      m.face(j===2?lace:glow,pt(u-.004,v,.033),pt(u+.004,v+.001,.033),pt(u+.004,v+.004,.033),pt(u-.004,v+.003,.033))
      if(j===0)m.face(glow,pt(u-.001,v-.003,.0331),pt(u+.001,v-.003,.0331),pt(u+.001,v+.007,.0331),pt(u-.001,v+.007,.0331))
    }
  }
  for(const [a,b,col] of [[-.065,-.036,dark],[-.036,.036,amber],[.036,.065,dark]]){
    m.band([a,b].map(t=>[grip(t,-.024,.006),grip(t,-.017,.02),
      grip(t,-.005,.025),grip(t,.009,.025),grip(t,.023,.015),grip(t,.026,.002),grip(t,.021,-.015)]),
    [col,col,col,col,col,col])
  }
  const cap=[[.073,-.015],[.071,.019],[.067,.029],[.064,.032],[.061,.033],[.056,.04],[.049,.044],[.025,.046],[.0001,.046]]
  m.band(steps(40,t=>cap.map(([r,d])=>[r*Math.sin(t*tau),-.018+r*Math.cos(t*tau)*.93,d])),
    [dark,graphite,brushed,trim,ink,leather,skin,skin])
  for(let i=0;i<3;i++){
    const x=-.024+i*.013
    m.face([glow,silver,lace][i],[x,-.027,.0464],[x+.009,-.027,.0464],[x+.02,-.006,.0464],[x+.011,-.006,.0464])
  }
  return m.mesh(material)
}

function turbine(m,s){
  const x=s*.421,y=-.269,z=-.819
  const circles=[[.091,0],[.088,.007],[.083,.011],[.08,.009],[.074,.004],[.073,-.012],[.056,-.033]]
  m.band(steps(36,t=>{
    const a=t*tau
    return circles.map(([r,d])=>[x+Math.cos(a)*r,y+Math.sin(a)*r,z+d])
  }),[shadow,graphite,brushed,trim,teal,ink])
  const p=(a,r,d)=>[x+Math.cos(a)*r,y+Math.sin(a)*r,z+d]
  for(let i=0;i<11;i++){
    const a=i/11*tau
    m.band([[p(a,.021,-.005),p(a+.08,.021,-.004),p(a+.42,.021,-.014)],
      [p(a+.225,.075,-.01),p(a+.285,.075,-.009),p(a+.735,.074,-.028)]],[edge,dark])
  }
  m.band(steps(18,t=>[p(t*tau,.023,-.01),p(t*tau,.021,.004),
    p(t*tau,.017,.007),p(t*tau,.002,.006)]),[trim,brushed,dark])
  m.face(glow,[x-.008,y+.001,.008+z],[x+.008,y+.001,.008+z],
    [x+.008,y-.001,.008+z],[x-.008,y-.001,.008+z])
}

export function dashboardTrim(material){
  const m=new Trim()
  // Broad stitched leather crash pad and a deeply recessed instrument hood.
  for(const s of [-1,1]){
    function dash(t,y,z){
      const x=1.56*t
      const d=Math.min(1,Math.max(0,(x-.51)*2))
      return [s*x,y+.039*d-.033*t*t-.37*Math.max(0,x-1),z+.158*t*t-.07*d]
    }
    m.band(steps(26,t=>[
      dash(t,-.296,-1.353),dash(t,-.23,-1.154),dash(t,-.2,-1.041),
      dash(t,-.183,-.989),dash(t,-.181,-.95),dash(t,-.189,-.901),
      dash(t,-.206,-.88),dash(t,-.214,-.875),dash(t,-.218,-.876),
      dash(t,-.221,-.887),dash(t,-.31,-.889),dash(t,-.338,-.882),
      dash(t,-.343,-.853),dash(t,-.352,-.837),dash(t,-.363,-.838),
      dash(t,-.366,-.842),dash(t,-.379,-.851),dash(t,-.412,-.855),
      dash(t,-.462,-.837),dash(t,-.876,-.815)
    ]),[ink,skin,skin,leather,leather,leather,dark,edge,shadow,ink,dark,graphite,brushed,trim,glow,teal,shadow,skin,dark])
    for(let i=0;i<59;i++){
      const t=(.315+i*.017)/1.56,end=t+.0065
      m.face(i%3?wine:rose,dash(t,-.189,-.897),dash(end,-.189,-.897),dash(end,-.191,-.895),dash(t,-.191,-.895))
    }
    // A continuous eyebrow across all three readouts. Edge return sits
    // above the dial plane, outside the visible markings.
    m.band(steps(20,t=>{
      const x=t*.319,h=.033*t*t+.074*t**10
      const pt=(d,y,z)=>[s*(x+d*t),y-h,z-.052*t*t]
      return [pt(.034,-.195,-1.106),pt(.024,-.133,-.933),pt(.017,-.12,-.792),
        pt(.011,-.122,-.771),pt(.008,-.128,-.766),pt(0,-.139,-.78),
        pt(-.016,-.143,-.802),pt(-.032,-.147,-.857),pt(-.035,-.171,-.889)]
    }),[skin,leather,graphite,trim,dark,shadow,ink,ink])
    turbine(m,s)
    // A ribbed inlay under the stitched ledge. Recessed outer ends
    // turn towards the doors instead of meeting them at a right angle.
    for(let i=0;i<20;i++){
      const x=(.554+i*.021)/1.56
      m.band([x,x+.008].map(t=>[dash(t,-.228,-.887),
        dash(t-.004,-.242,-.883),dash(t-.018,-.314,-.884),
        dash(t-.018,-.319,-.887)]),[trim,skin,shadow])
    }
    for(let i=0;i<3;i++){
      const x=(.578+i*.024)/1.56
      m.face(i===0?lace:i===1?silver:glow,dash(x,-.267,-.879),dash(x+.008,-.267,-.879),
        dash(x+.002,-.291,-.879),dash(x-.006,-.291,-.879))
    }
    // Thin control bar with backlit metal key caps.
    for(let i=0;i<5;i++){
      const x=s*(.324+i*.049),y=-.398,z=-.798
      m.ring(x,y,z,[[.022,.02,.004,0],[.02,.017,.003,.006],[.019,.015,.003,.009]],[trim,graphite])
      m.face(ink,[x-.019,y+.015,z+.008],[x+.019,y+.015,z+.008],[x+.019,y-.015,z+.008],[x-.019,y-.015,z+.008])
      if(i===2){
        for(const a of [-1,1])m.face(lace,[x-.001,y+.007,z+.009],[x+.001,y+.007,z+.009],
          [x+a*.01,y-.007,z+.009],[x+a*.007,y-.007,z+.009])
        m.face(lace,[x-.009,y-.007,z+.009],[x+.009,y-.007,z+.009],[x+.007,y-.005,z+.009],[x-.007,y-.005,z+.009])
      }else if(i===1||i===4){
        m.band(steps(12,t=>[.005,.007].map(r=>[x+r*Math.cos(t*tau),y+r*Math.sin(t*tau),z+.009])),[glow])
      }else{
        m.face(glow,[x-.008,y-.002,z+.009],[x+.008,y-.002,z+.009],[x+.008,y+.001,z+.009],[x-.008,y+.001,z+.009])
      }
    }
    // Gear paddles behind the rim have a return flange and engraved +/-.
    const tip=(x,y,d)=>[s*(x+.035),y-.279,d-.625]
    m.band([[tip(.054,-.082,-.024),tip(.102,-.065,.001),tip(.107,-.062,-.002)],
      [tip(.084,.014,-.006),tip(.154,.04,.003),tip(.156,.041,0)],
      [tip(.097,.066,-.007),tip(.127,.096,.001),tip(.129,.097,-.002)]],[graphite,brushed])
    m.face(silver,tip(.111,.058,.004),tip(.126,.058,.004),tip(.126,.061,.004),tip(.111,.061,.004))
    if(s>0)m.face(silver,tip(.117,.052,.004),tip(.12,.052,.004),tip(.12,.067,.004),tip(.117,.067,.004))
  }
  m.ring(0,-.247,-.849,[[.28,.109,.064,-.027],[.274,.105,.061,-.012],
    [.266,.102,.056,.001],[.264,.098,.053,.003],[.258,.094,.051,.003],[.198,.071,.013,-.012]],
  [skin,graphite,trim,dark,ink])
  m.face(ink,[-.248,-.152,-.878],[.248,-.152,-.878],[.248,-.341,-.878],[-.248,-.341,-.878])
  return m.mesh(material)
}
