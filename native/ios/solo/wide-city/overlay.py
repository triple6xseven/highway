"""Inactive exact-owner projection/packet overlay; no Stage/Metal changes."""
import hashlib
from pathlib import Path
HERE=Path(__file__).resolve().parent
PINS={
 'CityAdvancedChaseCamera.swift':'93f4107e15bb2c7ab483c3138fa1f0df8313d5dd8587dc0ddc4b46ed14702612',
 'CityAdvancedSkyGeometry.swift':'4adb956bf32bfdbecd481edf1581e4a97d1c068cbecd63d1d99646ceeb2952cb',
 'CitySkylineSelection.swift':'9bade55fdef0ba8eddc864a5b5f077a52648ec2b2ce8ede7309fbc342e4e4ecd',
}
def replace(s,a,b):
 if s.count(a)!=1:raise ValueError('exact seam drift: '+a)
 return s.replace(a,b,1)
def transform(files):
 if 'CityWideCaptureProjection.swift' in files or 'NativeWideLensPlan.swift' not in files:raise ValueError('missing lens or duplicate owner')
 out=dict(files)
 for name,h in PINS.items():
  b=files[name]
  if hashlib.sha256(b).hexdigest()!=h:raise ValueError('owner drift '+name)
  s=b.decode()
  if name=='CityAdvancedChaseCamera.swift':
   s=replace(s,'/// Pure camera projection math has no accepted-pose, live frame or render', '''extension CityAdvancedChaseProjection {
    /// Isolated numeric use only. No live camera/Stage receipt can be minted.
    static func captureCandidate(eye:SIMD3<Double>,target:SIMD3<Double>,fov:Double,aspect:Double)throws->Self {
        try make(eye:eye,target:target,fov:fov,aspect:aspect)
    }
}

/// Pure camera projection math has no accepted-pose, live frame or render''')
  else:
   if name=='CityAdvancedSkyGeometry.swift':
    s=replace(s,'eye:[Double],width:Int,height:Int,sourceSky:[SIMD4<Float>])throws->Self{','eye:[Double],width:Int,height:Int,sourceSky:[SIMD4<Float>],lens:NativeWideLensPlan?=nil)throws->Self{')
    s=replace(s,'let near=0.23,far=915.0,fov=aspect<1 ? 64.0:53.0','''let near=0.23,far=915.0,base=aspect<1 ? 64.0:53.0
        if let lens {guard lens.width==width,lens.height==height,lens.baseFOV==base else{throw CityAdvancedSkyError.invalidSource}}
        let fov=lens?.captureFOV ?? base''')
   else:
    s=replace(s,'material:[SIMD4<Float>],width:Int,height:Int)throws->Self {','material:[SIMD4<Float>],width:Int,height:Int,lens:NativeWideLensPlan?=nil)throws->Self {')
    s=replace(s,'let aspect=Double(width)/Double(height),near=0.23,far=915.0,fov=aspect<1 ? 64.0:53.0','''let aspect=Double(width)/Double(height),near=0.23,far=915.0,base=aspect<1 ? 64.0:53.0
        if let lens {guard lens.width==width,lens.height==height,lens.baseFOV==base else{throw CitySkylineError.invalidQuery}}
        let fov=lens?.captureFOV ?? base''')
  out[name]=s.encode()
 out['CityWideCaptureProjection.swift']=(HERE/'CityWideCaptureProjection.swift').read_bytes()
 return out
