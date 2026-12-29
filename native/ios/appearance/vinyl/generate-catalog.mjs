import {motifs,faces,inkColors,collections,liveries,cleanLayer} from '../../../../src/vinyl.js'
import {writeFileSync,readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const fmt = s => JSON.stringify(s)
if(liveries.length!==24 || motifs.length!==28 || faces.length!==6 || !liveries.every(v=>v.layers.every(cleanLayer)))throw Error('catalog drift')
const rows=liveries.map(v=>`        .init(name:${fmt(v.name)},colors:[${v.colors.join(',')}],layers:[\n            ${v.layers.map(l=>'try! VinylLayer('+l.map(fmt).join(',')+')').join(',\n            ')}\n        ])`).join(',\n')
const out=`// Generated from src/vinyl.js with generate-catalog.mjs. Stable integer IDs, original ordering.\nstruct VinylLook { let name:String, colors:[Int], layers:[VinylLayer] }\nenum VinylCatalog {\n    static let motifs = ${fmt(motifs)}\n    static let faces = ${fmt(faces)}\n    static let inkColors = ${fmt(inkColors)}\n    static let collections = ${fmt(collections)}\n    static let rows:[VinylLook] = [\n${rows}\n    ]\n}\n`
const path=fileURLToPath(new URL('./VinylCatalog.generated.swift',import.meta.url))
if(process.argv.includes('--check')){if(readFileSync(path,'utf8')!==out)throw Error('stale original catalog')}
else writeFileSync(path,out)
