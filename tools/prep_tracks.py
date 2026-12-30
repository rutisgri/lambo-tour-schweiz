# Rennstrecken aufbereiten: Verlauf, Höhen, Wald, Felder, Wasser, Gebäude, Ideallinie -> src/data/track_*.js
import json,math,pickle,base64,zlib,sys,os
import numpy as np, shapely, shapely.wkb as WKB
from PIL import Image,ImageDraw
from scipy import ndimage as nd
from scipy.interpolate import CubicSpline
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix,vstack,identity
from scipy.optimize import lsq_linear
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'; D=R+'dl/tracks/'
LN=json.load(open(D+'lines.json')); OV=pickle.load(open(D+'ov.pkl','rb'))
#    id: Name, Land, Breite/2, Randzone, Auslauf aussen, Wald überall
T=dict(nuerburgring=('Nürburgring GP','Deutschland',6.5,'gravel'),nordschleife=('Nürburgring Nordschleife','Deutschland',4.7,'grass'),spa=('Spa-Francorchamps','Belgien',6.2,'gravel'),
monza=('Monza','Italien',5.7,'gravel'),silverstone=('Silverstone','England',7,'asphalt'),hockenheim=('Hockenheimring','Deutschland',6.5,'asphalt'),redbullring=('Red Bull Ring','Österreich',6.2,'gravel'),
imola=('Imola','Italien',6,'gravel'),barcelona=('Barcelona-Catalunya','Spanien',6.3,'gravel'),zandvoort=('Zandvoort','Niederlande',5.8,'gravel'),interlagos=('Interlagos','Brasilien',6.5,'asphalt'),cota=('Austin (COTA)','USA',7,'asphalt'))
C=16.; ST=4.; MARG=2300.
sm=lambda a,b,v:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1))
index=[]
def dem(lon,lat):
  n=2**13; px=(lon+180)/360*n*256; la=np.radians(lat); py=(1-np.arcsinh(np.tan(la))/math.pi)/2*n*256
  x0,x1=int(px.min())//256,int(px.max())//256; y0,y1=int(py.min())//256,int(py.max())//256
  M=np.zeros(((y1-y0+1)*256,(x1-x0+1)*256))
  for y in range(y0,y1+1):
    for x in range(x0,x1+1):
      a=np.asarray(Image.open(f'{D}dem/{x}_{y}.png').convert('RGB')).astype(float); M[(y-y0)*256:(y-y0+1)*256,(x-x0)*256:(x-x0+1)*256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
  M=nd.gaussian_filter(nd.median_filter(M,5),1.3)
  return nd.map_coordinates(M,[py-y0*256,px-x0*256],order=1,mode='nearest')
for id,(name,land,hw,run) in T.items():
  if len(sys.argv)>1 and id not in sys.argv[1:]: continue
  L=np.array(LN[id]); lat0=(L[:,1].min()+L[:,1].max())/2; lon0=(L[:,0].min()+L[:,0].max())/2; KX=math.cos(math.radians(lat0))*111320; KZ=111200
  W=lambda lon,lat:np.stack([(np.asarray(lon)-lon0)*KX,-(np.asarray(lat)-lat0)*KZ],-1)
  P=W(L[:,0],L[:,1]); keep=np.r_[True,np.hypot(*np.diff(P,axis=0).T)>1.5]; P=P[keep]
  Q=np.r_[P,P[:1]]; t=np.r_[0,np.cumsum(np.sqrt(np.hypot(*np.diff(Q,axis=0).T)))]; cs=CubicSpline(t,Q,bc_type='periodic')
  def res(F,st):
    F=np.r_[F,F[:1]]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(F,axis=0).T))]; n=int(round(s[-1]/st)); u=np.arange(n)*s[-1]/n; return np.c_[np.interp(u,s,F[:,0]),np.interp(u,s,F[:,1])],s[-1]
  F,_=res(cs(np.linspace(0,t[-1],len(P)*60)[:-1]),2.); F=nd.gaussian_filter1d(F,(3.0 if id!='nordschleife' else 3.5),axis=0,mode='wrap')
  F,LEN=res(F,ST); n=len(F); ds=LEN/n
  dT=(np.roll(F,-1,0)-np.roll(F,1,0)); dT/=np.hypot(*dT.T)[:,None]; N=np.c_[-dT[:,1],dT[:,0]] # rechts
  yaw=np.unwrap(np.arctan2(dT[:,0],dT[:,1])); k=-(np.roll(yaw,-1)-np.roll(yaw,1)); k=((k+math.pi)%(2*math.pi)-math.pi)/(2*ds) # >0 Rechtskurve
  # Welt
  x0=math.floor((F[:,0].min()-MARG)/C)*C; z0=math.floor((F[:,1].min()-MARG)/C)*C; nx=int((F[:,0].max()+MARG-x0)/C)+1; nz=int((F[:,1].max()+MARG-z0)/C)+1
  gx=x0+np.arange(nx)*C; gz=z0+np.arange(nz)*C; XX,ZZ=np.meshgrid(gx,gz)
  H=dem(XX/KX+lon0,-ZZ/KZ+lat0)
  samp=lambda A,p:nd.map_coordinates(A,[(p[:,1]-z0)/C,(p[:,0]-x0)/C],order=1,mode='nearest')
  # Wasser
  G=lambda q:shapely.transform(WKB.loads(q['geometry']),lambda a:W(a[:,0],a[:,1]))
  bb=shapely.box(x0,z0,gx[-1],gz[-1]); tr=cKDTree(F); lakes=[]
  for q in OV[id]['base/water']:
    g=G(q)
    if g.geom_type not in('Polygon','MultiPolygon'): continue
    g=shapely.make_valid(g).intersection(bb).simplify(3)
    for p in getattr(g,'geoms',[g]):
      if p.geom_type!='Polygon' or p.is_empty or p.area<1800 or p.buffer(0).distance(shapely.LineString(F))<hw+4: continue
      c=np.array(p.exterior.coords); lv=float(np.percentile(samp(H,c),12)); lakes.append((lv,p))
  lakes=sorted(lakes,key=lambda a:-a[1].area)[:40]
  rast=lambda polys,s=2:(lambda im:(lambda dr:[dr.polygon([((x-x0)/C*s,(z-z0)/C*s) for x,z in p.exterior.coords],fill=1) or [dr.polygon([((x-x0)/C*s,(z-z0)/C*s) for x,z in h.coords],fill=0) for h in p.interiors] for p in polys] and im or im)(ImageDraw.Draw(im)))(Image.new('L',(nx*s,nz*s)))
  arr=lambda im:np.asarray(im).astype(float).reshape(nz,2,nx,2).mean((1,3))
  # Höhenprofil
  y=nd.gaussian_filter1d(samp(H,F),55/ds,mode='wrap'); lim=.17
  for _ in range(60):
    g=np.diff(np.r_[y,y[0]])/ds
    if np.abs(g).max()<lim: break
    y=nd.gaussian_filter1d(y,14/ds,mode='wrap')
  base=float(np.percentile(H,1))
  d,ix=tr.query(np.c_[XX.ravel(),ZZ.ravel()]); d=d.reshape(XX.shape); yi=y[ix].reshape(XX.shape); yi=nd.gaussian_filter(yi,.8)
  a,b=(48,150) if id!='nordschleife' else (22,75); w=1-sm(a,b,d); H=H*(1-w)+(yi-.4)*w
  for lv,p in lakes:
    m=arr(rast([p]))>.3; H=np.where(m,np.minimum(H,lv-2.5),H); o=nd.distance_transform_edt(~m)*C; H=np.where(~m&(o<40),np.maximum(H,lv+.5),H)
  base=min(base,H[d<150].min()); H=np.clip(H-base+6,-15,480); y=y-base+6
  # Ideallinie
  lm=hw-1.25; I=np.arange(n); r=[];c=[];v=[]
  A=[]; rhs=[]
  for ax in (0,1):
    A.append(coo_matrix((np.r_[N[(I-1)%n,ax],-2*N[I,ax],N[(I+1)%n,ax]],(np.r_[I,I,I],np.r_[(I-1)%n,I,(I+1)%n])),(n,n))); rhs.append(-(F[(I-1)%n,ax]-2*F[I,ax]+F[(I+1)%n,ax]))
  o=np.zeros(n); A0=vstack(A).tocsr(); r0=np.r_[rhs[0],rhs[1]]
  for _ in range(4): # Krümmung auf die wahre Schrittlänge der Linie beziehen
    R_=F+N*o[:,None]; st=(np.hypot(*(np.roll(R_,-1,0)-R_).T)+np.hypot(*(R_-np.roll(R_,1,0)).T))/2; we=np.tile((ds/st)**1.5,2)
    o=.5*o+.5*lsq_linear(vstack([A0.multiply(we[:,None]),identity(n)*.0006]).tocsr(),np.r_[r0*we,np.zeros(n)],(-lm,lm),lsq_solver='lsmr',max_iter=60).x if _ else lsq_linear(vstack([A0,identity(n)*.0006]).tocsr(),np.r_[r0,np.zeros(n)],(-lm,lm),lsq_solver='lsmr',max_iter=60).x
  o=nd.gaussian_filter1d(o,1.2,mode='wrap')
  RL=F+N*o[:,None]; a1=np.roll(RL,1,0);a2=np.roll(RL,-1,0); cr=(RL-a1)[:,0]*(a2-RL)[:,1]-(RL-a1)[:,1]*(a2-RL)[:,0]; kr=2*cr/(np.hypot(*(RL-a1).T)*np.hypot(*(a2-RL).T)*np.hypot(*(a2-a1).T)); kr=nd.gaussian_filter1d(kr,1.5,mode='wrap')
  # Gebäude
  near=shapely.LineString(np.r_[F,F[:1]]); blds=[]; bp=[]
  for q in OV[id]['buildings/building']:
    g=G(q)
    if g.area<45 or g.centroid.distance(near)>420: continue
    if g.distance(near)<hw+3.2: continue
    e=shapely.minimum_rotated_rectangle(g)
    if e.geom_type!='Polygon': continue
    c=np.array(e.exterior.coords)[:4]; u=c[1]-c[0]; v=c[2]-c[1]; lu,lv=np.hypot(*u),np.hypot(*v)
    if min(lu,lv)<4 or max(lu,lv)>260: continue
    if e.distance(near)<hw+3.2: continue
    if g.area/e.area<.45 and g.area>600: continue
    if lu<lv: u,v,lu,lv=v,u,lv,lu
    h=q.get('height') or (q.get('num_floors') or 0)*3.3 or (5.5 if g.area<220 else 7.5 if g.area<1500 else 10)
    m=c.mean(0); blds.append([round(m[0],1),round(m[1],1),round(lu,1),round(lv,1),round(math.atan2(-u[1],u[0]),3),round(min(h,60),1),e.distance(near)]); bp.append(e)
  od=sorted(range(len(blds)),key=lambda i:blds[i][6]-min(60,blds[i][2]*blds[i][3]/60))[:420]; blds=[blds[i] for i in od]; bp=[bp[i] for i in od]; B=shapely.unary_union([p.buffer(1.5,cap_style='square') for p in bp]) if bp else shapely.Polygon(); shapely.prepare(B)
  # Abstand der Leitplanken je Seite
  Wd=[]
  for sd in (1,-1):
    ko=nd.maximum_filter1d(np.maximum(0,-sd*k),int(50/ds),mode='wrap'); ko=nd.gaussian_filter1d(ko,18/ds,mode='wrap')
    w=hw+(3.2+3.5*sm(1/300,1/70,ko) if id=='nordschleife' else 7.5+17*sm(1/420,1/90,ko)); mx=np.full(n,hw+1.6)
    alive=np.ones(n,bool)
    for dd in np.arange(hw+2,34,1.):
      p=F+N*sd*dd; nb=tr.query_ball_point(p,dd+1.5)
      ok=np.array([not any(min(abs(j-i),n-abs(j-i))*ds>max(30,2.4*dd) for j in nb[i]) and not any(math.hypot(*(F[j]-p[i]))<dd-.8 and min(abs(j-i),n-abs(j-i))>1 for j in nb[i]) for i in range(n)])
      ok&=~shapely.contains_xy(B,p[:,0],p[:,1]); alive&=ok; mx[alive]=dd
    w=np.minimum(w,mx); w=nd.minimum_filter1d(w,5,mode='wrap'); w=nd.gaussian_filter1d(w,2.2,mode='wrap'); Wd.append(np.maximum(w,hw+1.6))
  # Bewuchs
  po=lambda t,f:[p for q in OV[id][t] if f(q) for g in [shapely.make_valid(G(q)).intersection(bb)] for p in getattr(g,'geoms',[g]) if p.geom_type=='Polygon' and not p.is_empty]
  fo=arr(rast(po('base/land',lambda q:q['subtype']=='forest'))); fine=lambda k:lambda q:q['subtype']==k and WKB.loads(q['geometry']).area<.2 # grobe Weltkarten-Stufen weglassen
  lc=arr(rast(po('base/land_cover',fine('forest')))); sh=arr(rast(po('base/land',lambda q:q['subtype']=='shrub')))
  if fo.mean()<.5*lc.mean(): fo=np.maximum(fo,lc)
  fo=np.maximum(fo,sh*.45); fa=arr(rast(po('base/land_use',lambda q:q['class']=='farmland')))
  if fa.mean()<.02: fa=arr(rast(po('base/land_cover',fine('crop'))))
  mk=(np.round(fo*15).astype(np.uint8)<<4)|np.round(fa*15).astype(np.uint8)
  hq=np.clip(np.round((H+20)*128/12)*12,0,65535).astype(np.uint16); dq=hq.astype(np.int32); dq[:,1:]-=hq[:,:-1].astype(np.int32); dq=(dq&0xffff).astype(np.uint16)
  b64=lambda a:base64.b64encode(zlib.compress(a,9)).decode()
  hb=b64(np.concatenate([(dq&255).astype(np.uint8).ravel(),(dq>>8).astype(np.uint8).ravel()]).tobytes())
  # Abschnitte
  cn=max(4,round(n/75)); cut=[round(i*n/cn) for i in range(cn+1)]; roads=[]
  for a,b in zip(cut,cut[1:]):
    j=np.arange(a,b+1)%n; roads.append(dict(a='',b='',k=0,w=hw*2,c0=int(a),p=[round(float(v),2) for v in np.c_[F[j,0],y[j],F[j,1]].ravel()]))
  J=dict(nx=nx,nz=nz,c=C,x0=x0,z0=z0,cities=[dict(n=name,x=1e6,z=1e6,r=1,s='nord',h=0)],lakes=[[round(l-base+6,2),[[round(a,1),round(b,1)] for a,b in p.exterior.coords]] for l,p in lakes],border=[],roads=roads,peaks=dict(Matterhorn=[1e6,1e6]),
   track=dict(id=id,name=name,land=land,hw=hw,run=run,n=n,len=round(LEN,1),off=[round(float(v),2) for v in o],kr=[round(float(v),5) for v in kr],k=[round(float(v),5) for v in k],wr=[round(float(v),1) for v in Wd[0]],wl=[round(float(v),1) for v in Wd[1]],bld=[b[:6] for b in blds]))
  js='// Generiert von tools/prep_tracks.py. Höhen: AWS Terrain Tiles. Wald, Wasser, Gebäude: OpenStreetMap-Mitwirkende (ODbL) via Overture Maps\nexport const WORLD='+json.dumps(J,separators=(',',':'),ensure_ascii=False)+';\nexport const HEIGHT_B64="'+hb+'";\nexport const MASK_B64="'+b64(mk.tobytes())+'";\n'
  open(f'{R}src/data/track_{id}.js','w').write(js)
  e=max(1,n//90); q=F[::e]; mi,ma=F.min(0),F.max(0); s=100/max(ma-mi); outl=[[round(float(v),1) for v in ((p-(mi+ma)/2)*s+50)] for p in q]
  json.dump(dict(id=id,name=name,land=land,km=round(LEN/1000,3),path=outl),open(D+f'idx_{id}.json','w'),ensure_ascii=False)
  print(id,f'{LEN:.0f} m n{n} grid {nx}x{nz} H {H.min():.0f}..{H.max():.0f} y {y.min():.0f}..{y.max():.0f} grade {np.abs(np.diff(np.r_[y,y[0]])/ds).max():.3f} Rmin {1/np.abs(k).max():.1f} RLmin {1/np.abs(kr).max():.1f} bld {len(blds)} lakes {len(lakes)} forest {fo.mean():.2f} farm {fa.mean():.2f} W {Wd[0].min():.1f}-{Wd[0].max():.1f} kB {len(js)//1000}',flush=True)
  # Vorschau
  sc=1100/max(np.ptp(F[:,0]),np.ptp(F[:,1])); f=lambda p:[tuple(v) for v in (np.asarray(p)-F.min(0)-(np.ptp(F,axis=0)/2))*sc+600]
  im=Image.new('RGB',(1200,1200),(150,170,120)); dr=ImageDraw.Draw(im)
  ys,xs=np.where(fo>.5)
  for a,b in zip(gx[xs],gz[ys]): u=f([[a-8,b-8],[a+8,b+8]]); dr.rectangle([u[0],u[1]],fill=(80,120,70))
  for _,p in lakes: dr.polygon(f(p.exterior.coords),fill=(70,120,200))
  for p in bp: dr.polygon(f(p.exterior.coords),fill=(120,60,60))
  dr.polygon(f(np.r_[F+N*Wd[0][:,None]]),outline=(255,255,255)); dr.polygon(f(F-N*Wd[1][:,None]),outline=(255,255,255)); dr.line(f(np.r_[F,F[:1]]),fill=(40,40,40),width=max(2,int(hw*2*sc))); dr.line(f(np.r_[RL,RL[:1]]),fill=(255,220,0),width=1); u=f(F[:1])[0]; dr.ellipse([u[0]-6,u[1]-6,u[0]+6,u[1]+6],fill=(255,0,0)); im.save(f'/tmp/trk/p_{id}.png')
index=[json.load(open(D+f'idx_{i}.json')) for i in T if os.path.exists(D+f'idx_{i}.json')]
open(R+'src/data/tracks.js','w').write('// Generiert von tools/prep_tracks.py\nexport const TRACKS='+json.dumps(index,separators=(',',':'),ensure_ascii=False)+';\nexport const LOAD={'+','.join(f"{i['id']}:()=>import('./track_{i['id']}.js')" for i in index)+'};\n')
