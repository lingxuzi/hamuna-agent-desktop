"""T-060 自我介绍：旁白 + 轻的 lofi 配乐（说话时压低），翻书、落书、打勾等音效按 assets.json 的 at 摆"""
from pathlib import Path
from synth import assets


def score(m):
    assets(m, Path(__file__).resolve().parent, music=.42, duck=.5, voice=.95)
