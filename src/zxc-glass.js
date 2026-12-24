// The touring car has a real roll cage. Render its six clear panes into
// the existing transparent tail-light draw, after the opaque car/cockpit.
// No refractive screen copy, extra draw, double-sided pass or mesh sorting.
import * as THREE from 'three'
import {zxcGlazing} from './coachworks.js'
export function appendZxcGlass(geometry,positions,colors,indices){
  const lamps=positions.length/3,normal=Array(lamps*3).fill(0),glazing=Array(lamps).fill(0)
  zxcGlazing((rows,axis,kind=1)=>{
    const start=positions.length/3,w=rows[0].length,h=rows.length
    let flip=false
    for(let i=0;i<h;i++)for(let j=0;j<w;j++){
      const a=rows[i][Math.max(0,j-1)],b=rows[i][Math.min(j+1,w-1)]
      const c=rows[Math.max(0,i-1)][j],d=rows[Math.min(i+1,h-1)][j]
      const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2]
      const X=d[0]-c[0],Y=d[1]-c[1],Z=d[2]-c[2]
      const nx=y*Z-z*Y,ny=z*X-x*Z,nz=x*Y-y*X,len=Math.hypot(nx,ny,nz)
      if(len>1e-8)flip=(nx*axis[0]+ny*axis[1]+nz*axis[2])<0
      const k=(flip?-1:1)/(len||1)
      normal.push(len?nx*k:axis[0],len?ny*k:axis[1],len?nz*k:axis[2])
      positions.push(...rows[i][j]);glazing.push(kind)
      // Side panes run top to bottom; both screens left to right.
      colors.push(j/(w-1),i/(h-1),axis[1])
      if(i&&j){
        const q=start+i*w+j,A=q-w-1,B=q-w,C=q,D=q-1
        if(flip)indices.push(A,C,B,A,D,C)
        else indices.push(A,B,C,A,C,D)
      }
    }
  })
  geometry.setAttribute('glazing',new THREE.Uint8BufferAttribute(glazing,1))
  geometry.setAttribute('normal',new THREE.Int16BufferAttribute(normal.map(n=>Math.round(n*32767)),3,true))
}

export function zxcGlassMaterial(body){
  const {coverage,braking,submerged,abyss,passRoad,paneRain,clock}=body.uniforms
  return new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,vertexColors:true,fog:true,
    // Glass: src.rgb*alpha + dst.rgb*(1-alpha). Old lamp halos:
    // src.rgb*brake + dst.rgb (alpha=0). Neither writes transparent depth.
    blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
    uniforms:{...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),coverage,braking,submerged,abyss,passRoad,paneRain,clock,echo:{value:0}},
    vertexShader:`
      #include <fog_pars_vertex>
      attribute float glazing;
      varying vec4 sampleAt;
      varying vec3 towardEye,axis;
      void main(){
        vec4 mvPosition=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
        sampleAt=vec4(color,glazing);
        towardEye=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;
        axis=mat3(modelMatrix)*normal;
      }`,
    fragmentShader:`
      #include <fog_pars_fragment>
      varying vec4 sampleAt;
      varying vec3 towardEye,axis;
      uniform vec2 coverage;
      uniform float braking,echo,submerged,abyss,passRoad,paneRain,clock;
      void main(){
        bool pane=sampleAt.a>.5;
        float gain,alpha;
        vec3 outputLight;
        if(!pane){
          // Preserve the original linear RGB glow, colour-space conversion
          // and additive braking gain. Echo cars suppress only their lamps.
          float r=length(sampleAt.xy-.5)*2.;
          float v=r<.42?mix(.81,.42,r/.42):r<.67?mix(.42,.046,(r-.42)/.25):.046*clamp((1.-r)/.33,0.,1.);
          outputLight=vec3(1.,.032,.018)*v*sampleAt.z;
          gain=(.57+.41*braking)*coverage.y*(1.-echo);alpha=0.;
        }else{
          // Match solid peers' screen-door fade, not a floating tint left
          // over their hidden body pixels. Replays use true alpha instead.
          if(echo<.5&&(coverage.x>0.||coverage.y<1.)){
            float cell=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
            if(cell<coverage.x||cell>=coverage.y)discard;
          }
          vec3 N=normalize(axis),V=normalize(towardEye),R=reflect(-V,N);
          float angle=1.-clamp(dot(N,V),0.,1.),f=angle*angle;
          // Neutral laminated steel-blue, not emissive cyan. A sky gradient
          // and a narrow reflected horizon stay attached as the camera moves.
          float sky=smoothstep(-.32,.68,R.y);
          float line=R.y+.19*R.x-.10*R.z;
          float ribbon=1.-smoothstep(.0,.082,abs(line-.23));
          float edge=1.-smoothstep(.0,.038,abs(line-.40));
          float sea=max(submerged,abyss);
          outputLight=mix(vec3(.026,.050,.073),vec3(.18,.29,.39),sky);
          outputLight=mix(outputLight,mix(vec3(.02,.07,.11),vec3(.10,.31,.44),sky),sea);
          outputLight+=vec3(.14,.20,.25)*ribbon+vec3(.08,.13,.16)*edge;
          outputLight+=passRoad*vec3(.035,.015,.045)*sky;
          float wet=paneRain*(1.-sea);
          if(wet>.01){
            vec2 uv=sampleAt.xy*vec2(16.,5.);
            float drop=fract(uv.x);uv.y+=fract(floor(uv.x)*.617)*3.+clock*.40;
            vec2 d=vec2(drop-.5,fract(uv.y)-.5);
            outputLight+=vec3(.12,.15,.18)*wet*(1.-smoothstep(.0,.022,dot(d,d)));
          }
          float border=min(min(sampleAt.x,1.-sampleAt.x),min(sampleAt.y,1.-sampleAt.y));
          float frit=1.-smoothstep(.002,.021,border);
          outputLight=mix(outputLight,vec3(.014,.023,.032),frit*.71);
          // The neutral tint absorbs a little more light from the cabin
          // behind the pane. Raising reflection opacity instead paints the
          // same bright sky over the real seats and cage.
          float reflectance=.32+.34*f+.13*frit+.04*sky;
          if(sampleAt.a>1.5){
            // Clear molded headlight covers share the window draw, but
            // have glass-like Fresnel sparkle rather than cabin tint.
            // One shallow ribbon crosses both recessed reflector bowls.
            outputLight=mix(vec3(.045,.054,.06),vec3(.46,.51,.55),sky*.7);
            outputLight+=vec3(.36,.40,.42)*ribbon;
            reflectance=.058+.24*f+.08*ribbon;
          }
          float visible=mix(1.,clamp(coverage.y-coverage.x,0.,1.),echo);
          alpha=mix(reflectance,1.,sampleAt.a>1.5?.012:.14)*visible;
          gain=reflectance*mix(.94,1.,f)*visible;
        }
        gl_FragColor=vec4(outputLight,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        if(pane){
          #include <fog_fragment>
        }
        gl_FragColor.rgb*=gain;
      }`
  })
}
