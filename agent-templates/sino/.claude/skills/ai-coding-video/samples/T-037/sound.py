"""原有旁白与 CC0 配乐，按翻页与修订时间放置 CC0 音效。"""
from pathlib import Path
from synth import assets, load


def score(m):
    here = Path(__file__).parent
    assets(m, here, music=0.18, duck=0.48, voice=0.96)
    tick = load(here / "assets/sfx_tick.mp3")
    for ts in (2.9, 6.1, 9.2):
        m.put(tick, ts, 0.15)
    swish = load(here / "assets/sfx_swish.mp3")
    for ts in (5.35,):
        m.put(swish, ts, 0.18)
