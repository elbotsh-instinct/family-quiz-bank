#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Inventory the JS: top level names, duplicates, and the longest functions.

The check that matters is duplicates. All the js files are concatenated into one script, so a top level
name declared in two files silently replaces the first one at runtime, and a call site written for the
old shape then reaches the new function with the wrong arguments and does nothing. That is exactly how
flyPts hid: a two argument version in 08 and a three argument version in 18.

Usage: python3 js_inventory.py [--longest N]
Exit 0 when every top level name is declared once, 1 with the duplicates listed.
"""
import glob,os,re,sys
files=sorted(glob.glob('src/js/*.js'))
globals_by_name={}
funcs=[]
for p in files:
    s=open(p,encoding='utf-8').read()
    # top level scan: track brace depth ignoring strings/comments crudely
    depth=0;i=0;n=len(s);line=1
    while i<n:
        c=s[i]
        if c=='\n': line+=1;i+=1;continue
        if c=='/' and i+1<n and s[i+1]=='/':
            j=s.find('\n',i); i=(j if j>=0 else n); continue
        if c=='/' and i+1<n and s[i+1]=='*':
            j=s.find('*/',i+2); seg=s[i:(j+2 if j>=0 else n)]; line+=seg.count('\n'); i=(j+2 if j>=0 else n); continue
        if c in '"\'`':
            q=c;j=i+1
            while j<n:
                if s[j]=='\\': j+=2; continue
                if s[j]==q: break
                if s[j]=='\n': line+=1
                j+=1
            i=j+1; continue
        if c=='{': depth+=1;i+=1;continue
        if c=='}': depth-=1;i+=1;continue
        if depth==0:
            m=re.match(r'(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(',s[i:])
            if m:
                name=m.group(1); globals_by_name.setdefault(name,[]).append(os.path.basename(p))
                # find body
                b=s.find('{',i); d=0;j=b
                while j<n:
                    if s[j]=='{': d+=1
                    elif s[j]=='}':
                        d-=1
                        if d==0: break
                    j+=1
                body=s[b:j+1]
                funcs.append((body.count('\n')+1,name,os.path.basename(p)))
                i=j+1; continue
            m=re.match(r'(?:var|let|const)\s+([A-Za-z_$][\w$]*)\s*=',s[i:])
            if m:
                globals_by_name.setdefault(m.group(1),[]).append(os.path.basename(p))
                i+=m.end(); continue
        i+=1
dupes={k:v for k,v in globals_by_name.items() if len(v)>1}
n=int(sys.argv[2]) if len(sys.argv)>2 and sys.argv[1]=='--longest' else 10
if dupes:
    print('FAIL a top level name is declared in more than one file:')
    for k,v in sorted(dupes.items()): print('  %s in %s' % (k, ', '.join(v)))
    print()
else:
    print('PASS no top level name is declared twice across %d js files' % len(files))
print('top level names %d, functions %d, lines %d' % (len(globals_by_name), len(funcs), sum(open(p,encoding='utf-8').read().count(chr(10))+1 for p in files)))
print('longest functions (lines, name, file):')
for lines,name,f in sorted(funcs,reverse=True)[:n]: print('  %4d  %-28s %s'%(lines,name,f))
sys.exit(1 if dupes else 0)
