"""出片核心：开浏览器逐帧截图、合成声音、编码视频、做静帧和缩略图。命令行入口是 batch.py。

依赖 Playwright（Chromium）、Pillow、numpy、scipy 和 ffmpeg。每帧只由时间 t 决定，所以同一份代码每次渲染结果一致。
声音由 <编号>/sound.py 用 lib/synth.py 现场合成：C 类只用自带的电子音（不用录音、曲库或声音模型）；
T 类、G 类照 assets.json 把 assets/ 里的旁白、配乐、音效摆好（synth.assets）。

产出（都在 samples/<编号>/ 下；风格包的演示片写成 pack:<名字>，按 meta.json 的 accents（品牌色）或 variants（别的切换维度，
比如画面组织、画风）每种出一支，产出在 packs/<名字>/demo/ 下，文件名是「包名-键-画幅」，不做缩略图；meta.json 写了 full 的包，
默认那一种在 full 画幅出完整演示片 scene.js + sound.py，其余组合出 15 秒切换片段 clip.js + clip_sound.py）：
    <编号>-16x9.mp4 / <编号>-9x16.mp4   样片，30 fps，带声音
    <编号>-16x9.jpg / <编号>-9x16.jpg   静帧（取场景的 still 时刻），长边 1280
并把 16:9 静帧缩成 640 宽写进 Skill 的 images/<编号>.jpg（不超过 100 KB）。
"""
import importlib.util, io, json, os, re, shutil, subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
OUT = HERE / "out"
# 在本仓库里，samples/ 和 skills/ai-coding-video/ 并排，出片时顺手更新 Skill 的缩略图；
# 随 Skill 安装或拷进别的项目时没有这个目录，就不写缩略图
THUMBS = HERE.parent / "skills" / "ai-coding-video" / "images"
PACKS = HERE.parent / "packs"
ARGS = ["--force-color-profile=srgb", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
        "--allow-file-access-from-files", "--disable-web-security"]
SIZE = {"16x9": (1920, 1080), "9x16": (1080, 1920)}
MAX_BYTES = 4_000_000          # C 类视频流体积上限：超过就加大压缩重编
ASSET_CLASSES = "TG"           # 带素材的 T 类、G 类：8–15 秒，画质优先，每个视频（含声音）不超过 15 MB
MAX_FILE_TG = 15_000_000
MAX_BYTES_TG = 14_000_000
LUFS, LU_TOL, TP_MAX = -14.0, 3.0, -1.0   # 成片声音：整体响度 −14 ± 3 LUFS，真峰值不高于 −1 dBTP；合格的不动
LU_AIM, GR_MAX = -16.4, 8.0     # 偏轻又没有峰值余量的：拉到 −16.4 就停，瞬态最多压掉 8 dB，不把动态压扁
FULL_MAX_FILE = 80_000_000     # 风格包完整演示片与 extended 加长案例样片（20–90 秒）每个视频不超过 80 MB


def is_asset_class(sid):
    """T 类、G 类样片，以及从 T、G 类条目做出来的风格包（meta.json 的 from）"""
    if sid.startswith("pack:"):
        return pack_meta(sid[5:].split("@")[0]).get("from", "")[:1] in ASSET_CLASSES
    return sid[:1] in ASSET_CLASSES
# 可用环境变量 CHROME 指定浏览器；不设时先找预装的 Chromium，再用 Playwright 自带的
CHROME = os.environ.get("CHROME") or next((p for p in ["/opt/pw-browsers/chromium"] if os.path.exists(p)), None)


class SceneError(Exception):
    pass


def is_skia(sid):
    """Skia 样片：目录里是 render_skia.py（接口见 lib/skiakit.py），没有 scene.js"""
    return not sid.startswith("pack:") and (where(sid) / "render_skia.py").exists()


class SkiaPage:
    """一个画幅的 Skia 样片，接口和 Page 一样（dur/fps/still/frame/close），不开浏览器。"""

    def __init__(self, sid, ar, scale=1.0):
        self.errors, self.log, self.scale = [], [], scale
        mod = load_module(where(sid) / "render_skia.py", f"skia_{sid}")
        self.dur, self.fps, self.still = mod.DUR, mod.FPS, mod.STILL
        try:
            self.draw = mod.make(ar)
        except Exception as e:
            raise SceneError(f"{type(e).__name__}: {e}") from e
        self.last = round(self.dur * self.fps) - 1

    def image(self, t):
        a = self.draw(min(self.last, max(0, round(t * self.fps))))
        im = Image.fromarray(a, "RGBA").convert("RGB")
        return im if self.scale == 1 else im.resize((round(im.width * self.scale), round(im.height * self.scale)), Image.LANCZOS)

    def frame(self, t, fmt="jpeg", quality=95):
        b = io.BytesIO()
        im = self.image(t)
        im.save(b, "PNG") if fmt == "png" else im.save(b, "JPEG", quality=quality, subsampling=0 if quality >= 95 else 2)
        return b.getvalue()

    def close(self):
        self.draw = None


def is_remotion(sid):
    """Remotion 样片：目录里是 scene.jsx（React 组件），不是 scene.js"""
    return (where(sid) / "scene.jsx").exists()


class RemotionPage:
    """一个画幅的 Remotion 样片，接口和 Page 一样（dur/fps/still/frame/close）。

    背后是 remotion/serve.mjs：打包一次，之后按命令逐帧截图；浏览器用容器里已有的 Chromium，不额外下载。
    """

    def __init__(self, sid, ar, scale=1.0):
        self.sid, self.ar, self.scale = sid, ar, scale
        self.errors, self.log = [], []
        env = dict(os.environ, **({"CHROME": CHROME} if CHROME else {}))
        self.p = subprocess.Popen([shutil.which("node"), str(HERE / "remotion" / "serve.mjs"), sid, ar, str(scale)],
                                  stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, cwd=HERE, env=env)
        line = self.p.stdout.readline().strip()
        if not line.startswith("{"):
            err = (line + self.p.stderr.read())[:600]
            raise SceneError(f"Remotion 打包失败：{err}")
        info = json.loads(line)
        self.dur, self.fps, self.still = info["dur"], info["fps"], info["still"]
        self.tmp = OUT / f"{stem(sid)}-{ar}-rm"
        self.tmp.mkdir(parents=True, exist_ok=True)

    def _cmd(self, *args):
        self.p.stdin.write("\t".join(str(a) for a in args) + "\n"); self.p.stdin.flush()
        out = self.p.stdout.readline()
        if not out.startswith("ok"):
            raise SceneError(f"Remotion 出错：{(out + self.p.stderr.read())[:400]}")
        return out.strip().split("\t")

    def frame(self, t, fmt="jpeg", quality=95):
        f = self.tmp / f"still-{t:.3f}.jpeg"
        self._cmd("still", f"{t:.4f}", str(f))
        b = f.read_bytes(); f.unlink()
        if fmt == "png":                                  # 静帧要 png：读回来再存一次
            return jpeg_to_png(b)
        return b

    def frames(self):
        """整段逐帧截图，返回每帧的 jpeg 字节（给 encode 用，比一帧一帧快）"""
        for old in self.tmp.glob("*.jpeg"):
            old.unlink()
        self._cmd("all", str(self.tmp))
        return [f.read_bytes() for f in sorted(self.tmp.glob("element-*.jpeg")) or sorted(self.tmp.glob("*.jpeg"))]

    def close(self):
        try:
            self.p.stdin.write("quit\n"); self.p.stdin.flush(); self.p.wait(timeout=30)
        except Exception:
            self.p.kill()
        shutil.rmtree(self.tmp, ignore_errors=True)


def jpeg_to_png(b):
    im = Image.open(io.BytesIO(b)); out = io.BytesIO(); im.save(out, "PNG")
    return out.getvalue()


def page(pw, sid, ar, scale=1.0, query=""):
    """按样片类型开页面：render_skia.py → Skia，scene.jsx → Remotion，scene.js → 播放器"""
    if is_skia(sid):
        return SkiaPage(sid, ar, scale)
    return RemotionPage(sid, ar, scale) if is_remotion(sid) else Page(pw, sid, ar, scale, query)


def my_styles_dir():
    """用户跨项目保存的个人风格包目录（AICV_MY_STYLES 优先，默认 ~/aicv-my-styles）"""
    v = os.environ.get("AICV_MY_STYLES")
    return Path(v).expanduser() if v else Path.home() / "aicv-my-styles"


def pack_dir(pack):
    """风格包目录：先找仓库/Skill 的 packs/，再找 ~/aicv-my-styles/"""
    for root in (PACKS, my_styles_dir()):
        d = root / pack
        if (d / "meta.json").exists():
            return d
    return PACKS / pack


def where(sid):
    """样片编号（C-044）→ samples/C-044/；风格包演示片 pack:<名字>[@<颜色>] → <pack_dir>/demo/"""
    return pack_dir(sid[5:].split("@")[0]) / "demo" if sid.startswith("pack:") else HERE / sid


def stem(sid):
    """产出文件名的前缀：样片用编号，风格包用「包名-颜色」，同画幅的切换片段（pack:<名字>@<键>.clip）是「包名-键-clip」，有素材版演示是「包名-键-media」"""
    return sid[5:].replace("@", "-").replace(".clip", "-clip").replace(".media", "-media") if sid.startswith("pack:") else sid


def pack_meta(pack):
    return json.loads((pack_dir(pack) / "meta.json").read_text(encoding="utf-8"))


def variants(pack):
    """风格包的几种切换：[(键, 中文名, 英文名, 值), …]，第一个是默认。
    切品牌色的包写 accents（值是色值，传给播放器的 accent）；切别的维度的写 variants（传给播放器的 v，值就是键）"""
    m = pack_meta(pack)
    return [tuple(a) for a in (m.get("variants") or m["accents"])]


def variant_query(pack, key):
    """某一种切换传给播放器的参数"""
    from urllib.parse import quote
    m = pack_meta(pack)
    if "variants" in m:
        return "&v=" + quote(key)
    return "&accent=" + quote(dict((a[0], a[3]) for a in m["accents"])[key])


def demo_files(sid, ar):
    """风格包演示片这一支用哪个场景和声音：(场景名, 声音文件名)。写了 full 的包：每种切换在 full 画幅出完整演示片，
    另一画幅出 15 秒切换片段（clip）；.media 后缀使用有素材版演示（media / media_sound.py）。"""
    if sid.startswith("pack:"):
        if sid.endswith(".clip"):                 # meta.json 的 clip 和 full 同画幅：切换片段写成 pack:<名字>@<键>.clip
            return "clip", "clip_sound.py"
        if sid.endswith(".media"):
            return "media", "media_sound.py"
        m = pack_meta(sid[5:].partition("@")[0])
        if m.get("full") and ar != m["full"] and "clip" not in m:
            return "clip", "clip_sound.py"
    return "scene", "sound.py"


def allowed(sid, ar):
    """这一支要不要出这个画幅：meta.json 写了 clip（切换片段的画幅，和 full 相同）的包只出 full 画幅，
    完整演示片和切换片段都是这一种；其余照常横竖都出"""
    if not sid.startswith("pack:"):
        return True
    m = pack_meta(sid[5:].split("@")[0])
    return "clip" not in m or ar == m["full"]


def is_full(sid, ar):
    """风格包的完整演示片（20–90 秒、每个视频不超过 20 MB），或 meta.json 声明 extended: true 的加长案例样片"""
    if sid.startswith("pack:"):
        return bool(pack_meta(sid[5:].split("@")[0]).get("full")) and demo_files(sid, ar)[0] in ("scene", "media")
    mp = where(sid) / "meta.json"
    return mp.exists() and bool(json.loads(mp.read_text(encoding="utf-8")).get("extended"))


def expand(sid):
    """pack:<名字> 展开成每种切换一支（pack:<名字>@<键>）；样片编号和已带键的原样返回"""
    if not sid.startswith("pack:") or "@" in sid:
        return [sid]
    same = "clip" in pack_meta(sid[5:])                # 同画幅的切换片段：每种切换另加一支 @<键>.clip
    return [x for a in variants(sid[5:]) for x in ([f"{sid}@{a[0]}"] + ([f"{sid}@{a[0]}.clip"] if same else []))]


def ffmpeg():
    exe = shutil.which("ffmpeg")
    if exe:
        return exe
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()


def hint(err):
    """段文件是独立作用域：`xxx is not defined` 补一句去哪儿查能用什么，别让人对着报错猜。"""
    m = re.search(r"([A-Za-z_$][\w$]*) is not defined", err)
    if not m:
        return err
    return (f"{err}（`{m.group(1)}` 不在段代码能用的全局里：段文件是独立作用域，风格包内部的函数"
            f"（`grow`/`pop` 这类）和别的段文件里的局部变量都拿不到；能用的看 `lib.js` 末尾的 "
            f"`__FILM_GLOBALS__`，项目自己的常量要从段文件里再取一次——先 `--quick` 跑一段能提前撞见）")


class Page:
    """一个画幅的播放器页面。scale < 1 时截图缩小（场景照常按全尺寸画），快速检查用。"""

    def __init__(self, pw, sid, ar, scale=1.0, query=""):
        w, h = SIZE[ar]
        self.errors, self.log = [], []
        self.b = pw.chromium.launch(args=ARGS, executable_path=CHROME)
        self.pg = self.b.new_page(viewport={"width": w, "height": h}, device_scale_factor=scale)
        self.pg.set_default_timeout(300000)   # 水彩笔刷这类重场景，单帧截图可能要几十秒
        self.pg.on("console", self._console)
        self.pg.on("pageerror", lambda e: (self.errors.append(str(e)), self.log.append(f"pageerror: {e}")))
        from urllib.parse import unquote, urlparse
        self.pg.expose_function(
            "__aicvFileExists",
            lambda u: os.path.isfile(unquote(urlparse(u).path)) if isinstance(u, str) and u.startswith("file://") else True,
        )
        base, _, col = sid.partition("@")
        col = col.removesuffix(".clip").removesuffix(".media")
        if base.startswith("pack:"):
            pdir = pack_dir(base[5:])
            if pdir.parent != PACKS:
                from urllib.parse import quote
                query += "&dir=" + quote((pdir / "demo").as_uri())
        if col:                                   # 风格包的某一种切换（品牌色、画面组织、画风…）：从 meta.json 取参数传给播放器
            query += variant_query(base[5:], col)
        if demo_files(sid, ar)[0] != "scene":     # 风格包的 15 秒切换片段
            query += "&scene=" + demo_files(sid, ar)[0]
        self.pg.goto((HERE / "player.html").as_uri() + f"?s={base}&ar={ar}&render=1&t=0{query}")
        self.pg.wait_for_function("READY === true || document.title === 'ERROR'", timeout=600000)
        if self.pg.title() == "ERROR":
            self.close()
            raise SceneError(hint(self.errors[0]) if self.errors else "页面出错")
        self.dur, self.fps = self.pg.evaluate("DUR"), self.pg.evaluate("FPS")
        self.still = self.pg.evaluate("SC.still ?? DUR * 0.7")

    def _console(self, m):
        if m.type in ("error", "warning"):
            self.log.append(f"console.{m.type}: {m.text}")
            if m.type == "error":
                self.errors.append(m.text)

    def frame(self, t, fmt="jpeg", quality=95):
        self.pg.evaluate(f"seek({t})")
        return self.pg.screenshot(type=fmt, quality=quality) if fmt == "jpeg" else self.pg.screenshot(type="png")

    def close(self):
        self.b.close()


def load_module(path, name):
    """按路径载入一个 python 文件（sound.py、render_skia.py）"""
    if str(HERE / "lib") not in sys.path:
        sys.path.insert(0, str(HERE / "lib"))
    spec = importlib.util.spec_from_file_location(re.sub(r"\W", "_", name), path)
    mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
    return mod


def scene_dur(sid, ar="16x9"):
    if is_skia(sid):
        return float(re.search(r"^DUR.*?= *([\d.]+)", (where(sid) / "render_skia.py").read_text(encoding="utf-8"), re.M).group(1))
    src = where(sid) / ("scene.jsx" if is_remotion(sid) else demo_files(sid, ar)[0] + ".js")
    m = re.search(r"\bdur[:=]\s*([\d.]+)", src.read_text(encoding="utf-8"))
    return float(m.group(1)) if m else 3.0


def make_sound(sid, dur, tag="", ar="16x9"):
    """有 sound.py 就合成声音，返回 (wav 路径, 母带, 混音原始电平)；没有就返回 (None, None, None)。"""
    src = where(sid) / demo_files(sid, ar)[1]
    if not src.exists():
        return None, None, None
    mod = load_module(src, f"sound_{stem(sid)}_{src.stem}")
    from scipy.io import wavfile
    import synth
    m = synth.Mix(dur)
    mod.score(m)
    raw = m.buf[: int(dur * synth.SR)].copy()
    x = m.master()
    OUT.mkdir(exist_ok=True)
    wav = OUT / f"{stem(sid)}{tag}.wav"
    wavfile.write(wav, synth.SR, (x * 32767).astype(np.int16))
    return wav, x, raw


def probe_loud(path):
    """ffmpeg ebur128 实测：(整体响度 LUFS, 真峰值 dBTP)，没有声音时都是 -99"""
    r = subprocess.run([ffmpeg(), "-hide_banner", "-nostats", "-i", str(path), "-vn", "-af", "ebur128=peak=true", "-f", "null", "-"],
                       capture_output=True, text=True)
    tail = r.stderr[r.stderr.rfind("Summary:"):]
    i = re.search(r"I:\s+(-?[\d.]+|-inf) LUFS", tail)
    p = re.search(r"True peak:\s+Peak:\s+(-?[\d.]+|-inf) dBFS", tail)
    f = lambda m: float(m.group(1)) if m and m.group(1) != "-inf" else -99.0
    return f(i), f(p)


def measure(x, wav):
    """一段声音的 (响度, 真峰值)，wav 是临时文件的位置"""
    from scipy.io import wavfile
    import synth
    wavfile.write(wav, synth.SR, x.astype(np.float32))
    return probe_loud(wav)


def limit4x(x, ceil_db=-2.0, look=.005, rel=.08, sr=44100):
    """4 倍采样率看峰值的限幅：增益只在超过 ceil 的地方往下压，提前 look 秒、release 秒放开"""
    from scipy.ndimage import minimum_filter1d
    from scipy.signal import resample_poly
    up = np.max(np.abs(resample_poly(x, 4, 1, axis=0)), axis=1)
    peak = up.reshape(-1, 4).max(axis=1)[: len(x)] if len(up) >= 4 * len(x) else np.pad(up, (0, 4 * len(x) - len(up))).reshape(-1, 4).max(axis=1)
    c = 10 ** (ceil_db / 20)
    g = np.minimum(1.0, c / np.maximum(peak, 1e-9))
    g = minimum_filter1d(g, 2 * max(1, int(look * sr)) + 1)   # 提前 look 秒开始压
    a = np.exp(-1 / (rel * sr))
    out, cur = np.empty_like(g), 1.0
    for i, v in enumerate(g):                        # 压得快、放得慢
        cur = v if v < cur else a * cur + (1 - a) * v
        out[i] = cur
    return x * out[:, None]


def level(x, wav, ceil, bias=0.):
    """样片的响度处理：返回 (处理后的声音, 说明)；已经合格的原样返回。
    只动两种：响度偏离 LUFS 达 LU_TOL 以上的、真峰值超过上限的。能靠整体增减音量解决的就不限幅（动态、对位都不变）；
    偏轻又没有余量的，拉到稳稳进合格范围（LU_AIM）就停，只把冒头的瞬态限幅，压掉的不超过 GR_MAX dB。ceil 是编码前允许的真峰值；bias 是 AAC 编码让响度变了多少（全是高频噪声的声音会轻零点几 LU）。"""
    lu, tp = measure(x, wav); lu += bias
    if lu <= -98 or (abs(lu - LUFS) < LU_TOL and tp <= ceil):
        return x, ""
    room = ceil - tp                                  # 真峰值离上限还有多少，负数就是超了
    gain = min(LUFS - lu, room) if abs(lu - LUFS) >= LU_TOL else room
    if lu + gain >= LU_AIM:
        return x * 10 ** (gain / 20), f"{gain:+.1f} dB"
    gain = LU_AIM - lu
    for _ in range(4):                                # 限幅会吃掉一点响度：量一遍，补差
        gain = min(gain, room + GR_MAX)
        z = x * 10 ** (gain / 20)
        y = limit4x(z, ceil - .1, rel=.03)
        got = measure(y, wav)[0] + bias
        if got >= LU_AIM - .1 or gain >= room + GR_MAX:
            break
        gain += LU_AIM - got
    on = float(np.mean(np.max(np.abs(y), axis=1) < .89 * np.max(np.abs(z), axis=1)))   # 压掉 1 dB 以上的时间占比
    return y, f"{gain:+.1f} dB，瞬态限幅最多 {gain - room:.1f} dB（占 {on:.0%} 的时间）"


def loud_problems(lu, tp):
    """成片声音的响度检查：返回不合格的原因"""
    if lu <= -98:
        return []
    return ([f"响度 {lu:.1f} LUFS（要 {LUFS:g} ± {LU_TOL:g}）"] if abs(lu - LUFS) > LU_TOL else []) + \
           ([f"真峰值 {tp:.1f} dBTP > {TP_MAX:g}"] if tp > TP_MAX else [])


def mux(video, wav, x, dst, abr, log):
    """画面流原样拷贝，配上声音 x 写成 dst；先按响度规则处理，编成 AAC 后实测，峰值还超就再让一点。返回 (响度, 真峰值)"""
    from scipy.io import wavfile
    import synth
    def write(y):
        wavfile.write(wav, synth.SR, (np.clip(y, -1, 1) * 32767).astype(np.int16))
        # 不用 -shortest：声音按采样取整，比画面短一点点，-shortest 会剪掉最后几帧
        # 去掉元数据和编码器信息（容器标签、x264 写进码流的参数 SEI），成片里不留软件、设备信息
        subprocess.run([ffmpeg(), "-y", "-loglevel", "error", "-i", str(video), "-i", str(wav), "-map", "0:v:0", "-map", "1:a:0",
                        "-c:v", "copy", "-c:a", "aac", "-b:a", abr,
                        "-bsf:v", "filter_units=remove_types=6", "-map_metadata", "-1", "-fflags", "+bitexact",
                        "-flags:a", "+bitexact", "-metadata:s:v:0", "encoder=", "-metadata:s:a:0", "encoder=",
                        "-movflags", "+faststart", str(dst)], check=True)
        return probe_loud(dst)
    lu, tp = write(x)
    lu0, tp0, note, ceil = lu, tp, "", TP_MAX
    bias = lu - measure(x, wav)[0] if loud_problems(lu, tp) else 0.
    for _ in range(6):                                # AAC 编码后峰值会冒出来一点，冒多少编完才知道：超了就把上限再放低
        if note and tp <= TP_MAX or not loud_problems(lu, tp):
            break
        ceil -= .4 if not note else tp - TP_MAX + .1
        y, note = level(x, wav, ceil, bias)
        if not note:                                  # 母带本身没超、只是编码后超：按超出的量整体减
            note = f"{TP_MAX - tp - .1:+.1f} dB"; y = x * 10 ** ((TP_MAX - tp - .1) / 20)
        lu, tp = write(y)
    log.append(f"响度：{lu:.1f} LUFS，真峰值 {tp:.1f} dBTP" + (f"（原 {lu0:.1f} / {tp0:.1f}，{note}）" if note else ""))
    return lu, tp


def revoice(sid, ar, log):
    """只换音轨：重新合成声音、处理响度，配到已有成片的画面上（画面流一个字节不动）。返回 (响度, 真峰值)"""
    mp4 = where(sid) / f"{stem(sid)}-{ar}.mp4"
    dur = round(mp4_duration(mp4) * 30) / 30
    wav, x, raw = make_sound(sid, dur, f"-{ar}-rev", ar)
    tmp = OUT / f"{stem(sid)}-{ar}-rev.mp4"
    r = mux(mp4, wav, x, tmp, "192k" if is_full(sid, ar) or is_asset_class(sid) else "128k", log)
    shutil.move(tmp, mp4); wav.unlink()
    return r


def probe(jpeg):
    """截图 → 64 像素宽的灰度小图（numpy），用来查黑屏、画面不动"""
    im = Image.open(io.BytesIO(jpeg))
    im.draft("L", (im.width // 8, im.height // 8))
    im = im.convert("L")
    return np.asarray(im.resize((64, max(1, round(64 * im.height / im.width)))), dtype=np.float32)


def encode(p, sid, ar, log):
    """逐帧渲染并编码成带声音的 mp4，返回 (每帧 jpeg 的回调结果列表, 视频流字节数)。"""
    OUT.mkdir(exist_ok=True)
    silent = OUT / f"{stem(sid)}-{ar}-silent.mp4"
    (OUT / f"{stem(sid)}-{ar}-first.mp4").unlink(missing_ok=True)
    full = is_full(sid, ar)
    limit = (FULL_MAX_FILE - 2_000_000 if full else MAX_BYTES_TG if is_asset_class(sid)
             else MAX_BYTES * max(1, p.dur / 5))  # 风格包演示片与 extended 案例样片上限放宽，保证高画质
    hq = full or is_asset_class(sid)
    init_crf = "18" if hq else "21"
    enc = subprocess.Popen([ffmpeg(), "-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", str(p.fps),
                            "-vcodec", "mjpeg", "-i", "-", "-c:v", "libx264", "-preset", "slow", "-crf", init_crf,
                            "-pix_fmt", "yuv420p", str(silent)], stdin=subprocess.PIPE)
    frames = p.frames() if hasattr(p, "frames") else [p.frame(i / p.fps, quality=97 if hq else 95) for i in range(round(p.dur * p.fps))]
    for b in frames:
        enc.stdin.write(b)
    enc.stdin.close(); enc.wait()
    first = OUT / f"{stem(sid)}-{ar}-first.mp4"   # 每一档都从第一次编码的片子重编，不在压过的片子上再压
    for crf in (20, 22, 24, 26, 28, 29, 30):      # 画质优先：仅超过高上限时才渐进微调重编，不为体积压糊画面
        if silent.stat().st_size <= limit:
            break
        log.append(f"视频 {silent.stat().st_size / 1e6:.2f} MB 超过上限，用 crf {crf} 重编")
        tmp = OUT / f"{stem(sid)}-{ar}-crf.mp4"
        if not first.exists():
            silent.replace(first)
        subprocess.run([ffmpeg(), "-y", "-loglevel", "error", "-i", str(first), "-c:v", "libx264", "-preset", "slower",
                        "-crf", str(crf), "-pix_fmt", "yuv420p", str(tmp)], check=True)
        tmp.replace(silent)
    first.unlink(missing_ok=True)
    vbytes = silent.stat().st_size
    wav, x, _ = make_sound(sid, p.dur, f"-{ar}", ar)
    mp4 = where(sid) / f"{stem(sid)}-{ar}.mp4"
    if wav:
        mux(silent, wav, x, mp4, "192k" if hq else "128k", log)
    else:
        subprocess.run([ffmpeg(), "-y", "-loglevel", "error", "-i", str(silent), "-c:v", "copy", "-bsf:v", "filter_units=remove_types=6",
                        "-map_metadata", "-1", "-fflags", "+bitexact", "-metadata:s:v:0", "encoder=", "-movflags", "+faststart", str(mp4)], check=True)
    silent.unlink()
    if wav:
        wav.unlink()
    return frames, vbytes


def still_and_thumb(p, sid, ar):
    """静帧（长边 1280）；16:9 的再缩成 640 宽的缩略图写进 Skill 的 images/（只在本仓库里）"""
    still = Image.open(io.BytesIO(p.frame(p.still, "png"))).convert("RGB")
    big = still.copy(); big.thumbnail((1280, 1280), Image.LANCZOS)
    big.save(where(sid) / f"{stem(sid)}-{ar}.jpg", quality=88, optimize=True)
    if ar == "16x9" and not sid.startswith("pack:"):
        th = still.resize((640, 360), Image.LANCZOS)
        for q in (85, 78, 70, 60, 50):
            buf = io.BytesIO(); th.save(buf, "JPEG", quality=q, optimize=True)
            if buf.tell() <= 100_000:
                break
        if THUMBS.is_dir():
            (THUMBS / f"{sid}.jpg").write_bytes(buf.getvalue())


def mp4_duration(path):
    import re
    exe = shutil.which("ffprobe")
    if exe:
        r = subprocess.run([exe, "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
                           capture_output=True, text=True)
        try:
            return float(r.stdout.strip())
        except ValueError:
            return None
    # 机器上只有 imageio-ffmpeg 的 ffmpeg（不带 ffprobe）：从 ffmpeg -i 的 stderr 里读时长
    r = subprocess.run([ffmpeg(), "-hide_banner", "-i", str(path)], capture_output=True, text=True)
    m = re.search(r"Duration: (\d+):(\d+):([\d.]+)", r.stderr)
    return int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3)) if m else None
