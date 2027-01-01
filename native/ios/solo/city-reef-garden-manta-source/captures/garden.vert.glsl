
  uniform float tideTime;
  uniform vec4 sonar;
  attribute vec4 tone;
  varying vec3 v,paint;
  varying float neon,ring;
  void main(){
    vec3 root=instanceMatrix[3].xyz;
    vec3 p=position;
    float phase=root.x*.66+root.z*.43;
    float age=tideTime*1.35+phase;
    float dx=length(root.xz-sonar.xy);
    ring=sonar.w*max(0.,1.-abs(dx-sonar.z)*.069);
    float amount=pow(max(0.,p.y*.19),1.25);
    p.x+=sin(age+.72*p.y)*amount*.39+.31*amount+.31*ring;
    p.z+=cos(age*1.46+p.y)*amount*.18;
    v=(instanceMatrix*vec4(p,1.)).xyz;
    paint=tone.rgb/255.;
    neon=tone.w*.00392156*(.74+.26*sin(age+p.y*1.73));
    gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
  }
