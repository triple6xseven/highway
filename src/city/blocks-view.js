import {Geometry} from './prop-geometry.js'
export {Geometry}
import {templeFacing,asterionFinish} from './asterion-finish.js'
import {paintTrail,trailAt} from './trails.js'
import {ChangedRows} from './instance-rows.js'
import {drawSpatialWindow,groupBounds} from '../draw-window.js'
import {prepareTileWindow} from './tile-window.js'
import {tileBuffers} from './tile-buffers.js'
import {gateTile} from './climbs.js'
import {paintTapeLodge} from './tape-beach-lodge.js'
import {paintMouth,passSigns,passSignKind,passSignRows} from './ridge-art.js'
import {reflection} from '../illumination.js'
import {parkingTile,paintParking} from './parking.js'
import {nearbyCells} from './window.js'
import {archBase,archEnd,archFinish,marbleTile} from './marble-gate.js'
import {archMatrices,prepareArch,updateArch} from './marble-gate-fall.js'
import {paintMeet} from './meet-view.js'
import {quarterArt,winterWalk} from './quarters.js'
import {paintBiome,carvedBiome} from './biome-art.js'
import {stations} from './skyrail.js'
import {districtArt} from './district-art.js'
import {canyonPiers} from './site-solids.js'
import * as T from 'three'
import {shopSheet,storefront} from './shopfronts.js'
import {chunks,obstacles} from './blocks.js'
import {size,block,wrap,hash,elevation,hairpin,ramps,rampLevel} from './atlas.js'
import {curb,paved} from './curbs.js'
import {environment} from './paving.js'
import {installPcCitySurface,pcCityAsphaltGLSL} from './pc-surface.js'
import {pcShadowGLSL,pcSurfaceShadowGLSL} from '../pc-shadows.js'
import {leafTransmissionGLSL} from './leaf-light.js'
import {pcFacadeReliefGLSL} from './pc-facade-relief.js'
import {localLightGLSL,localLightUniforms} from '../pc-local-light.js'
import {headlightSurfaceGLSL,headlightSurfaceUniforms} from '../pc-headlight-surface.js'
import {drownedHall,carved,streetscape,marquee} from './monuments.js'
import {lightbox,lights} from './nightlife.js'
import {prepareGlowWindow} from './glow-window.js'
import {paintCopperCanopy} from './biome-copper.js'
import {paintMoonchalk} from './biome-moonchalk.js'
import {paintBasilicaPerimeter} from './basilica-perimeter.js'
import {paintOrbitalMarker} from './orbit-marker.js'
import {paintCathedralMarker} from './cathedral-marker.js'
import {paintBasslineMarker} from './bassline-marker.js'
import {paintBiomeTransitions} from './biome-transitions.js'
import {isShelterKind,prepareShelterTile,shelterMatrices,shelterRenderBase,shelterRenderEnd,
  shelterTile,updateShelterTile} from './tape-beach-shelter-render.js'

// Both levels converge on the same shaded silhouette. Distant buildings
// are cheap, opaque and present before a detailed street tile is submitted.
const skyline=environment+`
  vec3 skylinePaint(vec3 n,float d){
    float facing=.48+.14*n.z-.1*n.x+.16*n.y;
    vec3 base=zenith*.62+vec3(.023,.011,.078)+accent*.065;
    return mix(base,haze,mix(facing,1.,smoothstep(.59*reach,horizonRange,d)));
  }
`
export function distantCity(scene,u){
  const mat=new T.ShaderMaterial({uniforms:u,vertexShader:`
    varying vec3 v,n;
    void main(){
      v=(instanceMatrix*vec4(position,1.)).xyz;
      v.xz+=${size}.*floor((cameraPosition.xz-instanceMatrix[3].xz)/${size}.+.5);
      n=normal;
      gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
    }`,fragmentShader:skyline+`
    varying vec3 v,n;
    void main(){
      float dist=length(v-cameraPosition);
      if(dist<reach*.55||dissolve(dist,.76*horizonRange,horizonRange))discard;
      gl_FragColor=sRGBTransferEOTF(vec4(mix(skylinePaint(n,dist),haze,.88*storm.z),1.));
    }`})
  const sources=[]
  for(const b of obstacles){
    if(b.top<5||b.kind==='keep'||b.kind==='portal'||b.kind==='sceneProp')continue
    sources.push({x:b.x,z:b.z,y:b.y,top:b.y+b.h,dx:b.w*.5,dz:b.d*.5,
      sx:b.w*.997,sy:b.h*.998,sz:b.d*.997,cy:b.y+b.h*.5,
      radius:Math.hypot(b.w,b.d)*.5})
  }
  // Only actual skyline buildings can occupy a row. Three initialises the
  // rows to identity, and this batch owns all subsequent writes.
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),mat,sources.length)
  mesh.count=0
  mesh.frustumCulled=false
  // Draw last to let the depth buffer reject covered fragments.
  mesh.renderOrder=3
  scene.add(mesh)
  // Rebuild only on crossing a 60 m camera cell. Cover even its corners
  // plus each building footprint, so none of the horizon fade is clipped.
  const attr=mesh.instanceMatrix
  attr.setUsage(T.DynamicDrawUsage)
  let lastX,lastZ,lastLimit
  const queue=[],occupants=[],bounds=new T.Box3(),writes=new ChangedRows(attr)
  return (eye,frustum)=>{
    const pitch=block*.5
    const x=Math.round(eye.x/pitch)*pitch,z=Math.round(eye.z/pitch)*pitch
    const limit=Math.ceil(u.horizonRange.value/40)*40
    if(x!==lastX||z!==lastZ||limit!==lastLimit){
      lastX=x;lastZ=z;lastLimit=limit
      queue.length=0
      for(const b of sources){
        const dx=wrap(x-b.x),dz=wrap(z-b.z)
        if(dx*dx+dz*dz<=(limit+pitch*Math.SQRT1_2+b.radius)**2)queue.push(b)
      }
    }
    mesh.count=0
    const inner=(u.reach.value*.55-.05)**2,outer=(u.horizonRange.value+.05)**2
    for(const b of queue){
      const dx=wrap(b.x-eye.x),dz=wrap(b.z-eye.z)
      const wx=eye.x+dx,wz=eye.z+dz
      bounds.min.set(wx-b.dx,b.y,wz-b.dz)
      bounds.max.set(wx+b.dx,b.top,wz+b.dz)
      if(!frustum.intersectsBox(bounds))continue
      // Each skyline instance is an axis-aligned box, not the detailed
      // building. The unshrunk footprint encloses its .997-scaled sides.
      // Reject only beyond the nearest footprint point: all fragment
      // distances (even on a tall roof) are at least this horizontal distance.
      // Keep a 5 cm float guard, fade band, and original survivor order.
      const ax=Math.abs(dx),az=Math.abs(dz),nearX=Math.max(0,ax-b.dx),nearZ=Math.max(0,az-b.dz)
      if(nearX*nearX+nearZ*nearZ>outer)continue
      const farX=ax+b.dx,farY=Math.max(eye.y-b.y,b.top-eye.y),farZ=az+b.dz
      if(farX*farX+farY*farY+farZ*farZ<inner)continue
      const i=mesh.count++
      if(occupants[i]===b)continue
      occupants[i]=b
      // A skyline box only scales and translates. Keep the identity
      // off-diagonal entries instead of retaining a Matrix4 per building.
      const k=i*16,a=attr.array
      a[k]=b.sx;a[k+5]=b.sy;a[k+10]=b.sz
      a[k+12]=b.x;a[k+13]=b.cy;a[k+14]=b.z
      writes.mark(i)
    }
    mesh.visible=mesh.count>0
    writes.flush()
  }
}
function facadeShader(pc=false){return skyline+reflection+(pc?pcCityAsphaltGLSL+pcFacadeReliefGLSL+pcShadowGLSL+pcSurfaceShadowGLSL+leafTransmissionGLSL+localLightGLSL+headlightSurfaceGLSL+'\nuniform float pcFullEffects,pcFacadeDetail,pcSurfaceDetail,pcFoliage;\n':'')+`
  varying vec3 v,paint;
  varying vec2 streetUV,tile;
  uniform sampler2D adverts,stores,passes;
  uniform vec3 carEye;
  uniform float lift;
  flat varying float kind;
  #ifdef FACADE_RELIEF
    uniform float facadeRelief;
    ${asterionFinish}
    float recess(vec2 cell,vec2 span,vec2 aa){
      vec2 edge=smoothstep(-aa,aa,span-abs(cell));
      return edge.x*edge.y;
    }
    vec3 glassline(vec2 cell,vec2 floorAA,vec2 view,vec3 wall,float tenant){
      // A broad cast-metal frame sits in front of the glazing. Only the
      // rear plane shifts as we approach at an angle; the sill stays fixed.
      vec2 opening=vec2(.391,.386);
      float frame=recess(cell,opening,floorAA);
      vec2 pane=cell+view*vec2(.078,.039);
      float glass=recess(pane,vec2(.329,.304),floorAA);
      vec3 mullion=vec3(.041,.032,.082)+wall*.78;
      float stanchion=1.-smoothstep(.028-floorAA.x,.028+floorAA.x,abs(pane.x));
      float seal=1.-smoothstep(.028-floorAA.y,.028+floorAA.y,abs(pane.y-.16));
      float sill=smoothstep(.22,.38,-cell.y);
      vec3 trim=mullion*(.57+sill*1.12)+haze*(.035+.19*sill);
      vec3 room=mix(vec3(.029,.031,.067)+zenith*.2,
                    mix(accent,vec3(.97,.64,.65),step(.74,tenant))*.53,step(.58,tenant));
      room*=.63+.37*clamp(1.3*(pane.y+.5),0.,1.);
      room=mix(room,mullion,.93*max(stanchion,seal));
      // Spandrels between floors, not a speckled normal/noise texture.
      float belt=1.-smoothstep(.034-floorAA.y,.034+floorAA.y,abs(cell.y+.432));
      return mix(wall+(.15*wall+.038*haze)*belt,mix(trim,room,glass),frame);
    }
  #endif
  void main(){
${pc?`    // The local City UV survives the transform into the folded valley.
    // Reconstruct tangent directions in its actual rendered world frame.
    vec2 reliefUV=streetUV*.125,duX=dFdx(reliefUV),duY=dFdy(reliefUV);
    vec3 dpX=dFdx(v),dpY=dFdy(v);
`:''}    float dist=length(v-cameraPosition);
    vec3 n=normalize(cross(${pc?'dpX,dpY':'dFdx(v),dFdy(v)'}));
    bool solidFace=kind<1.5||kind==4.||kind==5.;
    #ifdef FACADE_RELIEF
      solidFace=solidFace||kind==${templeFacing}.;
    #endif
    float cutoff=solidFace?reach:.88*reach;
    #ifndef INSIDE_FACADE
      if(dissolve(dist,cutoff*.76,cutoff))discard;
    #endif
    vec3 color=paint;
    float light=.54+.3*n.y+.18*n.z-.12*n.x;
    vec2 wall=vec2(abs(n.z)>.5?streetUV.x:streetUV.y,v.y);
    float rim=1.-abs(dot(n,cameraPosition-v))/max(.001,dist);
    if(kind<.5)color*=light;
    else if(kind<1.5){
      color=color*light+.12*zenith+.16*haze*rim;
      if(abs(n.y)<.5){
        float style=fract(dot(paint,vec3(3.1,7.3,9.7)));
        vec2 bay=vec2(1.7+style*2.15,3.1+fract(style*5.)*1.5);
        vec2 uv=wall/bay+style*14.;
        // A street-level shop replaces the upper-floor finish completely.
        // Take gradients before the material split: quads crossing the sill
        // still need neighbouring lanes for the upper-floor stripe widths.
        vec2 inkAA=.001+.51*fwidth(uv);
        float tenant=.83;
        float door=step(.16,v.y)*(1.-step(4.32,v.y));
        if(door>0.){
          float glass=.34+.24*sin(floor(wall.x/5.)*3.);
          color=mix(zenith*.18,accent*.68+.24*paint,glass);
          color*=1.-.88*max(stripe(wall.x,2.4,.079),stripe(v.y,3.52,.066));
          color+=accent*.32*line(v.y-1.6,.044);
        }else{
          tenant=fract(52.982*fract(dot(floor(uv),vec2(.06711056,.00583715))));
          float glass=dashInk(uv.x,1.,.21+.21*style,inkAA.x)*dashInk(uv.y,1.,.34-.18*style,inkAA.y);
          color+=mix(accent,vec3(1.,.51,.77),step(.74,tenant))*glass*(.055+.42*step(.61,tenant));
          color+=paint*dashInk(uv.y,1.,.033,inkAA.y)*.57;
        }
        #ifdef FACADE_RELIEF
          // The local tile coordinate is seam-stable. Only Glassline gets
          // this glazing and only until its large features become subpixel.
          if(facadeRelief>.5){
            const vec2 lobbyBay=vec2(4.2,4.16);
            vec2 wallAA=.65*fwidth(wall);
            vec2 aa=clamp(wallAA/mix(bay,lobbyBay,door),vec2(.001),vec2(.17));
            float blend=(1.-smoothstep(27.,60.,dist))*(1.-smoothstep(.077,.16,max(aa.x,aa.y)));
            if(blend>.001&&streetUV.x>${size/6}.&&abs(streetUV.y)<${size/6}.){
              vec2 grid=door>0.?vec2(wall.x,v.y-.16)/lobbyBay:uv;
              vec3 sight=cameraPosition-v;
              float face=abs(dot(n,sight));
              float lateral=abs(n.z)>.5?sight.x:sight.z;
              vec2 slope=clamp(vec2(lateral,sight.y)/max(1.,face),vec2(-1.),vec2(1.));
              vec3 metal=paint*light+.12*zenith+.16*haze*rim;
              color=mix(color,glassline(fract(grid)-.5,aa,slope,metal,tenant),blend);
            }
          }
        #endif
        color+=accent*.77*line(v.y-4.39,.077);
      }
    }else if(kind<2.5)color*=1.22;
    else if(kind<3.5){
      float dx=abs(mod(v.x+${block/2}.,${block}.)-${block/2}.);
      float stripe=1.-smoothstep(.085,.35,abs(mod(v.z-.59*dx+clock*4.,4.)-2.));
      color+=vec3(.31,.98,1.)*stripe*(1.-smoothstep(3.,4.,dx));
      color+=vec3(.81,.23,.55)*line(dx-6.57,.14);
    }else if(kind<4.5
    #ifdef FACADE_RELIEF
      ||kind==${templeFacing}.
    #endif
    ){
      color*=light+.19*texture2D(rough,wall/24.).g;
      #ifdef FACADE_RELIEF
        if(kind==${templeFacing}.&&facadeRelief>.5&&abs(n.z)>.7){
          // Recover the box's authored height without another vertex
          // attribute. Perspective affects both derivatives equally.
          vec2 uvPixel=fwidth(tile);
          vec3 sight=cameraPosition-v;
          float height=fwidth(v.y)/max(.00001,uvPixel.y);
          float fade=(1.-smoothstep(24.,53.,dist))*(1.-smoothstep(.015,.039,uvPixel.x));
          if(fade>.001)color=mix(color,asterion(color,tile,.65*uvPixel,height,rim,sight),fade);
        }
      #endif
    }else if(kind<5.5){
      float ribs=.5+.5*cos(tile.x*12.566);
      color*=light+.15+.09*texture2D(rough,wall/8.).g-.26*ribs;
      color+=rim*.12*haze;
    }else if(kind<6.5){
      vec2 uv=2.*tile-1.;
      vec2 q=vec2(uv.x*2.7,uv.y*4.4);
      float arch=length(vec2(uv.x,max(0.,2.*uv.y-1.)));
      float lead=1.-max(stripe(q.x+q.y,.72,.035),stripe(q.x-q.y,.72,.035));
      float shard=.52+.43*cos(floor((q.x+q.y)/.72)*2.+floor((q.x-q.y)/.72));
      color=mix(zenith,paint*(.43+.75*shard)+vec3(.11,.04,.32),lead*(1.-smoothstep(.88,.96,arch)));
      color+=vec3(.64,.42,.13)*line(arch-.924,.018);
    }else if(kind<7.5){
      float flash=.14*sin(2.7*clock+.31*v.y);
      color*=(.65+rim*.54+abs(n.x)*.22+flash);
      color+=vec3(.22,.2,.26)*pow(rim,2.);
    }else if(kind==8.){
      float slot=abs(n.x)<.1&&abs(n.z)<.1?max(fwidth(tile.x),fwidth(tile.y)):0.;
      float axis=abs(mod(streetUV.x+60.,120.)-60.)<12.?tile.x:tile.y;
      color*=1.-.72*stripe(axis-.2,.2,.04)*(1.-smoothstep(.04,.18,slot));
    }else if(kind<9.5){
      vec2 water=vec2(tile.x*1.5,v.y*.023+clock*.24);
      float flow=texture2D(rough,water).b+texture2D(rough,2.*water).g;
      float gleam=pow(abs(tile.x-.5)*2.,4.);
      color+=vec3(.47,.36,.15)*flow*flow+.39*gleam;
    }else if(kind<10.5){
      color*=.45+.53*tile.y+.17*rim+.1*sin(1.7*clock+.4*v.y);
      color+=.13*accent*pow(tile.x,3.);
${pc?`      if(pcFoliage>.5&&kind==10.)color=ornamentalLeafTransmission(color,v,cross(dpX,dpY),
        (1.-submerged)*(1.-abyss)*(1.-.78*storm.z),tile);
`:''}    }else if(kind<11.5){
      // Ridge deck vertices share edges using only the across-road UV.
      vec3 grain=texture2D(rough,streetUV/17.).rgb;
      float lane=abs(tile.y-.5)*2.;
      float noise=.55*grain.g+.33*grain.r+.12*grain.b;
      vec2 delta=v.xz-lampOrigin.xy;
      float longitudinal=dot(delta,vec2(lampOrigin.w,-lampOrigin.z))-2.15;
      float side=abs(dot(delta,lampOrigin.zw));
      float sheen=pow(max(0.,lane-.015),6.)*(.09+.29*noise);
      vec3 edge=mix(vec3(.24,.87,1.),paint,step(.5,tile.y));
      color=vec3(.143,.121,.211)+vec3(.21,.205,.29)*noise+.11*rim*haze;
${pc?`      if(pcSurfaceDetail>.5)color=cityAsphalt(color,reliefUV,dpX,dpY,duX,duY,v,dist,clamp(.24+.64*storm.y,0.,1.));
`:''}      color+=edge*sheen+.082*accent*pow(1.-lane,5.);
      color+=vec3(.78,.93,1.)*exp(-.073*abs(longitudinal)-abs(side-.72)/max(.4,.1*longitudinal+.32))
        *smoothstep(1.,3.,longitudinal)*.56*exp(-lift);
      color+=rearLight(v.xz,noise,.42,carEye.x,lift);
      float pad=max(.001,fwidth(lane));
      color+=vec3(.63,.59,.56)*(1.-smoothstep(.007,.007+pad,abs(lane-.914)))*(.009/(.009+pad));
    }else if(kind==32.){
      float glow=1.-smoothstep(.0,.56,distance(tile,vec2(.5,.4)));
      color=mix(.48*paint,vec3(.82,.93,1.),glow);
    }else if(kind>=${passSignKind}.){
      color=texture2D(passes,vec2(tile.x,1.-(kind-${passSignKind}.+.025+.95*(1.-tile.y))/${passSignRows}.)).rgb;
    }else if(kind>19.5){
      vec2 panel=vec2(tile.x,1.-(kind-20.+.015+.97*(1.-tile.y))*.25);
      color=texture2D(stores,panel).rgb;
      float gleam=pow(max(0.,cos(tile.x*18.+tile.y*1.5+dot(normalize(v-cameraPosition).xz,vec2(4.,2.)))),12.);
      color=color*(1.-rim*.37)+.23*haze*(rim+gleam);
    }else{
      vec2 panel=vec2(tile.x,1.-(kind-12.+(1.-tile.y))*.125);
      color=texture2D(adverts,panel).rgb;
      float scan=.91+.09*sin(tile.y*104.+clock*3.);
      color*=mix(scan,1.,smoothstep(20.,100.,dist));
    }
${pc?`    if(pcFacadeDetail>.5&&(kind==0.||kind==4.||kind==5.))color=pcFacadeRelief(color,v,dpX,dpY,kind,dist,storm.y);
    if(solidFace)color*=pcFullEffects>.5?pcSurfaceShadow(v,dpX,dpY):pcShadow(v);else if(kind==11.)color*=pcShadow(v);
`:''}    if(abyss>.01&&dist<reach){
      float pattern=filteredSun(v+vec3(v.y*.44,0.,v.y*.07));
      color+=abyss*vec3(.18,.79,1.)*pattern*(.3+.44*max(0.,n.y)+.38*rim);
      color*=mix(vec3(1.),vec3(.61,.8,.97),abyss);
      color=mix(color,fogCity(color,dist),abyss);
    }
    vec3 silhouette=solidFace?skylinePaint(n,dist):haze;
    vec3 lit=mix(color,silhouette,smoothstep(reach*.22,cutoff*.94,dist));
    if(storm.z>.001){
      float bright=smoothstep(.64,1.07,max(lit.x,max(lit.y,lit.z)));
      lit=mix(lit,haze,storm.z*smoothstep(26.,.55*reach,dist)*(.87-.39*bright));
      lit=veil(lit,dist,v);
    }
    if(squall.x>.001&&n.y>.72&&abyss<.1)
      lit=mix(lit,vec3(.59,.62,.86),.35*squall.x*(1.-smoothstep(22.,110.,dist)));
    gl_FragColor=sRGBTransferEOTF(vec4(lit,1.));
${pc?`    if((localLightNear(v)||headlightSurfaceNear(v))&&abyss<.1&&dist<76.&&(kind==0.||kind==4.||kind==5.||kind==11.)){
      vec3 eyeDir=normalize(cameraPosition-v),faceN=n*(dot(n,eyeDir)<0.?-1.:1.);
      vec3 reflectance=sRGBTransferEOTF(vec4(kind==11.?color:paint,1.)).rgb;
      float roughness=kind==11.?mix(.76,.27,storm.y):kind==5.?.43:.71;
      gl_FragColor.rgb+=(localDirectLight(reflectance,v,faceN,eyeDir,roughness,kind==5.?.22:0.)+headlightSurface(reflectance,v,faceN,eyeDir,roughness))
        *(1.-smoothstep(.20*reach,.65*reach,dist));
    }
`:''}
  }
`}
const fragment=facadeShader()
let pcFragment
const pcVariant=()=>pcFragment??=facadeShader(true)
export function sidewalk(mesh,tile,gate){
  // Raised bevels end before every junction. Each segment follows actual
  // ground elevations, including the crowns and dips of the city grid.
  if(!paved(tile.x,tile.z))return
  const point=(out,axis,side,s,d,h)=>{
    const x=tile.x+(axis?d*side:s)
    const z=tile.z+(axis?s:d*side)
    out[0]=x;out[1]=elevation(x,z)+h;out[2]=z
  }
  const section=(row,axis,side,s,lift)=>{
    point(row[0],axis,side,s,curb.edge,.013)
    point(row[1],axis,side,s,curb.face,lift)
    point(row[2],axis,side,s,curb.lip,lift-.012)
    point(row[3],axis,side,s,curb.back,lift*.42)
  }
  // The packed writer consumes all coordinates synchronously. Two rows
  // are enough for every strip of this tile, including the bevel faces.
  let left=[[0,0,0],[0,0,0],[0,0,0],[0,0,0]],right=[[0,0,0],[0,0,0],[0,0,0],[0,0,0]]
  for(const axis of [0,1])for(const side of [-1,1]){
    const gap=!axis&&(gate&&side===-gate.dir||trailAt(tile.x,tile.z))
    let end=NaN
    for(let i=0;i<16;i++){
      if(gap&&i>=6&&i<10){end=NaN;continue}
      const a=-curb.end+i*curb.end/8,b=a+curb.end/8
      // Reuse only an exact adjoining sample, never across an opening.
      if(end!==a)section(left,axis,side,a,i===0?curb.low:curb.rise)
      section(right,axis,side,b,i===15?curb.low:curb.rise)
      mesh.quad(left[0],right[0],right[1],left[1],0x55476b)
      mesh.quad(left[1],right[1],right[2],left[2],i%4===0?0x927887:0x735f82)
      mesh.quad(left[2],right[2],right[3],left[3],i%2?0x423652:0x493856,4)
      const spare=left
      left=right;right=spare;end=b
      if(i%4===2){
        const x=tile.x+(axis?side*49.11:a+2)
        const z=tile.z+(axis?a+2:side*49.11)
        // One inset grate instead of five complete cuboids per drain.
        const w=axis?.21:.335,d=axis?.335:.21,y=elevation(x,z)+.245
        mesh.quad([x-w,y,z-d],[x-w,y,z+d],[x+w,y,z+d],[x+w,y,z-d],0x717185,8)
      }
    }
  }
}

function canyonArch(mesh){
  const z=666,x=-480+hairpin(z),y=elevation(x,z)
  const stone=0x5b455c,trim=0x9c6e70,light=0xfeb86c
  for(const {x:x0,y:floor,w,h,d} of canyonPiers){
    mesh.box(x0,floor,z,w,h,d,stone,4)
    mesh.box(x0,y+6.84,z,3.75,.39,4.35,trim)
    mesh.box(x0,y+7.25,z,2.52,2.37,2.71,stone,4)
    mesh.box(x0,y+8.94,z,1.61,.39,1.64,light,2)
    mesh.glow(x0,y+8.95,z,light,6.6)
  }
  mesh.box(x,y+7.61,z,25.9,1.07,1.36,stone,4)
  mesh.box(x,y+7.4,z,25.2,.089,1.42,light,2)
  marquee(mesh,x,y+7.38,z+.755,8.62,1.42,6,1)
  marquee(mesh,x,y+7.38,z-.755,8.62,1.42,6,-1)
}
function obstacle(m,b){
  if(b.kind==='keep'||b.kind==='portal')return
  if(b.kind==='pier'||b.kind==='dome')return drownedHall(m,b)
  const {x,y,z,w,d,h,kind,top:t,serial:i}=b
  const neon=[0xff538e,0x68ffed,0xffbc62,0x66ccff,0xd18aff][i%5]
  if(carved(m,b))return
  const city=['tower','crown','rib','roof','atrium'].includes(kind)
  if(city){
    // Vary bay spacing and glazing tint per address, stable across map seams.
    const facade=[0x30285d,0x301b49,0x143457,0x1e2346,0x272d54,0x43204d,0x163948,0x322553]
    m.box(x,y,z,w,h,d,facade[Math.floor(hash(i+434)*8)%8],1)
    m.box(x,t-.49,z,w+.12,.38,d+.12,neon,2)
    if(kind==='crown'||kind==='tower'){
      const crown=hash(i+719)
      m.box(x+(crown-.5)*w*.26,t,z,w*(.45+crown*.26),4,d*(.86-.43*crown),0x28214b,1)
      if(crown>.82){
        // Stepped lantern spires and a pair of luminous observation decks.
        for(let level=0;level<3;level++){
          const span=Math.min(w,d)*(.42-.11*level),base=t+4+level*3
          m.box(x,base,z,span,2.7,span,0x202041,4)
          m.box(x,base+2.7,z,span+.4,.3,span+.4,level===1?0xffbe86:neon,2)
        }
      }else if(crown>.58){
        for(const s of [-1,1])m.box(x+s*w*.32,t-2,z,.49,9+8*crown,.49,neon,2)
      }else if(crown<.25)m.box(x,t+3.99,z,w*.85,.35,d*.92,neon,2)
      m.box(x,t+4,z,.3,7,.3,neon,2)
      m.glow(x,t+(crown>.82?13:11),z,neon,5.7)
      const id=b.area===2?[0,1,7,4][i%4]:b.area===5?[2,4,7][i%3]:[3,7,5,3][i%4]
      // Terraces, recessed window bays and lower masonry alter silhouette
      // and parallax. Keep the approved window and rooftop stunt apertures.
      if(kind==='tower'&&h>15){
        const trim=i%3===0?0xb5a6bf:0x49405f
        const base=Math.min(h*.18,5.2)
        m.box(x,y+.9,z,w+.19,base,d+.19,0x302a48,4)
        for(const side of [-1,1]){
          const face=z+side*d*.503
          const bay=side*w*.32
          for(const row of [y+base+4,y+h*.54,y+h*.77]){
            if(row+1>t-1)continue
            m.box(x+bay,row,face,w*.27,.33,1.30,trim)
            m.box(x+bay,row+.33,face+side*.59,w*.25,.22,.07,neon,2)
            for(const a of [-1,1])m.box(x+bay+a*w*.105,row-1.6,face,.31,1.61,.62,trim)
          }
          m.box(x-side*w*.39,y+base,face,.57,h*.61,.79,trim,4)
        }
        m.box(x,t+.4,z,w*.78,1.25,d*.84,0x383052,4)
        for(const side of [-1,1])m.box(x+side*w*.36,t+1.6,z,w*.07,2.1,d*.39,trim)
      }
      if(h>40&&i%3!==0){
        const spire=h*(.13+.06*hash(i+233))
        m.box(x,t+3.9,z,w*.36,spire,d*.43,0x231944,1)
        m.box(x,t+3.9+spire,z,w*.36,.64,d*.43,neon,2)
      }
      for(const s of [-1,1]){
        const hh=Math.min(h*.29,w*.237)
        const py=y+Math.max(3,Math.min(h*.45,14+hash(i)*12))
        if(py+hh<t-1&&(i%4===0||hash(i*529+s*73)>.61))marquee(m,x,py,z+s*(d*.5+.047),w*.88,hh,id,s)
        if(b.kind==='tower'&&h>15){
          const c=x+s*w*.5
          m.box(c,y+8,z,.48,.41,d*1.04,neon,2)
          m.box(c,y+7.13,z,.44,.47,d*1.04,0x231832,4)
        }
      }
    }
    for(const side of [-1,1]){
      m.box(x+side*(w/2-.57),y,z,.28,h,d+.1,neon,2)
      if(kind==='rib'){
        for(let i=0;i<9;i++)m.box(x+side*w/2,y,z-d*.5+i*d/8,.27,h,.25,0x79ffeb,2)
        for(const y0 of [y+.58,t-1])m.box(x+side*w/2,y0,z,.21,.23,d,0xf2619f,2)
      }
    }
    if(kind==='atrium'||kind==='roof'){
      m.box(x,t-.09,z,w,.1,d,0x281e47)
      for(const s of [-1,1])m.box(x+6.6*s,t+.013,z,.22,.02,d,0xffc247,2)
    }
  }else{
    if(!paintTapeLodge(m,b))m.box(x,y,z,w,h,d,0x354070)
    m.box(x,t,z,.7*w,.28*h,.7*d,0x2d1f58)
    m.box(x,t,z,w+.08,.45,d+.08,neon,2)
    marquee(m,x,t-3,z+d*.5+.05,11,2.7,5)
  }
}
function jump(m,r){
  const dark=0x291e55
  for(let i=0;i<18;i++){
    const step=(r.dir??1)*r.d/18
    const a=r.z+i*step,b=a+step
    const ya=rampLevel(r,a),yb=rampLevel(r,b)
    const l=r.x-r.w/2,h=r.x+r.w/2
    m.quad([l,ya,a],[l,yb,b],[h,yb,b],[h,ya,a],dark,3)
    for(const x of [l,h]){
      m.quad([x,ya,a],[x,yb,b],[x,r.base,b],[x,r.base,a],dark,1)
      m.quad([x,ya+.19,a],[x,yb+.19,b],[x,yb-.05,b],[x,ya-.05,a],0x57ffe9,2)
    }
  }
  m.box(r.x,r.base,r.z,r.w,r.h,.14,0x152151)
}
export function facadeMaterial(u,opaque=false,desktop=false){
  localLightUniforms(u)
  headlightSurfaceUniforms(u)
  u.pcFullEffects??={value:0}
  u.pcFacadeDetail??={value:0}
  for(const key of ['pcSurfaceDetail','pcNormalMap','pcRoughnessMap','pcMaterialAO','pcParallaxFx'])u[key]??={value:1}
  u.pcFoliage??={value:1}
  u.passes??={value:null}
  u.marbleArch??={value:archMatrices()}
  u.shelterParts??={value:shelterMatrices()}
  const defines=opaque?{INSIDE_FACADE:1}:{}
  if(desktop)defines.FACADE_RELIEF=1
  return installPcCitySurface(u,new T.ShaderMaterial({uniforms:u,side:T.DoubleSide,defines,
    vertexShader:`attribute vec4 tint;
      uniform mat4 marbleArch[3];
      uniform mat4 shelterParts[${shelterRenderEnd-shelterRenderBase}];
      varying vec3 v,paint;
      varying vec2 streetUV,tile;
      flat varying float kind;
      void main(){
        vec4 local=vec4(position,1.);
        kind=tint.w;
        if(kind>=${shelterRenderBase}.&&kind<${shelterRenderEnd}.){
          local=shelterParts[int(kind)-${shelterRenderBase}]*local;
          kind=4.;
        }
        if(kind>=${archBase}.&&kind<${archEnd}.){
          int tag=int(kind)-${archBase};
          local=marbleArch[tag/8]*local;
          kind=float(tag%8);
        }
        #ifdef USE_INSTANCING
          local=instanceMatrix*local;
        #endif
        v=(modelMatrix*local).xyz;
        streetUV=local.xz;
        int corner=gl_VertexID%4;
        tile=vec2((corner==1||corner==2)?1.:0.,corner>1?1.:0.);
        paint=tint.rgb/255.;
        #ifdef USE_INSTANCING_COLOR
          if(kind==2.)paint*=instanceColor;
        #endif
        gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
      }`,fragmentShader:fragment}),pcVariant)
}
// The corner index matters for UV-mapped panels. Plain stone, paint,
// glass and asphalt details use world position and a constant finish.
// Share positions only when the shader inputs agree at Float32 precision.
export class TileWriter extends Geometry {
  p=new Float32Array(12288)
  c=new Uint8Array(16384)
  indices=new Uint32Array(6144)
  links=new Uint32Array(4096)
  buckets=new Uint32Array(4096)
  lanes=new Uint32Array([0,1,2,3])
  elements=0
  vertex(x,y,z,hex,mode,corner=-1){
    x=Math.fround(x);y=Math.fround(y);z=Math.fround(z)
    // Hash only selects the chain. Compare every component before reuse.
    const key=(Math.imul(x*139,73856093)^Math.imul(y*139,19349663)^
      Math.imul(z*139,83492791)^hex^mode*307)&4095
    let p=this.p,c=this.c
    const r=hex>>16&255,g=hex>>8&255,b=hex&255
    // Ridge asphalt (kind 11) uses only tile.y. Preserve the left/right
    // row while welding consecutive deck quads at the exact same edge.
    const laneMask=mode===11?2:3
    for(let id=this.buckets[key]-1;id>=0;id=this.links[id]-1){
      if(corner>=0&&((id^corner)&laneMask)!==0)continue
      const i=id*3,j=id*4
      if(p[i]===x&&p[i+1]===y&&p[i+2]===z&&c[j]===r&&c[j+1]===g&&c[j+2]===b&&c[j+3]===mode)return id
    }
    // Preserve gl_VertexID % 4 for signs and decorated panels. Other
    // faces fill the shortest lane so the packed stream stays dense.
    const lanes=this.lanes
    if(corner<0){
      const a=lanes[0]<lanes[1]?0:1,b=lanes[2]<lanes[3]?2:3
      corner=lanes[a]<lanes[b]?a:b
    }else if(laneMask===2&&lanes[corner^1]<lanes[corner])corner^=1
    const id=lanes[corner]
    lanes[corner]+=4
    if(id>=this.links.length){
      const n=this.links.length*2
      this.p=new Float32Array(n*3);this.p.set(p);p=this.p
      this.c=new Uint8Array(n*4);this.c.set(c);c=this.c
      const links=new Uint32Array(n)
      links.set(this.links);this.links=links
    }
    this.links[id]=this.buckets[key];this.buckets[key]=id+1
    const i=id*3,j=id*4
    p[i]=x;p[i+1]=y;p[i+2]=z
    c[j]=r;c[j+1]=g;c[j+2]=b;c[j+3]=mode
    return id
  }
  face(a,b,c,d){
    const j=this.elements
    if(j===this.indices.length){
      const data=new Uint32Array(j*2)
      data.set(this.indices);this.indices=data
    }
    const k=this.indices
    k[j]=a;k[j+1]=b;k[j+2]=c;k[j+3]=a;k[j+4]=c;k[j+5]=d
    this.elements+=6
  }
  quad(a,b,c,d,hex,mode=0){
    const uv=archFinish(mode)>4&&!isShelterKind(mode)
    this.face(this.vertex(a[0],a[1],a[2],hex,mode,uv?0:-1),
      this.vertex(b[0],b[1],b[2],hex,mode,uv?1:-1),
      this.vertex(c[0],c[1],c[2],hex,mode,uv?2:-1),
      this.vertex(d[0],d[1],d[2],hex,mode,uv?3:-1))
  }
  box(x,y,z,w,h,d,hex,mode=0){
    if(archFinish(mode)>4&&!isShelterKind(mode))return super.box(x,y,z,w,h,d,hex,mode)
    const l=x-w*.5,r=x+w*.5,a=z-d*.5,b=z+d*.5,t=y+h
    const v0=this.vertex(l,y,a,hex,mode),v1=this.vertex(l,y,b,hex,mode)
    const v2=this.vertex(r,y,b,hex,mode),v3=this.vertex(r,y,a,hex,mode)
    const v4=this.vertex(l,t,a,hex,mode),v5=this.vertex(l,t,b,hex,mode)
    const v6=this.vertex(r,t,b,hex,mode),v7=this.vertex(r,t,a,hex,mode)
    this.face(v0,v1,v5,v4);this.face(v1,v2,v6,v5)
    this.face(v2,v3,v7,v6);this.face(v3,v0,v4,v7)
    this.face(v4,v5,v6,v7);this.face(v0,v1,v2,v3)
  }
  finish(){
    const g=new T.BufferGeometry(),n=Math.max(...this.lanes)-3,m=this.elements
    // Empty lane tails are never indexed, but Three scans all positions
    // for bounding volumes. Never inherit coordinates from the last tile.
    for(let k=0;k<4;k++)for(let v=this.lanes[k];v<n;v+=4){
      this.p.copyWithin(v*3,0,3)
      this.c.copyWithin(v*4,0,4)
    }
    g.setAttribute('position',new T.BufferAttribute(this.p.slice(0,n*3),3))
    g.setAttribute('tint',new T.BufferAttribute(this.c.slice(0,n*4),4))
    const data=this.indices.subarray(0,m)
    g.setIndex(new T.BufferAttribute(n<=65535?new Uint16Array(data):data.slice(),1))
    g.userData.compact=true
    g.setDrawRange(0,m)
    this.reset()
    return g
  }
  reset(){
    this.buckets.fill(0)
    for(let i=0;i<4;i++)this.lanes[i]=i
    this.elements=0
  }
}
export function* makeBlocks(scene,u,brush,mat,inner,gl,signal){
  // A rebuilt City scene can reuse both facade uniforms; start its
  // per-tile cache and matrix array with the same intact identity state.
  for(const part of u.marbleArch.value)part.identity()
  for(const part of u.shelterParts.value)part.identity()
  const horizon=distantCity(scene,u)
  const light=lights(scene,u)
  yield
  u.adverts={value:lightbox()}
  yield
  u.stores={value:shopSheet()}
  yield
  u.passes.value=passSigns()
  yield
  const list=[]
  const mesh=new TileWriter()
  mesh.templeFinish=!!mat.defines.FACADE_RELIEF
  let staticBytes=0
  for(const c of chunks){
    mesh.glow=light.glow
    mesh.brush=brush
    const gate=gateTile(c.x,c.z)
    sidewalk(mesh,c,gate)
    if(gate)paintMouth(mesh,gate)
    stations(mesh,c)
    if(c.x===-420&&c.z===660)canyonArch(mesh)
    if(parkingTile(c))paintParking(mesh,c)
    else{
      streetscape(mesh,c)
      districtArt(mesh,c)
      paintBiome(mesh,c)
      paintCopperCanopy(mesh,c)
      paintMoonchalk(mesh,c)
      paintBasilicaPerimeter(mesh,c)
      paintOrbitalMarker(mesh,c)
      paintCathedralMarker(mesh,c)
      paintBasslineMarker(mesh,c)
      paintBiomeTransitions(mesh,c)
      paintTrail(mesh,c,elevation)
      winterWalk(mesh,c)
      paintMeet(mesh,c)
      for(const b of c.solids)if(b.kind!=='portal'&&b.kind!=='sceneProp'&&!quarterArt(mesh,b)&&!carvedBiome(mesh,b)){obstacle(mesh,b);storefront(mesh,b)}
      for(const r of ramps)if(r.x>=c.x-block*.5&&r.x<c.x+block*.5&&r.z>=c.z-block*.5&&r.z<c.z+block*.5)jump(mesh,r)
    }
    // Include both programs in the menu's existing compile queue.
    const item=new T.Mesh(mesh.finish(),list.length===1?inner:mat)
    const geometry=item.geometry
    staticBytes+=geometry.attributes.position.array.byteLength+geometry.attributes.tint.array.byteLength+geometry.index.array.byteLength
    item.userData.window=prepareTileWindow(geometry)
    if(marbleTile(c))item.userData.marbleArch=prepareArch(geometry,item.userData.window)
    const shade=shelterTile(c)
    if(shade)item.userData.shelter=prepareShelterTile(shade,geometry,item.userData.window)
    // Group after widening the leaves for the falling arch and shelters.
    // The tile already has its own box/frustum test; no second envelope.
    item.userData.window.coarse=groupBounds(item.userData.window,false)
    item.userData.bounds=geometry.boundingBox.clone()
    item.userData.range=-1
    item.frustumCulled=false
    scene.add(item)
    list.push(item)
    yield
  }
  const glow=light.finish(),trimGlow=prepareGlowWindow(glow.geometry)
  const nearby=nearbyCells(block),visible=[]
  let margin=0
  for(let i=0;i<list.length;i++){
    const mesh=list[i],s=mesh.geometry.boundingSphere,c=chunks[i]
    mesh.visible=false
    mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=false
    margin=Math.max(margin,s.radius+13+Math.hypot(s.center.x-c.x,s.center.z-c.z))
  }
  // Three keeps vertex buffers resident once a block has been drawn. Evict
  // only distant, cold blocks. Preserve the original index and CPU attributes
  // so a returning driver gets exactly the same mesh without another bake.
  u.cityResident={value:0}
  const stream=u.cityStream={cold:0,prepared:0,hits:0,evicted:0,reused:0,refills:0,spareBytes:0,liveBytes:0,staticBytes,uploadedBytes:0}
  const buffers=tileBuffers(gl,stream)
  buffers.prime(60)
  const future=new T.Frustum(),nextEye=new T.Vector3()
  const resident=new Set()
  let frame=0,nextWarm=0,turn=0,prevX=0,prevZ=0,awaySince=null
  gl.canvas.addEventListener('webglcontextrestored',()=>{
    buffers.restore(list)
    buffers.prime(60)
    resident.clear()
    u.cityResident.value=0
    resetVisibility()
  },{signal})
  // Rotate a second frustum about the eye. A slide can point the camera
  // across a junction well before the velocity follows it. A sudden view
  // switch should not be extrapolated as a turn.
  function predict(frustum,eye,p,speed,dt,reset,canLead){
    const dir=frustum.planes[5].normal
    const cross=prevX*dir.z-prevZ*dir.x
    if(reset||!dt||Math.abs(cross)>.35||prevX*dir.x+prevZ*dir.z<.5)turn=0
    else turn=T.MathUtils.damp(turn,cross/dt,16,dt)
    prevX=dir.x
    prevZ=dir.z
    const spin=Math.abs(turn)>.115?turn:0
    // A turning camera can reveal a new street even at walking speed or
    // while stationary. No extra work on a parked, unchanged view.
    if(!canLead||!(speed>12||spin!==0))return false
    const ahead=Math.min(1.25,145/Math.max(1,speed),.55/(Math.abs(spin)+.001))
    const cs=Math.cos(spin*ahead),sn=Math.sin(spin*ahead)
    nextEye.set(eye.x+p.mx*ahead,eye.y,eye.z+p.mz*ahead)
    for(let i=0;i<6;i++){
      const plane=frustum.planes[i],n=plane.normal,out=future.planes[i]
      out.normal.set(cs*n.x-sn*n.z,n.y,sn*n.x+cs*n.z)
      out.constant=plane.distanceToPoint(eye)-out.normal.dot(nextEye)
    }
    return true
  }
  function draw(p,eco,frustum,eye,busy,dt,reset,g,reduced){
    awaySince=null
    frame++
    horizon(eye,frustum)
    trimGlow(eye,u.reach.value)
    for(const mesh of visible)mesh.visible=false
    visible.length=0
    const now=performance.now(),speed=Math.hypot(p.mx,p.mz)
    const lead=predict(frustum,eye,p,speed,dt,reset,!busy&&now>=nextWarm)
    let candidate=null,best=Infinity,cold=false
    // Future translation is bounded by the actual prediction horizon;
    // a camera-only turn needs no additional radial scan.
    for(const i of nearby(p,u.reach.value+margin+(lead?Math.min(145,speed*1.25):0))){
      const c=chunks[i],mesh=list[i]
      const sphere=mesh.geometry.boundingSphere
      const data=mesh.userData
      if(data.range!==u.reach.value){
        data.range=u.reach.value
        data.limit=(data.range+sphere.radius+13)**2
      }
      const tx=size*Math.round((p.x-c.x)/size),tz=size*Math.round((p.z-c.z)/size)
      const x=tx+sphere.center.x-p.x,z=tz+sphere.center.z-p.z
      const d2=x*x+z*z
      if(d2>=data.limit&&(!lead||data.seen||cold))continue
      if(mesh.position.x!==tx||mesh.position.z!==tz){
        mesh.position.set(tx,0,tz)
        mesh.updateMatrix()
        mesh.matrixWorld.copy(mesh.matrix)
        data.bounds.copy(mesh.geometry.boundingBox).translate(mesh.position)
      }
      mesh.visible=d2<data.limit&&frustum.intersectsBox(data.bounds)&&
        drawSpatialWindow(mesh.geometry,data.window,mesh.position,frustum,eye,u.reach.value)
      if(mesh.visible){
        if(data.marbleArch)updateArch(data.marbleArch,g?.streets?.active,g?.time??0,reduced,u.marbleArch.value)
        const shelter=data.shelter
        if(shelter)updateShelterTile(shelter,g?.streets?.shelters?.[shelter.shade.id],g?.time??0,reduced,u.shelterParts.value)
        const {min,max}=data.bounds
        const dx=Math.max(max.x-eye.x,eye.x-min.x),dy=Math.max(max.y-eye.y,eye.y-min.y)
        const dz=Math.max(max.z-eye.z,eye.z-min.z)
        mesh.material=dx*dx+dy*dy+dz*dz<(u.reach.value*.88*.76-.05)**2?inner:mat
        // Three sorts by material before distance. Keep near, opaque
        // streets ahead of the surrounding tiles that use discard.
        mesh.renderOrder=mesh.material===inner?0:1
        if(!data.seen){
          buffers.enter(mesh)
          resident.add(mesh)
          stream.cold++
          cold=true
        }
        if(data.warm){stream.hits++;data.warm=false}
        data.seen=frame
        visible.push(mesh)
      }else if(lead&&!cold&&!data.seen&&d2<best){
        if(!future.intersectsBox(data.bounds)||data.bounds.distanceToPoint(nextEye)>=u.reach.value)continue
        if(!drawSpatialWindow(mesh.geometry,data.window,mesh.position,future,nextEye,u.reach.value))continue
        candidate=mesh
        best=d2
      }
    }
    const limit=Math.max(48,visible.length+20)
    // Prepare at most one block between visible uploads and avoid
    // competing with a remote driver's body or wheels.
    const prepare=!!candidate&&!cold
    // Reclaim at most one location per frame. Keep the driver's immediate
    // surroundings through a spin and prefer an older tile behind the car.
    const excess=resident.size-limit
    if(excess>12||!busy&&!cold&&(excess>0||excess===0&&prepare)){
      let stale=null,score=0
      const bias=170/Math.max(2,speed)
      for(const m of resident){
        const age=frame-m.userData.seen
        if(age<48)continue
        const c=m.geometry.boundingSphere.center
        const x=wrap(c.x-p.x),z=wrap(c.z-p.z)
        const d2=x*x+z*z
        if(d2<(u.reach.value+55)**2)continue
        if(lead&&m.userData.warm&&future.intersectsBox(m.userData.bounds)&&
          m.userData.bounds.distanceToPoint(nextEye)<u.reach.value)continue
        const rank=d2-bias*(x*p.mx+z*p.mz)
        if(rank>score){stale=m;score=rank}
      }
      if(stale){
        buffers.leave(stale)
        stale.userData.seen=0
        stale.userData.warm=false
        resident.delete(stale)
        stream.evicted++
      }
    }
    if(prepare&&resident.size<limit){
      // A failed speculative allocation must not hide a cold tile from
      // the next lookahead or be counted as a hit when it becomes visible.
      if(buffers.enter(candidate)){
        candidate.userData.seen=frame
        candidate.userData.warm=true
        resident.add(candidate)
        stream.prepared++
      }
      nextWarm=now+34
    }
    u.cityResident.value=resident.size
  }
  function park(mesh){
    buffers.leave(mesh,false)
    mesh.visible=false
    mesh.userData.seen=0
    mesh.userData.warm=false
    resident.delete(mesh)
    u.cityResident.value=resident.size
  }
  function resetVisibility(){
    for(const mesh of visible)mesh.visible=false
    visible.length=0
    awaySince=null
    nextWarm=turn=prevX=prevZ=0
  }
  function quiet(){
    resetVisibility()
    buffers.clearSpare()
  }
  // While Home is briefly open retain the live blocks for a cheap return.
  // The shared renderer's existing idle cadence then releases one tile per
  // draw. A different actual mode drops them all before rendering its world.
  // The immutable CPU tiles and City shader/material owners remain ready.
  draw.trim=()=>{
    const mesh=resident.values().next().value
    if(mesh){park(mesh);return true}
    quiet()
    return false
  }
  // The connected ridge hides the town without changing renderer owners.
  // Retire town buffers only after a short committed ride, not a U-turn at
  // the tunnel mouth. Draws continue to use full City data upon return.
  // The visible tile list is the only structural environment shadow input.
  // The caster controller owns its filtered CPU geometry and excludes
  // fade-range surfaces; never lend an evictable GL buffer or skyline batch.
  draw.shadowCasters=()=>visible
  draw.hide=(now=performance.now())=>{
    awaySince??=now
    if(now-awaySince>=1500)draw.trim()
  }
  draw.release=()=>{
    for(const mesh of resident)park(mesh)
    quiet()
  }
  return draw
}
