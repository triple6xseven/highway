// Shared framing for the ribbon and the free-driving pass. Units are
// metres in the local road frame. A wider cockpit has its own eye point.
export const mountainSpan=aspect=>aspect<.94?Math.max(1.18,.715/aspect):1
export const mountainDepth=(close,portrait,high,split,comfort,boost,air)=>
  (close?(portrait?6.1:5.15):portrait?8.97:7.91)+(high?(close?1.65:1.14):0)+(split&&close?.72:0)+comfort*(boost*.58+air*.27)
export function mountainZoom(slip,speed,power,flow,land,comfort){
  if(!comfort)return 1.086
  // Open the lens into a committed slide, not on each tiny correction.
  // The squared chord stays smooth through countersteer and the ±π wrap.
  const chord2=2*(1-Math.cos(slip))
  const slide=.072*chord2/(.22+chord2)
  return 1.086+comfort*(slide+speed*.137+power*.116+flow*.032-land*.07)
}
export const mountainYaw=(heading,slip,bend)=>heading*.28+Math.sin(slip)*.075+bend*.57
