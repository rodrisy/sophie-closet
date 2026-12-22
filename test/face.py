"""Turns the faces test/face.mjs found into a closet file holding one face for the mannequin (state.face).
Shape: every photo turned to face forward, brought to one size and averaged, so no lens sets her proportions.
Picture: the first photo, wrapped round a cylinder, with the lamp's colour and its light and dark evened out.
    python3 test/face.py found.json your-face.json"""
import sys, json, base64, io, numpy as np
from PIL import Image, ImageDraw
F=json.load(open(sys.argv[1])); PH=F['photos']; TRI=np.array(F['tri']).reshape(-1,3); L=np.array([.2126,.7152,.0722])
b=[p['b'] for p in PH]; blink=lambda q:(q['eyeBlinkLeft']+q['eyeBlinkRight'])/2
USE=[i for i in range(len(PH)) if i==0 or blink(b[i])<.2]                                 # not the blinking ones
CALM=[i for i in USE if b[i]['mouthPucker']<.2 and b[i]['jawOpen']<.03]                   # mouth at rest
P={}
for k in USE:
    r=PH[k]; p=np.array(r['p'])*[1,-1,-1]; m=np.array(r['m']).reshape(4,4).T[:3,:3]; u,_,v=np.linalg.svd(m); P[k]=(p-p.mean(0))@(u@v)
def fit(a,b,w=None):                                                                    # a onto b: turn, scale, shift
    ca,cb=a.mean(0),b.mean(0); u,s,v=np.linalg.svd((a-ca).T@(b-cb)); d=np.sign(np.linalg.det(u@v)); S=np.diag([1,1,d]); q=u@S@v
    return (a-ca)@q*((s*[1,1,d]).sum()/((a-ca)**2).sum())+cb
M=P[0].copy()
for _ in range(12):
    A={k:fit(P[k],M) for k in USE}; n=np.mean(list(A.values()),0); M=n
calm=np.mean([A[k] for k in CALM],0)
lips=[61,146,91,181,84,17,314,405,321,375,291,409,270,269,267,0,37,39,40,185,78,95,88,178,87,14,317,402,318,324,308,415,310,311,312,13,82,81,80,191]
c=calm[lips].mean(0); d=np.linalg.norm((M-c)*[1,1,.5],axis=1); s=np.linalg.norm(M[61]-M[291]); w=np.clip(1.6-d/s*1.1,0,1)[:,None]
M=M*(1-w)+calm*w
e=lambda i,j:(M[i]+M[j])/2
r,l=e(33,133),e(263,362)
ax=(l-r)/np.linalg.norm(l-r); up=np.array([0,1,0]); up=up-ax*(up@ax); up/=np.linalg.norm(up); B=np.stack([ax,up,np.cross(ax,up)],1)
V=(M-(r+l)/2)@B*(63/np.linalg.norm(l-r))                                                 # millimetres from the eye line
V[:,0]-=(V[10,0]+V[152,0]+V[1,0]*0)/2*.5
print(len(USE),'photos for the shape,',len(CALM),'for the mouth')
Z=71.; TOP,BOT=72.,-126.; N=1024                                                         # mm; the axis is the middle of the head
OVAL=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109]
EYES=[[33,7,163,144,145,153,154,155,133,173,157,158,159,160,161,246],[263,249,390,373,374,380,381,382,362,398,384,385,386,387,388,466]]
MOUTH=[78,95,88,178,87,14,317,402,318,324,308,415,310,311,312,13,82,81,80,191]
def middle(A,lift=0):                                                                    # the finder leaves eyes and mouth open: close each from its middle
    c=[A[q].mean(0) for q in EYES+[MOUTH]]
    if lift: c[0][2]+=lift; c[1][2]+=lift; c[2][2]-=1
    return np.vstack([A]+c)
n0=len(V); V=middle(V,3.2); TRI=np.vstack([TRI]+[[[q[i],q[(i+1)%len(q)],n0+k] for i in range(len(q))] for k,q in enumerate(EYES+[MOUTH])])
FEAT=[[61,146,91,181,84,17,314,405,321,375,291,409,270,269,267,0,37,39,40,185],[33,7,163,144,145,153,154,155,133,173,157,158,159,160,161,246],[263,249,390,373,374,380,381,382,362,398,384,385,386,387,388,466],
 [70,63,105,66,107,55,65,52,53,46],[300,293,334,296,336,285,295,282,283,276],[98,97,2,326,327,294,278,344,440,275,4,45,220,115,48,64]]
x,y,z=V[:,0],V[:,1],V[:,2]+Z; rad=np.hypot(x,z); U=(np.arctan2(x,z)/np.pi+.5)*N; W=(TOP-y)/(TOP-BOT)*N
def raster(vals,n=N):
    out=np.zeros((n,n,vals.shape[1])); hit=np.zeros((n,n),bool); k=n/N
    for a,b,c in TRI:
        px,py=U[[a,b,c]]*k,W[[a,b,c]]*k; x0,x1=int(max(0,px.min())),int(min(n-1,px.max()+1)); y0,y1=int(max(0,py.min())),int(min(n-1,py.max()+1))
        X,Y=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5); d=(py[1]-py[2])*(px[0]-px[2])+(px[2]-px[1])*(py[0]-py[2])
        if abs(d)<1e-9: continue
        w0=((py[1]-py[2])*(X-px[2])+(px[2]-px[1])*(Y-py[2]))/d; w1=((py[2]-py[0])*(X-px[2])+(px[0]-px[2])*(Y-py[2]))/d; w2=1-w0-w1; m=(w0>=-1e-6)&(w1>=-1e-6)&(w2>=-1e-6)
        out[y0:y1+1,x0:x1+1][m]=(w0[...,None]*vals[a]+w1[...,None]*vals[b]+w2[...,None]*vals[c])[m]; hit[y0:y1+1,x0:x1+1]|=m
    return out,hit
def blur(a,s):
    r=int(s*2.6)+1; k=np.exp(-.5*(np.arange(-r,r+1)/s)**2); k/=k.sum(); a=a.reshape(a.shape[0],a.shape[1],-1)
    f=lambda q:np.stack([np.apply_along_axis(lambda v:np.convolve(v,k,'same'),0,q[...,i]) for i in range(q.shape[2])],-1)
    return f(f(a).transpose(1,0,2)).transpose(1,0,2)
def poly(ids,n=N):
    im=Image.new('L',(n,n)); ImageDraw.Draw(im).polygon([(U[i]*n/N,W[i]*n/N) for i in ids],fill=255); return np.asarray(im)/255.
def small(a,n): return np.asarray(Image.fromarray(a.astype(np.float32)).resize((n,n),Image.BOX))
def big(a): return np.stack([np.asarray(Image.fromarray(a[...,i].astype(np.float32)).resize((N,N),Image.BICUBIC)) for i in range(a.shape[2])],-1)
# --- the picture
ph=np.asarray(Image.open(PH[0]['file']).convert('RGB')).astype(float)/255; lin=np.where(ph<=.04045,ph/12.92,((ph+.055)/1.055)**2.4)
P=middle(np.array(PH[0]['p'])[:,:2]); at,hit=raster(P); X=np.clip(at[...,0]-.5,0,lin.shape[1]-2); Y=np.clip(at[...,1]-.5,0,lin.shape[0]-2); i,j=X.astype(int),Y.astype(int); fx,fy=(X-i)[...,None],(Y-j)[...,None]
tex=(lin[j,i]*(1-fx)+lin[j,i+1]*fx)*(1-fy)+(lin[j+1,i]*(1-fx)+lin[j+1,i+1]*fx)*fy
S=256; feat=np.max([poly(f,S) for f in FEAT],0); feat=(blur(feat,3)[...,0]>.08).astype(float); oval=poly(OVAL,S); inner=(blur(oval,5)[...,0]>.93).astype(float)
skin=inner*(1-feat); t=np.stack([small(tex[...,c],S) for c in range(3)],-1); lum=t@[.2126,.7152,.0722]; ref=np.median(lum[skin>0]); skin=skin*(lum>ref*.45)
mean=(t*skin[...,None]).sum((0,1))/skin.sum(); s=15
low=blur(t*skin[...,None],s)/np.maximum(blur(skin,s),1e-4); k=np.clip(blur(skin,s),0,.02)/.02; low=low*k+mean*(1-k)
wide=blur(t*skin[...,None],34)/np.maximum(blur(skin,34),1e-4); low=wide*((low@L)/(wide@L))[...,None]      # light evened closely, colour only broadly
hexv=np.array([0xe8,0xbf,0xa5])/255; SK=np.where(hexv<=.04045,hexv/12.92,((hexv+.055)/1.055)**2.4)
gain=(SK/big(low))**.88*(SK/mean)**.12
# eyes and brows: the lamp hardly tints what is dark or shiny, so correct their colour by half, and smooth its speckle
em=big(np.clip(blur(np.max([poly(f,S) for f in FEAT[1:5]],0),2.6)*2.2,0,1))[...,:1]; yg=(gain@L)[...,None]; gain=gain*(1-em)+yg*(gain/yg)**.5*em
out=np.clip(tex*gain,0,1); yy=(out@L)[...,None]; hs=blur(out,3.2)/np.maximum(blur(yy,3.2),1e-4); hs=hs*.8+.2; out=np.clip(out*(1-em)+yy*(out/np.maximum(yy,1e-4)*.35+hs*.65)*em,0,1)
br=big(np.clip(blur(np.max([poly(f,S) for f in FEAT[3:5]],0),2.2)*1.6,0,1))[...,:1]; hair=np.array([.115,.068,.044]); hair=hair/(hair@L); yy=(out@L)[...,None]; dark=np.clip((.42-yy)/.25,0,1)*br; out=out*(1-dark*.8)+yy*hair*dark*.8
bs=big(np.clip(blur(np.max([poly(f,S) for f in FEAT[3:5]],0),5)*3,0,1))[...,:1]*(1-dark); yy=np.minimum((out@L)[...,None],(SK@L)*1.12); out=out*(1-bs*.85)+yy*(SK/(SK@L))*bs*.85       # the skin round her brows is skin
soft=big(blur(feat,2.2))[...,:1]; soft=np.clip(soft*1.6,0,1); y1=(out@L)[...,None]; hue=out/np.maximum(y1,1e-4); flat=hue*(1-.8)+(SK/(SK@L))*.8                # skin keeps its light and dark, and loses the lamp's stray tints
y2=np.where(y1>0,(SK@L)*(np.maximum(y1,1e-4)/(SK@L))**.8,0); out=np.clip(out*soft+(flat*y2)*(1-soft),0,1)
print('skin in the photo',(np.clip(mean,0,1)**(1/2.2)*255).round(),'-> hers on the mannequin',(SK**(1/2.2)*255).round())
# evening out the light also thins her makeup: give lashes, liner and lips their depth back, and her cheeks their blush
def deeper(rgb,ids,spread,reach,by,sat):
    q=big(np.clip(blur(np.max([poly(FEAT[i],S) for i in ids],0),spread)*2.4,0,1))[...,:1]; y=np.maximum((rgb@L)[...,None],1e-4); base=np.maximum(big(blur(small(y[...,0],S),reach)),1e-4)
    y2=np.where(y<base,base*(y/base)**by,y); hue=rgb/y; return rgb*(1-q)+np.clip(y2*(1+(hue-1)*sat),0,1)*q
out=deeper(out,[1,2],5.5,9,1.38,1.05); out=deeper(out,[0],1.5,9,1.18,1.14)
gy,gx=np.mgrid[0:N,0:N]; rose=np.array([.63,.17,.13])
for c in (50,280): q=.17*np.exp(-.5*(((gx-U[c])/62)**2+((gy-W[c]+(gx-U[c])*(.35 if U[c]>N/2 else -.35))/40)**2))[...,None]; out=out*(1-q)+rose*q
a=big(np.clip((blur(oval,14)-.50)/.42,0,1))[...,0]; a=a*a*(3-2*a)*hit; ang=np.abs((np.arange(N)+.5)/N-.5)*180; side=np.clip((59-ang)/15,0,1); a=a*side*side*(3-2*side)       # before her hair starts
rgb=np.where(hit[...,None],out,SK); srgb=np.where(rgb<=.0031308,rgb*12.92,1.055*rgb**(1/2.4)-.055)
im=Image.fromarray((np.dstack([srgb,np.clip(a,0,1)])*255).round().astype(np.uint8),'RGBA'); b=io.BytesIO(); im.save(b,'WEBP',quality=88,method=6)
# --- how far out, on a coarser grid
G=160; r,h=raster(rad[:,None],G); r=r[...,0]; m=h.astype(float)
for _ in range(60):                                                                      # carry the edge outward so nothing falls off a cliff
    g=blur(r*m,1.2)[...,0]/np.maximum(blur(m,1.2)[...,0],1e-6); n=(m==0)&(blur(m,1.2)[...,0]>1e-3); r=np.where(n,g,r); m=np.where(n,1,m)
r=blur(r,.7)[...,0]; w=np.clip((blur(poly(OVAL,G),8)[...,0]-.42)/.50,0,1); w=w*w*(3-2*w)
q=np.round(np.clip(r,0,130)*400).astype('<u2'); ww=np.round(w*255).astype(np.uint8)
face=dict(v=1,eye=[TOP/1000,BOT/1000],n=G,r=base64.b64encode(q.tobytes()).decode(),w=base64.b64encode(ww.tobytes()).decode(),tex='data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode())
json.dump({'app':'sophie-closet','v':1,'state':{'face':face}},open(sys.argv[2],'w')); print('saved',sys.argv[2],len(json.dumps(face))//1000,'kB')
