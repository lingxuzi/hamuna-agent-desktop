"""G-047 正误对比与纠错教学（摄影三脚架快装板防滑脱）：高清女声纠错讲解 + 现代工坊 CC0 轻律动 + 错误警示音/回放扫风/三步锁止确认音"""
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

    # 1. 清晰利落纠错教学旁白（主轨）
    vo = load(a_dir / "vo.mp3")
    m.put(vo, 0.35, 0.96)

    # 2. 利落现代工坊 CC0 配乐（人声期优雅闪避至 0.14，收尾轻抬至 0.25 淡出）
    mus = loop_music(a_dir / "music.mp3", dur, xf=1.0)
    t = np.arange(len(mus)) / SR
    env = np.full(len(mus), 0.14, dtype=np.float32)
    env[t < 0.35] = np.linspace(0.05, 0.20, np.sum(t < 0.35), dtype=np.float32)
    tail = (t >= 23.2) & (t < 23.9)
    if np.any(tail):
        env[tail] = np.linspace(0.14, 0.26, np.sum(tail), dtype=np.float32)
    out_m = t >= 23.9
    if np.any(out_m):
        env[out_m] = np.linspace(0.26, 0.0, np.sum(out_m), dtype=np.float32)
    m.put(mus * env[:, None], 0.0, 0.88)

    # 3. 节点音效：错误滑脱警示 / 慢动作切入扫风 / 原理切换 / 三步正确确认滴答
    swish = load(a_dir / "sfx_swish.mp3")
    tick = load(a_dir / "sfx_tick.mp3")
    warn = load(a_dir / "sfx_warn.mp3")

    # Act 1 错误滑脱瞬间定格重音
    m.put(warn, 3.65, 0.34)
    # Act 2 慢放切入 + 错误标注弹出
    m.put(swish, 6.50, 0.22)
    m.put(warn, 7.25, 0.26)
    # Act 3 力学剖面原理解析切入
    m.put(swish, 12.40, 0.22)
    # Act 4a 正确示范三步逐项确认滴答
    m.put(swish, 16.00, 0.22)
    for ts in (17.55, 19.05, 20.15):
        m.put(tick, ts, 0.24)
    # Act 4b 轻提复检通过提示
    m.put(tick, 22.10, 0.28)
