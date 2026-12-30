"""原有旁白与 CC0 配乐，按失败、输入与复跑时间放置 CC0 音效。"""
from pathlib import Path
from synth import assets, load


def score(m):
    here = Path(__file__).parent
    assets(m, here, music=0.20, duck=0.42, voice=0.95)
    tick = load(here / "assets/sfx_tick.mp3")
    for ts in (1.86, 4.55, 4.8, 5.05, 5.35, 5.6, 5.9, 6.6):
        m.put(tick, ts, 0.15)
    swish = load(here / "assets/sfx_swish.mp3")
    for ts in (4.35,):
        m.put(swish, ts, 0.18)
