// A driver keeps a separate record with each opponent. Both browsers keep
// both halves. Cumulative counters only increase, so retrying the handshake
// or restoring an older copy cannot award the same win or kilometre twice.
const key='highway.afterglow.v1.duos'
const valid=id=>typeof id==='string'&&/^[0-9a-f]{32}$/.test(id)
const count=(n,max=1e9)=>Number.isSafeInteger(n)&&n>=0&&n<=max?n:0
const fields=['wins','metres','hits','jumps','best']
function driver(data){
  return Object.fromEntries(fields.map(k=>[k,count(data?.[k],1e12)]))
}
function record(data){
  return {mine:driver(data?.mine),other:driver(data?.other),draws:count(data?.draws),
    rides:count(data?.rides),away:count(data?.away,1e9),home:count(data?.home,1e9)}
}
function merge(into,from){
  for(const k of fields)into[k]=Math.max(into[k],from[k])
}
const mmr=(wins,losses)=>Math.max(0,1000+20*(wins-losses))

export function createRecords(saved,save,storage,notify,shared){
  if(!valid(saved.driverId)){
    saved.driverId=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
    save()
  }
  const id=saved.driverId
  let data={}
  if(!shared)try{data=JSON.parse(storage.getItem(key))||{}}catch{}
  // One disk key represents the whole profile, even when several crew seats
  // have independent ride baselines. Any page/lobby flush must see all edits.
  const ledger=shared??{pairs:new Map(),dirty:false,warned:false}
  const {pairs}=ledger
  if(data.id===id&&Array.isArray(data.pairs)){
    for(const item of data.pairs){
      if(valid(item?.id)&&item.id!==id&&typeof item.nick==='string'){
        pairs.set(item.id,{id:item.id,nick:item.nick.slice(0,28),...record(item)})
      }
    }
  }
  let peer=null,baseline=null,nextWrite=0
  function flush(){
    if(!ledger.dirty)return
    try{
      storage.setItem(key,JSON.stringify({id,pairs:[...pairs.values()]}))
      ledger.dirty=false
    }catch{
      if(!ledger.warned)notify?.('Stats are only available for this session.')
      ledger.warned=true
    }
  }
  function raise(row,key,value){
    if(value>row[key]){row[key]=value;ledger.dirty=true}
  }
  function stageDriver(base,out,info){
    if(!info)return
    raise(out,'metres',base.metres+count(info.travel,1e12))
    raise(out,'jumps',base.jumps+count(info.jumps))
    raise(out,'hits',base.hits+count(info.hits))
    raise(out,'best',count(info.points,1e12))
  }
  function stageRide(local,remote){
    if(!peer||!baseline||!local)return
    if(peer.rides!==baseline.rides+1){peer.rides=baseline.rides+1;ledger.dirty=true}
    stageDriver(baseline.mine,peer.mine,local)
    stageDriver(baseline.other,peer.other,remote)
  }
  function totals(except){
    let wins=0,losses=0,draws=0
    for(const p of pairs.values())if(p!==except){
      wins+=p.mine.wins
      losses+=p.other.wins
      draws+=p.draws
    }
    return {wins,losses,draws,rating:mmr(wins,losses)}
  }
  function stats(p=peer){
    if(!p)return null
    return {...p,rating:mmr(p.other.wins+p.away,p.mine.wins+p.home)}
  }
  function reset(){
    flush()
    peer=baseline=null
  }
  return {
    id,totals,stats,reset,flush,stageRide,
    fork:()=>createRecords(saved,save,storage,notify,ledger),
    list:()=>[...pairs.values()].reverse().map(stats),
    // Only the accepted peer gets this ID and their own head-to-head record.
    connect(other,nick,send){
      if(!valid(other)||other===id)return
      if(peer){
        if(peer.id===other&&nick!==peer.nick){peer.nick=nick;ledger.dirty=true;flush()}
        return
      }
      peer=pairs.get(other)??{id:other,...record()}
      peer.nick=nick
      pairs.delete(other)
      pairs.set(other,peer)
      const outside=totals(peer)
      send({type:'duo',for:other,from:id,mine:peer.mine,other:peer.other,
        draws:peer.draws,rides:peer.rides,away:outside.wins,home:outside.losses})
      ledger.dirty=true
      flush()
    },
    receive(m){
      if(!peer||m.from!==peer.id||m.for!==id||baseline)return
      const copy=record(m)
      merge(peer.mine,copy.other)
      merge(peer.other,copy.mine)
      peer.draws=Math.max(peer.draws,copy.draws)
      peer.rides=Math.max(peer.rides,copy.rides)
      peer.away=copy.away
      peer.home=copy.home
      ledger.dirty=true
      flush()
      return true
    },
    finish(winner){
      if(!peer)return
      const before=totals().rating
      if(winner===-1)peer.draws++
      else (winner===0?peer.mine:peer.other).wins++
      ledger.dirty=true
      flush()
      const rating=totals().rating
      return {rating,delta:rating-before}
    },
    startRide(){
      if(!peer)return
      baseline=record(peer)
      nextWrite=0
    },
    sample(time,local,remote){
      stageRide(local,remote)
      if(time>=nextWrite){flush();nextWrite=time+5}
    },
    leaveRide(){flush();baseline=null}
  }
}
