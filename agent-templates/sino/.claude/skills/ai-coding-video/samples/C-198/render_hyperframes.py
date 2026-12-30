#!/usr/bin/env python3
"""C-198 HyperFrames 编排发布片：composition.html 是整支片子（HTML/CSS/SVG + GSAP 时间轴），这里填好横竖尺寸和字体，交给 HyperFrames CLI 逐帧渲染，再混入 sound.py。

需要 samples/ 下 npm install（hyperframes、gsap、字体）和 ffmpeg。出完片再跑 `python3 batch.py C-198 --audio` 处理响度并检查。
    python3 render_hyperframes.py [16x9|9x16]
    python3 render_hyperframes.py --page 目录 16x9      只生成合成页，用浏览器打开调画面
"""
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
SAMPLES = HERE.parent
sys.path.insert(0, str(SAMPLES))
import render as R

DUR, STILL = 10.0, 3.9
NM = SAMPLES / "node_modules"


def build(proj, ar):
    """写出合成页和它用到的字体（只拷画面里用到的字所在的分片）"""
    proj = Path(proj)
    (proj / "files").mkdir(parents=True, exist_ok=True)
    w, h = (1920, 1080) if ar == "16x9" else (1080, 1920)
    land = w > h
    html = (HERE / "composition.html").read_text(encoding="utf-8")
    for k, v in dict(RES="landscape" if land else "portrait", W=w, H=h, CODE=35 if land else 38, TAG=34 if land else 33, TL=25 if land else 29, CMD=46 if land else 40).items():
        html = html.replace(f"__{k}__", str(v))
    (proj / "index.html").write_text(html, encoding="utf-8")
    shutil.copy2(NM / "gsap/dist/gsap.min.js", proj / "gsap.min.js")
    chars, css = {ord(c) for c in html}, []
    for font, ws in (("noto-sans-sc", (700, 900)), ("jetbrains-mono", (400, 700)), ("anton", (400,))):
        base = NM / "@fontsource" / font
        for wt in ws:
            for block in re.findall(r"@font-face\s*{.*?}", (base / f"{wt}.css").read_text(), re.S):
                rng = re.search(r"unicode-range:\s*([^;]+)", block)
                spans = [tuple(int(x, 16) for x in (r.strip()[2:].split("-") * 2)[:2]) for r in rng.group(1).split(",")] if rng else [(0, 0x10FFFF)]
                if not any(a <= c <= b for c in chars for a, b in spans):
                    continue
                f = re.search(r"files/([\w.\-\[\]]+\.woff2)", block).group(1)
                shutil.copy2(base / "files" / f, proj / "files" / f)
                css.append(re.sub(r"src:[^;]+;", f"src: url(./files/{f}) format('woff2');", block).replace("swap", "block"))
    (proj / "fonts.css").write_text("\n".join(css), encoding="utf-8")


def render_ar(ar):
    with tempfile.TemporaryDirectory(prefix=f"c198_{ar}_") as td:
        proj, raw = Path(td) / "page", Path(td) / "raw.mp4"
        build(proj, ar)
        env = dict(os.environ, HYPERFRAMES_TELEMETRY="0", PATH=f"{Path.home() / '.local/bin'}:{os.environ.get('PATH', '')}")
        subprocess.run([str(NM / ".bin/hyperframes"), "render", str(proj), "-w", "2", "-f", "30", "-o", str(raw)], check=True, env=env)
        wav, x, _ = R.make_sound("C-198", DUR, f"-{ar}", ar)
        log, silent = [], Path(td) / "silent.mp4"
        for crf in range(18, 27):                               # C 类视频流每 5 秒不超过 4 MB，超了就加一档压缩
            subprocess.run([R.ffmpeg(), "-y", "-loglevel", "error", "-i", str(raw), "-t", str(DUR), "-an", "-c:v", "libx264", "-preset", "slow", "-crf", str(crf),
                            "-pix_fmt", "yuv420p", str(silent)], check=True)
            if silent.stat().st_size <= R.MAX_BYTES * DUR / 5:
                log.append(f"CRF {crf}")
                break
        out = HERE / f"C-198-{ar}.mp4"
        R.mux(silent, wav, x, out, "192k", log)
        wav.unlink()

        class Still:                                            # 静帧、缩略图走 render.py 的同一套
            still = STILL

            def frame(self, t, fmt="png", quality=95):
                return subprocess.check_output([R.ffmpeg(), "-v", "error", "-ss", str(t), "-i", str(out), "-frames:v", "1", "-f", "image2pipe", "-c:v", "png", "-"])
        R.still_and_thumb(Still(), "C-198", ar)
        print(f"C-198 {ar}: {out.stat().st_size / 1e6:.2f} MB", *log)


if __name__ == "__main__":
    ars = [a for a in sys.argv[1:] if a in ("16x9", "9x16")] or ["16x9", "9x16"]
    if "--page" in sys.argv:
        build(sys.argv[sys.argv.index("--page") + 1], ars[0])
    else:
        for a in ars:
            render_ar(a)
