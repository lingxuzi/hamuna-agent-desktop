"""T-044 / 栖光  用 Blender 5.3 运行。例：blender -b -t 8 -P build_house.py -- --view all
用 --draft 构图，用 --view project --save 仅保存带六个机位的工程。出图后运行 motion.py。尺寸、相机、灯光均为米制，输入为 assets/layout.json。
"""
from pathlib import Path
import sys, json, math, random, argparse, time
from math import pi, sin, cos, sqrt
import bpy
from mathutils import Vector, Matrix

P = Path(__file__).resolve().parent
A = P / 'assets'
OUT = P.parent/'out'/'t-review'/'T-044'/'render'
OUT.mkdir(exist_ok=True, parents=True)
config=json.loads((A/'layout.json').read_text())
parser=argparse.ArgumentParser()
parser.add_argument('--draft', action='store_true')
parser.add_argument('--view',default='all')
parser.add_argument('--samples',type=int,default=24)
parser.add_argument('--save',action='store_true')
parser.add_argument('--eye',default='LR')
opts=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene
S.render.engine='CYCLES'
c=bpy.context.preferences.addons['cycles'].preferences
try:
    c.compute_device_type='METAL'
    c.refresh_devices()
    for d in c.devices: d.use=d.type=='METAL'
    if any(d.use for d in c.devices):S.cycles.device='GPU'
except (ValueError,TypeError):
    pass
S.cycles.samples=5 if opts.draft else opts.samples
S.cycles.max_bounces=7
S.cycles.diffuse_bounces=4
S.cycles.glossy_bounces=3
S.cycles.transparent_max_bounces=10
S.cycles.sample_clamp_indirect=6
S.cycles.use_denoising=True
S.cycles.use_adaptive_sampling=True
S.cycles.adaptive_threshold=.055 if opts.draft else .022
S.render.resolution_percentage=100
S.render.image_settings.file_format='PNG'
S.render.image_settings.color_mode='RGB'
S.render.image_settings.compression=15
S.view_settings.view_transform='AgX'
S.view_settings.look='AgX - Medium High Contrast'
S.render.film_transparent=False
S.world=bpy.data.worlds.new('Open sky')
S.world.use_nodes=True
bg=S.world.node_tree.nodes.get('Background')
bg.inputs[0].default_value=(.67,.85,1,1)
bg.inputs[1].default_value=.7
he=config['height']
R=random.Random(382)
U=R.uniform
def color(h):
    return tuple((v/255/12.92 if v<11 else ((v/255+.055)/1.055)**2.4) for v in bytes.fromhex(h))+(1,)
def mat(name,h,rough=.6,metal=0,noise=None,glow=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=color(h)
    tree=m.node_tree; b=tree.nodes.get('Principled BSDF');setv=b.inputs
    setv['Base Color'].default_value=color(h)
    setv['Roughness'].default_value=rough
    setv['Metallic'].default_value=metal
    if glow:
        setv['Emission Color'].default_value=color(h)
        setv['Emission Strength'].default_value=glow
    if noise:
        other,scale,strength,depth=noise
        link=tree.links.new;node=tree.nodes.new
        uv=node('ShaderNodeTexCoord');mult=node('ShaderNodeVectorMath')
        mult.operation='MULTIPLY';mult.inputs[1].default_value=scale
        tex=node('ShaderNodeTexNoise');tex.inputs['Scale'].default_value=1.0
        tex.inputs['Detail'].default_value=4.5
        tex.inputs['Roughness'].default_value=.62;tex.inputs['Distortion'].default_value=.24
        link(uv.outputs['Object'],mult.inputs[0]);link(mult.outputs[0],tex.inputs['Vector'])
        grad=node('ShaderNodeValToRGB');ramp=grad.color_ramp
        ramp.elements[0].color=color(h);ramp.elements[0].position=.27
        ramp.elements[1].color=color(other);ramp.elements[1].position=.72
        link(tex.outputs['Fac'],grad.inputs[0]);link(grad.outputs[0],setv['Base Color'])
        bump=node('ShaderNodeBump');bump.inputs['Strength'].default_value=strength
        bump.inputs['Distance'].default_value=depth
        link(tex.outputs['Fac'],bump.inputs['Height']);link(bump.outputs[0],setv['Normal'])
        for k,n in enumerate([uv,mult,tex,grad,bump]):n.location=(-1120+215*k,220 if k!=4 else -135)
    return m
cream=mat('Lime plaster','eee5d6',.85,0,('fffaf0',(8,8,8),.13,.004))
sand=mat('Sandstone','cdbda7',.57,0,('f3e5d2',(5,4,19),.18,.005))
calac=mat('Honed limestone','a39787',.41,0,('e7dece',(3,4,6),.12,.004))
wal=mat('Smoked walnut','563321',.41,0,('986546',(33,34,2.5),.21,.003))
wh=mat('Oiled oak','8b5937',.4,0,('c58f5b',(1.4,30,36),.15,.003))
dark=mat('Espresso oak','301d16',.46,0,('603e27',(2,26,30),.18,.002))
brass=mat('Aged brass','b58c55',.29,.86)
black=mat('Bronze','2c2924',.39,.64)
mirror=mat('Mirror','ded8ce',.072,1)
ink=mat('Ink','1e2521',.65)
tv=mat('Glass','111218',.38,.18)
tv.node_tree.nodes.get('Principled BSDF').inputs['Specular IOR Level'].default_value=.14
linen=mat('Boucle','bfac96',.84,0,('f0e6d1',(269,269,269),.49,.004))
snow=mat('White linen','e1d8ca',.89,0,('fffdf8',(157,157,163),.44,.0034))
fog=mat('Oatmeal','a5957f',.93,0,('dfd0b3',(104,99,110),.5,.006))
clay=mat('Saddle','884832',.53,0,('b16742',(93,97,95),.23,.0018))
sage=mat('Olive','555942',.78,0,('83815a',(125,126,119),.45,.0036))
velvet=mat('Cacao','69584b',.87,0,('95806d',(96,111,119),.35,.004))
ceramic=mat('Porcelain','eee7d9',.26)
cord=mat('Weave','b89b6a',.76)
wool=mat('Tufted wool','b8a486',.94,0,('f3e7cf',(153,172,150),.68,.009))
plantmat=[mat('Leaf'+str(i),h,.57) for i,h in enumerate(['36432b','546032','657043','77844e','929155'])]
bulb=mat('Opal amber','ffd59a',.38,0,None,5.5)
strip=mat('Cove','ffce86',.5,0,None,5.0)
paper=mat('Rice paper','fceed1',.69,0,('fff9e5',(97,97,97),.28,.002),.63)
oak=[mat('Plank %02d'%i,base,.52,0,(b,(47,2.4,34),.16,.003)) for i,(base,b) in enumerate([('ba895d','d6b893'),('b38156','ddbe9a'),('ae8159','d5af8d'),('b38259','d8b692'),('be926c','e6c5a3'),('b38860','dbb489')])]
# Upper storey and outside pieces are hidden only in the open roof plan.
group='house'
sets={}
def put(name,obj):
    o=bpy.data.objects.new(name,obj)
    if group not in sets:
        sets[group]=bpy.data.collections.new(group)
        S.collection.children.link(sets[group])
    sets[group].objects.link(o)
    return o
def mesh(v,f,m,name='',smooth=False):
    data=bpy.data.meshes.new(name or m.name)
    data.from_pydata(v,[],f);data.update();o=put(name or m.name,data)
    data.materials.append(m)
    if smooth:data.polygons.foreach_set('use_smooth',[True]*len(f))
    return o
def orient(o,pos,rot=0):
    o.location=pos
    if isinstance(rot,(tuple,list)):o.rotation_euler=rot
    elif rot:o.rotation_euler.z=rot
    return o
def box(pos,size,m,bevel=0,rot=0,name=''):
    x,y,z=[q*.5 for q in size]
    o=mesh([(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)],
        [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],m,name)
    if bevel:
        mod=o.modifiers.new('Soft edge','BEVEL');mod.width=min(bevel,min(size)*.48)
        mod.segments=5 if bevel>.04 else 3;mod.harden_normals=True
        o.modifiers.new('Normals','WEIGHTED_NORMAL')
    return orient(o,pos,rot)
def span(x,y,X,Y,z,Z,m,b=0,name=''):
    return box(((x+X)/2,(y+Y)/2,(z+Z)/2),(abs(X-x),abs(Y-y),abs(Z-z)),m,b,0,name)
def revolve(pos,rings,m,n=40,name=''):
    v=[];f=[]
    for j,(z,r) in enumerate(rings):
        for i in range(n):
            a=2*pi*i/n;v.append((r*cos(a),r*sin(a),z))
            if j:
                l=(j-1)*n+i; q=(j-1)*n+(i+1)%n; f.append((l,q,q+n,l+n))
    f.extend([tuple(reversed(range(n))),tuple(range(len(v)-n,len(v)))])
    o=mesh(v,f,m,name,True);o.data.polygons[-1].use_smooth=o.data.polygons[-2].use_smooth=False
    return orient(o,pos)
def cyl(pos,r,h,m,b=.001,n=36):
    l=h*.5;b=min(b,r*.4,l*.9)
    return revolve(pos,[(-l,r-b),(-l+b,r),(l-b,r),(l,r-b)],m,n)
def rod(a,b,r,m,n=10):
    v=Vector(b)-Vector(a)
    o=cyl((Vector(a)+Vector(b))*.5,r,v.length,m,.0002,n)
    o.rotation_mode='QUATERNION';o.rotation_quaternion=v.to_track_quat('Z','Y')
    return o
def ell(pos,size,m,rot=0,n=24):
    o=revolve(pos,[(sin(pi*(j/14-.5)),max(.001,cos(pi*(j/14-.5)))) for j in range(15)],m,n)
    o.scale=size;return orient(o,pos,rot)
def tube(pts,r,m,loop=False):
    c=bpy.data.curves.new('Seam','CURVE'); c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=1
    q=c.splines.new('POLY');q.points.add(len(pts)-1)
    q.points.foreach_set('co',[d for pt in pts for d in (*pt,1.)]);q.use_cyclic_u=loop
    c.materials.append(m); return put('Seam',c)
def surface(nx,ny,func,m,name='',rev=False):
    vs=[];fs=[]
    for i in range(nx+1):
        for j in range(ny+1):
            vs.append(func(i/nx,j/ny))
            if i and j:
                k=len(vs)-1; face=(k-ny-2,k-1,k,k-ny-1)
                fs.append(face[::-1] if rev else face)
    return mesh(vs,fs,m,name,True)
def light(pos,to,power,size,hei=None,col=(1,.72,.44),typ='AREA',angle=.12):
    data=bpy.data.lights.new(typ,typ);o=put(typ,data)
    o.location=pos;o.rotation_euler=(Vector(to)-Vector(pos)).to_track_quat('-Z','Y').to_euler()
    data.color=col;data.energy=power
    if typ=='AREA':
        data.shape='RECTANGLE';data.size=size;data.size_y=hei or size
    if typ=='POINT':data.shadow_soft_size=size
    if typ=='SUN':data.angle=angle
    return o
def point(pos,power,r=.12,col=(1,.61,.31)):
    return light(pos,(0,0,0),power,r,col=col,typ='POINT')

# 结构、地板、窗与阳台
foot=[(-.18,1.95),(1.65,1.95),(1.65,-.2),(15,-.2),(15,7.4),(3.05,7.4),(3.05,6.32),(-.18,6.32)]
def slab(z,h,m):
    n=len(foot);v=[(x,y,w)for w in (z-h,z) for x,y in foot]
    f=[tuple(reversed(range(n))),tuple(range(n,2*n))]
    for i in range(n):f.append((i,(i+1)%n,(i+1)%n+n,i+n))
    return mesh(v,f,m,'Floor plate')
slab(-.021,.18,dark)
for i in range(77):
    x=-.18+i*.198
    y=1.95 if x<1.64 else -.2
    end=6.32 if x<3.04 else 7.16
    q=y+U(.37,2.1)
    while y<end-.02:
        Y=min(end,q)
        span(x+.0007,y+.0005,x+.1974,Y-.0005,-.022,0,R.choice(oak),.0007)
        y=Y;q+=2.1
for x,y,X,Y in config['walls']:
    span(x,y,X,Y,-.02,he,cream,.003,'Wall')
    span(x-.012,y-.012,X+.012,Y+.012,0,.064,calac,.002)
    span(x-.008,y-.008,X+.008,Y+.008,.063,.067,dark)
for i,(x,X,y,z,Z) in enumerate(config['windows']):
    sign=-1 if y<1 else 1
    if z>0:
        span(x,y,X,y+sign*.42,-.02,z,cream)
        span(x,y-sign*.04,X,y+sign*.46,z,z+.036,sand,.009)
    span(x,y,X,y+sign*.20,Z,he,cream)
    v=y+sign*(.37 if z>0 else .08)
    for u in [x+.026,X-.026]+([(x+X)/2] if X-x>1.45 else []):
        box((u,v,(z+Z)/2),(.048,.072,Z-z),black,.005)
    for h in [z+.024,Z-.026]:
        box(((x+X)/2,v,h),(X-x,.085,.052),black,.005)
    if z>0:
        for u in [x+.03,X-.03]:span(u-.025,y,u+.025,v,z,Z,cream)
    if z<.9:
        # Brass inset sliders
        rod(((x+X)/2+.04,v-sign*.06,.89),((x+X)/2+.04,v-sign*.06,1.17),.009,brass)
for x,y,x1,y1,x2,y2 in config['doors']:
    dx=1 if x1 else 0
    X,Y=x+x1,y+y1
    cy=y+(.05 if y<=3.01 else -.05) if dx else y
    cx=x if dx else x-.05
    group='ceiling'
    box((cx+x1/2,cy+y1/2,(he+2.32)/2),(abs(x1)+.1,abs(y1)+.1,he-2.32),cream,.002)
    for u,v in [(cx,cy),(cx+x1,cy+y1)]:
        box((u,v,1.16),(.055 if dx else .145,.145 if dx else .055,2.32),wal,.003)
    box((cx+x1/2,cy+y1/2,2.315),(abs(x1)+.145,abs(y1)+.145,.046),wal,.005)
    group='house'
    box((x+x2*.48,y+y2*.48,1.144),(abs(x2)*.96+.044,abs(y2)*.96+.044,2.277),wal,.007)
    box((x+x2*.8,y+y2*.8,.996),(.18,.158,.024),brass,.006)
# Balcony, flush thresholds, slim metal rails
span(4.43,-1.68,11.92,-.2,-.2,-.031,calac,.01)
for i in range(43):
    x=4.43+.174*i
    span(x,-1.68,x+.17,-.2,-.031,-.009,wh,.002)
for x in [4.47,6.2,7.94,9.56,11.88]:
    rod((x,-1.61,0),(x,-1.61,.98),.014,black)
for h in [.12,.92,1.01]:
    rod((4.46,-1.61,h),(11.88,-1.61,h),.018,black)
    for x in [4.46,11.88]:rod((x,-1.61,h),(x,-.18,h),.016,black)
for x in [4.56,11.8]:span(x-.06,-1.65,x+.06,-.19,0,he,cream,.008)
# Flutter-free folded linen, open in the middle.
def curtain(x,y,w,dep=.067,front=False):
    def pos(t,u):
        q=(.92+.18*(1-u))
        return (x+(t-.5)*w*q,y+dep*(cos(t*2*pi*round(w/.089))+.17*sin(t*36+u*1.4))*(.85+.15*u),.018+u*(he-.061)+.009*cos(t*55))
    o=surface(max(44,round(95*w)),15,pos,snow if not front else fog,'Pinch pleats')
    for u in [.016,.025]:tube([pos(j/60,u) for j in range(61)],.0018,fog)
for x,X,y in [(4.89,8.31,.14),(8.62,11.2,.13),(11.43,14.74,.16),(5.41,8.28,6.68),(1.9,4.6,.12),(8.67,11.14,6.7)]:
    sign=1 if y<1 else -1
    for u,j in [(x,1),(X,-1)]:
        curtain(u+j*.32,y,.61)
        curtain(u+j*.185,y+.108*sign,.34,.052,True)
group='ceiling'
slab(he+.14,.14,cream)
span(4.43,-1.76,11.96,-.2,he,he+.14,cream)
for x,X,y in [(4.86,8.32,.34),(8.61,11.22,.33),(11.4,14.75,.34),(5.38,8.31,6.44)]:
    span(x,y,X,y+.08,he-.097,he,cream,.007)
    span(x,y-.025,X,y,he-.026,he,strip,.005)
for x in (5.33,7.89,9.1,10.74,12.1,14.3):
    for y in (1.13,2.48,4.09,5.74):
        cyl((x,y,he-.006),.047,.016,black);cyl((x,y,he-.016),.028,.012,bulb)
group='outside'
# Layered skyline visible through the actual window apertures.
haze=[mat('Hills'+str(j),q,1,0,None,1.1+j*.42) for j,q in enumerate(['66715c','95a692','b3c5c2','c5cfcc'])]
for side in [-1,1]:
    for j in range(4):
        y=3+side*(18+18*j);phase=U(1,32)
        def hill(u,v):
            x=(u-.5)*400
            d=-.45+.6*sin(x*.088+phase)+.57*sin(x*.2-phase)+.26*sin(x*.57+phase)*sin(x*.32)+.165*sin(x*1.3)*sin(x*.8)+.069*sin(x*6.9)*sin(x*.8)
            return (x,y,-20+(20+d*(.61+j*.57)+j*1.18)*v)
        surface(2100,1,hill,haze[j])
    for i in range(73):
        x=U(-35,49);y=3+side*U(11,17)
        span(x,y,x+U(.75,2.4),y+.9,-12,U(-2.15,-.77),R.choice(haze[0:2]))
group='house'

# 家具细部：超椭圆软包、滚边、陶器、树枝、拼贴与挂画
def power(x,p):return math.copysign(pow(abs(x),p),x)
def pad(pos,dims,m,rot=0,k=.49,wrinkle=.009,seam=False):
    X,Y,Z=[x/2 for x in dims];phase=U(0,6.2)
    def shell(u,v):
        a=(u-.5)*pi;b=v*2*pi
        if u<=0 or u>=1:return (0,0,Z*(2*u-1))
        rr=power(cos(a),k)
        j=wrinkle*(.8*sin(17*b+phase+2*a)+.6*sin(21*b-4*a))*(1-abs(sin(a))**.5)
        return (X*power(cos(b),k)*rr*(1+j),Y*power(sin(b),k)*rr*(1+j),Z*power(sin(a),k)*(1+.004*sin(3*b+2*a)*rr*rr))
    # Closed rings and welded poles keep highlight normals continuous at cushion crowns.
    n=72;h=34
    vs=[(0,0,-Z)]+[shell((1-cos(pi*i/h))*.5,j/n) for i in range(1,h) for j in range(n)]+[(0,0,Z)]
    fs=[]
    for j in range(n):
        t=1+j;l=1+(j+1)%n
        fs.extend([(0,l,t),(len(vs)-1,t+(h-2)*n,l+(h-2)*n)])
        for i in range(h-2):
            k=i*n;fs.append((t+k,l+k,l+k+n,t+k+n))
    o=orient(mesh(vs,fs,m,'Upholstery',True),pos,rot)
    if seam:
        s=tube([shell(.5,q/96) for q in range(96)],.0035,m,True)
        orient(s,pos,rot)
    return o
def rug(x,y,w,d):
    box((x,y,.015),(w,d,.033),wool,.016)
    for sign in [-1,1]:
        for z in [.045,.063,.089]:
            box((x+sign*(w*.5-z),y,.033),(.007,d-.06,.003),fog)
            box((x,y+sign*(d*.5-z),.033),(w-.04,.007,.003),fog)
        pts=[(x+sign*(w*.5-.145-.027*cos(q*.46)),y+(q/145-.5)*(d-.29),.034) for q in range(146)]
        tube(pts,.0035,velvet)
def books(x,y,z,sz=1):
    for i,m in enumerate([ink,snow,clay]):
        w=(.31-i*.018)*sz;d=(.225-i*.022)*sz;h=.033*sz
        ang=U(-.23,.21)
        box((x,y,z+h/2),(w,d,h),m,.003,ang)
        box((x,y,z+h/2),(w+.001,d+.001,h*.76),sand,.002,ang)
        z+=h
    return z
def vase(pos,h,m,kind=0):
    profiles=[
        [(0,.19),(.02,.24),(.24,.33),(.42,.34),(.56,.28),(.75,.15),(.99,.135),(1,.15),(1,.10),(.85,.09)],
        [(0,.23),(.06,.32),(.29,.45),(.52,.46),(.75,.37),(.99,.29),(1,.265),(.8,.28)],
        [(0,.32),(.05,.42),(.58,.69),(.95,.80),(1,.8),(1,.73),(.52,.61),(.12,.28)]]
    return revolve(pos,[(u*h,v*h) for u,v in profiles[kind]],m,48)
def tree(x,y,z,sz=1,tall=True):
    vase((x,y,z),.42*sz,calac if tall else dark,1 if tall else 0)
    z+=.35*sz;vs=[];fs=[];inds=[]
    def leaf(a,d,n):
        a=Vector(a);along=Vector(d);side=along.cross(Vector((U(-.4,.4),U(-.4,.4),1))).normalized()*(.029 if tall else .024)*sz
        az=along.cross(side).normalized()*.012*sz
        for j in range(6):
            p=j/5; f=a+along*p; code=len(vs)
            v=sin(p*pi)**.8
            for k in [-1,0,1]:
                vs.append(f+side*k*v+az*(v*(1-abs(k))-.8*p*p))
            if j:fs.extend([(code-3,code-2,code+1,code),(code-2,code-1,code+2,code+1)]);inds.extend([n,n])
    stem=(x+.04*sz,y-.033*sz,z+.33*sz)
    rod((x,y,z-.12*sz),stem,.018*sz,wal)
    for i in range(10 if tall else 6):
        a=(x,y,z) if not i%4 else stem
        ang=2.4*i
        d=U(.26,.61)*sz
        b=Vector((x+cos(ang)*d,y+sin(ang)*d,z+U(.48,1.53)*sz))
        j=Vector(a).lerp(b,.53)+Vector((U(-.085,.085)*sz,U(-.06,.06)*sz,.1*sz))
        rod(a,j,.010*sz,dark);rod(j,b,.005*sz,wal)
        for l in range(6):
            az=ang+2.3*l
            start=j.lerp(b,l*.17)
            tip=start+Vector((.18*cos(az)*sz,.18*sin(az)*sz,U(.13,.26)*sz))
            rod(start,tip,.0026*sz,dark,6)
            for k in range(6):
                angle=az+1.19*(-1)**k
                leaf(start.lerp(tip,.12+k*.165),(.121*sz*cos(angle),.121*sz*sin(angle),U(-.063,.114)*sz),R.randrange(5))
    ob=mesh(vs,fs,plantmat[0],'Olive leaves',True)
    for q in plantmat[1:]:ob.data.materials.append(q)
    ob.data.polygons.foreach_set('material_index',inds)
def mug(x,y,z):
    cyl((x,y,z+.039),.044,.078,ceramic,.005)
    cyl((x,y,z+.079),.039,.002,dark)
    tube([(x+.04+.031*sin(j*pi/12),y,z+.042+.026*cos(j*pi/12)) for j in range(13)],.005,ceramic)
def art(x,y,z,w,h,inv=1):
    # 挂画面向 X 轴
    box((x,y,z),(.046,w,h),dark,.005)
    box((x+inv*.024,y,z),(.007,w-.04,h-.04),linen)
    def px(u,v):return (x+inv*.035,y+inv*w*u,z+h*v)
    def patch(pts,m,layer):
        ob=mesh([px(u,v) for u,v in pts],[tuple(range(len(pts)))],m,'Collage')
        ob.location.x=inv*layer*.001
    for j,(u,v,r,b,m) in enumerate([(-.204,.188,.143,.196,clay),(.145,.107,.243,.202,sand),(.16,-.112,.147,.29,velvet)]):
        patch([(u+r*cos(i*2*pi/60),v+b*sin(i*2*pi/60)) for i in range(60)],m,j)
    patch([(-.434,-.14),(-.28,.072),(-.13,.126),(.02,-.17),(.42,-.301),(.42,-.366),(-.434,-.366)],ink,4)
    patch([(-.434,-.26),(-.1,-.11),(.0,-.122),(.18,-.23),(.388,-.24),(.415,-.41),(-.434,-.41)],calac,5)
    for j in range(4):
        pts=[(x+inv*.04,y+inv*w*(k/78-.408),z+h*(.116+.18*sin(k*.057)-.026*j)) for k in range(65)]
        tube(pts,.003,brass)
def ball_light(x,y,z,r):
    cyl((x,y,he-.022),.08,.034,black)
    rod((x,y,he-.022),(x,y,z),.005,black)
    cyl((x,y,z+r-.02),.052,.074,brass)
    ell((x,y,z),(r,r,r),bulb,n=40)
    point((x,y,z-.9*r),4,.08)
def lantern(x,y,z,r):
    global group
    backup=group;group='ceiling'
    cyl((x,y,he-.02),.064,.04,black)
    rod((x,y,he-.03),(x,y,z),.004,black)
    # 和纸吊灯的竹骨
    def rad(u):return r*(.24+.76*(sin(pi*u)**.57))*(.98+.047*cos(u*pi))
    def hz(u):return z+r*1.21*(u-.5)
    revolve((x,y,0),[(hz(j/70),rad(j/70)) for j in range(71)],paper,70)
    for j in range(32):
        t=j/31
        tube([(x+rad(t)*cos(k*pi/32),y+rad(t)*sin(k*pi/32),hz(t)) for k in range(64)],.0017,cord,True)
    for zz in [0,1]:cyl((x,y,hz(zz)),r*.255,.018,black)
    light((x,y,hz(0)-.01),(x,y,.2),21,.47,.47)
    group=backup
# Living room, sofa aligned with the solid east wall
rug(6.66,1.89,2.44,2.71)
box((7.748,1.91,.149),(.92,2.53,.21),dark,.077)
pad((7.75,1.91,.238),(1.04,2.66,.288),linen,k=.31)
for y in [.682,3.138]:pad((7.74,y,.405),(1.03,.30,.55),linen,k=.41,seam=True)
for y in [1.366,2.454]:
    pad((7.65,y,.395),(.87,1.092,.236),linen,k=.31,seam=True)
    pad((8.08,y,.668),(.32,1.10,.712),linen,(0,.14,0),.49,.022,True)
for i,(y,m,ang) in enumerate([(.974,sage,-.26),(1.33,fog,.3),(2.81,clay,.18),(2.46,linen,-.26)]):
    pad((7.813-.065*(i%2),y,.704),(.218,.526,.49),m,(ang,.29,-.14+i*.086),.56,.052,True)
def throw(u,v):
    x=7.68-u*.92;y=1.31+.63*v+.024*sin(4.7*u+.5)
    z=.55+.021*sin(20*v+u*4.4)+.008*cos(39*v-u)
    if u>.39:
        x=7.324-.127*sin(min(1,(u-.39)*2.9)*1.5)-.13*max(0,u-.88)
        z-=.48*((u-.39)/.61)**1.27
    return (x,y,z)
surface(52,62,throw,fog,'Knitted throw',True)
for v in [.08,.1,.9,.92]:
    tube([throw(j/80,v) for j in range(81)],.0036,velvet)
for j in range(34):
    x,y,z=throw(1,j/33);rod((x,y,z),(x-.04,y+.009,z-.034),.002,fog)
art(8.302,1.86,1.795,1.73,1.05,-1)
# Float cabinet, backlit limestone slab and bespoke slats
for i in range(48):
    y=.255+i*.059
    box((4.89,y,1.395),(.101,.047,2.77),wal,.005)
box((4.964,1.62,1.50),(.107,2.27,2.32),sand,.013)
for y in [.472,2.767]:box((4.949,y,1.51),(.035,.018,2.247),strip,.004)
box((5.07,1.66,1.31),(.063,1.593,.914),black,.016)
box((5.104,1.66,1.31),(.011,1.571,.892),tv,.004)
box((5.06,1.64,.302),(.419,2.668,.232),dark,.014)
for q in range(5):box((5.28,.581+q*.53,.29),(.028,.522,.202),wh,.004)
box((5.066,1.64,.429),(.45,2.69,.042),sand,.009)
box((5.155,1.64,.17),(.115,2.56,.014),strip)
light((5.14,1.64,.148),(5.23,1.67,0),7,.13,2.3)
books(5.1,2.37,.45,.83);vase((5.108,2.715,.45),.29,ink);vase((5.11,.707,.45),.186,ceramic,1)
# 石、木两张咬合的圆桌
for x,y,r,h,m in [(6.519,1.692,.484,.367,dark),(6.45,2.376,.312,.445,calac)]:
    cyl((x,y,h-.036),r,.072,m,.014,80)
    cyl((x,y,h*.5),r*.66,h-.06,wal if m==dark else sand,.01,60)
    if m==dark:
        for j in range(61):
            u=2*pi*j/61;cyl((x+.321*cos(u),y+.321*sin(u),.175),.013,.257,wal,.001,8)
books(6.46,1.82,.367,.89);mug(6.688,1.515,.367)
vase((6.40,1.51,.367),.095,sand,2);tree(6.47,2.409,.445,.31,False)
tree(5.42,.62,0,.92)
# Reading floor light
cyl((7.929,3.43,.025),.18,.05,black)
rod((7.929,3.43,.031),(7.929,3.43,1.56),.012,brass)
revolve((7.929,3.43,1.26),[(0,.208),(.269,.15),(.268,.142),(.005,.20)],paper)
point((7.929,3.43,1.225),8,.13)
tree(5.19,-.72,0,1.14);tree(9.86,-1.22,0,.81)

# Recessed lighting and skyline at blue hour
group='evening'
city=mat('Window light','ffcf86',.4,0,None,3.4)
for i in range(97):
    x=U(-14,25);y=U(-12,-5)
    h=U(-.2,1.03)
    if i%3: h-=.5
    box((x,y,h),(.052,.041,.043),city)
group='outside'
for j in range(64):
    x=U(-32,40);y=R.choice([-1,1])*U(7.5,14)+2.0;z0=U(-4.4,-2.76)
    ob=ell((x,y,z0),(1.9,1.4,1.1),R.choice(haze[:2]),n=10)
    for v in ob.data.vertices:v.co*=U(.927,1.103)
# A canopy of small, individually coloured crowns in the deep background
for side in (-1,1):
    verts=[];faces=[];cids=[]
    for n in range(410):
        x=U(-30,34); y=side*U(11.8,17.0)+2.8
        center=.06+.38*sin(x*.61+y*.57)+U(-.65,.31)+.16*cos(x*.74)
        radius=U(.5,1.11); c0=R.randrange(2)
        for j in range(20):
            ang=U(0,6.28);rad=U(.14,radius)
            cx0=x+rad*cos(ang);y0=y+rad*sin(ang)
            z0=center+U(.084,.57)*sqrt(max(.0,1-rad*rad))
            r0=U(.086,.29);base=len(verts)
            verts.extend([(cx0+r0*cos(k*pi/6),y0+U(-.02,.02),z0+r0*sin(k*pi/6)*U(.77,1.2)) for k in range(12)])
            faces.append(tuple(range(base,base+12)));cids.append(c0 if R.random()<.93 else 1-c0)
    crowns=mesh(verts,faces,haze[0],'Tree canopy')
    crowns.data.materials.append(haze[1]);crowns.data.polygons.foreach_set('material_index',cids)
group='house'

# Dining: reeded oak breakfast bar, pedestal table and bentwood chairs
def chair(x,y,angle=0,upholstery=linen):
    c=cos(angle);s=sin(angle)
    def at(X,Y,Z):return (x+c*X-s*Y,y+s*X+c*Y,Z)
    for u in [-1,1]:
        for v in [-1,1]:
            rod(at(u*.22,v*.219,.016),at(u*.169,v*.155,.433),.019,wal,14)
        rod(at(u*.207,.144,.403),at(u*.189,.212,.769),.018,wal,14)
    pad((x,y,.449),(.487,.475,.116),upholstery,angle,.52)
    box((x,y,.383),(.404,.377,.034),wal,.016,angle)
    for j in range(7):
        tube([at(.282*sin(i*.049),.213*cos(i*.049),.724+j*.014-.046*(i/30)**2) for i in range(-32,33)],.015,wal)
    tube([at(.255*sin(i*.051),.198*cos(i*.051),.758-.026*(i/30)**2) for i in range(-23,24)],.029,upholstery)
def shelves(x,y,z0,length,height,cols=3,inv=-1):
    box((x,y,z0+height/2),(.305,length,height),wal,.01)
    for j in range(cols):
        box((x+.159*inv,y-length/2+(j+.5)*length/cols,z0+height/2),(.027,length/cols-.008,height-.02),wh if j==cols-1 else wal,.006)
    box((x,y,z0+height),(.401,length+.04,.034),sand,.007)
def bookrow(x,y,z,n):
    for i in range(n):
        thick=U(.018,.052);h=U(.17,.292)
        m=R.choice([cream,linen,wal,sage,black,snow,clay,calac])
        box((x,y+thick*.5,z+h/2),(.157,thick-.001,h),m,.0015)
        box((x,y+thick*.5,z+h*.24),(.159,thick-.001,.008),brass,.001)
        y+=thick
cx,cy=6.803,5.39
cyl((cx,cy,.745),.661,.066,sand,.015,96)
cyl((cx,cy,.36),.236,.71,wal,.006,56)
for j in range(46):
    q=pi*j/23;cyl((cx+.236*cos(q),cy+.236*sin(q),.362),.014,.684,wh,.001,9)
for i in range(4):
    q=pi*i/2+.31
    chair(cx-.84*sin(q),cy+.84*cos(q),q,fog)
    x=cx-.48*sin(q);y=cy+.48*cos(q)
    cyl((x,y,.783),.155,.006,cord,.001);cyl((x,y,.797),.125,.022,ceramic,.007)
    cyl((x,y,.81),.084,.01,sand)
    mug(x+.165*cos(q),y+.165*sin(q),.781)
    for v in [.14,.156]:
        box((x-v*cos(q),y-v*sin(q),.797),(.006,.214,.007),brass,.002,q)
lantern(cx,cy,1.942,.454)
tree(cx+.067,cy,.78,.32,False)
vase((cx-.18,cy-.123,.78),.111,calac,2)
for j in range(3):ell((cx-.18+.045*cos(j*2.1),cy-.123+.038*sin(j*2.1),.899),(.044,.045,.047),clay)
shelves(8.14,5.35,.07,2.19,.786,5)
for j in range(4):
    box((8.219,4.54+.559*j,1.803),(.194,.551,1.859),wal,.003)
for h in [1.501,2.057]:
    box((8.083,5.353,h),(.36,2.236,.042),wh,.007)
    box((7.971,5.353,h-.024),(.02,2.11,.009),strip)
    light((8.036,5.353,h-.034),(8.16,5.37,h-.49),5.2,.086,2.06)
vase((7.998,4.763,.876),.399,ink)
vase((7.992,5.01,.874),.221,sand,1)
books(8.01,5.748,.88,.89)
bookrow(8.038,5.036,1.524,12)
vase((7.994,5.843,1.524),.303,ceramic,1);vase((7.994,5.624,1.524),.211,black)
tree(7.768,6.182,0,.91)
# Kitchen L, brass tap, cooktop and storage
span(3.25,4.65,3.836,7.1,.043,.862,wal,.012)
span(3.836,6.49,5.14,7.19,.043,.862,wal,.012)
span(3.25,4.65,3.86,7.1,.861,.904,sand,.007)
span(3.86,6.47,5.14,7.19,.861,.904,sand,.008)
for j in range(4):
    box((3.84,4.891+j*.459,.468),(.04,.453,.776),wh,.003)
    box((3.864,4.891+j*.459,.819),(.042,.24,.009),black,.003)
for k in range(3):
    box((4.06+k*.427,6.475,.468),(.421,.027,.776),cream,.004)
span(3.3,5.35,3.77,6.085,.902,.919,tv,.006)
for y in [5.55,5.887]:
    cyl((3.533,y,.923),.144,.011,black)
    cyl((3.533,y,.929),.126,.005,tv)
box((4.527,6.773,.906),(.673,.43,.02),ink,.009)
box((4.527,6.773,.921),(.58,.38,.01),black,.005)
tube([(4.582,7,.918),(4.582,7,1.307),(4.582,6.783,1.307),(4.582,6.783,1.207)],.016,brass)
for j in range(4):box((3.46,4.94+j*.572,2.124),(.41,.564,1.089),cream,.006)
light((3.665,5.717,1.562),(3.367,5.721,1),10,.161,1.54)
# Library off the balcony, desk against its right-hand wall
span(10.56,.29,11.232,2.88,.752,.813,wh,.013)
for y in [.625,2.563]:
    box((10.95,y,.409),(.524,.583,.686),wal,.008)
    for zz in [.185,.415,.638]:
        box((10.683,y,zz),(.033,.572,.217),wh,.004);cyl((10.664,y,zz+.062),.014,.055,brass)
for z in [1.47,1.907,2.35]:
    box((11.055,1.633,z),(.362,2.52,.045),wh,.006)
    box((10.934,1.61,z-.025),(.026,2.365,.011),strip)
    light((10.973,1.647,z-.04),(11.275,1.647,z-.39),6,.099,2.14)
    for y in [.48,2.23]:bookrow(11.007,y,z+.024,12)
    books(11.015,1.421,z+.027,.76)
for y in [.384,1.124,2.063,2.873]:box((11.059,y,1.973),(.344,.029,1.576),wal,.005)
vase((10.992,1.854,1.493),.291,sage,1);vase((10.992,1.693,1.931),.237,ceramic)
chair(10.156,1.613,pi*.51,clay)
books(10.897,.721,.815);mug(10.635,1.129,.815)
box((10.782,1.584,.825),(.32,.482,.011),velvet,.007,.04)
for j in [-1,1]:box((10.719,1.585+.087*j,.841),(.256,.165,.012),snow,.004,.04)
rod((10.751,1.625,.857),(10.78,1.783,.857),.005,black)
cyl((10.839,2.162,.838),.124,.049,black)
rod((10.839,2.162,.837),(10.839,2.162,1.19),.012,brass)
revolve((10.839,2.162,1.113),[(0,.174),(.046,.171),(.125,.116),(.15,.041)],ink)
point((10.827,2.155,1.103),5)
tree(9.034,.613,0,.91)
art(8.587,1.456,1.542,1.12,1.53)
# Master suite with upholstered bed, voile, night tables and integrated light
def bed(wall,y,w,m=linen,hero=False):
    X=wall
    box((X-.122,y,.673),(.221,w+.74,1.326),wal,.018)
    box((X-1.121,y,.217),(2.078,w+.089,.311),dark,.061)
    pad((X-1.206,y,.369),(2.121,w+.126,.325),m,0,.275)
    pad((X-1.211,y,.586),(2.026,w,.307),snow,0,.30,.01,True)
    pad((X-.228,y,.843),(.164,w+.138,.795),fog,0,.32,.009,True)
    for j in [-1,1]:
        pad((X-.565,y+j*w*.237,.834),(.482,w*.468,.327),snow,(0,-.454,j*.06),.522,.044,True)
        pad((X-.83,y+j*w*.222,.794),(.314,w*.43,.257),linen,(0,-.278,j*.101),.565,.044,True)
    def sheet(u,v):
        f=2*v-1;V=abs(f)
        x=X-.881-1.321*u+.024*cos(v*15.5+u*3)
        Y=y+w*.543*f
        Z=.768+.023*cos(6.32*u+v*13)+.012*sin(14*u-v*33)+.005*cos(u*39+v*16)
        Z-=.265*(V**17)+.179*u**22
        return (x,Y,Z)
    surface(78,97,sheet,snow,'Duvet',True)
    def blanket(u,v):
        xx,Y,zz=sheet(.553+.306*u,v)
        return (xx+.031*sin(v*6.55),y+(Y-y)*1.027,zz+.031+.015*sin(22*u-v*4)-.128*abs(2*v-1)**15)
    surface(54,71,blanket,m,'Jacquard',True)
    for i in [.05,.092,.915,.95]:tube([blanket(i,j/120) for j in range(121)],.004,cord)
    if hero:
        pad((X-.946,y,.876),(.278,.813,.261),clay,(0,-.136,.022),.504,.019,True)
        for j in [-1,1]:
            ny=y+j*(w/2+.381)
            box((X-.35,ny,.394),(.592,.508,.38),wal,.022)
            box((X-.661,ny,.406),(.039,.487,.298),wh,.01)
            box((X-.347,ny,.604),(.637,.544,.052),calac,.009)
            ball_light(X-.464,ny,1.416,.123)
            if j==1:books(X-.433,ny,.633,.84)
            else:vase((X-.343,ny,.634),.23,ink,1)
        for k in range(33):
            box((X-.056,.435+.085*k,1.37),(.095,.077,2.736),wal,.006)
        box((X-.23,y,1.34),(.044,w+.73,.024),strip)
        light((X-.177,y,1.355),(X,y,1.724),13,.103,2.31)
        art(X-.155,y,1.941,1.174,.823,-1)
        pad((X-2.786,y,.409),(.431,1.379,.16),fog,0,.33)
        for j in [-1,1]:box((X-2.783,y+j*.502,.207),(.36,.082,.376),dark,.017)
bed(14.792,1.991,1.79,sage,True)
rug(12.902,1.981,2.57,2.507)
tree(11.811,.573,0,.884)
shelves(14.517,3.743,.07,.721,2.52,2)
bed(4.649,1.391,1.23,clay)
bed(11.237,5.652,1.184,fog)
for x,y in [(11.675,5.406),(12.755,5.605)]:
    shelves(x,y,.06,1.426,2.47,3,1 if x<3 or 11<x<12 else -1)
for x,y in [(2.72,2.725),(10.361,4.515)]:
    box((x,y,1.32),(1.36,.355,2.63),wal,.011)
    for j in [-1,1]:
        box((x+j*.338,y+(-.18 if y<3 else .18),1.324),(.67,.028,2.59),wh,.007)
box((2.45,5.865,.931),(1.14,.449,1.862),wal,.012)
for j in range(3):
    box((2.08+j*.37,5.619,.93),(.357,.039,1.859),wh,.007)
for x,y in [(.806,5.342),(13.962,5.55)]:
    box((x,y,.009),(1.542,1.412,.021),calac)
    box((x,y+.448,.411),(1.223,.473,.803),wal,.006)
    box((x,y+.448,.837),(1.258,.538,.042),sand,.007)
    vase((x,y+.448,.854),.149,ceramic,2)
    box((x,y+.689,1.577),(.821,.036,.871),mirror,.017)
    ell((x+.1,y-.302,.278),(.204,.274,.225),ceramic)
box((.837,2.318,.462),(1.397,.391,.923),wal,.012)
box((.837,2.318,.946),(1.405,.42,.058),sand,.012)
vase((.647,2.331,.977),.227,ink,1)

group='light'
sky=(.91,.953,1)
sun=light((2.85,-8.4,5.6),(6.1,1,.3),4.3,1,col=(1,.78,.54),typ='SUN',angle=.075)
windows=[]
for x,X,y,z0,Z in config['windows']:
    side=1 if y<1 else -1
    px=(x+X)/2;py=y-side*.48
    windows.append(light((px,py,1.69),(px,y+side*1.9,1.14),106*(X-x),X-x,1.84,sky))
for x,y,z0,w,d in [(6.56,1.85,2.68,2.74,2.35),(6.81,5.25,2.69,2.6,2.1),(13,2.2,2.66,2.93,2.4),(9.91,1.57,2.68,1.89,2.12),(4.25,5.91,2.6,1.5,1.5)]:
    light((x,y,z0),(x,y,0),8*w,w,d,(1,.854,.708))
group='top'
span(-80,-80,80,80,-.33,-.26,mat('Backdrop','f1ece1'))
toplight=light((-4,6,17),(7,3,0),3400,12,13,(1,.91,.79))
sets['top'].hide_render=True
group='evening'
for x,y in [(5.3,1.52),(7.89,1.7),(7.89,2.5),(6.43,4.1),(7.9,5.74)]:
    light((x,y,2.74),(x+(-.57 if x>7 else .29),y,.84),13,.28,.34,(1,.489,.203))
light((8.02,1.87,2.57),(8.33,1.87,1.6),11,.14,1.55,(1,.58,.34))
light((6.61,.31,2.737),(6.63,.12,1.4),24,2.86,.18,(1,.51,.21))
sets['evening'].hide_render=True

group='camera'
cam=put('Lens',bpy.data.cameras.new('Lens'));S.camera=cam
cam.data.clip_start=.028;cam.data.clip_end=240
if not opts.draft:
    S.view_layers[0].use_pass_z=True
    nt=bpy.data.node_groups.new('Metric distances','CompositorNodeTree')
    S.compositing_node_group=nt
    nt.interface.new_socket(name='Image',in_out='OUTPUT',socket_type='NodeSocketColor')
    source=nt.nodes.new('CompositorNodeRLayers')
    main=nt.nodes.new('NodeGroupOutput')
    nt.links.new(source.outputs['Image'],main.inputs[0])
    z=nt.nodes.new('CompositorNodeOutputFile')
    z.directory=str(OUT)
    z.format.media_type='IMAGE';z.format.file_format='OPEN_EXR';z.format.color_depth='32'
    z.file_output_items.clear()
    z.file_output_items.new('FLOAT','depth')
    nt.links.new(source.outputs['Depth'],z.inputs[0])
def render(name,pos,target,lens,base,side='M',ortho=0):
    W,H=(880,704) if opts.draft else (2624,2096)
    if ortho: W,H=(1000,610) if opts.draft else (3400,2074)
    S.render.resolution_x=W;S.render.resolution_y=H
    cam.data.type='ORTHO' if ortho else 'PERSP'
    if ortho:cam.data.ortho_scale=ortho
    cam.data.lens=lens
    cam.data.sensor_width=36;cam.data.sensor_fit='HORIZONTAL'
    cam.location=pos
    rot=(Vector(target)-Vector(pos)).to_track_quat('-Z','Y')
    cam.rotation_euler=rot.to_euler() if not ortho else (0,0,0)
    cam.location+=rot@Vector(({'M':0,'L':-.5,'R':.5}[side]*base,0,0))
    stem=('draft-' if opts.draft else '')+name+side
    S.render.filepath=str(OUT/(stem+'.png'))
    if not opts.draft:
        z.file_name=stem+'-'
        z.mute=bool(ortho)
    if not opts.draft:
        (OUT/(name+'.json')).write_text(json.dumps({'name':name,'mm':lens,'baseline':base,'width':W,'height':H,'eye':pos,'target':target}))
    print('Start',stem, W,H,S.cycles.device,flush=True)
    t=time.time(); bpy.ops.render.render(write_still=True)
    print('Ready',stem,round(time.time()-t,2),flush=True)

S.view_settings.exposure=.15
views={
 'salon':((6.14,4.87,1.34),(6.895,.71,1.13),19,.348),
 'table':((6.24,3.128,1.32),(6.899,6.02,1.242),19,-.29),
 'study':((8.884,2.738,1.26),(10.575,.778,1.122),19,.235),
 'suite':((11.689,3.73,1.308),(13.762,1.78,1.104),19,-.306),
 'dusk':((5.33,3.59,1.21),(7.47,1.52,1.105),20,.294),
}
def configure(name):
    plan=name=='plan';night=name=='dusk'
    for coll in ['ceiling','outside']:
        sets[coll].hide_render=plan
    sets['top'].hide_render=not plan
    sets['evening'].hide_render=not night
    bg.inputs[0].default_value=(.136,.25,.61,1) if night else (.72,.941,1.21,1)
    bg.inputs[1].default_value= .33 if night else 1.05
    S.view_settings.exposure= -.4 if night else -.52 if plan else -.55
    sun.data.energy=0.0 if night else 2.3 if plan else 6.6
    for m in haze:m.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=.024 if night else 1.86
    for obj,win in zip(windows,config['windows']):
        obj.data.energy=(win[1]-win[0])*(12 if night else 0 if plan else 62)
        obj.data.color=(.26,.43,1) if night else sky

def save_project():
    """Editable cameras follow the same 30 fps EDL as scene.js, in open gate."""
    import shutil
    edit=json.loads((A/'cameras.json').read_text())
    cuts=edit['cuts']
    S.frame_start=1
    S.frame_end=edit['frames']
    S.render.fps=edit['fps']
    S.render.resolution_x=2624
    S.render.resolution_y=2096
    S.render.filepath='//renders/interior-'
    if not opts.draft:
        z.mute=True
        z.directory='//views'
    cx,cy,span=edit['plan']
    cam.name='00  全屋俯视'
    cam.data.type='ORTHO'
    cam.data.ortho_scale=span
    cam.location=(cx,cy,22)
    cam.rotation_euler=(0,0,0)
    S.timeline_markers.new(cam.name,frame=1).camera=cam
    for i,shot in enumerate(cuts,1):
        pos,target,mm,travel=views[shot['view']]
        name=f"{i:02}  {shot['name']}"
        lens=put(name,bpy.data.cameras.new(name))
        lens.data.lens=mm
        lens.data.sensor_width=36
        lens.data.sensor_fit='HORIZONTAL'
        lens.data.clip_start=.028
        lens.data.clip_end=240
        rot=(Vector(target)-Vector(pos)).to_track_quat('-Z','Y')
        lens.rotation_euler=rot.to_euler()
        S.timeline_markers.new(name,frame=shot['in']+1).camera=lens
        length=shot['out']-shot['in']
        for j in range(length):
            u=j/(length-1)
            t=.038+.924*(.55*u+.45*u*u*(3-2*u))
            lens.location=Vector(pos)+rot@Vector(((t-.5)*travel,0,0))
            lens.keyframe_insert(data_path='location',frame=shot['in']+j+1)
    # Adjacent keys on each side of a lighting change avoid drift within shots.
    for name,frames in [('plan',[1,cuts[0]['in']]),('salon',[cuts[0]['in']+1,cuts[-1]['in']]),
                        ('dusk',[cuts[-1]['in']+1,S.frame_end])]:
        configure(name)
        def keys(obj,prop):
            for f in frames:
                obj.keyframe_insert(data_path=prop,frame=f)
        for groupname in ('ceiling','outside','top','evening'):
            group=sets[groupname]
            hidden=group.hide_render
            group.hide_render=False
            for obj in group.objects:
                obj.hide_render=hidden
                obj.hide_viewport=hidden
                keys(obj,'hide_render')
                keys(obj,'hide_viewport')
        keys(bg.inputs[0],'default_value')
        keys(bg.inputs[1],'default_value')
        keys(S.view_settings,'exposure')
        keys(sun.data,'energy')
        for mat in haze:
            keys(mat.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'],'default_value')
        for obj in windows:
            keys(obj.data,'energy')
            keys(obj.data,'color')
    S.frame_set(cuts[0]['in']+42)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                space=area.spaces.active
                space.region_3d.view_perspective='CAMERA'
                space.region_3d.view_camera_zoom=9
                space.overlay.show_overlays=False
                space.shading.color_type='MATERIAL'
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'home.blend'), compress=True, relative_remap=False)
    shutil.copyfile(OUT/'home.blend',A/'home.blend')
    print('Saved cameras:',len(S.timeline_markers),'objects:',len(S.objects))

ops=[] if opts.view=='project' else (opts.view.split(',') if opts.view!='all' else [*views,'plan'])
print('Scene:',len(bpy.data.objects),'objects',flush=True)
for name in ops:
    configure(name)
    plan=name=='plan'
    if plan:render('plan',(7.4,2.86,22),(7.4,2.86,0),35,0,'M',17.3)
    else:
        for eye in ('M' if opts.draft else opts.eye):render(name,*views[name],eye)

if opts.save: save_project()
