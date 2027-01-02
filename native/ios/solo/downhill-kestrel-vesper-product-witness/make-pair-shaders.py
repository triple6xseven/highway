import pathlib,sys,hashlib,json
salt,source,out=map(pathlib.Path,sys.argv[1:]);s=salt.read_text();i=s.index('fragment float4 saltglassSkyFragment');j=s.index('struct PackedPaint');head=s[:i].replace('// Exact original late passSky route=8 branch, default mobile pcAerialFx=0.','// Exact original late passSky named-route branch, stock mobile.').replace('// This is not the first eight generic dusk program and does not add audio.','// Per-route separate compiled library, no generic sky alias.');tail=s[j:].replace('// Original shared ridge vertices; real route8 y scale + route rotation.','// Original shared ridge vertices; exact typed authored y scale + route rotation.').replace('from HWSALT03.','from the exact route-specific schema3 payload.')
branches={
 'Kestrel':'''    constexpr sampler authoredRough(coord::normalized,address::repeat,filter::linear,mip_filter::linear);
    float n=rough.sample(authoredRough,st*float2(7.,2.)+float2(.0016*u.lowClock.w,0.)).g;
    float shelf=exp(-abs(r.y-.047)*18.)*(.46+.33*n);
    float3 sky=mix(float3(.53,.67,.75),u.highHeight.xyz,smoothstep(-.07,.60,r.y));
    sky=mix(sky,float3(.79,.87,.91),.47*shelf);
''',
 'Vesper':'''    float moon=distance(r,normalize(float3(.42,.14,-.88)));
    float shadow=distance(r,normalize(float3(.44069,.17386,-.88066)));
    float crescent=(1.-smoothstep(.044,.049,moon))*smoothstep(.046,.052,shadow);
    float horizon=exp(-abs(r.y+.012)*14.);
    float3 sky=mix(u.highHeight.xyz,u.lowClock.xyz,.57*horizon);
    sky+=float3(.67,.81,1.)*(.94*crescent+.12*exp(-6.*moon)+step(.925,h)*dotStar*.72);
'''}
for name,index in [('Kestrel',9),('Vesper',10)]:
 a=json.loads((source/(name.lower()+'-scene')/(name+'SourceAppearance.json')).read_bytes());assert a['route']['index']==index and a['sky']['sourcePCCloudRan'] is False
 assert ('float n=texture2D(rough' in a['sky']['activeLateSkyBranch'])==(index==9) and ('float crescent=' in a['sky']['activeLateSkyBranch'])==(index==10)
 sig='fragment float4 '+name.lower()+'SkyFragment(SkyOut in [[stage_in]],constant SceneU&u [[buffer(1)]]'+(',texture2d<float> rough [[texture(0)]]' if index==9 else '')+') {\n'
 shared='''    float3 r=normalize(in.ray);float2 st=float2(atan2(r.x,-r.z)*.15915494,r.y),stars=st*float2(638.,112.);
    float h=hashStar(floor(stars)),dotStar=1.-smoothstep(.027,.16,length(fract(stars)-.5));
'''
 ending='''    sky+=float3(.72,.86,1.)*step(.956,h)*dotStar;
    return float4(srgbEOTF(sky),1.);
}
''';(out/(name+'Scene.metal')).write_text(head+sig+shared+branches[name]+ending+tail)
