"""Skia 样片（render_skia.py）的公共部分：字体、1080p 画布、素材解码。出片、声音、检查都走 batch.py，和 scene.js 的样片一样。

样片文件写法：文件开头一句「怎么画的」；DUR、FPS、STILL（静帧取第几秒）；make(ar) 备好素材，返回 draw(fi)。
draw(fi) 画第 fi 帧，返回 (H, W, 4) 的 uint8 RGBA；每帧只由 fi 决定。排版按 1280×720 / 720×1280 的坐标写，
画布整体放大 1.5 倍，文字、线条、阴影都按 1920×1080 / 1080×1920 真画，不是把成片拉大。
"""
import shutil
import subprocess
import sys
from pathlib import Path
import numpy as np
import skia

SAMPLES = Path(__file__).resolve().parent.parent
FONTS = SAMPLES / "node_modules" / "@fontsource"
SCALE = 1.5


class Stage:
    """画布：W、H 是排版坐标（短边 720），PW、PH 是实际像素（短边 1080）"""

    def __init__(self, ar):
        self.portrait = ar == "9x16"
        self.W, self.H = (720, 1280) if self.portrait else (1280, 720)
        self.PW, self.PH = round(self.W * SCALE), round(self.H * SCALE)
        self.surface, self.canvas = self.layer()

    def layer(self):
        """另开一张同尺寸的透明画布（要分层合成时用），返回 (surface, canvas)"""
        s = skia.Surface.MakeRaster(skia.ImageInfo.Make(self.PW, self.PH, skia.kRGBA_8888_ColorType, skia.kPremul_AlphaType))
        c = s.getCanvas()
        c.scale(SCALE, SCALE)
        return s, c

    def image(self, arr, x=0, y=0, canvas=None):
        """把实际像素尺寸的 RGBA 数组铺到排版坐标 (x, y)：不缩放时一个像素对一个像素"""
        img = skia.Image.fromarray(np.ascontiguousarray(arr), colorType=skia.kRGBA_8888_ColorType)
        h, w = arr.shape[:2]
        (canvas or self.canvas).drawImageRect(img, skia.Rect.MakeXYWH(x, y, w / SCALE, h / SCALE),
                                              skia.SamplingOptions(skia.FilterMode.kLinear))

    def rgba(self, surface=None):
        """画布现在的样子 → (PH, PW, 4) 的 uint8（颜色已预乘透明度）"""
        return np.frombuffer((surface or self.surface).makeImageSnapshot().tobytes(), dtype=np.uint8).reshape(self.PH, self.PW, 4)


def ffmpeg():
    exe = shutil.which("ffmpeg")
    if exe:
        return exe
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()


def decode(path, vf, w, h, n=None, ss=0.0, gray=False):
    """视频素材解成数组：vf 是 ffmpeg 滤镜（负责缩放、裁切到 w×h），返回 (帧数, h, w, 4)，gray=True 时 (帧数, h, w)"""
    cmd = [ffmpeg(), "-loglevel", "error", *(["-ss", str(ss)] if ss else []), "-i", str(path), "-vf", vf,
           *(["-frames:v", str(n)] if n else []), "-f", "rawvideo", "-pix_fmt", "gray" if gray else "rgba", "-"]
    a = np.frombuffer(subprocess.run(cmd, capture_output=True, check=True).stdout, dtype=np.uint8)
    return a.reshape((-1, h, w) if gray else (-1, h, w, 4))


def cover(w, h):
    """铺满裁切到 w×h 的 ffmpeg 滤镜"""
    return f"scale={w}:{h}:force_original_aspect_ratio=increase:flags=lanczos,crop={w}:{h}"


_cache = {}


def _face(family, subset, weight):
    """@fontsource 的 woff2 → skia 字体（woff2 先在内存里转成 TTF）"""
    key = (family, subset, weight)
    if key not in _cache:
        import io
        from fontTools.ttLib import TTFont
        f = TTFont(FONTS / family / "files" / f"{family}-{subset}-{weight}-normal.woff2")
        f.flavor = None
        b = io.BytesIO(); f.save(b)
        tf = skia.Typeface.MakeFromData(skia.Data.MakeWithCopy(b.getvalue()))
        if tf is None:
            raise RuntimeError(f"字体载入失败：{family}")
        _cache[key] = tf
    return _cache[key]


def mono(weight=500):
    """等宽：JetBrains Mono"""
    return _face("jetbrains-mono", "latin", weight)


def display():
    """窄体大数字：Bebas Neue"""
    return _face("bebas-neue", "latin", 400)


def heavy():
    """粗重的英文大字：Anton"""
    return _face("anton", "latin", 400)


def zh(src, weight=500):
    """中文：思源黑体。字库按文件拆成拉丁和简体两份，这里按样片源码 src 里出现的字合成一份"""
    import io
    from fontTools import subset
    from fontTools.merge import Merger
    from fontTools.ttLib import TTFont
    key = (str(src), weight)
    if key not in _cache:
        chars = set(Path(src).read_text(encoding="utf-8")) | {chr(c) for c in range(32, 127)}
        parts, seen = [], set()
        for sub in ("latin", "chinese-simplified", "109"):          # 109 这一份有箭头 →
            f = TTFont(FONTS / "noto-sans-sc" / "files" / f"noto-sans-sc-{sub}-{weight}-normal.woff2")
            want = {ord(c) for c in chars} & set(f.getBestCmap()) - seen
            seen |= want
            o = subset.Options(layout_features=[], drop_tables=["GSUB", "GPOS", "GDEF", "BASE", "vhea", "vmtx", "VORG", "STAT", "DSIG"], hinting=False)
            s = subset.Subsetter(o); s.populate(unicodes=want); s.subset(f)
            f.flavor = None
            b = io.BytesIO(); f.save(b); b.seek(0); parts.append(b)
        b = io.BytesIO(); Merger().merge(parts).save(b)
        tf = skia.Typeface.MakeFromData(skia.Data.MakeWithCopy(b.getvalue()))
        if tf is None:
            raise RuntimeError("中文字体合成失败")
        _cache[key] = tf
    return _cache[key]


def main(src):
    """python3 render_skia.py → 等于 python3 batch.py <编号>"""
    sys.exit(subprocess.run([sys.executable, str(SAMPLES / "batch.py"), Path(src).resolve().parent.name, *sys.argv[1:]]).returncode)
