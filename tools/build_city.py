"""Converte os recortes do Overture em cidades do jogo (JSON compacto). uso: build_city.py <raw> <saida> <id...>"""
import sys,json,math,pickle,random,urllib.request,io,ssl,os
from collections import Counter
from shapely import wkb,make_valid
from shapely.geometry import box,Polygon,LineString
from shapely.ops import transform,substring
import numpy as np
from PIL import Image
here=os.path.dirname(os.path.abspath(__file__)); C={c['id']:c for c in json.load(open(here+'/cities.json'))}
raw,out=sys.argv[1],sys.argv[2]; os.makedirs(out,exist_ok=True); Q=0.25
ROAD={'motorway':0,'trunk':1,'primary':2,'secondary':3,'tertiary':4,'residential':5,'unclassified':5,'living_street':6,'service':7,'pedestrian':8,'footway':9,'steps':9,'path':9,'bridleway':9,'cycleway':9,'track':7,'unknown':5}
BC={'residential':0,'commercial':1,'industrial':2,'medical':3,'education':4,'religious':5,'civic':6,'entertainment':1,'service':1,'transportation':7,'agricultural':8,'outbuilding':0,'military':9}
def name(n): return (n or {}).get('primary') if n else None
def polys(g):
    if g.is_empty: return []
    if g.geom_type=='Polygon': return [g]
    if hasattr(g,'geoms'): return [p for q in g.geoms for p in polys(q)]
    return []
def lines(g):
    if g.is_empty: return []
    if g.geom_type=='LineString': return [g]
    if hasattr(g,'geoms'): return [p for q in g.geoms for p in lines(q)]
    return []
def q(v): return int(round(v/Q))
def ring(cs,closed=True):
    pts=[(q(x),q(y)) for x,y in cs]
    if closed and pts[0]==pts[-1]: pts=pts[:-1]
    o=[pts[0][0],pts[0][1]]
    for a,b in zip(pts,pts[1:]):
        if a!=b: o+=[b[0]-a[0],b[1]-a[1]]
    return o
def conv(cid):
    c=C[cid]; W,H=c['rx']*2,c['ry']*2; kx=111320*math.cos(math.radians(c['lat'])); ky=111320
    f=lambda x,y,z=None:((np.asarray(x)-c['lon'])*kx+c['rx'],(c['lat']-np.asarray(y))*ky+c['ry'])
    B=box(0,0,W,H); L=lambda k:pickle.load(open(f'{raw}/{cid}.{k}.pkl','rb'))
    geo=lambda r:transform(f,wkb.loads(r['geometry'])); rnd=random.Random(cid); names=[]; nix={}
    def ni(n):
        if not n: return -1
        if n not in nix: nix[n]=len(names); names.append(n)
        return nix[n]
    dens=c['typ']; bs=[]
    minA=12 if W<3500 else 25 if W<6500 else 40; tol=0.4 if W<3500 else 0.8
    for r in L('building'):
        g=geo(r)
        for p in polys(g):
            if p.area<minA or not B.contains(p.representative_point()): continue
            s=p.simplify(tol)
            if s.geom_type!='Polygon' or s.is_empty or not s.is_valid: s=p
            a=p.area; h=r['height'] or ((r['num_floors'] or 0)*3.2+(1.2 if r['num_floors'] else 0)); est=0
            if not h or h<2:
                est=1; e=rnd.random(); h=dens*(0.45+0.75*e) if a<900 else dens*(0.6+1.2*e**2)
                if r['subtype'] in('industrial','agricultural') or a>4000: h=min(h,9+5*e)
                if a<45: h=min(h,3.5)
            t=BC.get(r['subtype'],-1)
            if r['class'] in('hospital','clinic'): t=3
            elif r['class'] in('school','university','college','kindergarten'): t=4
            elif r['class'] in('church','cathedral','mosque','temple','chapel','synagogue','shrine'): t=5
            elif r['class'] in('fire_station','government','public'): t=6
            bs.append((s.exterior.coords[:],min(h,560),t,ni(name(r['names'])),a))
    # ruas: separa trechos de ponte, descarta túneis
    segs=[]
    for r in L('segment'):
        if r['subtype']!='road': continue
        k=ROAD.get(r['class'] or 'unknown')
        if k is None: continue
        g=geo(r)
        if g.geom_type!='LineString' or g.length<1: continue
        cuts={0.0,1.0}; fl=[]
        for x in r['road_flags'] or []:
            v=set(x['values'] or []); b=x.get('between') or [0,1]
            if v&{'is_bridge','is_tunnel','is_indoor'}: fl.append((b[0],b[1],v)); cuts|=set(b)
        for x in r['level_rules'] or []:
            b=x.get('between') or [0,1]
            if (x.get('value') or 0)<0: fl.append((b[0],b[1],{'is_tunnel'})); cuts|=set(b)
        cl=sorted(cuts)
        for a,b in zip(cl,cl[1:]):
            if b-a<1e-6: continue
            m=(a+b)/2; v=set().union(*[z for x,y,z in fl if x<=m<=y]) if fl else set()
            if v&{'is_tunnel','is_indoor'}: continue
            s=substring(g,a,b,normalized=True) if len(cl)>2 else g
            if s.geom_type=='LineString': segs.append((s,k,1 if 'is_bridge' in v else 0,name(r['names'])))
    use=Counter()
    for s,*_ in segs:
        for p in {(q(x),q(y)) for x,y in s.coords}: use[p]+=1
    rd=[]
    for s,k,b,n in segs:
        # mantém vértices compartilhados (cruzamentos) e simplifica o resto
        part=[[s.coords[0]]]
        for p in s.coords[1:]:
            part[-1].append(p)
            if use[(q(p[0]),q(p[1]))]>1: part.append([p])
        pts=[s.coords[0]]
        for t in part:
            if len(t)>1: pts+=list(LineString(t).simplify(0.6).coords)[1:]
        cur=[]
        for p in pts+[None]:
            if p and -20<=p[0]<=W+20 and -20<=p[1]<=H+20: cur.append(p)
            else:
                if len(cur)>1:
                    o=ring(cur,False)
                    if len(o)>=4: rd.append([k,b,ni(n) if n and k<9 else -1,o])
                cur=[]
    def area(kind,cls,mn,tl):
        o=[]
        for r in L(kind):
            t=cls(r)
            if t is None: continue
            g=geo(r)
            if g.geom_type not in('Polygon','MultiPolygon'): continue
            if not g.is_valid: g=make_valid(g)
            for p in polys(g.intersection(B)):
                if p.area<mn: continue
                p=p.simplify(tl)
                for z in polys(p if p.is_valid else make_valid(p)):
                    if z.area<mn: continue
                    o.append((z.area,[t,ring(z.exterior.coords)]+[ring(h.coords) for h in z.interiors if Polygon(h).area>30]))
        o.sort(key=lambda x:-x[0]); return [x[1] for x in o]
    wt=lambda r:None if r['subtype'] in('human_made','physical') and r['class'] in('swimming_pool','fountain','wastewater','reflecting_pool') else 0
    water=area('water',wt,60 if W<5000 else 150,0.8)
    LU={'park':1,'recreation':1,'golf':1,'horticulture':1,'protected':2,'cemetery':3,'agriculture':4,'industrial':5,'commercial':6,'retail':6,'residential':7,'education':8,'medical':8,'pedestrian':9,'military':10}
    def lu(r):
        k=r['class']
        if k in('industrial','works','brownfield','port','railway','quarry','landfill'): return 5
        if k in('commercial','retail'): return 6
        if k in('grass','village_green','garden','park','dog_park','playground','pitch'): return 1
        if k in('national_park','state_park','protected_landscape_seascape'): return None
        return LU.get(r['subtype'])
    LA={'forest':2,'shrub':2,'grass':1,'sand':11,'rock':12,'wetland':13,'glacier':14,'reef':None}
    ln=lambda r:11 if r['class'] in('beach','sand') else LA.get(r['subtype'])
    mn=150 if W<5000 else 500
    land=area('land_use',lu,mn,1.0)+area('land',ln,mn,1.0)
    trees=[]
    for r in L('land'):
        if r['subtype']=='tree':
            g=geo(r)
            if g.geom_type=='Point' and 0<g.x<W and 0<g.y<H: trees.append((q(g.x),q(g.y)))
    if len(trees)>9000: trees=rnd.sample(trees,9000)
    trees.sort(); tf=[v for t in trees for v in t]
    ds=[];rank={'macrohood':0,'neighborhood':1,'microhood':2,'borough':0,'locality':0}
    for r in sorted(L('division'),key=lambda r:rank.get(r['subtype'],3)):
        g=geo(r); n=name(r['names'])
        if n and g.geom_type=='Point' and 0<g.x<W and 0<g.y<H and r['subtype'] in rank and all(math.hypot(g.x-x,g.y-y)>W/18 for _,x,y in ds): ds.append((n,round(g.x),round(g.y)))
    # relevo (terrarium, AWS Open Data)
    z=13 if W<5000 else 12; n=2**z; N=64; tiles={}
    def elev(lon,lat):
        tx=(lon+180)/360*n; ty=(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n; k=(int(tx),int(ty))
        if k not in tiles:
            d=urllib.request.urlopen(f'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{k[0]}/{k[1]}.png',context=ssl.create_default_context(cafile='/root/.ccr/ca-bundle.crt'),timeout=30).read()
            tiles[k]=np.asarray(Image.open(io.BytesIO(d)).convert('RGB')).astype(float)
        a=tiles[k]; px=a[min(255,int((ty%1)*256)),min(255,int((tx%1)*256))]
        return px[0]*256+px[1]+px[2]/256-32768
    el=[max(-5,round(elev(c['lon']+(i/(N-1)*W-c['rx'])/kx,c['lat']-(j/(N-1)*H-c['ry'])/ky))) for j in range(N) for i in range(N)]
    bs.sort(key=lambda b:(int(b[0][0][1]//256),int(b[0][0][0]//256)))
    d=dict(v=1,id=cid,name=c['name'],country=c['country'],size=c['size'],env=c['env'],w=W,h=H,q=Q,lat=c['lat'],lon=c['lon'],pop=c['pop'],econ=c['econ'],
      src='© OpenStreetMap contributors, Overture Maps Foundation (ODbL); relevo: Terrain Tiles (AWS Open Data)',
      names=names,bh=[round(b[1]*10) for b in bs],bc=[b[2] for b in bs],bn=[b[3] for b in bs],bg=[ring(b[0]) for b in bs],r=rd,wa=water,la=land,tr=tf,ds=ds,el=el)
    json.dump(d,open(f'{out}/{cid}.json','w'),ensure_ascii=False,separators=(',',':'))
    print(cid,'predios',len(bs),'ruas',len(rd),'pontes',sum(r[1] for r in rd),'agua',len(water),'solo',len(land),'arv',len(trees),'bairros',len(ds),'relevo',min(el),max(el),os.path.getsize(f'{out}/{cid}.json')//1024,'KB',flush=True)
for i in sys.argv[3:]: conv(i)
