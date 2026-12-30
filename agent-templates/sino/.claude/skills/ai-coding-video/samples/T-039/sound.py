"""T-039：旁白在停顿处剪接，CC0 配乐垫底；点击用 Kenney 提示音，道闸抬起是金属咔嗒加一声轻铃，违规时警报两声、箱子连撞四道闸。时刻同 scene.js 的 STEP039。"""
from pathlib import Path
import numpy as np
from synth import assets, load, fade, bell, thud, impact, woodblock, square, tt, hz

STEP = [2.5, 3.55, 4.43, 5.66, 6.98]


def score(m):
    here = Path(__file__).parent
    a = assets(m, here, music=0.12)
    vo = next(it for it in a["items"] if it["kind"] == "旁白")
    for ss, length, at in vo["cuts"]:                       # 每项：源起点、长度、成片起点（秒）
        m.put(fade(load(here / vo["file"], ss, length), .01, .025), at, .96)
    click = load(here / "assets/sfx_tick.mp3")
    swish = load(here / "assets/sfx_swish.mp3")
    for t in STEP:
        m.put(click, t, .3)
    for i, t in enumerate(STEP[:4]):                        # 抬杆
        m.put(woodblock(900, .05), t + .3, .12, -.5 + i * .33)
        m.put(bell(hz(76 + i * 3), .4), t + .34, .07, -.5 + i * .33)
    for t in (.02, .28, 2.0, 8.92):
        m.put(swish, t, .22)
    for k in range(2):                                      # 警报
        x = tt(.16)
        m.put(square(hz(76 - k * 5), .16, 1800) * np.minimum(1, x / .01) * np.minimum(1, (.16 - x) / .03), 7.0 + k * .19, .07)
    for i, t in enumerate((7.44, 7.62, 7.78, 7.91)):        # 撞闸
        m.put(thud(m, .25), t, .3, -.5 + i * .33)
        m.put(woodblock(420 + i * 90, .08), t, .2, -.5 + i * .33)
    m.put(impact(m), 7.98, .3)
    m.put(bell(hz(84), .8), 9.45, .09, .4)
