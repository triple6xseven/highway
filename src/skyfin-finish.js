// The bonnet flames and door brushwork share the body mesh, clearcoat and
// user-vinyl projection. Coordinates describe paint cut lines, not a texture.
// Along each bonnet tongue: z, inner x, outer x. The four shapes meet at the
// cowl, open into violet negative space, then curl outwards at different rates.
const bonnet=[
  [[-1.837,.162,.169],[-1.79,.154,.195],[-1.718,.121,.198],[-1.62,.061,.17],
    [-1.52,.012,.139],[-1.414,0,.131],[-1.306,0,.170],[-1.187,0,.208],[-1.076,0,.239]],
  [[-1.933,.362,.369],[-1.89,.368,.401],[-1.83,.355,.433],[-1.77,.317,.434],
    [-1.695,.241,.386],[-1.61,.192,.33],[-1.536,.186,.329],[-1.437,.192,.389],
    [-1.306,.170,.443],[-1.187,.208,.478],[-1.076,.239,.498]],
  [[-1.987,.579,.588],[-1.936,.58,.635],[-1.873,.545,.664],[-1.803,.468,.664],
    [-1.724,.418,.631],[-1.649,.389,.576],[-1.57,.394,.57],[-1.462,.417,.609],
    [-1.306,.443,.652],[-1.187,.478,.687],[-1.076,.498,.704]],
  [[-1.968,.907,.911],[-1.90,.815,.874],[-1.815,.716,.854],[-1.727,.654,.842],
    [-1.635,.614,.817],[-1.523,.619,.802],[-1.426,.624,.807],[-1.306,.652,.824],
    [-1.187,.687,.846],[-1.076,.704,.852]]
]
// Die-cut flank: a folded pearl zigzag, an independent lower return and
// a warm counter-stroke into the rear haunch. Narrow, dark edges are part
// of each shape, not offset coplanar meshes. z, lower cut, upper cut (metres).
const folded=[[-.955,.561,.568],[-.805,.476,.637],[-.594,.362,.685],[-.459,.497,.626],
  [-.282,.570,.707],[-.178,.481,.674],[-.042,.345,.540],[.047,.344,.518],
  [.184,.473,.619],[.323,.554,.662],[.514,.614,.684],[.75,.675,.682]]
const returnCut=[[-.861,.256,.260],[-.67,.272,.325],[-.50,.283,.366],[-.364,.315,.416],
  [-.201,.277,.398],[-.114,.231,.336],[.069,.234,.294],[.229,.311,.394],
  [.463,.409,.487],[.641,.483,.545],[.808,.554,.579],[.904,.584,.589]]
const aft=[ [.459,.566,.573],[.642,.504,.576],[.771,.412,.535],[.889,.367,.498],
  [.966,.432,.558],[1.039,.573,.641],[1.115,.677,.748],[1.235,.765,.832],
  [1.374,.799,.841],[1.513,.788,.810],[1.607,.759,.765] ]
const spur=[[-.948,.657,.662],[-.811,.642,.685],[-.723,.654,.706],[-.615,.704,.712]]
// A carved-out zigzag inside the pearl. Keep it separated by actual depth
// from the underlying pearl, so it remains stable when viewed edge-on.
const notch=[[-.54,.522,.532],[-.462,.544,.589],[-.368,.582,.618],[-.293,.621,.633]]

export function skyfinFinish(p,{trim},sideX,hoodY){
  const lacquer=hex=>trim(hex,6)
  const jade=lacquer(0x64e67c),lime=lacquer(0x89f475),mint=lacquer(0xa6f7a4)
  const plum=lacquer(0x61358b),lilac=lacquer(0xa681c9),pearl=lacquer(0xdad7e4),
    glint=lacquer(0xa7e1d4),amber=lacquer(0xe38a48)
  for(const s of [-1,1]){
    const ribbon=(shape,stops,colors,hood=false,lift=0)=>{
      const flip=hood?s>0:s<0
      const rows=shape.map(([z,a,b])=>{
        // Feather the four tips into violet, but keep the roots joined at the cowl.
        const bite=hood?.22*Math.min(1,Math.max(0,(-1.17-z)/.33)):0
        const row=stops.map(t=>{
          const q=a+(b-a)*(t*(1-bite)+(a===0?0:.45*bite))
          return hood?[s*q,hoodY(z,q)+.004,z]:[s*(sideX(z,q)+.006+lift),q,z]
        })
        return flip?row.reverse():row
      })
      p.sweep(rows,flip?colors.slice().reverse():colors)
    }
    for(let i=0;i<bonnet.length;i++){
      const polished=i===1||i===3
      ribbon(bonnet[i],polished?[0,.81,1]:[0,1],polished?[jade,mint]:[lime],true)
    }
    ribbon(folded,[0,.19,1],[lilac,pearl])
    ribbon(returnCut,[0,.33,1],[plum,glint])
    ribbon(aft,[0,1],[amber],false,.004)
    ribbon(spur,[0,1],[glint]);ribbon(notch,[0,1],[plum],false,.004)
  }
}
