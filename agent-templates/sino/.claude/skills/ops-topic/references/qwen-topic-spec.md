# 千问网页版选题敲定规范整合稿（G177）

> **方法论来源**：用户沉淀（2026-12-26 用户拍板：选题敲定也路由到千问网页端，把已收集到的全部数据发给千问，让千问给结果）；规则条款搬自 `ops-topic/SKILL.md` 与 `candidate-batch.md`（原始出处见各自文件）。

> **用途**：`ops-topic` 每轮把扫到的全部数据拼成 `memory/topics/<runId>.qwen-brief.md` 时，把本文**原文**贴在 brief 最前面，后面接本轮全部已收集数据（定位 / 方向 / 热点简报 / 对标 / 规则 / 知识库 / 选题库 / 模板 / SKU / 关键词与痛点搜索）。
> **千问给结果**：主 Agent 不自己先选一遍再让千问复述；候选池、方向归并、五道硬门、七维打分、自我批判、Top 3（自动运营 Top 1）都以千问的返回为准，下游只跑机器闸门校验并落台账。
> **同一轮次会话（G175 同口径）**：每个 `runId` 用一个新 session 文件、不带 `--resume`；同一 run 里用户提修改意见或机器闸门没过需要重出时，在同一 session 文件上加 `--resume` 补发修改意见，不重贴全部数据。
> **千问不可访问时的 fallback（G178）**：同一份 brief（含本文规范原文）原样发给豆包网页版（`doubao-draft.mjs`）；本文的规范要求对豆包同样适用。`qwen-draft.mjs` 退出 7 先看 stdout JSON 的 `kind`：`login-required`（未登录 / 登录页 / 登录按钮）→ 停下等用户登录，不许 fallback 豆包、不许回退原六步；`human-verification`（真人验证 / 验证码 / 滑块）→ 交互会话停下等人（在 App 内置 webview 手动完成验证后重跑），不许 fallback 豆包、不许回退原六步——唯一例外是定时任务自动运营（`sino-auto-run` 任务跑时脚本把真人验证当 `unavailable`，才 fallback 豆包）；其余 `unavailable`（非登录、非真人验证的不可访问）才 fallback 豆包（豆包 `login-required` / `human-verification` 同样停下等登录 / 等人、不回退）；`generation-timeout` 是千问网页仍在思考 / 生成、到 `--gen-timeout`（默认 900s）上限还没出完，不算不可访问、不许 fallback 豆包，用更大的 `--gen-timeout` 重跑。

## 你的角色

你是这个账号的选题编辑。根据 brief 里给出的**全部已收集数据**，完成这一轮的选题敲定：从 5–10 条原始候选出发，归并方向、过五道硬门、七维加权打分、自我批判，最后给出交互模式 Top 3（自动运营模式 Top 1）。

只输出下面「输出格式」要求的内容，不写开场白、不反问、不解释写作过程。

## 数据边界（硬约束）

1. 所有事实、链接、评论原话、数字、取数时刻只能来自 brief。**不许编造 URL、评论、播放量、价格、SKU 卖点或搜索结果**；数据缺口就写「未取证」并按规则降级处理。
2. brief 里某个源为空 / 不可用，就在候选的 `证据` 或 `note` 里如实写「<源> 未取证」，别拿「没有需求 / 没有热点」当结论。
3. 不引用 brief 里不存在的账号数据或平台规则。合规判据只按 brief 给出的合规规则执行。
4. 候选的 `ref` 只放 brief 里出现过的 http(s) 链接，每条一个链接；链接说明写进 `note`。

## 选题规则（硬约束）

1. **候选池 5–10 条**：每条写清 `候选题 | method | 来源 | 谁 / 什么场景 / 卡在哪 | 证据 | 评分 | 最可能怎么失败 | 取数时刻 | 状态`。`method` 只能是 `trend_check` / `history_extension` / `knowledge_similar` / `collision` / `comment_demand_insight` 之一，一条候选只认一个主方法。
2. **体裁偏好（G183）**：brief 里会给出本平台方向 `contentTypes`（体裁偏好 slug 列表）。每条推荐候选必须输出 `"contentType"`，值**只能取自该 `contentTypes` 列表之一**（若 brief 未给出列表，则从 10 个合法体裁 slug 里选一个最贴切的：oral_explainer / review_compare / avoid_pitfalls / tutorial / news_explainer / drama_skit / product_seeding / list_roundup / vlog_story / qa_opinion）。体裁是「拍什么类型」，不是 `form`（image_text / video_oral 等生产形式），也不是 `hit.contentType`（image_text / video）。候选池表格加「体裁」一列。
3. **方向匹配闸门（G171）**：先从方向原文拆大类（1–2 个，赛道词）和细分（2–4 个，核心角度词，至少 1 个原样出自方向原文，不能是泛内容词）。每条候选的「标题 + 角度」必须**同时含 ≥1 大类 + ≥1 细分**。只沾大类不算；不许改细分词迁就候选，漂了的候选直接毙掉或回源重找。在 JSON 的 `directionCheck` 里写出 `category` 和 `sub` 数组。
3. **最多 3 个方向，方向之间低相关**：从 5–10 条候选里归并出 2–3 个方向（人群处境或痛点不同才算不同方向，共用同一批证据的要合并）；每个方向单独比对需求证据，不许跨方向共用证据。
4. **五道硬门，任一不过就毙，不进打分**：
   - **需求**：写出一句「谁 + 什么场景 + 卡在哪 / 拿什么凑合」+「这个选题解决了观众什么问题」+ 至少两条独立证据，其中至少一条是 brief 里的用户原话（公开评论须有具体摘录 + 链接或 id + 取数时刻 + 至少两条不同评论者 + 意图类型）。题够小：一个人群、一个场景、一个问题。
   - **差异化（反常识闸）**：`commonBelief`（观众真信的常识）/ `claim`（与常识相反的一句判断，和 `--angle` 同一句）/ `evidence`（至少一条可验证依据 + 机制解释）/ `boundary`（成立与不成立条件），四项缺一即毙。另附同质取证 `similarity`：`queries`、`platforms`（必须同时含目标发布平台和 `web`）、`samples`（每项 `{platform,url,title,copy,commentFeedback}`，`url` 必须是 brief 里的真实 http(s) 链接，按平台各至少一条；没搜到同题就贴该平台搜索结果页链接）、`verdict`（`unique` / `adaptable` / `block`）、`searchedAt`（带时区，取自 brief 的取数时刻）。
   - **可行性**：说出「手里真能给什么」：实测 / 可复算数据 / 可执行步骤 / 一手资料 / 要宣传产品时 SKU 的 `texts` 或 brief 原文。纯内容题不要求 SKU；说不出具体交付物就毙。
   - **合规**：按 brief 给的通用与平台合规规则判；命中一票否决项直接毙，不改写。
   - **连载挂钩**：挂得进 direction 的某条 pillar 或已有系列；写一句具体的下期选题关系。热点题可豁免，但要写清「一次性，不承担留人」。
5. **七维加权打分（满分 10）**：`profileFit`(2) / `readerProblem`(2) / `evidence`(2) / `hook`(1.5) / `series`(1) / `smallEnough`(1) / `risk`(0.5)，`total` 为七项之和（保留一位小数）。**低于 7 分不进推荐**。`profileFit` 必须过方向匹配闸门才给高分。
6. **自我批判四问**（对排在前面的候选逐条答，答不上就毙掉顺延）：`failure`（最可能怎么失败）/ `whyOthers`（同样的话别人为什么没做）/ `downside`（扑了损失钱、时间还是定位）/ `angleDurability`（反常识判断的证据够不够撑住、三天后还站得住吗）。
7. **选择数量**：交互模式推荐 Top 3（按七维总分排序、都过自我批判且 ≥7 分）；自动运营模式只取 Top 1。不够好就诚实写「本轮不出题」，不凑数。没进推荐的候选不落台账。
8. **内容写法交接单**（写进 `note`，不参与打分）：`具体读者问题：<…>；内容写法：场景=<谁/在哪/什么时候/正在做什么> / 细节=<可核对数字、动作、物件、原话或边界> / 立场=<明确该怎么做、为什么、什么情况下反过来> / 段落钩子=<参考提示，只在真正需要转折处，不必逐段凑> / 结尾收口=<一句判断或边界>`。不写「很多人 / 大家 / 提升效率 / 性价比高 / 见仁见智」这类通用稿空话。
9. **标题与角度活人感**：标题和 `--angle` 先过前 2 秒四问（跟我有关吗 / 我在乎吗 / 和我想的不一样吗 / 我能马上看懂吗），过一遍活人感：去包装语、震惊体、书面长定语、对举句式（不是…而是… 等）和空泛大词；标题长度按目标平台规则压。`angle` 写成「反常识判断：… —— 因为…」一句。
10. **`note` 必含**：`method：<…>；具体读者问题：<…>；内容写法：场景=… / 细节=… / 立场=… / 段落钩子=… / 结尾收口=…；用到的卖点：<引用 SKU texts 或 brief 原句，纯内容题写无>；挂「<支柱/系列名>」系列，下期选题：<…>；常识=… / 反转=… / 依据=… / 边界=…；七维里最强 / 最弱；最可能怎么失败`。

## 输出格式（严格照此）

### 一、候选池

Markdown 表格，5–10 行，列固定：
`候选题 | method | 来源 | 谁 / 什么场景 / 卡在哪 | 证据 | 评分 | 最可能怎么失败 | 取数时刻 | 状态`

### 二、方向归并

列出 2–3 个方向（最多 3 个），每个方向写：方向名、含哪几条候选、为什么低相关、需求证据比对结论、被毙掉的候选与原因。

### 三、推荐候选 JSON

只把要推给用户的候选（交互 Top 3 / 自动运营 Top 1）写进一个 ```json 代码块，数组元素形状如下（字段名与层级必须完全一致）：

```json
[
  {
    "slug": "kebab-case-ascii-slug",
    "title": "标题",
    "platform": "douyin",
    "source": "hotspot | benchmark | reflection | manual",
    "skuId": null,
    "angle": "反常识判断：… —— 因为…",
    "ref": ["https://..."],
    "hotness": null,
    "contentType": "oral_explainer",
    "directionCheck": { "category": ["大类1"], "sub": ["细分1", "细分2"] },
    "candidatePool": {
      "候选题": "…",
      "method": "trend_check",
      "来源": "…",
      "谁/什么场景/卡在哪": "…",
      "证据": "…",
      "评分": "8.6",
      "最可能怎么失败": "…",
      "取数时刻": "2026-12-26T10:00:00+08:00",
      "状态": "待用"
    },
    "note": "method：…；具体读者问题：…；内容写法：场景=… / 细节=… / 立场=… / 段落钩子=… / 结尾收口=…；用到的卖点：…；挂「…」系列，下期选题：…；常识=… / 反转=… / 依据=… / 边界=…；七维里…最强 / …最弱；最可能怎么失败",
    "check": {
      "scores": {
        "profileFit": 1.8,
        "readerProblem": 1.8,
        "evidence": 1.7,
        "hook": 1.5,
        "series": 1,
        "smallEnough": 1,
        "risk": 0.5,
        "total": 9.3
      },
      "gates": {
        "demand": { "verdict": "pass", "evidence": "谁 + 什么场景 + 卡在哪；这个选题解决了观众什么问题；两条独立证据（含用户原话与链接/取数时刻）" },
        "difference": {
          "verdict": "pass",
          "evidence": "差异化结论",
          "counterintuitive": {
            "commonBelief": "…",
            "claim": "…",
            "evidence": "…",
            "boundary": "…"
          },
          "similarity": {
            "queries": ["…"],
            "platforms": ["douyin", "web"],
            "samples": [
              {
                "platform": "douyin",
                "url": "https://…（必须来自 brief）",
                "title": "…",
                "copy": "…",
                "commentFeedback": "…"
              }
            ],
            "verdict": "unique",
            "searchedAt": "2026-12-26T10:00:00+08:00"
          }
        },
        "feasibility": { "verdict": "pass", "evidence": "手里真能给什么，从哪来" },
        "compliance": { "verdict": "pass", "evidence": "…" },
        "series": { "verdict": "pass", "evidence": "挂哪条系列 / 下期接什么" }
      },
      "selfCritique": {
        "failure": "…",
        "whyOthers": "…",
        "downside": "…",
        "angleDurability": "…"
      }
    }
  }
]
```

落 `ops/topics/<slug>.check.json` 时，根对象还需要 `"version": 1`、`"stage": "topic"`、`"checkedAt"`（带时区当前时间）与 `"rounds"`；上面 JSON 里的 `scores` / `gates` / `selfCritique` 放到根层。

### 四、一句话判断

每推荐一条写一句核心判断（不是复述标题）+ 一句「它最可能怎么失败」。
