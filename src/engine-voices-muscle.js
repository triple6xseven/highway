// Relative to each car's own pulse bank, not a master volume preset.
//               body, intake, edge, air, transients, cruise
export const muscleVoices = {
  Riot:        [1.18, 0.93, 0.90, 0.82, 1.09, 0.82], // Loping cross-plane; an accent on the shift, not a constant buzz.
  Aurelia:     [1.02, 1.07, 0.92, 0.86, 0.81, 0.78], // Touring: quiet at part throttle, an intake note when opened up.
  Nocturne:    [1.13, 0.85, 0.75, 0.68, 0.69, 0.71], // Velvet: round and almost entirely free of hiss.
  Caldera:     [1.26, 0.98, 0.84, 0.75, 0.88, 0.84], // Heavy, dry pulses; preserve their rhythm rather than adding treble.
  Carmine:     [0.85, 1.21, 1.07, 0.81, 0.91, 0.82], // Flat-plane: a clear intake on the climb, restrained on lift.
  Dune:        [1.08, 0.93, 0.93, 1.12, 0.97, 0.85], // Let the boosted Baja breathe between uneven pulses.
  Sundial:     [0.96, 1.12, 1.04, 0.70, 1.05, 0.75], // Dry oval bark; drops well back going into a bend.
  Nightclaw:   [1.11, 0.92, 0.83, 0.89, 0.84, 0.73], // Keep the existing blower audible without riding over the collector.
  'ZXC mobile':[0.98, 1.16, 0.83, 0.77, 0.95, 0.70], // Long pipes have ample output already; use intake for definition.
  Emberjack:   [1.19, 0.84, 0.97, 0.69, 1.01, 0.80], // Uneven open pipes: weight at the bottom, a short lift-off accent.
}
