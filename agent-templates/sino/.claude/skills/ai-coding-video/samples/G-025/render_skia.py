#!/usr/bin/env python3
"""G-025 实拍产品 AI 换景重打光：保留棚拍级产品原图细节，用青水参考图重打光生成极光冰川与赛博雨夜两套环境并通过首尾帧生视频衔接，Skia 绘制青金扫光前后对比与色温光影仪表 HUD。"""
import sys
from pathlib import Path
from PIL import Image
import numpy as np
import skia

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "lib"))
import skiakit as K  # noqa: E402

DUR, FPS, STILL = 8.5, 30, 5.2


def load_img_rgba(path: Path, w: int, h: int) -> np.ndarray:
    im = Image.open(path).convert("RGBA")
    scale = max(w / im.width, h / im.height)
    nw, nh = round(im.width * scale), round(im.height * scale)
    im = im.resize((nw, nh), Image.Resampling.LANCZOS)
    x0, y0 = (nw - w) // 2, (nh - h) // 2
    return np.array(im.crop((x0, y0, x0 + w, y0 + h)), dtype=np.uint8)


def ease(x: float) -> float:
    x = max(0.0, min(1.0, x))
    return x * x * (3.0 - 2.0 * x)


def make(ar):
    st = K.Stage(ar)
    W, H, canvas = st.W, st.H, st.canvas
    sc = 1.0                                  # 排版坐标短边就是 720；放大到 1080 由 Stage 的画布负责
    dur, fps = DUR, FPS

    tf_zh = K.zh(__file__)
    tf_mono = K.mono()
    f_title = skia.Font(tf_zh, 24 * sc)
    f_mono = skia.Font(tf_mono, 14 * sc)
    f_val = skia.Font(tf_mono, 20 * sc)

    raw_img = load_img_rgba(HERE / "assets/raw.jpg", st.PW, st.PH)
    ice_img = load_img_rgba(HERE / "assets/relight_ice.jpg", st.PW, st.PH)
    vid_frames = K.decode(HERE / "assets/relight.mp4", K.cover(st.PW, st.PH), st.PW, st.PH)
    n_vid = len(vid_frames)

    def draw(fi):
        t = fi / fps
        # Phase 1 (0.0-1.6s): Clean studio raw product
        # Phase 2 (1.6-3.1s): Glowing scanline wipe from Raw -> Arctic Aurora Relight
        # Phase 3 (3.1-8.5s): Smooth AI video relighting morph Arctic Ice -> Cyber Neon Rain
        wipe_x = -1
        if t < 1.6:
            frame = raw_img
            stage_lbl = "STAGE 01 · STUDIO RAW"
            stage_zh = "棚拍原图底版 · 产品本体锁定"
            kelvin = 5600
            accent = skia.Color(203, 213, 225)
        elif t < 3.1:
            p = ease((t - 1.6) / 1.5)
            wipe_x = int(p * W)
            frame = raw_img.copy()
            if wipe_x > 0:
                frame[:, :round(wipe_x * K.SCALE)] = ice_img[:, :round(wipe_x * K.SCALE)]
            stage_lbl = "STAGE 02 · AI RELIGHT WIPE"
            stage_zh = "AI 换景重打光 · 极光冰川反射"
            kelvin = int(5600 + p * 2600)
            accent = skia.Color(56, 189, 248)
        else:
            u = min(1.0, (t - 3.1) / (dur - 3.1))
            vidx = min(n_vid - 1, int(u * (n_vid - 1)))
            frame = vid_frames[vidx]
            stage_lbl = "STAGE 03 · DYNAMIC RELIGHT MORPH"
            stage_zh = "首尾帧动态光影迁移 · 极光 → 赛博霓虹"
            kelvin = int(8200 - u * 4800)
            accent = skia.Color(244, 114, 182) if u > 0.5 else skia.Color(56, 189, 248)

        zoom = 1.0 + 0.04 * (t / dur)
        canvas.save()
        canvas.translate(W / 2.0, H / 2.0)
        canvas.scale(zoom, zoom)
        canvas.translate(-W / 2.0, -H / 2.0)
        st.image(frame)
        canvas.restore()

        # Glowing scanline during wipe
        if 0 < wipe_x < W:
            canvas.drawRect(skia.Rect.MakeXYWH(wipe_x - 3 * sc, 0, 6 * sc, H), skia.Paint(Color=skia.Color(56, 189, 248, 220), MaskFilter=skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 8 * sc)))
            canvas.drawLine(wipe_x, 0, wipe_x, H, skia.Paint(Color=skia.Color(240, 249, 255), StrokeWidth=2.4 * sc))

        pad = 36 * sc
        # Top HUD
        canvas.drawRoundRect(skia.Rect.MakeXYWH(pad, pad, 310 * sc, 34 * sc), 17 * sc, 17 * sc, skia.Paint(Color=skia.Color(9, 14, 24, 195)))
        canvas.drawString(stage_lbl, pad + 16 * sc, pad + 22 * sc, f_mono, skia.Paint(Color=accent))
        canvas.drawString(stage_zh, pad, pad + 64 * sc, f_title, skia.Paint(Color=skia.Color(248, 250, 252)))

        # Bottom lighting telemetry pill
        by = H - pad - 56 * sc
        canvas.drawRoundRect(skia.Rect.MakeXYWH(pad, by, 260 * sc, 52 * sc), 12 * sc, 12 * sc, skia.Paint(Color=skia.Color(9, 14, 24, 200)))
        canvas.drawString("ENV COLOR TEMP", pad + 16 * sc, by + 20 * sc, f_mono, skia.Paint(Color=skia.Color(148, 163, 184)))
        canvas.drawString(f"{kelvin} K", pad + 16 * sc, by + 44 * sc, f_val, skia.Paint(Color=accent))

        return st.rgba()

    return draw


if __name__ == "__main__":
    K.main(__file__)
