"""Loopback-only management. No timer or scan on startup."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread, Lock
from datetime import datetime
from urllib.parse import urlsplit
import re,json
from aggregate import refresh,root
from publish_data import publish

HOST='127.0.0.1:8765'
lock=Lock()
state={'running':False,'message':'Hazır. Tarama yalnızca düğmeye bastığında başlar.'}

def update():
    try:
        refresh()
        data=json.loads((root/'data.js').read_text(encoding='utf8')[12:])
        failed=[k for k,v in data['status'].items() if v.get('failed')]
        with lock:state['message']='İlanlar derlendi. GitHub Pages güncelleniyor…'
        head=publish()
        message='GitHub’a gönderildi. Sayfanın yenilenmesi birkaç dakika sürebilir.'
        if failed:message+=' Önceki kayıtları kullanılan kaynaklar — '+', '.join(failed)
        message+=' · '+head[:7]
    except Exception as exc:
        print('Update failed',ascii(exc),flush=True)
        message='Tarama veya yükleme tamamlanamadı. Bağlantıyı ve GitHub oturumunu kontrol et.'
    with lock:state.update(running=False,message=message,finished=datetime.now().isoformat())

class Site(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs):
        super().__init__(*args,directory=str(root),**kwargs)

    def status_json(self):
        with lock:raw=json.dumps(state).encode()
        self.send_response(200)
        self.send_header('Content-Type','application/json')
        self.send_header('Content-Length',str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self):
        if self.headers.get('Host')!=HOST:return self.send_error(403)
        if self.path=='/scan/status':return self.status_json()
        super().do_GET()

    def do_POST(self):
        if (self.path!='/scan' or self.headers.get('Host')!=HOST or
            self.headers.get('Origin')!='http://'+HOST or self.headers.get('X-KamuFind')!='manual'):
            return self.send_error(403)
        with lock:
            if not state['running']:
                state.update(running=True,message='Dokuz kaynak taranıyor. Bu işlem birkaç dakika sürebilir.')
                Thread(target=update,daemon=True).start()
        self.status_json()

    def send_head(self):
        path=urlsplit(self.path).path
        if not re.fullmatch(r'/(index\.html|admin\.html|app\.js|map\.js|map-LICENSE\.txt|city\.svg|data\.js|logos/[\w.-]+\.png)?',path):
            self.send_error(404)
            return
        return super().send_head()

    def end_headers(self):
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Frame-Options','DENY')
        super().end_headers()

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',8765),Site) as server:
        print('http://'+HOST+'/admin.html',flush=True)
        server.serve_forever()
