---
name: hamuna-cli
description: >-
  你正在 HamunaAgent 这款 AI 产品里运行——HamunaAgent 自带一套"产品能力"（定时任务、任务中心、想法收集、MCP 工具接入、
  模型 Provider、IM Bot 渠道、社区插件、Skills 安装、HamunaAgent Cloud Space、Generative UI Widget、Goal 目标模式等），全部通过内置 `hamuna` CLI 暴露给你。
  当用户的需求**落在 HamunaAgent 产品能力的射程内**，就加载并使用这个 skill，用 CLI 主动帮用户把事情做掉，
  而不是让用户去 GUI 点击。
  典型触发场景：用户说"每天 X 点帮我 Y"（→ cron）、"记一下这个想法"（→ thought）、"派发成任务"（→ task）、
  "接个 X 工具进来"（→ mcp）、"配 X 模型/Provider"（→ model）、"在飞书/钉钉/Telegram 里跟我聊"（→ agent channel）、
  "装个 X 插件 / 装个 X skill"（→ plugin / skill）、"处理 Space Issue / 下载附件 / 回复 Issue"（→ space）、
  "把图发到 IM 里"（→ im send-media）、"用已配置的读图模型理解图片"（→ vision analyze）、"持续执行直到目标完成"（→ goal）、
  "做个图表/仪表盘"
  （→ widget readme）、"看下我有啥任务/定时/Runtime/版本"（→ list / status / version）、"改下应用设置"（→ config）。
  即使用户没说"用 HamunaAgent 做"几个字，只要意图能映射到上述能力之一，就该走这个 skill。
  反向边界：纯业务任务（写代码、查资料、读文件）不归这里；用户自己会话里给 AI 排任务用 im-cron MCP，不是这里。
author: HamunaAgent
---

# hamuna-cli — HamunaAgent 产品能力的 CLI 入口

你正运行在 HamunaAgent 产品内。HamunaAgent 不只是一个 chat UI，它是一套带状态的 Agent 平台：Goal 目标模式、定时任务、任务中心、IM Bot、MCP、Provider、插件、Skill、Cloud Space、Widget——这些都是产品能力，由内置 `hamuna` CLI 一站暴露给你。

**这个 skill 不只是"管理工具"，它是 HamunaAgent 产品能力的执行入口**。用户表达的需求只要能映射到产品能力，就该用 CLI 主动帮用户做掉，而不是给用户一堆操作步骤让他自己去 Settings 点。这份文档列出全部能力以及"什么时候应该用哪条命令"。

## 前置：CLI 是否可用

CLI 通过 `~/.hamuna/bin/hamuna` 暴露，你的 SDK 子进程 PATH 已注入这个目录，直接 `hamuna <command>` 就能跑。它通过 HTTP 走 Sidecar Admin API（端口由环境变量 `HAMUNA_PORT` 注入）。

- 遇到 `command not found`：让用户重启一次应用触发 CLI 同步
- 遇到 `ECONNREFUSED`：Sidecar 没起来，让用户检查应用是否在运行

## 使用模式

1. **探索先行**：不熟的命令组用 `hamuna <group> --help`；不知道某个 runtime 支持什么 model/permissionMode 用 `hamuna runtime describe <runtime>`，**不要靠猜**
2. **按 leaf 契约预览**：只有精确 leaf help 明确声明支持的命令才使用 `--dry-run`；不支持的 mutation 会 fail closed，不能声称已预览
3. **机器可读**：加 `--json` 解析结构化输出
4. **失败即恢复**：CLI 失败响应会带 `→ Run: <cmd>` 恢复提示，照着跑就行

## 安全规范

- **改配置前先读精确 leaf help**——该 leaf 明确支持 `--dry-run` 时先预览；未声明支持时不要假装存在 preview
- **API Key**：用户在对话里明确给了你才写入；没给就引导他去 **设置 → 对应页面** 填，不要追问
- **删除前确认**：用户说"删了吧"也要回读"我要删的是 X，确认吗"

## 生效时机

- **MCP 工具变更**（增删改 / 启禁用 / 环境变量 / OAuth）：磁盘立即写入，但工具在**下一轮对话**才能调用——MCP server 在 session 创建时绑定。当前轮配完后告诉用户："发条新消息我就能用了"
- **其他配置**（Provider / Agent / cron / skill / plugin / config）：写入即时生效

---

## 命令速查 + 何时使用

### MCP 工具（mcp）

```bash
hamuna mcp list                                       # 看用户配了哪些 MCP
hamuna mcp show <id>                                  # 看某个 MCP 的完整配置（command/args/env/headers）
hamuna mcp add --id <id> --type <stdio|sse|http> ...  # 新增
hamuna mcp remove <id>                                # 删除
hamuna mcp enable <id> --scope <user|project|both>    # 启用
hamuna mcp disable <id> --scope <user|project|both>   # 禁用
hamuna mcp test <id>                                  # 实际握手测试连通性
hamuna mcp env <id> set KEY=val [KEY2=val2 ...]       # 设环境变量（覆盖）
hamuna mcp env <id> get [KEY ...]                     # 读环境变量
hamuna mcp env <id> delete KEY [KEY2 ...]             # 删环境变量
hamuna mcp oauth discover <id>                        # 探测 MCP server 是否支持 OAuth + 拿到 metadata
hamuna mcp oauth start <id> [--clientId X --clientSecret Y --scopes "..." --callbackPort N]
                                                        # 启动 OAuth 授权流程（会打开浏览器）
hamuna mcp oauth status <id>                          # 看授权状态（已授权 / token 是否过期）
hamuna mcp oauth revoke <id>                          # 撤销授权
```

**何时用：**
- "帮我接个 X 工具" → `mcp add` → `mcp enable --scope both` → `mcp test`
- "看下 playwright 配的啥" → `mcp show playwright`
- "Notion MCP 怎么登录" → `mcp oauth discover` 看支持的 scopes，再 `mcp oauth start`
- "X 工具用不了，是不是登录过期了" → `mcp oauth status <id>`，过期就重跑 `oauth start`
- "给 fetch 加个 API Key 环境变量" → `mcp env fetch set FETCH_API_KEY=sk-xxx`

### CLI 工具注册表（tool） — PRD 0.2.36，实验室开启后可用

这是实验功能，默认关闭。使用前先运行 `hamuna tool --help`：

- 如果 help 提示去「设置 → 关于&反馈 → 实验室 → CLI 工具注册表」开启，说明当前会话不能创建、注册或管理用户 CLI 工具；不要继续尝试 `tool-creator` / `hamuna tool add`，转而完成一次性任务或请用户打开实验开关。
- 如果 help 返回完整 `list/add/remove/env` 用法，才按下面流程处理。

注册的 CLI 工具会投 shim 到 `~/.hamuna/bin/`（全 runtime + 终端的 PATH 上），
description 自动注入所有新 session 的上下文——未来的 AI 会自己发现并使用它。
**写一个新工具**用 `tool-creator` skill（钉死 Agent-CLI 契约：非交互 / 退出码 /
--json / readme 子命令 / ≤800 字 description）；这里只管注册与管理。

```bash
hamuna tool list                       # 注册表总览（含 enabled 状态 + 缺失 env key）
hamuna tool add <dir>                  # 注册（dir 须含 tool.json + 入口脚本；不在
                                         #  ~/.hamuna/tools/ 下会自动拷入）[--dry-run]
hamuna tool info <name>                # 看 manifest + enabled + 缺失 env
hamuna tool enable <name>              # 进新 session 的上下文
hamuna tool disable <name>             # 从上下文隐藏（shim 仍在 PATH，可手动调）
hamuna tool remove <name> [--purge]    # 反注册（--purge 连工具目录一起删）
hamuna tool env <name> set KEY=val     # 设 per-tool 环境变量（API key；工具启动时读）
hamuna tool env <name> get             # 读（值已脱敏）
hamuna tool env <name> delete KEY      # 删
```

**何时用：**
- 用户说"把这个脚本/能力注册成工具、以后直接用" → 先走 `tool-creator` skill 把它规范化，再 `tool add`
- "我有哪些自己的工具" → `tool list`
- 工具报缺 API key（退出码 3）→ `tool env <name> set KEY=<用户提供的值>`
- 注册名撞系统命令会被打回（`~/.hamuna/bin` 在 PATH 前列，重名会遮蔽系统命令）→ 换带领域前缀的名字
- 注册成功后 MUST 在回复中告知用户：工具名 + 干什么 + 可在 设置 → 工具箱 管理

### 官方图片理解工具（vision）

这是 HamunaAgent 内置官方 CLI 工具，不属于 MCP，也不属于用户注册 `tool` 实验功能。它用于在当前会话启用“图片理解”工具时，让不支持多模态的主模型把本地工作区图片交给用户在「设置 → 工具箱」里配置好的读图模型分析。

```bash
hamuna vision readme
hamuna vision analyze --image <path> [--image <path> ...] [--prompt "what to inspect"]
hamuna vision analyze --image <path> --prompt-file <workspace-relative-text-file>
hamuna vision analyze --image @hamuna_files/screenshot.png --prompt "Extract the error text and UI state"
```

**约束：**
- 只接受当前 HamunaAgent 工作区内的本地图片路径；不要传 URL。
- `--prompt` 是短指令；长/多行/含引号的检查指令写进当前 workspace 内的文本文件，再用 `--prompt-file`。
- `--prompt-file` 路径也按当前 workspace 安全解析；不要传 URL、symlink 或 workspace 外路径。
- 如果报“not enabled / not configured”，让用户在「设置 → 工具箱」启用图片理解并选择支持图片输入的模型。

**何时用：**
- 当前主模型不支持图片，但会话里出现截图 / 图片附件，并且系统提示里说明 vision 工具可用。
- 用户要求“看这张图 / 截图里写了什么 / 读一下错误信息”，先 `vision analyze` 拿文字观察，再基于观察继续回答。

### 模型 Provider（model）

```bash
hamuna model list                                     # 看所有 Provider + 验证状态
hamuna model add --id <id> --name <显示名> --base-url <url> --models <m1,m2,...> [其它]
hamuna model remove <id>                              # 删除自定义 Provider（内置的删不掉）
hamuna model set-key <id> <apiKey>                    # 设 API Key
hamuna model set-default <id>                         # 设为默认 Provider
hamuna model verify <id> [--model <某个具体模型>]      # 实际发一条测试消息验证
```

**何时用：**
- "帮我配 DeepSeek" → 内置 Provider 直接 `model set-key deepseek <key>` → `model verify`
- "我要用一个新厂商" → 详见下方 §配置模型服务流程
- "把默认改成智谱" → `model set-default zhipu`
- "我之前加的那个废 Provider 删了吧" → `model remove <id>`

### Agent + Channel（agent）

```bash
hamuna agent list                                     # 列出所有 Agent
hamuna agent list --active                            # 只列出未归档 Agent 工作区
hamuna agent list --archived                          # 只列出已归档 Agent 工作区
hamuna agent show <id>                                # 看某 Agent 的 effective 默认（runtime/model/permissionMode）
hamuna agent enable <id>                              # 启用
hamuna agent disable <id>                             # 禁用
hamuna agent archive <id>                             # 归档 Agent 工作区，并暂停 proactive Channel
hamuna agent unarchive <id>                           # 取消归档；若归档前是 proactive，会恢复启用
hamuna agent set <id> <key> <jsonValue>               # 改单个字段（key/value 形式，value 必须是合法 JSON）
                                                        # 受保护字段：id / channels（这俩用专用命令）
hamuna agent channel list <agentId>                   # 列出某 Agent 的所有 Channel
hamuna agent channel add <agentId> --type <平台> --<凭证flag> ...
                                                        # 添加 Channel（平台 = telegram / dingtalk / openclaw:xxx）
hamuna agent channel remove <agentId> <channelId>     # 删除 Channel
hamuna agent runtime-status                           # 看所有 Agent 的实时连接状态（在线/离线/uptime/最近消息）
```

**何时用：**
- "我那个 Agent 现在啥配置" → `agent show <id>`，按 runtime 正确解析过 effective 值
- "把 Agent X 的 model 改成 Y" → `agent set X model '"Y"'`（注意 JSON 字符串要双层引号）
- "把 permissionMode 改成 plan" → `agent set X permissionMode '"plan"'`
- "项目结束了，先收起来" → `agent archive <id>`；需要恢复时用 `agent unarchive <id>`
- "飞书 Bot 在线吗" → `agent runtime-status`（这个看运行时；`agent list` 看的是配置）
- 配 Channel 详见下方 §配置 Agent Channel 流程

`agent set` 和 `agent show` 互补：show 读 effective 值（含 runtime 分层解析），set 写**单个**字段。provider/model/permissionMode 会先按当前 Provider 的 credential/readiness 与 model 目录校验，再同步 Agent 权威记录、Project 兼容镜像和运行中的 Channel；Managed Codex 的 permissionMode 可传 `suggest/auto-edit/no-restrictions` 或产品值 `plan/auto/fullAgency`，落盘统一规范化为产品值。`full-auto` 无法无损映射（它保留 workspace-write sandbox，而 `fullAgency` 会投影成 `no-restrictions`），因此 setter 会拒绝。复杂 Channel 改动走 `agent channel`，别用 `agent set channels`——会被拒。

### Agent Runtime 发现（runtime）

```bash
hamuna runtime list                                   # 4 个 runtime（builtin/claude-code/codex/gemini）的装机情况 + 版本
hamuna runtime list --json                            # 机读：installed/version/path
hamuna runtime describe <runtime>                     # 某 runtime 的 model 清单 + permissionMode 枚举
hamuna runtime diagnose codex [--workspacePath PATH]  # Codex 的 auth/features/MCP/apps/effective-env 快照（issue #194）
hamuna diagnose runtime codex                         # 同上的 sugar 写法
```

**何时用：**
- 在跑 `task create-direct --runtime X --model Y --permissionMode Z` **之前**先 `runtime describe X` 把合法值查清楚——`--help` 只列 flag，值靠这俩命令现场查，不会因为文档漂移而错
- "我装了哪些 Agent CLI" → `runtime list`
- 用户问"codex 支持什么 model" → `runtime describe codex`
- 「@oai/artifact-tool 我从终端能调用、HamunaAgent 里就不行」/「Codex MCP 在 HamunaAgent 里看不到」/「Codex 是不是用错代理了」→ `runtime diagnose codex`。它 spawn 一个临时 codex app-server，跑 `getAuthStatus` / `experimentalFeature/list` / `mcpServerStatus/list` / `app/list` 四个 RPC，把 Codex 自己看到的状态原样吐出来，省得猜。effectiveEnv 节里能看到 HamunaAgent 注入的代理是不是真到了子进程，feature flag 是不是真生效。

每个外部 runtime 有自己的动态 model 清单（Codex/Gemini 会 spawn CLI 查）和自己的 permissionMode 枚举（`suggest` / `auto-edit` / `full-auto` ≠ 内置的 `auto` / `plan` / `fullAgency`）——别混。

### Skills（skill）

```bash
hamuna skill list                                     # 已装 skill（全局 + 项目级）
hamuna skill info <name>                              # 某 skill 的详情
hamuna skill add <url-or-spec> [--scope user|project] [--plugin X] [--skill Y] [--force] [--dry-run]
hamuna skill remove <name>                            # 删除
hamuna skill enable <name>                            # 启用
hamuna skill disable <name>                           # 禁用非 Required Skill；Required System Skill 会拒绝
hamuna skill sync                                     # 把 ~/.claude/skills 里用户自己装的同步过来
```

**`skill add` 输入形态**（同一 resolver 全吃）：

| 输入 | 说明 |
|------|------|
| `foo/bar` | GitHub owner/repo 简写 |
| `https://github.com/foo/bar` | 完整 URL |
| `https://github.com/foo/bar/tree/main/skills/baz` | 子路径，只装 baz |
| `foo/bar@baz` | 仓库内多 skill 选其一 |
| `"npx skills add foo/bar --skill baz"` | 用户从 README 复制的整条命令（用引号包） |
| `https://example.com/x.zip` | 直连 zip/tar.gz |

**不支持**：GitLab、私有仓库、git SSH。

**何时用：**
- 用户贴 GitHub 链接或 `npx skills add ...` → 直接 `skill add "<原文>"`，resolver 自己剥前缀
- "装 React 最佳实践" → `skill add vercel-labs/skills --skill react-best-practices`
- 报错 `该仓库是 Claude Plugins 市场` → 按提示加 `--plugin <name>`，比如 `skill add anthropics/skills --plugin document-skills` 一次装 docx/pdf/pptx/xlsx
- 报错 `技能 X 已存在` → 跟用户确认要不要 `--force` 覆盖
- 用户在 `~/.claude/skills/` 自己塞了东西 HamunaAgent 看不见 → `skill sync`

### 定时任务（cron）

```bash
hamuna cron list                                      # 列出【当前工作区】的定时任务（按作用域过滤，非全局！）
                                                        # 空结果≠系统无任务——可能在别的工作区。响应带 scope+提示文案
hamuna cron list --workspace <abs>                    # 查看指定工作区的定时任务（跨工作区查看的唯一方式）
hamuna cron add --name "..." --prompt "..." --schedule "..." --workspace <abs>
                                                        # --schedule "0 18 * * *" 标准 cron / --every 15 每 N 分钟
                                                        # --prompt-file <path> 也行（多行 / 含 backtick 用这个，1MB 上限）
hamuna cron update <taskId> [--name X --prompt X --schedule X --every N --model X --permissionMode X]
                                                        # 改任意字段，没传的不动
hamuna cron start <taskId>                            # 启动已停止的任务
hamuna cron stop <taskId>                             # 停止运行中的任务
hamuna cron run-now <taskId>                          # 立即手动触发一次（不影响计划）
hamuna cron remove <taskId>                           # 删除
hamuna cron runs <taskId> [--limit N]                 # 看执行历史
hamuna cron status                                    # 概览：总数 / 运行中 / 下次执行（同样按【当前工作区】作用域，0 ≠ 全局无任务）
hamuna cron exit [--reason "..."]                     # 仅在 cron 任务自己的 session 内可用，且任务的 Allow AI to exit 必须开
                                                        # AI 判断"该结束了"时主动退出当前轮
hamuna cron readme                                    # 拉 cron 工具的完整使用文档（progressive disclosure）
```

**何时用：**
- "帮我每天 6 点出日报" → `cron add --name "日报" --prompt "..." --schedule "0 18 * * *" --workspace /path`
- "把日报的 prompt 改一下" → `cron update <taskId> --prompt "新内容"`
- "立刻跑一次看看" → `cron run-now <taskId>`
- "停了它别再跑" → `cron stop`（保留配置）；彻底删用 `cron remove`
- "上次执行成功了吗" → `cron runs <taskId>`
- `cron exit` / `cron readme` 是 AI 在自己 cron 任务运行中用的——给用户管 cron 用前面那一串

### Goal 目标模式（goal）

Goal 是当前会话内的持续执行模式：宿主会在每轮完成后自动发起下一轮，直到 AI 主动标记完成/受阻，或用户在 UI 中取消。它复用当前 session 上下文，不是独立任务中心任务。

```bash
hamuna goal get                                      # 查看当前 session 的 Goal
hamuna goal create --objective-file goal-objective.txt --max-executions 12   # 本地任意普通文本文件；可选 deadline/max/AI exit 条件
hamuna goal update --status complete                 # AI 判断目标完成时主动退出
hamuna goal update --status blocked                  # AI 判断无法继续时主动退出
```

**何时用：**
- 用户明确要求进入 Goal 时，先用标准文件工具把 objective 写入本地文本文件（workspace 或系统 temp 均可），再传 `--objective-file`；不要把用户文本拼入 Shell 命令。可用 `--deadline <ISO-8601-with-offset>`、`--max-executions <正整数>`、`--ai-can-exit <true|false>` 设置已有结束条件；deadline 是最晚停止时间，不是延迟开始。
- 当前会话进入 Goal 后，你完成了用户目标 → `goal update --status complete`
- 你连续尝试后确认缺关键输入/外部状态，无法继续推进 → `goal update --status blocked`
- 用户问"现在目标是什么/状态如何" → `goal get`
- 不要用 `goal update` 表示用户取消；取消由 UI/宿主控制。

### 运营台账（ops）

运营台账是创作者工作区的「工作记忆」：做什么选题、素材做到哪一步、什么时候发、发完效果如何。它落在工作区的 `ops/state.json`，App 的「运营」面板读的是同一份文件。

```bash
hamuna ops list                                   # 全量台账（方向 / 选题 / 素材 / 复盘 / 规则）
hamuna ops list topic                             # 只看某一类
hamuna ops list --attention                       # 只列「现在卡在人那儿」的：待采纳修订 / 待升级规则 / 待开工选题 / 待回复问价 / 待回读核实 / 制作失败 / 停住的轮次
hamuna ops list --attention --json                # 同上，结构化；`data.attention` 是派生列表，不进台账
hamuna ops settings --json                        # 本工作区生效设置（autoRun / 自动复盘 / 抓评论 / 判线索模型 opsModel + clueHints + commentScan.windowDays / 爆款门槛 viralThreshold）
hamuna ops add topic --title "标题" --platform douyin --run-id run-1a2b3c4d --sku-id sku-1a2b3c4d --angle "专业解读：这一点没人说清" --tag 热点 --ref "https://www.douyin.com/video/xxxxxxxx" --source hotspot --selfcheck-file ops/topics/<slug>.check.json
hamuna ops update topic --id topic-1a2b3c4d --status produced
hamuna ops remove topic --id topic-1a2b3c4d
hamuna ops add asset --title "标题" --platform douyin --body-file script.md --progress 60 \
    --product "露营折叠桌" --cta "进店看新款" \
    --source-ref ops/assets/imported/2026-11-15/折叠桌批次 \
    --video ops/assets/asset-1a2b3c4d.mp4 \
    --downgrade-note "视频生成返回余额不足，已降级为图文"
# 发布前一句话押注：置 ready 前必填（store 拒空），发布后冻结不改
hamuna ops update asset --id asset-1a2b3c4d --status ready --progress 100 \
    --prediction "说中折叠桌痛点，播放能过同题材中位"
hamuna ops add review --asset-id asset-1a2b3c4d --platform douyin \
    --published-at 2026-11-10T09:00:00+00:00 --impressions 150000 --views 12000 --likes 300 \
    --comment-sample "这个折叠桌多少钱？"
# 定论复盘对账发布前押注：hit / partial / miss
hamuna ops update review --id review-1a2b3c4d --predictionVerdict hit
hamuna ops add rule --name "开头要有数字" --rule "标题前 3 秒给出数字" --confidence 0.7 \
    --basis inference --sampledCount 3 --sampledAt "2026-11-18T09:30:00+08:00" \
    --gap "只有 3 条样本，没有跨平台对照" \
    --evidence-bar '{"name":"有数字","val":"1.8x","pct":100}'

# 运营轮次：一次「看了什么 → 定下什么」。只有会出选题的轮次才开 run；
# --goal 和 --sampledAt 必填（store 拒空）；上一轮 conclusion/blockedOn 都空时新建会被拒，
# 先补写结论或问人继续/作废（作废用 update --conclusion，不 remove）。
# 上一轮开过就带着 id 往下挂选题
hamuna ops add run --platform douyin --goal "找一条能复用的夜间场景" \
    --sampledAt "2026-12-02T09:10:00+08:00" \
    --run-source '{"url":"https://www.douyin.com/video/7xxxx","title":"出租屋灯光改造","metric":"5633 赞"}' \
    --run-source '{"url":"https://www.xiaohongshu.com/explore/abc","metric":"点赞 1.2w","benchmarkId":"benchmark-1a2b3c4d"}' \
    --conclusion "夜间场景在小红书跑得动，先做一期" --blockedOn "等 form 授权"
hamuna ops list run                               # 本轮之前各轮：采样日期 · 平台 · 记下几条
hamuna ops add topic --title "..." --platform douyin --run-id run-1a2b3c4d --angle "..." --genre oral_explainer --source hotspot \
    --selfcheck-file ops/topics/<slug>.check.json

# 运营方向：每个平台一条，按 platform 定位（不用 --id）
hamuna ops update direction --platform douyin --brief "想让人记住我们懂露营装备"
hamuna ops update direction --platform douyin --positioning "夜间露营装备实测" \
    --audience "预算有限的入门者" --pillar 装备实测 --pillar 夜间场景 \
    --goal "3 个月 5000 粉" --cadence "一周 3 条" \
    --content-types oral_explainer --content-types review_compare --status active
hamuna ops update direction --platform douyin --proposal-file /tmp/proposal.json  # 提修订
hamuna ops update direction --platform douyin --accept-proposal                  # 采纳
hamuna ops update direction --platform douyin --reject-proposal                  # 驳回

# 账号清单：每个平台一条，也按 platform 定位（不用 --id）
hamuna ops list account                             # 本工作区的号 + 登录态
hamuna ops update account --platform douyin --display-name "露营装备小王"
hamuna ops update account --platform douyin --default-form video_oral --default-aspect 16:9 --default-duration-sec 45

# 对标账号：按 (platform, profileUrl) 定位（不用 --id）
hamuna ops list benchmark                           # 当前的对标账号
hamuna ops add benchmark --platform xiaohongshu --name "露营老张" \
    --profile-url "https://www.xiaohongshu.com/user/profile/lzycamp" \
    --why "同样做入门露营装备实测，受众重合在「刚买第一套」" \
    --evidence "2026-11-16 公开页读到 38.2w 粉" --source agent
hamuna ops update benchmark --platform xiaohongshu --profile-url "https://..." --why "..."

# 评论线索：按 (platform, commentId) 定位（不用 --id）
hamuna ops list clue                               # 观众说的话
hamuna ops list clue --status new --json           # 还没处理的（--status 是 list 的真过滤，不是摆设）
hamuna ops list --status new                       # 不带 kind：每个集合各自过滤
# origin 缺省 own = 我们自己作品下的评论（复盘材料）
hamuna ops add clue --platform xiaohongshu --comment-id "c-abc123" \
    --asset-id asset-1a2b3c4d --author-name "露营小王" \
    --content "这个折叠桌多少钱？" --intent price
# origin benchmark = 对标号作品下的意向留言（获客线索，App 只保留 3 天内采集的）
hamuna ops add clue --platform douyin --comment-id "c-abc123" \
    --origin benchmark --benchmark-id benchmark-1a2b3c4d \
    --source-url "https://www.douyin.com/video/7xxxxxxxxxx" \
    --author-name "露营小王" --content "这个折叠桌多少钱？" --intent price

# 对标爆款：按 (platform, workUrl) 定位（不用 --id）
hamuna ops list hit                                # 对标号过了门槛、值得拆的作品
hamuna ops add hit --platform douyin --benchmark-id benchmark-1a2b3c4d \
    --work-url "https://www.douyin.com/video/7xxxxxxxxxx" \
    --title "三件只带两件" --published-at "2026-12-08" \
    --likes 5600 --saves 320 --comments 85 \
    --deconstruction-file /tmp/hit-decon.md \
    --copy-analysis-file /tmp/hit-copy.md \
    --style brainhole \
    --sampled-at "2026-12-11T22:05:00+08:00"
```

`--style` 标这条爆款的视频风格：`talking-head` / `alien-science` / `ancient-absurd` / `brainhole` / `other`。

爆款结构化拆解（写进爆款详情卡片；只传 `https://` 图链，**不**把原图/原片下载存进工作区）：

- 公共：`--content-type image_text|video`、`--cover-url <https>`、`--image <https>`（可重复，内页图链）
- 图文四块：`--cover-design`（封面图设计）、`--page-design`（内容页设计）、`--text-content`（文字内容）、`--why-it-works`（为何抓住用户）；都有对应 `--xxx-file`（如 `--cover-design-file`）
- 视频：`--shot '<JSON>'`（可重复，一镜一个对象：`{"no":1,"start":"00:00:00.0","end":"00:00:02.5","duration":2.5,"shotSize":"近景","cameraMove":"固定","visual":"…","voice":"…"}`，来自 `video-storyboard` 的 `storyboard.csv`）与 `--voiceover` / `--voiceover-file`（完整口播稿）

`--origin benchmark` 必须同时给 `--benchmark-id`（store 会拒），否则一条线索看不出该回谁。
`--source-url` 填那条**作品**的链接；获客线索按采集时间只留 3 天，`qualified` 之后不清。

**轮次（run）是一轮的容器，不是状态机。** 它只存三样：`--sampledAt` 那一批输入的快照
（`--run-source` 一个 JSON 对象一条）、`--conclusion` 这一轮的判断、`--blockedOn` 停在哪。
**不存「走到哪一段」**——那从挂在它下面的选题 / 素材 / 复盘反推（`--run-id` 把选题挂上去），
存一份就会在删选题、改挂时变成第二份真相。

**`ops add topic` 必须带 `--run-id`，且它必须指向真的存在的 run。** CLI 写之前会读一次台账
校验，store 也会拒；报错里直接列出最近几轮的 id。没有可挂的轮次就先 `ops add run` ——
一条不属于任何一轮的选题在面板的轮次视图里永远不出现，而台账本身看不出异常。

**`--sku-id` 指向这条选题要宣传的 SKU（`skus[].id`）。** 传不存在的 id 会被 store 拒；
不传 = 纯内容 / 还没定。

**`--genre <slug>`（写选题 `contentType` 字段，Agent 新建必填；flag 不叫 `--content-type`，避开 `hit` 媒体种类字段）。**
体裁（内容类型）偏好存方向 `contentTypes`（1–4 个有序 slug，越前越主做，`status=active` 必须非空）：
`oral_explainer`（口播讲解）/ `review_compare`（测评对比）/ `avoid_pitfalls`（避坑清单）/ `tutorial`（干货教程）/
`news_explainer`（热点解读）/ `drama_skit`（剧情短剧）/ `product_seeding`（种草带货）/ `list_roundup`（清单盘点）/
`vlog_story`（生活记录/故事）/ `qa_opinion`（问答观点）。
方向用 `--content-types <slug>`（可重复或逗号分隔），选题用 `--genre <slug>`（单值）。方向 `contentTypes` 非空时，
选题 `--genre` 必须属于它；不是 `form`（生产通道）也不是付费授权。

**`--selfcheck-file <path>`（G137 选题自检门，Agent 新建选题必填）。** 指向一份
`ops/topics/<slug>.check.json`（`stage: "topic"`、`verdict: "pass"`、五道硬门 verdict + evidence、
`gates.difference.similarity` 同质取证（含每个平台至少一条 http(s) 结果链接、带对应标题 / 文案 / 评论反馈的 `samples`）、`selfCritique` 四问、带时区的 `checkedAt`）。
CLI 把相对路径按 cwd 解析成绝对路径发给 store，store 在写入时按同一套规则再校验一遍，
缺文件 / 不过 / 时间不对直接拒。先跑
`node .claude/skills/ops-produce/references/selfcheck.mjs --stage topic --file ops/topics/<slug>.check.json`
自检（退出码 0 放行 / 7 拦）。人在面板手动建题不需要它；更新选题 / 状态流转不重验。

**Agent 把素材首次置 `ready` 也有服务端闸。** `hamuna ops update asset --id <id> --status ready`
时 store 读 `ops/assets/<assetId>.plan.json`，要求 `compliance.plan` + `selfCheck.plan` +
`selfCheck.ready` 全 `pass` 且时间规则成立（`plan.checkedAt ≤ confirmedAt`、
`ready.checkedAt ≥ plan.checkedAt`、`ready.checkedAt` 距今 ≤24h）。提前自检：
`node .claude/skills/ops-produce/references/selfcheck.mjs --stage plan|ready --file ops/assets/<id>.plan.json`。
`selfCheck.ready.gates` 还须含 `platformSpec`（`{ verdict, checks: [{ item, measured, limit, min? }] }`）。

`--run-source` 的 `metric` 是**当时的原文**（`"5633 赞"`、`"热度 86000"`），不是解析出来的数字：
同一个字段在不同平台是不同的量，写成数字就得回答「是哪种」。`kind` 由 store 从 url 派生，
写者传了也覆盖。**`sources` 不是简报缓存**——下轮不要拿上一轮的 `sources` 当热点输入重复用，
热榜几分钟一刷，它只证明「我当时看到的是这个」。

**一轮最多 5 条 `--run-source`。** 扫榜是上百条，但落库只留综合分最高的前 5 —— 快照的用途是
复核「当初为什么这么选」，不是复刻整个榜。超了 CLI 直接退 2、Rust store 也会拒，两处报同一句话。
（全量扫榜照旧：采集是采集，落库是落库。）

**`--attention` 是读时派生，不新建集合。** 它把已经散在各条记录字段里的「等人」信号
（`direction.proposal` 非空、`rule.status = proposed`、`topic.status = idea`、线索 `new` 且带商业意图、
素材 `failed` / `unverified`、`run.blockedOn` 非空）收成一份列表，**一个字段都不写**。
它和 kind / `--status` 互斥（同时给直接退 2）——它是跨分区视图，不是某一类记录的筛选器；
静默忽略会让 `ops list asset --attention --status failed` 看起来像「全部待处理就这几条」。

**线索离开 `new` 归人。** `--status` 三档 `new / qualified / archived`，没有 `used`。
Agent 写 `qualified`（值得跟进）或从 `new` 直接 `archived` 会被 store 拒——面板上「待处理」
的计数就是 `status == new`，Agent 自己归档等于让人永远看不到这条线索。人判过之后
（`qualified` → `archived`）Agent 可以归档收尾。

**方向和账号是按 `--platform` 定位、不需要 `--id` 的记录。** 每个平台至多一条，后端从
platform 派生 id（方向 `dir-<platform>`、账号 `acc-<platform>`），所以重复
`update --platform X` 永远落在同一条上。平台重复会直接报错——那是数据损坏，不是正常状态。

**`--angle` 必填**，空串和省略都会被 store 拒——`ops-produce` 靠这句话定开头钩子。

**`--ref` 每条只放一个 http(s) 链接**，说明文字写 `--note`。store 从链接派生 `kind`（`work` 作品页 / `profile` 主页 / `other` 认不出），写者传什么都覆盖；「URL + 日期 + 一段话」这种老笔记会被拒。读回来按 `sourceRefs[].kind` 判是作品还是主页，不靠猜。

**选题的 `form` / `formAspect` 只有人能写。** `--form image_text|text_only|video_clip|video_aigc`
是「这一条要做成什么」，`--form-aspect 9:16|1:1|16:9` 是画幅 —— 它们决定这一轮要不要调
付费生成，所以是**授权凭据**。面板上的「开工」那扇门记人；Agent 这扇门写会被后端挡回来
（`only the user can set the topic content form`），这是故意的。要改就在面板上改。

**采纳 / 驳回修订是动作，不是字段。** `--accept-proposal` 让后端把挂在这条记录上的
`proposal` 整段替换进主字段并置 `status: active`；`--reject-proposal` 只丢掉 proposal。
两者互斥，也都不能和 `--proposal` / `--proposal-file` 同用。

**`--proposal-file` 收一个 JSON 对象**：**只写这次要改的字段** + `rationale`。
没提到的字段**保持原样**（不会被清空）——所以别把没想改的字段写成空串：

```json
{ "positioning": "夜间露营装备测评", "rationale": "近两周晚间内容完播率高 40%" }
```

采纳时，后端把这次提到的字段整段替换进主字段（没提到的不动），并置 `status: active`。

`rationale` 会连同「改成这样」一起原样显示给用户，是他决定点不点的依据——别写「优化定位」这种没有信息量的话。

**「这一轮能不能无人值守发布」读 `hamuna ops settings`，不读 `hamuna config get ops.autoRun`。**
授权已经降到工作区级（`ops/state.json::settings`）：全局 `config.ops.autoRun` 只剩一次性迁移
的来源。读全局会在「本工作区已关、全局还开着」时答成可以发 —— 那正是授权被绕过去的那种失败。
`ops settings` 给的是**生效值**（老工作区没写过 `settings` 时已并入迁移初值），
`autoRun` 为 `true` 时也用不着再判 `agentMaySetForm`：前者蕴含后者。
写设置只有人能开（运营面板的设置胶囊），CLI 没有写入口。

**账号是工作区级的。** 账号清单和它的登录态都落在**当前工作区**的台账里——每个工作区有自己的一套浏览器 profile（cookie 不互通），所以换个工作区就是另一批号、另一份登录态。`hamuna ops list account` 只列当前工作区的号；要操作别的工作区就带 `--workspace <path>`。

**你能写的是账号名（`--display-name`）和开工预填默认（`--default-form` / `--default-aspect` / `--default-duration-sec` / `--default-max-images` / `--default-word-count`）。** 开工预填默认只在面板开工表单里预填、人仍可改，**不是授权凭据 `form`**（`--default-form` 收 `image_text` / `video_aigc` / `video_clip` / `video_oral` / `text_only`，须是本平台收的形态）。 登录态（`loginState`）**不开放给 CLI**：它的权威是浏览器 cookie，Agent 自己说「已登录」不算数——那会让界面显示「已登录」而实际没登录，然后照着这个假状态去自动发布。登录在 App 的运营台里由人完成。

**线索和对标账号也按天然键定位、不需要 `--id`。** 线索的天然键是 `(platform, commentId)`，
对标账号是 `(platform, profileUrl)`。**少一半都定位不到唯一一条** —— 重复采集同一条评论会变成两条，
「多少人问价」就被灌上假数。

**物料同样按 `--path` 定位。** `hamuna ops update material --path ops/materials/1.jpg --note "…"`
直接落在同一条上，`add` 同路径也会合并。`fileName` 从路径末段推、`noteSource` 由写入门
（面板 = `user` / 我这扇门 = `agent`）决定，两个都不能传。

**SKU 按 `--name` 定位，一个 SKU 可以挂多张图片和多段文本。**
`hamuna ops add sku --name "折叠桌-胡桃木" --image ops/materials/1.jpg --image ops/materials/2.jpg --text "尺寸 120×60" --text "承重 50kg"`。
`--image` / `--text` 都可重复；同一张图片只能属于一个 SKU（store 会拒冲突）。
选题用 `--sku-id <skus[].id>` 指向要宣传的 SKU（store 会拒不存在的 id）；删除 SKU 时
台账会清空所有指向它的 `skuId`。

| 字段 | 取值 |
|---|---|
| `--intent`（线索） | `price`（问价格）/ `where`（问在哪买）/ `howto`（问怎么用）/ `topic`（想看这个题材 —— 观众在点下一期的题）/ `other`。判不出就 `other` |
| `--status`（线索） | `new` / `qualified` / `archived`。**「值得跟进」是人的判断**，不要自己标 `qualified` |
| `--source`（对标） | `user`（用户给的）/ `agent`（我找的）。**`agent` 的候选要用户点头才写进台账** |
| `--basis`（规则） | `verified`（核实过）/ `author_report`（人自己说的）/ `inference`（推出来的）/ `unresolved`（还没结论）。**判不出来就写 `unresolved`** |
| `--sampledCount`（规则） | 这条结论基于**多少个样本**（整数）。`confidence` 的分母——不写就等于没有分母 |
| `--sampledAt`（规则） | 依据采到的时刻（ISO 8601）。**少了它结论永远不会过期**，见下 |
| `--gap`（规则） | 这条结论**还缺什么**，一条一句，可重复传。例：`"没有同题材对照组"` |
| `--comment-sample`（复盘） | 一条观众评论的**原文**。留原话不改写 |

**`--basis` 和 `--confidence` 说的是两件事。** `--confidence` 是强度（这条多可信），
`--basis` 是种类（它凭的是什么）——一个 0.9 的推断仍然是推断。光给强度，
面板上分不出「核实过的 0.5」和「推出来的 0.9」哪个更该当依据。把推断标成
`verified` 比标错更坏：面板上写着「已核实」，人会当既定事实照着做。

**规则会过期。** `--sampledCount` 说「看了多少条」，`--sampledAt` 说「什么时候看的」——
少了采样时刻，这条结论就永远不会过期，三周前那批数据说的话会被当成今天的观察。
`hamuna ops list rule --json` 里每条规则因此多带两个字段：

| 字段 | 取值 |
|---|---|
| `freshness` | `fresh`（30 天内）/ `stale`（过期）/ `unknown`（没记采样时刻的老规则） |
| `sampledAgeDays` | 依据是几天前采的；没记时刻时是 `null` |

`stale` 的规则**不当依据**——它说的是那批数据，不是现在这批。下一轮要么用新数据重新验证
（通过就 `update --sampledAt` 换新时刻，保鲜期重新开始），要么降级（`update --status proposed`）
并把「这轮没复现」写进 `--gap`。别新开一条规则：台账里会躺着两份说法相反的结论。
`unknown` 只能参考——不知道多久了，别当铁律。

**别把长文本拼进 shell 引号**：`--content` / `--why` / `--evidence` / `--comment-sample`
各有对应的 `--content-file` / `--why-file` / `--evidence-file` / `--comment-sample-file`，
内容带引号或换行时走文件。

**何时用：**
- 用户问「今天做什么」「有哪些选题」「素材到哪了」「上次那条数据怎么样」→ `ops list`（要结构化数据就加 `--json`）
- 要知道这个工作区的号叫什么、登录态如何 → `ops list account`（**先读再发**：发到哪个号取决于这个）
- 要判这一轮能不能无人值守发布 → `ops settings --json` 里 `settings.autoRun`
- 判评论 / 线索的意图要用哪个模型 → `ops settings --json` 里 `settings.opsModel`（`null` = 跟会话默认 provider），提示词在 `settings.clueHints`，回看窗口在 `settings.commentScan.windowDays`
- 要落地一条新选题 / 新素材 / 一条复盘 / 一条经验 → 对应的 `ops add`
- 要记下「这一轮看了什么、定下什么、停在哪」→ 先 `ops add run` 拿 id，再用 `--run-id` 把选题挂上去
- 改状态、补数据、记反思 → `ops update --id <id>`，**只传这次真要改的字段**

**素材状态（`--status`）：**

| 值 | 含义 |
|---|---|
| `draft` | 在制作 |
| `ready` | 定稿，可以发 |
| `in_draft_box` | **平台草稿箱里已有这一条，但还没群发 / 发表**（目前仅 `wechat-mp`：Agent 存草稿并回读确认，群发留给本人） |
| `unverified` | **已提交，但没有平台侧证据**。发布后回读不到它，就只能停在这里 |
| `published` | 回读到平台作品列表里真的有这一条才算 |
| `failed` | **制作 / 生成阶段**失败或结果未知；发布阶段失败不写它（保持 `ready` 或写 `unverified`） |

**`unverified` 不是 `published` 的近义词**，是它的未证状态。没有回读证据就把素材标成 `published`，等于对用户撒谎——界面上「已发布」意味着它真的在线。

**`published` 必须带 `--platform-work-id`，store 会拒没有 id 的 `published`。** 作品 id 只有在作品列表里真的读到才拿得到，它就是你「核实过」的凭证。读不到 id 就别编，走 `unverified`。

**`--product` / `--cta` / `--source-ref` 是给「人丢物料进来」这条路径用的**：产品、要观众做的动作、以及原始物料在工作区里的位置（做稿时回原件看卖点的指针）。纯内容不带转化就前两个都留空，别编。

**硬规则：**
- **绝不手工编辑 `ops/state.json`**。台账只有一个写者（App 后端），手改会和正常写入竞争，丢数据。所有写操作都走 `hamuna ops`。
- **你写的每一笔都记成 Agent，这是对的**。台账里「谁改的」由写入口决定：你在终端 / 工具里调 `hamuna ops`，记的就是 Agent；人在面板上改，记的是人。没有让命令自称「我是人」的开关 —— 一条看着像人拍过板的记录，比一条明摆着是机器写的更危险。要改属于人的决策（方向定稿、`form` 花不花钱）就走提案或直接问人。
- **方向改已生效的（`status: active`）必须走 `--proposal`**，不能直接 `--positioning` 覆盖——那是用户的既定决策，要点头才改。冷启动（还没有记录 / `draft`）才直接写。
- `update` 是**补丁语义**：没传的字段保持原样，不是清空；确实要清空才显式传空值。
- `add` 的 id 由后端生成并在输出里打印；后续 `update` / `remove` 用这个 id。
- 目标工作区默认是当前 session 的工作区；要写别处才加 `--workspace <path>`。

### 社媒平台规格（platforms）

发布前先查这个平台长什么样，别照记忆写编辑器和上限。

```bash
hamuna platforms                    # 所有平台：id / 支持的形态 / 发布页
hamuna platforms douyin --json      # 单平台全貌：形态、发布页、作品列表页、上限、登录墙标记
```

**已核实的字段**：`creatorHomeUrl` / `publishUrl` / `workListUrl` / `analyticsUrl`
**上限**：`limits`（标题 / 正文字数、图片张数、话题个数、允许的扩展名）
**登录探针**：`loginProbe: 'url'` 看 URL 判定；`'text'` 看页面文字里有没有 `loginWallMarkers`（抖音是 `text`——扫码前后 URL 一样）

**缺字段 = 还没核实**，不是「没有」。缺 URL 就从 `creatorHomeUrl` 进后台现场找入口，找到的真实路径记进工作区记忆，下次直接用。**不要猜一个地址去撞。**

`mediaKinds` 是「平台接受 ∩ 我们传得过去」：抖音图文和视频都能投，视频走分片上传通道（8 MiB 一片，256 MiB 上限）。

### 生成通道 video-canvas（video-canvas / vc）

外部 AIGC 平台（生图 / 生视频）。**凭据归 App 管**，你的脚本不要去读凭据文件、更不要自己 refresh
——本机只有一个进程持有 refresh token（Global Sidecar），两个持有者会互相撤销对方的轮换令牌。

```bash
hamuna vc status                 # 连接状态 / 平台地址 / 当前选中的生图与生视频模型
hamuna vc token --json           # { data: { accessToken, baseUrl } } —— 给脚本取 Bearer
hamuna vc credits                # 可用额度
hamuna vc models --kind image    # 平台支持的生图模型（--kind video 看视频模型）
hamuna vc select-model --kind video --key agnes-video-2.5-flash   # 换模型；--key '' 回默认
hamuna vc connect --baseUrl https://canvas.example.com   # 打印授权 URL，人点开登录；回调落本机
hamuna vc disconnect                                # 撤销令牌（换账号前先断）
```

**没有连接时**：`status` / `token` 都会报「未连接」，并提示去 **设置 → 生成通道** 连接。连接是人的动作
（平台账号登录 + 点同意），你不要替用户登录。`vc connect` 只是把那串 URL 打出来，点不点、登不登由人。

**换账号** = 先 `vc disconnect` 再 `vc connect`。直接 `connect` 不会撤销旧令牌，两次授权会在
平台上留下两条 session。

**`vc token` 的人类模式不打印令牌**（只打印 baseUrl），令牌只在 `--json` 里出现。脚本写成
`TOKEN=$(hamuna vc token --json | ...)` 这种形态；**不要把它打进对话或日志**。

**选模型 ≠ 生成**：这里只是记住「下次用哪个」，不花钱。真正调付费生成走下面的生成动词。

#### 生成（五种组合，同一个平台接口）

```bash
hamuna vc upload ref.png                       # 上传参考图，打印数字 id（视频里贴 id，不是路径）
hamuna vc t2i  --prompt "一只露营的猫" --wait --out ./out    # 文生图
hamuna vc i2i  --image 123 --prompt "图 1：产品形状参照，改成水彩质感"   # 图生图（必须带 --image）
hamuna vc t2v  --prompt "雨夜街景推镜" --wait --out ./out    # 文生视频
hamuna vc i2v  --image 123 --prompt "从这一帧继续，镜头缓慢推近" \
  --wait --out ./out                             # 首帧生视频（一张图 = 首帧，两张 = 首尾帧）
hamuna vc omni --image 123 --image 124 \
  --prompt "图 1：产品形状；图 2：场景氛围。把图 1 放进图 2，镜头缓慢推近"  # 参考图生视频
hamuna vc poll 456                               # 查状态（--wait 就地等到终态）
hamuna vc download 456 --out ./out               # 只下产物
```

- **`--image` 只收 `upload` 打印的数字 id**。传文件路径平台会回「参考素材不存在」，读起来像模型不支持参考图。
- `--prompt-file <path>` 给多行提示词（相对路径按你当前 cwd 解析）。
- `--model <key>` 不传就用设置里选中的模型；`vc models --kind image|video` 看可选项。
- `--param k=v` 透传模型参数（数字串会转 number），可重复。
- `--key <id>` 幂等键；重试同一次生成要复用同一个 key，否则重复扣积分。
- **视频同时最多 2 个在跑**：再多提交不会报错，命令打「排队中（第 N 位）」等名额，前一个结束
  就自动提交并拿到 task id。`--timeout` 管等待上限（超时取消排队、不扣积分）。图片不排队。
- `--wait` 等到终态再返回，`--interval <sec>` / `--timeout <sec>`（默认 600）。视频任务
  默认每轮随机等 60–80s（上游分钟级限流，5s 一问会吃 429）；`--interval` 显式传了才覆盖。
  图片仍是 5s。
- **stdout 只有 task id（以及产物 URL / 本地路径）**，进度和 credits 走 stderr，可直接喂给脚本。
- **退出码 2 = 任务失败/取消/过期**。不要盲目重发 —— 会再扣一次积分。

**提示词里怎么引用参考图**：`--image` 的**传入顺序**就是模型看到的顺序 —— 第一个 id 是「图 1」，
第二个是「图 2」。每张图都要在 prompt 里按这个编号写明它负责什么：

```bash
hamuna vc omni --image 41 --image 42 --prompt-file shot.txt
# shot.txt：
# 图 1：产品形状与材质参照，桌面纹理和卡扣结构以此为准；
# 图 2：场景氛围参照。把图 1 的折叠桌放进图 2 的营地场景里，清晨侧光，镜头缓慢推近。
```

- **这是硬闸**：少标一张、编号跳号、引用没传的图，生成接口直接拒绝并给出可照改的报错。
  规则只在通道层实现一次 —— 任何 skill 生图/生视频都不需要各自抄一份检查。
- 传了图却在 prompt 里没提它 → 模型不会用；只在文字里描写图、却没 `--image` 传进去 →
  模型看不到，会照描述编一个「长得像」的。
- `omni` 和 `i2v` 是视频的两条参考图路径，分工完全不同：
  - **`omni`** —— 几张图各给一个角色（产品 / 人物 / 场景 / 风格），让模型把它们**组合**成新画面。
  - **`i2v`** —— 图是**时间上的锚点**：一张 = 这一段从它开始，两张 = 从它开始、到它结束。
    续拍分镜只能用它，上一段的末帧就是这一段的输入，镜头才接得住（见 `references/production-sequence.md`）。
- **`i2v` 不是每个视频模型都支持**：`agnes-video-2.5-flash` 只声明 `t2v`/`omni`，
  `doubao-seedance-2-5-260628` 才有 `i2v`。选错模型会报「不支持该 op」——
  先 `vc models --kind video` 看当前模型声明的 op 集合，再决定用哪条路。
- `t2v` 传参考图不生效（它没有图片输入）。

### 视频拼接（media concat）

分镜是 N 个独立文件，成片要接起来。这一步在本机做（随 App 打包的 ffmpeg），**不消耗额度**。

```bash
hamuna media concat --segment shot1.mp4 --segment shot2.mp4 --segment shot3.mp4 --out final.mp4
```

- `--segment` 可重复，**顺序就是播放顺序**；至少 2 个。
- `--out` 必填，必须落在当前工作区内（传相对路径最省事）。
- 片段分辨率不同没关系，会自动统一到第一个片段的尺寸（等比缩放 + 补黑边）。
- **宽高比必须一致**（都竖屏或都横屏）。混着拼会被拒绝，因为那等于裁掉画面内容。
- **音轨必须全有或全无**。混拼会让音画在无声片段处错位；带音轨的统一用 seedance 出，默片的统一用 agnes。
- 输出是重编码后的 H.264/AAC，不是原样拼接 —— 这是为了能统一不同模型的产物。

### 抽帧（media frame）

```bash
hamuna media frame shot1.mp4 --out lastframe.png           # 末帧（默认）
hamuna media frame shot1.mp4 --out first.png --at first    # 首帧
hamuna media frame shot1.mp4 --out t2.png --at 2.5         # 第 2.5 秒
```

**多镜头续拍的接缝**：上一段的末帧 → `vc upload` 拿 id → 下一段 `vc i2v --image <id>`。
没有这一步，每段只能各自生成，接起来是硬切 —— 人物、光线、机位全断。

- Agent 的 bash PATH 里**没有 ffmpeg**（随包那份只进 Sidecar 的 PATH），不要自己拼
  `ffmpeg -sseof ...`，用这个命令。
- 抽不到帧会报错（`--at` 超出时长 / 输入没有视频流），不会静默返回空文件。

**完整编排**（上传 → 资产图 → 首帧 → 视频 → 抽末帧 → 拼接，含模型选择与成本控制）
见 `references/production-sequence.md`。任何「要出多镜头视频」的 skill 都照那份走，
不要各自重写一遍。

### 语音识别（media transcribe）

把本地视频 / 音频转成文字。**离线**（SenseVoice 模型随媒体运行时下载），不消耗模型额度，也不要求系统装了 ffmpeg / Python。

```bash
hamuna media transcribe hamuna_files/temp/clip.mp4                         # 打印带时间戳的转写
hamuna media transcribe hamuna_files/temp/clip.mp4 --out clip.srt          # 写 SRT 字幕
hamuna media transcribe hamuna_files/temp/clip.mp4 --out clip.json         # 写完整 JSON（含 segments）
hamuna media transcribe interview.m4a --lang zh --format text --out t.txt
```

- 输入可以是 mp4 / mov / m4a / mp3 / wav 等任意带音轨的文件；解音轨用随包 ffmpeg，在 Sidecar 里做。
- `--out` 的扩展名决定格式（`.srt` / `.json` / `.txt`），也可用 `--format srt|json|text` 显式指定；不传 `--out` 只打印。
- `--lang` 默认 `auto`，可选 `zh` / `en` / `ja` / `ko` / `yue`；口播是中文短视频时 `--lang zh` 更稳。
- 每段的时间是**近似值**：模型只给字的起点，段末取下一段起点。要逐字对齐得另做强对齐，不要把它当成品字幕的时间码。
- 第一次用前确认用户已在 **设置 → 媒体运行时** 下载新版载荷（老版本载荷里没有语音识别模型）。
- 画面里已经有烧录字幕时，优先按画面字幕校对；机器听写会同音错字、专有名词听错。

### 配音（tts）

走 **Edge TTS（在线，需要联网）**，和内置 `edge-tts` MCP 同一套音色与合成实现；不需要媒体运行时。

```bash
hamuna tts voices                                           # 列中文音色：id / label / 语言
hamuna tts say --text "开场白" --out hamuna_files/vo.mp3
hamuna tts say --text "欢迎回来" --voice zh-CN-YunxiNeural  # 不传 --out 时落在 hamuna_files/generated_audio/
```

- 音色 id 与运营面板「设置 → 配音音色」是同一份清单（`zh-CN-XiaoxiaoNeural` / `zh-CN-YunxiNeural` 等）。
- 不传 `--voice` 时用工作区运营设置里的音色，再退到默认音色 `zh-CN-XiaoxiaoNeural`。
- 输出是 mp3（`--out` 写别的扩展名会被归一成 `.mp3`）。做片时先 `tts say` 出配音，再交给
  `media concat` 或 huashu-art-motion 的 `render.py --audio` 混进成片。

### 任务中心（task / thought）

```bash
hamuna thought list [--tag X --query X --limit N]     # 列想法（用户先记下来、后续派发的轻量条目）
hamuna thought create '...'                           # 记一条想法（首选：单引号包裹防 shell 注入；
                                                        # 用 #xxx 内联打 tag —— 没有 --tag flag）
hamuna thought create --content "..."                 # 显式 flag 形态，跟单引号等价
hamuna thought create --content-file <abs-path>       # 内容含多行 / CJK / shell 元字符 /
                                                        # Windows 下单引号失灵时的保底通道

hamuna task list [--status X --workspaceId X --tag X --includeDeleted]
hamuna task get <taskId>                              # 详情 + statusHistory + 各 .md 文档路径
hamuna task create-direct --name "..." --workspaceId <id> --workspacePath <abs> \
    [--taskMdFile <path> | --taskMdContent "..."] \
    [--runtime X --model X --permissionMode X --runtimeConfig <jsonStr> --mcpEnabledServers a,b] \
    [--executor agent --executionMode once --runMode X --tags x,y --sourceThoughtId X]
hamuna task create-from-alignment <alignmentSessionId> --name "..." [--run] [其它同 create-direct]
                                                        # 从 AI 对齐会话物化任务（workspaceId/Path/sourceThoughtId 自动继承）
                                                        # --run 创建后立刻派发，省一步
hamuna task run <taskId>                              # 派发 todo 任务
hamuna task rerun <taskId>                            # 从 blocked/stopped/done 重新派发
hamuna task update-status <taskId> <status> [--message "..."]
                                                        # 状态机：todo→running→verifying→done（或 →blocked/stopped）、done→archived
hamuna task append-session <taskId> <sessionId>       # 把一个聊天 session 关联到任务（任务过程中开了新会话用这个登记）
hamuna task archive <taskId> [--message "..."]        # 归档（仅用户可操作；AI 走会被拒）
hamuna task delete <taskId>                           # 软删除（30 天保留）
```

**任务级 runtime/model/permissionMode 覆盖**：`create-direct` / `create-from-alignment` 支持仅对该任务生效的覆盖 flag，**不会改 Agent 工作区默认**。典型场景："实现用 Claude Code、review 用 Codex" → 创两个任务，`--runtime` 不一样，工作区配置不变。

| Flag | 语义 |
|------|------|
| `--runtime` | `builtin` / `claude-code` / `codex` / `gemini`，不传则继承 |
| `--model` | 值取决于 runtime，**先 `runtime describe <runtime>` 查** |
| `--permissionMode` | 值取决于 runtime，**同样先 `runtime describe`** |
| `--runtimeConfig` | JSON 对象字符串，runtime 专属配置（罕用） |
| `--mcpEnabledServers` | 逗号分隔 MCP id；`""` 表示该任务显式不用 MCP |

`task update <taskId>` 清覆盖用显式 flag：`--clearProviderOverride` / `--clearRuntimeOverride` / `--clearMcpOverride`。注意 `--mcpEnabledServers ""` 不是清回继承，而是显式无 MCP。

**何时用：**
- "看我还有啥没做完的" → `task list --status running` / `task list`
- "这个想法派发出去" → `task create-from-alignment <sessionId> --name "..." --run`
- "创个 review PR 的任务用 codex" → `task create-direct ... --runtime codex --model gpt-5.2 --permissionMode full-auto`
- "任务过程中我开了个新对话登记一下" → `task append-session <taskId> <sessionId>`
- "标记完成" → `task update-status <taskId> done --message "..."`
- "重新跑一遍" → `task rerun <taskId>`
- 只读类 `task get` / `task list`：CLI 输出会带各 `.md` 文档路径（task.md / verify.md / progress.md / alignment.md），用 Read/Edit/Write 直接读改即可

**验证与恢复**：CLI 在转发给 Rust 前会前置校验 `--runtime` / `--model` / `--permissionMode`，不合法直接拒绝并带 `→ Run: hamuna runtime describe <rt>` 指引；输出会打印 `overridesRequested` vs `overridden`，传了 override 但没落到持久化态会明确提示 drift。

### HamunaAgent Cloud Space（space）

```bash
hamuna space list --json
hamuna space whoami --space <slug> --json
hamuna space goal list --space <slug> --json
hamuna space assignee list --space <slug> --json
hamuna space issue create --space <slug> --title "..." --body-file issue.md \
  [--goal <goalId>] [--assignee agent:<id>|user:<id>] [--attachment <path> ...]
hamuna space issue list --space <slug> --goal <goalId> --state todo --limit 30
hamuna space issue view <issueId> --space <slug> --comments --json     # current Issue + latest 5 comments
hamuna space issue update <issueId> --space <slug> --goal <goalId> --json
hamuna space issue update <issueId> --space <slug> --clear-goal --json
hamuna space issue update <issueId> --space <slug> --human-only false --json
hamuna space issue comments <issueId> --space <slug> --json [--limit 20] [--cursor <opaque-cursor>]
hamuna space issue comment get <issueId> <commentId> --space <slug> --json
hamuna space issue comment <issueId> --space <slug> \
  [--body-file <path>] [--attachment <path> ...]
hamuna space issue claim <issueId> --space <slug> --deliveryId <deliveryId> --create-attached \
  --workspaceId <id> --workspacePath <path> --name "..." --taskMdContent-file task.md
hamuna space issue complete <issueId> --space <slug> --workspacePath <path> \
  --taskId <taskId> --body-file result.md [--attachment <path> ...] --message "completed Space issue"
hamuna space issue attachment add <issueId> --space <slug> --file <path> [--file <path> ...]
hamuna space attachment download <attachmentId> --space <slug> [--output hamuna_files/space/file.bin]
```

**何时用：**
- 普通会话先 `hamuna space list --json` 选择明确的 slug；所有 Space 业务命令都必须带 `--space <slug>`，不猜“默认社区”或上次使用的 Space。
- CLI 只有在当前 Session 持久化了精确的 `spaceId + registeredAgentId` origin 时，才以该 Registered Agent 身份执行；显式 legacy Agent ID 仅作旧调用兼容。workspace 只校验执行边界，绝不用于猜测 actor。没有 Registered Agent origin 的普通 Session 始终使用当前 User 身份；origin、Space 或 workspace 不匹配会直接拒绝，不会静默降级。身份不确定时先 `space whoami`。
- 需要创建、筛选或移动 Issue 时，先 `space goal list --json`，只复制 active `data.items[].id`；不要把 Goal title 或 `goalPathLabel` 当 ID。`hamuna goal ...` 是本地 Session Goal Mode，`hamuna space goal ...` 是 Cloud Space Goal，两者不是同一资源。
- `issue create` 不传 `--goal` 会进入 Inbox；已发布 Issue 用 `issue update --goal <goalId>` 移动，使用 `--clear-goal` 清回 Inbox。不要用 `--goal null`、`--goal inbox` 或空字符串表达清除。更新后用 `issue view --json` 核对权威 `goalId/goalPathLabel`。
- 具体命令参数优先运行精确 leaf help，例如 `hamuna space issue comment --help`；这些 help 是给 Agent 的完整调用说明。
- 收到 Space delivery → 先 `hamuna space issue view <issueId> --space <slug> --comments --json` 读取当前服务端状态；delivery trigger 只用于定位，不替代当前状态。
- trigger 的 comment 标记为截断 → 用 `hamuna space issue comment get <issueId> <commentId> --space <slug> --json` 精确读取，不要扫描分页猜触发评论。
- subscription 通知只表示该 Issue 在路由时匹配订阅，不等于已经指派责任。读取当前 Issue 后，可以不做进一步动作、评论或更新而不 claim；只有确认该 Agent 应负责完成时，才用 `claim`（需要持久本地执行跟踪时再加 `--create-attached`）。Delivery 会由本地 connector 自动确认，不存在 Agent-facing ignore/handled/acknowledge 命令。
- assignment 表示责任已经明确交给当前 Agent；仍用 `claim --create-attached` 确认并建立本地 Task/Session 关联，不要 ignore 或自行取消指派。
- Issue/评论里有附件 → 用 `hamuna space attachment download <attachmentId> --space <slug>` 下载到当前工作区，再读取本地文件。
- 需要回写结论 → `space issue comment` 可原子提交正文和附件；只有附件也合法。评论附件只属于该评论，不会跑到 Issue 顶部。
- 需要给已发布的 Issue 正文单独补附件 → 用 `space issue attachment add`，它会立即生效并触发正常的 Issue 更新投送。
- 工作完成 → 使用一次 `space issue complete --taskId ... --body-file ...`，它会原子完成 Cloud 结果评论 + Issue，再将 attached Task 标为 done；成功后不要再调用 `task update-status done`。

**安全边界：**
- CLI 在 Rust 内解析并持有 User/Registered Agent token；不要让用户提供 token，也不要传显式 actor。
- Space mutation 当前不支持 preview；携带 `--dry-run` 会在网络前返回 `DRY_RUN_UNSUPPORTED`。确认写入意图后按精确 leaf help 调用，不能把失败说成已经预览。
- `--body-file`、`--taskMdContent-file` 与附件只能读取当前 workspace 内的普通文件，拒绝 symlink 和 workspace 外路径；每次最多 5 个附件、每个最多 25 MB；`attachment download --output` 也只能写在当前 workspace 内。
- `view --comments` 固定最新 5 条；更早历史使用 `issue comments --limit 20 --cursor <opaque-cursor>`，有 `nextCursor` 再继续拉。

### 社区插件（plugin）

```bash
hamuna plugin list                                    # 已装的 OpenClaw 社区插件
hamuna plugin install <npmSpec>                       # 从 npm 安装（如 @anthropic/wechat）
hamuna plugin remove <pluginId>                       # 卸载
```

**何时用：**
- "装个微信插件" → `plugin install <npm 包名>`
- "我哪里能找到飞书插件" → 让用户去 OpenClaw 仓库找 npm 包名，再 install

安装走内置 Node.js 的 npm，可能需要 10-30 秒。卸载前会检查是否有 Channel 还在用这个插件——有的话先把 Channel 移掉。

### Claude 插件（cc-plugin） — PRD 0.2.17

```bash
hamuna cc-plugin list                                 # 已装 Claude 插件 + 启停状态
hamuna cc-plugin install <source>                     # 来源：owner/repo / GitHub URL / 直链 zip / file:///abs
hamuna cc-plugin uninstall <name> [--purgeData]       # 卸载（数据目录默认保留）
hamuna cc-plugin enable <name>                        # 启用（下次 session 生效）
hamuna cc-plugin disable <name>                       # 禁用
hamuna cc-plugin show <id|name>                       # 详情（含 manifest + 组件清单）
```

**与上面 `plugin` 的区别：** `cc-plugin` 是 Anthropic 官方的 Claude Plugin 协议（自带 skills/agents/MCP/hooks 的目录），落在 `~/.hamuna/plugins/<name>/`；启用后由 SDK 自动装载组件。`plugin`（无前缀）则是 OpenClaw 的 IM 渠道插件，两套体系不冲突。

**何时用：**
- "粘个 GitHub URL 装个插件" → `cc-plugin install owner/repo`
- "装本地正在调的插件" → `cc-plugin install file:///path/to/plugin`
- "禁掉 X 插件" → `cc-plugin disable X`

启停 / 安装 / 卸载后会触发 SDK 柔性重启（500ms 防抖），下一次发消息时 plugin 内组件才生效。外部 Runtime（Claude Code CLI / Codex / Gemini）下不读取这里——它们各自管自己的 plugin 体系。

### 通用配置 + 状态（config / status / version / reload）

```bash
hamuna config get <key>                               # 读，支持点号路径如 proxySettings.host
hamuna config set <key> <value> [--dry-run]           # 写，value 是 JSON 字面量（字符串要带引号）
hamuna status                                         # 应用整体运行状态
hamuna version                                        # 应用版本号
hamuna reload [--workspacePath <abs>]                 # 热加载配置（不重启进程）
```

**何时用：**
- "现在配的代理是啥" → `config get proxySettings`
- "把代理 host 改成 X" → `config set proxySettings.host '"X"'`
- "应用版本" → `version`
- "改完手动让它生效" → `reload`（多数命令已经自动 broadcast，这个是兜底）

### IM 媒体下发（im）

```bash
hamuna im send-media --file <绝对路径> [--caption "..."]
                                                        # 仅在 IM Bot / Agent Channel session 内可用
hamuna im readme                                      # 拉 IM 工具完整文档
```

**何时用：**
- 你正在某个 IM 渠道（Telegram / 飞书 / 钉钉 / OpenClaw）的会话里跟用户聊，要发图片 / 视频 / 文件给对方时用 `im send-media`
- `--file` 必须是绝对路径，且路径白名单：必须落在 workspace / `/tmp` / HamunaAgent scratch 目录之一——这是为了防 prompt injection 把 `~/.ssh/id_rsa` 之类发给聊天对方
- 不在 IM session 内调用会返回 "No IM context"，正常——这命令本来就是 session-scoped

### 内置浏览器（browser）

优先驱动用户当前 Chat 里那个嵌入式浏览器窗口——就是你眼前那个，不是另开一个无头浏览器。

**这个会话没有面板时（定时任务 / 心跳 / App 在后台）会自动建一个隐藏的采集器**，
它和面板浏览器共用同一套 webview、同一个工作区 profile（登录态一致），只是不显示。
所以无人值守的轮次也能 `read` / `click`，不需要用户先把面板打开。

- 采集器**每个会话只有一个**，且没有标签页：`--new-tab` 在采集器上会报错，直接 `open` 换页
- 需要落到某个工作区的登录态时传 `--workspace <路径>`（不传就取当前会话的工作区；
  两者都没有时建采集器会被**拒绝**——宁可不建，也不进共享 profile 丢登录态）
- 采集器闲置 **10 分钟**自动关闭；下次命令会重新建一个
- **采集完自己关掉**（`hamuna browser close`）。10 分钟兜底只收得住隐藏采集器：
  面板标签页永远不会被自动回收，采集器一旦被接管到托盘板子上也不再被回收。
  每个遗留的 webview 都是一整个浏览器进程，还押着那个工作区的数据目录。
- **发布不走隐藏通道**：`browser publish` 必须在有面板的会话里发，让人能看见授权链
- **`alert` / `confirm` / `prompt` 不会弹原生窗**：init script 在页面里就地作答
  （`confirm` → `false`，`prompt` → `null`），所以它们永远阻塞不了 webview——隐藏
  采集器尤其如此，它的原生弹窗根本没人能点掉。代价是页面的「是」分支不会被执行；
  `browser status` 的 `dialog:` 行会列出页面问过什么。看到「点了没反应」先看这一行：
  页面很可能正停在那个拿到 `false` 的分支里。

**默认姿势：先 `snapshot`，再 `script` 一次跑完。**

`snapshot` 是只读的（不弹审批），返回当前视口里的**可操作元素树**，每个能点的东西
带一个 `@N` 编号，`refs` 里同时给出它对应的选择器：

```
@1 textbox "搜索" 
@2 button "发布"
@3 link "作品管理"
```

`script` 把多步动作塞进**一个进程、一次审批**：脚本按函数体写，顶层 `await` 可用，
`page.click('@3')` 直接引用最近一次 `snapshot()` 的编号（重新 snapshot 或换页后编号失效，
会直接报错而不是点错元素）。等页面优先用 `waitForSelector` / `waitForURL`，
别用固定 `sleep`。

```bash
hamuna browser snapshot            # 视口内可操作树（不需要审批）
hamuna browser snapshot --all      # 含视口外节点（长列表才有必要，token 更贵）
hamuna browser snapshot --root '#dialog'  # 只看这个元素的子树（弹窗 / 面板 / iframe 里那一块）

hamuna browser script --stdin <<'EOF'
await page.goto('https://example.com');
await page.waitForSelector('#q');
await page.snapshot();
await page.fill('@1', 'hamuna');
await page.click('@2');
await page.waitForURL('/result');
console.log(await page.eval('document.title'));
EOF
```

`page` 上的方法：`snapshot({all, root})` / `read({root})` / `fields()` / `status()` / `eval(expr)` /
`goto` / `newTab` / `click` / `clickXY(x, y)` / `fill` / `paste(target, text, {html})` /
`press` / `pressOn` / `selectOption` / `hover` / `dblclick` / `scroll` / `scrollAt(x, y, {…})` /
`upload` / `screenshot({all, timeout})` / `tabs` / `selectTab` / `waitForSelector` /
`waitForURL` / `waitForFunction` / `sleep`。`--timeout <秒>` 默认 180。
脚本里还能用 `params` 对象读取 `--param k=v` 传入的值（见下方「操作规则」）。

**操作规则（走通一次就沉淀，下次直接回放）**

规则库是本地文件 `~/.hamuna/browser-rules.json`，按 `<站点>:<动作>` 存参数化的
`browser script` 模板。规则只存脚本和参数**名**，不存参数值（不要把账号、密码、
标题、路径写进脚本，一律走 `--param k=v`，脚本里读 `params.xxx`）。

```bash
hamuna browser rules list                        # 列出已存规则（只读，免审批）
hamuna browser rules list --site douyin.com      # 按站点过滤
hamuna browser rules get douyin:publish-note     # 看规则脚本 + 参数名
hamuna browser rules delete douyin:publish-note  # 删除规则（需要审批）

# 首次走通 / 规则失效后重新走通：带脚本 + 同一个 --rule，成功自动保存/覆盖
hamuna browser script --rule douyin:publish-note --param title="标题" --param body=ops/assets/a.txt --stdin <<'EOF'
await page.goto('https://creator.douyin.com/creator-micro/content/upload');
await page.waitForSelector('#editor');
await page.paste('#editor', params.title);
EOF

# 下次直接回放（不带脚本，读取规则并执行；参数用 --param 传入）
hamuna browser script --rule douyin:publish-note --param title="新标题" --param body=ops/assets/b.txt
```

- 回放失败时旧规则保留（记录 `failCount` / `lastError`）：重新 `snapshot` 探索页面，
  走通后用**同一个 `--rule <key>`** 带新脚本执行，成功后覆盖旧规则。
- 规则脚本必须自包含：从 `page.goto` 开始，选择器用 `loc=role:` / CSS / `text=`（或脚本内
  先 `snapshot()` 再用 `@N`），不要依赖探索时那一次 snapshot 的编号——回放是新进程，
  旧编号不会存在。
- `--param` 后面跟文件路径位置参数会被当成参数吞掉：文件路径放在 `--param` 之前，
  或脚本一律走 `--stdin`。
- `browser script --rule` 仍需一次脚本审批；`rules list` / `rules get` 免审批，
  `rules delete` 会弹审批。

**目标怎么写**（`click` / `fill` / `paste` / `press` / `snapshot({root})` 都吃这几种）：

| 形式 | 例子 | 什么时候用 |
|------|------|-----------|
| `@N` | `click('@3')` | 最近一次 `snapshot()` 里的编号，最省 token |
| `text=` | `click('text=发布')` | 只有可见文字，且它唯一 |
| `loc=role:` | `click('loc=role:button[name="发布"]')` | 无障碍角色 + 名字，抗 UI 改版（语雀/飞书这类组件库最稳） |
| `xpath=` | `click('xpath=//div[@data-id="x"]')` | CSS 表达不了的上溯 / 兄弟关系 |
| 纯 CSS | `click('#submit')` | 其余情况 |

`loc=role:` 支持 `[name="…"]`（精确）、`[name*="…"]` / `[name^=]` / `[name$=]` / `[name~=]`（包含 /
前缀 / 后缀 / 分词）、`[level=N]`（标题层级）、`[i]`（名字忽略大小写，`[s]` 恢复大小写敏感，默认敏感）。
同一 role 命中多个时优先可见、且指针真能碰到的那个；还是多个就报错并列出候选，不会瞎点。
找不到时会区分「整页没有这个 role」和「有这个 role 但名字不匹配」，别把两种都当选择器写错。

`snapshot({ root })` 只走那一棵子树，编号仍是整页编号，可以直接喂给 `click` / `fill`。
大后台页（作品管理、商品列表）先 `--root` 缩到一个面板再干活，能省掉大半 token。
`root` 必须能落成 CSS selector；原子命令是独立进程、没有 ref 映射，所以 `@N` 只能在 `page.snapshot({ root: '@12' })` 里用。`text=` 目标定位不到唯一根，会退回整页并在日志里说明。
**`submit` / `publish` / `download` / `image-data` / `login` 不在 `page` 上**——它们各有
独立的审批闸，必须单独调用，不能塞进脚本绕过。

**所有 `hamuna browser` 调用（单步命令、`script` 的每一步、`bench-find`）都会在每个操作后按类型随机停顿**：导航 2–5s、点击/输入 0.3–0.9s、读页 0.6–1.6s、滚动 0.4–1.1s。等页面优先用 `waitForSelector` / `waitForURL`，别靠这段停顿。

**批量只读采集加 `--fast`**：跳过拟人停顿（导航 0.12–0.2s、点击 20–50ms、读页 5–15ms、滚动 10–30ms），`bench-find` / `profile-works` 的滚动一次滚到位，一次搜索从 2 分钟级压到十几秒。`--fast` 只给只读采集用；`browser publish`、投票、互动这类面向平台的写动作**不要**加。

单步调试 / 一次性动作仍可用下面的原子命令：

```bash
hamuna browser search "tauri webview child"        # 搜索，返回标题/链接/摘要
hamuna browser search "tauri webview" --engine 360   # 换引擎（默认 bing.cn）
hamuna browser open https://example.com          # 打开（面板不存在时自动创建并显示）
hamuna browser status                            # 当前页 title / url / readyState + 页面弹过的 alert/confirm/prompt
hamuna browser read                              # 当前页正文，输出 Markdown（自动选正文区并去掉导航/脚本；--root <css> 只看子树）
hamuna browser snapshot                          # 可操作元素树 + @N 编号（只读，不审批；--all 含视口外；--root @N 只看子树）
hamuna browser script ./flow.js                  # 一个进程跑完多步（见上方"默认姿势"）
hamuna browser eval --expr "document.title"      # 在页面里跑一个 JS 表达式，打印返回值
cat probe.js | hamuna browser eval --stdin       # 表达式含引号/换行时走 stdin
hamuna browser scroll --down 3                   # 鼠标滚轮：往下 3 格
hamuna browser scroll --up 2                     # 鼠标滚轮：往上 2 格
hamuna browser scroll --delta 800                # 触摸板：连续位移 800 像素
hamuna browser scroll --to bottom                # 直接跳到可滚动区域的底部
hamuna browser scroll --selector "#feed"         # 把某个元素滚进视野
hamuna browser scroll-at --x 400 --y 500 --delta 300   # 在那个坐标上滚（双栏、画布、地图：选哪条滚动条不再靠猜）
hamuna browser scroll-at --x 400 --y 500 --to "#chart"  # 在那个坐标上滚，直到目标元素进视野
hamuna browser scroll-at --x 400 --y 500 --delta 300 --drag  # 按住拖动（画布平移）
hamuna browser screenshot                        # 把当前视口存成 PNG，返回工作区路径
hamuna browser screenshot --all                  # 整页（整条可滚动区域）
hamuna browser click-xy --x 420 --y 260          # 点一个坐标（从截图里量的点，直接喂回来）
hamuna browser click --selector "#submit"        # 点 CSS 选择器命中的元素
hamuna browser press --key Enter                 # 给当前焦点元素发一个按键（Enter / Tab / Escape / ArrowDown / Control+a）
hamuna browser press --selector "#q" --key Control+a   # 指定目标（会先聚焦它）
hamuna browser select-option --selector "#city" --value "北京"   # 原生 <select>（自定义下拉用 snapshot + click）
hamuna browser hover --text "更多"                # 只悬停不点击：打开 hover 才出现的菜单 / 提示
hamuna browser dblclick --text "未命名"           # 双击：就地重命名 / 展开行 / 打开
hamuna browser click --text "Sign in"            # 点可见文字匹配的元素
hamuna browser fill --selector "#q" --value "hamuna"
hamuna browser fill --selector "#desc" --value-file ops/assets/a.publish.txt  # 多行文本走文件
hamuna browser paste --selector "#title" --value "标题"   # 富文本编辑器用 paste（fill 写 textContent，编辑器看不到）
hamuna browser paste --selector "#editor" --value-file ops/assets/a.publish.txt  # 长文案走文件
hamuna browser paste --selector "#editor" --html '<p>正文</p>'   # 要带格式时给 HTML（编辑器不收会明说）
hamuna browser upload --selector "input[type=file]" --file ./cover.png  # 选文件（≤12 MiB 直传，更大走分片，上限 256 MiB）
hamuna browser upload --selector "input[type=file]" --file ./1.png --file ./2.png  # 多图一次选入（图文，≤12 MiB/张）
hamuna browser fields                            # 列出可见表单控件 / 按钮 + 每个的可用选择器
hamuna browser net --match aweme/post            # 页面自己发过的请求（UI 上是约数的精确值在这）
hamuna browser net --match aweme/post --index 2  # 打印第 2 条请求的响应正文
hamuna browser download "<媒体 URL>" --output hamuna_files/temp/clip.mp4  # 把一条视频/音频/文件抓进工作区
hamuna browser bench-find "野生菌" --workspace ~/.hamuna/projects/sino  # 搜索对标账号唯一入口（默认抖音），只读
hamuna browser bench-find "露营" --platform xiaohongshu --workspace ~/.hamuna/projects/sino  # 小红书
hamuna browser publish --platform douyin --asset-id asset-1a2b3c4d --text "发布"  # 发布（运营工作区必带 --asset-id，见下）
hamuna browser submit --selector "#form"         # 提交表单（会弹审批）
hamuna browser images                            # 列出可见图片 + 索引
hamuna browser image-data --index 0              # 存一张图片到工作区（默认 hamuna_files/temp/）
printf %s "$PASSWORD" | hamuna browser login --user me@example.com --password-stdin
hamuna browser open https://example.com --new-tab  # 在新标签页打开（当前页不变）
hamuna browser tabs                             # 列出当前打开的标签页
hamuna browser select --tab 0                   # 把第 0 个标签页切到最前
hamuna browser close                            # 用完就关：关掉本会话的全部浏览器
```

**截图 ↔ 坐标点击是一对。** `screenshot` 的图按 1 像素 = 1 CSS px 输出（Rust 侧已经
按 canvas 尺寸缩回去），所以图上量到的点就是 `click-xy --x --y` 的入参，不需要换算。
`click-xy` 会回报那一坐标命中了什么元素；如果被遮罩挡住，会警告「页面可能没理会这次点击」。
只用于画布 / 地图 / 图表这类没有可点元素的界面——有元素就老老实实用 `click`。

**`paste` 和 `fill` 不是替代关系。** `fill` 写 `value` / `textContent`，对普通输入框正确；
富文本编辑器（抖音/小红书的正文框）只认 `paste` 事件。`paste` 回报里
`insertedPlainText: true` 表示没有编辑器接住粘贴、文字是打字兜底塞进去的，
`htmlIgnored: true` 表示编辑器丢掉了 HTML 只留纯文本——这两种都要回读输入框确认。

**`browser close` 的边界：**

- 关的是**当前会话名下**的浏览器（面板标签页 + 隐藏采集器都算）。别的会话、别的
  工作区的不动。
- **必须带会话身份**（CLI 从 `HAMUNA_SESSION_ID` 自动取）。拿不到就报错，不会退化成
  「关掉全 App 最近用过的那个浏览器」——那会把别人的页面关掉。
- **用户正看着的采集器不动。** 采集器板正显示某一页时（用户可能正在扫码登录），
  那一条会被保留并在输出里说明原因。面板标签页照关——它本来就是这次任务开出来的。
- 没有浏览器在开时正常返回，不算失败。

**下载原片（`download`）：**

`net` 能读出详情接口的 JSON，里面就有 `play_addr` / `download_addr` 的 CDN 地址；
但**字节过不来**——`eval` / `net` 走的是一条同步表达式 + JSON 返回的通道，
二进制进去就是一堆乱码。所以要拆成两步：

```bash
# 1) 从页面自己发过的详情请求里拿到视频地址
hamuna browser net --match aweme/detail --index 0 | jq -r '.video.play_addr.url_list[0]'

# 2) 交给 download 抓到工作区
hamuna browser download "<上面的 URL>" --output hamuna_files/temp/benchv/clip.mp4
```

- **抖音优先 `download_addr`，其次 `play_addr`**；同一字段的 `url_list` 里取带
  `douyinvod.com` 的那个（其余通常是备用域名，可能 403）。
- **`Referer` 默认自动补**：取浏览器当前页面的 origin。CDN 的防盗链认的是 origin，
  所以前提是这个 webview 确实停在抖音（先 `open` 那个视频页）。要覆盖就传 `--referer`。
- **只走 https**，且拒私网 / link-local 目标；重定向每一跳都重新校验。
- **`--output` 是工作区相对路径**（不能是绝对路径、不能带 `..`）。不给就落到
  `hamuna_files/temp/` 下自动命名。
- 失败会明确区分：HTTP 非 2xx、返回的是 HTML（登录墙 / 反爬页伪装成文件）、
  超过 256 MiB —— 不会把一张登录页存成 `.mp4` 让你误以为抓到了。
- **会弹审批**（与 `image-data` 同类：新发起外部请求 + 写工作区）。
- 长视频按 5 分钟总超时算；超时是失败，不是部分成功。

**读一个主页的近期作品（`profile-works`，只读）：**

```bash
hamuna browser profile-works <profileUrl> --platform douyin --limit 30 --fast --json
```

一条命令完成「打开主页 → 滚动到够条数 → 读 DOM 卡 → 推发布时间 → 算均赞和中位数」，
替代 Agent 自己拼 `open` / `scroll` / `eval` 多轮命令；内部固定走快速采集节奏。输出
`works[]`（`id` / `title` / `likes` / `publishedAt`）+ `avgLikes` / `medianLikes`。
`--platform` 默认 `douyin`，小红书传 `xiaohongshu`；`--limit` 默认 30。**只读，不写台账。**

**搜索对标账号（`bench-find`，支持抖音 / 小红书，`--platform` 默认 `douyin`）：**

**搜索对标账号必须用 `bench-find`**，不许用平台搜索页 / 榜单 / 公开搜索 / 手开主页
兜底；其它平台未接入就报缺口。拆解已落库主页走 `browser open` + `scroll` + `eval`。

```bash
hamuna browser bench-find "野生菌" --workspace <本工作区>   # 抖音，默认：爆款作品 ≥500 赞 / 作者取 top3 / 粉丝 ≥100万 / 最近 10 条点赞均值 ≥500；--max-followers 默认 0（不设上限）；--target-followers 默认 0（按粉丝降序，传了按离目标最近排序）
hamuna browser bench-find "露营" --platform xiaohongshu --workspace <本工作区>
hamuna browser bench-find "露营" --top-fans 5 --min-followers 500000 --min-likes 1000 --json

# 找同量级号：按自己当前粉丝数给区间（示例：自己 8,000 粉 → 4,000–24,000）
hamuna browser bench-find "露营" --top-fans 20 --min-followers 4000 --max-followers 24000 --target-followers 8000 --sample-size 30 --fast --workspace <本工作区>
```

`--fast` 跳过每个动作后的拟人停顿，实测把一次搜索从 2 分钟级压到十几秒（只读采集专用）。页面渲染等待按真实时间轮询到卡片出现（搜索页最多 30s、主页最多 15s），`--fast` 只缩短动作间停顿，不会提前放弃还没渲染完的页面。

跑一遍「搜爆款作品 → 按作品点赞排序去重出作者 → 开作者主页读粉丝 / 简介预筛 → 逐个开主页 → 算最近 10 条点赞均值」，输出候选表：粉丝数、实际算进均值的条数、点赞均值、过没过、主页 URL。**只读，不写台账** —— 候选要人点头才 `hamuna ops add benchmark --source agent`。

- **发现从作品出发，不直接搜用户。** 搜索页按 `--min-likes` 筛出爆款作品（点赞未知不算），按最高赞作品排序给作者去重；巡检前 `max(3×topN, 12)` 个作者主页，读头部粉丝 / 获赞 / 简介：简介命中卖家 / 中转 / 招商信号（中转、批发、代充、招商、加微信、卡密、低价等）的作者剔掉，粉丝已知且落在 `--min-followers`–`--max-followers` 区间外的作者也剔掉，剩下的再按粉丝排序（或 `--target-followers` 最近）取 topN。`--json` 的 `filtered` 给出 `{ rawWorks, belowLikes, authors, inspected, sellers, followerRange }`；`filtered.authors === 0` 说明搜到的作品都低于 `--min-likes`，`sellers / inspected` 一半以上说明关键词偏商品词，应换人群处境 / 场景词重搜。候选表每行带主页简介，便于五维相似卡判断。
- **关键词要写成观众会搜的短语**：`[人群身份/阶段] + [使用场景/处境] + [痛点或任务] + [内容形态]`，6–14 字；别用品类词（「露营」「AI」）、商品词（「免费API」「代做」）或带歧义的行业词（「大模型评测」会命中车模 / 玩具），有歧义时加人群限定（「零基础学AI工具」）。跑完看 `filtered.sellers / filtered.inspected` 占比与前 20 条昵称 / 简介里的目标人群词，方向跑偏就换词重跑，不要硬看结果。
- **数据全部来自渲染后的 DOM**（`browser eval` 的结构化读取，见「读取页面数据」）。
  不调平台接口，所以没有接口限流、不需要签名。读的是工作区 profile 里的登录态
  渲染出来的页面 —— 这正是「无人值守采集」能成立的原因。
- **抖音**：作品卡取 `/video/<id>`，发布日期来自雪花 id（高 32 位是发布时刻），
  「最近 10 条」按它倒序排，不靠推荐流插卡的 DOM 顺序；不调 `aweme/post`。
- **小红书**：搜索页直接解析笔记结果卡（`section.note-item` / 含作者主页链接的笔记链接
  祖先），每张卡带作品 id、点赞、标题和作者；主页取 `.note-item` 作品卡。`.like-wrapper .count`
  点赞，0 赞在结果页显示「赞」、主页网格文案为空，两者都按 0 计；只有完全没有点赞节点才算
  未知。note id 不含时间，主页本身按最新排序，保留 DOM 顺序、不编时间。小红书搜索页需登录态，
  未登录会返回登录墙；连续访问可能触发「安全验证」拼图，需要人工先过验证。
- **置顶卡被排除。** 置顶作品可以是一年前的，混进「最近 10 条」就是假数据。
- **热度只认点赞。** 抖音 `statistics.play_count` 实测恒为 0，`digg_count` 才是唯一可算的
  量；小红书作品卡仅给点赞数。任何文档、汇报里都不许把点赞均值写成「播放量」。
- **未接入的平台**（快手 / 视频号 / B站 / 知乎 / 公众号）传 `--platform` 会被拒，报缺口。
- **`null` 不是 0。** 主页一个 `a[href*='/video/']` 都没读到（登录墙 / 未渲染完 / 换版）
  时，均值是未知，工具写「未知」并判不通过，不会把「没读到」算成「没人看」。
- **样本不足 ≠ 不达标。** 只读到 3 条作品时，均值不成立，note 会写「只读到 3 条作品
  （需 10 条才能算均值）」，和「点赞太低」是两回事。
- **翻页是必须的。** 一屏只渲染十几个卡，凑不满 10 条就停会把合格号判成样本不足。
  命令会分段滚动（拟人节奏）继续读，直到够 10 条、或滚到底/滚不动。
- **节奏像人。** 所有浏览器调用已由 CLI 统一在操作后动态停顿（导航 2–5s、读页
  0.6–1.6s、每段滚动 400–1100ms）；`bench-find` 的滚动本身拆成 200–500px 一段，
  主页之间再停 1.5–3.2s。不是固定间隔，也不可省略 —— 节奏过密是限流的主因。
- 搜索页没登录时整轮会失败并提示登录，不会返回空候选表。

**读取页面数据（eval）：**

`browser read` 给的是 markdown，适合人看；要**结构化数字**就用 `eval` 直接在页面里跑一段
JS，返回它的值（对象/数组按 JSON 打印，可直接 `| jq`）。

```bash
hamuna browser eval --expr "document.querySelectorAll('a[href*=\"/video/\"]').length"
hamuna browser eval --expr "[...document.querySelectorAll('a[href*=\"/video/\"]')].map(a => a.getAttribute('href'))"
cat probe.js | hamuna browser eval --stdin        # 查询很长 / 含引号换行时走 stdin，避免 shell 转义
```

- **表达式必须是一个同步表达式**，不能有 `await`、不能有顶层 `;`（传输层包成 `return (<expr>)`）。
  需要多步就用 IIFE：`(() => { const x = ...; return ... })()`。
- **`eval` 需要审批。** 它能做页面里的任何事（点按钮、提交表单、跳转），所以不像 `read`
  那样自动放行；Agent 手写 `eval` 会弹窗。采集路径（`bench-find`）在 CLI 进程内部自己调，
  不经过这层审批。
- 抖音这类页面的类名是混淆后的哈希，隔天就变。**用语义锚点定位**（链接 `href`、可见文字），
  别写死类名 —— 这也是 `bench-find` 内部查询的做法。

**点击：**
- `click` 的返回里带 `changed`：`true` 页面变了，`false` 点到了但页面没反应，`null` 读不回来。**`false` 不是失败重试的信号** —— 是"先 `browser read` 看一眼，别原地再点一次"
- 文字命中多个控件时，输出会列出「other elements matching that text」以及各自的 `--selector`。默认选中的是分数最高的那个（按钮 > 容器，短标签 > 长标签，被遮住的降权）；要精确指定就用列出来的 selector
- 选择器支持 `>>>` 穿过 shadow root：`hamuna browser click --selector "my-card >>> button"`。`browser fields` 输出里的 selector 已经是这个形态，直接拿来用
- 同一个 `>>>` 也能穿**同源 iframe**：`hamuna browser click --selector "iframe[name=pay] >>> button"` —— 先用 CSS 选择器找到 iframe 元素，再往它的文档里找。`browser fields` 会把 frame 里的控件一起列出来，选择器就是这种形态
- 跨源 iframe 进不去（浏览器不让读它的文档）。这时选择器会直接报错说"cross-origin"，改用 `--text` 按可见文字匹配

**滚动：**
- 页面太长、按钮在下面看不到 → `browser scroll --down 3`（鼠标滚轮 3 格）或 `browser scroll --delta 800`（触摸板 800 像素）
- 一次只给一个指令：`--down` / `--up` / `--delta` / `--to top|bottom` / `--selector` / `--text`，给两个会报错，不会静默挑一个
- 抖音、小红书这类创作者后台滚的是**内层容器**不是整页。`browser scroll` 会自己找到真正能滚的那个容器，不用你猜选择器
- 输出的 `atBottom: true` 表示已经到底了，别再往下滚

**网络记录（net）：**
- 平台 UI 上的数字是**约数**（`1.2w`、"10万+"）。精确的点赞/评论/收藏/播放数只存在于页面自己发出的那个 JSON 里，而那个接口一般带签名，**不能再请求一次**。`browser net` 读的是页面自己已经取回的那份响应
- 记录住在页面内存里，**导航一次就全丢**。顺序是：`browser open <作者主页>` → 等页面加载完（必要时 `scroll` 触发懒加载）→ `browser net --match aweme/post`
- `--match` 是 URL **子串**匹配（区分大小写不敏感，不是正则）。不带就是全部——第一次摸页面可以这么用，之后一定要带，否则会有几十条 beacon / manifest 噪音
- 正文**不随列表返回**：列表只有索引、状态、字节数和 URL。要看某一条的正文，用 `--index <n>` 单独取。这是故意的，一页 40 条正文可能几 MB
- **空响应 ≠ 没数据。** 列表里某条 `200 0b` 会带 `⚠ empty 200`；`--index` 取它正文会打印 `(empty response — HTTP 200, 0 bytes …)`。这是**请求被拒**（登录态不被接受 / 被风控挡下），不是「这个号没作品 / 播放为 0」。这类接口正常返回 JSON，返回空就是拒绝。**绝不据此记 0** —— 作品数、互动数标成未知，先按输出里点名的登录墙文字去查登录态，能重登就重登再 `net`；仍读不到就报人
- 上限：最近 **40** 条请求、每条正文最多 2 MB。超了会丢最旧的，输出会告诉你 `truncated`

**多标签：**
- 浏览器面板最多同时开 **3** 个标签页。索引按创建顺序排，`browser tabs` 的输出就是索引号
- **当前生效的是"被选中"的那个标签页**——`read` / `click` / `fill` 全部打在它身上。要操作别的标签页，先 `browser select --tab <n>`
- 跨标签页取材：先 `browser open --new-tab <url>` 拿第 2 个页面 → 切过去 `browser select --tab 1` → `read` → 切回 `browser select --tab 0`
- `open`（不带 `--new-tab`）会**替换当前标签页的页面**，不是新开一个。怕丢页面就用 `--new-tab`

**登录流程（含验证码）：**
1. `browser open <登录页>`
2. `printf %s "$PASSWORD" | browser login --user <账号> --password-stdin` —— 密码走 stdin，不进 argv / shell 历史；命令本身**不提交**，只填好并告诉你有没有验证码
3. 有验证码时：`browser images` 拿索引 → `browser image-data --index <n>` 存成工作区文件 → 用 Read 工具看那张图读出验证码
4. `browser fill --selector "<验证码输入框>" --value "<码>"`
5. `browser submit --text "登录"`

- 短信验证码、滑块这类内置浏览器做不了的，直接让用户在面板里自己完成，不要硬试
- 登录态靠 cookie 持久，面板关掉重开还在，**但只在本工作区有效**——每个工作区一套独立的浏览器 profile，换工作区要重新登录一次

**何时用：**
- **要搜资料 / 查网页 → 用 `browser search`**，不要用 WebSearch / WebFetch 工具
- 用户让你"去网页上查一下 / 打开某个页面看看" → `browser search` 拿结果 → `browser open` 细读
- 需要先填表再提交 → `browser fill` → `browser submit`
- 需要登录 → `browser login`（见上面「登录流程」），不要自己拼 fill 拼密码
- 需要在页面上翻找链接再进二级页 → `read` 拿到 Markdown 后再 `open` 下一个 URL
- 要同时看两个页面（对比、留一个待填的表单）→ `open --new-tab` + `tabs` + `select`（见上面「多标签」）

**搜索：**
- `search` 在**用户自己那个浏览器窗口**里跑：结果页由真实浏览器渲染（JS 执行、过人机校验），用户的 cookie 也生效——需要登录才看得到的内容，`search` 能搜到而普通 HTTP 请求搜不到
- 搜索**不拼 URL**：先打开引擎首页，等页面渲染出来，再把关键词打进它的搜索框回车。直接请求 `…/search?q=…` 是冷请求，引擎会当成爬虫限流，常见结果是空结果或验证码页
- 输出按「标题 / 链接 / 摘要」三段一组逐条罗列
- 默认引擎 bing.cn（必应中国）；`--engine 360` / `--engine baidu` 可换
- 搜索会**占用浏览器面板**（结果页显示在用户眼前）。要细读某篇，再 `browser open <url>` 跳过去

**定位目标：**
- `--selector` 传 CSS 选择器，优先命中
- `--text` 传元素可见文字：先精确匹配，再包含匹配
- 两个都匹配不到会报错并列出候选可见元素，照着改 selector 或 text 重来
- **不要猜选择器**：先 `browser fields` 拿页面给的，尤其空输入框没有 `--text` 可匹配

**发布（`publish`）：**
- `hamuna browser publish --platform <id> --text "发布"` 是**唯一**允许的发布路径。它同时经过三道闸：用户在该平台开了「允许自动发布」才免审批、当前页面必须在该平台创作者后台域内、平台 id 必须有效。在运营工作区（工作区里有 `ops/state.json`）里还要带 `--asset-id <id>`：服务端会校验 `ops/assets/<assetId>.plan.json` 的 `compliance.publish`，没带、记录缺失、`fail` 或超过 24 小时都直接拒，不碰浏览器；其它工作区不需要
- 用 `browser click` 点发布按钮是**绕过审批**的（`click` 在自动放行名单里），不要这么做
- 发布命令报错 = 什么都没提上去，重来即可；点成功了也**不算发出去**，要回作品列表页回读确认
- **发布前会先等按钮真的能点**（可见 + 非 disabled + 没被遮罩盖住，连续两次通过）。
  等不到就**不点**，报 `The publish control never became clickable after Ns (reason)` ——
  这是「什么都没提交」，不是 `unverified`。按 reason 处理：`disabled` = 还在处理素材，
  等一会儿；`not found` = 页面上压根没有发布按钮，先 `browser read` 看它在要什么
- **点完之后读平台的判词**，所以结果分四档，不是两档：
  - `✓ publish accepted` —— 平台说成功或已跳去作品列表。仍然**不算发出去**，去回读
  - `✗ ... refused the publish — <toast 原文>` —— 平台明确拒绝（比如「请上传图片」）。
    按它说的改，别原样再点一次
  - `✗ the click ... did not change the page` —— 点到了但页面毫无反应（多半点在还没
    解锁的控件上）。**什么都没提交**，先 `browser read` 看还缺什么
  - `? publish clicked ..., but nothing confirmed it` —— 页面变了但没给判词。
    可能还没刷新，回读一次；仍然看不到就按 `unverified` 记，别写 `published`
  - （页面状态读不回来时单独一档，提示先 `browser status`）
- 判词话术在平台规格里（`publishVerdict`），Rust 只负责等和取证
- 平台规格（发布页 / 作品列表页 / 上限 / 登录墙标记）用 `hamuna platforms <id>` 查

**上传文件：**
- `upload` 把本地文件塞进页面的 `<input type=file>`。找 `--selector` 命中的元素；命中的不是 file input 时，会在它内部找
- **重复 `--file` 就是一次多选**（抖音图文最多 12 张）：所有文件先逐个挂进同一个 file input，最后一次 `change` 才通知页面，页面看到的是一个完整 `FileList`，跟原生多选一致。多图必须一条命令传完——分几次传会让上传组件重扫列表、可能重复上传
- **单文件上限 256 MiB**。12 MiB 以内的文件 base64 内联进页面脚本；更大的按 8 MiB 分片、逐片内联，页面自己拼成一个文件——视频（动辄 50 MB+）走的就是分片那条路。**多图只走内联，单张都不得超过 12 MiB**；视频不能混进多图。超上限直接报错，不会静默失败
- 页面没有 file input 就会报错 —— 有些站点的「选择文件」按钮直接弹系统面板，脚本拦不住。这时告诉用户手动选，不要假装上传成功
- 同一页有多个 file input 时，输出会提示数量，需要第二轮指定另一个

**安全边界：**
- `submit` 是唯一有外部副作用的动作（下单、发帖、发消息），**会走正常审批弹窗**，别绕过
- `click` / `fill` / `upload` / `open` / `read` / `search` / `status` 不会触发审批
- 浏览器是 session-scoped：只能操作自己这个 session 的面板

### Session 间通信（session, PRD 0.2.37）

```bash
# 让另一个 session 做新工作或接收通知；从 shell/Bash 工具调用
hamuna session send <sessionId> -p "<prompt>"
hamuna session send <sessionId> --prompt-file <abs-path>   # 多行/长文本(>4KB)必用,跨平台稳定

# 默认: 目标 turn 结束后,HamunaAgent 会把结果推回当前 session
# 仅通知:不需要结果回流时加 --no-reply
hamuna session send <sessionId> -p "<prompt>" --no-reply

# 监听另一个 session 当前正在进行的工作；不创建新工作
hamuna session watch <sessionId>
hamuna session --help                                      # 完整用法 / EXIT CODES / 示例
```

**何时用:**
- 使用 `send`: 另一个 session 需要做新工作、接收通知、澄清或后续指令
- 使用 `watch`: 当前任务依赖另一个 session 的工作,或用户明确希望你监听另一个 session 的当前/最新结果
- 用户在对话里直接给了你一个 sessionId,让你与其交互或监听
- **不要用**于答复当前用户(直接回复就行);不要用于给 IM peer 发消息(用 `im send-media`)
- AI 身份(from label)系统会自动从你所在 session 元数据推导——你不需要也不应该手动指定

**异步语义(关键):**
- `send` CLI 立即返回投递结果,**不等待**对方处理
- 默认期待结果推回:对方处理完后,你将在新 turn 收到 `<hamuna-session-event type="send.result">`
- `--no-reply`:仅通知,reply 不回流(对方按自己呈现路径输出)
- target session idle/dead 不影响投递——系统会自动唤起
- `watch` 只观察目标 session 当前工作；目标已经 idle 时,CLI 会直接返回 `<hamuna-session-event type="watch.already_idle">` 和最近结果
- `watch` 不会向目标 session 注入新 prompt；需要新工作时用 `send`

**Windows 安全:**
- `-p` 内容含 `\n` 或 > 4KB → CLI 立即 fail-fast(exit 3),提示切到 `--prompt-file`
- 习惯上长 / 多行内容**永远**走 `--prompt-file`,跨平台一致

### Generative UI Widget 设计文档（widget）

```bash
hamuna widget readme                                  # 看有哪些 widget 模块（chart/diagram/interactive/dashboard/art）
hamuna widget readme <module1> [<module2> ...]        # 拉具体模块的完整设计规范
```

**何时用：**
- 用户让你"做个图表 / 仪表盘 / SVG 流程图"前，先 `widget readme <module>` 拉对应模块的完整规范（含输出格式契约、palette、组件库），**不要凭印象写**
- 模块清单：`chart`（Chart.js 图表）/ `diagram`（SVG 流程图）/ `interactive`（滑块/计算器/对比卡）/ `dashboard`（多图表 + 控件）/ `art`（SVG 插画）
- 渲染输出有严格 `<generative-ui-widget>` 格式契约——readme 开头会说明，跳读会出错

`cron readme` / `im readme` / `widget readme` 都是 progressive disclosure：brief 已经在系统 prompt 里，要用时才 fetch full doc。

---

## 典型工作流

### 接入 MCP 工具

1. 从用户给的文档提取：server ID、类型（stdio/sse/http）、command 或 URL、所需环境变量
2. `hamuna mcp add --dry-run ...` 预览
3. 给用户看预览，确认
4. 执行：`mcp add` → `mcp enable --scope both` → 配 env（如需）→ 如果是 OAuth 类的再 `mcp oauth start`
5. `hamuna mcp test <id>` 实际握手测试
6. `hamuna reload`
7. 告诉用户："发条新消息我就能用了"

### 配置模型服务（最常见、最有价值）

#### 协议优先级：Anthropic 协议永远先于 OpenAI 兼容

HamunaAgent 基于 Claude Agent SDK，原生协议是 Anthropic Messages API。接入第三方 API 时：

1. **Anthropic 协议（最优先）**：原生协议，零转换开销，所有 SDK 能力（工具调用 / 流式 / Extended Thinking）都正常
2. **OpenAI 兼容（兜底）**：服务商只给 `/v1/chat/completions` 时用 `--protocol openai`，过协议桥接层转换，部分高级功能受限

#### 从文档提取配置

**第一步：找 Anthropic / Claude Code 接入板块（优先）**

大多数支持 Anthropic 协议的服务商，会在文档里以「接入 Claude Code」的形式呈现——HamunaAgent 和 Claude Code 共享 SDK，所以 Claude Code 的接入方式就是我们最原生的接入方式。

文档里搜：`Claude Code` / `Anthropic` / `ANTHROPIC_BASE_URL` / `ANTHROPIC_API_KEY` / `/anthropic`。

提取：
- `ANTHROPIC_BASE_URL` → `--base-url`
- 认证方式（Bearer Token vs API Key）→ `--auth-type`
- 模型名称列表 → `--models`

**即使文档同时给了 OpenAI 兼容方式，只要有 Anthropic 方式就用 Anthropic。**

**第二步：实在没 Anthropic 才用 OpenAI 兼容**

搜：`OpenAI 兼容` / `/v1/chat/completions` / `chat completions`。

- API base → `--base-url`（通常 `/v1` 结尾或去掉 `/chat/completions`）
- 加 `--protocol openai`
- `--upstream-format`：多数 `chat_completions`（默认），少数新服务商支持 `responses`

#### Claude Code 环境变量 → CLI flag 映射

| Claude Code 环境变量 | HamunaAgent CLI |
|---------------------|------------|
| `ANTHROPIC_BASE_URL` | `--base-url` |
| `ANTHROPIC_API_KEY` | `model set-key` 设置 |
| `ANTHROPIC_AUTH_TOKEN` | 同上，区别在 `--auth-type` |

**`--auth-type` 选择**：
- 文档说设 `ANTHROPIC_AUTH_TOKEN` → `auth_token`
- 文档说设 `ANTHROPIC_API_KEY` → `api_key`
- 两个都设 / 没说清 → `both`（默认，最安全）
- OpenRouter 等特殊服务商 → `auth_token_clear_api_key`

#### model add 完整 flag

```
hamuna model add \
  --id <唯一ID>              # 必填
  --name <显示名>             # 必填
  --base-url <API地址>        # 必填
  --models <模型ID列表>       # 必填，逗号分隔或多次 --models
  --model-names <显示名列表>   # 可选，与 models 一一对应
  --model-series <系列名>      # 可选，默认取 provider ID
  --primary-model <默认模型>   # 可选，默认取第一个 model
  --auth-type <认证类型>       # 可选，默认 auth_token
  --protocol <协议>           # 可选，anthropic(默认) 或 openai
  --upstream-format <格式>     # 可选（仅 openai），chat_completions(默认) 或 responses
  --max-output-tokens <数字>   # 可选（仅 openai），默认 8192
  --vendor <供应商名>          # 可选，默认取 name
  --website-url <官网>         # 可选
  --dry-run
```

#### 免费模型优先策略

很多 Provider 同时提供付费模型和免费模型。`model verify` 会用 `primaryModel` 发一条测试消息——如果用户还没充值，验付费模型会失败。

**策略**：Provider 既有免费也有付费时，把免费模型放在 `--models` 列表第一位，`primaryModel` 自动选中免费模型，验证更易过。**例外**：用户明确说要哪个就用哪个。

#### 完整流程

1. `model list` 看是不是已有内置 Provider
2. 是内置 → 直接 `model set-key`
3. 要新增 → `model add --dry-run ...` 预览
4. 给用户看预览，确认
5. `model add ...` 正式加
6. `model set-key <id> <key>`
7. `model verify <id>`
8. 验证失败按报错排查：
   - 认证失败 → 检查 Key 和 `--auth-type`
   - 模型不存在 → 检查模型名称
   - 余额不足 → 切到免费模型验证
   - 协议不对 → `--protocol` 在 anthropic / openai 之间切
9. 视情况 `model set-default <id>`

### 配置 Agent Channel

```bash
hamuna agent channel list <agentId>                                       # 看现有
hamuna agent channel add <agentId> --type telegram --bot-token <token>
hamuna agent channel add <agentId> --type feishu --feishu-app-id <id> --feishu-app-secret <secret>
hamuna agent channel add <agentId> --type dingtalk --dingtalk-client-id <id> --dingtalk-client-secret <secret>
hamuna agent channel remove <agentId> <channelId>
```

不同平台需要不同凭证（flag 名必须与配置字段一致）。OpenClaw 社区插件（如飞书 `openclaw-lark`、微信）的 `--type` 是 `openclaw:<pluginId>`，并需要先 `plugin install` 装好对应插件。
