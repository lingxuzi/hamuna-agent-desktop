"""G-056 灭火器培训：合成旁白 + 音乐库 CC0 轻快配乐（循环铺满、说话时压低）+ 音乐库 CC0 音效和少量合成音效，落在画面动作的时刻"""
from pathlib import Path
import numpy as np
from synth import SR, fade, load, filt, beep, tick, woodblock, thud, square

HERE = Path(__file__).resolve().parent
VO_AT = 0.4
REF_PEAK = 0.8313804021318931
CUTS = [4.45, 11.6, 14.75, 16.1, 19.05, 22.72, 25.25]


def loop_music(path, dur, xf=1.2):
    src = load(path)
    n, nx = int(round(dur * SR)), int(round(xf * SR))
    out = np.zeros((n, 2), dtype=np.float32)
    pos = 0
    while pos < n:
        ch = src[:min(len(src), n - pos)].copy()
        if pos:
            k = min(nx, len(ch))
            r = np.linspace(0, 1, k, dtype=np.float32)[:, None]
            out[pos:pos + k] = out[pos:pos + k] * (1 - r) + ch[:k] * r
            out[pos + k:pos + len(ch)] = ch[k:]
        else:
            out[:len(ch)] = ch
        pos += len(src) - nx
    return out


def score(m):
    A = HERE / "assets"
    dur = m.dur
    # 配乐：开头和片尾亮一点，旁白时压低
    mus = loop_music(A / "music.mp3", dur)
    t = np.arange(len(mus)) / SR
    env = np.interp(t, [0, .35, .6, 25.1, 25.6, dur - 1.0, dur], [.0, .5, .17, .17, .42, .42, 0]).astype(np.float32)
    m.put(mus * env[:, None], 0.0, 1.0)
    # 旁白
    m.put(fade(load(A / "vo.mp3"), .01, .1), VO_AT, 1.0)
    swish, sel, drop = load(A / "sfx_swish.mp3"), load(A / "sfx_select.mp3"), load(A / "sfx_drop.mp3")
    for c in CUTS:                      # 转场色块扫过
        m.put(swish, c - .2, .45)
    m.put(drop, .42, .8)                # 灭火器落地
    m.put(thud(m, .4), .42, .5)
    for i, ct in enumerate([2.26, 2.82, 3.38, 3.98]):   # 四个字依次弹出
        m.put(sel, ct, .55, -.3 + i * .2)
    m.put(beep(1300, .1), 4.6, .25)     # 「！」
    for ct in (7.75, 8.85, 10.3):       # 勾选
        m.put(sel, ct, .6)
    m.put(drop, 10.45, .7)              # 盖章
    m.put(woodblock(700, .15), 12.1, .45)   # 摘下灭火器
    for k in range(6):                  # 脚步
        m.put(woodblock(420, .08), 12.6 + k * .2857, .22, (-1) ** k * .15)
    m.put(sel, 13.5, .5)                # 约 3 米
    m.put(tick(m, 2400), 15.06, .5)     # 拔销
    m.put(woodblock(1400, .12), 15.38, .55)
    m.put(beep(1800, .06), 15.4, .2)
    m.put(woodblock(600, .14), 17.6, .5)    # 握住压把
    m.put(woodblock(520, .14), 18.55, .5)   # 握住喷嘴
    # 「压」：先演错的（喷到火苗上面），再演对的（对准根部左右扫）
    def spray(t0, t1, sweep0=None, g=.16):
        d = t1 - t0
        nz = filt(m.noise(d), "band", [900, 6000]).astype(np.float32)
        tt = np.arange(len(nz)) / SR
        e = np.minimum(1, tt / .06) * np.minimum(1, (d - tt) / .12)
        s = np.sin(np.maximum(0, tt + t0 - sweep0) * 2 * np.pi * 1.5) if sweep0 else 0
        m.put(np.stack([nz * e * (1 - .3 * s), nz * e * (1 + .3 * s)], 1) * g, t0, 1.0)
    m.put(tick(m, 1800), 19.38, .42)     # 压下压把（错的那次）
    spray(19.4, 20.45)
    m.put(np.concatenate([square(196, .11, dec=.2), square(147, .22, dec=.2)]) * .5, 19.95, .5)   # 红叉：错误提示音
    m.put(tick(m, 1800), 20.78, .42)     # 再压下（对的那次）
    spray(20.8, 22.72, sweep0=21.2)
    m.put(sel, 22.0, .6)                # 绿勾
    m.put(beep(1600, .12), 22.02, .3)
    m.put(sel, 22.85, .45)              # 问号
    for k in range(4):
        m.put(woodblock(420, .08), 23.65 + k * .25, .2)
    for ct in (24.7, 24.84, 24.97):     # 按 119
        m.put(beep(1200, .07), ct, .3)
    m.put(drop, 25.4, .6)               # 片尾卡片


def _limit(buf, n, cut_db=10.0):
    """前瞻峰值限幅：把最高的瞬态压掉约 cut_db，整体响度才能拉到 −14 LUFS 而真峰值不超 −1 dBTP"""
    from scipy.ndimage import maximum_filter1d, uniform_filter1d
    x = buf[:n]
    from scipy.signal import resample_poly
    up = np.max(np.abs(resample_poly(x, 4, 1, axis=0)), axis=1)      # 按 4 倍采样看峰值，连采样点之间的峰也算上
    a = np.max(up[:len(up) // 4 * 4].reshape(-1, 4), axis=1)
    a = np.pad(a, (0, len(x) - len(a)))
    thr = REF_PEAK * 10 ** (-cut_db / 20)        # 门限固定（第一版混音的最高峰），改某一段时其余段的声音不变
    env = maximum_filter1d(a, size=int(.010 * SR))
    g = np.minimum(1.0, thr / (env + 1e-9))
    g = -maximum_filter1d(-g, size=int(.040 * SR))          # 提前压、慢放开
    g = uniform_filter1d(g, size=int(.030 * SR))
    x *= g[:, None]


_score = score


def score(m):
    _score(m)
    _limit(m.buf, int(m.dur * SR))
