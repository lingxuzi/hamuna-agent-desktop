"""原有旁白与 CC0 配乐，按剖切与换向时间放置 CC0 音效。"""
from pathlib import Path
from synth import assets, load


def score(m):
    here = Path(__file__).parent
    assets(m, here, music=0.20, duck=0.42, voice=0.95)
    tick = load(here / "assets/sfx_tick.mp3")
    for ts in (5.2, 8.811):
        m.put(tick, ts, 0.15)
    swish = load(here / "assets/sfx_swish.mp3")
    for ts in (3.4,):
        m.put(swish, ts, 0.18)
