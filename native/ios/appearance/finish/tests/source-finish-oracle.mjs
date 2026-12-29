import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {resolve,dirname} from 'node:path'
import {writeFileSync} from 'node:fs'
import {Color} from 'three'
import {stockFinish,rims,models} from '../../../../../src/garage.js'
import {paints,nearestPaint,paintOf} from '../../../../../src/paint.js'
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../../../../..')
assert.equal(execFileSync('git',['rev-parse','HEAD:src'],{cwd:root}).toString().trim(),'bdbde5d7dbbece7035d350a02891de8e59e17daf')
const linear=rgb=>{const c=new Color(rgb);return [...new Uint32Array(new Float32Array([c.r,c.g,c.b,1]).buffer)]}
const rows=[]
for(let v=0;v<models.length;v++) {
 const stock=stockFinish(v);rows.push({v,...stock,paintRGB:paintOf(stock),rimRGB:rims[stock.rim][1],paintBits:linear(paintOf(stock)),rimBits:linear(rims[stock.rim][1])})
}
const colors=[]
for(let r=0;r<256;r+=17)for(let g=0;g<256;g+=17)for(let b=0;b<256;b+=17){const c=(r<<16)|(g<<8)|b;colors.push({color:c,nearest:nearestPaint(c),bits:linear(c)})}
for(let i=0;i<256;i++){const c=(i<<16)|(i<<8)|i;colors.push({color:c,nearest:nearestPaint(c),bits:linear(c)})}
const palette=paints.map(([name,rgb])=>({name,rgb})),wheels=rims.map(([name,rgb])=>({name,rgb}))
assert.equal(rows.length,33);assert.equal(colors.length,4352)
writeFileSync(process.argv[2],JSON.stringify({rows,colors,palette,wheels}));console.log('NATIVE_FINISH_JS_ORACLE',rows.length,colors.length)
