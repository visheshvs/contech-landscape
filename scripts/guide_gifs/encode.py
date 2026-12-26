import sys,json,glob,os
from PIL import Image,ImageChops
src,out=sys.argv[1],sys.argv[2];SIZE=(825,540)
for d in sorted(glob.glob(src+'/*/')):
    name=os.path.basename(d.rstrip('/'));t=json.load(open(d+'times.json'));fs=sorted(glob.glob(d+'*.png'))
    frames=[];durs=[]
    for i,f in enumerate(fs):
        im=Image.open(f).convert('RGB').resize(SIZE,Image.LANCZOS);dur=t[i+1]-t[i]
        if frames:
            bb=ImageChops.difference(im,frames[-1]).getbbox()
            big=bb and (bb[2]-bb[0])*(bb[3]-bb[1])>.45*SIZE[0]*SIZE[1]
            if not bb or (big and durs[-1]<170 and i<len(fs)-1):durs[-1]+=dur;continue
        frames.append(im);durs.append(dur)
    durs[-1]=2200;durs=[max(40,round(x/10)*10) for x in durs]
    k=max(1,len(frames)//10);strip=Image.new('RGB',(SIZE[0],SIZE[1]*len(frames[::k])))
    for j,im in enumerate(frames[::k]):strip.paste(im,(0,j*SIZE[1]))
    pal=strip.quantize(int(os.environ.get('COLORS','80')),method=Image.MEDIANCUT)
    q=[im.quantize(palette=pal,dither=Image.NONE) for im in frames]
    q[0].save(f'{out}/{name}.gif',save_all=True,append_images=q[1:],duration=durs,loop=0,optimize=False)
    frames[-1].save(f'{out}/{name}.jpg',quality=82,optimize=True)
    print(name,len(frames),'frames',sum(durs)/1000,'s',os.path.getsize(f'{out}/{name}.gif')//1024,'KB')
