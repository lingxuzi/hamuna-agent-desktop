"""T-052 不出镜旁白解说：旁白在前，钢琴氛围乐垫底、说话时压低；第一脚刹车一声闷响，换伞时一声风，入水时一声水花"""
from pathlib import Path
from synth import assets, fade, load

A = Path(__file__).parent / "assets"


def score(m):
    assets(m, Path(__file__).parent, music=.42, duck=.5, voice=1.0)
    m.put(load(A / "boom.mp3"), 10.1, .4)
    m.put(load(A / "boom.mp3"), 14.9, .25)
    for t in (16.8, 21.5, 31.0):
        m.put(fade(load(A / "swish.mp3"), 0, .1), t, .22)
    m.put(load(A / "splash.mp3"), 35.9, .3)
