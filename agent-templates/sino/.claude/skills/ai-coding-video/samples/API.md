# 样片 API 速查

由 `tools/apidoc.py` 从 `lib/lib.js`、`lib/synth.py` 的注释生成，不要手改；改了源码注释后重新生成。

场景文件的写法：`scene({id, name, dur, still, fonts, init, draw})`，`draw(ctx, t, s, f)` 里 `t` 是秒、`s` 是 `init()` 的返回值、`f` 是帧号。
每帧只由 `t` 决定；随机数用 `mulberry32` / `hash2`。横竖构图看 `LAND`，尺寸按 `SHORT / 1080` 缩放。
要用库就写 `libs: ['gsap']`（可选 `gsap` `p5` `p5.brush` `rough` `d3`，见 `player.html` 的 `LIBS`），播放器从本地 `node_modules` 载入，不联网；
SVG / HTML 画面写 `dom: true`，画在全局 `STAGE`（盖在画布上的 W×H 的 div）里；`init`、`draw` 可以是 `async`，播放器等它画完再截图。
声音文件的写法：`score(m)` 里用 `m.put(声音, 秒, 音量, 声像)`；`m.dur` 是时长，`m.rng` 是固定种子的随机数。
完整出片的段（`videos/<短名>/segments/<段号>.js`）写法同场景，不写 `dur`：段长取 `SEG.dur`，每句的时刻用 `say`、`subAt` 读；整片的 `sound.py` 写 `score(m, T)`，`T` 见 `tools/film.py` 开头。

## lib.js（场景里直接用，全局可见）
- `AR` — 画幅：'16x9' 或 '9x16'
- `W H FPS` — 画布宽高、帧率
- `LAND` — 横屏
- `SHORT LONG` — 短边、长边（排版尺寸按 SHORT 缩放）
- `BPM BEAT` — 节拍：一拍 0.375 秒，3 秒正好 8 拍
- `mulberry32(a)` — 确定性随机数发生器：R = mulberry32(seed)，每次 R() 返回 [0,1)
- `hash1(n)` — 整数 → [0,1) 的哈希，同一输入永远同一输出
- `hash2(x, y)` — 二维整数格点 → [0,1) 的哈希
- `clamp(x, a = 0, b = 1)` — 限制到 [a,b]，默认 [0,1]
- `lerp(a, b, t)` — 线性插值
- `inv(a, b, x)` — 反插值：x 在 a→b 之间的进度，限制到 [0,1]
- `smooth(a, b, x)` — 平滑过渡：x 从 a 到 b 时 0→1，两头缓
- `eOutCubic(t)` — 缓动：先快后慢（立方）
- `eInOutCubic(t)` — 缓动：两头慢中间快
- `eOutExpo(t)` — 缓动：猛冲后急停（指数）
- `eInCubic(t)` — 缓动：先慢后快
- `eOutBack(t, s = 1.70158)` — 缓动：冲过头再回弹一点
- `eOutElastic(t)` — 缓动：弹簧振荡后停住
- `TAU` — 2π
- `stepT(t, fps)` — 把 t 量化到 fps 帧率，做“一拍二”、定格动画的顿挫

**噪声**

- `vnoise(x, y)` — 二维值噪声，返回 [0,1)
- `fbm(x, y, oct = 5)` — 分形噪声：oct 层值噪声叠加，返回约 [0,1)
- `noise1(x)` — 一维平滑噪声，返回 [0,1)

**画布、纹理、笔画、文字**

- `mk(w, h)` — 新建离屏画布
- `rgba(c, a)` — [r,g,b] + 透明度 → CSS 颜色串
- `hex2rgb(h)` — '#rrggbb' → [r,g,b]
- `makePaper(base, { w = W / 2, h = H / 2, grain = 18, fiber = 0.5, blot = 12, seed = 1 } = {})` — 纸纹：底色 + 纤维 + 颗粒，返回半尺寸离屏画布，在 init() 里做一次，draw 时铺满
- `weathering({ w = W / 2, h = H / 2, flake = .12, flakeColor = '#D8C4A0', stain = .3, stainColor = '#4A3220', cracks = 10, crackColor = 'rgba(50,34,20,.55)` — 风化层：透明底上叠污渍（大块暗斑）、剥落（按噪声阈值露出底色的斑块，边缘一圈暗线）、裂纹（随机折线），返回半尺寸离屏画布，在 init() 里做一次，铺在画面上就像旧墙、旧漆。o：{w, h, flake 剥落占比 0–1, flakeColor 露出的底色, stain 污渍深浅 0–1, stainColor, cracks 裂纹条数, crackColor, scale 斑块尺度, seed}
- `toothMask(w, h, { cut = .45, soft = .1, scale = 3, seed = 1 } = {})` — 纸齿遮罩：只有纸面凸起处挂得住颜料（蜡笔、炭笔、粉笔、岩面上的颜料）。返回 w×h 的透明度遮罩，在笔触层上用 destination-in 叠一次即可；cut 越大露白越多，scale 是齿的粗细（像素）
- `makeGrain(w, h, amt, seed)` — 透明颗粒层（明暗噪点），一般不直接用，见 grain()
- `grain(ctx, frame, alpha = .5, scale = 2)` — 叠一层逐帧跳动的胶片颗粒，frame 传 draw 的第 4 个参数 f
- `vignette(ctx, a = .5, inner = .35, color = '0,0,0')` — 暗角：从画面中心 inner 处到边缘渐暗到透明度 a
- `samplePoints(fn, step = 8, seed = 3, w = W, h = H)` — 在 fn(g) 画出的形状（文字、图形）内部按 step 间距取点，返回 [[x,y],…]，做粒子聚字
- `shuffle(a, seed = 1)` — 按种子原地洗牌
- `polyLen(pts)` — 折线总长
- `drawPartial(ctx, pts, p, close = false)` — 只描出折线的前 p（0–1）部分，返回笔尖位置；做笔画逐渐写出
- `resample(pts, n)` — 折线按弧长均匀取 n+1 个点，每点带单位法线 {x, y, nx, ny}；做笔刷、沿线排东西
- `brushStroke(ctx, pts, w, p = 1, o = {})` — 干笔：沿折线 pts 画宽 w 的一笔，只画前 p（0–1）；由一束细“笔毛”组成，越到末端越干、笔毛断开成飞白。o：{dry 末端干的程度 0–1, seed, color, bristles 根数, taper 是否两头收尖}
- `circlePts(cx, cy, r, n = 64, a0 = 0, a1 = TAU, wob = 0, seed = 0)` — 圆弧折线点，wob 加手绘抖动
- `linePts(x0, y0, x1, y1, n = 12, wob = 0, seed = 0)` — 直线折线点，wob 加手绘抖动
- `rectPts(x, y, w, h, wob = 0, seed = 0)` — 矩形折线点（顺时针一圈），wob 加手绘抖动
- `rr(ctx, x, y, w, h, r)` — 圆角矩形路径（只建路径，自己 fill/stroke）
- `wrapCJK(ctx, text, maxW)` — 中文折行：按 maxW 宽度断行，标点不放行首，返回行数组
- `textReveal(ctx, txt, x, y, p, align = 'left')` — 文字从左到右按 p 显出（裁剪），返回显出边缘的 x

**明暗图、排线、点**

- `toneMap(fn, o = {})` — 明暗图：fn(g) 用 W×H 的坐标画出主体的明暗（白亮黑暗，渐变、阴影都行），缩到 1/res 取灰度。o：{res 缩小倍数（默认 4）, blur 模糊半径（W×H 的像素）, bg 底色, pixel(x, y, v) → 逐点改写亮度}。返回 {w, h, res, d, canvas, at(x, y) → 0 暗–1 亮（双线性）}，init 里做一次
- `hatchLines(T, o = {})` — 排线：按明暗图 T 在角度 angle 方向铺一层间距 gap 的平行线，只留亮度 < thr 的段（light: true 时留 > thr 的段，刮画、白线用）；交叉排线就换角度、降 thr 再叫一次。o：{angle, gap, thr, light, step 取样步长, minLen, maxLen 断成短笔, jitter 线距抖动 0–1, order(x, y, v) → 先后（默认先暗后亮）, seed, swell 存下沿线亮度给 drawHatch 变粗细, box [x0,y0,x1,y1] 只铺这块, mask(x, y) → false 的地方不铺}。返回按先后排好的笔画 [{x0,y0,x1,y1,v 平均亮度,k 0–1 出场顺序,vs}]
- `drawHatch(ctx, L, p = 1, o = {})` — 画排线：L 是 hatchLines 的结果，按 k 依次画出到进度 p（0–1，每笔用 dur 的进度画完）。o：{color, width, alpha（可传 v → 值的函数，按亮度分 9 档批量画）, bend 弯度（笔长的比例）, wob 手抖（像素）, taper 两头收尖（画成实心）, swell [亮处宽, 暗处宽] 沿线变粗细（hatchLines 要开 swell）, blob 笔停处的小墨点半径（约三成的笔有）, dur, cap, seed}
- `stipple(T, o = {})` — 点刻：按明暗图 T 在边长 cell 的抖动网格里取点，暗处密、亮处疏（取点概率 (1-v)^gamma，亮度 ≥ thr 的不取）。o：{cell, gamma, thr, seed, order(x, y, v) → 先后（默认先暗后亮）}。返回按先后排好的 Float32Array [x, y, v, …]
- `drawDots(ctx, D, p = 1, r = 1.5, color = '#111')` — 画点：D 是 stipple 的结果，画出前 p（0–1）部分，点半径 r，一次填完；点只出现、不渐入
- `toneRibbon(ctx, pts, T, w0, w1, p = 1, color = '#111')` — 随明暗变粗细的一根线：沿折线 pts（[[x,y],…]）画实心带，宽度在 w0（亮处）和 w1（暗处）之间按 T.at 取，只画前 p（0–1）；单线雕版、铜版轮廓线用

**底图、方向场、油画笔触**

- `paintMap(fn, o = {})` — 底图：fn(g) 用 W×H 的坐标画出要画的东西（色块、渐变就够，不用细节），缩到 1/res 存成颜色表。o：{res 缩小倍数（默认 4）, blur 模糊半径（W×H 的像素）}。返回 {w, h, res, canvas, at(x, y) → [r,g,b]（双线性）, lum(x, y) → 0 暗–1 亮}，init 里做一次
- `flowField(o = {})` — 方向场：每一点笔触朝哪。o：{angle 基本方向（弧度）, map 底图 + contour 0–1（顺着明暗的边走，像沿形体转的笔）, noise 噪声扰动（弧度）, scale 噪声尺度, swirl [[x, y, 半径, 方向 ±1], …] 漩涡, fn(x, y, a) → 改写方向, res 网格（默认 12）}。返回 {at(x, y) → 弧度}，init 里做一次
- `strokePlan(M, F, o = {})` — 铺笔触：按底图 M 取色、方向场 F 定朝向，在抖动网格上排笔；layers 层从粗到细，第 2 层起只补在明暗变化大的地方。o：{gap 间距, len [短, 长], width [细, 粗], jitter 颜色抖动 0–1, spread 朝向抖动（弧度）, follow 沿方向场弯几段（0 是直笔）, layers, detail 细节阈值, mask(x, y), tint(x, y, rgb, R) → 改色（并置补色用）, order(x, y, layer) → 先后（默认按层、层内随机）, seed}。返回按先后排好的笔触 [{x, y, a, w, pts, c 颜色串, dark, light, rgb, k}]
- `drawStrokes(ctx, S, p = 1, o = {})` — 画笔触：S 是 strokePlan 的结果，画出前 p（0–1）。o：{style: 'dab' 圆头短笔 | 'impasto' 带暗边和高光的厚涂 | 'dot' 圆点, alpha, scale 笔宽倍数, light 高光朝向（弧度，默认左上）}

**WebGL 全屏着色器**

- `glInit(w, h)` — 准备 WebGL2 离屏画布（init 里调一次）
- `GLSL_LIB` — GLSL 常用函数（字符串，拼在 glProgram 的 frag 最前面）：hash21 哈希、vnoise 值噪声（0–1）、fbm 五层分形噪声、rot 二维旋转、pal 余弦调色板、sdBox 方框距离
- `glProgram(name, frag)` — 编译全屏片元着色器；frag 里可用 uniform T（秒）、R（分辨率），输出写 O
- `glDraw(ctx, name, t, w, h, x = 0, y = 0, dw = W, dh = H, extra = {})` — 用 w×h 分辨率跑着色器 name，再画到 ctx 的 (x,y,dw,dh)；分辨率可低于 W×H 省时。extra 传额外 uniform：数字 → float，2–4 个数 → vec，更长的数组 → float[]，画布 → sampler2D 贴图

**SVG / HTML 画面（场景写 dom: true）**

- `el(tag, attrs = {}, parent = STAGE, text)` — 新建元素：tag 以 'svg:' 开头建 SVG 元素（'svg:rect'），否则建 HTML 元素；attrs 写属性（style 可传对象），text 写文字，parent 默认 STAGE
- `svgRoot(parent = STAGE)` — 铺满舞台的 <svg>，viewBox 就是 0 0 W H，坐标和画布一样

**库的接法（场景写 libs: [...]，播放器从 node_modules 载入）**

- `timeline(o = {})` — GSAP：建一条暂停的时间轴，init 里把动画排好；draw 里 tl.seek(t) 跳到 t 秒，每帧只由 t 决定
- `three3d(o = {})` — Three.js：建好渲染器、场景、相机，返回 {THREE, renderer, scene, camera, canvas, render()}，渲染器的画布另开一张，draw 里 render() 之后把它画到 ctx 上。o：{w, h 渲染尺寸（默认 W×H）, fov, near, far, alpha 透明底, shadows 开阴影, tone 色调映射（默认 ACESFilmic）, exposure}
- `accum3d(D, o = {})` — 三维多重采样累积：同一帧把场景渲染 n 遍，每遍错开像素、镜头光圈上的点、快门里的时刻、主光面上的点和天光方向，在浮点缓冲里取平均，得到抗锯齿、景深、运动模糊、软阴影和环境遮蔽；采样点写死，每帧只由 t 决定。D 是 three3d() 的结果（建场景之前调用）。o：{n 遍数（默认 12）, key 主光 {pos, size 光面半径, color, intensity}, dome 天光 {color, intensity}, up 天光朝向（默认 [0,1,0]）, center、radius 阴影覆盖的范围, map 阴影图边长, soft 影子边缘再抹开多宽（场景单位，默认 0；遍数少、影子落得远时用，免得看出一层层硬边）, ao 完全被遮处环境反射留多少, exposure, bloom, bloomAt 泛光阈值, vignette, tone 1 电影曲线 / 0 不压, shutter 快门占一帧的比例, background 底色画法}。返回 {key, dome 两盏灯, frame(t, cam) → 画布}：cam(时刻, 第几遍) 摆好物体和相机，返回 {focus 对焦距离, aperture 光圈半径}
- `studioEnv(D, o = {})` — o：{top, bottom 上下底色, bars [[u 横向位置 0~1, 宽, 亮度, 颜色]], tint 侧面冷色, bg 同时当背景}
- `post3d(D, o = {})` — o：{ao 遮蔽强度 0–1（默认 .8）, aoR 遮蔽半径（世界单位，默认 .4）, aoFar 多远之后不再遮蔽, dof 景深最大模糊（像素，按 1080 短边，默认 0 关）, focus 对焦距离, range 清晰范围, bloom 泛光强度, thr 泛光阈值, exposure, sat 饱和度, contrast, tint [r,g,b] 乘色, lift [r,g,b] 暗部加色, vig 暗角, ca 色散（像素）, samples 抗锯齿（默认 4）}
- `mirror3d(D, o = {})` — o：{y 高度, w, d 大小, x, z 中心, mat MeshStandardMaterial 的参数, k0 正对时的反射率（默认 .06）, gain 倒影亮度（默认 1）, blur 纵向拉花（屏幕比例，默认 0）, warp GLSL：由世界坐标 vec2 p 和时间 T 给出 vec2 扰动（默认小波浪）, mask GLSL：由 vec2 p 给出 0–1 哪里反光, res 倒影分辨率比例（默认 .5）}
- `rboxGeo(w, h, d, r = .05, seg = 3)` — 圆角盒子：宽 w、高 h、深 d，圆角半径 r（棱边有高光，不像积木原型），seg 是圆角段数
- `texFrom(w, h, fn, o = {})` — 画布贴图：fn(g, w, h) 在画布上画，返回 Three.js 贴图。o：{rx, ry 重复次数, srgb 颜色贴图 true（默认）、粗糙度和凹凸贴图写 false}
- `ik2(a, b, l1, l2, pole)` — 双骨 IK：根 a 到目标 b（Vector3），两段长 l1、l2，pole 是关节朝哪边弯（方向）。返回 {j 关节位置, e 末端位置}，够不到时伸直
- `physicsAt(world, t, step = 1 / 120)` — cannon-es：固定步长把物理推到 t 秒（每帧都从 0 重推，所以每帧只由 t 决定，结果可重复）。world 是 CANNON.World，step 是步长（默认 1/120 秒），bodies 推完就是 t 时刻的位置
- `p5Sketch(setup, draw, o = {})` — p5（instance 模式 + noLoop）：在看不见的容器里建 W×H 画布，返回 Promise → {p, canvas, render(t, f)}，坐标原点都在左上角；render 设好 p.t、p.f，按 seed 重设 randomSeed / noiseSeed 后 redraw 一次；draw 里 await render(t) 后把 canvas 画到 ctx 上；draw 传 null 表示只在 setup 里画一次（静止的底图）。o：{w, h 画布尺寸（默认 W×H）, webgl 用 WEBGL 画布（p5.brush 要）, brush 接上 p5.brush, seed(t, f) → 每帧的种子（默认固定 1）}

**关键帧、骨骼、流体**

- `keyAt(keys, t, ease = eInOutCubic)` — 关键帧插值：keys 是按时间排好的 [[秒, 值], …]，值可以是数字、数字数组或 {名字: 数字} 对象（同一组键里写法一致），返回 t 时刻的值；两帧之间按 ease（默认 eInOutCubic）过渡，第一帧之前、最后一帧之后停在两端
- `skeleton2d(bones, pose = {}, root = { x: 0, y: 0, a: 0 })` — 二维骨骼：bones 是 [{name, parent 父骨名（根骨不写）, len 长度, a 静止角（弧度，相对父骨）}]，pose 是 {骨名: 加的角度} 和 root {x, y, a}；按父子顺序算出每根骨头的起点、终点和世界角度，返回 {名字: {x0, y0, x1, y1, a}}；配 keyAt 做关键帧动画（姿势按关键帧插值，每帧只由 t 决定）
- `fluid2d(o = {})` — 二维流体（Stam 的稳定流体：半拉格朗日平流 + 高斯-赛德尔投影 + 涡度增强），在 CPU 上算。o：{w, h 速度网格（默认 128×72）, dye 染料网格是速度网格的几倍（默认 3）, iters 投影迭代次数, vort 涡度增强, fade 染料每秒衰减, velFade 速度每秒衰减}。返回状态 F，用 fluidAt 推到 t
- `fluidSplat(F, x, y, fx, fy, r, rgb)` — 往流体里加一团推力和染料：x, y 是 0–1 的位置，fx, fy 是速度（每秒多少个速度网格），r 是半径（占速度网格宽的比例），rgb 是染料量 [r, g, b]（可大于 1，画的时候会压到 0–1）
- `fluidStep(F, dt)` — 流体走一步 dt 秒（一般不直接用，见 fluidAt）
- `fluidAt(F, t, forces, dt = 1 / 60)` — 流体推到 t 秒：每帧都从 0 重算（固定步长 dt，默认 1/60 秒），所以每帧只由 t 决定，结果可重复；forces(F, 时刻, dt) 每步调用一次，在里面用 fluidSplat 加推力和染料
- `fluidImage(F, gain = 1.4)` — 把流体的染料画成一张 dw×dh 的画布：每个通道按 1 - e^(-gain·量) 压到 0–1，浓处饱和发亮、淡处透明（黑底上用 'lighter' 叠就是发光的染料）

**素材（T 类、G 类样片：读 assets/ 里的照片、视频、数据，出处记在 assets.json）**

- `asset(name)` — 素材文件的网址：asset('earth.jpg') → <样片目录>/assets/earth.jpg
- `xhr(url, type = 'text')`
- `loadAssets()` — 读 assets.json（素材清单：出处、许可、旁白的时刻和字幕），init 里 await
- `loadImage(name)` — 载入图片素材 → HTMLImageElement，init 里 await
- `loadText(name)` — 读文本素材（CSV、JSON、GeoJSON）
- `parseCSV(txt)` — CSV → 对象数组：第一行是表头，# 开头的行跳过，像数字的格自动转成数字
- `loadVideo(name)` — 载入视频素材（出片前已统一成 30 帧/秒、无声），返回 {el, dur, w, h, at(秒)}；await v.at(秒) 跳到素材里那一帧，之后 el 可以直接 drawImage
- `srcSize(src)` — 素材的原始宽高（图片、视频、画布都行）
- `drawCover(ctx, src, x, y, w, h, o = {})` — 把图片或视频「铺满」裁切进 (x,y,w,h)：o.zoom 放大倍数（推镜用，默认 1），o.fx、o.fy 取景焦点 0–1（默认 .5），o.alpha
- `drawContain(ctx, src, x, y, w, h, o = {})` — 把图片或视频完整放进 (x,y,w,h)，按比例缩放、居中；返回实际画的 [x, y, w, h]
- `videoAt(v, lt, o = {})` — 确定性视频取帧：把局部时间 lt 按 o.mode（'clamp' 末帧定格 / 'loop' 循环 / 'pingpong' 往返，默认 'clamp'）、o.speed（默认 1）、o.offset（默认 0）映射到 [0, v.dur - 1/FPS]，await v.at(mt) 后返回 v.el
- `loadMediaSafe(name, kind)` — 安全载入图片或视频（kind 为 'image' 或 'video'，省略时按扩展名判断）：name 为空或文件不存在时返回 null（不抛异常阻断渲染，交由 drawPlaceholder 渲染占位框）
- `drawPlaceholder(ctx, x, y, w, h, o = {})` — 在 (x,y,w,h) 绘制符合当前主题 K 的媒体虚线占位框：标出 [T 真实素材] / [G AI 素材]（支持 mediaType: 'image' | 'video' 区分图片/视频图标）、目标尺寸与 o.label，缺素材时不黑屏不白屏
- `cueAt(A, t)` — t 时刻该显示的字幕：A 是 loadAssets() 的结果，旁白素材的 lines 是 [{t0, t1, text}]（相对这段旁白的起点 at），返回那一条 {text, p 进度 0–1, t0, t1}，没有就 null
- `cueTime(A, kw, fallback = Infinity)` — 旁白说到关键词 kw 的时刻（秒）：在字幕行里找，按字数在这一行的起止之间线性估计；找不到返回 fallback（默认 Infinity）
- `caption(ctx, text, o = {})` — 字幕条：文字居中，按 maxW 折行，画在 y（底边）上方；o：{size, font, color, bg 底色（null 不画底）, stroke 描边色, maxW, y, align}；返回字幕块高度
- `credits(A)` — 素材出处：assets.json 里每份素材的 credit 拼成一行（片尾、角落的小字署名用）；AI 生成的素材不上画面，模型和来源只记在 assets.json

**完整出片的段（player.html?p=<项目>&seg=<段号>：段长和每句的时间从 timing.json 读进 SEG）**

- `SEG` — 本段的时间 {seg, dur, vo: [{file, at, t, text, show, chars}], shots: [{t0, t1, cut}]}（格式见 Skill 的 film.md「时间」）；样片里是 null
- `TIMING` — 整片的 timing.json（SEG 是其中一段）：跨段连续的东西（整片时钟、进度条）用它算本段在整片里的起点；样片里是 null
- `say(i)` — 第 i 句的起止（秒，本段时间）：{t0, t1, text 念的, show 字幕写法}；没有这句返回 null
- `sayingAt(t, hold = 0)` — t 时刻正在说第几句（没在说返回 -1）；hold 秒内的句间空隙算上一句
- `sayP(i, t)` — 第 i 句到 t 时刻念到第几个字（按 chars 的逐字时间；没有逐字时间的按句长均分），返回 0–1 的进度
- `subAt(t, hold = .35)` — t 时刻的字幕（show 写法）：说完后留 hold 秒，下一句开始就换；没有返回 null
- `shotAt(t)` — t 时刻是本段第几个分镜（分镜脚本的 shots，起止由 voice.py 排进 timing.json）：{i 从 0 数, t0, t1, d 时长, lt 分镜内的时间, p 0–1, cut}；没分镜返回 null
- `drawShots(ctx, t, fns, mix = .5)` — 按分镜画：fns[i](ctx, lt, d, t) 画第 i 个分镜（分镜内的时间、分镜时长、本段时间），可以是 async；每个分镜前后 save、restore，平移、缩放、透明度不串到下一个；cut 是「溶解」的开头 mix 秒叠在上一个分镜上淡入。返回当前第几个分镜；没分镜时整段画 fns[0]
- `S` — 场景列表（播放器读 S[0]）
- `scene(def)` — 注册场景：{id, name, dur, still, fonts, text, libs, dom, init() → 状态 s, draw(ctx, t, s, f)}；init、draw 可以是 async

## synth.py（`from synth import …`）
- `SR` — = 44100
- `hz(n)` — MIDI 音高 → 频率（69 = A4 = 440 Hz）
- `tt(d)` — d 秒的时间轴数组（采样点对应的秒数）
- `filt(x, kind, f, order=2)` — 巴特沃斯滤波：kind 为 "low"、"high"、"band"（f 传 [低, 高]）

**混音台 Mix**

- `Mix(dur, seed=7)` — 混音台：put(声音, 时刻, 音量, 声像)；最后 master() 得到归一化的立体声。
- `m.noise(d)` — d 秒白噪声（用混音台自己的种子，结果固定）
- `m.put(x, t, g=1.0, pan=0.0)` — 在 t 秒处放入声音 x，音量 g，声像 pan（-1 左 … 1 右）
- `m.master(fade_in=0.02, fade_out=0.35, level=0.89)` — 淡入淡出、软限幅、归一化，返回 (采样数, 2) 的立体声

**打击乐**

- `kick(m)` — 底鼓
- `clap(m)` — 拍手
- `hat(m, open_=False)` — 踩镲，open_=True 为开镲
- `impact(m)` — 重击：低频下坠加噪声，标题落地、大数字砸下
- `tick(m, f=3000)` — 很短的高频咔哒：钟表、放映机、按键
- `woodblock(f=900, d=0.18)` — 木鱼、盖章一类短促的木质敲击
- `thud(m, d=0.5)` — 闷响：低频正弦加一点低通噪声

**音调乐器**

- `saw(f, d, cutoff, a=0.005, rel=0.08)` — 双锯齿波合成器音，低通 cutoff：贝斯、主旋律
- `pluck(f, d=0.35, bright=4000)` — 短促的电子拨音
- `string(m, f, d=2.0, damp=0.996, bright=0.5)` — Karplus-Strong 拨弦：一段噪声在延迟线里反复低通，像古琴、吉他的弦
- `bell(f, d=2.5, ratio=3.5, index=2.0)` — FM 钟声：调制器频率是载波的非整数倍，泛音像金属
- `square(f, d, duty=0.5, dec=None)` — 芯片方波（8-bit 游戏音）
- `beep(f=1000, d=0.08)` — 正弦提示音：完成、确认
- `pad(fs, d, cutoff=1400, a=0.4, rel=0.8)` — 几个音叠成的长音铺底
- `drone(f, d, wobble=0.3)` — 低频持续音，带缓慢起伏

**氛围**

- `whoosh(m, d, f0=300, f1=3000)` — 带通噪声扫频：转场、风、墨晕
- `riser(m, d)` — 渐强上扬的噪声，接在高潮前
- `hum(f=60, d=1.0)` — 电源嗡嗡声（CRT、荧光灯）

**素材里的声音（T 类、G 类）**

- `load(path, ss=0.0, dur=None)` — 读音频文件（mp3、wav、ogg、mp4 的音轨…）→ (采样数, 2) 的立体声，44.1 kHz；ss 起点秒，dur 长度秒。用 ffmpeg 解码
- `fade(x, a=0.0, b=0.0)` — 淡入 a 秒、淡出 b 秒（单声道或立体声都行）
- `cue_time(a, kw, fallback=None)` — 旁白说到关键词 kw 的时刻（秒）：a 是 assets() 返回的 assets.json 内容，和 lib.js 的 cueTime 算法相同；找不到返回 fallback
- `assets(m, here, music=0.32, duck=0.45, voice=0.9, use=None)` — 照 <样片目录>/assets.json 把声音摆上混音台：旁白、原声（G 类的旁白记作 语音合成）按 at（秒）放；配乐从 at 起铺到片尾，旁白、原声响的时候压低 duck；音效按 at 放。返回 assets.json 的内容。
