import {soloNitroBoost} from './physics/nitro.js'

// This is a separate, deliberately unranked City session, not a saved
// preference, driver preset, or a modifier that can be toggled mid-run.
export const isSoloNitroPractice=game=>!!game?.city&&game.nitroRule===soloNitroBoost
