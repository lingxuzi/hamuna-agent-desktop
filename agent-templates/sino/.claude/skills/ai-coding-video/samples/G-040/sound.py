"""G-040 影视剧片尾曲与滚动演职员表（《鎏金暗局》32s 终章片尾）：
采用纯 CC BY 3.0 人声主题曲《Stay (for this Moment)》（unreal_dm ft. Snowflake），保留完整副歌女声与终章电吉他和弦尾奏，不做冗余音效干扰。
"""
from pathlib import Path
from synth import assets


def score(m):
    assets(m, Path(__file__).parent, music=0.92)
