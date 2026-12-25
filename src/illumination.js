import {collection} from './collection.js'
// Rear lamp optics in body coordinates, in metres. The same sockets anchor
// the lens bloom and the diffuse light falling onto the road below the car.
// [lateral centre, height, depth, horizontal radius, vertical radius, gain]
export const optics=[
  [[.586,.652,2.227,.549,.156,.86]],
  [[.444,.707,2.25,.211,.195,.75],[.701,.707,2.25,.239,.226,.88]],
  [[.403,.695,2.256,.169,.207,.78],[.569,.695,2.256,.169,.207,.78],[.735,.695,2.256,.169,.207,.78]],
  [[.448,.737,2.257,.80,.089,.51],[.707,.635,2.235,.335,.094,.72]],
  [[.589,.666,2.24,.395,.168,.75]],
  [[.704,.698,2.235,.34,.11,.82]],
  [[.713,.645,2.235,.37,.10,.9]],
  ...collection.map((c,i)=>({
    Sundial:[[.485,.777,2.27,.194,.154,.83],[.729,.777,2.27,.194,.154,.83]],
    RAMANCHIK:[[.660,.728,2.295,.31,.152,.79]],
    Bingo:[[.672,.693,2.267,.32,.13,.87]],
    Nightclaw:[[.529,.843,2.266,.52,.155,.86]],
    // The re-stamped E46 has two independent lower red cells. Keep
    // bloom on the red glass instead of washing across the clear strip.
    'ZXC mobile':[[.520,.680,2.230,.082,.056,.44],[.760,.690,2.228,.158,.066,.60]],
    Emberjack:[[.849,.594,2.278,.147,.194,.79]]
  })[c.name]??[[[.659,.69,.66,.64,.58,.639,.787,.759,.549,.62][i%10],
    c.belt-.117+[-.068,.042,-.079,.047,-.045,0,.012,.086,.067,.096][i%10],2.267,
    [.21,.27,.39,.29,.51,.35,.26,.28,.45,.43][i%10],.125,.79]])
]

export function lampAnchor(mesh,shape){
  const lights=optics[shape]
  const falloff=[7.1,10.8,9.7,7.9,12.7,11.1,13.2][shape]??10.6
  let x=0,y=0,z=0
  for(const light of lights){
    x+=light[0]/lights.length
    y+=light[1]/lights.length
    z+=light[2]/lights.length
  }
  return (origin,spread)=>{
    // Include the pitch of the road, suspension travel and body roll. This
    // transform is evaluated only for the local car and never per road vertex.
    mesh.updateWorldMatrix(true,false)
    const e=mesh.matrixWorld.elements
    origin.set(e[12]+y*e[4]+z*e[8],e[14]+y*e[6]+z*e[10],e[0],e[2])
    spread.set(x,falloff,shape===3?.64:0)
  }
}

export const reflection=`
  uniform vec4 lampOrigin;
  uniform vec3 lampSpread;
  vec3 rearLight(vec2 surfacePoint, float fleck, float wet, float brake, float lift){
    vec2 delta=surfacePoint-lampOrigin.xy;
    if(dot(delta,delta)>196.)return vec3(0.);
    float back=dot(delta,vec2(-lampOrigin.w,lampOrigin.z));
    float side=abs(dot(delta,lampOrigin.zw)+.07*fleck);
    float lamp=side-lampSpread.x;
    float bounce=exp(-lamp*lamp*lampSpread.y);
    bounce=mix(bounce,max(bounce,1.-smoothstep(.63,1.08,side)),lampSpread.z);
    bounce*=exp(-lift-abs(back)*.51)*smoothstep(-.56,.17,back);
    // Only the actual tail lamps illuminate here. Fixed cyan rails at
    // +/-1m used to light the road even during an ordinary drift and
    // contradict custom exhaust colours. The nozzle-aligned, depth-tested
    // plume pass already reflects the displayed nitro's actual colour.
    return vec3(1.,.03,.095)*bounce*(.62+.38*wet+.4*fleck+brake*.48);
  }
`
