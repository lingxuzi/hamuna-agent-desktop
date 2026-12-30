"""T-022 文字穿插主体景深：CC0 太鼓循环铺底，两次大字升起各压一记低沉重音，出处见 assets.json"""
from pathlib import Path

from synth import fade, load

A = Path(__file__).resolve().parent / "assets"


def score(m):
    m.put(fade(load(A / "music.mp3", 0, m.dur), .02, .5), 0, .55)
    for t in (.35, 4.30):                      # ENDURANCE 升起、换成「突破体能极限」
        m.put(load(A / "boom.mp3"), t, .28)
