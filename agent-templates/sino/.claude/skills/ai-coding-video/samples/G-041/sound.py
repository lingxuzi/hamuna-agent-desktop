"""G-041 双人多机位专业访谈：4 段 1:1 音画同生中文问答原声 + CC0 轻柔演播室 Lofi 底乐自动避让 + 机位切换微音效"""
from pathlib import Path
import numpy as np
from synth import SR, fade, load

HERE = Path(__file__).resolve().parent


def loop_music(path, dur, xf=1.4):
    """将循环 CC0 配乐平滑交叉淡化延展至目标时长"""
    src = load(path)
    n_target = int(round(dur * SR))
    if len(src) >= n_target:
        return src[:n_target]
    n_xf = min(int(round(xf * SR)), len(src) // 4)
    out = np.zeros((n_target, 2), dtype=np.float32)
    step = len(src) - n_xf
    pos = 0
    while pos < n_target:
        chunk = src[:min(len(src), n_target - pos)].copy()
        if pos > 0 and n_xf > 0:
            k = min(n_xf, len(chunk))
            ramp = np.linspace(0.0, 1.0, k, dtype=np.float32)[:, None]
            out[pos:pos + k] = out[pos:pos + k] * (1.0 - ramp) + chunk[:k] * ramp
            if len(chunk) > k:
                out[pos + k:pos + len(chunk)] = chunk[k:]
        else:
            out[pos:pos + len(chunk)] = chunk
        pos += step
    return out


def score(m):
    a_dir = HERE / "assets"
    dur = m.dur

    # 1. CC0 演播室轻柔 Lofi 配乐（开场 0-1.45s 与收尾 21.85-22.80s 纯音乐呼吸，对白期间柔和让位）
    mus = loop_music(a_dir / "music.mp3", dur, xf=1.5)
    t = np.arange(len(mus)) / SR
    env = np.full(len(mus), 0.09, dtype=np.float32)

    def ramp(t0, t1, v0, v1):
        mask = (t >= t0) & (t < t1)
        if np.any(mask):
            env[mask] = v0 + (v1 - v0) * ((t[mask] - t0) / max(1e-6, t1 - t0))

    def hold(t0, t1, v):
        env[(t >= t0) & (t < t1)] = v

    ramp(0.0, 0.30, 0.0, 0.34)
    hold(0.30, 1.20, 0.34)
    ramp(1.20, 1.48, 0.34, 0.09)
    hold(1.48, 21.75, 0.09)
    ramp(21.75, 22.10, 0.09, 0.30)
    ramp(22.10, dur, 0.30, 0.0)
    m.put(mus * env[:, None], 0.0, 0.85)

    # 2. 四段 Grok 1.5 原生中文问答对白（严格 1:1 对齐 scene.js 起止点 1.45 / 6.10 / 13.10 / 16.20）
    #    每段对白完全说完后才切回静音双人全景（A2 结束于 16.20 + 5.57 = 21.77s，21.85s 切收尾）
    q1 = fade(load(a_dir / "cam_b_q1.mp3", ss=0.0, dur=4.65), 0.02, 0.10)
    a1 = fade(load(a_dir / "cam_c_a1.mp3", ss=0.0, dur=7.00), 0.02, 0.12)
    q2 = fade(load(a_dir / "cam_b_q2.mp3", ss=0.20, dur=3.10), 0.02, 0.10)
    a2 = fade(load(a_dir / "cam_c_a2.mp3", ss=0.0, dur=5.68), 0.02, 0.16)

    m.put(q1, 1.45, 1.00, pan=-0.10)
    m.put(a1, 6.10, 1.00, pan=0.10)
    m.put(q2, 13.10, 1.00, pan=-0.10)
    m.put(a2, 16.20, 1.00, pan=0.10)

    # 3. 极克制的广电导播台机位/分屏切换微音效（CC0）
    tick = load(a_dir / "sfx_tick.mp3")
    swish = load(a_dir / "sfx_swish.mp3")
    for tk in (1.43, 6.08, 10.73, 16.18):
        m.put(tick, tk, 0.14)
    m.put(swish, 8.46, 0.24)    # 双机位倾听反应分屏切入
    m.put(swish, 13.06, 0.26)   # 双机位交锋追问分屏切入
    m.put(swish, 21.80, 0.18)   # 说完后拉回双人全景微笑收尾
