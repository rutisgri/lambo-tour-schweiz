import sys,io,re,json,concurrent.futures as cf,urllib.request,urllib.parse,threading,pickle,os
import pyarrow.parquet as pq, shapely
B='https://overturemaps-us-west-2.s3.amazonaws.com/'; REL='release/2026-12-16.0/'
class H(io.RawIOBase):
  def __init__(s,k,n): s.k=k;s.n=n;s.p=0;s.c={}
  def seekable(s):return True
  def readable(s):return True
  def tell(s):return s.p
  def seek(s,o,w=0): s.p=o if w==0 else s.p+o if w==1 else s.n+o; return s.p
  def read(s,n=-1):
    if n<0:n=s.n-s.p
    if n==0:return b''
    for t in range(4):
      try:
        d=urllib.request.urlopen(urllib.request.Request(B+s.k,headers={'Range':f'bytes={s.p}-{s.p+n-1}'}),timeout=60).read(); break
      except Exception as e:
        if t==3: raise
    s.p+=len(d); return d
  def readinto(s,b): d=s.read(len(b)); b[:len(d)]=d; return len(d)
def ls(pre):
  r=[];tok=''
  while 1:
    x=urllib.request.urlopen(B+f'?list-type=2&prefix={urllib.parse.quote(pre)}'+(f'&continuation-token={urllib.parse.quote(tok)}' if tok else '')).read().decode()
    r+=[(a,int(b)) for a,b in re.findall(r'<Key>([^<]+)</Key>.*?<Size>(\d+)</Size>',x)]
    m=re.search(r'<NextContinuationToken>([^<]+)',x)
    if not m:return r
    tok=m[1]
def foot(t):
  c=f'ov/{t.replace("/","_")}.pk'
  if os.path.exists(c): return pickle.load(open(c,'rb'))
  th,ty=t.split('/'); F=ls(f'{REL}theme={th}/type={ty}/'); print(t,len(F),'files',flush=True)
  def f(kn):
    k,n=kn; md=pq.read_metadata(H(k,n)); o=[]
    ix={md.row_group(0).column(i).path_in_schema:i for i in range(md.num_columns)}
    for g in range(md.num_row_groups):
      R=md.row_group(g); s=lambda c:R.column(ix[c]).statistics
      o.append((k,n,g,s('bbox.xmin').min,s('bbox.xmax').max,s('bbox.ymin').min,s('bbox.ymax').max))
    return o
  with cf.ThreadPoolExecutor(24) as e: r=[q for l in e.map(f,F) for q in l]
  pickle.dump(r,open(c,'wb')); return r
def query(t,boxes,cols,flt=None):
  G=foot(t); need={}
  for nm,(x0,y0,x1,y1) in boxes.items():
    for k,n,g,a,b,c,d in G:
      if a<=x1 and b>=x0 and c<=y1 and d>=y0: need.setdefault((k,n,g),[]).append(nm)
  print(t,'row groups',len(need),flush=True); out={n:[] for n in boxes}
  def f(it):
    (k,n,g),nms=it; tb=pq.ParquetFile(H(k,n),pre_buffer=True).read_row_group(g,columns=cols+['bbox','geometry']).to_pylist(); r=[]
    for nm in nms:
      x0,y0,x1,y1=boxes[nm]
      for q in tb:
        q_=q['bbox']
        if q_['xmin']<=x1 and q_['xmax']>=x0 and q_['ymin']<=y1 and q_['ymax']>=y0 and (not flt or flt(q)): r.append((nm,q))
    return r
  with cf.ThreadPoolExecutor(12) as e:
    for r in e.map(f,need.items()):
      for nm,q in r: out[nm].append(q)
  return out
