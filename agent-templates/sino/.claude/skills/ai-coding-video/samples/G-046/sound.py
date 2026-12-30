"""G-046 实拍岗位操作培训（精品咖啡门店 4 步 SOP）：高清教学旁白 + 暖咖轻节奏 CC0 铺底 + 切步扫风 + 质检勾选与放行定音"""
from pathlib import Path
import numpy as np
from synth import SR, load

HERE = Path(__file__).resolve().parent


def loop_music(path, dur, xf=1.0):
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

    # 1. 清晰温暖女声 SOP 教学旁白（主导人声）
    vo = load(a_dir / "vo.mp3")
    m.put(vo, 0.35, 0.96)

    # 2. 暖咖轻快 CC0 配乐（人声段优雅闪避至 0.16，结尾通关核查段轻抬至 0.28 再淡出）
    mus = loop_music(a_dir / "music.mp3", dur, xf=1.2)
    t = np.arange(len(mus)) / SR
    env = np.full(len(mus), 0.16, dtype=np.float32)
    env[t < 0.40] = np.linspace(0.05, 0.22, np.sum(t < 0.40), dtype=np.float32)
    tail = (t >= 20.5) & (t < 21.4)
    if np.any(tail):
        env[tail] = np.linspace(0.16, 0.28, np.sum(tail), dtype=np.float32)
    out_m = t >= 21.4
    if np.any(out_m):
        env[out_m] = np.linspace(0.28, 0.0, np.sum(out_m), dtype=np.float32)
    m.put(mus * env[:, None], 0.0, 0.90)

    # 3. 步骤切换轻扫风 & 实时核查打勾滴答 & 最终 4/4 通关定音
    swish = load(a_dir / "sfx_swish.mp3")
    tick = load(a_dir / "sfx_tick.mp3")
    pass_sfx = load(a_dir / "sfx_pass.mp3")

    for ts in (3.20, 6.95, 11.00, 14.95, 18.15):
        m.put(swish, ts, 0.20)
    # 每步质检项勾中瞬间轻清脆滴答
    for ts in (6.15, 10.20, 14.10, 17.50):
        m.put(tick, ts, 0.24)
    # 最终「4/4 核查通过 · 准予出品」印章落地定音
    m.put(pass_sfx, 19.65, 0.36)
