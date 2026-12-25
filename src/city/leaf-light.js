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

// Geometric normals from the instanced world position, so leaf tilt, local
// slope and camera side all matter. Thin-sheet diffuse transmission is a
// bounded approximation to subsurface scattering, not a screen-space glow.
export const leafTransmissionGLSL=`
vec3 leafTransmission(vec3 hue, vec3 world, vec3 face, float dry){
  float n2=dot(face,face);
  if(n2<1.e-14||dry<=0.)return hue;
  vec3 n=face*inversesqrt(n2);
  vec3 eye=cameraPosition-world;
  vec3 v=eye*inversesqrt(max(dot(eye,eye),1.e-8));
  n*=dot(n,v)>=0.?1.:-1.;
  // The actual City sky's sunset bearing; clouds and submersion attenuate it.
  vec3 sun=normalize(vec3(-.171,.19,-1.));
  float back=max(0.,-dot(n,sun));
  float facing=max(0.,dot(-v,sun));
  float transmit=back*(.38+.62*facing*facing)*dry;
  vec3 thinTint=vec3(.40,.16,.075)*(vec3(.22)+sqrt(max(hue,vec3(0.))));
  return hue+transmit*thinTint;
}
`

export function cityLeafMaterial(stock,kind){
  const declaration=kind==='palm'?'':'attribute vec4 tint;'
  const blade=kind==='palm'
    ?`float(gl_VertexID >= ${trunkVertices} && (gl_VertexID - ${trunkVertices}) % 12 >= 4)`
    :'float(tint.w == 4.)'
  // Preserve the original material & shared geometry exactly when off.
  // The optional program is constructed only after the user enables PC.
  return new ShaderMaterial({
    uniforms:stock.uniforms,side:stock.side,vertexColors:true,
    vertexShader:`varying float blade; ${declaration}\n`+stock.vertexShader.replace('hue=color.rgb;',`hue=color.rgb; blade=${blade};`),
    fragmentShader:'varying float blade;\n'+leafTransmissionGLSL+stock.fragmentShader
      .replace('float d=distance(v,cameraPosition);','vec3 face=cross(dFdx(v),dFdy(v)); float d=distance(v,cameraPosition);')
      .replace('gl_FragColor=vec4(mix(hue,',`vec3 lit=hue;
        if(blade>.5)lit=leafTransmission(hue,v,face,(1.-submerged)*(1.-abyss)*(1.-.78*storm.z));
        gl_FragColor=vec4(mix(lit,`)
  })
}
