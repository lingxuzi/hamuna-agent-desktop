"""Generate an open-gate camera track, with one physical lens for both deliverables.
Requires the stereo Cycles pairs rendered by build_house.py, ffmpeg, C++17, numpy and OpenCV.
python3 motion.py --test     # one intermediate view per shot
python3 motion.py            # complete 30 fps camera track
"""
from pathlib import Path
import json, os, sys, ctypes, subprocess, time
os.environ['OPENCV_IO_ENABLE_OPENEXR']='1'
import numpy as np
import cv2

P=Path(__file__).resolve().parent
A=P/'assets'
O=P.parent/'out'/'t-review'/'T-044'
D=O/'render'
cuts=json.loads((A/'cameras.json').read_text())['cuts']
test='--test' in sys.argv
dll=O/('projection.dylib' if sys.platform=='darwin' else 'projection.so')
subprocess.run([os.environ.get('CXX','c++'),'-O3','-std=c++17','-shared','-fPIC','-pthread',str(P/'stereo.cpp'),'-o',str(dll)],check=True)
lib=ctypes.CDLL(str(dll))
B=np.ctypeslib.ndpointer(dtype=np.uint8,ndim=3,flags='C_CONTIGUOUS')
F=np.ctypeslib.ndpointer(dtype=np.float32,ndim=2,flags='C_CONTIGUOUS')
lib.stereo.argtypes=[B,B,F,F,ctypes.c_int,ctypes.c_int,ctypes.c_float,ctypes.c_float,B]
lib.stereo.restype=None
cv2.setNumThreads(4)
def view(key,eye,mm,width,baseline):
    rgb=cv2.imread(str(D/(key+eye+'.png')))
    depth=cv2.imread(str(D/(key+eye+'-depth.exr')),-1)
    if depth.ndim>2: depth=depth[:,:,0].copy()
    assert rgb.shape[:2]==depth.shape and rgb.shape[1]==width
    # Defocus hills behind the glazing without carrying the sash into the background.
    mask=(depth>7.9).astype(np.float32)
    night=key=='dusk'
    sigma=6 if night else 12
    soft=lambda x:cv2.GaussianBlur(x,(0,0),sigma)
    sky=soft(rgb*mask[:,:,None])/np.maximum(.001,soft(mask)[:,:,None])
    if not night:
        slope=np.linspace(.07,.30,depth.shape[0],dtype=np.float32)[:,None,None]
        sky=sky*(1.-slope)+np.array([250.,247.,239.])*slope+18.
    else:
        sky=sky*1.08
    mask=cv2.GaussianBlur(mask,(5,5),1.)[:,:,None]
    rgb=rgb*(1-mask)+sky*mask
    rgb=np.clip((rgb-130)*1.049+128,0,255).astype(np.uint8)
    disparity=abs(baseline)*width*mm/36/np.maximum(.1,depth)
    return np.ascontiguousarray(rgb),np.ascontiguousarray(disparity,dtype=np.float32)
def export_plan():
    # Keep original compressed pixels without Blender metadata or embedded profiles.
    with (D/'planM.png').open('rb') as src, (A/'furnished.png').open('wb') as dest:
        dest.write(src.read(8))
        while True:
            size = src.read(4)
            chunk = src.read(4)
            data = src.read(int.from_bytes(size,'big') + 4)
            if not chunk:
                raise ValueError('Invalid Blender output')
            if chunk in (b'IHDR', b'PLTE', b'IDAT', b'tRNS', b'IEND'):
                dest.write(size + chunk + data)
            if chunk == b'IEND':
                break

def export_video():
    # Copy compressed frames and remove encoder metadata left by the first pass.
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(O/'interiors.mp4'),
                    '-c', 'copy', '-map_metadata', '-1', '-map_chapters', '-1',
                    '-fflags', '+bitexact', '-flags:v', '+bitexact', '-metadata:s:v:0', 'encoder=',
                    '-movflags', '+faststart', str(A/'interiors.mp4')], check=True)

def main():
    enc=None;start=time.monotonic()
    for shot in cuts:
        key=shot['view']
        if test and not (D/(key+'R.png')).is_file():continue
        info=json.loads((D/(key+'.json')).read_text())
        w,h=info['width'],info['height']
        if not enc and not test:
            cmd=['ffmpeg','-v','error','-y','-f','rawvideo','-pixel_format','bgr24','-s',f'{w}x{h}',
                 '-framerate','30','-i','-','-an','-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
                 '-c:v','libx264','-preset','fast','-crf','16','-g','16','-threads','6','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
                 '-movflags','faststart','-map_metadata','-1','-fflags','+bitexact','-bsf:v','filter_units=remove_types=6','-metadata:s:v:0','encoder=',
                 str(O/'interiors.mp4')]
            enc=subprocess.Popen(cmd,stdin=subprocess.PIPE)
        b=info['baseline']
        L,dL=view(key,'L',info['mm'],w,b)
        R,dR=view(key,'R',info['mm'],w,b)
        seq=shot['out']-shot['in']
        output=np.empty_like(L)
        for j in ([seq//2] if test else range(seq)):
            u=j/(seq-1)
            t=.038+.924*(.55*u+.45*u*u*(3-2*u))
            lib.stereo(L,R,dL,dR,w,h,t,np.sign(b),output)
            if test:
                cv2.imwrite(str(O/(key+'-mid.jpg')),output,[cv2.IMWRITE_JPEG_QUALITY,96])
            else:
                enc.stdin.write(memoryview(output))
        print(key,seq,round(time.monotonic()-start,2),flush=True)
    if enc:
        enc.stdin.close()
        if enc.wait():raise RuntimeError('ffmpeg encode failed')
        export_video()
    export_plan()

if __name__=='__main__': main()
