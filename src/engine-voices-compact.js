// [collector body, intake, upper edge, air/spool, shift/lift, cruise]
// Keep the motor's pulse pattern in front; contrast comes from the balance of
// the collector and induction, rather than turning up every layer together.
export const compactVoices={
  // Uneven flat-four footfalls with a dry little rally bark.
  Mistral: [1.21,.88,.90,.76,1.04,.83],
  // Short club intake takes the lead under throttle; little air on top.
  Koi:     [.89,1.21,.96,.69,.88,.87],
  // Broad, even flat-six roll. The shooting brake stays soft on lift.
  Alcyon:  [1.12,1.04,.83,.68,.71,.86],
  // Rounded five-cylinder warble with a separate, breathy turbo tail.
  Cassette:[.96,.97,.86,1.20,.77,.84],
  // Heavier staggered five. Keep each shove audible without a sharp flare.
  Kestrel: [1.23,.84,.93,.91,.89,.76],
  // Fine, bright four under boost; trim the click rather than the spool.
  Prism:   [.82,1.04,1.05,1.11,.79,.78]
}
