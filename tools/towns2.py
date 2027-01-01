# Ortsplanung, letzter Schritt: geo/t_<Ort>.pkl -> src/data/towns.js (Strassen, Häuser, Gewässer) und rails.js (Brücken, Übergänge)
# Aufruf: cd geo ; python towns2.py <Spielordner>
import json,re,sys,pickle,zlib,base64,math,numpy as np
from shapely.geometry import LineString,Point
from shapely.ops import unary_union
from scipy import ndimage as nd
import shapely, towns as T
root=sys.argv[1]; G=T.G; R2=lambda v:round(float(v),2)
b64=lambda a:base64.b64encode(zlib.compress(a.tobytes(),9)).decode()
t0={c['n']:pickle.load(open(f"t_{c['n'].replace(' ','')}.pkl",'rb')) for c in G['cities']}
out=[]; lines=[]
def put(a,b,k,w,X,Y,Z,wk=None):
  r=dict(a=a,b=b,k=k,w=w,p=[R2(v) for q in zip(X,Y,Z) for v in q]); 
  if wk: r['wk']=wk
  out.append(r); lines.append(LineString(list(zip(X,Z))))
for r in [r for r in G['roads'] if r['k']==0]:
  X,Y,Z=(np.array(r[q]) for q in 'XYZ'); cut={}
  for s,n in((True,r['a']),(False,r['b'])):
    q=next(q for q in t0[n]['main'] if q['id']==r['id'] and q['start']==s); cut[s]=q
  ia=int(np.argmin(np.hypot(X-cut[True]['cut'][0],Z-cut[True]['cut'][1]))); ib=int(np.argmin(np.hypot(X-cut[False]['cut'][0],Z-cut[False]['cut'][1]))); assert ia<ib
  A,B=cut[True],cut[False]; na,nb=A['ni'],B['ni']; ya=A['y'][na:na+ib-ia+1]; yb=B['y'][nb:nb+ib-ia+1][::-1]; M=Y[ia:ib+1]; y=ya+yb-M
  put(r['a'],r['b'],0,9,np.r_[A['XZ'][:na,0],X[ia:ib+1],B['XZ'][:nb,0][::-1]],np.r_[A['y'][:na],y,B['y'][:nb][::-1]],np.r_[A['XZ'][:na,1],Z[ia:ib+1],B['XZ'][:nb,1][::-1]])
assert len(out)==25
for r in [r for r in G['roads'] if r['k']==2]: put(r['a'],r['b'],2,r['w'],r['X'],r['Y'],r['Z'])
first={}
for c in G['cities']:
  for q in t0[c['n']]['net']: put(c['n'],c['n'],1,q['w'],q['XZ'][:,0],q['y'],q['XZ'][:,1],q['wk'])
nr=len(out); print('Strassen',nr)
# --- Orte
TW=[]; wat=[]
for ci,c in enumerate(G['cities']):
  t=t0[c['n']]; N=G['nat'][ci]; m=2*N['n']+1; H=nd.gaussian_filter(np.array(N['o']).reshape(m,m),3.2); hs=lambda x,z:nd.map_coordinates(H,[(np.asarray(z)-c['z'])/8+N['n'],(np.asarray(x)-c['x'])/8+N['n']],order=1,mode='nearest')
  nn,res=t['nn'],t['res']; dn=t['dens']; ix=lambda v,o:int(np.clip(round((v-o)/res)+nn//2,0,nn-1)); rg=np.random.default_rng(ci+5); by=bytearray()
  for b in t['B']:
    p=b['p']; co=np.array(shapely.geometry.polygon.orient(p,1).exterior.coords)[:-1]; q=p.centroid; d=dn[ix(q.y,c['z']),ix(q.x,c['x'])]; f=b['f']
    if not f:
      al=c['s']=='chalet'; f=(1.6 if al else 2.0)+min(1,d/.5)*(1.9 if al else 2.9)+rg.normal(0,.55); big=c['n'] in('Zürich','Basel','Genf','Bern','Lausanne'); f+=.4*big
      if p.area<55: f=min(f,3)
      if p.area<34: f=min(f,2)
      if b['cl'] in('industrial','warehouse','retail','hangar'): f=min(f,2)
      f=int(round(min(6,max(1,f))))
    f=int(min(f,16)); rs={'flat':1,'gabled':2,'hipped':3,'half_hipped':3,'mansard':4}.get(b['rs'],0); by+=np.array([len(co),f,(1 if b['c'] else 0)|rs<<1|(8 if b['cl'] in('industrial','warehouse','hangar','parking') else 0)<<1,int(round(b['a']/math.pi*128))&255],np.uint8).tobytes(); by+=np.round((co-[c['x'],c['z']])*10).astype('<i2').tobytes()
  e=dict(n=c['n'],b=b64(np.frombuffer(bytes(by),np.uint8)),nb=len(t['B']),m=[[i,x,z,a] for i,x,z,a,_ in t['marks']]); D=dn[::3,::3]; e['nn']=nn; e['dn']=D.shape[0]; e['d']=b64(np.clip(np.round(D*255),0,255).astype(np.uint8))
  polys=[]; 
  if t['water']:
    L0=[(lv,T.Polygon(p).buffer(0)) for lv,p in G['lakes']]; W=[]
    for lv,p in t['water']:
      cc=np.array(p.exterior.coords); h=hs(cc[:,0],cc[:,1])
      if c['n'] in('Visp','Interlaken') and lv is None: continue # Bach am Steilhang
      if c['n']=='Luzern': lv=17.16
      if lv is None and (np.percentile(h,92)-np.percentile(h,8)<4.5 or c['n'] in('St. Moritz','Bern')): lv=R2(np.percentile(h,6)-(4.2 if c['n']=='St. Moritz' else 5.2 if c['n']=='Bern' else 3.6))
      print(c['n'],'Wasser',round(p.area),'Pegel',lv,'Gelände',h.min().round(1),h.max().round(1)); W.append((lv,p)); polys.append([lv,[[[round(x,1),round(z,1)] for x,z in list(r.coords)[:-1]] for r in [p.exterior]+list(p.interiors)]])
    if not W: e['w']=[]; TW.append(e); continue
    U=unary_union([p for _,p in W]); S=unary_union([U]+[l.intersection(U.buffer(34)) for _,l in L0 if l.distance(U)<30]); wat.append(U)
    gx=c['x']+(np.arange(nn)-nn//2)*res; gz=c['z']+(np.arange(nn)-nn//2)*res; XX,ZZ=np.meshgrid(gx,gz); ins=shapely.contains_xy(S,XX,ZZ); di=shapely.distance(S.boundary,shapely.points(XX.ravel(),ZZ.ravel())).reshape(XX.shape); sd=np.where(ins,di,-di); e['sn']=nn; e['s']=b64(np.clip(np.round(np.sign(sd)*np.sqrt(np.abs(sd))*16),-127,127).astype(np.int8))
    near=unary_union([l for _,l in L0 if l.distance(U)<30]+[Point(0,0).buffer(.1)]); ql=U.boundary.difference(near.buffer(.6)); ql=shapely.line_merge(ql) if ql.geom_type!='LineString' else ql; e['q']=[[[round(x,1),round(z,1)] for x,z in l.coords] for l in T.lines(ql) if l.length>4]
    if any(l is None for l,_ in W): k=int(c['r']*1.45/24)+1; g=(np.arange(-k,k+1))*24; X2,Z2=np.meshgrid(g+c['x'],g+c['z']); e['r']=[2*k+1]+[round(float(v)-4.2,1) for v in hs(X2.ravel(),Z2.ravel())]
  e['w']=polys; TW.append(e)
js=f"// Generiert von tools/towns.py und towns2.py: echte Ortspläne, verkleinert. Kartendaten © OpenStreetMap-Mitwirkende (ODbL), über Overture Maps\nexport const ROADS={json.dumps(out,ensure_ascii=False,separators=(',',':'))};\nexport const TOWNS={json.dumps(TW,ensure_ascii=False,separators=(',',':'))};\n"
open(root+'/src/data/towns.js','w').write(js); print('towns.js',len(js)//1024,'kB')
# --- Bahn: Brücken über Wasser, Übergänge neu
s=open(root+'/src/data/rails.js').read(); i=s.index('LINES=')+6; L=json.loads(re.sub(r'([{,])(\w+):',r'\1"\2":',s[i:].rstrip().rstrip(';')).replace("'",'"')); U=unary_union(wat); shapely.prepare(U); ro={}
old=sum(len(l['X']) for l in L)
# spätere Strassen (Flughafen, Stege, Ski) behalten ihre Übergänge
base0=sum(1 for r in G['roads'] if r['a'] not in('Flughafen','Bootssteg','Skigebiet')); tail=[r for r in G['roads'] if r['id']>=base0]; allr=lines+[LineString(list(zip(r['X'],r['Z']))) for r in tail]; print('alt',base0,'Zusatz',len(tail))
tree=shapely.STRtree(allr); tot=0
for li,l in enumerate(L):
  P=np.array(l['p'],float).reshape(-1,4); F=P[:,3]
  for k in range(len(P)):
    if F[k]==0 and U.distance(Point(P[k,0],P[k,2]))<4: F[k]=1; print('Brücke',l['a'],l['b'],k) if k%4==0 else 0
  l['p']=[int(v) if j%4==3 else float(v) for j,v in enumerate(P.ravel())]; S=np.r_[0,np.cumsum(np.hypot(np.diff(P[:,0]),np.diff(P[:,2])))]; ln=LineString(P[:,[0,2]]); X=[]
  for rid in tree.query(ln,predicate='intersects'):
    q=ln.intersection(allr[rid])
    for p in getattr(q,'geoms',[q]):
      p=p.centroid; s1=ln.project(p); k=int(np.clip(np.searchsorted(S,s1)-1,0,len(S)-2))
      if F[k] or F[k+1]: continue
      y=P[k,1]+(P[k+1,1]-P[k,1])*(s1-S[k])/(S[k+1]-S[k]); X.append([int(rid),round(allr[rid].project(p),1),round(s1,1),R2(y-.02)])
  X.sort(key=lambda v:v[2]); l['X']=X; tot+=len(X)
print('Übergänge alt',old,'neu',tot)
q=lambda v:json.dumps(v,ensure_ascii=False,separators=(',',':'))
open(root+'/src/data/rails.js','w').write(s[:i]+re.sub(r'"(\w+)":',r'\1:',q(L))+(';\n' if s.rstrip().endswith(';') else '\n'))
