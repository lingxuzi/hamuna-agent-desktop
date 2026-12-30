# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

### Added
- Sino 千问网页版不可访问（退出 7 / 2 / `hamuna browser` 不可用）时先 fallback 豆包网页版（G178）：新增 `doubao-draft.mjs`（与 `qwen-draft.mjs` 同一套 CLI 合同、同一份 brief，`--session` / `--resume` 会话规则一致），共享管道件抽到 `draft-common.mjs`；豆包受控输入框走 `fill --value-file`、新工作直接开首页、新建对话 `/chat/local_` 临时地址等正式 `/chat/<id>` 再写 session、登录墙 / 真人验证退出 7 不代解；剧本 / 口播 / 选题的默认回退链改为「千问 → 豆包 → 原口径」，豆包也不可访问才回退直写或主 Agent 六步推演。
- Sino 选题敲定默认先走千问网页版（G177）：扫完全部源后把本轮已收集数据（方向 / SKU / 对标 / 规则 / 热点简报 / 知识库 / 选题库 / 模板 / 关键词与痛点取证）+ `qwen-topic-spec.md` 原文拼 `memory/topics/<runId>.qwen-brief.md` 发给千问，候选池 / 方向归并 / 五道硬门 / 七维打分 / 自我批判 / Top 3 以千问返回为准；主 Agent 只跑 `direction-check.mjs` + `selfcheck.mjs` 机器闸门并原样落台账，每 runId 新 session、修改意见 `--resume` 补发；千问不可访问（退出 7 / 2 / 真人验证 / 登录墙）才回退原六步。
- `qwen-draft.mjs` 新增 `--model-wait`（默认 15s）与 `aria-label` 匹配，修复 SPA 首屏模型按钮尚未渲染就判「没选中模型」的竞态；页面出现阿里云真人滑块验证（`#nocaptcha`）时明确退出 7 提示人工完成验证，不再含糊超时。
- 对话页常驻 Agent Dock：展示主 Agent 状态与子 Agent 头像/动态昵称标签，点击子 Agent 展开只读活动详情（当前工具、最近步骤、耗时、工具数、token）；子 Agent 仍不可对话，可跳回对话中的工具卡片。
- 从模板新建成员支持「选择已有工作区」：直接绑定已有文件夹作为成员工作区，不复制模板目录；已配置过的路径会提示并禁用创建，避免同一目录被两个成员重复占用。
- Sino 模板新增 `creative-aigc` 创意 AIGC 前期工作台：短剧 / 创意叙事片的创意工作流（主题、大纲、分集剧本、人物小传）、剧本诊断与台词精修、资产库设计、按媒体中心选定默认视频模型能力编译 `video_aigc` 分镜 plan；不改动带货 30s 四风格路由。分镜把当前默认模型的 `params.duration.min/max`、`refs.image.max`、`prompt.max_length`、`prompt_format` 当作硬闸（无本轮能力快照不出分镜，模型变更即作废重排），`videoModel: null` 按单模型 / 问人 / 无人值守最严交集处理，不写死模型数字。`aigc-video`、`ops-produce` 与视觉导演的段长上限同步改为读取实时模型能力。
- video-canvas 模型契约补全 `capabilities.refs.image.{on,max,max_mb}`（`video` / `audio` 同形）与 `capabilities.params.<name>.min/max/options/default/open`，并把 `duration` 的 `min/max` 作为分镜时长合法区间写入类型注释。
- 运营物料库加入 SKU 分组：一个 SKU 挂多张图片与多段文本，图片全局只归属一个 SKU；选题新增结构化 `skuId`（CLI `--sku-id`、Rust store 存在性校验、删除 SKU 清引用），Agent 在选题前先读 `hamuna ops list sku --json`，卖点只引用台账原文。
- 物料库图片可就地旋转 / 缩放 / 调色温（`cmd_workspace_edit_image`），文本类物料支持一键拆解为 SKU 文本（`/api/admin/ops/analyze-text`）；导入图片统一缩到最长边 1920；缩略图加磁盘缓存、并发解码上限与解码依赖编译优化。
- 运营面板窄屏下辅助入口收进图标下拉菜单，媒体中心四态重做（账本带 / 进行中 / 作品墙 + 详情 / 生成节奏）。
- AIGC 视频脑洞分支接入 `omniailab-ai-director` 导演层；无触发词时按对标爆款 `style` 标签（相对倍数 × 30 天时间衰减）在可行候选内自动选风格并落 `direction.md`，拆解爆款时自动打 `--style`。
- 随包 Agent 模板改为构建期过滤暂存到 `src-tauri/resources/agent-templates/`，排除 VCS 元数据、本地缓存与凭据目录。
- MiniApp `window.app.*` 补齐 OpenBitFun 对齐后的缺失能力面。`app.ai.*`（`complete` / `chat` / `getModels`，复用宿主已配置的 Provider，MiniApp 无需也拿不到 API Key）与 `app.agent.*`（`ensureSession` / `run` / `turnText` / `cancel` / `onEvent`，自有隐藏 Agent 会话）落地；两者权限开关**相互独立**（`permissions.ai.enabled` / `permissions.agent.enabled`），因为 `ai` 的模型 `tools: []` 无任何可调用对象，而 `agent` 有完整工具、能读写工作区，逃逸面高一档。`agent` 走 `session-engine` facade（CLAUDE.md 规定的唯一入口），工作区强制限制在 `{appdata}`，权限模式封顶 `acceptEdits`。
- `app.dialog.*`（`open` / `save` / `message`，含 `kind:'confirm'`）与 `app.clipboard.*`（`readText` / `writeText`）实装。这两组是 Tauri 原生能力，sidecar 进程永远够不到，因此在 renderer 的 `appHostDispatch` 里**发请求之前**就地截走，而不是发去 sidecar 再返回"不可用"。
- `app.fs` 补齐 `rmdir` / `unlink` / `lstat` / `access`，`app.storage` 补齐 `remove`。`lstat` 不跟随 symlink（MiniApp 用它做链接检测，跟随后永远返回 false）；`access` 对缺失路径返回 `false` 而非抛错。
- `meta.json::dependencies`（CDN 依赖）落地。此前 iframe 的 CSP 是 `default-src 'none'`，作者**没有任何办法**加载 fabric / monaco / chart.js —— 只能手写进 HTML 然后被静默拦掉，这是"能力存在但没有生产者"的另一种形态。宿主按声明注入 `<script defer>` / `<link rel=stylesheet>`，并**只对声明过的 host** 放宽 `script-src` / `style-src`。放宽粒度是按 host 而非 `https:`：后者等于允许从任意域加载二级脚本，一次 CDN 投毒就升级成任意代码执行；`connect-src` 恒不放开（依赖是加载期资源，不是通道）。
- 新增 `specs/tech_docs/miniapp_architecture.md`：记录能力按 owner 分流的路由、权限的双重判定、路径前缀 glob 语义、`ai` 与 `agent` 的分工与安全边界。
- `TurnOwner` 提升到 `src/shared/sessionCompletion.ts` 作为单一真源。此前该结构在 shared 与 server 各有一份内联字面量，加一个 `kind` 时 TS 只会在其中一份上报错，另一份静默保持旧联合类型。
- Sino 模板升级改为完整同步：模板归属文件（`CLAUDE.md` / `HEARTBEAT.md` / `.claude/skills/**` / `.claude/rules/`）升级必覆盖，只有 `userOwned`（`.gitignore`、`03-USER.md`、`04-MEMORY.md`、`memory/`、`ops/`）归用户；覆盖前按内容 hash 备份到 `~/.hamuna/template-backups/`。旧版 `user_modified` 冻结会让工作区副本被改过一次后永久收不到新规则、新 skill 与脚本修复。
- 随包 Agent 模板在构建 / 开发前自动重新暂存（`prepare_agent_templates.mjs` 前置进 `beforeDevCommand` / `beforeBuildCommand`），升级包不再打进上一轮手工暂存的旧模板。
- Sino 运营新增合规关与机器自检门：七平台违规规范同源覆盖选题 / 制作前 / 发布后，`hamuna browser publish` 服务端强检 `plan.json` 合规结论，Agent 新建选题与素材置 `ready` 必须先过 `selfcheck.mjs` 与 Rust store 校验（反常识四项、前 2 秒四问、同质取证带各平台结果链接、自我批判四问、去 AI 味门）；新增每月规则来源回读任务 `sino-rule-check`。
- Sino 运营 SOP：冷启动询问清单收为唯一权威并在每次会话开始时检测初始化完整性（新登录平台增量补齐，不重问已答画像）；向用户确认统一用 `AskUserQuestion`（一次最多 3 题）；方向写回前先多轮 grilling 消歧；`bench-find` 改为先搜爆款作品再顺作者找对标账号；图文走 `baoyu-xhs-images`、封面走 `baoyu-cover-image`，出图固定走媒体中心 `hamuna vc`。
- 通用设置新增「Claude Code 系统预设」开关（默认开启）；`hamuna browser` 沉淀并复用网页操作规则，失效后自动重新探索覆盖；`hamuna vc` 提交生成前按模型参数表校验 `--param`（未知参数不再静默丢弃）；`hamuna media --help` 补齐。

### Fixed
- 运营面板「轮次」详情在宽屏下左列变成空白卡：三段（看了什么 / 这一轮的结论 / 要点·复盘）原用原生 `<details>`，宽版把 `<summary>` 设成 `display:none` 想整段摊开，但闭包的 details 浏览器会把内容一起藏掉。改用 `OpsFold` 自管开合（`.on` class + `aria-pressed`），宽版藏的是 `.mfold-sum` 按钮，窄版折叠照旧；`ops.layout.test.ts` 加护栏锁住这两个成因。
- 运营面板评审剩余项：1024–960 宽顶栏断层（aux 收进「⋯」阈值提到 1100，390 宽把媒体中心 / 设置也收进菜单）；线索行状态胶囊移进副文案同行并按层提对比度；排期配额卡按 active 方向节奏显示「已排 / 每周上限」（`parseWeeklyCadence` 读自由文本，读不出不猜）；爆款无封面占位统一中性色，点赞数全用千分位；排期周历标题按 · 分段不词中断行，要点 `text-wrap: pretty`，「空缺日」改「空档日」；深色焦点卡次级文字提对比度；右栏分布卡 `align-self: start`；轮次轴量出溢出自显横滚提示与箭头，复盘 / 榜单分页（4 / 12 一页）+「再看 N 条」。
- 豆包网页版起草（G178 fallback）先点页面「帮我写作」进入写作模式（输入框切成 ProseMirror contenteditable）再发 brief：`doubao-draft.mjs` 新增 `writeModeProbeExpr` / `writeEntryExpr` / `ensureWriteMode`，写作模式输入框回退探测 ProseMirror；原对话 resume 时点击不新开会话，找不到入口或切换超时退出 7 提示看现场。
- 千问网页版仍在思考 / 生成时被 180s `--timeout` 判死、主 Agent 当「千问不可访问」fallback 豆包：`qwen-draft.mjs` 改按网页状态判断（会话状态机 + 最后一条助手消息的 `done` / `thinkingActive` / `error` 标记），网页显示在思考就继续等（`--gen-timeout` 默认 900s 兜底），页面 `error` 才立即失败；退出 7 的 stdout JSON 带 `kind` —— 只有 `unavailable` 才可 fallback 豆包，`generation-timeout`（到上限仍在思考 / 生成）不算不可访问、不许 fallback，用更大 `--gen-timeout` 重跑；`doubao-draft.mjs` 同步 `--gen-timeout` 与 `kind`，文档回退口径同步。
- `qwen-draft.mjs` 真实千问网页版端到端复测（口播稿 / 剧本 / 67KB 全量选题 brief + `--resume` 改稿）暴露并修掉隐藏采集器 webview 下的 5 个坑：首页 rAF 被挂起不自动建会话（动态 import main.js 取 controller 后 `createChat()` / `--resume` 手动 `loadChat(chatId)`）；会话页没有模型选择器时沿用 session 记录的模型；DOM 不渲染改从会话 store 的 `content_list` answer 段读回复；`#splash-screen` / `.chat-detail-skeleton` 遮罩挡住输入框导致 paste 报 covered；长生成把 `--timeout` 耗尽后 store `done` 直接收回复；首屏渲染中间态闪出登录按钮不再误判「千问未登录」。
- 进入对话页报「界面渲染出错 / Importing a module script failed.」：`lazy` 路由 / chunk 加载失败时自动重载一次取新模块图（30s 冷却防循环），并监听 `vite:preloadError`；`AppErrorBoundary` 在重载中显示「正在重新加载…」而不是错误页。
- `hamuna browser paste` / 滚轮脚本在刚导航完的页面上报 `window.__hamunaLocate is not a function`：脚本前缀补齐 `INSTALL_HELPERS`。
- `hamuna browser paste --value-file` 从工作区外调用时即使传了 `--workspace` 也按 cwd 校验被拒：以 `--workspace` 为根解析文件路径。
- `hamuna browser bench-find`（抖音 / 小红书）在 `--fast` 下解析不到搜索页作品卡：搜索页 / 作者主页 / 主页首批作品卡的等待改为按真实时间轮询（搜索页最多 30s、主页 15s、滚动后等新卡 2s），不再用「固定轮次 × fast 短停顿」在页面还没渲染完时提前放弃；解析不到时输出 DOM 现场（视频 / 笔记 / 用户链接数）区分登录墙、未渲染与选择器失配。同时修正 `bundled-skills/hamuna-cli/SKILL.md` 里小红书仍写「点用户 tab / `.user-list-item`」的陈旧描述，并把 Rust 与 TS 的 `SYSTEM_SKILLS_VERSION` 对齐（此前 Rust 已是 146 而 TS 仍是 145）。
- 系统提示词把「回复语言」提到最高优先级并写明无条件简体中文（含消息夹带英文报错 / 日志 / 代码的场景），修复回复偶尔中途切成英文；MiniApp `app.ai` 兜底提示词同步补中文要求。
- 流式回答中途遇到 `API Error: Connection lost mid-response` 时自动退避重试（1s / 3s / 8s），不再直接把残缺回答当终态失败；已执行过工具的 turn 不重放。自动压缩期间遇到同样错误只显示「将自动重试」提示，不再把 `agentError` 标成终态错误。
- 自动更新弹窗不再打断正在执行的 Chat / 定时任务 / 后台会话：有任务运行时暂缓显示，任务结束后再出现；标题栏的「重启更新」按钮仍可主动触发。
- 日志目录统一受 `~/.hamuna/logs` 全树 50MB 硬上限约束（含 crash 子目录，按 mtime 淘汰最旧文件并跳过正在写的文件）；release 默认日志级别改为 Warn，unified 日志单文件 5MB 轮转（debug 50MB），Rust 与 Node 共用同一文件和上限。
- 搜索索引 watcher 忽略只读 `Access` 事件，修复 Linux 下索引器读文件触发自身监听、导致 `search_watcher_batch` 空转刷屏的问题。
- `hamuna vc upload` 上传参考图一直报 400 multipart，导致 i2i / i2v 无法使用：`fetchWithGeneralProxy` 用 npm `undici` 的 fetch，它不认 Node 全局 `FormData` 类，body 被 `String()` 成 `"[object FormData]"`、Content-Type 变 `text/plain`。在 `fetchWithGeneralProxy` 唯一出口把全局 FormData 归一化成 undici 的 FormData。
- `hamuna vc ... --prompt-file` 读错 flag 名（`flags['prompt-file']`），传了也不生效；改为读取 camelCase 后的 `flags.promptFile`。
- `app.ai.cancel` 此前是暴露给作者却没有生产者的空壳 API —— 按文档调用只会拿到一句"取消失败"，而一个可能跑满 60s 的补全恰恰是最需要能被中止的那类。现接入 SDK 的 `abortController`，中止注册表（`miniapp-ai-abort.ts`）按 `<appId>:<runId>` 寻址而非只按 appId：同一 MiniApp 并行发起多个补全很常见，只记 appId 会让 cancel 命中"最近一个"而非作者手里那个 runId，**中止错对象比不能中止更糟**。注册表从 `miniapp-ai.ts` 拆出，因为"寻址与生命周期"是可纯测的逻辑，留在 I/O + SDK 的文件里就只能靠 mock 整个 SDK 来测（实测 mock 不生效，测试退化成等真实超时）。作者在请求返回后再 cancel 是正常时序，返回 `cancelled: false` 而非报错。
- `app.agent.onEvent` 此前无生产者。现由 `agentEventBridge` 建立：按需 `invoke('cmd_miniapp_ensure_session')` 起 sidecar，`createSseConnection` 按 sessionId 订阅（MiniApp 独立进程天然隔离），把 `chat:message-chunk` / `complete` / `stopped` / `error` 映射为 `agent.*` 事件 postMessage 进 iframe。
- `agentEventBridge` 的 `emit()` 在所有 `handlers` 退订后仍无条件 `deps.post()` —— 作者写了 `off()` 之后事件还在灌进 iframe，退订形同虚设。
- **MiniApp 声明的 `fs` 权限路径模板从未生效**：`isPathAllowed` 把 `{workspace}/**` 当字面量前缀比较，而所有存量 MiniApp（git-graph / file-explorer / hello-miniapp / icon-generator）声明的正是 `{workspace}/**`，导致它们的读文件能力**全线静默失效**，报出 "path not covered by permissions.fs.read" —— 而 meta 声明完全正确。现支持**仅限尾部**的 `/**`（正反斜杠皆可）；中间段通配仍不生效，因为前缀声明的价值在于"一眼看清能碰哪些目录"。prefix-confusion 防护（`{appdata}/src/**` 不放行 `{appdata}/src-secrets`）与 `..` 词法折叠保持不变。
- `app.onActivate` / `app.onDeactivate` 此前被暴露给作者但**宿主从不发送**——按文档写 `onDeactivate(() => clearInterval(t))` 的轮询在用户切走 Tab 后继续烧 CPU。现由 `MiniAppSceneTab` 的 `isActive` prop 驱动，只在状态迁移时推送（首帧不发）。
- `app.agent` 的 turn 归属此前无法表达：`TurnOwner.kind` 只有 `'goal' | 'task'`，一个 MiniApp 取消只能停掉整个 session。现新增 `'agent'`，`stopOwnedTurn` 可精确命中单个 turn。
- 剪贴板改用 `arboard`（`Cargo.lock` 中已作为 `tao` 的传递依赖存在，**新增传递闭包为零**）。曾考虑 `tauri-plugin-clipboard-manager`，实测会连带引入 `wl-clipboard-rs` 并强制升级 `wry` / `webview2-com` 等核心 WebView 依赖——为两个函数动核心依赖不划算，已回滚。
- Windows 会话启动 `skill-sync` EBUSY/EEXIST：删除项目 symlink 用 `rmSync(recursive)` 会留下残留目录项导致同进程重建失败（Windows junction 报 EBUSY，Linux 报 EEXIST）——改用 `unlinkSync` 原子删除 + 有界重试，技能/命令 symlink 不再整会话缺失。
- SDK 已知警告（`CLAUDE_SDK_CAN_USE_TOOL_SHADOWED` / `[sdk-stderr]` / `node --trace-warnings`）经 sidecar stderr 被 Rust classifier 误标 ERROR 刷屏——降级为 Warn，真错误保持 ERROR。
- 插件安装 `ERR_REQUIRE_ESM`：bundled npm 12 的 `@npmcli/agent` 顶层 `require()` ESM 包 `http-proxy-agent@9`，而安装器设的 `NODE_OPTIONS=--no-experimental-require-module` 禁用了 Node 24 的 require(ESM) → npm 自身崩溃（用户报 @sliverp/qqbot 失败）。移除该 flag（Node 24 已稳定支持 require(ESM)）；并加 `--allow-git=all` 放行 npm 11+ 默认拒绝的 git 依赖（qqbot 的 libsignal 来自 GitHub）。
- `[agent][sdk] unknown SDK message type/subtype`（如 `command_lifecycle`）：新版 SDK CLI 发出的、本循环不认识的消息类型——安全忽略，属 informational，从 `console.warn` 降为 `console.log`（走 stdout → INFO），不再经 sidecar-stderr classifier 刷成 ERROR。
- Sidecar stderr 空行（SDK 多行输出尾部换行）被 classifier 默认标 ERROR——空行/纯空白行降级为 Info。
- Generative UI widget 内嵌本地图片/视频路径（如媒体工具返回的 `local_paths` 绝对路径）渲染裂图：widget 沙箱 CSP 只放行 `img-src data: https:` 且 opaque origin 读不了本地文件——finalize 前把 `<img src>` / `<video src>` 的本地路径重写为 base64 `data:` URL（经 Rust `cmd_workspace_read_files_b64`），沙箱 CSP 同步补 `media-src data: https:` 放行视频（故事板 / 短视频 widget 复现）。
- 消息文本里裸 `.mp4` 远程 URL（如 "1. 开场：https://…/video_xxx.mp4"）被预处理转成 `![url](url)` 后按图片渲染成裂图——`MarkdownImg` 改为按扩展名分类，视频 URL 渲染 `<video controls>`（本地视频路径已支持，远程补上）。
- Windows/WebView2 下 widget 视频不能播放：沙箱 iframe 的 meta CSP 会与**父页面 CSP 取交集**，而父 CSP `media-src` 缺 `data:` 和 `https:` 通配（`img-src` 有）——本地 data: 视频和远程 https 视频全被交集拦掉（macOS WebKit 只认 meta CSP 所以正常）。父 CSP `media-src` 对齐 `img-src` 补上两个源。
- Widget 本地视频从 base64 data: URL 改为**流式播放**（用户报"对话区域太卡"）：大视频 base64 膨胀 ~33% 且整段塞进 postMessage 会卡渲染线程——改为 finalize 时把本地 `<img>`/`<video>` src 重写为 `hamuna://widget-media/<绝对路径>`（Windows 为 `http://hamuna.localhost/...`），Rust `attachment_protocol` 新增 `widget-media` 路由**支持 HTTP Range 请求（206 Partial Content）**，WebView 渐进缓冲/可拖动进度条，HTML 里不再有巨型 base64。路径经 `validate_external_open_path`（canonicalize + home/tmp 前缀）校验 + 媒体扩展名白名单（防 AI 生成 HTML 任意读文件）；浏览器 dev 模式无 `hamuna://` 协议，保留 base64 fallback。沙箱 CSP `img-src`/`media-src` 补 `hamuna:` + `http://hamuna.localhost`。
- 小红书图文发布真机走通：浏览器动作字段完整转发、closed shadow root 可见，发布判词不再被导航链接与旧 toast 误判为 `success`。
- 开发启动时重建 `hamuna` CLI，避免 `~/.hamuna/bin/hamuna` 停在旧版本。
- 上游 Bridge headers 超时由 90s 降为 60s，缩短上游挂死时每次重试的等待（60s 仍在历史实测最大 TTFB 之上）。
- Sino `ops-review` 评论区解析脚本入口守卫在含中文的工作区路径下失效（`import.meta.url` 百分号编码与手拼 `file://` 永不相等，脚本 exit 0 却无输出）；同时回灌小红书内容分析实测端点与 DOM 数字顺序警告。

### Changed
- **移除 lemo-opuscar，视频渲染改由随 App 带的 `huashu-art-motion` 承担。** lemo 的插件、SKILL、风格库（CC-BY-NC-4.0）与三档语音配方全部下线；它留下的「按需下载运行时」基础设施保留，载荷重组为一个通用的**媒体运行时**（`~/.hamuna/runtimes/media/<version>/`，压缩后约 380MB，设置 → 媒体运行时 下载一次）。不随安装包分发的原因没变：载荷把 NSIS 安装包推过 2GB，而 `makensis` 是 32 位进程，Windows 打包直接 `mmapping file is out of range` 失败。下载走 Rust（代理感知、流式 sha256 校验、tar 逐条拒路径逃逸、原子 rename 发布），校验根是仓库内的 `src/shared/media-runtime.json`；venv 由 sidecar 在下完后离线构建。许可证结论随之改变：huashu-art-motion 是 MIT，sino 原先「商业内容用 lemo 即侵权」的门禁不再成立，商业 / 非商业的分流保留，但理由换成「代码渲染交不出真实产品画面」。
- 设置分区「视频渲染」由 lemo 专用改为通用媒体运行时；会话向 SDK 子进程注入 `MEDIA_RUNTIME_HOME` / `MEDIA_PYTHON` / `PLAYWRIGHT_BROWSERS_PATH` / `PLAYWRIGHT_CHROME`，`xhs_render.mjs` 的图文渲染与 huashu-art-motion 的视频渲染共用同一份 Chromium，不新增依赖。
- **媒体运行时去掉载荷内的 Python 解释器**：App 本身就带 Python 3.12（macOS 用 `Resources/python-<arch>/`，Windows 由 NSIS 装官方 3.12），载荷里那份 152MB 是重复的。venv 改用 `resolveBasePython()` 探测出的基础解释器，**强制 3.12.x**——wheelhouse 按 cp312 打，3.11 / 3.13 装不上 numpy / onnxruntime 的原生 wheel，宁可提前报错也不要到 `pip install` 才炸。venv 幂等戳只比对载荷版本与 `requirements[]`，**不比对解释器路径**：venv 自带解释器副本，App 升级换一个 3.12.x 不该触发重建。
- Kokoro 模型从 fp32（310MB）换为 int8 量化（88MB）。音质略降，换回只改 `KOKORO_MODELS` 一行 + 载荷版本 `-rN` +1。
- 载荷里的 Chromium 现在同时服务 Playwright MCP：`agent-session.ts` 注入 `PLAYWRIGHT_MCP_EXECUTABLE_PATH`（headless shell 路径）与 `PLAYWRIGHT_MCP_HEADLESS=1`，MCP 不再依赖系统 Chrome。给的是显式可执行文件路径而非 revision 目录——MCP 自带的 playwright 与载荷版本不同，按 revision 找必然落空。新建 Sino 工作区时默认开启 Playwright MCP（有效集合是「工作区 ∩ 全局」，`addProject` 两侧一起写）。
- `prepare_media_runtime.mjs` 在打包期直接读 playwright wheel 里的 `browsers.json`，与 Chromium 目录名的 revision 比对，不一致就构建失败。Python playwright 靠 `PLAYWRIGHT_BROWSERS_PATH` 下的 `chromium_headless_shell-<rev>/` 目录名定位浏览器，不一致在用户机器上只会表现为出片时 `Executable doesn't exist`，发版后排查代价远高于构建期 fail。
- 内置 npm 插件安装默认走国内镜像 `registry.npmmirror.com`（阿里官方 npm 镜像），加速大陆 Windows/macOS 用户下载；用户已通过 `npm_config_registry` 环境变量或 `~/.npmrc` 显式指定 registry（如公司内网源）时尊重用户配置不覆盖。系统 npm 安装分支不动（归属用户自身环境）。
- 消息页 Markdown 媒体渲染：指向图片（png/jpg/gif/webp/svg/avif/bmp）或视频（mp4/webm/ogg/mov/m4v）的链接直接渲染为 `<img>` / `<video controls>`，不再只是超链接；同一行 2 个以上媒体用响应式 grid 排列（`grid-cols-2 sm:grid-cols-3`）。raw HTML `<video>`/`<audio>`（rehype-raw）也放行并带控件。
- 本地图片/视频路径渲染：绝对本地路径（`/…`、`C:\…`、`~/…` 自动展开家目录）与工作区相对路径（`docs/a.png`）在消息 Markdown 中直接渲染为图片/视频（经 Rust `cmd_workspace_*` 读取 blob，符合工作区文件 IO 红线）；读取失败回退为可点击链接。Windows 盘符路径的冒号在预处理层做百分号编码（micromark 会把 `C:` 当非法 URI scheme 而把整个 destination 解析为空 href）。

### Added
- **内置 Kokoro 本地配音。** 媒体运行时里带 `kokoro-v1.0.onnx` + `voices-v1.0.bin` 和一层薄封装 `tts.py`（文本 + 音色 → wav），完全离线，不联网、不花积分。音色名的首字母编码语言（`z`→中文、`a`→美式英语、`j`→日语…），音色清单由 sidecar 建完 venv 后跑一次 `--list-voices` 写成 `<payload>/voices.json`，是前端和 CLI 共用的唯一来源。
- `hamuna tts say --text "…" [--voice X] [--out path]` 与 `hamuna tts voices`。`--voice` 优先级：命令行 > 工作区运营设置 `ttsVoice` > 默认。运行时未下载时报「去 设置 → 视频渲染 下载」，不崩。
- 运营面板设置页新增「配音音色」选择器（`OpsSettingsPane`，`CustomSelect` 从 `GET /api/admin/tts/voices` 拉选项，写盘走 `opsUpsert({ kind: 'settings', ttsVoice })`）。`ttsVoice` 在 TS 与 Rust 两侧的 `OpsSettings` 同时声明 —— `merge_patch` 会静默丢弃未声明的字段，只加一侧等于没加。
- 新增 3 个 RSS 策展新闻工具 (`get_news` / `news_sync_status` / `news_list_sources`)，挂在 `easy-tdx` MCP server 内 (现有 stock-datasource 一并暴露，共 22 个工具)。12 行业 (ai/semi/robot/auto/energy/bio/space/security/tech/consumer/macro/science) / ~108 个 tier-1 一手源；`main()` 启动时 daemon thread 后台 fire-and-forget 同步到 `~/.easy_tdx/news.db`。redline 关键词（赌博/加密/色情 ~26 个）入库前过滤；TTL 7 天滚动。

---

## [0.3.20] - 2026-08-19

> 修复对话bug

### Added
- 修复对话bug

### Changed
- 修复对话bug

### Fixed
- 修复对话bug

## [0.3.19] - 2026-08-15

> 强制更新，加入浏览器自动化

### Added
- 强制更新，加入浏览器自动化

### Changed
- 强制更新，加入浏览器自动化

### Fixed
- 强制更新，加入浏览器自动化

## [0.3.18] - 2026-08-14

> 一句话总结

### Added
- 

### Changed
- 

### Fixed
- 

## [0.3.17] - 2026-08-10

> 修复股票数据服务

### Added
- 修复股票数据服务

### Changed
- 修复股票数据服务

### Fixed
- 修复股票数据服务

## [0.3.16] - 2026-08-09

> 优化股票数据mcp服务

### Added
- 优化股票数据mcp服务

### Changed
- 优化股票数据mcp服务

### Fixed
- 优化股票数据mcp服务

## [0.3.15] - 2026-08-09

> 整合stock-datasource mcp服务

### Added
- 整合stock-datasource mcp服务

### Changed
- 整合stock-datasource mcp服务

### Fixed
- 整合stock-datasource mcp服务

## [0.3.13] - 2026-08-01

> 用户体系

### Added
- 用户体系

### Changed
- 用户体系

### Fixed
- 用户体系

## [0.3.12] - 2026-07-29

> Env设置

### Added
- Env设置

### Changed
- Env设置

### Fixed
- Env设置

## [0.3.11] - 2026-07-28

> 整合Git Installer

### Added
- 整合Git Installer

### Changed
- 整合Git Installer

### Fixed
- 整合Git Installer

## [0.3.10] - 2026-07-27

> 测试在线更新

### Added
- 测试在线更新

### Changed
- 测试在线更新

### Fixed
- 测试在线更新

## [0.3.9] - 2026-07-27

> 在线更新

### Added
- 在线更新

### Changed
- 在线更新

### Fixed
- 在线更新

## [0.3.7] - 2026-07-27

> 在线更新

### Added
- 在线更新

### Changed
- 在线更新

### Fixed
- 在线更新

## [0.3.6] - 2026-07-27

> 在线更新

### Added
- 在线更新

### Changed
- 在线更新

### Fixed
- 在线更新

## [0.3.5] - 2026-07-27

> 在线更新

### Added
- 在线更新

### Changed
- 在线更新

### Fixed
- 在线更新

## [0.3.4] - 2026-07-27

> HamunaAgent 0.3.4 杩涗竴姝ユ敹绱?R2 鍙戝竷閾捐矾锛氬皢 R2 妗跺悕銆丆SP / 鍗囩骇绔偣 / 杩愯鏃舵竻鍗曞熀鍧€绛?URL 鍏ㄩ儴鏀逛负鍙敱鐜鍙橀噺閰嶇疆 (`.env` / `R2_BUCKET` / `DOWNLOAD_BASE_URL` / `RUNTIME_SETS_BASE_URL` / `DOWNLOAD_HOST`)锛岃鑷儴缃?R2 鐨勭敤鎴锋棤闇€鏀规簮鐮佸嵆鍙垏璧?`download.agent.hamuna.club`銆傚悓鏃跺湪涓や釜鍙戝竷鑴氭湰閲屽姞鍏ョ増鏈彿涓€鑷存€?hard-fail锛岄伩鍏?`package.json` 涓?`tauri.conf.json` 婕傜Щ鏃堕潤榛樺彂鍑烘棫鐗堛€?

### Added

- **鍙厤缃?R2 妗跺悕**: `.env` 鏂板 `R2_BUCKET` (榛樿 `hamuna-releases`)锛宍publish_*` / `rollback_*` / `upload_qr_code` / `release.yml` 鍏ㄩ儴浠庣幆澧冨彉閲忚鍙栵紝涓嶅啀鍐欐 `r2:hamuna-releases/...`銆?
- **CSP 涓?Updater 绔偣 env 鍖?*: `tauri.conf.json` 鐨?CSP `connect-src` / `img-src` 涓?`plugins.updater.endpoints` 鏀圭敤 `${DOWNLOAD_BASE_URL:-https://download.agent.hamuna.club}` 鍗犱綅绗︼紝R2 鑷儴缃茬敤鎴峰彲閫氳繃 `DOWNLOAD_BASE_URL=https://<浣犵殑鍩熷悕>` 涓€閿垏璧般€?
- **Managed Codex Runtime 缂栬瘧鏈?env 鍖?*: `src-tauri/src/managed_codex.rs` 鐨?`RUNTIME_SETS_BASE_URL` / `DOWNLOAD_HOST` 鏀圭敤 `option_env!()`锛岄厤鍚?`src-tauri/build.rs` 鏂板鐨?`cargo:rerun-if-env-changed` 鎻愮ず锛屾瀯寤烘椂鏀?env 浼氱湡姝ｈЕ鍙戦噸缂栬瘧銆?
- **鐗堟湰鍙蜂竴鑷存€?hard-fail**: `publish_release.sh` / `publish_windows.ps1` 鍦ㄨ鍙?`tauri.conf.json` 鐨?`version` 鍚庣珛鍗冲姣?`package.json`锛屼笉涓€鑷寸洿鎺?`exit 1` 骞舵墦鍗颁慨澶嶅懡浠?(`npm run version` / `npm version patch`)锛屾潨缁?蹇樿璺?sync-version 灏?publish"鐨勫洖褰掋€?

### Changed

- **Bump**: 0.3.2 鈫?0.3.4 (`package.json` / `src-tauri/tauri.conf.json` / `src-tauri/Cargo.toml`)銆?

### Fixed

- **CSP `${DOWNLOAD_BASE_URL:-...}` 榛樿鍊肩己 `https://` schema**: 褰?`DOWNLOAD_BASE_URL` 琚樉寮忚涓哄畬鏁?URL 鏃讹紝鍘?fallback 鎷煎嚭 `https://https://...` (鍙?schema)銆侳allback 缁熶竴涓?`https://download.agent.hamuna.club`銆?

## [0.3.2] - 2026-07-23

> HamunaAgent 0.3.2 寮曞叆瀹屾暣 Theme System锛屽甫鏉ュ叓濂楀彲鍒囨崲涓婚骞剁粺涓€妗岄潰銆丼pace銆佺粓绔€佺紪杈戝櫒涓庢诞绐楄瑙夛紱Goal Mode 鏂板鍙獙璇佺殑缁撴潫鏉′欢锛孴eam Space Registered Agent 涔熷崌绾т负鐙珛鎵ц瀹炰緥銆傜増鏈悓鏃舵敹绱ф牳蹇?System Skill銆佷細璇濇仮澶嶃€侀厤缃竴鑷存€т笌 IM 娓犻亾杈圭晫銆?

### Added

- **瀹屾暣 Theme System 涓庡叓濂椾富棰?*锛氭柊澧?HamunaAgent Default銆丏efault Black銆丼age銆丆laude銆丩inear銆丳roof銆丆odex銆丷aycast锛屽彲鍒嗗埆閫夋嫨涓婚涓庤窡闅忕郴缁?/ 娴呰壊 / 娣辫壊澶栬锛涗富棰樹細涓€鑷磋鐩?Launcher銆丆hat銆丼ettings銆乀eam Space銆佺粓绔€丮onaco銆丮ermaid銆佷唬鐮侀珮浜€乄idget 涓庢诞绐椼€侱efault Black 鎴愪负鏂扮敤鎴蜂骇鍝侀粯璁わ紝鏄庣‘閫夋嫨杩囦富棰樼殑鐢ㄦ埛浠嶄繚鐣欒嚜宸辩殑閫夋嫨銆?
- **Goal Mode 鏀寔缁撴潫鏉′欢涓庤繘搴?*锛氬垱寤虹洰鏍囨椂鍙缃渶鏅氭埅姝㈡椂闂淬€佹渶澶ф墽琛屾鏁板拰 AI 鏄惁鍙互涓诲姩缁撴潫锛涚姸鎬佹爮涓?CLI 浼氬尯鍒嗗凡缁撶畻杞鍜屽綋鍓嶆墽琛岃疆娆★紝骞跺湪瑙﹀彂鏉′欢鏃剁簿纭仠姝㈠搴?Goal銆?
- **Team Space Registered Agent 鐙珛鎵ц瀹炰緥**锛氬悓涓€宸ヤ綔鍖哄彲浠ョ櫥璁板涓?Agent锛屾瘡涓疄渚嬫嫢鏈夎嚜宸辩殑鐩爣涓庢寚浠ゃ€佽闃呭拰鎶曢€?Session锛汣loud v2 鎶曢€掍細淇濇寔绮剧‘ Agent 韬唤锛屽苟鏀寔鏂版棫瀹㈡埛绔吋瀹规粴鍔ㄥ彂甯冦€?

### Changed

- **Space Agent 绠＄悊鏇寸洿鎺?*锛欰gent 璇︽儏鏀逛负缁熶竴缂栬緫鍣紝鐩爣涓庢寚浠ゅ墠缃紝璁㈤槄榛樿浣跨敤鏂颁細璇濆苟绠€鍖栧崟鏉¤闃呴厤缃紱寮圭獥閫傞厤杈冨皬瑙嗗彛锛屽悓涓€ workspace 鐨勫涓?Agent 涓嶅啀浜掔浉娣锋穯銆?
- **Space Issue 绛涢€夋洿瀹屾暣**锛氱姸鎬佺瓫閫夋敮鎸佹洿娓呮櫚鐨勫叏閮?/ 鏈畬鎴?/ 鍏蜂綋鐘舵€佸垏鎹紝骞跺湪 Space銆侀〉闈㈠拰閫€鍑鸿竟鐣屾纭繚鐣欐垨閲嶇疆閫夋嫨銆?
- **鏍稿績 System Skill 濮嬬粓鍙敤**锛歚hamuna-cli`銆乣hamuna-docs` 涓庝笁椤瑰彈绠?Memory Skill 琚爣璁颁负 Required锛屾棫閰嶇疆涓殑璇鐢ㄧ姸鎬佷細鑷姩娓呯悊锛屼骇鍝佽繍琛屽绾︿笉鍐嶅洜鐢ㄦ埛绾у紑鍏崇己澶便€?
- **Tab 涓婁笅鏂囨洿鏄撹鲸璁?*锛氫細璇濇爣棰樹細淇濈暀宸ヤ綔鍖鸿韩浠斤紝娲昏穬涓庨潪娲昏穬鏍囬銆佸伐浣滃尯鍜?Session 鍚嶇О褰㈡垚鏇寸ǔ瀹氱殑瑙嗚灞傜骇銆?

### Fixed

- **Theme 棣栧抚涓庡鏉傚唴瀹逛繚鎸佷竴鑷?*锛氫慨澶嶅師鐢熺獥鍙ｅ惎鍔ㄩ棯鑹层€佽繍琛屾椂 Token 涓?Tailwind utility 鑴辫妭銆佷富鎸夐挳瀵规瘮搴︺€佷唬鐮佸墠鏅€佺粓绔?/ 缂栬緫鍣?/ 鍥捐〃閰嶈壊鍙?Space 灞€閮ㄦ牱寮忎笉璺熼殢涓婚绛夐棶棰樸€?
- **Goal 鍋滄涓?Space 鎶曢€掔珵鎬佷慨澶?*锛欸oal 鎴銆佸彇娑堝拰鏈€澶ц疆娆′笉浼氬湪 lifecycle 閿佸唴鑷攣锛汚gent 绂佺敤銆佽繍琛屾ā寮忓垏鎹€両nstruction 鏇存柊涓庢壒閲忔姇閫掓寜瀹炰緥涓茶鏀跺彛锛岄伩鍏嶆棫璁剧疆瑕嗙洊鎴栨秷鎭繘鍏ラ敊璇?Session銆?
- **Agent 閰嶇疆涓庝細璇濇仮澶嶆洿鍙潬**锛欰gent 榛樿閰嶇疆涓?Project 鍏煎闀滃儚鍦ㄥ悓涓€浜嬪姟涓洿鏂板苟鍙洖婊氾紱macOS 鍙湪 WebKit 纭 renderer 杩涚▼缁堟鍚庢仮澶嶉〉闈紝鏅€氬敜閱掍笉鍐嶈 reload 涓㈠け鑽夌銆?
- **IM Bridge 涓嶅啀鍙戝嚭鏃犳硶鍥炵瓟鐨勭粨鏋勫寲鎻愰棶**锛歍elegram銆侀拤閽夊拰 OpenClaw Bridge 浼氱鐢ㄤ笉鍙楁敮鎸佺殑闃诲寮?`AskUserQuestion`锛屽師鐢熼涔﹀崱鐗囬€氶亾缁х画淇濈暀浜や簰鑳藉姏銆?
- **Debug 鏋勫缓鐗堟湰淇濇寔涓€鑷?*锛歮acOS / Windows 寮€鍙戞瀯寤轰細鏍￠獙 package銆乀auri 涓?Cargo 鐗堟湰锛岀湡瀹炴瀯寤哄け璐ヤ笉鍐嶈鍖呰鑴氭湰鍚炴帀銆?

---

## [0.3.1] - 2026-07-17

> HamunaAgent 0.3.1 鑱氱劍杩炵画瀵硅瘽涓庡伐鍏蜂綋楠岋細椋炰功 Bot 鐨勯暱鍥炲閲嶆柊娴佺晠鏇存柊锛孧CP 寮傚父涓嶅啀闃诲 AI 鍥炵瓟锛屾闈笌澶栭儴 Runtime 鐨勬椿璺冧細璇濇仮澶嶆洿鍙潬锛涘悓鏃跺崌绾ф枃浠剁紪杈戝拰鍛戒护鎵ц棰勮锛岃ˉ鍏呴€氱敤缃戠粶浠ｇ悊鑼冨洿锛屽苟鍔犲揩浣跨敤缁熻鍔犺浇銆?

### Added

- **Space CLI 鏀寔 Goal 鏌ヨ涓?Issue 鏇存柊**锛氬彲閫氳繃 `hamuna space goal list` 鍙戠幇褰撳墠 Agent 鍙敤鐨?Cloud Goal锛屽苟鏇存柊 Issue 鏍囬銆佹鏂囥€乭uman-only 灞炴€ф垨鎵€灞?Goal锛涙涔?Goal 浼氳鏄庣‘鎷掔粷锛岄伩鍏嶈鏇存柊銆?

### Changed

- **鏂囦欢缂栬緫涓庡懡浠ゆ墽琛岀粨鏋滄洿鏄撹**锛欵dit / Write 浣跨敤缁熶竴鐨勯€愯宸紓瑙嗗浘锛屽鏂囦欢淇敼鎷嗘垚鐙珛鍗＄墖锛汢ash 杈撳嚭鏀逛负绱у噾鐨勫彧璇荤粓绔褰曪紝闀垮唴瀹瑰拰澶ф枃浠剁户缁寜瀹夊叏涓婇檺娓愯繘灞曠ず銆?
- **缃戠粶浠ｇ悊鑼冨洿鍙互鍒嗗埆鎺у埗**锛氳嚜瀹氫箟浠ｇ悊鍙嫭绔嬮€夋嫨鈥滈€氱敤搴旂敤璇锋眰鈥濆拰鍏蜂綋妯″瀷 Provider锛屾敮鎸佸彧浠ｇ悊 Provider銆佸彧浠ｇ悊鏇存柊/Space/IM 绛夐€氱敤璇锋眰锛屾垨鍏ㄩ儴鍏抽棴搴旂敤浠ｇ悊骞剁户鎵跨郴缁熺綉缁溿€?
- **Space Issue 鍒楄〃榛樿鑱氱劍鏈畬鎴愪簨椤?*锛氶粯璁ゅ睍绀?open / todo / doing锛岄€夋嫨鈥滃叏閮ㄢ€濇椂浼氱湡姝ｅ寘鍚凡瀹屾垚 Issue锛汫oal 璺緞銆佽鎯呮鏂囥€佽瘎璁哄拰闄勪欢鐨勫眰绾т篃鏇存竻鏅般€?
- **浣跨敤缁熻鍒囨崲鏇村揩鏇寸ǔ瀹?*锛? / 30 / 60 澶╅€夋嫨浼氱粺涓€椹卞姩姹囨€汇€佽秼鍔垮拰妯″瀷鐢ㄩ噺琛紱鍒囨崲鏈熼棿淇濈暀褰撳墠缁撴灉骞舵樉绀哄眬閮ㄥ姞杞斤紝鍑忓皯閲嶅鎵弿 Session 绱㈠紩甯︽潵鐨勭瓑寰呫€?

### Fixed

- **椋炰功 Bot 闀垮洖澶嶆仮澶嶆祦鐣呮洿鏂?*锛氫慨澶嶆祦寮忛厤缃被鍨嬨€佸洖澶嶇敓鍛藉懆鏈熷拰閲嶅鏁存鏇存柊鐨勮亴璐ｉ敊浣嶏紝鐢?Channel 鎻掍欢缁熶竴璐熻矗娓叉煋涓庢敹灏撅紝鍑忓皯闀垮洖绛旈€愭笎鍙樻參浠ュ強缁撴潫鍚庝粛绛夊緟鏁板崄绉掔殑闂銆?
- **MCP 鏁呴殰涓嶅啀闃诲 AI 浠诲姟**锛氭柊浼氳瘽浼氱粰 MCP 涓€涓粺涓€銆佸彲閰嶇疆鐨勭煭棰勭儹绐楀彛锛涘伐鍏锋湭灏辩华銆侀壌鏉冨け璐ユ垨瓒呮椂鍚庯紝鍩虹 AI 浠嶄細缁х画鍥炵瓟銆傚悓涓€杩炵画 Session 涓嶅啀涓烘瘡鏉?IM 娑堟伅閲嶅鍚姩宸ュ叿鏈嶅姟銆?
- **娲昏穬浼氳瘽鎭㈠涓嶅啀涓㈠け娴佸紡灏鹃儴**锛氭闈㈠垏鎹㈠巻鍙叉垨杩斿洖姝ｅ湪鐢熸垚鐨勪細璇濇椂锛屼細浠ュ悓涓€浠?Session 蹇収琛旀帴鍚庣画瀹炴椂浜嬩欢锛屽噺灏戝唴瀹瑰€掗€€銆侀噸澶嶃€佺己娈靛拰铏氬亣 loading銆?
- **鍚庡彴浠诲姟涓庡畬鎴愭彁閱掍笉鍐嶄覆浼氳瘽**锛氫换鍔＄姸鎬併€佹湭璇昏鏍囥€佺郴缁熼€氱煡鍜屾繁閾炬帴鎸夌湡瀹?Session / turn 闅旂锛屽涓?Tab 鎴栬嚜鍔ㄥ寲骞惰鏃朵笉浼氫簰鐩歌鐩栥€?
- **闀挎帹鐞嗘ā鍨嬩笉鍐嶈闈欓粯鏈熻鍒や负鏂祦**锛歄penAI 鍏煎 Bridge 涓嶄細鍥犱负鎺ㄧ悊闃舵鏆傛椂娌℃湁姝ｆ枃 token 鑰屽湪 60 绉掑悗涓锛岀湡姝ｇ殑鍙栨秷銆佷紶杈撻敊璇拰涓婂眰瓒呮椂浠嶇劧鏈夋晥銆?
- **MCP OAuth 鍒锋柊閬垮厤澶氫細璇濈珵浜?*锛氫富鍔ㄥ埛鏂扮敱鍗曚竴鍏ㄥ眬杩涚▼璐熻矗锛屽苟闃叉杈冩棭鐨勫埛鏂板搷搴旇鐩栫敤鎴峰垰瀹屾垚鐨勯噸鏂版巿鏉冩垨娉ㄩ攢銆?

---

## [0.3.0] - 2026-07-14

> HamunaAgent 0.3.0 鏄竴娆￠噸瑕佺増鏈崌绾э細鏂板鍙寔缁帹杩涢暱鏈熺洰鏍囩殑 Goal Mode锛屽苟鎶?Team Space 浣滀负瀹為獙瀹ゅ姛鑳芥寮忓紑鏀撅紱鍚屾椂鍔犲叆 Grok 璁㈤槄鐧诲綍銆佺粺涓€浠诲姟涓庡畾鏃惰嚜鍔ㄥ寲銆侀暱鏈熻蹇嗙淮鎶ゅ崌绾э紝浠ュ強鏇撮『婊戠殑 Managed Codex Runtime 鏇存柊浣撻獙銆?

### Added

- **Goal Mode 闀挎湡鐩爣妯″紡**锛氬湪 Chat 鎴?Launcher 浣跨敤 `/goal` 鍗冲彲璁╁綋鍓嶄細璇濆洿缁曚竴涓洰鏍囨寔缁伐浣滐紝鏀寔鏆傚仠銆佹仮澶嶃€佸彇娑堛€佸畬鎴愪笌闃诲鐘舵€侊紝骞跺湪鐘舵€佹爮姹囨€绘墽琛岃疆娆°€佽€楁椂鍜?Token锛涘悓涓€鐩爣涔熻兘寤剁画鍒板搴旂殑 IM / Agent Channel 浼氳瘽銆?
- **Team Space 杩涘叆瀹為獙瀹ゅ姛鑳?*锛氬彲鍦ㄣ€岃缃?鈫?鍏充簬&鍙嶉 鈫?瀹為獙瀹ゃ€嶅紑鍚?Team Space锛屼綋楠屽洟闃熸垚鍛樺崗浣溿€佸垎灞?Goal銆両ssue 鎸囨淳涓庤棰嗐€佽瘎璁哄拰闄勪欢銆佸叡浜?Skill銆丷egistered Agent 宸ヤ綔娴侊紝浠ュ強 Space 濂楅涓庨厤棰濆睍绀恒€?
- **Grok 璁㈤槄 Provider**锛氭柊澧?Grok 璁㈤槄鐧诲綍鍏ュ彛锛屽彲閫氳繃 xAI OAuth 浣跨敤璁㈤槄棰濆害锛屽苟鍦ㄨ缃腑瀹屾垚鐧诲綍銆侀獙璇佸拰娉ㄩ攢锛屾棤闇€鎶婅闂护鐗屽啓鍏ユ櫘閫?Provider 閰嶇疆銆?

### Changed

- **浠诲姟涓庡畾鏃惰嚜鍔ㄥ寲缁熶竴**锛歍ask Center 鐜板湪鏄换鍔¤韩浠姐€佽皟搴﹀拰鎵ц鐘舵€佺殑缁熶竴鏉ユ簮锛涘師鏈?Cron 鍛戒护缁х画鍙敤锛岀珛鍗虫墽琛屼笉浼氭敼鍙樺懆鏈熶换鍔＄殑涓嬩竴娆¤鍒掓椂闂淬€傛棫 At / Every / Cron 瀹氭椂浠诲姟浼氬湪鍗囩骇鍚庤嚜鍔ㄨ縼绉伙紱鏃?Loop 涓嶄細鑷姩杞崲涓?Goal锛岄渶鍦ㄥ搴斾細璇濅腑浣跨敤 `/goal` 閲嶆柊鍒涘缓銆?
- **闀挎湡璁板繂缁存姢鏇磋嚜鐒?*锛氳蹇嗘暣鐞嗐€佽繘鍖栧拰鑷姩鏇存柊鏀逛负闅愯棌鐨勭郴缁熺淮鎶や换鍔★紝骞堕€氳繃瀹樻柟 Memory Update Skill 鎵ц锛涙櫘閫氫换鍔″垪琛ㄦ洿娓呯埥锛屽凡鏈夊伐浣滃尯涔熶笉鍐嶅己鍒朵緷璧栬嚜瀹氫箟鏇存柊瑙勫垯鏂囦欢銆?
- **Managed Codex Runtime 鏃犳劅鍗囩骇**锛氭柊鐗堟湰涓嬭浇鏈熼棿缁х画浣跨敤宸查獙璇佺殑 Runtime锛屼笉浼氫腑鏂椿璺冧細璇濓紱璁剧疆椤典細灞曠ず妫€鏌ャ€佷笅杞藉拰鍙敤鐘舵€侊紝骞跺寮轰唬鐞嗙綉缁滀笌 Windows 绛惧悕杞崲涓嬬殑瀹夎鎭㈠鑳藉姏銆?
- **Space 鍗忎綔娴佺▼鏇村畬鏁?*锛氬鍔犲ご鍍忛璁俱€佷簯绔椁愭潈鐩娿€両ssue 缁忓姙浜哄拰璺熻繘鎶曢€併€侀檮浠惰崏绋垮綊灞炪€丼kill 鏉ユ簮涓庢枃浠舵爲锛屽苟浼樺寲鎴愬憳閭€璇枫€丄gent 璁剧疆銆佸伐浣滃尯鍒囨崲鍜屼簯绔繛鎺ヨ疆璇€?

### Fixed

- **浼氳瘽涓庡閮?Runtime 鏇寸ǔ瀹?*锛氫慨澶?SDK resume anchor 杩囨湡銆侀鐑?Session 棣栬疆鍙戦€併€丆odex 鎭㈠鍥炲悎銆佽繛缁彂閫佹皵娉°€佹敞鍏ヤ换鍔＄粨鏋滃拰鑷姩鏍囬绛夐棶棰橈紝鍑忓皯鍘嗗彶浼氳瘽涓插啓銆佺┖杞垨閿欒鏄剧ず宸插畬鎴愮殑鎯呭喌銆?
- **鑷姩鍖栧仠姝笌鎶曢€佹洿鍙潬**锛欸oal銆乀ask銆丆ron 鍜?IM heartbeat 浼氭寜绮剧‘浼氳瘽涓庢墽琛岃疆娆″畬鎴愬仠姝€佹仮澶嶅拰缁撴灉鎶曢€侊紝闄嶄綆鏃ф墽琛岀粨鏋滆鐩栨柊浠诲姟鎴栨秷鎭姇閿?Channel 鐨勯闄┿€?
- **宸ヤ綔鍖烘枃浠朵笌闄勪欢鏇村畨鍏?*锛氭枃浠惰闂拰 Space 闄勪欢鍐欏叆浼氶敋瀹氬凡楠岃瘉鐨勭洰褰曞彞鏌勶紝鎶靛尽绗﹀彿閾炬帴銆佺洰褰曟浛鎹㈠拰 Windows reparse point 寮曞彂鐨勮秺鐣岃闂€?
- **Chat 涓庡伐浣滃尯娴忚缁嗚妭淇**锛氬寮犵矘璐村浘鐗囦細淇濇寔鍚勮嚜棰勮锛涘伐浣滃尯鏍戝湪棰勮甯冨眬涓繚鎸佸彲瑙侊紝骞舵柊澧炴姌鍙犳帶鍒躲€佸畬鏁存枃浠跺悕鎻愮ず鍜屾洿鍚堥€傜殑鍝嶅簲寮忔柇鐐广€?

---

## [0.2.49] - 2026-07-07

> 鏈増鎵╁睍 Agent 闀挎湡璁板繂銆乀eam Space 鍗忎綔鍜?IM 娓犻亾浜や簰锛欰gent 鍙畾鏈熸暣鐞?杩涘寲闀挎湡璁板繂锛汼pace 澧炲姞涓汉璧勬枡銆佹垚鍛樿缃€丼kill 鍙戝竷鍘嗗彶鍜?Issue 鎶曢€佷綋楠岋紱椋炰功绛夋笭閬撳彲浠ョ敤鍘熺敓鍗＄墖鍚戠敤鎴疯拷闂€侽penAI 鍏煎妗ャ€佷細璇濊崏绋垮彲瑙佹€с€佸悗鍙板瓙 Agent 鐘舵€佸拰 Skill 瀹夎瀹夊叏鎬т篃鍋氫簡绋冲畾鎬т慨澶嶃€?

### Added

- **Agent 闀挎湡璁板繂杩涘寲**锛欰gent 璁剧疆涓柊澧為暱鏈熻蹇嗚繘鍖栬兘鍔涳紝鍙畾鏈熸暣鐞嗙敤鎴疯蹇嗐€佽鍒欏拰鑷垜鏀硅繘绱犳潗锛岃闀挎湡杩愯鐨?Agent 鏇村鏄撲繚鎸佽繛缁€с€?
- **Team Space 鍗忎綔鑳藉姏琛ラ綈**锛歋pace 澧炲姞涓汉璧勬枡澶村儚銆佹垚鍛樹笌閰嶉璁剧疆銆丼kill 鍙戝竷鍘嗗彶銆佹枃浠跺す鏉ユ簮鍙戝竷锛屼互鍙婃洿缁撴瀯鍖栫殑 Issue 鎶曢€佹彁绀恒€?
- **IM 娓犻亾杩介棶鍗＄墖**锛氶涔︽笭閬撴敮鎸?`AskUserQuestion` 鍘熺敓浜や簰鍗＄墖锛孉I 鍦ㄩ渶瑕佺敤鎴风‘璁ゆ垨琛ュ厖淇℃伅鏃跺彲浠ュ湪鑱婂ぉ閲岀洿鎺ュ彂璧烽棶棰樸€?
- **Prompt Writer 浣滀负绯荤粺 Skill 鏇存柊**锛氬唴缃?prompt-writer 浼氶殢搴旂敤鏇存柊鍚屾锛屽凡鏈夊畨瑁呬篃鑳借幏寰楁柊鐨勬彁绀鸿瘝鍐欎綔鏂规硶璁哄唴瀹广€?

### Changed

- **OpenAI 鍏煎妗?prompt cache 鏇寸ǔ瀹?*锛歊esponses 鍜?Chat Completions 璺緞閮戒細淇濈暀 prompt cache 浜插拰淇℃伅锛屽噺灏戝吋瀹?Provider 涓嬮暱涓婁笅鏂囬噸澶嶈姹傜殑鎴愭湰銆?
- **鑷姩鍖栦細璇濇洿灏戝共鎵板巻鍙?*锛氶鏌ヨ runtime 鑽夌鍜岀函闅愯棌 system reminder 涓嶅啀姹℃煋鏅€氫細璇濆巻鍙层€佹悳绱㈠拰鐢ㄦ埛姘旀场灞曠ず銆?
- **鍚庡彴瀛?Agent 鐘舵€佹洿鍙**锛氶粯璁ゅ悗鍙版墽琛岀殑瀛?Agent / 浠诲姟鐘舵€佷細鏇寸ǔ瀹氬湴鍑虹幇鍦ㄤ换鍔′腑蹇冨拰娑堟伅娴佷腑锛屽噺灏戔€滃悗鍙板湪璺戜絾鐣岄潰娌″弽棣堚€濈殑鎯呭喌銆?

### Fixed

- **Agent Channel heartbeat / cron 鎶曢€佷笉鍐嶄覆绉佽亰**锛歨eartbeat銆佹墜鍔ㄥ敜閱掑拰瀹氭椂浠诲姟缁撴灉浼氱粦瀹氬埌褰撳墠鏈夋晥绉佽亰鐩爣锛屼笉浼氳鎶曞埌鍏跺畠绉佽亰鎴栫兢鑱娿€?
- **IM 杩介棶鑳藉姏鎸夋笭閬撴纭檷绾?*锛氫笉鏀寔鍘熺敓鍗＄墖鐨勬笭閬撲細绂佺敤妗岄潰-only 杩介棶鑳藉姏锛岄伩鍏?AI 鍙戝嚭鐢ㄦ埛鏃犳硶鍝嶅簲鐨勪氦浜掋€?
- **Space Skill 鍙戝竷鏇村畨鍏ㄥ彲闈?*锛氱洿杩炲帇缂╁寘涓嬭浇鏀逛负 HTTPS-only锛屽苟鎷︽埅绉佺綉/鍥炵幆鍦板潃鍜?DNS rebinding锛沀RL 鍙戝竷浜х敓鐨勪复鏃跺寘涔熶細鍙婃椂娓呯悊銆?
- **Space 涓庤缃〉缁嗚妭淇**锛氫慨澶?Space slug 鍐茬獊鎻愮ず銆佸ご鍍忔覆鏌撱€佹垚鍛樿〃鍗曘€佽缃〉甯冨眬鍜岄厤棰濋敊璇鐞嗙瓑闂銆?
- **妗岄潰杈撳叆浣撻獙淇**锛氬叧闂?macOS 绯荤粺鏂囨湰绾犻敊寮圭獥骞叉壈锛屽苟淇宓屽妯悜婊氬姩鍖哄煙涓?Tab 婊戝姩鎵嬪娍鐨勫啿绐併€?

---

## [0.2.48] - 2026-07-05

> 鏈増淇 Anthropic 璁㈤槄鐧诲綍鍦ㄦ柊鐗?Claude SDK 涓嬫棤娉曠湡姝ｅ鐢ㄦ湰鏈?OAuth 鐨勯棶棰橈細HamunaAgent 浼氭妸璁㈤槄璐﹀彿浜ゅ洖 Claude Code 鍘熺敓鍑嵁绯荤粺绠＄悊锛屽悓鏃堕伩鍏嶇涓夋柟 API Provider 鐜姹℃煋璁㈤槄鏍￠獙銆?

### Fixed

- **Anthropic 璁㈤槄鐧诲綍鎭㈠鍙敤**锛氬畬鎴愬畼鏂圭櫥褰曞悗锛孒amunaAgent 浼氬鐢ㄦ湰鏈?Claude Code/妗岄潰绔殑璁㈤槄鍑嵁锛屼笉鍐嶅洜涓洪澶栨帴绠?OAuth token 鎴栭敊璇敞鍏?provider env 瀵艰嚧楠岃瘉澶辫触銆?
- **璁㈤槄楠岃瘉涓嶅啀涓插埌绗笁鏂?Provider**锛氬湪褰撳墠浼氳瘽浣跨敤绗笁鏂?API Provider 鏃讹紝璁剧疆椤电殑 Anthropic 璁㈤槄楠岃瘉浼氭樉寮忓垏鍒板畼鏂硅闃呰韩浠斤紝閬垮厤璇甫 `ANTHROPIC_BASE_URL` / `ANTHROPIC_API_KEY`銆?
- **鐧诲綍澶辫触鏃跺彲鎵嬪姩缁х画**锛氬綋娴忚鍣ㄥ洖璺虫湭鑳借嚜鍔ㄥ畬鎴愭椂锛岃缃〉鏀寔绮樿创瀹樻柟鐧诲綍杈撳嚭鐨勬巿鏉冪爜缁х画楠岃瘉锛屽噺灏戝崱鍦ㄧ櫥褰曟祦绋嬩腑鐨勬儏鍐点€?

---

## [0.2.47] - 2026-07-04

> 鏈増淇 Claude 璁㈤槄鐧诲綍鍚庣殑鐘舵€佹牎楠岄棶棰橈細鐧诲綍绐楀彛瀹屾垚 OAuth 鍚庯紝璁剧疆椤典細缁х画鐢ㄧ湡瀹?Claude SDK 璇锋眰纭璁㈤槄鏄惁鍙敤锛涘鏋滀粛鐒惰繃鏈熸垨涓嶅彲鐢紝浼氱洿鎺ュ睍绀哄簳灞傜湡瀹為敊璇紝閬垮厤璇樉绀衡€滅櫥褰曟垚鍔熲€濄€?

### Fixed

- **Claude 璁㈤槄鐧诲綍鐘舵€佹洿鍑嗙‘**锛氱偣鍑荤櫥褰曞苟瀹屾垚娴忚鍣?OAuth 鍚庯紝HamunaAgent 涓嶅啀鍙牴鎹?OAuth 瀹屾垚鐘舵€佸垽鏂垚鍔燂紝鑰屾槸浠ュ疄闄呰闃呴獙璇佺粨鏋滀负鍑嗭紱楠岃瘉澶辫触鏃朵笉浼氱紦瀛樻垚闃诲鍚庣画閲嶈瘯鐨勭姸鎬併€?
- **Claude 璁㈤槄閿欒淇℃伅鏇存竻妤?*锛氳缃〉绾㈣壊閿欒鎻愮ず浼氬睍绀?SDK 杩斿洖鐨勭湡瀹?detail锛屼究浜庡尯鍒嗙櫥褰曡繃鏈熴€佹潈闄愪笉瓒炽€佺綉缁滈敊璇瓑鍘熷洜銆?
- **Space Issue 璇︽儏鎶藉眽鏄剧ず浼樺寲**锛氬姞瀹?Issue 璇︽儏鎶藉眽锛岄暱鍐呭鏌ョ湅鏃舵洿鑸掑睍銆?

---

## [0.2.46] - 2026-07-04

> 鏈増鑱氱劍闀垮璇濅綋楠屻€佺綉缁滀唬鐞嗘帶鍒跺拰鍚姩椤垫€ц兘锛欳hat 闀垮垪琛ㄦ粴鍔ㄤ笌搴曢儴鐘舵€佹洿绋冲畾锛涚綉缁滀唬鐞嗗彲浠ユ寜渚涘簲鍟嗛€夋嫨閫傜敤鑼冨洿锛汱auncher 鍘嗗彶瀵硅瘽棣栨鍔犺浇鏇村揩銆傛闈㈠疇鐗╄祫婧愬鍏ャ€丳rovider 閲嶈瘯鍜屾瀯寤虹幆澧冩牎楠屼篃鍋氫簡绋冲畾鎬т慨澶嶃€?

### Added

- **缃戠粶浠ｇ悊鏀寔鎸変緵搴斿晢閫夋嫨**锛歋ettings 鐨勭綉缁滀唬鐞嗗彲浠ラ€夋嫨銆屽叏閮ㄤ緵搴斿晢銆嶆垨鑷畾涔変緵搴斿晢鑼冨洿锛涙湭閫変腑鐨勪緵搴斿晢涓嶄細娉ㄥ叆 HamunaAgent 浠ｇ悊锛屼絾浠嶄繚鐣欑郴缁熶唬鐞嗐€乀UN 鎴栧惎鍔ㄧ幆澧冧腑鐨勯粯璁ょ綉缁滆涓恒€?
- **Agent 宸ヤ綔鍖哄綊妗ｈ兘鍔?*锛氫笉甯哥敤鐨?Agent 宸ヤ綔鍖哄彲浠ュ綊妗ｏ紝Launcher 鍜岀鐞嗗叆鍙ｄ細鏇存竻妤氬湴鍖哄垎娲昏穬宸ヤ綔鍖轰笌宸插綊妗ｅ伐浣滃尯銆?
- **Runtime 璇婃柇淇℃伅鏇村畬鏁?*锛氶敊璇í骞呭拰璇婃柇鍏ュ彛琛ュ厖鏇村鐜銆佷唬鐞嗗拰 Runtime 绾跨储锛屼究浜庢帓鏌ユ湰鏈?Provider / CLI 杩炴帴闂銆?

### Changed

- **Chat 闀垮璇濇粴鍔ㄦ洿绋?*锛氶噸鏁磋櫄鎷熷垪琛ㄧ殑琛岄珮浼扮畻銆佸簳閮ㄧ姸鎬佸拰 composer 楂樺害鍙樺寲澶勭悊锛岄暱瀵硅瘽銆佹祦寮忚緭鍑哄拰宸ュ叿鍗＄墖灞曞紑鏃舵洿灏戣烦鍔ㄦ垨鍗″湪閿欒浣嶇疆銆?
- **Launcher 鍘嗗彶鍒楄〃鍔犺浇鏇村揩**锛氬巻鍙蹭細璇?metadata 鏀逛负浼樺厛璧?Rust 鏈湴璇诲彇锛屽苟鎶婂巻鍙插垪琛ㄥ姞杞界姸鎬佷粠浠诲姟涓績鍏跺畠鏁版嵁婧愪腑鎷嗗紑锛岄娆℃墦寮€鏃朵笉鍐嶈鍏ㄥ眬 Sidecar 鎴栨參浠诲姟鏁版嵁鎷栦綇銆?
- **Claude Agent SDK 鍗囩骇鍒?0.3.199**锛氬悓姝ラ€傞厤鏂扮増 SDK锛屽苟琛ラ綈鏋勫缓鏃跺 SDK native package 鐨勬牎楠屻€?

### Fixed

- **Windows 妗岄潰瀹犵墿璧勬簮瀵煎叆淇**锛氶€氳繃閾炬帴鎴栧帇缂╁寘瀵煎叆鐨勬闈㈠疇鐗╄祫婧愯兘姝ｇ‘鍔犺浇锛屼笉鍐嶅洖閫€鎴愰粯璁ゅ渾鐞冨浘鏍囥€?
- **Provider 鐭枃鏈敊璇噸璇曟洿鍙潬**锛氫笂娓稿苟鍙戦檺鍒躲€佷复鏃堕檺娴佺瓑浠ユ枃鏈舰寮忚繑鍥炵殑鐬椂閿欒浼氳璇嗗埆骞舵寜杈圭晫閲嶈瘯锛屽噺灏戔€滅湅浼兼垚鍔熶絾鍙繑鍥為敊璇枃鏈€濈殑鎯呭喌銆?
- **缃戠粶浠ｇ悊鍒囨崲鏇村彲闈?*锛氳嚜瀹氫箟渚涘簲鍟嗕唬鐞嗕笉浼氳鐩栨湭閫変腑渚涘簲鍟嗙殑绯荤粺浠ｇ悊琛屼负锛涘揩閫熷垏鎹?SOCKS5 / HTTP / 鍏抽棴浠ｇ悊鏃朵篃浼氭竻鐞嗚繃鏈?bridge锛岄伩鍏嶆畫鐣欎唬鐞嗙姸鎬併€?
- **鍘嗗彶瀵硅瘽鏄剧ず鍋忓ソ鏇寸ǔ瀹?*锛氬巻鍙插垪琛ㄧ殑鍙鎬ф帶鍒朵細璁颁綇鐢ㄦ埛閫夋嫨锛屽噺灏戦噸鏂版墦寮€ Launcher 鍚庤繃婊ょ姸鎬佸洖閫€銆?
- **Claude SDK 鍖呮牎楠屾洿绋?*锛歮acOS / Windows 寮€鍙戝拰瀹夎鑴氭湰浼氭彁鍓嶆牎楠?Claude SDK native package锛屽噺灏戞瀯寤哄悗鎵嶅彂鐜?runtime 鍖呯己澶辨垨骞冲彴鍖呭紓甯哥殑闂銆?

---

## [0.2.45] - 2026-07-02

> 鏈増鑱氱劍浼氳瘽鏉ユ簮褰掑洜銆佸悗鍙伴€氱煡鍜?IM / Agent Channel 绋冲畾鎬э細鍘嗗彶鍒楄〃榛樿鏀惰捣鑷姩鍖栦細璇濓紝鍚庡彴瀹屾垚鎻愰啋浼氳惤鍒版纭細璇濓紱寰俊绛?Channel 鐨?`/new`銆乣/restart` 涓庢仮澶嶄細璇濅笉鍐嶅洜 metadata 涓㈠け澶辫触銆俶acOS 鎮诞鐞冪殑杈撳叆鑱氱劍鍜屽閮ㄧ偣鍑诲叧闂篃鏇寸鍚堢郴缁熶氦浜掗鏈熴€?

### Added

- **浼氳瘽鏉ユ簮褰掑洜**锛氭柊浼氳瘽銆佸巻鍙叉墦寮€鍜?AI 鍥炲悎瀹屾垚浜嬩欢浼氳褰曠ǔ瀹氱殑 `origin` 涓?`runtime_source`锛屽尯鍒嗘闈€佹偓娴悆銆佸畾鏃朵换鍔°€乀ask run銆両M / Agent Channel 鍜?managed Codex 绛夋潵婧愶紝渚夸簬鍚庣画鍘嗗彶杩囨护涓庝娇鐢ㄩ噺缁熻銆?
- **浼氳瘽绾ф湭璇绘彁閱?*锛氬悗鍙颁换鍔℃垨浼氳瘽瀹屾垚鍚庯紝鍘嗗彶鍒楄〃鍜?Launcher 鍙虫爮浼氬湪瀵瑰簲浼氳瘽涓婃樉绀哄急鏈鏍囪锛孌ock / 鑿滃崟鏍忚鏍囦笌妯箙閫氱煡淇濇寔鍚屼竴鐩爣浼氳瘽銆?

### Changed

- **鍘嗗彶鍒楄〃榛樿鏇存竻鐖?*锛氬畾鏃朵换鍔″拰 Task run 浜х敓鐨勮嚜鍔ㄥ寲浼氳瘽榛樿浠庢櫘閫氬巻鍙插垪琛ㄤ腑鏀惰捣锛屽苟鎻愪緵鏄剧ず鑷姩鍖栦細璇濈殑鍏ュ彛锛屽噺灏戝懆鏈熶换鍔″埛灞忋€?
- **Runtime 缁熻鎸夎韩浠藉尯鍒?*锛欳odex 璁㈤槄 Provider 鍜岀敤鎴疯嚜琛屽畨瑁呯殑 Codex CLI 涓嶅啀鍙寜 `runtime=codex` 娣峰湪涓€璧风粺璁★紝managed Provider 浼氫繚鐣欒嚜宸辩殑 runtime source銆?

### Fixed

- **寰俊 / Agent Channel 鎭㈠浼氳瘽鏇寸ǔ**锛氭仮澶嶅凡鏈夋笭閬撲細璇濄€佹墽琛?`/new` 鎴?`/restart` 鏃讹紝浼氳ˉ榻愬苟淇濈暀浼氳瘽 metadata锛屼笉鍐嶅嚭鐜?鈥渟ession not found in sessions.json鈥?鎴?鈥渟ession metadata disappeared before first user turn鈥濄€?
- **鍚庡彴閫氱煡涓嶅啀涓蹭細璇?*锛氬悗鍙?completion銆佸畾鏃朵换鍔″拰浠诲姟涓績閫氱煡浼氭竻鐞嗗拰鐐瑰嚮鍒版纭?session锛屽噺灏戞棫浼氳瘽瑙掓爣娈嬬暀鎴栫偣鍑婚€氱煡鎵撳紑閿欒浼氳瘽鐨勯棶棰樸€?
- **macOS 鎮诞鐞冭緭鍏ヤ笌鍏抽棴琛屼负淇**锛氱偣鍑绘偓娴悆灞曞紑瀹炲績绐楀彛鍚庝細鐩存帴鑱氱劍杈撳叆妗嗭紱棣栨澶栭儴鐐瑰嚮鍙叧闂偓娴獥锛屼笉浼氬悓鏃舵縺娲绘垨鐐瑰嚮搴曞眰搴旂敤锛涚偣鍑昏緭鍏ユ涓嶅啀琚鍒や负澶栭儴鐐瑰嚮瀵艰嚧绐楀彛鍏抽棴銆?

---

## [0.2.44] - 2026-07-01

> 鏈増鑱氱劍 Codex 璁㈤槄 Runtime 鐨勪細璇濈ǔ瀹氭€с€佹潈闄愬鎵逛綋楠屽拰鍚庡彴閫氱煡涓€鑷存€э細鍘嗗彶浼氳瘽涓庢柊瀵硅瘽涓嶅啀涓插啓锛屽涓潈闄愯姹備細鎸夐槦鍒楅€愪釜澶勭悊锛汭M / Agent Channel 榛樿浣跨敤鏃犱汉鍊煎畧鏉冮檺锛屽苟淇涓枃鏂囦欢鍚嶅湪娓犻亾鍙戦€佹椂涔辩爜鐨勯棶棰樸€俉indows 鏇存柊瀹夎涔熸洿绋炽€?

### Added

- **Codex 鏉冮檺瀹℃壒闃熷垪**锛欳odex 涓€娆℃€у彂鍑哄鏉?Shell / 鏂囦欢 / 琛ㄥ崟瀹℃壒鏃讹紝鍓嶇浼氶€愪釜灞曠ず骞舵爣娉ㄨ繘搴︼紝閬垮厤澶氫釜鏉冮檺璇锋眰浜掔浉瑕嗙洊瀵艰嚧椤甸潰鍍忓崱浣忎竴鏍风瓑寰呫€?
- **鍚庡彴瀹屾垚瑙掓爣鎻愰啋**锛氬悗鍙颁换鍔″畬鎴愬悗浼氬悓姝ユ洿鏂?Dock 涓?macOS 鑿滃崟鏍忕姸鎬侀」鐨勬湭璇绘暟閲忥紝骞跺湪鐢ㄦ埛鍥炲埌浠诲姟涓績鍚庢竻鐞嗭紝鍜屾í骞呴€氱煡淇濇寔涓€鑷淬€?

### Changed

- **IM / Agent Channel 榛樿鑷富鎵ц**锛氶涔︺€佸井淇＄瓑 Channel 鍦ㄦ湭鏄惧紡閰嶇疆鏉冮檺瑕嗙洊鏃讹紝浼氭寜褰撳墠 runtime 浣跨敤鏈€澶ц嚜涓绘潈闄愶紱妗岄潰 Agent 鐨勯粯璁ゆ潈闄愪笉浼氶潤榛橀檷浣庢棤浜哄€煎畧 Channel銆?
- **Windows 鏇存柊瀹夎鏇翠繚瀹?*锛歐indows 鐐瑰嚮瀹夎鏇存柊鍓嶏紝浼氬厛鍋?IM銆丄gent銆乀erminal銆丅rowser 鍜?Sidecar锛屽苟纭鍏抽敭杩涚▼涓庢枃浠堕攣閲婃斁鍚庡啀杩涘叆瀹夎鍣紝鍑忓皯鏇存柊鏃惰娈嬬暀杩涚▼鍗′綇鐨勬儏鍐点€?

### Fixed

- **Codex 鏂板璇濆拰鍘嗗彶鍒囨崲涓嶅啀涓茬嚎**锛欳odex 璁㈤槄浼氳瘽鍦ㄦ柊寤恒€佹仮澶嶃€佸巻鍙蹭簰鍒囧拰涓嶅悓 runtime identity 涔嬮棿鍒囨崲鏃讹紝浼氭纭殧绂?sidecar 涓?runtime session锛岄伩鍏嶆秷鎭啓鍏ユ棫浼氳瘽銆佸垏鎹㈡棤鍝嶅簲鎴栧嚭鐜?append-only history 鎶ラ敊銆?
- **Codex 鏉冮檺寮圭獥涓嶅啀涓㈠け**锛欳odex Runtime 鐨?Shell銆佹枃浠朵慨鏀广€佺敤鎴疯緭鍏ュ拰 MCP elicitation 绛夋潈闄愬崗璁兘鎺ュ埌缁熶竴鍓嶇瀹℃壒閫氶亾锛屽苟鎸?session scope 杩囨护鏃т簨浠讹紝鍑忓皯鍘嗗彶鍒囨崲鍚庡脊閿欎細璇濇垨涓嶅脊鐨勯棶棰樸€?
- **Channel 鍙戦€佷腑鏂囨枃浠跺悕涓嶅啀涔辩爜**锛歄penClaw / 寰俊 / 椋炰功绛?Channel 鍙戦€佹枃浠舵椂淇濈暀 UTF-8 灞曠ず鍚嶏紝鍚屾椂娓呯悊璺ㄥ钩鍙伴潪娉曞瓧绗︼紝淇濊瘉 macOS 涓?Windows 閮借兘绋冲畾钀界洏鍜屼笂浼犮€?
- **鑷畾涔夋ā鍨嬫坊鍔犲叆鍙ｆ洿绋?*锛氫粠妯″瀷閫夋嫨鍣ㄦ坊鍔犺嚜瀹氫箟妯″瀷鏃朵細鍏堟墦寮€姝ｇ‘璁剧疆闈㈡澘锛岄伩鍏嶅叆鍙ｅけ鏁堟垨琛ㄥ崟鐘舵€侀敊浣嶃€?

---

## [0.2.43] - 2026-06-30

> 鏈増缁х画鏀剁揣 Codex 璁㈤槄 Provider 涓庡閮?Runtime 鐨勮韩浠借竟鐣岋細Codex 浼氳瘽鍙互璇诲彇 HamunaAgent 鐢ㄦ埛 Skills锛岃闃呭瀷 Codex 鍦?Chat銆佷换鍔°€佸畾鏃朵换鍔″拰 IM / Agent Channel 涓洿绋冲畾鍦颁繚鎸佸彈绠¤韩浠斤紱鍚屾椂淇 Windows 涓?managed Codex 瀹夎銆佹ā鍨嬭В鏋愬拰鏈湴鎻掍欢璺緞鐩稿叧闂锛屽苟琛ラ綈鑻ュ共鑿滃崟涓庡巻鍙叉搷浣滅粏鑺傘€?

### Added

- **Codex 浼氳瘽鍙娇鐢?HamunaAgent 鐢ㄦ埛 Skills**锛氬惎鐢ㄧ殑鐢ㄦ埛绾?Skills 浼氬悓姝ュ埌宸ヤ綔鍖哄苟娉ㄥ叆 Codex Runtime锛孋odex 璁㈤槄鍜岀郴缁?Codex CLI 閮借兘鍙戠幇鍚屼竴濂楀伐浣滃尯 Skills銆?

### Fixed

- **Codex 璁㈤槄 Provider 韬唤鏇寸ǔ瀹?*锛歮anaged Codex 涓嶅啀鍦ㄥ巻鍙蹭細璇濄€両M / Agent Channel銆乭eartbeat 鎴?`/model` 鍞ら啋璺緞涓€€鍥炵郴缁?Codex CLI锛涜繍琛屾椂鍒囨崲鍜屼細璇濆喕缁撲細淇濈暀瀹屾暣 runtime source 涓?provider identity銆?
- **Windows managed Codex 鏇村彲闈?*锛氬畨瑁呭寘鏍￠獙銆佸畨瑁呭厓鏁版嵁銆佹棫 metadata 涓嬬殑妯″瀷瑙ｆ瀽鍜?spawn 鍖呰鍦?Windows 涓婃洿绋筹紝鍑忓皯涓嬭浇瀹屾垚鍚庣姸鎬佷笉涓€鑷淬€佹ā鍨嬪垪琛ㄤ笉鍙敤鎴栧惎鍔ㄥけ璐ャ€?
- **Windows 鏈湴鎻掍欢璺緞淇**锛氭湰鍦?`file://` 鎻掍欢璺緞浣跨敤骞冲彴鍘熺敓瑙ｆ瀽锛岄伩鍏?Windows drive-letter 璺緞琚В鏋愭垚閿欒鐩綍銆?
- **宸ヤ綔鍖?Skills / Commands 鍚屾鍙嚜鎰?*锛氭柇閾?symlink 涓嶅啀闃诲 `.claude/skills` 鍜?`.claude/commands` 鍒锋柊锛岀敤鎴风骇 Skills / Commands 鏇存柊鍚庤兘閲嶆柊鍚屾鍒板伐浣滃尯銆?
- **鑿滃崟鍜屽巻鍙叉搷浣滄洿绋?*锛氫慨澶嶆枃浠堕瑙堛€佷細璇濆巻鍙层€丩auncher 鍙虫爮绛変綅缃殑 tooltip / 鑿滃崟浜や簰缁嗚妭锛屽噺灏?hover 鑿滃崟閿欎綅鎴栧巻鍙叉搷浣滆瑙︺€?

---

## [0.2.42] - 2026-06-28

> 鏈増鎶婁骇鍝佺晫闈㈠浗闄呭寲鎺ㄨ繘鍒板彲鐢ㄧ姸鎬侊紝骞惰ˉ榻愯闃呭瀷 Provider 涓庡畼鏂瑰浘鐗囩悊瑙ｅ伐鍏凤細鐣岄潰鍙窡闅忕郴缁熸垨鍒囨崲涓嫳鏂囷紝Codex 璁㈤槄鍙綔涓哄彈绠?Provider 浣跨敤锛屽唴缃?CLI 涔熻兘璇诲彇宸ヤ綔鍖哄浘鐗囥€傚彟鏈変换鍔″垱寤恒€佸畾鏃朵换鍔°€両M 娓犻亾鍜?Chat 绋冲畾鎬т慨澶嶃€?

### Added

- **鐣岄潰璇█鏀寔鏇村畬鏁?*锛歋ettings 鍙€夋嫨璺熼殢绯荤粺銆佷腑鏂囨垨 English锛汱auncher銆丆hat銆丼ettings銆乀ask Center銆丄gent 璁剧疆銆佸伐鍏峰崱鐗囥€両M 娓犻亾銆佹偓娴悆鍜屾墭鐩樼瓑鐣岄潰鏂囨浼氶殢璇█鍒囨崲銆?
- **Codex 璁㈤槄 Provider**锛氭柊澧?Codex锛堣闃咃級鍏ュ彛锛孒amunaAgent 鍙鐞?Codex runtime 鐨勫畨瑁呫€佹洿鏂颁笌 ChatGPT 璁㈤槄鐧诲綍锛屽苟鎶婂畠鍜屾櫘閫?Provider 涓€鏍风敤浜?Chat銆佷换鍔°€佸畾鏃朵换鍔″拰 Agent 榛樿閰嶇疆銆?
- **璁㈤槄鐧诲綍鑳藉姏琛ラ綈**锛歅rovider 璁剧疆涓ˉ鍏?Anthropic 璁㈤槄鐧诲綍楠岃瘉锛屽苟鎶?Codex 璁㈤槄鍏ュ彛鏀惧埌 Anthropic 闄勮繎锛屽噺灏戣闃呰处鎴峰拰 API Key 閰嶇疆娣风敤鏃剁殑璇€夈€?
- **瀹樻柟鍥剧墖鐞嗚В CLI 宸ュ叿**锛氭柊澧?`hamuna vision`锛屽彲鍦ㄥ凡鍚敤宸ュ叿绠卞拰璇诲浘妯″瀷閰嶇疆鍚庡垎鏋愬伐浣滃尯鍐呭浘鐗囷紝鏀寔鐭?prompt 涓?workspace 鍐?prompt 鏂囦欢銆?

### Changed

- **瀹氭椂浠诲姟缂栬緫涓嶄腑鏂緭鍏?*锛欳hat 杈撳叆鍖洪噷鐨勫畾鏃朵换鍔?composer 淇濇寔鍙氦浜掞紝浠诲姟鍒涘缓銆佸仠姝㈠拰鎭㈠鍙嶉鏇寸ǔ瀹氥€?
- **浠诲姟涓績鍒涘缓娴佺▼鏇存竻鏅?*锛氫换鍔″崱鐗囥€佹淳鍙戝脊绐楀拰鎻愮ず鏂囨閲嶆柊鏁寸悊锛屼换鍔?prompt 寮曞绉诲叆杈撳叆鍗犱綅锛屽噺灏戣〃鍗曞櫔闊炽€?
- **Chat 鍥炲悎淇℃伅鏇村鏄撴鏌?*锛歛ssistant 娑堟伅鍙湪 hover 鏃舵煡鐪嬫湰杞敤閲?/ 鏃堕暱绛夋寚鏍囷紱鍚姩閬僵銆佹枃浠堕瑙堟笎闅愬拰璁剧疆瀵艰埅涔熷仛浜嗙粏鑺傝皟鏁淬€?

### Fixed

- **OpenClaw / 寰俊 IM 娓犻亾鏇寸ǔ**锛氫慨澶?OpenClaw 娓犻亾閰嶇疆 key 褰掍竴鍖栥€佸井淇¤矾鐢便€乭andover 鍜屽仴搴锋鏌ラ棶棰橈紝鍑忓皯鎵爜鐧诲綍鍚庝覆绾挎垨鏀朵笉鍒版秷鎭殑鎯呭喌銆?
- **Provider / Runtime 韬唤鏇寸ǔ**锛欳odex 璁㈤槄銆佺涓夋柟 Provider 涓庡彲 portable 鍒囨崲鐨勫崗璁竟鐣屾洿娓呮锛岄伩鍏嶄换鍔°€佸畾鏃朵换鍔℃垨 Agent 榛樿閰嶇疆鎶婅闃?Provider 璇啓鎴愭櫘閫氬閮?Runtime銆?
- **Plugin Bridge 鏃ュ織鏇村畨鍏?*锛氭彃浠舵ˉ鎺ユ棩蹇椾細鑴辨晱宓屽璐﹀彿瀛楁锛屽噺灏戣处鍙峰嚟鎹繘鍏ユ棩蹇楃殑椋庨櫓銆?
- **鎭㈠鍘嗗彶浼氳瘽涓嶅啀鍚炴柊姘旀场**锛氫慨澶?restored chat replay 涓?live echo 鐨勮竟鐣岋紝鎭㈠浼氳瘽鍚庢柊鍙戠敤鎴锋秷鎭粛鑳芥甯告樉绀恒€?
- **Markdown raw HTML 涓嶅啀閫冨嚭鍐呭鍖?*锛氭敹绱?Markdown HTML 澶勭悊锛岄伩鍏?raw HTML 鐢熸垚瑕嗙洊灞傞€冮€稿埌娑堟伅瀹瑰櫒澶栥€?
- **macOS 鏍囬鏍忔嫋鎷芥仮澶嶇ǔ瀹?*锛氭仮澶嶅師鐢熸爣棰樻爮鎷栨嫿璺緞锛岄伩鍏嶈嚜瀹氫箟鎷栨嫿瀹炵幇寮曞彂宕╂簝鎴栨嫋鍔ㄥけ鏁堛€?

---

## [0.2.41] - 2026-06-26

> 鏈増缁х画鏀舵暃浼氳瘽鐨?Provider / 妯″瀷韬唤锛屽苟璁?custom MCP 鍒犻櫎鍙樻垚鐪熸鐨勮韩浠藉垹闄わ細鍘嗗彶浼氳瘽銆佷换鍔°€佸畾鏃朵换鍔″拰 Agent 閲岀殑鏃у紩鐢ㄤ笉浼氬啀鎶婂凡鍒犻櫎鐨?Provider / MCP 鎮勬倓甯﹀洖鏉ワ紱鍚屾椂鐢ㄩ噺缁熻鍜?Codex 杈撳叆澶勭悊鏇村彲闈犮€?

### Changed

- **浼氳瘽 Provider / 妯″瀷韬唤鏇存槑纭?*锛氬唴缃細璇濈幇鍦ㄧ敤 provider + model 浣滀负鎴愬韬唤淇濆瓨锛岃姹傛椂鍐嶄粠褰撳墠閰嶇疆瑙ｆ瀽 API Key / Base URL锛涘巻鍙蹭細璇濈己灏?provider 淇℃伅鏃讹紝鍙湪鑳藉敮涓€鍖归厤鍒板凡閰嶇疆鍑嵁鎴栬闃呰褰曠殑渚涘簲鍟嗘椂鑷姩淇锛屽惁鍒欎細瑕佹眰鐢ㄦ埛閲嶆柊閫夋嫨妯″瀷锛岄伩鍏嶉敊璺敱銆?
- **Task / Cron MCP override 鏀寔鏄惧紡鈥滄棤 MCP鈥?*锛氫换鍔℃垨瀹氭椂浠诲姟鍙互鍖哄垎鈥滆窡闅?Agent鈥濆拰鈥滄湰浠诲姟涓嶇敤浠讳綍 MCP鈥濓紝鍒犻櫎 MCP 鍚庝篃涓嶄細鎰忓缁ф壙 Agent 鐨勫叾瀹?MCP銆?

### Fixed

- **浼氳瘽涓垏鎹?Provider / 妯″瀷涓嶅啀杩囧害鍙楅檺**锛圼#406](https://github.com/hamuna/HamunaAgent/issues/406)锛夛細鏅€氬彲鍏煎鐨?Provider / 妯″瀷鍒囨崲鍙互鐣欏湪褰撳墠浼氳瘽锛涘彧鏈夎法涓嶅吋瀹瑰巻鍙茶竟鐣屾椂鎵嶄細鏂板紑浼氳瘽銆傛棫鐗?`model + configSnapshotAt` 浣嗙己 provider 鐨勪細璇濅篃涓嶄細鍑虹幇鈥滅湅寰楀埌妯″瀷浣嗗彂閫?鍒囨崲涓嶆甯糕€濈殑鐘舵€併€?
- **鍒犻櫎 custom MCP 鍚庝笉鍐嶅娲绘垨鑷姩閲嶅惎鐢?*锛圼#405](https://github.com/hamuna/HamunaAgent/issues/405)锛夛細Settings / CLI 鍒犻櫎 custom MCP 浼氱骇鑱旀竻鐞嗗叏灞€閰嶇疆銆丄gent/Bot legacy payload銆丳roject銆丼ession銆乀ask 鍜?Cron 寮曠敤锛涙棫 HTTP/SSE MCP 涓嶄細鍐嶄粠 Agent 娈嬬暀閰嶇疆鎻愬崌鍥炲叏灞€鍒楄〃銆?
- **閲嶆柊娣诲姞鍚?ID MCP 涓嶅啀缁ф壙鏃т换鍔?浼氳瘽閫夋嫨**锛氬垹闄ゅ悗鍐嶆坊鍔犲悓鍚?MCP 鏃讹紝鍘嗗彶 Session / Task / Cron / Project 涓嶄細鍥犱负鏃у紩鐢ㄨ嚜鍔ㄥ惎鐢ㄨ繖涓柊 identity銆?
- **鐢ㄩ噺缁熻鎸?Provider 鍒嗗紑**锛氫細璇濈粺璁″拰鐢ㄩ噺闈㈡澘浼氭妸涓嶅悓 Provider 鐨?token / usage 鍒嗗紑璁板綍锛屽噺灏戝渚涘簲鍟嗘贩鐢ㄦ椂鐨勭粺璁′覆绾裤€?
- **Codex Runtime 鎺ュ彈寮曞鍚庣殑杈撳叆鏇寸ǔ**锛欳odex 鍦ㄦ帴鍙楃敤鎴?steering / 纭鍚庝細鎶婂悗缁緭鍏ユ媶鍒版纭洖鍚堬紝鍑忓皯鎸囦护娣峰叆涓婁竴杞垨琚敊璇秷璐圭殑闂銆?

---

## [0.2.40] - 2026-06-25

> 鏈増鑱氱劍浼氳瘽閰嶇疆韬唤鍜屽悗鍙板畬鎴愬悗鐨勭晫闈㈠埛鏂帮細鍒囨崲妯″瀷 / Provider銆佹仮澶嶅巻鍙蹭細璇濄€佸悗鍙?completion 杩斿洖鍚庯紝褰撳墠浼氳瘽浼氭洿绋冲畾鍦颁繚鐣欒嚜宸辩殑妯″瀷銆丳rovider銆佹潈闄愬拰鏍囬鐘舵€侊紱鍚屾椂淇 Windows 璺緞鏍煎紡宸紓甯︽潵鐨勫伐浣滃尯閰嶇疆鏌ユ壘闂銆?

### Fixed

- **浼氳瘽妯″瀷 / Provider 閫夋嫨涓嶅啀涓茬嚎**锛氭嫢鏈夐厤缃揩鐓х殑浼氳瘽浼氫繚鐣欒嚜宸辩殑 Provider 涓庢ā鍨嬭韩浠斤紝鍚屼竴 Provider 涓嬪垏鎹㈡ā鍨嬩笉浼氫涪鎺夎浼氳瘽鍐荤粨鐨勮嚜瀹氫箟杩炴帴閰嶇疆锛涜法 Provider 鍒囨崲鏃朵細姝ｇ‘閲嶆柊瑙ｆ瀽鏂?Provider 閰嶇疆銆?
- **鍘嗗彶浼氳瘽閰嶇疆缂栬緫鏇村彲闈?*锛氫粠鏃т細璇濇垨鎳掑姞杞戒細璇濊繘鍏ュ悗锛岄娆′慨鏀规ā鍨嬨€佹潈闄愩€丮CP 鎴栨彃浠堕厤缃椂浼氬熀浜庢渶鏂颁細璇濈姸鎬佸啓鍏ワ紝閬垮厤骞跺彂缂栬緫鎶婂凡淇濆瓨鐨勯厤缃鐩栧洖鏃у€笺€?
- **鍚庡彴瀹屾垚鍚庢爣棰樺拰鍘嗗彶鍒楄〃鍙婃椂鍒锋柊**锛欰I 鍦ㄥ悗鍙板畬鎴愬洖澶嶅悗锛屾爣绛炬爣棰樺拰鎵撳紑涓殑鍘嗗彶涓嬫媺浼氬埛鏂板埌鏈€鏂颁細璇濇爣棰?/ 鐘舵€侊紝涓嶅啀闇€瑕侀噸鏂版墦寮€椤甸潰鎵嶈兘鐪嬪埌鍙樺寲銆?
- **Windows 宸ヤ綔鍖洪厤缃煡鎵炬洿绋?*锛氬伐浣滃尯璺緞浣跨敤涓嶅悓鏂滄潬銆佸ぇ灏忓啓鎴栧熬閮ㄥ垎闅旂鏃讹紝Agent 閰嶇疆銆佹彃浠跺拰绠＄悊 API 鑳藉尮閰嶅埌鍚屼竴涓伐浣滃尯锛屽噺灏戔€滄壘涓嶅埌宸ヤ綔鍖衡€濇垨榛樿閰嶇疆鍥為€€銆?

---

## [0.2.39] - 2026-06-24

> 鏈増鑱氱劍浼氳瘽閰嶇疆褰掑睘涓庢儼鎬т細璇濈墿鍖栵細鏂板缓绌轰細璇濄€佹仮澶嶄細璇濄€両M / 瀹氭椂浠诲姟 / 鍚庡彴閫氶亾鍏辩敤浼氳瘽鏃讹紝妯″瀷銆丳rovider銆丮CP 涓?Agent 閰嶇疆浼氬洖鍒板搴?owner 鐨勬潈濞佹潵婧愶紱鍚屾椂淇娲昏穬 sidecar 娓呯悊銆佸惎鍔ㄩ〉 Provider CTA 绛夌ǔ瀹氭€ч棶棰樸€?

### Changed

- **浼氳瘽閰嶇疆蹇収鏇存槑纭?*锛歋ession 璁板綍琛ラ綈 runtime session id銆佸惎鐢ㄦ彃浠躲€侀厤缃揩鐓ф椂闂村拰鐗╁寲鐘舵€佺瓑鍏冩暟鎹紝鎭㈠鎴栨噿鍔犺浇鏃惰兘鎸夊垱寤?owner 鐨勯厤缃噸鏂拌繘鍏?Chat銆?
- **妗岄潰 / IM / 瀹氭椂浠诲姟閰嶇疆褰掑睘鏀舵暃**锛氫笉鍚屽叆鍙ｄ笉鍐嶅叡鐢ㄤ竴濂楅殣寮忛厤缃姸鎬侊紝Agent 閰嶇疆銆佽繙绋?MCP registry 涓庝細璇?runtime 閰嶇疆鍚勮嚜淇濈暀鏉冨▉鏉ユ簮銆?

### Fixed

- **绌轰細璇濇敼妯″瀷涓嶅啀璇姤閰嶇疆鏈繚瀛?*锛圼#399](https://github.com/hamuna/HamunaAgent/issues/399)锛夛細鍒氭墦寮€鐨勭┖ session 鍦ㄥ垏鎹㈡ā鍨嬫垨閰嶇疆鏃讹紝浼氬厛瀹屾垚蹇呰鐨勪細璇濈墿鍖栦笌閰嶇疆钀界洏锛屼笉鍐嶆彁绀衡€滈厤缃湭鑳藉畬鍏ㄤ繚瀛樷€濄€?
- **鎭㈠ / 鎳掑姞杞戒細璇濋厤缃笉鍐嶄涪澶?*锛氫粠鍚姩椤点€佸巻鍙叉垨鍐锋仮澶嶈繘鍏ヤ細璇濇椂锛宱wned config snapshot 浼氳淇濈暀锛岄伩鍏?Provider銆佹ā鍨嬨€丮CP 鎴栨彃浠堕厤缃洖閫€鎴愭棫鍊笺€?
- **閫氶亾浼氳瘽涓嶅啀瑕嗙洊妗岄潰浼氳瘽鐘舵€?*锛欼M銆佸畾鏃朵换鍔″拰鍚庡彴 completion 娴佺▼淇濈暀鍚勮嚜 owner 鐨?session state锛屽噺灏戣法鍏ュ彛鍒囨崲鍚庣殑閰嶇疆涓茬嚎銆?
- **娲昏穬 sidecar 涓嶅啀琚竻鐞嗚鍒?*锛氫細璇濇竻鐞嗘祦绋嬩細璺宠繃浠嶅湪杩愯鎴栧凡琚叾浠?owner 鎺ョ鐨?sidecar锛岄伩鍏嶈鍒犲悗閲嶅惎銆佸け蹇嗘垨绌鸿浆銆?
- **鍚姩椤?Provider CTA 鍙甯哥偣鍑?*锛氭棤鍙敤 Provider 鏃剁殑寮曞鎸夐挳鎭㈠鍙偣鍑荤姸鎬侊紝鐢ㄦ埛鍙互鐩存帴杩涘叆閰嶇疆娴佺▼銆?

---

## [0.2.38] - 2026-06-23

> 鏈増鑱氱劍澶栭儴 Runtime 鐨勮繛缁璇濇帶鍒躲€佷細璇濈ǔ瀹氭€у拰杈冨ぇ瑙勬ā鎶€鏈€烘竻鐞嗭細Codex 鐜板湪鑳借窡闅忊€滃疄鏃跺搷搴?/ 杞鍝嶅簲鈥濈殑杩炵画鍙戦€佽缃紝IM / 瀹氭椂浠诲姟 / 鍚庡彴娉ㄥ叆鍥炲悎瀵规垚鍔熶笌澶辫触鐨勫垽鏂洿鍙潬锛涘悓鏃跺畬鎴?Session Engine銆丼idecar owner 鍜屽墠绔法鍨嬫ā鍧楁媶鍒嗭紝鏀剁揣 Provider / 涓婁笅鏂囪韩浠姐€丷untime CLI 妫€娴嬪拰 Chat 娆㈣繋椤靛惎鍔ㄤ綋楠屻€?

### Added

- **Codex 杩炵画鍙戦€佸疄鏃跺搷搴?*锛氳缃噷鐨勨€滆繛缁彂閫佹秷鎭€濈幇鍦ㄥ悓鏃朵綔鐢ㄤ簬鍐呯疆 SDK 涓?Codex Runtime锛涘疄鏃跺搷搴旀ā寮忎笅锛孋odex 鍙湪宸ュ叿璋冪敤闂撮殭澶勭悊鎺掗槦娑堟伅锛岃疆娆″搷搴旀ā寮忎粛绛夊綋鍓?turn 瀹屾垚鍚庡啀缁х画銆傛殏涓嶆敮鎸佽鑳藉姏鐨勫閮?Runtime 浼氫繚鎸佸師鏈?turn 绾ц涓恒€?
- **鏇村畬鏁寸殑 Runtime 璇婃柇鑳藉姏**锛氬唴缃伐鍏?/ Runtime 鐩稿叧璇婃柇淇℃伅鏇村畬鏁达紝鎺掓煡鏈満杩愯鐜涓?CLI 鍙戠幇闂鏃舵洿鏈変緷鎹€?

### Changed

- **浼氳瘽杩愯鏃舵灦鏋勬敹鏁?*锛氬唴缃?SDK 涓庡閮?Runtime 鐨勪細璇濊鍙栥€侀厤缃悓姝ャ€佹敞鍏?turn銆侀槦鍒楀拰浼氳瘽鎿嶄綔缁熶竴鍒?Session Engine 璺緞锛屽噺灏?IM銆佸畾鏃朵换鍔°€佸悗鍙颁换鍔″拰妗岄潰浼氳瘽涔嬮棿鐨勭姸鎬佹紓绉汇€?
- **澶ц妯℃妧鏈€烘竻鐞?*锛氭媶鍒?Sidecar / Cron / IM 鐨?Rust owner 妯″潡銆乥uiltin / external runtime 鐨勪細璇濈姸鎬?owner锛屼互鍙?Settings銆丏irectoryPanel銆丼impleChatInput 绛夊墠绔法鍨嬪叆鍙ｏ紱鍏叡 facade 淇濈暀澶栭儴鍗忚锛屽唴閮ㄨ亴璐ｈ竟鐣屾洿娓呮櫚锛屽悗缁帓鏌ュ拰杩唬鎴愭湰鏇翠綆銆?
- **澶栭儴 Runtime CLI 妫€娴嬫洿鍙潬**锛氬簲鐢ㄥ唴缃垨 HamunaAgent 绠＄悊鐨?Claude Code / Codex / Gemini CLI 鑳借鏇寸ǔ瀹氬湴璇嗗埆锛屼笉鍐嶈繃搴︿緷璧栫敤鎴?shell 鐜銆?
- **浜у搧璇存槑涓庢埅鍥炬洿鏂?*锛歊EADME 鍜屼骇鍝佹埅鍥惧埛鏂帮紝渚夸簬鏂扮敤鎴风悊瑙ｅ伐浣滃尯銆佷换鍔°€佹ā鍨嬩緵搴斿晢鍜屾偓娴叆鍙ｇ瓑鏍稿績鑳藉姏銆?

### Fixed

- **IM / 瀹氭椂浠诲姟娉ㄥ叆鍥炲悎涓嶅啀鍋囨垚鍔?*锛氬悓姝ユ敞鍏?turn 鍙湁鍦ㄥ搴?Runtime 鐪熸鎴愬姛瀹屾垚鍚庢墠浼氳鏍囪瀹屾垚锛屽噺灏?0 turn銆佺┖鍥炲銆佽鍒颁笂涓€杞粨鏋滄垨瀛ゅ効姘旀场鐨勯棶棰樸€?
- **Provider 涓庝笂涓嬫枃韬唤鏇寸ǔ瀹?*锛氫細璇濅細淇濈暀姝ｇ‘鐨?Provider 韬唤鍜屼笂涓嬫枃鏉冮檺锛屽噺灏戜緵搴斿晢涓茬嚎銆佹ā鍨嬩笉鍙敤鎴栧ぇ涓婁笅鏂囪兘鍔涜閿欒闄嶇骇鐨勬儏鍐点€?
- **Claude 4.6 榛樿涓婁笅鏂囨洿绋?*锛氶粯璁ゅ洖鍒版爣鍑嗕笂涓嬫枃锛岄伩鍏嶆湭寮€閫氶澶栫敤閲忔椂璇Е 1M context 鐩稿叧閿欒銆?
- **Chat 娆㈣繋椤典笉鍐嶅惎鍔ㄩ棯鐑?*锛氭墦寮€甯?`INTRODUCTION.md` 鐨勫伐浣滃尯鏃讹紝娆㈣繋椤典笉鍐嶅洜 sidecar / Codex session 鍒濆鍖栥€乸ending session 鍗囩骇鎴栦复鏃惰鍙栧け璐ヨ€屽弽澶嶅嵏杞介噸鎾姩鐢汇€?
- **瑙︽帶鏉挎爣绛惧垏鎹㈡洿瀹夐潤**锛氭櫘閫氫娇鐢ㄤ腑涓嶅啀杈撳嚭澶ч噺 tab swipe perf 璋冭瘯鏃ュ織锛屾帶鍒跺彴鍣煶鍑忓皯銆?
- **浼氳瘽鏍囬鏇存柊椤哄簭鏇村彲闈?*锛氫細璇濇爣棰樹簨浠剁殑浼樺厛绾ф敹绱э紝闄嶄綆鏍囬琚緝鏅氫簨浠惰鐩栨垨鎭㈠涓嶅強鏃剁殑姒傜巼銆?
- **Windows 寮€鍙戞瀯寤烘洿绋?*锛歐indows 寮€鍙戞瀯寤烘彁楂?Node heap锛屽噺灏戝ぇ瑙勬ā鍓嶇鏋勫缓鏃跺唴瀛樹笉瓒崇殑闂銆?

---

## [0.2.37] - 2026-06-20

> 鏈増鑱氱劍 Chat 浼氳瘽浜嬩欢鍗忎綔銆侀珮棰戝璇濅綋楠屽拰澶у浘鐗囧彂閫侀摼璺細鏂板 session watch 浜嬩欢鍗忚涓庤繛缁彂閫佸搷搴旀ā寮忥紝鍥剧墖鎷栧叆鏀硅蛋鏂囦欢 ref 浠ラ伩鍏嶅ぇ payload锛屽惎鍔ㄩ〉鍘嗗彶涓庢敹钘忔搷浣滄洿瀹屾暣锛屽悓鏃朵慨澶?external runtime 鏂颁細璇濅粠 pending session 鍗囩骇鍒扮湡瀹?session 鍚庣殑闄勪欢涓?watch owner 褰掑睘闂銆?

### Added

- **Session watch 浜嬩欢鍗忚**锛歚hamuna session watch` 鍙洃鍚彟涓€涓?session 鐨勫綋鍓嶈繍琛岀粨鏋滐紝瀹屾垚鍚庨€氳繃 `<hamuna-session-event type="watch.completed">` 鎺ㄥ洖褰撳墠 session銆?
- **杩炵画鍙戦€佸搷搴旀ā寮?*锛氳缃腑鏂板鈥滆繛缁彂閫佹秷鎭€濓紝鍙€夋嫨鈥滃疄鏃跺搷搴斺€濇垨鈥滆疆娆″搷搴斺€濓紱杞鍝嶅簲浼氱瓑 AI 瀹屾垚褰撳墠杞鍚庡啀鑷姩鍙戦€佷笅涓€鏉℃秷鎭紝閫傚悎甯屾湜涓ユ牸涓€闂竴绛旂殑鍦烘櫙銆?
- **澶у浘鐗囪矾寰?ref 鍙戦€?*锛氫粠 Finder / Explorer 鎷栧叆鑱婂ぉ鐨勫ぇ鍥剧墖浼氬厛钀藉埌 app 闄勪欢鐩綍锛屽啀浠?ref 杩涘叆 Sidecar锛岄伩鍏嶅ぇ base64 鐩存帴绌胯繃 IPC / SSE銆?
- **鍚姩椤靛巻鍙蹭笌鏀惰棌鎺у埗**锛氬巻鍙蹭細璇濄€佸璇濇敹钘忓拰鍙虫爮浜や簰琛ラ綈鏇村 hover / 鍙抽敭 / 鍒嗛〉缁嗚妭锛屾彁鍗囬暱鍒楄〃浣跨敤鏁堢巼銆?
- **鏂囦欢棰勮瀹屾暣澶嶅埗**锛氭枃浠堕瑙堟敮鎸佸鍒跺畬鏁存枃鏈唴瀹癸紝浠ｇ爜鍧椾笌 Markdown 澶嶅埗璺緞鏇寸ǔ瀹氥€?

### Changed

- **鍥剧墖闄勪欢鏍煎紡杈圭晫鏀舵暃**锛氳亰澶╁浘鐗囬檮浠剁粺涓€闄愬畾涓?PNG / JPEG / GIF / WebP锛涘叾浠栧浘鐗囨牸寮忚蛋鏅€氭枃浠跺紩鐢ㄨ矾寰勩€?
- **澶栭儴 Runtime 鏂颁細璇?owner 缁熶竴**锛氭柊寤?tab 鐨?`pending-*` 浼氳瘽鍦ㄨ繘鍏?Sidecar 鍚庣粺涓€褰掑睘鍒扮湡瀹?session id锛寃atch銆佸浘鐗?ref銆佸巻鍙叉寔涔呭寲浣跨敤鍚屼竴涓?owner銆?

### Fixed

- **棣栨潯鍥剧墖娑堟伅涓嶅啀鍥?pending ref 澶辨晥**锛氫慨澶?builtin / external runtime 鏂颁細璇濋鏉¤矾寰勫浘鐗囧彂閫佹椂锛岄檮浠朵粛褰掑睘 `pending-*` 鑰?runtime 浣跨敤鐪熷疄 session id 瀵艰嚧鏍￠獙澶辫触鐨勯棶棰樸€?
- **Session watch 涓嶅啀涓㈠畬鎴愪簨浠?*锛歸atch 鎶曢€掓敼涓虹‘璁ら€佽揪鍚庡啀娓呯悊 pending 璁板綍锛涚鐞?API 鐭殏涓嶅彲鐢ㄦ椂淇濈暀寰呴噸璇曘€?
- **鍚姩涓?sidecar 鐨?watch 娉ㄥ唽鏇寸ǔ**锛氱洰鏍?sidecar 宸茬粦瀹?HTTP 浣?readiness 灏氭湭瀹屾垚鏃讹紝503 娉ㄥ唽鍝嶅簲浼氬湪鍚姩 deadline 鍐呴噸璇曘€?
- **瑙︽帶鏉垮垏鎹㈡爣绛炬洿绋?*锛氫慨澶嶆粦鍔ㄩ噴鏀俱€佽繛缁粦鍔ㄥ拰灏炬浜嬩欢瀵艰嚧鐨勯噸澶嶅垏鎹㈡垨鍗′綇闂銆?
- **鍘嗗彶鏃ユ湡鎸夋湰鍦拌嚜鐒舵棩鏄剧ず**锛氫細璇濆巻鍙插拰鎼滅储缁撴灉涓嶅啀鍥犲叿浣撴椂鍒昏法澶╄竟鐣岃€岃惤鍒伴敊璇殑鈥滀粖澶?/ 鏄ㄥぉ鈥濆垎缁勩€?
- **Windows 闈欐婊氬姩鏉℃洿鍏嬪埗**锛歐indows 涓婃粴鍔ㄦ潯鎷囨寚闈欐鏃堕粯璁ら殣钘忥紝婊氬姩鏃剁煭鏆傛樉鑹诧紝鍑忓皯闀垮垪琛ㄥ父椹昏瑙夊櫔闊炽€?
- **CLI / 鏂囨。灏忎慨**锛氭洿鏂?session help 涓繃鏈熺殑 IM 鍛戒护鍚嶇О锛屽苟琛ラ綈 watch 娉ㄥ唽澶辫触鐨?CLI exit code 鏄犲皠銆?

---

## [0.2.36] - 2026-06-20

> 鏈増閲嶆瀯鍚姩椤靛彸鏍忥紝鎶娿€孉gent 宸ヤ綔鍖恒€嶄笌銆屽巻鍙插璇濄€嶆暣鍚堟垚鏇撮€傚悎闀挎湡浣跨敤鐨勫伐浣滃彴锛氬伐浣滃尯鏀寔缃《銆佸睍寮€銆佹洿澶氳彍鍗曞拰鎵撳紑鎵€鍦ㄦ枃浠跺す锛涘巻鍙插璇濇敮鎸佸伐浣滃尯绛涢€夈€佸惛椤躲€佸垎椤靛姞杞戒笌鍙抽敭鑿滃崟銆傚彟鏈夋枃浠堕瑙堟洿澶氳彍鍗曘€佹枃浠惰ˉ涓佸睍绀哄崗璁€佸叆鍙ｅ綊鍥犲垎鏋愶紝浠ュ強澶栭儴 Runtime / IM / 涓婁笅鏂囩粺璁＄殑涓€鎵圭ǔ瀹氭€т慨澶嶃€?

### Added

- **鍚姩椤靛彸鏍忓崌绾?*锛歀auncher 鍙虫爮鏀逛负涓婃柟 Agent 宸ヤ綔鍖恒€佷笅鏂瑰巻鍙插璇濈殑鏁翠綋婊氬姩鍖哄煙锛涘伐浣滃尯榛樿灞曠ず 3 琛?2 鍒楋紝瓒呰繃鍚庡彲涓濇粦灞曞紑 / 鏀惰捣锛屾敹璧锋椂鍥炲埌鍙虫爮椤堕儴銆?
- **宸ヤ綔鍖虹疆椤朵笌鏇村鑿滃崟**锛氬伐浣滃尯鍗＄墖鏀寔鍙抽敭缃《 / 鍙栨秷缃《锛岀疆椤堕」鎸夌疆椤舵椂闂村€掑簭鎺掑垪锛涘崱鐗?hover 鐨勩€屾洿澶氥€嶆寜閽細鎵撳紑鍚屼竴缁勮彍鍗曪紝骞舵柊澧炪€屾墦寮€鎵€鍦ㄦ枃浠跺す銆嶃€?
- **鍘嗗彶瀵硅瘽绛涢€変笌鍒嗛〉**锛氬巻鍙插璇濋粯璁ゆ樉绀哄叏閮ㄥ彲瑙佸伐浣滃尯锛屾爣棰樺彸渚ф彁渚涘急鍖栫殑宸ヤ綔鍖虹瓫閫夊櫒锛涘垪琛ㄦ敮鎸佸ぇ閲忓巻鍙茬殑鍒嗛〉鍔犺浇锛屾粴鍔ㄦ椂鏍囬鏍忓惛椤讹紝搴曢儴甯︽笎闅愰伄缃┿€?
- **鍘嗗彶瀵硅瘽鍙抽敭鑿滃崟**锛氭瘡鏉″巻鍙插璇濇敮鎸?hover 鏇村鑿滃崟涓庡彸閿彍鍗曪紝鑿滃崟浣嶇疆璺熼殢鍙抽敭鐐瑰嚮鐐逛綅锛屽苟鎻愪緵銆屾煡鐪嬬粺璁°€嶃€屽垹闄ゃ€嶇瓑鎿嶄綔銆?
- **鏂囦欢棰勮鏇村鑿滃崟**锛欳hat 鏂囦欢棰勮鍣ㄩ《閮ㄦ敼涓恒€屾洿澶氥€嶅叆鍙ｏ紝鏀寔寮曠敤銆佸湪鏂囦欢鐩綍涓睍绀恒€佸鍒舵枃浠惰矾寰勩€佹墦寮€鎵€鍦ㄦ枃浠跺す銆侀噸鍛藉悕锛屼笌鏂囦欢鏍戝彸閿彍鍗曡兘鍔涘榻愩€?
- **鏂囦欢琛ヤ竵灞曠ず鍗忚**锛氭柊澧炵粺涓€鐨勬枃浠惰ˉ涓佸睍绀哄崗璁笌 `FilePatchTool`锛岃 Edit / Write / patch 绫诲伐鍏风殑璺緞銆佸彉鏇村拰闄勪欢灞曠ず鏇翠竴鑷淬€?
- **鍏ュ彛褰掑洜鍒嗘瀽**锛氳ˉ寮哄惎鍔ㄩ〉鍘嗗彶銆丄I 灏忓姪鐞嗙瓑鍏ュ彛鐨勪簨浠跺綊鍥狅紝渚夸簬缁熻鐢ㄦ埛浠庡摢閲岃繘鍏ヤ細璇濄€佷换鍔℃垨甯姪娴佺▼銆?

### Changed

- **鍚姩椤典换鍔″叆鍙ｆ敹鏁?*锛歀auncher 涓嶅啀灞曠ず鏈€杩戜换鍔?/ 鏂板缓浠诲姟鍏ュ彛锛屼换鍔′腑蹇冪粺涓€淇濈暀鍦ㄩ《閮ㄥ鑸爮銆?
- **宸ヤ綔鍖哄崱鐗囦俊鎭洿绱у噾**锛氭笭閬撴爣绛句笌宸ヤ綔鍖哄悕绉板悓鎺掑睍绀猴紝绌洪棿涓嶈冻鏃剁敤閬僵寮忔埅鏂紱璺緞鍜屽悕绉版埅鏂瓥鐣ユ敼涓烘洿灏戞氮璐瑰彸渚х┖闂淬€?
- **鍘嗗彶瀵硅瘽鍒楄〃鏇存竻鐖?*锛氬幓鎺夋棩鏈熷垎缁勫垎鍓茬嚎鍜屾椂闂村墠鍥炬爣锛屼繚鐣欑函鍒楄〃鎺掑竷锛涙洿澶氭寜閽敼涓?overlay锛屼笉鎸ゅ帇鏍囬鍖哄煙銆?
- **Chat 鏂囦欢鏍戣彍鍗曞眰绾т慨姝?*锛氭枃浠舵爲鍙抽敭鑿滃崟浼氭樉绀哄湪鏂囨。棰勮涓婃柟锛岄伩鍏嶈棰勮鍣ㄩ伄鎸°€?
- **Codex Agent 闈㈡澘鏄剧ず Plan 鐘舵€?*锛氬閮?Runtime 鐨?Codex 瀛?Agent 娲诲姩鑳芥洿娓呮鍦板睍绀鸿鍒掔姸鎬併€?

### Fixed

- **鍘嗗彶涓庡伐浣滃尯鑿滃崟浜や簰淇**锛氳繛缁偣鍑绘洿澶氳彍鍗曚笉浼氬彔鍑哄涓彍鍗曪紱鐐瑰嚮鑿滃崟椤逛笉浼氳杩涘叆瀵瑰簲 session锛涘彸閿巻鍙茶涓嶅啀閫変腑鏂囧瓧鎴栧欢杩熷脊鍑鸿彍鍗曘€?
- **澶栭儴 Runtime 浼氳瘽閰嶇疆鏇寸ǔ**锛氭竻鐞嗗拰褰掍竴鍖栧閮?Runtime session 閰嶇疆锛岄伩鍏?Provider / Runtime 韬唤涓茬嚎鎴栭仐鐣欓厤缃薄鏌撴柊浼氳瘽銆?
- **IM 涓庡畾鏃朵换鍔＄ǔ瀹氭€т慨澶?*锛氫慨澶?IM session runtime 韬唤淇濈暀銆侀噸澶嶇粓鎬佽姹傘€佸畾鏃朵换鍔℃彁閱掑厓鏁版嵁灞曠ず绛夐棶棰樸€?
- **涓婁笅鏂囦笌浼氳瘽鐘舵€佹洿鍑嗙‘**锛氬疄鏃朵笂涓嬫枃绐楀彛蹇収淇濇寔鏇存柊锛汸rovider 缁戝畾鐨?SDK transcript 鍦ㄥ繀瑕佹椂閲嶇疆锛屽噺灏戝垏鎹緵搴斿晢鍚庣殑鍘嗗彶姹℃煋銆?
- **鏍囩鎷栨嫿涓庢偓娴悆缁嗚妭淇**锛氳Е鎺ф澘鎷栨嫿鏍囩鏇寸ǔ瀹氾紱macOS 鎮诞鐞?pin 琛屼负缁戝畾鍒版纭緭鍏?owner銆?
- **Codex nested subagent 淇**锛欳odex 瀛?Agent 鍦ㄥ祵濂楀伐鍏疯皟鐢ㄦ湡闂翠繚鎸佹椿璺冪姸鎬侊紝閬垮厤鎵ц涓閿欒鍒ゅ畾涓虹┖闂层€?

---

## [0.2.35] - 2026-06-16

> 鏈増鑱氱劍妗岄潰瀹犵墿涓?Plan 妯″紡鐨勭ǔ瀹氭€э細鎮诞鐞冩彁闂細鏇磋嚜鐒跺湴鎼哄甫褰撳墠妗岄潰涓婁笅鏂囷紝涓斾笉浼氭薄鏌撴秷鎭樉绀恒€佷細璇濇爣棰樻垨鎼滅储瀵艰埅锛汸lan 妯″紡纭鏂规鏃朵笉鍐嶄涪鍐呭锛涙爣棰樻爮鏍囩杩囧鏃舵洿鏄撶鐞嗭紝鍒嗘爮缃戦〉棰勮鍜屾闈㈠疇鐗╃敓鍛藉懆鏈熶篃鏇寸ǔ銆?

### Changed

- **鎮诞鐞冩彁闂洿璐村悎褰撳墠妗岄潰**锛氶€氳繃鎮诞鐞冨彂閫佹秷鎭椂锛孉I 浼氭敹鍒板皬绐椾氦浜掓彁绀轰互鍙婂墠鍙板簲鐢ㄣ€佺獥鍙ｆ爣棰樸€侀€変腑鏂囨湰銆佹埅鍥剧瓑鍚庡彴涓婁笅鏂囷紱杩欎簺涓婁笅鏂囦笉浼氱洿鎺ユ贩杩涜亰澶╂皵娉°€佷細璇濇爣棰樻垨鏌ヨ瀵艰埅銆?
- **鏍囬鏍忔爣绛捐繃澶氭椂鏇村ソ鐢?*锛氭爣绛惧彲鏇磋嚜鐒跺湴鏀剁缉锛屽苟鍦ㄧ┖闂翠笉瓒虫椂鎻愪緵婧㈠嚭鍏ュ彛锛涚獥鍙ｆ爣棰樻爮涓や晶淇濈暀鍙嫋鎷藉尯鍩燂紝鎷ユ尋鏃朵粛鑳介『鎵嬬Щ鍔ㄧ獥鍙ｃ€?

### Fixed

- **Plan 妯″紡纭鍐呭涓嶅啀涓㈠け**锛氬娆℃彁浜ゆ垨淇敼瑙勫垝鏂规鏃讹紝纭鍗＄墖鑳芥仮澶嶅綋鍓嶅畬鏁存柟妗堬紝閬垮厤鍑虹幇绌虹櫧鎴栧唴瀹圭己澶便€?
- **鍒嗘爮缃戦〉棰勮鎵撳紑鏇寸ǔ瀹?*锛氬彸渚х綉椤甸瑙堝湪闈㈡澘瀹藉害杩囨浮鏈熼棿涓嶅啀鐢ㄤ腑闂翠綅缃垱寤猴紝鍑忓皯鎵撳紑鏃剁殑閿欎綅鍜岄棯鐑併€?
- **妗岄潰瀹犵墿鐢熷懡鍛ㄦ湡鏇村彲闈?*锛氫慨澶嶆偓娴悆 hover銆佺疆椤躲€佸叧闂垨绂佺敤杩囩▼涓殑寮傛鐘舵€佺珵浜夛紝鍑忓皯娈嬬暀闈㈡澘銆佽鍞よ捣鍜屾埅鍥惧け璐ラ毦鎺掓煡鐨勯棶棰樸€?

---

## [0.2.34] - 2026-06-15

> 鏈増鏂板妗岄潰瀹犵墿鍏ュ彛锛歁ino 鍙互甯搁┗灞忓箷杈圭紭锛宧over 棰勮銆佺偣鍑诲嵆闂紝骞惰兘鎼哄甫鍓嶅彴绐楀彛銆佹埅鍥惧拰鍥剧墖涓婁笅鏂囷紱鍚屾椂鏂板浼氳瘽绾ф帹鐞嗗己搴︺€佸疄楠屾€х殑 CLI 宸ュ叿绠辨敞鍐岃〃銆佸叏浜у搧瀛楀彿缁熶竴銆侀粯璁ゅ伐浣滃尯闅愯棌锛屼互鍙婂缁堥樆姝㈢數鑴戠潯鐪犲紑鍏炽€傚彟鏈夌紪杈戝櫒鍙抽敭鑿滃崟銆佸浘鐗囬檮浠跺睍绀恒€佸閮?Runtime 涓庨€氱煡璺宠浆绛変竴鎵逛綋楠屼慨澶嶃€?

### Added

- **妗岄潰瀹犵墿 / 鎮诞鐞冿紙瀹為獙瀹わ級**锛歁ino 鍙綔涓哄睆骞曡竟缂樺父椹诲叆鍙ｏ紝hover 鍗婇€忔槑棰勮銆佺偣鍑诲浐瀹氳亰澶╋紱灏忕獥鍐呮敮鎸佹甯稿璇濄€佸仠姝€佹煡鐪嬫€濊€?/ 宸ュ叿杩涘害锛屽苟鍙鐞嗘潈闄愮‘璁ゃ€佸悜鐢ㄦ埛鎻愰棶鍜岄€€鍑鸿鍒掔‘璁ゃ€傚彂閫佹椂鍙檮甯﹀墠鍙?App / 绐楀彛鏍囬銆侀€変腑鏂囨湰銆佹埅鍥句笌鍥剧墖闄勪欢锛岄€傚悎蹇€熷熀浜庡綋鍓嶆闈㈠唴瀹瑰彂璧疯姹傘€?
- **妗屽疇绱犳潗绠＄悊**锛氳缃〉鏂板銆屾闈㈠疇鐗┿€嶏紝鍙紑鍏虫瀹犮€佺粦瀹氬伐浣滃尯銆佸紑鍏虫偓鍋滈瑙堛€佸垏鎹㈠唴缃牱寮忥紝骞舵敮鎸佷粠 Codex Pets銆佹湰鍦?zip 鎴?Petdex 閾炬帴瀵煎叆绱犳潗銆?
- **CLI 宸ュ叿绠辨敞鍐岃〃锛堝疄楠屽锛?*锛氱敤鎴峰彲浠ヨ AI 鎶婂父鐢ㄥ懡浠ゆ垨鑴氭湰娉ㄥ唽鎴愬彲澶嶇敤宸ュ叿锛涜缃噷鐨勩€屽伐鍏风銆嶅彲鏌ョ湅銆佸惎鍋溿€侀厤缃幆澧冨彉閲?/ API Key 鍜屽垹闄よ繖浜?CLI 宸ュ叿锛屾柊浼氳瘽鍙嚜鍔ㄥ彂鐜板凡鍚敤宸ュ叿銆?
- **浼氳瘽绾ф帹鐞嗗己搴?*锛圼#324](https://github.com/hamuna/HamunaAgent/issues/324)锛夛細鍚姩椤点€丆hat 杈撳叆鏍忓拰 Agent 榛樿璁剧疆涓柊澧炪€屾帹鐞嗗己搴︺€嶏紝鍙湪鏈嶅姟鍟?/ Runtime 鏀寔鏃堕€夋嫨鏇村揩鎴栨洿娣辩殑鎺ㄧ悊妗ｄ綅銆?
- **濮嬬粓闃绘鐢佃剳鐫＄湢**锛氳缃腑鏂板鍏ㄥ眬寮€鍏筹紝寮€鍚悗鍗充娇 AI 褰撳墠鏈繍琛岋紝鐢佃剳涔熶笉浼氳嚜鍔ㄨ繘鍏ョ┖闂茬潯鐪狅紱鐣岄潰浼氭槑纭彁绀哄悎鐩栦粛浼氱潯鐪犱笖浼氬鍔犺€楃數銆?
- **榛樿宸ヤ綔鍖哄彲闅愯棌**锛氬唴缃?Mino 榛樿宸ヤ綔鍖哄彲浠ヤ粠鍚姩椤甸殣钘忥紝涓嶄細鍒犻櫎鏈湴鏂囦欢锛屼篃涓嶄細琚惎鍔ㄨ嚜淇鍙嶅鍔犲洖鏉ャ€?
- **鏂板鏅鸿氨 GLM 5.2 棰勮**锛氭櫤璋辩浉鍏?Provider 澧炲姞 GLM 5.2锛屽苟鎸夊ぇ涓婁笅鏂囪兘鍔涢厤缃ā鍨嬩俊鎭€?

### Changed

- **鍏ㄤ骇鍝佸瓧鍙风粺涓€**锛氳亰澶┿€佽缃€佷换鍔′腑蹇冦€佽彍鍗曘€佸伐鍏峰崱鐗囥€佹闈㈠疇鐗╃瓑鐣岄潰缁熶竴鍒?7 妗ｅ瓧鍙蜂綋绯伙紝鍑忓皯涓嶅悓椤甸潰瀛楀彿蹇藉ぇ蹇藉皬鐨勯棶棰樸€?
- **宸ュ叿鍏ュ彛鍛藉悕鏇存竻鏅?*锛氳缃噷鐨勩€屽伐鍏?MCP銆嶅崌绾т负銆屽伐鍏风銆嶏紝MCP 涓?CLI 宸ュ叿绠＄悊鏀惧湪鍚屼竴涓伐鍏疯兘鍔涘叆鍙ｄ笅銆?
- **妗岄潰瀹犵墿鐩稿叧浼氳瘽鏇存槗璇嗗埆**锛氫細璇濆巻鍙层€佷换鍔′腑蹇冨拰 Chat 椤舵爮浼氱粰鎮诞鐞冪粦瀹氱殑浼氳瘽鏄剧ず銆屾偓娴悆銆嶆爣绛俱€?

### Fixed

- **鍥剧墖闄勪欢鏄剧ず鏇磋嚜鐒?*锛氬凡鍙戦€佸浘鐗囦繚鎸佸師姣斾緥锛屽鍥惧彲妯悜婊氬姩锛屽浘鐗囪鏄庡榻愬獟浣撳搴︼紱宸ュ叿杩斿洖鐨勫浘鐗囬檮浠朵篃鑳界ǔ瀹氭覆鏌撱€?
- **缂栬緫鍣ㄩ紶鏍囦笌蹇嵎閿綋楠屼慨澶?*锛歁onaco 缂栬緫鍣ㄦ柊澧炲彸閿彍鍗曪紙鍓垏 / 澶嶅埗 / 绮樿创 / 鍏ㄩ€?/ 鏌ユ壘锛夛紝骞朵慨澶?Monaco / 鏂囦欢鏍戜腑 `鈱楢` 鍏ㄩ€夊け鏁堢殑闂銆?
- **澶栭儴 Runtime 浼氳瘽鏇寸ǔ瀹?*锛欳odex / Claude Code / Gemini 鐨勯厤缃垏鎹€侀鐑細璇濄€佽涓柇鍥炲悎鍜屾帓闃熸秷鎭鐞嗘洿鍙潬锛屽噺灏戠┖杞€佸亣鎴愬姛鎴栫姸鎬佷覆绾裤€?
- **閫氱煡涓庢彃浠朵綋楠屼慨澶?*锛氬畾鏃朵换鍔￠€氱煡鐐瑰嚮鍙纭烦鍥炲搴斾細璇濓紱Plugin SDK slash commands 鑳芥纭樉绀哄苟淇濈暀蹇収銆?
- **涓婁笅鏂囦笌缁熻鏄剧ず淇**锛氫慨澶嶉儴鍒嗗宸ュ叿鍥炲悎 context 鐢ㄩ噺鐜笉鏇存柊銆佷細璇濈粺璁℃寔涔呭寲涓庢秷鎭畬鎴愪簨浠朵簰鐩稿奖鍝嶇殑闂銆?
- **Windows 涓庢瀯寤烘祦绋嬪姞鍥?*锛氭闈㈠疇鐗╁湪 Windows 涓婂彲鐢ㄦ€ф洿瀹屾暣锛屽苟鍔犲浐 Windows Rust 宸ュ叿閾句笌寮€鍙戞瀯寤烘祦绋嬨€?

---

## [0.2.33] - 2026-06-11

> 鏈増鎶婂伐浣滃尯鏂囦欢鏍戝崌绾т负涓€涓畬鏁寸殑鏂囦欢绠＄悊鍣?鈥斺€?閿洏瀵艰埅銆佽鍐呴噸鍛藉悕銆佸鍒?/ 鍓垏 / 绮樿创銆佸垹闄よ繘绯荤粺鍥炴敹绔欏彲鎾ら攢銆佹嫋鏀炬湁钀界偣棰勮锛汚I 宸ュ叿浜у嚭鐨勫浘鐗囩洿鎺ユ樉绀哄湪瀵硅瘽閲屽苟鑷姩瀛樺叆宸ヤ綔鍖恒€傚彟鏈夋瘡涓ā鍨嬪彲鍗曠嫭璁剧疆涓婁笅鏂囩獥鍙ｄ笌妯℃€併€佷腑闂存。澶т笂涓嬫枃妯″瀷锛?62K鈥?12K锛変笉鍐嶈鎸?200K 鎴柇锛涘苟淇浜嗕細璇濈粺璁?0 tokens銆佸帇缂╁悗鍗犵敤鏄剧ず寮傚父銆両M 閰嶇疆瑕嗙洊妗岄潰浼氳瘽銆佸垹闄や細璇濄€屽娲汇€嶇瓑涓€鎵归棶棰樸€?

### Added

- **宸ヤ綔鍖烘枃浠舵爲鍗囩骇涓哄畬鏁存枃浠剁鐞嗗櫒**锛氬鏍?VS Code 鐨勬枃浠剁鐞嗕綋楠?鈥斺€?鏂瑰悜閿?/ 棣栧瓧姣嶅畾浣嶇瓑閿洏瀵艰埅锛涜鍐呴噸鍛藉悕涓庢柊寤猴紙涓嶅啀寮瑰璇濇锛夛紱鈱楥 / 鈱榅 / 鈱榁 澶嶅埗銆佸壀鍒囥€佺矘璐达紝澶嶅埗鐨勬枃浠惰繕鑳界洿鎺ョ矘璐村埌缁堢鎴栬亰澶╄緭鍏ユ锛涘垹闄ら粯璁よ繘鍏ョ郴缁熷洖鏀剁珯锛團inder銆屾斁鍥炲師澶勩€嶅嵆鍙壘鍥烇級锛屸寴Z 鎴栧彸閿€屾挙閿€涓婁竴姝ユ搷浣溿€嶅彲鎾ら攢绉诲姩 / 閲嶅懡鍚?/ 鏂板缓 / 绮樿创锛涙嫋鏀炬枃浠舵椂鏈夋竻鏅扮殑钀界偣棰勮锛屼笉鍐嶈鏀惧埌鏍圭洰褰曪紱鍙抽敭鑿滃崟鏂板銆屽叏閫夈€嶃€?
- **AI 宸ュ叿浜у嚭鐨勫浘鐗囩洿鎺ユ樉绀哄湪瀵硅瘽閲?*锛圼#293](https://github.com/hamuna/HamunaAgent/issues/293)锛夛細浠绘剰宸ュ叿锛圡CP / 鍐呯疆锛夎繑鍥炵殑鍥剧墖鍗虫椂鍛堢幇鍦ㄥ伐鍏峰崱鐗囦腑锛屽苟鑷姩淇濆瓨鍒板伐浣滃尯 `hamuna_files/<宸ュ叿鍚?/` 鐩綍渚夸簬鍥炴壘锛涗細璇濇枃浠朵笉鍐嶅唴宓屽浘鐗囨暟鎹紝杈冩棭浼氳瘽鎵撳紑鏇村揩銆?
- **姣忎釜妯″瀷鍙崟鐙缃?*锛圼#325](https://github.com/hamuna/HamunaAgent/issues/325)锛夛細妯″瀷绠＄悊涓彲涓哄崟涓ā鍨嬭嚜瀹氫箟涓婁笅鏂囩獥鍙ｅぇ灏忋€佽緭鍏ユā鎬侊紙鍥剧墖 / 瑙嗛 / 闊抽锛変笌鏄剧ず鍚嶇О锛屽簲瀵圭涓夋柟渚涘簲鍟嗕俊鎭己澶辨垨涓嶅噯鐨勬儏鍐点€?
- **鍐呯疆 prompt-writer 鎶€鑳?*锛氳 AI 鎸夌郴缁熷寲鏂规硶璁哄府浣犳挵鍐欍€佷紭鍖栨彁绀鸿瘝銆?

### Fixed

- **澶т笂涓嬫枃妯″瀷涓嶅啀琚寜 200K 鎴柇**锛圼#335](https://github.com/hamuna/HamunaAgent/issues/335)锛夛細262K鈥?12K 绐楀彛鐨勬ā鍨嬶紙MiniMax / 璞嗗寘 / Kimi 绛夛級鐜板湪鑳界敤婊＄湡瀹炰笂涓嬫枃绐楀彛锛屼笉鍐嶈繃鏃╄嚜鍔ㄥ帇缂┿€侀檮浠朵笉鍐嶈鎸?200K 鎴柇銆?
- **浼氳瘽缁熻涓庝笂涓嬫枃鍗犵敤鏄剧ず**锛氫慨澶嶄細璇濈粺璁℃樉绀?0 tokens锛圼#331](https://github.com/hamuna/HamunaAgent/issues/331)锛夈€乣/compact` 鍘嬬缉鍚庝笂涓嬫枃鍗犵敤鏄剧ず 100% 鎴栦笉鍙兘鏁板瓧锛圼#323](https://github.com/hamuna/HamunaAgent/issues/323)锛夛紝浠ュ強閲嶆柊娣诲姞宸茬Щ闄ょ殑棰勭疆妯″瀷鏃跺嚭鐜伴噸澶嶆潯鐩殑闂銆?
- **IM 娓犻亾閰嶇疆涓嶅啀瑕嗙洊妗岄潰浼氳瘽**锛圼#327](https://github.com/hamuna/HamunaAgent/issues/327)锛夛細寮€鍚?IM 鏈哄櫒浜哄悗锛屾闈㈡鍦ㄨ繘琛岀殑浼氳瘽鐨勬ā鍨?/ 鏉冮檺閰嶇疆涓嶅啀琚笭閬撻厤缃悓姝ユ剰澶栬鐩栥€?
- **鍒犻櫎浼氳瘽褰诲簳鍒犻櫎**锛圼#336](https://github.com/hamuna/HamunaAgent/issues/336)锛夛細鍒犻櫎浼氳瘽鍚庝笉鍐嶅嚭鐜扮湅涓嶈鐨勩€屽菇鐏典細璇濇枃浠躲€嶇户缁崰鐢ㄧ鐩樸€?
- **IM / 瀹氭椂浠诲姟涓嶅啀鍋跺彂鎷垮埌涓婁竴杞洖澶?*锛氬閮?Runtime锛圕odex / Claude Code / Gemini锛変笅锛孖M 鏈哄櫒浜轰笌瀹氭椂浠诲姟鍋跺彂鏀跺埌涓婁竴杞唴瀹规垨绌哄洖澶嶇殑闂淇銆?
- **鐣岄潰娓愬彉鐏板甫淇**锛圼#333](https://github.com/hamuna/HamunaAgent/issues/333)锛夛細閮ㄥ垎绯荤粺涓婃繁鑹叉笎鍙樺鏄剧ず鐏拌壊姹″甫鐨勯棶棰樹慨澶嶃€?
- **鍒嗘爮缃戦〉棰勮鏇寸ǔ瀹?*锛氱獥鍙?/ 甯冨眬璋冩暣鏃跺垎鏍忕綉椤甸瑙堝伓鍙戦敊浣嶃€侀棯鐑佺殑闂淇銆?
- **Windows 鍚姩澶辫触鎻愮ず鏇村噯纭?*锛欰I 寮曟搸瀛愯繘绋嬪惎鍔ㄥけ璐ユ椂缁欏嚭鍩轰簬璇佹嵁鐨勮瘖鏂彁绀猴紝涓嶅啀绗肩粺褰掑洜浜?Git for Windows銆?
- **瀹夊叏涓庡彲闈犳€?*锛氫慨澶嶅伐浣滃尯鏂囦欢瀵煎叆鍙粡绗﹀彿閾炬帴璇诲彇鍙椾繚鎶ょ洰褰曠殑瀹夊叏闅愭偅锛涙嫋鍏ユ枃浠跺け璐ユ椂鐜板湪浼氭槑纭彁绀哄師鍥狅紝涓嶅啀闈欓粯蹇界暐銆?

---

## [0.2.32] - 2026-06-09

> 鏈増鏂板瀹炴椂 Context 鐢ㄩ噺鎸囩ず鍣?鈥斺€?瀵硅瘽鏃堕殢鏃剁湅鍒板綋鍓嶅崰鐢ㄤ簡澶氬皯涓婁笅鏂囩獥鍙ｏ紝鍐呯疆妯″瀷鍙竴閿櫤鑳藉帇缂╋紝鍏抽棴浼氳瘽閲嶅紑鍗虫仮澶嶆樉绀恒€傚彟鏈?`/loop` 涓€姝ュ紑鍚惊鐜换鍔°€佽亰澶╅噷鐨勬枃浠惰矾寰勶紙鍚弽寮曞彿鍐呯殑缁濆璺緞锛夊彲鐐瑰彲澶嶅埗銆佹ā鍨嬩緵搴斿晢鏂板灏忕背 MiMo 骞跺埛鏂板悇瀹堕缃ā鍨嬶紱骞朵慨澶嶄簡浼氳瘽鎭㈠鍋跺皵涓㈠け鏈€鏂版秷鎭€佷釜鍒棫浼氳瘽鎵撳紑鎶ラ敊锛屼互鍙婁竴鎵?Windows 鍏煎鎬ч棶棰樸€?

### Added

- **瀹炴椂 Context 鐢ㄩ噺鎸囩ず鍣?+ 鏅鸿兘鍘嬬缉**锛氬璇濇妯″瀷閫夋嫨鍣ㄥ乏渚ф柊澧炰竴涓幆褰㈡寚绀哄櫒锛岄殢鏃舵樉绀哄綋鍓嶅璇濆崰鐢ㄤ簡澶氬皯涓婁笅鏂囩獥鍙ｏ紝鎮仠鏌ョ湅璇︽儏锛涘唴缃ā鍨嬪彲涓€閿€屾櫤鑳藉帇缂┿€嶇簿绠€涓婁笅鏂囷紙绗笁鏂?Runtime 涓嶆樉绀哄帇缂╁叆鍙ｏ級銆傚叧闂細璇濆悗鍐嶆墦寮€锛屼細绔嬪嵆鎭㈠鏄剧ず涓婁竴杞粨鏉熸椂鐨勭湡瀹炲崰鐢ㄣ€?
- **`/loop` 涓€姝ュ紑鍚惊鐜换鍔?*锛氬湪杈撳叆妗嗚緭鍏?`/loop` 鍗冲彲鐩存帴鎵撳紑銆屾棤闄愬惊鐜€嶆ā寮忕殑瀹氭椂浠诲姟闈㈡澘锛堥粯璁ゅ凡鍕鹃€夈€屽厑璁?AI 鑷富缁撴潫浠诲姟銆嶏級锛屼笉蹇呭啀鎵嬪姩鍒囨崲涓や釜閫夐」銆傚悓鏃跺簲鐢ㄥ唴缃懡浠ゅ湪鏂滄潬鑿滃崟涓紭鍏堜簬鑷畾涔夋妧鑳?/ 鍛戒护灞曠ず銆?
- **鑱婂ぉ涓殑鏂囦欢璺緞鍙偣銆佸彲澶嶅埗**锛欰I 鍥炲閲屽啓鍦ㄥ弽寮曞彿浠ｇ爜鍧椾腑鐨勭粷瀵硅矾寰勭幇鍦ㄤ篃鑳界偣鍑绘墦寮€锛堟鍓嶄粎鐩稿璺緞鍙偣锛夛紱鏂囦欢璺緞鐨勫彸閿彍鍗曟柊澧炪€屽鍒躲€嶃€?
- **鏂板灏忕背 MiMo 妯″瀷渚涘簲鍟?*锛氶缃緵搴斿晢鍒楄〃鍔犲叆銆屽皬绫?MiMo锛堟寜閲忎粯璐癸級銆嶄笌銆屽皬绫?MiMo Token Plan锛堣闃咃級銆嶄袱涓叆鍙ｃ€?
- **鍙缃?Claude 浼氳瘽鏈湴淇濈暀澶╂暟**锛氳缃?鈫掋€屽叧浜庛€嶆柊澧炪€孋laude 浼氳瘽淇濈暀澶╂暟銆嶏紙榛樿 365 澶╋級锛屽欢闀挎湰鍦板璇濊褰曠殑淇濈暀鏃堕棿锛岄伩鍏嶈緝鏃╃殑浼氳瘽鍥犲埌鏈熻鑷姩娓呯悊鑰屾棤娉曟仮澶嶅巻鍙层€?
- **鍒锋柊鍚勫棰勭疆妯″瀷鍒楄〃**锛氭寜 2026 骞?6 鏈堝畼鏂规枃妗ｆ牎姝ｄ簡澶氬渚涘簲鍟嗙殑妯″瀷娓呭崟锛屼慨姝ｄ簡閮ㄥ垎浼氳皟鐢ㄥけ璐ョ殑妯″瀷 ID锛屽苟鏂板浜嗕竴鎵规柊鏃楄埌妯″瀷銆?

### Fixed

- **浼氳瘽鎭㈠鏇村彲闈?*锛氫慨澶嶄簡鎭㈠浼氳瘽鏃跺伓灏斿彧鏄剧ず鍒拌緝鏃╁巻鍙层€佹渶鏂板嚑鏉℃秷鎭€屾秷澶便€嶇殑闂锛堜綘鐨勬暟鎹缁堝畨鍏級锛屼互鍙婁釜鍒儏鍐典笅鎵撳紑杈冩棭鎴栬涓柇杩囩殑浼氳瘽浼氭暣绐楀彛鎶ャ€岀晫闈㈡覆鏌撳嚭閿欍€嶇殑闂锛涘簲鐢ㄩ噸鍚悗鎭㈠鐨勬爣绛鹃〉涔熸洿绋冲畾銆?
- **Windows 鍏煎鎬т慨澶?*锛氫慨澶嶄簡 Windows 涓婃棫鐗堝畾鏃朵换鍔″崌绾ф椂銆屾壘涓嶅埌宸ヤ綔鍖恒€嶃€佷换鍔″崱鐗囩己宸ヤ綔鍖哄悕 / 鍥炬爣銆佹渶杩戜細璇濆垪琛ㄧ┖鐧姐€佸伐浣滃尯绛涢€夊叏閮ㄦ樉绀恒€屽凡澶辨晥銆嶇瓑涓€绯诲垪鍥犺矾寰勬牸寮忎笉涓€鑷村鑷寸殑闂锛圼#320](https://github.com/hamuna/HamunaAgent/issues/320)锛夛紱淇浜嗗崌绾у悗鐢ㄦ埛鎶€鑳芥剰澶栨秷澶憋紙[#321](https://github.com/hamuna/HamunaAgent/issues/321)锛夛紱浠ュ強鍒嗘爮鎵撳紑缃戦〉棰勮鏃跺伓鍙戠殑鏄剧ず寮傚父锛圼#322](https://github.com/hamuna/HamunaAgent/issues/322)锛夈€?
- **鑳藉姏闈㈡澘閲嶅鍒嗛殧绾?*锛氬綋鍓嶄細璇濇湭鍚敤浠讳綍鑳藉姏鏃讹紝闈㈡澘椤堕儴涓嶅啀鍑虹幇涓ゆ潯鍙犲姞鐨勫垎闅旂嚎锛圼#314](https://github.com/hamuna/HamunaAgent/issues/314)锛夈€?

---

## [0.2.31] - 2026-06-07

> 鏈増鑱氱劍鎬ц兘涓庢祦鐣呭害锛氱偣寮€浼氳瘽鍗虫椂杩涘叆鑱婂ぉ鐣岄潰锛屼笉鍐嶆湁绾︿竴绉掔殑鏁寸獥鍙ｅ喕缁擄紱搴旂敤棣栨鍚姩涓庢柊寤烘爣绛鹃〉涔熸槑鏄炬洿蹇€備細璇濇仮澶嶅彉寰楁洿鍏嬪埗 鈥斺€?浣犱富鍔ㄩ€€鍑哄悗骞插噣鍚姩锛屽彧鏈夊穿婧冩垨銆岄噸鍚洿鏂般€嶅悗鎵嶆彁绀烘仮澶嶄笂娆″璇濄€傚彟鏈?Windows 鍏煎鎬т慨澶嶃€佸伐浣滃尯鏂囦欢鏍戜笉鍐嶉棯鐑侊紝浠ュ強榛樿宸ヤ綔鍖哄紑绠卞嵆鐢ㄧ殑涓诲姩 Agent 鑳藉姏銆?

### Added

- **閫€鍑哄師鍥犳劅鐭ョ殑浼氳瘽鎭㈠**锛圼#309](https://github.com/hamuna/HamunaAgent/issues/309)锛夛細鍚姩涓嶅啀鏃犲樊鍒己鍒舵仮澶嶄笂娆＄殑鎵€鏈夋爣绛鹃〉銆備綘涓诲姩閫€鍑猴紙鈱楺 / Dock / 鎵樼洏锛夋椂锛屼笅娆℃槸骞插噣鍚姩锛屼笉鍐嶈涓婃鐨勪細璇濇墦鎵帮紱鍙湁褰撲笂娆℃槸宕╂簝鎴栥€岄噸鍚洿鏂般€嶆椂锛屾墠鍦ㄦ爣棰樻爮鏄剧ず涓€涓彲鐐瑰彲鍙夌殑銆屾仮澶嶄笂娆″璇濄€嶅叆鍙ｏ紝鐢变綘鍐冲畾鏄惁鎭㈠銆?
- **榛樿宸ヤ綔鍖哄紑绠卞嵆鐢ㄧ殑涓诲姩 Agent 鑳藉姏**锛氶粯璁ょ殑 Mino 宸ヤ綔鍖猴紙浠ュ強浠庢ā鏉垮簱鏂板缓鐨?Mino 宸ヤ綔鍖猴級鐜板湪榛樿寮€鍚€屼富鍔?Agent 妯″紡銆嶏紝鍐呯疆蹇冭烦涓庤蹇嗘洿鏂?鈥斺€?鏂扮敤鎴风涓€娆℃墦寮€鍗虫槸涓€涓畬鏁寸殑 Agent 宸ヤ綔鍖猴紝鏃犻渶鎵嬪姩寮€鍚紙涓嶄細鑷姩鍒涘缓浠讳綍 IM 娓犻亾锛夈€?
- **浼氳瘽鍘嗗彶鏂板銆屾洿澶氥€嶈彍鍗曚笌銆屽湪鏂版爣绛鹃〉鎵撳紑銆?*锛氬伐浣滃尯鍘嗗彶閲岀殑浼氳瘽琛屼笉鍐嶅爢鍙犱竴鎺掓偓鍋滄寜閽?鈥斺€?楂橀鐨勩€屽湪鏂版爣绛鹃〉鎵撳紑銆嶇洿鎺ュ彲瑙侊紝鏀惰棌 / 瀵煎嚭 / 缁熻 / 鍒犻櫎鏀惰繘姣忚鐨勩€屾洿澶氥€?鈰? 鑿滃崟锛屽垪琛ㄦ洿娓呯埥銆?
- **鑱婂ぉ涓彸閿矾寰勫彲銆屽湪鏂囦欢鐩綍涓睍绀恒€?*锛氬湪鑱婂ぉ閲屽彸閿竴涓枃浠惰矾寰勶紝鍙洿鎺ュ湪绯荤粺鏂囦欢绠＄悊鍣ㄤ腑瀹氫綅鍒拌鏂囦欢銆?
- **宸ヤ綔鍖烘悳绱㈢粨鏋滃鑸紭鍖?*锛氭悳绱㈠伐浣滃尯鏂囦欢鍚庯紝鐐瑰嚮缁撴灉璺宠浆涓庨珮浜畾浣嶆洿椤烘墜銆?

### Fixed

- **鐐瑰紑浼氳瘽鍗虫椂杩涘叆锛屼笉鍐嶅崱椤?*锛氫粠鍚姩椤电偣寮€浼氳瘽銆佹垨鏂板缓浼氳瘽鏃讹紝鑱婂ぉ鐣岄潰鍗虫椂鍛堢幇锛屼笉鍐嶅嚭鐜扮害涓€绉掔殑鏁寸獥鍙ｅ喕缁擄紙鎵撳紑杈冩棭鐨勫巻鍙蹭細璇濆悓鏍峰嵆鏃讹級銆?
- **搴旂敤鍚姩涓庢柊寤烘爣绛鹃〉鏇村揩**锛氱簿绠€浜嗛灞忓姞杞戒綋绉€佹敼涓烘寜闇€鍔犺浇鍚勯〉闈紝棣栨鍚姩鍜屾柊寤烘爣绛鹃〉鏄庢樉鏇村揩銆?
- **宸ヤ綔鍖烘枃浠舵爲涓嶅啀闂儊**锛氬湪鏈夋枃浠舵寔缁啓鍏ワ紙AI / 寮€鍙戞湇鍔?/ git 绛夛級鏃讹紝鏂囦欢鏍戜笉鍐嶉绻侀棯鐑侊紱婊氬姩鍒板簳閮ㄦ椂椤堕儴闈㈠寘灞戜篃涓嶅啀鎶栧姩銆?
- **Windows 鍏煎鎬т慨澶?*锛氫慨澶嶄簡 Windows 涓?AI 鐢熸垚鍥剧墖涓嶆樉绀恒€侀儴鍒嗗浘琛?widget 绌虹櫧銆佹粴鍔ㄦ潯鍗犵敤甯冨眬瀵艰嚧閿欎綅銆佸垎鏍忛瑙堣繃娓℃挄瑁傜瓑闂銆?
- **蹇冭烦闂撮殧銆岃嚜瀹氫箟銆嶈緭鍏ヤ慨澶?*锛圼#310](https://github.com/hamuna/HamunaAgent/issues/310)锛夛細鑷畾涔夊績璺抽棿闅旀椂鍙互姝ｅ父杈撳叆鏁板瓧锛屼笉鍐嶈涓€旀竻绌烘垨璇Е鎴愰璁惧€笺€?
- **鐢熸垚鐨勯煶棰戝崱鐗囬噸鏂拌璁′负鎾斁鍣?*锛欰I 鐢熸垚鐨勮闊充互鏇村畬鏁寸殑鎾斁鍣ㄥ崱鐗囧湪瀵硅瘽娴佷腑鍐呰仈鍛堢幇锛屾敮鎸佹殏鍋?/ 缁х画涓庤繘搴︽煡鐪嬨€?

---

## [0.2.30] - 2026-06-05

> 鏈増鑱氱劍浼氳瘽鐨勫彲璇绘€т笌鐢熸垚鍐呭鐨勫憟鐜帮細瀵硅瘽浼氳嚜鍔ㄨ幏寰椾竴涓究浜庢棩鍚庢绱㈢殑鏍囬锛汚I 鐢熸垚鐨勮闊?/ 鍥剧墖鐩存帴浣滀负鑱婂ぉ闄勪欢鍛堢幇锛屽彲鎾斁銆佸彲鏌ョ湅锛涚涓夋柟渚涘簲鍟嗛獙璇佸け璐ユ椂涔熶細鍛婅瘔浣犵湡瀹炲師鍥狅紝鑰屼笉鏄缁熺殑銆岄獙璇佽秴鏃躲€嶃€傚彟淇浜嗘柊寤烘爣绛鹃〉鐭殏榛勫睆銆佺偣銆屽仠姝€嶈寮归敊璇€佹爣绛惧唴妯″瀷 / 鏉冮檺鍒囨崲涓㈠け绛変綋楠岄棶棰樸€?

### Added

- **瀵硅瘽鑷姩鐢熸垚鏍囬**锛圼#296](https://github.com/hamuna/HamunaAgent/issues/296)锛夛細瀵硅瘽杩涜鍒扮 2 杞悗锛屼細鑷姩鐢熸垚涓€涓究浜庢棩鍚庡湪浼氳瘽鍒楄〃閲屼竴鐪艰鍑虹殑鏍囬锛堝敖閲忎繚鐣欓」鐩悕銆佺紪鍙枫€佹枃浠跺悕绛夌嫭鐗归敋鐐癸級銆傛敼鐢卞悗绔粺涓€鐢熸垚锛屽洜姝?Chat銆両M 鏈哄櫒浜恒€佸畾鏃朵换鍔°€佸悗鍙颁换鍔＄殑浼氳瘽閮借兘鎷垮埌鏍囬锛涙鍓嶅彧鏈夋墦寮€鐫€鐨勮亰澶╂爣绛句細鐢熸垚锛屽叧闂垨鍒锋柊鍚庡氨涓簡銆?
- **鐢熸垚鐨勮闊?/ 鍥剧墖鐩存帴鎴愪负鑱婂ぉ闄勪欢**锛氱敤璇煶鍚堟垚锛坋dge-tts锛夌敓鎴愮殑闊抽銆佺敤 Gemini 鐢熸垚鎴栫紪杈戠殑鍥剧墖锛岀幇鍦ㄧ洿鎺ヤ綔涓鸿亰澶╅檮浠跺憟鐜?鈥斺€?闊抽鍙唴鑱旀挱鏀俱€佸浘鐗囧彲鏌ョ湅锛屼笉鍐嶅彧鏄竴琛屾枃浠惰矾寰勬枃瀛椼€侰odex 绛夊閮?Runtime 鐨勫畼鏂逛骇鍥惧伐鍏蜂篃璧板悓涓€濂楀憟鐜扮閬撱€?

### Fixed

- **渚涘簲鍟嗛獙璇佸け璐ユ樉绀虹湡瀹炲師鍥?*锛氱涓夋柟渚涘簲鍟嗙殑 API Key 楠岃瘉澶辫触鏃讹紝涓嶅啀涓€寰嬫彁绀恒€岄獙璇佽秴鏃讹紝璇锋鏌ョ綉缁滆繛鎺ャ€嶃€傜幇鍦ㄤ細鍖哄垎骞舵樉绀虹湡瀹炲師鍥?鈥斺€?妯″瀷涓嶅瓨鍦ㄣ€佷綑棰濅笉瓒?/ 娆犺垂銆並ey 鍙楅檺銆丅ase URL 閿欒銆佹垨渚涘簲鍟嗚繑鍥炵殑鐪熷疄 HTTP 鐘舵€侊紝骞堕檮銆岃鎯呫€嶆寜閽究浜庢帓鏌ャ€?
- **鍒犻櫎 API Key 鏃朵笉鍐嶅埛灞忔姤閿?*锛圼#306](https://github.com/hamuna/HamunaAgent/issues/306)锛夛細閫€鏍兼垨娓呯┖ API Key 杈撳叆妗嗘椂锛屼笉鍐嶆瘡鍒犱竴涓瓧绗﹀氨瑙﹀彂涓€娆￠獙璇併€佸爢鍙犲嚭涓€涓层€孠ey 鏃犳晥銆嶆彁绀恒€傚彧鏈夌矘璐淬€佹鍚戣緭鍏ャ€佹垨鏇挎崲鎴愬彟涓€涓?Key 鎵嶄細瑙﹀彂楠岃瘉銆?
- **鏂板缓鏍囩椤典笉鍐嶇煭鏆傞粍灞?*锛氭柊寤烘爣绛鹃〉鐜板湪鍗虫椂鏄剧ず鍐呭锛屼笉鍐嶅嚭鐜?1鈥? 绉掔殑鍏ㄥ睆绌虹櫧锛堜織绉般€岄粍灞忋€嶏級銆?
- **鐐广€屽仠姝€嶄笉鍐嶅脊鍑哄唴閮ㄨ瘖鏂敊璇?*锛圼#307](https://github.com/hamuna/HamunaAgent/issues/307)锛夛細鎵嬪姩涓 AI 鍥炲悎鏃讹紝涓嶅啀鎶婂唴閮ㄨ瘖鏂俊鎭綋鎴愭姤閿欐í骞呭脊鍑猴紙妗岄潰銆両M 杞彂銆佸閮?Runtime 涓夊涓€鑷达級銆?
- **鏍囩鍐呭垏鎹㈡ā鍨?/ 鏉冮檺妯″紡鍚庝笉鍐嶄涪澶?*锛圼#305](https://github.com/hamuna/HamunaAgent/issues/305)锛夛細鍦ㄦ煇涓爣绛惧唴涓存椂鍒囨崲鐨勬ā鍨嬫垨鏉冮檺妯″紡锛屽叧闂爣绛惧啀閲嶆柊鎵撳紑鍚庤兘姝ｇ‘淇濈暀銆?
- **浠呬慨鏀?MCP 鐜鍙橀噺涔熷嵆鏃剁敓鏁?*锛圼#303](https://github.com/hamuna/HamunaAgent/issues/303)锛夛細鍙敼鏌愪釜 MCP 宸ュ叿鐨勭幆澧冨彉閲忥紙娌℃湁澧炲垹宸ュ叿锛夋椂锛屾敼鍔ㄧ幇鍦ㄤ細鍗虫椂鍚屾鍒板綋鍓嶆鍦ㄥ璇濈殑 Chat锛屾棤闇€閲嶅惎浼氳瘽銆?
- **@ 鎻愬強鏂囦欢鎼滅储甯冨眬浼樺寲**锛氳緭鍏?`@` 鎻愬強鏂囦欢鏃讹紝鎼滅储缁撴灉鐨勬帓鐗堟洿娓呮櫚鏄撹銆?
- **Windows 渚挎惡鐗堝彲姝ｅ父鍚姩**锛氫慨姝ｄ簡 Windows 渚挎惡鐗堬紙portable锛夊彲鎵ц鏂囦欢鐨勫懡鍚嶏紝渚挎惡鍖呬笉鍐嶅洜姝ゆ棤娉曞惎鍔ㄣ€?

---

## [0.2.29] - 2026-06-04

> 鏈増鑱氱劍杈撳叆涓庨厤缃綋楠岋細鑱婂ぉ鍙戦€侀敭鍙嚜瀹氫箟骞跺湪鎵€鏈夊璇濊緭鍏ユ缁熶竴锛涗慨澶嶄簡鍒囨崲浼氳瘽鏃舵ā鍨?/ Provider 琚潤榛橀噸缃€丄gent 娓犻亾閰嶇疆寮傚父瀵艰嚧鑷惎澶辫触绛夐棶棰橈紱澶栭儴 Runtime锛圕odex / Claude Code / Gemini锛夌殑璁板繂鏇存柊涓庡瓙 agent 瀵屽獟浣撲骇鐗╀篃鏇村畬鍠勩€?

### Added

- **鑱婂ぉ鍙戦€侀敭鍙嚜瀹氫箟**锛氭柊澧炪€屽揩鎹烽敭銆嶈缃尯锛屾秷鎭彂閫侀敭鍙湪銆孍nter 鍙戦€併€嶄笌銆屸寴/Ctrl + Enter 鍙戦€併€嶄箣闂村垏鎹紝骞跺湪涓诲璇濇銆丄I 灏忓姪鐞嗐€侀棶棰樺弽棣堜笁澶勭粺涓€鐢熸晥銆傛部鐢ㄦ棫涔犳儻鐨勭敤鎴烽粯璁や粛鏄?Enter 鍙戦€侊紝鍗囩骇鍚庢棤鎰熺煡鍙樺寲銆?
- **鏂囦欢宸ュ叿鍗＄墖璺緞鍙偣鍑?*锛歐rite / Edit / Read 绛夊伐鍏峰崱鐗囦腑鐨勬枃浠惰矾寰勶紝鐜板湪鍜?AI 姝ｆ枃閲岀殑璺緞涓€鏍峰彲鐐瑰嚮 鈥斺€?棰勮銆佸紩鐢ㄣ€佹墦寮€銆佹墦寮€鎵€鍦ㄦ枃浠跺す锛堣矾寰勪笉瀛樺湪鎴栭潪鑱婂ぉ鍦烘櫙鏃堕€€鍖栦负鏅€氭樉绀猴級銆?

### Fixed

- **鍒囨崲浼氳瘽涓嶅啀闈欓粯閲嶇疆妯″瀷 / Provider**锛圼#300](https://github.com/hamuna/HamunaAgent/issues/300)锛夛細姝ゅ墠鍒囧洖涓€涓粦瀹氫簡涓嶅彲鐢?Provider锛堢己 API Key / 宸茬鐢級鐨勪細璇濇椂锛屼細闈欓粯鍥為€€鍒扮涓€涓彲鐢?Provider 骞舵妸妯″瀷瑕嗙洊鎴愬畠鐨勯粯璁ゆā鍨嬶紝瀵艰嚧涓嬩竴鏉℃秷鎭璁¤垂鍒伴敊璇殑 Provider锛?02锛夈€傜幇鍦ㄤ細淇濈暀浣?pin 鐨勫悎娉曟ā鍨嬶紱Provider 涓嶅彲鐢ㄦ椂鎷︽埅鍙戦€佸苟鏄庣‘鎻愮ず锛岃€屼笉鏄倓鎮勫垏璧般€侀敊璇璐广€?
- **Agent 娓犻亾閰嶇疆鏇村仴澹?*锛圼#301](https://github.com/hamuna/HamunaAgent/issues/301)锛夛細淇浜?Agent 鐨?Provider / MCP 閰嶇疆鍦ㄦ煇浜涙儏鍐典笅琚瓨鎴愬璞★紙鑰岄潪瀛楃涓插寲 JSON锛夛紝瀵艰嚧娓犻亾鍚姩鎶?`invalid type: map`銆佺敋鑷冲紑鏈烘椂鍏ㄩ儴 Agent 鑷惎澶辫触鐨勯棶棰樸€傜幇鍦ㄥ姞杞芥椂鑷姩褰掍竴鍖栵紝涓斿崟涓崯鍧忕殑 Agent 涓嶅啀鎷栧灝鍏跺畠 Agent 鐨勮嚜鍚€?
- **澶栭儴 Runtime 璁板繂鏇存柊淇**锛氫娇鐢?Codex / Claude Code / Gemini 澶栭儴 Runtime 鐨勪細璇濓紝瀹氭椂璁板繂鏇存柊姝ゅ墠浼氶潤榛樼┖杞紙0 杞€佸亣鎴愬姛锛岀暀涓嬪鍎挎皵娉★級銆傜幇鍦ㄦ纭蛋瀵瑰簲 Runtime 鎵ц锛屽苟浠ョ湡瀹炲洖鍚堟垚鍔熶负鍑嗐€?
- **涓枃杈撳叆娉曡鍙戜慨澶?*锛圼#123](https://github.com/hamuna/HamunaAgent/issues/123)锛夛細AI 灏忓姪鐞嗕笌闂鍙嶉杈撳叆妗嗭紝鍦ㄧ敤涓枃 / 鏃ユ枃杈撳叆娉曢€夎瘝鏃舵寜鍥炶溅涓嶅啀璇彂閫併€?
- **宓屽瀛?agent 鍥剧墖浜х墿鏄剧ず淇**锛氫娇鐢?Codex 澶栭儴 Runtime 鏃讹紝瀛?agent 鐢熸垚鐨勫浘鐗囩瓑瀵屽獟浣撲骇鐗╂鍓嶄細琚涪寮冦€佸彧鏄剧ず涓€琛屾枃瀛楋紱鐜板湪鑳藉儚涓绘祦绋嬩竴鏍锋纭覆鏌撳浘搴撱€?
- **鍝嶅簲瓒呮椂鍚庤嚜鍔ㄦ仮澶?*锛欰I 鍥炲悎鍥犻暱鏃堕棿鏃犲搷搴旇涓鍚庯紝鐜板湪浼氳嚜鍔ㄧ画涓婄户缁墽琛岋紝涓嶅啀鍗′綇銆侀渶瑕佹墜鍔ㄩ噸鍙戙€?

---

## [0.2.28] - 2026-06-03

> 鏈増鑱氱劍瀹夊叏涓庣ǔ瀹氭€э細Plan锛堣鍒掞級妯″紡鐜板湪鐪熸寮哄埗鍙锛屾潨缁濈涓夋柟妯″瀷鍦ㄨ鍒掗樁娈佃鎵ц鍐欐搷浣滄垨鍛戒护锛涖€岄噸鍚洿鏂般€嶅悗鐨勬爣绛鹃〉鎭㈠涔熸洿鍙潬銆?

### Fixed

- **Plan锛堣鍒掞級妯″紡鐜板湪鐪熸寮哄埗鍙**锛圼#295](https://github.com/hamuna/HamunaAgent/issues/295)锛夛細姝ゅ墠鍦?Plan 妯″紡涓嬶紝閮ㄥ垎绗笁鏂规ā鍨嬩粛鍙兘涓嶇粡瀹℃壒灏辩洿鎺ユ墽琛屽啓鏂囦欢銆佽繍琛屽懡浠ょ瓑鏈夊壇浣滅敤鐨勬搷浣滐紝瀛樺湪璇搷浣滈闄┿€傜幇鍦ㄨ繖绫绘搷浣滀細琚‖鎬ф嫤鎴?鈥斺€?Plan 妯″紡涓?AI 鍙兘鍋氬彧璇昏皟鐮斾笌瑙勫垝锛屽繀椤荤粡浣犲鎵归€€鍑?Plan 妯″紡鍚庢墠鑳芥墽琛屽啓鎿嶄綔锛堝唴缃鍙栥€佹悳绱笌銆屽悜鐢ㄦ埛鎻愰棶 / 鎻愪氦鏂规銆嶄笉鍙楀奖鍝嶏級銆?
- **銆岄噸鍚洿鏂般€嶅悗鏍囩椤垫仮澶嶆洿鍙潬**锛圼#232](https://github.com/hamuna/HamunaAgent/issues/232) 鍔犲浐锛夛細鏍囩鎭㈠姝ゅ墠鍙啓 localStorage锛岃€?WebView 鎶?localStorage 钀界洏鏄紓姝ョ殑鈥斺€旂偣銆岄噸鍚洿鏂般€嶆椂杩涚▼琚珛鍗冲己鍒堕€€鍑猴紙Windows 璧?NSIS `exit(0)`銆乵acOS 璧?`relaunch()`锛夛紝鏈€鍚庝竴娆″啓鍏ュ彲鑳借繕娌¤惤鐩樺氨涓簡锛屽鑷撮噸鍚悗鏍囩娌℃仮澶嶃€傜幇鍦ㄥ湪閫€鍑哄墠棰濆鎶婃爣绛惧揩鐓?fsync 钀界洏鍒?`~/.hamuna/open-tabs.json`锛堝鐢?config.json 鐨勫師瀛愬啓锛夛紝閲嶅惎鏃惰嫢 localStorage 璇诲埌绌哄氨浠庤繖涓厹搴曞揩鐓ф仮澶嶏紝鐢ㄥ畬鍗冲垹銆?

---

## [0.2.27] - 2026-06-02

> 鏈増鑱氱劍澶栭儴 Runtime锛堝挨鍏?Codex锛夌殑澶?agent 浣撻獙涓庤秴闀夸細璇濈ǔ瀹氭€э細Codex 瀛?agent 鐨勫伐鍏疯皟鐢ㄧ幇鍦ㄥ儚鍐呯疆 Task 涓€鏍锋姌鍙犲睍绀猴紱澶栭儴 Runtime 鏀寔鍥炲悎涓€旀帓闃熸秷鎭紱淇浜嗗寘鍚ぇ閲忓伐鍏疯緭鍑虹殑瓒呴暱浼氳瘽閲嶅紑鍚庡唴瀹规埅鏂殑闂锛涚敓鎴愬紡 UI 鍥捐〃鍐呯疆銆佹洿绋冲畾銆?

### Added

- **Codex 瀛?agent 宸ュ叿璋冪敤鎶樺彔灞曠ず**锛氫娇鐢?Codex 澶栭儴 Runtime 涓斾富 agent 娲剧敓瀛?agent 骞惰骞叉椿鏃讹紝瀛?agent 鐨勫伐鍏疯皟鐢ㄧ幇鍦ㄦ姌鍙犲湪瀵瑰簲鐨勫瓙 agent 鍗＄墖鍐呫€佸彲灞曞紑鏌ョ湅锛屼笉鍐嶅钩閾烘贩鍦ㄤ富瀵硅瘽娴侀噷 鈥斺€?涓庡唴缃?Runtime 鐨?Task 鍗＄墖浣撻獙涓€鑷淬€?
- **鐢熸垚寮?UI 鍥捐〃寮€绠卞嵆鐢?*锛氬浘琛ㄧ被 Widget 鐜板湪鍐呯疆 Chart.js 骞跺湪娌欑鍐呰仈娉ㄥ叆锛屼笉鍐嶄緷璧栧閮?CDN 鈥斺€?瑙ｅ喅浜?Windows 涓婂浘琛?Widget 鍋跺彂绌虹櫧鐨勯棶棰橈紙娌欑 CSP 鍦?Chromium/WebView2 涓嬩細缁ф壙鐖堕〉闄愬埗锛屾嫤鎺夊閮ㄨ剼鏈級锛涘悓鏃舵斁寮€ Google Fonts锛學idget 鍙娇鐢ㄦ洿涓板瘜鐨勫瓧浣撱€俉idget 鑴氭湰鎵ц澶辫触鏃朵細鏄惧紡鎻愮ず锛屼笉鍐嶉潤榛樼┖鐧姐€?
- **澶栭儴 Runtime 鏀寔鍥炲悎涓€旀帓闃熸秷鎭?*锛氫娇鐢?Claude Code / Codex / Gemini 澶栭儴 Runtime 鏃讹紝AI 鍥炲悎杩涜涓緭鍏ョ殑娑堟伅浼氭帓闃燂紝鍥炲悎缁撴潫鍚庤嚜鍔ㄦ寜搴忓彂閫侊紝琛屼负涓庡唴缃?Runtime 瀵归綈銆?

### Fixed

- **瓒呴暱浼氳瘽鎭㈠鍚庡唴瀹规埅鏂?*锛氬寘鍚ぇ閲忓伐鍏疯緭鍑虹殑瓒呴暱浼氳瘽锛堝挨鍏?Codex 瀛?agent 鎵归噺浜у嚭鐨勫洖鍚堬級閲嶆柊鎵撳紑鏃讹紝鍘嗗彶涓嶅啀鍗″湪涓棿鏌愭潯娑堟伅銆佸悗缁唴瀹逛笉鏄剧ず锛涚幇鍦ㄤ細瀹屾暣鍔犺浇锛屼釜鍒秴澶х殑鍗曟潯娑堟伅鎶樺彔涓洪瑙堬紝瀹屾暣鍐呭浠嶄繚瀛樺湪鏈湴浼氳瘽鏂囦欢銆?
- **HTML 棰勮绐楀彛瀹氫綅寮傚父**锛圼#290](https://github.com/hamuna/HamunaAgent/issues/290)锛夛細鐐瑰嚮鏂囦欢鍚嶉瑙?HTML 鏃讹紝鍐呭祵娴忚鍣ㄦ湁鏃朵互 0 瀹藉害鍒涘缓銆佹偓娴鐩栧湪鑱婂ぉ鍖哄煙涓婃柟鑰岄潪鏄剧ず鍦ㄥ彸渚ф祻瑙堝櫒闈㈡澘銆傛牴鍥犳槸鍙充晶鍒嗘爮瀹瑰櫒鍦ㄨ亰澶╁尯 300ms 瀹藉害杩囨浮鍔ㄧ敾鏈熼棿瀹藉害浠嶄负 0锛屽垱寤烘椂璇诲埌鐨勫昂瀵告槸 0銆傜幇宸叉敼涓虹瓑瀹瑰櫒瀹屾垚甯冨眬鍚庡啀鍒涘缓 webview锛屽苟鍦ㄥ墠鍚庣涓や晶閮芥嫤鎴€€鍖栧昂瀵搞€?
- **寮哄埗鍙戦€佷細娴幇鍦ㄩ€旀帓闃熸秷鎭?*锛圼#289](https://github.com/hamuna/HamunaAgent/issues/289)锛夛細瀵规帓闃熸秷鎭偣銆岀珛鍗冲彂閫併€嶆椂锛屾鍦ㄥ鐞嗕腑鐨勯偅鏉℃秷鎭細姝ｇ‘娴幇涓哄璇濇皵娉★紙鑰岄潪琚涪寮冿級锛屼笌銆屽仠姝€嶈涔夊尯鍒嗗紑銆?
- **澶氶€夐棶绛斿洖绛斾涪澶?*锛氬崌绾?SDK 0.3.158 鍚庯紝鍐呯疆銆屽悜鐢ㄦ埛鎻愰棶銆嶅伐鍏锋敼涓烘寜闂鏂囨湰鍥炲～绛旀锛屾棫鐨勬寜搴忓彿鍥炲～浼氳妯″瀷鏀跺埌銆岀敤鎴锋湭浣滅瓟銆嶃€傜幇宸叉敼涓烘寜闂鏂囨湰浣滅瓟妗堥敭銆?
- **鎬濊€冨潡鍦ㄦ祦寮忔湡闂翠笉鍐嶆姈鍔?*锛欰I 鍥炲娴佸紡杈撳嚭鏃讹紝鎬濊€冨潡涓嶅啀鑷姩灞曞紑 / 鎶樺彔锛涘睍寮€鏌愪釜宸ュ叿鎵ц琛屽悗涔熶細淇濇寔灞曞紑锛屼笉浼氬洜鎶樺彔鍗歌浇鑰屼涪澶卞凡鍔犺浇鍐呭銆?
- **OpenClaw 娓犻亾鐘舵€佹寜娓犻亾闅旂**锛氬涓?IM 娓犻亾浣跨敤 OpenClaw 鎻掍欢鏃讹紝鍚勮嚜鐨勬湰鍦扮櫥褰曠姸鎬佺浉浜掗殧绂伙紝涓嶅啀涓插埌鍚屼竴涓?`~/.openclaw` 瀹炰緥銆?
- **宸ヤ綔鍖烘枃浠舵爲鏄剧ず鏋勫缓鐩綍**锛氭枃浠舵爲鐜板湪浼氭樉绀?`node_modules` / `dist` 绛夋瀯寤轰骇鐗╃洰褰曪紙鎳掑姞杞姐€佹湁涓婇檺锛屼笉褰卞搷鎬ц兘锛夈€?
- **娓呯悊 Windows 娈嬬暀鏇存柊涓存椂鐩綍**锛氳嚜鍔ㄦ洿鏂板悗浼氭竻鐞嗗巻鍙茬増鏈仐鐣欑殑鏇存柊涓存椂鐩綍锛岄伩鍏嶇鐩樺崰鐢ㄧ疮绉€?

### Developer

- **Eager Fork锛堥粯璁ゅ紑鍚級**锛氫細璇濆垎鍙夋敼涓哄垱寤虹嫭绔?SDK 浼氳瘽锛坄forkSession()`锛夛紝鍒嗗弶鍚庝綔涓烘櫘閫氫細璇濇仮澶嶏紝瑙勯伩鏃?`forkFrom` 鐘舵€佹満涓?fork-at-tail 閫€鍖栵紱鍙湪 璁剧疆 鈫?鍏充簬 鐨勫紑鍙戣€呭紑鍏充腑鍏抽棴銆俁ewind 鎴柇鍦ㄥ喎閲嶈浇鍚庝篃鑳芥寔涔呯敓鏁堛€?

---

## [0.2.26] - 2026-05-31

> 鏈増鑱氱劍绗笁鏂规ā鍨嬩綋楠岋細淇浜?OpenAI 鍏煎鍗忚渚涘簲鍟嗐€屼娇鐢ㄧ粺璁′竴鐩翠负 0銆嶇殑闂锛屾柊澧?Claude Opus 4.8锛屽苟璁╃涓夋柟妯″瀷鐨勪笂涓嬫枃闀垮害璇嗗埆鏇村噯纭紙涓嶅啀琚竴鍒€鍒囨寜 200K 澶勭悊锛夈€?

### Added

- **鏂板 Claude Opus 4.8**锛氭ā鍨嬪垪琛ㄦ柊澧?Opus 4.8锛岄粯璁?Opus 鍚屾鍗囩骇鍒?4.8锛堣闃?/ API 鍏辩敤锛夈€?
- **绗笁鏂规ā鍨嬩笂涓嬫枃闀垮害鑷姩璇嗗埆鏇村噯**锛氭帴鍏ョぞ鍖烘ā鍨嬪簱鏁版嵁鍚庯紝閭ｄ簺鎺ュ彛鏈韩涓嶈繑鍥炰笂涓嬫枃绐楀彛澶у皬鐨勭涓夋柟妯″瀷涔熻兘琚纭瘑鍒紝闀夸笂涓嬫枃涓嶅啀琚敊璇湴鎸?200K 鎴柇銆傦紙鍙湪 璁剧疆 鈫?寮€鍙戣€?涓叧闂嚜鍔ㄦ洿鏂帮級

### Fixed

- **OpenAI 鍗忚渚涘簲鍟嗙殑 token 浣跨敤缁熻**锛圼#277](https://github.com/hamuna/HamunaAgent/issues/277)锛夛細浣跨敤 OpenAI 鍏煎鍗忚鐨勭涓夋柟渚涘簲鍟嗭紙濡?APIFree锛夋椂锛屼娇鐢ㄧ粺璁′笉鍐嶄竴鐩存樉绀?0锛岃緭鍏?/ 杈撳嚭 token 鑳芥纭粺璁°€?

---

## [0.2.25] - 2026-05-30

> 鏈増鑱氱劍銆屽叧鎺夊啀鍥炴潵涓嶄涪涓婁笅鏂囥€嶏細閲嶅惎 / 鏇存柊鍚庤嚜鍔ㄦ仮澶嶄箣鍓嶆墦寮€鐨勪細璇濇爣绛撅紝鎬濊€冭繃绋嬩笌鍥炲鍙崟鐙鍑猴紝鍘嗗彶瀵硅瘽鏀寔鎸?ID 鐩磋揪锛涘悓鏃舵柊澧炲悗鍙板瓙浠诲姟鐨勬潈闄愮瓥鐣ワ紝骞跺姞鍥轰簡瀹氭椂浠诲姟涓?IM 娓犻亾鐨勮嚜鍔ㄦ仮澶嶃€?

### Added

- **閲嶅惎鍚庤嚜鍔ㄦ仮澶嶄細璇濇爣绛?*锛圼#232](https://github.com/hamuna/HamunaAgent/issues/232)锛夛細閲嶅惎鎴栨洿鏂板簲鐢ㄥ悗锛屼箣鍓嶆墦寮€鐨勮亰澶╂爣绛句細鑷姩鎭㈠锛屼笉鐢ㄥ啀涓€涓釜閲嶆柊鎵撳紑銆?
- **鎬濊€冭繃绋嬩笌鍥炲鏀寔瀵煎嚭**锛氳亰澶╀腑鐨?AI 鎬濊€冨潡鍜屽崟鏉″洖澶嶇幇鍦ㄥ彲浠ュ崟鐙鍒舵垨瀵煎嚭涓?Markdown 鏂囦欢銆?
- **鍘嗗彶瀵硅瘽鏀寔鎸?ID 璺宠浆**锛圼#260](https://github.com/hamuna/HamunaAgent/issues/260)锛夛細鍦ㄥ巻鍙插璇濇悳绱㈡绮樿创浼氳瘽 ID锛屽嵆鍙洿鎺ュ畾浣嶅埌瀵瑰簲浼氳瘽銆?
- **鍚庡彴鏅鸿兘浣撴潈闄愮瓥鐣?*锛圼#264](https://github.com/hamuna/HamunaAgent/issues/264)锛夛細鏂板鍚庡彴杩愯瀛愪换鍔＄殑宸ュ叿鏉冮檺绛栫暐锛屽彲閫夋嫨缁ф壙褰撳墠浼氳瘽鐨勬巿鏉冩垨瀹屽叏鑷富鎵ц锛屽悗鍙颁换鍔′笉鍐嶅洜鏃犱汉鏀捐鑰岃闈欓粯鎷掔粷銆?

### Fixed

- **璁剧疆椤垫樉绀虹湡瀹炰粨搴撳湴鍧€**锛圼#256](https://github.com/hamuna/HamunaAgent/issues/256)锛夛細鍏充簬椤佃剼鐨?GitHub 閾炬帴鐜板湪鎸囧悜鐪熷疄鐨勯」鐩粨搴撱€?
- **浼氳瘽鏍囬鏄剧ず鏇村共鍑€**锛氭爣棰樻埅鏂墠浼氬厛鍓ョ绯荤粺鍖呰鏂囨湰锛屾樉绀烘洿璐磋繎鐪熷疄鍐呭銆?
- **淇杈撳叆娉曢噸澶嶈緭鍏?*锛氬湪甯︽枃浠跺紩鐢ㄧ殑杈撳叆妗嗕腑浣跨敤涓枃杈撳叆娉曪紝涓嶅啀浜х敓閲嶅瀛楃銆?
- **瀹氭椂浠诲姟涓庢笭閬撴仮澶嶆洿绋冲畾**锛氬姞鍥轰簡瀹氭椂浠诲姟鍜?IM Agent 娓犻亾鐨勮嚜鍔ㄦ仮澶嶉€昏緫锛屽紓甯稿悗鑳芥洿鍙潬鍦拌嚜琛屾媺璧枫€?

---

## [0.2.24] - 2026-05-28

> 鏈増鑱氱劍銆岄厤缃彲璇婃柇銆佷氦鎺ヤ笉涓茬嚎銆侀暱涓婁笅鏂囦笉璇潃銆嶏細璁剧疆椤佃兘鐩存帴妫€鏌?Provider 涓庝唬鐞嗚繛閫氭€э紝Agent Channel / IM 浼氳瘽浜ゆ帴鏇寸ǔ瀹氾紝Codex Runtime 鍦ㄨ秴闀夸笂涓嬫枃涓嬩笉鍐嶅鏄撹杩囨棭涓锛涘悓鏃惰ˉ榻愮敓鎴愬紡 UI 鍥炲銆佷换鍔￠瑙堝拰鏇存柊璁板綍鍏ュ彛绛変綋楠岀粏鑺傘€?

### Added

- **Provider / 浠ｇ悊杩為€氭€ц瘖鏂?*锛氬湪璁剧疆閲岄獙璇佹ā鍨嬩緵搴斿晢鍓嶏紝浼氬厛妫€鏌ョ洰鏍囧湴鍧€鏄惁鍙揪锛涗唬鐞嗗紑鍚悗涔熶細鑷姩鏄剧ず杩為€氭€х粨鏋溿€傜綉缁滀笉鍙揪鏃讹紝閿欒鎻愮ず鍙洿鎺ヨ烦鍒颁唬鐞嗛厤缃尯鍩燂紝鏈湴 Ollama / LM Studio 绛夊湴鍧€涓嶄細鍐嶈绯荤粺浠ｇ悊骞叉壈銆?
- **璁剧疆椤垫洿鏂拌褰曞叆鍙?*锛氬叧浜庡尯鍩熸柊澧?GitHub / Release 鍏ュ彛锛屾鏌ユ洿鏂版梺涔熻兘鐩存帴鏌ョ湅鍘嗗彶鐗堟湰璇存槑銆?

### Fixed

- **Agent Channel / IM 浼氳瘽浜ゆ帴涓嶅啀涓插埌鏃т細璇?*锛氭妸妗岄潰瀵硅瘽浜ゆ帴鍒?IM 棰戦亾銆侀閬撻棿鍒囨崲鎴栧鐢ㄥ凡鏈夐閬撴椂锛屼細姝ｇ‘鏇存柊鐩爣浼氳瘽缁戝畾骞舵竻鐞嗘棫鐩戝惉锛岄伩鍏嶅洖澶嶇户缁祦鍚戜箣鍓嶇殑 session銆?
- **Codex Runtime 瓒呴暱涓婁笅鏂囦笉鍐嶅鏄撹璇垽瓒呮椂**锛氶暱瀵硅瘽鎴栧ぇ涓婁笅鏂囬杞彂閫佹椂锛屼細鎸変笂涓嬫枃瑙勬ā鏀惧鍝嶅簲 watchdog锛屽噺灏戝ぇ妯″瀷浠嶅湪澶勭悊鍗磋 10 鍒嗛挓璁℃椂鍣ㄤ腑姝㈢殑鎯呭喌銆?
- **宸插畬鎴愮殑鐢熸垚寮?UI 鍥炲浼氭甯告覆鏌?*锛欰I 鍥炲缁撴潫鍚庯紝鐢熸垚寮?UI / widget 涓嶅啀鍥犱负娴佸紡鐘舵€佸垽鏂敊璇€屼繚鎸佺┖鐧姐€?
- **浠诲姟娑堟伅涓嶅啀姹℃煋鎼滅储涓庡巻鍙查瑙?*锛欳hat 椤堕儴鐢ㄦ埛鎻愰棶瀵艰埅鍜屼細璇濋瑙堜細杩囨护浠诲姟閫氱煡銆佹湰鍦板懡浠よ緭鍑虹瓑绯荤粺娉ㄥ叆鍐呭锛屾樉绀烘洿璐磋繎鐪熷疄鐢ㄦ埛杈撳叆銆?
- **Agent 鐘舵€佸埛鏂版洿绋?*锛氳缃?/ Chat 涓殑 Agent 鐘舵€佸埛鏂颁笉浼氬啀琚緝鎱㈢殑鏃ц姹傝鐩栨垚杩囨湡缁撴灉銆?

---

## [0.2.23] - 2026-05-27

> 鏈増鏄巻鍙插璇濈儹淇細淇 0.2.22 寮曞叆鐨勩€岀偣鍑诲巻鍙插璇濆嵈鎵撳紑鍒板彟涓€涓細璇濄€嶉棶棰橈紝骞剁粺涓€鍘嗗彶鍒楄〃銆佸叏閮ㄩ潰鏉垮拰 Chat 椤堕儴鐨勪細璇濇爣棰樻樉绀虹瓥鐣ャ€?

### Fixed

- **鐐瑰嚮鍘嗗彶瀵硅瘽鐜板湪浼氱ǔ瀹氭墦寮€琚偣鍑荤殑閭ｄ竴鏉?*锛圼#255](https://github.com/hamuna/HamunaAgent/issues/255)锛夛細鍘嗗彶鍒囨崲鏃朵笉鍐嶈涓婁竴鏉′細璇濋仐鐣欑殑杩愯鐘舵€佹嫤浣忥紝鐣岄潰銆丼idecar 鍜屾秷鎭巻鍙蹭細涓€璧峰垏鍒扮洰鏍囦細璇濄€?
- **鍘嗗彶瀵硅瘽鏍囬鏄剧ず鍙ｅ緞缁熶竴**锛氬彸涓婂巻鍙蹭笅鎷夈€佸惎鍔ㄩ〉 / 鍏ㄩ儴鍘嗗彶闈㈡澘銆佹墦寮€鍚庣殑 Chat 椤堕儴鐜板湪浣跨敤鍚屼竴濂楄鍒欙細浼樺厛鏄剧ず浼氳瘽鏍囬锛屾爣棰樹负绌烘椂 fallback 鍒版渶鍚庝竴鏉＄湡瀹炵敤鎴锋秷鎭紱Codex / Claude Code 绛夊閮?Runtime 涓嶅啀鎶?AI 鍥炲鐗囨褰撲綔鍘嗗彶鍒楄〃鏍囬銆?

---

## [0.2.22] - 2026-05-26

> 鏈増缁х画鏀剁揣澶栭儴 Runtime 鍜岄暱瀵硅瘽浣撻獙锛欳odex Runtime 鐨勫伐鍏?鏉冮檺/鍗忚閫傞厤鏇寸ǔ锛岃亰澶╁垪琛ㄥ湪闅愯棌绐楀彛鍚庝笉鍐嶅鏄撻敊浣嶏紝AI 鍥炲灏鹃儴娣″嚭銆佺敤鎴锋秷鎭皵娉°€丮arkdown 鏂囦欢閾炬帴鍜?SessionID 澶嶅埗杩欎簺楂橀缁嗚妭涔熷仛浜嗚ˉ榻愩€傚彟澶栦慨澶嶄簡 HamunaAgent 鑷繁鐨?npm 瀹夎闅旂鍙橀噺娉勬紡鍒扮敤鎴?shell銆佽Е鍙?nvm 璀﹀憡鐨勯棶棰樸€?

### Added

- **Markdown 閲岀殑宸ヤ綔鍖烘枃浠堕摼鎺ュ彲鐩存帴棰勮**锛欰I 鍥炲涓嚭鐜板綋鍓嶅伐浣滃尯鍐呯殑鏂囦欢璺緞閾炬帴鏃讹紝鐐瑰嚮浼氬湪 HamunaAgent 鐨勬枃浠堕瑙?/ 鍒嗗睆棰勮涓墦寮€锛屾敮鎸?`:42` / `#L42` 杩欑被琛屽彿瀹氫綅锛涗笉鍙瑙堢殑鏂囦欢浼氫氦缁欑郴缁熼粯璁ゅ簲鐢ㄦ墦寮€锛岀綉椤甸摼鎺ヤ粛鎸夊師鏉ョ殑娴忚鍣ㄩ€昏緫澶勭悊銆?
- **瀵硅瘽鑿滃崟鍙鍒?SessionID**锛氫細璇濆彸涓婅鑿滃崟椤堕儴鐜板湪鏄剧ず褰撳墠 SessionID锛屽苟鎻愪緵涓€閿鍒讹紝鏂逛究鍦?issue銆佹帓鏌ユ棩蹇楁垨璺ㄤ細璇濆崗浣滄椂鍑嗙‘寮曠敤銆?

### Fixed

- **Codex Runtime 鍗忚閫傞厤鏇村畬鏁?*锛氫慨澶?Codex app-server 鍗忚涓嬫潈闄愬搷搴斻€佸伐鍏风粨鏋溿€佷細璇濇仮澶嶃€佽繍琛屾椂閰嶇疆鍚屾绛夊鏉¤矾寰勭殑鍏煎闂锛屽噺灏戝垏鍒?Codex 鍚庡嚭鐜板伐鍏风粨鏋滀涪澶便€佹潈闄愭ā寮忓洖閫€鎴栦細璇濇仮澶嶅紓甯哥殑鎯呭喌銆?
- **Chat 闀夸細璇濆垏鍒板悗鍙板啀鍥炴潵涓嶅啀瀹规槗閿欎綅**锛歍ab / 绐楀彛涓嶅彲瑙佹椂鏆傚仠鎶婃祦寮忓闀挎寔缁杺缁欒櫄鎷熷垪琛紝鍥炲埌鍓嶅彴鍚庡啀鎭㈠锛岄伩鍏嶉暱瀵硅瘽鍦ㄥ悗鍙版湡闂村嚭鐜扮┖鐧姐€侀敊浣嶆垨婊氬姩浣嶇疆寮傚父銆?
- **AI 鍥炲灏鹃儴娣″嚭涓嶅啀娈嬬暀**锛氭枃鏈潡缁撴潫浣嗗悗缁伐鍏?/ 鎬濊€冭繕鍦ㄨ窇鏃讹紝鏈€鍚庡嚑涓瓧涓嶅啀涓€鐩翠繚鎸佹祦寮忔贰鍑烘晥鏋溿€?
- **鐢ㄦ埛娑堟伅姘旀场 padding 鏇翠竴鑷?*锛氱煭娑堟伅銆侀暱娑堟伅鍜屽琛屾秷鎭殑鍐呰竟璺濈粺涓€锛屽噺灏戞枃鏈创杈规垨姘旀场瑙嗚涓嶅钩琛°€?
- **IM / OpenClaw Bridge 娲惧彂鏇寸ǔ**锛氫慨澶嶉儴鍒?IM fallback銆乭istory 娓叉煋鍜?Bridge pending dispatch 澶辫触璺緞锛岄伩鍏嶉潪 @ 缇ゆ秷鎭垨鎻掍欢鍥炶皟澶辫触鏃舵妸娓犻亾鍗″埌闀挎椂闂寸瓑寰呫€?
- **Agent Channel 浼氳瘽浜ゆ帴鏇村彲闈?*锛氭闈細璇濅氦鎺ュ埌 IM 棰戦亾銆侀閬撻棿鍒囨崲鎴栨柊寤洪閬撲細璇濆悗锛屼笉鍐嶅鏄撴妸鍥炲璺敱鍒版棫浼氳瘽鎴栨棫棰戦亾銆?
- **TodoWrite 寰呭姙鐘舵€佹樉绀鸿窡闅忓疄闄呯粨鏋?*锛歍odoWrite 瀹屾垚鍚庯紝宸ュ叿鍗＄墖銆佺揣鍑戞爣绛惧拰 Agent 鐘舵€侀潰鏉夸細鏄剧ず鏈€鏂板緟鍔炵姸鎬侊紝涓嶅啀鍋滅暀鍦ㄨ皟鐢ㄨ緭鍏ラ噷鐨勬棫杩涘害銆?
- **nvm 鐢ㄦ埛涓嶅啀鐪嬪埌 HamunaAgent 娉ㄥ叆鐨?npm prefix 璀﹀憡**锛圼#247](https://github.com/hamuna/HamunaAgent/issues/247)锛夛細HamunaAgent 涓嶅啀鎶?`npm_config_prefix=~/.hamuna/npm-global` 娉勬紡鍒版暣涓?AI shell 鐜锛涢渶瑕佸畨瑁?CLI 鏃舵敼涓哄懡浠ょ骇闅旂瀹夎锛屾棦涓嶆薄鏌撶敤鎴?nvm 鐜锛屼篃淇濈暀 AI 鑷宸ュ叿鐨勫彲鐢ㄦ€с€?
- **Task / AskUserQuestion 杈撳叆灞曠ず缁嗚妭淇**锛氶€夋嫨棰樺拰鐩稿叧杈撳叆鍖哄煙鐨勫竷灞€銆佹粴鍔ㄥ悓姝ュ湪 resize 鍚庢洿绋冲畾锛屽噺灏戝唴瀹归敊浣嶃€?

---

## [0.2.21] - 2026-05-24

> 鏈増鏄竴杞ǔ瀹氭€т笌绀惧尯 bug 淇锛氶噸鐐逛慨浜?Windows 涓婂璇濊繘琛屼腑棰戠箒鎺夌嚎銆佸巻鍙茶褰曞垏鎹㈠悗鐣岄潰鍗℃绌虹櫧銆佹柊寤?Tab 棣栨潯娑堟伅鏉冮檺妯″紡涓嶅銆佹敼浜?Agent 榛樿 Provider 鍚庡揩鎹峰惎鍔ㄦ爮浠嶈蛋鏃?Provider銆佹湰鍦版彃浠惰涓嶄笂绛夌ぞ鍖烘姤鍛婄殑闂锛屽苟鍏抽棴浜嗕竴涓?macOS 璺緞瀹夊叏榛戝悕鍗曠己鍙ｃ€?

### Fixed

- **Windows 瀵硅瘽杩涜涓绻佹帀绾裤€佸叏灞€ Sidecar 鍙嶅閲嶅惎**锛圼#236](https://github.com/hamuna/HamunaAgent/issues/236)锛夛細鍏ㄥ眬 Sidecar 鐨勫仴搴锋鏌ュ師鏈崟娆℃帰娴嬪け璐ワ紙杩涚▼鍏跺疄杩樻椿鐫€锛屽彧鏄 Defender 鎵弿 / 鐬椂楂樿礋杞藉崱浜嗕竴涓嬶級灏遍噸鍚紝杩炲甫鎵€鏈?Tab 涓€璧锋帀绾裤€傜幇鍦ㄨ姹傝繛缁袱娆℃帰娴嬪け璐ユ墠閲嶅惎锛岃繘绋嬬湡姝讳粛绔嬪嵆閲嶅惎锛屽苟鍦ㄦ棩蹇楅噷鏍囨敞瀛樻椿鐘舵€佷究浜庢帓鏌ャ€傦紙娉細鏃ュ織閲岀殑 `SSE stream error / 10054` 鏄繘绋嬭鍥炴敹鐨勭粨鏋滐紝涓嶆槸鍘熷洜銆傦級
- **鍘嗗彶璁板綍鍒囨崲鍚庣晫闈㈠崱姝?/ 绌虹櫧**锛圼#235](https://github.com/hamuna/HamunaAgent/issues/235)锛夛細缃戠粶鎶栧姩瀵艰嚧 SSE 杩炴帴涓€鐩磋繛涓嶄笂鏃讹紝浼氳瘽鍔犺浇浼氭棤闄愮瓑寰呫€佺晫闈㈡案涔呯┖鐧姐€傜幇鍦ㄥ姞浜嗚秴鏃跺厹搴曗€斺€旇秴鏃跺悗鐩存帴鐢?HTTP 鍔犺浇浼氳瘽鍐呭璁╀綘鍏堢湅鍒板璇濓紝SSE 鎭㈠鍚庣户缁祦寮忋€?
- **鏂板缓 Tab 棣栨潯娑堟伅娌℃寜宸ヤ綔鍖烘潈闄愭ā寮忓彂閫?*锛圼#244](https://github.com/hamuna/HamunaAgent/issues/244)锛夛細鏂板缓 Tab 鍚庣珛鍒诲彂鐨勭涓€鏉℃秷鎭細鐢ㄩ粯璁ょ殑 `auto` 鑰屼笉鏄伐浣滃尯閰嶇疆鐨勬潈闄愶紙濡?fullAgency锛夛紝琛ㄧ幇涓恒€屾槑鏄庨厤浜嗘潈闄愬嵈璇村伐鍏蜂笉鍙敤銆嶃€傜幇鍦ㄩ鏉℃秷鎭篃姝ｇ‘閲囩敤閰嶇疆鍊笺€?
- **鏀?Agent 榛樿 Provider 鍚庡揩鎹峰惎鍔ㄦ爮浠嶇敤鏃?Provider**锛圼#234](https://github.com/hamuna/HamunaAgent/issues/234)锛夛細鍦ㄨ缃噷鎶?Agent 榛樿 Provider 鎹㈡帀鍚庯紝蹇嵎鍚姩鏍忎粛璁扮潃鏃х殑锛屼粠鍚姩鏍忓紑鐨勬柊浼氳瘽浼氳蛋閿?Provider 瀵艰嚧瓒呮椂銆傜幇鍦ㄥ惎鍔ㄦ爮浼氳窡闅?Agent 褰撳墠榛樿 Provider銆?
- **鏈湴鎻掍欢 `cc-plugin install file://` 鎶ャ€岀洰褰曞凡瀛樺湪銆嶅嵈瑁呬笉涓?*锛圼#239](https://github.com/hamuna/HamunaAgent/issues/239)锛夛細褰撴彃浠剁洰褰曞凡缁忔斁鍦?`~/.hamuna/plugins/<鍚嶅瓧>` 涓嬨€佸啀鐢?`file://` 鎸囧悜瀹冨畨瑁呮椂浼?409 澶辫触銆佷笖 `cc-plugin list` 鐪嬩笉鍒般€傜幇鍦ㄨ兘鍘熷湴姝ｇ‘娉ㄥ唽銆?
- **瀵硅瘽鑷姩鍛藉悕琚?API 閿欒淇℃伅姹℃煋**锛圼#245](https://github.com/hamuna/HamunaAgent/issues/245)锛夛細涓婃父杩斿洖 4xx/5xx 鏃堕敊璇枃鏈細琚綋鎴愭甯稿洖澶嶏紝瀵艰嚧浼氳瘽琚嚜鍔ㄥ懡鍚嶆垚銆孉PI Error: 400 鈥︺€嶃€傜幇鍦ㄥ甫閿欒鐨勮疆娆′笉鍐嶅弬涓庤嚜鍔ㄨ捣鏍囬銆?
- **鐢熸垚寮?UI widget 鍦ㄦ闈㈢绌虹櫧**锛氫粎妗岄潰绔墦寮€鐨勭敓鎴愬紡 UI widget 鍥犲鑸畧鍗鎷﹀唴閮?iframe 鑰屾樉绀虹┖鐧斤紝宸蹭慨銆?
- **瀹夊叏鍔犲浐**锛氬叧闂?macOS 璺緞瀹夊叏榛戝悕鍗曠己鍙ｂ€斺€擿/etc`銆乣/var` 鍦?macOS 涓婃槸鎸囧悜 `/private/*` 鐨勭鍙烽摼鎺ワ紝鍏惰鑼冨寲褰㈠紡 `/private/etc`銆乣/private/var` 姝ゅ墠鑳界粫杩囬粦鍚嶅崟锛岀幇宸蹭竴骞舵嫤鎴紱鍚屾椂鍔犲浐浜嗗伐鍏蜂笅杞藉浘鐗囨椂瀵瑰唴缃?/ loopback 鍦板潃锛堝惈 IPv6 鏄犲皠褰㈠紡锛夌殑 SSRF 闃叉姢銆?

---

## [0.2.20] - 2026-05-23

> 鏈増涓绘墦銆屽瘜鏂囨。棰勮銆嶁€斺€擯DF銆乄ord銆丒xcel銆丳owerPoint 鐜板湪閮借兘鐩存帴鍦ㄥ簲鐢ㄥ唴鎵撳紑锛屼笉鐢ㄥ垏鍒板閮ㄨ蒋浠讹紱PDF 杩樿兘閫変腑澶嶅埗鏂囧瓧銆佽Е鎺ф澘鎹忓悎缂╂斁銆傚彟澶栦慨浜嗕竴鎵逛换鍔″彲闈犳€ч棶棰橈細Mac 浼戠湢 / App Nap 鍞ら啋鍚庨暱浠诲姟琚鍒よ秴鏃惰€屻€岀獊鐒惰嚜鍔ㄤ腑姝€嶃€佸叧闂?Tab 浼氫腑鏂鍦ㄥ悗鍙拌窇鐨勪换鍔°€侀潪 Claude 妯″瀷锛圕odex / Gemini锛変笅鐢熸垚鐨勫浘琛ㄥ崱鐗囩┖鐧界瓑绀惧尯鎶ュ憡鐨勯棶棰樸€?

### Added

- **瀵屾枃妗ｅ彧璇婚瑙堬紙PDF / Word / Excel / PowerPoint锛?*锛氬湪鏂囦欢鏍戞垨瀵硅瘽閲岀偣寮€ `.pdf` `.docx` `.xlsx` `.xls` `.pptx`锛岀洿鎺ュ湪鍙充晶闈㈡澘鍐呴瑙堬紝鏃犻渶澶栭儴杞欢銆侾DF 鏀寔閫変腑澶嶅埗鏂囧瓧銆佹粴鍔ㄧ炕椤点€佺缉鏀撅紙`Ctrl/鈱?婊氳疆`銆佽Е鎺ф澘鎹忓悎銆佸彸涓嬭娴姩鎸夐挳涓夌鏂瑰紡锛夛紱Excel 澶氬伐浣滆〃鍒囨崲锛涜秴澶ф枃浠讹紙鏈€澶?50MB锛変笌绌烘枃妗ｉ兘鏈夊搴旀彁绀恒€傜函鏈湴娓叉煋銆佸彧璇伙紝鏂囨。鍐呯殑澶栭摼璧勬簮涓嶄細鍚戝鍙戣捣缃戠粶璇锋眰銆?
- **鏂囦欢鏍戝睍寮€鐘舵€佽蹇?*锛氬睍寮€鐨勬枃浠跺す鍦ㄥ叧闂洰褰曢潰鏉垮啀鎵撳紑鍚庝繚鎸佸師鏍凤紝鎸?Tab 鍚勮嚜鐙珛銆?
- **娴佸紡杈撳嚭鏇撮『婊?*锛欰I 鍥炲鏀逛负閫愬瓧骞虫粦鍚愬嚭锛岄暱鍥炲婊氬姩璺熼殢鏇磋嚜鐒躲€?

### Fixed

- **闀夸换鍔″湪绯荤粺浼戠湢 / App Nap 鍚庤銆岀獊鐒惰嚜鍔ㄤ腑姝€?*锛氬搷搴旇秴鏃惰鏃跺櫒鍘熸湰鐢ㄥ閽熻鏃讹紝杩涚▼琚郴缁熸寕璧锋湡闂村閽熺収璧般€侀啋鏉ュ嵆琚鍒や负銆?0 鍒嗛挓鏃犲搷搴斻€嶈€?kill銆傜幇鍦ㄥ彧缁熻杩涚▼瀹為檯娲昏穬鏃堕棿锛屾寕璧锋湡闂翠笉璁″叆锛涗氦浜掑紡 turn 绛夊緟浣犺緭鍏ユ湡闂翠篃涓嶅啀璇Е鍙戣秴鏃讹紝骞跺鍏舵寔鏈夌郴缁?wake-lock銆?
- **鍏抽棴 Tab 浼氫腑鏂鍦ㄥ悗鍙拌窇鐨勪换鍔?*锛氫箣鍓嶅叧鎺夎亰澶?Tab 浼氳褰撴垚銆屽彇娑堜换鍔°€嶏紝瀵艰嚧鍚庡彴瀹屾垚 / 瀹氭椂浠诲姟 / IM 娲惧彂鐨?turn 琚腑鏂紝椋炰功绛夋笭閬撴敹鍒?`turn_failed`銆傜幇鍦ㄤ换鍔＄敓鍛藉懆鏈熶笌鍓嶇杩炴帴瑙ｈ€︼紝鍏?Tab 涓嶅啀褰卞搷鍚庡彴鎵ц銆?
- **鍚庡彴瀛愪换鍔￠€氱煡涓㈠け**锛圼#227](https://github.com/hamuna/HamunaAgent/issues/227)锛夛細鍚庡彴瀛?Agent 瀹屾垚閫氱煡绾?23% 闈欓粯涓㈠け锛屼笖瀵屾枃鏈憳瑕佷細琚涪寮冨彧鍓╀竴琛屻€傜幇宸茬‘淇濋€氱煡蹇呰揪銆佹憳瑕佸畬鏁翠繚鐣欍€?
- **闈?Claude 妯″瀷涓嬪浘琛ㄥ崱鐗囩┖鐧?*锛圼#221](https://github.com/hamuna/HamunaAgent/issues/221)锛夛細Codex / Gemini 绛夋ā鍨嬬敓鎴愮殑鍥捐〃鍗＄墖鍥犺剼鏈珵鎬佷笌瑙ｆ瀽闂娓叉煋绌虹櫧锛涙鏂囦腑鍚瓧闈㈤噺 `<` 寮€鏍囩鐨勫崱鐗囦篃浼氳鎴柇銆傚潎宸蹭慨姝ｃ€?
- **鍒囧埌 Codex runtime 妯″瀷鍚嶉敊閰?*锛圼#224](https://github.com/hamuna/HamunaAgent/issues/224)锛夛細Codex 浼氳瘽鐨勫揩鐓т細閿欏瓨鎴?Claude 妯″瀷鍚嶏紝瀵艰嚧璇诲彇鏃舵ā鍨嬩笉绗︺€傛敼涓烘寜 runtime 瀛樺彇骞跺湪璇讳晶绾犳銆?
- **瀹氭椂浠诲姟鎺ㄩ€佸埌 IM 缂哄皯鏉ユ簮浼氳瘽鏍囪瘑**锛圼#225](https://github.com/hamuna/HamunaAgent/issues/225)锛夛細cron 缁撴灉鎶曢€掑埌椋炰功绛夋笭閬撴椂缂?Source session id 琛岋紝鍙兘钀介敊浼氳瘽锛屽凡琛ュ叏銆?
- **娓犻亾鍋滅敤鏈法閲嶅惎淇濇寔**锛圼#219](https://github.com/hamuna/HamunaAgent/issues/219)锛夛細鎵嬪姩鍋滅敤鐨?IM 娓犻亾鍦ㄥ簲鐢ㄩ噸鍚悗浼氳嚜宸卞娲汇€傜幇鍦ㄥ仠鐢ㄧ姸鎬佷細鎸佷箙鍖栵紝閲嶅惎鍚庝繚鎸佸仠鐢ㄣ€?
- **绮樿创瓒呴暱鏂囨湰鍗℃杈撳叆妗?*锛圼#231](https://github.com/hamuna/HamunaAgent/issues/231)锛夛細寰€鑱婂ぉ杈撳叆妗嗙矘璐磋秴闀挎枃鏈細瀵艰嚧鐣岄潰鍐荤粨锛屽凡淇€?
- **浠ｇ悊璁剧疆姣忔暡涓€閿氨閲嶈繛**锛圼#230](https://github.com/hamuna/HamunaAgent/issues/230)锛夛細璁剧疆椤电紪杈戜唬鐞嗙鍙?/ 涓绘満鏃舵瘡涓瓧绗﹂兘瑙﹀彂閲嶈浇锛岀幇鏀逛负缂栬緫瀹屾垚鍚庡啀鐢熸晥銆?
- **Windows 涓?CLI 璋冪敤鍐呯疆 Node 澶辫触**锛圼#229](https://github.com/hamuna/HamunaAgent/issues/229)锛夛細`hamuna.cmd` 鎷垮埌鐨勫唴缃?Node 璺緞甯?`\\?\` 闀胯矾寰勫墠缂€瀵艰嚧璋冪敤澶辫触锛屽凡鍓ラ櫎銆?
- **Fork 杩囨湡浼氳瘽鏃犻檺閲嶈瘯**锛氭簮浼氳瘽鐨?SDK session UUID 杩囨湡鍚?Fork 浼氭棤闄愰噸璇曪紝宸蹭慨涓轰紭闆呭鐞嗐€?
- **闆剁浣撻獙**锛氬彸閿€屽鍒舵枃浠?/ 鏂囦欢澶硅矾寰勩€嶇幇鍦ㄥ鍒跺畬鏁寸粷瀵硅矾寰勮€岄潪宸ヤ綔鍖虹浉瀵硅矾寰勶紱宸ュ叿鍗＄墖鍥炬爣鍦?Windows 11 涓婇敊浣嶅凡瀵归綈锛涚偣鍑昏彍鍗?/ 鑳藉姏 / 杈撳叆鍖烘寜閽椂鐒︾偣涓嶅啀琚姠璧帮紙macOS 瑙︽帶鏉?tap锛夛紱鍒囨崲 Tab 鏇磋窡鎵嬨€?

---

## [0.2.19] - 2026-05-20

> 涓讳慨銆岄暱璺?cron 浠诲姟琚郴缁熶紤鐪犳潃鎺夈€嶈繖涓€绫婚棶棰橈細cron 鎵ц鏈熼棿涓诲姩鍚戠郴缁熺敵璇枫€岄槻 idle sleep銆嶉攣锛屼笁骞冲彴锛坢acOS / Windows / Linux锛夊叏閮ㄦ敮鎸侊紱涓囦竴閿佷笉浣忥紙鐢ㄦ埛鍚堜笂鐩栧瓙銆丩inux 鏃?systemd锛夛紝AI 涓嬫鍥炲埌杩欎釜 session 鏃朵細鑷姩缁窇涓婃鏈畬鎴愮殑浠诲姟锛屼笉鐢ㄦ墜鍔?"缁х画"銆傚彟澶栦慨浜?Chat Cmd+F 缈婚〉琚祦寮忔洿鏂版墦鏂€丼iliconFlow 涓婄殑 Kimi K2.5 妯″瀷涓€鏃ユ寕姝?43 娆★紙[#216](https://github.com/hamuna/HamunaAgent/issues/216)锛夌瓑绀惧尯鎶ュ憡鐨勯棶棰樸€?

### Added

- **Cron 鏈熼棿闃叉绯荤粺杩涘叆 idle sleep**锛氶暱璺?cron 浠诲姟锛堟瘮濡?`/issue-triage` 杩欑 6 灏忔椂涓€娆＄殑锛変互鍓嶄細鍗℃鍦ㄧ郴缁熶紤鐪犲悗鈥斺€擳CP 娴佽涓棿璁惧 RST锛孲DK 娌″療瑙夛紝watchdog 10 鍒嗛挓鍚庢墠 kill 鍑虹┖ output銆傜幇鍦?cron 鎵ц鏈熼棿鑷姩鎸佹湁涓€涓郴缁熺骇 wake-lock 鏂█锛坢acOS `IOPMAssertion` / Windows `PowerCreateRequest` / Linux `systemd-inhibit`锛夛紝鏁翠釜浠诲姟鏈熼棿鏈哄櫒涓嶄細鑷繁鐫¤繃鍘汇€傚悎鐩栥€佹寜鐢垫簮閿€佺敤鎴蜂富鍔?sleep 浠嶇劧鎸′笉浣忊€斺€旇繖鏄?OS 璁捐锛屾病鏈夊簲鐢ㄨ兘缁曘€?
- **鍝嶅簲瓒呮椂鑷姩缁窇**锛歸atchdog 瓒呮椂涓涓€涓湁瀹為檯浜у嚭鐨?turn 鍚庯紝session 浼氳鏍囪銆屽緟缁窇銆嶅苟钀界洏銆備綘涓嬫鍦ㄨ繖涓?session 閲屽彂浠讳綍涓€鏉℃秷鎭紙Chat / IM / 浠诲姟娲惧彂閮借锛夛紝绯荤粺浼氬厛鑷姩鍙戜竴鏉¤嫳鏂?`<system-reminder>` 璁?AI 鍩轰簬宸叉湁涓婁笅鏂囩画璺戜笂娆℃湭瀹屾垚鐨勫伐浣滐紝鐒跺悗鍐嶅鐞嗕綘鐨勬柊娑堟伅銆傚悓涓€涓?session 涓€娆′腑姝㈠彧缁竴娆★紝閬垮厤寰幆閲嶈瘯娴垂 token锛涚┖ turn锛堜竴瀛楁湭鍚愬氨瓒呮椂锛変笉瑙﹀彂缁窇銆?

### Fixed

- **Chat Cmd+F 鎼滅储缈婚〉琚祦寮忔洿鏂版墦鏂?*锛圼#214](https://github.com/hamuna/HamunaAgent/issues/214)锛夛細娑堟伅娴佸紡鍒锋柊鎴栫埗缁勪欢 re-render 鏃朵細瑙﹀彂涓€涓?150ms 闃叉姈鐨?reconcile锛屽師鏈細鏃犳潯浠惰鐩栫敤鎴峰垰鐐圭殑 next/prev 璺宠浆浣嶇疆锛岀湅璧锋潵鍍忋€屽崱鍦ㄦ渶鍚庝竴涓尮閰嶃€嶃€傜幇鍦?reconcile 妫€娴嬪埌鐢ㄦ埛鍒氱炕杩囬〉灏变繚鐣欑敤鎴风殑浣嶇疆銆?
- **SiliconFlow 涓婄殑 Kimi K2.5 绛夋ā鍨嬫寕姝?*锛圼#216](https://github.com/hamuna/HamunaAgent/issues/216)锛夛細SiliconFlow 鐨?Anthropic 鍏煎灞傚杩欑被妯″瀷杩斿洖闈炶鑼冪殑 thinking block锛孲DK 鎶?`Content block is not a text block` 鐩存帴鎸傛浼氳瘽锛堟姤鍛婅€呬竴澶╅亣鍒?43 娆★級銆傞璁炬敼璧板畠鐨?OpenAI 鍏煎灞傦紙`/v1`锛夛紝reasoning_content / tool_calls 閮芥爣鍑嗭紝宸叉湁鐨?OpenAI Bridge 涔熸樉寮忛€傞厤 Kimi K2.5 鐨?reasoning_content銆?
- **Chat 杈撳叆妗?Todo 鍗＄墖琚彂閫侀槦鍒楅伄浣?*锛欰gentStatusPanel 涓?QueuedMessagesPanel 閮藉湪杈撳叆妗嗘涓婃柟鍙冲榻?z-20 娓叉煋锛屽彂娑堟伅鍚庢帓闃熷崱浼氱洊浣?Todo銆備袱鑰呭悎骞跺埌鍚屼竴琛?flex 鎺掑竷锛屼笉鍐嶆姠 Z 灞傘€?
- **WeCom 缇よ亰銆屽叏閮ㄦ秷鎭€嶅紑鍏宠鏄?*锛氫紒寰?AI Bot 骞冲彴 webhook 浠呭湪 @ 鏈哄櫒浜烘椂涓嬪彂浜嬩欢锛屽師鐢熸病鏈夈€屾湭 @ 涔熷搷搴旀墍鏈夌兢娑堟伅銆嶇殑鑳藉姏銆傝缃〉閲岀鐢ㄨ娓犻亾鐨勩€屽叏閮ㄦ秷鎭€嶅紑鍏冲苟缁欏嚭 tooltip 璇存槑锛岄伩鍏嶇敤鎴疯浠ヤ负鍏虫帀灏辫兘璺戙€?

---

## [0.2.18] - 2026-05-19

> 寮曞叆銆孲ession 闂村紓姝ユ秷鎭€嶁€斺€擜I 鐜板湪鍙互鐢ㄤ竴琛?`hamuna session send` 璁╁彟涓€涓?session 甯繖澶勭悊瀛愪换鍔★紝璺戝畬鑷姩鎶婄粨鏋滄帹鍥炪€侰hat 椤堕儴 Cmd+F 闀夸細璇濇悳绱㈡墦閫氳櫄鎷熷寲锛屽啀涔熶笉浼氬嚭鐜?"0 matches"銆侰LI 绔?`task` 琛ラ綈缂哄彛锛屼粠鍛戒护琛屽氨鑳芥惌璧峰甫 IM 鎺ㄩ€佺殑寰幆浠诲姟銆傞厤濂椾慨浜嗕竴鎵?cron 鍘嗗彶浼氳瘽銆両M 娓犻亾銆丮arkdown 娓叉煋涓婄殑缁嗙闂銆?

### Added

- **Session 闂村紓姝ユ秷鎭€氶亾锛圫ession Inbox锛?*锛欰I 閫氳繃 `hamuna session send <sid> -p "..."` 鎶?prompt 鎶曢€掔粰鍙︿竴涓?session锛宼arget 澶勭悊瀹岃嚜鍔ㄦ妸鍥炲鎺ㄥ洖 caller 鐨勪笅涓€涓?turn銆侳ire-and-forget 涓嶉樆濉烇紝鏀寔 `--no-reply` 鍗曞悜鎶曢€掞紙target 鏀跺埌鍚庝笉鍥炲寘锛夈€傜涔?AI銆佸苟琛岃皟鐮斻€佽法 workspace 鍗忎綔鍦烘櫙鐨勫熀纭€璁炬柦銆?
- **闀夸細璇?Cmd+F 鎼滅储鎵撻€氳櫄鎷熷寲**锛圼#209](https://github.com/hamuna/HamunaAgent/issues/209)锛夛細涔嬪墠 Chat 鎼滅储鍙湪宸叉覆鏌撶殑娑堟伅閲屾壂锛岄暱浼氳瘽寰€涓婄殑鍏抽敭璇嶆樉绀?"0 matches"锛岃鎵嬪姩婊氬埌閭ｆ潯鎵嶈兘鎼滃埌銆傜幇鍦ㄧ洿鎺ユ壂娑堟伅鏁扮粍锛岃烦杞椂鑷姩婊氬姩瀹氫綅骞堕珮浜懡涓綅缃紝钀界偣杩樻湁 pulse 鎻愮ず銆?
- **`hamuna task` CLI 鍏?flag 鏀寔**锛圼#205](https://github.com/hamuna/HamunaAgent/issues/205)锛夛細`task create-direct` 鐜板湪鑳芥帴 `--intervalMinutes / --cronExpression / --cronTimezone / --dispatchAt`锛屼互鍙?`--notificationBotChannelId / --notificationBotThread / --notificationDesktop / --notificationEvents` 绛?IM 鎺ㄩ€佸瓧娈碉紝绾懡浠よ灏辫兘鎼捣 recurring Task Center 浠诲姟銆傛柊澧?`task update <id>`锛堜笌 `cron update` 鑳藉姏瀵归綈锛夛紝鍙湪鍒涘缓鍚庢敼 interval / cron / notification / prompt / 鍚?runtime 瑕嗗啓锛涢€氱煡瀛楁鏄鎴风 merge锛屼笉浼氫竴鏀?`--notificationDesktop` 灏辨妸 botChannelId 涓€璧锋姽鎺夈€?

### Fixed

- **`task remove` 涓?`im --help` 鍛戒护琛ラ綈**锛圼#205](https://github.com/hamuna/HamunaAgent/issues/205)锛夛細`task remove` 涓嶅啀 404锛屾槸 `task delete` 鐨勫埆鍚嶏紱`im --help` 涓嶅啀杩斿洖纭紪鐮佺殑杩囨湡缁勫垪琛紝fallback 鐢辩湡瀹?`HELP_TEXTS` 鑷姩娲剧敓锛屽苟琛ヤ笂 `im / thought / widget / skill / diagnose` 浜旂粍 `--help` 鏂囨銆俙task get` 鍦?recurring/scheduled/loop 浠诲姟涓婃樉寮忔爣鍑恒€孖M 鎺ㄩ€侊細鏈厤缃€嶏紝recurring 涓嶅甫 interval 鏃剁洿鎺?warning锛岄伩鍏嶉潤榛樿蛋 60 鍒嗛挓榛樿銆?
- **Cron `new_session` 鍘嗗彶浼氳瘽涓嶅啀琚换鍔￠潰鏉挎尅浣?*锛圼#206](https://github.com/hamuna/HamunaAgent/issues/206)锛夛細`runMode: new_session` 妯″紡涓嬫瘡娆℃墽琛岄兘鎹㈡柊 sessionId锛屼粠銆屼换鍔¤鎯?鈫?鍏宠仈浼氳瘽銆嶆墦寮€鐨勫巻鍙蹭細璇濇湰灏辨槸鍙鐨勪竴娆℃€ц褰曪紝浣嗕箣鍓嶈繕浼氭樉绀?CronTask Overlay 鎶婅緭鍏ユ鎸′綇銆傜幇鍦?new_session 鍘嗗彶浼氳瘽涓庢櫘閫氫細璇濅竴鑷达紱single_session锛堣繛缁ā寮忥級琛屼负涓嶅彉銆?
- **WeCom 娓犻亾鍑嵁琚潤榛樿鐩?*锛圼#207](https://github.com/hamuna/HamunaAgent/issues/207)锛夛細閫氳繃 dualConfig 琛ㄥ崟濉殑 botId / secret 鍦ㄤ繚瀛樻椂浼氳绌?customFields 瑕嗙洊锛岄噸寮€娓犻亾鍙戠幇鍑嵁娌′簡銆傜幇宸蹭慨姝ｄ繚瀛橀€昏緫銆?
- **OpenClaw 绗笁鏂规彃浠堕€傞厤**锛圼#208](https://github.com/hamuna/HamunaAgent/issues/208)锛夛細openclaw-plugin-yuanbao 绛夌涓夋柟鎻掍欢棣栨鏀舵秷鎭椂鎶?`Cannot read properties of undefined (reading 'debouncer')` 鑰屽穿婧冦€傝ˉ鍏?channel-inbound / reply-pipeline 涓や釜 shim 鍚庢甯歌矾鐢便€?
- **Markdown 鑷姩淇杩囦簬婵€杩?*锛氫箣鍓嶄細鎶?`#210`锛坕ssue 寮曠敤锛夈€乣#topic`锛坱ag锛夋敼鎴?h1锛屾妸 `0.2.18` `2026.5.18` `192.168.1.1` 鏀规垚 ordered list锛屾妸 `-50%` 鏀规垚 unordered list銆傜幇鍦ㄥ彧鍦ㄦ槑纭槸鍒楄〃鐨勫満鏅紙`1.item` 鈫?`1. item`銆乣-item` 鈫?`- item`锛夋敼鍐欙紝鍏朵綑渚?CommonMark 鍘熸牱娓叉煋銆?
- **IM Bot Bridge 鍚姩鏃跺簭**锛圼#211](https://github.com/hamuna/HamunaAgent/issues/211)锛夛細Bridge `/status` 鍦?spawn 鍚?~13ms 绗竴娆℃煡璇㈡椂浼氬洜 ECONNREFUSED 鐩存帴閫€鍑猴紝瀵艰嚧娓犻亾鍋跺彂璧蜂笉鏉ャ€傜幇鍦ㄨ繛鎺ュけ璐ユ寜 retry 澶勭悊锛屼粛鍦?15s 閲嶈瘯绐楀彛鍐呫€?

---

## [0.2.17] - 2026-05-17

> 鏀寔瀹夎 Claude 鎻掍欢锛屼竴琛岄摼鎺ヨ涓€涓紝甯?skills銆佸瓙 agent銆佸伐鍏枫€乭ook 涓€骞跺埌浣嶃€傛柊澧?Chat 椤堕儴 Agent Status 鎮诞鏉★紝璁╀綘闅忔椂鐪嬪埌褰撳墠浠诲姟鐨?Todo 杩涘害鍜屾鍦ㄨ窇鐨勫瓙 Agent銆備緵搴斿晢鍙嫋鎷芥帓搴忎笌鎸夐渶鍚敤锛岃妯″瀷閫夋嫨鍣ㄥ拰 fallback 閾惧彧鏄剧ず浣犲湪鐢ㄧ殑銆?

### Added

- **Claude 鎻掍欢鏀寔**锛氳缃〉鏂板銆屾彃浠躲€峊ab锛屾敮鎸?`owner/repo`銆丟itHub 閾炬帴銆乣.zip` 鐩撮摼銆佹湰鍦扮洰褰曞洓绉嶆潵婧愪竴閿畨瑁咃紱鎻掍欢鑷甫鐨?skills銆佸瓙 agent銆丮CP 宸ュ叿銆乭ook 鐢辫繍琛屾椂鑷姩鎺ュ叆銆?
- **鎵归噺瑁呮彃浠?*锛氫竴涓粨搴撻噷骞抽摵澶氫釜鎻掍欢鏃讹紙濡?`anthropics/claude-for-legal` 鐨?13 涓硶寰嬫彃浠讹級锛屽畨瑁呭脊绐楄嚜鍔ㄥ垪鍑哄叏閮ㄥ€欓€夐粯璁ゅ叏閫夛紝閫愪釜瀹夎锛涘け璐ョ殑涓嶅奖鍝嶅叾瀹冪户缁銆?
- **鎸夊伐浣滃尯鍚敤鎻掍欢**锛氳缃〉鐨勫紑鍏冲彧鍐冲畾銆岃繖涓彃浠跺湪宸ヤ綔鍖洪噷鏄惁鑳界湅鍒般€嶏紱鏄惁瀵瑰綋鍓嶅伐浣滃尯鐢熸晥锛屽湪 Chat 杈撳叆妗嗐€屽伐鍏?鈫?鎻掍欢銆嶅瓙鑿滃崟鎴?Agent 璁剧疆闈㈡澘銆屾彃浠躲€嶄竴琛屽嬀閫夛紝涓や釜鍏ュ彛鍚屾銆?
- **Chat 椤堕儴 Agent Status 鎮诞闈㈡澘**锛氬疄鏃舵眹鎬诲綋鍓嶈疆鐨?Todo 杩涘害鍜屾鍦ㄨ窇鐨勫瓙 Agent锛岀偣鍑诲睍寮€鐪嬭鎯咃紱鐐瑰瓙 Agent 鍗＄墖鐩存帴璺冲埌瀵硅瘽閲屽彂璧峰畠鐨勪綅缃紱鍏ㄩ儴瀹屾垚鍚庤嚜鍔ㄦ贰鍑恒€?
- **渚涘簲鍟嗗惎鐢ㄤ笌鎺掑簭**锛圼#201](https://github.com/hamuna/HamunaAgent/pull/201) by [@Wesegm](https://github.com/Wesegm)锛岀ぞ鍖鸿础鐚?馃檹锛夛細璁剧疆 鈫?渚涘簲鍟嗘柊澧炪€屽惎鐢ㄥ拰鎺掑簭銆嶅璇濇锛屽彲鎷栨嫿鎺掑簭銆佹寜闇€寮€鍏炽€傜鐢ㄧ殑渚涘簲鍟嗕粠妯″瀷閫夋嫨鍣ㄣ€乫allback 閾俱€乧ron 璺敱銆両M Bot 閫夋嫨鍣ㄥ叏闈㈤殣钘忥紝浣?API Key 鍜岄厤缃繚鐣欙紝閲嶆柊鍚敤鍗虫仮澶嶃€?
- **CLI `hamuna cc-plugin` 瀛愬懡浠?*锛歚list / install / uninstall / enable / disable / show`锛屽懡浠よ绠＄悊 Claude 鎻掍欢銆?

### Fixed

- **璁㈤槄鐧诲綍璇嗗埆**锛圼#203](https://github.com/hamuna/HamunaAgent/issues/203)锛屾劅璋?[@TimCheung-jx](https://github.com/TimCheung-jx) 鍙嶉锛夛細鍦?Claude Code CLI 涓婂彧璺戣繃 `claude auth login`銆丱Auth token 浠呭瓨鍦ㄧ郴缁?Keychain 鐨勭敤鎴凤紝涔嬪墠浼氳璇垽鎴愩€屾湭鐧诲綍銆嶅鑷磋闃呮ā鍨嬩笉鍙敤銆傜幇鍦ㄨ兘姝ｇ‘璇嗗埆銆?
- **Cron 浠诲姟鐨?`--model` 鍦ㄥ閮?Runtime 鐢熸晥**锛圼#204](https://github.com/hamuna/HamunaAgent/issues/204)锛屾劅璋?[@sundanian1991](https://github.com/sundanian1991) 鍙嶉锛夛細涔嬪墠 `hamuna task create-direct --runtime codex --model X` 閲岀殑 `--model` 浼氳 Agent 榛樿妯″瀷瑕嗙洊锛孋odex 绛夋ā鍨嬪悕涓嶅悓鐨?Runtime 浼氱洿鎺ユ姤 unknown model銆傜幇宸蹭慨姝ｄ紭鍏堢骇銆?

---

## [0.2.16] - 2026-05-16

> 鍏ㄥ眬蹇嵎閿?+ 鎯虫硶褰掓。涓や釜甯哥敤蹇嵎鍔ㄤ綔锛汣odex Runtime 鐨勩€屼负浠€涔堜笉宸ヤ綔銆嶇粓浜庣湅寰楄锛涜闃呴獙璇併€両M 缇ゆ秷鎭€佸伐浣滃尯鏂囦欢鏍戝嚑鏉′綋楠屾柇鐐逛慨榻愩€?

### Added

- **鍏ㄥ眬蹇嵎閿敜璧?HamunaAgent**锛氶粯璁?`鈱樷嚙M`锛圵indows / Linux: `Ctrl+Shift+M`锛夛紝鎸変竴涓嬪墠鍙般€佸啀鎸変竴涓嬮殣钘忓埌鎵樼洏锛圧aycast 椋庢牸 toggle锛夈€傚彲鍦?璁剧疆 鈫?閫氱敤 鈫?鍚姩璁剧疆 鏀归敭鎴栧叧闂€傚綋鍓?tab / 鐒︾偣淇濇寔涓嶅彉鈥斺€斿揩鎹烽敭绾补鏄獥鍙ｆ樉闅愬垏鎹紝涓嶆姠鐒︾偣涔熶笉寮哄垏鍒?launcher銆?
- **Codex Runtime 鑷瘖鏂潰鏉?+ 姣?Agent 缃戠粶浠ｇ悊閫夋嫨**锛?194锛夛細鐢?Codex Runtime 鏃跺鏋滈亣鍒扮櫥褰曘€丮CP server銆佸閮ㄨ繛鎺ュ櫒锛坅rtifact-tool 绛夛級闂锛宑hat 椤舵爮浼氳嚜鍔ㄦ诞鍑轰竴鏉¤瘖鏂潯璁╀綘鐩存帴鐪嬪埌銆屽摢閲屾寕浜嗐€嶏紝涓嶇敤缈绘棩蹇椼€傛瘡涓?Agent 鐨勩€屽熀纭€璁剧疆銆嶄篃澶氫簡涓€椤广€岀綉缁滀唬鐞嗐€嶄簩閫変竴锛?*HamunaAgent 浠ｇ悊**锛堥粯璁わ紝涓庢闈㈢ 璁剧疆 鈫?缃戠粶浠ｇ悊 涓€鑷达級鍜?**璺熼殢缁堢**锛堢瓑鍚屼簬鍦ㄤ綘鐢佃剳鐨勭粓绔噷鎵嬪姩鍚姩杩欎釜 CLI 鏃剁湅鍒扮殑鐜鍙橀噺锛夈€傝В鍐充竴绫诲吀鍨嬮棶棰橈細鐢ㄦ埛缁堢閲岃兘璋冨埌鐨勫閮ㄨ繛鎺ュ櫒锛孒amunaAgent 閲屽洜涓轰唬鐞嗕笉涓€鑷磋皟涓嶅埌銆?
- **鎯虫硶鍙綊妗?*锛氭兂娉曞垪琛ㄧ殑銆屾洿澶氥€嶈彍鍗曞拰鎵归噺鎿嶄綔鏍忛兘鍔犱簡褰掓。/鍙栨秷褰掓。銆傚綊妗ｅ悗浠庨粯璁よ鍥鹃殣钘忎絾鍏ㄦ枃鎼滅储浠嶅彲鍛戒腑锛堥偖绠卞紡璇箟锛夈€傚湪宸插綊妗ｅ垎娈甸噷涔熻兘鐩存帴鏂板缓鎯虫硶锛堜細鑷姩鍒囧洖娲昏穬瑙嗗浘锛夈€侺auncher 鏈€杩戞兂娉曡 / 杈撳叆妗?`#` picker 榛樿涓嶅睍绀哄凡褰掓。椤广€?
- **閾炬帴鍙抽敭鑿滃崟**锛歝hat 娑堟伅 / AI 鍥炲閲岀殑閾炬帴锛屽彸閿脊鑷畾涔夎彍鍗曘€岄瑙堬紙鍐呯疆娴忚鍣級/ 鎷疯礉閾炬帴 / 鍦ㄧ郴缁熸祻瑙堝櫒涓墦寮€銆嶁€斺€斾箣鍓嶅彧鑳界洿鎺ュ閮ㄦ墦寮€銆傘€岄瑙堛€嶅湪 split view 鍚敤鏃朵細钀藉埌鍙充晶娴忚鍣ㄩ潰鏉裤€?
- **CLI 鏂板 runtime 璇婃柇瀛愬懡浠?*锛歚hamuna runtime diagnose codex`锛堟垨 `hamuna diagnose runtime codex`锛夛紝杩斿洖缁撴瀯鍖?JSON 鍙洿鎺ヨ创 GitHub issue銆?

### Fixed

- **宸ヤ綔鍖烘枃浠舵爲涓嶅啀姣忔 AI 鍐欐枃浠跺悗灏辨敹璧?*锛氬睍寮€浜嗗灞傜洰褰曞悗锛孉I 璺戝伐鍏?/ 淇濆瓨鏂囦欢 / 鏂囦欢 watcher 浜嬩欢 / 120s 鍚庡彴杞浠绘剰涓€涓姩浣滈兘浼氳娣卞眰鐩綍瑙嗚涓婃敹鍥炲幓鈥斺€斿灞傚祵濂楅」鐩敤鎴锋劅鍙楁槑鏄俱€傜幇鍦?tab 鐢熷懡鍛ㄦ湡閲屽睍寮€鐘舵€佺ǔ瀹氥€?
- **绗笁鏂硅縼璁㈤槄鐢ㄦ埛鐨?Anthropic 璁㈤槄楠岃瘉涓嶅啀 403**锛?199锛夛細浠?cc-switch / Claude Code Router 绛夌涓夋柟 CLI 宸ュ叿杩佽繃鏉ョ殑鐢ㄦ埛锛宍~/.claude/settings.json` 閲屾畫鐣欑殑 `apiKeyHelper` 瀛楁浼氳 SDK 鎷掔粷璧?OAuth 鈫?verify 鎶?403銆倂erify 璺緞涓嶅啀鍔犺浇杩欎釜鏂囦欢锛屼笌 chat session 琛屼负涓€鑷达紝SDK 璧?macOS Keychain 瀹屾垚璁よ瘉銆?
- **CLI 鍒涘缓鐨勫畾鏃朵换鍔¤兘姝ｇ‘鐢ㄥ伐浣滃尯 provider 涓庢ā鍨?*锛?197锛夛細`hamuna cron add` 鍒涘缓鐨勪换鍔′箣鍓嶄細蹇界暐宸ヤ綔鍖?Agent 閰嶇殑绗笁鏂?provider锛屽洖閫€鍒拌闃?+ Sonnet 榛樿妯″瀷锛屼笂娓告姤 403銆傜幇鍦ㄤ笌妗岄潰绔?Chat 璺緞瀵归綈锛岃嚜鍔ㄤ粠 Agent 閰嶇疆鎹曡幏 providerId + model锛涘瓨閲忔棫 cron 鍦ㄦ墽琛屾椂涔熶細鍔ㄦ€佽В鏋?provider env銆?
- **Codex Runtime 鍒囨崲涓嶅啀甯﹁蛋鏃?runtime 鐨勬ā鍨嬭缃?*锛?194锛夛細浠?Gemini Agent 鍒囧埌 Codex锛屾柊寮€ tab 涔嬪墠浼氱户缁妸 `gemini-3.1-pro-preview` 鍠傜粰 Codex锛孋LI 鐩存帴鎶?"model not supported"銆係ettings 闈㈡澘 / Launcher / CLI `agent set runtime` 涓夋潯鍒囨崲璺緞鐜板湪缁熶竴娓呯悊璺?runtime 涓嶉€氱敤鐨勫瓧娈碉紱鍚姩鏃惰繕浼氳嚜鍔ㄦ壂鎻忓苟淇鏃х増鏈畫鐣欑殑姹℃煋閰嶇疆銆?
- **Codex 宸茬櫥褰曠敤鎴蜂笉鍐嶈鎶?闇€瑕佺櫥褰?**锛?194锛夛細璇婃柇闈㈡澘鎶?Codex 鐨勪骇鍝佺骇鍏冩爣蹇楀綋鎴愪簡鐢ㄦ埛鎬佷俊鍙凤紝宸茬櫥褰曠殑 ChatGPT 璐﹀彿涔熶細琚垽瀹?闇€瑕佺櫥褰?Codex"銆傜幇鍦ㄦ寜鐪熶俊鍙峰垽鏂€?
- **鎵撳紑 Codex / Gemini 鍘嗗彶浼氳瘽浠?8-10 绉掑彉鎴愬嚑涔庣灛闂?*锛氫互鍓嶅垏鍒?prewarm 杩囩殑鍚屼竴 session 杩樿鍐嶇瓑涓€閬?CLI 鍐峰惎鍔紝绾櫧灞忥紱鐜板湪鍚?session 鍒囨崲绔嬪嵆杩斿洖銆?
- **Gemini Runtime 鍚姩涓嶅啀鍗?30-40 绉?*锛氫箣鍓嶆墦寮€ Gemini Tab 鏃朵袱涓苟鍙戠殑 `gemini --acp` 浼氫簰鎶㈣祫婧愬悇鑷?timeout 30 绉掞紝閲嶈瘯鎵嶈兘姝ｅ父璧锋潵銆備慨浜嗗苟鍙戝崗璋?+ stderr 绠￠亾闃诲锛屽喎鍚姩鐜板湪鎸夐鏈熷畬鎴愩€?
- **浼佷笟寰俊缇ら噷 @ 鏈哄櫒浜轰笉鍐嶉潤榛樹涪澶?*锛氫箣鍓嶆瘡娆?@ 閮借璇嗗埆鎴?闈?mention"涓㈣繘 history buffer 涓嶈矾鐢辩粰 AI锛屾満鍣ㄤ汉涓嶅洖銆傚悓鏃剁兢鍐呮秷鎭幇鍦ㄨ兘姝ｇ‘甯?`[from: 鍙戣█浜?鏃堕棿]` 鏍囩锛孉I 鍦ㄧ兢閲岃兘鍖哄垎涓嶅悓鍙戣█浜恒€?
- **涓荤獥鍙ｅ彸閿墦寮€閾炬帴涓嶅啀鍔寔鏁翠釜 App**锛氫箣鍓嶅彸閿?chat 閲岀殑閾炬帴 鈫?WKWebView 鍘熺敓鑿滃崟閫?"Open Link" 鈫?鏁翠釜 App 琚浛鎹㈡垚琚偣閾炬帴鐨勯〉闈紝娌℃湁杩斿洖璺緞銆傜幇鍦ㄥ閾剧粺涓€璧扮郴缁熸祻瑙堝櫒锛涙伓鎰?`data:` URL 涔熸棤娉曟浛鎹富绐楋紙娼滃湪 XSS 椋庨櫓涓€骞跺牭浜嗭級銆?
- **macOS 椤舵爮绾㈤粍缁挎寜閽瀭鐩村眳涓?*锛氬紑婧愪互鏉ヤ竴鐩寸暐鍋忎笅 4 鍍忕礌鐨勭浼犻敊浣嶉『鎵嬩慨浜嗐€?

### Changed

- **浠?GitHub 瀹夎 Skill 鐨勮秴鏃剁獥鍙ｆ媺瀹藉埌 5 鍒嗛挓**锛?193锛夛細涔嬪墠 10s / 60s 鐨勪笁灞傝秴鏃跺湪 CN 浠ｇ悊鎴栨參缃戠粶涓嬪熀鏈瘡娆?install 閮芥挒瓒呮椂銆?

### Internal

- 鏂板 `RuntimeEnvPolicy` 鍏变韩鏍￠獙鍏ュ彛銆乣shell.ts` 鍚姩鏈熸姄鍙栫敤鎴?shell 鐨?8 涓?proxy 鐜鍙橀噺銆丷ust `apply_to_subprocess` 缁熶竴娓呴櫎缁ф壙鐨?`ALL_PROXY`/`all_proxy`锛屼负銆岃窡闅忕粓绔€嶆ā寮忔彁渚涘熀纭€璁炬柦銆?
- 宸ヤ綔鍖烘枃浠舵爲鏂板 `treeMerge.ts` 妯″潡锛? 涓函鍑芥暟 + 27 vitest 鐢ㄤ緥锛夛細merge stale lazy children 浣?fallback + frontier dirExpand 閲嶆姄 + 鍚岃矾寰勬寰幆闃叉姢 + BFS 绾ц仈涓婇檺銆?
- 涓夎瑙?cross-review 娴佹按绾匡紙Claude Code 浠ｇ爜璐ㄩ噺 / Codex 瀵规姉娴嬭瘯 / 鏋舵瀯鍚堣锛夋暣鍚堝埌鍚堝苟鍓嶆祦绋嬶紝鏈鍙戠幇 5 涓?critical / warning 闂宸插叏閮ㄤ慨澶嶃€?
- `tech_docs/multi_agent_runtime.md` / `proxy_config.md` / `cli_architecture.md` 鍚屾 envPolicy + Codex 璇婃柇 + CLI diagnose 瀛愬懡浠ょ殑濂戠害鏂囨。銆?

---

## [0.2.15] - 2026-05-12

> 闀垮璇濆洖婧€侀暱浠诲姟鎵ц銆丆odex 宸ュ叿鍥剧墖涓夋潯甯歌璺緞鐨勫彲闈犳€ф敹绱э紱澶栭儴 Runtime銆乄indows 涓嬬殑鍑犳潯闃诲鎬ч棶棰樹竴骞跺鐞嗐€?

### Added

- **Codex Runtime 鐜板湪鑳芥覆鏌撳伐鍏疯繑鍥炵殑鍥剧墖**锛氳 Codex 鐢?OpenAI 瀹樻柟 `image_generation` 宸ュ叿鐢诲浘銆佽皟杩斿洖鍥剧墖鐨?MCP 宸ュ叿銆佽蛋 dynamic tool 鎷垮洖鍥剧墖绛夊満鏅紝涔嬪墠鍦?Chat 閲屽畬鍏ㄤ笉鏄剧ず銆傜幇鍦ㄤ笌 builtin runtime 琛屼负涓€鑷达紝闄勪欢闅忎細璇濆巻鍙叉寔涔呭寲锛宺eload 鍚庝粛鍙湅銆傞『甯︽妸 webSearch / fileChange / plan / review mode 绛夊嚑涓暱鏈熻闈欓粯涓㈠純鐨?Codex 浜嬩欢绫诲瀷琛ラ綈銆?

### Fixed

- **闀垮璇濋噷鐨勬椂闂村洖婧湡鐨勮兘鍥炴函浜?*锛?189锛夛細40+ 鏉℃秷鎭殑瀵硅瘽閲屼腑鏂?AI 鍚庡啀 Retry / 鍥炴函鏃讹紝杩囧幓鍥炴函澶辫触浼氭妸鏁翠釜 session 閲嶅缓鈥斺€擴I 椤堕儴灏戝嚑鏉′絾 AI 鎶婁箣鍓嶇殑瀵硅瘽**鍏ㄩ儴蹇樺厜**銆侳ork 鍑烘潵鍚庣珛鍗冲洖婧篃鏄悓鏍凤細UI 鎴柇鐢熸晥锛孉I 浠嶆寜瀹屾暣 source 鍐呭鍥炲銆備袱鏉¤矾寰勯兘宸蹭慨锛屽洖婧悗 AI 鐪嬪埌鐨勫氨鏄敤鎴峰湪 UI 涓婄湅鍒扮殑銆?
- **闀夸换鍔′笉鍐嶈璁板繂缁存姢鎵撴柇**锛?190锛夛細鍐欎綔 / 鐮旂┒ / 闀垮伐鍏疯皟鐢ㄨ繘琛屼腑鏃讹紝鑷姩璁板繂缁存姢浼氭彃涓€鏉℃寚浠ゆ妸 AI 鍒囪蛋銆佸崐璺洖涓€鍙?"MEMORY_UPDATE_OK"銆傜幇鍦ㄤ細璇濊繘琛屼腑鏃惰嚜鍔ㄨ蹇嗙淮鎶や細璺宠繃锛岀瓑绌洪棽鍚庡啀琛ュ仛锛涙墜鍔ㄨЕ鍙戜笉鍙楀奖鍝嶃€?
- **澶栭儴 Runtime 闀?turn 涓嶅啀璇姤"AI 璋冪敤澶辫触锛氱綉缁滈敊璇?**锛?188锛夛細Codex / Gemini 璺?2 鍒嗛挓浠ヤ笂鐨?turn 鏃舵闈㈢浼氬亣鎬ф姤閿欌€斺€擜I 杩樺湪骞叉椿锛屽彧鏄墠绔瓑涓嶅埌銆?
- **Windows 涓?Claude Code CLI runtime 涓嶅啀涓笂涓嬫枃**锛氫箣鍓?Windows 鍒囧埌 Claude Code CLI runtime 鍚庯紝姣忔潯娑堟伅閮藉紑鏂?session 瀵艰嚧澶氳疆瀵硅瘽澶卞繂銆?
- **鍏冨疂绛?OpenClaw 鎻掍欢鍗囩骇鍚庡惎鍔ㄤ笉鍐嶆姤缂烘帴鍙?*锛?187锛夛細鎻掍欢鍗囩骇鍚庨绻佸嚭鐜?"does not provide an export named X"銆乥ridge 鍚姩瓒呮椂鈥斺€旇繖娆′粠鐢熸垚鍣ㄥ眰鍋氱粨鏋勬€т慨澶嶏紝鏈潵鍚岀被鍗囩骇涓嶅啀瑙﹀彂鍚屾牱鐨勫け璐ャ€?
- **鐐瑰紑 user-level skill / command 鐨勬枃浠朵笉鍐嶈鎶?鏂囦欢棰勮澶辫触"**锛氬湪宸ヤ綔鍖洪噷鐐瑰紑 `.claude/skills/<skill>/SKILL.md` 绛夐€氳繃 junction 閾炬帴鍒?`~/.hamuna/skills` 鐨勬枃浠惰兘姝ｅ父棰勮銆俉indows 涓婂挨鍏跺父瑙併€?
- **鏂囦欢棰勮蹇€熺偣鍑讳笉鍐嶉敊浣?*锛氬伐浣滃尯闈㈡澘閲岃繛鐐逛袱涓枃浠朵笉鍐?鐪嬪埌鐨勬槸鍏堢偣鐨勯偅涓?锛岄敊璇彁绀轰篃涓嶅啀鍙屽脊銆?
- **浠ｇ爜鍧楄鍙蜂笉鍐嶈閫変腑/澶嶅埗**锛氳法澶氳妗嗛€変唬鐮佹椂涓嶅啀鎶婂乏渚ц鍙峰甫涓娿€?

### Changed

- **鎯虫硶杈撳叆妗嗛粯璁ゆ洿楂?*锛歍ask Center 鐨勩€屾兂娉曘€嶈緭鍏ュ尯榛樿楂樺害鐢?2 琛屾彁鍗囧埌 3 琛岋紝鏇撮€傚悎鍐欏畬鏁存兂娉曘€?

---

## [0.2.14] - 2026-05-11

> Session 褰撳墠鐢辫皝鍦ㄩ┍鍔ㄤ竴鐩簡鐒讹紝瀵硅瘽鑳藉湪妗岄潰 鈫?椋炰功/Telegram/寰俊涔嬮棿鏃犵紳娴佽浆锛涢『鎵嬫妸閫氱煡绯荤粺銆丳lan 妯″紡銆両M 閰嶇疆鍙樻洿鍑犳潯鏈€鐥涚殑 papercut 閮藉鐞嗕簡銆?

### Added

- **椤舵爮浼氭樉绀?session 褰撳墠缁戝畾鐨?IM channel / 瀹氭椂浠诲姟**锛氫箣鍓嶄竴涓?session 鏄粠椋炰功 channel 璺敱杩囨潵鐨勶紝椤舵爮浠€涔堥兘娌¤锛屽彧鑳藉幓鍘嗗彶鎶藉眽閲屾墠鑳界湅鍑烘潵銆傜幇鍦?session 鏍囬鍚庣洿鎺ユ寕涓€涓?`鈼忛涔 / `鈼忓畾鏃禶 灏忔爣绛撅紝涓庡巻鍙叉娊灞夐鏍间竴鑷淬€?
- **鏂板璇濇寜閽湪 channel-bound session 涓婁細涓€璧锋妸缁戝畾鎸埌鏂?session**锛氫箣鍓嶆闈㈢鐐?+ 鏂板璇濆彧鏄竻绌烘闈紝椋炰功 channel 杩樺仠鍦ㄨ€?session 涓娾€斺€旂瓑浜?鎴戜互涓烘崲浜嗗璇濓紝鍏跺疄鍙崲浜嗕竴杈?銆傜幇鍦ㄧ瓑浠蜂簬鍦?IM 閲屽彂 `/new`锛歝hannel 璺熺潃鍒版柊 session锛屾闈㈤《鏍忕殑 `鈼忛涔 鏍囩淇濇寔涓嶅姩銆?
- **妗岄潰 session 涓诲姩浜ゆ帴鍒?IM channel**锛氱函妗岄潰 session 椤舵爮澶氫簡涓€涓?`馃摛` 鍥炬爣锛堜笌 channel 鏍囩浜掓枼锛屽凡缁戝畾灏辨秷澶憋級銆傜偣鍑诲脊绐楀垪鍑哄綋鍓嶅伐浣滃尯瀵瑰簲 Agent 鐨勬墍鏈夊湪绾?channel锛岄€変腑鍗虫妸杩欐潯瀵硅瘽鎺ㄨ繃鍘烩€斺€旈涔?Telegram/閽夐拤 閭ｈ竟浼氭敹鍒颁竴鏉°€屾闈㈢宸插皢瀵硅瘽浜ゆ帴鍒版 channel銆嶇郴缁熸彁绀猴紝IM 绔敤鎴锋帴鐫€鑱婂氨琛岋紱妗岄潰绔《鏍忕珛鍗冲嚭鐜?channel 鏍囩銆傜户缁湪鎵嬫満涓婂伐浣滅殑鏍稿績鍦烘櫙缁堜簬鎵撻€氥€?
- **妗岄潰 session 閲岀殑鍙戣█浼氶暅鍍忓埌缁戝畾鐨?IM channel**锛氫箣鍓嶆槸鍗曞悜鐨勨€斺€擨M 鐢ㄦ埛鍙戜粈涔堟闈㈢湅寰楀埌锛屾闈㈠彂浠€涔?IM 鐪嬩笉鍒帮紝瀵艰嚧 IM 绔敤鎴疯瑙掍涪涓€娈靛璇濄€傜幇鍦ㄦ闈㈢敤鎴锋秷鎭互 `[From: 妗岄潰绔敤鎴锋秷鎭痌` 鍓嶇紑鎺ㄥ埌 IM锛孉I 鍥炲姝ｅ父鎺ㄩ€侊紙涓庣洿鎺ュ bot 鎻愰棶鐨勬祦寮忔牸寮忎竴鑷达級銆傞暅鍍忚寖鍥达細鐢ㄦ埛鏂囨湰 + 鐢ㄦ埛涓婁紶鐨?PNG/JPG + AI 鏂囨湰鍥炲鍧楋紱涓嶉暅鍍忓伐鍏疯皟鐢ㄣ€乣canUseTool` 瀹℃壒鍗＄墖銆乸artial chunk锛堥伩鍏嶅弻绔啿绐?+ 淇℃伅鍣煶锛夈€?
- **浼氳瘽椤舵爮鏂板 鈰?鑿滃崟**锛氭浛浠ｄ箣鍓嶇殑鏉′欢寮忔寜閽紝鎶?session 鐨?6 涓父鐢ㄦ搷浣滐紙閲嶅懡鍚?/ 鏀惰棌 / 瀵煎嚭 md / 浼氳瘽 Token 缁熻 / 涓婁笅鏂?Token 璇︽儏 / 缁戝畾 Bot 鈻?/ 鍒犻櫎锛夎仛鍚堝埌涓€涓ǔ瀹氬叆鍙ｃ€?涓婁笅鏂?Token 璇︽儏" 鐩存帴浠ョ敤鎴疯韩浠借Е鍙?`/context`锛屾棤闇€鎵嬪姩杈撳叆銆?
- **AI 鍑洪敊鍚庡彲涓€閿噸鍙?*锛氶敊璇?banner 涓婄殑銆屽彫鍞ゅ皬鍔╃悊銆嶆崲鎴愩€岄噸鏂板彂閫併€嶆寜閽€斺€旂洿鎺ュ洖閫€骞堕噸鏂板彂閫佷笂涓€鏉＄敤鎴锋秷鎭紝涓嶉渶瑕侀噸鏂版墦瀛椼€?
- **Plan 妯″紡鍙啓淇敼鎰忚**锛欰I 杩涘叆 plan 妯″紡鏃讹紝纭鍗＄墖涓嬫柟澶氫簡涓€涓枃鏈銆傜暀绌烘彁浜ゆ槸甯歌鎷掔粷锛涘～鍐欏弽棣堝悗鎻愪氦鍒欐妸鎰忚閫佸洖 AI锛孉I 鍦ㄥ悓涓€鍥炲悎鍐呬慨璁㈡柟妗堝苟閲嶆柊鍑?plan锛岀渷鍘诲洖鍒拌緭鍏ユ閲嶅彂鐨勬姌鑵俱€?
- **OS 閫氱煡锛氳法骞冲彴浣撻獙瀹屾暣鍖?*锛?a) 閫氱煡鐐瑰嚮浼氬敜璧峰墠鍙板苟鍒囧埌瀵瑰簲 tab锛屼笁骞冲彴閮界敓鏁堚€斺€擶indows 涔嬪墠鍦ㄤ紒涓氱幆澧冧笅鐐逛簡娌″弽搴旂殑闂涔熶慨浜嗭紱(b) 閫氱煡澹伴煶鍙湪璁剧疆閲屽叧鎺夛紙榛樿寮€锛夛紝涓夊钩鍙扮敤鍚勮嚜鐨勭郴缁熼粯璁ら煶锛?c) 銆屽惎鐢ㄩ€氱煡銆嶄富寮€鍏崇幇鍦ㄧ湡鐨勭敓鏁堚€斺€斾箣鍓嶅畠鏄楗版€х殑锛屽叧鎺変箣鍚庨€氱煡鐓ф牱鍝嶃€傚崌绾у悗濡傛灉浣犱箣鍓嶅湪閰嶇疆閲屾妸閫氱煡鍏充簡锛屼細淇濈暀浣犵殑閫夋嫨銆?
- **Agent 宸ヤ綔鍖?Runtime 鍙樻洿鏃讹紝IM bot 浼氳嚜鍔ㄨ縼鍒版柊浼氳瘽**锛氫箣鍓嶅湪宸ヤ綔鍖烘妸 Agent runtime 浠?Claude Code CLI 鍒囧埌 builtin锛堟垨鍙嶅悜锛夊悗锛孖M bot 杩樿繛鍦ㄨ€?runtime 鍒涘缓鐨?session 涓娾€斺€斾笅娆″彂娑堟伅瑕佷箞娌″洖搴旓紝瑕佷箞鎶ユā鍨嬩笉瀛樺湪銆傜幇鍦ㄩ厤缃彉鏇存椂浼氳嚜鍔ㄧ粰 IM 鎺ㄤ竴鏉°€孉gent 宸ヤ綔鍖?Runtime 浠庛€孹銆嶆洿鏂颁负銆孻銆嶏紝寮€濮嬫柊浼氳瘽锛坸xxxxxxx锛夈€嶏紝鏂板璇濅粠骞插噣鐨勭姸鎬佸紑濮嬨€傝€佸璇濅粛鐒跺畬鏁翠繚鐣欏湪鍘嗗彶閲岋紝浠庢闈㈡墦寮€浼氭寜"瀹冨綋鏃剁殑 runtime + 閰嶇疆"鍔犺浇锛岃窡鍏朵粬鍘嗗彶浼氳瘽琛ㄧ幇涓€鑷淬€?

### Fixed

- **AskUserQuestion / Plan 纭 / 鏉冮檺璇锋眰寮圭獥涓嶅啀 10 鍒嗛挓鍚庤嚜鍔ㄦ秷澶?*锛氫箣鍓?AI 鎶涘嚭閫夋嫨棰樸€佽鍒掔‘璁ゆ垨鏉冮檺璇锋眰鏃讹紝濡傛灉鐢ㄦ埛绂诲紑鐢佃剳瓒呰繃 10 鍒嗛挓鍥炴潵锛屽脊绐楀凡缁忚闈欓粯娓呮帀銆丄I 閭ｈ竟鎸?鐢ㄦ埛鎷掔粷/鏈瓟"缁х画寰€涓嬭蛋鈥斺€旂敤鎴风殑浣撴劅鏄?鍒氭墠閭ｄ釜閫夋嫨鍘诲摢浜嗭紵"銆侻ac 鐫＄湢鍞ら啋鏃跺挨鍏舵槑鏄撅紝`setTimeout` 鍦ㄥ敜閱掔灛闂村氨瑙﹀彂銆備慨澶嶅悗寮圭獥浼氫竴鐩村仠鐣欑洿鍒扮敤鎴峰洖搴旓紙瀵归綈 Claude Code CLI 琛屼负锛夈€?
- **IM bot 缁戝畾鍦?Agent 閰嶇疆鐑洿鏂版椂涓嶅啀涓㈠け**锛坕ssue #169 鍚岀被锛夛細涔嬪墠鍦ㄥ伐浣滃尯鏀?MCP / Skills 绛夎缃Е鍙?sidecar 閲嶅惎鏃讹紝bot 鈫?chat 鐨勭粦瀹氫細琚竴骞舵竻鎺夛紝瑕佷箞鏀跺埌"Channel 娌℃湁鏈€杩戞椿璺冪殑瀵硅瘽"鎻愮ず锛岃涔堝緱鍦?IM 閲岄噸鏂板彂鏉℃秷鎭墠鎶婄粦瀹氬缓鍥炴潵銆傜幇鍦ㄧ粦瀹氬湪 sidecar 閲嶅惎鏃舵纭繚鐣欍€?
- **鎱㈤娆″洖鍚堜笉鍐嶈閿欒鏍囦负 "AI 鍚姩涓?**锛氳Е鍙?`/context` 杩欑被闇€瑕佹湰鍦板杞唴閮ㄨ绠楃殑鍛戒护鏃讹紙瀹炴祴 40+ 绉掞級锛岄《鏍忎細涓€鐩村仠鍦?"AI 鍚姩涓紙棣栨鍚姩鍙兘杈冩參锛?锛岃浜轰互涓哄崱浣忎簡銆傜幇鍦ㄧ敤 SDK 鑷繁鐨?ready 淇″彿鍒ゆ柇锛屽惎鍔ㄦ湡閫氬父 3鈥? 绉掑氨鑴辨帀杩欎釜鏍囩銆?
- **浼氳瘽缁熻寮圭獥涓嶅啀琚伐浣滃尯闈㈡澘閬洊**锛氬湪鍙充晶宸ヤ綔鍖烘墦寮€鐨勬儏鍐典笅鐐?鈰?鈫?浼氳瘽 Token 娑堣€楃粺璁★紝寮圭獥浠ュ墠浼氳宸ヤ綔鍖洪潰鏉胯鐩栥€?
- **Popover 澶栫偣鍑讳笉鍐嶈鍏充笂灞?ConfirmDialog**锛坕ssue #178锛夛細涔嬪墠鍦?Popover 鍐呰Е鍙戝垹闄ょ瓑闇€瑕佷簩娆＄‘璁ょ殑瀵硅瘽妗嗭紝鐐圭‘璁ゆ寜閽細琚?Popover 褰撲綔"澶栭儴鐐瑰嚮"璇叧锛屽緱鐢?Enter 鎵嶈兘纭銆?
- **鍏冨疂 Channel Plugin 2.13.x 鑳芥甯稿惎鍔?*锛坕ssue #180锛夛細涔嬪墠瑁呬笂鍚?bridge 鐩存帴鎶?"Plugin did not register a channel"锛屾棤娉曡繘 IM 娴併€?

### Internal

- 鎶?`drainPendingInteractiveRequests` 缁熶竴 helper 澶勭悊鍥涚被 pending request 鐨?drain銆?
- Surface handover锛歚cmd_handover_session_to_channel` 閲嶅啓 `peer_sessions[chat_key]` + 杞Щ `SidecarOwner::Agent` 鎵€鏈夋潈 + 閫氳繃 channel adapter 鍙戦€佺郴缁熸秷鎭€傞暅鍍忚蛋鏂扮鐞?API 绔偣 `/api/im/mirror`锛孲idecar 鍦?desktop turn 鐨?user-message 鎸佷箙鍖栫偣 + AI text block-end 鐐?push銆?
- Runtime-change 缂栨帓锛歚cmd_update_agent_config` 妫€娴?runtime 鍙樻洿鍚庤皟 `freeze_and_rotate_for_runtime_change`锛屽姣忎釜 peer_session 璧?sidecar HTTP `/api/session/freeze` 浼樺厛 / 鏂囦欢閿佸厹搴?鍙屽啓璺緞鎵?`OwnedSessionSnapshot`锛屽啀 mint 鏂?UUID 鏇挎崲 `peer_sessions[*].session_id`銆傛柊澧?`OwnedSessionSnapshot` 鍏变韩绫诲瀷锛圱S Pick + Rust struct锛夛紝sidecar 绔偣鍜?Rust 鍏滃簳璧板绉扮殑 selective patch锛堝彧鍐欏瓨鍦ㄥ瓧娈?+ 鑷甫 `configSnapshotAt = now`锛夈€?
- Notification锛歐indows 璧?`tauri-winrt-notification` 鐨?`on_activated` 闂寘鎹曡幏 tab_id锛沵acOS / Linux 璧?`Empty / Single / Ambiguous` 涓夋€?latch + 30s TTL锛堝惈涓や釜 boundary case锛氭棫 Single 杩囨湡褰?Empty銆佹棫 Ambiguous 杩囨湡閲嶇疆涓?Single锛夈€俙tray::show_main_window` 鎻愪负 `pub`锛屾墭鐩樼偣鍑?/ 绗簩瀹炰緥鍚姩 / WinRT 閫氱煡鐐瑰嚮涓夊鍏变韩銆?
- `updateSessionMetadata` 鐨?read-modify-write 鍏ㄩ噺鎸埌 `withSessionsLock` 鍐呴儴锛屾潨缁濆苟鍙?writer 浜掔浉瑕嗙洊锛坒reeze 绔偣鐨勯珮棰戝啓鍏ユ毚闇茬殑 pre-existing race锛夈€?
- `AbortSession` 鍦?provider-switch 缁堟鍚庢纭噸缃紝閬垮厤涓嬩竴鏉＄敤鎴锋秷鎭 startup 瀹堝崼璇垽涓?鐢ㄦ埛鎸変簡 Stop"涓㈠純锛涜瀹堝崼棰濆鏆撮湶 `chat:agent-error` 璁?#183 鐨勯噸鍙?banner 鍏滃簳浠绘剰 future 绫讳技娉勬紡銆?

---

## [0.2.13] - 2026-05-09

> 0.2.12 绱ф€ヤ慨澶嶏細娑堟伅鏄剧ず涓ら亶銆佸 Agent 鐘舵€侀敊浣嶃€佸叧闂?tab 鍚庡洖鍒囦涪澶?AI 鍥炲銆?

### Fixed

- **姣忔潯鍙戝嚭鍘荤殑娑堟伅涓嶅啀鏄剧ず涓ら亶锛坕ssue #173锛?*锛?.2.12 鐨勯槦鍒楅噸鍐欏紩鍏ュ洖褰掆€斺€旀瘡鍙戜竴鏉℃秷鎭紝鑱婂ぉ閲屽嚭鐜颁袱涓竴妯′竴鏍风殑姘旀场锛屼細璇濆瓨妗ｉ噷涔熷啓鍏ヤ袱鏉¤褰曘€傞棶棰樻潵鑷悗绔妸鍚屼竴鏉℃秷鎭帹浜嗕袱娆★紝鍓嶇鍘婚噸鍙堝洜 id 涓嶅悓娌＄敓鏁堛€備慨澶嶅悗姣忔潯娑堟伅鍙覆鏌撲竴娆°€佸彧瀛樻。涓€娆°€?
- **骞惰 Agent 浠诲姟鐨勭姸鎬佹寚绀哄櫒涓庢枃瀛椾竴鑷达紙issue #175锛?*锛氱敤 Agent 宸ュ叿鍚屾椂娲惧涓瓙浠诲姟鏃讹紝鍒楄〃閲岀殑缁跨伅鎸囩ず鍣ㄤ細鐏€丩oader 鍥炬爣涔熸槸闈欐€佺殑锛屼絾灞曞紑鍚庢枃瀛楀啓"Agent is running"銆傜幇鍦ㄦ寚绀哄櫒銆丩oader銆佹枃瀛椾笁鑰呯姸鎬佷弗鏍煎悓姝モ€斺€旀瘡涓苟琛屼换鍔￠兘鏈夎嚜宸辩殑瀹炴椂鐘舵€併€?
- **鍏抽棴 tab 鍚庣珛鍒讳粠鍘嗗彶鎵撳紑鍚屼竴浼氳瘽锛孉I 姝ｅ湪鐢熸垚鐨勫唴瀹逛笉鍐嶄涪澶?*锛氫箣鍓嶅叧闂?tab 鏃惰櫧鐒舵彁绀恒€岃繘鍏ュ悗鍙扮户缁畬鎴愩€嶃€佸悗绔‘瀹炲惎鍔ㄤ簡鍚庡彴浠诲姟淇濇椿锛屼絾鍙鐢ㄦ埛绔嬪埢浠庡巻鍙茶彍鍗曞洖鍒拌繖涓細璇濓紝鍓嶇浼氬厛鍙栨秷鍚庡彴銆佸啀閲嶅缓 Sidecar鈥斺€旇繖涓€鐬棿 AI 杩涚▼娌℃湁浠讳綍鎸佹湁鑰呭氨琚洖鏀朵簡锛?0 绉掓€濊€冧笌宸ュ叿璋冪敤鍏ㄩ儴涓㈠け銆備慨澶嶅悗鐢ㄦ埛鍥炲垏鏃跺厛鎶婃柊 tab 鎺ユ垚鎸佹湁鑰咃紝鍐嶉噴鏀惧悗鍙版爣璁帮紝AI 杩涚▼璺?tab 鏃犵紳鎺ョ锛屽洖澶嶅畬鏁翠繚鐣欙紙杩欎釜闅愭偅浠?v0.1.14 寮曞叆鍚庡彴缁窇鍔熻兘鏃跺氨瀛樺湪锛岃Е鍙戞潯浠惰緝绐勶級銆?

---

## [0.2.12] - 2026-05-09

> 0.2.11 娈嬬暀闂闆嗕腑淇锛氬畾鏃朵换鍔¤兘璺戙€乄indows 鐢ㄦ埛鑳界敤銆丄I 涓枃杈撳嚭涓嶈蛋鏍枫€佸璇濈粏鑺傚洖鍒版杞ㄣ€?

### Fixed

- **瀹氭椂浠诲姟鐪熺殑浼氭墽琛岋紙issue #166锛?*锛歚0 21 * * 0`锛堟瘡鍛ㄦ棩 21 鐐癸級杩欑被鏍囧噯 cron 琛ㄨ揪寮忎箣鍓嶄細鍗″湪 running 鐘舵€併€佹案杩滀笉瑙﹀彂锛岀敤鎴峰畬鍏ㄦ棤鎰熺煡銆?
- **AI 涓枃杈撳嚭鐨勫姞绮楀拰琛ㄦ牸涓嶅啀璧版牱锛坕ssue #167锛?*锛欴eepSeek / MiniMax 绛変腑鏂囨ā鍨嬭緭鍑虹殑鍏ㄨ鏄熷彿 `锛婏紛鏂囧瓧锛婏紛` 鐜板湪鑳芥纭覆鏌撲负绮椾綋銆?
- **Windows 澶栭儴 runtime 瑙ｅ皝锛坕ssue #170锛?*锛欳odex / Claude Code / Gemini 鍦?Windows 鍚姩鍚庢案涔呮寕璧风殑闂淇锛涜皟鐢ㄥ閮?runtime 鍜?MCP 鏃朵篃涓嶅啀棰戠箒寮瑰嚭榛戣壊鎺у埗鍙扮獥鍙ｏ紱甯﹀紩鍙锋垨鐗规畩瀛楃鐨勫弬鏁帮紙濡?Codex 鐨?TOML 閰嶇疆锛夎兘姝ｇ‘浼犲叆銆?
- **鎵嬪姩缂栬緫杩囩殑閰嶇疆鏂囦欢涓嶅啀涓㈡暟鎹紙issue #170锛?*锛氱敤 Notepad 绛夊伐鍏蜂繚瀛樼殑 `config.json` / `cron_tasks.json` / `sessions.json`锛堝甫 UTF-8 BOM锛変箣鍓嶄細琚潤榛樹涪寮冨洖閫€鍒板浠斤紝鐪嬭捣鏉ュ儚鏁版嵁涓㈠け銆?
- **AI 杈撳嚭杩囩▼涓拷鍔犳秷鎭洿鍙婃椂**锛欰I 杩樺湪杈撳嚭鏃舵寜 鈴?杩藉姞鐨勬柊娑堟伅鑳界珛鍗宠繘鍏ュ綋鍓嶈疆澶勭悊锛屼笉鍐嶇瓑鏈疆瀹屾暣缁撴潫銆?
- **鍚岃处鍙峰紑澶?Tab 涓嶄簰鐩搁敊鏉€锛坕ssue #169锛?*锛氫袱涓?Tab 鎵撳紑鍚屼竴浼氳瘽鏃跺垏鎹笉鍐嶄骇鐢熻矾鐢遍敊涔便€?
- **鍒犻櫎瀵硅瘽鐨勭‘璁ゆ寜閽笉鍐嶈鍘嗗彶鑿滃崟鎸′綇**銆?
- **F5 / Cmd+R 涓嶅啀璇€€鍒?launcher**锛屽綋鍓?Tab 涓婁笅鏂囦笉浼氫涪澶便€?
- **寰俊 / 椋炰功 / 閽夐拤 bot 璺熶笂 OpenClaw 鍗囩骇锛坕ssue #171锛?*锛氭彃浠跺崌绾у悗鍚姩鎶ャ€宧ost too old or plugin SDK contract violated銆嶇殑闂淇銆?

---

## [0.2.11] - 2026-05-08

> 閲嶇偣淇锛氬井淇?bot 鍗囩骇鍒?2.4.2 鍚庤兘姝ｅ父鍚姩锛涘垏鍒?IM bot 鍘嗗彶浼氳瘽涓嶅啀琚脊鍥?Launcher锛涜闃呯増 Sonnet 4.6 涓嶅啀鎾?1M 闄愰锛涙祦寮忚緭鍑轰腑"鍙栨秷鎺掗槦娑堟伅"鐪熺殑鑳藉彇娑堛€傚悓鏃舵妸瀹氭椂浠诲姟 / 閫€鍑?cron / IM 鍙戝浘缁熶竴鍒?`hamuna` CLI锛岃澶栭儴 runtime锛圕odex / Gemini / Claude Code CLI锛変篃鑳界敤銆?

### Added

- **璇翠竴澹般€岃涓€涓嬧€︺€岮I 鐩存帴钀藉簱**锛氬湪妗岄潰 / IM bot / agent 娓犻亾閲岋紝鐢ㄦ埛璇淬€岃涓€涓嬪懆浜旇鍑嗗婕旇銆嶃€屽府鎴戣鈥︺€嶃€宯ote this down銆嶃€宺emember this銆嶏紝AI 浼氳皟 `hamuna thought create` 鎶婂唴瀹瑰瓨杩涙敹浠剁锛岃€屼笉鍙槸鍢翠笂鍥炲"濂界殑鎴戣浣忎簡"銆傝Е鍙戝櫒涓ユ牸鍖哄垎"鏄庣‘璇锋眰璁板綍" vs "椤哄槾鎻愬埌鐨勬兂娉?鈥斺€擣YI / 鍋忓ソ / 澶磋剳椋庢毚绛変笉浼氳瀛樸€?

### Changed

- **瀹氭椂浠诲姟 / cron 閫€鍑?/ IM 鍙戝浘缁熶竴璧?CLI**锛氫箣鍓嶈繖涓夌被鑳藉姏鏄?builtin Claude Agent SDK 涓撳睘鐨勫唴缃?MCP 宸ュ叿锛屽閮?runtime锛圕odex CLI / Gemini CLI / Claude Code CLI锛夌敤涓嶄簡銆傜幇鍦ㄦ敼涓洪€氳繃 `hamuna` CLI 鎻愪緵锛屾墍鏈?runtime 琛屼负涓€鑷淬€傚悓鏃?cron 澧炲姞璺?workspace 闅旂鈥斺€斾竴涓?workspace 閲屽垱寤虹殑瀹氭椂浠诲姟涓嶈兘琚彟涓€涓?workspace 鐨勪細璇濆垹闄?/ 淇敼 / 绔嬪嵆鎵ц銆?

### Fixed

- **寰俊 bot 鍗囩骇鍒?2.4.2 鍚庤兘鍚姩**锛氭彃浠跺崌绾у悗瑕佹眰瀹夸富鍦?startup 鏃舵彁渚涙柊鐨?`channelRuntime` 鎺ュ彛锛?.2.10 涔嬪墠鐨?bridge 娌℃敞鍏ヨ繖涓瓧娈碉紝鍚姩鐩存帴鎶?host too old or plugin SDK contract violated"銆備慨澶嶅悗寰俊 bot 閲嶆柊鍙敤锛屼紒涓氬井淇?/ 椋炰功 / QQ bot 涓嶅彈褰卞搷銆?
- **鍒囧埌鍘嗗彶 IM bot 浼氳瘽涓嶅啀鍥炲脊 Launcher**锛氬湪妗岄潰 workspace 閲岀偣鍘嗗彶涓嬫媺閲屾煇涓?IM bot session 鏃讹紝杩囧幓浼氬洜绔炴€佽寮瑰洖 Launcher 瑙嗗浘鈥斺€攕essionId 宸插垏鍒版柊浼氳瘽锛屼絾瑙嗗浘銆乤gent 鐩綍銆佹爣棰樻病璺熶笂銆傜幇鍦ㄥ垏鎹㈡祦绋嬫妸杩欏嚑椤瑰師瀛愬啓鍏ャ€?
- **娴佸紡杈撳嚭涓偣 脳 鍙栨秷鎺掗槦娑堟伅鐪熺殑鑳藉彇娑?*锛欰I 杩樺湪杈撳嚭鏃剁敤鎴风敤"娣卞叆璁茶"绛夊揩鎹峰姩浣滄妸娑堟伅濉炶繘闃熷垪锛屽啀鐐?脳 鍙栨秷鈥斺€斾箣鍓嶅唴閮ㄥ凡鍚屾鎶婃秷鎭涪杩?SDK锛屆?鍙垹 UI锛孉I 浠嶇劧浼氬洖銆傜幇鍦ㄦ帓闃熸秷鎭欢鍚庡埌 AI 褰撳墠杞粨鏉熸墠涓嬪彂锛屾湡闂村彇娑堝嵆鐪熷彇娑堬紙IM bot 涓婄殑鍙栨秷璇锋眰鑻ュけ璐ヤ細濡傚疄杩斿洖 409 鑰岄潪鍋囪鎴愬姛锛夈€?
- **璁㈤槄鐗?Sonnet 4.6 涓嶅啀鎾?1M 闄愰**锛歚Anthropic锛堣闃咃級`棰勮閲?sonnet-4-6 涔嬪墠琚爣涓?1M 涓婁笅鏂囷紝浣嗚闃呴粯璁ゅ彧缁?200K锛岀粨鏋滃彂娑堟伅鐩存帴鎶?`Extra usage is required for 1M context`銆傛牎姝ｅ洖 200K锛岃闃呯敤鎴峰紑绠卞嵆鐢紱鎯崇敤 1M 鐨勫彲浠ヨ嚜瀹氫箟 provider 鏄惧紡鍚敤銆?
- **鍒犻櫎浼氳瘽鏃剁‘璁ゆ寜閽棤鍝嶅簲**锛氫細璇濆巻鍙查噷鐐瑰垹闄わ紝纭鎸夐挳涓嶈Е鍙戜换浣曚簨浠垛€斺€旀敼鐢ㄧ粺涓€纭寮圭獥缁勪欢銆?
- **琛屽姩妯″紡涓?AI 璋冪敤 `hamuna thought create` 涓嶅啀寮规潈闄愭**锛欰I 鐢ㄥ崟寮曞彿鍖呰９鍐呭锛堥槻 shell 娉ㄥ叆锛夎皟 thought create锛岃繃鍘讳粛瑕佺敤鎴风偣涓€娆?鍏佽"鎵嶈兘钀藉簱銆傜幇鍦ㄧ鍚?鍗曞紩鍙枫€佹棤灏鹃殢 shell 鍏冨瓧绗?褰㈠紡鐩存帴鏀捐锛涘弻寮曞彿 / 涓嶅甫寮曞彿绛変换浣曚笉瀹夊叏褰㈠紡浠嶄細鎷︽埅銆?
- **Windows CLI 涓€缁勪綋鎰熼棶棰橈紙issue #149锛?*锛?
  - `cron add --dry-run` 涔嬪墠浼氱湡鐨勫啓鍏ヤ换鍔★紙CLI 娌℃妸 flag 浼犵粰 server锛夛紝鐜板湪鎸?`mcp add --dry-run` 鍚屾褰㈡€佽繑鍥?`[DRY RUN] Would apply:` 棰勮銆?
  - `hamuna thought create` 鍦?Windows 涓婂伓灏斾涪鍐呭鎶?422锛屾柊澧?`--content-file <abs-path>` 璺ㄥ钩鍙颁繚搴曢€氶亾锛堝啓鏂囦欢 鈫?浼犺矾寰勶紝涓嶅彈浠讳綍 shell 寮曞彿闂褰卞搷锛夛紝CLI 绔妸绌哄唴瀹规嫤鍦?API round-trip 涔嬪墠缁欏彲鎭㈠閿欒鎻愮ず銆?
  - `hamuna thought readme` 涔嬪墠杩斿洖 `Unknown admin route`锛岀幇鍦ㄨ繑鍥炵畝鐭寚寮曪紙鍚?`--content-file` 鐢ㄦ硶锛夈€?
  - `plugin list` 涔嬪墠姣忚瀛楁閮芥槸 `?`锛圕LI formatter 瀛楁鍚嶈窡 Rust 杩斿洖缁撴瀯瀵逛笉涓婏級锛屼慨姝ｅ瓧娈垫槧灏勩€?
  - `config get / mcp env get / agent channel list` 涔嬪墠鍙樉绀?`鉁?<action>` 娌℃暟鎹紝琛?3 涓?formatter 娓叉煋瀹為檯 key/value / env map / channel 鍒楄〃銆?
  - `mcp show / agent show / runtime describe / task get` 鍦?Windows 鎶?"Missing required argument"锛堟牴鍥犲緟 Windows 绔皟璇曪紝鏃犳硶鍦?macOS 澶嶇幇锛夛細CLI 绔棭鏈熸牎楠屾妸涓嶆竻鏅扮殑 server 422 鏇挎崲涓哄甫 `--<flag>` workaround 鎻愮ず鐨勬竻鏅伴敊璇€?

---

## [0.2.10] - 2026-05-07

> 閲嶇偣淇锛?M 涓婁笅鏂囨ā鍨嬬湡姝ｆ寜 1M 鐢ㄣ€佷笂娓?API 鎶栧姩鏈熼棿鑳芥墜鍔ㄥ仠姝€佸垏妯″瀷 / 鍒囦緵搴斿晢鍚庣珛鍗冲彂娑堟伅涓嶅啀涓㈡垨璺戦敊閰嶇疆锛涘畨鍏ㄤ晶琛ヤ竴涓伐浣滃尯鍐?symlink 閫冮€哥殑鍙ｅ瓙銆?

### Fixed

- **1M 妯″瀷鐪熺殑鎸?1M 涓婁笅鏂囩敤**锛氶€変簡 1M 绐楀彛鐨勬ā鍨嬶紙DeepSeek V4 Pro / Gemini 2.5 / GPT-5.4 / Claude 1M 鈥︹€︼級锛宍/context` 鐜板湪鏄剧ず 1M銆侀暱瀵硅瘽涓嶄細杩囨棭琚嚜鍔ㄥ帇缂┿€侀檮浠朵篃涓嶄細琚彁鍓嶆埅銆備箣鍓嶆墍鏈夐潪 Anthropic 鍗忚鐨?1M 妯″瀷閮借褰?200K 澶勭悊锛岄暱涓婁笅鏂囦紭鍔跨敤涓嶄笂銆?
- **鍒囨ā鍨嬪悗绔嬪嵆鍙戞秷鎭繚璇佺敤鏂版ā鍨?*锛氭ā鍨嬮€夋嫨鍣ㄦ崲妯″瀷鍚庣珛鍒绘寜鍙戦€侊紝棣栨潯娑堟伅鐜板湪淇濊瘉鍦ㄦ柊妯″瀷涓婅窇鈥斺€斾箣鍓嶆湁鍐呴儴寮傛绐楀彛锛岄杞伓灏斾細璺戝湪鏃фā鍨嬩笂銆?
- **API 鎶栧姩鏈熼棿鍋滄鎸夐挳鍙敤**锛氫笂娓?API 涓存椂鏁呴殰鏃跺唴閮ㄤ細鎸囨暟閫€閬块噸璇曪紙鏈€闀?~5 鍒嗛挓锛夛紝杩囧幓鐢ㄦ埛鍙兘骞茬瓑鈥斺€斿仠姝㈡寜閽绂佺敤銆傜幇鍦ㄦ湡闂存樉绀虹孩鑹层€屽仠姝㈤噸璇曘€嶆寜閽紝鍙互闅忔椂閫€鍑恒€?
- **鍒囦緵搴斿晢鍚庣珛鍗冲彂娑堟伅涓嶄細琚潤榛樺悶鎺?*锛氫箣鍓嶅唴閮ㄥ欢杩熼噸鍚殑閫昏緫浼氳鎶婂垰璧峰ソ鐨勫瓙杩涚▼鍏虫帀锛屽墠绔粯榛樺洖鍒扮┖闂层€佺敤鎴锋秷鎭涪澶便€?
- **鑱婂ぉ婊氬姩瀹氫綅**锛氬彂娑堟伅 / Tab 鍒囨崲鍚庤兘姝ｇ‘鍋滃湪鏈€搴曪紝澶?tool 璋冪敤鐨勯暱鍔╂墜娑堟伅涓嶄細鍋滃湪涓锛涘垏璧板啀鍒囧洖鏃朵笉浼氶敊璇€€鍑恒€岃嚜鍔ㄨ窡闅忔渶鏂般€嶆ā寮忋€?
- **Widget 鏍囩鍑虹幇鍦ㄦ秷鎭鏂囦笉鐮村潖娓叉煋**锛氬綋 AI 鍦ㄨВ閲婃垨璁ㄨ `<generative-ui-widget>` 鍗忚鏈韩鏃讹紙inline code銆佹枃瀛椾腑鎻愬強銆佷竴鏉℃秷鎭惈涓や釜 widget锛夛紝娑堟伅鑳藉畬鏁存樉绀猴紝涓嶅啀琚敊褰撴垚銆屾湭闂悎 widget銆嶅悶鎺夊悗缁唴瀹广€?
- **Windows 闈炵郴缁熺洏宸ヤ綔鍖?/ 椤圭洰绾?skill 鐨勩€屾墦寮€銆嶆寜閽?*锛氬伐浣滃尯鍦?`D:\` / 澶栨帴鍗蜂笂銆佹垨椤圭洰閲岀殑 skill / command 璺緞锛屻€屽湪 Finder/璧勬簮绠＄悊鍣ㄤ腑鏄剧ず銆嶅拰銆岀敤榛樿搴旂敤鎵撳紑銆嶇幇鍦ㄨ兘姝ｅ父宸ヤ綔锛堜箣鍓嶄竴寰嬫姤 "Path not allowed"锛夈€?
- **娓犻亾鍒楄〃鏄剧ず鐪熷疄 bot 鍚嶏紝涓嶅啀鏄?npm 鍖呭悕**锛氬悓涓€涓彃浠朵笅鎸傚涓?bot 鏃讹紙姣斿涓や釜椋炰功 bot锛夛紝鍒楄〃閲屼箣鍓嶉兘鏄剧ず鎴?npm 鍖呭悕锛坄larksuite/openclaw-lark` 脳 2锛夌湅涓嶆竻璋佹槸璋併€傜幇鍦ㄧ洿鎺ユ媺椋炰功 / QQ 鍚勮嚜 API 鐨勭湡瀹?bot displayName 鏄剧ず銆?.2.10 涔嬪墠宸茬粡琚啓鍒扮鐩樼殑鏃с€屽寘鍚嶃€嶇姸鎬佷細鍦ㄤ笅娆?channel 鍚姩鏃惰嚜鍔ㄦ竻鎺夈€?

### Improved

- **椋炰功 Channel 閰嶇疆鍚戝鏇撮『**锛氬嚟璇佹楠ゅ垹鎺夊浣欑殑鍑犲紶寮曞鍥俱€佸嚟璇佸～濂藉悗椤堕儴鍑虹幇銆屽嚟璇佸凡楠岃瘉 / 鎺ヤ笅鏉ヨ鍋氱殑 3 姝ャ€嶇殑鐘舵€佹潯锛屾暣涓粦瀹氭祦绋嬩笉鍐嶈浜哄師鍦版嚨銆?

### Security

- **宸ヤ綔鍖洪噷鐨?symlink 涓嶅啀鑳芥寚鍚戝伐浣滃尯澶栬绯荤粺鎵撳紑**锛歳epo 涓瓨鍦?`leak 鈫?~/.ssh/id_rsa` 杩欑被 symlink 鏃讹紙鏃犺鏄鎻愪氦杩樻槸鎭舵剰鏋勯€狅級锛岃繃鍘讳細琚郴缁熺骇銆屾墦寮€銆嶈窡闅忓埌澶栭儴鏁忔劅鏂囦欢銆傜幇鍦?reveal / 榛樿搴旂敤鎵撳紑涓ゆ潯璺緞閮戒細鍋?canonical 鏍￠獙锛岄€冮€?symlink 鐩存帴琚嫆銆?

### Changed

- **AI 鍐冲畾浣曟椂鐢诲浘鏀逛负鍩轰簬鍐呭**锛氫箣鍓嶈鐢ㄦ埛璇淬€屽彲瑙嗗寲 / 鐢讳竴寮犲浘 / 鍋氳〃銆岮I 鎵嶄細鍔ㄧ敤 generative-ui widget锛涚幇鍦?AI 鑷繁鏍规嵁鍐呭鍒ゆ柇鈥斺€旀瘮杈冦€佹祦绋嬨€佺粨鏋勩€佹椂闂磋酱杩欑被鐢ㄥ浘姣旂敤瀛楁洿娓呮鐨勫満鏅€傚涓繍琛屾椂锛坆uiltin SDK / Claude Code / Codex / Gemini CLI锛夎涓虹粺涓€銆?

---

## [0.2.9] - 2026-05-05

### Added

- **浠诲姟缂栬緫鍣細妯″瀷閫夋嫨鍣ㄨ法鍘傚晢**锛氫换鍔＄殑銆岄珮绾ч厤缃?鈫?妯″瀷銆嶇幇鍦ㄦ寜鍘傚晢鍒嗙粍鍒楀嚭鍏ㄩ儴宸查厤缃殑 provider锛屽拰 Chat / Agent 璁剧疆涓€鑷达紱澶栭儴 runtime锛圕odex / Claude Code / Gemini锛変篃甯﹁嚜瀹剁殑 model picker (#130)銆?
- **Markdown 閾炬帴 Cmd/Ctrl+click 鐩存帴璧扮郴缁熸祻瑙堝櫒**锛氱粫寮€鍐呯疆娴忚鍣ㄩ潰鏉?(#126)銆?
- **杈撳叆妗嗚窡闅忓唴瀹硅嚜鍔ㄦ拺楂?*锛氬幓鎺夋墜鍔ㄥ睍寮€鎸夐挳锛屾渶澶?9 琛屽悗鍐呴儴婊氬姩 (#129)銆?

### Changed

- **API Key 杞崲绔嬪嵆瀵瑰湪璺戠殑浠诲姟/瀹氭椂浠诲姟鐢熸晥**锛氫箣鍓嶄换鍔￠噷"鐢ㄥ摢涓?provider"鏄垱寤烘椂鐨勫揩鐓р€斺€斾綘鎹?Key 鍚庤繕寰楅噸瀛樹竴閬嶆瘡涓换鍔℃墠鐢熸晥銆傜幇鍦ㄤ换鍔″彧璁颁綇 provider 鐨勯€夋嫨锛屾瘡娆℃墽琛岄兘浠庤缃噷瀹炴椂璇?Key / baseUrl銆?
- **浠诲姟缂栬緫鏍￠獙**锛氫繚瀛樹换鍔℃椂妫€鏌?provider + model 閰嶅"鍜?澶栭儴 runtime 鈫?provider 浜掓枼"锛岄伩鍏嶅嚭鐜版墽琛屾椂闈欓粯璧伴敊閰嶇疆鐨勬儏鍐点€?

### Fixed

- **鍒囧洖璁㈤槄鍚庡畾鏃朵换鍔′粛璺戝湪绗笁鏂逛緵搴斿晢**锛歅RD #119 鐣欎笅鐨勬綔鍦?bug锛岃闃呭垏鎹㈣涔夌幇鍦ㄦ纭€?
- **绗笁鏂逛緵搴斿晢琚垹闄ゅ悗鑰佸畾鏃朵换鍔¤繕鍦ㄧ敤鏃?Key**锛氬垹闄ゅ悗鐨勪笅涓€娆?tick 涓嶅啀鍋疯窇锛屼細鎶婁换鍔℃爣 Blocked銆?
- **绌虹櫧 API Key 琚綋鍚堟硶鍊煎彂鍒颁笂娓镐骇鐢?401**锛氱幇鍦ㄧ洿鎺ユ嫆缁濆苟鎻愮ず"鏈厤缃?Key"銆?
- **闃块噷鐧剧偧 Coding Plan 娣诲姞鍚庢ā鍨嬬鐞嗘姤閿?* (#127)锛氳烦杩囪 provider 鐨勬ā鍨嬫帰娲汇€?
- **Windows 涓婄偣澶栭摼姣忔闂竴涓?CMD 榛戠獥**銆?
- **椋炰功鎱㈠搷搴旀椂 IM Bot 娑堟伅鎸傛鐩村埌鍒嗛挓绾?OS 瓒呮椂**锛氫笂娓?fetch 鐜板湪甯?30s 瓒呮椂 + 鐖剁骇鍙栨秷浼犻€掋€?
- **Plan Mode 涓嬬敤鎴锋嫆缁濇柟妗堝悗 AI 浠嶇户缁墽琛屽叾浠栧伐鍏?* (#131)锛氱幇鍦ㄦ嫆缁濆嵆缁堟鏁磋疆鍥炵瓟锛孶I 寮圭獥鍦ㄥ悗绔秴鏃?/ 涓柇鍚庝篃浼氳嚜鍔ㄦ秷澶憋紝涓嶅啀鍑虹幇"鍓嶇宸插彇娑堜絾鍚庣涓嶈璇?鐨勯敊浣嶇姸鎬併€?
- **鏋佺鎯呭喌涓嬪穿婧冩棩蹇楁毚娑ㄥ埌鍑犵櫨 GB 鎾戠垎纾佺洏** (#132, #133)锛歴idecar 鍦ㄧ埗杩涚▼鍏抽棴鍏?stdout / stderr 绠￠亾鍚庯紝鍘熸湰浼氶櫡鍏?EPIPE 鈫?uncaughtException 鈫?鍐欐棩蹇?鈫?鍐?EPIPE 鐨勯€掑綊寰幆锛屽崟鏂囦欢鍙湪鍑犲垎閽熷唴鍐欏埌 100 GB銆備慨澶嶏細鎹曡幏骞堕潤榛?stdio 鍏抽棴銆侀伩鍏嶅穿婧冨鐞嗗櫒閫掑綊瑙﹀彂锛涘崟鏂囦欢 50MB 涓婇檺 + 鐩綍 200MB 涓婇檺 + 鍚?fingerprint 寮傚父鍘婚噸锛屽閲嶉槻绾块伩鍏嶉噸澶嶅紓甯哥儳鍏夐绠椼€?
- **Fork 鍒嗘敮鍚庡垏鎹㈡ā鍨嬶紝棣栨潯娑堟伅涓笂涓嬫枃 / 闈欓粯澶辫触** (#134, #135)锛氬師鏉?fork 鍏崇郴鍦ㄧ涓€娆?SDK 鍚姩鍚庣珛鍗充涪寮冿紝妯″瀷鍒囨崲瑙﹀彂 SDK 閲嶅惎鏃舵壘涓嶅埌 session锛孉I 澶卞繂銆傜幇鍦?fork 鍏冩暟鎹繚鐣欏埌 SDK 鐪熸鎸佷箙鍖栧悗鎵嶆竻闄わ紝鏈熼棿浠讳綍閲嶅惎浼氳嚜鍔ㄩ噸璧?fork銆?

### Migration

- 0.2.8 鍙婃洿鏃╁垱寤恒€佸甫鍑嵁蹇収鐨勫畾鏃朵换鍔′粛鍙姞杞芥墽琛岋紙鍏煎璺緞锛夛紝鐢ㄦ埛鍦ㄣ€屼换鍔＄紪杈戙€嶉噷淇濆瓨浠绘剰涓€娆″嵆杩佸埌鏂扮殑瀹炴椂瑙ｆ瀽璺緞銆?

---

## [0.2.8] - 2026-05-03

### Added

- **AI 灏忓姪鐞?inbox 鍔犮€屽巻鍙层€嶅叆鍙?*锛氳缃〉鍙充笂瑙掓柊澧炪€屽巻鍙层€嶆寜閽紝鐐归€夌洿鎺ユ柊寮€ Tab 杩涗細璇?(#120)銆?
- **浠绘剰浼氳瘽閮借兘椹卞姩 HamunaAgent 鑷韩**锛歚/self-config` 鍗囩骇涓哄叏灞€ `/hamuna-cli`锛孋hat / IM Bot / Cron 閮借兘鐢ㄣ€?

### Fixed

- **绗笁鏂逛緵搴斿晢瀹氭椂浠诲姟璺戦敊妯″瀷**锛歛gent 鍒囦緵搴斿晢鍚庤€?cron 浼氭嬁閿欓厤鐨?model + endpoint 闈欓粯澶辫触锛岀幇鍦ㄦ瘡鏉?cron 閿佸畾鑷繁鐨勪緵搴斿晢鎰忓浘锛屼笉鍐嶈 agent 鍒囨崲鎼炰贡 (#119)銆?
- **楠岃瘉渚涘簲鍟嗘椂鎶婂綋鍓嶅璇濇悶鎸?*锛歄penAI 鍗忚浼氳瘽杩涜涓偣鍒殑渚涘簲鍟?verify銆佹垨鍚庡彴鐢熸垚鏍囬锛屽師浼氭薄鏌撳綋鍓嶄細璇濊矾鐢辫 Chat 鎶?`<synthetic>` 閿欍€傚涓獙璇佺幇鍦ㄥ彲浠ュ苟鍙戜笉鐩镐簰韪?(#124)銆?
- **娴忚鍣ㄩ潰鏉?file:// 閾炬帴 / 鏈湴缁濆璺緞鎵撲笉寮€**锛氱幇鍦ㄧ敤 OS 榛樿搴旂敤鎵撳紑锛堜粛璧板畨鍏ㄦ牎楠岋級锛學indows 闀胯矾寰勫吋瀹?(#125)銆?
- **绗笁鏂硅緭鍏ユ硶璇煶璇嗗埆鍒烽噸澶嶅唴瀹瑰彂鍑哄幓**锛歮acOS 涓婂井淇¤緭鍏ユ硶鍋跺彂鎶婅瘑鍒枃鏈埛鍑犲崄娆¤繘杈撳叆妗嗭紝鍙戦€佸墠鐜板湪浼氬脊纭锛屼笖蹇呴』鏄惧紡鐐规寜閽?(#123)銆?
- **鏈€杩戝嚑澶╂棩蹇楄瀛楄妭閰嶉璇竻**锛氭€婚噺涓婇檺鎻愬埌 5GB + 鏈€杩?7 澶╃‖淇濇姢锛屾帓鏌ラ棶棰樼敤鐨勬棩蹇椾笉浼氬洜閰嶉婧㈠嚭琚竻 (#121)銆?
- **浠诲姟缂栬緫鍣ㄨ鏄剧ず鐢ㄤ笉浜嗙殑 runtime 閫夐」**锛氭湭寮€鍚?multi-agent runtime 鏃朵笉鍐嶅垪鍑?Claude Code / Codex / Gemini CLI 閫夐」锛屼笌 Chat / Launcher 涓€鑷淬€?

---

## [0.2.7] - 2026-05-03

### Added

- **鍚姩椤靛崌绾т负銆岄」鐩富椤点€?*锛氬惎鍔ㄩ〉杈撳叆妗嗙幇鍦ㄥ彲浠ョ洿鎺?`@` 寮曠敤鏂囦欢銆佽创鍥俱€佹嫋鏀句笂浼狅紝涓嶅啀闇€瑕佸厛寮€鑱婂ぉ锛涗晶鏍忕洰褰曘€佹枃浠堕瑙堛€佸紩鐢ㄣ€佸鍒惰矾寰勩€佸湪 Finder 涓樉绀哄湪娌℃湁鎵撳紑浼氳瘽鏃朵篃鑳界敤銆?
- **WorkspaceSelector 閲嶅仛**锛氬伐浣滃尯涓嬫媺鏀逛负甯︽爣棰樼殑鎵佸钩鍒楄〃锛沨over 鍑虹幇銆岃涓洪粯璁ゃ€嶏紱瑙︽懜鏉挎粴鍔ㄩ『婊戯紱鏁翠綋瑙嗚涓庡惎鍔ㄩ〉杈撳叆鍖哄榻愩€?
- **浼氳瘽鏀惰棌**锛氫换鍔′腑蹇冨垪琛ㄨ hover 鍑虹幇 鈽?鏀惰棌鎸夐挳锛岄《閮ㄥ浜嗐€屾敹钘忋€嶇瓫閫?chip锛屾柟渚挎矇娣€闀挎湡鍏虫敞鐨勪細璇濄€?
- **MA 灏忓姪鐞?inbox 鐩存帴鎸傚湪銆岃缃?鈫?AI 渚涘簲鍟嗐€嶉〉椤堕儴**锛氫笉鐢ㄥ啀缈昏彍鍗曟壘鍏ュ彛銆?
- **鐩綍灏卞湴閲嶅懡鍚?+ 鏂板缓绗旇**锛氬彸閿洰褰曢噷鐨勬枃浠跺彲鐩存帴鏀瑰悕锛涘彸閿┖鐧藉銆屾柊寤虹瑪璁般€嶈嚜鍔ㄥ缓涓€涓?`note-鈥d` 骞惰烦杩涚紪杈戞ā寮忋€?
- **鏂囦欢棰勮搴曢儴淇℃伅鏍忔樉绀虹粷瀵硅矾寰?+ 鍦?Finder 涓樉绀?*锛氱偣鍥炬爣鐩存帴鎻ず鏂囦欢浣嶇疆銆?

### Fixed

- **OpenAI 鍗忚渚涘簲鍟嗗湪涓浗澶ч檰 + Clash 绛夌郴缁熶唬鐞嗕笅 `fetch failed`**锛氱涓夋柟 OpenAI 鍏煎鍗忚锛圙emini銆丏eepSeek銆並imi 绛夐€氳繃 OpenAI 鍗忚鎺ュ叆鐨勪緵搴斿晢锛夎蛋绯荤粺浠ｇ悊鏃朵笉鍐嶅洜 undici 璺ㄧ増鏈崗璁紓绉绘姤閿欍€?
- **浠诲姟涓績鎵撳紑闈?cron 淇濇椿鐨勫巻鍙蹭細璇濊繘鍏ョ┖ UI**锛氫箣鍓嶆墦寮€鏌愪簺琚噴鏀剧殑鍘嗗彶浼氳瘽浼氱湅鍒扮┖鐧借亰澶?+ 鏃ュ織鐖?"No running sidecar"锛岄渶瑕佸垏 Tab 鎵嶈兘鎭㈠銆傜幇鍦?sidecar 缁堢粨鏃?Tab 浼氳嚜鍔ㄥ洖鍒板惎鍔ㄩ〉鐘舵€侊紝鍒锋柊涓€鑷淬€?
- **macOS 闀挎椂闂翠娇鐢ㄥ悗 Cmd+W / 鍏抽棴闈㈡澘鍋跺彂涓嶅搷搴?*锛?7 澶勪簨浠剁洃鍚偣缁熶竴鏀跺彛涓洪槻 race 鐨勬敞鍐屽櫒锛岄暱浼氳瘽鏈熼棿涓嶅啀绉疮 Tauri listener 娉勬紡銆?

### Improved

- **Tool 杈撳嚭娓叉煋绠€鍖?*锛氬伐鍏风粨鏋滀笉鍐嶆湁銆岀偣寮€鍚庡張鍑虹幇涓€灞傚甫鏂囦欢璁℃暟鐨勬姌鍙犮€嶈繖绉嶄簩闃跺祵濂椼€傚灞傜敤 chip 鐩存帴姒傝锛堝灏戜釜鏂囦欢銆佸灏戣锛夈€?
- **鍚姩椤佃緭鍏ュ尯瑙嗚**锛氬姩鐢讳互涓績涓鸿酱瀵圭О灞曞紑锛涘簳鏍?chip 鍔犻槾褰卞苟涓庤緭鍏ユ鍚岄珮搴︽劅锛涖€屾兂娉曘€峱icker 涓?`@` 寮瑰嚭鑿滃崟琛屼负涓€鑷淬€?
- **浠诲姟涓績 hover 鎸夐挳鎻愮ず**锛氳 hover 鎸夐挳鎻愮ず浠庡師鐢?title 鏀逛负缁熶竴 Tip 缁勪欢锛堟殫鑹层€佸榻愬厜鏍囥€佷笉鍐嶈婊氬姩鏉￠伄鎸★級銆?
- **璁剧疆椤?helper inbox 宸ュ叿鏍忓榻?Chat 杈撳叆妗?*锛氭寜閽眳涓€佷笉鍐嶆樉绀哄揩鎹烽敭 hint锛屽瑙備笌鍙戞秷鎭偅鏉″伐鍏锋爮缁熶竴銆?

---

## [0.2.6] - 2026-05-02

### Fixed

- **鍚?Tab 鍐呭垏鍒板彟涓€娈靛巻鍙蹭細璇濆悗锛屾柊娑堟伅鑳芥甯稿彂閫佸苟鏀跺埌娴佸紡鍥炲**锛?.2.5 鍦ㄥ悓涓€涓?Tab 閲岃烦鍒板彟涓€娈靛巻鍙蹭細璇濆悗鍙戞秷鎭病鏈夌粨鏋滐紝瑕侀噸鏂板姞杞藉巻鍙叉墠鑳界湅鍒般€?
- **浠?Chat 椤堕儴 banner / MCP 瀵硅瘽妗嗗敜璧?MA 灏忓姪鐞嗘椂锛屾纭姞杞?helper 鑷繁鐨勫伐浣滃尯璁剧疆**锛氫箣鍓嶅彲鑳借鐢ㄥ綋鍓?Tab 鐨勫伐浣滃尯锛屽鑷?helper 鐪嬩笉鍒拌嚜宸辩殑 skills / agents銆?
- **鍒犻櫎涓€涓唴缃?helper agent 鏃?picker 閫夐」鍋跺彂閿欎綅**锛氬垹闄ら」鏃朵笉鍐嶈甯﹁蛋鐩搁偦椤广€?
- **`~/.hamuna/skills/` 閲屾湁鏂摼 symlink 鏃跺叏灞€ sidecar 鍚姩宕╂簝**锛氬崌绾у埌 Node v24 鍚庯紝浠讳綍娈嬬暀鐨勬寚鍚戝凡鍒犵洰褰曠殑 symlink 閮戒細璁?sidecar 鍙嶅 abort銆乀auri 鍋ュ悍妫€鏌ュ弽澶嶉噸鍚紝闄峰叆姝诲惊鐜€傜幇鍦ㄥ惎鍔ㄦ椂浼氬畨鍏ㄦ竻鐞嗚繖绫绘柇閾俱€?
- **闈欓粯鏇存柊鍋跺彂鍗℃鎴栧け璐?*锛氶潤榛樹笅杞藉拰鐐瑰嚮涓嬭浇鍏辩敤鍚屼竴浠界紦瀛橈紱鏇存柊娴佺▼鐨?UI 閿佸畾璺緞淇暣锛孴auri updater 鍦ㄥ急缃戜笅涓嶅啀闈欓粯澶辫触銆?

---

## [0.2.5] - 2026-05-01

### Fixed

- **姣忔棩瀹氭椂浠诲姟鍗″湪宸ュ叿鏉冮檺涓婏紙0.2.4 寮曞叆鐨勫洖褰掞級**锛氬崌绾у埌 0.2.4 涔嬪悗锛屽師鏈ǔ璺戠殑 cron 鏃ユ姤浼氳榛樿鏉冮檺鎷︿笅 WebSearch / Bash / MCP 宸ュ叿锛孉I 鍐?宸ュ叿琚嫆"杩樿閿欒鏍囨垚鎴愬姛銆備慨澶嶅悗鏈富鍔ㄩ€夋潈闄愮殑 cron 涓€寰嬬粰鏈€澶ф潈闄愩€傛闈㈠璇濅笉鍙楀奖鍝嶃€傝€侀厤缃娆″惎鍔ㄤ細鑷姩杩佺Щ涓€娆°€?
- **鍒犻櫎瀹氭椂浠诲姟鍚庢墽琛屽巻鍙叉枃浠舵畫鐣?*锛氬垹闄ゆ椂浼氭妸 `cron_runs/` 閲屽搴旂殑 jsonl 涓€骞舵竻鎺夈€?
- **`cron update` 鏀规椂鍖鸿瑕嗙洊鍥?UTC**锛氱敤绾〃杈惧紡锛堝 `"30 * * * *"`锛夋敼 schedule 鏃朵笉鍐嶄涪澶卞師鏈鐨?`Asia/Shanghai`銆?
- **`hamuna task run` 鎶ラ敊鎸囧悜 HTTP 璺緞**锛氶敊璇彁绀烘敼涓哄彲鐩存帴澶嶅埗鐨?`hamuna task rerun <id>`銆?
- **`hamuna cron start` 鏂囨。璇**锛氫互鍓嶆枃妗堝啓"绔嬪嵆鎵ц"瀹為檯鍙槸鎭㈠璋冨害銆傞噸鍐欒鏄庯紝骞舵柊澧?`run-now` 鎵嶆槸鐪熺殑绔嬪嵆瑙﹀彂銆?
- **CLI 鍋跺彂 `Unexpected token...` 閿欒淇℃伅**锛氬綋鍚庣杩斿洖闈?JSON 鍝嶅簲锛堝弬鏁版牸寮忛敊銆佸悗绔紓甯哥瓑锛夋椂锛孋LI 浼氭妸鐪熷疄鐨勬湇鍔＄閿欒鏂囨湰閫忓嚭鏉ワ紝涓嶅啀鍙樻垚鏃犳剰涔夌殑 JSON 瑙ｆ瀽閿欍€?
- **macOS 杈撳叆妗嗘柟鍚戦敭 / Cmd+V 浠嶅伓鍙戞硠闇?tofu 瀛楃锛?.2.3 娌′慨骞插噣锛?*锛氫笂鐗堟湰鍙繃婊や簡 NSFunctionKey 涓€娈佃寖鍥达紝婕忔帀 ANSI C0 鎺у埗瀛楃杩欐潯闅愯棌璺緞銆傝繖娆¤繛 Cmd+V 绌哄壀璐存澘瑙﹀彂鐨勫悓娆鹃棶棰樹篃涓€骞朵慨浜嗐€?

### Added

- **`hamuna cron run-now <id>`**锛氱珛鍗宠窇涓€娆¤€屼笉鍔ㄨ皟搴?/ 鐘舵€併€侰LI 绔嬪嵆杩斿洖锛屼細璇?ID 涓€骞舵墦鍑烘潵濂芥煡銆備换鍔℃鍦ㄦ墽琛屾椂鎷掔粷閲嶅彔銆?
- **`cron list` 澶氫簡鍑犲垪瀹炵敤淇℃伅**锛氫笅娆¤Е鍙戞椂闂淬€佷笂娆℃垚璐?鉁撯湕銆佷笂娆¤€楁椂銆佹€绘墽琛屾鏁般€備换鍔℃鍒诲湪璺戞椂 ID 鍚庝細鍑虹幇 `*` 鏍囪銆?
- **`cron runs` 榛樿鎶樿鎴柇 + `--full` 鏃楁爣**锛氶暱杈撳嚭涓嶅啀鎾戜贡琛ㄦ牸锛涜鐪嬪叏鏂囧姞 `--full`銆?
- **`cron update` 绔嬪嵆鏄剧ず涓嬫瑙﹀彂鏃堕棿**锛氭敼瀹?schedule 鍚?CLI 鐩存帴鎵?`next fire: 2026-05-01 20:33 Asia/Shanghai (in 1m 33s)`锛屼笉鐢ㄥ啀 list 鑷繁鏍搞€?

---

## [0.2.4] - 2026-04-30

### Added

- **浠诲姟楂樼骇閰嶇疆**锛氭淳鍙戝拰缂栬緫闈㈡澘鏂板銆岄珮绾ч厤缃€嶆姌鍙犲尯锛屽崟涓换鍔″彲鍗曠嫭瑕嗙洊 runtime锛坆uiltin / Claude Code / Codex / Gemini锛夈€佹ā鍨嬨€佹潈闄愭ā寮忋€丮CP 鏈嶅姟鍣紝涓嶅奖鍝嶅伐浣滃尯榛樿銆?
- **鎯虫硶澶氶€夊悎骞?/ 鍒犻櫎**锛氭閫夊鏉℃兂娉曟壒閲忓悎骞舵垨鍒犻櫎銆?
- **鎯虫硶鎼滅储鍏抽敭璇嶉珮浜?*銆?
- **AI 杈撳叆妗?`@` 寮曠敤鏀寔銆屾兂娉曘€?*锛歚@` picker 澧炲姞鎯虫硶 tab锛屸寴/Ctrl+鈫?鈫?鍒?tab锛屽洖杞︽彃鍏ュ叏鏂囥€?
- **浠诲姟鍗?hover銆屾煡鐪嬩换鍔′細璇濄€嶆寜閽?*锛氬崟鍑荤洿杈捐浠诲姟鏈€杩戜竴娆′細璇?Tab銆?
- **娲惧彂浠诲姟鏃朵竴骞跺啓 verify.md**锛氬缓浠诲姟鏃跺悓姝ヨ惤鐩橀獙鏀舵竻鍗曘€?
- **浠诲姟缂栬緫妯″紡寮€鏀句笁浠芥枃妗?*锛歵ask.md / verify.md 鍙紪杈戯紝progress.md 鍙棰勮銆?
- **鍐呭祵娴忚鍣ㄩ潰鏉?*锛氬伐浣滃尯宸ュ叿鏍忔柊澧炲湴鐞冨浘鏍囷紝鍒嗗睆闈㈡澘閲屾墦寮€娴忚鍣紱鍦板潃鏍忋€佸墠杩涘悗閫€銆佸埛鏂般€佸湪绯荤粺娴忚鍣ㄦ墦寮€銆佸叧闂勘鍏ㄣ€侰md / Ctrl / 涓敭鐐归摼鎺ヨ烦绯荤粺榛樿娴忚鍣ㄣ€?

### Fixed

- **Cron 鏃ユ姤鍋跺彂涓嶉€佽揪 IM Bot锛堣嚜 0.2.2 璧风殑鍥炲綊锛?*锛氬畾鏃朵换鍔＄粨鏋滀笉鍐嶄涪锛屾渶杩?30 鍒嗛挓鍐呬竴瀹氶€佽揪銆?
- **浠诲姟绾?MCP override 閰嶄簡涓嶇敓鏁?*锛氶珮绾ч厤缃嬀鐨?MCP 鍦?cron 瑙﹀彂鏃剁珛鍗冲簲鐢ㄣ€?
- **澶氫釜 Cron tick 骞跺彂浜掔浉鎵撴柇**锛氶珮棰戜换鍔′笉鍐嶄覆鎵帮紱璺熼殢 Agent 妯″紡涓嶄細琚墠涓€浠诲姟鐨勮鐩栭厤缃薄鏌撱€?
- **鑱婂ぉ娴佸紡杈撳嚭鏃跺垏 Tab 鍥炴潵涓嶅啀涓㈠簳閮ㄩ敋瀹?/ 涓嶅啀璺冲埌瀵硅瘽椤堕儴**銆?

### Improved

- **浠诲姟娲惧彂 / 璇︽儏 / 缂栬緫涓夐潰鏉胯瑙夋墦閫?*锛氬搴︺€侀棿璺濄€佹爣棰樺眰绾с€乀oggle銆佸揩鎹烽敭鍏ㄩ儴瀵归綈銆?
- **浠诲姟鍗?progress.md 闀垮唴瀹硅嚜鍔ㄦ敹绾?*锛氶粯璁?~280px 楂樺姞娓愰殣 +銆屽睍寮€鍏ㄩ儴 / 鏀惰捣銆嶃€?
- **浠诲姟鍗℃椿鍔ㄦ爮鏀瑰崟琛?*锛氶暱鍐呭鎴柇涓嶅啀鎾戠垎鍗＄墖銆?
- **浠诲姟澶氶€変氦浜掔簿绠€**锛氬幓鎺夈€屽閫夋ā寮忋€嶆í鏉★紝娴姩鑿滃崟璐村乏銆?
- **銆屼細璇濊鎯呫€嶆寜閽崲 icon + 鏂囨 + 榛戣壊 tooltip**锛氭洿鏄剧溂銆?

---

## [0.2.3] - 2026-04-29

### Added

- **浠诲姟涓績銆屾兂娉?鈫?AI 璁ㄨ銆嶄綋楠屾敼杩?*锛氫粠鎯虫硶鍗＄墖鐩存帴鍙戣捣璁ㄨ鏃讹紝鍘熸湰浼氬嚭鐜般€宷uery 鍦ㄥ睆骞曚笂浣嗘病鏈?loading 鎻愮ず锛寏10 绉掑悗鎵嶈繘鍏ュ搷搴斾腑銆嶇殑鎬紓涓棿鎬併€傜幇鍦ㄦ柊 Tab 涓€鎵撳紑灏辨樉绀恒€孉I 鍚姩涓€嶇洿鍒?AI 鐪熸寮€濮嬫祦寮忚緭鍑猴紝鐘舵€佸叏绋嬩竴鑷淬€傞厤濂椾紭鍖栵細澶栭儴 runtime锛圙emini CLI / Codex CLI锛夌殑 Tab 鍚姩浠?~17s 缂╃煭鍒?~10s锛堟秷闄や簡閲嶅鐨?CLI 杩涚▼鍐峰惎鍔級銆?
- **鏂囦欢棰勮鏀寔寮曠敤鍒拌亰澶?*锛氬湪鏂囦欢棰勮闈㈡澘閲岋紝鍙互閫夋嫨鏁存枃浠舵垨鏌愬嚑琛岀洿鎺ュ紩鐢ㄥ埌褰撳墠鑱婂ぉ杈撳叆妗嗐€?
- **鍥剧墖绮樿创鍦ㄤ笉鏀寔鍥惧儚鐨勬ā鍨嬩笅涔熶笉涓㈠け**锛氫互鍓嶅湪 DeepSeek銆並imi 鏂囨湰妯″瀷绛変笉鏀寔鍥剧墖杈撳叆鐨勬ā鍨嬩笅绮樺浘锛宻idecar 浼氬伔鍋锋妸鍥剧墖涓㈡帀銆佸彧鎶婃枃鏈€佺粰 AI銆傜幇鍦ㄦ敼鎴愯嚜鍔ㄦ妸鍥剧墖瀛樺埌宸ヤ綔鍖?`hamuna_files/`锛岃緭鍏ユ閲屽嚭鐜?`@鍥剧墖璺緞` 寮曠敤锛孉I 鑷冲皯鐭ラ亾浣犵粰浜嗗畠浠€涔堟枃浠讹紝鍙互鐢?Read / OCR 绛夊伐鍏疯嚜宸辨兂鍔炴硶澶勭悊銆俆ab UI锛堢矘璐?+ 鎷栨嫿锛夊拰 IM Bot锛堥涔?/ Telegram / 閽夐拤 / 寰俊鏀跺浘锛夐兘瑕嗙洊銆俆oast 鏂囨涔熶粠銆屼細鑷姩杩囨护锛屼粎鏂囨湰閫佽揪銆嶆敼鎴愩€屽凡杞负鏂囦欢瀛樺叆宸ヤ綔鍖轰緵妯″瀷璇诲彇銆嶃€?
- **鍙抽敭 Skill / Agent 鍒楄〃鐨勩€岃缃€嶇洿杈捐鎯?*锛氫互鍓嶈鍏堢偣寮€ Skill / Agent 鍐嶅垏鍒拌缃紝鐜板湪鍙抽敭鐩存帴杩涘叆璇︽儏闈㈡澘銆?

### Fixed

- **浠庛€屾兂娉?鈫?AI 璁ㄨ銆嶅惎鍔ㄤ細璇濇椂 API key 楠岃瘉澶辫触锛圥1锛?*锛氬綋宸ヤ綔鍖洪厤缃殑 AI 渚涘簲鍟嗗拰鍏ㄥ眬榛樿渚涘簲鍟嗕笉涓€鑷存椂锛堜緥濡傚伐浣滃尯鐢?Anthropic銆佸叏灞€榛樿鏄?OpenRouter锛夛紝璁ㄨ Tab 鍚姩鏃朵細鐢ㄩ敊浣嶇殑渚涘簲鍟?+ 宸ヤ綔鍖虹殑 model 鍚嶅彂璇锋眰锛岀珛鍒绘挒 API key 楠岃瘉澶辫触銆備慨澶嶅悗鎵€鏈変粠宸ヤ綔鍖哄彂璧风殑浼氳瘽涓ユ牸閬靛畧 `Agent 鈫?宸ヤ綔鍖?鈫?鍏ㄥ眬榛樿` 鐨勪紭鍏堢骇閾俱€?
- **macOS 杈撳叆鏍忓伓灏斿嚭鐜?tofu / 涔辩爜瀛楃**锛氬湪 macOS 涓婂綋杈撳叆鍏夋爣澶勪簬鏂囨湰杈圭晫鏃舵寜鏂瑰悜閿?/ Page-Up / Page-Down / Home / End 绛夊姛鑳介敭锛屼細鎶?WebKit 鍐呴儴绉佹湁鐮佺偣娉勬紡鍒拌緭鍏ユ鍊奸噷鏄剧ず鎴?tofu銆傚凡褰诲簳鎷︽帀銆?
- **IM Bot 闂茬疆鍚庢棩蹇楀弽澶嶅埛閲嶈瘯杩炴帴**锛欼M Bot 杩涘叆绌洪棽鍚?sidecar 姝ｅ父鍏抽棴锛屼絾浜嬩欢璁㈤槄鍣ㄨ繕鍦ㄦ瘡 5 绉掑皾璇曡繛涓€娆″凡缁忛€€鍑虹殑绔彛锛岀粺涓€鏃ュ織浼氳鍙嶅鍒峰睆銆備慨澶嶅悗 sidecar 鐢熷懡鍛ㄦ湡涓庝簨浠惰闃呬弗鏍煎榻愩€?
- **IM Bot 棣栨潯娑堟伅鍙兘娌＄敤涓婂伐浣滃尯 MCP**锛氶鐑?SDK 鏃惰繕娌℃敞鍏?context MCP锛岄鏉℃秷鎭繘鏉?AI 鐨勫伐鍏峰垪琛ㄤ笉瀹屾暣銆傜幇鍦ㄩ鐑畬鎴愬悗绔嬪嵆娉ㄥ叆銆?
- **`/new` 閲嶇疆浼氳瘽鍚庣涓€杞洖澶嶅伓灏斾笉鎶佃揪 IM Bot**锛氬湪澶栭儴 runtime锛圙emini / Codex CLI锛変笅锛宍/new` 涔嬪悗绗竴鏉?AI 鍥炲鏈夋椂娌℃姇閫掑埌 bot 绔紝宸蹭慨澶嶃€?
- **OpenClaw 鎻掍欢鍏煎鎬ф彁鍗囷紙椋炰功 / 寰俊 / 浼佷笟寰俊 / QQ锛?*锛氫竴杩炰覆搴曞眰鍏煎淇紙fetch 閫傞厤銆丠TTP 瀹㈡埛绔?patch銆佸獟浣撲笂浼犲弬鏁扮炕璇戙€佸嚭绔欏獟浣撴帴鍙ｅ疄鐜帮級锛孫penClaw 鎻掍欢閾捐矾鏇寸ǔ锛岀ぞ鍖烘彃浠舵帴鍏ヤ笉鍐嶉渶瑕侀€愪竴楠岃瘉 HTTP 琛屼负銆?
- **鑱婂ぉ婊氬姩鏃剁敤鎴锋皵娉″伓灏旀秷澶?*锛氭粴鍔ㄥ鍣ㄧ殑鏍峰紡璋冩暣鍚庢皵娉′笉鍐嶈瑁佸垏銆?
- **Gemini CLI 鍋跺彂浼氳瘽澶辨晥鑳借嚜鍔ㄦ仮澶?*锛欳LI 鎶ュ憡浼氳瘽杩囨湡鏃朵笉鍐嶉渶瑕佹墜鍔ㄩ噸鍚?Tab锛岃嚜鍔ㄩ噸寤轰細璇濈户缁€?

### Improved

- **鍥惧儚 fallback 鏃?toast 鏂囨鏇村噯纭?*锛氫互鍓嶆壒閲忎笂浼犻噷鍙湁閮ㄥ垎鍥剧墖 fallback 鍒板伐浣滃尯鏂囦欢銆佸叾浣欏疄闄呮垚鍔燂紝浠嶄細寮圭豢鑹层€屽叏閮ㄦ垚鍔熴€峵oast銆傜幇鍦?fallback-only 鎵规鎶戝埗璇?toast銆?

---

## [0.2.2] - 2026-04-28

### Added

- **CLAUDE.md / 浣跨敤鎸囧崡 绌虹姸鎬佸崌绾т负寮曞鍗＄墖**锛氫互鍓嶅彧鏈変竴涓闆堕浂鐨勩€屽垱寤恒€嶆寜閽紝鐜板湪 CLAUDE.md 绌虹姸鎬佸彉鎴愪笁寮犲崱鐗団€斺€斻€屾櫤鑳界敓鎴愩€嶄竴閿 AI 鍒嗘瀽椤圭洰缁撴瀯鑷姩鍐欏嚭 CLAUDE.md锛堣繍琛?`/init`锛夛紝銆屼粠妯℃澘搴撴坊鍔犮€嶅彲浠ユ寫涓€涓唴缃垨鑷繁淇濆瓨鐨?Agent 妯℃澘鍚堝苟鍒板綋鍓嶅伐浣滃尯锛堣鐩栧墠浼氬垪鍑烘墍鏈夊彈褰卞搷鏂囦欢璁╀綘纭锛夛紝銆屾墜鍔ㄥ垱寤恒€嶄粠绌虹櫧杩涘叆缂栬緫鍣ㄣ€備娇鐢ㄦ寚鍗楅〉闈㈠榻愪簡鍚屾甯冨眬銆?
- **Markdown 缂栬緫鍣ㄦ崲鎴愬疄鏃朵繚瀛?+ 棰勮/缂栬緫鍒囨崲**锛氫互鍓嶈鐐广€岀紪杈戙€嶃€屼繚瀛樸€嶃€屽彇娑堛€嶄笁娈靛紡锛岄噸鑰岀箒鐞愩€傜幇鍦ㄥ儚 Typora / Obsidian 涓€鏍烽粯榛樿惤鐩橈紝鏍囬鏍忓彸渚х敤涓€涓?`棰勮 | 缂栬緫` 鍒囨崲鎸夐挳鍦ㄤ袱绉嶈鍥鹃棿鍒囨崲銆?

### Improved

- **Markdown 缂栬緫鍣ㄦ洿閫傚悎涓枃鍐欎綔**锛氬崟鎹㈣涔熶細娓叉煋鎹㈣锛堜箣鍓嶈鎵撲袱涓┖鏍兼墠璁わ級锛涚紪杈戝櫒瀛楀彿浠?13 鍔犲ぇ鍒?14锛涘彸渚у姞浜嗚瑙夎竟璺濓紝鏂囧瓧涓嶅啀璐磋竟鎴栬婊氬姩鏉℃尅浣忋€?
- **浠ｇ爜 / Markdown 缂栬緫鍣ㄥ湪涓枃鍦烘櫙涓嬩笉鍐?鍢堟潅"**锛氬叏瑙掓爣鐐?`锛宍 `銆俙 `锛沗 涓嶅啀琚鑹叉柟妗嗗湀璧锋潵锛涘厜鏍囧仠鐣欐椂涓嶅啀鍒板闂?highlight锛涘弻鍑讳腑鏂囦笉鍐嶄竴閫夐€変竴鏁存鈥斺€斾細浠ヤ腑鏂囨爣鐐逛负杈圭晫鍋滀笅锛屾洿鎺ヨ繎棰勬湡銆?
- **浣跨敤缁熻鍥捐〃姝ｇ‘鍝嶅簲鏃堕棿鑼冨洿**锛氫互鍓嶉€夈€? 澶┿€嶄緷鐒舵樉绀?60 澶氭牴鏌卞瓙锛堜换浣曟渶杩戞椿璺冭繃鐨勪細璇濋兘浼氭妸鏁存鍘嗗彶鐏岃繘鏉ワ級锛岄《閮ㄦ暟瀛椾笌鍥捐〃涔熷涓嶄笂銆傜幇鍦ㄤ弗鏍兼寜鑼冨洿杩囨护锛宻ummary 涓庡浘琛ㄦ暟瀛椾繚鎸佷竴鑷达紱鏃ユ湡鏍囩涔熶細闅忓瘑搴﹁嚜鍔ㄥ€炬枩鎴栬浆绾靛悜锛屼笉鍐嶅彔鎴愪竴鍥€?

### Fixed

- **缁熶竴鏃ュ織涓啀闄嶄竴灞傚櫔闊?*锛歷0.2.1 宸茬粡鎶?Rust 渚с€屽叧 tab 鏃惰繕鏈夐琛岃姹傘€嶄竴绫荤殑浜嬩欢浠?ERROR 闄嶅埌 WARN锛屼絾娓叉煋鍣ㄤ晶杩樺湪鎶婂悓涓€浜嬩欢璁版垚 ERROR锛岀粺涓€鏃ュ織閲屼袱鏉′俊鍙蜂簰鐩哥煕鐩俱€傜幇鍦ㄦ覆鏌撳櫒渚т篃鎸夌浉鍚岃鍒欏垎绫烩€斺€旂敓鍛藉懆鏈熶簨浠?console.warn锛岀湡姝ｇ殑閿欒鎵?console.error銆?
- **涓诲姩鐐瑰仠姝㈡椂涓嶅啀寮广€屽伐鍏锋墽琛岃涓柇銆嶆í骞?*锛欰I 娴佸紡杈撳嚭鏃剁偣鍋滄宸茬粡涓嶅脊浜嗭紝浣?AI 姝ｅ湪璋冪敤宸ュ叿鐨勭灛闂磋浣犲仠鎺夎繕浼氬脊涓€涓€屽彲閲嶆柊鍙戦€佽 AI 閲嶈瘯銆嶇殑妯箙鈥斺€旀槑鏄庢槸浣犱富鍔ㄥ仠鐨勶紝澶氭涓€涓俱€傜幇鍦ㄤ袱绉嶆椂鏈轰竴瑙嗗悓浠侊紝涓诲姩鍋滄涓嶅啀琚í骞呮墦鎵般€?

---

## [0.2.1] - 2026-04-27

### Fixed

- **澶у伐浣滃尯鏂囦欢鏍戞墦涓嶅紑 / 闀夸細璇濇仮澶嶅け璐ワ紙淇 #109锛?*锛氬湪 macOS 涓婃墦寮€鍑犲崈鏂囦欢鐨勫伐浣滃尯锛堢瑪璁颁粨搴?/ 鐭ヨ瘑搴撶被锛夛紝宸︿晶鏂囦欢鏍戜細涓€鐩存樉绀恒€孡oad failed銆嶏紱鎭㈠鍘嗗彶寰堥暱鐨勫璇濇椂涔熷伓鍙戝悓鏍风殑鎶ラ敊銆備换浣曡秴杩?1 MB 鐨勫搷搴旈兘浼氭挒鍒拌繖涓潙锛屾墍浠ョ幇璞′笉姝㈡枃浠舵爲銆?
- **椤烘墜鎶婁笉蹇呰鐨勯敊璇棩蹇楅檷绾?*锛氭爣绛惧叧闂椂杩樻湁椋炶涓殑璇锋眰銆佸瓙杩涚▼琚洖鏀舵椂姝ｅ湪浼犺緭鐨勫搷搴斺€斺€旇繖涓ょ被姝ｅ父鐢熷懡鍛ㄦ湡浜嬩欢涔嬪墠閮芥寜 ERROR 璁帮紝鎶婄粺涓€鏃ュ織鍣煶鍗犳弧銆傜幇鍦ㄨ繖涓ょ被闄嶅埌 WARN锛岀湡姝ｇ殑閿欒鏇村鏄撹鐪嬪埌銆?

### Improved

- **鏂囦欢鏍戦娆″姞杞芥洿蹇?*锛氫互鍓嶄笉璁哄伐浣滃尯澶氬ぇ锛岄兘鎶婄洰褰曢€掑綊璧?6 灞傦紙鏈€澶?5 涓囨潯鐩級鎵嶈繑鍥炪€傜幇鍦ㄧ涓€娆″彧灞曞紑 4 灞傘€佹渶澶?1 涓囨潯鐩紝鏇存繁鐨勭洰褰曠偣寮€鏃舵寜闇€鍔犺浇銆傜粨鏋滐細4000 鏂囦欢鐨勫伐浣滃尯鎵撳紑閫熷害浠庛€岀绾?鈫?涓嶅埌 50 姣銆嶃€?


---

## [0.2.0] - 2026-04-26

> 鏈増鏈揣鎺?0.1.70銆傚簳灞傝繍琛屾椂浠?Bun 鍒囧埌 Node.js v24锛屽鍔犱竴鎵?Windows / Linux 骞冲彴闂淇鍜屽惎鍔ㄥ姞閫熴€?

### Breaking

- **`agent-browser` 娴忚鍣ㄨ嚜鍔ㄥ寲 CLI 涓嶅啀闅忓簲鐢ㄦ墦鍖?*锛欴MG / 瀹夎鍖呬綋绉噺灏?~84 MB銆傞娆¤ AI 鍋氭祻瑙堝櫒鑷姩鍖栦换鍔℃椂锛屼細鑷姩鐢?`npm install -g` 瑁呬竴娆★紙绾?10 绉掞級锛屼箣鍚庡嵆鏃跺彲鐢ㄣ€傜綉缁滃彈闄愮幆澧冧篃鍙复鏃惰 AI 鐢?`npx` 椤舵浛銆?
- **灏戞暟浠?v0.1.x 鐩存帴璺ㄧ骇鍗囩骇鐢ㄦ埛棣栨璁块棶缃戠珯闇€瑕侀噸鏂扮櫥褰?*锛氭棫鐨勬祻瑙堝櫒 Cookie 鎸佷箙鍖栬縼绉婚殢鍚?`agent-browser` bundle 涓€璧锋竻鐞嗐€傚鏋滀綘涔嬪墠涓€鐩磋窡鐫€灏忕増鏈崌绾э紙0.1.65 鈫?0.1.66 鈫?鈥?鈫?0.1.70 鈫?0.2.0锛夛紝涓嶄細鍙楀奖鍝嶃€?
- **杩愯鏃跺垏鍒?Node.js v24锛孊un 绉婚櫎**锛氱敤鎴蜂晶瀹屽叏鏃犳劅锛堝簲鐢ㄥ惎鍔ㄦ柟寮?/ 閰嶇疆 / 鏁版嵁閮戒笉鍙橈級銆傚紑鍙戣€呬粠姝ょ敤 `npm install` / `npm run` 浠ｆ浛 `bun install` / `bun run`锛涘悓姝ユ妸 Claude Agent SDK 鍗囧埌 0.2.119锛堟寜骞冲彴 native binary 鍒嗗彂锛屽畨瑁呭寘闅忎箣鍙樺ぇ浣嗚法鏋舵瀯鍏煎鎬ф洿濂斤級銆?

### Improved

- **Plugin Bridge 鍏煎鎬ц穬鍗?*锛氶涔?/ QQ / 寰俊 / 浼佷笟寰俊绛?OpenClaw 鎻掍欢涔嬪墠鍋跺彂 30 绉掓寕璧?/ 闈欓粯杩炰笉涓婄殑闂褰诲簳娑堝け銆傜ぞ鍖烘柊鎻掍欢鎺ュ叆涓嶅啀闇€瑕佷竴涓竴涓獙璇?HTTP 琛屼负鏄惁鍏煎銆?
- **闀垮璇濈ǔ瀹氭€ф彁鍗?*锛?0 鍒嗛挓浠ヤ笂鐨勮繛缁璇濆唴瀛樺闀胯鏄捐憲鎶戝埗锛岄暱 session 涓嶅啀瓒婄敤瓒婂崱銆?
- **澶ф枃浠朵笂浼犱笉鍐嶅悆鍏夊唴瀛?*锛氶暱瑙嗛 / 澶у浘鐗囨敼涓烘祦寮忎笂浼狅紝鍗曟枃浠跺嚑鐧?MB 涔熶笉浼氳 Sidecar 鍐呭瓨鐖嗘帀銆?
- **閿欒淇℃伅鏇存竻鏅?*锛氫互鍓嶇湅鍒板鍗曠殑 `exit code -1`锛岀幇鍦ㄧ洿鎺ュ憡璇変綘銆屾壘涓嶅埌鍙墽琛屾枃浠躲€?銆孋PU 鏋舵瀯涓嶅尮閰嶃€嶇瓑鐪熷疄鍘熷洜銆?

### Fixed

- **Windows 瀹夎鍚庤兘姝ｅ父鍚姩**锛氫箣鍓?Windows 鐢ㄦ埛瑁呭ソ 0.2.0 鎵撳紑搴旂敤锛屼細鍗″湪銆屾鍦ㄥ姞杞藉巻鍙蹭細璇濄€嶆案杩滆繘涓嶅幓銆傜幇鍦?Windows 涓€閿惎鍔紝鍜?macOS 涓€鏍峰紑绠卞嵆鐢ㄣ€?
- **Linux 涓?`hamuna` CLI 鑳界洿鎺ユ墽琛?*锛氫箣鍓嶅湪 Linux 瑁呭畬搴旂敤鍚庤窇 `hamuna --help` 浼氳绯荤粺鎷掔粷锛堣剼鏈ご閮ㄥ浜嗕竴琛屾棫鏃朵唬鐣欎笅鐨?shebang锛夛紝鐜板湪鎭㈠姝ｅ父銆?
- **Windows 涓婁繚瀛橀厤缃?/ 椤圭洰鍒楄〃 / 鍚姩椤靛巻鍙蹭笉鍐嶅け璐?*锛氫箣鍓嶅湪 Windows 涓婂伓灏斿嚭鐜般€屾嫆缁濊闂€嶇殑绾㈣壊閿欒锛堟潃杞?/ OneDrive / Backblaze 鍦ㄦ垜浠啓瀹屾枃浠剁殑鐬棿鎵弿鍗犵敤锛夛紝瀵艰嚧鍒氬垏鎹㈢殑宸ヤ綔鍖轰笅娆℃墦寮€搴旂敤灏变涪浜嗐€傜幇鍦ㄨ嚜鍔ㄧ瓑寮€鎵獥鍙ｈ繃鍘诲啀鍐欑洏锛岀敤鎴锋劅鐭ヤ笉鍒般€?
- **Windows 涓?npm 瀹夎鐨?CLI 宸ュ叿鑳芥甯歌皟鐢?*锛氫箣鍓嶄粠 npm 瑁呯殑 `codex` / `gemini` / `npx` 绛夊甫 `.cmd` 鍚庣紑鐨勫懡浠ゅ湪 Windows 涓婂惎鍔ㄥけ璐ワ紝鐜板湪鎭㈠姝ｅ父銆?
- **Windows 澶ф棩蹇楀鍑轰笉鍐嶅崱姝?*锛氫箣鍓嶅湪 Windows 涓婄敤 zip 鎵撳寘澶ф棩蹇楁垨鑰?PowerShell 鍛戒护杈撳嚭澶ч噺鍐呭鏃跺伓灏斾細鏃犻檺鎸傝捣锛屽凡淇銆?
- **IM Bot 鑷姩鍚姩绋冲畾**锛氶涔?/ 浼佷笟寰俊 / 寰俊 / QQ 绛?OpenClaw 鎻掍欢涔嬪墠鍋跺彂銆屽惎鍔ㄥけ璐?鈫?鑷姩閲嶈瘯 鈫?鍙堝け璐ャ€嶇殑寰幆锛堝涓?Bot 鍚屾椂鍚姩鏃朵細浜掔浉鐮村潖瀵规柟鐨勪緷璧栫洰褰曪級銆傜幇鍦ㄥ涓?Bot 骞跺彂鍚姩褰兼闅旂锛岄噸鍚?/ 鍒囧伐浣滃尯涓嶅啀瑙﹀彂杩欎釜闂銆?
- **搴旂敤闂€€鍚?`hamuna` CLI 涓嶅啀鎹熷潖**锛氭瀬绔儏鍐典笅搴旂敤杩涚▼琚己鏉€鐨勭灛闂存濂藉湪鍚屾 CLI锛屼細鎶?`~/.hamuna/bin/hamuna` 鍐欏埌涓€鍗婏紝涓嬫缁堢璋冪敤鐩存帴鎶ャ€屾枃浠舵崯鍧忋€嶃€傜幇鍦ㄩ噰鐢ㄥ師瀛愭浛鎹紝瑕佷箞鏃х増鏈涔堟柊鐗堟湰锛屼笉浼氬崱鍦ㄤ腑闂存€併€?
- **浠诲姟涓績銆屾兂娉曘€嶈緭鍏ュ厜鏍囦綅缃簿纭?*锛氬湪鎯虫硶杈撳叆妗嗘墦 `#鏍囩` 鏃讹紝鏍囩鐨勯珮浜綅缃伓灏斾細璺熷疄闄呮枃瀛楅敊寮€鍗婁釜瀛楃锛岄暱鍐呭涓嬭秺璧拌秺鍋忋€備慨澶嶅悗楂樹寒銆佸厜鏍囥€佹枃鏈笁灞傛案杩滃榻愩€?
- **AI 瀹炴椂杈撳嚭鏇寸ǔ**锛氬皯鏁版儏鍐典笅 AI 鐨勫疄鏃朵簨浠讹紙澶栭儴 Runtime 鐘舵€佸垏鎹€乼urn 瀹屾垚绛夛級鍦ㄧ綉缁滄姈鍔ㄦ椂浼氳闈欓粯涓㈠純锛屽墠绔湅鍒般€屾墦瀛楁墦浜嗕竴鍗婂氨鍋滀簡銆嶃€傛墍鏈夌粨鏋勬€т簨浠剁幇鍦ㄩ兘鏍囪涓哄叧閿紭鍏堢骇锛岃儗鍘嬫椂浼樺厛閫佽揪銆?
- **OpenAI 鍏煎渚涘簲鍟嗗湪绯荤粺浠ｇ悊鍚庨潰鑳芥甯歌蛋浠ｇ悊**锛氫箣鍓嶆帴 OpenAI 鍏煎渚涘簲鍟嗘椂绯荤粺浠ｇ悊 / SOCKS5 浼氳闈欓粯缁曡繃锛岃姹傜洿杩烇紝鐜板湪涓ユ牸璧颁唬鐞嗐€?
- **纾佺洏婊℃椂澶у伐鍏风粨鏋滀笉鍐嶈繛绱晫闈?*锛氫互鍓嶇鐩樻弧鏃跺墠绔細琚ぇ鍧楀伐鍏风粨鏋滅洿鎺ョ亴鐖?UI锛岀幇鍦ㄧ洿鎺ュ憡澶辫触鑰屼笉鏄妸鏁翠釜浼氳瘽鎷栦笅姘淬€?
- **澶栭儴 Runtime 瀛愯繘绋嬩笉鍐嶅彉鍍靛案**锛氱粓姝?Claude Code / Codex / Gemini 鏃舵ā鍨?/ 宸ュ叿瀛愯繘绋嬩細闅忎箣閫€鍑猴紝涓嶄細鐣欏湪鍚庡彴銆?
- **澶氫釜 IM Bot 骞跺彂鏃惰韩浠戒笉鍐嶄覆绾?*锛氫箣鍓嶅湪鍚屼竴鏃堕棿澶氫釜 IM 鍏ュ彛鍚屾椂瑙﹁揪鏃讹紝鍋跺彂鎶?A 鐢ㄦ埛鐨?OAuth 绁ㄦ嵁 / cron 浠诲姟 / 濯掍綋鎶曢€掗敊缁?B 鐨勬瀬灏忔鐜囬棶棰樹慨澶嶃€?

### Performance

- **Sidecar 鍐峰惎鍔ㄤ粠 ~5-7 绉掗檷鍒?~2-3 绉?*锛氭柊寮€ Tab / 鍞よ捣瀵硅瘽鐨勭瓑寰呮劅鏄捐憲缂╃煭銆傚澶勪紭鍖栧彔鍔犵殑缁撴灉鈥斺€擧TTP 鏈嶅姟鍣ㄤ紭鍏堝氨缁€佸唴缃?MCP 鎳掑姞杞斤紙棣栨鐢ㄥ埌鎵嶅姞杞斤級銆乀ab 鍒囨崲璺宠繃涓嶅繀瑕佺殑纾佺洏鎵弿锛屼互鍙?Rust 绔?health check 鏀规垚鎸囨暟閫€閬裤€?

---

## [0.1.70] - 2026-04-24

### Added
- **鍚姩椤点€屾兂娉曘€嶆ā寮忔嫢鏈夊拰浠诲姟涓績涓€妯′竴鏍风殑浣撻獙**锛氳緭鍏?`#` 寮瑰€欓€夈€佹枃鏈噷 `#鏍囩` 瀹炴椂楂樹寒銆佽緭鍏ユ涓嬫柟鏈?`#` 鎸夐挳锛屸寴/Ctrl+Enter 鎻愪氦銆備换鍔?鎯虫硶妯″紡鍒囨崲鏃惰崏绋垮拰闄勪欢瀹屾暣淇濈暀锛屼笉鍐嶅洜鍒囨崲涓㈠け銆?
- **`#` 鏍囩鍊欓€夐粯璁ゅ寘鍚墍鏈?Agent 宸ヤ綔鍖哄悕瀛?*锛氭寜涓?`#` 涓€鐪煎氨鑳芥妸鎯虫硶褰掔被鍒颁换鎰忓伐浣滃尯锛屼笉闇€瑕佸厛鎵嬪姩鎵撹繃涓€娆¤ tag 鎵嶅嚭鐜板湪鍊欓€夐噷銆傚拰鍙充晶鐨勩€孉gent 宸ヤ綔鍖恒€嶉潰鏉夸竴涓€瀵瑰簲锛堣繃婊ゆ帀璇婃柇鐩綍绛夊唴閮ㄥ伐浣滃尯锛夈€?
- **`hamuna mcp show <id>`**锛氭煡鐪嬪崟涓?MCP 鏈嶅姟鍣ㄧ殑瀹屾暣閰嶇疆銆佸叏灞€ / 宸ヤ綔鍖轰袱绾у惎鐢ㄧ姸鎬併€佷紶杈撳眰淇℃伅锛坋nv / headers 鑷姩鑴辨晱锛夈€傚拰 `agent show` / `runtime describe` 褰㈡€佸绛夈€?
- **`hamuna cron --schedule` 鏀寔 JSON 褰㈠紡**锛氶櫎浜嗗師鏈夌殑 cron 琛ㄨ揪寮忥紙`"*/30 * * * *"`锛夛紝鐜板湪涔熺洿鎺ユ帴鍙椾笌鍐呴儴缁撴瀯涓€鑷寸殑 JSON 鈥斺€?`{"kind":"at","at":"..."}` / `{"kind":"every","minutes":30}` / `{"kind":"cron","expr":"...","tz":"..."}` / `{"kind":"loop"}`銆傚瓧娈垫牎楠屽湪 CLI 杈圭晫绔嬪嵆鎶ラ敊锛屼笉鍐嶅嚭鐜拌帿鍚嶇殑 "Failed to parse JSON"銆俙--message` 鏄?`--prompt` 鐨勬寮忓埆鍚嶃€?
- **SiliconFlow 棰勮鍒锋柊**锛欿imi K2.6銆丟LM 5.1銆丮iniMax M2.5 寮€绠卞嵆鐢ㄣ€?
- **DeepSeek 棰勮鍒锋柊**锛欴eepSeek V4 Pro / V4 Flash 涓や釜鏂版ā鍨嬪凡杩涘叆棰勮锛孭ro 涓洪粯璁ら閫夛紱瀛?Agent 鍒悕瀵归綈锛坰onnet/opus 鈫?Pro銆乭aiku 鈫?Flash锛夈€傛棫 `deepseek-chat` / `deepseek-reasoner` 淇濈暀鍦ㄥ垪琛ㄤ腑锛屽崌绾у悗鑰佸伐浣滃尯鐨勯€夋嫨涓嶄細娑堝け銆?

### Improved
- **Agent 璁剧疆鐨勩€屾ā鍨嬨€嶄笅鎷夊彧鏄剧ず鍙敤渚涘簲鍟?*锛氬拰 AI 瀵硅瘽妗嗙殑妯″瀷鍒囨崲鍣ㄥ畬鍏ㄤ竴鑷?鈥斺€?鍙樉绀哄凡閰嶇疆 API Key 鎴栧畬鎴愯闃呯櫥褰曠殑渚涘簲鍟嗐€傚鏋滀箣鍓嶄繚瀛樼殑渚涘簲鍟嗗悗鏉ュけ鍘讳簡鍑嵁锛屼細鏄剧ず銆屸殸 鏆備笉鍙敤銆嶆彁绀轰綘閲嶆柊閫夋嫨銆?
- **Cmd/Ctrl+Shift+T 蹇嵎閿湪鍚姩椤电湡姝ｅ垏鎹换鍔?鎯虫硶妯″紡**锛氫箣鍓嶈繖涓粍鍚堥敭鍜屾柊寮€ Tab 鎾炶溅锛屾寜涓嬪幓鐩存帴鏂板紑 Tab 鑰屼笉鏄垏鎹㈡ā寮忥紱鐜板湪涓や釜蹇嵎閿悇琛屽叾閬撱€?
- **寮瑰眰閬尅浼樺寲**锛氬祵鍦?Overlay 閲岀殑涓嬫媺鑿滃崟锛圧untime 閫夋嫨鍣?/ Skill 璇︽儏 / BugReport 妯″瀷閫夋嫨 / Template 鍥炬爣閫夋嫨绛夛級涓嶅啀琚嚜韬潰鏉块伄浣忋€?
- **SubAgent 妯″瀷 / 宸ュ叿 / 鎻愮ず璇嶄慨鏀圭珛鍒荤敓鏁?*锛氱紪杈?`~/.hamuna/agents/<agent>/<name>.md` 鍚庢墽琛?`hamuna reload`锛屼笅涓€杞璇濆氨鑳界湅鍒版柊閰嶇疆锛屼笉鍐嶉渶瑕侀噸鍚暣涓簲鐢ㄣ€?

### Fixed
- **Windows 棣栨鍚姩鍗?10 绉?*锛氭棫 Sidecar 娓呯悊绉诲埌鍚庡彴锛屼富绾跨▼涓嶅啀闃诲锛屾墦寮€搴旂敤鐬椂鍙 UI銆?
- **澶栭儴 Runtime锛圕laude Code / Gemini锛変細璇濊嚜鍔ㄦ仮澶?*锛氬綋 CLI 閭ｈ竟娓呯悊鎺変細璇?ID 鍚庯紝HamunaAgent 鑳芥娴嬪埌骞惰嚜鍔ㄦ柊寮€瀵硅瘽锛屼笉鍐嶆寰幆鎶ラ敊銆?
- **鎶€鑳界ǔ瀹氭€?*锛歴ymlink / junction 褰㈠紡鐨勬妧鑳界洰褰曠幇鍦ㄨ兘姝ｇ‘璇嗗埆骞跺睍绀猴紱skill 瀹夎鍚?`/health` 涓嶅啀鐭殏闃诲锛泂ub-agent 鎵弿瀵归綈 Claude Agent SDK 鏈€鏂板崗璁紝闈炴爣鍑嗗竷灞€鐨?Agent 鐩綍涔熻兘姝ｇ‘鎵惧埌銆?
- **Chat Tab 鍒囨崲鏃跺伓鐜扮殑 UI 鐘舵€侀敊涔?*锛氭寜 PRD v0.1.69 搂4.3 瀵归綈鍙屽啓绛栫暐銆?
- **CLI 閿欒淇℃伅鍙嬪ソ鍖?*锛歚hamuna mcp show` 浠庡師鏉ョ殑銆孶nknown admin route銆嶆仮澶嶄负姝ｅ父鍛戒护锛沗cron --schedule` 閿欒鎻愮ず鍦?CLI 杈圭晫娓呮櫚缁欏嚭銆?

### Notes
- GetNote MCP锛堢ぞ鍖虹涓夋柟宸ュ叿锛夌殑 `list_notes` 杩斿洖 tag 鏄剧ず涓?`[object Object]` 鏄?*涓婃父 MCP server 鑷繁鐨勫簭鍒楀寲 bug**锛屼笌 HamunaAgent 鏃犲叧锛岃鍒板搴斾粨搴撴姤鍛娿€侶amunaAgent 瀵?MCP 杩斿洖鍐呭鏄師鏍烽€忎紶鐨勩€?

---

## [0.1.69] - 2026-04-23

### Added
- **浠诲姟涓績锛圱ask Center锛?*锛氬叏鏂扮殑浠诲姟绠＄悊 Tab锛屽乏鏍忔槸銆屾兂娉曘€嶉€熻娴侊紙`#tag` 鑷姩璇嗗埆 + 鎸夋湀褰掓。锛夛紝鍙虫爮鏄换鍔″垪琛紙杩涜涓?/ 瑙勫垝涓?/ 宸插畬鎴愪笁娈靛紡 + 鍗＄墖 / 鍒楄〃鍙岃鍥撅級銆傜偣鍑讳换鍔″崱鍞よ捣璇︽儏 Overlay锛屽寘鍚細
  - 瀹屾暣鐨勪换鍔＄紪杈戦潰鏉?鈥斺€?鍚嶇О銆佹弿杩般€丳rompt銆佹墽琛屾ā寮忥紙涓€娆℃€?/ 瀹氭椂锛夈€乸er-task 瑕嗙洊 Runtime / 妯″瀷 / 鏉冮檺妯″紡銆佺粨鏉熸潯浠讹紙鎵ц娆℃暟 / deadline锛夈€侀€氱煡璁㈤槄
  - 瀹氭椂浠诲姟鐨?interval锛堟瘡 N 鍒嗛挓锛夊拰 cron 琛ㄨ揪寮忕粺涓€鍦ㄤ竴涓垏鎹㈠櫒閲岄厤缃?
  - 杩愯缁熻銆佺姸鎬佸彉鏇村巻鍙层€佸叧鑱?Session 鍒楄〃锛屾敮鎸佺珛鍗虫墽琛屻€侀噸鏂版淳鍙戙€佺姸鎬佸彉鏇淬€佸綊妗ｃ€佸垹闄?
  - 浠诲姟 / 鎯虫硶鎼滅储鏍忥紙鐙珛杩囨护锛? 鍏ㄥ眬 鈱楰 鎼滅储閮借兘妫€绱换鍔″唴瀹?
  - 椤堕儴瀵艰埅鏍忔柊澧炪€屼换鍔°€嶅叆鍙?
- **浠诲姟 / 鎯虫硶 妯″紡鍒囨崲鍣?*锛氬惎鍔ㄩ〉 + Chat Tab 杈撳叆妗嗕笂鏂归兘鏈?`浠诲姟 | 鎯虫硶` 鍒囨崲锛坄Cmd/Ctrl+Shift+T` 蹇嵎閿級銆傞€変腑銆屾兂娉曘€嶅悗鍥炶溅淇濆瓨涓烘兂娉曡€岄潪鍚姩瀵硅瘽锛屽啓瀹岃嚜鍔ㄥ垏鍥炪€屼换鍔°€嶃€?
- **AI 璁ㄨ璺緞锛堟兂娉?鈫?姝ｅ紡浠诲姟锛?*锛氭兂娉曞崱銆孉I 璁ㄨ銆嶆寜閽墦寮€鏂?Chat Tab锛岃嚜鍔ㄦ敞鍏?`task-alignment` Skill锛涘榻愬畬鎴愬悗 AI 鐩存帴鎶婂洓浠芥枃妗ｏ紙alignment / task / verify / progress锛夎縼鍏ユ寮忎换鍔＄洰褰曪紝鐧昏涓恒€孉I 瀵归綈銆嶄换鍔★紝涓€閿氨鑳藉紑濮嬫墽琛屻€?
- **鎵ц闂幆锛氱紪杈戝嵆鐢熸晥**锛氫换鍔＄珛鍗虫墽琛?/ 閲嶆柊娲惧彂鏃讹紝姣忔瑙﹀彂閮戒細鍔ㄦ€佷粠鏈€鏂扮殑 task.md 璇诲彇鍐呭鏋勯€犻鏉℃秷鎭€備綘涓€旂紪杈戜换鍔℃弿杩板悗锛屼笅涓€娆℃墽琛岀珛鍗崇敓鏁堬紝涓嶉渶瑕佹墜鍔ㄥ悓姝ャ€傚畾鏃朵换鍔¤蛋鍚屼竴濂楁満鍒躲€?
- **`hamuna task` / `thought` CLI**锛欰I 鍜岀敤鎴烽€氳繃缁堢瀹屾暣鑷浠诲姟鐢熷懡鍛ㄦ湡 鈥斺€?`task list / get / run / rerun / update-status / update-progress / append-session / archive / delete / create-direct / create-from-alignment` + `thought list / create`銆傛敮鎸?per-task 杩愯鏃?/ 妯″瀷 / 鏉冮檺妯″紡瑕嗙洊鍙傛暟銆侫I 瀛愯繘绋嬨€佺敤鎴风粓绔€乁I 涓夋潯鍏ュ彛鐨勮韩浠借嚜鍔ㄨ瘑鍒紝浜掍笉浼€狅紝瀹¤閾惧彲杩芥函銆?
- **閫氱煡绯荤粺**锛氭瘡娆′换鍔＄姸鎬佸彉鏇磋嚜鍔ㄥ垎鍙?鈥斺€?妗岄潰閫氱煡 + IM Bot 娑堟伅锛坄done / blocked / endCondition` 榛樿璁㈤槄 + per-task 鑷畾涔夛級銆傛淳鍙戝璇濇鍜屼换鍔¤鎯?Overlay 涓ゅ閮借兘缂栬緫閫氱煡閰嶇疆銆傞€氱煡 Bot 閫夋嫨鍣ㄦ寜銆屽伐浣滃尯 路 骞冲彴銆嶅垎缁勫睍绀猴紝绋冲畾鎺掑簭銆?
- **鐘舵€佹満 + 瀹¤閾?+ 瀹炴椂鍚屾**锛歍ask 鎸佷箙鍖栫姸鎬佸彉鏇村巻鍙诧紙璋併€佷綍鏃躲€佷粠浠€涔堢姸鎬佸埌浠€涔堢姸鎬併€佸師鍥狅級锛屾瘡娆″彉鏇村師瀛愬啓鍏?+ 杩藉姞鍒?progress.md + 骞挎挱 SSE 浜嬩欢锛屾墍鏈夋墦寮€鐨勪换鍔′腑蹇?Tab 瀹炴椂鍚屾锛涘穿婧冩仮澶嶈嚜鍔ㄦ妸閬楃暀 running / verifying 鐘舵€佽縼鍒?blocked 骞惰鍏ュ巻鍙诧紱鍒犻櫎涔熷啓鍏ュ璁″彲婧€?
- **鎯虫硶 鈫?浠诲姟鍙屽悜缁戝畾**锛氭淳鍙戞兂娉曠敓鎴愮殑浠诲姟 ID 鑷姩杩藉姞鍥炴兂娉曡褰曪紱浠诲姟琚垹闄ゆ椂鍙嶅悜娓呯悊鎯虫硶涓殑缁戝畾銆?
- **Moonshot Kimi-K2.6 + CodingPlan 棰勮**锛氫緵搴斿晢涓嬫媺鏂板 Moonshot 瀹樻柟 Coding 棰勮锛孠imi-K2.6 妯″瀷寮€绠卞嵆鐢ㄣ€?
- **Claude Code 鐨?AskUserQuestion 璧扮粨鏋勫寲 UI**锛欳C Runtime 涓?AI 闂敤鎴烽棶棰橈紙澶氶€夛級鏃讹紝鍓嶇鐩存帴娓叉煋鎴愬彲鐐瑰嚮鎸夐挳缁勶紝鑰屼笉鏄函鏂囨湰璁╀綘鎵嬫墦绛旀銆?

### Improved
- **鍚姩椤?/ 浠诲姟涓績 / 鑱婂ぉ杈撳叆妗嗚瑙夊崌绾?*锛?
  - 鍗＄墖绯荤粺 V2 鈥斺€?鎮诞寮忔棤杈规鍗＄墖銆侀槾褰遍檷涓€妗ｏ紝鏁翠綋鏇磋交鐩?
  - 鍚姩椤垫ā寮忓垏鎹㈠櫒鏀逛负 macOS 椋庢牸鍥炬爣鍒嗘鎺т欢锛堜换鍔?/ 瀵硅瘽锛?
  - 13 澶勪笅鎷夎彍鍗曠粺涓€鐢ㄦ柊鐨?Popover 鍘熻锛屽脊鍑轰綅缃€佺炕杞柟鍚戙€佸叧闂涓轰竴鑷?
  - 鐐瑰嚮鍙嶉鍔ㄧ敾缁熶竴 scale(0.98) 骞舵纭?scope 鍒版渶鍐呭眰鍏冪礌锛堢偣鍗＄墖閲岀殑鎸夐挳涓嶅啀甯﹀姩鏁村紶鍗＄墖鍔級
  - 浠诲姟锛圕heckSquare锛夈€佸皬鍔╃悊锛圔ot锛夈€佽褰曟兂娉曪紙PenLine锛夌瓑鍥炬爣璋冩暣
- **鑱婂ぉ椤电ǔ瀹氭€?*锛?
  - 宸ュ叿璋冪敤鍗＄墖涓嶅啀鎶婁竴娈佃繛缁枃鏈垏鎴愪袱鍗?
  - 宸ュ叿鏁伴噺 badge 鍜屽脊绐楅噷鐨勫伐鍏峰垪琛ㄥ榻?
  - Virtuoso 婊氬姩鍦?寮哄埗鍒板簳"妯″紡涓嬩笉鍐嶅崱椤?
  - 鍒?Tab 鏃跺叏灞€鐩戝惉鍣ㄤ笉鍐嶈秺鏉冨搷搴斿叾浠?Tab 鐨勪簨浠?
  - AI 涓鏈熼棿 SDK 鐨勮瘖鏂櫔闊宠鎶戝埗锛屼笉鍐嶅埛灞?

### Fixed
- **Windows 纭潃浼氳瘽鏃舵秷鎭笉涓㈠け**锛氫箣鍓嶅湪 Windows 涓婁腑鏂細璇濆彲鑳借鏈€杩戝嚑鏉℃秷鎭涪澶憋紝鐜板湪闃熷垪鐢熷懡鍛ㄦ湡鏋舵瀯鍖栧鐞嗭紝鍗充娇纭潃涔熻兘瀹屾暣淇濈暀銆?
- **Gemini 涓存椂鎻愮ず璇嶆枃浠朵笉鍐嶆畫鐣?*锛氫箣鍓?Gemini 杩涚▼鎰忓閫€鍑烘椂浼氱暀涓嬩复鏃剁殑 system prompt 鏂囦欢锛岀幇鍦ㄦ敼鐢?session 鐢熷懡鍛ㄦ湡绠＄悊锛岃繘绋?crash / 绌洪棽瓒呮椂閮戒細姝ｇ‘娓呯悊銆?
- **Sidecar 鏈氨缁椂鐨勭珵鎬?*锛氭墦寮€ Tab 鐬棿鍙戞秷鎭伓灏斾細鍥犱负 Sidecar 杩樻病璧峰ソ鑰屽け璐ワ紝鐜板湪浼氬厛绛夊緟灏辩华鍐嶅彂閫侊紝鐢ㄦ埛鏃犳劅銆?
- **macOS 瑙︽懜鏉胯交鎸夐娆＄偣鍑诲け鏁?*锛氫箣鍓嶅湪 macOS 涓婄敤瑙︽懜鏉?tap 鏌愪簺鎸夐挳锛岀墿鐞嗘寜涓嬫甯镐絾杞绘寜棣栨鏃犲弽搴旓紙闅愯斀鐨勭劍鐐规姠澶洪櫡闃憋級銆備慨澶嶅悗鎵€鏈夋寜閽Е鎽告澘杞绘寜绋冲畾鍝嶅簲銆?
- **鍚姩椤?Tab 鍒囨崲鎸夐挳鐪熺殑浼氬垏鎹?*锛氫箣鍓?tooltip 璇?鐐瑰嚮鍒囨崲妯″紡"浣嗙偣浜嗘病鍙嶅簲锛岀幇鍦?Tab 閿?+ 鐐瑰嚮閮借兘姝ｅ父鍒囨崲浠诲姟 / 瀵硅瘽妯″紡銆?
- **Bun-on-Windows 鐩綍鍒涘缓宕╂簝**锛氱郴缁熸€т慨澶?Windows 骞冲彴涓?Bun 鍦ㄥ澶勯浂鏁ｅ嚭鐜扮殑 `mkdirSync` 閬囧埌宸插瓨鍦ㄧ洰褰曟姤 EEXIST 鐨勯棶棰樸€?
- **Claude Code 璁㈤槄鐧诲綍闅旂**锛欳C Runtime 鐜板湪瀹屽叏鐢?CLI 鑷繁绠℃帹鐞嗚矾鐢憋紝HamunaAgent 涓嶅啀灏濊瘯娉ㄥ叆 provider锛岄伩鍏嶈法鍏ュ彛锛圱ab / 寰俊 / 瀹氭椂浠诲姟锛変簰鐩稿共鎵拌闃呯櫥褰曟€併€?
- **楠岃瘉渚涘簲鍟嗘椂鐨勯敊璇彁绀?*锛氫箣鍓嶆ˉ鎺ヨ繛鎺ュけ璐ョ粺涓€鏄剧ず"瓒呮椂"锛岀幇鍦ㄥ尯鍒嗙湡姝ｇ殑瓒呮椂鍜岃繛鎺ラ敊璇紝缁欏嚭鍏蜂綋鍘熷洜銆?
- **Runtime 鍒囨崲闃蹭覆绾垮姞鍥?*锛氬閮?Runtime 鐨勪細璇濇爣璇嗕互 session 涓烘潈濞佹潵婧愶紝鍒囨崲 Runtime / 缁帴鍘嗗彶鏃朵笉鍐嶅彂鐢?runtime 涓嶅尮閰嶅鑷寸殑鐘舵€佹薄鏌撱€?
- **绯荤粺绾?Skills 寮哄埗鏇存柊**锛歚task-alignment` / `task-implement` 浣滀负绯荤粺 Skill 闅忕増鏈己鍒舵洿鏂帮紝纭繚浣犳湰鍦扮殑浠诲姟瀵归綈鍜屾墽琛岄€昏緫姘歌繙涓庝骇鍝佸悓姝ャ€?
- **鍐呯疆 MA 灏忓姪鐞嗗崌绾?*锛歚self-config` Skill 鏂板浠诲姟涓績 CLI 鎿嶄綔璇存槑锛堝缓浠诲姟 / 绠℃兂娉?/ 鏀归厤缃兘鍙互鐩存帴瀵瑰皬鍔╃悊璇达級锛宍task-alignment` Skill 琛ュ厖 AI 璁ㄨ璺緞鑷姩鍖栨寚浠ゃ€?

---

## [0.1.68] - 2026-04-17

### Added
- **Gemini / Codex 鑷姩缁ф壙椤圭洰 CLAUDE.md 鍜?.claude/rules**锛氬垏鍒板閮?Runtime 鍚庯紝AI 涔熻兘璇诲埌浣犻」鐩噷鍐欏ソ鐨勫紑鍙戠害鏉熷拰瑙勫垯鏂囦欢锛屼笉鍐?澶卞繂"銆侰odex 璧板師鐢熼厤缃彂鐜帮紝Gemini 鍐欏叆鍚堝苟鍚庣殑绯荤粺鎻愮ず锛岄浂棰濆閰嶇疆銆?
- **澶栭儴 Runtime 浼氳瘽鏍囬鑷姩鐢熸垚**锛氫箣鍓嶅垏鍒?Gemini / Claude Code / Codex 鍚庯紝浼氳瘽鏍囬涓€鐩存樉绀洪粯璁ゅ悕銆傜幇鍦ㄤ細鐢ㄥ搴?Runtime 鑷姩鐢熸垚鎽樿鏍囬锛屽拰鍐呯疆 Runtime 浣撻獙涓€鑷淬€?
- **澶栭儴 Runtime 鍐峰惎鍔ㄥ姞閫燂紙Pre-warm锛?*锛氶娆″彂娑堟伅鍓嶅湪鍚庡彴棰勫惎鍔?Runtime 杩涚▼锛岄殣钘?10-15 绉掔殑鍐峰惎鍔ㄥ欢杩熴€?
- **Anthropic 妯″瀷鍒悕閿佸畾**锛氭柊鐗?SDK 绉婚櫎浜?`claude-sonnet-4-20250514` 绛夋棫 ID 鐨勫唴缃槧灏勶紝鐜板湪 HamunaAgent 鍦ㄥ惎鍔ㄦ椂涓诲姩娉ㄥ叆 `sonnet 鈫?claude-sonnet-4-20250514` 绛夊埆鍚嶏紝瀛?Agent 鎸囧畾 `model: "sonnet"` 涓嶅啀鎶?妯″瀷涓嶅瓨鍦?銆?

### Fixed
- **Gemini 闀挎椂闂村伐鍏疯皟鐢ㄤ笉鍐嶈鎶ヨ秴鏃?*锛氫箣鍓?Gemini 鎵ц鑰楁椂宸ュ叿锛堝缃戠粶鎼滅储锛夎秴杩?10 鍒嗛挓浼氬脊绾㈣壊閿欒銆傜幇鍦ㄥ彇娑堜簡纭秴鏃讹紝鏀圭敱鏃犳椿鍔ㄧ湅闂ㄧ嫍鍏滃簳锛屾甯告墽琛屼笉鍙楀奖鍝嶃€?
- **Gemini Edit 宸ュ叿缁撴灉鏄剧ず鐪熷疄 diff**锛氫箣鍓?Gemini 缂栬緫鏂囦欢鍚庣粨鏋滄爮鍙樉绀?Tool executed"锛岀幇鍦ㄦ纭彁鍙栧苟灞曠ず unified-diff 鏍煎紡鐨勪慨鏀瑰唴瀹广€?
- **Gemini Read / Grep / Glob 宸ュ叿缁撴灉鏂囨浼樺寲**锛氳繖浜涘伐鍏风殑杈撳嚭鐢?Gemini 鍐呴儴娑堝寲涓嶅澶栨毚闇诧紝涔嬪墠缁熶竴鏄剧ず"Tool executed"瀹规槗璇В锛岀幇鍦ㄦ樉绀烘洿鍑嗙‘鐨勬彁绀恒€?
- **澶栭儴 Runtime 宸ュ叿璋冪敤琛屽湪鎵ц涓篃鍙睍寮€**锛氫箣鍓嶅伐鍏疯緭鍏ヤ负绌烘椂锛堝 Read锛夛紝鎵ц鏈熼棿宸ュ叿琛屾棤娉曞睍寮€銆佹病鏈夌澶达紝鐜板湪鎵ц涓嵆鍙氦浜掓煡鐪嬨€?
- **鍚庡彴浠诲姟瀹屾垚鐘舵€佹樉绀哄湪姝ｇ‘浣嶇疆**锛氫箣鍓嶅悗鍙颁换鍔″畬鎴愬悗鐘舵€佸彲鑳芥覆鏌撳埌閿欒鐨勮亰澶╀綅缃紝鏍瑰洜鏄唴閮?ID 涓嶅尮閰嶏紝宸蹭慨澶嶃€?
- **瀹夊叏鍔犲浐**锛氬伐浣滃尯鎸囦护娉ㄥ叆澧炲姞 symlink 鎷掔粷銆佹枃浠跺ぇ灏忛檺棰濄€侀€掑綊娣卞害闄愬埗锛涘悗鍙颁换鍔＄姸鎬佹睜澧炲姞 LRU 娣樻卑闃插唴瀛樻硠婕忥紱閰嶇疆鍙樻洿閲嶅惎鍘熷洜鍙拷婧€?

---

## [0.1.67] - 2026-04-16

### Added
- **鍐呯疆 cuse 鐢佃剳鎿嶄綔 MCP(macOS / Windows)**:寮€绠卞嵆鐢ㄧ殑妗岄潰鎿嶄綔宸ュ叿,璁?AI 鑳界洿鎺ュ府浣犵偣榧犳爣銆佹墦瀛椼€佹埅灞忋€佸湪搴旂敤涔嬮棿鍒囨崲,涓嶅啀闇€瑕佹墜鍔ㄨ浠讳綍鍛戒护琛屽伐鍏锋垨閰嶇疆 MCP銆傞娆′娇鐢ㄦ椂 macOS 浼氬脊绐楃敵璇峰睆骞曞綍鍒躲€佽緟鍔╁姛鑳姐€丄pple Events 鏉冮檺,鎺堟潈涓€娆′互鍚庢寔涔呯敓鏁堛€侺inux 鏆備笉鏀寔(宸ュ叿鍒楄〃閲屼細鑷姩闅愯棌)銆?
- **鍒囧埌 Gemini / Claude Code / Codex 涔熻兘鐢ㄥ畾鏃朵换鍔°€佸彂鍥俱€佺敓鎴愬浘琛ㄥ崱鐗?*:涔嬪墠杩欎笁椤硅兘鍔涙槸 HamunaAgent 鍐呯疆 Runtime 涓撳睘,鎹㈠埌澶栭儴 Runtime 鍚庡氨涓簡銆傜幇鍦ㄨ繖浜?Runtime 涔熷彲浠ュ垱寤哄績璺冲惊鐜€佽 Bot 鍙戝浘鐗?/ 瑙嗛 / 闊抽銆佺敓鎴愬彲浜や簰鐨勬暟鎹浘琛ㄥ崱鐗?鈥斺€?鍜屽唴缃?Runtime 浣撻獙涓€鑷?鏃犵紳鍒囨崲銆?
- **AI 鍥炵瓟涓柇鏃舵樉绀哄師鍥犲拰琛屽姩鎸夐挳**:涔嬪墠 AI "绐佺劧鍋滀簡" 鍙兘骞茬灙鐪笺€傜幇鍦ㄤ細鏄剧ず鍏蜂綋鍘熷洜,姣斿:
  - 瀵硅瘽杞暟杈句笂闄?鈫?榛勮壊鎻愮ず鏉?+ 銆屾柊寮€浼氳瘽銆嶆寜閽?
  - 涓婁笅鏂囪涓嶄笅浜?鈫?绾㈣壊鎻愮ず鏉?+ 璇存槑
  - 鍥剧墖瑙ｆ瀽澶辫触 / 妯″瀷鎶ラ敊 鈫?鍏蜂綋閿欒淇℃伅
  - 姝ｅ父缁撴潫鎴栦綘涓诲姩鐐瑰仠姝?鈫?涓嶆墦鎵?
- **瀹氭椂浠诲姟鏀寔瓒呴暱 prompt 浠庢枃浠惰鍏?*:濡傛灉浣犵殑蹇冭烦寰幆 prompt 寰堥暱(鍑犲崈瀛楄捣璺?,涔嬪墠鍙兘鎸ゅ湪涓€琛屽弬鏁伴噷,鐜板湪鍙互鍐欏埌涓€涓枃浠堕噷鐢?`hamuna cron add --prompt-file <path>` 浼犲叆,浣撻獙鍙傝€?`git commit -F`銆?

### Fixed
- **macOS 鐐?X 鎸夐挳鍏充笉鎺夌獥鍙?*:鏈€杩戝嚑涓増鏈湪 macOS 涓婄偣绐楀彛宸︿笂瑙掔殑 X 鎸夐挳,绐楀彛涓嶄細鍏抽棴(鏃犺"鏈€灏忓寲鍒版墭鐩?鏄惁寮€鍚?銆傛湁寰幆浠诲姟鏃跺脊鍑虹殑閫€鍑虹‘璁ゆ,鐐?閫€鍑?涔熸病鍙嶅簲銆傛湰鐗堟湰淇 鈥斺€?涔嬪墠鍙兘闈?Cmd+Q 鎴栨墭鐩?閫€鍑?鑿滃崟鏉ュ叧銆?
- **Claude Code 璁㈤槄鐧诲綍琚」鐩噷鐨?.env 鏂囦欢鐮村潖**:濡傛灉浣犺闃呮ā寮忕櫥褰曚簡 Claude Code,浣嗘墦寮€鐨勯」鐩洰褰曢噷鏈?`.env` 鏂囦欢涓斿惈 `ANTHROPIC_API_KEY=sk-ant-your-anthropic-key-here` 杩欑被鍗犱綅绗?姣斿浠?`.env.example` 鎷疯礉鍑烘潵蹇樹簡鏀?,涔嬪墠浼氭敹鍒?Not logged in 路 Please run /login"鎶ラ敊銆傜幇鍦ㄤ細姝ｇ‘蹇界暐杩欎簺鍗犱綅绗?浣犵殑 Keychain 鐧诲綍鐘舵€佷笉鍐嶈鐮村潖銆?
- **Windows 涓枃鏄剧ず涓哄畫浣?*:涓枃鐗?Windows 涓?宸ュ叿璋冪敤缁撴灉銆佹枃浠舵悳绱€侀儴鍒嗘鏂囧尯鍩熶腑鏂囦細鏄剧ず涓哄畫浣?SimSun/NSimSun)鑰岄潪寰蒋闆呴粦,瑙傛劅绮楃硻銆傛牴鍥犳槸瀛椾綋閾鹃噷涓€涓鏄撹俯鐨勯櫡闃?鐜板凡淇涓烘纭娇鐢?Microsoft YaHei / YaHei UI銆?
- **"鍥炲琚腑鏂?妯箙涓嶅啀鏃犳剰涔夋墦鎵?*:涔嬪墠鐢ㄦ埛涓诲姩鐐瑰仠姝€佸垏鎹?Runtime銆侀厤缃彉鏇寸瓑鍦烘櫙浼氳瑙﹀彂榛勮壊鎻愮ず鏉?鐜板凡姝ｇ‘璇嗗埆杩欎簺棰勬湡琛屼负涓嶅啀鎵撴壈,浣嗕細璁板綍鍒扮粺涓€鏃ュ織渚夸簬浜嬪悗鎺掓煡銆?
- **瀹夊叏鍔犲浐:鍙戝浘宸ュ叿鐨勮矾寰勬牎楠?*:IM Bot 鍙戝浘 / 瑙嗛 / 闊抽鏃跺鏂囦欢璺緞鍋氫簡涓ユ牸鐨勭櫧鍚嶅崟 + symlink 鐪熷疄璺緞鏍￠獙,闃插尽閫氳繃 symlink 娉勯湶鏁忔劅鏂囦欢(濡?`~/.ssh/id_rsa`)鐨勯闄┿€?

---

## [0.1.66] - 2026-04-15

### Added
- **Gemini CLI 鍔犲叆 Agent Runtime 闃靛**:鍦ㄥ師鏈夌殑鍐呯疆銆丆laude Code銆丆odex 涔嬪,鏂板 Google Gemini CLI 浣滀负绗洓涓彲閫夎繍琛岀幆澧冦€傚彧瑕佷綘鏈満瑁呭ソ `gemini` 骞剁櫥褰曡繃,璁剧疆閲屼竴閿垏杩囧幓灏辫兘鐢?鈥斺€?HamunaAgent 瀹屽叏涓嶇 API Key / OAuth,浣犲師鏉ユ€庝箞鐧诲綍鐨勮繕鏄€庝箞鐢ㄣ€?
  - 鏀寔 Gemini 3.1 Pro銆丟emini 3 Flash銆丟emini 2.5 Pro 绛?*褰撳墠璐︽埛鍙敤鐨勫叏閮ㄦā鍨?*,Settings 涓嬫媺鍒楄〃鏄疄鏃朵粠 Gemini CLI 璇诲嚭鏉ョ殑,涓嶇敤鎵嬪姩缁存姢
  - 宸ュ叿璋冪敤(Shell / Read / Edit / Grep / Glob / WebFetch / WebSearch)銆佹€濊€冭繃绋嬨€乀oken 鐢ㄩ噺閮芥甯告樉绀?鍜?Claude Code / Codex 涓€鑷?
  - 宸ュ叿 badge 灞曠ず Gemini 鐨?*鍘熷宸ュ叿鍚?*(姣斿 `run_shell_command`銆乣grep_search`),鐐瑰紑鐪嬪埌鍛戒护/鍙傛暟/杈撳嚭鐨勫畬鏁寸粏鑺?涓嶅啀鏄共宸村反鐨?"Run command"
  - 妗岄潰 Chat銆佸畾鏃朵换鍔°€両M Bot(寰俊 / 椋炰功 / 閽夐拤 / Telegram) 涓夋潯璺緞鍏ㄩ儴鎵撻€?鍒囨崲鍒?Gemini 鍚庢墍鏈夊叆鍙ｉ兘鐢ㄥ畠
- **浠?GitHub URL 瀹夎鎶€鑳?*:Skills 璁剧疆椤垫柊澧?浠?URL 瀵煎叆"鍏ュ彛,绮樿创浠绘剰 GitHub 浠撳簱鎴?npm 鍖呭湴鍧€灏辫兘鎶婂鏂瑰啓濂界殑 Skill 鎷夊埌浣犳湰鍦般€傚唴缃?AI 鍔╂墜 MA 涔熻兘閫氳繃 `npx` 绛夊懡浠ょ洿鎺ュ府浣犺鎶€鑳姐€?
- **鑱婂ぉ鍐呮枃鏈煡鎵?(鈱楩 / Ctrl+F)**:鍦ㄥ璇濋噷鎸夊揩鎹烽敭鍞よ捣椤堕儴鏌ユ壘鏍?楂樹寒鎵€鏈夊尮閰嶃€佹柟鍚戦敭鍒囨崲銆佸洖杞﹁烦杞€備綔鐢ㄥ煙浠呴檺褰撳墠宸插姞杞界殑娑堟伅,鍏ㄥ巻鍙叉悳绱粛鐒剁敤 鈱楰銆?

### Changed
- **Agent 韬唤鎻愮ず鐜板湪鐪熷疄鍙嶆槧褰撳墠 Runtime**:AI 鍥炵瓟"浣犲湪鍝繍琛?"鏃朵細姝ｇ‘璇?HamunaAgent + Gemini CLI / Claude Code / Codex / 鍐呯疆 SDK",鑰屼笉鏄竴寰嬭"鍩轰簬 Claude Agent SDK"銆傛崲 Runtime 鍚庣珛鍒荤敓鏁堛€?
- **Claude Agent SDK 鍗囩骇鑷?0.2.107**:璺熻繘涓婃父淇涓庣ǔ瀹氭€ф敼杩涖€?

### Fixed
- **鍒囨崲 Agent Runtime 鍚庡井淇?Bot 鑷姩寮€鏂板璇?+ 鎻愮ず**:褰撲綘鍦?Settings 閲屾妸 Agent 鐨?Runtime 鎹簡(姣斿 Codex 鈫?Gemini),涓嬩竴鏉?IM 娑堟伅浼氳嚜鍔ㄦ娴嬪苟鍒涘缓涓€鏉℃柊瀵硅瘽,寰俊閲屼細鏀跺埌 "馃攣 杩愯鐜宸插垏鎹负 XXX,宸茶嚜鍔ㄥ垱寤烘柊瀵硅瘽 (xxxxxxxx)" 鎻愮ず,鏃у巻鍙蹭粛鐒朵繚鐣欏湪浼氳瘽璁板綍閲屽彲浠ョ炕鍥炴潵銆備箣鍓嶄細鍑虹幇"鎹簡 Runtime 浣?Bot 杩樺湪鐢ㄨ€佺殑"鐨勬儏鍐?鐜板湪涓嶄細浜嗐€?
- **鍒囧洖 Claude Code 鏃跺井淇?Bot 涓嶅啀鎶?"Please run /login"**:淇浜?CC CLI 鍦?IM 鍦烘櫙涓嬬殑涓€涓惎鍔ㄥ弬鏁板鑷?OAuth 鐧诲綍鐘舵€佽蹇界暐鐨勯棶棰樸€傜幇鍦ㄥ彧瑕佷綘鍦ㄦ湰鏈?`claude /login` 鐧诲綍杩?鎵€鏈夊叆鍙?Tab / 寰俊 / 椋炰功 / Cron)閮借兘姝ｅ父鐢ㄣ€?
- **鎭㈠鍘嗗彶 Gemini 浼氳瘽涓嶅啀鍑虹幇"鍥炵瓟澶嶈涓€娆?**:涔嬪墠鍔犺浇鏃?Gemini 瀵硅瘽浼氭妸涓婁竴杞殑鍥炲褰撲綔鏂版秷鎭啀鏄剧ず涓€娆?鐜板凡姝ｇ‘璇嗗埆骞惰繃婊ゅ洖鏀句簨浠躲€?
- **Gemini 浼氳瘽绌洪棽瓒呮椂鐨勫悡浜烘姤閿欎笉鍐嶅脊**:褰?Gemini 杩涚▼鍦ㄤ袱杞璇濋棿琚郴缁熷洖鏀跺唴瀛樻椂,涓嶅啀鍚戠敤鎴锋樉绀?Gemini process exited with code 137"绾㈣壊閿欒,涓嬩竴鏉℃秷鎭細鑷姩鏃犳劅鎭㈠銆?
- **鏉冮檺妯″紡鍜岄粯璁ゆā鍨嬫樉绀轰笌瀹為檯涓€鑷?*:涔嬪墠鐢?Gemini 鏃舵潈闄愪笅鎷夋爮缁忓父鏄剧ず "Default" 浣嗗疄闄呰窇鐨勬槸鍒殑妯″紡,鐜板湪 UI 鍜屽悗鍙扮粺涓€銆傚垏鎹?Runtime 鏃舵寔涔呭寲鐨勬棫鍊间細鑷姩鏍℃鍒版柊 Runtime 鍚堟硶鐨勯€夐」銆?
- **瀹夎 Skill 鐨勪竴浜涜竟瑙掗棶棰?*:淇浜嗕粠 URL 瀹夎鏃剁殑 SSRF 椋庨櫓銆侀儴鍒嗗け璐ュ悗娈嬬暀鏂囦欢銆佽秴澶?YAML 瀵艰嚧鍗′綇绛夐棶棰樸€?
- **缁堢渚ф爮閿欒妯箙涓嶄細琚秷鎭畬鎴愯鐩?*:Agent 鎶ラ敊鍚庣殑璀︾ず鏉″湪鍚庣画娑堟伅鍐欏叆鏃朵粛鐒朵繚鐣欍€?

---

## [0.1.65] - 2026-04-14

### Added
- **鍏ㄦ枃鎼滅储**锛氣寴F 鍞よ捣鍏ㄥ眬鎼滅储锛屼竴娆℃€ф绱㈡墍鏈夊巻鍙蹭細璇濆拰宸ヤ綔鍖烘枃浠讹紝涓枃鍒嗚瘝鏀寔锛岄暱鏈熺Н绱殑瀵硅瘽鍜屼唬鐮侀殢鐢ㄩ殢鎵?

### Improved
- **鍛婂埆闀夸細璇?澶氱獥鍙ｅ崱椤?*锛氫笓闂ㄩ拡瀵?寮€澶氫釜 Tab 璺戜换鍔?+ 浠诲姟瀹屾垚鍥炴潵鐐瑰嚮"鐨勬棩甯稿満鏅仛浜嗘繁搴︿紭鍖栵紝鍏稿瀷鐨勫嚑绉?UI 鍐荤粨鍦烘櫙鐜板湪閮芥槸姣绾у搷搴?
  - 鎵撳紑鍚ぇ閲忔埅鍥剧殑鍘嗗彶浼氳瘽绉掑紑锛屼笉鍐嶉渶瑕佺瓑鏈嶅姟绔妸鍥剧墖濉炶繘鍝嶅簲浣?
  - 鍒囨崲鍒拌秴闀夸細璇濓紙鏁扮櫨鏉℃秷鎭級涓嶅啀鍗￠】锛岄灞忓彧鍔犺浇鏈€杩戝唴瀹癸紝鍚戜笂婊氬姩鎸夐渶琛ラ綈鏇存棭鐨勫巻鍙?
  - 鍚庡彴瀹氭椂浠诲姟瀹屾垚鍚庡洖鍒板墠鍙帮紝鏂版秷鎭閲忚拷鍔犺€屼笉鏄暣娈甸噸杞斤紝鐐瑰嚮绔嬪嵆鍝嶅簲
  - 澶氱獥鍙ｅ悓鏃舵祦寮忚緭鍑烘椂涓荤晫闈繚鎸佹祦鐣?

### Fixed
- **鎵撳紑鏃т細璇濅笉鍐?闂竴涓嬪氨绌虹櫧"**锛氭墦寮€鏌愪簺鏃╂湡浼氳瘽鏃讹紝鍘嗗彶浼氭樉绀轰竴涓ょ鍚庡張鍙樼┖鐧界殑鎯呭喌褰诲簳娑堝け锛屽嵆浣垮簳灞備細璇濅笂涓嬫枃鏃犳硶鎭㈠锛屼綘鐪嬪埌鐨?14 鏉?28 鏉″巻鍙蹭篃浼氱ǔ瀹氫繚鐣欏湪鐣岄潰涓?
- **娲昏穬宸ヤ綔鍖烘墦寮€鍘嗗彶浼氳瘽涓嶅啀棰戠箒璁块棶鍚庣**锛氬伐浣滃尯閲屾湁 tsc/vite 绛夊悗鍙板啓鏂囦欢鏃讹紝鎵撳紑涓€涓潤鎬佸巻鍙蹭細璇濅笉鍐嶆瘡绉掑弽澶嶅埛鏂囦欢璺緞妫€娴嬫帴鍙?
- **IM Bot 宸ュ叿璋冪敤涓嶅啀鍗′綇**锛欼M 鍦烘櫙涓?AI 璋冪敤宸ュ叿涓嶅啀鍥犱负娌′汉鐐规潈闄愮‘璁よ€屾案涔呯瓑寰咃紝Bot 浼氳嚜鍔ㄤ俊浠诲伐鍏峰苟鎸佺画鍝嶅簲
- **澶栭儴 Runtime 鐨勫惎鍔ㄩ〉鍙戦€佹寜閽?*锛氫娇鐢?Claude Code CLI / Codex CLI 鏃讹紝鍚姩椤靛彂閫佹寜閽笉鍐嶆剰澶栫疆鐏?
- **浠ｇ悊閰嶇疆鐣岄潰涓嶅啀鍙嶅鍒锋柊**锛氬～鍏ョ浉瀵硅矾寰勪唬鐞?URL 鏃朵細姝ｇ‘鎻愮ず鑰屼笉鏄Е鍙戠晫闈㈣繛閿侀噸娓叉煋
- **鍐呭祵娴忚鍣ㄦ墦寮€澶辫触闈欓粯闂**锛欰I 鍥炲閲岀殑閾炬帴鏃犳硶鍦ㄥ唴宓屾祻瑙堝櫒鎵撳紑鏃讹紝浼氭槑纭彁绀哄師鍥犺€屼笉鏄棤鍙嶅簲
- **Markdown 閾炬帴鐐瑰嚮绋冲畾鎬?*锛氶摼鎺ョ偣鍑昏矾寰勭殑娓叉煋绋冲畾鎬цˉ榻愶紝鐐瑰嚮闀垮璇濋噷鐨勯摼鎺ヤ笉鍐嶅伓鍙戞帀瀛?

---

## [0.1.64] - 2026-04-11

### Improved
- **宸ヤ綔鍖烘枃浠舵爲鏇寸ǔ瀹?*锛氭枃浠?鏂囦欢澶规嫋鎷界Щ鍔ㄤ繚鐣欏師鏈変氦浜掍綋楠岋紝骞惰В鍐冲绐楀彛鎴栧鏍囩鍦烘櫙涓嬬殑鐣岄潰娓叉煋閿欒
- **IM Bot 澶栭儴 Runtime 浣撻獙瀵归綈**锛氫娇鐢?Codex 鎴?Claude Code CLI 鏃讹紝Bot 浼氭寜褰撳墠 Runtime 鐨勬ā鍨嬩笌鏉冮檺杩愯锛屼笉鍐嶆贩鐢ㄥ唴缃緵搴斿晢閰嶇疆
- **IM Bot 妯″瀷涓庢潈闄愭寚浠や紭鍖?*锛歚/provider` 浼氭竻鏅拌鏄庡綋鍓?Runtime 鐨勪緵搴斿晢绠＄悊鏂瑰紡锛宍/model` 鍜?`/mode` 鍙敤浜庢煡鐪嬫垨鍒囨崲褰撳墠 Runtime 鏀寔鐨勯€夐」
- **鏃ュ織浣撶Н浼樺寲**锛氭祦寮忚緭鍑哄拰闀垮唴瀹规棩蹇楁洿绱у噾锛屾帓鏌ラ棶棰樻椂鑳戒繚鐣欏叧閿俊鎭苟鍑忓皯鍐椾綑鍒峰睆

### Fixed
- **Codex Bot 妯″瀷涓茬嚎**锛氬伐浣滃尯鍒囧埌 Codex 鍚庯紝寰俊绛?IM Bot 涓嶄細鍐嶆妸鍐呯疆妯″瀷浼犵粰 Codex 瀵艰嚧璇锋眰澶辫触
- **澶栭儴 Runtime 鍚庡彴浠诲姟涓€鑷存€?*锛欳odex 涓?Claude Code CLI 鍦?IM銆佸績璺冲拰瀹氭椂浠诲姟鍏ュ彛涓嬩細浣跨敤涓€鑷寸殑 Runtime 閰嶇疆涓庢潈闄愮瓥鐣?
- **浠诲姟鍒楄〃鍒锋柊涓€鑷存€?*锛氭渶杩戜换鍔″拰鍚庡彴浠诲姟鐘舵€佸埛鏂版洿绋冲畾锛岄檷浣庝换鍔＄姸鎬佷笌瀹為檯浼氳瘽涓嶄竴鑷寸殑鎯呭喌

---

## [0.1.63] - 2026-04-10

### Improved
- **Codex 宸ュ叿缁撴灉灞曠ず**锛氫娇鐢?Codex Runtime 鏃讹紝Bash/缂栬緫/鎼滅储绛夊伐鍏疯皟鐢ㄧ幇鍦ㄤ細鏄剧ず鏇村畬鏁寸殑杩囩▼涓庣粨鏋滐紝鍛戒护杈撳嚭闃呰浣撻獙鏇存帴杩戠粓绔?
- **Bash 鍗＄墖鏍峰紡缁熶竴**锛氬閮?Runtime 鐨?Bash 宸ュ叿杈撳叆鍜岃緭鍑虹粺涓€涓虹粓绔牱寮忥紝鏌ョ湅鍛戒护涓庣粨鏋滄洿鐩磋

### Fixed
- **Claude 鍒囨崲鎻愮ず淇**锛氬垏鎹㈡ā鍨嬫椂鐨勨€滈渶鏂板紑浼氳瘽鈥濇彁绀哄彧浼氬湪鐪熸闇€瑕佺殑 Anthropic 浼氳瘽鍦烘櫙鍑虹幇锛屼笉鍐嶅湪 Anthropic/OpenAI 鍏煎鍗忚涔嬮棿璇脊
- **Claude 鍘嗗彶绛惧悕淇濇姢琛ラ綈**锛氬垏鎹㈠埌鍙楃鍚嶅巻鍙茬害鏉熺殑 Claude 浼氳瘽鏃讹紝妗岄潰绔€丆hannel 绛変笉鍚屽叆鍙ｇ幇鍦ㄩ兘浼氫竴鑷村湴瀹夊叏澶勭悊鍘嗗彶璁板綍
- **鏈€杩戜换鍔℃仮澶嶇┖鐧?*锛氫娇鐢?Codex 鎴?Claude Code CLI 鏃讹紝AI 鍦ㄥ悗鍙扮户缁墽琛屾湡闂翠粠鏈€杩戜换鍔￠噸鏂版墦寮€浼氳瘽锛屼笉浼氬啀鍏堢湅鍒扮┖鐧介〉
- **Codex 棣栨潯鐭洖澶嶄笉鍐嶄涪澶?*锛欳odex 杩斿洖寰堢煭鐨勬枃鏈洖澶嶆椂锛岃亰澶╅〉涓嶄細鍐嶅嚭鐜版秷鎭凡淇濆瓨浣嗙晫闈㈡樉绀虹┖鐧界殑鎯呭喌

---

## [0.1.62] - 2026-04-10

### Added
- **鏃ュ織闈㈡澘鎼滅储**锛氣寴F 鎵撳紑鎼滅储锛屽叧閿瘝楂樹寒 + 涓婁笅璺宠浆锛屽揩閫熷畾浣嶉棶棰樻棩蹇?

### Improved
- **澶栭儴 Runtime 鏃ュ織璇婃柇**锛欳laude Code CLI 鍜?Codex CLI 鐨勬棩蹇楀鍔犲畬鏁村弬鏁帮紙妯″瀷銆佸伐鍏枫€乼oken 鐢ㄩ噺绛夛級锛屾帓鏌ラ棶棰樹笉鍐嶉渶瑕佺寽娴?
- **Runtime 鍒囨崲绋冲畾鎬?*锛氬垏鎹?Runtime 鍚庢棫浼氳瘽涓嶅啀閿欒灏濊瘯鎭㈠锛屽凡鏈変細璇濆缁堜娇鐢ㄥ垱寤烘椂鐨?Runtime

### Fixed
- **鐭洖澶嶇┖鐧介棶棰?*锛氫娇鐢?Claude Code CLI 鏃讹紝AI 绠€鐭洖澶嶏紙濡傛暟瀛﹁绠楋級鍋跺皵鏄剧ず绌虹櫧锛岀幇宸蹭慨澶?
- **Windows 棰戠箒宕╂簝**锛歐indows 鐢ㄦ埛缂栬緫閰嶇疆鏂囦欢鍚庡簲鐢ㄥ弽澶嶅穿婧冿紙UTF-8 BOM 瀵艰嚧锛夛紝鐜板凡鑷姩鍏煎
- **澶栭儴 Runtime 榛樿妯″瀷**锛氭ā鍨嬮€夋嫨鍣ㄦ樉绀虹殑榛樿妯″瀷锛堝 gpt-5.4锛夋湭瀹為檯浼犻€掔粰 Runtime锛岀幇宸蹭慨澶?
- **macOS 澶栭儴 CLI 妫€娴?*锛氫粠 Finder 鍚姩鏃讹紝NVM/fnm 瀹夎鐨?claude/codex CLI 妫€娴嬩笉鍒帮紝鐜板凡淇

### Security
- **璺緞閬嶅巻闃叉姢**锛氬伐浣滃尯鏂囦欢璇诲啓鎺ュ彛澧炲姞璺緞楠岃瘉锛岄樆姝㈣闂郴缁熸晱鎰熺洰褰?
- **XSS 闃叉姢鍔犲己**锛欰I 鍥炲涓殑 HTML 棰勮浣跨敤 DOMParser 鏇夸唬姝ｅ垯娓呯悊锛孧ermaid 鍥捐〃鍚敤 strict 瀹夊叏妯″紡
- **OAuth 瀹夊叏**锛歍oken 绔偣寮哄埗 HTTPS锛坙ocalhost 闄ゅ锛夛紝鎾ら攢鎺堟潈鏃跺皾璇曟湇鍔＄ token 鎾ら攢

---

## [0.1.61] - 2026-04-09

### Added
- **澶栭儴 Runtime 鍥剧墖鏀寔**锛氫娇鐢?Claude Code CLI 鎴?Codex CLI 鏃讹紝鐜板湪鍙互鍙戦€佸浘鐗囩粰 AI锛屼笉鍐嶆彁绀?娌℃湁闄勫甫鍥剧墖"
- **涓夋柟渚涘簲鍟嗗伐鍏锋埅鍥句繚瀛?*锛氫娇鐢?DeepSeek/Gemini 绛変笁鏂逛緵搴斿晢鏃讹紝MCP 宸ュ叿杩斿洖鐨勬埅鍥?鍥剧墖涓嶅啀涓㈠け锛岃嚜鍔ㄤ繚瀛樺埌宸ヤ綔鍖哄苟鍛婄煡 AI 璺緞

### Improved
- **AI 鍥炲鎺掔増浼樺寲**锛歁arkdown 娓叉煋鍏ㄩ潰瀵归綈璁捐瑙勮寖 鈥?鏍囬琛岄珮銆佹钀介棿璺濄€佷唬鐮侀厤鑹层€佽〃鏍兼牱寮忋€佹湁搴忓垪琛ㄥ簭鍙凤紝闀挎枃闃呰鏇磋垝閫?
- **宸ヤ綔鍖烘枃浠剁洰褰曠粺涓€**锛欸emini 鐢熸垚鍥剧墖銆乀TS 闊抽銆佸伐鍏锋埅鍥剧瓑鎵€鏈?AI 鐢熸垚鐨勬枃浠剁粺涓€鏀惧湪 `hamuna_files/` 鐩綍涓嬶紝涓嶅啀鏁ｈ惤鍦ㄥ涓《绾х洰褰?
- **閿欒鎻愮ず浼樺寲**锛欰PI 涓存椂寮傚父锛堥檺娴?閲嶈瘯锛変笉鍐嶅脊鍑虹孩鑹查敊璇í骞咃紝鍙湁鐪熸澶辫触鏃舵墠鎻愮ず

### Fixed
- **鍒囨崲 Runtime 鍚庢棤闄愬脊绐?*锛氬垏鎹㈠埌 Claude Code/Codex Runtime 鍚庡彂閫佹秷鎭紝鍙嶅寮瑰嚭"姝や細璇濈敱鍏朵粬 Runtime 鍒涘缓"瀵硅瘽妗嗗苟涓嶆柇寮€鏂?Tab
- **澶栭儴 Runtime 妫€娴嬪け璐?*锛氫粠 Finder 鍚姩搴旂敤鏃讹紝鍥犵郴缁?PATH 缂哄皯 Homebrew 璺緞瀵艰嚧妫€娴嬩笉鍒板凡瀹夎鐨?Claude Code CLI 鍜?Codex CLI
- **Markdown HTML 瀹夊叏鍔犲浐**锛欰I 鍥炲涓殑 raw HTML 鐜板湪缁忚繃娓呯悊杩囨护锛岄槻姝㈡綔鍦ㄧ殑鑴氭湰娉ㄥ叆椋庨櫓

---

## [0.1.60] - 2026-04-07

### Added
- **澶?Agent Runtime 鏀寔锛堝疄楠屽锛?*锛氶櫎鍐呯疆 Claude Agent SDK 澶栵紝鍙帴鍏?Claude Code CLI 鍜?OpenAI Codex 浣滀负 AI 杩愯鏃躲€傚湪銆屽叧浜?鈫?瀹為獙瀹ゃ€嶄腑寮€鍚悗锛屾瘡涓伐浣滃尯鍙嫭绔嬮€夋嫨 Runtime
- **MCP OAuth 璁よ瘉**锛歁CP 宸ュ叿鏀寔 OAuth 鎺堟潈娴佺▼锛岃缃〉鑷姩妫€娴嬮渶瑕佽璇佺殑宸ュ叿骞跺紩瀵煎畬鎴愭巿鏉?

### Improved
- **鑷畾涔変緵搴斿晢妯″瀷杈撳叆**锛氭坊鍔犳ā鍨嬫椂鏂板銆?銆嶆寜閽紝闄ゅ洖杞﹀澶氫竴绉嶆坊鍔犳柟寮?
- **瀛?Agent 璁剧疆闈㈡澘**锛氭ā鍨嬪拰鏉冮檺閫夋嫨鍣ㄦ敼涓鸿嚜瀹氫箟涓嬫媺妗嗭紝Skills 杈撳叆鏀寔浠庡彲鐢ㄥ垪琛ㄩ€夋嫨
- **鍚姩椤?Runtime 閫傞厤**锛氬伐浣滃尯閰嶇疆浜嗗閮?Runtime 鏃讹紝鍚姩椤佃緭鍏ユ爮鑷姩鏄剧ず瀵瑰簲 Runtime 鐨勬ā鍨嬪拰鏉冮檺閫夐」
- **涓夋柟渚涘簲鍟嗗垏鎹繚鎶?*锛氫粠涓夋柟渚涘簲鍟嗗垏鎹㈠埌 Anthropic 鍘熺敓鏃讹紝寮圭獥纭骞舵柊寮€ Tab锛岄伩鍏嶅巻鍙叉秷鎭笉鍏煎

### Fixed
- **AI 鎬濊€冪姸鎬佸崱浣?*锛欰I 鎬濊€冩寚绀哄櫒鍙兘鍗′綇鏁板崄鍒嗛挓涓嶆秷澶憋紙瀹為檯鍚庡彴宸插畬鎴愶級銆備慨澶嶄簡瀛?Agent 鎬濊€冨潡鏈纭叧闂€乼urn 杈圭晫閬楁紡娓呯悊绛夊涓牴鍥?
- **QR 鐧诲綍绌虹櫧椤?*锛歄penClaw 鎻掍欢鎵爜鐧诲綍鏃讹紝wizard 姝ラ鍐茬獊瀵艰嚧椤甸潰绌虹櫧
- **涓夋柟渚涘簲鍟嗘€濊€冪鍚嶆薄鏌?*锛氫娇鐢?Gemini 绛夋€濊€冩ā鍨嬫椂锛岀鍚嶅瓧娈垫薄鏌?SDK 鍘嗗彶瀵艰嚧鍚庣画璇锋眰鎶ラ敊

---

## [0.1.59] - 2026-04-04

### Added
- **鍐呭祵娴忚鍣?*锛欳hat 鍒嗗睆鏂板缃戦〉棰勮闈㈡澘锛孉I 娑堟伅涓殑閾炬帴鍜?HTML 鏂囦欢浼樺厛鍦ㄥ簲鐢ㄥ唴鎵撳紑銆傛敮鎸佸墠杩?鍚庨€€/鍒锋柊銆佸湴鍧€鏍忕紪杈戝鑸€佸湪绯荤粺娴忚鍣ㄤ腑鎵撳紑
- **HTML 瀹炴椂棰勮**锛氱偣鍑诲伐浣滃尯 .html 鏂囦欢鐩存帴娓叉煋棰勮锛屽伐鍏锋爮涓€閿垏鎹€岀紪杈戞簮鐮?鈫?缃戦〉棰勮銆嶏紝缂栬緫鑷姩淇濆瓨鍚庨瑙堝悓姝ュ埛鏂?
- **妯″瀷绠＄悊闈㈡澘**锛氫緵搴斿晢璁剧疆鏂板缁熶竴妯″瀷绠＄悊鍏ュ彛锛屾敮鎸佷粠 API 鑷姩鍙戠幇鍙敤妯″瀷銆佽缃閫夋ā鍨嬨€佸垹闄?娣诲姞妯″瀷
- **宸ヤ綔鍖轰娇鐢ㄦ寚鍗?*锛氭敮鎸?INTRODUCTION.md 鏂囦欢锛屾柊寤哄璇濇椂鑷姩灞曠ず Agent 浣跨敤璇存槑
- **缇よ亰鏅鸿兘鍥炲**锛氱兢鑱婃秷鎭敞鍏ュ彂閫佽€呫€佹椂闂存埑銆丂鎻愬強鏍囪锛孉I 鑳藉尯鍒嗗浜哄璇濆苟鎸夐渶鍥炲
- **鏂囦欢鏍戞嫋鎷藉垎鏍?*锛氬伐浣滃尯鏂囦欢鏍戜笌 Agent 鑳藉姏闈㈡澘鏀寔涓婁笅鎷栨嫿璋冩暣姣斾緥

### Improved
- **Cmd+W 灞傜骇鍏抽棴**锛氬叧闂揩鎹烽敭鎸夊眰绾ч€掕繘锛堝脊绐?鈫?鍒嗗睆闈㈡澘 鈫?鏍囩椤?鈫?鍚姩椤碉級锛屼笉鍐嶆剰澶栭€€鍑虹▼搴?
- **寮圭獥浜や簰浼樺寲**锛氭墍鏈夊脊绐楅伄缃╁眰鏀圭敤 mouseDown 鍏抽棴锛岄槻姝㈤€変腑鏂囧瓧鎷栨嫿鍒板閮ㄦ椂鎰忓鍏抽棴闈㈡澘
- **鍚庡彴浠诲姟閫氱煡**锛氬悗鍙颁换鍔″畬鎴愬悗鍦ㄥ璇濅腑鎻掑叆鐘舵€佸崱鐗囷紝娑堥櫎 AI "鑷鑷瘽" 鐨勫洶鎯戞劅
- **Permission Mode 鍚屾**锛歅lan 妯″紡绛夋潈闄愬垏鎹㈠湪鍓嶅悗绔疄鏃跺悓姝ワ紝UI 寮€鍏冲缁堝弽鏄犲疄闄呯姸鎬?

### Fixed
- **MCP 宸ュ叿鍗℃**锛氬仠姝㈠搷搴斿悗 MCP 宸ュ叿鍙兘鎸傝捣闀胯揪 10 鍒嗛挓銆傜幇鍦?3 绉掑唴寮哄埗缁堟
- **椋炰功缇よ亰娑堟伅璺敱閿欒**锛氱兢鑱婂洖澶嶅彂閫佸埌绉佽亰銆佺兢娑堟伅琚瓥鐣ユ嫤鎴€佺兢缁勮嚜鍔ㄥ彂鐜伴噸澶嶇瓑绯诲垪闂
- **MCP 閰嶇疆鍔犺浇宕╂簝**锛歝onfig.json 涓暟缁勫瓧娈电被鍨嬪紓甯告椂涓嶅啀鎶?TypeError
- **OpenClaw 閫氶亾鍚嶇О**锛欱ot 鏄剧ず鍚嶆敼鐢?Agent 鍚嶇О鏇夸唬 npm 鍖呭悕
- **Thinking 璁℃椂鍣ㄦ硠婕?*锛氬巻鍙叉秷鎭殑鎬濊€冩椂闂存寚绀哄櫒涓嶅啀姘镐箙杩愯

---

## [0.1.58] - 2026-04-02

### Fixed
- **椋炰功 Bot 涓嶅洖澶?*锛氶涔?Bot 鏀跺埌娑堟伅鍚庢棤浠讳綍鍥炲锛岀敱涓婁竴鐗堜慨澶嶄紒寰椂寮曞叆鐨勫洖褰掗棶棰樺鑷?
- **Windows 鏇存柊澶辫触**锛氭洿鏂版垨鍗歌浇鏃跺洜 node.exe 鏂囦欢閿佸鑷村畨瑁呭櫒鎶ラ敊

---

## [0.1.57] - 2026-04-02

### Added
- **鍐呭祵缁堢**锛欳hat 椤甸潰鍙充晶鏂板鍒嗗睆缁堢锛屾棤闇€鍒囨崲绐楀彛鍗冲彲鎵ц鍛戒护銆傛敮鎸佹棩闂?澶滈棿涓婚鑷姩鍒囨崲銆乀ab 鍒囨崲鏃剁姸鎬佷繚鎸併€丼hell 閫€鍑鸿嚜鍔ㄦ竻鐞?
- **浠ｇ爜缂栬緫**锛氭枃浠堕瑙堟敮鎸佺洿鎺ョ紪杈戝苟鑷姩淇濆瓨锛屼綋楠屾帴杩?VSCode
- **浼佷笟寰俊 Bot**锛氭柊澧炰紒涓氬井淇℃笭閬擄紝鏀寔鎵爜鍜屾墜鍔ㄩ厤缃袱绉嶅垱寤烘柟寮?
- **鏇存柊杩涘害鍙鍖?*锛氬簲鐢ㄦ洿鏂颁笅杞芥椂鏄剧ず杩涘害鐧惧垎姣斿拰杩涘害鏉?
- **蹇€熸眰鍔?*锛欰I 鍑洪敊鏃讹紝閿欒妯箙鏂板銆屽彫鍞ゅ皬鍔╃悊銆嶆寜閽紝涓€閿烦杞瘖鏂?

### Improved
- **鏂囦欢棰勮鍗囩骇**锛氶瑙堝櫒浠?react-syntax-highlighter 鍗囩骇鑷?Monaco Editor锛岃娉曢珮浜洿鍑嗙‘锛屽ぇ鏂囦欢鎬ц兘鏇村ソ
- **浜や簰鍙嶉**锛氭墍鏈夋寜閽拰鍒楄〃椤圭偣鍑绘椂缁熶竴娣诲姞浜嗗井缂╁弽棣堝姩鏁?

### Fixed
- **搴旂敤鍐荤粨**锛氬揩閫熷垏鎹?Tab 鏃跺彲鑳借Е鍙戠鍙ｇ珵鎬佸鑷村簲鐢ㄥ崱姝绘渶闀?5 鍒嗛挓
- **MCP 宸ュ叿宕╂簝**锛氭坊鍔犱笌 SDK 淇濈暀鍚嶅悓鍚嶇殑 MCP 宸ュ叿锛堝 computer-use锛変細瀵艰嚧 session 鍙嶅宕╂簝閲嶅惎
- **浠ｇ悊鐜鑱旂綉**锛氫娇鐢ㄧ郴缁熶唬鐞嗘椂 MCP 瀛愯繘绋嬫棤娉曡闂綉缁?
- **渚涘簲鍟嗛獙璇?*锛氱鍩烘祦鍔ㄧ瓑渚涘簲鍟嗛獙璇佽秴鏃舵垨鎶?400 閿欒
- **浼佸井鎻掍欢宕╂簝**锛氫紒涓氬井淇℃彃浠跺洜 runtime 涓婁笅鏂囩己澶卞鑷存秷鎭敹鍙戝け璐?
- **SSE 閲嶈繛閲嶅**锛氶噸杩炲悗 AI 鎬濊€冭繃绋嬪唴瀹归噸澶嶆樉绀?
- **Windows 缁堢鏃犳硶浣跨敤**锛氬唴宓岀粓绔湪 Windows 涓婇檷绾у埌 cmd.exe锛屾墍鏈?Unix 椋庢牸鍛戒护锛坙s/pwd/clear 绛夛級鍧囨棤鏁堛€備慨澶?shell 妫€娴嬮摼鍔犲叆 PowerShell 5.1锛圵indows 鑷甫锛?
- **缁堢涓枃瀛椾綋**锛氱粓绔瓧浣撴爤缂哄皯涓枃瀛椾綋锛學indows 涓枃鏄剧ず涓哄畫浣撱€傝ˉ鍏?PingFang SC / Microsoft YaHei
- **缁堢鏍囬 Windows 璺緞**锛氭爣棰樻爮璺緞鍒嗗壊鏈鐞嗗弽鏂滄潬锛學indows 涓嬫樉绀轰负 `~/C:\full\path`

---

## [0.1.56] - 2026-03-30

### Added
- **鍒嗗睆鏂囦欢棰勮**锛氱偣鍑诲伐浣滃尯鏂囦欢鍦ㄥ彸渚у垎灞忔墦寮€棰勮锛堟敮鎸佷唬鐮侀珮浜€丮arkdown 娓叉煋銆佺紪杈戯級锛岄粯璁ゅ紑鍚紝鍙湪璁剧疆涓叧闂?
- **鐩綍鏍戝惛椤?*锛氭繁搴︽祻瑙堟枃浠舵椂锛岀埗鐩綍鍥哄畾鍦ㄩ《閮ㄦ樉绀猴紙鏈€澶?3 灞傦級锛岀偣鍑诲彲鏀惰捣
- **宸ヤ綔鍖烘偓娴ā寮?*锛氱獎灞忔垨鍒嗗睆鏃讹紝宸ヤ綔鍖烘枃浠跺垪琛ㄥ彉涓哄彸渚ф偓娴娊灞夛紝涓嶅啀鎸ゅ帇瀵硅瘽鍖哄煙

### Improved
- **鍋滄鎸夐挳鍝嶅簲鎻愰€?*锛氫粠鏈€鎱?25 绉掔缉鐭埌 5 绉掞紝MCP 宸ュ叿鍗℃鏃朵篃鑳藉彲闈犵粓姝?
- **椋炰功鎻掍欢宸ュ叿瀹屾暣鎬?*锛氫慨澶?OAuth 鎺堟潈澶辫触瀵艰嚧 19/34 涓伐鍏疯闈欓粯杩囨护鐨勯棶棰?
- **鍏ㄥ睆棰勮鍔犲**锛氭枃浠堕瑙堝脊绐楁樉绀洪潰绉澶э紝鍑忓皯涓や晶绌虹櫧
- **鍙充笂瑙掑叆鍙?*锛氥€屽弽棣堛€嶆敼涓恒€屽皬鍔╃悊銆嶏紝鏇磋创鍚堜骇鍝佸畾浣?

### Fixed
- **MCP 宸ュ叿璋冪敤姘镐箙鎸傝捣**锛歅laywright 绛?MCP 宸ュ叿鏃犲搷搴旀椂锛?0 鍒嗛挓鍚庤嚜鍔ㄧ粓姝㈠苟鎻愮ず鐢ㄦ埛閲嶈瘯锛孲top 鎸夐挳涔熻兘鍙潬鎭㈠浼氳瘽
- **绗笁鏂逛緵搴斿晢鎶ラ敊**锛氱鍩烘祦鍔ㄧ瓑 Anthropic 鍗忚渚涘簲鍟嗗洜 thinking 鍙傛暟涓嶅吋瀹瑰鑷?400 閿欒

---

## [0.1.55] - 2026-03-29

### Added
- **Generative UI**锛欰I 鍙互鍦ㄥ璇濅腑鐢熸垚浜や簰寮忓彲瑙嗗寲缁勪欢锛堝浘琛ㄣ€佽〃鍗曘€佷华琛ㄧ洏绛夛級锛屾敮鎸佹祦寮忔覆鏌擄紝瀵硅瘽鍗冲簲鐢?
- **MCP 宸ュ叿鍚嶇О浼樺寲**锛氬伐鍏峰垪琛ㄦ樉绀烘潵婧?MCP 鏈嶅姟鍚嶇О鍜屽僵鑹插浘鏍囷紝涓€鐪煎尯鍒嗗伐鍏峰綊灞?

### Improved
- **Widget 娓叉煋浣撻獙**锛氶鏋跺睆 shimmer 鍔ㄧ敾 + 鍩轰簬瀹為檯楂樺害鐨勬櫤鑳藉睍寮€锛屾秷闄ゅ姞杞借烦鍔?
- **瀹氭椂浠诲姟绠＄悊**锛欰gent 璁剧疆椤靛彧鏄剧ず娲昏穬浠诲姟骞舵寜鏃堕棿鍊掑簭锛汱auncher 鐐瑰嚮鎵ц鍘嗗彶鍙洿鎺ヨ烦杞埌瀵瑰簲瀵硅瘽

### Fixed
- **瀵硅瘽鍘嗗彶涓㈠け**锛歊ewind锛堟椂闂村洖婧級鍚庝骇鐢熺殑鏂板璇濅笉浼氬嚭鐜板湪鍘嗗彶鍒楄〃锛屽嵆浣挎墜鍔ㄥ懡鍚嶄篃鎵句笉鍒般€傚悓鏃跺姞鍥轰簡鍘嗗彶绱㈠紩鏂囦欢鐨勫啓鍏ュ畨鍏ㄦ€э紝闃叉寮傚父涓柇瀵艰嚧鏁版嵁涓㈠け
- **搴旂敤鍚姩闂柇**锛歐indows 涓婂惎鍔ㄦ椂鍋ュ悍妫€鏌ヨ繃浜庢縺杩涳紝璇垽姝ｅ湪鍒濆鍖栫殑鍚庡彴鏈嶅姟涓哄紓甯稿苟寮哄埗閲嶅惎锛屽鑷寸煭鏆傜殑鍔熻兘涓嶅彲鐢?

---

## [0.1.54] - 2026-03-28

### Added
- **瀹氭椂浠诲姟缁撴灉鎶曢€掑埌 IM**锛氭闈㈢鍒涘缓鐨勫畾鏃朵换鍔℃墽琛屽畬鎴愬悗锛屽彲灏嗙粨鏋滆嚜鍔ㄥ彂閫佸埌椋炰功銆佸井淇＄瓑 IM 娓犻亾锛屼笉鍐嶉渶瑕佹墦寮€瀹㈡埛绔煡鐪?
- **鏃犻檺寰幆浠诲姟**锛氭柊澧?Ralph Loop 妯″紡 鈥?浠诲姟瀹屾垚鍚庤嚜鍔ㄨЕ鍙戜笅涓€娆℃墽琛岋紝澶辫触鏃惰嚜鍔ㄩ€€閬跨瓑寰咃紝閫傚悎闇€瑕佹寔缁繍琛岀殑鍦烘櫙
- **鏂囨湰閫変腑鎿嶄綔**锛氶€変腑 AI 鍥炲涓殑鏂囧瓧锛屽脊鍑恒€屽紩鐢ㄣ€嶅拰銆屾繁鍏ヨ璁层€嶅揩鎹锋搷浣?
- **瀵硅瘽瀵煎嚭**锛氬巻鍙茶褰曚腑鏀寔灏嗕换鎰忓璇濆鍑轰负 Markdown 鏂囦欢
- **IM 鍗虫椂鍙嶉**锛欼M Bot 鏀跺埌娑堟伅鍚庣珛鍗虫樉绀恒€屾€濊€冧腑鈥︺€嶆彁绀猴紝鐢ㄦ埛涓嶅啀闈㈠闀挎椂闂寸殑绌虹櫧绛夊緟
- **绯荤粺娑堟伅鏍囪**锛氬璇濅腑鏉ヨ嚜瀹氭椂浠诲姟鍜屽績璺崇殑绯荤粺娑堟伅浼氭樉绀烘潵婧愭爣绛撅紝渚夸簬鍖哄垎
- **瓒呴暱娑堟伅鎶樺彔**锛氳繃闀跨殑鐢ㄦ埛娑堟伅鑷姩鎶樺彔锛岀偣鍑诲嵆鍙睍寮€鏌ョ湅瀹屾暣鍐呭

### Improved
- **Claude Agent SDK 鍗囩骇鑷?0.2.84**
- **缃戠粶浠ｇ悊**锛氭湭閰嶇疆浠ｇ悊鏃惰嚜鍔ㄧ户鎵跨郴缁熺綉缁滆缃紙濡?Clash 鍏ㄥ眬浠ｇ悊锛夛紝涓嶅啀寮哄埗鐩磋繛
- **鐩綍鏍戝埛鏂?*锛氭枃浠跺彉鍖栧疄鏃舵帹閫佹洿鏂帮紝涓嶅啀渚濊禆 2 鍒嗛挓杞
- **MCP 鐜鍙橀噺**锛氭敮鎸佸悓鏃跺～鍐欏彉閲忓悕鍜屽€煎悗涓€姝ユ坊鍔狅紝澧炲姞閲嶅妫€娴?
- **OpenClaw 鎻掍欢鍏煎**锛氬叏閲忚鐩?SDK 154 涓瓙妯″潡锛岀ぞ鍖烘彃浠朵笉鍐嶅洜缂哄皯妯″潡鑰屽穿婧?

### Fixed
- **鏃堕棿鍥炴函澶辫触鍚?UI 涓嶅洖婊?*锛氬悗绔洖婧け璐ユ椂鍓嶇娑堟伅鍒楄〃鎭㈠鍒板洖婧墠鐘舵€?
- **鏂板缓 IM Bot 鎶ャ€屾ā鍨嬩笉鍙敤銆?*锛氶娆″惎鍔ㄦ椂缂哄皯榛樿渚涘簲鍟嗛厤缃?
- **Agent 椤甸潰瀹氭椂浠诲姟涓嶆樉绀?*锛氭闈㈢鍒涘缓鐨勪换鍔″湪 Agent 璁剧疆椤垫棤娉曠湅鍒?
- **MCP 宸ュ叿閰嶇疆閿欒瀵艰嚧鍏ㄩ儴 MCP 涓嶅彲鐢?*锛氬崟涓?MCP 閰嶇疆鍑洪敊涓嶅啀褰卞搷鍏朵粬宸ュ叿
- **AI 涓嶇煡閬撳綋鍓嶆椂闂?*锛氱郴缁熸彁绀鸿瘝寮曞 AI 涓诲姩鑾峰彇鏃堕棿淇℃伅

---

## [0.1.53] - 2026-03-26

### Added
- **涓夋柟渚涘簲鍟嗗瓙 Agent 妯″瀷鍒悕鏄犲皠**锛氶€氳繃 `ANTHROPIC_DEFAULT_SONNET/OPUS/HAIKU_MODEL` 鐜鍙橀噺 + OpenAI Bridge `modelMapping`锛屽瓙 Agent 鎸囧畾 `model: "sonnet"` 鏃惰嚜鍔ㄦ槧灏勫埌渚涘簲鍟嗘ā鍨嬶紙濡?`deepseek-chat`锛夛紝涓嶅啀鍙戦€?raw `claude-*` 瀵艰嚧鍗′綇
- **OpenClaw plugin shim 鍗囩骇鑷?3.22 鍏煎绾у埆**锛氭柊澧?`channel-config-schema`銆乣channel-contract`銆乣command-auth`銆乣core`銆乣infra-runtime`銆乣plugin-entry`銆乣text-runtime` 7 涓?shim 妯″潡锛岃В鍐冲井淇℃彃浠?v2.0.1 鍚姩 crash
- **SSE Last-Value Cache**锛氭柊瀹㈡埛绔繛鎺?SSE 鏃剁珛鍗?replay 缂撳瓨鐨?`chat:status`锛孴ab 涓€旀帴鍏?IM 杩愯涓殑 session 涓嶅啀鐭殏闂繃 idle 鐘舵€?
- **Boot Banner**锛氬簲鐢ㄥ惎鍔ㄥ拰 Sidecar 鍒涘缓鏃惰緭鍑?`[boot]` 鍗曡鑷淇℃伅锛堢増鏈?OS/Provider/MCP/Agent/Cron 鏁伴噺锛夛紝`grep '[boot]'` 鍗冲彲鑾峰彇瀹屾暣鐜
- **`system_binary` 妯″潡**锛氶泦涓郴缁熷伐鍏锋煡鎵撅紙taskkill/pgrep/wmic锛夛紝pit-of-success 妯″紡

### Improved
- **缁熶竴鏃ュ織闄嶅櫔**锛歋SE 娴佸紡浜嬩欢闈欓粯銆丠ealth Check 闈欓粯銆丠TTP 璺敱楂橀璺緞闈欓粯銆丼DK message 鍘婚噸锛堟憳瑕佹浛浠ｅ畬鏁?JSON锛夈€乥un-out 褰诲簳鍘婚噸锛圔un logger 鍒濆鍖栧悗鍋滄 stdout 鎹曡幏锛夛紝鏃ュ織淇″櫔姣斾粠 36% 鈫?~85%
- **鎻掍欢鍒锋柊骞惰**锛氬涓?Bot 鍒锋柊鎸夐挳鍙悓鏃剁偣鍑伙紝浜掍笉褰卞搷
- **渚涘簲鍟嗚缃?UI**锛歚maxOutputTokensParamName` 鏀圭敤 Select 涓嬫媺锛涘師鐢?select 鏇挎崲涓?CustomSelect 缁熶竴璁捐绯荤粺

### Fixed
- **Rewind 姝婚攣**锛歚forceAbortCurrentTurnAndRecover` 涓嶅啀 eager pre-warm锛屾秷闄?`await sessionTerminationPromise` 姘镐箙闃诲锛涙墍鏈?6 澶?await 鍔?10 绉掕秴鏃跺厹搴?
- **Rewind 澶卞繂**锛歚startStreamingSession` 鐨?`currentSessionUuids.clear()` 鏀逛负浠呴潪 resume session 鎵ц锛屽叧闂?Tab 閲嶅紑鍚?rewind 淇濈暀涓婁笅鏂?
- **IM Bot / Cron "Not logged in"**锛歱it-of-success 鏋舵瀯淇锛岃闃呮ā寮?Sidecar 涓嶅啀璇敞鍏ヤ笁鏂?Provider 鐜
- **鑷畾涔変緵搴斿晢 modelAliases 榛樿鍊?*锛氭棤閰嶇疆鏃惰嚜鍔ㄧ敤 `primaryModel` 鍏滃簳
- **鏃х増鍐呯疆椋炰功鍏ュ彛闅愯棌**锛氳亰澶╂満鍣ㄤ汉 Bot 椤甸潰绉婚櫎鏃х増椋炰功鍗＄墖锛堝凡琚?OpenClaw 瀹樻柟鎻掍欢鏇夸唬锛?
- **鎻掍欢鏇存柊 icon 闂儊**锛氬埛鏂版椂淇濇寔骞冲彴 icon 涓嶅彉锛屼粎棣栨瀹夎鏄剧ず loading
- **Agent 宸ュ叿鏍峰紡**锛氬鐢?Task 瀛?Agent 鏍峰紡锛屾樉绀?`subagent_type` + `description`

---

## [0.1.52] - 2026-03-24

### Added
- **OpenAI Bridge `maxOutputTokensParamName` 閰嶇疆**锛氱敤鎴峰彲閫?`max_tokens`锛堥粯璁わ紝鍏煎 DeepSeek/Qwen 绛夛級銆乣max_completion_tokens`锛圤penAI o1/o3/GPT-5銆乿LLM锛夈€乣max_output_tokens`锛圧esponses API锛夛紝UI 鏀逛负鎺ュ彛鏍煎紡 + key-value 鑱斿姩褰㈠紡
- **Bridge `supports_edit` 鑳藉姏鑷€傚簲**锛氫粠 Plugin `/capabilities` 鎺ュ彛璇诲彇 `edit` 鑳藉姏锛屼笉鏀寔缂栬緫鐨勬彃浠讹紙濡傚井淇★級鑷姩璺宠繃 draft+edit 娴佺▼锛屼竴娆℃€у彂閫佸畬鏁存秷鎭?
- **鍗曞疄渚?PID lock file**锛歚~/.hamuna/app.lock` 闃叉 macOS 鑷姩閲嶅惎瀵艰嚧鐢熶骇鐗堜笌 debug 鐗堝弻瀹炰緥鍐茬獊
- **`app_dirs` 妯″潡**锛氶泦涓鐞嗘暟鎹洰褰曡矾寰?`hamuna_data_dir()`锛岄鐣欐湭鏉?dev/prod 闅旂鎵╁睍鐐?

### Fixed
- **OpenAI Bridge 鍏煎鎬?*锛氫笉鍐嶉粯璁よ浆鍙?`max_tokens`/`temperature`/`top_p`/`stop`锛岃В鍐?OpenAI 鎺ㄧ悊妯″瀷锛坥1/o3/GPT-5锛夎繑鍥?400 鐨勯棶棰?
- **寰俊 Bot 闀挎枃涓㈠け**锛歠inalize 妫€娴嬪埌 501 鏃跺彂閫佸畬鏁存秷鎭浛浠ｉ潤榛樹涪寮冿紝鐢ㄦ埛涓嶅啀鍙湅鍒板墠 50 瀛楃
- **Session Sidecar SSE 鑷姩鎭㈠**锛氱郴缁熶紤鐪?crash 鍚?Tab 涓嶅啀姘镐箙 loading
- **瀹氭椂浠诲姟"浠呬竴娆?妯″紡鏄剧ず閿欒**锛歋tatusBar/Overlay 鏈 schedule 瀛楁瀵艰嚧鏄剧ず涓?姣?30 鍒嗛挓"
- **椋炰功 Bot 杈撳嚭涓柇**锛歚capabilities.edit` 浠?`editMessage` 鍑芥暟瀛樺湪鎬ф帹瀵硷紝椋炰功涓嶅啀琚鍒や负涓嶆敮鎸佺紪杈?
- **鏃堕棿鍥炴函涓㈠け Session 涓婁笅鏂?*锛氫粠纾佺洏娑堟伅绉嶅瓙濉厖 `currentSessionUuids`锛宲re-warm 绐楀彛鏈?rewind 涓嶅啀鍒涘缓绌?session

---

## [0.1.51] - 2026-03-24

### Added
- **MCP OAuth 瑙勮寖瀹屾暣瀹炵幇**锛氶浂閰嶇疆鎺堟潈 + Token 鐢熷懡鍛ㄦ湡绠＄悊锛堝彂鐜般€佹敞鍐屻€丳KCE 鎺堟潈銆佸埛鏂般€佹挙閿€锛夛紝鏀寔 OAuth 2.1 淇濇姢鐨勮繙绋?MCP Server
- **娴忚鍣ㄥ苟鍙戦殧绂?*锛歅laywright isolated 妯″紡 + storage-state 鎸佷箙鍖栵紝澶?Session 鐙珛 cookie/鐧诲綍鎬?
- **CLI 妯″紡**锛歍auri 浜岃繘鍒舵敮鎸?CLI 鍙傛暟锛坄hamuna --help/status/mcp/model/cron/plugin`锛夛紝淇 Issue #43 鎵€鏈夊瓙鍛戒护鏃犺緭鍑?
- **Admin API 瀹屾暣鎬цˉ榻?*锛氬畾鏃朵换鍔★紙cron锛? 涓矾鐢便€丱penClaw 鎻掍欢绠＄悊 3 涓矾鐢便€丄gent 杩愯鏃剁姸鎬併€佺増鏈俊鎭€斺€擟LI 绠＄悊閫氶亾涓?GUI 瀵圭瓑瑕嗙洊
- **SDK shim 鍏ㄩ潰琛ラ綈**锛歰penclaw plugin-sdk 浠?5 涓?鈫?16 涓?shim 妯″潡锛岃鐩?lark 鎻掍欢鏂扮増鎵€鏈変緷璧?
- **娴忚鍣ㄦā寮忛€夋嫨鍣?*锛歅laywright 璁剧疆闈㈡澘鏀寔 isolated/persistent 妯″紡鍒囨崲 + cookie 绠＄悊 UI

### Improved
- **Helper 灏忓姪鐞嗗厓璁ょ煡鍗囩骇**锛欳LAUDE.md 鏂板绠＄悊閫氶亾鏋舵瀯鍥俱€丆LI 鑳藉姏鍩熻〃鏍笺€侀厤缃慨鏀圭敤 CLI 鍘熷垯锛泂elf-config/support skill 瑙﹀彂浼樺寲
- **鎻掍欢瀹夎 UI**锛欱ot 鍥炬爣瀹夎鏃朵繚鎸佺ǔ瀹氾紙鍗婇€忔槑 + 鍙犲姞 spinner锛夛紝涓嶅啀鏁翠釜鏇挎崲涓?loading

### Fixed
- **寰俊 Bot 鐭秷鎭噸澶嶅彂閫?*锛欱ridge finalize_message 瀵?501 Not Implemented 鐨?fallback 閲嶅彂闂锛屾敼涓虹粨鏋勫寲 status code 鍖归厤
- **鎻掍欢 restart 鍗′綇 3 鍒嗛挓**锛歨eartbeat 鎸?router 閿佽皟 ensure_sidecar 闃诲 shutdown锛屾敼涓?abort() 绔嬪嵆閲婃斁閿?
- **椋炰功鎻掍欢鍚姩澶辫触**锛歋DK shim 缂?channel-status + tool-send 绛夋ā鍧?+ exports 鐧藉悕鍗曟湭娉ㄥ唽
- **椋炰功缇よ亰鍘嗗彶涓㈠け**锛歳eply-history shim 鐨?buildPendingHistoryContextFromMap 鏈纭鎵橈紝recordPendingHistoryEntry 鏈 params.entry
- **Intel Mac Node.js 鏋舵瀯涓嶅尮閰?*锛氭瀯寤鸿剼鏈寜鐩爣鏋舵瀯涓嬭浇瀵瑰簲 Node.js
- **MCP OAuth 瀹夊叏淇**锛歍OCTOU 绔炴€併€乨ead code銆佺紦瀛樹竴鑷存€с€佸苟琛屽埛鏂?token
- **bridge-tools 璇姤 ERROR**锛氬井淇＄瓑涓嶆彁渚?MCP 宸ュ叿鐨勬彃浠讹紝鏃ュ織浠?warn 闄嶄负 log
- **ADMIN_AGENT_VERSION 鏈?bump**锛氭柊澧炵姝㈣鍒欌€斺€斾慨鏀?helper 鍚庡繀椤?bump 鐗堟湰

---

## [0.1.50] - 2026-03-23

### Added
- **Session Sidecar 鍋ュ悍鐩戞帶**锛?5 绉掗棿闅旀娴嬫鎺夌殑 Session Sidecar锛圱ab/Cron/IM锛夛紝鑷姩閲嶅惎骞朵繚鐣?owner 鍏宠仈锛宺ecovery queue 鏈哄埗纭繚閲嶅惎澶辫触鍚庝笉涓㈠け璺熻釜
- **Agent Channel 鍋ュ悍鐩戞帶**锛?0 绉掗棿闅旀娴?Error/Stopped 鐨?IM Bot Channel锛岃嚜鍔ㄤ粠纾佺洏閰嶇疆閲嶅缓锛屾敮鎸佹寚鏁伴€€閬匡紙30s鈫?00s锛夊拰 orphaned channel 閲嶈瘯
- **IM 鍙戦€佽瘖鏂棩蹇?*锛欱ridge adapter 4 涓彂閫佸嚱鏁?+ stream_to_im 鍏ㄩ摼璺害 50 澶勯潤榛?`let _ =` 鏀逛负甯︿笂涓嬫枃鐨?`ulog_warn` 鏃ュ織
- **QR 鐧诲綍鐘舵€佸睍绀?*锛欳hannel 璇︽儏椤?QR 鍖哄煙鍦ㄥ凡鐧诲綍鏃舵樉绀虹豢鐐?+ accountId + "閲嶆柊鎵爜"鎸夐挳

### Fixed
- **寰俊 QR 閲嶆柊鐧诲綍鍚庢秷鎭笉鍥炲**锛歴endText/sendMedia 闂寘鎹曡幏浜?loadPlugin() 鏃剁殑灞€閮?`account` 鍙橀噺锛孮R 閲嶇櫥褰曟洿鏂?`currentAccount` 鍚庨棴鍖呬粛鐢ㄦ棫 token锛屾敼涓哄紩鐢ㄦā鍧楃骇 `currentAccount`
- **寰俊鍥炬爣**锛氭浛鎹㈡墜缁?SVG 涓虹湡瀹炲井淇?App 鍦嗚鐭╁舰 PNG 鍥炬爣

---

## [0.1.49] - 2026-03-23

### Added
- **AgentConfig 閫氱敤鍖栨灦鏋?*锛氭瘡涓伐浣滃尯鑷姩鍒涘缓 basicAgent锛孉gentConfig 鎴愪负 model/provider/permissionMode/MCP 鐨勫崟涓€鏁版嵁婧愶紝Tab 杈撳叆鏍忎笌 Agent 璁剧疆闈㈡澘鍙屽悜鍚屾
- **Plugin Bridge 闄勪欢浼犻€?*锛氭敮鎸佸浘鐗?鏂囦欢/璇煶/瑙嗛鍦?IM 鍜?AI 涔嬮棿鍙屽悜浼犻€?
- **Self-Config CLI**锛氬唴缃?`hamuna` CLI 璁?AI Agent 閫氳繃 Bash 鑷富閰嶇疆 MCP/Model/Agent
- **QR 鎵爜鐧诲綍**锛欳hannel 璇︽儏椤垫敮鎸?QR 鎵爜鐧诲綍锛堝井淇＄瓑 OpenClaw 鎻掍欢锛?
- **Cron 璺?Channel 鎶曢€?*锛氭闈㈢鍒涘缓鐨勫畾鏃朵换鍔″彲鍙戦€佺粨鏋滃埌 IM Channel
- **Sidecar 鑷В鏋愭灦鏋?*锛氭秷闄?IM Bot 瀵圭墿鍖栬鍥剧殑渚濊禆锛孲idecar 鍚姩鏃惰嚜琛岃В鏋?AgentConfig
- **杩愯鏃?fallback 閾?*锛欱un/Node.js 姣忎釜鍦烘櫙澧炲姞绯荤粺绾у厹搴?
- **寰俊 OpenClaw 鎻掍欢鏀寔**锛歯pmSpec 娓呮礂 + SDK shim 琛ュ叏 + QR 鎵爜鐧诲綍

### Improved
- **Claude Agent SDK 鍗囩骇**锛?.2.45 鈫?0.2.80锛岄€傞厤鏂板姛鑳?
- **Node.js 杩愯鏃朵紭鍏堢骇缈昏浆**锛氱郴缁?Node.js 浼樺厛锛堢敤鎴风淮鎶ゃ€乶pm 鏇村彲闈狅級锛屽唴缃厹搴?
- **Helper 灏忓姪鎵嬪寮?*锛歴elf-config Skill 鑷姩鍚屾 + 琛屽姩浼樺厛鍘熷垯 + description 绮惧噯鍖?
- **model add/remove**锛氭敮鎸侀€氳繃 CLI 娣诲姞/鍒犻櫎鑷畾涔夋ā鍨嬩緵搴斿晢 + 瀹屾暣 mcp test/model verify

### Fixed
- **鍒犻櫎褰撳墠 session 鍚庢柇鑱?*锛歳esetSession 涓嶅啀娓呯┖ sessionId锛岄伩鍏?Tab 涓?Sidecar 澶辫仈
- **瀹夊叏淇锛坈ross-review锛?*锛氳矾寰勭┛瓒?+ 鍘熷瀷姹℃煋 + CLI flag 娉勬紡 + 6 椤瑰畨鍏ㄤ慨澶?
- **IM Bot 渚涘簲鍟嗚 Heartbeat 閲嶇疆**锛? 椤?provider 杩佺Щ淇
- **蹇冭烦璇姤 + 閿欒铻烘棆**锛欻EARTBEAT_OK 璇姤 + 杩炵画澶辫触鍚?IM 鏆傚仠閫氱煡
- **Rewind/Fork 淇**锛歎UID 鏍￠獙 + JSONL 鎸佷箙鍖栦笉鍚屾 + fork UUID 鏍￠獙璇垽
- **QR 鐧诲綍鍏ㄩ摼璺慨澶?*锛歴essionKey 閫忎紶銆丆SP 鍥剧墖绛栫暐銆佽秴鏃惰嚜鍔ㄩ噸璇曘€佸嚟璇佹寔涔呭寲
- **Plugin Bridge 鍗忚瀵归綈**锛歡ateway context 琛ュ叏 + isConfigured 绛惧悕淇 + MIME 绫诲瀷澶勭悊
- **宸ヤ綔鍖哄崱鐗?channel tag**锛氱粺涓€鐭悕绉版樉绀猴紝涓庢渶杩戜换鍔′竴鑷?
- **SDK 0.2.80 鍏煎**锛歟xports 闄愬埗瀵艰嚧 cli.js 瑙ｆ瀽澶辫触
- **椋炰功鐢ㄦ埛鍚?*锛氫紭鍏?nickname 鏄剧ず

### Security
- 璺緞绌胯秺闃叉姢銆佸師鍨嬫薄鏌撻槻鎶ゃ€丆LI flag 娉勬紡淇

### Hotfix
- **寰俊 Bot 鍥炲涓㈠け**锛歴tub dispatcher 绌哄嚱鏁拌璇垽涓虹湡瀹炲崗璁洖璋?+ mid-turn injection 鏃?imCallbackNulledDuringTurn 鏈噸缃鑷?SSE 浜嬩欢琚繃婊わ紙Windows 鐗规湁鏃跺簭瑙﹀彂锛?
- **Channel 宕╂簝鍚庢棤娉曢噸鍚?*锛欱ridge 杩涚▼姝讳骸鍚?channel 鏉＄洰鏈粠 HashMap 绉婚櫎锛宒edup 妫€鏌ヨ鍒や负 "already running"锛孍rror/Stopped 鐘舵€佺幇鍏佽閲嶅惎
- **寰俊鍚戝澶氫綑 BIND 鍙ｄ护**锛歈R 鐧诲綍鎻掍欢涓嶅啀鏄剧ず BindCodePanel锛屾浛鎹负"鎵爜鍗冲彲浣跨敤"鎻愮ず
- **Channel 璇︽儏椤靛凡缁戝畾鐢ㄦ埛涓虹┖**锛歈R 鐧诲綍 dmPolicy=open 涓嶉渶瑕佺櫧鍚嶅崟锛孶I 瀵归綈

---

## [0.1.46] - 2026-03-20

### Improved
- **鎻掍欢瀹夎鍏煎鎬?*锛歄penClaw 鎻掍欢瀹夎浠?Bun 鍒囨崲鍒板唴缃?Node.js (npm)锛岃В鍐?Windows 涓婇儴鍒?npm 鍖呭畨瑁呭け璐ョ殑闂銆侭un 淇濈暀涓?fallback
- **鍐呯疆 Node.js 鍗囩骇**锛歷22.16.0 鈫?v24.14.0 (鏈€鏂?LTS)锛屾敮鎸佽姹?node >=24 鐨?npm 鍖?
- **鏅鸿兘璧峰悕 prompt**锛氬鍔犳樉寮忕敓鎴愭寚浠わ紝闃叉妯″瀷杈撳嚭鍏冩寚浠わ紙濡?瀵硅瘽鏍囬搴旇鏄粈涔?锛変綔涓烘爣棰?

### Fixed
- **Fork 鎸夐挳娴佸紡涓嶅彲瑙?*锛歛ssistant 娑堟伅鐨?sdkUuid 鏈€氳繃 SSE 骞挎挱鍒板墠绔紝涓?`chat:message-sdk-uuid` 浜嬩欢鏈敞鍐?SSE 鐧藉悕鍗曞鑷村墠绔潤榛樹涪寮冦€傞€氳繃 message-complete 浜嬩欢鎹庡甫 sdkUuid 缁曡繃鍓嶅悗绔秷鎭?ID 涓嶅尮閰?
- **npm postinstall 澶辫触**锛氭彃浠跺畨瑁呮椂 npm 瀛愯繘绋嬬殑 PATH 鏈寘鍚唴缃?Node.js 鐩綍锛屽鑷?postinstall 鑴氭湰 `node: command not found`
- **Settings 椤甸潰 macOS 鏃犳硶婊氬姩**锛歠lex 琛屽竷灞€涓彸渚у唴瀹瑰尯缂哄皯鏄惧紡楂樺害澹版槑锛學ebKit 涓嶈Е鍙?overflow 婊氬姩
- **proxy 娉ㄥ叆閫昏緫閲嶅**锛氭彁鍙?`apply_proxy_env()` 鍏变韩鍑芥暟锛宐ridge spawn 鍜?npm install 缁熶竴浣跨敤

---

## [0.1.45] - 2026-03-20

### Added
- **Session Fork锛堜細璇濆垎鏀級**锛氫粠浠绘剰鍔╂墜娑堟伅鍒涘缓浼氳瘽鍒嗘敮锛岀被浼?git branch锛屽湪宸叉湁瀵硅瘽鐨勪换鎰忚妭鐐瑰垎鍙夊嚭鏂版柟鍚戯紝鍘熷璇濅笉鍙楀奖鍝?
- **娑堟伅鍒楄〃铏氭嫙鍖?*锛氫娇鐢?react-virtuoso 鏇夸唬骞抽摵娓叉煋锛屾敮鎸佷笂鐧捐疆闀垮璇濅笉鍗￠】锛岃嚜鍔ㄨ窡韪粴鍔?+ 鐢ㄦ埛婊氱搴曢儴鑷姩鍋滄璺熻釜
- **SOCKS5 浠ｇ悊鏀寔**锛氳嚜鍔ㄦ娴?socks5:// 浠ｇ悊骞跺惎鍔?HTTP-to-SOCKS5 bridge锛岃В鍐?Bun/Node.js 涓嶅師鐢熸敮鎸?SOCKS5 鐨勯棶棰?
- **MCP OAuth 2.0 鎺堟潈**锛氭敮鎸侀渶瑕?OAuth 鎺堟潈鐨?MCP Server锛岃嚜鍔ㄥ彂鐜般€佹巿鏉冪爜娴佺▼锛堝惈 PKCE锛夈€乀oken 鎸佷箙鍖栦笌鑷姩鍒锋柊
- **Bridge 缇よ亰瀹屾暣鏀寔**锛氶涔︽彃浠剁兢鑱婂厓鏁版嵁閫忎紶銆佺兢鍚嶆樉绀恒€佸紩鐢ㄥ洖澶嶃€佺兢绯荤粺鎻愮ず娉ㄥ叆锛岀兢鑱婁綋楠屼笌绉佽亰瀵归綈
- **Tool Result 灞曠ず浼樺寲**锛欱ash 杈撳嚭缁堢椋庢牸娓叉煋銆丣SON 鑷姩瑙ｆ瀽楂樹寒銆丷ead/Grep/Glob 缁撴灉缁撴瀯鍖栧睍绀恒€佽秴闀垮唴瀹归檺楂樺彲灞曞紑

### Improved
- **鏅鸿兘璧峰悕鍑嗙‘搴?*锛氫粠 1 杞璇濆氨璧峰悕鏀逛负 3 杞璇濆悗瑙﹀彂锛屽熀浜庡杞笂涓嬫枃鎻愮偧涓婚锛岀姝㈡憳鎶勫師鏂囷紝鏍囬鏇村噯纭€?-2 杞璇濇樉绀虹敤鎴锋秷鎭埅鍙?
- **棰勮渚涘簲鍟嗘ā鍨嬫樉绀?*锛氭ā鍨嬫爣绛炬樉绀虹湡瀹炴ā鍨?ID锛堝 `kimi-k2.5`锛夎€岄潪鍙嬪ソ鍚嶏紙Kimi K2.5锛夛紝閬垮厤鐢ㄦ埛濉敊妯″瀷鍚?
- **瓒呴暱鍥剧墖澶勭悊**锛氱粺涓€ 1568px 闃堝€硷紝瓒呴暱鍥炬寜 1:2 姣斾緥鍒囩墖涓婁紶锛屽浘鐗囧鐞嗗け璐ユ椂閫氱煡鐢ㄦ埛鑰岄潪闈欓粯涓㈠純

### Fixed
- **鑷富鎿嶄綔鏉冮檺**锛欻eartbeat銆佸畾鏃朵换鍔°€佽蹇嗘洿鏂扮粺涓€浣跨敤 fullAgency 鏉冮檺锛屼笉鍐嶅洜鏃犱汉瀹℃壒瀵艰嚧 Bash 绛夊伐鍏?10 鍒嗛挓瓒呮椂鍚庤鎷掔粷
- **璁板繂鏇存柊鎵撴柇鐢ㄦ埛瀵硅瘽**锛氳蹇嗘洿鏂板墠妫€鏌?session 鏈€杩?15 鍒嗛挓鏄惁鏈夌敤鎴锋椿鍔紝娲昏穬鐨?session 鎺ㄨ繜 15 鍒嗛挓鍚庨噸璇?
- **椋炰功 Bot 娑堟伅鍒嗗彂宕╂簝**锛歞ispatch 鍑芥暟缂哄皯杩斿洖鍊煎鑷磋В鏋?null 鎶ラ敊
- **椋炰功缇よ亰 isMention 璇垽**锛氶粯璁ゅ€间粠鍏ㄥ眬 true 鏀逛负鎸?chatType 鍖哄垎锛堢鑱?true銆佺兢鑱?false锛?
- **缇よ亰鏉冮檺鍛戒护澶辫触**锛氱兢鍐?/allow銆?block 绛夋潈闄愬懡浠ゆ湭鏌ヨ ManagedAgents锛屾樉绀?"Bot not running"
- **鏈厤缃緵搴斿晢鏃惰瀵?*锛氱Щ闄ら粯璁?fallback 鍒?Anthropic 璁㈤槄鐨勯€昏緫锛岄伩鍏嶆湭鐧诲綍鐢ㄦ埛鐪嬪埌 "need to log in" 閿欒
- **IM 瀹氭椂浠诲姟绔嬪嵆鎵ц澶辫触**锛歝ron 宸ュ叿 `run_now` 鏈纭矾鐢卞埌鎵ц绔偣
- **椋炰功娑堟伅鎶曢€掑け璐?*锛歅lugin Bridge 娑堟伅鍙戦€佽矾寰勪慨澶?

---

## [0.1.44] - 2026-03-18

### Added
- **鍙岃繍琛屾椂鏋舵瀯**锛氬唴缃?Node.js 杩愯 MCP Server / 绀惧尯 npm 鍖咃紝Bun 杩愯 Agent Runtime / Sidecar銆傜敤鎴锋棤闇€鑷瀹夎浠讳綍杩愯鏃躲€侾ATH 娉ㄥ叆浼樺厛绾э細bundledBun 鈫?bundledNode 鈫?~/.hamuna/bin 鈫?绯荤粺璺緞
- **OpenClaw 鎻掍欢宸ュ叿鍔ㄦ€侀€忎紶**锛欱ridge MCP handler 鍔ㄦ€佸彂鐜版彃浠舵敞鍐岀殑宸ュ叿锛岄€氳繃 im-bridge-tools 鍒涘缓 SDK MCP server 閫忎紶鍒?AI锛屾敮鎸佸伐鍏风粍杩囨护涓?ownerOnly 鏉冮檺鎺у埗
- **OpenClaw 鎻掍欢鏂滄潬鍛戒护**锛歊ust 灞傝矾鐢辨彃浠舵敞鍐岀殑 `/feishu auth`銆乣/feishu_diagnose` 绛夊懡浠わ紝/help 涓睍绀哄苟缈昏瘧涓轰腑鏂?
- **椋炰功鑷姩 OAuth 鎺堟潈**锛氬伐鍏疯繑鍥?`need_user_authorization` 鏃惰嚜鍔ㄨЕ鍙戞巿鏉冨崱鐗囷紝鐢ㄦ埛鏃犻渶鎵嬪姩鍙戦€?`/feishu auth`

### Improved
- **椋炰功娴佸紡鍝嶅簲閫熷害**锛欳ardKit streaming 鑺傛祦浠?100ms 鎻愬崌鍒?500ms锛屽噺灏?5 鍊?API 璋冪敤閲忥紝鍝嶅簲寤惰繜浠?15 绉掗檷鑷?鈮? 绉?
- **Channel 妯″瀷閫夋嫨鍣?*锛氬鍔犮€岄粯璁わ紙缁ф壙 Agent锛夈€嶉€夐」锛孋hannel 鍙笉鎸囧畾鐙珛妯″瀷
- **Channel AI config 鎸佷箙鍖?*锛氬啓鍏?agentConfig.overrides锛岄噸鍚笉涓㈠け

### Fixed
- **椋炰功娴佸紡鍐呭涓夊€嶉噸澶?*锛歚mergeStreamingText()` 鐨?append fallback 鍦?AI 涓€斿垏鎹?Markdown 鏍煎紡鏃惰Е鍙戞嫾鎺ワ紝鏀逛负 `return next`锛堢疮绉枃鏈€绘槸鏈€鏂版潈濞佺増鏈級
- **Pre-warm 绔炴€佸鑷存秷鎭绔?*锛歚schedulePreWarm` 浠?stale await 鏀逛负閫掑綊閲嶈瘯 + enqueueUserMessage 瀹夊叏缃?+ interruptCurrentResponse 瀛ょ珛闃熷垪娓呯悊
- **Stop 鎸夐挳 UI 鍗℃**锛歚alreadyStopped` 鍒嗘敮 flushSync 閲嶇疆 isLoading/isStreamingRef
- **Tab 鍔犲叆宸插畬鎴?IM 浼氳瘽鏃?isLoading 鍗′綇**
- **Bridge 宸ュ叿缁勫尮閰?403**锛氫粠绮剧‘ key 鍖归厤鏀逛负鍓嶇紑鎺ㄦ柇
- **OpenClaw execute 鍙傛暟椤哄簭 + 杩斿洖鍊兼牸寮?*
- **ownerOnly fail-closed**锛氭棤鐧藉悕鍗?= 鏃?owner锛岄潪 owner 璋冪敤 ownerOnly 宸ュ叿琚嫆缁?
- **缇よ亰 mention 闂ㄦ帶**锛氭彃浠舵枩鏉犲懡浠ょ粫杩?mention 妫€鏌ワ紙涓庡唴缃?/help /model 涓€鑷达級
- **macOS 鏋勫缓 Node.js 浜岃繘鍒剁鍚?*锛氳ˉ鍏?TCC/notarization codesign
- **Memory Update toggle 灏哄**锛氫笌 Heartbeat toggle 缁熶竴

---

## [0.1.43] - 2026-03-17

### Added
- **璁板繂鑷姩鏇存柊**锛欰gent 鍦ㄥ闂寸獥鍙ｏ紙榛樿 00:00-06:00锛夎嚜鍔ㄥ宸ヤ綔鍖哄唴鎵€鏈夎揪鏍?session 鎵ц UPDATE_MEMORY.md 涓殑璁板繂缁存姢鎸囦护銆傛敮鎸侀厤缃洿鏂伴棿闅旓紙24/48/72h锛夈€佽Е鍙戦槇鍊笺€佹椂闂寸獥鍙ｃ€傛惌杞藉績璺冲懆鏈熸鏌ワ紝tokio::spawn 鐙珛鎵规浠诲姟锛屽悓 Agent 鍐呬覆琛屻€佷笉鍚?Agent 闂村苟鍙?
- **Query Navigator**锛欳hat 椤甸潰鍙充晶娴姩瀵艰埅鍣紝蹇€熻烦杞?session 鍐呯殑鐢ㄦ埛 query銆傛湭 hover 鏃舵樉绀哄井寮辨í鏉犳寚绀猴紝hover 灞曞紑鏂囧瓧闈㈡澘锛坆ackdrop-blur + 娓愰殣閬僵锛夛紝鐐瑰嚮骞虫粦婊氬姩鍒板搴旀秷鎭€侷ntersectionObserver 璺熻釜褰撳墠鍙鍖?query
- **宸ヤ綔鍖烘枃浠惰鍐欏懡浠?*锛氭柊澧?`cmd_read_workspace_file` / `cmd_write_workspace_file` Rust 鍛戒护锛岀粫杩?Tauri fs plugin scope 闄愬埗锛屾敮鎸佷换鎰忎笂涓嬫枃锛圱ab/Launcher/Settings锛夎鍐欏伐浣滃尯鏂囦欢

### Improved
- **HEARTBEAT 鏈哄埗瀵归綈**锛氬績璺?prompt 澧炲姞 `<system-reminder>` 澶栧眰鍖呰９銆乊AML frontmatter 鍓ョ銆佽嚜鍔ㄥ垱寤虹殑 HEARTBEAT.md 甯?description 璇存槑
- **澶滈棿妯″紡**锛氬叏閲?CSS Token 鍖?+ "鏆栧"涓婚
- **娲昏穬涓瓫閫?*锛氬鍔?48h 鏃堕棿闂ㄦ帶锛岄槻姝㈤仐鐣?IM session 姘镐箙鍑虹幇鍦ㄦ椿璺冨垪琛?

### Fixed
- **绯荤粺娉ㄥ叆娑堟伅闅旂**锛欻EARTBEAT/MEMORY_UPDATE 绛夌郴缁熸秷鎭笉鍐嶈鐩?session 鐨?lastMessagePreview 鍜?lastActiveAt
- **OpenClaw 鎻掍欢鏄剧ず鍚?*锛歴ession 鍒楄〃鏍囩浼樺厛浣跨敤 PLATFORM_DISPLAY_NAMES锛?QQ"鑰岄潪"QQ Bot"锛夛紝涓?Agent 璁剧疆淇濇寔涓€鑷?
- **MCP warmup 閫€鍑虹爜**锛氶潪 0/1 閫€鍑虹爜涓€寰?warmup_failed锛?not found' 鍏抽敭璇嶆敹绱т负 'package not found'/'module not found'
- **BugReportOverlay**锛氭帓闄?invalid 鐘舵€佺殑 provider
- **BlockGroup hasTextAfter 姝?prop 娓呯悊**
- **Launcher patchProject 绫诲瀷杩樺師**锛歚Record<string, unknown>` 鏀瑰洖 `Partial<Omit<Project, 'id'>>`
- **SimpleChatInput provider helpers**锛氫粠 render body 鎻愬彇鍒?module-level 绾嚱鏁?
- **瓒呴暱 session 鍔犺浇涓嶆粴鍔ㄥ埌搴曢儴**
- **Chat header 娓愬彉闃村奖鏆楄壊妯″紡閫傞厤**
- **Agent 璁剧疆鍥炬爣 dark mode 鍙嶈壊**
- **WebView 蹇冭烦鍋ュ悍鐩戞祴璇垽**锛氱Щ闄わ紙macOS App Nap 瀵艰嚧璇垽鑷姩閲嶈浇锛?

---

## [0.1.42] - 2026-03-16

### Added
- **瀹氭椂浠诲姟鑳藉姏鍗囩骇**锛氭敮鎸佺嫭绔嬪垱寤哄畾鏃朵换鍔★紙浠庝换鍔′腑蹇?棣栭〉鐩存帴鍒涘缓锛屾棤闇€鍏堟墦寮€ Chat锛夈€佷笁绉嶈皟搴︾被鍨嬶紙鍥哄畾闂撮殧/Cron 琛ㄨ揪寮?涓€娆℃€э級銆佹墽琛屾ā寮忛€夋嫨锛堟柊寮€瀵硅瘽/杩炵画瀵硅瘽锛夈€佸彲瑙嗗寲璋冨害鏋勫缓鍣ㄣ€佹墽琛屽巻鍙叉煡鐪?
- **瀹氭椂浠诲姟璇︽儏椤电紪杈戞ā寮?*锛氱偣鍑荤紪杈戝垏鎹负鍐呰仈缂栬緫瑙嗗浘锛屾敮鎸佷慨鏀硅皟搴﹁鍒掋€佺粨鏉熸潯浠躲€侀€氱煡璁剧疆
- **Chat 瀹氭椂闈㈡澘鏀归€?*锛氭墽琛屾ā寮忛€夋嫨 + 涓夌璋冨害绫诲瀷 + 鏂板紑瀵硅瘽璺緞
- **椋炰功瀹樻柟 OpenClaw 鎻掍欢鎺ュ叆**锛欳ardKit Streaming銆佸伐鍏锋ˉ鎺ワ紙澶氱淮琛ㄦ牸/鏃ュ巻/浠诲姟/缇よ亰绛?25 涓伐鍏凤級銆丼DK Shim 鍏煎灞?
- **Tab 鐘舵€佹寚绀哄櫒**锛氳繍琛屼腑/鎬濊€冧腑鍦嗙偣 + 鑷畾涔?tooltip + 閫氱煡鐐瑰嚮鑷姩璺宠浆
- **WebView 宕╂簝淇濇姢**锛歊eact Error Boundary 鍏滃簳鐧藉睆宕╂簝

### Fixed
- **Windows 鐧藉睆姝诲惊鐜?*锛歛gent.channels undefined 瀵艰嚧 React 宕╂簝 鈫?閿欒杈圭晫鍗歌浇 App 鈫?cleanup 鏉€ sidecar 鈫?姝诲惊鐜€傞槻寰℃€у綊涓€鍖?+ 绉婚櫎 useEffect cleanup 涓殑 stopAllSidecars
- **瀹氭椂浠诲姟 loading 鍗℃**锛欳ron 鎵ц鏀圭敤 fullAgency 鏉冮檺锛岄伩鍏?Bash 绛夊伐鍏?permission request 鍦ㄦ棤浜哄€煎畧鏃舵案杩滈樆濉?
- **瀹氭椂浠诲姟鍒涘缓鍚庡垪琛ㄤ笉鍒锋柊**锛歊ecentTasks 浼?onCreated 鍥炶皟缁?TaskCreateModal
- **im-cron 璺?workspace 瀹夊叏婕忔礊**锛氭坊鍔?verifyTaskOwnership 鏍￠獙锛岄槻姝㈣法 session 淇敼/鍒犻櫎鍏朵粬宸ヤ綔鍖虹殑浠诲姟
- **CronTaskSettingsModal executionTarget 閲嶇疆**锛氫粠 initialConfig 鍒濆鍖栵紝闃叉閲嶅紑 modal 鏃堕潤榛橀噸缃?
- **CronTaskDetailPanel 缂?isMountedRef guard**锛? 涓?async handler 娣诲姞 unmount 淇濇姢
- **鏃犳晥 Cron 琛ㄨ揪寮忓彲鎻愪氦**锛歝ron 琛ㄨ揪寮忔牸寮忛獙璇佸姞鍏?errors
- **閫氱煡瀵艰埅 hijack**锛歵imeout 浠?10s 缂╄嚦 2s锛屼粎 hidden鈫抳isible 杞崲鏃舵秷璐?
- **CustomSelect dropdown 婊氬姩鑴辩**锛氭坊鍔?scroll/resize 浜嬩欢鐩戝惉鍔ㄦ€佹洿鏂颁綅缃?
- **銆屽厑璁?AI 鑷富缁撴潫浠诲姟銆嶉€夐」闅愯棌**锛氭案涔呰繍琛屾ā寮忎笅涔熸樉绀鸿閫夐」
- **/new 鍚庨涔?Bridge 宸ュ叿涓㈠け**锛欼M context锛坕m-media/im-bridge-tools锛夋敼涓?Sidecar 绾у埆鐢熷懡鍛ㄦ湡锛屼笉鍦?session 缁撴潫鏃舵竻闄?
- **IM Bot provider 涓嶅悓姝?*锛歱atchAgentConfig 鑷姩瑙ｆ瀽 providerEnvJson + AgentInstance 鍒濆鍖栬ˉ鍏?
- **椋炰功鎻掍欢娑堟伅澶勭悊宕╂簝**锛歝ompat-runtime 琛ュ叏 config/logging/system 妯″潡
- **Bridge 杩涚▼涓嶄娇鐢ㄤ唬鐞嗛厤缃?*锛氬鑷撮涔?API 瓒呮椂
- **CardKit streaming 400 閿欒**锛歸ithReplyDispatcher 杩斿洖鍊间慨澶?
- **IM Bot idle collector 璇潃闀夸换鍔?sidecar**

### Changed
- **銆屽惊鐜€嶆枃妗堢粺涓€鏀逛负銆屽畾鏃躲€?*
- **娣诲姞 IM Bot 閫夋嫨骞冲彴闅愯棌鍐呯疆椋炰功**锛氱敱瀹樻柟鎻掍欢鐗堟湰鏇夸唬
- **浠诲姟涓績 tag 鏂囨缁熶竴**锛欶eishu鈫掗涔︺€丵Q Bot鈫扱Q锛屼笌 Agent 宸ヤ綔鍖轰竴鑷?

---

## [0.1.41] - 2026-03-14

### Added
- **Agent 涓績鏋舵瀯鍗囩骇**锛欼M Bot 涓績鏋舵瀯鍏ㄩ潰鍗囩骇涓?Agent 涓績鏋舵瀯锛屾暟鎹ā鍨嬭縼绉汇€丷ust 灞傞噸鏋勩€乁I 鏀归€犱笁闃舵瀹屾垚銆傛棫鐗?ImBotConfig 鑷姩杩佺Щ涓?AgentConfig锛屾寜宸ヤ綔鍖鸿仛鍚堛€佷繚鐣?bot ID 浣滀负 channel ID
- **渚涘簲鍟嗗瓙 Agent 妯″瀷鍒悕鏄犲皠**锛氳В鍐?SDK 鍐呯疆瀛?Agent 纭紪鐮佹ā鍨嬮棶棰橈紝鏀寔鑷畾涔変緵搴斿晢妯″瀷鍒悕
- **鏂囦欢棰勮鍣ㄥ寮?*锛氱┖鏂囨。鍗犱綅鎻愮ず涓庣紪杈戝叆鍙ｃ€佷簩杩涘埗榛戝悕鍗曞垽鏂浛浠ｆ枃鏈櫧鍚嶅崟銆乧reatePortal 淇婊氬姩绌块€?
- **鏂囦欢鏍戝浘鏍?+ 鎷栨嫿绉诲姩**锛氬熀浜?@dnd-kit 閲嶆瀯锛屾浛鎹?HTML5 DnD
- **Launcher 涓诲姩 Agent UX 鏀硅繘**锛氬崱鐗囧睍绀?channel 鐘舵€佹爣绛俱€佸績璺冲浘鏍囥€丄gent 璁剧疆蹇嵎鍏ュ彛

### Fixed
- **Windows 鏍囬鐢熸垚 404** (#23)锛氬弻灞備慨澶?鈥?(1) generateSessionTitle 鏀圭敤 Tab-scoped API 鏇夸唬 Global Sidecar锛?2) pre-warm 绔炴€佸鑷?system_init 姘镐笉 replay锛屽墠绔?sessionId 鍋滅暀鍦?pending 鍗犱綅绗?
- **fullAgency 妯″紡涓嬪伐鍏蜂粛璇锋眰鏉冮檺**锛歱ermissionMode/model 璺熻釜鍙橀噺鍦?session abort 鏈熼棿涓㈠け锛屾敹绐勬洿鏂拌寖鍥磋嚦 abort 鍦烘櫙
- **Gemini thinking 妯″瀷 400 閿欒** (#22)锛歵hought_signature 鎸佷箙鍖?+ 鍙屼綅缃綊涓€鍖?+ direct/extra_content.google 鍚屾
- **瀹氭椂浠诲姟绯荤粺浼戠湢鍚庡欢杩熸暟灏忔椂瑙﹀彂**锛氭敼鐢?wall-clock 杞鏇夸唬 setInterval
- **鍚庡彴 Agent 瀛愪换鍔″畬鎴愬悗 UI 鐘舵€佷笉鏇存柊**
- **AI 灏忓姪鐞嗛潰鏉?*锛氭ā鍨嬩笅鎷夎閬尅锛堢Щ闄?overflow-hidden锛夈€佸簳閮ㄥ渾瑙掓孩鍑恒€佸彸閿€変腑鏂囨湰
- **session 鍔犺浇鏃舵秷鎭烦鍔?+ 绌虹櫧灞忎紭鍖?*
- **OpenClaw 鎻掍欢鏇存柊鍚庣増鏈彿娑堝け + 鑷姩閲嶅惎鐩稿叧 Bot**
- **Tray 閫€鍑烘敼涓?app.exit(0)**锛氫笉鍐嶇粫琛屽墠绔?WebView
- **Windows VM bun 宕╂簝**锛氬垏鎹?baseline 鏋勫缓 + 绯荤粺 fallback
- **v0.1.41 鎶€鏈€烘竻鐞?(TD-1 ~ TD-6 涓讳綋)**锛氭秷闄?IM Bot 鍏煎灞傦紝start_channel 鎻愬彇銆乤gent: session key 婵€娲汇€佸仴搴锋枃浠惰矾寰勮縼绉汇€乻him 鍒犻櫎銆両mSettings 绉婚櫎

### Changed
- **鍏充簬椤甸潰鎺掔増浼樺寲**锛氫骇鍝佹弿杩版敼涓恒€屽紑鍙戣€呮潵淇°€嶉鏍?
- **銆屽績璺冲惊鐜€嶆洿鍚嶄负銆屽惊鐜€?*锛氬浘鏍囨崲涓?Timer
- **銆岄」鐩缃€嶇粺涓€鏇村悕涓恒€孉gent 璁剧疆銆?*
- **Tauri crate 鍗囩骇**锛?.9.5 鈫?2.9.6

---

## [0.1.40] - 2026-03-10

### Added
- **椋炰功 Card Kit v2.0 鍘熺敓娓叉煋**锛氬惈琛ㄦ牸鎴栦唬鐮佸潡鐨勬秷鎭嚜鍔ㄤ娇鐢?Interactive Card 鍙戦€侊紝椋炰功瀹㈡埛绔師鐢熸覆鏌?markdown 琛ㄦ牸鍜屼唬鐮侀珮浜?
- **Global Sidecar 鍋ュ悍鐩戞帶**锛氬悗鍙拌繘绋嬫浜¤嚜鍔ㄩ噸鍚紝鍓嶇鏃ュ織鐔旀柇鍣ㄩ槻姝㈠埛灞?

### Fixed
- **閽夐拤/椋炰功 WS 杩炴帴鍥?NAT 闈欓粯鏂紑棰戠箒閲嶈繛**锛氭柊澧炲鎴风 ping锛?0s 闂撮殧锛変繚鎸?NAT 鏄犲皠瀛樻椿
- **IM Bot 浼氳瘽涓柇**锛氬仴搴锋鏌ヨ鍒?+ interrupt 瓒呮椂绾ц仈鏁呴殰淇
- **AI 鍥炲缁撴潫鍚庨〉闈㈣烦鍔?*锛歴pacer 鏀剁缉鍔ㄧ敾浼樺寲 + AssistantActions 寤惰繜娓叉煋
- **Windows 棣栨瀹夎鍚?SDK 鎵句笉鍒?bun/git**锛歜un.exe 鍒悕 + Git PATH 鍙戠幇 + 閲嶅 PATH 鍘婚噸
- **Markdown 琛ㄦ牸鍐?inline code 鍗犱綅绗︽湭杩樺師**锛堟樉绀?鈼咰ODE{n}鈼嗭級
- **rewind 闃诲 103 绉?*锛?s 瓒呮椂 + 鍥剧墖 MIME type 涓㈠け淇
- **椋炰功 Card 琛ㄦ牸鍐呭姞绮楁爣璁版湭娓叉煋**锛氬彂閫佸墠 strip 琛ㄦ牸琛屽唴 `**` 鏍囪
- **Sidecar 鎸囨暟閫€閬挎孩鍑?*锛氳繛缁け璐?61 娆″悗 panic锛屾敼鐢?saturating 绠楁湳
- **Windows portable 鏋勫缓 bun.exe 杩囨湡**锛氬缁堣鐩栫‘淇濈増鏈竴鑷?
- **API watchdog 璇潃澶嶆潅浠诲姟**锛氳秴鏃朵粠 5 鍒嗛挓鏀惧鑷?15 鍒嗛挓

### Changed
- **娴佸紡棣栧彂鏀掑彞浼樺寲**锛氱疮绉埌鏍囩偣鎴?20 瀛楀悗鎵嶉鍙戯紝閬垮厤鍗曞瓧闂儊
- **绉婚櫎 ZenMux 棰勮 zenmux/auto 妯″瀷**

---

## [0.1.39] - 2026-03-10

### Added
- **瀵硅瘽娴佸唴鑱?TTS 闊抽鎾斁** (#14)锛歍TS 宸ュ叿缁撴灉鏀寔鍐呰仈鎾斁/鏆傚仠鎺т欢锛岄煶棰戞枃浠跺瓨鍌ㄥ埌宸ヤ綔鍖?`hamuna-generated/` 鐩綍
- **鎬濊€冧腑瀹炴椂鏄剧ず宸茬敤鏃堕棿**锛氭€濊€冭繃绋嬩腑鏄剧ず "鎬濊€冧腑鈥?(3s)"锛屽畬鎴愬悗鏄剧ず "鎬濊€冧簡 5s"
- **API 鍝嶅簲瓒呮椂 watchdog**锛氭娴?Sidecar 鍝嶅簲瓒呮椂骞舵彁渚涗腑姝㈤€夐」

### Fixed
- **Spacer 鏀剁缉璺冲姩**锛欳SS transition 鏀?JS RAF 鍔ㄧ敾锛屾瘡甯ф娴?scrollTop 浣嶇疆锛屾秷闄よ嚜鍔ㄦ粴鍔ㄦ椂鐨勮瑙夋姈鍔?
- **Markdown 棰勫鐞嗙牬鍧?GFM 琛ㄦ牸**锛氬惈 `#` 鐨勫崟鍏冩牸琚鍒や负鏍囬
- **CSS 鍙橀噺鏈畾涔?*锛歚--accent-hover` 鈫?`--accent-warm-hover`
- **watchdog 绌洪棽鍚庤瑙﹀彂**锛歛bort handler 澧炲姞 `signal.aborted` 鍓嶇疆妫€鏌?
- **`hamuna-generated/` 鐩綍鑷姩鍒涘缓 `.gitignore`**锛氶槻姝㈣鎻愪氦鐢熸垚鏂囦欢
- **鎬濊€冨畬鎴愬悗濮嬬粓鏄剧ず鑰楁椂绉掓暟**锛氫笉瓒?1s 鏃舵樉绀?1s
- **Windows asset 鍗忚鍏煎**锛歝onvertFileSrc + CSP `https://asset.localhost`

### Changed
- **闊抽鎾斁鍣ㄩ噸鏋?*锛歵oggleAudio 绉诲叆 singleton銆丄udioState 鍘婚噸銆亀atchdog 鍙鎬ф敼杩?
- **TTS/鍥剧墖鐢熸垚鏂囦欢瀛樺偍閲嶆瀯**锛氱粺涓€瀛樺偍鍒板伐浣滃尯 `hamuna-generated/` 鐩綍

---

## [0.1.38] - 2026-03-09

### Added
- **OpenClaw Channel Plugin 鍏煎**锛歅lugin Bridge 鏋舵瀯锛屾敮鎸佺ぞ鍖?Channel 鎻掍欢锛堝 QQ Bot锛変互鐙珛 Bun 杩涚▼鍔犺浇杩愯锛孭romoted Plugin 鑾峰緱涓€绛?UI 寰呴亣锛堣嚜瀹氫箟鍥炬爣銆佸搧鐗岃壊銆佸畨瑁呭紩瀵硷級
- **Mid-turn message injection**锛氬幓闄?turn 绾ч樆濉烇紝鏀寔 AI 澶勭悊涓敞鍏ユ柊娑堟伅锛屾棤闇€绛夊緟褰撳墠鍥炲瀹屾垚
- **鏍囬鏍忓弽棣堟寜閽?*锛氬揩閫熷弽棣堝叆鍙?

### Fixed
- **鑱婂ぉ椤佃嚜鍔ㄦ粴鍔ㄥ叏闈紭鍖?*锛歝ontent-aware 鍙岀洰鏍囨粴鍔ㄥ叕寮忥紙鐢ㄦ埛娑堟伅缃《 鈫?璺熼殢 AI 鍐呭锛夈€佸姩鎬?spacer 鎸夐渶鎵╃缉锛堥伩鍏嶈繃澶х┖鐧斤級銆亀asClamped 鍚彂寮忛槻姝㈠竷灞€閽冲埗璇鐢ㄨ嚜鍔ㄦ粴鍔ㄣ€佸钩婊戝姩鐢绘浛浠ｇ灛闂磋烦璺?
- **鍚庡彴浠诲姟杩愯鏃?chat 涓柇鍗℃**锛歋DK Task 鐢熷懡鍛ㄦ湡娑堟伅澶勭悊淇
- **寮曠敤鍏ㄥ眬 Agent 鏃?Task 宸ュ叿鏃犳硶璇嗗埆鑷畾涔?sub-agent** (#13)
- **鑷姩鏇存柊璇锋眰鏈蛋鐢ㄦ埛浠ｇ悊閰嶇疆**锛氭洿鏂版鏌ョ幇閫氳繃鐢ㄦ埛閰嶇疆鐨勪唬鐞嗗彂閫?
- **Plugin Bridge 杩涚▼宕╂簝鍚庢畫鐣?*锛氭坊鍔?sidecar 鏍囪纭繚娓呯悊
- **Bridge 杩涚▼鍥?--hamuna-sidecar 鍙傛暟宕╂簝**
- **鎻掍欢瀹夎鍚庨厤缃瓧娈垫湭棰勫～ + 瀹夎 toast 鎻愮ず**
- **QQ Bot npm 鍖呭悕淇**锛氭洿姝ｄ负 @sliverp/qqbot
- **璺緞閬嶅巻銆乸luginId 涓嶅尮閰嶃€丳opover 浜や簰**锛歝ross-review 淇

### Changed
- **渚濊禆鍗囩骇**锛欯tauri-apps/api ~2.10銆乸lugin-updater ~2.10

---

## [0.1.37] - 2026-03-07

### Added
- **鍩嬬偣绯荤粺鍗囩骇**锛氭柊澧?15 涓墠绔簨浠讹紙session_rewind/title_edit銆乵essage_retry/copy銆乤gent_add/remove銆乻kill_use銆乮m_bot_create/toggle/remove銆亀orkspace_create銆乼ts_play銆乼ask_center_open銆乥ug_report_submit锛? 鏈嶅姟绔粺涓€ `ai_turn_complete` 鎸囨爣瑕嗙洊鎵€鏈?AI 鎵ц鏉ユ簮锛堜氦浜掑璇?IM Bot/瀹氭椂浠诲姟/Heartbeat锛?
- **宸ヤ綔鍖烘ā鏉垮簱**锛氭柊澧炪€屼粠妯℃澘鍒涘缓宸ヤ綔鍖恒€嶅姛鑳斤紝鍐呯疆 Mino 妯℃澘锛汸hosphor 鍥炬爣绯荤粺鏀寔 50+ 宸ヤ綔鍖哄浘鏍囬€夋嫨
- **Tavily 鎼滅储棰勮**锛氭柊澧?Tavily Web Search MCP 棰勮宸ュ叿 + MCP 璁剧疆寮曞浼樺寲
- **macOS 鏈湴鍖?*锛欼nfo.plist 澹版槑 CFBundleLocalizations锛屽師鐢?UI锛圵ebView 鍙抽敭鑿滃崟绛夛級璺熼殢绯荤粺璇█
- **Windows 骞冲彴澧炲己**锛歏C++ Runtime app-local 閮ㄧ讲銆丼idecar 鍚姩澶辫触璇婃柇澧炲己銆佺敤鎴峰弸濂介敊璇彁绀?

### Fixed
- **AI 鍥炲鏈€鍚庡嚑涓瓧涓㈠け**锛歊eact 18 鎵瑰鐞嗙珵鎬佸鑷存祦寮忚緭鍑烘湯灏惧唴瀹规湭娓叉煋
- **Gemini thinking 妯″瀷 400 閿欒**锛氬伐鍏疯皟鐢ㄥ悗 `thought_signature` 涓㈠け锛屽叏閾捐矾閫忎紶淇
- **Sub-Agent 閲嶅懡鍚嶅悗鍒楄〃浠嶆樉绀烘棫鍚嶇О**锛欰gent 鍒楄〃鏈埛鏂扮紦瀛?
- **椋炰功 Bot 缇よ亰绠＄悊绌虹姸鎬佹彁绀?*锛氫紭鍖栫┖缇ょ粍寮曞鏂囨
- **瑙︽懜鏉挎í婊戝垏鎹?Tab 鍐茬獊**锛氫笌鍐呴儴鍙í婊戝厓绱狅紙浠ｇ爜鍧楃瓑锛夋墜鍔垮啿绐?
- **鍙抽敭鑿滃崟鏀硅繘**锛欰gentCapabilitiesPanel 鑿滃崟椤硅ˉ鍏?icon锛涚敓浜х幆澧冨睆钄藉師鐢?Reload/Inspect Element 鑿滃崟锛屼繚鐣欒緭鍏ユ/鏂囨湰閫変腑/濯掍綋鍏冪礌鍘熺敓鑿滃崟
- **MCP 鍒楄〃 UX**锛氱畝鍖?DuckDuckGo 鎻忚堪鏂囨锛涙埅鏂枃鏈?hover 灞曠ず瀹屾暣鍐呭锛涜缃潰鏉挎爣棰樹笅鏂瑰睍绀哄壇鏍囬鎻忚堪
- **鏈嶅姟绔煁鐐瑰仴澹€?*锛歝onfig 缂撳瓨鍔?TTL 閲嶈瘯淇鍚姩绔炴€侊紱endpoint 鏍￠獙涓庡墠绔笁閲嶆鏌ヤ竴鑷?

### Changed
- **瀵硅瘽椤典晶鏍忛噸鏋?*锛氬伐浣滃尯闈㈡澘涓?Launcher 椋庢牸缁熶竴銆佷袱琛屽竷灞€ + 鑳藉姏闈㈡澘鎺掑簭浼樺寲
- **鍩嬬偣寮€婧愭渶浣冲疄璺?*锛氱Щ闄ょ‖缂栫爜 endpoint锛宍isAnalyticsEnabled()` 寮哄寲涓轰笁閲嶆鏌ワ紝fork 鏋勫缓闆舵硠婕?

---

## [0.1.36] - 2026-03-06

### Added
- **Session 鏅鸿兘鏍囬鑷姩鐢熸垚**锛氶杞?QA 鍚?AI 鑷姩鐢熸垚璇箟鍖栫煭鏍囬锛堚墹30 瀛楋級锛岃疮绌?Tab 鏍忋€丆hat 椤舵爮銆佸巻鍙茶褰曘€佷换鍔′腑蹇冿紱鏀寔 Chat 椤舵爮鍐呰仈鐐瑰嚮閲嶅懡鍚嶏紝鎵嬪姩閲嶅懡鍚嶅悗涓嶅啀鑷姩瑕嗙洊锛坄titleSource` 涓夋€侊細default/auto/user锛?
- **瑙︽帶鏉垮弻鎸囨按骞虫粦鍔ㄥ垏鎹?Tab**锛氳窡鎵嬪姩鐢?+ 鎯€ф娴?+ 杈圭晫鍥炲脊锛屾敮鎸?macOS 瑙︽帶鏉胯嚜鐒舵墜鍔?
- **瀵硅瘽鏂囦欢璺緞鑿滃崟銆屾墦寮€銆嶉€夐」**锛氬彸閿枃浠惰矾寰勫彲鐩存帴鍦ㄧ郴缁熶腑鎵撳紑
- **妯″瀷鐢ㄩ噺鍒嗗竷琛ㄦ牸渚涘簲鍟嗙瓫閫夊櫒**锛氫娇鐢ㄧ粺璁￠〉鏀寔鎸変緵搴斿晢绛涢€夋ā鍨嬬敤閲?

### Fixed
- **椋炰功缇よ亰绠＄悊鏈瘑鍒兢缁?* (#11)锛氶涔?Bot 浠呴€氳繃鐢熷懡鍛ㄦ湡浜嬩欢鍙戠幇缇ょ粍锛屾柊澧炰笌閽夐拤鐩稿悓鐨勬秷鎭骇鑷姩鍙戠幇鏈哄埗
- **Gemini 宸ュ叿璋冪敤 400 閿欒** (#10)锛歄penAI 妗ユ帴灞備涪澶?Gemini 鎬濊€冩ā鍨嬬殑 `thought_signature` 瀛楁锛屽叏閾捐矾澧炲姞閫忎紶
- **浠ｇ爜鍧楅€変腑澶嶅埗鎹㈣闂**锛氳瑙夋崲琛岃褰撴垚鐪熷疄鎹㈣澶嶅埗
- **杈撳叆妗嗗伐鍏锋爮绐勫睆鎹㈣**锛氬伐鍏锋爮鎸夐挳鍦ㄧ獎瀹藉害涓嬭嚜鍔ㄩ殣钘忔枃瀛楁爣绛撅紝妯″瀷鍚嶇О鎴柇鏄剧ず
- **Rust 浠ｇ悊灞傜己灏?PATCH 鏂规硶**锛歚proxy_http_request` 涓嶆敮鎸?PATCH锛屽鑷?session 鏇存柊锛堥噸鍛藉悕绛夛級闈欓粯澶辫触
- **AI 鍒嗘瀽鍐呭璇Е鍙?Agent error 妯箙**锛氶潪娴佸紡渚涘簲鍟嗘甯稿搷搴旇璇樉绀轰负閿欒
- **浼氳瘽缁熻寮圭獥灞傜骇閿欒**锛歁odal 宓屽鍦?dropdown 鍐呭鑷磋緭鍏ユ娴簬閬僵涔嬩笂锛屾敼鐢?Portal 娓叉煋鍒?document root
- **浼氳瘽缁熻寮圭獥鏍峰紡**锛氬崱鐗?琛ㄥご鑳屾櫙涓庤缃〉浣跨敤缁熻闈㈡澘椋庢牸缁熶竴锛坧aper-elevated锛?
- **椋炰功 Bot 鏉冮檺缂哄け**锛氳ˉ鍏?`contact:contact.base:readonly` 鏉冮檺

---

## [0.1.35] - 2026-03-05

### Fixed
- **銆屼笉鍐嶆彁绀恒€嶅叏灞€閰嶇疆瑕嗙洊寮圭獥**锛氶噸鍚簲鐢ㄥ悗寮圭獥浠嶇劧鏄剧ず锛屼慨澶嶆寔涔呭寲閫昏緫
- **Bridge thinking 妯″紡 tool_call**锛歵hinking 妯″紡涓?tool_call 娑堟伅缂哄け reasoning_content
- **IM Bot im-media 宸ュ叿涓㈠け**锛欼M 棰戦亾鍙戦€佸浘鐗?鏂囦欢鏃跺伐鍏蜂笉鍙敤 + 棣栨秷鎭?SSE 瓒呮椂
- **AI 灏忓姪鐞嗛潰鏉垮渾瑙?*锛氬簳閮ㄥ渾瑙掕瀛愬厓绱犺儗鏅壊閬尅锛屾坊鍔?overflow-hidden

### Changed
- **Design Polish v2.2**锛欳SS Token 閲嶅缓 + 缁勪欢鏍峰紡缁熶竴 + 椤甸潰瑙嗚鎵撶（
- **妯″瀷閫夋嫨鍣ㄩ噸鏋?*锛氫粠涓ょ骇鑿滃崟锛堝厛閫変緵搴斿晢 鈫?鍐嶉€夋ā鍨嬶級鏀逛负鍗曠骇鍒嗙粍鑿滃崟锛屾寜渚涘簲鍟嗗垎缁勫钩閾烘墍鏈夊彲鐢ㄦā鍨嬶紱绌虹姸鎬佹樉绀哄紩瀵艰烦杞缃〉
- **Settings 鏂囨淇**锛?宸ュ叿 & MCP" 鈫?"宸ュ叿 MCP"

---

## [0.1.34] - 2026-03-04

### Added
- **Edge TTS 璇煶鍚堟垚**锛氭柊澧炲厤璐?TTS MCP 宸ュ叿锛屽熀浜庤嚜鐮?WebSocket 鍗忚瀹炵幇锛堢粫杩?Bun ws polyfill 闄愬埗锛夛紝鏀寔 400+ 璇煶銆佽閫?闊抽噺/闊宠皟璋冭妭銆佸绉嶈緭鍑烘牸寮?
- **Gemini Image 宸ュ叿鍓嶇缁勪欢**锛欰I 鐢熸垚鍥剧墖鏀寔鍐呰仈棰勮灞曠ず
- **AI 娑堟伅鎿嶄綔鏍?*锛氭柊澧炲鍒?閲嶈瘯鎸夐挳锛岀敤鎴锋秷鎭搷浣滄爮甯冨眬閲嶆瀯
- **Google Gemini 棰勮渚涘簲鍟?*锛氭坊鍔?Gemini锛圤penAI 鍗忚鍏煎锛夐璁鹃厤缃?
- **Playwright MCP 璁剧疆闈㈡澘鍗囩骇**锛氱粨鏋勫寲鎺т欢鏇夸唬閫氱敤瀵硅瘽妗?
- **Chat 宸ュ叿寮圭獥璁剧疆鍏ュ彛**锛氬鍔犺缃浘鏍囷紝鐐瑰嚮璺宠浆 Settings MCP 閰嶇疆闈㈡澘
- **MCP 棰勮宸ュ叿銆屽厤璐广€嶆爣绛?*锛氬府鍔╃敤鎴疯瘑鍒棤闇€ API Key 鐨勫厤璐瑰伐鍏?
- **Telegram Draft 娴佸紡鎵撳瓧鏈?*锛歴endMessageDraft 瀹為獙鎬ф祦寮忔墦瀛楁晥鏋?

### Fixed
- **Bridge 429 鏃犻檺閲嶈瘯**锛氬尯鍒?quota-exhausted锛堟案涔呴檺閫燂級涓庝复鏃?429锛岄伩鍏嶆棤闄愬惊鐜?
- **Session 姝讳骸鑷姩鎭㈠**锛氶槻姝?generator 姝讳骸瀵艰嚧娑堟伅闃熷垪鍗℃
- **MCP Streamable HTTP 楠岃瘉**锛欰ccept 澶翠笉绗﹀悎瑙勮寖瀵艰嚧鏅鸿氨绛夌鐐?400 閿欒
- **Feishu IM 绋冲畾鎬?*锛氭挙鍥為€氱煡澶勭悊 + 鎺掗槦娑堟伅鍝嶅簲涓㈠け + cross-turn 闃叉姢
- **IM Bot MCP 宸ュ叿**锛氬彇娑堝嬀閫夊け璐?+ Telegram Draft 榛樿寮€鍚?
- **娑堟伅鎿嶄綔鏍忔牱寮?*锛歨over 鏃堕棿鎴虫畫鐣?+ 鍥炬爣瀵归綈 + 闂磋窛浼樺寲
- **闈炴祦寮忎緵搴斿晢璇姤閿?*锛氭甯稿搷搴旇璇樉绀轰负 Agent error 妯箙

### Changed
- **Builtin MCP 娉ㄥ唽妯″紡閲嶆瀯**锛氱粺涓€ registry pattern + config fingerprint 鍙樻洿妫€娴?
- **CSP 瀹夊叏绛栫暐鏇存柊**锛氭坊鍔?media-src 鎸囦护鏀寔闊抽 Blob URL 鎾斁

---

## [0.1.33] - 2026-03-03

### Added
- **閽夐拤 Bot 闆嗘垚**锛氭柊澧為拤閽夋満鍣ㄤ汉 IM 娓犻亾锛屾敮鎸佺鑱婂拰缇よ亰锛沇indows 鍗曞疄渚嬮槻鎶ら伩鍏嶅寮€鍐茬獊
- **OpenAI Bridge Responses API**锛氬吋瀹?OpenAI Responses API 鏍煎紡 (`upstreamFormat: 'responses'`)锛屾敮鎸?`maxOutputTokens` 閰嶇疆涓婇檺
- **鍏ㄥ眬 Token 浣跨敤缁熻**锛歋ettings 椤垫柊澧炰娇鐢ㄧ粺璁￠潰鏉匡紝鍚?5 椤规眹鎬诲崱鐗囥€佹瘡鏃ョ敤閲忚秼鍔?SVG 鏌辩姸鍥俱€佹ā鍨嬬敤閲忓垎甯冭〃锛屾敮鎸?7 澶?/ 30 澶?/ 60 澶╂椂闂磋寖鍥村垏鎹?
- **椤圭洰璁剧疆閲嶆瀯**锛氬弻 Tab 甯冨眬锛堢郴缁熸彁绀鸿瘝 + 椤圭洰璁剧疆锛夛紝鏀寔澶氭枃浠剁郴缁熸彁绀鸿瘝绠＄悊
- **MCP 杩愯鐜寮圭獥**锛氬鍔犮€岃 AI 灏忓姪鐞嗗畨瑁呫€嶆寜閽紝涓€閿鎵?AI 瀹夎 MCP 渚濊禆
- **鍏ㄥ眬閰嶇疆瑕嗙洊寮圭獥**锛氬鍔犮€屼笉鍐嶆彁绀恒€嶉€夐」锛岄伩鍏嶉噸澶嶇‘璁?

### Fixed
- **MCP 瓒呭昂瀵稿浘鐗?*锛氬伐鍏疯繑鍥炶秴澶?base64 鍥剧墖瀵艰嚧 Claude API 400 閿欒锛屽鍔犲昂瀵告娴嬩笌鍘嬬缉
- **渚涘簲鍟嗛獙璇佺珵鎬?*锛氬苟鍙戦獙璇佽姹備腑锛岃秴鏃剁殑杩囨湡璇锋眰瑕嗙洊宸叉垚鍔熺殑楠岃瘉鐘舵€侊紝浣跨敤 generation counter 涓㈠純杩囨湡缁撴灉
- **OpenAI 鍗忚楠岃瘉 max_tokens 瓒呴檺**锛氶獙璇佹祦绋嬫湭浼犻€?`maxOutputTokens` 瀵艰嚧 Bridge 鏃犳硶闄愬埗榛樿 token 涓婇檺
- **cron_task ProviderEnv 鏋勯€犺ˉ鍏?*锛氬畾鏃朵换鍔＄己澶?provider 鐜鍙橀噺瀛楁
- **鏃ュ織闄嶅櫔**锛氭仮澶嶉噸瑕?SDK 娑堟伅鏃ュ織锛屾埅鏂秴闀垮瓧绗︿覆锛汚I 鍙嶉绛旂枒鏂囨鏀逛负"AI 灏忓姪鐞?
- **椤圭洰璁剧疆 Overlay**锛氬垹闄ゆ枃浠跺悗缂栬緫鎬佹湭閲嶇疆 + tooltip 琚?overflow 瑁佸垏涓嶅彲瑙?

### Changed
- **GitHub Release 涓婁紶鑴氭湰鎷嗗垎**锛氬彂甯冧笂浼犻€昏緫鎷嗗垎涓虹嫭绔嬭剼鏈紝`publish_release.sh` / `publish_windows.ps1` 璋冪敤
- **CLAUDE.md 绮剧畝**锛氫粠 562 琛岀簿绠€鑷?126 琛屾渶浣冲疄璺?
- **OpenAI Bridge 浠ｇ爜娓呯悊**锛氶噸鏋?Bridge 妯″潡 + Settings UI 浼樺寲

---

## [0.1.32] - 2026-03-02

### Added
- **AI 鏅鸿兘 Bug 涓婃姤**锛氫竴閿悜寮€鍙戣€呮姤鍛婇棶棰橈紝AI 鑷姩鏀堕泦杩愯鏃ュ織銆佺郴缁熺幆澧冦€佸璇濅笂涓嬫枃锛岀敓鎴愮粨鏋勫寲 Bug Report
  - 鏀寔鍥剧墖涓婁紶銆佺矘璐村拰鎷栨嫿闄勫姞鎴浘
  - 妯″瀷鑿滃崟鍙樉绀哄彲鐢?provider锛屾棤鍙敤 provider 鏃跺紩瀵艰烦杞缃?
  - 閲嶆瀯涓?bundled-agents 鏂囦欢鍖栨灦鏋勶紙`bundled-agents/hamuna_helper/`锛?
- **鍐呯疆鍔╂墜 v2**锛氬叏鏂?`hamuna_helper` Agent锛屽鍔犱骇鍝佸畾浣嶄笌寮€鍙戣€呮効鏅€佸伐浣滃尯鍐欎繚鎶ょ害鏉?
- **Launcher 鏃?Provider 寮曞**锛氭湭閰嶇疆浠讳綍 API Key 鏃舵樉绀恒€岄厤缃ā鍨嬩緵搴斿晢銆嶅紩瀵煎叆鍙?

### Fixed
- **RecentTasks 鏄剧ず鏁伴噺淇**锛氬垪琛ㄦ潯鐩鏁伴€昏緫淇
- **鍏抽棴 AI 瀵硅瘽涓殑 Tab**锛氫笉鍐嶅脊纭妗嗭紝鏀逛负 toast 鎻愮ず
- **`.gitignore` 淇**锛氬彧蹇界暐鏍圭洰褰?`.claude/`锛屽厑璁稿瓙鐩綍 `.claude/` 琚?Git 璺熻釜

### Changed
- **缁熶竴绯荤粺鎻愮ず璇嶆灦鏋?*锛氶噸鏋勪负涓夊眰 Prompt 鏋舵瀯锛圠1 鍩虹韬唤 + L2 浜や簰鏂瑰紡 + L3 鍦烘櫙鎸囦护锛夛紝鎵€鏈夊満鏅粺涓€浣跨敤 append 妯″紡
  - AI 濮嬬粓鐭ラ亾鑷繁杩愯鍦?HamunaAgent 浜у搧涓紙妗岄潰鑱婂ぉ銆両M Bot銆丆ron 浠诲姟锛?
  - 鏃?SystemPromptConfig锛坧reset/replace/append 涓夋ā寮忥級鏇挎崲涓?InteractionScenario 绫诲瀷
  - IM Bot 鍚姩鏃朵紶閫?botName锛孉I 鎰熺煡鑷韩 Bot 鍚嶇О
  - 妯℃澘鍐呭鍐呰仈涓哄瓧绗︿覆甯搁噺锛坆un build 绂佹 `__dirname`锛?
- **IM Bot 鏂囦欢瀛樺偍閲嶆瀯**锛氳繍琛屾椂鐘舵€佹枃浠朵粠 `~/.hamuna/im_{botId}_*.json` 鎵佸钩鏁ｈ惤杩佺Щ鍒?`~/.hamuna/im_bots/{botId}/` 瀛愮洰褰曠粍缁?
  - 涓変唬鑷姩杩佺Щ锛坴1 鍗?bot 鈫?v2 flat 澶?bot 鈫?v3 瀛愮洰褰曪級
  - 瀛ゅ効鏂囦欢鍚姩鏃惰嚜鍔ㄦ竻鐞嗭紝鍒犻櫎 bot 鏃舵竻鐞嗘寔涔呭寲鏁版嵁
- **缁熶竴鏃ュ織浼樺寲**锛氭湰鍦板寲鏃堕棿鎴炽€佸噺灏戝櫔闊?
- **Settings 椤甸潰 UI 閲嶆瀯**锛氥€屾姤鍛婇棶棰樸€嶄粠銆屽叧浜庛€嶇Щ鑷炽€岄€氱敤銆嶈繍琛屾棩蹇椾笅鏂?

---

## [0.1.31] - 2026-03-01

### Fixed
- **agent-browser 鍙嶆娴嬮厤缃矾寰勭粺涓€**锛氫娇鐢?`~/.agent-browser/config.json`锛坅gent-browser 榛樿璺緞锛夛紝绉婚櫎 `AGENT_BROWSER_CONFIG` 鐜鍙橀噺锛岄伩鍏嶈矾寰勪笉涓€鑷?
- **agent-browser Profile 璺緞缁熶竴**锛氫笌 Playwright MCP 鍏变韩 `~/.playwright-mcp-profile/`锛岄伩鍏嶉噸澶嶇櫥褰?
- **agent-browser comma-in-args bug**锛歚--window-size=1440,900` 琚?Rust CLI 鎸夐€楀彿鎷嗗垎瀵艰嚧鍙傛暟閿欒锛屾敼鐢?`--start-maximized`
- **Windows agent-browser 涓嶅彲鐢?*锛氫笂娓?daemon 鍦?Windows 浣跨敤 Unix socket 瀵艰嚧杩炴帴澶辫触锛坴ercel-labs/agent-browser#398锛夛紝鏆傛椂鍦?Windows 涓婅烦杩?agent-browser 鎶€鑳藉姞杞?
- **agent-browser 鍙嶆娴嬪弬鏁颁紭鍖?*锛氱鐢ㄨ嚜鍔ㄥ寲鎺у埗鏍囧織銆佸尮閰嶇郴缁?locale銆佹渶澶у寲绐楀彛缁曡繃 viewport 鎸囩汗

### Changed
- **骞冲彴鎶€鑳藉睆钄芥満鍒?*锛氭柊澧?`PLATFORM_BLOCKED_SKILLS` 闆嗕腑閰嶇疆锛屾敮鎸佹寜骞冲彴璺宠繃涓嶅彲鐢ㄧ殑鍐呯疆鎶€鑳斤紙seed / wrapper / symlink / API 鍒楄〃缁熶竴杩囨护锛?
- **鍙戝竷鑴氭湰闆嗘垚 GitHub Release 涓婁紶**锛歚publish_release.sh` 鍜?`publish_windows.ps1` 鍦?R2 涓婁紶鍚庤嚜鍔ㄥ皢鏋勫缓浜х墿涓婁紶鍒?GitHub Release

---

## [0.1.30] - 2026-02-28

### Added
- **agent-browser 鍐呯疆娴忚鍣ㄨ嚜鍔ㄥ寲**锛氶泦鎴?agent-browser CLI 浣滀负鍐呯疆鎶€鑳斤紝鏀寔缃戦〉鎴浘銆佽〃鍗曞～鍐欍€佹暟鎹彁鍙?
  - Chromium 鑷姩瀹夎锛堟枃浠堕攣闃插苟鍙戯級
  - 寮€鍙戞ā寮忚嚜鍔ㄥ畨瑁?+ 棣栨浣跨敤鎻愮ず
  - 椤圭洰鎶€鑳藉彸閿€屽悓姝ヨ嚦鍏ㄥ眬鎶€鑳姐€?
- **IM Bot 澶氬獟浣撳彂閫?*锛歋DK 鑷畾涔夊伐鍏?send_media锛屾敮鎸佸彂閫佸浘鐗?鏂囨。鍒?IM
- **浠ｇ悊閰嶇疆鐑洿鏂?*锛歋ettings 淇敼浠ｇ悊鍚庡疄鏃朵紶鎾埌鎵€鏈夎繍琛屼腑 Sidecar
- **MCP 娣诲姞闈㈡澘 JSON 鎵归噺瀵煎叆**锛氭敮鎸佷竴娆℃€у鍏ュ涓?MCP 鏈嶅姟鍣?+ DDG-Search 棰勮
- **宸ヤ綔鍖哄彸閿€岀敤榛樿搴旂敤鎵撳紑銆?*锛氭枃浠跺彲鐢ㄧ郴缁熼粯璁ょ▼搴忔墦寮€
- **妫€娴嬪苟娓呴櫎 settings.json 鐜鍙橀噺瑕嗙洊**锛氶槻姝?CLAUDE_CONFIG_DIR 绛夎鐩栧奖鍝嶈璇?
- **agent-browser 鍙嶆娴嬮粯璁ら厤缃?+ Profile 鎸佷箙鍖?*锛氳嚜鍔ㄧ敓鎴?headed 妯″紡銆佺湡瀹?UA銆佹寔涔呭寲 Profile 鐨勫弽妫€娴嬮厤缃紝瑙ｅ喅鐭ヤ箮/寰崥绛夌綉绔欒鎷︽埅闂

### Fixed
- **Windows Sidecar 鍚姩澶辫触**锛歎NC 璺緞鍓嶇紑瀵艰嚧 Bun 鏃犳硶璇嗗埆璧勬簮璺緞
- **Windows agent-browser 娴忚鍣ㄨ嚜鍔ㄥ寲涓嶅彲鐢?*锛歞aemon 鍚姩澶辫触锛堟棤 Node.js锛? 鍛戒护鎵句笉鍒帮紙Git Bash 涓嶈瘑鍒?.cmd锛?
- **Windows 鎶€鑳藉悓姝ュけ璐?*锛歴ymlink junction 鍒犻櫎闇€瑕?recursive 閫夐」
- **Windows 鍚姩璇婃柇澧炲己**锛氬穿婧冩棩蹇楄法骞冲彴 + 鍚姩 beacon + 鍋ュ悍妫€鏌ュ彲瑙佸寲
- **agent-browser 鏋勫缓浜х墿缂哄け**锛氳繍琛屾椂鎶?"No binary found"
- **agent-browser 鏋勫缓鑴氭湰棰勮鍗℃**锛氭敼鐢ㄩ鐢熸垚 lockfile 绉掔骇瀹夎
- **macOS 鍏瘉澶辫触**锛歛gent-browser 鍘熺敓浜岃繘鍒舵湭绛惧悕
- **Global Sidecar pre-warm 寮傚父**锛氭棤鏁?pre-warm 鍚姩 + Tab pre-warm 瓒呮椂璇潃 + 鍍靛案杩涚▼
- **Global Sidecar 鎰忓鍔犺浇 MCP**锛歋ettings/Launcher 涓嶅簲鍔犺浇鐢ㄦ埛 MCP 閰嶇疆
- **IM Bot 閲嶅惎鍚?"No conversation found" 姝诲惊鐜?*
- **鏂颁細璇濋鏉℃秷鎭?loading 鐘舵€侀棯鏂?*
- **Windows 鏂囦欢閲嶅懡鍚嶅鑷存枃浠惰绉诲埌 AppData 鐩綍**
- **渚涘簲鍟嗛€夋嫨鑿滃崟婧㈠嚭灞忓箷**
- **宸ヤ綔鍖哄ぇ鐩綍鏃犳硶灞曞紑**锛堟潯鐩笂闄?50000锛?
- **macOS 鍏ㄥ睆閫€鍑哄悗 Tab 閬尅绾㈢豢鐏?*
- **Provider 楠岃瘉 auth 閿欒鏈纭娴?*锛歋DK 杩斿洖 403/401 鏃惰鎶ラ獙璇佹垚鍔?

### Changed
- **璺緞 normalize Pit of Success 閲嶆瀯**锛氭簮澶寸粺涓€澶勭悊锛屾秷闄ゆ秷璐圭閲嶅 strip
- **Bun 杈撳嚭鎺ュ叆缁熶竴鏃ュ織**锛歋idecar stdout/stderr 鍙湪鏃ュ織闈㈡澘鏌ョ湅
- **娑堥櫎 Rust 缂栬瘧 warning**锛氬钩鍙板垎绂?graceful shutdown 閫昏緫
- **Code Review 淇**锛氭瀯寤虹増鏈牎楠?+ 绛惧悕澶辫触纭腑鏂?+ 姝讳唬鐮佹竻鐞?

---

## [0.1.29] - 2026-02-27

### Added
- **鐏北鏂硅垷鍙屼緵搴斿晢鎷嗗垎**锛氬師銆岀伀灞卞紩鎿庛€嶆媶鍒嗕负涓や釜鐙珛渚涘簲鍟?
  - 銆岀伀灞辨柟鑸?Coding Plan銆嶏細baseUrl `/api/coding`锛岄璁?Doubao Seed 2.0 Code銆丟LM 4.7銆丏eepSeek V3.2銆並imi K2.5
  - 銆岀伀灞辨柟鑸?API璋冪敤銆嶏細baseUrl `/api/compatible`锛岄璁?Doubao Seed 2.0 Pro/Code Preview/Lite
- **鐢ㄦ埛绾?Skill 鍘熺敓鍙敤**锛歋kill enable/disable 閫氳繃 SDK staging directory 杩囨护锛屾敮鎸侀」鐩骇 symlink 鍚屾
- **杩滅▼ MCP 杩炴帴楠岃瘉**锛氭柊澧?SSE/HTTP 绫诲瀷 MCP 鏈嶅姟鍣ㄧ殑杩炴帴鍙揪鎬ф娴?
- **鏂板闃块噷浜戠櫨鐐间緵搴斿晢**锛欳oding Plan 棰勮锛屾敮鎸?Qwen 3.5 Plus銆並imi K2.5銆丟LM 5銆丮iniMax M2.5

### Fixed
- **绯荤粺浠ｇ悊娉勬紡瀵艰嚧缃戠粶瓒呮椂**锛氭竻鐞嗙户鎵跨殑浠ｇ悊鐜鍙橀噺 + 绂佺敤 SDK 闈炲繀瑕佹祦閲?
- **IM Bot "No conversation found" 姝诲惊鐜?*锛氳繃鏈?session 鑷姩閲嶇疆
- **椋炰功 WebSocket 姝昏繛鎺ユ娴?*锛氬鍔?read timeout 鍙婃椂鍙戠幇鏂嚎
- **Skill symlink 瀹屾暣鎬?*锛欳RUD 鍚屾 + 鎮┖娓呯悊 + 姝讳唬鐮佹竻闄?
- **鍏ㄥ眬 Command 鍚屾鍒伴」鐩洰褰?*锛歋DK 闈欓粯閿欒鍦ㄦ寔涔?Session 涓彲闈犲睍绀?
- **渚涘簲鍟嗗垏鎹㈡寜閽彲鐐瑰嚮鍖哄煙杩囧皬**锛氬澶?hover/click 鍖哄煙鎻愬崌浜や簰浣撻獙

### Changed
- **Skill 鍚屾鏀圭敤椤圭洰绾?symlink**锛氶伩鍏?CLAUDE_CONFIG_DIR 鐮村潖璁㈤槄璁よ瘉
- **Code Review 淇**锛歩s_error 閿欒鏍峰紡 + 鍑芥暟閲嶅懡鍚?+ Windows 娉ㄩ噴

---

## [0.1.28] - 2026-02-26

### Added
- **IM Bot 缇よ亰瀹屾暣鏀寔**锛氬疄鐜扮兢鑱婂叏閾捐矾鍔熻兘
  - 缇ゆ巿鏉冨鎵规祦绋嬶細Bot 鍏ョ兢 鈫?妗岄潰绔?pending/approved 绠＄悊 鈫?缇ゅ唴鎻愮ず娑堟伅
  - 鏅鸿兘瑙﹀彂妯″紡锛歮ention 妯″紡锛園Bot / 鍥炲 Bot / `/ask`锛? always 妯″紡锛圢O_REPLY 闈欓粯锛?
  - 缇よ亰涓婁笅鏂囧寮猴細鍙戦€佽€呰韩浠?`[from: name]`銆丳ending History 绉疮銆佺兢鑱婄郴缁熸彁绀?
  - 瀹夊叏闅旂锛氱兢宸ュ叿榛戝悕鍗曪紙SDK disallowedTools锛夈€丠eartbeat 灞忚斀缇よ亰
  - 鍓嶇 UI锛氱兢鏉冮檺绠＄悊鍒楄〃锛堟姌鍙?寰芥爣锛? 婵€娲绘ā寮忓垏鎹?
  - 椋炰功锛氱敤鎴峰悕 LRU 缂撳瓨銆佺兢浜嬩欢妫€娴嬨€丂mention 妫€娴?
  - Telegram锛歮y_chat_member 璁㈤槄銆乺eply-to-bot 妫€娴嬨€佸ぇ灏忓啓涓嶆晱鎰?@mention
- **ultra-research bundled skill**锛氭柊澧?ultra-research 鍐呯疆鎶€鑳?

### Fixed
- **瀹氭椂浠诲姟涓嶆墽琛?*锛歋DK 鍗囩骇鍚庤姹?`--resume` 鍙傛暟涓烘爣鍑?UUID 鏍煎紡锛屾棫 `cron-im-{uuid}` 鍓嶇紑鏍煎紡琚嫆缁濆鑷磋繘绋嬮€€鍑恒€係ession ID 鏀圭敤绾?UUID锛屽苟澧炲姞涓夌骇 UUID 鏍￠獙绛栫暐鍏煎鍘嗗彶鏁版嵁
- **鐢ㄦ埛娑堟伅鎹㈣绗﹀弻鍊嶆覆鏌?*锛歚whitespace-pre-wrap` CSS 涓?`remarkBreaks` 鎻掍欢鍐茬獊锛孯eactMarkdown 鍦ㄥ潡鍏冪礌闂存彃鍏ョ殑 `\n` 鏂囨湰鑺傜偣琚簩娆℃覆鏌撲负鍙鎹㈣
- **鍥剧墖鑷姩缂╂斁绉昏嚦鍚庣缁熶竴澶勭悊**锛氬墠绔?Canvas API 缂╂斁鏃犳硶瑕嗙洊 IM Bot 鍥剧墖璺緞锛圱elegram/椋炰功鍥剧墖璧?Rust鈫払un 绠￠亾锛夛紝涓?GIF 缂╂斁鍚?mimeType 涓嶄竴鑷淬€傝縼绉诲埌鍚庣 `enqueueUserMessage()` 浣跨敤 jimp 缁熶竴澶勭悊

---

## [0.1.27] - 2026-02-25

### Added
- **Cron 宸ュ叿 runs/status/wake 鑳藉姏澧炲己**锛欼M Bot 鐨?`cron` 宸ュ叿鏂板涓変釜 action
  - `runs`锛氭煡璇换鍔″巻娆℃墽琛岃褰曪紙JSONL 鎸佷箙鍖栵紝涓婇檺 500 鏉★級
  - `status`锛氭煡璇㈠綋鍓?Bot 鐨勪换鍔＄粺璁★紙鎬绘暟/杩愯涓?鏈€杩戞墽琛?涓嬫鎵ц锛?
  - `wake`锛氭墜鍔ㄨЕ鍙戝嵆鏃跺績璺虫鏌ワ紝鏀寔娉ㄥ叆鏂囨湰鍒?Bot Sidecar
- **Cron 浠诲姟 `updatedAt` 瀛楁**锛氳褰曟渶鍚庢椿鍔ㄦ椂闂达紙鍒涘缓/鍚姩/鍋滄/鎵ц/缂栬緫锛夛紝浠诲姟鍒楄〃鎸夋渶杩戞搷浣滄帓搴?

### Fixed
- **Heartbeat 502 Bad Gateway**锛欻eartbeatRunner 鐨?reqwest 瀹㈡埛绔己灏?`.no_proxy()`锛岀郴缁熶唬鐞嗘嫤鎴?localhost 璇锋眰
- **Cron 缁撴灉鏈姇閫掑埌 IM**锛歚deliver_cron_result_to_bot()` 浣跨敤 `reqwest::Client::new()` 鍚屾牱缂哄皯 `.no_proxy()`锛宻ystem-event POST 澶辫触瀵艰嚧蹇冭烦瑙﹀彂鏅€氭彁绀鸿€岄潪 Cron 缁撴灉娉ㄥ叆
- **IM Bot Cron 瀹氭椂浠诲姟缁撴灉鎶曢€掗摼璺笁灞備慨澶?*锛氫竴娆℃€у畾鏃朵换鍔℃墽琛屽悗绔嬪嵆鍋滄瀵艰嚧璺宠繃鎶曢€掋€乭eartbeat JSON 瑙ｆ瀽 `sidecar_port` 绫诲瀷涓嶅尮閰嶃€丆ron session_id 涓?IM peer session_id 涓嶄竴鑷?
- **Tab 闂?Provider/Model 浜ゅ弶姹℃煋**锛歚selectedProviderId` 浠庡叏灞€鍙橀噺鏀逛负 Tab 灞€閮ㄧ姸鎬侊紝閬垮厤鍒囨崲 Tab 鏃舵薄鏌撳叾浠?Tab 鐨勪緵搴斿晢閫夋嫨
- **鐢ㄦ埛娑堟伅姘旀场鎹㈣绗︿笉鏄剧ず**锛歚<HEARTBEAT>` 鏍囩瑙﹀彂 Markdown HTML block 妯″紡锛岀粫杩?remarkBreaks锛岄€氳繃 `whitespace-pre-wrap` 淇
- **浠诲姟涓績鍒楄〃涓嶅埛鏂?*锛氶噸鍚换鍔″悗鍒楄〃涓嶆洿鏂帮紝鏂板 `cron:task-started` 浜嬩欢浠?Rust 鍚屾鍙戝皠锛屽墠绔嵆鏃剁洃鍚埛鏂?
- **Session 娑堟伅璁℃暟褰掗浂**锛歋idecar 閲嶅惎鍚庨鏉℃秷鎭Е鍙?`createSessionMetadata()` + `saveSessionMetadata()` 鍏ㄩ噺鏇挎崲 sessions.json 鏉＄洰锛屽鑷寸疮绉?stats 琚竻绌恒€傛敼涓哄厛妫€鏌ュ凡鏈?metadata 鍐嶅喅瀹氬垱寤烘垨鏇存柊
- **缁熶竴鏃ュ織鏃ユ湡涓嶄竴鑷?*锛欱un 渚?`toISOString()` 浜х敓 UTC 鏃ユ湡锛屼笌 Rust 鏈湴鏃ユ湡涓嶅悓锛孶TC+8 鏃跺尯涓嬫棩蹇楀垎鏁ｅ埌涓嶅悓鏂囦欢

### Changed
- **`local_http` 妯″潡闆嗕腑鍖?*锛氭墍鏈?localhost reqwest 瀹㈡埛绔粺涓€閫氳繃 `crate::local_http::builder()` 鍒涘缓锛屽唴缃?`.no_proxy()`锛屾秷闄ゆ暎钀藉湪 7 涓枃浠朵腑 11 澶?`.no_proxy()` 璋冪敤鐨勯仐婕忛闄?
- **瀹氭椂浠诲姟鍒楄〃鎺掑簭浼樺寲**锛歳unning 缁勬寜 nextExecutionAt 鍗囧簭锛宻topped 缁勬寜 updatedAt 闄嶅簭锛堟渶杩戞湁鎿嶄綔鐨勫湪鍓嶏級

---

## [0.1.26] - 2026-02-24

### Changed
- **鍓嶇閰嶇疆鏈嶅姟鍩熸媶鍒?*锛氬皢 1028 琛?configService.ts 涓婂笣妯″潡鎷嗗垎涓?6 涓煙妯″潡锛坈onfigStore / appConfigService / providerService / mcpService / projectService / projectSettingsService锛夛紝鍘熸枃浠朵繚鐣欎负 barrel re-export锛屾墍鏈夌幇鏈?import 鏃犻渶淇敼
- **ConfigProvider 鍏变韩鐘舵€佹灦鏋?*锛氭柊澧?ConfigProvider 鍙?Context锛圕onfigDataContext + ConfigActionsContext锛夛紝娑堥櫎 useConfig 鐙珛 hook 澶氳皟鐢ㄨ€呯姸鎬佷笉鍚屾闂銆倁seConfig 鏀逛负鍏煎 wrapper锛岀幇鏈夋秷璐硅€呴浂鏀瑰姩
- **娑堥櫎 CONFIG_CHANGED DOM 浜嬩欢妗ユ帴**锛氶厤缃彉鏇撮€氳繃 ConfigProvider 鐨?setState 鐩存帴鍚屾锛屼笉鍐嶄緷璧?window.dispatchEvent 涓存椂鏂规
- **im:bot-config-changed 鐩戝惉涓婄Щ**锛氫粠 ImBotDetail 绉诲叆 ConfigProvider锛屾墍鏈夋秷璐硅€呴€氳繃 Context 鑷姩鑾峰緱鏈€鏂伴厤缃?
- **atomicModifyConfig 缁熶竴鍐欏叆妯″紡**锛歱roviderService 鍜?mcpService 鐨?9 澶勫啓鍏ュ嚱鏁颁粠鎵嬪姩 lock+read+write 鏀逛负 atomicModifyConfig锛宊writeAppConfigLocked 鏀朵负妯″潡绉佹湁
- **IM Bot 閰嶇疆鏋舵瀯缁熶竴**锛氬缓绔?Rust 灞備綔涓?IM Bot 閰嶇疆鍞竴绠＄悊鑰咃紝鍓嶇鍜?IM 鍛戒护鍏变韩鍚屼竴鏉￠厤缃彉鏇撮€氶亾

### Fixed
- **safeWriteJson 骞跺彂璇诲啓绔炴€?*锛氬浠芥楠や粠 rename锛堝垹闄ゅ師鏂囦欢锛夋敼涓?copyFile锛堜繚鐣欏師鏂囦欢锛夛紝娑堥櫎骞跺彂璇诲彇鏃?"No such file or directory" 閿欒
- **safeLoadJson 璇绘搷浣滀腑鍐欐枃浠剁珵鎬?*锛氭敼涓虹函鍙鎭㈠锛屼笉鍦ㄨ鎿嶄綔涓Е鍙戝啓鍏?
- **鍏变韩 isLoading 鍏ㄥ眬闂儊**锛氱Щ闄?Launcher/Settings 鐨勫啑浣?reloadConfig 璋冪敤锛岄伩鍏?ConfigProvider 鍏变韩 isLoading 瀵艰嚧 ImSettings 绛夌粍浠堕棯鐑?
- **Windows 鎵嬪姩妫€鏌ユ洿鏂拌鎶ャ€屽凡鏄渶鏂扮増鏈€?*

---

## [0.1.25] - 2026-02-23

### Added
- **浠诲姟涓績锛圱ask Center锛?*锛氭柊澧炲叏灞€浠诲姟闈㈡澘锛岄泦涓煡鐪嬫墍鏈変細璇濓紙瀵硅瘽銆佸畾鏃朵换鍔°€両M Bot 鍚庡彴浼氳瘽锛?
  - 浼氳瘽鍒楄〃鏀寔鍒嗙被鏍囩锛堝璇?瀹氭椂/IM锛夊拰鏈€鍚庝竴鏉℃秷鎭瑙?
  - 瀹氭椂浠诲姟璇︽儏闈㈡澘锛屽睍绀?cron 淇℃伅鍜岃繍琛岀姸鎬?
  - 鍚庣鏀寔 cron 淇℃伅鑱氬悎銆佸悗鍙颁細璇濇煡璇€両M 浜嬩欢涓婃姤
- **浼氳瘽鍒楄〃 Hover 鑿滃崟**锛氫細璇濆垪琛ㄩ」鏀寔鎮仠鏄剧ず缁熻淇℃伅鍜屽垹闄ゆ搷浣滐紝ConfirmDialog 鏀寔閿洏鎿嶄綔锛圗nter/Escape锛?
- **PlanMode 鏂规瀹℃牳**锛氭帴鍏?SDK 鐨?ExitPlanMode/EnterPlanMode 宸ュ叿
  - ExitPlanMode 鍗＄墖灞曠ず AI 鐢熸垚鐨勬柟妗堝唴瀹癸紝鐢ㄦ埛鍙壒鍑?鎷掔粷
  - 鍗＄墖鍦ㄧ敤鎴峰喅绛栧悗淇濈暀鏄剧ず銆屽凡鎵瑰噯/宸叉嫆缁濄€嶇姸鎬?
  - 鏀寔鏉冮檺妯″紡鐑垏鎹紙杩愯涓垏鎹?Plan 鈫?Auto锛?
  - EnterPlanMode 鑷姩鎵瑰噯锛屾棤闇€鐢ㄦ埛鎵嬪姩纭

### Fixed
- **涓枃鏂囦欢鍚嶅浘鐗囬瑙?500 閿欒**锛氬惈涓枃瀛楃鐨勫浘鐗囪矾寰勫鑷撮瑙堟帴鍙ｈ繑鍥?500
- **Agent 閿欒灞曠ず**锛氭姤閿欐椂灞曠ず璇︾粏閿欒鎻忚堪锛岃€岄潪浠呮樉绀洪敊璇爜
- **ExitPlanMode 鍗＄墖浣嶇疆閿欎綅**锛氬崱鐗囦粠 Message 澶栭儴绉诲叆鍐呴儴锛坰lot 妯″紡锛夛紝瑙ｅ喅鐢ㄦ埛鎵瑰噯鍚庢柊鍐呭銆屾彃鍏ャ€嶅埌鍗＄墖涓婃柟鐨勮瑙夐棶棰?

### Changed
- **鍏ㄥ眬 Overlay 姣涚幓鐠冮伄缃╃粺涓€**锛氭墍鏈?Overlay 閬僵缁熶竴浣跨敤 `bg-black/30 backdrop-blur-sm`
- **ExitPlanMode 鍗＄墖鏍峰紡**锛氬搴︿笌宸ュ叿琛屽榻愶紙鎾戞弧鐖跺鍣級锛屾柟妗堝唴瀹瑰尯楂樺害澧炲姞 30%
- **ProcessRow 绠€鍖?*锛氱Щ闄?thinking 鎸囩ず鍣ㄧ殑鐗规畩棰滆壊鏍峰紡

---

## [0.1.24] - 2026-02-23

### Added
- **OpenAI 鍏煎鍗忚妗ユ帴**锛氬唴缃?Anthropic 鈫?OpenAI Chat Completions API 杞瘧妗ワ紝鏀寔 OpenAI 鍏煎绔偣锛圖eepSeek銆丵wen 绛夛級閫氳繃 loopback 鏋舵瀯鎺ュ叆 Claude Agent SDK銆傚寘鍚畬鏁寸殑璇锋眰/鍝嶅簲杞瘧銆丼SE 娴佸紡浼犺緭銆乣reasoning_content` 鈫?thinking block 鍙屽悜鏄犲皠銆佷唬鐞嗘劅鐭ヤ笂娓歌姹?
- **缁熶竴鏃ュ織瀵煎嚭**锛氳缃?> 閫氱敤 > 杩愯鏃ュ織鍖哄煙鏂板瀵煎嚭鎸夐挳锛屽皢杩?3 澶╃粺涓€鏃ュ織鎵撳寘涓?zip 瀵煎嚭鍒版闈?

### Fixed
- **IM Bot `/provider` & `/model` 鍛戒护閰嶇疆鎸佷箙鍖?*锛氬懡浠ゅ垏鎹?Provider/Model 鍚庢寔涔呭寲鍒?config.json 骞跺悓姝?Sidecar锛屽墠绔缃〉瀹炴椂鍒锋柊
- **IM Bot Session ID 澶卞悓姝?*锛氱涓夋柟 鈫?Anthropic 渚涘簲鍟嗗垏鎹㈡椂 Bun 鍐呴儴鏂板缓 session锛孯ust 渚ч€氳繃 `upgrade_peer_session_id()` 鍚屾 PeerSession + SidecarManager
- **IM Bot auto-start availableProvidersJson 缂哄け**锛氬墠绔惎鍔ㄦ椂鎸佷箙鍖?`availableProvidersJson` 鍒扮鐩橈紝Rust auto-start 杩佺Щ閫昏緫鍏煎鏃ч厤缃?
- **IM Bot `/model` 鍔ㄦ€佹ā鍨嬪垪琛?*锛歚/model` 鍛戒护鏄剧ず褰撳墠渚涘簲鍟嗗彲鐢ㄦā鍨嬬储寮曞垪琛紝鏀寔鎸夊簭鍙烽€夋嫨

---

## [0.1.23] - 2026-02-22

### Fixed
- **IM Bot 绗笁鏂规ā鍨?auto-start 澶辫触**锛歚providerEnvJson`锛堝惈 baseUrl/apiKey/authType锛夊彧鍦ㄥ墠绔墜鍔ㄥ惎鍔ㄦ椂鏋勫缓锛孯ust auto-start 浠庣鐩樿涓嶅埌 鈫?绗笁鏂逛緵搴斿晢锛圖eepSeek銆丮oonshot 绛夛級鎶?"鎵€閫夋ā鍨嬩笉鍙敤"銆傜幇鍦ㄥ墠绔湪鍚姩/鍒囨崲 Provider 鏃舵寔涔呭寲 `providerEnvJson` 鍒?config.json
- **IM Bot auto-start 鍚戝墠鍏煎杩佺Щ**锛歊ust 渚ф柊澧?`migrate_provider_env()`锛屽鏃ч厤缃紙鏃?`providerEnvJson` 瀛楁锛変粠 `providerApiKeys` + 棰勮渚涘簲鍟?baseUrl 鏄犲皠鑷姩閲嶅缓锛岀‘淇濆崌绾у悗棣栨 auto-start 鍗冲彲鐢?
- **IM Bot `/new` 鍛戒护 port 0 宕╂簝**锛欰pp 閲嶅惎鍚庢仮澶嶇殑 session `sidecar_port` 涓?0锛宍/new` 鍙戣捣 HTTP 璇锋眰鍒?`127.0.0.1:0` 瀵艰嚧鎶ラ敊銆傜幇鍦ㄦ娴?port 0 鏃舵湰鍦伴噸缃?session 鍏冩暟鎹?
- **IM Bot SDK 閿欒閫忎紶涓庢湰鍦板寲**锛歋DK `is_error` 鏍囧織姝ｇ‘閫忎紶鍒?IM 绔€佸浘鐗囧巻鍙叉薄鏌撹嚜鍔ㄩ噸缃?session銆佹柊澧?6 绫婚敊璇腑鏂囨湰鍦板寲锛堣璇佸け璐ャ€侀鐜囬檺鍒躲€佷綑棰濅笉瓒炽€佹ā鍨嬩笉鍙敤绛夛級
- **鏇存柊妫€鏌?Toast 閲嶅**锛氬悗鍙颁笅杞借繘琛屼腑鏃堕噸澶嶅脊鍑?姝ｅ湪涓嬭浇鏇存柊"鎻愮ず

---

## [0.1.22] - 2026-02-22

### Added
- **椋炰功 Bot 澶氬獟浣撴帴鏀?*锛氭敮鎸佹帴鏀跺浘鐗囥€佹枃浠躲€侀煶棰戙€佽棰戦檮浠讹紝鍥剧墖璧?SDK Vision锛屾枃浠朵繚瀛樺埌宸ヤ綔鍖?
- **MCP 鍐呯疆鏈嶅姟鍣?args/env 閰嶇疆**锛氬唴缃?MCP 鏈嶅姟鍣ㄦ敮鎸佽嚜瀹氫箟鍚姩鍙傛暟鍜岀幆澧冨彉閲?
- **download-anything 鍐呯疆 Skill**锛氭柊澧炴枃浠朵笅杞?bundled skill
- **Mermaid 鍥捐〃棰勮/浠ｇ爜鍒囨崲**锛歁ermaid 浠ｇ爜鍧楁柊澧為瑙?婧愮爜鍒囨崲鎸夐挳鍜屽鍒舵寜閽?
- **YAML Frontmatter 浠ｇ爜楂樹寒**锛氭枃浠堕瑙堜腑 YAML frontmatter 娓叉煋涓鸿娉曢珮浜唬鐮佸潡
- **涓婁紶鏂囦欢鍔熻兘鍗囩骇**锛歅lus 鑿滃崟銆屼笂浼犲浘鐗囥€嶅崌绾т负銆屼笂浼犳枃浠躲€嶏紝鏀寔鏇村鏂囦欢绫诲瀷

### Fixed
- **蹇冭烦/IM 娑堟伅绔炴€佹潯浠?*锛氬績璺?runner 鏈幏鍙?peer_lock 瀵艰嚧涓庣敤鎴锋秷鎭苟鍙戣闂?imStreamCallback锛岄€犳垚鍝嶅簲涓㈠け鍜屽弻閲?"(No response)"銆傜幇鍦ㄥ績璺充笌鐢ㄦ埛娑堟伅閫氳繃 peer_lock 涓茶鍖栵紝Bun 渚у鍔犵旱娣遍槻寰?
- **Monaco 缂栬緫鍣?CJK 杈撳叆娉?*锛氫慨澶嶄腑鏃ラ煩杈撳叆娉曠粍鍚堣緭鍏ユ椂鐨勯棯鐑佸拰寮傚父琛屼负锛堜袱杞慨澶嶏級
- **Mermaid 鍥捐〃鍔犺浇鍗℃**锛氬鍥捐〃鍦烘櫙涓?Mermaid 娓叉煋鍗″湪 loading 鐘舵€?
- **妯℃€佹鎷栨嫿璇叧闂?*锛氭嫋鎷介€変腑鏂囨湰鍒伴伄缃╁眰鏃朵笉鍐嶈瑙﹀彂鍏抽棴
- **Bot 宸ヤ綔鍖哄鍒舵牎楠?*锛氫粠 bundled mino 澶嶅埗宸ヤ綔鍖烘椂澧炲姞鏍￠獙鍜?fallback
- **椋炰功鍚戝姝ラ浼樺寲**锛氥€屾坊鍔犲簲鐢ㄨ兘鍔?鏈哄櫒浜恒€嶆彁鍓嶅埌 Step 1锛屽噺灏戦厤缃仐婕?

### Changed
- **Launcher 宸ヤ綔鍖洪€夋嫨鍣?*锛氫粠杈撳叆妗嗕笂鏂规诞鍔?pill 绉诲叆杈撳叆妗嗗伐鍏锋爮鍐咃紝甯冨眬鏇寸揣鍑?
- **README 鏇存柊**锛氬悓姝ュ綋鍓嶅姛鑳藉垪琛ㄣ€佹敮鎸佺殑渚涘簲鍟嗗拰鏋舵瀯璇存槑

---

## [0.1.21] - 2026-02-21

### Added
- **Bot 鍒涘缓鍚戝鏂板宸ヤ綔鍖烘楠?*锛氬垱寤?Bot 鏃跺彲鐩存帴閰嶇疆鐙珛宸ヤ綔鍖鸿矾寰?
- **椋炰功 Post 瀵屾枃鏈秷鎭敮鎸?*锛欱ot 鎺ユ敹椋炰功 Post 绫诲瀷娑堟伅锛堝惈浠ｇ爜鍧椼€佸姞绮椼€佸垪琛ㄧ瓑瀵屾枃鏈級锛岃В鏋?text/a/at/img/emotion/code_block 鍏冪礌涓虹函鏂囨湰
- **IM Bot /help 鍛戒护**锛氶涔﹀拰 Telegram Bot 鍧囨敮鎸?`/help` 鏌ョ湅鎵€鏈夊彲鐢ㄥ懡浠?
- **IM Bot /mode 鍛戒护**锛氶€氳繃 `/mode plan|auto|full` 鍒囨崲鏉冮檺妯″紡锛堣鍒?鑷姩/鍏ㄨ嚜涓伙級
- **宸ヤ綔鍖烘枃浠跺崟鍑婚瑙?*锛氬彸渚с€岄」鐩伐浣滃尯銆嶉潰鏉夸腑鍗曞嚮鏂囦欢鐩存帴瑙﹀彂棰勮锛堝師闇€鍙屽嚮锛夛紝Ctrl+鍗曞嚮澶氶€変繚鎸佷笉鍙?

### Fixed
- **椋炰功 Bot 骞界伒娑堟伅**锛歞edup 缂撳瓨鎸佷箙鍖栧埌纾佺洏锛圱TL 72h锛夛紝App 閲嶅惎鍚庝笉鍐嶉噸澶嶅鐞嗛涔﹂噸浼犵殑鏃т簨浠?
- **椋炰功娑堟伅闈欓粯涓㈠け**锛氬惈浠ｇ爜鍧?鍔犵矖绛夋牸寮忕殑娑堟伅锛坢sg_type: post锛変笉鍐嶈蹇界暐
- **IM 鏉ユ簮鏍囩閿欒**锛氶涔︽秷鎭笉鍐嶆樉绀?"via Telegram 缇よ亰"锛屾敼鐢?SOURCE_LABELS 鏄犲皠姝ｇ‘鏄剧ず骞冲彴鍚?
- **Provider API Key 楠岃瘉瓒呮椂**锛氫娇鐢?project-level settingSources 鍜?bypassPermissions 閬垮厤鐢ㄦ埛绾ф彃浠跺姞杞介樆濉?
- **鏂囦欢棰勮 FileReader 鎸傝捣**锛氭坊鍔?onerror/reject 澶勭悊锛岄槻姝?Blob 鎹熷潖鏃?isPreviewLoading 姘镐箙鍗℃
- **Tab 鍏抽棴纭璇脊**锛氭寔涔?Owner 淇濇寔 Sidecar 瀛樻椿鏃惰烦杩囧叧闂‘璁?
- **Telegram 鍚戝杈撳叆椤哄簭**锛氫慨姝ｅ悜瀵兼楠よ緭鍏ユ椤哄簭锛岃烦杩囨寜閽敼涓鸿繑鍥炴寜閽?
- **缁戝畾娑堟伅璇鐞?*锛氬凡缁戝畾鐢ㄦ埛鐨?BIND 娑堟伅闈欓粯蹇界暐锛岄伩鍏嶉噸澶嶅鐞?

### Performance
- **鍓嶇娴佸紡娑堟伅闅旂**锛歅laywright tool.result 浠庡墠绔墺绂伙紝娴佸紡娑堟伅鐘舵€佺嫭绔嬬鐞嗭紝鍑忓皯涓嶅繀瑕佺殑閲嶆覆鏌?

### Changed
- **椋炰功浠ｇ爜鍧楄緭鍑烘牱寮?*锛欰I 鍥炲涓殑浠ｇ爜鍧椾娇鐢?`鈹€鈹€鈹€ 鉁?鈹€鈹€鈹€` 鍒嗛殧绾?+ 鏂滀綋缂╄繘锛屽唴鑱斾唬鐮佹槧灏勪负鍔犵矖+鏂滀綋
- **IM Bot 鐑洿鏂?*锛氭潈闄愭ā寮忋€丮CP 鏈嶅姟鍣ㄣ€丳rovider 绛夐厤缃彉鏇存棤闇€閲嶅惎 Bot
- **Heartbeat 绯荤粺鎻愮ず璇?*锛氬績璺虫鏌ヤ娇鐢ㄧ嫭绔?system prompt锛屼慨澶?Bot 鍋滄/閲嶅惎鍙潬鎬?

---

## [0.1.20] - 2026-02-19

### Added
- **椋炰功 Bot 骞冲彴鏀寔**锛氭柊澧為涔﹂€傞厤鍣紙WebSocket 闀胯繛鎺?+ protobuf锛夛紝涓?Telegram 鍏变韩澶?Bot 鏋舵瀯銆丼ession 璺敱銆佹秷鎭紦鍐?
- **IM Bot 浜や簰寮忔潈闄愬鎵?*锛氶潪 fullAgency 妯″紡涓嬶紝宸ュ叿鏉冮檺璇锋眰閫氳繃椋炰功浜や簰鍗＄墖 / Telegram Inline Keyboard 灞曠ず锛岀敤鎴风偣鍑绘寜閽垨鍥炲鏂囨湰瀹屾垚瀹℃壒
- **ZenMux 棰勮渚涘簲鍟?*锛氭柊澧?ZenMux 浜戞湇鍔″晢鑱氬悎骞冲彴锛屾敮鎸?9 涓璁炬ā鍨嬶紙zenmux/auto銆丟emini 3.1 Pro銆丆laude Sonnet/Opus 4.6 绛夛級

### Fixed
- **椋炰功 WebSocket 浜嬩欢閲嶆斁**锛氭柊澧炴暟鎹抚 ACK 鏈哄埗锛宒edup 缂撳瓨 TTL 浠?30 鍒嗛挓寤堕暱鑷?24 灏忔椂锛岄槻姝㈡柇杩為噸杩炲悗娑堟伅閲嶅澶勭悊
- **IM Bot 鍋滄鎸夐挳鐘舵€佸洖寮?*锛歚toggleBot` 鍐欑洏鍚庢湭璋冪敤 `refreshConfig()` 鍚屾 React 鐘舵€侊紝瀵艰嚧杞 fallback 鍒拌繃鏈熺殑 `cfg.enabled`
- **宸ュ叿杈撳叆鎴柇 UTF-8 panic**锛氭潈闄愬鎵瑰崱鐗囦腑 `tool_input[..200]` 瀛楄妭鎴柇鏀逛负 `char_indices().nth(200)` 瀛楃瀹夊叏鎴柇

---

## [0.1.19] - 2026-02-18

### Added
- **IM 澶?Bot 鏋舵瀯**锛氭敮鎸佸垱寤哄拰绠＄悊澶氫釜 Telegram Bot 瀹炰緥锛岀嫭绔嬮厤缃伐浣滃尯銆佹潈闄愩€丄I 渚涘簲鍟嗗拰 MCP 宸ュ叿
- **IM Bot AI 閰嶇疆**锛氭瘡涓?Bot 鐙珛璁剧疆 Provider/Model/MCP 鏈嶅姟锛屾敮鎸?Telegram `/model` 鍜?`/provider` 鍛戒护鍒囨崲
- **Telegram 澶氬獟浣撴秷鎭敮鎸?*锛氭敮鎸佸浘鐗囷紙SDK Vision锛夈€佽闊炽€侀煶棰戙€佽棰戙€佹枃妗ｏ紙淇濆瓨鍒板伐浣滃尯锛夈€佽创绾搞€佷綅缃€佺浉鍐岋紙500ms 缂撳啿鍚堝苟锛?
- **IM Bot 鑷姩鍚姩**锛氬簲鐢ㄥ惎鍔ㄦ椂鑷姩鎭㈠涓婃杩愯涓殑 Bot

### Fixed
- **Telegram 浠ｇ悊鏀寔**锛氭枃浠朵笅杞藉鐢ㄤ唬鐞嗛厤缃殑 HTTP 瀹㈡埛绔?
- **IM Bot 鍚仠鎸夐挳鐘舵€佸洖寮?*锛氳疆璇㈣烦杩囨鍦ㄦ搷浣滅殑 Bot锛岄伩鍏嶈鐩栦箰瑙傛洿鏂帮紱toggleBot 浣跨敤 ref 璇诲彇鏈€鏂扮姸鎬佹秷闄ら棴鍖呴檲鏃?
- **TodoWriteTool 鐧藉睆宕╂簝**锛氭祦寮?JSON 瑙ｆ瀽涓棿鎬?`todos` 鍙兘涓哄璞¤€岄潪鏁扮粍锛屾敼鐢?`Array.isArray()` 瀹堝崼
- **IM 绉佽亰 emoji 绉婚櫎**锛氬幓鎺?Telegram 绉佽亰娑堟伅鐨勬墜鏈?emoji锛岀兢鑱婁繚鐣欑兢缁勫浘鏍?
- **IM Bot 鍒楄〃椤?UI 闂儊**锛氭秷闄ょ┖鐘舵€侀棯鐑佸拰鎸夐挳棰滆壊闂儊
- **澶氬獟浣撳畨鍏ㄥ姞鍥?*锛氭枃浠跺悕璺緞绌胯秺闃叉姢锛坰anitize_filename锛夈€佷笅杞藉ぇ灏忛檺鍒讹紙20MB锛夈€佸浘鐗囩紪鐮侀檺鍒讹紙10MB锛夈€佸紓姝ユ枃浠?I/O

### Changed
- **IM 浼氳瘽鍒楄〃鏍囩鍖?*锛氱敤骞冲彴鏍囩鏇夸唬 emoji 鏍囪瘑 IM 鏉ユ簮
- **SDK 鍗囩骇**锛歝laude-agent-sdk 鍗囩骇鑷?0.2.45
- **妯″瀷鏇存柊**锛氭柊澧?Sonnet 4.6锛岀Щ闄?Opus 4.5

---

## [0.1.18] - 2026-02-17

### Added
- **鐢ㄦ埛娑堟伅姘旀场 Hover 鑿滃崟**锛氶紶鏍囨偓鍋滄樉绀烘搷浣滆彍鍗曪紙澶嶅埗銆佹椂闂村洖婧級锛孴ooltip 鎻愮ず
- **鏃堕棿鍥炴函鍔熻兘**锛氬洖婧璇濆埌鎸囧畾鐢ㄦ埛娑堟伅涔嬪墠鐨勭姸鎬侊紝鍥為€€鏂囦欢淇敼锛岃鍥炴函鐨勬秷鎭枃鏈仮澶嶅埌杈撳叆妗?
- **Launcher 宸ヤ綔鍖鸿缃弻鍚戝悓姝?*锛氬伐浣滃尯鍗＄墖璁剧疆闈㈡澘鍙樻洿瀹炴椂鍚屾鍒板凡鎵撳紑鐨?Tab

### Performance
- **鎸佷箙 Session 鏋舵瀯**锛歋DK subprocess 鍏ㄧ▼瀛樻椿锛屾秷闄ゆ瘡杞璇濈殑 spawn 鈫?init 鈫?MCP 杩炴帴 鈫?鍘嗗彶閲嶆斁寮€閿€
  - 浜嬩欢椹卞姩 Promise 闂ㄦ帶鏇夸唬 100ms 杞锛屾秷鎭氦浠橀浂寤惰繜
  - 瀵硅瘽寤惰繜涓嶅啀闅忓巻鍙叉秷鎭闀跨嚎鎬ч€€鍖?
  - 鍑€鍑忓皯绾?106 琛屼唬鐮侊紙鍒犻櫎 `executeRewind` 绛夋浠ｇ爜锛?

### Fixed
- **permissionMode 鏄犲皠閿欒**锛氥€岃嚜涓昏鍔ㄣ€嶏紙auto锛夊拰銆岃鍒掓ā寮忋€嶏紙plan锛夋潈闄愭ā寮忓疄闄呬娇鐢ㄤ簡 `default`锛岀幇宸叉纭槧灏勫埌 SDK 鐨?`acceptEdits` 鍜?`plan`
- **璁㈤槄渚涘簲鍟嗚鏄惧彲鐢?*锛氭湭楠岃瘉璁㈤槄鐨勪緵搴斿晢涓嶅啀鏄剧ず涓哄彲鐢紝鍙戦€佹寜閽拰 Enter 閿鍔犱緵搴斿晢鍙敤鎬у畧鍗?
- **鎸佷箙 Session 鍚姩瓒呮椂姝婚攣**锛歴tartup timeout 鏀圭敤缁熶竴涓 `abortPersistentSession()`锛岃В闄?generator Promise 闂ㄦ帶闃诲
- **Rewind SDK 鍘嗗彶鏈埅鏂?*锛歚resumeSessionAt` 鍦?pre-warm 涓纭紶閫掞紝纭繚 SDK 鍘嗗彶涓庡墠绔悓姝ユ埅鏂?
- **Rewind 鍚?AI 閲嶅宸插洖绛斿唴瀹?*锛歛ssistant `sdkUuid` 鏀瑰瓨鏈€鍚庝竴鏉℃秷鎭紙text锛夎€岄潪绗竴鏉★紙thinking锛夛紝纭繚 `resumeSessionAt` 淇濈暀瀹屾暣鍥炲
- **瓒呮椂閾捐矾瀵归綈**锛欳ron 鎵ц瓒呮椂 11min 鈫?60min锛屾櫤璋?AI 瓒呮椂 50min 鈫?10min锛孭ermission 绛夊緟 5min 鈫?10min
- **鐢ㄦ埛娑堟伅姘旀场瀹藉害**锛氭渶澶у搴︽敼涓哄鍣?2/3锛屾枃瀛楀厛妯悜鎵╁睍鍐嶆崲琛?

---

## [0.1.17] - 2026-02-16

### Added
- **宸ヤ綔鍖鸿浣忔ā鍨嬪拰鏉冮檺妯″紡**锛氭瘡涓伐浣滃尯鐙珛淇濆瓨鏈€杩戜娇鐢ㄧ殑 model 鍜?permissionMode锛屽垏鎹㈡椂鑷姩鎭㈠

### Performance
- **Tab 鍒囨崲鎬ц兘娣卞害浼樺寲**锛氶殧绂?isActive 鍒扮嫭绔?TabActiveContext锛宑ontent-visibility 寤惰繜娓叉煋锛岀粍浠?memo + ref 绋冲畾鍖栵紝娑堥櫎鍒囨崲鏃跺叏閲忛噸娓叉煋

### Fixed
- **鍚姩椤靛浘鐗囩矘璐存姤閿?* + Tab 鏍忓崟鍑讳笉閫変腑
- **棣栨鍚姩鍗℃**锛歱rojects.json 鎹熷潖鎭㈠ + 鏃ュ織閲嶅淇
- **Windows 鏇存柊閲嶅惎 bun 杩涚▼鏈竻鐞?*锛歬ill_process 鏀圭敤 taskkill /T /F 鏉€杩涚▼鏍戯紝鏂板 shutdown_for_update 闃诲绛夊緟鎵€鏈夎繘绋嬮€€鍑猴紝Settings 椤垫洿鏂版寜閽悓姝ヤ慨澶?
- **JSON 鎸佷箙鍖栧姞鍥?*锛氭墍鏈?JSON 閰嶇疆鏂囦欢缁熶竴浣跨敤鍘熷瓙鍐欏叆锛?tmp 鈫?.bak 鈫?rename锛夛紝涓夌骇鎭㈠閾撅紙.json 鈫?.bak 鈫?.tmp锛? 缁撴瀯鏍￠獙锛岄槻姝㈣繘绋嬪穿婧冨鑷存暟鎹涪澶?

---

## [0.1.16] - 2026-02-14

### Added
- **鍚姩椤垫敼鐗堚€斺€斾换鍔′紭鍏堟ā寮?*锛氬乏渚?BrandSection 鏂板鍏ㄥ姛鑳借緭鍏ユ + 宸ヤ綔鍖洪€夋嫨鍣紝鏀寔鐩存帴鍙戦€佹秷鎭惎鍔ㄥ伐浣滃尯
  - 宸ヤ綔鍖洪€夋嫨鍣細榛樿/鏈€杩戞墦寮€鍒嗙粍銆佸悜涓婂睍寮€鑿滃崟
  - 杈撳叆妗嗗鐢?SimpleChatInput锛屾敮鎸佹枃鏈€佸浘鐗囥€丳rovider/Model銆佹潈闄愭ā寮忋€丮CP 宸ュ叿閫夋嫨
  - 鍙戦€佽缃嚜鍔ㄦ寔涔呭寲锛屼笅娆″惎鍔ㄦ仮澶嶄笂娆￠€夋嫨
- **榛樿宸ヤ綔鍖?mino**锛氬唴缃?openmino 棰勮宸ヤ綔鍖猴紝棣栨鍚姩鑷姩澶嶅埗鍒扮敤鎴风洰褰?
- **Settings 榛樿宸ヤ綔鍖洪厤缃?*锛氶€氱敤璁剧疆鏂板榛樿宸ヤ綔鍖洪€夋嫨锛岃嚜瀹氫箟 CustomSelect 鏇挎崲鍘熺敓 select
- **Windows setup 琛ュ厖 mino 鍏嬮殕**锛歚setup_windows.ps1` 涓?macOS `setup.sh` 瀵归綈

### Changed
- **Launcher 鍙充晶闈㈡澘绮剧畝**锛氱Щ闄ゅ揩鎹峰姛鑳藉尯鍧楋紝宸ヤ綔鍖哄崱鐗囩簿绠€涓哄彲鐐瑰嚮鍙屽垪绱у噾鍗＄墖
  - 绉婚櫎 Provider 閫夋嫨鍣ㄣ€佸惎鍔ㄦ寜閽€佷笁鐐硅彍鍗?
  - 鏁村崱鐐瑰嚮鍚姩锛屽彸閿笂涓嬫枃鑿滃崟绉婚櫎宸ヤ綔鍖?
  - 宸ヤ綔鍖哄垪琛ㄤ粠鍗曞垪鏀逛负鍙屽垪 grid 甯冨眬
- **瑙嗚缁熶竴涓庣粏鑺傛墦纾?*
  - Launcher 宸﹀彸鍖哄煙鑳屾櫙鑹茬粺涓€锛屽垎鍓茬嚎鏀逛负涓嶅埌椤剁殑娴姩绾?
  - Settings 渚ц竟鏍忓垎鍓茬嚎鍚屾鏀逛负娴姩绾?
  - 鍝佺墝鏍囬瀛楀彿璋冨皬銆佸瓧闂磋窛鍔犲锛孲logan 鏇存柊涓轰腑鏂?
  - MCP 宸ュ叿鑿滃崟寮€鍏虫牱寮忓榻愯缃〉锛坅ccent 鏆栬壊 + 鐧借壊婊戝潡锛?
  - Provider/MCP 闈欐€佸崱鐗囩Щ闄ゆ棤鏁?hover 闃村奖
- **鏃ュ織闈㈡澘鏀圭増**锛氳繃婊ゅ櫒涓夌粍閲嶆瀯銆佹柊澧炲鍑哄姛鑳姐€侀粯璁ら殣钘?stream/analytics

### Removed
- 绉婚櫎 Launcher 姝讳唬鐮侊細subscriptionStatus 鏃犵敤 API 璋冪敤銆乷nOpenSettings 姝?prop銆丵uickAccess 缁勪欢

---

## [0.1.15] - 2026-02-13

### Added
- **鏂囦欢棰勮鍣?Markdown 鏈湴鍥剧墖鍔犺浇**锛氱浉瀵硅矾寰勫紩鐢ㄧ殑鍥剧墖閫氳繃 download API 瑙ｆ瀽鏄剧ず锛屾敮鎸?`./`銆乣../` 璺緞
- **MiniMax 棰勮鏂板妯″瀷**锛歁2.5銆丮2.5-lightning锛孧2.5 璁句负榛樿
- **鏂囦欢棰勮鍣ㄩ《閮ㄤ俊鎭紭鍖?*锛氭枃浠跺ぇ灏忔敼 KB/MB 鏍煎紡銆佸壇鏍囬鏀硅矾寰勬樉绀恒€佹柊澧炪€屾墦寮€鎵€鍦ㄦ枃浠跺す銆嶆寜閽?
- **macOS 璺緞鏄剧ず缂╃煭**锛氬叏灞€璺緞灞曠ず灏?`/Users/<name>/` 鏇挎崲涓?`~/`

### Performance
- 娴佸紡娓叉煋鎬ц兘浼樺寲锛氭秷闄ょ骇鑱旈噸娓叉煋锛岃緭鍏ユ/渚ц竟鏍忎笉鍐嶅崱椤?

### Fixed
- 淇娴佸紡鍥炲涓钀藉垎瑁傦紙闃插尽鎬у悎骞剁浉閭绘枃鏈潡锛?
- 淇绯荤粺鏆楄壊涓婚瀵艰嚧 UI 棰滆壊寮傚父锛堝己鍒舵棩闂存ā寮忥級

---

## [0.1.14] - 2026-02-11

### Added
- **鍚庡彴浼氳瘽瀹屾垚**锛欰I 娴佸紡鍥炲涓垏鎹㈠璇?鍏抽棴鏍囩椤典笉鍐嶄涪澶辨暟鎹紝鏃?Sidecar 鍦ㄥ悗鍙扮户缁繍琛岀洿鍒板洖澶嶅畬鎴?
- **鎵嬪姩妫€鏌ユ洿鏂?*锛氳缃〉銆屽叧浜庛€嶅尯鍩熷鍔犳鏌ユ洿鏂版寜閽笌涓嬭浇杩涘害灞曠ず
- **MCP 鏈嶅姟鍣ㄧ紪杈?*锛氳嚜瀹氫箟 MCP 鍗＄墖澧炲姞璁剧疆鎸夐挳锛屽鐢ㄦ坊鍔犲脊绐楃紪杈戦厤缃?
- **鏂板棰勮渚涘簲鍟?*锛氱鍩烘祦鍔?SiliconFlow锛圞imi K2.5銆丟LM 4.7銆丏eepSeek V3.2銆丮iniMax M2.1銆丼tep 3.5 Flash锛?
- **渚涘簲鍟嗐€屽幓瀹樼綉銆嶉摼鎺?*锛? 涓璁句緵搴斿晢鍗＄墖澧炲姞瀹樼綉鍏ュ彛
- **鏅鸿氨 AI 鏂板 GLM 5 妯″瀷**
- **Settings 鍙屾爮甯冨眬**锛氫緵搴斿晢銆丮CP銆佹妧鑳姐€丄gent 椤甸潰缁熶竴涓哄弻鏍忓崱鐗囩綉鏍?

### Changed
- Settings 椤甸潰鏍峰紡鍏ㄩ潰缁熶竴锛圱oggle銆丅utton銆丆ard銆両nput銆丮odal 鍏?24 澶勫榻愶級

### Fixed
- 淇棣栨秷鎭?5~13 绉掑欢杩燂紙stale resumeSessionId + 妯″瀷鏈悓姝ュ鑷撮樆濉烇級
- 淇缂栬緫渚涘簲鍟嗕繚瀛樻椂 API Key 琚竻绌猴紙React config 鐘舵€佽鐩栫鐩樻暟鎹級
- 淇瀹氭椂浠诲姟瓒呮椂瀵艰嚧娴佸紡鏁版嵁涓㈠け锛堝洓灞傞槻寰★級
- 淇鑷畾涔?MCP 鍚敤妫€娴嬫壘涓嶅埌绯荤粺 npx/node锛圥ATH 鐜鍙橀噺鏈紶閫掞級
- 淇 MCP 璁剧疆鎸夐挳鏃犲搷搴?& 鍒囨崲 Tab 娈嬬暀 MCP 闈㈡澘锛圡odal 娓叉煋浣嶇疆閿欒锛?
- 淇 Launcher 绉婚櫎鎸夐挳浣跨敤鏈畾涔?CSS 鍙橀噺 `--danger`
- 淇 Windows CSP 閰嶇疆缂哄け瀵艰嚧 IPC 閫氫俊澶辫触

---

## [0.1.13] - 2026-02-10

### Added
- **娑堟伅闃熷垪**锛欰I 鍝嶅簲涓彲杩藉姞鍙戦€佹秷鎭紝鎺掗槦娑堟伅鍦ㄥ綋鍓嶅搷搴斿畬鎴愬悗鑷姩鎵ц
  - 鎺掗槦娑堟伅鍚堝苟涓哄彸瀵归綈鍗婇€忔槑闈㈡澘锛屾敮鎸佸彇娑堝拰绔嬪嵆鍙戦€佹搷浣?
  - 閲囩敤 Optimistic UI 妯″紡锛屽洖杞﹀嵆娓呯┖杈撳叆妗?
  - 涓庡績璺冲惊鐜吋瀹癸細Cron 娑堟伅璧版甯搁槦鍒楋紝涓嶄腑鏂綋鍓?AI 鍝嶅簲
- **鍚庡彴浠诲姟瀹炴椂缁熻**锛氬悗鍙?Agent 杩愯鏃舵樉绀哄疄鏃惰繍琛屾椂闂村拰宸ュ叿璋冪敤娆℃暟
  - 閫氳繃杞 output_file 鑾峰彇澧為噺鏁版嵁锛? 绉掑埛鏂?
  - 鎶樺彔瑙嗗浘鏄剧ず"鍚庡彴"寰芥爣鍜?(鍚庡彴)"鏍囩鍚庣紑
- **鑷畾涔夋湇鍔″晢璁よ瘉鏂瑰紡閫夋嫨鍣?*锛氬垱寤?缂栬緫鑷畾涔夋湇鍔″晢鏃跺彲閫夋嫨 AUTH_TOKEN 鎴?API_KEY
- **宸ヤ綔鍖烘枃浠跺す鍙抽敭鍒锋柊**锛氭枃浠跺す鍙抽敭鑿滃崟鏂板銆屽埛鏂般€嶆寜閽紝ContextMenu 缁勪欢鏀寔鍒嗛殧绾?

### Changed
- **鍋滄鎸夐挳涓夋€佷氦浜?*锛氱偣鍑诲仠姝㈡寜閽珛鍗虫樉绀?鍋滄涓?瑙嗚鍙嶉锛圠oader 鏃嬭浆锛夛紝鍚庣涓柇瓒呮椂浠?10s 缂╃煭鑷?5s

### Fixed
- 淇鍘嗗彶浼氳瘽鍒囨崲渚涘簲鍟嗘椂 "Session ID already in use" 閿欒锛堝尯鍒嗗巻鍙?鏂颁細璇濈殑 resume 绛栫暐锛?
- 淇 Provider 鍒囨崲鏃?pre-warm 鏈畬鎴愬鑷?resume 鏃犳晥 session ID 鐨勯敊璇?
- 淇 Cron single_session 妯″紡涓嬭涓柇褰撳墠 AI 鍝嶅簲
- 淇闃熷垪 SSE 浜嬩欢鏈敞鍐屽鑷村墠绔帓闃熼潰鏉夸笉鏄剧ず
- 淇蹇冭烦寰幆鐘舵€佹爮鑳屾櫙閫忔槑瀵艰嚧鍐呭閫忓嚭
- 淇鎺掗槦闈㈡澘涓庡績璺崇姸鎬佹爮灞傜骇椤哄簭锛堝績璺冲缁堢揣璐磋緭鍏ユ锛?

### Security
- 淇鍚庡彴浠诲姟杞绔偣璺緞绌胯秺婕忔礊锛坮esolve + homeDir 鏍￠獙锛?
- 閿欒娑堟伅 ID 鏀圭敤 crypto.randomUUID() 閬垮厤纰版挒
- queue:started 骞挎挱鎼哄甫 attachments锛屾秷闄ゅ墠绔檮浠舵暟鎹簮涓嶅彲闈犻殣鎮?

---

## [0.1.12] - 2026-02-08

### Added
- **AI 杈撳嚭璺緞鍙氦浜?*锛氬璇濅腑鍐呰仈浠ｇ爜濡傛灉鏄湡瀹炲瓨鍦ㄧ殑鏂囦欢/鏂囦欢澶硅矾寰勶紝鑷姩鏄剧ず铏氱嚎涓嬪垝绾匡紝鐐瑰嚮鎴栧彸閿脊鍑哄揩鎹疯彍鍗曪紙棰勮銆佸紩鐢ㄣ€佹墦寮€鎵€鍦ㄦ枃浠跺す锛?

### Fixed
- **Tab 鏍忚Е鎺ф澘浜や簰浼樺寲**锛歁ac 瑙︽帶鏉胯交瑙﹀垏鎹?Tab 涓嶅啀璇Е鍙戞嫋鎷?
- **Tab 鍏抽棴鎸夐挳鍋跺皵鏃犲搷搴?*锛氱缉灏忔嫋鎷界洃鍚寖鍥磋嚦鏍囬鍖哄煙锛屾墿澶у叧闂寜閽儹鍖?
- **Monaco Editor 澶ф枃浠跺崱姝?*锛氬欢杩熸寕杞界紪杈戝櫒 + 澶ф枃浠惰嚜鍔ㄩ檷绾х函鏂囨湰妯″紡
- **鍥剧墖鏂囦欢鍙抽敭棰勮鑿滃崟**锛氬彸閿彍鍗曠殑銆岄瑙堛€嶉€夐」鐜板湪瀵瑰浘鐗囨枃浠朵篃鍙敤

---

## [0.1.11] - 2026-02-06

### Added
- **Sub-Agent 鑳藉姏绠＄悊**锛氫负 AI 閰嶅澶氱"涓撳瑙掕壊"锛屾ā鍨嬭嚜涓诲垽鏂綍鏃跺娲?
  - 鏀寔鍏ㄥ眬 Agent锛坄~/.hamuna/agents/`锛夊拰椤圭洰 Agent锛坄.claude/agents/`锛夊弻灞傜鐞?
  - Agent 瀹氫箟鏂囦欢涓?Claude Code 鏍煎紡瀹屽叏鍏煎锛圡arkdown + YAML Frontmatter锛?
  - 鍙厤缃伐鍏烽檺鍒躲€佹ā鍨嬮€夋嫨銆佹潈闄愭ā寮忋€佹渶澶ц疆娆＄瓑
  - 椤圭洰宸ヤ綔鍖烘敮鎸佸紩鍏ュ叏灞€ Agent锛堝紩鐢ㄦ満鍒讹紝瀹炴椂鍚屾锛?
  - 鍚敤/绂佺敤鎺у埗锛岀鐢ㄧ殑 Agent 涓嶆敞鍏?SDK
  - 浠?Claude Code 鍚屾鍏ㄥ眬 Agent
- **Chat 渚ц竟鏍忋€孉gent 鑳藉姏銆嶉潰鏉?*锛氬睍绀哄綋鍓嶉」鐩凡鍚敤鐨?Sub-Agents / Skills / Commands
  - 鎶樺彔/灞曞紑闈㈡澘锛屾寜绫诲瀷鍒嗙粍鏄剧ず
  - 鎮仠鏌ョ湅鎻忚堪锛岀偣鍑?Skill/Command 鎻掑叆鍒拌緭鍏ユ
  - 鍙抽敭鑿滃崟蹇€熻烦杞缃〉
- **棰勭疆鍐呯疆鎶€鑳?*锛氬紑绠卞嵆鐢?6 涓父鐢ㄦ妧鑳?
  - docx锛圵ord 鏂囨。锛夈€乸df銆乸ptx锛圥PT锛夈€亁lsx锛圗xcel锛夈€乻kill-creator锛堟妧鑳藉垱寤哄悜瀵硷級銆乻ummarize锛堝唴瀹规憳瑕侊級
  - 棣栨鍚姩鑷姩绉嶅瓙鍒?`~/.hamuna/skills/`锛屼笉瑕嗙洊鐢ㄦ埛宸叉湁鍐呭
- **鍏ㄥ眬鎶€鑳藉惎鐢?绂佺敤**锛歋ettings 鎶€鑳藉垪琛ㄦ敮鎸?toggle 寮€鍏?
  - 绂佺敤鐨勬妧鑳戒笉鍑虹幇鍦?`/` 鏂滄潬鍛戒护鍜岃兘鍔涢潰鏉夸腑
  - 鐘舵€佹寔涔呭寲鍒?`~/.hamuna/skills-config.json`

### Changed
- **缁熶竴 Session ID 鏋舵瀯**锛氶€氳繃 SDK 0.2.33 鏂扮壒鎬ф秷闄ゅ弻 ID 鏄犲皠锛屾柊 session 鍦ㄤ骇鍝佸眰鍜?SDK 灞備娇鐢ㄥ悓涓€ ID
- 鍗囩骇 Claude Agent SDK 鍒?0.2.34
- **SDK 棰勭儹鏈哄埗**锛氭墦寮€ Tab 鏃舵彁鍓嶅惎鍔?SDK 瀛愯繘绋嬪拰 MCP 鏈嶅姟鍣紝娑堥櫎棣栨鍙戦€佹秷鎭殑鍐峰惎鍔ㄥ欢杩?
  - 500ms 闃叉姈鎵归噺澶勭悊蹇€熼厤缃彉鏇?
  - 棰勭儹澶辫触鑷姩閲嶈瘯锛堟渶澶?3 娆★級锛岄厤缃彉鏇存椂閲嶇疆
  - 棰勭儹浼氳瘽瀵瑰墠绔笉鍙锛岄鏉℃秷鎭椂鏃犵紳鍒囨崲涓烘椿璺冪姸鎬?
- **MCP 鐗堟湰閿佸畾**锛氶璁?MCP 鏈嶅姟锛圥laywright锛夐攣瀹氬埌鍏蜂綋鐗堟湰鍙凤紝閬垮厤姣忔鍚姩鐨?npm 娉ㄥ唽琛ㄦ煡璇㈠欢杩燂紙2-5s锛?
- **缃戠粶浠ｇ悊璁剧疆绉昏嚦銆岄€氱敤銆?*锛氫粠銆屽叧浜?- 寮€鍙戣€呮ā寮忋€嶇Щ鑷炽€岄€氱敤璁剧疆銆嶏紝鏅€氱敤鎴峰彲鐩存帴浣跨敤
- Settings 椤甸潰鏂板 Agents 鍒嗗尯锛屼笌 Skills 骞崇骇
- WorkspaceConfigPanel 鏂板 Agents Tab

---

## [0.1.10] - 2026-02-05

### Added
- **瀹氭椂浠诲姟鍔熻兘**锛氳 AI Agent 鎸夎瀹氬懆鏈熻嚜鍔ㄦ墽琛屼换鍔?
  - 鏀寔璁剧疆浠诲姟闂撮殧鏃堕棿锛堝垎閽燂級
  - 澶氱缁撴潫鏉′欢锛氭埅姝㈡椂闂淬€佹墽琛屾鏁般€丄I 涓诲姩閫€鍑?
  - 杩愯妯″紡锛氬崟 Session 鎸佺画鎵ц / 姣忔鏂板缓 Session
  - 浠诲姟杩愯鏃惰緭鍏ユ鏄剧ず鐘舵€侀伄缃╋紝鏀寔鏌ョ湅璁剧疆鍜屽仠姝换鍔?
  - 鍘嗗彶璁板綍涓樉绀恒€屽畾鏃躲€嶆爣绛炬爣璇?
- **鍚庡彴杩愯鏀寔**锛氬簲鐢ㄥ彲鏈€灏忓寲鍒扮郴缁熸墭鐩樻寔缁繍琛?
  - 鐐瑰嚮鍏抽棴鎸夐挳鏈€灏忓寲鍒版墭鐩橈紙鍙湪璁剧疆涓叧闂級
  - 鎵樼洏鍙抽敭鑿滃崟锛氭墦寮€銆佽缃€侀€€鍑?
  - macOS 鐐瑰嚮 Dock 鍥炬爣鎭㈠绐楀彛
  - macOS 鑿滃崟鏍忎娇鐢ㄦ爣鍑嗘ā鏉垮浘鏍?
  - 閫€鍑烘椂鑻ユ湁杩愯涓换鍔′細寮圭獥纭
- **閫氱敤璁剧疆椤甸潰**锛氭柊澧炪€岄€氱敤銆嶈缃?Tab
  - 寮€鏈哄惎鍔ㄥ紑鍏?
  - 鏈€灏忓寲鍒版墭鐩樺紑鍏?
  - 浠诲姟娑堟伅閫氱煡寮€鍏?
- **鎶€鏈灦鏋勫崌绾?*锛歋ession-Centric Sidecar 绠＄悊锛屾敮鎸佸鍏ュ彛锛圱ab/瀹氭椂浠诲姟锛夊叡浜?Agent 瀹炰緥

---

## [0.1.9] - 2026-02-02

### Added
- **MCP 闆堕棬妲涗娇鐢?*锛氶璁?MCP锛堝 Playwright锛変娇鐢ㄥ唴缃?bun 鎵ц锛屾棤闇€瀹夎 Node.js
- **MCP 杩愯鏃舵娴?*锛氬惎鐢ㄨ嚜瀹氫箟 MCP 鏃惰嚜鍔ㄦ娴嬪懡浠ゆ槸鍚﹀瓨鍦紝涓嶅瓨鍦ㄥ垯寮圭獥寮曞涓嬭浇
- **绯荤粺閫氱煡**锛欰I 浠诲姟瀹屾垚銆佹潈闄愯姹傘€侀棶绛旂‘璁ゆ椂鑷姩鍙戦€佺郴缁熼€氱煡锛堢獥鍙ｅけ鐒︽椂锛?
- 鎶€鑳?鎸囦护鍗＄墖灞曠ず浣滆€呬俊鎭?
- Chat 椤甸潰椤堕儴鏄剧ず褰撳墠椤圭洰鍚嶇О

### Changed
- 椤圭洰璁剧疆鍙睍绀洪」鐩骇鏁版嵁锛屾柊澧炪€屾煡鐪嬬敤鎴锋妧鑳?鎸囦护銆嶈烦杞摼鎺?
- 椤圭洰璁剧疆鍥炬爣鏀逛负榛戝簳鐧借壊榻胯疆
- 杈撳叆妗嗚瑙変紭鍖栵細鏇村ぇ鐨勫瓧鍙峰拰琛岄珮
- 蹇嵎鍔熻兘鍗＄墖鏀逛负妯悜甯冨眬
- 椤圭洰宸ヤ綔鍖烘姌鍙犳寜閽Щ鑷虫爣棰樻爮鏈€鍙崇

### Fixed
- 褰诲簳淇 Chat 椤甸潰婊氬姩鍥炲脊闂
- **Windows 10 1909 鍏煎鎬т慨澶?*锛氬畨瑁呯▼搴忚嚜鍔ㄥ畨瑁?Git for Windows锛圕laude Agent SDK 渚濊禆锛?

---

## [0.1.8] - 2026-02-01

### Added
- **Analytics 绯荤粺**
  - 鍖垮悕浣跨敤缁熻锛屽府鍔╂敼杩涗骇鍝佷綋楠?
  - 榛樿鍏抽棴锛岄渶閫氳繃鐜鍙橀噺 `HAMUNA_ANALYTICS_ENABLED=true` 鍚敤
  - 鏀寔浜嬩欢鎵归噺鍙戦€併€侀槻鎶栥€佽妭娴侊紙姣忓垎閽熸渶澶?200 浜嬩欢锛?
  - 鏁版嵁鍔犲瘑浼犺緭锛屼笉鏀堕泦浠讳綍鏁忔劅淇℃伅锛堜唬鐮併€佸璇濆唴瀹圭瓑锛?
  - device_id 鎸佷箙鍖栧瓨鍌ㄥ埌 `~/.hamuna/device_id`锛堣法瀹夎淇濇寔涓€鑷达級


---

## [0.1.7] - 2026-01-31

### Added
- Windows 骞冲彴寮€鍙戝伐鍏凤紙`build_dev_win.ps1`锛?
- 璁剧疆椤甸潰銆屽叧浜庛€嶆柊澧炵敤鎴蜂氦娴佺兢浜岀淮鐮侊紙鑷姩缂撳瓨锛岀绾垮彲鐢級
- 浠ｇ悊閰嶇疆鏀寔锛圫ettings > About > Developer Mode锛?
  - 鏀寔 HTTP/HTTPS/SOCKS5 鍗忚
  - 鑷姩搴旂敤浜?Claude Agent SDK 鍜屽簲鐢ㄦ洿鏂颁笅杞?

### Changed
- 鏀硅繘 Windows 瀹夎鍣ㄥ崌绾т綋楠岋紝鏀寔鐩存帴瑕嗙洊瀹夎锛堟棤闇€鍏堝嵏杞芥棫鐗堟湰锛?
- 浼樺寲缃戠粶杩炴帴姹犻厤缃紙闄嶄綆璧勬簮鍗犵敤锛?

### Fixed
- **Windows 骞冲彴鍏抽敭淇**锛?
  - 淇 Windows 鐢熶骇鍖呮棤娉曞惎鍔ㄧ殑闂
  - 淇 Sidecar 杩炴帴澶辫触锛堜唬鐞嗛厤缃啿绐侊級
  - 淇 Windows Tauri IPC 閫氫俊閿欒锛圕SP 閰嶇疆涓嶅畬鏁达級
  - 淇鏋勫缓鑴氭湰瀵艰嚧鐨勯厤缃紦瀛橀棶棰?
  - 淇鍚姩椤靛伐浣滃尯鍚嶇О鏄剧ず瀹屾暣璺緞锛堝簲鏄剧ず鏂囦欢澶瑰悕锛?
  - 淇宸ュ叿寰界珷 Windows 璺緞鏄剧ず闂锛? 澶勶級
- 淇浜岀淮鐮佸姞杞藉け璐ラ棶棰橈紙Windows CSP 闄愬埗锛?
- 淇浠ｇ悊鐜涓?localhost 杩炴帴澶辫触
- 淇 Tab 鍏抽棴纭瀵硅瘽妗嗘棤鏁堬紙姝ｅ湪鐢熸垚鏃跺叧闂湭琚樆姝級
- 淇 Windows 鍏抽棴鏈€鍚庝竴涓?Tab 鏃剁▼搴忛€€鍑?
- 淇 React ref 鍦ㄦ覆鏌撴湡闂存洿鏂帮紙ESLint 璀﹀憡锛?
- 淇澶氶」浠ｇ爜璐ㄩ噺闂锛堣繘绋嬫竻鐞嗙珵鎬併€侀敊璇鐞嗙瓑锛?

### Technical
- 缁熶竴浠ｇ悊閰嶇疆妯″潡锛屾秷闄や唬鐮侀噸澶?
- Tab 鍏抽棴纭閲嶆瀯锛氫娇鐢?ConfirmDialog 鏇夸唬 window.confirm()锛堢鍚?React 澹版槑寮忕紪绋嬶級
- 璺緞澶勭悊鏍囧噯鍖栵細浼樺厛浣跨敤 Tauri `basename()` API锛屽悓姝ュ満鏅娇鐢?`/[/\\]/` 姝ｅ垯
- 瀹屽杽閿欒澶勭悊鍜屾棩蹇楄褰?
- 澧炲己鏋勫缓鑴氭湰鍋ュ．鎬э紙娓呯悊楠岃瘉銆佸閿欏鐞嗭級
- 鏂板鎶€鏈枃妗ｏ細浠ｇ悊閰嶇疆銆佹瀯寤洪棶棰樻帓鏌ャ€乄indows 骞冲彴鎸囧崡

**璇﹁**: [specs/prd/prd_0.1.7.md](./specs/prd/prd_0.1.7.md)

---

## [0.1.6] - 2026-01-30

### Added
- **Windows 瀹㈡埛绔敮鎸?*
  - NSIS 瀹夎鍖?(`HamunaAgent_x.x.x_x64-setup.exe`)
  - 渚挎惡鐗?ZIP (`HamunaAgent_x.x.x_x86_64-portable.zip`)
  - 鑷姩鏇存柊鏀寔锛堝叡鐢?Tauri 绛惧悕瀵嗛挜锛?
- 鏂板 Windows 鏋勫缓鑴氭湰
  - `setup_windows.ps1` - 鐜鍒濆鍖?
  - `build_windows.ps1` - 鏋勫缓鑴氭湰
  - `publish_windows.ps1` - 鍙戝竷鑴氭湰锛堝惈 `latest_win.json` 鐢熸垚锛?
- 鏂板 `src/server/utils/platform.ts` 璺ㄥ钩鍙板伐鍏锋ā鍧?
- **鏀寔 `server_tool_use` 鍐呭鍧楃被鍨?*锛堢涓夋柟 API 濡傛櫤璋?GLM-4.7 鐨勬湇鍔＄宸ュ叿璋冪敤锛?
- **璁剧疆椤甸潰娣诲姞鐢ㄦ埛浜ゆ祦缇や簩缁寸爜**
  - 浣嶄簬銆屽叧浜庛€嶉〉闈紝浠?R2 鍔ㄦ€佸姞杞?
  - 缃戠粶寮傚父鏃惰嚜鍔ㄩ殣钘?
  - 鏂板 `upload_qr_code.sh` 涓婁紶鑴氭湰
- **MCP 琛ㄥ崟 UI 鏀硅繘**
  - 浼樺寲鏈嶅姟鍣ㄩ厤缃〃鍗曚氦浜掍綋楠?

### Changed
- `runtime.ts` 鏀寔 Windows 璺緞妫€娴?(`bun.exe`, `%USERPROFILE%\.bun`, etc.)
- `sidecar.rs` 鏀寔 Windows 杩涚▼绠＄悊 (`wmic` + `taskkill`)
- 缁熶竴璺ㄥ钩鍙扮幆澧冨彉閲忓鐞嗭紙娑堥櫎 10+ 澶勯噸澶嶄唬鐮侊級
- **鍏ㄥ眬瑙嗚浼樺寲涓庤璁¤鑼冩洿鏂?*
- 宸ヤ綔鍖哄彸閿彍鍗曘€屽揩閫熼瑙堛€嶆敼涓恒€岄瑙堛€?
- **浼氳瘽缁熻 UI 浼樺寲**
  - 銆岀紦瀛樿鍙栥€嶆敼涓恒€岃緭鍏ョ紦瀛樸€嶏紙= cache_read + cache_creation锛?
  - 娑堟伅鏄庣粏鏂板銆岃緭鍏ョ紦瀛樸€嶅垪

### Fixed
- 淇 Windows 鑷畾涔夋爣棰樻爮鎸夐挳鏃犳晥锛堢己灏?Tauri 鏉冮檺锛?
- 淇 UI 鍗″湪 loading 鐘舵€侊紙`chat:system-status` 浜嬩欢鏈敞鍐?+ React 鎵归噺鏇存柊寤惰繜锛?
- 淇 `MultiEdit` 宸ュ叿瀹屾垚鍚庡伐浣滃尯涓嶅埛鏂?
- 淇 MCP 鏈嶅姟鍣ㄥ拰鍛戒护绯荤粺鐨?Windows 璺ㄥ钩鍙拌矾寰勯棶棰?
- 淇鏅鸿氨 GLM-4.7 `server_tool_use` 鐨勮緭鍏ヨВ鏋愶紙JSON 瀛楃涓?鈫?瀵硅薄锛?
- 杩囨护鏅鸿氨 API 杩斿洖鐨勮楗版€у伐鍏锋枃鏈紙閬垮厤骞叉壈姝ｅ父鍐呭鏄剧ず锛?
- **Token 缁熻淇**
  - 浠?SDK result 娑堟伅鎻愬彇缁熻鏁版嵁锛堟洿鍙潬锛?
  - 鏀寔澶氭ā鍨嬪垎鍒粺璁★紙鏂板 `modelUsage` 瀛楁锛?
  - 淇鏅鸿氨/Anthropic 绛変緵搴斿晢缁熻鏁版嵁涓?0 鐨勯棶棰?
- 淇娴佸紡杈撳嚭涓┖鐧?chunk 杩囨护锛堜繚鐣欐湁鏁堟崲琛屽拰绌烘牸锛?
- 淇杩涚▼缁堟淇″彿琚敊璇繚瀛樹负閿欒娑堟伅
- 涓烘湭鐭ュ伐鍏锋坊鍔犲厹搴曞浘鏍?(Wrench)

### Technical
- Windows 鏁版嵁鐩綍锛歚%APPDATA%\HamunaAgent\`
- 娣诲姞 `buildCrossPlatformEnv()` 缁熶竴瀛愯繘绋嬬幆澧冨彉閲忔瀯寤?
- 浣跨敤 `flushSync` 寮哄埗鍚屾鍏抽敭 UI 鐘舵€佹洿鏂?
- 瑁呴グ鎬ф枃鏈繃婊や娇鐢ㄥ鏉′欢鍖归厤锛岄伩鍏嶈浼ゆ甯稿唴瀹?
- 鏂板 `ModelUsageEntry` 绫诲瀷鏀寔鎸夋ā鍨嬪垎缁勫瓨鍌?token 缁熻

**璇﹁**: [specs/prd/prd_0.1.6.md](./specs/prd/prd_0.1.6.md)

---

## [0.1.5] - 2026-01-29

### Added
- 娣诲姞缃戠粶浠ｇ悊璁剧疆鍔熻兘锛堝紑鍙戣€呮ā寮忥級
  - 鏀寔 HTTP/SOCKS5 鍗忚
  - 璁剧疆鍏ュ彛锛氳缃?鈫?鍏充簬 鈫?鐐瑰嚮 Logo 5娆?鈫?寮€鍙戣€呭尯鍩?
  - Sidecar 鍚姩鏃惰嚜鍔ㄦ敞鍏?HTTP_PROXY/HTTPS_PROXY 鐜鍙橀噺

### Changed
- 鍗囩骇 Claude Agent SDK 浠?0.2.7 鍒?0.2.23
- 寤虹珛 E2E 娴嬭瘯鍩虹璁炬柦锛圓nthropic/Moonshot 鍙屼緵搴斿晢娴嬭瘯锛?
- 缁熶竴 `/api/commands` 绔偣鐨勫懡浠よВ鏋愰€昏緫
  - 浣跨敤 `parseFullCommandContent()` 鏇夸唬 `parseYamlFrontmatter()`
  - 浼樺厛浣跨敤 frontmatter.name锛屽洖閫€鍒版枃浠跺悕
  - 鎻愬彇 `scanCommandsDir()` 娑堥櫎浠ｇ爜閲嶅
- 缁熶竴鐗堟湰璁板綍鍒?CHANGELOG.md锛堢Щ闄?specs/version.md锛?

### Fixed
- 淇鍏ㄥ眬鐢ㄦ埛鎸囦护鍦ㄥ璇?`/` 鑿滃崟涓笉鏄剧ず鐨勯棶棰?
  - `/api/commands` 绔偣鏂板鎵弿 `~/.hamuna/commands/` 鐩綍

### Technical
- 浠ｇ悊璁剧疆鎻愬彇 `PROXY_DEFAULTS` 甯搁噺锛屾秷闄ら瓟鏁?
- 娣诲姞 `isValidProxyHost()` 楠岃瘉鍑芥暟
- Rust 渚у悓姝ユ坊鍔犻粯璁ゅ€煎父閲?

---

## [0.1.4] - 2026-01-29

### Added
- 鏀寔缂栬緫鑷畾涔変緵搴斿晢鐨勫悕绉般€佷簯鏈嶅姟鍟嗘爣绛俱€丅ase URL銆佹ā鍨嬪垪琛?
- 缂栬緫闈㈡澘鍐呭鍔犮€屽垹闄ゃ€嶆寜閽紝闄勭‘璁ゅ脊绐?
- 鍒犻櫎渚涘簲鍟嗘椂鑷姩鍒囨崲鍙楀奖鍝嶉」鐩埌鍏朵粬鍙敤渚涘簲鍟?
- 妯″瀷鏍囩 hover 鏄剧ず鍒犻櫎鎸夐挳锛堢敤鎴锋坊鍔犵殑妯″瀷鍙垹闄わ級
- 棰勮渚涘簲鍟嗘敮鎸佺敤鎴锋坊鍔犺嚜瀹氫箟妯″瀷
- 棰勮妯″瀷鏄剧ず銆岄璁俱€嶆爣绛撅紝涓嶅彲鍒犻櫎
- 鍘嗗彶璁板綍鏄剧ず娑堟伅鏁板拰 Token 娑堣€楃粺璁?
- 鏂板缁熻璇︽儏寮圭獥锛堟寜妯″瀷鍒嗙粍銆佹秷鎭槑缁嗭級
- 鏃?MCP 宸ュ叿鏃舵樉绀哄紩瀵兼枃妗堬紝閾炬帴鑷宠缃〉闈?
- 宸ヤ綔鍖哄彸閿彍鍗曘€屽紩鐢ㄣ€嶏紙鏂囦欢/鏂囦欢澶?澶氶€夊潎鏀寔鎻掑叆 `@璺緞`锛?
- 鏂板缓鎶€鑳藉璇濇澧炲姞銆屽鍏ユ枃浠跺す銆嶉€夐」锛堟闈㈢锛?
- Moonshot 渚涘簲鍟嗘柊澧?Kimi K2.5 妯″瀷

### Changed
- 娑堟伅瀛樺偍鍗囩骇涓?JSONL 鏍煎紡锛圤(1) 杩藉姞锛屽穿婧冨閿欙級
- 澧為噺缁熻璁＄畻銆佽鏁扮紦瀛樸€佹枃浠堕攣鏈哄埗
- Tab 鍒囨崲鏃惰嚜鍔ㄥ悓姝ヤ緵搴斿晢銆丄PI Key銆丮CP 閰嶇疆
- Slash 鍛戒护鑿滃崟閿洏瀵艰埅鏃惰嚜鍔ㄦ粴鍔ㄤ繚鎸侀€変腑椤瑰彲瑙?

### Fixed
- 淇娑堟伅涓柇鍚?Thinking Block 鍗″湪鍔犺浇鐘舵€?
- 淇 API Key 妯″紡鍒囨崲鍒拌闃呮ā寮忔姤閿欙紙`Invalid signature in thinking block`锛?
- 淇闀挎枃鏈紙濡?JSON锛夊湪娑堟伅姘旀场涓笉鎹㈣
- 淇鍘嗗彶璁板綍銆屽綋鍓嶃€嶆爣绛句笉鏇存柊
- 淇鍘嗗彶璁板綍鎸夐挳鐐瑰嚮鏃犳硶鍏抽棴
- 淇鍔犺浇鍘嗗彶浼氳瘽鍚庢柊娑堟伅缁熻涓嶆洿鏂?
- 淇 switchToSession 鏈粓姝㈡棫 session 瀵艰嚧妯″瀷/渚涘簲鍟嗗垏鎹㈠け鏁?
- 淇涓夋柟渚涘簲鍟嗗垏鎹㈠埌 Anthropic 瀹樻柟鏃?thinking block 绛惧悕鍐茬獊
- 淇绗笁鏂逛緵搴斿晢妯″瀷鍒囨崲鍚?UI 鍗′綇锛坱hinking/tool 鍧楀姞杞界姸鎬佹湭缁撴潫锛?
- 淇 AI 鍥炲瀹屾垚鍚?Loading 鎸囩ず鍣ㄥ拰鍋滄鎸夐挳鍗′綇锛堣ˉ鍏?9 绉嶇粨鏉熷満鏅殑 sessionState 閲嶇疆锛?
- 淇鍙戦€佹秷鎭悗涓嶈嚜鍔ㄦ粴鍔ㄥ埌搴曢儴
- 淇绯荤粺浠诲姟锛堝 Compact锛夋湡闂存樉绀哄仠姝㈡寜閽殑璇
- 淇杩涚▼娉勯湶闂锛圫DK/MCP 瀛愯繘绋嬮殢搴旂敤鍏抽棴姝ｇ‘娓呯悊锛?
- 浼樺寲鏂囦欢棰勮鎬ц兘锛圧eact.lazy + useMemo 缂撳瓨锛?

### Technical
- 搴旂敤閫€鍑烘敮鎸?Cmd+Q 鍜?Dock 鍙抽敭閫€鍑虹殑杩涚▼娓呯悊锛圧unEvent::ExitRequested锛?
- 杩涚▼娓呯悊鍑芥暟閲嶆瀯锛岀粺涓€ SIGTERM 鈫?SIGKILL 涓ら樁娈靛叧闂?
- 鍚姩鏃舵竻鐞嗘墿灞曡嚦 SDK 鍜?MCP 瀛愯繘绋?

**璇﹁**: [specs/prd/prd_0.1.4.md](./specs/prd/prd_0.1.4.md)

---

## [0.1.3] - 2026-01-27

### Added
- 鏀寔浠?Claude Code 鍚屾 Skills 閰嶇疆锛坄~/.claude/skills/` 鈫?`~/.hamuna/skills/`锛?
- ProcessRow 鏄剧ず浠诲姟杩愯鏃堕棿
- 灞曞紑鐘舵€佹樉绀哄疄鏃剁粺璁′俊鎭紙宸ュ叿璋冪敤娆℃暟銆乀oken 娑堣€楋級
- 鏂板 Trace 鍒楄〃鏌ョ湅瀛愪唬鐞嗗伐鍏疯皟鐢ㄨ褰?
- Settings 椤甸潰澧炲姞 Rust 鏃ュ織鐩戝惉

### Changed
- 鎶€鑳?鎸囦护璇︽儏椤电劍鐐规帶鍒朵紭鍖?
- 鎻忚堪鍖哄煙鏀寔澶氳杈撳叆
- 鍐呭鍖哄煙楂樺害鑷€傚簲瑙嗗彛

### Fixed
- 淇 Toast/ImagePreview Context 绋冲畾鎬ч棶棰?
- 缁熶竴 useEffect 渚濊禆鏁扮粍瑙勮寖
- 缁熶竴瀹氭椂鍣ㄥ垵濮嬪寲妯″紡
- 淇鏉冮檺寮规閲嶅寮瑰嚭闂
- 淇 Settings 椤甸潰浜嬩欢鐩戝惉绔炴€佹潯浠?
- 淇 tauri-plugin-updater 鏋舵瀯鐩爣璇嗗埆闂
- 绉婚櫎闈炴爣鍑?platform 瀛楁锛岀鍚?Tauri v2 瀹樻柟 schema
- 淇浜嬩欢鍙戝皠閿欒澶勭悊
- 淇鏇存柊鎸夐挳鏍峰紡锛坋merald 閰嶈壊 + rounded-full锛?

### Technical
- 澧炲姞鏂囦欢鎻忚堪绗﹂檺鍒惰嚦 65536锛岄槻姝?Bun 鍚姩澶辫触
- 娣诲姞 `--hamuna-sidecar` 鏍囪绮剧‘璇嗗埆杩涚▼
- 瀹炵幇涓ら樁娈垫竻鐞嗘満鍒讹紙SIGTERM 鈫?SIGKILL锛?
- 鏄庣‘ Tab Sidecar 涓?Global Sidecar 浣跨敤杈圭晫
- Settings/Launcher 涓嶅啀鍖呰９ TabProvider
- Release 鏋勫缓鍚敤 INFO 绾у埆鏃ュ織鏀寔璇婃柇
- 璋冭瘯鏃ュ織鍖呰 `isDebugMode()` 閬垮厤鐢熶骇鐜鍒峰睆

**璇﹁**: [specs/prd/prd_0.1.3.md](./specs/prd/prd_0.1.3.md)

---

## [0.1.2] - 2026-01-25

### Added
- 瀹炵幇鑷畾涔夋湇鍔″晢瀹屾暣鐨?CRUD 鍔熻兘
- 鏈嶅姟鍟嗛厤缃寔涔呭寲鍒?`~/.hamuna/providers/`

### Fixed
- 淇 MCP 寮€鍏崇姸鎬佷笌瀹為檯璇锋眰涓嶄竴鑷撮棶棰?
- 鍒濆鍖栨椂濮嬬粓鍚屾 MCP 閰嶇疆锛堝寘鎷┖鏁扮粍锛?
- MCP 鍙樺寲鏃舵纭噸鍚?SDK 浼氳瘽
- 鍒囨崲閰嶇疆鏃朵繚鎸佸璇濅笂涓嬫枃锛堥€氳繃 resume session_id锛?
- 淇 AI "澶卞繂" 闂
- 瀹炵幇鐢ㄦ埛绾?Skill 鎸夐渶澶嶅埗鍒伴」鐩洰褰?
- `/` 鑿滃崟鍘婚噸锛堥」鐩骇浼樺厛锛?
- 淇璇︽儏椤典氦浜掗棶棰橈紙淇濆瓨鍚庤嚜鍔ㄥ叧闂€佸悕绉板瓧娈点€佽矾寰勯噸鍛藉悕锛?
- 淇 `/cost` 鍜?`/context` 鍛戒护杈撳嚭涓嶆樉绀洪棶棰?
- 姝ｇ‘澶勭悊 `<local-command-stdout>` 鍖呰９鐨勫瓧绗︿覆鍐呭

### Changed
- 璁剧疆椤电増鏈彿鍔ㄦ€佽鍙?
- 鏃ュ織瑙勮寖鍖栵紙鐢熶骇鐜涓嶈緭鍑鸿皟璇曟棩蹇楋級

**璇﹁**: [specs/prd/prd_0.1.2.md](./specs/prd/prd_0.1.2.md)

---

## [0.1.1] - 2026-01-26

### Added
- 娣诲姞璁㈤槄鍑瘉鐪熷疄楠岃瘉鍔熻兘
- 璁剧疆椤垫樉绀洪獙璇佺姸鎬侊紙楠岃瘉涓?宸查獙璇?楠岃瘉澶辫触锛?
- 鏀寔鎷栨嫿鏂囦欢鍒板伐浣滃尯鏂囦欢澶?
- 鏀寔 Cmd+V 绮樿创鏂囦欢鍒板伐浣滃尯
- 鏀寔鎷栨嫿/绮樿创鏂囦欢鍒板璇濊緭鍏ユ锛堣嚜鍔ㄥ鍒跺埌 `hamuna_files/`锛?
- AskUserQuestion 宸ュ叿鍚戝寮忛棶绛?UI
- 鍗曢€夎嚜鍔ㄨ烦杞?/ 澶氶€夋墜鍔ㄧ‘璁?
- 鑷畾涔夎緭鍏ユ鏀寔
- 杩涘害鎸囩ず鍣ㄥ拰鍥為€€淇敼
- Agent 鏃ュ織鎳掑姞杞藉垱寤?
- 鏃ュ織瀛樺偍鍒?`~/.hamuna/logs/`
- React/Bun/Rust 鏃ュ織缁熶竴鍒?UnifiedLogs 闈㈡澘

### Fixed
- 淇 Anthropic 璁㈤槄妫€娴嬮€昏緫锛坄~/.claude.json` 涓殑 `oauthAccount`锛?

### Changed
- 鏂囦欢鍚嶅啿绐佽嚜鍔ㄩ噸鍛藉悕
- Cmd+Z 鎾ら攢鏀寔
- 30 澶╂棩蹇楄嚜鍔ㄦ竻鐞?

**璇﹁**: [specs/prd/prd_0.1.1.md](./specs/prd/prd_0.1.1.md)

---

## [0.1.0] - 2026-01-24

### Added
- Initial open source release
- Native macOS desktop application with Tauri v2
- Multi-tab support with independent Sidecar processes
- Multi-project management
- Claude Agent SDK integration
- Support for multiple AI providers:
  - Anthropic (Claude Sonnet/Haiku/Opus 4.5)
  - DeepSeek
  - Moonshot (Kimi)
  - Zhipu AI
  - MiniMax
  - Volcengine
  - OpenRouter
- Slash Commands (built-in and custom)
- MCP integration (STDIO/HTTP/SSE)
- Tool permission management (Act/Plan/Auto modes)
- Visual configuration editor for CLAUDE.md, Skills, and Commands
- Keyboard shortcuts (Cmd+T, Cmd+W)
- Local data storage in `~/.hamuna/`

### Technical
- React 19 + TypeScript frontend
- Bun runtime bundled in app
- Rust HTTP/SSE proxy layer
- Chrome-style frameless window
- 闆跺閮ㄤ緷璧栵紙鍐呯疆 Bun 杩愯鏃讹級

**璇﹁**: [specs/prd/prd_0.1.0/](./specs/prd/prd_0.1.0/) (21 涓凯浠?PRD)

---
