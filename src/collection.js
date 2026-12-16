// Append-only garage IDs 7–16. Family selects the engine, torque curve
// and Classic handling. Roof stations are longitudinal metres and height.
export const collection=[
  ['Solstice','Open twin-cowl speedster',4,1145,481,1.26,4.19,1,1,.75,1.03,-.39,.18,.84,0x79ffff],
  ['Mistral','Alpine rally hatch',3,1390,492,1.19,4.08,5,2,.87,1.48,-.41,1.31,1.88,0xffcb49],
  ['Nocturne','Long bonnet touring coupe',2,1680,742,1.18,3.54,6,2,.81,1.27,.05,.79,1.78,0xffc167],
  ['Xiphos','Split-fin endurance prototype',0,1280,590,1.31,4.03,2,1,.72,1.06,-.55,.14,1.31,0xff51aa],
  ['Sable','Pillarless four-door fastback',3,1740,615,1.2,3.74,3,0,.86,1.34,-.42,.97,2.01,0xdac6ff],
  ['Koi','Box-flared mountain coupe',1,1160,455,1.15,4.27,0,2,.83,1.31,-.27,.54,1.28,0xffdf9a],
  ['Caldera','Wide-track performance pickup',2,1880,786,1.14,3.81,1,1,.94,1.54,-.22,.42,.64,0xff622a],
  ['Alcyon','Glass-roof shooting brake',3,1570,575,1.23,3.92,2,3,.84,1.38,-.31,1.38,2.07,0x65feea],
  ['Cassette','Retractable-light wedge',1,1260,518,1.17,3.87,4,0,.77,1.16,-.19,.52,1.74,0xff99df],
  ['Seraph','Longtail circuit berlinetta',4,1305,579,1.32,3.99,5,3,.78,1.14,-.58,.27,1.93,0x5bbbff]
].map(([name,description,family,mass,torque,grip,finalDrive,paint,rim,belt,height,a,b,c,accent])=>
  Object.freeze({name,description,family,mass,torque,grip,finalDrive,paint,rim,belt,height,a,b,c,accent}))
export const familyOf=id=>collection[id-7]?.family??id
