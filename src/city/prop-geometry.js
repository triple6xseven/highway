import * as T from 'three'

// Small standalone props keep four independent corners per face.
function quadIndex(n){
  const data=n<=16383?new Uint16Array(n*6):new Uint32Array(n*6)
  for(let i=0,v=0;i<data.length;i+=6,v+=4){
    data[i]=v;data[i+1]=v+1;data[i+2]=v+2
    data[i+3]=v;data[i+4]=v+2;data[i+5]=v+3
  }
  return new T.BufferAttribute(data,1)
}
export class Geometry {
  p=[]
  c=[]
  quad(a,b,c,d,hex,mode=0){
    const r=hex>>16,g=(hex>>8)&255,h=hex&255
    this.p.push(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2],d[0],d[1],d[2])
    this.c.push(r,g,h,mode,r,g,h,mode,r,g,h,mode,r,g,h,mode)
  }
  box(x,y,z,w,h,d,hex,k=0){
    const l=x-w*.5,r=x+w*.5,a=z-d*.5,b=z+d*.5,t=y+h
    const base=[[l,y,a],[l,y,b],[r,y,b],[r,y,a]],top=base.map(v=>[v[0],t,v[2]])
    for(let i=0;i<4;i++){const j=(i+1)%4;this.quad(base[i],base[j],top[j],top[i],hex,k)}
    this.quad(...top,hex,k)
    this.quad(...base,hex,k)
  }
  finish(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
    g.setAttribute('tint',new T.Uint8BufferAttribute(this.c,4))
    g.setIndex(quadIndex(this.p.length/12))
    g.setDrawRange(0,this.p.length/2)
    return g
  }
}
