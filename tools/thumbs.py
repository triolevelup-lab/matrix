"""Miniaturas das cidades para o menu. uso: thumbs.py <pasta dos json> <saida>"""
import sys,json,os,glob
from PIL import Image,ImageDraw
W,H,S=300,200,3
LA={1:'#41603a',2:'#2f4a30',3:'#4a6247',4:'#6b6a43',11:'#c2a672',5:'#55534f',9:'#6d675d',13:'#3f5a4b'}
def dec(a,q):
    x=y=0;o=[]
    for i in range(0,len(a),2): x+=a[i];y+=a[i+1];o.append((x*q,y*q))
    return o
os.makedirs(sys.argv[2],exist_ok=True)
for f in sorted(glob.glob(sys.argv[1]+'/*.json')):
    c=json.load(open(f)); k=max(W*S/c['w'],H*S/c['h']); ox=(W*S-c['w']*k)/2; oy=(H*S-c['h']*k)/2; t=lambda p:[(ox+x*k,oy+y*k) for x,y in p]
    im=Image.new('RGB',(W*S,H*S),'#4d4a45'); d=ImageDraw.Draw(im)
    for l in c['la']:
        if l[0] in LA and len(l[1])>=6: d.polygon(t(dec(l[1],c['q'])),fill=LA[l[0]])
    for w in c['wa']:
        if len(w[1])>=6:
            m=Image.new('L',im.size,0); e=ImageDraw.Draw(m); e.polygon(t(dec(w[1],c['q'])),fill=255)
            for z in w[2:]:
                if len(z)>=6: e.polygon(t(dec(z,c['q'])),fill=0)
            im.paste('#1d4054',(0,0,W*S,H*S),m)
    d=ImageDraw.Draw(im)
    for g,h in zip(c['bg'],c['bh']):
        if len(g)>=6: v=min(1,h/900); d.polygon(t(dec(g,c['q'])),fill=(int(150+70*v),int(132+80*v),int(116+90*v)))
    for r in sorted(c['r'],key=lambda r:-r[0]):
        if r[0]<9: d.line(t(dec(r[3],c['q'])),fill='#e0a94e' if r[0]<2 else '#c9bfae' if r[0]<5 else '#8d867b',width=max(1,round([16,14,12,10,8,7,5,4,6][r[0]]*k*.8)))
    im.resize((W,H),Image.LANCZOS).save(f"{sys.argv[2]}/{c['id']}.webp",quality=72); print(c['id'],end=' ')
