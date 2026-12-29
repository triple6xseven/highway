"""Capture the real source atlas on a pinned compatible host; never synthesize missing art."""
import argparse, base64, hashlib, http.server, json, os, pathlib, subprocess, threading
from playwright.sync_api import sync_playwright

HERE=pathlib.Path(__file__).resolve().parent
ROOT=HERE.parents[4]
PIN='9c9b6057e748332cb172de3b7a96a4158debb9c6'
TREE='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
SHA=lambda b:hashlib.sha256(b).hexdigest()

def git(*args):return subprocess.check_output(['git','-C',str(ROOT),*args])

def source_capture(browser,three,src):
    if git('rev-parse',PIN+':src').decode().strip()!=TREE:raise ValueError('original source tree mismatch')
    entries={}
    for row in git('ls-tree','-r',PIN,'--','src').decode().splitlines():
        info,path=row.split('\t',1)
        if path.endswith(('.js','.json')):entries[path]=info.split()[2]
    if json.loads((three/'package.json').read_bytes())['version']!='0.187.0':raise ValueError('Three version')
    for name,digest in {'three.module.js':'104f56145899722094556490d787aae0617cc2fc3382f31df02d724ea1aee341','three.core.js':'613e370f76638fdef83926642bf256dc9615684922de1ce1f63a8583e5d78578'}.items():
        if SHA((three/'build'/name).read_bytes())!=digest:raise ValueError('Three build identity: '+name)
    html=b'<script type="importmap">{"imports":{"three":"/three/three.module.js","three/addons/":"/addons/"}}</script>'
    class Handler(http.server.BaseHTTPRequestHandler):
        def log_message(self,*a):pass
        def do_GET(self):
            target=self.path.removeprefix('/');mime='text/javascript'
            if target=='':b=html;mime='text/html'
            elif target=='probe.mjs':b=(HERE/'tests/probe-source-fragment.mjs').read_bytes()
            elif target=='capture.mjs':b=(HERE/'capture-street-atlas.mjs').read_bytes()
            elif target in entries:
                path=src/target
                b=path.read_bytes() if path.is_file() else b''
                def blob(b):return hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest()
                if blob(b)!=entries[target]:b=git('show',PIN+':'+target)
                if blob(b)!=entries[target]:raise ValueError('foreign source')
                if target.endswith('.json'):mime='application/json'
            elif target in ('three/three.module.js','three/three.core.js'):b=(three/'build'/pathlib.Path(target).name).read_bytes()
            elif target.startswith('addons/') and target.endswith('.js') and '..' not in target.split('/'):
                path=three/'examples/jsm'/target.removeprefix('addons/');b=path.read_bytes()
            else:self.send_error(404);return
            self.send_response(200);self.send_header('Content-type',mime);self.send_header('Content-length',str(len(b)));self.end_headers();self.wfile.write(b)
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);th=threading.Thread(target=server.serve_forever,daemon=True);th.start()
    try:
        with sync_playwright() as pw:
            b=pw.chromium.launch(executable_path=browser,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl','--ignore-gpu-blocklist','--disable-dev-shm-usage','--in-process-gpu','--font-render-hinting=none']);page=b.new_page()
            url='http://127.0.0.1:'+str(server.server_port)+'/'
            page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort());page.on('pageerror',lambda e:print(e));page.on('console',lambda m:print(m.text) if m.type=='error' else None);page.goto(url);result=page.evaluate("async()=> (await import('/capture.mjs')).capture()");version=b.version;b.close()
        return result,version
    finally:server.shutdown();server.server_close();th.join()

def main():
    p=argparse.ArgumentParser();p.add_argument('out',type=pathlib.Path);p.add_argument('--browser',required=True);p.add_argument('--three',type=pathlib.Path,default=ROOT/'node_modules/three');p.add_argument('--source-worktree',type=pathlib.Path,default=ROOT);p.add_argument('--candidate',action='store_true',help='write unqualified result outside the source tree');a=p.parse_args()
    result,version=source_capture(a.browser,a.three,a.source_worktree);m=result['metadata'];payload=base64.b64decode(result['base64'],validate=True)
    if SHA(payload)!=m['sha256'] or len(payload)!=m['bytes']:raise ValueError('transport corruption')
    catalog=json.loads((HERE.parent/'vehicle-street-mesh-qualification/street-mesh-catalog.v1.json').read_bytes());fragment=next(s for s in catalog['material']['shaders'] if s['name']=='streetFragment')
    if [m['assetID'] for m in catalog['models'] if 3 in m['tintModes']]!=['city.street.kiosk']:raise ValueError('X28 advert surface identity')
    if m['streetFragmentSHA256']!=fragment['sha256']:raise ValueError('X28 fragment mismatch')
    if a.out.resolve().is_relative_to(ROOT):raise ValueError('capture destination must be outside source checkout')
    if not a.candidate and m!=json.loads((HERE/'street-atlas.v1.json').read_bytes()):raise ValueError('noncanonical renderer/font raster or material; no output admitted')
    a.out.mkdir(exist_ok=True,parents=True);(a.out/'StreetAdverts.rgba8').write_bytes(payload);(a.out/'street-atlas.v1.json').write_text(json.dumps(m,indent=2)+'\n');print('original browser:',version,'linked samplers:',m['linked'],'mips:',len(m['levels']),'bytes:',len(payload),'sha256:',SHA(payload),result['evidence'])
if __name__=='__main__':main()
