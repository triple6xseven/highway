// Cross-host oracle comparison is confined to derived geometry/analytic bank
// numerics. The exact wire inputs, discrete decisions and original resource
// remain immutable. No generic approximate JSON comparator.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'

export const geometryTolerance=1e-10 // metre/radian: existing native/Python math gate
export const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const label=path=>path.reduce((s,key)=>typeof key==='number'?s+`[${key}]`:s+'.'+key,'$')
const brief=value=>{
  const s=typeof value==='number'&&!Number.isFinite(value)?String(value):JSON.stringify(value)??String(value)
  return s.length>180?s.slice(0,177)+'...':s
}
function mismatch(path,reason,a,b){throw Error(`${label(path)}: ${reason}; pinned ${brief(a)}, generated ${brief(b)}`)}
export function verifyPinnedBytes(bytes,pin){
  assert.equal(bytes.length,pin.byteCount,'canonical fixture byte count')
  assert.equal(digest(bytes),pin.sha256,'canonical fixture SHA-256')
}
export function requireExactBytes(pinned,generated,name){
  if(pinned.equals(generated))return
  let first=0
  while(first<Math.min(pinned.length,generated.length)&&pinned[first]===generated[first])first++
  throw Error(`${name}: byte ${first} differs; pinned len=${pinned.length} sha256=${digest(pinned)}; generated len=${generated.length} sha256=${digest(generated)}`)
}

// Only these paths contain derived floating-point geometry. Every raw string
// (including its JSON number lexemes), quantized pose word, flag, length,
// version, sequence, warp, acceptance/null decision, deferred field and
// corridor lane/split must be exactly the same. Never soften an input bound.
function derived(left,right,path){
  if(path[0]==='city'&&Number.isInteger(path[1])){
    const a=left.city[path[1]],b=right.city[path[1]]
    const ridge=a.expected?.ridge
    const ridgeB=b.expected?.ridge
    if(!Number.isInteger(ridge)||ridge<1||ridge>17||ridge!==ridgeB)return false
    const orbital=ridge===16&&a.expected?.banked===true&&b.expected?.banked===true
    if(path.length===4&&path[2]==='expected'&&path[3]==='bank')return orbital
    if(path.length===4&&path[2]==='location'){
      if(path[3]==='bank')return orbital
      return ['along','side','floor'].includes(path[3])
    }
    if(path.length===5&&path[2]==='location'&&path[3]==='corridor')return ridge===17&&['min','max'].includes(path[4])
  }
  if(path.length===6&&path[0]==='cityOrder'&&Number.isInteger(path[1])&&path[2]==='rows'&&Number.isInteger(path[3])&&path[4]==='expected'&&path[5]==='bank'){
    const a=left.cityOrder[path[1]].rows[path[3]],b=right.cityOrder[path[1]].rows[path[3]]
    return a.accepted===true&&b.accepted===true&&a.expected?.ridge===16&&b.expected?.ridge===16&&a.expected?.banked===true&&b.expected?.banked===true
  }
  return false
}
function checkBankWitness(doc,side){
  for(const [i,row] of doc.city.entries())if(row.expected?.banked===true){
    // These are two views of the same original JS value, not separately
    // tunable oracle fields. The generator copies readPose's derived bank.
    if(row.expected.ridge!==16||!Number.isFinite(row.expected.bank)||row.location?.bank!==row.expected.bank)
      throw Error(`${side} $.city[${i}]: inconsistent Orbital bank witnesses`)
  }
}
export function comparePoseOracles(pinned,generated){
  const stats={equalLeaves:0,derivedLeaves:0,differentDerived:0,maxDelta:0,maxPath:null,firstDifferences:[]}
  function walk(a,b,path){
    if(typeof a==='number'||typeof b==='number'){
      if(typeof a!=='number'||typeof b!=='number'||!Number.isFinite(a)||!Number.isFinite(b))mismatch(path,'non-finite or numeric type changed',a,b)
      const allowed=derived(pinned,generated,path)
      if(allowed)stats.derivedLeaves++
      if(a===b){stats.equalLeaves++;return}
      if(!allowed)mismatch(path,'exact numeric field changed',a,b)
      const delta=Math.abs(a-b)
      if(delta>geometryTolerance)mismatch(path,`derived geometry delta ${delta} exceeds ${geometryTolerance}`,a,b)
      stats.differentDerived++
      const witness={path:label(path),pinned:a,generated:b,delta}
      if(stats.firstDifferences.length<8)stats.firstDifferences.push(witness)
      if(delta>stats.maxDelta){stats.maxDelta=delta;stats.maxPath=witness.path}
      return
    }
    if(a===null||b===null||typeof a!=='object'||typeof b!=='object'){
      if(a!==b)mismatch(path,'exact value or acceptance changed',a,b)
      stats.equalLeaves++;return
    }
    if(Array.isArray(a)!==Array.isArray(b))mismatch(path,'array/object type changed',a,b)
    if(Array.isArray(a)){
      if(a.length!==b.length)mismatch(path,'array length changed',a.length,b.length)
      for(let i=0;i<a.length;i++)walk(a[i],b[i],[...path,i])
    }else{
      // Same schema/key presence and authored ordering, not a permissive
      // partial projection which might omit a newly introduced effect field.
      const keys=Object.keys(a),other=Object.keys(b)
      if(keys.length!==other.length||keys.some((key,i)=>key!==other[i]))mismatch(path,'object keys changed',keys,other)
      for(const key of keys)walk(a[key],b[key],[...path,key])
    }
  }
  walk(pinned,generated,[])
  checkBankWitness(pinned,'pinned');checkBankWitness(generated,'generated')
  return stats
}
export function qualifyPoseOracle(pinned,generated,fixturePin,host={platform:process.platform,arch:process.arch,node:process.version}){
  verifyPinnedBytes(pinned,fixturePin)
  const stats=comparePoseOracles(JSON.parse(pinned),JSON.parse(generated))
  if(!pinned.equals(generated)){
    // This qualification records the only observed cross-host difference:
    // macOS arm64 Node 24.24.0 vs the pinned Linux x64 Node 24.24.0 reference.
    // The immutable Linux output must stay byte-identical; unknown hosts do
    // not silently acquire a tolerance exception. No fixture is overwritten.
    const qualified=fixturePin.comparisonHost
    if(host.platform!==qualified.platform||host.arch!==qualified.arch||host.node!==qualified.node)
      requireExactBytes(pinned,generated,'non-qualified host oracle')
    // A JSON representation-only drift is not a geometry witness; reject
    // that too instead of accepting any difference just because it parses.
    assert(stats.differentDerived>0,'nonidentical bytes without a derived numeric witness')
  }
  return {host,byteIdentical:pinned.equals(generated),pinnedSHA256:digest(pinned),generatedSHA256:digest(generated),tolerance:geometryTolerance,...stats}
}
