"""G-025 实拍产品 AI 换景重打光：CC0 轻钢琴，乐句进入和扫风落在扫光起点，扫光到头、转入霓虹各一声铃，出处见 assets.json"""
from pathlib import Path

from synth import fade, load

A = Path(__file__).resolve().parent / "assets"


def score(m):
    m.put(fade(load(A / "music.mp3", 0, m.dur), .5, .9), 0, .46)
    m.put(load(A / "sweep.mp3"), 1.55, .3)     # 扫光起
    m.put(load(A / "ding.mp3"), 3.05, .22)     # 扫光到头
    m.put(load(A / "ding.mp3"), 5.75, .16)     # 过半，转入霓虹雨夜
