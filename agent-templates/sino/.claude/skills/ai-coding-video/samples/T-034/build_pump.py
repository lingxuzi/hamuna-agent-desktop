"""用 Blender 5.3 工程建模导出单缸往复柱塞泵多部件 glTF 网格（pump.gltf + pump.bin）。
运行：/Applications/Blender.app/Contents/MacOS/Blender --background --python samples/T-034/build_pump.py
"""
import math
from pathlib import Path
import bpy
import bmesh

OUT = Path(__file__).resolve().parent / "assets"
OUT.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)


def add_mesh(name, bm):
    mesh = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    for p in mesh.polygons:
        p.use_smooth = True
    return obj


def make_arc_tube(name, r_in, r_out, z0, z1, a0, a1, segs=36):
    """沿 Z 轴（导出 glTF 为 Y 轴）的剖切圆筒壁。"""
    bm = bmesh.new()
    rings = []
    for k in range(segs + 1):
        ang = a0 + (a1 - a0) * k / segs
        ca, sa = math.cos(ang), math.sin(ang)
        v_in_b = bm.verts.new((r_in * ca, r_in * sa, z0))
        v_out_b = bm.verts.new((r_out * ca, r_out * sa, z0))
        v_out_t = bm.verts.new((r_out * ca, r_out * sa, z1))
        v_in_t = bm.verts.new((r_in * ca, r_in * sa, z1))
        rings.append((v_in_b, v_out_b, v_out_t, v_in_t))
    for k in range(segs):
        a, b = rings[k], rings[k + 1]
        bm.faces.new((a[0], a[1], b[1], b[0]))  # bottom
        bm.faces.new((a[1], a[2], b[2], b[1]))  # outer
        bm.faces.new((a[2], a[3], b[3], b[2]))  # top
        bm.faces.new((a[3], a[0], b[0], b[3]))  # inner
    # End caps on cutaway planes
    bm.faces.new((rings[0][0], rings[0][3], rings[0][2], rings[0][1]))
    bm.faces.new((rings[-1][0], rings[-1][1], rings[-1][2], rings[-1][3]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return add_mesh(name, bm)


def make_cyl(name, radius, depth, loc=(0, 0, 0), rot=(0, 0, 0), segs=36):
    bpy.ops.mesh.primitive_cylinder_add(vertices=segs, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


def make_sphere(name, radius, loc=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=radius, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


# 1. 缸体后半壳（固定可见）+ 前半剖切罩（在 Three.js 里平滑透明切开）
# Blender 中 -Y 朝向摄像机（导出 glTF 为 +Z）
make_arc_tube("housing_back", 0.62, 0.80, -0.35, 1.55, -math.pi * 0.12, math.pi * 1.12, 40)
make_arc_tube("housing_front", 0.62, 0.80, -0.35, 1.55, math.pi * 1.12, math.pi * 1.88, 28)

# 2. 顶部阀块与法兰、左侧进液管、右侧排液管（合并为静态管件组 pipes）
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0.18, 1.72))
cap = bpy.context.active_object
cap.scale = (1.68, 0.96, 0.36)
cap.name = "valve_head"
bpy.ops.object.transform_apply(scale=True)

in_pipe = make_cyl("inlet_pipe", 0.22, 1.05, loc=(-1.25, 0, 1.72), rot=(0, math.pi / 2, 0), segs=28)
out_pipe = make_cyl("outlet_pipe", 0.22, 1.05, loc=(1.25, 0, 1.72), rot=(0, math.pi / 2, 0), segs=28)

# 底座支架
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0.22, -1.95))
base = bpy.context.active_object
base.scale = (2.4, 1.1, 0.22)
base.name = "base_plate"
bpy.ops.object.transform_apply(scale=True)

# 3. 往复活塞头（原点在自身中心 (0,0,0)，Three.js 直接设置 position.y）
piston = make_cyl("piston", 0.58, 0.52, loc=(0, 0, 0), segs=40)

# 4. 连杆（原点在底部曲柄销端，沿 +Z 伸长 L=1.55）
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0.775))
rod = bpy.context.active_object
rod.scale = (0.14, 0.14, 1.55)
rod.name = "rod"
bpy.ops.object.transform_apply(location=True, scale=True)

# 5. 曲柄飞轮（原点在转轴中心 (0,0,0)）
crank = make_cyl("crank", 0.62, 0.20, loc=(0, 0, 0), rot=(math.pi / 2, 0, 0), segs=40)

# 6. 进液单向阀球 & 排液单向阀球（原点在球心）
make_sphere("valve_in", 0.15, loc=(0, 0, 0))
make_sphere("valve_out", 0.15, loc=(0, 0, 0))

# 导出分离式 glTF + bin（便于 Three.js 直接读取每个命名节点）
bpy.ops.export_scene.gltf(
    filepath=str(OUT / "pump.gltf"),
    export_format="GLTF_SEPARATE",
    export_yup=True,
    export_apply=True,
)
print("Exported:", OUT / "pump.gltf")
