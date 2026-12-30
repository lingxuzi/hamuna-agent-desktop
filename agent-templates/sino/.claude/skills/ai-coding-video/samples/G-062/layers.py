"""把放大 4 倍的底图（sr.png）拆成几层、补好被挡住的地方；素材已生成在 assets/，出片不需要再跑
用法：python3 layers.py <放大 4 倍的底图> <原底图>；放大用的是 Real-ESRGAN"""
import numpy as np, cv2, sys
from pathlib import Path
S=4
sr=cv2.imread(sys.argv[1]); lo=cv2.imread(sys.argv[2])
A=str(Path(__file__).resolve().parent/'assets')+'/'
def M(polys,feather=1.6,grow=0,ell=[]):
    m=np.zeros((4096,4096),np.uint8)
    for p in polys: cv2.fillPoly(m,[np.int32(np.array(p,float)*S)],255,cv2.LINE_AA)
    for (cx,cy,rx,ry) in ell: cv2.ellipse(m,(int(cx*S),int(cy*S)),(int(rx*S),int(ry*S)),0,0,360,255,-1,cv2.LINE_AA)
    if grow: m=cv2.dilate(m,np.ones((grow*2+1,)*2,np.uint8)) if grow>0 else cv2.erode(m,np.ones((-grow*2+1,)*2,np.uint8))
    return cv2.GaussianBlur(m,(0,0),feather) if feather else m
stall=[[(238,391),(258,385),(318,346),(330,330),(345,330),(380,335),(480,338),(600,334),(690,328),(700,335),(699,344),(735,379),(763,390),(763,402),(747,408),(741,438),(736,424),(706,433),(685,480),(695,529),(689,546),(676,546),(675,618),(700,626),(700,643),(690,643),(692,690),(716,690),(716,700),(712,758),(700,765),(701,781),(690,780),(684,766),(340,766),(322,762),(316,779),(305,777),(309,758),(296,756),(291,699),(318,690),(319,643),(304,641),(304,627),(330,611),(338,560),(334,497),(316,452),(303,428),(298,457),(288,444),(270,430),(255,436),(253,405),(238,404)]]
top=[[(409,691),(601,691),(626,732.5),(379,732.5)]]
under=[[(379,731),(626,731),(626,742),(608,744),(607,862),(588,862),(587,762),(586,762),(586,824),(573,824),(572,762),(433,762),(433,820),(420,820),(420,762),(416,762),(412,861),(399,861),(399,744),(380,743)]]
bowlb=[[(459,684),(461,692),(470,706),(485,718),(488,722),(500,724),(520,724),(530,721),(534,717),(549,705),(558,692),(560,684)],[(533,690),(536,682),(545,670),(553,662),(561,660),(567,663),(565,667),(558,669),(548,682),(541,692)]]
bE=[(509.5,685,50.3,18)]
stool=[[(461,781),(478,775),(493,771),(540,781),(546,790),(559,875),(552,881),(546,867),(524,876),(524,901),(512,905),(497,901),(496,881),(470,870),(456,871),(452,889),(440,882),(446,852),(454,792)]]
bulb=[[(507,379),(511,379),(511.5,424),(515,430),(516,438),(520,446),(520,455),(515,462),(504,462),(499,455),(499,446),(503,438),(504,430),(507,424)]]
def fill(img,m,r=5):   # 低分辨率修补，再放大贴回
    k=(cv2.resize(m,(1024,1024),interpolation=cv2.INTER_AREA)>4).astype(np.uint8)*255
    k=cv2.dilate(k,np.ones((5,5),np.uint8))
    f=cv2.inpaint(cv2.resize(img,(1024,1024),interpolation=cv2.INTER_AREA),k,r,cv2.INPAINT_TELEA)
    f=cv2.resize(f,(4096,4096),interpolation=cv2.INTER_CUBIC).astype(float)
    n=cv2.GaussianBlur(np.random.default_rng(3).normal(0,1,(1024,1024)),(0,0),1.2);n=cv2.resize(n,(4096,4096),interpolation=cv2.INTER_CUBIC)
    f=f*(1+n[...,None]*.12)
    a=cv2.GaussianBlur(cv2.resize(k,(4096,4096)),(0,0),4)[...,None]/255.
    return np.clip(img*(1-a)+f*a,0,255).astype(np.uint8)
def save(n,img,m,x0,y0,x1,y1):
    c=np.dstack([img,m])[y0*S:y1*S,x0*S:x1*S]
    cv2.imwrite(A+n+'.webp',c,[cv2.IMWRITE_WEBP_QUALITY,94])
    cv2.imwrite(n+'_v.jpg',cv2.resize((c[...,:3]*(c[...,3:]/255.)+np.array([90,0,90])*(1-c[...,3:]/255.)).astype(np.uint8),None,fx=.4,fy=.4,interpolation=cv2.INTER_AREA))
Bw=M(bowlb,ell=bE); T=M(top+under); St=M(stool); front=np.maximum(np.maximum(Bw,T),St)
clean=fill(sr,front)
rng=np.random.default_rng(5)
def paste(dst,src,x0,y0,x1,y1,f=10):
    a=np.zeros((4096,4096),np.float32);a[y0*S:y1*S,x0*S:x1*S]=1;a=cv2.GaussianBlur(a,(0,0),f)[...,None]
    return (dst*(1-a)+src*a).astype(np.uint8)
# 桌子底下：每一行从左右两侧没被挡住的地面、摊板取样，左右过渡
A0,A1=396,611; n=(A1-A0)*S; src=clean.copy(); u=np.linspace(0,1,n)[None,:,None]; u=u*u*(3-2*u)
W_=60*S; tri=lambda k:np.abs((k+W_)%(2*W_)-W_)
k=np.arange(n); L=sr[:,A0*S-6*S-tri(k)//4]; Rr=sr[:,A1*S+6*S+tri(k[::-1])//4]
src[:,A0*S:A1*S]=L*(1-u)+Rr*u
clean=paste(clean,src,A0+1,744,A1-1,899,8)
# 碗后面的围裙下摆：往下镜像延长
src=clean.copy(); src[659*S:694*S]=sr[624*S:659*S][::-1]
clean=paste(clean,src,466,661,568,692,8)
cv2.imwrite(A+'base.jpg',clean,[cv2.IMWRITE_JPEG_QUALITY,92])
Lb=M(bulb,feather=2.2); st2=fill(clean,Lb,8)
save('stall',st2,M(stall),232,324,768,784)
save('bulb',sr,Lb,492,374,528,468)
tb=fill(sr,np.maximum(Bw,St),4); save('table',tb,T,376,688,630,866)
save('bowl',sr,Bw,456,656,570,728)
save('stool',sr,St,436,768,562,908)
