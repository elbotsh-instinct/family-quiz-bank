import sys,os
from PIL import Image,ImageChops
a,b=sys.argv[1],sys.argv[2];tot=0;bad=[]
for f in sorted(os.listdir(a)):
    if not f.endswith('.png'):continue
    if not os.path.exists(os.path.join(b,f)):bad.append((f,'missing'));continue
    x=Image.open(os.path.join(a,f)).convert('RGB');y=Image.open(os.path.join(b,f)).convert('RGB')
    if x.size!=y.size:bad.append((f,'size'));continue
    d=ImageChops.difference(x,y);bb=d.getbbox()
    if bb:
        n=sum(1 for p in d.get_flattened_data() if p!=(0,0,0));bad.append((f,'%d px bbox %s'%(n,bb)))
    tot+=1
print('compared',tot,'different',len(bad))
for f,w in bad[:40]:print(' ',f,w)
