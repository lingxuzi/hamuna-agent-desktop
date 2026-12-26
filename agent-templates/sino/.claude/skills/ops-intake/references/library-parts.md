# 素材库零件化：拆解碎片、生成记录收藏、商品卡 / 店铺卡

> **方法论来源**：Beav `docs/features/materials.md`（素材库分类：拆解碎片入库、生成记录收藏、商品卡 / 店铺卡结构）。
> **本项目的裁剪**：零件全部落工作区文件，不新增台账 kind、不改 `ops/state.json`；原件仍留在 `ops/materials/` 与 `ops/assets/`，库里只放指针与描述。不搬 `ops/materials/` 里人投的原件、不在 `ops/assets/` 之外放单条成品封面和配图（`05-OPS.md` 红线）。

`ops/library/` 是纯文字耐久目录，不进 7 天 TTL 清理。

---

## 一、拆解碎片

拆解对标作品时，模板回答「结构怎么复用」，碎片回答「哪句 / 哪个零件能单独拿走」。可单独复用的零件一条一文件存进工作区：

```text
ops/library/fragments/<platform>-<workId>/<nn>-<slug>.md
```

```markdown
# <平台> · <作品标题> · 碎片 <nn>

类型：钩子 | 开头句 | 转折 | 金句 | 封面文案公式 | 拍摄脚本片段 | 配乐描述 | 版式片段
来源作品：<作品链接>
拆解包：ops/refs/<platform>-<workId>/…
采样时刻：<ISO>
原文摘录 / 转写：<只摘必要片段>
能怎么用：<一句话>
不能带走项：<原作者主体 / 品牌 / 原句的界限>
```

边界：

- **不带原字节**：原片像素、音轨、BGM 波形、字体、原图不进碎片；只留文字描述或必要短摘录。
- **评论原文不进碎片**：评论只做获客线索（`origin: benchmark`）或需求证据 / `comment_demand_insight` 候选，规则见 `05-OPS.md`「线索与对标账号」。
- **碎片不是模板**：结构骨架落 `ops/templates/`；碎片只是素材线索。`ops-topic` / `ops-produce` 引用时写明碎片路径。
- 一条碎片只描述一个零件；同一条作品重拆覆盖同目录同名文件。

## 二、生成记录收藏

做出来的成品在 `ops/assets/<assetId>/`。要收藏其中可复用的零件（一张图、一段视频、一段文案、一条提示词）时**不复制文件**，写一条记录：

```text
ops/library/collected/<assetId>-<nn>.md
```

```markdown
# 收藏 · <assetId> · <零件名>

sourceAsset：<assetId>
文件：<相对 ops/assets/<assetId>/ 的路径>
类型：图 | 视频 | 文案 | 提示词
收藏理由：<为什么值得再用>
适用范围：<平台 / 栏目 / 场景>
```

- 引用时从原 `ops/assets/<assetId>/` 路径取；原 asset 被删则记录失效，报人，不猜。
- 不把成品文件搬出 `ops/assets/`（`05-OPS.md` 红线）。

## 三、商品卡

商品卡用现有 **SKU** 承载，不加新字段、不建新集合：

- **真实照片** → `hamuna ops add sku --name <SKU 名> --image ops/materials/<photo>`（已有 SKU 用 `update sku --name … --image …`）。图必须是 `ops/materials/` 里人投的真实照片；不拿网图、生成图冒充实拍。
- **固定文本字段** → `texts` 每段一个前缀，照这个写：

  | 字段 | 写法 |
  |---|---|
  | 价格 | `价格：…` |
  | 卖点 | `卖点：…` |
  | 适合人群 | `适合人群：…` |
  | 规格 | `规格：…` |
  | 不能说的话 | `不能说的话：…` |

- 不知道的字段**留空不写**，不编；价格以 `brief-<日期>.md` 原文为准。
- 「不能说的话」来自人写的 brief / 合规规则原文，Agent 不自行编造禁用词。
- 选题用 `--sku-id` 指向 SKU；`ops-produce` 做带货 / 种草前先读这个 SKU 的 `images` 与 `texts` 固定字段。

## 四、店铺卡

台账没有店铺实体，**不写 `ops/state.json`**；一店一文件：

```text
ops/library/shop-cards/<slug>.md
```

```markdown
# 店铺卡 · <店名>

门头照：ops/materials/<photo>（用户提供）
店内照：ops/materials/<photo>（用户提供）
地址：<原文 / 未知>
营业时间：<原文 / 未知>
信息来源：<用户提供 | 公开页面链接 + 取数时刻>
更新：<YYYY-MM-DD>
```

- 照片只认 `ops/materials/` 里用户提供的实拍（或人给的门店资料）；不拿网图、生成图顶替。
- 地址 / 营业时间来自公开页面时写链接与取数时刻；不知道写「未知」，不编。
- `ops-produce` 做探店 / 门店相关选题前读对应店铺卡。
