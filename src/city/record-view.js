// A City Records selection owns both the table and its Watch button. Late
// completions may not change either after switching scope, closing the map,
// or replacing the City ride. One small read cache is local to this view.
export function cityRecordView(ride,visible,now=()=>performance.now()){
  let epoch=0,cache
  const invalidate=()=>{epoch++}
  const forget=()=>{cache=undefined}
  function select(key){
    const owner=ride(),id=++epoch
    const current=()=>id===epoch&&ride()===owner&&visible()
    let watching=false
    return {
      async read(load,draw,failed){
        if(!current())return
        try{
          if(cache&&cache.owner===owner&&cache.key===key&&now()-cache.at<4000){draw(cache.data);return}
          const data=await load()
          if(!current())return
          cache={owner,key,at:now(),data}
          draw(data)
        }catch{if(current())failed()}
      },
      async watch(load,{start,play,failed,settled}){
        if(!current()||watching)return
        watching=true
        try{
          start()
          const tape=await load()
          if(current())play(tape)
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
