# 海陆掩膜：取自共用底图（NASA Blue Marble），按蓝色判断海洋，去掉零碎点
import numpy as np, sys
from PIL import Image, ImageFilter
im=np.asarray(Image.open(sys.argv[1]).convert('RGB').resize((2048,1024),Image.BOX)).astype(int)
r,g,b=im[...,0],im[...,1],im[...,2]
land=~(((b-r)>14)&(r<110)); land[1024*172//180:]=True
from collections import deque
def comps(m,n):  # 去掉面积小于 n 的连通块
    h,w=m.shape; seen=np.zeros_like(m); 
    for y,x in zip(*np.nonzero(m)):
        if seen[y,x]: continue
        q=[(y,x)]; seen[y,x]=True; k=0
        while k<len(q):
            a,c=q[k]; k+=1
            for dy,dx in ((1,0),(-1,0),(0,1),(0,-1)):
                p,s=a+dy,(c+dx)%w
                if 0<=p<h and m[p,s] and not seen[p,s]: seen[p,s]=True; q.append((p,s))
        if len(q)<n:
            for a,c in q: m[a,c]=False
    return m
land=comps(land,10); land=~comps(~land,60)
Image.fromarray(land.astype('u1')*255).convert('1').save(sys.argv[2],optimize=True)
