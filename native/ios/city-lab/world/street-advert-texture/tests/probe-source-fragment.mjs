// Fixture supplies deterministic interpolants only. Fragment is the actual GL shader from Three's compiled program.
export function probeFragment(gl,sourceProgram,texture,raw0) {
  const ok=(v,m)=>{if(!v)throw Error(m)};
  const actual=gl.getAttachedShaders(sourceProgram).find(s=>gl.getShaderParameter(s,gl.SHADER_TYPE)===gl.FRAGMENT_SHADER);
  ok(actual,'missing actual linked fragment shader');
  const make=(stage,src)=>{const s=gl.createShader(stage);gl.shaderSource(s,src);gl.compileShader(s);ok(gl.getShaderParameter(s,gl.COMPILE_STATUS),gl.getShaderInfoLog(s));return s};
  const vs=make(gl.VERTEX_SHADER,`#version 300 es
precision highp float;uniform vec2 sampleTile;out vec3 v,paint;out vec2 tile;flat out float kind,cover;
void main(){vec2 p=gl_VertexID==0?vec2(-1.,-1.):gl_VertexID==1?vec2(3.,-1.):vec2(-1.,3.);gl_Position=vec4(p,0.,1.);v=vec3(p*.05,0.);paint=vec3(0.);tile=sampleTile;kind=3.;cover=1.;}`);
  const link=frag=>{const p=gl.createProgram();gl.attachShader(p,vs);gl.attachShader(p,frag);gl.linkProgram(p);ok(gl.getProgramParameter(p,gl.LINK_STATUS),gl.getProgramInfoLog(p));return p};
  const p=link(actual);const src=gl.getShaderSource(actual),from='gl_FragColor=sRGBTransferEOTF(',to='gl_FragColor=texture2D(rough,tile)+texture2D(tideMap,tile)+sRGBTransferEOTF(';
  ok(src.includes(from),'original source mutation anchor missing');const ms=make(gl.FRAGMENT_SHADER,src.replace(from,to)),mp=link(ms);
  for(const name of ['adverts','rough','tideMap'])ok(gl.getUniformLocation(mp,name)!==null,'sampler reachability negative control '+name);
  const fb=gl.createFramebuffer(),color=gl.createRenderbuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.bindRenderbuffer(gl.RENDERBUFFER,color);gl.renderbufferStorage(gl.RENDERBUFFER,gl.RGBA8,1,1);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,color);
  ok(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE,'incomplete sample target');
  gl.useProgram(p);gl.viewport(0,0,1,1);for(const cap of [gl.DEPTH_TEST,gl.BLEND,gl.SCISSOR_TEST,gl.CULL_FACE,gl.DITHER])gl.disable(cap);
  gl.colorMask(true,true,true,true);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.bindSampler(0,null);
  gl.uniform1i(gl.getUniformLocation(p,'adverts'),0);gl.uniform1f(gl.getUniformLocation(p,'reach'),1000);gl.uniform3f(gl.getUniformLocation(p,'cameraPosition'),0,0,1);
  const eotf=q=>Math.round(255*(q<=.04045?q*.0773993808:Math.pow(q*.9478672986+.0521327014,2.4)));
  // Every chosen coordinate is an exact dyadic texel centre on the actual source Cassette sign.
  const pixels=new Uint8Array(4),uv=gl.getUniformLocation(p,'sampleTile');let n=0,maxError=0,flipWitness=0,rawWrong=0;
  for(let y=2;y<128;y+=7)for(let x=2;x<512;x+=13){
    gl.uniform2f(uv,(x+.5)/512,(y+.5)/128);gl.drawArrays(gl.TRIANGLES,0,3);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    const offset=((256+y)*512+x)*4,flip=((1023-256-y)*512+x)*4;
    for(let k=0;k<3;k++)maxError=Math.max(maxError,Math.abs(pixels[k]-eotf(raw0[offset+k]/255)));
    if([0,1,2].some(k=>Math.abs(pixels[k]-eotf(raw0[flip+k]/255))>2))flipWitness++;
    if([0,1,2].some(k=>Math.abs(pixels[k]-raw0[offset+k])>2))rawWrong++;
    ok(pixels[3]===255,'unexpected alpha');n++;
  }
  ok(!gl.getError(),'source fragment probe GL error');ok(maxError<=1&&flipWitness>100&&rawWrong>100,`source colour/UV mismatch ${maxError}/${flipWitness}/${rawWrong}`);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(fb);gl.deleteRenderbuffer(color);gl.deleteProgram(p);gl.deleteProgram(mp);gl.deleteShader(ms);gl.deleteShader(vs);
  return {fragmentProbes:n,maxChannelLSB:maxError,verticalFlipWitnesses:flipWitness,transferOmissionWitnesses:rawWrong,mutatedLiveSamplers:3};
}
