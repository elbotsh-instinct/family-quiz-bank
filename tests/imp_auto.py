# usage: imp_auto.py FILE.css [budget_s]  resumable: tries removing !important rule by rule, keeps a removal only if the computed-style snapshot is identical (10 themes incl. light, states)
import sys,re,subprocess,os,json,time,shutil
name=sys.argv[1];budget=int(sys.argv[2]) if len(sys.argv)>2 else 90
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'..'))
f=os.path.join(ROOT,'src','css',name);orig='/tmp/w/imp_orig/'+name;stf='/tmp/w/styles/auto_'+name+'.json'
if not os.path.exists(orig): shutil.copy(f,orig)
src=open(orig,encoding='utf-8').read()
blocks=[m for m in re.finditer(r'([^{}]+)\{([^{}]*)\}',src) if '!important' in m.group(2)]
st=json.load(open(stf)) if os.path.exists(stf) else {'acc':[],'rej':[]}
def render(acc):
    out=src
    for i in sorted(acc,reverse=True):
        m=blocks[i];body=m.group(2);nb=re.sub(r'\s*!important','',body)
        out=out[:m.start(2)]+nb+out[m.end(2):]
    return out
def gate():
    r=subprocess.run('cd '+ROOT+" && python3 build.py --bank /tmp/w/bank_builtin.json --out dist --keep-stage1 | tail -1",shell=True,capture_output=True,text=True)
    G=['warm,warm+light,matte,emerald','tiles,tiles+light,neon','lantern,lantern+light,majlis']
    ps=[subprocess.Popen(['node',os.path.join(ROOT,'tests','styles.js'),os.path.join(ROOT,'dist','_stage1.html'),'/tmp/w/styles/try%d.json'%k,t],cwd='/tmp/w',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL) for k,t in enumerate(G)]
    for p in ps: p.wait()
    ok=True;allo=''
    for k in range(3):
        o=subprocess.run('python3 sdiff.py styles/base918.json styles/try%d.json 3'%k,shell=True,capture_output=True,text=True,cwd='/tmp/w').stdout
        allo+=o
        if 'changed 0' not in o or 'STRUCT' in o or 'ERR' in o: ok=False
    return ok,allo
t0=time.time();done=False
open(f,'w',encoding='utf-8').write(render(st['acc']))
for i in range(len(blocks)):
    if i in st['acc'] or i in st['rej']: continue
    if re.search(r'animation|transition',blocks[i].group(2)) or 'prefers-reduced' in src[max(0,blocks[i].start()-400):blocks[i].start()] and src[max(0,blocks[i].start()-400):blocks[i].start()].rfind('@media (prefers-reduced')>src[max(0,blocks[i].start()-400):blocks[i].start()].rfind('\n}\n'):
        st['rej'].append(i);print('skip (motion rule, gate is blind to it)',i);continue
    if time.time()-t0>budget-50: print('budget; resume');break
    open(f,'w',encoding='utf-8').write(render(st['acc']+[i]))
    ok,o=gate()
    sel=' '.join(blocks[i].group(1).split())[-60:]
    if ok: st['acc'].append(i);print('REMOVED',i,sel)
    else: st['rej'].append(i);print('kept   ',i,sel,'|',o.strip().splitlines()[-1] if o.strip() else 'build fail')
    open(f,'w',encoding='utf-8').write(render(st['acc']))
    json.dump(st,open(stf,'w'))
else: done=True
print('DONE' if done else 'MORE','blocks',len(blocks),'removed',len(st['acc']),'kept',len(st['rej']))
