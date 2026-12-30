"""《电梯里的误会》的声音：电梯嗡声铺底，电梯里放轻快的波萨诺瓦，对白用生成视频的原声；
叮一声开门换成热闹的配乐加掌声，切到男生时音乐戛然而止，只剩电梯嗡声和关门声。"""
from pathlib import Path
import numpy as np
from synth import SR, fade, filt, load, tt, thud, whoosh

A = Path(__file__).resolve().parent / "assets"
TAU = 2 * np.pi


def chime(m, at, g=0.12):
    """电梯到站的「叮」：两声柔和的正弦，带一点二次泛音"""
    for k, f in enumerate([1318.5, 1046.5]):
        t = tt(1.6)
        x = (np.sin(TAU * f * t) + .25 * np.sin(TAU * 2 * f * t)) * np.exp(-t * 3.2) * (1 - np.exp(-t * 300))
        m.put(x, at + k * .32, g, -.15 + .3 * k)


def room(m, a, b, g):
    """电梯运行的低沉嗡声 + 风道气流"""
    d = b - a
    t = tt(d)
    hum = np.sin(TAU * 52 * t) * .5 + np.sin(TAU * 104 * t) * .25
    air = filt(m.noise(d), "band", [90, 420], 2)
    x = fade((hum * .5 + air * 1.6) * (1 + .08 * np.sin(TAU * .4 * t)), .3, .3)
    m.put(x, a, g)


def applause(m, a, b, g):
    """四五个人的掌声：很多下短促的带通噪声"""
    R = np.random.default_rng(49)
    d = b - a
    buf = np.zeros(int(d * SR))
    for _ in range(int(d * 26)):
        s = R.uniform(0, d - .05)
        n = int(.05 * SR)
        tt_ = np.arange(n) / SR
        lo = R.uniform(900, 1400)
        c = filt(R.standard_normal(n), "band", [lo, lo * 2.6], 2) * np.exp(-tt_ * 90) * R.uniform(.5, 1)
        i = int(s * SR)
        buf[i:i + n] += c
    env = np.interp(np.arange(len(buf)) / SR, [0, .35, d - .8, d], [0, 1, .85, .5])
    m.put(buf * env, a, g)


def limit(x, thr):
    """对白的峰值限幅：5 毫秒包络超过 thr 的地方平滑压下去，不改音色"""
    from scipy.ndimage import maximum_filter1d, minimum_filter1d, uniform_filter1d
    env = maximum_filter1d(np.abs(x).max(1), int(.005 * SR))
    g = np.minimum(1, thr / np.maximum(env, 1e-9))
    g = uniform_filter1d(minimum_filter1d(g, int(.008 * SR)), int(.004 * SR))
    return x * g[:, None]


def score(m):
    # 环境：电梯里（0–14.6）、男生独自留在电梯里（19.6–25）
    room(m, 0, 14.8, .05)
    room(m, 19.6, 25, .06)

    # 电梯里的配乐：轻快的波萨诺瓦，对白时压低
    bossa = load(A / "bgm-33-Bossa-Nova.mp3", 0, 14.8)
    tl = np.arange(len(bossa)) / SR
    lvl = np.interp(tl, [0, .4, 6.7, 7.0, 9.4, 9.9, 10.9, 11.1, 13.8, 14.2, 14.7],
                    [0, .36, .36, .11, .11, .28, .28, .10, .10, .05, 0])
    m.put(bossa * lvl[:, None], 0)

    # 4.4 切到纸箱特写：很轻的一下推镜气声
    m.put(load(A / "sfx-20-Swishes-Sound-Pack-swish-5-wav.mp3"), 4.38, .18)

    # 对白（生成视频自带的原声，已统一响度）
    m.put(limit(load(A / "line_man.mp3"), .3), 6.6, 1.0)
    m.put(limit(load(A / "line_woman.mp3"), .3), 10.4, 1.0)

    # 14.6 到站：叮，门滑开
    chime(m, 14.62, .16)
    m.put(whoosh(m, 1.3, 120, 700), 14.85, .07)
    m.put(filt(m.noise(1.2), "low", 200) * np.exp(-np.linspace(0, 3, int(1.2 * SR))), 14.85, .05)

    # 门外：热闹的配乐 + 掌声，切到男生时戛然而止
    win = load(A / "bgm-11-Winning-the-Race.mp3", 0, 4.75)
    m.put(fade(win, .08, .04), 14.85, .36)
    applause(m, 15.1, 19.6, .09)

    # 19.6 切到僵住的男生：「咚」一下，然后安静
    m.put(load(A / "sfx-22-Interface-Sounds-drop-004-ogg.mp3"), 19.6, .3)
    m.put(thud(m, .5), 19.6, .25)

    # 23.0–24.2 他挤出尴尬的笑后门合上，合上时一声闷响；片名出来时电梯再叮一下
    m.put(whoosh(m, 1.2, 500, 140), 23.05, .06)
    m.put(thud(m, .45), 24.18, .2)
    chime(m, 24.3, .09)
