const policySupport=new WeakMap()

function denied(document){
  // Permissions Policy can disable Gamepad even though getGamepads exists.
  // Check known policies first so a blocked frame doesn't throw or emit a
  // violation every tick. Older browsers expose neither policy API.
  try{
    const policy=document?.permissionsPolicy??document?.featurePolicy
    if(typeof policy?.allowsFeature!=='function')return false
    let supported=policySupport.get(policy)
    if(supported===undefined){
      supported=policy.features?.().includes('gamepad')??true
      policySupport.set(policy,supported)
    }
    return supported&&!policy.allowsFeature('gamepad')
  }catch{return false}
}

// null means this context cannot read pads; [] or null slots are a valid
// snapshot when controllers are disconnected. Keep physical slot numbers.
export function readGamepads(browser=globalThis.navigator,document=globalThis.document){
  try{
    if(typeof browser?.getGamepads!=='function'||denied(document))return null
    const devices=browser.getGamepads()
    return devices==null?null:Array.isArray(devices)?devices:Array.from(devices)
  }catch{return null}
}
