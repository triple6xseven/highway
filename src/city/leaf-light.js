import {ShaderMaterial} from 'three'

// The packed Palm GLB has no material/normal attributes. Verify the actual
// authored layout before using vertex IDs: twenty-two eight-sided trunk
// segments, then 221 rachis + two blade quads. Each blade attaches to the
// centre line of the corresponding rachis. No colour-based leaf heuristic.
const trunkVertices=704,frondSections=221,vertices=trunkVertices+12*frondSections
export function supportsPalmBlades(geometry){
  const p=geometry.getAttribute('position'),index=geometry.index
  if(p?.itemSize!==3||p.count!==vertices||index?.count!==vertices*1.5)return false
  for(let i=0,j=0;i<vertices;i+=4,j+=6){
    if(index.getX(j)!==i||index.getX(j+1)!==i+1||index.getX(j+2)!==i+2||
        index.getX(j+3)!==i||index.getX(j+4)!==i+2||index.getX(j+5)!==i+3)return false
  }
  for(let i=0;i<trunkVertices;i+=32){
    const y=i/32*.35
    for(let j=i;j<i+32;j+=4){
      if(!(Math.abs(p.getY(j)-y)<=.0001&&Math.abs(p.getY(j+1)-y)<=.0001&&
        Math.abs(p.getY(j+2)-y-.35)<=.0001&&Math.abs(p.getY(j+3)-y-.35)<=.0001))return false
    }
  }
  const axes=['getX','getY','getZ']
  for(let i=trunkVertices;i<vertices;i+=12){
    for(const axis of axes){
      const a=(p[axis](i)+p[axis](i+1))*.5,b=(p[axis](i+2)+p[axis](i+3))*.5
      if(!Number.isFinite(a)||!Number.isFinite(b))return false
      if(!(Math.abs(p[axis](i+4)-a)<=.0001&&Math.abs(p[axis](i+8)-a)<=.0001&&
         Math.abs(p[axis](i+5)-b)<=.0001&&Math.abs(p[axis](i+9)-b)<=.0001))return false
    }
  }
  return true
}

// Effective thin-sheet transport. The assets have sheet geometry, not
// measured volume. These are authored optical thicknesses in millimetres;
// extinction below is an RGB attenuation coefficient in inverse mm.
// Backlit diffuse transmission follows Beer–Lambert optical depth along
// incoming and outgoing paths. It is not volumetric diffusion or shadows.
export const leafTransmissionGLSL=`
vec3 leafTransmission(vec3 hue, vec3 world, vec3 face, float dry, float thicknessMm){
  float n2=dot(face,face);
  vec3 eye=cameraPosition-world;
  float v2=dot(eye,eye);
  if(!(n2>1.e-14&&n2<1.e12&&v2>1.e-8&&v2<1.e12&&dry>0.&&thicknessMm>0.))return hue;
  vec3 n=face*inversesqrt(n2),v=eye*inversesqrt(v2);
  n*=dot(n,v)>=0.?1.:-1.;
  // The actual City sky's sunset bearing. Light arrives on the opposite
  // side of the leaf and the outward hemisphere carries the scattered light.
  vec3 sun=normalize(vec3(-.171,.19,-1.));
  float back=clamp(-dot(n,sun),0.,1.);
  if(back<=0.)return hue;
  float outgoing=clamp(dot(n,v),0.,1.);
  float facing=clamp(dot(-v,sun),0.,1.);
  vec3 pigment=sqrt(clamp(hue,vec3(0.),vec3(1.)));
  vec3 extinction=mix(vec3(2.55,2.40,2.75),vec3(.40,.37,.49),pigment);
  // Scattering is approximated at the sheet's mid-plane. Half the depth
  // is travelled along each ray; oblique paths attenuate more. Clamp the
  // grazing denominator and authored depth to avoid unbounded arithmetic.
  float path=.5*clamp(thicknessMm,.18,2.)*(1./max(.18,back)+1./max(.25,outgoing));
  vec3 transport=exp(-extinction*min(path,10.));
  vec3 scattered=mix(vec3(.22),pigment,.78)*vec3(.55,.39,.22);
  float illumination=back*(.32+.68*facing*facing)*clamp(dry,0.,1.);
  return hue+illumination*transport*scattered;
}

// Ornament mode 10 is reserved for the authored flower/lily sheets in the
// City façade pipeline. Keep its painted/plasma animation in display space;
// calculate transmission in linear space and add only its new contribution.
float ornamentalLeafThickness(vec2 tile){
  return mix(1.15,.22,clamp(length(clamp(tile,0.,1.))*.70710678,0.,1.));
}
vec3 ornamentalLeafTransmission(vec3 hue,vec3 world,vec3 face,float dry,vec2 tile){
  vec3 base=sRGBTransferEOTF(vec4(max(hue,vec3(0.)),1.)).rgb;
  vec3 lit=leafTransmission(base,world,face,dry,ornamentalLeafThickness(tile));
  if(all(equal(lit,base)))return hue;
  return hue+sRGBTransferOETF(vec4(lit,1.)).rgb-sRGBTransferOETF(vec4(base,1.)).rgb;
}
`

export function cityLeafMaterial(stock,kind){
  const declaration=kind==='palm'?'':'attribute vec4 tint;'
  const blade=kind==='palm'
    ?`float(gl_VertexID >= ${trunkVertices} && (gl_VertexID - ${trunkVertices}) % 12 >= 4)`
    :'float(tint.w == 4.)'
  // Palm blade corners 0 and 1 attach to the validated rachis; their
  // effective tissue depth is greater than the free edges (2 and 3).
  // The authored fir face has its inner apex at corner 2. Treat its
  // dense needle mass as a thicker sheet than the airy outer tips.
  const thickness=kind==='palm'
    ?'mix(.23,.82,float(gl_VertexID % 4 < 2))'
    :'mix(.45,1.35,float(gl_VertexID % 4 == 2))'
  // Preserve the original material & shared geometry exactly when off.
  // The optional program is constructed only after the user enables PC.
  // A flat structural mask cannot bleed into a neighbouring trunk face.
  const varying='flat varying float blade; centroid varying float leafDepth;'
  return new ShaderMaterial({
    uniforms:stock.uniforms,side:stock.side,vertexColors:true,
    vertexShader:`${varying} ${declaration}\n`+stock.vertexShader.replace('hue=color.rgb;',
      `hue=color.rgb; blade=${blade}; leafDepth=${thickness};`),
    fragmentShader:varying+'\n'+leafTransmissionGLSL+stock.fragmentShader
      .replace('float d=distance(v,cameraPosition);','vec3 face=cross(dFdx(v),dFdy(v)); float d=distance(v,cameraPosition);')
      .replace('gl_FragColor=vec4(mix(hue,',`vec3 lit=hue;
        if(blade>.5)lit=leafTransmission(hue,v,face,(1.-submerged)*(1.-abyss)*(1.-.78*storm.z),leafDepth);
        gl_FragColor=vec4(mix(lit,`)
  })
}
