"""Cuts her face out of photos, for the paper mask the mannequin wears. Second of two steps:

    node test/face.mjs assets/sophie/found.json photo.png photo.png ...
    python3 test/face.py assets/sophie/found.json assets/sophie/your-face.json

Every photo becomes one mask. The photo itself is not touched: no smoothing, no relighting, no reshaping. It is only
turned until her eyes are level, brought to one size, and cut along the edge of her face with a thin border of paper.
The result is a closet file. Photos and results stay in assets/, which git ignores. Needs numpy and Pillow.
"""
import sys, json, math, io, base64, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H, EYE = .180, .230, .098        # the sheet in metres, and how far down it her eyes are: the app reads these from the file
PX = 4000                           # pixels per metre
FACE = .0398                        # her size: how far the points below lie from their middle, on average
PAPER = .0022                       # the white border
OVAL = [10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109]
FIRM = [33,133,362,263,168,6,197,195,5,4,1,2,98,327,151,9,234,454]       # these don't move when she talks or smiles

def smooth(P, n=16):                # a rounded line through the points, so the edge has no corners
    out = []
    for i in range(len(P)):
        a, b, c, d = P[i-1], P[i], P[(i+1) % len(P)], P[(i+2) % len(P)]
        for t in np.arange(n)/n: out.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return np.array(out)

def scissors(E):                    # nobody cuts right along the skin: round the forehead up to her hair, and leave a little all round
    P = sorted(map(tuple, E)); half = lambda Q: [q for q in _hull(Q)][:-1]
    E = smooth(np.array(half(P)+half(P[::-1])), 6); mid = (E[:,0].min()+E[:,0].max())/2; r = np.ptp(E[:,0])/2; mm = PX/1000
    x = (E[:,0]-mid)/r; up = np.clip(-E[:,1]/(-E[:,1].min()), 0, 1)
    E[:,1] -= up*np.sqrt(np.clip(1-(x*.93)**2, 0, 1))*17*mm-up*5*mm
    E[:,0] = mid+x*(r+1.5*mm)
    E[:,1] += (E[:,1] > 0)*np.clip(E[:,1]/(60*mm), 0, 1)*2*mm
    return E

def _hull(P):
    out = []
    for p in P:
        while len(out) > 1 and (out[-1][0]-out[-2][0])*(p[1]-out[-2][1])-(out[-1][1]-out[-2][1])*(p[0]-out[-2][0]) <= 0: out.pop()
        out.append(p)
    return out

def mask(photo):
    L = np.array(photo['p']); firm = L[FIRM]
    size = np.sqrt(((firm-firm.mean(0))**2).sum(1)).mean()/FACE/PX                   # photo pixels in one of ours
    a, b = L[[33,133],:2].mean(0), L[[362,263],:2].mean(0); t = math.atan2(*(b-a)[::-1]); c, s = math.cos(t)*size, math.sin(t)*size
    turn = np.array([[c,-s],[s,c]]); w, h = round(W*PX), round(H*PX)
    edge = (L[OVAL,:2]-(a+b)/2) @ np.linalg.inv(turn).T                              # level, eyes at 0
    edge = scissors(edge)
    off = np.array([w/2-(edge[:,0].min()+edge[:,0].max())/2, EYE*PX])                # her face in the middle of the sheet
    x, y = (a+b)/2-turn @ off
    im = Image.open(photo['file']).convert('RGB').transform((w,h), Image.AFFINE, (c,-s,x,s,c,y), Image.BICUBIC)
    big = Image.new('L', (w*2,h*2)); ImageDraw.Draw(big).polygon([tuple(q) for q in smooth((edge+off)[::4], 8)*2], fill=255)
    cut = big.resize((w,h), Image.LANCZOS)
    k = 2*round(PAPER*PX)+1; sheet = big.filter(ImageFilter.GaussianBlur(5)).point(lambda v:255*(v>127)).resize((w,h), Image.LANCZOS)
    for _ in range(PASSES := 3): sheet = sheet.filter(ImageFilter.MaxFilter(2*round((k-1)/2/PASSES)+1))
    sheet = sheet.filter(ImageFilter.GaussianBlur(1.6)).point(lambda v:max(0,min(255,int((v-127)*3+127))))
    out = Image.composite(im, Image.new('RGB', (w,h), '#fbfaf7'), cut); out.putalpha(sheet)
    return out

if __name__ == '__main__':
    src, dst = sys.argv[1:3]; tex = []
    for p in json.load(open(src))['photos']:
        b = io.BytesIO(); mask(p).save(b, 'WEBP', quality=88, method=6); tex.append('data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode())
    json.dump(dict(app='sophie-closet', v=1, state=dict(face=dict(v=3, w=W, h=H, eye=EYE, tex=tex))), open(dst,'w'))
    print(len(tex), 'masks, saved', dst, os.path.getsize(dst)//1000, 'kB')
