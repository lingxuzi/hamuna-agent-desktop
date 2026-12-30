"""复用 CC0 配乐与提示音。"""
from pathlib import Path
from synth import assets, load


def score(m):
    here = Path(__file__).parent
    assets(m, here, music=.28)
    cue = load(here / "assets/sfx_tick.mp3")
    for at in (0.6,):
        m.put(cue, at, .20)
