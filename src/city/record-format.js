// Shared by City records, the atlas and the standalone Worker. These are
// persisted and on the wire: no terrain, route geometry or UI belongs here.
export const cityVersion=4,cityScoring=1

// Spot-suffixed board IDs are independent of their location and caption.
const eventCards=Object.freeze({
  pulse:'pulse',sunrise:'jump',orbital:'radar',slalom:'slalom',drift:'drift',long:'jump',
  beam:'radar',solstice:'radar',giant:'radar',astral:'radar',dawn:'radar'
})
export const cityBoardFor=id=>Object.hasOwn(eventCards,id)?eventCards[id]:''

// Speed is stored in tenths of a km/h, length in decimetres and time in ms.
export const scoreLimits=Object.freeze({
  radar:Object.freeze([100,5100]),pulse:Object.freeze([2200,45000]),
  slalom:Object.freeze([2550,120000]),drift:Object.freeze([5,30000]),
  flow:Object.freeze([85,999999]),jump:Object.freeze([80,9000])
})
export const boardIds=Object.keys(scoreLimits)
export function validScore(kind,value){
  if(!boardIds.includes(kind)||!Number.isSafeInteger(value))return false
  const [min,max]=scoreLimits[kind]
  return value>=min&&value<=max
}
