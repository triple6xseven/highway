// Retain the middle-distance silhouettes on a broad, short-range descent.
// This only changes the existing Three fog uniforms. Far geometry, clipping,
// covered pixels, colour palettes and the final hidden margin stay owned by
// the normal scenery/visibility path. The marsh keeps its damp local haze.
const clarity=[.88,.94,.85,.58,.86,1,.96,1]
export function framePassFog(fog,index,aspect,range,storm){
  const shoulder=clarity[index-9]
  const wide=shoulder?Math.min(1,Math.max(0,(aspect-1.28)/.56)):0
  // A larger distance budget already separates near scenery from the skyline.
  const compact=Math.min(1,Math.max(0,(335-range)/95))
  const gain=wide?wide*shoulder*(.35+.65*compact)*(1-storm):0
  fog.near=23+32*gain-26*storm
  fog.far=range*(.84+.145*gain)*(1-.46*storm)
}
