// Vesper Relay · an observatory maintenance road after dark.
// Carry speed through the ridge and elevated array. Brake before the
// calibration turns, release through the lit bore, then see the main dish
// through the windshield before committing to the lower rhythm section.
export default {
  revision:2,
  headings:[
    [0,0],[84,0],[222,-.48],[334,-.52],[462,.32],[578,.43],
    [746,.72],[830,.46],[933,-.68],[1043,.62],[1135,.16],
    [1238,.08],[1368,.06],[1508,.06],[1608,-.52],[1711,.58],
    [1819,-.56],[1925,.68],[2038,-.60],[2140,.32],[2247,-.15],
    [2335,0],[2400,0]
  ],
  vertical:{
    drop:120,
    harmonics:[[1,-6.8],[2,1.9],[4,-1.15],[8,.43]],
    // Rounded joints, never abrupt steps in the contact surface.
    crests:[[544,36,.40],[747,44,.68],[1091,32,.61],[1368,51,.88],[1987,33,.52],[2265,34,.39]]
  },
  sections:[
    [0,'Relay Gate'],
    [250,'Copper Terraces'],
    [540,'Interferometer Bridge'],
    [792,'Calibration Switches'],
    [1118,'Signal Bunker'],
    [1368,'Dish Panorama'],
    [1610,'Tracking Array'],
    [1925,'Tower Switches'],
    [2140,'Lower Relay']
  ],
  // The pressurised bore and both open decks stay out of the tightest
  // turns. The exit and panoramic shelf meet on one shared station.
  tunnels:[[1118,1368]],
  bridges:[[540,788],[1380,1540]],
  lookouts:[[0,140],[1368,1610],[2220,2400]]
}
