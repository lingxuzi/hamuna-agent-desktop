"""团建通知：旁白、曲库配乐和音效都照 assets.json 的时刻摆放。"""
from pathlib import Path
from synth import assets


def score(m):
    assets(m, Path(__file__).parent, music=0.34, duck=0.45, voice=1.0)
