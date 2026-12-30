"""原有旁白与 CC0 配乐，按点击时间放置 CC0 音效。"""
from pathlib import Path
from synth import assets, load


def score(m):
    here = Path(__file__).parent
    a = assets(m, here, music=.25)
    tick = load(here / "assets/sfx_tick.mp3")
    rec = next(i for i in a["items"] if i["kind"] == "录屏")
    for t, _, _, down in rec["cursor"]:
        if down:
            m.put(tick, t - 2.3, .17)
