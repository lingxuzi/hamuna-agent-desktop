"""T-058 快题库宣传片：旁白 + CC0 配乐，点按、切换、翻页、转场的音效都写在 assets.json 的 at 里"""
from pathlib import Path
from synth import assets


def score(m):
    assets(m, Path(__file__).parent, music=.42, duck=.5, voice=1.0)
