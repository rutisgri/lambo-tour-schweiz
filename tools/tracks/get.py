# Overture (OSM) + DEM je Strecke
from ov import *
import math,numpy as np
d={f['properties']['id']:f for f in json.load(open('f1.json'))['features']}
M=dict(nuerburgring='de-1927',spa='be-1925',monza='it-1922',silverstone='gb-1948',hockenheim='de-1932',redbullring='at-1969',imola='it-1953',barcelona='es-1991',interlagos='br-1940',cota='us-2012',zandvoort='nl-1948')
L={k:np.array(d[v]['geometry']['coordinates'])[:-1,:2].tolist() for k,v in M.items()}
ns=json.load(open('ns_master.json')); L['nordschleife']=[p[:2] for p in (ns.get('features') or [ns])[0]['geometry']['coordinates'][:-1]]
json.dump(L,open('lines.json','w'))
box={}
for k,P in L.items():
  P=np.array(P); m=3000; la=P[:,1].mean(); dx=m/(111320*math.cos(math.radians(la))); dy=m/111200
  box[k]=(P[:,0].min()-dx,P[:,1].min()-dy,P[:,0].max()+dx,P[:,1].max()+dy)
json.dump(box,open('box.json','w'))
if __name__=='__main__':
  out={}
  for t,c,f in(('base/land',['subtype','class'],lambda q:q['subtype'] in('forest','sand','shrub')),('base/land_use',['subtype','class'],lambda q:q['class'] in('farmland','track','grandstand','raceway','stadium')),('base/water',['subtype','class'],None),('base/land_cover',['subtype'],lambda q:q['subtype'] in('forest','crop','urban')),('buildings/building',['subtype','class','height','num_floors'],None)):
    r=query(t,box,c,f)
    for k in r: out.setdefault(k,{})[t]=[{a:b for a,b in q.items() if a!='bbox'} for q in r[k]]
    print(t,{k:len(v) for k,v in r.items()},flush=True)
  pickle.dump(out,open('ov.pkl','wb'))
