"""G-027 穿物一镜到底微距穿越：CC0 钢琴氛围曲，前段悬停、重音落在穿入液面，叠水声和低频冲击，揭晓时一声铃，出处见 assets.json"""
from pathlib import Path

from synth import fade, load

A = Path(__file__).resolve().parent / "assets"


def score(m):
    m.put(fade(load(A / "music.mp3", 0, m.dur), .5, 1.0), 0, .6)
    m.put(load(A / "splash.mp3"), 3.52, .45)   # 穿入液面
    m.put(load(A / "boom.mp3"), 3.60, .4)
    m.put(load(A / "ding.mp3"), 5.15, .2)      # 「穿入微观星云之城」
