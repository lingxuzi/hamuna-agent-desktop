"""T-040 长访谈多主题切片短视频：三段访谈原声按 clips.json 的切点原样接上 + 极轻底乐 + 剪刀两声、手机落定一声"""
import json
from pathlib import Path
from synth import assets, fade, load, tick, whoosh

def score(m):
    here = Path(__file__).parent
    assets(m, here, music=0.14, duck=0.45, voice=1.0)
    for c in json.loads((here / "assets/clips.json").read_text())["clips"]:
        m.put(fade(load(here / "assets/talk.mp3", c["src_t0"], c["src_t1"] - c["src_t0"]), 0.04, 0.08), c["out_t0"], 1.0)
    for k, at in enumerate((0.75, 4.72, 10.02)):       # 与 scene.js 的 CUT 一致
        for d in ((0.55,) if k == 0 else (0.22, 0.55)):  # 第一段从片头开始，只剪一刀
            m.put(tick(m, 3200), at + d - 0.05, 0.16)
            m.put(tick(m, 2100), at + d, 0.20)
        m.put(whoosh(m, 0.35, 1400, 300), at + 0.68, 0.10)
        m.put(tick(m, 420), at + 1.05, 0.22)
    m.put(whoosh(m, 0.5, 300, 1500), 13.25, 0.10)
