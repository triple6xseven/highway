// Original fictional engine colours. Order: collector body, intake, upper
// pressure edge, air, transients, cruise. Unity leaves that layer unchanged.
export const exoticVoices = {
  // A full, rounded twelve; the pulse leads the intake even under load.
  Veloce:   [1.24, 0.79, 0.90, 0.73, 0.78, 0.83],
  // Compact and dry: let the narrow inlet answer the pedal, not a sharp shift.
  Vesper:   [0.90, 1.24, 1.01, 0.76, 0.86, 0.80],
  // Open-cockpit breath between pulses; avoid adding bite to its high cutoff.
  Solstice: [0.88, 0.93, 0.84, 1.25, 0.72, 0.85],
  // An incisive short-runner twelve; give the note an edge rather than a hiss.
  Xiphos:   [0.91, 0.94, 1.17, 0.70, 1.09, 0.73],
  // Long pipes and staggered banks form a dark vowel as the throttle opens.
  Seraph:   [1.17, 1.23, 0.77, 0.82, 0.74, 0.76],
  // Dry, percussive shifts contrast with a muted steady note; its native
  // high-rpm gear whine already supplies a bright accent.
  Parallax: [1.29, 0.81, 0.87, 0.69, 1.17, 0.69],
  // Keep the alternating-pulse silhouette exposed, rather than a constant roar.
  Requiem:  [1.10, 0.84, 1.04, 1.06, 0.71, 0.71],
}
