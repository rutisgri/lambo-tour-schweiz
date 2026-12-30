import json, math, numpy as np, zlib, base64
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
import os
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'
S=30.; V=14.; LON0,LAT0=8.2,46.82
KX=math.cos(math.radians(LAT0))*111320/S; KZ=111200/S
W2=lambda lon,lat:((lon-LON0)*KX,-(lat-LAT0)*KZ)
C=10.; NX,NZ=1270,834; X0,Z0=-NX*C/2,-NZ*C/2
# --- DEM mosaic
T={}
xs=range(264,272); ys=range(178,185)
M=np.zeros((len(ys)*256,len(xs)*256))
for j,y in enumerate(ys):
  for i,x in enumerate(xs):
    a=np.asarray(Image.open(f'{R}dl/dem/{x}_{y}.png').convert('RGB')).astype(float)
    M[j*256:j*256+256,i*256:i*256+256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
gx=X0+np.arange(NX)*C; gz=Z0+np.arange(NZ)*C
lon=gx/KX+LON0; lat=-gz/KZ+LAT0
px=((lon+180)/360*512-264)*256
la=np.radians(lat); py=((1-np.arcsinh(np.tan(la))/math.pi)/2*512-178)*256
PY,PX=np.meshgrid(py,px,indexing='ij')
E=nd.map_coordinates(nd.gaussian_filter(M,.7),[PY,PX],order=1,mode='nearest')
H=(E-190)/V
print('H',H.min(),H.max(), 'px range',px[0],px[-1],py[0],py[-1])
# --- lakes
lakes=[]
for f in ('lakes','lakes_eu'):
  for ft in json.load(open(f'{R}dl/{f}.geojson'))['features']:
    g=ft['geometry']
    if not g: continue
    polys=[g['coordinates']] if g['type']=='Polygon' else g['coordinates']
    for p in polys:
      c=[W2(*q[:2]) for q in p[0]]
      cx=sum(q[0] for q in c)/len(c); cz=sum(q[1] for q in c)/len(c)
      if abs(cx)<NX*C/2 and abs(cz)<NZ*C/2 : lakes.append(c)
mask=np.zeros((NZ,NX),int); LK=[]
def rast(c):
  im=Image.new('L',(NX*2,NZ*2)); ImageDraw.Draw(im).polygon([((x-X0)/C*2,(z-Z0)/C*2) for x,z in c],fill=1)
  return np.asarray(im).reshape(NZ,2,NX,2).mean((1,3))>.5
for c in lakes:
  m=rast(c)
  if m.sum()<30 or (mask[m]>0).mean()>.3: continue
  lv=float(np.percentile(H[m],30)); LK.append([lv,c]); mask[m]=len(LK)
print('lakes',len(LK),[round(l[0],1) for l in LK])
out=nd.distance_transform_edt(mask==0)*C; ins=nd.distance_transform_edt(mask>0)*C
idx=nd.distance_transform_edt(mask==0,return_indices=True)[1]
near=mask[idx[0],idx[1]]; LV=np.array([0]+[l[0] for l in LK])[near]
Hs=nd.gaussian_filter(H,.8)
def lakefix(H):
  H=H.copy()
  t=np.clip(out/70,0,1); sh=LV+.9+out*.03
  H=np.where(out>0,np.maximum(H,sh*(1-t)+t*np.minimum(sh,H)),H)
  H=np.where((out>0)&(out<60)&(H>sh), sh+(H-sh)*np.clip(out/60,0,1)**.7,H)
  return np.where(mask>0,LV-np.minimum(9,1+ins*.16),H)
H=lakefix(Hs)
# --- cities  name,lon,lat,R,style
CT=[('Genf',6.15,46.2,330,'west'),('Lausanne',6.63,46.53,260,'west'),('Montreux',6.92,46.44,190,'west'),
('Martigny',7.07,46.1,150,'chalet'),('Visp',7.88,46.29,150,'chalet'),('Zermatt',7.75,46.03,190,'chalet'),
('Interlaken',7.855,46.688,210,'chalet'),('Bern',7.45,46.95,330,'bern'),('Basel',7.6,47.55,320,'nord'),
('Luzern',8.31,47.06,270,'nord'),('Zürich',8.53,47.385,360,'nord'),('St. Gallen',9.37,47.42,230,'nord'),
('Chur',9.53,46.85,210,'nord'),('Andermatt',8.6,46.635,170,'chalet'),('St. Moritz',9.84,46.5,200,'chalet'),
('Bellinzona',9.02,46.195,180,'sued'),('Lugano',8.94,46.02,230,'sued'),('Freiburg',7.15,46.8,200,'bern'),
('Schaffhausen',8.635,47.697,230,'nord')]
XX,ZZ=np.meshgrid(gx,gz)
slope=nd.gaussian_filter(np.hypot(*np.gradient(H,C)),2)
cities=[]
Hsm=nd.gaussian_filter(H,9)
for n,lo,l,r,st in CT:
  x,z=W2(lo,l); d=np.hypot(XX-x,ZZ-z)
  mn=75 if n=='Interlaken' else 150 if r>200 else 120
  sc=d*2.0+np.where(out<mn,(mn-np.minimum(out,mn))*30,0)+slope*300+np.clip(H-np.percentile(H[d<300],15),0,99)*8
  sc[d>420]=1e9
  j,i=np.unravel_index(sc.argmin(),sc.shape); cities.append(dict(n=n,x=float(gx[i]),z=float(gz[j]),r=r,s=st))
  print(n,'shift',round(float(d[j,i])),'lakeDist',round(float(out[j,i])),'h',round(float(H[j,i]),1))
for c in cities:
  d=np.hypot(XX-c['x'],ZZ-c['z']); w=np.clip((c['r']*1.45-d)/(c['r']*.75),0,1); w=w*w*(3-2*w)
  core=(d<c['r']*.5)&(mask==0); h0=float(np.median(H[core]))
  c['h']=h0
  tgt=h0+np.clip((Hsm-h0)*.22,-6,9)
  H=np.where(mask==0,H*(1-w)+tgt*w,H)
H=lakefix(H)
for c in cities:
  d=np.hypot(XX-c['x'],ZZ-c['z']); w=np.clip((95-d)/50,0,1); H=np.where(mask==0,H*(1-w)+c['h']*w,H)
# --- routing on 20 m grid
q=2; h=H[::q,::q]; n2,n1=h.shape; cc=C*q
od=out[::q,::q]; xx=XX[::q,::q]; zz=ZZ[::q,::q]
mv=[(1,0),(0,1),(1,1),(1,-1),(2,1),(1,2),(2,-1),(1,-2),(3,1),(1,3),(3,-1),(1,-3)]
ID=np.arange(n1*n2).reshape(n2,n1)
Hroute=nd.gaussian_filter(h,1.2)
def path(a,b,pen,via):
  I=[];J=[];Wt=[]
  for dx,dz in mv:
    x0,x1=max(0,-dx),n1-max(0,dx); z0,z1=max(0,-dz),n2-max(0,dz)
    A=(slice(z0,z1),slice(x0,x1)); B=(slice(z0+dz,z1+dz),slice(x0+dx,x1+dx))
    L=cc*math.hypot(dx,dz); g=np.abs(Hroute[A]-Hroute[B])/L
    w=L*(1+(g/.075)**2.2)*(pen[A]+pen[B])/2
    I.append(ID[A].ravel());J.append(ID[B].ravel());Wt.append(w.ravel())
  G=coo_matrix((np.concatenate(Wt),(np.concatenate(I),np.concatenate(J))),shape=(n1*n2,)*2).tocsr()
  pts=[a]+via+[b]; res=[]
  nid=lambda p:int(round((p[1]-Z0)/cc))*n1+int(round((p[0]-X0)/cc))
  for p,r in zip(pts,pts[1:]):
    s,t=nid(p),nid(r); D,P=dijkstra(G,directed=False,indices=s,return_predecessors=True)
    seq=[t]
    while seq[-1]!=s: seq.append(P[seq[-1]])
    seq=seq[::-1]; res+=seq if not res else seq[1:]
  return np.array([(X0+(k%n1)*cc,Z0+(k//n1)*cc) for k in res])
EG=[('Genf','Lausanne',[]),('Lausanne','Montreux',[]),('Montreux','Martigny',[]),('Martigny','Visp',[(7.36,46.22)]),('Visp','Zermatt',[]),
('Visp','Andermatt',[(8.35,46.54)]),('Andermatt','Bellinzona',[(8.8,46.48)]),('Bellinzona','Lugano',[]),
('Lausanne','Freiburg',[]),('Freiburg','Bern',[]),('Bern','Interlaken',[(7.6,46.78)]),('Interlaken','Luzern',[(8.15,46.80)]),
('Bern','Basel',[(7.7,47.3)]),('Bern','Zürich',[(8.05,47.28)]),('Basel','Zürich',[(8.1,47.52)]),('Luzern','Zürich',[(8.45,47.22)]),
('Zürich','St. Gallen',[(8.95,47.47)]),('St. Gallen','Chur',[(9.55,47.25),(9.48,47.02)]),('Andermatt','Chur',[(9.0,46.72)]),
('Chur','St. Moritz',[(9.6,46.67)]),('St. Moritz','Bellinzona',[(9.4,46.32)]),('Luzern','Andermatt',[(8.63,46.87)]),
('Zürich','Schaffhausen',[(8.6,47.56)]),('Schaffhausen','St. Gallen',[(8.9,47.58)]),('Basel','Schaffhausen',[(8.27,47.6)])]
cm={c['n']:c for c in cities}; used=np.full((n2,n1),1e9); roads=[]
def snap(v):
  x,z=W2(*v); d=np.hypot(xx-x,zz-z); sl=np.hypot(*np.gradient(Hroute,cc))
  sc=d*.02+Hroute*.12+sl*12+(od<60)*99+(used<130)*99; sc[d>230]=1e9
  j,i=np.unravel_index(sc.argmin(),sc.shape); return float(xx[j,i]),float(zz[j,i])
def unloop(P):
  i=0; o=[]
  while i<len(P):
    o.append(P[i]); d=np.hypot(*(P-P[i]).T); st=np.r_[0,np.cumsum(np.hypot(*np.diff(P[i:],axis=0).T))]
    js=[j for j in range(i+5,len(P)) if d[j]<45 and st[j-i]>110 and st[j-i]<900]
    i=max(js) if js else i+1
  return np.array(o)
def smooth(P,sig):
  # resample 5 m
  s=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]; k=max(8,int(s[-1]/5)); t=np.linspace(0,s[-1],k)
  Q=np.c_[np.interp(t,s,P[:,0]),np.interp(t,s,P[:,1])]
  # pinned gaussian: subtract linear trend by reflection about ends
  ext=int(4*sig/5)+1; ext=min(ext,k-1)
  a=2*Q[0]-Q[1:ext+1][::-1]; b=2*Q[-1]-Q[-ext-1:-1][::-1]
  F=nd.gaussian_filter1d(np.r_[a,Q,b],sig/5,axis=0)[ext:-ext]
  F[0]=Q[0];F[-1]=Q[-1]; return F
samp=lambda P,F=None:nd.map_coordinates(H if F is None else F,[(P[:,1]-Z0)/C,(P[:,0]-X0)/C],order=1,mode='nearest')
for a,b,via in EG:
  A,B=cm[a],cm[b]
  pen=np.where(od<30,60,1.)+np.where(od<55,1.2,0)
  hubd=np.minimum(np.hypot(xx-A['x'],zz-A['z']),np.hypot(xx-B['x'],zz-B['z']))
  pr=np.clip((110-used)/110,0,1)**.7*14; pen=pen+pr*np.clip((hubd-50)/60,0,1)
  for c in cities:
    if c['n'] not in(a,b): pen+=8*(np.hypot(xx-c['x'],zz-c['z'])<c['r']*.9)
  P=path((A['x'],A['z']),(B['x'],B['z']),pen,[snap(v) for v in via])
  P=unloop(P); P=smooth(smooth(P,24),12)
  im=np.ones((n2,n1),bool); im[np.clip(((P[:,1]-Z0)/cc).round().astype(int),0,n2-1),np.clip(((P[:,0]-X0)/cc).round().astype(int),0,n1-1)]=False
  used=np.minimum(used,nd.distance_transform_edt(im)*cc)
  # cut ends at roundabout ring
  da=np.hypot(P[:,0]-A['x'],P[:,1]-A['z']); db=np.hypot(P[:,0]-B['x'],P[:,1]-B['z'])
  i0=np.where(da<19)[0].max(); i1=np.where(db<19)[0].min(); P=P[i0:i1+1]
  y=samp(P); y0=y.copy()
  s=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]
  y=nd.gaussian_filter1d(y,9,mode='nearest')
  lvl=samp(P,LV); o=samp(P,out); y=np.maximum(y,np.where(o<80,lvl+1.8,-9))
  for c,d in((A,s),(B,s[-1]-s)):
    w=np.clip((110-d)/90,0,1); w=w*w*(3-2*w); y=y*(1-w)+(c['h']+.35)*w
  lim=.12; e0,e1=y[0],y[-1]
  D=np.abs(s[:,None]-s[None]); y=(np.min(y[None]+lim*D,1)+np.max(y[None]-lim*D,1))/2
  y=nd.gaussian_filter1d(y,5,mode='nearest')
  y+=(e0-y[0])*np.clip(1-(s-15)/400,0,1)+(e1-y[-1])*np.clip(1-(s[-1]-s-15)/400,0,1)
  y=np.maximum(y,np.where(o<60,lvl+1.6,-9))
  a0,a1=y[0],y[-1]; y=nd.gaussian_filter1d(y,4,mode='nearest'); y[0]=a0; y[-1]=a1
  g=np.abs(np.diff(y)/np.diff(s))
  print(f'{a}-{b} {s[-1]:.0f} m grade max {g.max():.2f} p95 {np.percentile(g,95):.2f} fill {np.max(y-y0):.0f} cut {np.max(y0-y):.0f} minLake {o.min():.0f}')
  roads.append(dict(a=a,b=b,k=0,w=9.0,P=np.c_[P[:,0],y,P[:,1]]))
# --- roundabouts + ring streets
for c in cities:
  th=np.linspace(0,2*math.pi,33); roads.append(dict(a=c['n'],b=c['n'],k=2,w=9.0,P=np.c_[c['x']+19*np.cos(th),np.full(33,c['h']+.35),c['z']+19*np.sin(th)]))
  rad=[r for r in roads if r['k']==0 and c['n'] in(r['a'],r['b'])]
  for rr in ([95,190] if c['r']<300 else [90,180,275]):
    if rr>c['r']: continue
    hit=[]
    for r in rad:
      P=r['P'] if r['a']==c['n'] else r['P'][::-1]
      d=np.hypot(P[:,0]-c['x'],P[:,2]-c['z']); i=int(np.argmax(d>rr)); hit.append((math.atan2(P[i,2]-c['z'],P[i,0]-c['x']),P[i]))
    hit.sort(key=lambda t:t[0]); m=len(hit)
    for i in range(m):
      t0,p0=hit[i]; t1,p1=hit[(i+1)%m]; dt=(t1-t0)%(2*math.pi)
      if m==1: dt=2*math.pi
      if dt<.35: continue
      k=max(8,int(dt*rr/5)); t=np.linspace(0,1,k); r0=np.hypot(p0[0]-c['x'],p0[2]-c['z']); r1=np.hypot(p1[0]-c['x'],p1[2]-c['z'])
      wob=1+.10*np.sin(t*math.pi)*math.sin(i*2.3+rr)+.05*np.sin(t*math.pi*3)
      rd=(r0+(r1-r0)*t)*wob; A=t0+dt*t
      P=np.c_[c['x']+rd*np.cos(A),c['z']+rd*np.sin(A)]
      ok=samp(P,out)>16
      # keep longest runs touching an end
      runs=[]; 
      if ok.all(): runs=[(0,k)]
      else:
        f=int(np.argmin(ok)); l=k-int(np.argmin(ok[::-1])); runs=[(0,f-1),(l+1,k)]
      for u,v in runs:
        if v-u<9: continue
        Q=P[u:v]; y=nd.gaussian_filter1d(samp(Q),4,mode='nearest')+.3; tt=np.arange(v-u)*5.
        if u==0: w=np.clip(1-tt/45,0,1); w=w*w*(3-2*w); y=y*(1-w)+p0[1]*w
        if v==k: w=np.clip(1-tt[::-1]/45,0,1); w=w*w*(3-2*w); y=y*(1-w)+p1[1]*w
        roads.append(dict(a=c['n'],b=c['n'],k=1,w=7.5,P=np.c_[Q[:,0],y,Q[:,1]]))
print('roads',len(roads),'km',sum(np.hypot(*np.diff(r['P'][:,[0,2]],axis=0).T).sum() for r in roads)/1000)
# --- border for the map
b=[]
for ft in json.load(open(f'{R}dl/countries.geojson'))['features']:
  if ft['properties'].get('ADM0_A3')=='CHE':
    g=ft['geometry']; P=g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
    b=[[round(v) for v in W2(*q[:2])] for q in max(P,key=lambda p:len(p[0]))[0]]
hq=np.clip(np.round((H+20)*128),0,65535).astype(np.uint16)
d=hq.astype(np.int32); d[:,1:]-=hq[:,:-1].astype(np.int32); d=(d&0xffff).astype(np.uint16)
raw=np.concatenate([(d&255).astype(np.uint8).ravel(),(d>>8).astype(np.uint8).ravel()]).tobytes()
z=zlib.compress(raw,9); print('height kB',len(z)//1000, 'H max',H.max())
os.makedirs(R+'src/data',exist_ok=True)
rj=[dict(a=r['a'],b=r['b'],k=r['k'],w=r['w'],p=[round(float(v),2) for v in r['P'].ravel()]) for r in roads]
J=dict(nx=NX,nz=NZ,c=C,x0=X0,z0=Z0,cities=[{**c,'h':round(c['h'],2)} for c in cities],lakes=[[round(l,2),[[round(x,1),round(z,1)] for x,z in p]] for l,p in LK],border=b,roads=rj,
 peaks={k:W2(*v) for k,v in dict(Matterhorn=(7.6585,45.9764),Jungfrau=(7.9625,46.5368),Eiger=(8.0053,46.5776),Säntis=(9.3433,47.2494),Pilatus=(8.2528,46.979),Titlis=(8.4378,46.772),DentsDuMidi=(6.923,46.161)).items()})
open(R+'src/data/world.js','w').write('// Generiert von tools/prep.py: Höhen AWS Terrain Tiles, Seen/Grenze Natural Earth\nexport const WORLD='+json.dumps(J,separators=(',',':'),ensure_ascii=False)+';\nexport const HEIGHT_B64="'+base64.b64encode(z).decode()+'";\n')
# preview
sh=np.clip(.6+(np.gradient(H,C)[1]*-.6+np.gradient(H,C)[0]*-.6),0,1)
col=np.stack([np.interp(H,[0,60,170,230],v) for v in([80,110,130,255],[140,150,125,255],[70,90,115,255])],-1)*sh[...,None]*1.2
col[mask>0]=[40,90,160]; im=Image.fromarray(np.clip(col,0,255).astype(np.uint8)); dr=ImageDraw.Draw(im)
for r in roads: dr.line([((p[0]-X0)/C,(p[2]-Z0)/C) for p in r['P']],fill=(255,40,40) if r['k']==0 else (255,200,0),width=2)
for c in cities: dr.text(((c['x']-X0)/C+8,(c['z']-Z0)/C-6),c['n'],fill=(255,255,255))
im.save('/tmp/map.png')
