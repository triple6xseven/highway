// Shared framing for the ribbon and the free-driving pass. Units are
// metres in the local road frame. A wider cockpit has its own eye point.
export const mountainSpan=aspect=>aspect<.94?Math.max(1.18,.715/aspect):1
export const mountainDepth=(close,portrait,high,split,comfort,boost,air)=>
  (close?(portrait?6.1:5.15):portrait?8.97:7.91)+(high?(close?1.65:1.14):0)+(split&&close?.72:0)+comfort*(boost*.58+air*.27)
export const mountainZoom=(slip,speed,power,flow,land,comfort)=>
  1.086+Math.abs(slip)*.08+comfort*(speed*.137+power*.116+flow*.032-land*.07)
export const mountainYaw=(heading,slip,bend)=>heading*.28+Math.sin(slip)*.075+bend*.57
