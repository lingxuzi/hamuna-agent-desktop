"""复用 CC0 配乐与提示音。"""
from pathlib import Path
from synth import assets, load


def score(m):
    here = Path(__file__).parent
    assets(m, here, music=.28)
    cue = load(here / "assets/sfx_swish.mp3")
    for at in (1.91, 4.51, 6.91):
        m.put(cue, at, .20)
