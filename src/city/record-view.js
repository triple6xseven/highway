// A City Records selection owns both the table and its Watch button. Late
// completions may not change either after switching scope, closing the map,
// or replacing the City ride. One small read cache is local to this view.
export function cityRecordView(ride,visible,now=()=>performance.now()){
  let epoch=0,version=0,cache,pending
  const invalidate=()=>{epoch++;pending=undefined}
  const forget=()=>{version++;cache=pending=undefined}
  function select(key){
    const owner=ride(),id=++epoch
    const current=()=>id===epoch&&ride()===owner&&visible()
    let watching=false
    return {
      async read(load,draw,failed){
        if(!current())return
        let task
        const started=version
        try{
          if(cache&&cache.owner===owner&&cache.key===key&&now()-cache.at<4000){draw(cache.data);return}
          // All and Class filter the same response. Share the in-flight GET
          // without sharing ownership of the view or retaining failed reads.
          if(!pending||pending.owner!==owner||pending.key!==key)pending={owner,key,result:load()}
          task=pending
          const data=await task.result
          if(!current())return
          if(started===version)cache={owner,key,at:now(),data}
          draw(data)
        }catch{if(current())failed()}
        finally{if(task&&pending===task)pending=undefined}
      },
      async refresh(load,draw){
        if(!current())return
        forget()
        const started=version
        const data=await load()
        if(!current())return
        if(started===version)cache={owner,key,at:now(),data}
        draw(data)
        return data
      },
      async watch(load,{start,play,failed,settled}){
        if(!current()||watching)return
        watching=true
        try{
          start()
          const tape=await load(current)
          if(current()&&tape)play(tape)
        }catch{
          if(current()){forget();failed()}
        }finally{
          watching=false
          if(current())settled()
        }
      }
    }
  }
  return {select,invalidate,forget}
}
