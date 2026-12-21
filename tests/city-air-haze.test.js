import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Vector3,Vector4} from 'three'
import {makeAtmosphere} from '../src/city/air.js'

function assign(value){return {value}}
function shader(){
  const scene=new Scene()
  const u={groundTint:assign(new Vector3()),horizonColor:assign(new Vector3()),storm:assign(new Vector4()),
    squall:assign(new Vector4()),rough:assign(null),tideMap:assign(null),clock:assign(0),tideTime:assign(0),
    abyss:assign(0),submerged:assign(0),magic:assign(0)}
  makeAtmosphere(scene,u)
  return scene.children[0].material.fragmentShader
}

test('airborne clear haze leaves both cloud derivatives unconditional',()=>{
  const glsl=shader()
  const clouds=glsl.indexOf('float clouds=noise('),split=glsl.indexOf('if(cameraPosition.y>24.'),stars=glsl.indexOf('float stars=star(')
  assert(clouds>=0&&split>clouds&&stars>split,'Read both mipmapped cloud taps before divergent flow')
  assert.match(glsl.slice(clouds,split),/noise\([^;]+\+\.5\*noise\(/)
  assert.match(glsl.slice(split,stars),/ray\.y<=hazeFloor[\s\S]*vec4\(haze,1\.\)\);\s*return;/)
  assert.match(glsl,/col=mix\(haze,col,smoothstep\(hazeFloor,\.055,ray\.y\)\)/)
})

test('dry shortcut and full lightning and reef shader paths remain eligible',()=>{
  const glsl=shader()
  const start=glsl.indexOf('if(cameraPosition.y>24.'),end=glsl.indexOf('{',start)
  assert(start>=0&&end>start)
  const guard=glsl.slice(start,end)
  for(const term of ['deep<=.001','abyss<=.002','max(storm.x,max(storm.y,squall.x))<=.001','storm.z+squall.w<=.001','squall.y<=.002'])
    assert(guard.includes(term),term+' must guard the fast exit')
  assert.match(glsl,/if\(deep>\.001\)[\s\S]+col=weatherHaze\(col,h,clouds\)[\s\S]+if\(squall\.y>\.002&&deep<\.7\)[\s\S]+if\(abyss>\.002\)/)
})


test('wet lower haze keeps clouds and weather grading before skipping covered details',()=>{
  const glsl=shader()
  const clouds=glsl.indexOf('float clouds=noise('),shortcut=glsl.indexOf('gl_FragColor=sRGBTransferEOTF(vec4(weatherHaze(haze,h,clouds),1.));')
  const guard=glsl.slice(glsl.lastIndexOf('if(cameraPosition',shortcut),shortcut)
  assert(clouds>=0&&shortcut>clouds)
  for(const term of ['ray.y<=hazeFloor','deep<=.001','abyss<=.002','squall.y<=.002'])assert(guard.includes(term),term)
  assert.match(glsl,/vec3 weatherHaze[\s\S]*storm\.z\+squall\.w>\.001[\s\S]*clouds[\s\S]*return col;/)
})
