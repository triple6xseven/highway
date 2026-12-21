// Renderers own their Three textures, buffers and disposal. Only finished,
// read-only CPU samples can be borrowed from another live City view. Nothing
// here keeps a closed solo/split game alive.
export function shareCityBake(build){
  let recent
  return function* (...args){
    const live=recent?.deref()
    if(live)return live
    const ready=yield* build(...args)
    // A second view can finish between two slices. Keep one canonical result.
    const other=recent?.deref()
    if(other)return other
    if(typeof WeakRef==='function')recent=new WeakRef(ready)
    return ready
  }
}
