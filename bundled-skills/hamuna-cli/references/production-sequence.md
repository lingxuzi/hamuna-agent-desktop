# 视频制作序列：从资产图到成片

任何「要出多镜头视频」的 skill 都走这条链。通道只有一套，规则只在这里写一次 ——
不要在各自的 SKILL.md 里抄第二份。

## 全链路

```
上传参考图 → 生成资产图 → 首帧 → 视频 → 抽末帧 → 下一段 → 拼接
  upload      t2i / i2i    （资产图）  i2v / omni   media frame     media concat
```

## 六步

### 1. 上传参考素材，记下数字 id

```bash
hamuna vc upload ops/materials/product.jpg     # stdout 只有数字 id，如 1039
```

**后面所有 `--image` 只收这个数字 id，不收路径。** 传路径时平台回「参考素材不存在」，
读起来像「模型不支持参考图」—— 下一步就会被误判成只能文生图。

### 2. 出资产图（人物 / 产品 / 场景定妆）

```bash
hamuna vc t2i --prompt "..." --wait --out ./assets              # 文生图
hamuna vc i2i --image 1039 --prompt "图 1：产品形状参照，改成水彩质感"   # 图生图
```

资产图是后面所有镜头的**一致性锚点**：同一张脸、同一个产品，靠它锁住。

### 3. 首帧（可选，但续拍必须）

分镜要「镜头接镜头」，就得先有每段的开场画面：

- 第一段：用资产图直接当首帧，或先出一张定妆图。
- 第 N 段：**上一段的末帧就是这一段的输入**（见第 5 步）。

### 4. 生成视频

| 意图 | 命令 | 说明 |
|---|---|---|
| 纯文字描述 | `vc t2v` | 不接图，最自由也最不稳 |
| **从一张图接着演** | `vc i2v --image <id>` | 一张图 = 首帧；两张 = 首尾帧 |
| 多张参考图**组合**成新画面 | `vc omni --image <id> --image <id>` | 每张图各给一个角色（产品 / 人物 / 场景） |

**`i2v` 和 `omni` 不是一回事**：`omni` 把几张图**组合**成一个新画面（图是「参考」）；
`i2v` 把图当成**时间上的起点**（图是「画面」）。续拍只能用 `i2v`。

**模型必须先确认支持 `i2v`**：

```bash
hamuna vc models --kind video
```

- `agnes-video-2.5-flash` → 只有 `t2v` / `omni`
- `doubao-seedance-2-5-260628` → 有 `t2v` / `i2v` / `omni`

选错模型会报「不支持该 op」。换模型：`vc select-model --kind video --key doubao-seedance-2-5-260628`。

### 5. 抽末帧，接下一段

```bash
hamuna media frame shot1.mp4 --out lastframe.png        # 默认末帧
hamuna media frame shot1.mp4 --out first.png --at first # 首帧
hamuna media frame shot1.mp4 --out t2.png --at 2.5      # 第 2.5 秒
```

拿到 PNG 后再 `vc upload lastframe.png` 得数字 id，喂给下一段的 `vc i2v --image <id>`。

**为什么必须抽帧**：Agent 的 bash PATH 里没有 ffmpeg（随包那份只进 Sidecar 的 PATH），
所以不能自己拼 `ffmpeg -sseof ...`。`media frame` 就是那个唯一入口。

### 6. 拼接成片

```bash
hamuna media concat --segment shot1.mp4 --segment shot2.mp4 --segment shot3.mp4 --out final.mp4
```

本机做，零积分。`--segment` 顺序就是播放顺序。

## 提示词里的图编号（硬闸）

`--image` 的**传入顺序**就是模型看到的顺序：第一个是「图 1」，第二个是「图 2」。
每张图都要在 prompt 里按这个编号写明它负责什么：

```bash
hamuna vc omni --image 41 --image 42 --prompt-file shot.txt
# shot.txt：
# 图 1：产品形状与材质参照；
# 图 2：场景氛围参照。把图 1 的折叠桌放进图 2 的营地场景，清晨侧光，镜头缓慢推近。
```

- 少标一张、编号跳号、引用没传的图 → 生成接口**直接拒绝**并给出可照改的报错。
- 传了图却没在 prompt 里提它 → 模型不会用。
- 只在文字里描写图、却没 `--image` 传进去 → 模型看不到，会照描述编一个「长得像」的。

## 成本与失败处理

| 情况 | 做法 |
|---|---|
| 重试同一次生成 | **复用同一个 `--key <id>`**，否则重复扣积分 |
| 退出码 `2` | 任务失败 / 取消 / 过期。**不要盲目重发** —— 会再扣一次 |
| 退出码 `1` | 模型 / 连接类错误，可查原因后重试 |
| `--wait` | 就地等到终态；`--interval` 默认 5s，`--timeout` 默认 600s |
| `--out <dir>` | 终态后自动下载产物到该目录 |

stdout 只有 task id 和产物路径，进度与 credits 走 stderr，可直接喂脚本。

## 常见错误 → 真实原因

| 看到的报错 | 真实原因 |
|---|---|
| 「参考素材不存在」 | `--image` 传了路径，不是 `upload` 打印的数字 id |
| 「不支持该 op」 | 当前视频模型没有 `i2v`，换 `doubao-seedance-2-5-260628` |
| 「图 N 未在提示词中引用」 | prompt 里漏标了某张传入的图 |
| 抽帧报「没有产出画面」 | `--at` 的秒数超出视频时长，或输入没有视频流 |
| `command not found: ffmpeg` | 不要自己调 ffmpeg，用 `hamuna media frame` / `media concat` |
