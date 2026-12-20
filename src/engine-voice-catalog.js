import { exoticVoices } from './engine-voices-exotic.js'
import { turboVoices } from './engine-voices-turbo.js'
import { muscleVoices } from './engine-voices-muscle.js'
import { compactVoices } from './engine-voices-compact.js'

// Original sound-design multipliers, by garage model name rather than ID.
// Order: collector body, intake presence, upper edge, air/spool, lift/shift
// transients, and sustained-cruise level. The engine's physics are not changed.
export const engineVoiceCatalog=Object.freeze({
  ...exoticVoices,...turboVoices,...muscleVoices,...compactVoices,
  // Cushioned fleet exhaust, controlled air and a clear midrange under load.
  RAMANCHIK:[1.19,.98,.69,.72,.66,.68],
})
