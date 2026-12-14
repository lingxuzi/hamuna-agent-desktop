# 风格规范 · 口播（UGC 真人对镜）

> **方法论来源**：随包 skill `marketing-ad-skill`（本仓库 `bundled-skills/marketing-ad-skill/`，
> 运行期装在 `~/.hamuna/skills/marketing-ad-skill`）—— 口播的创作判据**只有那一份**。
> 本文件不复制它，只写它在 sino 流水线下的接法。

画面里有一个真人，对着镜头把产品讲清楚。不做纯产品转圈、不做剧情反转。

## 1. 触发与输入

**触发**：口播 / UGC / 真人讲解 / 真人出镜 / 测评 / 开箱 / 教程 / 演示 / 达人带货 / 信息流带货 / 批量达人

**不命中**（不是口播就别硬套，按 `../ops-produce` 的 `form` 重新判）：纯产品 360° 展示、
多场景剧情种草、TVC / 品牌片、游戏买量、参考视频复刻。判不准就停下问一句。

**首轮一次问清 3 件事**：产品是什么 / 时长与平台 / 有没有产品图和主播图。

### 1.1 卖点怎么进这一档的戏

- **卖点从哪来、怎么提炼，不在本文件**：走 `../SKILL.md` §2.1–§2.2
  （`ops/materials/brief-<日期>.md` 与人写的物料 `note` → FAB → 主打 1 个 + 辅助 2-3 个）。
  FAB 判据只有一份，在 `../../ops-produce/references/copy-frameworks.md`，这里不复制。
- **口播里卖点的落点是 4 段式的两段**：产品证明段用**特性**做证据（拿起来、试用、
  关键特写），反馈段给**利益**（前后对比、体验反应）。主推利益、用特性做证据 ——
  这是 FAB 在口播里的落法，判据仍在那份 reference 里。
- **优势要给可看的证据，不能只给形容词**：主播手上那个动作 / 那个对比画面，
  就是这个卖点的证据（对照物在画面里，不在嘴里）。
- **没人写过卖点 → 问人**（`../SKILL.md` §2.1）。自己编卖点，四个 prompt 段都会带着它错。


## 2. 判据的权威在哪（只引用，不复制）

| 要什么 | 去哪读 |
|---|---|
| 触发与不命中、执行 SOP、硬门控、12s 4 段式、工具通道 | `~/.hamuna/skills/marketing-ad-skill/SKILL.md` |
| 主播脸谱（5 模板 + 男性映射）、主播 5 维跨镜恒定、逐秒分镜卡、10 块 prompt 编译、真实感与防崩约束 | `~/.hamuna/skills/marketing-ad-skill/references/ugc-talking-video-ref.md` §6–§11 |
| 价格 / 价格字符渲染铁律、升级路径 T12 → T06 | 同上 §13.1 / §14 |
| `vc` 通道命令、三种生成方式（T12 / i2v / T06 / T13）、prompt 写作禁忌、拼接与抽帧 | `~/.hamuna/skills/marketing-ad-skill/references/ugc-vc-templates.md` 一 / 二 / 三 / 四 / 九 |

**动手前先读它。** 本文件不替代那份判据，只告诉你「在 sino 里它怎么接」。

**为什么这里不再抄一份**：抄一份就多一个会过期的地方。上游改了判据，模板这份不会跟着改，
Agent 读到哪份取决于它先打开哪个文件 —— 两条互相矛盾的判据同时成立，比少一条规范更难查。
本仓已有同款守卫（合规规则只有一份、热点判据只有一份），口播这条也一样。

## 3. 在 sino 流水线下的接法（与随包 skill 不同的部分）

1. **落盘归属换成 sino 的**：随包 skill 的落盘契约是
   `<workspace>/market-workspace/<project-name>/` + `project.json`（那是它自己那条流水线的形状）。
   **在 sino 里一律换成** `ops/assets/<assetId>/`（成片、分段、台词稿、prompt 元数据）
   + `ops/assets/<assetId>.plan.json`，assetId 来自派工消息。
   台账只认这一套路径（见 `../../../rules/05-OPS.md`「物料 vs 素材」）。
2. **plan 形状按 `ops-produce` 的 `video_aigc` schema**：`script` = 口播台词全文；
   `scenes[]` = 逐段 `{prompt, durationSec, transition?, narration?}`；
   `bgmMood?` / `aspectRatio`（由人定）/ `estimatedDurationSec`。
   **不新增字段**（`style` / `template` 之类都不要）—— 下游渲染和检查只认这个 schema。
3. **通道不另定**：计费、429 退避、模型能力查询、产物落盘全走
   `../../ops-produce/references/generation-channels.md` §三。本文件不重复通道规则。
4. **合规关照跑**：plan 阶段过 `../../ops-produce/references/compliance-gate.md`
   （`ops-produce` 跑两次，本 skill 不另设一套）。

## 4. 与通用契约的差异

`../SKILL.md` §3（分段契约）、§4（硬门控）对所有风格成立。口播只有两条不同：

- **段长**：口播默认 12s 单段，长片是 12s × N 拼接；**续拍链（`vc i2v`）每段上限 10s**。
- **台词承载**：口播的台词进 prompt 的音频块（主播面对镜头说），剧情类的台词进 `角色：「台词」`。
  共同点是**都是角色当场开口、同期声、口型同步**，都不许写成「字幕」列。

## 5. 自检

- [ ] 读的是 `marketing-ad-skill` 的判据，不是本文件？
- [ ] 有产品图走 T06、无图走 T12？（`--image` 传的是数字 id，不是路径）
- [ ] plan 用的是 `ops-produce` 的 `video_aigc` schema，没多字段？
- [ ] 产物落在 `ops/assets/<assetId>/`，不是 `market-workspace/`？
- [ ] 视频 prompt 内无字幕关键词、无价格字符？
