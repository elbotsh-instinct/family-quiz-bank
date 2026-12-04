import http.server, json, os, sys
ROOT=sys.argv[1]; PORT=int(sys.argv[2]); CTL='/tmp/w/swctl.json'; LOG='/tmp/w/swlog.txt'
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k): super().__init__(*a,directory=ROOT,**k)
    def log_message(s,*a): pass
    def end_headers(s):
        s.send_header('Cache-Control','max-age=600'); super().end_headers()
    def do_GET(s):
        open(LOG,'a').write('GET '+s.path+'\n')
        c=json.load(open(CTL)) if os.path.exists(CTL) else {}
        if s.path.startswith('/index.html?b=') and c.get('stale',0)>0:
            c['stale']-=1; json.dump(c,open(CTL,'w')); s.path='/index_stale.html'
        return super().do_GET()
http.server.ThreadingHTTPServer(('127.0.0.1',PORT),H).serve_forever()
