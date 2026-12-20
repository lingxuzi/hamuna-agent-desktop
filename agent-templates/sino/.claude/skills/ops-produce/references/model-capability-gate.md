# 模型能力门（默认视频生成模型参数）

> **方法论来源**：用户沉淀（媒体中心默认模型能力读取；命令权威见 `generation-channels.md` §3.4–§3.6）

## 1. 为什么是硬前置

分镜的时长、参考图数量、能否一段多镜，都取决于**用户在媒体中心选定的默认视频生成模型**。这个默认随时可能换，模型能力也随平台更新。所以：

- 每次生成分镜 / 修订分镜 / 改时长 / 改参考图数 / 编译 plan 之前，**重新读一遍**，不缓存上一次结果。
- 能力只来自本轮命令的真实返回，**不背模型名写死数字**，不沿用上游适配器写死的旧时长/图数假设。
- 读不到或自相矛盾时停下来报人，不猜（无人值守轮次没有人可问：照 `ops-produce` 的「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 memory 与轮次汇报）。

## 2. 只读命令

```bash
hamuna vc status --json
hamuna vc models --kind video --json
```

- 两条都是只读，不改任何配置。不要用人类可读的 `hamuna vc models --kind video` 做规划：它只打 `key  label`，**不打能力字段，也不标当前选择**。
- 默认视频模型选择：`hamuna vc status --json` 的 `data.videoModel`（`data.imageModel` 是图片默认；参考图生成需要时读 `--kind image --json`）。
- 返回结构：
  - `status`：`{ success, data: { connected, status, baseUrl, imageModel, videoModel } }`
  - `models`：数组，每项 `{ key, label?, hint?, pricing?, capabilities? }`
  - `capabilities`：`{ ops?: string[], prompt?: { max_length?: number }, prompt_format?: string, refs?: { image?: { on?: boolean, max?: number } }, params?: Record<string, { open?: boolean, default?: unknown, min?: number, max?: number, options?: unknown[] }> }`
  - `pricing`：`{ billing?: 'per_call' | 'per_second' | 'token', unit?, per_second?, token?: { in?, out? }, tiers?: { on?, unit? }[] }`

## 3. 通道与选中模型解析

1. `connected !== true` → **停**。告诉用户「去 设置 → 生成通道 连接」，不换通道、不猜地址、不生成（无人值守轮次没有人可问：照 `ops-produce` 的「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）。
2. `videoModel` 非空：在 `models --kind video --json` 里按 `key` 精确匹配。
   - 找到 → 用这个模型的能力。
   - 找不到 → **停**，报「当前选的 <key> 不在视频模型列表里」，让用户重选；不自动回退到别的模型（无人值守轮次没有人可问：照 `ops-produce` 的「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）。
3. `videoModel === null`：表示走平台默认，但接口**不告诉默认是哪一项**。
   - 视频模型列表只有 1 个 → 直接用它的能力。
   - 多个且有人在场 → 问用户（一次 ≤3 问）：请他在 设置 → 生成通道 选定视频模型，或在对话里直接点名用哪个。
   - 多个且无人值守 → 按**全部视频模型的最严交集**规划：时长取 `min = max(各模型 min)`、`max = min(各模型 max)`；参考图取 `min(各模型 max)`（任一模型 `on !== true` 则记 0）；`prompt_format` 只有全部模型都支持同一档才利用多镜；其他参数只取全部模型都 `open: true` 的。并在 `direction.md` 与 `memory/YYYY-MM-DD.md` 记录「未知平台默认，按最严交集规划」。**禁止**把某个 key 说成平台默认。
4. 任一模型缺少 `params.duration` 的 `min`/`max`，或区间非法（min > max）→ 停下报人，不猜（无人值守轮次没有人可问：照 `ops-produce` 的「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）。

## 4. 取能力项与硬约束

| 能力项 | 怎么读 | 分镜硬约束 |
|--------|--------|-----------|
| `ops` | 数组 | 需要参考图的任务必须有支持参考图能力的 op（如 `omni`）；只有纯文生视频时不能假装能带图，停报人（无人值守轮次没有人可问：照 `ops-produce` 的「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报） |
| `capabilities.refs.image`（`on` / `max`） | `on`、`max` | `on !== true` → 0 张参考图；否则**每个视频任务的参考图总数**（CH/SC/PR/FF/SCV/MAP/CL 等合计）≤ `capabilities.refs.image.max`。不是每张脸各算 |
| `params.duration` | `open`、`default`、`min`、`max` | 每个任务 `durationSec` 必须在 `[min, max]`；`open === false` 时不能传时长，只用 `default`（固定值）并在分镜标注 |
| `prompt.max_length` | 数字 | 每个任务 prompt 字符数 ≤ 上限；超了拆任务或精简，**禁止静默截断** |
| `prompt_format` | 存在 / 不存在 | 存在（如 `seedance` / `h3`）→ 可一段多镜；不存在 → 一个任务一个镜头，多镜头靠 `hamuna media concat` 拼接（画幅一致；音轨统一全有，每镜都带音轨，不拼无声片段） |
| 其他 `params` | 只取 `open: true` 的；名字和取值照 JSON | 不硬编码参数名（不同模型叫法不同）；数字用数字传；取值只取列表给出的选项 |
| `pricing` | `billing` / `per_second` / `tiers` / `token` | 估算费用写进 `direction.md` 与 plan 摘要；plan 确认前按 `05-OPS.md` 查一次余额（`hamuna vc credits`），plan 确认就是这笔钱的确认，不另设「生成前报人」确认闸（见 `visual-director.md` 改动 3） |
| 画幅 | 来自 `topic.formAspect`（缺省人定；开了「允许 Agent 自动定形态」/「自动运营」就按题材定，见 `05-OPS.md`） | 检查该画幅在模型参数选项里是否可用；不可用 → 停报人，不推断、不回退平台默认（无人值守轮次没有人可问：照 `ops-produce` 的「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报） |

## 5. 能力快照（写进 `ops/assets/<assetId>/direction.md`）

每次生成分镜都先把本轮的选定模型能力快照贴在 `direction.md`，再按 §4 换算成分镜约束表（`storyboard.md` Phase 0.5）；日期与 key 必须真实：

```markdown
## 模型能力快照（YYYY-MM-DD）
- status: connected / disconnected
- 选定 videoModel: <key> / 平台默认（未知，单模型：<key> / 按最严交集）
- 来源命令: `hamuna vc status --json` + `hamuna vc models --kind video --json`
- ops: …
- refs.image: on=? max=?
- duration: min=? max=? default=? open=?
- prompt.max_length=? prompt_format=?（有/无）
- 其他 open 参数: …
- pricing: …
- 规划结论: 每任务 ≤ ?s；单任务参考图合计 ≤ ? 张；多镜（有/无）；是否需 `hamuna media concat`
- 估算费用: …（若启用计费项）
```

- 快照仅供本轮使用；下一轮重新读。模型在媒体中心换掉后旧快照立即失效。
- 多集项目每集分镜前复查；如果快照与旧的不同，在 `direction.md` 里写变化及影响。

## 6. 异常清单（遇到就停并报人）

无人值守轮次（`autoRun` 开着）遇到下面任何一条都没有人可问：照 `ops-produce` 的「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，继续本轮其它活。

- 生成通道未连接 → 报「设置 → 生成通道」。
- 选中的 `videoModel` 不在模型列表。
- 缺少 duration 的 min/max 或区间非法。
- 需要的 op（如带参考图）不在 `capabilities.ops`。
- `formAspect` 画幅模型不支持。
- 参考图需求在缩减 / 拆分后仍超过 `refs.image.max`。
- prompt 多次精简后仍超过 `prompt.max_length`。
- 无人值守且多模型交集为空（例如某模型无 duration 区间）→ 停，记录原因，不挑一个模型硬做。
