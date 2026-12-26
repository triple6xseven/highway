// A write-only inbox. Neither game clients nor anonymous GET requests
// can retrieve a ride. Read through the account's authenticated D1 API.
import {rideSchema,limit,maxWindows,maxSpikes} from './format.js'

const origin='https://triple6xseven.github.io'
const headers={
  'Access-Control-Allow-Origin':origin,
  'Access-Control-Allow-Methods':'POST',
  'Access-Control-Allow-Headers':'Content-Type',
  'Access-Control-Max-Age':'3600',
  'Cache-Control':'no-store',
  'Content-Type':'application/json',
  'X-Content-Type-Options':'nosniff'
}
const result=(status,body)=>new Response(body?JSON.stringify(body):null,{status,headers})
// Each line contains a flat array of fixed-width integer rows. Bound
// nested input and validate shape before passing it to SQLite. Avoid
// expanding an entire hour of readings into JS objects in the Worker.
function matrix(text,width,max){
  if(text==='[]')return max===maxSpikes
  if(!text.startsWith('[[')||!text.endsWith(']]')||text.length>max*(width*13+2)+1)return false
  const rows=text.slice(2,-2).split('],[')
  if(rows.length>max)return false
  const value='(?:-?[1-9][0-9]{0,10}|0|null)'
  const pattern=new RegExp('^'+value+'(?:,'+value+'){'+(width-1)+'}$')
  return rows.every(row=>row.length<=width*13&&pattern.test(row))
}
function decode(raw){
  const [meta,windows,spikes,extra]=raw.split('\n',4)
  if(!meta||meta.length>650||!windows||!spikes||extra!==undefined)return
  let header
  try{header=JSON.parse(meta)}catch{return}
  if(!Array.isArray(header)||header.length!==4)return
  const [v,id,build,summary]=header
  const schema=rideSchema(v)
  if(!schema||typeof id!=='string'||!/^[a-f0-9]{32}$/.test(id)||
    typeof build!=='string'||!/^(?:[a-f0-9]{7,12}|local)$/.test(build)||
    !Array.isArray(summary)||summary.length!==schema.summaryColumns.length||
    !summary.every(n=>n===null||Number.isSafeInteger(n)&&n>=0&&n<=99999999999)||
    !matrix(windows,schema.columns.length,maxWindows)||!matrix(spikes,schema.spikeColumns.length,maxSpikes))return
  return {id,version:v,build,summary,windows,spikes}
}

export default {
  async fetch(request,env){
    if(new URL(request.url).pathname!=='/v1/ride')return result(404)
    if(request.headers.get('Origin')!==origin)return result(403)
    if(request.method==='OPTIONS')return result(204)
    if(request.method!=='POST')return result(405)
    if(request.headers.get('Content-Type')!=='application/x-ndjson')return result(415)
    const length=Number(request.headers.get('Content-Length'))
    if(!Number.isInteger(length)||length<=0)return result(411)
    if(length>limit||request.headers.has('Content-Encoding'))return result(413)
    const raw=await request.text()
    if(raw.length>limit)return result(413)
    const data=decode(raw)
    if(!data)return result(400)
    const db=env.RIDES
    try{
      // A retry after losing the acknowledgement reuses its receipt.
      // Never evict anything if storage rejects the new payload.
      const [, , found]=await db.batch([
        db.prepare('INSERT INTO rides(receipt,version,build,summary,windows,spikes) VALUES(?,?,?,?,?,?) ON CONFLICT(receipt) DO NOTHING')
          .bind(data.id,data.version,data.build,JSON.stringify(data.summary),data.windows,data.spikes),
        db.prepare('DELETE FROM rides WHERE seq IN (SELECT seq FROM rides ORDER BY seq DESC LIMIT -1 OFFSET 5)'),
        db.prepare('SELECT seq FROM rides WHERE receipt=?').bind(data.id)
      ])
      const serial=found.results?.[0]?.seq
      return serial?result(200,{stored:true,serial}):result(503)
    }catch{return result(503)}
  }
}
