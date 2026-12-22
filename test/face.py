"""Turns the faces test/face.mjs found into a closet file holding the mannequin's faces (state.face).
Shape: every photo turned to face forward, brought to one size and averaged, so no lens sets her proportions.
Pictures: the first ten photos (or as many as asked), each wrapped round a cylinder, with the lamp's colour and its light
and dark evened out. They all sit on the one shape, so the app only has to swap the picture.
    python3 test/face.py found.json your-face.json [how many]"""
import sys, json, base64, io, numpy as np
from multiprocessing import Pool
from PIL import Image, ImageDraw
F=json.load(open(sys.argv[1])); PH=F['photos']; HOW=min(len(PH),int(sys.argv[3]) if len(sys.argv)>3 else 10)
TRI=np.array(F['tri']).reshape(-1,3); L=np.array([.2126,.7152,.0722])
OVAL=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109]
EYES=[[33,7,163,144,145,153,154,155,133,173,157,158,159,160,161,246],[263,249,390,373,374,380,381,382,362,398,384,385,386,387,388,466]]
MOUTH=[78,95,88,178,87,14,317,402,318,324,308,415,310,311,312,13,82,81,80,191]
LIPS=[61,146,91,181,84,17,314,405,321,375,291,409,270,269,267,0,37,39,40,185]
BROWS=[[70,63,105,66,107,55,65,52,53,46],[300,293,334,296,336,285,295,282,283,276]]
NOSE=[98,97,2,326,327,294,278,344,440,275,4,45,220,115,48,64]
FEAT=[LIPS]+EYES+BROWS+[NOSE]
Z=71.; TOP,BOT=72.,-126.; N=1024; S=256; G=160; OUT=768                                 # mm; the axis is the middle of the head
to_lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4); to_srgb=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.maximum(c,1e-9)**(1/2.4)-.055)
SK=to_lin(np.array([0xe8,0xbf,0xa5])/255)                                               # SKIN in index.html
smooth=lambda t:t*t*(3-2*t)

# --- her shape, in millimetres from the eye line
b=[p['b'] for p in PH]; blink=lambda q:(q['eyeBlinkLeft']+q['eyeBlinkRight'])/2
USE=[i for i in range(len(PH)) if i==0 or blink(b[i])<.2]                                # not the blinking ones
CALM=[i for i in USE if b[i]['mouthPucker']<.2 and b[i]['jawOpen']<.03]                  # mouth at rest
P={}
for k in range(len(PH)):
    p=np.array(PH[k]['p'])*[1,-1,-1]; m=np.array(PH[k]['m']).reshape(4,4).T[:3,:3]; u,_,v=np.linalg.svd(m); P[k]=(p-p.mean(0))@(u@v)
def fit(a,b,on=slice(None)):                                                             # a onto b: turn, scale, shift
    ca,cb=a[on].mean(0),b[on].mean(0); u,s,v=np.linalg.svd((a[on]-ca).T@(b[on]-cb)); d=np.sign(np.linalg.det(u@v)); q=u@np.diag([1,1,d])@v
    return (a-ca)@q*((s*[1,1,d]).sum()/((a[on]-ca)**2).sum())+cb
M=P[0].copy()
for _ in range(12): M=np.mean([fit(P[k],M) for k in USE],0)
calm=np.mean([fit(P[k],M) for k in CALM],0); c=calm[LIPS+MOUTH].mean(0); d=np.linalg.norm((M-c)*[1,1,.5],axis=1); w=np.clip(1.6-d/np.linalg.norm(M[61]-M[291])*1.1,0,1)[:,None]; M=M*(1-w)+calm*w
e=lambda i,j:(M[i]+M[j])/2
r0,l0=e(33,133),e(263,362); ax=(l0-r0)/np.linalg.norm(l0-r0); up=np.array([0,1,0]); up=up-ax*(up@ax); up/=np.linalg.norm(up); B=np.stack([ax,up,np.cross(ax,up)],1); K=63/np.linalg.norm(l0-r0)
mm=lambda A:(A-(r0+l0)/2)@B*K
V=mm(M); mid=(V[10,0]+V[152,0])/4; V[:,0]-=mid
STILL=[33,133,362,263,168,6,197,195,5,4,1,2,98,327,234,454,10,109,338,127,356]           # what doesn't move when she talks

def middle(A,lift=0):                                                                    # the finder leaves eyes and mouth open: close each from its middle
    c=[A[q].mean(0) for q in EYES+[MOUTH]]
    if lift: c[0][2]+=lift; c[1][2]+=lift; c[2][2]-=1
    return np.vstack([A]+c)
TRI=np.vstack([TRI]+[[[q[i],q[(i+1)%len(q)],len(V)+k] for i in range(len(q))] for k,q in enumerate(EYES+[MOUTH])])
class Map:                                                                               # a face laid out flat: across is the angle, down is the height
    def __init__(s,V): s.x,s.y,s.z=V[:,0],V[:,1],V[:,2]+Z; s.rad=np.hypot(s.x,s.z); s.U=(np.arctan2(s.x,s.z)/np.pi+.5)*N; s.W=(TOP-s.y)/(TOP-BOT)*N
    def raster(s,vals,n=N,per=None):
        out=np.zeros((n,n,vals.shape[1])); hit=np.zeros((n,n),bool); flat=np.zeros((n,n)); k=n/N
        for t,(a,b,c) in enumerate(TRI):
            px,py=s.U[[a,b,c]]*k,s.W[[a,b,c]]*k; x0,x1=int(max(0,px.min())),int(min(n-1,px.max()+1)); y0,y1=int(max(0,py.min())),int(min(n-1,py.max()+1))
            X,Y=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5); d=(py[1]-py[2])*(px[0]-px[2])+(px[2]-px[1])*(py[0]-py[2])
            if abs(d)<1e-9: continue
            w0=((py[1]-py[2])*(X-px[2])+(px[2]-px[1])*(Y-py[2]))/d; w1=((py[2]-py[0])*(X-px[2])+(px[0]-px[2])*(Y-py[2]))/d; w2=1-w0-w1; m=(w0>=-1e-6)&(w1>=-1e-6)&(w2>=-1e-6)
            out[y0:y1+1,x0:x1+1][m]=(w0[...,None]*vals[a]+w1[...,None]*vals[b]+w2[...,None]*vals[c])[m]; hit[y0:y1+1,x0:x1+1]|=m
            if per is not None: q=vals[[a,b,c]]; flat[y0:y1+1,x0:x1+1][m]=((q[1,0]-q[0,0])*(q[2,1]-q[0,1])-(q[1,1]-q[0,1])*(q[2,0]-q[0,0]))/abs(d)*per
        return (out,hit) if per is None else (out,hit,flat)
    def poly(s,ids,n=N): im=Image.new('L',(n,n)); ImageDraw.Draw(im).polygon([(s.U[i]*n/N,s.W[i]*n/N) for i in ids],fill=255); return np.asarray(im)/255.
def blur(a,s):
    r=int(s*2.6)+1; k=np.exp(-.5*(np.arange(-r,r+1)/s)**2); k/=k.sum(); a=a.reshape(a.shape[0],a.shape[1],-1)
    def one(q): p=np.pad(q,((r,r),(0,0),(0,0))); return sum(k[i]*p[i:i+q.shape[0]] for i in range(2*r+1))
    return one(one(a).transpose(1,0,2)).transpose(1,0,2)
small=lambda a,n:np.asarray(Image.fromarray(a.astype(np.float32)).resize((n,n),Image.BOX))
big=lambda a:np.stack([np.asarray(Image.fromarray(a[...,i].astype(np.float32)).resize((N,N),Image.BICUBIC)) for i in range(a.shape[2])],-1)

def picture(k):
    """One photo as skin, eyes and lips on her shape: linear colour, and how far to trust each spot (the side turned away is stretched)."""
    own=mm(fit(P[k],M,STILL)); own[:,0]-=mid; own[:,2]=V[:,2]; t=Map(middle(own,3.2)); R=PH[k]
    lin=to_lin(np.asarray(Image.open(R['file']).convert('RGB')).astype(float)/255)
    at,hit,face=t.raster(middle(np.array(R['p'])[:,:2]),per=1); face=np.abs(face); face=face/np.median(face[hit])
    X=np.clip(at[...,0]-.5,0,lin.shape[1]-2); Y=np.clip(at[...,1]-.5,0,lin.shape[0]-2); i,j=X.astype(int),Y.astype(int); fx,fy=(X-i)[...,None],(Y-j)[...,None]
    tex=(lin[j,i]*(1-fx)+lin[j,i+1]*fx)*(1-fy)+(lin[j+1,i]*(1-fx)+lin[j+1,i+1]*fx)*fy
    areas=lambda ids,s,by:big(np.clip(blur(np.max([t.poly(q,S) for q in ids],0),s)*by,0,1))[...,:1]
    feat=(blur(np.max([t.poly(f,S) for f in FEAT],0),3)[...,0]>.08).astype(float); inner=(blur(t.poly(OVAL,S),5)[...,0]>.93).astype(float)
    skin=inner*(1-feat); q=np.stack([small(tex[...,c],S) for c in range(3)],-1); lum=q@L; ref=np.median(lum[skin>0]); skin=skin*(lum>ref*(.6 if k else .45))
    mean=(q*skin[...,None]).sum((0,1))/skin.sum(); s=15
    low=blur(q*skin[...,None],s)/np.maximum(blur(skin,s),1e-4); f=np.clip(blur(skin,s),0,.02)/.02; low=low*f+mean*(1-f)
    wide=blur(q*skin[...,None],34)/np.maximum(blur(skin,34),1e-4); low=wide*((low@L)/(wide@L))[...,None]        # light evened closely, colour only broadly
    gain=(SK/np.maximum(big(low),1e-4))**.88*(SK/mean)**.12
    # eyes and brows: the lamp hardly tints what is dark or shiny, so correct their colour by half, and smooth its speckle
    em=areas(EYES+BROWS,2.6,2.2); yg=(gain@L)[...,None]; gain=gain*(1-em)+yg*(gain/yg)**.5*em
    out=np.clip(tex*gain,0,1); yy=(out@L)[...,None]; hs=blur(out,3.2)/np.maximum(blur(yy,3.2),1e-4); hs=hs*.8+.2; out=np.clip(out*(1-em)+yy*(out/np.maximum(yy,1e-4)*.35+hs*.65)*em,0,1)
    hair=np.array([.115,.068,.044]); hair=hair/(hair@L); yy=(out@L)[...,None]; dark=np.clip((.42-yy)/.25,0,1)*areas(BROWS,2.2,1.6); out=out*(1-dark*.8)+yy*hair*dark*.8
    bs=areas(BROWS,5,3)*(1-dark); yy=np.minimum((out@L)[...,None],(SK@L)*1.12); out=out*(1-bs*.85)+yy*(SK/(SK@L))*bs*.85       # the skin round her brows is skin
    # skin keeps its light and dark, and loses the lamp's stray tints
    soft=areas([LIPS]+EYES+BROWS,3.2,2.6); y1=(out@L)[...,None]; flat=out/np.maximum(y1,1e-4)*.2+SK/(SK@L)*.8
    out=np.clip(out*soft+flat*(SK@L)*(np.maximum(y1,1e-4)/(SK@L))**.8*(1-soft),0,1)
    # strands of hair at the sides: dark, and nowhere near her eye makeup, brows or lips
    if k:
        ang=np.abs((np.arange(N)+.5)/N-.5)*180; past=lambda a,w:np.clip((ang-a)/w,0,1)[None,:,None]; near=np.clip(areas(EYES,8,5)+areas(BROWS,3.5,3)+areas([LIPS],5,3)+areas([NOSE],4,3),0,1)
        dim=np.clip((SK@L*.78-(out@L)[...,None])/(SK@L*.2),0,1)*np.maximum(past(20,10)*(1-near),past(43,5)); dim=np.clip(big(blur(small(dim[...,0],S),2.4))[...,:1]*2.6,0,1); out=out*(1-dim)+SK*dim
    # evening out the light also thins her makeup: give lashes, liner and lips their depth back, and her cheeks their blush
    def deeper(rgb,ids,spread,reach,by,sat):
        q=areas(ids,spread,2.4); y=np.maximum((rgb@L)[...,None],1e-4); base=np.maximum(big(blur(small(y[...,0],S),reach)),1e-4)
        y2=np.where(y<base,base*(y/base)**by,y); return rgb*(1-q)+np.clip(y2*(1+(rgb/y-1)*sat),0,1)*q
    out=deeper(out,EYES,5.5,9,1.7 if k else 1.38,1.05); out=deeper(out,[LIPS],1.5,9,1.18,1.14)
    gy,gx=np.mgrid[0:N,0:N]; rose=np.array([.63,.17,.13])
    for c in (50,280): q=.17*np.exp(-.5*(((gx-t.U[c])/62)**2+((gy-t.W[c]+(gx-t.U[c])*(.35 if t.U[c]>N/2 else -.35))/40)**2))[...,None]; out=out*(1-q)+rose*q
    trust=np.clip((big(blur(small(np.where(hit,face,0),S),4))[...,0]-.10)/.22,0,1)*hit; return out,smooth(trust)[...,None],t

def finish(k):
    out,trust,t=picture(k)
    if k:
        first,_,t0=picture(0); out=out*trust+first*(1-trust)                             # the side turned away comes from the straight-on photo
        # and so do the colours of her eyes and lipstick, whatever the lamp or the flash did: this photo keeps its light, dark and expression
        area=lambda q,ids,s,by:big(np.clip(blur(np.max([q.poly(f,S) for f in ids],0),s)*by,0,1))[...,:1]; tint=lambda rgb:rgb/np.maximum((rgb@L)[...,None],.02)
        eyes=area(t,EYES,5,3); mouth=area(t,[MOUTH],.8,1.1); lips=area(t,[LIPS],1.1,1.1)*(1-mouth); y=(out@L)[...,None]
        lens=small(area(t0,EYES,.6,1)[...,0],S)>.5; iris=np.median(blur(tint(first),3)[::4,::4][lens],0); m=(small(area(t0,[LIPS],.6,1)[...,0],S)>.7)&(small(area(t0,[MOUTH],1.5,2)[...,0],S)<.2); stick=np.median(tint(first)[2::4,2::4][m],0)
        skin=SK/(SK@L); hue=tint(out); hue=hue*(1-eyes*.85)+(iris*.5+skin*.5)*eyes*.85; hue=hue*(1-lips*.55)+(stick*.75+skin*.25)*lips*.55; hue=hue*(1-mouth*.5)+(skin*.4+.6)*mouth*.5; out=np.clip(y*hue/(hue@L)[...,None],0,1)
    t=Map(middle(V,3.2)); _,hit=t.raster(np.zeros((len(V)+3,1)))
    a=smooth(big(np.clip((blur(t.poly(OVAL,S),14)-.50)/.42,0,1))[...,0])*hit; ang=np.abs((np.arange(N)+.5)/N-.5)*180; a=a*smooth(np.clip((59-ang)/15,0,1))    # before her hair starts
    im=Image.fromarray((np.dstack([to_srgb(np.where(hit[...,None],out,SK)),np.clip(a,0,1)])*255).round().clip(0,255).astype(np.uint8),'RGBA').resize((OUT,OUT),Image.LANCZOS)
    b=io.BytesIO(); im.save(b,'WEBP',quality=88,method=6); return 'data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()

if __name__=='__main__':
    # --- how far out her face comes, on a coarser grid
    t=Map(middle(V,3.2)); r,h=t.raster(t.rad[:,None],G); r=r[...,0]; m=h.astype(float)
    for _ in range(60):                                                                  # carry the edge outward so nothing falls off a cliff
        g=blur(r*m,1.2)[...,0]/np.maximum(blur(m,1.2)[...,0],1e-6); n=(m==0)&(blur(m,1.2)[...,0]>1e-3); r=np.where(n,g,r); m=np.where(n,1,m)
    r=blur(r,.7)[...,0]; w=smooth(np.clip((blur(t.poly(OVAL,G),8)[...,0]-.42)/.50,0,1)); b64=lambda a:base64.b64encode(a.tobytes()).decode()
    with Pool(4) as pool: tex=pool.map(finish,range(HOW))
    face=dict(v=2,eye=[TOP/1000,BOT/1000],n=G,r=b64(np.round(np.clip(r,0,130)*400).astype('<u2')),w=b64(np.round(w*255).astype(np.uint8)),tex=tex)
    json.dump({'app':'sophie-closet','v':1,'state':{'face':face}},open(sys.argv[2],'w'))
    print(len(USE),'photos for the shape,',len(CALM),'for the mouth,',HOW,'faces, saved',sys.argv[2],len(json.dumps(face))//1000,'kB')
