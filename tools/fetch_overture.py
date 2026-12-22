"""Baixa recortes do Overture Maps (dados OSM e parceiros) para as cidades do jogo.
uso: fetch_overture.py <tipo> <pasta_saida>   tipos: building segment water land_use land division"""
import sys,os,json,math,time,pickle
from concurrent.futures import ThreadPoolExecutor
import pyarrow as pa, pyarrow.fs as fs, pyarrow.parquet as pq, pyarrow.compute as pc
kind,out=sys.argv[1],sys.argv[2]; os.makedirs(out,exist_ok=True)
here=os.path.dirname(os.path.abspath(__file__)); cities=json.load(open(here+'/cities.json'))
R='overturemaps-us-west-2/release/2026-12-16.0/'
TH=dict(building='buildings',segment='transportation',water='base',land_use='base',land='base',division='divisions')
COL=dict(building=['geometry','names','height','num_floors','subtype','class'],segment=['geometry','names','subtype','class','road_flags','level_rules'],
 water=['geometry','subtype','class','names'],land_use=['geometry','subtype','class'],land=['geometry','subtype','class'],division=['geometry','subtype','names'])[kind]
s3=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ.get('HTTPS_PROXY'),tls_ca_file_path=os.environ.get('SSL_CERT_FILE','/root/.ccr/ca-bundle.crt'),connect_timeout=20,request_timeout=60)
files=[f.path for f in s3.get_file_info(fs.FileSelector(R+f'theme={TH[kind]}/type={kind}'))]
def bb(c):
    dy=(c['ry']+60)/111320; dx=(c['rx']+60)/(111320*math.cos(math.radians(c['lat'])))
    return c['lon']-dx,c['lat']-dy,c['lon']+dx,c['lat']+dy
B={c['id']:bb(c) for c in cities}
t0=time.time()
def meta(p):
    for k in range(4):
        try:
            md=pq.ParquetFile(s3.open_input_file(p)).metadata; break
        except Exception as e: err=e; time.sleep(1+k)
    else: raise err
    ix={md.schema.column(i).path:i for i in range(md.num_columns)}; r=[]
    for g in range(md.num_row_groups):
        rg=md.row_group(g); s=lambda n:rg.column(ix['bbox.'+n]).statistics
        r.append((p,g,s('xmin').min,s('ymin').min,s('xmax').max,s('ymax').max))
    return r
with ThreadPoolExecutor(24) as ex: idx=[x for l in ex.map(meta,files) for x in l]
print(kind,'grupos',len(idx),round(time.time()-t0),'s',flush=True)
jobs={}
for cid,b in B.items():
    for (p,g,x0,y0,x1,y1) in idx:
        if x0<=b[2] and x1>=b[0] and y0<=b[3] and y1>=b[1]: jobs.setdefault((p,g),[]).append(cid)
print(kind,'leituras',len(jobs),flush=True)
res={c:[] for c in B}
def read(j):
    (p,g),cs=j
    for k in range(4):
        try: t=pq.ParquetFile(s3.open_input_file(p),pre_buffer=True).read_row_group(g,columns=COL+['bbox']); break
        except Exception as e: err=e; time.sleep(1+k)
    else: raise err
    bx=t['bbox'].combine_chunks(); f=lambda n:bx.field(n); o=[]
    for c in cs:
        b=B[c]; m=pc.and_(pc.and_(pc.less_equal(f('xmin'),b[2]),pc.greater_equal(f('xmax'),b[0])),pc.and_(pc.less_equal(f('ymin'),b[3]),pc.greater_equal(f('ymax'),b[1])))
        s=t.filter(m)
        if len(s): o.append((c,s.drop(['bbox']).to_pylist()))
    return o
with ThreadPoolExecutor(8) as ex:
    for n,o in enumerate(ex.map(read,jobs.items())):
        for c,l in o: res[c]+=l
        if n%40==0: print(kind,n,round(time.time()-t0),'s',flush=True)
for c,l in res.items(): pickle.dump(l,open(f'{out}/{c}.{kind}.pkl','wb'))
print(kind,'FIM',{c:len(l) for c,l in res.items()},round(time.time()-t0),'s')
