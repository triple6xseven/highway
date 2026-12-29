({shader,samples})=>{
 const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2');const ok=(x,m)=>{if(!x)throw Error(m)};ok(gl,'WebGL2 required');
 const decode=b=>Uint8Array.from(atob(b),x=>x.charCodeAt(0)),encode=b=>{let s='';for(let i=0;i<b.length;i+=0x4000)s+=String.fromCharCode(...b.subarray(i,i+0x4000));return btoa(s)};
 const make=(stage,source)=>{let s=gl.createShader(stage);gl.shaderSource(s,source);gl.compileShader(s);ok(gl.getShaderParameter(s,gl.COMPILE_STATUS),gl.getShaderInfoLog(s));return s};
 // The entire unmodified original source vertex is compiled with the
 // standard Three-provided attributes/matrices; only the unused fragment
 // is minimal (rasterizer is disabled). Captured GL values are from GPU math.
 const vs=make(gl.VERTEX_SHADER,`#version 300 es
precision highp float;
#define attribute in
#define varying out
in vec3 position,instanceColor;in mat4 instanceMatrix;
uniform mat4 projectionMatrix,viewMatrix;uniform vec3 cameraPosition;
`+shader),fs=make(gl.FRAGMENT_SHADER,'#version 300 es\nprecision highp float;out vec4 outColor;void main(){outColor=vec4(0.);}');
 const p=gl.createProgram();gl.attachShader(p,vs);gl.attachShader(p,fs);gl.transformFeedbackVaryings(p,['v','paint','tile','kind','cover','gl_Position'],gl.INTERLEAVED_ATTRIBS);gl.linkProgram(p);ok(gl.getProgramParameter(p,gl.LINK_STATUS),gl.getProgramInfoLog(p));gl.useProgram(p);
 const identity=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);gl.uniformMatrix4fv(gl.getUniformLocation(p,'projectionMatrix'),false,identity);gl.uniformMatrix4fv(gl.getUniformLocation(p,'viewMatrix'),false,identity);
 const vao=gl.createVertexArray();gl.bindVertexArray(vao);const geometry=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,geometry);
 for(const [name,n,type,offset] of [['position',3,gl.FLOAT,0],['hinge',4,gl.FLOAT,12],['tint',4,gl.UNSIGNED_BYTE,28]]){const loc=gl.getAttribLocation(p,name);ok(loc>=0,name);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,type,false,32,offset)}
 const loc=gl.getAttribLocation(p,'instanceMatrix'),colour=gl.getAttribLocation(p,'instanceColor'),event=gl.getAttribLocation(p,'event');ok(loc>=0&&colour>=0&&event>=0,'source instance input');
 const tf=gl.createTransformFeedback(),output=gl.createBuffer();gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,tf);gl.enable(gl.RASTERIZER_DISCARD);
 const result=[];
 for(const s of samples){const verts=decode(s.vertices),row=new Float32Array(decode(s.row).buffer);gl.bindBuffer(gl.ARRAY_BUFFER,geometry);gl.bufferData(gl.ARRAY_BUFFER,verts,gl.STATIC_DRAW);for(let i=0;i<4;i++)gl.vertexAttrib4fv(loc+i,row.subarray(i*4,i*4+4));gl.vertexAttrib3fv(colour,row.subarray(16,19));gl.vertexAttrib4fv(event,row.subarray(20,24));gl.uniform3fv(gl.getUniformLocation(p,'cameraPosition'),s.eye);
  gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,output);gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,s.count*14*4,gl.STREAM_READ);gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,output);gl.beginTransformFeedback(gl.POINTS);gl.drawArrays(gl.POINTS,0,s.count);gl.endTransformFeedback();gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,null);gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,output);const raw=new Float32Array(s.count*14);gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,raw);let err=gl.getError();ok(!err,'source feedback '+err);
  // Match the native probe's three float4 output ABI, preserving original
  // world/colour/UV/coverage and the identity clip z/w for this test only.
  const packed=new Float32Array(s.count*12);for(let i=0;i<s.count;i++){const o=i*14,r=i*12;packed.set([raw[o],raw[o+1],raw[o+2],raw[o+9],raw[o+3],raw[o+4],raw[o+5],raw[o+8],raw[o+6],raw[o+7],raw[o+12],raw[o+13]],r)}
  ok(packed.every(Number.isFinite),'nonfinite original shader');result.push({...s,expected:encode(new Uint8Array(packed.buffer))});
 }
 gl.disable(gl.RASTERIZER_DISCARD);return result;
}
