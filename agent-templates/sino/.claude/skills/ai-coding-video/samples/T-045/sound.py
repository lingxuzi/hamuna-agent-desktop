"""T-045 书店年度小结：CC0 lo-fi 配乐（15 秒素材按小节接成 25 秒）+ CC0 界面音效，数字落定、便签贴上、转场各配一声"""
from pathlib import Path
import numpy as np
from scipy.ndimage import maximum_filter1d, minimum_filter1d, uniform_filter1d
from synth import SR, load, fade, bell, tick

HERE = Path(__file__).parent
BEAT = 0.8541                  # 配乐 70 BPM，和 scene.js 一致
FIRST = 0.108                  # 配乐第一拍
CUTS = [0, 4 * BEAT, 9 * BEAT, 14 * BEAT, 19 * BEAT, 23 * BEAT, 27 * BEAT, 25]


def music(dur):
    """素材只有 15 秒：先放第 0–12 拍，之后反复放第 4–12 拍（和声相同的两小节），接口处 80 毫秒交叉淡化"""
    src = load(HERE / "assets/music.mp3")
    nb = int(np.ceil(dur / BEAT)) + 1
    out = np.zeros((int((dur + 1) * SR), 2))
    xf = int(.08 * SR)
    seq = []                    # (输出起点拍, 源起点拍, 拍数)
    n = 0
    seq.append((0, 0, 12)); n = 12
    while n < nb:
        seq.append((n, 4, 8)); n += 8
    for o, s0, k in seq:
        a = int((FIRST + s0 * BEAT) * SR) - (xf if o else 0)
        b = int((FIRST + (s0 + k) * BEAT) * SR) + xf
        seg = src[max(a, 0):min(b, len(src))].copy()
        ramp = np.linspace(0, 1, xf)[:, None]
        if o:
            seg[:xf] *= ramp
        seg[-xf:] *= ramp[::-1]
        p = int(o * BEAT * SR) - (xf if o else 0)
        p = max(p, 0)
        e = min(p + len(seg), len(out))
        out[p:e] += seg[:e - p]
    out = out[:int(dur * SR)]
    # 原曲峰值和响度差得多（瞬态尖），轻轻压一下峰：前看 5 毫秒取包络，超过门限的部分平滑降下来，成片才能到 −14 LUFS
    pk = maximum_filter1d(np.abs(out).max(1), int(.005 * SR))
    thr = .5 * pk.max()
    g = np.minimum(1, thr / np.maximum(pk, 1e-9))
    g = uniform_filter1d(minimum_filter1d(g, int(.01 * SR)), int(.01 * SR))
    return out * g[:, None]


def score(m):
    sw, sel, drop = (load(HERE / f"assets/{n}.mp3") for n in ("swish", "select", "drop"))
    bed = music(m.dur)
    t = np.arange(len(bed)) / SR
    env = np.clip((m.dur - t) / 1.6, 0, 1) ** 1.5          # 最后 1.6 秒淡出
    env = np.minimum(env, np.clip(t / .25, 0, 1))
    m.put(bed * env[:, None], 0, 1.1)

    # 开场：灯亮一声、标题出来一声钟
    m.put(sel, .18, .5)
    m.put(bell(988, 2.2, ratio=3.01, index=1.2), .3, .12)
    m.put(bell(1319, 2.0, ratio=3.01, index=1.0), .6, .09)
    # 转场扫风
    for c in CUTS[1:7]:
        m.put(sw, c - .02, .5)
    # 每个数据分镜：大数字落定的重音（时刻和 scene.js 的 statBlock 一致）
    land = {1: 1.4, 2: 1.4, 3: 1.4, 4: 1.2, 5: 2.3}
    for i, d in land.items():
        m.put(drop, CUTS[i] + d - .03, .55)
    # 格子一格格亮（分镜 2：0.4–2.2 秒）、书脊一根根冒出（分镜 3：0.3–1.9 秒）、票根（分镜 5：0.3–1.6 秒）：轻轻的滴答
    for i, a, b, f in ((1, .4, 2.2, 3200), (2, .3, 1.9, 2600), (4, .3, 1.6, 3000)):
        for k in np.arange(a, b, .1):
            m.put(tick(m, f), CUTS[i] + k, .07)
    # 第二行数字、便签、绘本亮起、会员两行
    for i, d, g in ((1, 1.9, .3), (1, 2.7, .45), (2, 2.05, .4), (3, 1.0, .25), (3, 1.9, .3), (3, 2.6, .3), (4, 1.0, .3), (4, 1.8, .3), (5, 1.0, .3)):
        m.put(sel, CUTS[i] + d, g)
    # 漂流：书飞进书架的轻响
    for k in np.arange(.5, 3.3, .23):
        m.put(tick(m, 1800), CUTS[5] + k, .05)
    # 结尾：猫醒、字出来，一串钟
    e = CUTS[6]
    for j, f in enumerate((784, 988, 1175, 1568)):
        m.put(bell(f, 2.4, ratio=3.01, index=1.0), e + .25 + j * .14, .09)
