import json,sys
a=json.load(open(sys.argv[1]));b=json.load(open(sys.argv[2]));P=a['props'];tot=0;chg=0;shown=0
lim=int(sys.argv[3]) if len(sys.argv)>3 else 25
for th in b['res']:
  if th=='__w' or th not in a['res']: continue
  for sc in a['res'][th]:
    x=a['res'][th][sc];y=b['res'].get(th,{}).get(sc)
    if y is None or 'err' in x or 'err' in y: print('ERR/missing',th,sc);continue
    bx=dict(l.split('=',1) for l in x['base']);by=dict(l.split('=',1) for l in y['base'])
    if len(bx)!=len(by) or list(bx)!=list(by): print('STRUCT',th,sc,len(bx),len(by));
    for k in bx:
      tot+=1
      if k in by and bx[k]!=by[k]:
        chg+=1
        if shown<lim:
          shown+=1;d=[(P[i],u,v) for i,(u,v) in enumerate(zip(bx[k].split('~'),by[k].split('~'))) if u!=v];print(th,sc,k[:60],d[:3])
    for k in x['states']:
      tot+=1
      if x['states'][k]!=y['states'].get(k):
        chg+=1
        if shown<lim: shown+=1;print(th,sc,'STATE',k)
print('elements/states compared',tot,'changed',chg)
