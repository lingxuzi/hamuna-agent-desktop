"""G-028：CC0 玩具感配乐；粘土一团团贴上去是密集的轻点，铺满时一声闷响，掀回照片一阵风声。时刻同 scene.js 的 G028。"""
from pathlib import Path
from synth import assets, load


def score(m):
    here = Path(__file__).parent
    assets(m, here, music=.62)
    tick, swish, slam = (load(here / f"assets/sfx_{n}.mp3") for n in ("tick", "swish", "slam"))
    m.put(tick, .2, .3)
    for i in range(16):
        m.put(tick, 1.58 + i / 12, .12 + .012 * i, -.7 + (i * 7 % 15) / 10)
    m.put(slam, 3.05, .4)
    for t in (4.05, 6.05, 8.3, 8.45):
        m.put(tick, t, .26)
    m.put(swish, 7.72, .4)
