"""T-024 文献与财报 3D 荧光笔扫读：CC0 调查片配乐，每道荧光笔一声纸面摩擦，批注弹出一声翻页，出处见 assets.json"""
from pathlib import Path

from synth import fade, load

A = Path(__file__).resolve().parent / "assets"


def score(m):
    m.put(fade(load(A / "music.mp3", 0, m.dur), .4, .8), 0, .34)
    for t in (1.2, 2.0, 5.2, 6.0):             # 四道荧光笔
        m.put(load(A / "stroke.mp3"), t, .6, -.15)
    for t in (1.6, 5.4):                       # 两张批注卡；翻页声的响点在素材 0.21 秒处
        m.put(load(A / "flip.mp3"), t - .12, .6, -.3)
