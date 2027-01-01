# Ortsplanung: echte Strassen, Häuser und Gewässer (Overture Maps / OpenStreetMap, ODbL) verkleinert in die Spielwelt legen
# Aufruf: node tools/towns1.mjs geo/game.json ; cd geo ; python towns.py [Ort] -> t_<Ort>.pkl, danach towns2.py
import json,math,sys,collections,pyarrow.parquet as pq,shapely,numpy as np,pickle
from shapely import wkb,affinity
from shapely.geometry import LineString,Point,Polygon,MultiPolygon,box
from shapely.ops import unary_union
from shapely.strtree import STRtree
from scipy import ndimage as nd
import networkx as nx
G=json.load(open('game.json')); SC=.62
# Name: (Länge, Breite der Spielmitte, Drehung in Grad im Uhrzeigersinn)
CT={'Genf':(6.1535,46.2015,0),'Lausanne':(6.6335,46.5205,0),'Montreux':(6.9120,46.4340,82),'Martigny':(7.0728,46.1008,0),'Visp':(7.8815,46.2932,0),'Zermatt':(7.7480,46.0215,0),'Interlaken':(7.8545,46.6848,0),'Bern':(7.4475,46.9472,0),'Basel':(7.5887,47.5545,0),'Luzern':(8.3092,47.0512,0),'Zürich':(8.5405,47.3697,0),'St. Gallen':(9.3765,47.4252,0),'Chur':(9.5313,46.8512,0),'Andermatt':(8.5945,46.6355,0),'St. Moritz':(9.8392,46.4975,0),'Bellinzona':(9.0235,46.1925,0),'Lugano':(8.9510,46.0050,0),'Freiburg':(7.1580,46.8050,0),'Schaffhausen':(8.6345,47.6965,0)}
LM=[('Zürich','grossmuenster',8.5441,47.3701),('Bern','zytglogge',7.4479,46.9480),('Bern','bundeshaus',7.4443,46.9466),('Basel','muenster',7.5925,47.5565),('Lausanne','kathedrale',6.6353,46.5226),('Genf','kathedrale',6.1487,46.2011),('Bellinzona','castel',9.0222,46.1930),('Freiburg','kathedrale',7.1628,46.8062),('St. Gallen','grossmuenster',9.3771,47.4232),('Lugano','kirche',8.9487,46.0052),('Schaffhausen','munot',8.6397,47.6969)]
LS=dict(grossmuenster=(22,46),zytglogge=(13,12),bundeshaus=(90,24),muenster=(20,48),kathedrale=(32,50),castel=(42,30),munot=(44,44),kirche=(9,24))
RANK=dict(motorway=0,trunk=0,primary=1,secondary=2,tertiary=3,residential=5,unclassified=5,living_street=6,pedestrian=6)
WID={0:7.2,1:7.2,2:7.0,3:6.6,5:5.6,6:5.2}; WALK={0:2.2,1:2.2,2:2.0,3:1.8,5:1.4,6:1.3}
COST={0:1,1:1,2:1.05,3:1.2,5:1.9,6:2.6}
def polys(g): return [q for q in getattr(g,'geoms',[g]) if q.geom_type=='Polygon' and not q.is_empty]
def lines(g): return [q for h in getattr(g,'geoms',[g]) for q in getattr(h,'geoms',[h]) if q.geom_type=='LineString' and q.length>0]
def resample(P,st):
  P=np.asarray(P,float); s=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]; n=max(2,int(round(s[-1]/st))+1); t=np.linspace(0,s[-1],n); return np.c_[np.interp(t,s,P[:,0]),np.interp(t,s,P[:,1])]
def soft(P,sig,st=3.):
  Q=resample(P,st); k=len(Q)
  if k<5: return Q
  e=min(int(3*sig/st)+1,k-1); a=2*Q[0]-Q[1:e+1][::-1]; b=2*Q[-1]-Q[-e-1:-1][::-1]; F=nd.gaussian_filter1d(np.r_[a,Q,b],sig/st,axis=0)[e:-e]; F[0]=Q[0];F[-1]=Q[-1]; return F
def round_off(P,rmin=12.5): # enge Ecken der Landstrassen ausrunden
  P=P.copy(); n=len(P)
  for _ in range(160):
    a=P[1:-1]-P[:-2]; b=P[2:]-P[1:-1]; d=np.abs(np.arctan2(a[:,0]*b[:,1]-a[:,1]*b[:,0],(a*b).sum(1))); R=(np.hypot(*a.T)+np.hypot(*b.T))/2/np.maximum(d,1e-4); w=np.zeros(n); w[1:-1]=R<rmin
    if not w.any(): break
    w=np.minimum(1,nd.maximum_filter1d(w,5)*.5); w[0]=0; w[1]*=.3; w[-3:]=0; M=P.copy(); M[1:-1]=(P[:-2]+P[2:])/2; P+= (M-P)*w[:,None]
  return resample(P,5)
RL=[dict(l=LineString(zip(r['X'],r['Z'])),**r) for r in G['rails']]
for r in RL: r['S']=np.r_[0,np.cumsum(np.hypot(np.diff(r['X']),np.diff(r['Z'])))]
def rail_hits(L): # Schnittpunkte einer Linie mit Gleisen: (x,z, Gleis, s am Gleis, Höhe, Art, Sinus)
  o=[]
  for i,r in enumerate(RL):
    if not L.intersects(r['l']): continue
    for p in getattr(L.intersection(r['l']),'geoms',[L.intersection(r['l'])]):
      if p.geom_type!='Point': p=p.centroid
      s=r['l'].project(p); k=int(np.clip(np.searchsorted(r['S'],s)-1,0,len(r['S'])-2)); t=(s-r['S'][k])/(r['S'][k+1]-r['S'][k]); y=r['Y'][k]+(r['Y'][k+1]-r['Y'][k])*t; f=max(r['F'][k],r['F'][k+1]) if r['F'][k]!=r['F'][k+1] else r['F'][k]
      a=math.atan2(r['X'][k+1]-r['X'][k],r['Z'][k+1]-r['Z'][k]); d=L.project(p); p0,p1=L.interpolate(max(0,d-2)),L.interpolate(min(L.length,d+2)); b=math.atan2(p1.x-p0.x,p1.y-p0.y); o.append((p.x,p.y,i,s,y,f,abs(math.sin(a-b)),d))
  return o
def town(ci):
  c=G['cities'][ci]; n=c['n']; R=c['r']; lo,la,rot=CT[n]; kx=math.cos(math.radians(la))*111320*SC; kz=111200*SC; f=n.replace(' ',''); cr,sr=math.cos(math.radians(rot)),math.sin(math.radians(rot)); C0=Point(c['x'],c['z'])
  off=[0,0]
  def prj(a): x=(a[:,0]-lo)*kx+off[0]; z=-(a[:,1]-la)*kz+off[1]; return np.c_[c['x']+x*cr-z*sr,c['z']+x*sr+z*cr]
  P=lambda g:shapely.transform(g,prj)
  tab=lambda t,co:pq.read_table(f'{f}_{t}.parquet',columns=co).to_pylist()
  seg=[]
  for r in tab('segment',['geometry','class','subtype','road_flags']):
    if r['subtype']!='road' or r['class'] not in RANK: continue
    if any('is_tunnel' in q['values'] for q in r['road_flags'] or []): continue
    seg.append((RANK[r['class']],wkb.loads(r['geometry'])))
  # Mitte auf die nächste grössere Kreuzung schieben
  raw=[(k,P(g)) for k,g in seg]; ends=collections.Counter()
  for k,g in raw:
    if k<=5 and g.distance(C0)<70:
      for q in (g.coords[0],g.coords[-1]): ends[(round(q[0],1),round(q[1],1))]+=1+(k<4)
  if ends:
    b=min((math.hypot(x-c['x'],z-c['z'])+(0 if v>=5 else 18 if v>=4 else 40 if v==3 else 90),x,z) for (x,z),v in ends.items()); dx,dz=b[1]-c['x'],b[2]-c['z']; off[0]-=dx*cr+dz*sr; off[1]-=-dx*sr+dz*cr
  box_=C0.buffer(R*1.5); disc=C0.buffer(R*1.06)
  # --- Gewässer
  W=[]
  for r in tab('water',['geometry','class','subtype']):
    if r['subtype'] in('human_made','physical','spring'): continue
    g=P(wkb.loads(r['geometry']))
    if g.geom_type in('Polygon','MultiPolygon') and g.intersects(box_): W.append(g.buffer(0))
  W=unary_union(W).intersection(C0.buffer(R*1.38)) if W else Polygon(); W=unary_union([q for q in polys(W.buffer(-3.2).buffer(3.2)) if q.area>900])
  lakes=[(lv,Polygon(p).buffer(0)) for lv,p in G['lakes']]; L0=[(lv,p) for lv,p in lakes if p.distance(C0)<R*1.9]; LU=unary_union([p for _,p in L0]) if L0 else Polygon()
  # --- gesperrte Flächen
  st=next(s for s in G['stn'] if s['n']==n); sn,cs=math.sin(st['yaw']),math.cos(st['yaw']); sp=lambda u,v:(st['x']+sn*u-cs*v*st['side'],st['z']+cs*u+sn*v*st['side'])
  stat=Polygon([sp(-90,-15),sp(90,-15),sp(90,15),sp(42,28),sp(-42,28),sp(-90,15)]); throat=Polygon([sp(-96,-15),sp(96,-15),sp(96,15),sp(-96,15)])
  air=[]
  for a in G['air']:
    s,k=math.sin(a['yaw']),math.cos(a['yaw']); q=lambda u,v:(a['x']+s*u-k*v,a['z']+k*u+s*v); u,v=a['L']/2+14,a['B']/2+14; air.append(Polygon([q(-u,-v),q(u,-v),q(u,v),q(-u,v)]))
  rails=unary_union([r['l'].intersection(box_) for r in RL]); piers=unary_union([LineString([(p['x']-math.sin(p['yaw'])*9,p['z']-math.cos(p['yaw'])*9),(p['x']+math.sin(p['yaw'])*22,p['z']+math.cos(p['yaw'])*22)]).buffer(9) for p in G['piers']])
  ski=unary_union([Point(a['x'],a['z']).buffer(46) for a in G['ski']]); hard=unary_union([LU.buffer(7),throat.buffer(3),Polygon([sp(-25,0),sp(25,0),sp(25,22),sp(-25,22)]),piers,ski]+air)
  # --- Wahrzeichen an ihrer echten Lage, Strassen weichen ihnen aus
  raw=[]; marks=[]
  for r in tab('building',['geometry','class','subtype','height','num_floors','roof_shape']):
    if r['class'] in('roof','hut','shelter','shed','greenhouse','garage','garages','toilets','carport'): continue
    for q in polys(P(wkb.loads(r['geometry']))):
      if q.area>16 and q.centroid.distance(C0)<R*1.12: raw.append((q.buffer(0),r))
  tr=STRtree([q for q,_ in raw]); no=unary_union([hard,C0.buffer(28),stat.buffer(3),rails.buffer(8),W.buffer(4)])
  for t,i,lx,lz in LM:
    if t!=n: continue
    p=P(Point(lx,lz)); near=[raw[j][0] for j in tr.query(p.buffer(3),predicate='intersects')] or [raw[int(tr.nearest(p))][0]]; M=unary_union(near).convex_hull.minimum_rotated_rectangle; co=list(M.exterior.coords); e=[(math.hypot(co[j+1][0]-co[j][0],co[j+1][1]-co[j][1]),math.atan2(co[j+1][0]-co[j][0],co[j+1][1]-co[j][1])) for j in(0,1)]; ang=max(e)[1]; w,d=LS[i]; ang=ang if d>=w else ang+math.pi/2; p=M.centroid; best=None
    for s in range(0,120,3):
      for a in range(0,360,20):
        x=p.x+math.sin(math.radians(a))*s; z=p.y+math.cos(math.radians(a))*s; R0=affinity.rotate(box(x-w/2,z-d/2,x+w/2,z+d/2),-math.degrees(ang),origin=(x,z))
        if not R0.intersects(no): best=(x,z,R0); break
      if best: break
    if best: marks.append((i,round(best[0],1),round(best[1],1),round(ang,3),best[2])); hard=hard.union(best[2].buffer(4.6)); print(n,i,'Versatz',round(math.hypot(best[0]-p.x,best[1]-p.y)))
    else: print(n,i,'KEIN PLATZ')
  # --- Gelände: weiches Höhenfeld
  N=G['nat'][ci]; m=2*N['n']+1; H=nd.gaussian_filter(np.array(N['o']).reshape(m,m),2.6)
  def field(x,z):
    x=np.atleast_1d(np.asarray(x,float)); z=np.atleast_1d(np.asarray(z,float)); h=nd.map_coordinates(H,[(z-c['z'])/8+N['n'],(x-c['x'])/8+N['n']],order=1,mode='nearest')+.3; d=np.hypot(x-c['x'],z-c['z']); w=np.clip((95-d)/70,0,1); w=w*w*(3-2*w); return h*(1-w)+(c['h']+.35)*w
  # --- Strassennetz als Graph
  seg=[(k,P(g)) for k,g in seg]; by=collections.defaultdict(list)
  for k,g in seg:
    g=g.intersection(C0.buffer(R*1.3))
    for l in lines(g): by[k].append(l)
  allL=unary_union([l for v in by.values() for l in v]); T={k:STRtree(v) for k,v in by.items()}
  Gr=nx.Graph(); key=lambda p:(round(p[0],1),round(p[1],1)); E=[]
  for l in lines(allL):
    mp=l.interpolate(.5,normalized=True); k=min((q for q in T if len(T[q].query(mp,predicate='dwithin',distance=.05))),default=6); a,b=key(l.coords[0]),key(l.coords[-1])
    if a==b: continue
    blocked=l.intersection(hard).length>1; x=sum(1 for h in rail_hits(l) if h[5]==0 or h[5]==1 and h[4]-field(h[0],h[1])[0]<5.2)
    w=l.length*COST[k]*(40 if blocked else 1)+x*60
    if not Gr.has_edge(a,b) or Gr[a][b]['w']>w: Gr.add_edge(a,b,w=w,l=l,k=k,bl=blocked,used=0)
  comp=max(nx.connected_components(Gr),key=len); Gr=Gr.subgraph(comp).copy(); nodes=np.array(list(Gr.nodes)); nl=list(Gr.nodes)
  mid=nl[int(np.argmin(np.hypot(nodes[:,0]-c['x'],nodes[:,1]-c['z'])))]
  # --- Landstrassen durch die Stadt zum Mittelpunkt führen
  main=[]
  todo=[r for r in G['roads'] if r['k']==0 and n in(r['a'],r['b'])]
  for r in todo:
    X,Y,Z=(np.array(r[q]) for q in 'XYZ'); start=r['a']==n
    if not start: X,Y,Z=X[::-1],Y[::-1],Z[::-1]
    d=np.hypot(X-c['x'],Z-c['z']); best=None
    for fr in (1.0,.9,1.1,1.2,.78,.66,.5,1.35,1.5):
      i=int(np.argmax(d>R*fr)); p=(X[i],Z[i]); j=min(len(X)-1,i+6); t=np.array([X[j]-X[i],Z[j]-Z[i]]); t/=np.hypot(*t)
      ds=np.hypot(nodes[:,0]-p[0],nodes[:,1]-p[1])
      for q in np.argsort(ds)[:90]:
        v=(nodes[q]-p); l=ds[q]
        if l<1: continue
        back=float(v@t)/l
        if back>.35 or l>150: continue
        link=LineString([p,nodes[q]]); bad=link.intersection(hard).length+link.intersection(W).length*1.5; xs=sum(1 for h in rail_hits(link) if h[5]!=2)
        cst=l*2.2+max(0,l-22)*9+(back+1)*25+bad*30+xs*80
        if best and cst>best[0]: continue
        try: w,pt=nx.single_source_dijkstra(Gr,nl[q],mid,weight=lambda a,b,e:e['w']*(1+1.3*e['used']))
        except nx.NetworkXNoPath: continue
        cst+=max(0,abs(Y[i]-c['h'])-.085*(sum(Gr[a][b]['l'].length for a,b in zip(pt,pt[1:]))+l))*45
        if best is None or cst+w*.8<best[0]: best=(cst+w*.8,i,pt,bad,l,xs)
    _,i,pt,bad,l,xs=best; Q=[]
    for a,b in zip(pt,pt[1:]):
      e=Gr[a][b]; e['used']+=1; co=list(e['l'].coords); co=co if key(co[0])==a else co[::-1]; Q+=co if not Q else co[1:]
    Q=[(c['x'],c['z'])]+Q[::-1] if True else Q # Mitte -> Rand
    k=max(0,i); tail=np.c_[X[k:],Z[k:]]; join=np.array([Q[-1],tail[0]]); inner=np.array(Q)
    path=np.r_[resample(inner,3),resample(join,3)[1:-1] if l>6 else np.zeros((0,2)),tail[:8]]; path=soft(soft(path,7),5); 
    # Schlaufen entfernen
    o=[];u=0
    while u<len(path):
      o.append(path[u]); dd=np.hypot(*(path[u+4:]-path[u]).T) if u+4<len(path) else np.array([]); js=np.where(dd<2.2)[0]; u=u+4+int(js.max()) if len(js) else u+1
    path=np.array(o); dd=np.hypot(path[:,0]-c['x'],path[:,1]-c['z']); k0=int(np.where(dd<19)[0].max()); path=path[k0:]; u=path[1]-path[0]; path[0]=np.array([c['x'],c['z']])+(path[0]-[c['x'],c['z']])/max(1e-6,np.hypot(*(path[0]-[c['x'],c['z']])))*19
    path=round_off(resample(path,5)); tail=np.c_[X[k+8:],Z[k+8:]]; full=np.r_[path,tail]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(full,axis=0).T))]; L=s[len(path)-1]; yi=field(path[:,0],path[:,1]); y1=np.interp(np.hypot(path[:,0]-c['x'],path[:,1]-c['z']),[0,1],[0,0]); ye=Y[k+7]; dy=ye-yi[-1]; B1=min(110,L*.75); w=np.clip((s[:len(path)]-(L-B1))/B1,0,1); w=w*w*(3-2*w); y=np.r_[yi+dy*w*.5,Y[k+8:]]; so=s[len(path):]-L; w=np.clip(1-so/130,0,1); w=w*w*(3-2*w); y[len(path):]-=dy*.5*w; m2=min(len(y),len(path)+40); a0=y[0]; yy=nd.gaussian_filter1d(y,2.5,mode='nearest'); mk=np.clip((len(path)+34-np.arange(len(y)))/8,0,1); y=yy*mk+y*(1-mk); y[0]=a0; z=y[:m2]; sz=s[:m2]; D=np.abs(sz[:,None]-sz[None]); q2=(np.min(z[None]+.11*D,1)+np.max(z[None]-.11*D,1))/2; q2=nd.gaussian_filter1d(q2,2,mode='nearest'); q2+=(z[0]-q2[0])*np.clip(1-sz/60,0,1)+(z[-1]-q2[-1])*np.clip(1-(sz[-1]-sz)/90,0,1); y[:m2]=q2; gr=np.abs(np.diff(y[:m2]))/np.maximum(.5,np.diff(s[:m2])); main.append(dict(gi=int(gr.argmax()),id=r['id'],start=start,XZ=full,y=y,ni=len(path),cut=(X[k+8],Z[k+8]),bad=bad,xs=xs,link=l,g=float(np.max(np.abs(np.diff(y[:m2]))/np.maximum(.5,np.diff(s[:m2]))))))
  # --- Nebenstrassen: wichtige zuerst, Abstand halten, an das Netz anschliessen
  strokes=[]; 
  for k in sorted(by):
    sub=[(a,b,e['l']) for a,b,e in Gr.edges(data=True) if e['k']==k]; adj=collections.defaultdict(list)
    for q,(a,b,l) in enumerate(sub): adj[a].append(q); adj[b].append(q)
    left=set(range(len(sub)))
    while left:
      q=max(left,key=lambda q:sub[q][2].length); left.discard(q); a,b,l=sub[q]; ch=list(l.coords) if key(l.coords[0])==a else list(l.coords)[::-1]
      for side in (0,1):
        end=b if side==0 else a
        if side: ch=ch[::-1]
        while True:
          v=np.array(ch[-1])-np.array(ch[-2]); v/=np.hypot(*v)+1e-9; bq=None
          for r2 in adj[end]:
            if r2 not in left: continue
            a2,b2,l2=sub[r2]; co=list(l2.coords); co=co if key(co[0])==end else co[::-1]; t=np.array(co[1])-np.array(co[0]); t/=np.hypot(*t)+1e-9; s=float(v@t)
            if s>.72 and (bq is None or s>bq[0]): bq=(s,r2,co,b2 if key(co[0])==a2 and a2==end else a2)
          if not bq: break
          left.discard(bq[1]); ch+=bq[2][1:]; end=key(ch[-1])
      if LineString(ch).length>14: strokes.append((k,LineString(ch)))
  strokes.sort(key=lambda t:(t[0]>3,t[0] if t[0]<=3 else 5,-t[1].length)); net=[]; ML=[LineString(q['XZ'][:min(len(q['XZ']),q['ni']+260)]) for q in main]; ring=C0.buffer(19).exterior
  acc=[(l,4.5) for l in ML]+[(ring,4.5)]; crossed=[]
  mm=unary_union([l.buffer(6.2) for l in ML]) # Wahrzeichen rücken, falls die ausgerundete Strasse sie streift
  for j,(i,x,z,g,r0) in enumerate(marks):
    k=0
    while r0.intersects(mm) and k<30:
      q=r0.intersection(mm).centroid; d=math.hypot(x-q.x,z-q.y) or 1; dx,dz=(x-q.x)/d,(z-q.y)/d; r0=affinity.translate(r0,dx,dz); x+=dx; z+=dz; k+=1
    if k: print(n,i,'gerückt',k); marks[j]=(i,round(x,1),round(z,1),g,r0)
  for q in ML:
    for h in rail_hits(q): crossed.append((h[0],h[1]))
  def y_at(x,z):
    b=None
    for q in main:
      A=q['XZ'][:q['ni']+60]; d=np.hypot(A[:,0]-x,A[:,1]-z); i=int(d.argmin())
      if b is None or d[i]<b[0]: b=(d[i],q['y'][i])
    for A,yy in [(q['XZ'],q['y']) for q in net]+fix:
      d=np.hypot(A[:,0]-x,A[:,1]-z); i=int(d.argmin())
      if b is None or d[i]<b[0]: b=(d[i],yy[i])
    d=abs(math.hypot(x-c['x'],z-c['z'])-19)
    if d<b[0]: b=(d,c['h']+.35)
    return b[1]
  zone=disc.difference(hard).difference(C0.buffer(24))
  def add(k,l,mind,minlen=20,force=False):
    l=LineString(soft(l.coords,2.6,2.5)) if l.length>10 else l; near=unary_union([a.buffer(mind+h-3) for a,h in acc if a.distance(l)<mind+h]); free=l.intersection(zone).difference(near) if not near.is_empty else l.intersection(zone); cuts=[]
    for h in rail_hits(l):
      if h[5]==2: continue
      if h[5]==1 and h[4]-field(h[0],h[1])[0]>5.2: continue
      if h[5]==1 or h[6]<.55 or abs(h[4]-field(h[0],h[1])[0])>2.4 or any(math.hypot(h[0]-a,h[1]-b)<26 for a,b in crossed) or W.contains(Point(h[0],h[1])): cuts.append(Point(h[0],h[1]).buffer(13))
      else: crossed.append((h[0],h[1]))
    if cuts: free=free.difference(unary_union(cuts))
    for g in lines(shapely.line_merge(free) if free.geom_type!='LineString' else free):
      if g.length<minlen: continue
      co=[np.array(p) for p in g.coords]; on=0
      for e in (0,1): # Enden an das Netz anschliessen
        p=Point(co[0]); b=min(acc,key=lambda a:a[0].distance(p)); d=b[0].distance(p)
        if d<mind+b[1]+9:
          q=b[0].interpolate(b[0].project(p)); ln=LineString([p,q]); v=co[0]-co[min(2,len(co)-1)]; v/=np.hypot(*v)+1e-9; ray=LineString([co[0],co[0]+v*(d*1.6+4)]); x=ray.intersection(b[0])
          if not x.is_empty: q=min(getattr(x,'geoms',[x]),key=lambda z:z.distance(p)); q=q if q.geom_type=='Point' else q.centroid
          ln=LineString([p,q])
          if d>.3 and ln.intersection(hard).length<1 and not any(h[5]!=2 for h in rail_hits(ln)): co=[np.array((q.x,q.y))]+co; on+=1
          elif d<=.3: on+=1
        co=co[::-1]
      if not on and not force: 
        pend.append((k,g)); continue
      ln=LineString(co); ww=W.buffer(-.5)
      if ln.intersection(ww).length>ln.length*.6: continue
      Q=resample(ln.coords,6); y=field(Q[:,0],Q[:,1]); s=np.arange(len(Q))*ln.length/(len(Q)-1)
      for e in (0,1):
        t=y_at(*Q[0]) if e==0 else y_at(*Q[-1]); a=s if e==0 else s[-1]-s; w=np.clip(1-a/26,0,1); w=w*w*(3-2*w); y=y+(t-y[0 if e==0 else -1])*w
      net.append(dict(k=k,XZ=Q,y=y,w=WID[k],wk=WALK[k])); acc.append((ln,WID[k]/2))
  pend=[]
  # Zufahrten, die vorher an den alten Strassenringen hingen (Stege, Flughafen, Skigebiet, Bahnhof)
  extra=[]; fix=[]; todo2=[]
  keep=[r for r in G['roads'] if r['k']==1 and r['a']!=n and r['a'] in('Bootssteg','Flughafen','Skigebiet')]
  for r in keep:
    l=LineString(zip(r['X'],r['Z']))
    if l.distance(C0)>R*1.35: continue
    e=[(r['X'][0],r['Z'][0],r['Y'][0]),(r['X'][-1],r['Z'][-1],r['Y'][-1])]; tgt=min(e,key=lambda p:min(a.distance(Point(p[0],p[1]))-h for a,h in acc)); tgt=e[0] if r['a']=='Skigebiet' and False else tgt
    if r['a'] in('Bootssteg',): tgt=e[1]
    if r['a']=='Flughafen': tgt=e[1]
    p=Point(tgt[0],tgt[1]); todo2.append((r,tgt,l)); acc.append((l,2.9)); extra.append(l); fix.append((np.c_[r['X'],r['Z']],np.array(r['Y'])))
  for k,l in strokes: add(k,l,8.5 if k<=3 else 8.0)
  for _ in range(3):
    q=pend; pend=[]
    for k,l in q: add(k,l,8.)
  for k,l in pend:
    if l.length>45: add(k,l,8.,45,True)
  for r,tgt,l in todo2:
    oth=[a for a in acc if a[0] is not l]; p=Point(tgt[0],tgt[1]); d=min(a.distance(p)-h for a,h in oth)
    if d<1 or d>260: continue
    # Rasterweg zum Netz
    res=5; x0,z0=c['x']-R*1.5,c['z']-R*1.5; nn=int(R*3/res); bad=shapely.contains_xy(hard.buffer(0).union(W),*np.meshgrid(x0+np.arange(nn)*res,z0+np.arange(nn)*res)); rl=rails.buffer(6); bad2=shapely.contains_xy(rl,*np.meshgrid(x0+np.arange(nn)*res,z0+np.arange(nn)*res)); goal=unary_union([a.buffer(4) for a,h in oth]); gl=shapely.contains_xy(goal,*np.meshgrid(x0+np.arange(nn)*res,z0+np.arange(nn)*res)); import heapq
    si,sj=int(round((tgt[1]-z0)/res)),int(round((tgt[0]-x0)/res)); q=[(0,si,sj)]; D={(si,sj):0}; U={}; hit=None
    while q:
      w,i,j=heapq.heappop(q)
      if w>D[(i,j)]: continue
      if gl[i,j]: hit=(i,j); break
      for di in(-1,0,1):
        for dj in(-1,0,1):
          a,b=i+di,j+dj
          if (di or dj) and 0<=a<nn and 0<=b<nn:
            cst=w+math.hypot(di,dj)*res*(12 if bad[a,b] and math.hypot(a-si,b-sj)>4 else 1)*(6 if bad2[a,b] else 1)
            if cst<D.get((a,b),1e9): D[(a,b)]=cst; U[(a,b)]=(i,j); heapq.heappush(q,(cst,a,b))
    if not hit: print(n,'kein Anschluss',r['a'],r['b']); continue
    pa=[hit]
    while pa[-1]!=(si,sj): pa.append(U[pa[-1]])
    pa=[(x0+j*res,z0+i*res) for i,j in pa]; pa[-1]=(tgt[0],tgt[1]); b=min(oth,key=lambda a:a[0].distance(Point(pa[0]))); q=b[0].interpolate(b[0].project(Point(pa[0]))); pa=[(q.x,q.y)]+pa; Q=resample(soft(pa,6),6); y=field(Q[:,0],Q[:,1]); s=np.arange(len(Q)); y=y+(y_at(*Q[0])-y[0])*np.clip(1-s/5,0,1)+(tgt[2]-y[-1])*np.clip(1-(len(Q)-1-s)/6,0,1); net.append(dict(k=5,XZ=Q,y=y,w=5.8,wk=1.4,ext=1)); acc.append((LineString(Q),2.9))
    for h in rail_hits(LineString(Q)): crossed.append((h[0],h[1]))
  # --- Höhen aller Nebenstrassen gemeinsam ausgleichen: Anschlüsse bündig, Steigung höchstens rund 15 %
  if net:
    from scipy.sparse import coo_matrix; from scipy.sparse.linalg import spsolve; from scipy.spatial import cKDTree
    of=np.r_[0,np.cumsum([len(q['XZ']) for q in net])]; A=np.vstack([q['XZ'] for q in net]); nat=field(A[:,0],A[:,1]); own=np.repeat(np.arange(len(net)),np.diff(of)); N2=len(A)
    mn=[(q['XZ'][:q['ni']+120],q['y'][:q['ni']+120]) for q in main]+fix; t=np.linspace(0,2*math.pi,49); mn.append((np.c_[c['x']+19*np.cos(t),c['z']+19*np.sin(t)],np.full(49,c['h']+.35)))
    FP=np.vstack([m[0] for m in mn]); FY=np.r_[tuple(m[1] for m in mn)]; ft=cKDTree(FP); I=[];J=[];V=[];rhs=np.zeros(N2); dg=np.full(N2,.004); rhs+=.004*nat; stiff=[]
    def tie(p): # Anschlusspunkt: Gewichte auf fremde Punkte (Strasse, i, t) oder feste Höhe
      best=(1.2,None)
      for XZ,Y in mn:
        L=LineString(XZ); d=L.distance(Point(p))
        if d<best[0]: s0=L.project(Point(p)); ss=np.r_[0,np.cumsum(np.hypot(*np.diff(XZ,axis=0).T))]; best=(d-.3,('f',float(np.interp(s0,ss,Y))))
      return best
    lin=[LineString(q['XZ']) for q in net]; ltree=STRtree(lin)
    for k,q in enumerate(net):
      for e,i in((0,of[k]),(1,of[k+1]-1)):
        p=A[i]; b=tie(p)
        for m in ltree.query(Point(p).buffer(1.2),predicate='intersects'):
          if m==k: continue
          d=lin[m].distance(Point(p))
          if d<b[0]: s0=lin[m].project(Point(p)); u=s0/lin[m].length*(of[m+1]-of[m]-1); a0=int(min(u,of[m+1]-of[m]-2)); b=(d,('n',of[m]+a0,u-a0))
        if b[1] is None: continue
        if b[1][0]=='f': dg[i]+=50; rhs[i]+=50*b[1][1]
        else: stiff.append((i,b[1][1],b[1][2]))
      if q.get('ext'): i=of[k+1]-1; dg[i]+=50; rhs[i]+=50*q['y'][-1]
    for h in crossed: # Bahnübergänge auf Gleishöhe
      for i in np.where(np.hypot(A[:,0]-h[0],A[:,1]-h[1])<7)[0]:
        for r in RL:
          if Point(h[0],h[1]).distance(r['l'])<.5: k=int(np.argmin(np.hypot(np.array(r['X'])-h[0],np.array(r['Z'])-h[1]))); dg[i]+=3; rhs[i]+=3*r['Y'][k]; break
    ei=np.array([i for k in range(len(net)) for i in range(of[k],of[k+1]-1)]); el=np.hypot(*(A[ei+1]-A[ei]).T); ew=np.full(len(ei),.35)
    pr=np.array([(i,j) for i,j in cKDTree(A).query_pairs(13) if own[i]!=own[j]]).reshape(-1,2); pl=np.hypot(*(A[pr[:,0]]-A[pr[:,1]]).T); pl=np.maximum(pl-5,1.5); pw=np.full(len(pr),.01)
    fd,fi=ft.query(A); nr=np.where((fd<15)&(fd>1.5))[0]; fl=np.maximum(fd[nr]-7,1.5); fw=np.full(len(nr),.02)
    for it in range(26):
      I=[];J=[];V=[];D=dg.copy();B2=rhs.copy()
      def add2(i,j,w): I.extend([i,j]);J.extend([j,i]);V.extend([-w,-w]); np.add.at(D,i,w); np.add.at(D,j,w)
      add2(ei,ei+1,ew/el**2*36); add2(pr[:,0],pr[:,1],pw)
      D[nr]+=fw; B2[nr]+=fw*FY[fi[nr]]; M=coo_matrix((np.concatenate(V) if V else [],(np.concatenate(I),np.concatenate(J))),(N2,N2)).tolil() if False else coo_matrix((np.concatenate(V),(np.concatenate(I),np.concatenate(J))),(N2,N2)); ex=[(i,i,40.) for i,_,_ in stiff]; r_=[];c_=[];v_=[]
      for i,a0,u in stiff:
        co=[(i,1.),(a0,-(1-u)),(a0+1,-u)]
        for p1,w1 in co:
          for p2,w2 in co: r_.append(p1);c_.append(p2);v_.append(40*w1*w2)
      M=M+coo_matrix((v_,(r_,c_)),(N2,N2))+coo_matrix((D,(range(N2),range(N2))),(N2,N2)); y=spsolve(M.tocsc(),B2); g=np.abs(y[ei+1]-y[ei])/el; ew=np.where(g>.14,ew*np.clip((g/.14)**1.5,1,4),ew); pg=np.abs(y[pr[:,0]]-y[pr[:,1]])/pl; pw=np.where(pg>.45,pw*2,pw); fg=np.abs(y[nr]-FY[fi[nr]])/fl; fw=np.where(fg>.45,fw*2,fw)
    for k,q in enumerate(net): q['y']=y[of[k]:of[k+1]]
    print(n,'Nebenstrassen Steigung >.2:',int((g>.2).sum()),'max',g.max().round(2),'Abweichung vom Gelände',np.abs(y-nat).mean().round(2),np.abs(y-nat).max().round(1))
  # --- Ufer: Wasser weicht Strassen am Ufer, nicht aber Brücken
  W2=W.difference(LU.buffer(-1))
  if not W.is_empty:
    ww=W.buffer(-2); corr=[]
    for a,h in acc:
      if a.distance(W)>12: continue
      dry=a.difference(ww); corr+= [l.buffer(h+3.4,cap_style='flat') for l in lines(dry) if l.length>16]
    br=unary_union([a.buffer(h+1) for a,h in acc if a.intersects(ww)]+[Point(0,0).buffer(.1)])
    corr.append(throat.buffer(5)); corr+=[LineString(q['XZ'][q['ni']-3:]).buffer(13) for q in main]+[l.buffer(9) for l in extra]
    W2=W2.difference(unary_union(corr)); big=[q for q in polys(W) if q.distance(LU)<2]; W2=unary_union([q for q in polys(W2) if not any(q.intersects(b) for b in big) or q.distance(LU)<2 or q.intersection(C0.buffer(R)).area>.3*q.area]); W2=unary_union([q for q in polys(W2.buffer(-1.5).buffer(1.5)) if q.area>1200]).simplify(.5)
  # --- Wahrzeichen und Häuser
  corr=unary_union([a.buffer(h+wk+.35,cap_style='flat') for a,h,wk in [(l,4.5,2.4) for l in ML]+[(LineString(q['XZ']),q['w']/2,q['wk']) for q in net]+[(l,2.9,1.4) for l in extra]]+[C0.buffer(27.5),rails.buffer(7.5),stat.buffer(1.5),piers]+air+[ski.buffer(-12)])
  nob=unary_union([corr,W2.buffer(3.2),LU.buffer(4)])
  nob=unary_union([nob]+[m[4].buffer(1.5) for m in marks])
  shapely.prepare(nob); B=[]
  for q,r in raw:
    church=r['class'] in('church','cathedral','chapel'); g=q.difference(nob) if q.intersects(nob) else q
    for h in polys(g):
      h=h.buffer(-1.0,join_style='mitre').buffer(1.0,join_style='mitre')
      for h in polys(h):
        h=Polygon(h.exterior).simplify(.45)
        if h.area<24 or len(h.exterior.coords)>60: continue
        M=h.minimum_rotated_rectangle
        if M.geom_type!='Polygon': continue
        co=list(M.exterior.coords); e=sorted([(math.hypot(co[j+1][0]-co[j][0],co[j+1][1]-co[j][1]),math.atan2(co[j+1][0]-co[j][0],co[j+1][1]-co[j][1])) for j in(0,1)])
        if e[0][0]<3.4: continue
        fl=r['num_floors'] or (r['height'] and r['height']/3.2) or 0; B.append(dict(p=h,a=e[1][1],L=e[1][0],D=e[0][0],f=int(round(min(40,fl))),c=church,cl=r['class'] or '',rs=r['roof_shape'] or ''))
  res=3; nn=int(R*1.45/res)*2+1; gx=c['x']+(np.arange(nn)-nn//2)*res; gz=c['z']+(np.arange(nn)-nn//2)*res; XX,ZZ=np.meshgrid(gx,gz)
  ins=shapely.contains_xy(W2,XX,ZZ); sdf=np.where(ins,1.,-1.)
  if not W2.is_empty:
    pts=shapely.points(XX.ravel(),ZZ.ravel()); dist=shapely.distance(W2.boundary,pts).reshape(XX.shape); sdf=np.where(ins,dist,-dist)
  else: sdf=np.full(XX.shape,-99.)
  bm=unary_union([b['p'] for b in B]); dens=nd.gaussian_filter(shapely.contains_xy(bm,XX,ZZ).astype(float),8)
  lv=None; wp=[]
  for q in polys(W2):
    t=[(p.distance(q),l) for l,p in L0]; l=min(t) if t else (99,0); wp.append((round(l[1],2) if l[0]<30 else None,q))
  print(f"{n:13} Haupt {len(main)} Neben {len(net)} ({sum(LineString(q['XZ']).length for q in net):.0f}) Häuser {len(B)} Ecken {sum(len(b['p'].exterior.coords)-1 for b in B)} Übergänge {len(crossed)} Wasser {W2.area:.0f} | "+' '.join(f"[{q['id']} schlecht {q['bad']:.0f} Gleis {q['xs']} Anschluss {q['link']:.0f} Steig {q['g']:.2f}@{q['gi']}/{q['ni']}]" for q in main),flush=True)
  return dict(n=n,main=main,net=net,B=B,marks=marks,water=wp,sdf=sdf,dens=dens,nn=nn,res=res,acc=acc,LU=LU,stat=stat,crossed=crossed,c=c)
if __name__=='__main__':
  import concurrent.futures as cf; names=sys.argv[1:] or [c['n'] for c in G['cities']]; ids=[i for i,c in enumerate(G['cities']) if c['n'] in names]
  with cf.ProcessPoolExecutor(4) as e:
    for t in e.map(town,ids): pickle.dump(t,open(f"t_{t['n'].replace(' ','')}.pkl",'wb'))
