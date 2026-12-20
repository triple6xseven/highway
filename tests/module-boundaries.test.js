import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {dirname,join,normalize,resolve,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
import {parseAst} from 'rolldown/parseAst'

const root=fileURLToPath(new URL('../',import.meta.url))
const slash=value=>value.split(sep).join('/')
const authored=['src','bridge','diagnostics'].flatMap(scope=>
  readdirSync(resolve(root,scope),{withFileTypes:true,recursive:true})
    .filter(entry=>entry.isFile()&&/\.(?:js|mjs)$/.test(entry.name))
    .map(entry=>slash(normalize(join(entry.parentPath,entry.name)).slice(root.length))))
  .sort()

function relative(from,to){
  return slash(normalize(join(dirname(from),to)))
}
const graph=new Map()
for(const path of authored){
  const tree=parseAst(readFileSync(resolve(root,path),'utf8'),undefined,path)
  const eager=new Set(),lazy=new Set(),external=new Set(),assets=new Set()
  let nonLiteralImport=false
  function add(value,target){
    if(value.startsWith('.')){
      if(/\.(?:js|mjs)$/.test(value))target.add(relative(path,value))
      else assets.add(value)
    }else external.add(value)
  }
  for(const node of tree.body){
    if(['ImportDeclaration','ExportNamedDeclaration','ExportAllDeclaration'].includes(node.type)&&
      typeof node.source?.value==='string')add(node.source.value,eager)
  }
  // Literal lazy edges count for the worker because lazy-loading terrain
  // would only move its cost to the first record request.
  function walk(node){
    if(node.type==='ImportExpression'){
      if(typeof node.source?.value==='string')add(node.source.value,lazy)
      else nonLiteralImport=true
    }
    for(const child of Object.values(node)){
      if(Array.isArray(child))for(const item of child)if(item?.type)walk(item)
      if(child?.type)walk(child)
    }
  }
  walk(tree)
  graph.set(path,{eager,lazy,external,assets,nonLiteralImport})
}

test('runtime modules resolve explicitly and do not regain a synchronous import cycle',()=>{
  const active=new Set(),done=new Set()
  function visit(path){
    assert(graph.has(path),'Missing relative JavaScript module: '+[...active,path].join(' → '))
    assert(!active.has(path),'Synchronous import cycle: '+[...active,path].join(' → '))
    if(done.has(path))return
    active.add(path)
    for(const child of graph.get(path).eager)visit(child)
    active.delete(path)
    done.add(path)
  }
  for(const node of graph.keys())visit(node)
  assert.equal(done.size,authored.length)
})

test('the bridge cannot load client terrain, scene or browser-specific dependencies',()=>{
  const seen=new Set()
  const forbidden=new Set(['src/main.js','src/world.js','src/city/atlas.js','src/city/view.js',
    'src/city/blocks.js','src/city/drive.js','src/city/blocks-view.js','src/city/paving.js',
    'src/city/ridge-road.js','src/city/ridge-view.js'])
  function walk(path,parents=[]){
    if(seen.has(path))return
    const trace=[...parents,path]
    assert(!forbidden.has(path),'Worker imports client world: '+trace.join(' → '))
    const module=graph.get(path)
    assert(module,'Missing Worker edge: '+trace.join(' → '))
    seen.add(path)
    assert(!module.nonLiteralImport,'Opaque dynamic import in Worker: '+trace.join(' → '))
    assert.equal(module.assets.size,0,'Non-module Worker input: '+trace.join(' → '))
    for(const imported of module.external)assert.equal(imported,'cloudflare:workers',trace.join(' → '))
    for(const to of [...module.eager,...module.lazy])walk(to,trace)
  }
  walk('bridge/worker.js')
  assert(seen.has('bridge/leaderboard.js')&&seen.has('bridge/recording.js'))
})

test('the first menu does not eagerly import the City visual renderer',()=>{
  const visited=new Set()
  let deferred=false
  function walk(path,parents=[]){
    if(visited.has(path))return
    const trace=[...parents,path]
    assert.notEqual(path,'src/city/view.js','Eager City renderer: '+trace.join(' → '))
    visited.add(path)
    const source=graph.get(path)
    assert(source,'Missing boot edge: '+trace.join(' → '))
    if(source.lazy.has('src/city/view.js'))deferred=true
    for(const to of source.eager)walk(to,trace)
  }
  walk('src/main.js')
  assert(deferred,'The boot graph must retain an explicit deferred City renderer')
})

test('the Orbital Gauntlet runtime stays off the menu and City renderer import graphs',()=>{
  const seen=new Set()
  let deferred=false
  function walk(path){
    if(seen.has(path))return
    seen.add(path)
    assert(!path.startsWith('src/orbit-pass/'),'Eager Orbit runtime: '+path)
    const source=graph.get(path)
    assert(source,'Missing module: '+path)
    if(source.lazy.has('src/orbit-pass/session.js'))deferred=true
    for(const to of source.eager)walk(to)
  }
  walk('src/main.js')
  walk('src/city/view.js')
  assert(deferred,'The City launch must explicitly defer the Orbital Gauntlet')
})
