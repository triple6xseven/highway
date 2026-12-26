// Desktop Full only. Reuse the already resident, procedural packed
// PC asphalt field as mineral-scale microstructure (not its road color).
// RG = mapped tangent normal, B = perceptual roughness, A = local
// horizon visibility. No extra texture, per-building UV or draw pass.
// The caller supplies the true world derivatives before material branches.
export const pcFacadeReliefGLSL=`
  float facadeGloss(vec3 n,vec3 halfDir,vec3 sun,float roughness){
    float facing=clamp(dot(n,sun),0.,1.);
    float power=mix(64.,7.,roughness*roughness);
    return facing*(1.-roughness)*pow(clamp(dot(n,halfDir),0.,1.),power);
  }
  vec3 pcFacadeRelief(vec3 base,vec3 world,vec3 dpX,vec3 dpY,float kind,float dist,float wet){
    // Leave all windowed facades, water, glass, neon, foliage, deck
    // and the bespoke temple finish on their own authored material.
    if(!(kind==0.||kind==4.||kind==5.)||!(dist>.01&&dist<62.))return base;
    vec3 face=cross(dpX,dpY);
    float n2=dot(face,face);
    if(!(n2>1.e-14&&n2<1.e12))return base;
    vec3 normal=face*inversesqrt(n2);
    // This is a wall/column finish; horizontal floors, roofs and
    // driveable plates keep their own surface response.
    if(abs(normal.y)>.72)return base;

    // Planar metre coordinates, projected onto the dominant vertical
    // plane. All periods divide the 2160m City wrap. Curved architecture
    // follows the real world basis rather than a fixed screen tangent.
    bool zFacing=abs(normal.z)>=abs(normal.x);
    float scale=kind==0.?1./6.:kind==4.?1./4.:1./3.;
    vec2 uv=(zFacing?world.xy:world.zy)*scale;
    vec2 duX=(zFacing?dpX.xy:dpX.zy)*scale,duY=(zFacing?dpY.xy:dpY.zy)*scale;
    float det=duX.x*duY.y-duX.y*duY.x;
    float footprint=max(length(duX),length(duY))*128.;
    if(!(abs(det)>1.e-12&&abs(det)<1.e12&&footprint<4.))return base;
    float fade=(1.-smoothstep(34.,62.,dist))*(1.-smoothstep(1.,4.,footprint));
    if(fade<=.001)return base;
    vec3 tangent=(dpX*duY.y-dpY*duX.y)*sign(det);
    vec3 bitangent=(dpY*duX.x-dpX*duY.x)*sign(det);
    float t2=dot(tangent,tangent);
    if(!(t2>1.e-14&&t2<1.e12))return base;
    tangent*=inversesqrt(t2);
    bitangent-=tangent*dot(tangent,bitangent);
    float b2=dot(bitangent,bitangent);
    if(!(b2>1.e-14&&b2<1.e12))return base;
    bitangent*=inversesqrt(b2);
    vec3 viewDelta=cameraPosition-world;
    float view2=dot(viewDelta,viewDelta);
    if(!(view2>1.e-8&&view2<1.e12))return base;
    vec3 viewDir=viewDelta*inversesqrt(view2);
    normal*=dot(normal,viewDir)>=0.?1.:-1.;

    // Ray/height intersection reused from the road, with a shallower
    // wall-specific relief scale. Fade before distant/magnified samples.
    // The projected UV moves only the microstructure, never the silhouette.
    float close=(1.-smoothstep(8.,27.,dist))*(1.-smoothstep(.75,2.,footprint));
    if(pcParallaxFx>.5&&close>.001){
      float height=kind==4.?.095:kind==0.?.075:.045;
      vec2 stride=vec2(dot(viewDir,tangent),dot(viewDir,bitangent))*(height*scale/6.)/max(dot(viewDir,normal),.24);
      uv=cityParallax(uv,stride*close);
    }
    vec4 mapped=textureGrad(pcAsphalt,uv,duX,duY);
    if(all(lessThan(abs(mapped.rgb-vec3(128./255.)),vec3(1./1024.)))&&mapped.a>.999)return base;
    // Decode the neutral byte 128 exactly, so the flat-map control
    // adds zero. Fine mineral relief is shallower than road aggregate.
    vec2 slope=clamp((mapped.rg*255.-128.)/127.,vec2(-1.),vec2(1.));
    float strength=kind==0.?.48:kind==4.?.68:.38;
    vec2 xy=pcNormalMap>.5?slope*strength:vec2(0.);
    vec3 perturbed=normalize(normal*sqrt(max(.001,1.-dot(xy,xy)))+tangent*xy.x+bitangent*xy.y);

    float reference=kind==0.?.66:kind==4.?.78:.5;
    reference*=1.-.34*clamp(wet,0.,1.);
    float roughness=pcRoughnessMap>.5?clamp(reference+.34*(mapped.b*255.-128.)/127.,.16,.94):reference;
    vec3 sun=normalize(vec3(-.171,.19,-1.));
    float diffuse=clamp(dot(perturbed,sun)-dot(normal,sun),-.5,.5);
    vec3 h=viewDir+sun;
    float spec=0.,h2=dot(h,h);
    if(h2>1.e-8){
      h*=inversesqrt(h2);
      // Subtract the same flat reference lobe: the painted stock base
      // already contains illumination and must not be relit wholesale.
      spec=facadeGloss(perturbed,h,sun,roughness)-facadeGloss(normal,h,sun,reference);
    }
    float visibility=pcMaterialAO>.5?mix(.58,1.,clamp(mapped.a,0.,1.)):1.;
    float signedLight=(1.+.86*diffuse)*visibility-1.;
    vec3 offset=base*signedLight+vec3(.17,.13,.105)*spec;
    // The local contribution stays bounded even on pale metal rims.
    // Keep existing emissive layers stable at near-saturation.
    fade*=1.-smoothstep(.72,1.12,max(base.r,max(base.g,base.b)));
    return base+fade*max(-base,offset);
  }
`
