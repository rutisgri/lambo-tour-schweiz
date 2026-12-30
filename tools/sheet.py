import sys; from PIL import Image
f=sys.argv[2:]; w=960; h=480; im=Image.new('RGB',(w*2,h*((len(f)+1)//2)))
for i,p in enumerate(f): im.paste(Image.open(p).convert('RGB').resize((w,h)),((i%2)*w,i//2*h))
im.save(sys.argv[1])
