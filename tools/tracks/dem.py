import json,math,os,urllib.request,concurrent.futures as cf
b=json.load(open('box.json')); Z=13; J=set()
for x0,y0,x1,y1 in b.values():
  f=lambda la:(1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*2**Z
  for x in range(int((x0+180)/360*2**Z),int((x1+180)/360*2**Z)+1):
    for y in range(int(f(y1)),int(f(y0))+1): J.add((x,y))
os.makedirs('dem',exist_ok=True); print(len(J))
def g(j):
  p=f'dem/{j[0]}_{j[1]}.png'
  if not os.path.exists(p): 
    d=urllib.request.urlopen(f'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{Z}/{j[0]}/{j[1]}.png',timeout=60).read(); open(p,'wb').write(d)
with cf.ThreadPoolExecutor(16) as e: list(e.map(g,J))
