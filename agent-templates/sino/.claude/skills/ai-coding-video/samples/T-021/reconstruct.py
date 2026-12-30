#!/usr/bin/env python3
"""T-021 环绕实景重建：用 Blender 5.3 渲染 CC0 雕塑环绕镜头 + 导出相机位姿，
再由 dense.py 从这段镜头重建出彩色点云，写进 assets/cloud.bin。

运行方式：
    python3 samples/T-021/reconstruct.py
"""
import json
import math
import os
import shutil
import subprocess
import sys
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
ASSETS = HERE / "assets"
BUILD = Path("/tmp/t021_build")
BLENDER = "/Applications/Blender.app/Contents/MacOS/blender"
FFMPEG = str(Path.home() / ".local/bin/ffmpeg")

POLYHAVEN_FILES_API = "https://api.polyhaven.com/files/marble_bust_01"

BLENDER_SCRIPT = r'''
import bpy
import json
import math
import os
import sys
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:]
model_path, out_dir = argv[0], argv[1]
video_dir = os.path.join(out_dir, "video_frames")
os.makedirs(video_dir, exist_ok=True)

# Clean scene
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# Render engine: EEVEE (fast + high quality on Apple Silicon Metal)
for eng in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE"):
    try:
        scene.render.engine = eng
        break
    except Exception:
        pass

scene.view_settings.view_transform = "AgX" if "AgX" in [i.identifier for i in scene.view_settings.bl_rna.properties["view_transform"].enum_items] else "Filmic"
scene.view_settings.exposure = 0.15

# World: rich twilight museum courtyard sky
world = bpy.data.worlds.new("CourtyardWorld")
scene.world = world
world.use_nodes = True
wn = world.node_tree.nodes
wl = world.node_tree.links
wn.clear()
w_out = wn.new("ShaderNodeOutputWorld")
w_bg = wn.new("ShaderNodeBackground")
w_bg.inputs["Strength"].default_value = 0.85
w_grad = wn.new("ShaderNodeTexGradient")
w_grad.gradient_type = "LINEAR"
w_ramp = wn.new("ShaderNodeValToRGB")
w_ramp.color_ramp.elements[0].position = 0.0
w_ramp.color_ramp.elements[0].color = (0.04, 0.06, 0.10, 1.0)
w_ramp.color_ramp.elements[1].position = 0.55
w_ramp.color_ramp.elements[1].color = (0.12, 0.17, 0.26, 1.0)
e2 = w_ramp.color_ramp.elements.new(1.0)
e2.color = (0.28, 0.22, 0.18, 1.0)
w_tex = wn.new("ShaderNodeTexCoord")
w_sep = wn.new("ShaderNodeSeparateXYZ")
w_map = wn.new("ShaderNodeMapRange")
w_map.inputs["From Min"].default_value = -0.2
w_map.inputs["From Max"].default_value = 0.8
wl.new(w_tex.outputs["Generated"], w_sep.inputs["Vector"])
wl.new(w_sep.outputs["Z"], w_map.inputs["Value"])
wl.new(w_map.outputs["Result"], w_ramp.inputs["Fac"])
wl.new(w_ramp.outputs["Color"], w_bg.inputs["Color"])
wl.new(w_bg.outputs["Background"], w_out.inputs["Surface"])

# Import CC0 marble bust
bpy.ops.import_scene.gltf(filepath=model_path)
imported = [o for o in bpy.context.scene.objects if o.type == "MESH"]

# Compute bounding box & normalize bust so base rests at z=0.42 (on pedestal) and height = 0.95m
min_v = Vector((1e9, 1e9, 1e9))
max_v = Vector((-1e9, -1e9, -1e9))
for obj in imported:
    for corner in obj.bound_box:
        wc = obj.matrix_world @ Vector(corner)
        for i in range(3):
            min_v[i] = min(min_v[i], wc[i])
            max_v[i] = max(max_v[i], wc[i])

size = max_v - min_v
scale_f = 0.95 / max(size.z, 1e-4)
center_xy = Vector(((min_v.x + max_v.x) * 0.5, (min_v.y + max_v.y) * 0.5, min_v.z))

parent = bpy.data.objects.new("BustRoot", None)
scene.collection.objects.link(parent)
for obj in imported:
    obj.parent = parent
parent.scale = (scale_f, scale_f, scale_f)
parent.location = (-center_xy.x * scale_f, -center_xy.y * scale_f, -center_xy.z * scale_f + 0.42)
bpy.context.view_layer.update()

# Pedestal (sculpted dark basalt cylinder with brass trim ring)
def make_mat(name, color, rough=0.45, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    return m

mat_ped = make_mat("BasaltPedestal", (0.11, 0.12, 0.15), rough=0.55, metal=0.05)
mat_brass = make_mat("BrassRing", (0.76, 0.58, 0.28), rough=0.28, metal=0.88)

bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=0.44, depth=0.42, location=(0, 0, 0.21))
ped = bpy.context.active_object
ped.name = "Pedestal"
ped.data.materials.append(mat_ped)

bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=0.52, depth=0.06, location=(0, 0, 0.03))
ped_base = bpy.context.active_object
ped_base.name = "PedestalBase"
ped_base.data.materials.append(mat_ped)

bpy.ops.mesh.primitive_torus_add(major_radius=0.445, minor_radius=0.012, major_segments=64, minor_segments=16, location=(0, 0, 0.415))
ring = bpy.context.active_object
ring.name = "BrassRing"
ring.data.materials.append(mat_brass)

# Courtyard floor with subtle procedural stone tiles (gives great texture for 3DGS + AR ground reference)
bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=4.8, depth=0.04, location=(0, 0, -0.02))
floor = bpy.context.active_object
floor.name = "CourtyardFloor"
m_floor = bpy.data.materials.new("StoneFloor")
m_floor.use_nodes = True
fn = m_floor.node_tree.nodes
fl = m_floor.node_tree.links
bsdf = fn.get("Principled BSDF")
bsdf.inputs["Roughness"].default_value = 0.68
brick = fn.new("ShaderNodeTexBrick")
brick.inputs["Color1"].default_value = (0.16, 0.17, 0.20, 1.0)
brick.inputs["Color2"].default_value = (0.12, 0.13, 0.16, 1.0)
brick.inputs["Mortar"].default_value = (0.06, 0.07, 0.09, 1.0)
brick.inputs["Scale"].default_value = 7.0
brick.inputs["Mortar Size"].default_value = 0.018
texc = fn.new("ShaderNodeTexCoord")
fl.new(texc.outputs["Object"], brick.inputs["Vector"])
fl.new(brick.outputs["Color"], bsdf.inputs["Base Color"])
floor.data.materials.append(m_floor)

# 4 architectural low stone bollards around courtyard for depth parallax
for i in range(4):
    ang = math.radians(45 + i * 90)
    bx, by = 1.65 * math.cos(ang), 1.65 * math.sin(ang)
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.09, depth=0.46, location=(bx, by, 0.23))
    b = bpy.context.active_object
    b.name = f"Bollard_{i}"
    b.data.materials.append(mat_ped)

# Three-point warm-cool museum lighting
def add_light(name, ltype, loc, energy, color, rot_target=(0, 0, 0.85), size=1.5):
    ld = bpy.data.lights.new(name=name, type=ltype)
    ld.energy = energy
    ld.color = color
    if ltype == "AREA":
        ld.size = size
    lo = bpy.data.objects.new(name=name, object_data=ld)
    scene.collection.objects.link(lo)
    lo.location = loc
    direction = Vector(rot_target) - lo.location
    lo.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    return lo

add_light("KeySun", "AREA", (2.8, -2.6, 3.0), 320, (1.0, 0.88, 0.72), size=1.8)
add_light("FillSky", "AREA", (-3.0, 1.8, 2.2), 130, (0.62, 0.78, 1.0), size=2.4)
add_light("RimWarm", "AREA", (-1.0, 3.2, 2.4), 190, (1.0, 0.76, 0.54), size=1.4)
add_light("TopSoft", "AREA", (0.0, 0.0, 4.2), 80, (0.85, 0.90, 1.0), size=2.2)

# Camera
cam_data = bpy.data.cameras.new("OrbitCam")
cam_data.lens = 42.0
cam_data.sensor_width = 36.0
cam_data.clip_start = 0.05
cam_data.clip_end = 100.0
cam = bpy.data.objects.new("OrbitCam", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam

TARGET = Vector((0.0, 0.0, 0.82))

def set_cam_orbit(az_rad, elev_rad, radius):
    x = radius * math.cos(elev_rad) * math.cos(az_rad)
    y = radius * math.cos(elev_rad) * math.sin(az_rad)
    z = TARGET.z + radius * math.sin(elev_rad)
    cam.location = (x, y, z)
    direction = TARGET - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    bpy.context.view_layer.update()

# Render smooth 8-second (240 frames @ 30fps) 1280x720 orbit video
VW, VH = 1280, 720
N_VID = 240
scene.render.resolution_x = VW
scene.render.resolution_y = VH
scene.render.image_settings.file_format = "JPEG"
scene.render.image_settings.quality = 90

v_fl_x = (cam_data.lens / cam_data.sensor_width) * VW
video_poses = []
for f_i in range(N_VID):
    u = f_i / N_VID
    az = -math.pi * 0.65 + u * 2.0 * math.pi
    elev = math.radians(15.0 + 7.5 * math.sin(u * 2.0 * math.pi))
    rad = 2.35 - 0.14 * math.sin(u * 2.0 * math.pi)
    set_cam_orbit(az, elev, rad)
    scene.render.filepath = os.path.join(video_dir, f"f_{f_i:04d}.jpg")
    bpy.ops.render.render(write_still=True)
    video_poses.append([
        round(cam.location.x, 5),
        round(cam.location.y, 5),
        round(cam.location.z, 5),
    ])

# Export exact cameras.json for Three.js AR projection & dense reconstruction
cam_export = {
    "w": VW,
    "h": VH,
    "fov_y_deg": round(math.degrees(2.0 * math.atan(VH / (2.0 * v_fl_x))), 4),
    "fl_x": round(v_fl_x, 3),
    "fps": 30,
    "frames": N_VID,
    "target": [TARGET.x, TARGET.y, TARGET.z],
    "orbit_positions": video_poses,
    "anchors": [
        {"id": "crown", "label": "雕像冠顶", "sub": "Z = 1.37 m", "pos": [0.0, 0.0, 1.37]},
        {"id": "shoulder", "label": "大理石肩线", "sub": "CC0 网格 · PBR", "pos": [0.24, -0.08, 0.86]},
        {"id": "pedestal", "label": "玄武岩基座", "sub": "Ø 0.88 m · H 0.42 m", "pos": [-0.44, -0.10, 0.42]},
        {"id": "bollard", "label": "广场参考标柱", "sub": "R = 1.65 m", "pos": [1.167, 1.167, 0.46]},
    ],
}
with open(os.path.join(out_dir, "cameras.json"), "w") as f:
    json.dump(cam_export, f, ensure_ascii=False, separators=(",", ":"))

print("BLENDER_DONE", N_VID)
'''


def download_model():
    model_dir = BUILD / "model"
    req = urllib.request.Request(POLYHAVEN_FILES_API, headers={"User-Agent": "AI-Coding-Video/1.0"})
    with urllib.request.urlopen(req, timeout=30) as r:
        meta = json.load(r)
    entry = meta["gltf"]["1k"]["gltf"]
    files = {"marble_bust_01_1k.gltf": entry["url"]}
    for rel, info in entry.get("include", {}).items():
        files[rel] = info["url"]
    for rel, url in files.items():
        dst = model_dir / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        if not dst.exists():
            print(f"Downloading {rel}...")
            r2 = urllib.request.Request(url, headers={"User-Agent": "AI-Coding-Video/1.0"})
            with urllib.request.urlopen(r2, timeout=60) as resp, open(dst, "wb") as f:
                shutil.copyfileobj(resp, f)
    return model_dir / "marble_bust_01_1k.gltf"


def run_blender(model_gltf: Path):
    script_path = BUILD / "blender_orbit.py"
    script_path.write_text(BLENDER_SCRIPT)
    cmd = [BLENDER, "-b", "--python", str(script_path), "--", str(model_gltf), str(BUILD)]
    print("Running Blender 5.3 orbit render...")
    subprocess.run(cmd, check=True)


def encode_orbit_video():
    out_mp4 = ASSETS / "orbit.mp4"
    cmd = [
        FFMPEG, "-y",
        "-framerate", "30",
        "-i", str(BUILD / "video_frames/f_%04d.jpg"),
        "-c:v", "libx264", "-pix_fmt", "yuv420p",
        "-crf", "24", "-preset", "medium",
        "-an", "-map_metadata", "-1",
        "-movflags", "+faststart",
        str(out_mp4),
    ]
    subprocess.run(cmd, check=True)
    print(f"Encoded {out_mp4} ({out_mp4.stat().st_size / 1024:.1f} KB)")

    # Copy 3 stripped keyframes as multi-view photo assets
    for k_idx, frame_num in enumerate([0, 12, 28], start=1):
        src = BUILD / f"train/images/frame_{frame_num:03d}.png"
        dst = ASSETS / f"view_{k_idx:02d}.jpg"
        subprocess.run([
            FFMPEG, "-y", "-i", str(src),
            "-vf", "scale=640:-1", "-q:v", "4", "-map_metadata", "-1",
            str(dst),
        ], check=True)


def main():
    ASSETS.mkdir(parents=True, exist_ok=True)
    BUILD.mkdir(parents=True, exist_ok=True)
    model_gltf = download_model()
    run_blender(model_gltf)
    encode_orbit_video()
    shutil.copy2(BUILD / "cameras.json", ASSETS / "cameras.json")
    subprocess.run([sys.executable, str(HERE / "dense.py")], check=True)   # 从环绕镜头重建彩色点云

    # Copy CC0 music track from T-015 if not already present
    music_dst = ASSETS / "music.mp3"
    music_src = HERE.parent / "T-015/assets/music.mp3"
    if not music_dst.exists() and music_src.exists():
        shutil.copy2(music_src, music_dst)
    print("ALL_DONE")


if __name__ == "__main__":
    main()
