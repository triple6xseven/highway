import {mark,motifs} from '../../../../src/vinyl.js'
import {readFileSync,writeFileSync} from 'node:fs'

// Trace the real Canvas2D authoring function offline into CoreGraphics operations. Unknown
// commands stop generation rather than substituting a similar-looking icon. No drawing JS at runtime.
let paths=new Map()
globalThis.Path2D=class {constructor(d){this.d=d}}
const num=n=>{if(!Number.isFinite(n))throw Error('nonfinite');return String(n)}
const pt=(x,y)=>`CGPoint(x:${num(x)},y:${num(y)})`
function shape(d){
  if(paths.has(d))return paths.get(d)
  const rx=/[A-Za-z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g, a=d.match(rx)
  if(d.replace(rx,'').trim().replace(/[\s,]/g,''))throw Error('unk path')
  let pos=0, lines=['let p = CGMutablePath()'], cmd,x=0,y=0,mx=0,my=0
  const get=()=>{const n=Number(a[pos++]);if(!Number.isFinite(n))throw Error('invalid path '+d);return n}
  while(pos<a.length){
    if(/^[A-Za-z]$/.test(a[pos]))cmd=a[pos++]
    switch(cmd){
      case 'M': x=mx=get();y=my=get();lines.push('p.move(to:'+pt(x,y)+')');cmd='L';break
      case 'H':x=get();lines.push('p.addLine(to:'+pt(x,y)+')');break
      case 'V':y=get();lines.push('p.addLine(to:'+pt(x,y)+')');break
      case 'L':x=get();y=get();lines.push('p.addLine(to:'+pt(x,y)+')');break
      case 'Q':{const c=pt(get(),get());x=get();y=get();lines.push(`p.addQuadCurve(to:${pt(x,y)},control:${c})`);break}
      case 'C':{const c1=pt(get(),get()),c2=pt(get(),get());x=get();y=get();lines.push(`p.addCurve(to:${pt(x,y)},control1:${c1},control2:${c2})`);break}
      case 'A':{
        // Source has one absolute circular endpoint arc (Crescent). Convert to center parameters.
        const r=get(),ry=get(),rot=get(),large=get(),sweep=get(),ex=get(),ey=get()
        if(r!==ry||rot!==0||!r||![0,1].includes(large)||![0,1].includes(sweep))throw Error('unsupported elliptical arc')
        const dx=(x-ex)/2,dy=(y-ey)/2,h=dx*dx+dy*dy,k=(large===sweep?-1:1)*Math.sqrt((r*r-h)/h)
        const cx=(x+ex)/2+k*dy,cy=(y+ey)/2-k*dx
        const start=Math.atan2(y-cy,x-cx),end=Math.atan2(ey-cy,ex-cx)
        lines.push(`p.addArc(center:${pt(cx,cy)},radius:${num(r)},startAngle:${num(start)},endAngle:${num(end)},clockwise:${!sweep})`)
        x=ex;y=ey;break
      }
      case 'Z':lines.push('p.closeSubpath()');x=mx;y=my;cmd=null;break
      default:throw Error('unknown path operation '+cmd)
    }
  }
  const i=paths.size;paths.set(d,{i,lines});return paths.get(d)
}
function trace(id,col){
  let lines=[]
  const coord=(vals,names)=>vals.map((n,i)=>names[i]+':'+num(n)).join(',')
  const ctx={
    save(){lines.push('g.saveGState()')},restore(){lines.push('g.restoreGState()')},
    beginPath(){lines.push('g.beginPath()')},clip(){lines.push('g.clip()')},
    set fillStyle(v){lines.push('paint('+(v==='#'+col.toString(16).padStart(6,'0')?'rgb':String(parseInt(v.slice(1),16)))+',g)')},
    arc(x,y,r,f,t){if(f!==0||t!==2*Math.PI)throw Error('partial arc');lines.push(`g.addEllipse(in:CGRect(x:${num(x-r)},y:${num(y-r)},width:${num(2*r)},height:${num(2*r)}))`)},
    fill(p,r){if(p instanceof Path2D){lines.push('g.beginPath()','g.addPath(Marks.p'+shape(p.d).i+')')}lines.push('g.fillPath(using:.'+(r==='evenodd'||p==='evenodd'?'evenOdd':'winding')+')')},
    fillRect(...v){lines.push('g.fill(CGRect('+coord(v,['x','y','width','height'])+'))')},
    translate(...v){lines.push('g.translateBy('+coord(v,['x','y'])+')')},
    transform(...v){lines.push('g.concatenate(CGAffineTransform('+coord(v,['a','b','c','d','tx','ty'])+'))')},
    rotate(v){lines.push('g.rotate(by:'+num(v)+')')},
  }
  mark(ctx,id,col,'');return lines
}
const dark=0x203144,light=0xefefd2
let body=[]
for(let i=0;i<motifs.length;i++){
  if(i===16){body.push('case 16: drawType(label ?? "",g,rgb)');continue}
  const a=trace(i,dark),b=trace(i,light)
  if(a.length!==b.length)throw Error('color-dependent instruction stream')
  body.push('case '+i+':')
  for(let n=0;n<a.length;n++){
    if(a[n]===b[n])body.push('    '+a[n])
    else{
      const k=/^paint\((\d+),g\)$/,A=a[n].match(k),B=b[n].match(k);if(!A||!B)throw Error('unsupported conditional')
      body.push(`    paint(darkInk(rgb) ? ${A[1]} : ${B[1]},g)`)
    }
  }
}
const out=`// Generated from original mark() in src/vinyl.js; do not hand-edit.\n#if canImport(CoreGraphics) && canImport(CoreText)\nimport CoreGraphics\n\n@MainActor extension NativeVinylAtlas {\n    private enum Marks {\n${Array.from(paths.values(),p=>'        static let p'+p.i+':CGPath = {\n            '+p.lines.join('\n            ')+'\n            return p.copy()!\n        }()').join('\n')}\n    }\n    static func mark(_ id:Int,_ rgb:Int,_ label:String?,_ g:CGContext) {\n        switch id {\n${body.map(s=>'        '+s).join('\n')}\n        default: preconditionFailure("Unvalidated motif")\n        }\n    }\n}\n#endif\n`
const dest=new URL('VinylMarks.generated.swift',import.meta.url)
if(process.argv.includes('--check')){if(readFileSync(dest,'utf8')!==out)throw Error('stale original shapes')} else writeFileSync(dest,out)
console.log('VINYL_AUTHORED_MARKS motifs='+motifs.length+' paths='+paths.size)
