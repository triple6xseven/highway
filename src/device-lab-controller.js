import './device-lab-controller.css'
import {installRemoteLab} from './remote-lab.js'

// No scene, renderer, audio, input polling or game profile. The controller
// can only initiate a request; the actual phone still requires local consent.
document.getElementById('controllerBuild').textContent='Loaded build · '+__RIDE_BUILD__
installRemoteLab({build:__RIDE_BUILD__,controllerOnly:true,operatorAvailable:()=>!document.hidden})
