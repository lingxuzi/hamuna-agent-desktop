"""T-038。保留开篇和结尾的新闻旁白，中段以原有 CC0 音乐和界面声配合图解。"""
import json
from pathlib import Path
import numpy as np
from synth import load, fade, SR


def score(m):
    here = Path(__file__).parent
    items = json.loads((here / "assets.json").read_text())["items"]
    vo = next(it for it in items if it["kind"] == "旁白")
    # 取同一首曲子的相邻两段，以短交叠衔接。混音时压低两处有人声的段落。
    music = load(here / "assets/music.mp3")
    for at in (0, 14.74):
        x = fade(music.copy(), .26, .26)
        tm = at + np.arange(len(x)) / SR
        envelope = .108 + .119 * np.clip(np.minimum((tm-2.67)/.61, (14.49-tm)/.58), 0, 1)
        m.put(x*envelope[:, None], at)
    for ss, length, at in vo["cuts"]:
        x = load(here / vo["file"], ss, length)
        m.put(fade(x, .012, .032), at, .96)
    tick = load(here / "assets/sfx_tick.mp3")
    for i, ts in enumerate((1.34, 3.06, 3.99, 4.93, 5.78, 7.02, 7.14, 7.26,
                            8.70, 9.08, 9.46, 11.02, 12.80, 13.01, 14.43, 14.66,
                            16.56, 17.02, 17.48)):
        m.put(tick, ts, .15 if 2.7 < ts < 14.4 else .105, (-1)**i * .22)
    swish = load(here / "assets/sfx_swish.mp3")
    for ts in (1.16, 2.81, 4.94, 6.65, 8.33, 10.72, 12.53, 14.24, 16.32):
        m.put(swish, ts, .145, .14)
