"""原有旁白与 CC0 配乐，按航线标记时间放置 CC0 音效。"""
from pathlib import Path
from synth import assets, load


def score(m):
    here = Path(__file__).parent
    assets(m, here, music=0.26, duck=0.50, voice=0.95)
    tick = load(here / "assets/sfx_tick.mp3")
    for ts in (2.5, 6.2, 6.75, 7.3, 8.5):
        m.put(tick, ts, 0.15)
    swish = load(here / "assets/sfx_swish.mp3")
    for ts in (1.95,):
        m.put(swish, ts, 0.18)
