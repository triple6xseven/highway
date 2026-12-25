import test from 'node:test'
import assert from 'node:assert/strict'
import {keyboardPrompts,gamepadPrompts} from '../src/cockpit-prompts.js'
import {createKeymap} from '../src/keyboard.js'
import {padBindings,controllerLabels,rawLayout} from '../src/pad-controls.js'

test('cockpit legends reflect actual keyboard, branded gamepad, and physical generic mappings without changing them',()=>{
  const id=['recoverCity','rear','switchView','pause','driveRewind']
  const nodes=Object.fromEntries(id.map(k=>[k,{dataset:{},setAttribute(n,v){this[n]=v},removeAttribute(n){delete this[n]}}]))
  globalThis.document={getElementById:k=>nodes[k]}
  try{
    const key=createKeymap({KeyQ:'Digit4',KeyC:'KeyU'})
    keyboardPrompts(key)
    assert.deepEqual(id.map(k=>nodes[k].dataset.driveKey),['X','V','U','Esc','4'])
    assert.equal(nodes.driveRewind['aria-keyshortcuts'],'4')
    const pads=padBindings(),profile=pads.slice()
    for(const [device,expected] of [
      ['Xbox',['B','LS','RT','Menu','Y']],['DualSense',['Circle','L3','R2','Options','Triangle']],
      ['Nintendo',['A','LS','ZR','+','X']]]){
      gamepadPrompts(pads,controllerLabels({id:device}))
      assert.deepEqual(id.map(k=>nodes[k].dataset.drivePad),expected)
    }
    const raw=rawLayout({});raw[pads[10]]=35
    gamepadPrompts(pads,controllerLabels({id:'USB pad'}),raw)
    assert.deepEqual(id.map(k=>nodes[k].dataset.drivePad),['B2','B11','B8','B10','AX4'])
    assert.deepEqual(pads,profile)
    assert.equal(nodes.switchView.dataset.driveKey,'U','controller labels do not clobber keyboard bindings')
  }finally{delete globalThis.document}
})
