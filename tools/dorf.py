# Löhningen: echter Ortsplan (Overture/OSM, ODbL) und echtes Gelände (Terrain Tiles), 72 % gross -> src/data/dorf.js
# Aufruf: cd geo/lo ; HAUS=x,z python3 dorf.py <Spielordner>   (building.pkl, segment.pkl, dem.pkl liegen dort; nach towns2.py laufen lassen)
import json,math,sys,os,re,pickle,zlib,base64,collections,numpy as np,shapely
from shapely import wkb,affinity
from shapely.geometry import LineString,Point,Polygon
from shapely.ops import unary_union,linemerge
from shapely.strtree import STRtree
from scipy import ndimage as nd
root=sys.argv[1]; S=.72; CX,CZ=510,-3236; lo,la=8.5520,47.7015; kx=math.cos(math.radians(la))*111320; kz=111200; OX,OZ=-8,-16; VS=.72
def prj(a): return np.c_[CX+((a[:,0]-lo)*kx-OX)*S,CZ+(-(a[:,1]-la)*kz-OZ)*S]
P=lambda g:shapely.transform(g,prj); polys=lambda g:[q for q in getattr(g,'geoms',[g]) if q.geom_type=='Polygon' and not q.is_empty]; lines=lambda g:[q for h in getattr(g,'geoms',[g]) for q in getattr(h,'geoms',[h]) if q.geom_type=='LineString' and q.length>0]
load=lambda t:pickle.load(open(t+'.pkl','rb')); b64=lambda a:base64.b64encode(zlib.compress(a.tobytes(),9)).decode(); R2=lambda v:round(float(v),2)
def resample(Q,st):
  Q=np.asarray(Q,float); s=np.r_[0,np.cumsum(np.hypot(*np.diff(Q,axis=0).T))]; n=max(2,int(round(s[-1]/st))+1); t=np.linspace(0,s[-1],n); return np.c_[np.interp(t,s,Q[:,0]),np.interp(t,s,Q[:,1])]
def soft(Q,sig,st=3.):
  Q=resample(Q,st); k=len(Q)
  if k<5: return Q
  e=min(int(3*sig/st)+1,k-1); a=2*Q[0]-Q[1:e+1][::-1]; b=2*Q[-1]-Q[-e-1:-1][::-1]; F=nd.gaussian_filter1d(np.r_[a,Q,b],sig/st,axis=0)[e:-e]; F[0]=Q[0]; F[-1]=Q[-1]; return F
# Gelände
M,tx0,ty0=load('dem'); n14=2**14; M=nd.gaussian_filter(M,5)
def hreal(x,z): X=(np.asarray(x)-CX)/S+OX; Z=(np.asarray(z)-CZ)/S+OZ; L=lo+X/kx; A=la-Z/kz; px=((L+180)/360*n14-tx0)*256; py=((1-np.arcsinh(np.tan(np.radians(A)))/math.pi)/2*n14-ty0)*256; return nd.map_coordinates(M,[py,px],order=1,mode='nearest')
H0=float(hreal([CX+290],[CZ+21])[0]); field=lambda x,z:18.4+(hreal(x,z)-H0)*VS
# Strassen
RANK=dict(primary=1,secondary=2,tertiary=3,residential=5,unclassified=5,living_street=6); by=collections.defaultdict(list)
seg=load('segment'); zone=Point(CX-5,CZ).buffer(1); raw=[]
for r in load('building'):
  if r['class'] in('roof','hut','shelter','greenhouse','carport','toilets'): continue
  for q in polys(P(wkb.loads(r['geometry']))):
    if q.area>9 and abs(q.centroid.x-CX)<345 and abs(q.centroid.y-CZ)<325: raw.append((q.buffer(0),r))
core=unary_union([q.buffer(26) for q,_ in raw]); core=max(polys(core.buffer(-10)),key=lambda q:q.area).buffer(12).intersection(shapely.box(0,-9999,CX+322,0)); print('Kern',[round(v) for v in core.bounds]); raw=[(q,r) for q,r in raw if core.contains(q.centroid)]
for r in seg:
  if r['subtype']=='road' and r['class'] in RANK:
    for l in lines(P(wkb.loads(r['geometry'])).intersection(core.buffer(8))): by[RANK[r['class']]].append(l)
prim=linemerge(unary_union(by.pop(1))); prim=max(lines(prim),key=lambda l:l.length); A=np.array(prim.coords); A=A if A[0,0]<A[-1,0] else A[::-1]; A=resample(A,5); A=A[A[:,0]<796]; print('Hauptstrasse',A[0],A[-1],prim.length)
T=json.loads(re.search(r'export const ROADS=(\[.*?\]);\n',open(root+'/src/data/towns.js').read(),re.S)[1]) if not os.path.exists('roads_alt.json') else json.load(open('roads_alt.json'))
if not os.path.exists('roads_alt.json'): json.dump(T,open('roads_alt.json','w'),ensure_ascii=False)
ri=next(i for i,r in enumerate(T) if r['a']=='Basel' and r['b']=='Schaffhausen' and r['k']==0); old=np.array(T[ri]['p'],float).reshape(-1,3); sO=np.r_[0,np.cumsum(np.hypot(*np.diff(old[:,[0,2]],axis=0).T))]
i0=int(np.argmin(np.hypot(old[:,0]-72,old[:,2]+2930))); i1=int(np.argmin(np.hypot(old[:,0]-860,old[:,2]+3247)))
conn=[(112,-2934),(139,-2956),(150,-2995),(150,-3050),(146,-3110),(139,-3170),(133,-3225),(134,-3262),(148,-3287)]
mid=np.r_[old[i0-3:i0+1][:,[0,2]],conn,resample(A[A[:,0]<796],5),[(828,-3222)],old[i1:i1+4][:,[0,2]]]; mid=resample(soft(soft(mid,7),6),5)
X,Z=mid.T; s=np.r_[0,np.cumsum(np.hypot(*np.diff(mid,axis=0).T))]; f=field(X,Z); w=np.zeros(len(s)); inn=(X>A[0,0]-5)&(X<A[-1,0]+5)&(Z<-3120); a,b=np.where(inn)[0][[0,-1]]; y=f.copy(); y[:a]=np.interp(s[:a],[0,s[a]],[old[i0-3,1],f[a]]); y[b:]=np.interp(s[b:],[s[b],s[-1]],[f[b],old[i1+3,1]]); 
if os.path.exists('natur.json'): # Verbindungsstück folgt dem Gelände des Spiels (Raster 10 m ab 40,-3330) statt auf einem Viadukt zu stehen
  N=np.array(json.load(open('natur.json'))).reshape(44,19); q=nd.map_coordinates(N,[(Z+3330)/10,(X-40)/10],order=1,mode='nearest'); m=np.arange(len(y))<a; y[m]=np.minimum(y[m],q[m]+1.2)
y=nd.gaussian_filter1d(y,7,mode='nearest'); e=np.minimum(np.arange(len(y)),len(y)-1-np.arange(len(y)))
k=np.clip(1-np.arange(len(y))/12,0,1); y+=(old[i0-3,1]-y[0])*k+(old[i1+3,1]-y[-1])*k[::-1]
new=np.r_[old[:i0-3],np.c_[X,y,Z],old[i1+4:]]; gr=np.abs(np.diff(y))/np.diff(s); print('Landstrasse Steigung max',gr.max().round(3),'Verlängerung',round(s[-1]-(sO[i1+3]-sO[i0-3])))
MY=LineString(mid); acc=[(MY,4.5,2.4)]; net=[]
def yat(l,Y,p): q=l.project(Point(p)); ss=np.r_[0,np.cumsum(np.hypot(*np.diff(np.array(l.coords),axis=0).T))]; return float(np.interp(q,ss,Y))
Ys=[y]
WID={2:6,3:5.6,5:5.0,6:4.6}; WALK={2:1.6,3:1.4,5:1.1,6:1}
allL=unary_union([l for v in by.values() for l in v]); TR={k:STRtree(v) for k,v in by.items()}; key=lambda p:(round(p[0],1),round(p[1],1)); E=[]
for l in lines(allL):
  mp=l.interpolate(.5,normalized=True); k=min((q for q in TR if len(TR[q].query(mp,predicate='dwithin',distance=.05))),default=6); E.append((key(l.coords[0]),key(l.coords[-1]),k,l))
strokes=[]
for k in sorted(by):
  sub=[(a,b,l) for a,b,kk,l in E if kk==k]; adj=collections.defaultdict(list)
  for q,(a,b,l) in enumerate(sub): adj[a].append(q); adj[b].append(q)
  left=set(range(len(sub)))
  while left:
    q=max(left,key=lambda q:sub[q][2].length); left.discard(q); a,b,l=sub[q]; ch=list(l.coords)
    for side in (0,1):
      end=b if side==0 else a
      if side: ch=ch[::-1]
      while True:
        v=np.array(ch[-1])-np.array(ch[-2]); v/=np.hypot(*v)+1e-9; bq=None
        for r2 in adj[end]:
          if r2 not in left: continue
          a2,b2,l2=sub[r2]; co=list(l2.coords); co=co if key(co[0])==end else co[::-1]; t=np.array(co[1])-np.array(co[0]); t/=np.hypot(*t)+1e-9
          if float(v@t)>.72 and (bq is None or v@t>bq[0]): bq=(v@t,r2,co)
        if not bq: break
        left.discard(bq[1]); ch+=bq[2][1:]; end=key(ch[-1])
    if LineString(ch).length>12: strokes.append((k,LineString(ch)))
strokes.sort(key=lambda t:(t[0]>3,-t[1].length)); pend=strokes
for rd in range(4):
  todo,pend=pend,[]
  for k,l in todo:
    l=LineString(soft(l.coords,2.2,2.2)) if l.length>10 else l; near=unary_union([a.buffer(6.2+h-3) for a,h,_ in acc if a.distance(l)<12]); free=l.difference(near) if not near.is_empty else l
    for g in lines(linemerge(free) if free.geom_type=='MultiLineString' else free):
      if g.length<9: continue
      co=[np.array(p) for p in g.coords]; on=0
      for e in (0,1):
        p=Point(co[0]); b=min(acc,key=lambda a:a[0].distance(p)); d=b[0].distance(p)
        if d<6.2+b[1]+5:
          q=b[0].interpolate(b[0].project(p)); v=co[0]-co[min(2,len(co)-1)]; v/=np.hypot(*v)+1e-9; x=LineString([co[0],co[0]+v*(d*1.6+4)]).intersection(b[0])
          if not x.is_empty: q=min(getattr(x,'geoms',[x]),key=lambda z:z.distance(p)); q=q if q.geom_type=='Point' else q.centroid
          if d>.3: co=[np.array((q.x,q.y))]+co
          on+=1
        co=co[::-1]
      if not on and rd<3: pend.append((k,g)); continue
      if not on: print('ohne Anschluss',round(g.length)); continue
      Q=resample(co,5); yy=field(Q[:,0],Q[:,1]); sg=np.arange(len(Q))*5.
      for e in (0,1):
        p=Q[0] if e==0 else Q[-1]; j=min(range(len(acc)),key=lambda j:acc[j][0].distance(Point(p)))
        if acc[j][0].distance(Point(p))<1: d=yat(acc[j][0],Ys[j],p)-(yy[0] if e==0 else yy[-1]); ww=np.clip(1-(sg if e==0 else sg[-1]-sg)/30,0,1); yy=yy+d*ww*ww*(3-2*ww)
      acc.append((LineString(Q),WID[k]/2,WALK[k])); Ys.append(yy); net.append(dict(a='Löhningen',b='Löhningen',k=1,w=WID[k],wk=WALK[k],p=[R2(v) for q in zip(Q[:,0],yy,Q[:,1]) for v in q]))
print('Ortsstrassen',len(net),round(sum(a[0].length for a in acc[1:])),'m'); [print('steil',round(float(g.max()),2),[round(v) for v in acc[j][0].interpolate(5.*int(g.argmax())).coords[0]],int(g.argmax()),len(g)) for j,Y in enumerate(Ys) if j and (g:=np.abs(np.diff(Y))/5).max()>.13]
# Häuser
hx,hz=(float(v) for v in os.environ['HAUS'].split(',')); hp=Point(CX+(hx-OX)*S,CZ+(hz-OZ)*S); own=min(raw,key=lambda t:t[0].distance(hp))[0]; c0=own.minimum_rotated_rectangle.centroid
ang=-.061 # Firstrichtung der Häuserzeile
house=dict(x=R2(c0.x),z=R2(c0.y)); print('Haus',house)
keep=affinity.rotate(shapely.box(c0.x-8.6,c0.y-11.2,c0.x+10.4,c0.y+8.5),math.degrees(.05),origin=(c0.x,c0.y))
nob=unary_union([a.buffer(h+wk+.3,cap_style='flat') for a,h,wk in acc]+[keep]); shapely.prepare(nob); B=[]
for q,r in raw:
  if q.equals(own): continue
  g=q.difference(nob) if q.intersects(nob) else q
  if g.area<.45*q.area and q.area<150: continue
  for h in polys(g):
    for h in polys(h.buffer(-.8,join_style='mitre').buffer(.8,join_style='mitre')):
      h=Polygon(h.exterior).simplify(.35)
      if h.area<11 or len(h.exterior.coords)>60: continue
      co=list(h.minimum_rotated_rectangle.exterior.coords); e=sorted([(math.hypot(co[j+1][0]-co[j][0],co[j+1][1]-co[j][1]),math.atan2(co[j+1][0]-co[j][0],co[j+1][1]-co[j][1])) for j in(0,1)])
      if e[0][0]<2.6: continue
      ch=r['class']=='church'; H=r['height'] or 5; fl=max(1,min(4,int(round((H+.6)/2.9)))); fl=1 if h.area<34 else fl; B.append((h,e[1][1],fl,ch,r['class'] or '',r['roof_shape'] or ''))
rs=dict(flat=1,gabled=2,hipped=3,half_hipped=3,mansard=4); by_=bytearray()
for h,a,f,ch,cl,ro in B:
  co=np.array(shapely.geometry.polygon.orient(h,1).exterior.coords)[:-1]; by_+=np.array([len(co),f,(1 if ch else 0)|rs.get(ro,0)<<1|(16 if cl in('industrial','warehouse','hangar') else 0),int(round(a/math.pi*128))&255],np.uint8).tobytes(); by_+=np.round((co-[CX,CZ])*10).astype('<i2').tobytes()
res=3; R=330; nn=int(R/res)*2+1; g=(np.arange(nn)-nn//2)*res; XX,ZZ=np.meshgrid(CX+g,CZ+g); dens=nd.gaussian_filter(shapely.contains_xy(unary_union([b[0] for b in B]),XX,ZZ).astype(float),8)[::3,::3]
town=dict(n='Löhningen',b=b64(np.frombuffer(bytes(by_),np.uint8)),nb=len(B),m=[],nn=nn,dn=dens.shape[0],d=b64(np.clip(np.round(dens*255),0,255).astype(np.uint8)),w=[]); print('Häuser',len(B),collections.Counter(b[2] for b in B),'Kirche',[(round(b[0].centroid.x),round(b[0].centroid.y),round(b[0].area)) for b in B if b[3]])
# Geländefenster: Höhe und Gewicht
st=8; hull=unary_union([core,unary_union([a.buffer(14) for a,_,_ in acc[1:]])]).buffer(10).buffer(-6); x0,z0=CX-470,CZ-430; nx_,nz_=int(940/st)+1,int(860/st)+1; gx,gz=np.meshgrid(x0+np.arange(nx_)*st,z0+np.arange(nz_)*st); d=shapely.distance(hull,shapely.points(gx.ravel(),gz.ravel())).reshape(gx.shape); w=np.clip(1-d/95,0,1); w=w*w*(3-2*w); h=field(gx,gz)
js=f"// Generiert von tools/dorf.py: Löhningen nach echtem Ortsplan. Kartendaten © OpenStreetMap-Mitwirkende (ODbL) über Overture Maps, Gelände: Terrain Tiles (Mapzen/AWS)\nexport const DORF={json.dumps(dict(n='Löhningen',x=CX,z=CZ,r=335,s='dorf',h=R2(field([CX],[CZ])[0])),ensure_ascii=False)};\nexport const DTOWN={json.dumps(town,ensure_ascii=False,separators=(',',':'))};\nexport const DROADS={json.dumps(net,ensure_ascii=False,separators=(',',':'))};\nexport const LAND={json.dumps([ri]+[R2(v) for v in new.ravel()],separators=(',',':'))};\nexport const DREL={json.dumps(dict(x=x0,z=z0,nx=nx_,nz=nz_,st=st,h=b64(np.round(h*100).astype('<i2')),w=b64(np.round(w*255).astype(np.uint8))))};\nexport const BOGEN={json.dumps([R2(sO[i1+3]),R2(s[-1]-(sO[i1+3]-sO[i0-3]))])};\nexport const PLATZ={json.dumps(house)};\n"
open(root+'/src/data/dorf.js','w').write(js); print('dorf.js',len(js)//1024,'kB')
NL=LineString(new[:,[0,2]]); print('Übergang neu s=',round(NL.project(Point(0,0)),1)); pickle.dump((new,acc,B,hull,own,keep),open('dorf.pkl','wb'))
from PIL import Image,ImageDraw
im=Image.new('RGB',(1500,1400),'#dfe8d0'); dr=ImageDraw.Draw(im); F=lambda q:((q[0]-CX)*1.9+750,(q[1]-CZ)*1.9+700)
for a,h,wk in acc: dr.line([F(q) for q in a.coords],fill='#999',width=int((h+wk)*3.8)); dr.line([F(q) for q in a.coords],fill='#333',width=int(h*3.8))
for b in B: dr.polygon([F(q) for q in b[0].exterior.coords],fill='#a33' if not b[3] else '#33a',outline='#400')
dr.polygon([F(q) for q in keep.exterior.coords],outline='#00f'); dr.polygon([F(q) for q in own.exterior.coords],outline='#0a0'); im.save('/tmp/dorf.png')
