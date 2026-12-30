"""T-054 手机随手拍剪成片：配乐从小节第一拍起铺满，每段录像自带的街头现场声跟着画面切，灯笼、狗那两场把配乐让低一点"""
from pathlib import Path
import numpy as np
from synth import fade, load

B = 60 / 79                                    # 一拍，和 scene.js 相同
A = Path(__file__).parent / "assets"
SHOTS = [("ground", 1, 4, 0), ("cars1", 5, 1, 0), ("cars2", 6, 1, 0), ("cars3", 7, 2, 0), ("lantern", 9, 4, 0), ("dog", 13, 3.1, 0)]   # 名字、第几拍、几拍、起点秒


def level(x, rms):
    """把现场声拉到差不多的响度，最多放大 8 倍，免得把底噪顶起来"""
    return x * min(8, rms / (np.sqrt(np.mean(x ** 2)) + 1e-9))


def score(m):
    music = load(A / "music.mp3", 0, 19 * B)
    t = np.arange(len(music)) / 44100
    duck = 1 - .28 * np.clip((t - 9 * B) / .4, 0, 1)
    m.put(fade(music * duck[:, None], .01, 1.1), 0, .85)
    for name, b, n, ss in SHOTS:
        x = load(A / f"{name}.mp3", ss, n * B)
        m.put(fade(level(x, .07), .03, .12), b * B, .8)
