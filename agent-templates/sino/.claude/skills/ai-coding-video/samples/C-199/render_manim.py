#!/usr/bin/env python3
"""C-199 Manim 数学几何证明：调用 Manim CE 渲染 16:9 和 9:16 画面，混入 sound.py 电子音。

需要 manim（pip install manim）、LaTeX 和 dvisvgm（公式排版）、ffmpeg。出完片再跑 `python3 batch.py C-199 --audio` 处理响度并检查。
    python3 render_manim.py [16x9|9x16] [--low]      --low 只出 半尺寸无声小样到 out/，改分镜时用
"""
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
SAMPLES = HERE.parent
sys.path.insert(0, str(SAMPLES))
import render as R

DUR, STILL = 10.0, 6.7


def cjk_font(td, weights=(400, 700)):
    """把 fontsource 切碎的 Noto Sans SC 按画面里用到的字拼成 TTF，返回字体目录（没有就用系统字体）"""
    from fontTools.ttLib import TTFont
    from fontTools.merge import Merger
    from fontTools import subset
    src = SAMPLES / "node_modules/@fontsource/noto-sans-sc/files"
    chars = {ord(c) for c in (HERE / "manim_scene.py").read_text(encoding="utf-8")}
    out = Path(td) / "fonts"
    out.mkdir()
    for w in weights:
        need, parts = set(chars), []
        for f in sorted(src.glob(f"noto-sans-sc-*-{w}-normal.woff")):
            ft = TTFont(f)
            hit = need & set(ft.getBestCmap())
            if not hit:
                continue
            need -= hit
            sb = subset.Subsetter(subset.Options(layout_features=[], hinting=False, notdef_outline=True))
            sb.populate(unicodes=hit)
            sb.subset(ft)
            for t in ("GSUB", "GPOS", "GDEF", "vhea", "vmtx", "STAT"):
                if t in ft:
                    del ft[t]
            ft.flavor = None
            p = Path(td) / f"{w}-{len(parts)}.ttf"
            ft.save(p)
            parts.append(str(p))
        ft = Merger().merge(parts)
        for i in (1, 16):
            ft["name"].setName("Noto Sans SC", i, 3, 1, 0x409)
        ft.save(out / f"NotoSansSC-{w}.ttf")
    return out


def render_ar(ar, low=False):
    w, h = (1920, 1080) if ar == "16x9" else (1080, 1920)
    if low:
        w, h = w // 2, h // 2
    with tempfile.TemporaryDirectory(prefix=f"c199_{ar}_") as td:
        fonts = cjk_font(td)
        conf = Path(td) / "fonts.conf"                          # 只对这次渲染生效，不装进系统
        conf.write_text(f'<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "fonts.dtd"><fontconfig>'
                        f'<include ignore_missing="yes">/etc/fonts/fonts.conf</include><dir>{fonts}</dir><cachedir>{td}/fc</cachedir></fontconfig>')
        env = dict(os.environ, MANIM_AR=ar, FONTCONFIG_FILE=str(conf))
        subprocess.run([sys.executable, "-W", "ignore", "-m", "manim", "render", "--fps", "15" if low else "30", "-r", f"{w},{h}", "--media_dir", td,
                        "--format", "mp4", "-v", "WARNING", "--progress_bar", "none", str(HERE / "manim_scene.py"), "UnitCircleSineProof"], check=True, env=env)
        raw = next(Path(td).rglob("UnitCircleSineProof.mp4"))
        R.OUT.mkdir(exist_ok=True)
        if low:
            shutil.copy(raw, R.OUT / f"C-199-{ar}-low.mp4")
            return
        wav, x, _ = R.make_sound("C-199", DUR, f"-{ar}", ar)
        log, silent = [], Path(td) / "silent.mp4"
        subprocess.run([R.ffmpeg(), "-y", "-loglevel", "error", "-i", str(raw), "-t", str(DUR), "-an", "-c:v", "libx264", "-preset", "slow", "-crf", "16",
                        "-pix_fmt", "yuv420p", str(silent)], check=True)
        out = HERE / f"C-199-{ar}.mp4"
        R.mux(silent, wav, x, out, "192k", log)
        wav.unlink()

        class Still:                                            # 静帧、缩略图走 render.py 的同一套
            still = STILL

            def frame(self, t, fmt="png", quality=95):
                return subprocess.check_output([R.ffmpeg(), "-v", "error", "-ss", str(t), "-i", str(out), "-frames:v", "1", "-f", "image2pipe", "-c:v", "png", "-"])
        R.still_and_thumb(Still(), "C-199", ar)
        print(f"C-199 {ar}: {out.stat().st_size / 1e6:.2f} MB", *log)


if __name__ == "__main__":
    ars = [a for a in sys.argv[1:] if a in ("16x9", "9x16")] or ["16x9", "9x16"]
    for a in ars:
        render_ar(a, "--low" in sys.argv)
