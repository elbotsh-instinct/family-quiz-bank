# usage: mkvar.py outdir build [mode]   modes: good | broken | empty | trunc | wrongbuild | minver
import sys,os,re,json,shutil
out,build,mode=sys.argv[1],int(sys.argv[2]),(sys.argv[3] if len(sys.argv)>3 else 'good')
D=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','dist')); os.makedirs(out,exist_ok=True)
h=open(D+'/index.html',encoding='utf-8').read(); sw=open(D+'/sw.js',encoding='utf-8').read()
cur=int(re.search(r'const APP_BUILD=(\d+)',h).group(1))
h=h.replace('const APP_BUILD=%d'%cur,'const APP_BUILD=%d'%build,1)
sw=re.sub(r'const BUILD=\d+','const BUILD=%d'%build,sw,1).replace('// build: %d'%cur,'// build: %d'%build)
if mode=='broken':
    h=h.replace('version.json?t=','versionX.json?t=').replace('function swKick(force) {','function swKick(force) { return;')
html=h
if mode=='empty': html='<html></html>'
if mode=='trunc': html=h[:len(h)-200]
if mode=='wrongbuild': html=h.replace('const APP_BUILD=%d'%build,'const APP_BUILD=999',1)
open(out+'/index.html','w',encoding='utf-8').write(h if mode not in('empty','trunc','wrongbuild') else html)
open(out+'/index_stale.html','w',encoding='utf-8').write(h.replace('const APP_BUILD=%d'%build,'const APP_BUILD=%d'%(build-1),1))
open(out+'/sw.js','w',encoding='utf-8').write(sw)
json.dump({'version':'t','build':build,'minVersion':(999999 if mode=='minver' else 0),'file':'index.html'},open(out+'/version.json','w'))
for f in ['manifest.webmanifest','icon-192.png','icon-512.png']: shutil.copy(D+'/'+f,out+'/'+f)
