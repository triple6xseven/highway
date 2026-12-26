import {mountainRoutes} from '../mountain-contract.js'
import {isSoloNitroPractice} from '../nitro-practice.js'

// Orbital already has its own physical City ring and Passes entry. The
// Solo is an alternate launcher for these courses, including connected roads.
export const orbitalDescentIndex=14
export const cityStandaloneDescents=Object.freeze(mountainRoutes.filter(route=>
  route.index>=11&&route.index!==orbitalDescentIndex))
export const cityStandaloneDescent=index=>cityStandaloneDescents.find(route=>route.index===index)

export function cityDescentBlock(game,name,paired=false){
  if(paired||game?.openLAN||game?.match||game?.localRiders?.length||game?.splitTags)
    return 'Switch to Solo to start '+name
  if(!game?.city||!game.player||game.player.prototype||game.player.ridge||game.player.airborne||
    game.cinematic||game.arena?.active||game.daily?.status==='running'||game.events?.slalom||game.events?.pulse||isSoloNitroPractice(game))
    return 'Finish the current activity to start '+name
  return ''
}
