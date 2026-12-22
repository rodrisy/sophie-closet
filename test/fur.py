"""Seamless pelts: hairs are noise smeared along a gently bending direction field, and each hair carries
the colour found at its root, so a spot's edge breaks up into hairs instead of being a drawn shape.

    python3 test/fur.py OUTDIR      needs numpy and Pillow

writes fur-cheetah.png, fur-deer.png and fur.json, whose contents are the FUR table in index.html."""
import numpy as np, base64, io, json, sys
from PIL import Image
S=sys.argv[1].rstrip('/')+'/'
N=640; Y,X=np.mgrid[0:N,0:N].astype(np.float32); TAU=2*np.pi
def smooth(rng,octs,amp=.55):                       # periodic low noise, -1..1
    o=np.zeros((N,N),np.float32); a=1
    for f in octs:
        for _ in range(5):
            kx,ky=rng.integers(-f,f+1,2); o+=a*np.cos(TAU*(kx*X+ky*Y)/N+rng.uniform(0,TAU))
        a*=amp
    return o/np.abs(o).max()
def smear(img,th,L):                                 # along the hair, both ways
    acc=img.copy(); dx,dy=np.cos(th),np.sin(th)
    for s in (1,-1):
        x,y=X.copy(),Y.copy()
        for k in range(1,L):
            xi=np.rint(x).astype(int)%N; yi=np.rint(y).astype(int)%N
            x+=s*dx[yi,xi]; y+=s*dy[yi,xi]; acc+=img[np.rint(y).astype(int)%N,np.rint(x).astype(int)%N]
    acc-=acc.mean(); return acc/acc.std()
def spots(rng,gaps,size,wob,stretch,th):
    pts=[]
    for gap,(lo,hi) in zip(gaps,size):
        for _ in range(6000):
            p=rng.uniform(0,N,2)
            if all(np.hypot(min(abs(p[0]-q[0]),N-abs(p[0]-q[0])),min(abs(p[1]-q[1]),N-abs(p[1]-q[1])))>(gap+q[3])/2 for q in pts): pts.append((p[0],p[1],rng.uniform(lo,hi),gap))
    f=np.full((N,N),-9.,np.float32)                  # >0 inside
    for x,y,r,g in pts:
        dx=(X-x+N/2)%N-N/2; dy=(Y-y+N/2)%N-N/2; t=th[int(y)%N,int(x)%N]+rng.uniform(-.5,.5); s=rng.uniform(*stretch)
        u=(dx*np.cos(t)+dy*np.sin(t))/s; v=(-dx*np.sin(t)+dy*np.cos(t))*s; a=np.arctan2(v,u)
        rr=r*(1+wob*np.cos(2*a+rng.uniform(0,6))+wob*.8*np.cos(3*a+rng.uniform(0,6))+wob*.5*np.cos(5*a+rng.uniform(0,6)))
        f=np.maximum(f,1-np.hypot(u,v)/rr)
    return f
hexc=lambda h:np.array([int(h[i:i+2],16) for i in (1,3,5)],np.float32)
def pelt(kind):
    rng=np.random.default_rng(7 if kind=='cheetah' else 4)
    th=TAU/4+.34*smooth(rng,[1,2])+.22*smooth(rng,[5])
    fine=smear(rng.standard_normal((N,N)).astype(np.float32),th,6); long=smear(rng.standard_normal((N,N)).astype(np.float32),th,13)
    if kind=='cheetah': f=spots(rng,[60,35],[(18,24),(7,11)],.12,(.95,1.15),th); ink,ink2,lo,mid,hi='#17100c','#3a251a','#c58a4b','#dfab68','#f3d6a4'; reach=9
    else: f=spots(rng,[72,46],[(12,17),(6,9)],.10,(1.02,1.25),th); ink,ink2,lo,mid,hi='#fdf3e2','#dcb68d','#6b3417','#97532a','#c17c48'; reach=8
    off=long*reach*.5+fine*reach*.35                  # which way each hair pulls the colour
    fx=np.rint(X+np.cos(th)*off).astype(int)%N; fy=np.rint(Y+np.sin(th)*off).astype(int)%N
    k=np.clip(f[fy,fx]*9+.35,0,1)[...,None]
    h=np.clip(.5+.17*fine+.11*long+.13*smooth(rng,[1,2,3]),0,1)[...,None]
    g=np.where(h<.5,hexc(lo)+(hexc(mid)-hexc(lo))*h*2,hexc(mid)+(hexc(hi)-hexc(mid))*(h*2-1))
    c=hexc(ink2)+(hexc(ink)-hexc(ink2))*np.clip((1-h if kind=='cheetah' else h)*1.5+.05,0,1)
    return Image.fromarray(np.clip(g*(1-k)+c*k,0,255).astype(np.uint8))
out={}
for kind in ('cheetah','deer'):
    im=pelt(kind); im.save(S+f'fur-{kind}.png'); b=io.BytesIO(); im.save(b,'WEBP',quality=50,method=6); out[kind]='data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode(); print(kind,len(b.getvalue())//1024,'KB')
json.dump(out,open(S+'fur.json','w'))
