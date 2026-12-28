// The game gives Three physical pixels (renderer pixel ratio stays 1).
// r187 assigns canvas.width before canvas.height. A portrait -> landscape
// rotation can briefly request a square surface twice the selected pixel
// budget. Retire the shrinking axis first, then let Three set its own
// logical size, output buffer and viewport as usual. No intermediate draw.
export function sizeDrawingSurface(renderer,canvas,width,height,ios){
  if(width===canvas.width&&height===canvas.height)return
  if(ios&&width>canvas.width&&height<canvas.height)canvas.height=height
  renderer.setSize(width,height,false)
}

// Window resize and ResizeObserver can deliver different layouts before
// a single paint. Read the latest extent once; do not make a GPU surface
// for every event. Explicit split/export setup stays synchronous.
export function coalesceSurfaceResize(resize,request,cancel){
  let pending=null,closed=false
  function run(){pending=null;if(!closed)resize()}
  return {
    request(){if(!closed&&pending===null)pending=request(run)},
    close(){closed=true;if(pending!==null){cancel(pending);pending=null}}
  }
}
