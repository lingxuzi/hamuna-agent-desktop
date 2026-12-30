"""G-026：合成旁白在前，CC0 配乐垫底；留言冒出来是一声轻点，大字落下和点赞过万各有一下提示音。"""
from pathlib import Path
from synth import assets, load


def score(m):
    here = Path(__file__).parent
    assets(m, here, music=.26, duck=.42, voice=.97)
    tick, swish = load(here / "assets/sfx_tick.mp3"), load(here / "assets/sfx_swish.mp3")
    for t in (.9, 3.75, 4.75, 5.75, 7.35):
        m.put(tick, t, .2, -.4)
    for i in range(4):
        m.put(tick, 2.42 + i * .09, .26, -.3 + i * .2)
    m.put(swish, 2.3, .3)
    m.put(swish, 6.5, .28, .4)
    for i in range(5):
        m.put(tick, 7.1 + i * .07, .22, .4)
