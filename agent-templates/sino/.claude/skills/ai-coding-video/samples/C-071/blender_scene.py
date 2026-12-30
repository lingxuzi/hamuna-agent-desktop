"""C-071 Blender 程序化场景：全部用 bpy 从零建模（月夜湖心亭、曲桥、喀斯特远山、岸边人家、松林），不用任何外部资产。
只管建模、材质、灯光和渲染；渲染什么由 render_blender.py 调。坐标：x 右、y 向远处、z 向上，水面在 z=0，单位米。"""
import math
import bpy
import numpy as np

SHELLS = [(9.0, 46.0, 27.0), (-13.0, 52.0, 31.0), (3.0, 40.0, 35.0)]   # 三处烟花的位置，合成时用同一组
PAV = (-5.2, 0.0)                                                      # 亭子中心
MOON = (62.0, 230.0, 92.0)


def fbm(x, y, seed=0, octv=6, ridge=False):
    """数值噪声叠加；ridge=True 时出山脊"""
    def vn(x, y, s):
        i, j = np.floor(x), np.floor(y); f, g = x - i, y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g)
        h = lambda a, b: np.modf(np.abs(np.sin(a * 127.1 + b * 311.7 + s * 74.7) * 43758.5453))[0]
        return (h(i, j) * (1 - f) + h(i + 1, j) * f) * (1 - g) + (h(i, j + 1) * (1 - f) + h(i + 1, j + 1) * f) * g
    a, s = .5, 0
    for o in range(octv):
        n = vn(x, y, seed + o); s = s + a * ((1 - abs(2 * n - 1)) if ridge else n); x, y, a = x * 2.03 + 1.7, y * 2.03 - 3.1, a * .5
    return s


class Mesh:
    """攒顶点和面，最后变成一个物体"""
    def __init__(self): self.v, self.f, self.n = [], [], 0

    def add(self, v, f):
        self.v.append(np.asarray(v, float)); self.f += [tuple(i + self.n for i in q) for q in f]; self.n += len(v); return self

    def grid(self, P):
        a, b = P.shape[:2]
        return self.add(P.reshape(-1, 3), [(i * b + j, i * b + j + 1, (i + 1) * b + j + 1, (i + 1) * b + j) for i in range(a - 1) for j in range(b - 1)])

    def box(self, c, s, rot=0):
        v = np.array([[x, y, z] for x in (-.5, .5) for y in (-.5, .5) for z in (-.5, .5)]) * s; k, q = math.cos(rot), math.sin(rot)
        return self.add(np.column_stack([v[:, 0] * k - v[:, 1] * q, v[:, 0] * q + v[:, 1] * k, v[:, 2]]) + c, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])

    def lathe(self, prof, c=(0, 0, 0), n=24, rot=0):
        """prof：[(半径, 高)…] 绕竖轴转一圈"""
        a = np.linspace(0, 2 * math.pi, n + 1) + rot; p = np.asarray(prof, float)
        return self.grid(np.stack([np.outer(p[:, 0], np.cos(a)) + c[0], np.outer(p[:, 0], np.sin(a)) + c[1], np.outer(p[:, 1], np.ones_like(a)) + c[2]], -1)[::-1])

    def tube(self, pts, r, n=10):
        P = np.asarray(pts, float); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); U = np.cross(T, [0, 0, 1.0]); U /= np.linalg.norm(U, axis=1, keepdims=True) + 1e-9; V = np.cross(U, T)
        a = np.linspace(0, 2 * math.pi, n + 1); r = np.broadcast_to(np.asarray(r, float), len(P))[:, None, None]
        return self.grid(P[:, None] + r * (U[:, None] * np.cos(a)[None, :, None] + V[:, None] * np.sin(a)[None, :, None]))


class Scene:
    def __init__(self):
        bpy.ops.wm.read_factory_settings(use_empty=True); self.s = bpy.context.scene; self.parts, self.lights, self.mats = [], {}, {}
        self.materials(); self.build()

    # ---------- 材质 ----------
    def mat(self, name, color, rough=.6, metal=0, emit=None, var=0, scale=4, bump=0, coat=0, fog=True, spec=.5):
        m = bpy.data.materials.new(name); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']; out = n['Material Output']
        b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat; b.inputs['Specular IOR Level'].default_value = spec
        if var or bump:
            tc = n.new('ShaderNodeNewGeometry'); nz = n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = scale; nz.inputs['Detail'].default_value = 8; l.new(tc.outputs['Position'], nz.inputs['Vector'])
            if var:
                r = n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = .32, .68
                r.color_ramp.elements[0].color = (*[c * (1 - var) for c in color], 1); r.color_ramp.elements[1].color = (*[min(1, c * (1 + var)) for c in color], 1); l.new(nz.outputs['Fac'], r.inputs['Fac']); l.new(r.outputs['Color'], b.inputs['Base Color'])
            if bump: bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .05; l.new(nz.outputs['Fac'], bp.inputs['Height']); l.new(bp.outputs['Normal'], b.inputs['Normal'])
        if emit: b.inputs['Emission Color'].default_value = (*emit[:3], 1); b.inputs['Emission Strength'].default_value = emit[3]
        if fog:   # 夜雾：越远越溶进天色，贴着水面更浓
            e = n.new('ShaderNodeEmission'); e.name = 'fog'; e.inputs[0].default_value = (.020, .040, .095, 1); mx = n.new('ShaderNodeMixShader'); cd = n.new('ShaderNodeCameraData'); g = n.new('ShaderNodeNewGeometry'); sp = n.new('ShaderNodeSeparateXYZ'); l.new(g.outputs['Position'], sp.inputs[0])
            f = n.new('ShaderNodeMath'); f.operation = 'MULTIPLY_ADD'; f.inputs[1].default_value = 1 / 330; f.inputs[2].default_value = -.09; l.new(cd.outputs['View Distance'], f.inputs[0])
            h = n.new('ShaderNodeMapRange'); h.inputs['From Min'].default_value = 0; h.inputs['From Max'].default_value = 45; h.inputs['To Min'].default_value = 1.7; h.inputs['To Max'].default_value = .7; l.new(sp.outputs['Z'], h.inputs['Value'])
            k = n.new('ShaderNodeMath'); k.operation = 'MULTIPLY'; k.use_clamp = True; l.new(f.outputs[0], k.inputs[0]); l.new(h.outputs[0], k.inputs[1]); l.new(k.outputs[0], mx.inputs[0]); l.new(b.outputs[0], mx.inputs[1]); l.new(e.outputs[0], mx.inputs[2]); l.new(mx.outputs[0], out.inputs['Surface'])
        self.mats[name] = m; return m

    def materials(self):
        M = self.mat
        M('roof', (.030, .105, .115), .30, coat=.4, var=.45, scale=3); M('ridge', (.10, .16, .15), .35, coat=.3); M('gold', (.85, .52, .16), .28, metal=1)
        M('red', (.40, .035, .022), .33, coat=.5, var=.2, scale=6); M('wood', (.16, .055, .03), .5, var=.3, scale=8); M('beam', (.05, .15, .19), .5, var=.4, scale=9); M('stone', (.30, .30, .31), .75, var=.35, scale=2.2, bump=.5)
        M('rock', (.070, .088, .080), .9, var=.35, scale=.6, bump=.5); M('pine', (.018, .055, .034), .85, var=.5, scale=1.1); M('wall', (.42, .38, .33), .85, var=.15); M('tile', (.045, .05, .06), .6)
        M('leaf', (.028, .095, .05), .55, var=.4, scale=1.5, spec=.35); M('petal', (.75, .28, .38), .5)
        M('lantern', (.7, .06, .02), .6, emit=(1, .13, .025, 4), fog=False); M('window', (.9, .5, .2), .6, emit=(1, .46, .13, 3), fog=False)
        m = M('water', (.004, .012, .022), .045, fog=False); n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']; b.inputs['IOR'].default_value = 1.33; h = None
        for sc, st, d in (((.35, 1.1, 1), .22, .10), ((1.3, 3.6, 1), .16, .035)):
            g = n.new('ShaderNodeNewGeometry'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = sc; z = n.new('ShaderNodeTexNoise'); z.inputs['Scale'].default_value = 1; z.inputs['Detail'].default_value = 3
            bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = st; bp.inputs['Distance'].default_value = d; l.new(g.outputs['Position'], mp.inputs[0]); l.new(mp.outputs[0], z.inputs['Vector']); l.new(z.outputs['Fac'], bp.inputs['Height'])
            if h: l.new(h.outputs[0], bp.inputs['Normal'])
            h = bp
        l.new(h.outputs[0], b.inputs['Normal'])
        c = bpy.data.materials.new('clay'); c.use_nodes = True; p = c.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = (.62, .61, .59, 1); p.inputs['Roughness'].default_value = .8; self.mats['clay'] = c
        c = bpy.data.materials.new('claywater'); c.use_nodes = True; p = c.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = (.17, .23, .30, 1); p.inputs['Roughness'].default_value = .35; self.mats['claywater'] = c
        m = bpy.data.materials.new('moon'); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; n.clear(); o = n.new('ShaderNodeOutputMaterial'); e = n.new('ShaderNodeEmission'); e.inputs[1].default_value = .62; tc = n.new('ShaderNodeTexCoord'); z = n.new('ShaderNodeTexNoise'); z.inputs['Scale'].default_value = 1.5; z.inputs['Detail'].default_value = 7; z.inputs['Roughness'].default_value = .62
        r = n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = .40, .60; r.color_ramp.elements[0].color = (.42, .43, .46, 1); r.color_ramp.elements[1].color = (1, .93, .78, 1); l.new(tc.outputs['Object'], z.inputs[0]); l.new(z.outputs['Fac'], r.inputs[0]); l.new(r.outputs[0], e.inputs[0]); l.new(e.outputs[0], o.inputs[0]); self.mats['moon'] = m

    # ---------- 物体 ----------
    def put(self, name, mesh, mat, at, smooth=False, kind='drop', pivot=(0, 0, 0)):
        """at：灰模搭建时这一件出现的时刻（0–1）；kind：drop 从上落下、grow 从地里长高、pop 原地弹出"""
        d = bpy.data.meshes.new(name); p = np.asarray(pivot, float); d.from_pydata((np.concatenate(mesh.v) - p).tolist(), [], mesh.f); d.materials.append(self.mats[mat]); d.validate()
        if smooth: d.polygons.foreach_set('use_smooth', [True] * len(d.polygons))
        o = bpy.data.objects.new(name, d); o.location = p; self.s.collection.objects.link(o); self.parts.append([o, at, kind, tuple(p), 1.0]); return o

    def inst(self, src, loc, s, rot, at):
        o = bpy.data.objects.new(src.name, src.data); o.location = loc; o.scale = (s,) * 3; o.rotation_euler = (0, 0, rot); self.s.collection.objects.link(o); self.parts.append([o, at, 'pop', tuple(loc), s]); return o

    def light(self, group, kind, loc, energy, color, size=.3):
        d = bpy.data.lights.new(group, kind); d.energy = energy; d.color = color
        if kind == 'SUN': d.angle = size
        else: d.shadow_soft_size = size
        o = bpy.data.objects.new(group, d); o.location = loc; self.s.collection.objects.link(o); self.lights.setdefault(group, []).append(o); return o

    def roof(self, R, H, z, top, at, name):
        """六角攒尖：每面一块曲面，向内凹、檐角翘起，瓦垄是真起伏"""
        cx, cy = PAV; m, rg = Mesh(), Mesh(); u, v = np.linspace(-1, 1, 113), np.linspace(0, 1, 30); V, U = np.meshgrid(v, u, indexing='ij')
        for k in range(6):
            a = math.pi / 3 * k + math.pi / 6; half = math.tan(math.pi / 6); lift = np.abs(U) ** 3.2 * (1 - V) ** 2.2
            r = (R * (1 - V) + top * V) * (1 + .07 * lift); h = z + H * V ** 1.55 + .85 * lift * R / 5 + .045 * np.abs(np.cos(U * 14 * math.pi)) * (1 - V * .4)
            x, y = r, r * half * U; m.grid(np.stack([cx + x * math.cos(a) - y * math.sin(a), cy + x * math.sin(a) + y * math.cos(a), h], -1))
            b = math.pi / 3 * k + math.pi / 3; vv = np.linspace(-.05, 1, 26); lf = np.clip(1 - vv, 0, 1.1) ** 2.2; rr = (R * (1 - vv) + top * vv) * (1 + .07 * lf) / math.cos(math.pi / 6)
            rg.tube(np.column_stack([cx + rr * math.cos(b), cy + rr * math.sin(b), z + H * np.clip(vv, 0, 1) ** 1.55 + .85 * lf * R / 5 + .1]), .11)
            m2 = np.linspace(-1, 1, 40); rr = R * (1 + .07 * np.abs(m2) ** 3.2); y = rr * half * m2; rg.tube(np.column_stack([cx + rr * math.cos(a) - y * math.sin(a), cy + rr * math.sin(a) + y * math.cos(a), z + .85 * np.abs(m2) ** 3.2 * R / 5 - .03]), .075, 8)
        o = self.put(name, m, 'roof', at, True); md = o.modifiers.new('t', 'SOLIDIFY'); md.thickness = .13; md.offset = -1; self.put(name + '_ridge', rg, 'ridge', at + .03, True)

    def build(self):
        rng = np.random.default_rng(71); cx, cy = PAV; hexa = lambda R, k: (cx + R * math.cos(math.pi / 3 * k), cy + R * math.sin(math.pi / 3 * k)); P = Mesh
        w = P().grid(np.stack(np.meshgrid([-500., 500], [-80., 500], [0.], indexing='ij'), -1)[:, :, 0]); self.water = self.put('water', w, 'water', -1); self.parts.pop()
        # 台基：两级六角石台加踏步
        self.put('base', P().lathe([(0, -1.2), (5.1, -1.2), (5.1, .42), (5.0, .5), (0, .5)], (cx, cy, 0), 6), 'stone', .20, kind='grow'); self.put('base2', P().lathe([(4.5, .5), (4.5, .9), (4.42, .98), (0, .98)], (cx, cy, 0), 6), 'stone', .24, kind='grow')
        # 柱、枋、斗拱、栏杆
        for k in range(6):
            x, y = hexa(3.7, k); self.put(f'col{k}', P().lathe([(.34, 0), (.34, .16), (.25, .28), (.215, .34), (.2, 3.7)], (x, y, .98), 20), 'red', .30 + k * .018, True, 'grow', (x, y, .98))
        bm, br, ra, bg = P(), P(), P(), P()
        for k in range(6):
            a, b = np.array(hexa(3.7, k)), np.array(hexa(3.7, k + 1)); c = (a + b) / 2; L = np.linalg.norm(b - a); rot = math.atan2(*(b - a)[::-1])
            for z, h in ((4.45, .34), (4.02, .16)): bm.box((*c, z), (L, .16, h), rot)
            for i in range(9): bm.box((*(a + (b - a) * (i + .5) / 9), 4.2), (.05, .07, .22), rot)
            for i in range(7):
                q = a + (b - a) * i / 6; n = (c - np.array(PAV)); n /= np.linalg.norm(n)
                for j in range(3): br.box((*(q + n * .17 * j), 4.72 + j * .13), (.30 + .12 * j, .24 + .16 * j, .10), rot)
            if k != 5:
                for z in (1.95, 1.72, 1.2): ra.box((*c, z), (L, .09, .08), rot)
                for i in range(13): ra.box((*(a + (b - a) * (i + .5) / 13), 1.46), (.045, .05, .5), rot)
                for i in range(6): ra.box((*(a + (b - a) * (i + .5) / 6), 1.83), (.16, .05, .16), rot)
                bg.box((*(c - n * .28), 1.42), (L * .86, .42, .08), rot)
        self.put('beam', bm, 'beam', .44); self.put('bracket', br, 'gold', .47); self.put('rail', ra, 'red', .50); self.put('bench', bg, 'wood', .50)
        self.put('ceil', P().lathe([(0, 5.06), (4.3, 5.02)], (cx, cy, 0), 6), 'wood', .5)
        self.roof(5.7, 1.75, 5.0, 2.3, .55, 'roof1'); up, ub = P(), P()
        for k in range(6):
            a, b = np.array(hexa(2.15, k)), np.array(hexa(2.15, k + 1)); c = (a + b) / 2; L = np.linalg.norm(b - a); rot = math.atan2(*(b - a)[::-1]); up.lathe([(.12, 0), (.12, 1.35)], (*a, 6.55), 12); ub.box((*c, 7.8), (L, .14, .26), rot); ub.box((*c, 6.95), (L, .1, .1), rot)
            for i in range(8): ub.box((*(a + (b - a) * (i + .5) / 8), 7.36), (.045, .06, .8), rot)
        self.put('up', up, 'red', .61, True); self.put('upb', ub, 'wood', .63); self.put('upglow', P().lathe([(1.7, 6.7), (1.7, 7.85)], (cx, cy, 0), 6), 'window', .63)
        self.roof(3.7, 2.35, 7.9, .16, .67, 'roof2'); self.put('finial', P().lathe([(.0, 0), (.3, 0), (.34, .16), (.16, .3), (.26, .5), (.33, .72), (.24, .96), (.1, 1.1), (.13, 1.22), (.03, 1.62), (0, 1.7)], (cx, cy, 10.2), 24), 'gold', .73, True)
        ln, lc = P(), P(); self.lan = []
        for k in range(6):
            x, y = hexa(5.55, k); self.lan.append((x, y, 4.75)); ln.lathe([(.0, -.3), (.17, -.28), (.29, -.12), (.32, .02), (.29, .16), (.17, .3), (0, .32)], (x, y, 4.7), 20); lc.lathe([(.13, -.36), (.18, -.3), (.18, -.27), (0, -.27)], (x, y, 4.7), 14); lc.lathe([(0, .3), (.18, .3), (.18, .34), (.1, .38), (.012, .4), (.012, 1.0)], (x, y, 4.7), 14); lc.lathe([(.05, -.75), (.03, -.36)], (x, y, 4.7), 8)
        self.put('lantern', ln, 'lantern', .78, True); self.put('lcap', lc, 'gold', .78)
        # 曲桥：从亭子折向右前方
        pts = [(cx + 4.3, cy - .9), (3.2, -2.6), (6.4, 1.0), (11.6, -1.4), (15.2, 2.4), (24, 1.0)]; i0 = 0
        for s, (p, q) in enumerate(zip(pts, pts[1:])):
            p, q = np.array(p), np.array(q); d = q - p; L = np.linalg.norm(d); rot = math.atan2(*d[::-1]); nrm = np.array([-d[1], d[0]]) / L; dk, rl = P(), P(); n = int(L / .34)
            for i in range(n): dk.box((*(p + d * (i + .5) / n), .86), (.31, 1.7, .08), rot)
            for e in (-1, 1):
                dk.box((*(p + d / 2 + nrm * .78 * e), .76), (L, .12, .16), rot); rl.box((*(p + d / 2 + nrm * .8 * e), 1.62), (L + .1, .09, .08), rot); rl.box((*(p + d / 2 + nrm * .8 * e), 1.2), (L, .05, .05), rot); m = max(2, int(L / 1.25))
                for i in range(m + 1): rl.box((*(p + d * i / m + nrm * .8 * e), 1.3), (.11, .11, .82), rot); dk.lathe([(.09, -1.2), (.09, .8)], (*(p + d * i / m + nrm * .7 * e), 0), 8)
            self.put(f'deck{s}', dk, 'wood', .40 + s * .05); self.put(f'brail{s}', rl, 'red', .43 + s * .05)
        # 桥头小灯
        bl = P()
        for p in pts[1:5]: bl.lathe([(0, 1.75), (.11, 1.78), (.15, 1.92), (.11, 2.06), (0, 2.1)], (p[0], p[1] - .8, 0), 14); self.lan.append((p[0], p[1] - .8, 1.95))
        self.put('blamp', bl, 'lantern', .8, True)
        # 远山：四重喀斯特峰林
        def hills(x, y, seed, H, sc):
            r = fbm(x / sc, y / sc * .8, seed, 5); pk = np.zeros_like(x); rg = np.random.default_rng(seed)
            for _ in range(26): px, py, rr, hh = rg.uniform(-230, 230), y.mean() + rg.uniform(-8, 8), rg.uniform(11, 26), rg.uniform(.35, 1); d = np.hypot((x - px) / rr, (y - py) / 17); pk = np.maximum(pk, hh * np.clip(1 - d ** 2.3, 0, 1) ** .72)
            return H * (pk * (.75 + .5 * r) + .10 * r) + 5 * (fbm(x / 7, y / 7, seed + 9, 5, True) - .5) * (pk > .02) * np.clip(pk * 3, 0, 1)
        for i, (y0, H) in enumerate(((78, 15), (118, 33), (168, 52), (225, 74))):
            X, Y = np.meshgrid(np.linspace(-240, 240, 640), np.linspace(y0 - 20, y0 + 20, 60)); Z = hills(X, Y, 11 + i * 7, H, 40 + i * 12) * np.clip((20 - np.abs(Y - y0)) / 5, 0, 1) - .6 * (i > 0)
            if i == 0: Z = np.maximum(Z, (1.0 + 1.2 * fbm(X / 9, Y / 9, 3)) * np.clip((Y - y0 + 20) / 4, 0, 1) - .3); near = (X, Y, Z)
            self.put(f'hill{i}', P().grid(np.stack([X, Y, Z], -1)), 'rock', .02 + .05 * (3 - i), True, 'grow')
        # 松林：近岸山坡
        t = P().lathe([(.09, 0), (.07, .8)], n=6)
        for j in range(5): t.lathe([(.95 - j * .16, .55 + j * .5), (.0, 1.55 + j * .52)], n=9, rot=j)
        tree = self.put('pine', t, 'pine', .16, kind='pop', pivot=(0, 0, 0)); tree.location = (0, -300, -50); self.parts.pop(); X, Y, Z = near
        for _ in range(1500):
            i, j = rng.integers(2, 44), rng.integers(4, 636)
            if Z[i, j] > .7 and fbm(np.array([X[i, j] / 14]), np.array([Y[i, j] / 14]), 5, 3)[0] > .40: self.inst(tree, (X[i, j], Y[i, j], Z[i, j] - .15), rng.uniform(.9, 2.1), rng.uniform(0, 6), .16 + rng.uniform(0, .5))
        # 岸边人家
        for i, x in enumerate((-46, -40, -35.5, -29, 10, 15.5, 20, 26.5, 33, 38, 45, 52)):
            y, L, h = 57 + rng.uniform(0, 3), rng.uniform(3.4, 5.4), rng.uniform(2.2, 3.4); wl, rf, wd = P(), P(), P(); wl.box((x, y, .8 + h / 2), (L, 3, h)); wl.box((x, y, .2), (L + 1, 4, 1.4)); z = .8 + h
            s = np.linspace(-1, 1, 15); g = np.stack([np.stack([np.full(15, x + e * (L / 2 + .5)), y + s * 2.2, z - .25 + 1.5 * (1 - np.abs(s)) ** 1.25 + .1 * abs(e)], -1) for e in (-1, -.6, 0, .6, 1)]); rf.grid(g)
            for k in range(3): wd.box((x + (k - 1) * L / 3.3, y - 1.52, .8 + h * .55), (L / 6, .06, h * .36))
            self.put(f'h{i}w', wl, 'wall', .58 + i * .015, kind='pop', pivot=(x, y, .5)); r = self.put(f'h{i}r', rf, 'tile', .6 + i * .015, pivot=(x, y, z)); r.modifiers.new('t', 'SOLIDIFY').thickness = .16; self.put(f'h{i}o', wd, 'window', .62 + i * .015, kind='pop', pivot=(x, y, z - 1)); self.lan.append((x, y - 3, 2.2, 5))
        # 荷叶荷花
        lf, fl = P(), P()
        for _ in range(150):
            g = rng.choice(3); x, y = [(-13, -10), (5.5, -12), (12, -7)][g] + rng.normal(0, 1, 2) * [(3.4, 1.9), (2.7, 1.3), (2.6, 1.2)][g]; r = rng.uniform(.28, .62); z = rng.choice([.03, .03, .03, rng.uniform(.2, .55)])
            if math.hypot(x - cx, y - cy) < 5.6: continue
            a0 = rng.uniform(0, 6); a = np.linspace(.12, 2 * math.pi - .12, 20) + a0; q = np.array([.02, .5, .85, 1.0]); lf.grid(np.stack([x + np.outer(q, np.cos(a)) * r, y + np.outer(q, np.sin(a)) * r, z + np.outer(q ** 3, .06 + .04 * np.sin(a * 5)) * (1 if z > .1 else .3)], -1))
            if z > .1: lf.tube([(x, y, -.2), (x + .02, y, z)], .015, 5)
            if rng.random() < .16:
                zz = z + .35; fl.tube([(x, y, -.1), (x, y + .01, zz)], .016, 5)
                for j in range(12): b = j * math.pi / 6 + (j % 2) * .2; k = .10 + .06 * (j % 2); s = np.linspace(0, 1, 6); wd_ = .055 * np.sin(np.pi * np.clip(s * .9 + .08, 0, 1)); rr = k * np.sin(s * 1.6); hh = zz + s * .24; e = np.array([-1, 0, 1.]); fl.grid(np.stack([x + rr[:, None] * math.cos(b) - wd_[:, None] * e * math.sin(b), y + rr[:, None] * math.sin(b) + wd_[:, None] * e * math.cos(b), hh[:, None] - .02 * (e == 0)], -1))
        self.put('leaf', lf, 'leaf', .82, True, 'pop'); self.put('lotus', fl, 'petal', .86, True, 'pop')
        self.moon = self.put('moon', P().lathe([(math.sin(a), -math.cos(a)) for a in np.linspace(0, math.pi, 30)], n=48), 'moon', -1, True); self.parts.pop(); self.moon.location = MOON; self.moon.scale = (11,) * 3
        # 灯：每组单独渲一层，合成时再按时间加
        self.light('moon', 'SUN', (0, 0, 50), .32, (.55, .70, 1), .02).rotation_euler = (math.radians(-52), 0, math.radians(-32)); self.light('moon', 'SUN', (0, 0, 50), .09, (.35, .55, 1), .4).rotation_euler = (math.radians(48), 0, math.radians(38))
        self.light('warm', 'POINT', (cx, cy, 3.9), 210, (1, .50, .18), .5)
        for q in self.lan: self.light('warm', 'POINT', (q[0], q[1], q[2] - .15), (26 if q[2] > 3 else 5) if len(q) == 3 else 42, (1, .34, .10), .3)
        for i, p in enumerate(SHELLS): self.light(f'fw{i}', 'POINT', p, 90000, (1, 1, 1), 2.5)

    # ---------- 镜头 ----------
    def camera(self, loc, look, lens):
        from mathutils import Vector
        if not self.s.camera: c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); self.s.collection.objects.link(c); self.s.camera = c; c.data.clip_end = 900
        c = self.s.camera; c.location = loc; c.rotation_euler = (Vector(look) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); c.data.lens = lens; c.data.sensor_fit = 'VERTICAL'; c.data.sensor_height = 24

    # ---------- 灰模 / 夜景 / 遮罩 ----------
    def world(self, night=None, flat=None):
        w = bpy.data.worlds.new('w'); w.use_nodes = True; self.s.world = w; n, l = w.node_tree.nodes, w.node_tree.links; b = n['Background']
        if flat: b.inputs[0].default_value = (*flat, 1); return
        g = n.new('ShaderNodeTexCoord'); s = n.new('ShaderNodeSeparateXYZ'); r = n.new('ShaderNodeValToRGB'); l.new(g.outputs['Generated'], s.inputs[0]); l.new(s.outputs['Z'], r.inputs[0]); e = r.color_ramp.elements; e[0].position, e[1].position = 0, .62; e[0].color = (.030, .062, .135, 1); e[1].color = (.003, .007, .024, 1); q = r.color_ramp.elements.new(.2); q.color = (.012, .028, .078, 1)
        z = n.new('ShaderNodeTexNoise'); z.inputs['Scale'].default_value = 2.2; z.inputs['Detail'].default_value = 7; mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1, 1, 4.5); l.new(g.outputs['Generated'], mp.inputs[0]); l.new(mp.outputs[0], z.inputs[0]); c = n.new('ShaderNodeMapRange'); c.inputs['From Min'].default_value = .47; c.inputs['From Max'].default_value = .78; c.inputs['To Max'].default_value = .055; l.new(z.outputs['Fac'], c.inputs[0])
        a = n.new('ShaderNodeMixRGB'); a.blend_type = 'ADD'; a.inputs[0].default_value = 1; l.new(r.outputs[0], a.inputs[1]); t = n.new('ShaderNodeMixRGB'); t.blend_type = 'MULTIPLY'; t.inputs[0].default_value = 1; t.inputs[2].default_value = (.55, .78, 1.25, 1); l.new(c.outputs[0], t.inputs[1]); l.new(t.outputs[0], a.inputs[2]); l.new(a.outputs[0], b.inputs[0])

    def look(self, group=None, clay=False, mask=False):
        """group：只留这一组灯（moon 层带天空和雾，warm 层带灯笼窗户的自发光）"""
        for k, v in self.lights.items():
            for o in v: o.hide_render = clay or mask or k != group
        self.moon.hide_render = clay or mask or group != 'moon'
        for m in self.mats.values():
            f = m.node_tree.nodes.get('fog')
            if f: f.inputs[1].default_value = 1 if group == 'moon' else 0
        for k, v in (('lantern', 4), ('window', 3)): self.mats[k].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = v if group == 'warm' else 0
        if clay or mask:
            em = {}
            if mask:
                for k, c in (('w', (1, 0, 0)), ('f', (0, 1, 0)), ('b', (0, 0, 1))): m = bpy.data.materials.new('m' + k); m.use_nodes = True; n = m.node_tree.nodes; n.clear(); o = n.new('ShaderNodeOutputMaterial'); e = n.new('ShaderNodeEmission'); e.inputs[0].default_value = (*c, 1); m.node_tree.links.new(e.outputs[0], o.inputs[0]); em[k] = m
            for o in self.s.objects:
                if o.type != 'MESH': continue
                far = o.name.startswith(('hill', 'pine', 'h')) ; o.data.materials[0] = (em['w'] if o is self.water else em['b'] if far else em['f']) if mask else self.mats['claywater' if o is self.water else 'clay']
        if clay: self.world(flat=(.40, .47, .55)); self.light('clay', 'SUN', (0, 0, 40), 3.4, (1, .93, .84), .05).rotation_euler = (math.radians(50), 0, math.radians(-38))
        elif group == 'moon': self.world(night=True)
        else: self.world(flat=(0, 0, 0))

    def pose(self, q):
        """灰模搭建到 q（0–1）时每个部件的位置"""
        for o, at, kind, p, s in self.parts:
            k = min(1, max(0, (q - at) / (.11 if kind != 'grow' else .16))); o.hide_render = k <= 0; e = 1 - (1 - k) ** 3; b = 1 + 1.9 * (k - 1) ** 3 + .9 * (k - 1) ** 2
            if kind == 'drop': o.location = (p[0], p[1], p[2] + (1 - e) * 7)
            elif kind == 'grow': o.scale = (1, 1, max(.001, e))
            else: o.scale = (max(.001, s * b),) * 3

    def render(self, path, w, h, spp, threads=0, denoise=True, alpha=False):
        r = self.s.render; r.engine = 'CYCLES'; c = self.s.cycles; c.device = 'CPU'; c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.use_denoising = denoise; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 5; c.diffuse_bounces = 3; c.glossy_bounces = 3; c.sample_clamp_indirect = 4; c.caustics_reflective = c.caustics_refractive = False
        r.use_persistent_data = True; r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 100; r.film_transparent = alpha; r.image_settings.file_format = 'OPEN_EXR'; r.image_settings.color_mode = 'RGBA'; r.image_settings.color_depth = '16'; r.image_settings.exr_codec = 'ZIP'; self.s.view_settings.view_transform = 'Raw'
        if threads: r.threads_mode, r.threads = 'FIXED', threads
        r.filepath = str(path); bpy.ops.render.render(write_still=True)
