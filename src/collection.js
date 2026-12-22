// Append-only garage IDs 7–32. Family selects the base torque curve
// and Classic handling. Roof stations are longitudinal metres and height.
export const bingoId=28,ramanchikId=32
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
  ['Seraph','Longtail circuit berlinetta',4,1305,579,1.32,3.99,5,3,.78,1.14,-.58,.27,1.93,0x5bbbff],
  ['Vela','Twin fairing coastal roadster',4,1095,453,1.22,4.27,5,0,.79,1.09,-.26,.26,.95,0xffac69],
  ['Kestrel','Short roof snow rally special',3,1470,538,1.22,4.14,3,3,.91,1.54,-.54,1.06,1.79,0x68eacf],
  ['Carmine','Low glass V8 express',2,1590,689,1.15,3.8,0,1,.76,1.18,.13,.69,1.55,0xff7767],
  ['Parallax','Blade canopy hill climber',0,1194,521,1.29,4.23,4,0,.76,1.12,-.68,.37,1.53,0x87ff62],
  ['Mist','Panoramic executive saloon',3,1800,635,1.22,3.61,6,3,.91,1.45,-.55,1.17,1.83,0x80eaff],
  ['Tsubaki','Notchback drift club coupe',1,1185,487,1.12,4.12,1,1,.78,1.22,-.15,.66,1.49,0xff70bc],
  ['Dune','Desert chase utility',2,1970,798,1.13,4.09,2,2,.97,1.61,-.36,.51,.76,0xffb84f],
  ['Nacre','Night train aero estate',3,1510,551,1.19,3.98,5,0,.8,1.28,-.43,1.08,1.89,0xac9dff],
  ['Prism','Glass wedge turbo',1,1175,461,1.16,4.22,3,2,.74,1.11,-.36,.72,1.84,0x7afff9],
  ['Requiem','Cathedral fin track special',4,1240,544,1.28,4.18,6,1,.74,1.08,-.66,.43,1.69,0xb38aff],
  ['Sundial','High-wing oval stock car',2,1505,688,1.21,3.98,1,1,.883,1.32,-.43,.57,1.69,0x53ffed],
  ['Bingo','Ladder-wing street tuner',1,1190,520,1.18,4.15,3,3,.83,1.34,-.39,.68,1.51,0x65ffe3],
  ['Nightclaw','Widebody V8 coupe',2,1940,916,1.19,3.54,0,1,.948,1.423,-.19,.67,1.59,0xff983f],
  ['Emberjack','Chopped V8 hot rod',2,1280,694,1.13,3.72,6,0,.92,1.446,-.1,.84,1.22,0xffb664],
  ['ZXC mobile','High-rev drift V8',2,1345,743,1.235,3.89,5,0,.878,1.353,-.303,.664,1.572,0x3377ff],
  ['RAMANCHIK','Four-door fleet taxi',1,1640,327,1.075,3.73,1,1,.91,1.45,-.55,1.17,1.83,0xffd76d]
].map(([name,description,family,mass,torque,grip,finalDrive,paint,rim,belt,height,a,b,c,accent])=>
  Object.freeze({name,description,family,mass,torque,grip,finalDrive,paint,rim,belt,height,a,b,c,accent}))
export const familyOf=id=>collection[id-7]?.family??id
