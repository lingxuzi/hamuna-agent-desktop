# Sino 自动运营工作流 · 路线图与缺口清单

> **这是自动运营（sino）开发的唯一路线图。**
> 任何涉及 `agent-templates/sino/`、`ops-*` skill、运营面板的改动，动手前 MUST 先读本文件；
> 每轮结束 MUST 回写下方进度表。
>
> 为什么必须走这一份：这条流水线是七段**串行**的链。断在中间某段时，下游不会报错 ——
> 它会拿空输入照常跑完，产物「看起来是对的」。单看某一段的代码判断不出该不该改；
> 只有对着整条链清点缺口，才知道现在最该动哪一处。
>
> 原始目标（用户原话）：
> 先找热点 + 对标账号**最近流量最好的内容**结合，先出**三个**蹭热点选题，
> 然后**自我批判选出最好的一个**。然后出 AIGC 创意方向、创意脚本并进行**合规审查**，
> 如果**审查不通过自动改直到通过**。最后发给 AIGC 平台进行视频生成，视频生成内容需要
> **结合资产库里实际对应真实资产**。生成完毕后**直接按照对应平台发布**。

---

## 用法（三步，不要跳）

1. **读下面的进度表**，找**最靠前的未闭合段**。
2. **只推进那一段**。上游没闭合就去做下游 = 拿断的输入做决策，做出来的东西要重做。
   确实要并行的，只能是下表「可以并行」里点名的组合。
3. **回写**：改掉那一格的状态 + 在该段条目里补「落点」（改了什么文件、为什么这么改）。
   **进度表是入口，条目是证据** —— 只改表不写条目，半年后没人知道当时为什么这么定。

**状态只有三种**：`✅ 已闭合` / `🚧 进行中` / `⬜ 未开始`。
不写「基本完成」「大部分好了」—— 那等于没说，下一个人还得自己再判一次。

---

## 总览：按 pipeline 阶段

`ops-pipeline` 的循环：`intake → direction/benchmark → topic → produce → schedule → publish → review`。
signal（热点）是 topic 的输入，排在其前。

| 阶段 | skill | 缺口 | 状态 |
|---|---|---|---|
| 0. Intake 物料入库 | `ops-intake` | — | ✅ 已闭合（`4052ab47`） |
| 1. Direction / Benchmark | `ops-direction` / `ops-benchmark-analysis` | **G1** 对标只拆规律，不取最近爆款条目<br>**G21** 只拆「规律」，单条爆款能不能拆透取决于有没有原片；且从没做过跨账号横向对比<br>**G22** 收录对标号前不体检，收进来一个已经被限流 / 停更的号当参照系<br>**G30** 视频爆款拆不到镜头级，拆解包也沉淀不成可复刻配方<br>**G169** 账号方向要按三问定（给谁看人群画像 / 提供什么价值 / 差异化标签），一句话定位用固定句式<br>**G170** 对标搜索词拆着拆着就漂成相邻泛品类（赛道 AI 薅羊毛 → 词变成 AI 工具），prompt 规则拦不住；改为两级拆词（大类 × 细分）+ 机器闸 | ✅ 已闭合<br>✅ G21（2026-12-06，新增 `browser download` + 单条深拆 / 横向矩阵两份 reference）<br>✅ G22（2026-12-06，新增 `account-health.md`）<br>✅ G30（2026-12-08，`frames.mjs` 抽帧 + `video-decomposition.md`；真片未验；2026-12-19 起主引擎升级为 `video-storyboard`，见 G47）<br>✅ G169（2026-12-26，账号方向改为给谁看 / 提供什么价值 / 差异化标签三问 + `--positioning` 固定句式，复用现有两字段，下游不变；契约断言绿，真跑未验）<br>✅ G170（2026-12-26，两级拆词 大类×细分 + `keyword-check.mjs` 机器闸，`bench-find` 前必须过闸；契约断言 + 脚本单测绿，真跑未验） |
| 2. Signal 热点（topic 的输入） | `ops-signal` | **H6** 定时任务是幻觉<br>**H5** 简报没有落盘路径<br>**H7** 关联度被做成硬门，跨赛道大热点在打分前就被扔<br>**H8** 取数只用 newsnow，`hot_value` 从没进过公式<br>**G173** 选题轮次不跑全网热榜扫描，run 的 `sources` 没有热榜条目（「看了什么」看不到热点） | ✅ 已闭合（不建任务 / 不落盘）<br>✅ 已闭合（2026-12-02，见 H7 条目）<br>✅ 已闭合（2026-12-02，见 H8 条目）<br>✅ G173（2026-12-26，规则层每轮必先跑 `ops-signal` + `OpsRunSource.hotlist` 机器闸：Agent 新建 run 至少 1 条 `hotlist: true`，User 面板不受约束；单测/契约断言绿，真跑未验） |
| 3. Topic 选题 | `ops-topic` | **H1** `candidate-batch.md` 是孤儿<br>**H2** 「最多提 3 条」约束不存在<br>**H3** 72 小时接错门<br>**H4** `--angle` 没落库<br>**G2** 三条候选没有自我批判<br>**H9** 选题没有「真实需求」门，也没先归并低相关方向<br>**H9b** 需求门没写取证通道的降级链，「搜不到」会被当成「没需求」<br>**G42** 选题输入没有 SKU，角度落不到真实产品卖点<br>**G48** 题源只有热榜/存量，缺关键词地图与常备选题库<br>**G159** `kb_query` 没接入选题；候选池 5–10 条缺承载；方法证据边界模糊；评论被一刀切禁进选题<br>**G162** 选题排序用综合分（热度+关联度）、七维只做体检不排序，与 Beav 7 维加权打分口径不一致<br>**G171** 选题方向匹配只靠七维 `profileFit` 自评（2 分），候选只沾大类（AI / Token 字面）就漂成 AI 会员订阅 / 礼品卡；没有机器闸<br>**G177** 选题敲定不先走千问网页版（主 Agent 自己推演），已经收集到的热点 / 对标 / 知识库 / 规则 / 选题库数据没有全部发给千问，千问没给结果<br>**G178** 千问不可访问时直接回退原六步，没有第二站；应先用同一份 brief fallback 豆包网页版，豆包也不可访问才回退<br>**G183** 冷启动没定每个平台的内容体裁偏好（口播讲解 / 测评对比等 10 个体裁），选题不按体裁过滤标 `contentType`、制作不按体裁选骨架 <br>**G184** 运营面板账号页登录完的平台不能进设置定开工默认（比例 / 默认类型 / 时长 / 最大图片数 / 字数） | ✅ 已闭合（四门 → 三硬门 随 H7 同步）<br>🚧 H9（2026-12-09，规则已落；真跑一轮：热点与方向归并可用，取证通道断在原地）<br>🚧 H9b（2026-12-09，真跑暴露；规则待补）<br>🚧 G42（2026-12-16，专用 `skuId` 字段 + CLI + 面板已落；2026-12-17 真跑：三方向全卡可行性门、零选题，卡 SKU texts 为空；2026-12-23 纠偏：仅宣传产品题必填，纯内容题可空）<br>✅ G159（2026-12-23，kb preset + Sino 自动启用/迁移 + `kb_save` + `ops-topic` Top 3–6 接入 + backlog 5–10 字段 + 五方法边界 + 评论受控开放；单测/组件测试/契约断言绿，真跑未验）<br>✅ G162（2026-12-24，七维改 Beav 加权打分并作排序键，交互 Top 3 / 自动运营 Top 1，分数只写 check.json 不硬校验；契约断言绿，真跑未验）<br>✅ G165（2026-12-24，连载挂钩不再逼口播念下期预告；评论「归因禁令」与「具体问题摘录需求证据」拆开，自己作品评论区具体问题可摘录；契约断言绿，真跑未验）<br>✅ G171（2026-12-26，选题候选过两级拆词 大类×细分 的 `direction-check.mjs` 闸门，归并方向前必须过；契约断言 + 脚本单测绿，真跑未验）<br>✅ G177（2026-12-26，选题敲定默认走千问网页版：全部已收集数据 + `qwen-topic-spec.md` 拼 `memory/topics/<runId>.qwen-brief.md` → `qwen-draft.mjs` → `memory/topics/<runId>.qwen-draft.md` 给候选池 / 方向归并 / 过门 / 打分 / 自我批判 / Top；主 Agent 只跑 `direction-check.mjs` + `selfcheck.mjs` 机器闸门并原样落台账，千问不可访问回退原六步；单测 + 契约断言绿；2026-12-27 真实网页端到端复测通过：口播稿 / 剧本 / 选题 67KB 全量 brief 三份都拿到千问回复，`--resume` 改稿一轮成功）<br>✅ G178（2026-12-27，千问不可访问先 fallback 豆包网页版 `doubao-draft.mjs`，同一份 brief 出 `memory/topics/<runId>.doubao-draft.md` / `.doubao-session.json`，豆包也不可访问才回退原六步；豆包真机端到端（新对话 + `--resume`）通过）<br>✅ G183（2026-12-28，冷启动逐平台定内容体裁偏好 `direction.contentTypes`（1–4 个有序 slug）+ 机器硬门：`direction-check.mjs --genres` 逐条标体裁、store 拒 Agent 新建缺 `--genre`、`ops-produce` 按体裁选骨架；契约断言 + 脚本单测 + 面板/i18n 绿，真跑未验） <br>✅ G184（2026-12-28，登录完平台账号卡给「设置」入口，存 `OpsAccount` 五字段默认（`defaultForm` = 生产形态而非体裁，仅预填非硬约束），开工表单带出形态与画幅，时长/张数/字数供 `ops-produce` 读取作起点；tsc/eslint/dom/cargo/契约断言绿，真跑未验） |
| 4. Produce 制作 | `ops-produce` | **G3** 合规审查在发布前，不在生成前<br>**G4** 合规不过没有自改循环<br>**G5** AIGC 生成通道断链<br>**G5b** 分镜接不成成片<br>**G5c** 知识讲解 / 档案剪辑类选题无通道，`video_clip` 被硬关<br>**G5d** MCP 兜底与 lemo 抢 `video_aigc`<br>**G5e** 形态只能人定，Agent 进不了 produce；封面文字交给模型<br>**G5f** 图文指向生图，出的不是设计卡片；画布写死 3:4；视频占比没有输入<br>**G23** 只查「会不会被平台处理」，不查「会不会把我们自己的东西泄出去」<br>**G24** 制作失败没有落点，未知态只能重试或假装成功<br>**G157** `video_aigc` 虽要求调用 `script-writing-studio`，但 studio 只交前期文字，ops-produce 仍要自己写剧本 / 分镜 / 生成，未端到端出片<br>**G174** 剧本 / 逐字口播稿默认不先走千问网页版（G172 仅可选），规范未整合成可投喂 brief<br>**G176** 写剧本 / 口播稿 / 文案没有默认入口 skill，用户直接开口让写时主 Agent 容易跳过 `ops-produce` 直接委派 subagent 或主上下文直写<br>**G178** 千问不可访问时剧本 / 口播直接回退 subagent 直写，没有第二站；应先用同一份 brief fallback 豆包网页版（`doubao-draft.mjs`），豆包也不可访问才回退直写<br>**G179** 剧本写作规范与上游 video_canvas 画布 Agent 的 script-studio skill 脱节：带货默认仍是旧「反直给 / 延迟揭示 / 去品类」、要求卖点长进前文剧情；剧本格式带镜号 / 时长 / 景别；语速无 85% 硬门；缺 01c 剧情带货 / 角色设计 / 活人感模块<br>**G180** 分镜/视频提示词缺上游 video_canvas 画布 Agent 规定的反向提示词：06 模板无 `【画面规范】…` 固定画质块，线上 canvas 25 四镜全漏导致面部崩坏 / 多手指<br>**G181** 口播讲解没有独立形态与通道：`video_aigc`（商业生成）/ `video_clip`（代码渲染）二选一，非商业「有出镜讲解人 + 口播稿」的口播讲解无归属；无真人口播视频素材时也不会用媒体中心生成口播视频<br>**G182** 生成口播没指定场景，模型默认出纯白背景影棚；且 `oral-explainer.md` 误写 `items` / `swap` 不需要抠像<br>**G185** wallstreet-explainer 缺动效具体写法 / 文字呈现 / 对象交接 / 音效触发与限量 / 好坏成对样例与选型留痕（借 FredTalk 2.5） | ✅ 已闭合（`2ef14e25`）<br>✅ 增量：video-canvas 通道（`c4e92341`）<br>✅ 已闭合（2026-12-04，随包 ffmpeg + `media concat`）<br>✅ 已闭合（2026-12-04，第二条出片通道；2026-12-09 换为 huashu-art-motion，见 G5c）<br>✅ 已闭合（2026-12-04，见 G5d）<br>✅ 已闭合（2026-12-04，见 G5e）<br>✅ 已闭合（2026-12-04，见 G5f）<br>✅ G23（2026-12-06，`content-guard.mjs`）<br>✅ G24（2026-12-06，`failed` 状态 + 三处统计修复）<br>✅ 增量：`aigc-video` 风格路由（2026-12-14，带货 AIGC 视频四种风格进模板）<br>✅ 增量：商品优势先行（2026-12-14，卖点分析 → 卖点长进剧情与场景）<br>✅ 增量：创意 AIGC（2026-12-18，创意工作流 / 剧本诊断 / 资产库 / 模型感知分镜）<br>✅ G157（2026-12-22，`video_aigc` 由 script-writing-studio 端到端出剧本→资产图→分镜→成片）<br>✅ G165（2026-12-24，新增 `deai-check.mjs` 机械扫描接进 `selfcheck.mjs` 扫 `copy.md`，硬拦 12 类假对比骨架 + `ops/deai-allow.txt` 白名单；单测与契约断言绿，真跑未验） <br>✅ G167（2026-12-24，新增 `.claude/agents/sino-copywriter.md` 与 `sino-scriptwriter.md` 专职 subagent，正文/口播/长文/剧本-分镜-prompt 全部在子代理内写盘并闭环三闸，主 Agent 只跑机械脚本核验；单测与契约断言绿，真跑未验）<br>✅ G172（2026-12-26，可选：千问网页版起草原料 —— `qwen-draft.mjs` 打开千问、贴精简 brief、等回复稳定取回 `draft-qwen.md`，仍交 `sino-copywriter` 重写过三闸；仅用户点名、无人值守不跑；单测 + 契约断言绿，真实网页未验）<br>✅ G175（2026-12-26，千问 session 持久：新选题/剧本/文案新建千问对话、用户修改意见 `--resume` 回原对话补发；单测 + 契约断言绿，真实网页未验）<br>✅ G174（2026-12-26，剧本 / 逐字口播稿默认先走千问网页版：整合规范 `qwen-writing-spec.md` + 本题事实成 brief → `qwen-draft.mjs` → `draft-qwen-{script,oral}.md` 交 `sino-scriptwriter` / `sino-copywriter` 重写过三闸；千问不可访问回退 subagent 直写；单测 + 契约断言绿，真实网页未验）<br>✅ G176（2026-12-26，写剧本 / 写逐字口播稿 / 写文案默认先调 `ops-produce` skill，不跳过 skill 直接委派或主上下文直写；契约断言绿）<br>✅ G178（2026-12-27，新增 `doubao-draft.mjs` + 共享 `draft-common.mjs`，千问不可访问先 fallback 豆包网页版（`draft-doubao-{script,oral}.md`），豆包也不可访问才回退直写；单测 17/17 + 契约断言绿，真机端到端通过）<br>✅ G179（2026-12-28，script-writing-studio 对齐上游 script-studio 整包（19 覆盖 + 7 新增 references），带货默认最后 3 秒口播卖点、剧本行格式无镜号、6 字/秒 + 85% 硬门；契约断言绿，真跑未验）<br>✅ G180（2026-12-28，新增唯一权威 `06-picture-norm.md`，06 2.0/2.5 模板、诊断自检、`sino-scriptwriter` 步骤 5 + 交稿自检统一要求每条视频 prompt 末尾 `【画面规范】` 反向提示词块（逐字固定块 + 不点名不出镜资产 + 按场景裁剪 + 人群改写）；契约断言绿，真跑未验）<br>✅ G181（2026-12-28，新增 `video_oral` 形态（TS / Rust / 面板 / i18n / CLI / 单测），整包引入 wallstreet-explainer 真人口播渲染（vendored `2.7.2-hamuna.1` + `_browser.mjs` 适配 + SenseVoice ASR），`ops-produce` 新增 `oral-explainer.md` 与 `### video_oral` 六步：真人口播视频有则用 `ops/materials/` 原件，无则媒体中心分段生成单机位口播视频（5–12s 自带音轨，`hamuna media concat` 拼 `host.mp4`）后连同口播稿交 wallstreet-explainer；契约断言绿，真跑未验）<br>✅ G182（2026-12-28，场景锚点：按题材定真实布置房间 + 头肩两侧留空 + 禁白底约束句，每段抽首帧看图验收；纠正 `items` / `swap` 需抠像、无抠像镜头以 `scene:host` 全屏为地面）<br>✅ G185（2026-12-28，wallstreet-explainer 借鉴 FredTalk 2.5：motion 写法节 / 新 `text-effects.md` / grammar 交接节与 T01–T10 / audio 动作→声音与限量 / 新 `paired-examples.md` 八组对照+三问+选型留痕 / review 新检查；接入 SKILL 读单·站 2·站 6·导演表与 `oral-explainer.md`、`ops-produce` 第 5 步，VERSION `2.7.2-hamuna.2`；契约断言绿，真跑未验） |
| 5. Schedule 排期 | `ops-schedule` | — | ✅ |
| 6. Publish 发布 | `ops-publish` | **G6c** 拒绝和成功在页面上长得一样，`changed` 把每次拒绝都报成已发布<br>**G26** 发布锁只持有写盘瞬间，跨不过浏览器提交；两个会话能同时发同一条<br>**G6d** 发布后没有完整消费与自互动，「发出去」就结束了<br>**G44** 公众号只有零散排版规则，没有内容规范与内联样式转换；草稿 / 群发 / 回读链路靠人工，草稿状态在状态机里没有落点 | ✅ G6 / G6b<br>🚧 G6c（代码闭合，真抖音页未验）<br>🚧 G26（2026-12-06，代码闭合，真页未验）<br>🚧 G6d（2026-12-08，文档闭合，真页未验）<br>🚧 G44（2026-12-18，文档 + 转换器 + 契约测试 + 草稿已建状态 `in_draft_box` 已落；真公众号后台未验） |
| 7. Review 复盘 | `ops-review` | **G18** 复盘没有定时器，也不横看多个 run；发布缺 BGM / 话题两个必做动作<br>**R2** 互动率 / 爆款组 / 提升倍数全靠心算，结论没有分母<br>**G25** 每个 asset 只留最新一条 review，+24h / +72h 的时序全丢，「速爆还是长尾」只能心算<br>**G31** 复盘没有曝光量，判不出「平台没给量」还是「给了量没人点」<br>**G168** 复盘页左侧「每日发布表现」被右侧长建议拉出大面积留白；小红书把曝光数叫成播放量（1837 是曝光数，播放叫观看数） | ✅ 已闭合（2026-12-04，见 G18）<br>✅ 定时任务改由 App 建（2026-12-05，见 G18 残留 #2）<br>🚧 R2（2026-12-06，算分层已落成，未用真数据验证）<br>🚧 G25（2026-12-06，`lifecycle[]` 已落成，未用真数据验证）<br>✅ G31（2026-12-08，曝光字段 + 点击率 + 漏斗判据；面板录入与单作品曝光端点未落）<br>✅ G165（2026-12-24，「曝光塌了」先走限流四步排查再归因内容；付费测审只建议人点、Agent 不自行投流；契约断言绿，真跑未验）<br>✅ G168（2026-12-25，图表随建议卡等高撑满 + 小红书平台感知术语 + 台账/文档口径纠偏；浏览器实测 1440/800/390，真跑未验） |
| 横切 · 无人值守 | 设置页 + `ops-pipeline` | **G19** 无人值守时整条链走不到发布；沉淀进不了选题；开关可被自我授权、关掉后不停<br>**G19c** 授权是全局的、面板无处可拨、评论采集没有入口<br>**G19d** 拨了开关不生效，要等下次切 Tab | ✅ 已闭合（2026-12-05，见 G19）<br>✅ 已闭合（2026-12-05，见 G19「修正」）<br>✅ 已闭合（2026-12-05，见 G19「拨开关即时生效」） |
| 全局 | 文档 / references | **G8** `CLAUDE.md` 目录树过期<br>**G9** `ops-topic/references/` 孤儿副本 | ✅ 已闭合 |
| 横切 | 受众画像 | **G28** 画像只有「用户自己说的一句话」，没有从数据读到的受众；也没有「会过期」的意识 | ✅ G28 框架（2026-12-07，`audience-profile.md` 落成；数据源仍缺，见条目） |
| 横切 · 起号打法 | `ops-direction` / `ops-topic` / `ops-produce` / `ops-publish` | **G36** 起号期打法散在各文件、缺 60/25/15 配比与置顶策略；对标门槛（≥100 万）与产品新标准（10–100 万）冲突 | ✅ 已闭合（2026-12-11，新增 `launch-standard.md` 为唯一规范，全段对齐；`bench-find` 默认值待代码对齐） |
| 横切 · 模板升级触达 | `template_sync.rs` / `lib.rs` / `start_tab_sidecar` | **G37** 升级后模板规范只在新会话启动时才收敛；fallback 启动路径不收敛；失败静默；sweep 与启动无并发锁 | ✅ 已闭合（2026-12-11，启动期 sweep + 全部入口收敛 + 工作区锁 + 失败日志；真升级包未验） |
| 横切 · 对标认知层 | `ops-benchmark-analysis` | **G38** 对标只拆「他做了什么、效果如何」，没有「他相信什么」——爆款诀窍只学动作学不到 | 🚧 G38（2026-12-11，文档 + 契约测试 + 真跑一轮已落：拆 88.3 万粉号，18 条正文，落 5 条 rule；口播未转写、`data-collection.md` 深链禁令待收窄） |
| 横切 · 线索采集 | `ops-review` / `ops-benchmark-analysis` | **G29** 线索采集按「最近 N 条」而不是「爆款 top N」；三处「评论区不读」与两处「可读来获客」互相矛盾 | 🚧 G29（2026-12-08，文档 + 默认值 + 解析脚本已落；2026-12-21 真机验过抖音 `comment/list` + 小红书 `comment/page` 解析，见 G139） |
| 横切 · 对标爆款采集 | `ops-benchmark-analysis` | **G39** 对标只有账号级参照系，没有作品级的「他最近哪几条真的爆了」；爆款判据写死相对倍数，用户改不了；只有拆解没有文案分析 | 🚧 G39（2026-12-12，`hits` 集合 + `viralThreshold` 设置 + `copy-analysis.md` + 面板「爆款」页已落；真采集未跑） |
| 横切 · 对标爆款入库 | `ops-benchmark-analysis` / `ops-topic` | **G160** 对标爆款拆解完只落 hit / 模板文件，不回流进知识库，下轮 `ops-topic` 的 `kb_query` 查不到新拆的爆款 | ✅ 已闭合（2026-12-23，hit 落库后立刻 `kb_save` + 模板同步 `kb_save`，稳定 `sourceKey` 幂等覆盖；契约断言绿，真跑未验） |
| 横切 · 做同款与模板体系 | `ops-benchmark-analysis` / `ops-intake` / `ops-produce` / `ops-topic` / `ops-direction` / `rules` / `CLAUDE.md` | **G161** Beav 的四块能力 Sino 没有：①「做同款」链路（拆解 → 同款配方 → A/B 段 → 预览确认 → 成片）②创作模板三栏 + 表单 + 草稿/只在这次改 vs 存进模板 + 体裁边界 ③素材库零件化（拆解碎片 / 生成记录收藏 / 商品卡 / 店铺卡）④写作风格库 + 长期偏好（按空间隔离） | ✅ 已闭合（2026-12-24，三份新 reference + 既有流程接入；全文件化不改 schema；契约断言绿，真跑未验） |

| 横切 · 对标入口与质量 | `ops-benchmark` / `ops-direction` / `ops-review` | **G40** 候选发现不可复现（本质词怎么拆、跑几次没写）；「方向相近」没有可驳回的逐维判据；大佬号与可仿对象混在一档；模板库无稳定编号，拆解结论与写稿对不上 | 🚧 G40（2026-12-13，tier 三档全链落库 + 六步候选 + 五维卡 + 月度横向体检 + H/T/C/V 编号；2026-12-16 搜索对标账号收口为 `bench-find` 唯一入口；2026-12-21 抖音/小红书真跑已验证 `--fast` + 卖家预筛，见 G139；标题候选等 H9b 闭合） |
| 横切 · 对标封面规范 | `ops-benchmark-analysis` / `ops-produce` | **G43** 拆解对标账号只拆账号规律和单条封面特征，没有沉淀成可复用的账号级封面设计规范 | 🚧 G43（2026-12-17，文档 + 契约测试已落；封面拆解真跑已验，produce 读取未验） |
| 横切 · 平台形态口径 | `src/shared/ops.ts` / `OpsForms` / `ops-produce` | **G49** 平台能做什么形态只按平台能力判，Sino 的内容口径（各平台只做哪一档）没落点；知乎图文与三平台视频在规格里缺失 | ✅ 已闭合（2026-12-19，`OPS_PLATFORM_FORMS` + `allowedFormsForPlatform` + 面板过滤 + 文档同步；测试绿） |
| 横切 · 冷启动向导 | `OpsWizard` / `Chat` / `ops*wizard` i18n | **G50** 冷启动向导要求人预填方向与物料；关闭向导后不会自动开始初始化对话 | ✅ 已闭合（2026-12-19，向导只剩登录；确认关闭即自动派工引导 03-USER.md 与方向初始化） |
| 横切 · 冷启动形态倾向 | `ops-direction` / `chat.json` / `03-USER.md` | **G53** 初始化没按平台逐项确认内容形式倾向（`video_aigc` vs `video_clip`、`text_only` vs `image_text`）；派工文案第 4 步仍写「规模更大的对标账号」，与 G52 冲突 | ✅ 已闭合（2026-12-19，初始化逐平台 grilling + 落 `--cadence` / `03-USER.md` + 契约与 dom 测试） |
| 横切 · 文案去 AI 味 | `ops-produce/references/ai-flavor-gate.md` | **G54** 去 AI 味只有写后词表 / shuorenhua，缺写前防假经历、陌生人开头验收、人话保真与自审简报（参考 SuperC-Skill） | ✅ 已闭合（2026-12-19，四点并入去 AI 味门 + ops-produce 流程 + 契约测试） |
| 横切 · WebView 操作流程 | `agent-templates/sino/.claude/sino-webview-playbook.md` / `ops-*` / `src/cli/hamuna.ts` | **G156** 运营 webview 流程散落、选择器漂移、`browser search` 未被强制 | ✅ 已闭合（2026-12-22，playbook + 文档 + 回归测试；5 个平台未登录待补测） |
| 横切 · 抖音粉丝数读数 | `.claude/sino-webview-playbook.md` / `ops-direction` / `ops-benchmark` / `src/cli/hamuna.ts` | **G187** 读创作者后台概况栏把「关注」数（45）当成了「粉丝」数（9）：playbook 的 eval 正则 `粉丝[^\d]*` 会跨行 / 跨标签抢第一个数字，四处指引只让 Agent 肉眼读整页，`parseDouyinStats` 兜底 `45 粉丝指数` 也会把关注读成粉丝 | ✅ 已闭合（2026-12-30，playbook eval 改按标签行配对 + 5 处文档加「关注」数不是粉丝数 + `parseDouyinStats` 收紧边界 + 单测 / 契约断言绿；真跑未验） |
| 横切 · 千问 / 豆包未登录 | `draft-common.mjs` / `qwen-draft.mjs` / `doubao-draft.mjs` / `ops-topic` / `ops-produce` / `CLAUDE.md` / `05-OPS.md` | **G188** 千问 / 豆包未登录（登录页 / 登录按钮）被归进 `kind: unavailable`，文档据此自动 fallback 豆包 / 回退直写，没停下等用户登录 | ✅ 已闭合（2026-12-30，新增 `kind: login-required` + 登录分支改抛 BlockError + 6 处文档写死「停下等用户登录、不许 fallback」+ 单测 / 契约断言绿；真机登录页未验） |
| 横切 · 新工作与旧轮 | `CLAUDE.md` / `ops-pipeline/SKILL.md` / `05-OPS.md` | **G189** 旧工作没做完时用户想另开新工作，Agent 顺着共享台账和会话开始规则把旧活继续做，没有先问用户「继续上一轮还是废掉上一轮开新轮」 | ✅ 已闭合（2026-12-30，3 处文档加 AskUserQuestion 分支 + 作废 / 旧选题 dropped 流程 + 契约断言绿；真跑未验） |
| 横切 · 真人验证 | `draft-common.mjs` / `qwen-draft.mjs` / `doubao-draft.mjs` / `src/server/admin-api.ts` / `ops-topic` / `ops-produce` / `CLAUDE.md` / `05-OPS.md` | **G190** 千问 / 豆包页面出现真人验证（验证码 / 滑块）被归进 `kind: unavailable`，按 G178 直接 fallback 豆包网页版；交互会话应该停下等人过验证，只有定时任务自动运营（`sino-auto-run`）才 fallback | ✅ 已闭合（2026-12-30，新增 `kind: human-verification` + 只读 `cron status` `currentTask` + 6 处文档写死「停下等人、唯一例外 `sino-auto-run`」+ 单测 / 契约断言绿；真机验证码页未验） |
| 横切 · 视频画风按体裁路由 | `ops-produce/references/{generation-channels,oral-explainer}.md` / `ops-produce/SKILL.md` | **G191** `video_clip` / `video_oral` 只有「题材 → 语法 / 4 类房间」的粗路由，`topic.contentType`（10 个体裁 slug）不参与画风 / 画面语言 / 声音 / 节奏；参考 AI-Coding-Video「按内容类型 + 手上的材料 → 选样式」的思路补路由 | ✅ 已闭合（2026-12-30，`generation-channels.md` §0.3 体裁路由 + 材料路由 + 混用规则、`oral-explainer.md` §2.2 体裁表（房间 / 场景族 / 竖屏 vpro 组件 / bgmMood）、SKILL 两步 brief 带 contentType、契约断言绿；真跑未验） |
| 横切 · 代码渲染视频引擎移植 | `.claude/skills/ai-coding-video/` / `ops-produce/references/{match-video-style.mjs,generation-channels.md}` / `ops-produce/SKILL.md` / `CLAUDE.md` | **G192** `video_clip` 只有 huashu-art-motion 一个引擎；参考项目的 356 风格库、代码逐帧渲染 + 本地 Kokoro 口播 + 代码合成配乐音效（整片零积分）没移植，也没有按选题自动匹配风格的确定性工具 | ✅ 已闭合（2026-12-30，整包移植 ai-coding-video 0.53.0 + 匹配脚本 + §0.5 引擎节 + SKILL 分支 + 单测 / 契约断言绿；真跑出片未验） |
| 横切 · 去 AI 味门触发 | `ops-produce/SKILL.md` | **G55** 去 AI 味门只在图文 / 纯文字分支显式挂，视频两条分支只写合规关；旁白落 `script.md` 与 `copy.md` 口径不一致，无任何工具校验 | ✅ 已闭合（2026-12-19，视频分支补过质量闸 + 旁白统一落 `copy.md` `## 口播` + 契约测试；运行时硬闸未做） |
| 横切 · 选题连载与规则瘦身 | `ops-topic` / `ops-review` | **G56** 选题没有「发完能不能留住新粉」的连载挂钩检查；复盘只增规则不瘦身，重复 / 被推翻 / 过期规则会堆成噪音（参考 SuperC-Skill 漏斗 4 与定期瘦身） | ✅ 已闭合（2026-12-19，五道硬门含连载挂钩 + 复盘每 5–10 条瘦身提案 + 契约测试；安全阀待人点头） |
| 横切 · 选题→内容→发布 SOP 自相矛盾 | `ops-schedule` / `ops-produce` / `ops-publish` / `ops-topic` / `05-OPS.md` | **G57** 全链只读审计发现 15 条 SOP 互相打架：排期形态表过期、`image_only` 死形态、公众号分支挂错形态、发布步骤只覆盖抖音、视频画幅门禁与 schema 冲突、图文先出图后过 AI 门、无人值守预览硬门卡死、步骤引用错位、选题旧门数、未来排期无人值守发不成立、发布文案口径与 copy 追加时机冲突、数量词与公众号分支重复 | ✅ G57（2026-12-19，15 条逐条 AskUserQuestion 定案并回写） |
| 横切 · 跟用户说人话 + 口播花积分口径 | `CLAUDE.md` / `02-SOUL.md` / `ops-direction` / `ops-produce` | **G186** AskUserQuestion 把 `video_aigc` / `video_clip` / `video_oral` 这些 slug 念给用户听；多处把 `video_oral` 写成不花积分（实际没有真人素材要媒体中心生成口播视频、按秒扣积分） | ✅ 已闭合（2026-12-30，形态选项改大白话 + 全链订正积分口径 + 契约断言；真跑未验） |
| 横切 · 选题内容质量 | `ops-topic` / `ops-produce` / `ops-topic/references` / `CLAUDE.md` / `05-OPS.md` | **G158** 选题不回答「这个选题解决了我什么问题」；候选 `method` 与读者问题不入 `--note`；题目太大；内容容易写成通用稿，缺具体场景 / 真实细节 / 有立场的观点、每段好奇·质疑·共鸣点、结尾可讨论缺口 | ✅ 已闭合（2026-12-23，需求门 + 题够不够小 + 内容写法硬要求 + produce / AI 味门交接 + 契约测试） |
| 横切 · 选题输入与评论边界 | `ops-topic` / `candidate-batch.md` / `CLAUDE.md` / `05-OPS.md` / `ops-review` / `ops-benchmark*` / `ConfigProvider` / `kb-tool` | **G159** `kb_query` 未接入选题且 Sino 工作区默认没开 `kb` MCP；缺 `kb_save` 沉淀通路；候选池 5–10 条缺落盘与字段；方法证据边界未钉死；评论一刀切禁进选题与公开评论可作需求证据冲突 | ✅ 已闭合（2026-12-23，kb preset + Sino 启用/迁移 + `kb_save` + backlog 5–10 字段 + 五方法边界 + 评论受控开放；单测 / 组件 / 契约断言绿，真跑未验） |
| 横切 · 选题口径 | `ops-topic` / `ops-review` / `ops-produce` / `ops-publish` / `ops-benchmark-analysis` / `05-OPS.md` / `CLAUDE.md` | **G58** 选题仍把评论当输入（对标评论的「需求线索」进候选、自己评论被写成「点题进选题」）；需求门写死「证据不取自目标发布平台」；标题归属模糊（`ops-topic` 定标题 vs `ops-produce` 出内容前同定标题+文案，两处口径打架） | ✅ 已闭合（2026-12-19，三条裁决落文档 + 契约断言：评论不进选题 / 平台内外皆可取证 / topic 定标题、produce 定文案）；⚠️ 「评论不进选题」一半被 G159（2026-12-23）推翻：对标 / 公开公开评论可作获客线索或需求证据 / `comment_demand_insight` 候选，自己作品评论仍只复盘 |
| 横切 · 内容制作 SOP | `ops-produce/SKILL.md` / `references/{visual-director,generation-channels}.md` | **G59** `text_only` plan 缺 `body`；选中的物料路径在 plan schema 里无字段；无人值守下仍有「每张重跑前问一句」「缺物料就停」等必须人回答的分支 | ✅ 已闭合（2026-12-19，schema 补 `body` + `materialRef`；问人 / 停下统一限定有人交互会话，无人值守自行判断或停 draft 继续） |
| 横切 · 内容制作 SOP | `ops-produce/SKILL.md` / `script-writing-studio/references/00-short-drama-workflow.md` | **G60** plan schema 缺 `autoApproved` / `autoApprovedBasis` 落点且 `confirmedAt` 语义冲突；「先写 plan」与「版式 / 分镜从 `copy.md` 出发」顺序矛盾；`aspectRatio` 与 envelope `formAspect` 画幅双来源 | ✅ 已闭合（2026-12-19，envelope 补 `autoApproved?` / `autoApprovedBasis?`；顺序统一为草稿 → shuorenhua → `copy.md` → 逐字回填 plan；画幅只认 `formAspect`） |
| 横切 · 内容制作 SOP | `ops-produce/SKILL.md` / `references/{quality-gate,ai-flavor-gate}.md` | **G61** 质量闸不过时「交付当前版本」与「不过不许往下走」冲突；质量闸要求检查图片 / 视频文件却在生成前跑；「两道门」与「质量闸」口径不一、两个五维评分阈值关系不清 | ✅ 已闭合（2026-12-20，质量闸改硬闸停 draft；质量闸跑两次（文字阶段 / 成品阶段）；统一三道闸，两套五维评分都要达阈值） |
| 横切 · 内容制作 SOP | `ops-produce/references/{compliance-gate,generation-channels,wechat-mp-article}.md` / `ops-publish/references/publish-gates.md` / `05-OPS.md` / `ops-produce/SKILL.md` | **G62** 合规兜底跨形态降级（`video_aigc` → `image_text`）与平台固定形态冲突；画幅残留口径（小红书 3:4 参考值、16:9 归视频号 / 公众号配图）；公众号 `image_text` 的 `formAspect` 与 2.35:1 封面比例对不上 + `publish-gates.md` 相对路径失效 | ✅ 已闭合（2026-12-20，降级限定同平台允许形态；删残留口径；明确公众号封面固定 2.35:1、`formAspect` 只作用正文配图；修链接） |
| 横切 · 内容制作 SOP | `ops-produce/references/{generation-channels,visual-director,hashtag-strategy,hook-title-formulas,content-formats}.md` / `ops-direction/references/launch-standard.md` | **G63** 生成通道仍写「退回 `image_text`」与平台固定形态冲突；4 份生产参考仍把不存在的「微博」当平台；`content-formats.md` / `launch-standard.md` 写死平台默认画幅（9:16 / 1080×1440 / 16:9）且引用不存在的 `video-script` skill | ✅ 已闭合（2026-12-20，换形态限定同平台允许形态；删微博条目；画幅统一认 `formAspect`、死引用改指 `script-writing-studio`） |
| 横切 · 内容制作 SOP | `ops-produce/references/{model-capability-gate,content-formats,xiaohongshu-viral-methodology}.md` / `ops-produce/SKILL.md` | **G64** 费用确认口径三处冲突（生成前报人 vs plan 确认即确认）；模板卡片数 / 时长超起号期硬上限；小红书方法论纯文字卡片仍写文生图与 §3.8–§3.9 通道冲突 | ✅ 已闭合（2026-12-20，费用只在 plan 确认前查一次 credits；长度按粉丝量分档，起号期保完播率；小红书方法论视觉与通道指回 `ops-produce`） |
| 横切 · 内容制作 SOP | `ops-produce/references/{visual-director,hook-title-formulas,content-formats,copy-structure-templates}.md` / `ops-direction/references/launch-standard.md` | **G65** 封面文案 12 字 + 可不一致 vs 15 字 + 标题前 15 字 = 封面中部文字；起号期 hashtag「固定 4–5 个一套固定用」vs 平台 5–10 个每篇轮换；模板推荐的「姐妹们冲 / 链接在评论」被 compliance-gate 列为刷屏 / 导流风险话术 | ✅ 已闭合（2026-12-20，封面统一 15 字且一致；定位标签固定 3 个、热点轮换、总数按平台档位；模板删风险话术） |
| 横切 · 内容制作 SOP | `ops-produce/references/{quality-gate,compliance-gate,visual-director}.md` / `ops-produce/SKILL.md` | **G66** 画幅口径残留（quality-gate 平台默认尺寸、SKILL 发布前自检）；合规「三个选项」表格只列两项；`visual-director` 的 `hot-riding.md` 死引用 | ✅ 已闭合（2026-12-20，画幅只认 `formAspect`；兜底表格补齐换形态第三行；引用改 `../../ops-signal/references/hot-riding.md`） |
| 横切 · 内容制作 SOP | `ops-produce/references/{copy-structure-templates,hook-title-formulas,content-formats,wechat-mp-article}.md` / `ops-produce/SKILL.md` / `ops-direction/references/launch-standard.md` | **G67** `copy-structure-templates.md` 声明只服务带货，SKILL.md 却在 image_text / text_only 让用它搭结构 / 选长文骨架；`hook-title-formulas` T7 示例用「闭眼入」（compliance-gate 列限流词）；规则 4「封面中部 = 标题前 15 字」与公众号封面标题分工冲突 | ✅ 已闭合（2026-12-20，SKILL 改指 content-formats「长文骨架」/ 带货模板仅明确推产品时用；T7 改「{人群}都在用的{品类}」+ 加注；规则 4 两处标公众号例外） |
| 横切 · 内容制作 SOP | `ops-produce/references/{generation-channels,visual-director,xiaohongshu-viral-methodology}.md` / `ops-produce/SKILL.md` | **G68** SKILL 拆分守则称「音轨全无（都走 agnes）」与同文件第 8 步及 generation-channels 的「agnes 自带音轨」矛盾；visual-director 单镜默认 1–3 秒与模型 duration min 5 秒冲突；小红书方法论纯文字卡片写「纯色背景 + emoji」与自身 §四/§六及 visual-director 禁大 emoji 冲突 | ✅ 已闭合（2026-12-20，音轨统一全有默认全带；镜头时长补 duration.min 下限；纯文字卡片改「色块 / 字号层级」） |
| 横切 · 内容制作 SOP | `ops-produce/references/{compliance-gate,wechat-mp-article}.md` / `ops-produce/SKILL.md` | **G69** SKILL 单镜时长只过 max 未同步 G68 的 min；compliance-gate 把「直接请求关注」全列违规但与自身判定原则及 platform-profiles CTA 冲突；公众号外链 §1「只保留文字」vs §4 保留 http(s) 链接 | ✅ 已闭合（2026-12-20，SKILL 同步 [min,max]；合规关只禁机械/利诱/堆叠，自然 CTA 可接受；外链统一到 §1，正文文本化、跳转放阅读原文） |
| 横切 · 内容制作 SOP | `ops-produce/references/platform-profiles.md` / `ops-produce/SKILL.md` | **G70** 公众号封面 SKILL / platform-profiles 只写 2.35:1 漏 1:1 双构图母图；platform-profiles「正文配图每 600–800 字一张」与 wechat-mp §5「不为填空机械配图」打架；公众号 CTA 四选一（含关注）vs wechat-mp §2 三选一 | ✅ 已闭合（2026-12-20，封面补 1:1 双构图；配图对齐 wechat-mp §5；CTA 统一三选一） |
| 横切 · 内容制作 SOP | `ops-produce/references/model-capability-gate.md` / `ops-produce/SKILL.md` / `generation-channels.md` | **G71** model-capability-gate 残留「音轨全有或全无」与 G68「统一全有」打架；SKILL 引用未定义的 `$VC`（只定义在 generation-channels）；generation-channels 引用 SKILL 已被 G69 删掉的「单镜控制在 15 秒内」 | ✅ 已闭合（2026-12-20，gate 对齐统一全有；SKILL 改回 `hamuna vc`；引用同步现行原句） |
| 横切 · 内容制作 SOP | `ops-produce/references/{content-formats,hook-title-formulas,visual-director}.md` / `ops-direction/references/launch-standard.md` | **G72** content-formats 小红书卡片仍写「短句 + emoji」与 G68 去大 emoji 打架；起号期标题硬规则 1「30 字以内」缺公众号例外；visual-director 仍用未定义的 `$VC` | ✅ 已闭合（2026-12-20，卡片改色块 / 字号层级；规则 1 补公众号 1–64 字例外；`$VC` 改回 `hamuna vc`） |
| 横切 · 内容制作 SOP | `ops-produce/references/{content-formats,hook-title-formulas,visual-director,platform-profiles,hashtag-strategy}.md` / `ops-direction/references/launch-standard.md` / `ops-publish/references/publish-gates.md` | **G73** 抖音标题「30 字 / 前 15 字」规则与 20 字节作品标题框冲突；publish-gates / platform-profiles 仍写抖音「标题 + 正文 + 话题同框 / 标题就是描述第一行」；小红书话题「每条轮换，不要用同一组」与 launch-standard「定位标签固定 3 个」打架 | ✅ 已闭合（2026-12-20，抖音按 20 字节 / 封面取标题核心；两框分开填；定位标签固定 3 个，其余轮换） |
| 横切 · 内容制作 SOP | `ops-produce/SKILL.md` / `rules/05-OPS.md` / `ops-produce/references/{wechat-mp-article,ai-flavor-gate}.md` | **G74** 音轨仍写「不一定有 / 不一定能合成」与 G68「统一全有」打架；公众号自检「3 个以上小标题」与反 AI「不必强行三点」矛盾；去 AI 味门扫描轮次七维与评分五维不同名 | ✅ 已闭合（2026-12-20，音轨口径对齐统一全有；自检不卡小标题数量；保留七轮并注明与五维不是同一套） |
| 横切 · 内容制作 SOP | `ops-direction/references/launch-standard.md` / `ops-benchmark-analysis/references/cover-design.md` | **G75** launch-standard 封面检查项与雷区表仍写「封面中部文字 = 标题前 15 字」缺抖音例外；共识第 1 条「固定 hashtag 一套」与正文话题规则 4「固定 hashtag 那套」同 G73 定位标签固定口径冲突；cover-design 对标字段要求写「与作品标题前 15 字的关系」，抖音标题只要约 6 汉字 | ✅ 已闭合（2026-12-20，两处补抖音例外；改成定位标签固定 3 个 + 每篇轮换；删掉「前 15 字」） |
| 横切 · 内容制作 SOP | `ops-publish/{SKILL.md,references/publish-douyin.md,references/copy-consistency.md}` / `ops-topic/SKILL.md` / `ops-produce/{SKILL.md,references/content-formats.md,references/xiaohongshu-viral-methodology.md}` / `ops-direction/references/launch-stages.md` | **G76** 抖音发布页三处又写「20 字 / 1000 字」与 G73「20 字节 / 1000 字节」混用；ops-topic 选题标题固定「不超 20 字」但下游逐字取作平台标题，放不进抖音 20 字节框、公众号 64 字又不够；起号期小红书卡片两处写法对不上（4–6 张「封面 + 3–5 信息图」vs 4–6 张「封面 + 2–3 正文 + 末张」） | ✅ 已闭合（2026-12-20，三处统一字节；选题标题跟目标平台标题规则；起号期小红书统一 4–5 张：封面 + 2–3 张正文 + 末张） |
| 横切 · 内容制作 SOP | `ops-produce/{SKILL.md,references/visual-director.md,references/generation-channels.md,references/hashtag-strategy.md,references/hook-title-formulas.md,references/platform-profiles.md}` / `ops-direction/references/launch-standard.md` | **G77** 单镜视频时长上限三处打架（visual-director「且不超过 15 秒 / 15 秒是自我约束」vs SKILL「15 秒只是上限」vs generation-channels「单镜时长上限也不是 15 秒」）；话题条数公共源 hashtag-strategy 缺快手 / 视频号，hook-title-formulas 档位表也漏快手；platform-profiles 头部声明「不写死字数 / 图片数（归 CLI）」但正文自己写进 1–64 字 / ≤20000 / 900×383 | ✅ 已闭合（2026-12-20，单镜上限只认模型 max；话题档位补快手 3–5 / 视频号少而准；头部改为平台硬上限归 CLI、正文数字标口径） |
| 横切 · 内容制作 SOP | `ops-produce/references/{content-formats.md,hook-title-formulas.md,hashtag-strategy.md,platform-profiles.md}` / `ops-direction/references/launch-standard.md` / `ops-topic/SKILL.md` | **G78** 封面字号两处打架（launch-standard 写死「视觉字号约 90 / 60 / 40」按长边比例 + 边距 80px vs content-formats「字号不写死 px，按画布短边比例（中部 9% / 账号名 6%）」，右下数字无档位）；`content-formats.md:7` 小节标题限定「起号期，抖音」却套全平台标准且正文自写「抖音除外」；起号期标题 4 条硬规则在 hook-title-formulas 与 launch-standard 逐字重复两份且互相指认来源 | ✅ 已闭合（2026-12-20，字号与边距统一按画布短边比例；封面规格改全平台；标题硬规则唯一源移入 hook-title-formulas，launch-standard 只留指针、引用编号全改指 hook） |
| 横切 · 内容制作 SOP | `ops-schedule/SKILL.md` / `ops-direction/references/pillar-and-cadence.md` / `ops-publish/references/publish-gates.md` / `ops-produce/{SKILL.md,references/content-formats.md}` / `ops-direction/SKILL.md` | **G79** 排期硬规则「同一天同一平台已经有一条了就换天」与频率参考表抖音成长期 2 次/天、成熟期 2-3 次/天打架；publish-gates 小红书卡片「3–9 张（参考值 2026-07）」既不覆盖起号期 4–5 张硬上限也不覆盖完整结构最多 12 张；ops-direction 起号终点写「第一个 1000 粉」与同文件 5000 粉示例及 launch-stages 0–5k 档冲突 | ✅ 已闭合（2026-12-20，排期按 cadence 放行同天多条并错开 4 小时；publish-gates 删数字改指针到 produce 口径；起号终点统一 5000 粉 / 0–5k） |
| 横切 · 内容制作 SOP | `ops-intake/SKILL.md` / `ops-produce/references/platform-profiles.md` / `ops-direction/SKILL.md` / `ops-direction/references/pillar-and-cadence.md` / `03-USER.md` | **G80** `ops-intake` 固定写 `ops/materials/brief.md`，而 05-OPS.md:386 / sino CLAUDE.md / `ops-produce/SKILL.md:269` 写 `brief-<日期>.md`、`ops-topic/SKILL.md:143/374` 写 `brief-*.md`；`platform-profiles.md:20/26` 写「其它四档」但 form 总共只有 4 档（去掉自己那 1 档应是三档）；`ops-direction/SKILL.md:154`「配比按 `03-USER.md` 的创作者类型查基线」悬空（03-USER.md 六维无该字段）且与第 156 行「0-500 档先别谈支柱配比」矛盾 | ✅ 已闭合（2026-12-20，brief 统一 `brief-<日期>.md` 可多份；形态表列举被挡档名；配比指针改指 pillar-and-cadence 并按账号赛道自判） |
| 横切 · 内容制作 SOP | `ops-review/references/{scoring-and-benchmarks.md,scoring.mjs}` / `ops-benchmark-analysis/references/analysis-templates.md` / `ops-produce/references/{content-formats.md,hook-title-formulas.md}` | **G81** 微博残留（scoring-and-benchmarks 三处 + scoring.mjs 注释 + analysis-templates 平台清单）与 benchmarks.md「微博不在本项目平台清单」打架；content-formats 与 hook-title-formulas 仍保留 X / LinkedIn 出海兜底；短视频脚本 / 钩子标题与复用表漏快手 / 视频号，长文骨架标题把 form `text_only` 与平台「公众号」并列 | ✅ 已闭合（2026-12-20，微博与出海口径全删；平台清单补齐 7 平台；长文骨架标题改「知乎 `text_only` / 公众号图文长文通用」） |
| 横切 · 内容制作 SOP | `ops-publish/references/publish-douyin.md` / `ops-produce/references/{compliance-gate.md,ai-flavor-gate.md}` / `script-writing-studio/references/*.md` / `CLAUDE.md` / `ops-publish/SKILL.md` / `ops-pipeline/SKILL.md` | **G82** 悬空相对路径（4 处文件少一级目录）；`CLAUDE.md:130`「surface 只有两种」+ `ops-publish/SKILL.md:305`「不是 panel 就拒」与 `surface:` 实际四种组合 / collector 可被看见口径打架；`ops-pipeline/SKILL.md` P0 路由表与用户检查点缺 autoRun 例外 | ✅ 已闭合（2026-12-20，相对路径全修正；surface 闸门改看括号内 `user can see it`；P0 两行与用户检查点补 autoRun 分支） |
| 横切 · 内容制作 SOP | `.claude/rules/03-USER.md` / `ops-direction/references/pillar-and-cadence.md` / `CLAUDE.md` / `ops-pipeline/SKILL.md` | **G83** cadence「视频条数没填 → 全做图文」与平台固定形态冲突；`CLAUDE.md` 排到未来 / 会话开始第 5 条缺 `autoRun` 例外；`HEARTBEAT.md` 以 `surface: user can see it` 即可发布与 `ops-pipeline` 保守档/阶段契约「autoRun 未开不能替用户点击发布、需用户同意」打架 | ✅ 已闭合（2026-12-20，默认形态按平台固定形态；CLAUDE.md 两处补 autoRun 分支；发布权以 surface 为准，ops-pipeline 保守档/P0/契约对齐） |
| 横切 · 内容制作 SOP | `.claude/skills/ops-produce/SKILL.md` / `ops-produce/references/content-formats.md` / `ops-direction/references/launch-stages.md` / `ops-signal/references/hot-riding.md` / `HEARTBEAT.md` | **G84** 起号期长度上限写「所有平台 图文 4–5 张 / 视频 15–30 秒」与公众号长文（1000–3000 字）/ 知乎长文冲突；`hot-riding.md:6` 硬门只列 4 道（漏「连载挂钩」）与 ops-topic 五道硬门打架；`HEARTBEAT.md:35`「以下只在『有人看着』时执行」与 G83 的 autoRun 无人值守发布分支矛盾 | ✅ 已闭合（2026-12-20，长度上限按平台分开写；硬门补第五道；HEARTBEAT 闸门句改为已放行时执行） |
| 横切 · 内容制作 SOP | `.claude/skills/ops-produce/references/hashtag-strategy.md` / `ops-schedule/SKILL.md` / `ops-direction/SKILL.md` | **G85** `hashtag-strategy.md` 还留着 X / LinkedIn 出海平台（sino 只有 7 个国内平台，G81 漏删第三处）；`ops-schedule`「对不上就停」的反例写「`image_text` 排到知乎，知乎收不了」，与同段上方「知乎做 `text_only` 或 `image_text`」打架；`ops-direction`「对标不挑规模……没有『同层』这一档」与 `05-OPS` / `ops-benchmark` / `launch-standard` / `launch-stages` 的 0.5–3F 同量级候选区间冲突 | ✅ 已闭合（2026-12-20，删出海段与提示句；反例换成 `image_text` 排抖音 / `video_clip` 排知乎；对标候选对齐同量级 0.5–3F、大号只记 reference） |
| 横切 · 内容制作 SOP | `.claude/skills/ops-review/SKILL.md` / `ops-direction/references/pillar-and-cadence.md` / `ops-produce/references/generation-channels.md` | **G86** `ops-review` 同文件「每次都是 `ops add review` 新建一条，不是 `update` 上一条」与「补数据用 `update`」打架；`pillar-and-cadence.md` 小红书单条构成还写「1 视频笔记」（平台固定形态小红书只做 `image_text`）；`generation-channels.md` 错误表「超时 → 重试最多一次」与同文件上文 + `ops-produce/SKILL.md`「超时 / 结果未知写 `failed`，不许自动重新提交」冲突 | ✅ 已闭合（2026-12-20，按节点区分 add/update；小红书构成改图文笔记；超时改为最多自动重试一次并同步两处上文） |
| 横切 · 内容制作 SOP | `.claude/skills/ops-review/references/{platform-metrics.md,scoring-and-benchmarks.md}` / `ops-publish/references/wechat-mp-publish.md` | **G87** `platform-metrics.md` 口径段「这些端点里都没有完播率 → 不传」「抖音无收藏」与同文件实测端点表（`completion_rate` / `favorite_count` → 复盘字段，实测 2026-12-10）打架；抖音看板表把账号级 `net_fans_cnt` / `completion_rate_5s` 映射成单条 review 的 `--followers` / `--completionRate`；`wechat-mp-publish.md` 摘要「没有单独摘要就写第一段结论」与 `wechat-mp-article.md`「摘要必须是全文提炼，不能复制原文第一段」冲突 | ✅ 已闭合（2026-12-20，以实测端点表为准；账号级不进单条 review；公众号摘要按全文提炼） |
| 横切 · 内容制作 SOP | `.claude/skills/ops-benchmark-analysis/**` / `ops-publish/references/{copy-consistency.md,publish-douyin.md}` / `ops-publish/SKILL.md` / `ops-review/SKILL.md` | **G88** 「爆款」判据三套并存（`viral-patterns.md` / `ops-benchmark-analysis/SKILL.md` 写「互动量 ≥ 近 30 天中位数 3–5 倍」；`ops-benchmark` / `account-health` / `launch-standard` / `launch-stages` 写「点赞 ≥ 近 30 天点赞中位数 3 倍」；`video-decomposition` / `work-deconstruction` / `video-template` 写「互动量 ≥ 近 30 天中位数 3 倍」且引用 viral-patterns 第一节）；`copy-consistency.md` / `publish-douyin.md` / `ops-publish/SKILL.md` 写「图文必选 BGM」与平台固定形态（抖音只做视频、不做图文；小红书/公众号/知乎图文无 BGM 字段）冲突；`ops-review/SKILL.md`「抖音收藏数页面上不给」与 G87 实测（作品列表 / `work_list` 的 `favorite_count` → `--saves`）矛盾 | ✅ 已闭合（2026-12-20，爆款统一为点赞 ≥ 近 30 天点赞中位数 3 倍；BGM 只对无音轨视频必选、抖音图文分支标注仅作参考；抖音收藏缺口改为账号级看板） |
| 横切 · 内容制作 SOP | `.claude/skills/ops-direction/references/{launch-standard.md,launch-stages.md}` / `ops-produce/{SKILL.md,references/content-formats.md}` / `ops-publish/SKILL.md` | **G89** 对标三层筛的「爆款-平销比」仍用绝对点赞阈值（爆款 >10 万赞、平销 1–5 万赞、残销 <1000 赞；第三层「只拆 10 万赞以上」），与 G88 唯一口径（点赞 ≥ 该号近 30 天点赞中位数 3 倍）及起号期 500–5k 粉的号冲突；G88 残留：`ops-produce/SKILL.md` 发布设置表仍写「图文写风格」、`content-formats.md` 仍写「热门 BGM 加持」；`ops-publish/SKILL.md` 仍残留「抖音图文最多 35 张」「抖音的『发布图文』标签页与封面向导」 | ✅ 已闭合（2026-12-20，三层筛改相对倍数；BGM 残留按 G88 口径清零；删掉抖音图文举例） |
| 横切 · 内容制作 SOP | `.claude/skills/ops-review/SKILL.md` / `agent-templates/sino/CLAUDE.md` / `.claude/rules/05-OPS.md` | **G90** 月度横向体检「爆款率」仍写「≥3–5× 中位数」且同表混用互动量（赞+藏+评，公开主页读不到）；自动抓评论排序「按互动量取爆款 top N」「倍数 = 互动量 ÷ 互动量中位数」却自称与 `viral-patterns.md` 第一节同一判据（G88 后是点赞）；`CLAUDE.md` / `05-OPS.md` 写死评论扫描窗口「30 天」，与 `ops-review`「windowDays 可配，不要写死 30」冲突 | ✅ 已闭合（2026-12-20，整表与评论扫描统一改点赞口径 3×；窗口改「windowDays 天，面板设置不写死」） |
| 横切 · 内容制作 SOP | `ops-produce/references/generation-channels.md` / `ops-benchmark/references/account-health.md` / `ops-benchmark-analysis/references/data-collection.md` | **G91** generation-channels 仍写「`ops-publish` 第 5 步的图文音乐入口」（G88/G89 后图文平台无 BGM 字段）；account-health 开篇写「准入线是**绝对值**」并举例「120 万粉号均赞 600 刚好压在 500 的线上」，与 launch-standard 三层筛相对准入判据冲突（500 只是 bench-find 默认 `--min-likes`）；data-collection 两处用「点开作品（`/video/<id>`）」写法，与 05-OPS「不许拼 `/video/<id>` 深链」红线措辞冲突 | ✅ 已闭合（2026-12-20，BGM 只在视频发布页选；准入改相对判据 + 趋势体检；作品页只写从主页点进去） |
| 横切 · 内容制作 SOP | `ops-benchmark-analysis/references/analysis-templates.md` / `ops-publish/references/publish-gates.md` | **G92** analysis-templates 顶部裁剪说 SWOT 劣势证据不用评论区、模板本体却仍写「证据来自评论区吐槽」「内容页高赞吐槽评论」（且 05-OPS 规定对标评论区只作获客线索）；同文件四处仍用「互动量级」，但公开主页只读得到点赞约数（G88/G90 已统一到点赞）；publish-gates 平台硬指标表仍列「抖音 配图张数」（2026-12-19 已定抖音只做视频） | ✅ 已闭合（2026-12-20，删评论区劣势证据；互动量级全改点赞；删抖音配图张数行） |
| 横切 · 内容制作 SOP | `ops-review/references/scoring-and-benchmarks.md` / `ops-review/SKILL.md` / `ops-review/references/scoring.mjs` / `ops-benchmark-analysis/references/benchmarks.md` / `ops-review/references/platform-metrics.md` | **G93** 复盘算分把组内 `engagementScore` 前 20% 叫「爆款组」（`topGroup`，`TOP_PCT=20`），与全项目「爆款」唯一口径（点赞 ≥ 该号近 30 天点赞中位数 3×）同名异义；benchmarks 对标互动率表写「抖音 | 作品列表公开显示播放量 | 能」，与 data-collection「抖音播放量恒读不到 0 / 外部不可得」矛盾，且快手/视频号作品流入口未核实却标「能」；platform-metrics 抖音看板表把账号级 `play_cnt` 的「对应复盘字段」写成单条 `--views`，与同文档「账号级不进单条 review」矛盾 | ✅ 已闭合（2026-12-20，爆款组改叫头部组并注明 ≠ 3× 爆款；互动率表按实测改抖音不能/快手视频号未核实；play_cnt 改回 — 账号级不进单条 review） |
| 横切 · 内容制作 SOP | `ops-benchmark-analysis/SKILL.md` / `ops-review/SKILL.md` / `ops-produce/SKILL.md` | **G94** benchmark-analysis 的 rule 证据示例写「browser net 读到页面自己取回的 aweme/post 响应，精确值」，与 data-collection「主页作品流不要靠 aweme/post」「不要拿 browser net --match aweme/post 当源」矛盾；ops-review 说抖音精确互动数被风控拒绝（`aweme/post` 返回 refusal），与 data-collection「单条作品页 `aweme/detail` 的 `statistics` 带精确互动数（要登录态）」「`aweme/post` 失败是 200 空体 / status_code=0 伪成功」矛盾；ops-produce 说无人值守（autoRun、定时任务、IM）可用自审三道闸代确认进制作含付费生成，与 ops-pipeline「autoRun 没开时无人值守只能低风险巡检和提醒，不能制作」矛盾 | ✅ 已闭合（2026-12-20，示例改单条作品页 aweme/detail 精确值；ops-review 按 data-collection 改口径；ops-produce 收窄到仅 autoRun） |
| 横切 · 内容制作 SOP | `ops-benchmark-analysis/SKILL.md` / `ops-benchmark-analysis/references/data-collection.md` / `ops-benchmark/SKILL.md` / `ops-direction/references/launch-standard.md` / `rules/05-OPS.md` | **G95** 置顶口径：benchmark-analysis SKILL 与 data-collection 写「置顶无条件剔除」，同目录 cover-design 与 ops-review 写「按时间窗口判，窗口内正常参与」矛盾；tier 落档：ops-benchmark 与根 CLAUDE.md 写「超过 3F 只记 reference 看趋势」，同文件档位表与 launch-standard / 05-OPS 写「按绝对粉丝量落档：500–10 万 = partner 可直接抄」矛盾 | ✅ 已闭合（2026-12-20，置顶统一按窗口判；超过 3F 一律记 reference 覆盖绝对量级档位表） |
| 横切 · 内容制作 SOP | `ops-pipeline/SKILL.md` / `ops-benchmark-analysis/references/viral-patterns.md` / `CLAUDE.md` | **G96** 形态授权：ops-pipeline 两处写自动档写 form 还要另开「允许 Agent 自动定形态」，05-OPS / ops-produce / Rust store（autoRun 蕴含 agentMaySetForm）说 autoRun 本身就放行矛盾；viral-patterns 第 3 条仍写「抖音精确互动数读不到，DOM 只有 1.2w」，与 data-collection 的 aweme/detail 精确口径冲突；sino-auto-run prompt 指向不存在的「无人值守完整一轮」章节 / 根 CLAUDE 未记该任务 | ✅ 已闭合（2026-12-20，autoRun 蕴含形态授权；精确互动数进单条作品页；章节改名并补根 CLAUDE） |
| 横切 · 内容制作 SOP | `CLAUDE.md` / `ops-produce/SKILL.md` | **G97** 根 CLAUDE「CLI 速查」表自称「表里没有的 flag 就是不存在 / 接口事实以本表为准」，却缺 `hit` 整行与 `topic --sku-id` / `asset --prediction` / `review --prediction-verdict` / `sku --text-files`（skill 与 05-OPS 都在用）；G96 形态授权残留：ops-produce 131/135 行门禁仍写「没开『允许 Agent 自动定形态』→ 先别做」，同文件 92-94 行与 05-OPS 却写 autoRun 也放行，根 CLAUDE 83/240 行同样只提 agentMaySetForm | ✅ 已闭合（2026-12-20，按 CLI 源码补全速查表；形态授权 4 处残留全量对齐 autoRun 蕴含） |
| 横切 · 内容制作 SOP | `ops-pipeline/SKILL.md` / `ops-produce/references/generation-channels.md` / `05-OPS.md` | **G98** G97 形态授权清扫漏掉的两处残留：`ops-pipeline` 制作门槛仍写「不自己改 `form/formAspect`」、`generation-channels.md` 画幅门禁仍写「`formAspect` 为空 → 停报人『先在面板上选画幅』；视频类也不许自己定」，与 `05-OPS` / ops-produce 137 行（授权后可自定）矛盾；`05-OPS.md` 65 行「形态没定就停下问人」与 `ops-schedule` 40-42 行「老记录无 form 按素材实际形态推」对同一对象两套指令 | ✅ 已闭合（2026-12-20，两处残留对齐 G97 授权口径；05-OPS 补老记录例外并指向 ops-schedule） |
| 横切 · 内容制作 SOP | `ops-topic/SKILL.md` / `ops-schedule/SKILL.md` / `05-OPS.md` / `ops-review/` | **G99** 三条口径冲突：ops-topic 把 `active` + `fresh` 规则写成「**硬约束**，--note 可写依据」，05-OPS:428 写「能当依据，但上一轮结论这轮还没对过」、ops-review:500 写 fresh 要「当假设用、这轮再对一遍」；ops-schedule:36「形态是人的，不是我改的」与 05-OPS:44「用哪一档由人定」是无授权前提的绝对化残留，与 G97「autoRun 蕴含形态授权」矛盾；ops-review 漏斗交叉判据四处写「没有曝光只跑**后三段**（完播 / 互动）」，但四段为曝光 / 点击率 / 完播率 / 互动率，扣掉前两段只剩两段（算术 5≠4） | ✅ 已闭合（2026-12-20，ops-topic 改「可当依据」并标明本轮复盘再核；两处形态绝对化对齐 G97；四处全改「后两段（完播率 / 互动率）」） |
| 横切 · 内容制作 SOP | `ops-review/SKILL.md` / `ops-review/references/scoring-and-benchmarks.md` / `HEARTBEAT.md` / `ops-topic/SKILL.md` | **G100** 三条口径冲突：ops-review 六维归因写「视频素材评不了视觉/排版和信息密度（看不到成片）」，但月度横向体检要求给对标视频作品打全六维，且 `asset --video` 有本地成片路径；HEARTBEAT 到点发布只认 `scheduledAt`「前后 30 分钟窗口」，ops-pipeline P0 / ops-publish 选素材条件都是「`scheduledAt` 已过 / 已到」无窗口；ops-topic 需求门通道 1「同类内容下的真实留言与问答」与七维「评论问过」没排除对标号作品评论，05-OPS 写对标号作品评论只用于获客线索、不进选题 | ✅ 已闭合（2026-12-20，视频能看成片就评全六维；HEARTBEAT 删 ±30 分钟窗口；ops-topic 两处补「不含对标号作品下的评论」） |
| 横切 · 内容制作 SOP | `ops-produce/SKILL.md` / `ops-produce/references/model-capability-gate.md` / `ops-produce/references/platform-profiles.md` / `ops-publish/references/publish-douyin.md` / `ops-pipeline/SKILL.md` | **G101** 三条口径冲突：model-capability-gate 画幅「来自 topic.formAspect（人定）」、ops-produce「画幅是人在面板上按这条内容定的」（上一行刚写有授权时同样自己定）、platform-profiles「`form` 是人在每个 topic 上单独定的」，三处都是 G97/G98 形态授权口径的残留；publish-douyin.md 图文分支已声明停用（平台固定形态只做视频），但正文仍写「先试路 A」「必须一次传完」等可执行步骤；ops-pipeline 写「自审两道门 + 质量闸代点头」，ops-produce 全程叫「自审三道闸」（合规关 + 去 AI 味门 + 综合质量闸） | ✅ 已闭合（2026-12-20，三处补授权前提；抖音图文改纯能力记录；pipeline 统一为自审三道闸） |
| 横切 · 内容制作 SOP | `CLAUDE.md` / `ops-benchmark-analysis/references/cover-design.md` / `ops-produce/references/generation-channels.md` | **G102** 三条口径冲突：根 CLAUDE.md 两处与 cover-design.md:72 仍写「画幅只认人定的那一栏 / 人定的 form / 人定的画幅」，缺授权前提（G97/G98/G101 同族残留）；generation-channels.md §0 写「判不出来就问人」「停在 plan 阶段报人」，与 ops-produce 通则（问人/报人只适用有人交互的会话；无人值守停在 draft、卡点写 memory 与汇报）未对齐；generation-channels.md:317 视频提交示例画幅写死 `>=9:16`，与紧邻图片示例 `>=<formAspect>` 及「画幅只认 topic.formAspect」红线冲突 | ✅ 已闭合（2026-12-20，三处补授权前提；§0 补无人值守通则引用；视频示例改 `>=<formAspect>`） |
| 横切 · 内容制作 SOP | `ops-publish/references/wechat-mp-publish.md` / `ops-benchmark-analysis/references/video-decomposition.md` / `video-template.md` / `ops-pipeline/SKILL.md` / `HEARTBEAT.md` / `ops-schedule/SKILL.md` | **G103** 三条口径冲突：wechat-mp-publish.md:95 说写 `unverified`「会把这条挡在复盘队列外」——实际复盘按 `publishedAt` 推时点，`unverified` 带 `publishedAt` 会进复盘队列（ops-review:74「`unverified` 的也复盘」），真风险是草稿没群发就被采样 + 不许回退 `ready` 重发；video-decomposition.md:201 通道映射对 `live_action` / `film_footage` 写「停下问人，这一步人定，别自己挑」、video-template.md:44/93 写「需人定」，缺形态授权前提与无人值守口径（05-OPS:44-46 有授权按题材定）；自动档 / 无人值守完整一轮 / HEARTBEAT 第 1 节 / ops-schedule:85 写开 `autoRun` 就「一路做到 publish、中间不停下来问」，但 `browser publish` 另有平台审批闸（设置页该平台「允许自动发布」才不弹，`agent-session.ts:4509`），`autoRun` 只放开「有人在看」，CLI 读不到该授权 | ✅ 已闭合（2026-12-20，unverified 改正确理由；实拍通道补授权前提 + 无人值守口径；自动档/心跳/排期补「autoRun 不等于平台自动发布授权」） |
| 横切 · 内容制作 SOP | `05-OPS.md` / `ops-topic/SKILL.md` / `candidate-batch.md` / `CLAUDE.md` / `ops-pipeline/SKILL.md` / `ops-publish/SKILL.md` | **G104** 三条口径冲突：05-OPS.md:114 写「不许从 `in_draft_box` 直接写 `published`（没有作品 id 本来就过不了校验）」，与上一行 :113、wechat-mp-publish.md:105-110、ops-publish:423 要求的「本人群发后回读带 platform-work-id 写 published」冲突（`ops_store.rs` 实际只校验 platform_work_id 非空）；ops-topic:147 / :214 与 candidate-batch:56 仍写「问人 / 停下报人」且不引用无人值守通则，但无人值守完整一轮会跑 ops-signal → ops-topic；G103-3 残留：根 CLAUDE.md autoRun 四处、ops-pipeline P0 表 / 门槛 / 进 / 硬门槛 / 调度表 / 不要做、ops-publish 例外段与四道闸第 4 条仍写「开 autoRun 就能无人值守发」，均未提平台「允许自动发布」审批闸 | ✅ 已闭合（2026-12-20，改为「本人群发前不许写 published / unverified」；ops-topic 三处补无人值守分支 + 通则；autoRun 审批闸前提补齐到根 CLAUDE / ops-pipeline / ops-publish） |
| 横切 · 内容制作 SOP | `ops-benchmark-analysis/references/viral-patterns.md` / `ops-review/SKILL.md` / `05-OPS.md` / `ops-produce/SKILL.md` | **G105** 三条口径冲突：viral-patterns.md:33 写「「近期」全项目只有一个口径：近 30 天……只定义在这里」，与 ops-review 评论扫描窗口 `commentScan.windowDays`（1–90 天，面板可配、明写不要写死 30）打架；ops-review:730 月度横向体检四项全写「近 30 条」而 viral-patterns 定义是「近 30 天（不足 10 篇放宽 90 天）」；05-OPS.md:63-65 与 ops-produce/SKILL.md:88-96 形态授权段写「判不准照样问人 / 停下问人」，缺无人值守（autoRun）分支。三条裁决全部按推荐项落地，✅ 已闭合（2026-12-20），详见文末 G105 条目。 |
| 横切 · 内容制作 SOP | `ops-direction/references/launch-standard.md` / `launch-stages.md` / `ops-benchmark-analysis/references/wechat-style-distill.md` / `ops-produce/SKILL.md` / `generation-channels.md` / `platform-profiles.md` | **G106** 三条口径冲突：launch-standard.md:142-150 与 launch-stages.md:72 的爆款-平销比分母写「最近 30 条」，与 viral-patterns 的「近 30 天（不足 10 篇放宽 90 天）」不一致；wechat-style-distill.md:15 把 rule 的 confidence 写成 `"medium"` 字符串，与 05-OPS.md 的 0–1 数字口径和同文件 :140 的 `--confidence 0.5` 冲突；付费相关闸门（ops-produce:391 / generation-channels:364 重试等人、platform-profiles:36 判不准商业性问人、ops-produce:53 / launch-stages:61 超时长先问人）缺无人值守分支。三条裁决全部按推荐项落地，✅ 已闭合（2026-12-20），详见文末 G106 条目。 |
| 横切 · 内容制作 SOP | `ops-topic/SKILL.md` / `ops-produce/references/compliance-gate.md` / `ops-publish/SKILL.md` / `wechat-mp-publish.md` / `model-capability-gate.md` | **G107** 三条口径冲突：ops-topic:369「用户点头后进 ops-produce」缺无人值守分支，与 ops-pipeline 自动档「一路做到发布，中间不停下来问」打架；compliance-gate:35「3 轮还不过 → 停，报人，三个选项由人来定」在无人值守时没有人可定；发布/能力硬闸四处（ops-publish:153 等用户纠偏、wechat-mp-publish:34/44、model-capability-gate:11 报人）缺无人值守分支。三条裁决全部按推荐项落地，✅ 已闭合（2026-12-20），详见文末 G107 条目。 |
| 横切 · 内容制作 SOP | `ops-produce/SKILL.md` / `compliance-gate.md` | **G108** 三条口径冲突：三道闸顺序两处相反（`quality-gate.md:3-6` / `SKILL.md:168` 写「合规关 → 去 AI 味门 → 综合质量闸」，`SKILL.md:280-281` / `:323-326` 写成「去 AI 味门 + 综合质量闸 → 合规关」）；`image_text` 第 2 步 / `text_only` 第 3 步只写「过质量闸」漏了合规关；合规关第二跑时机 `SKILL.md:191` 写「ready 之前」但 `ready` 前自检未列、实际执行在 `ops-publish` 第 6 步。三条裁决全部按推荐项落地，✅ 已闭合（2026-12-20），详见文末 G108 条目。 |
| 横切 · 内容制作 SOP | `ops-pipeline/SKILL.md` / `script-writing-studio/references/00-short-drama-workflow.md` / `ops-produce/SKILL.md` | **G109** 三条口径冲突：`ops-pipeline` 四处写「人点头才做」（阶段契约 3/4、状态表、用户检查点），与同文件「自动档」落 `topic` 直接进 `ops-produce` 打架；短剧 workflow:146「目标时长与起号期上限冲突先报人」缺无人值守分支，同文件 :129 却说无人值守不能停在等人回答；`ops-produce:292/307` 媒体中心没连 / 无混音通道两处硬闸「报人」缺无人值守分支（同节第 7 步已有）。三条裁决全部按推荐项落地，✅ 已闭合（2026-12-20），详见文末 G109 条目。 |
| 横切 · 内容制作 SOP | `ops-review/SKILL.md` / `ops-produce/SKILL.md` / `ops-benchmark/SKILL.md` / `ops-direction/SKILL.md` / `ops-direction/references/launch-stages.md` / `ops-direction/references/launch-standard.md` | **G110** 三条无人值守缺口：`ops-review`（挂在每天 10:00 定时任务上）`:207`「读不到再问用户要」与 `:226`「读不到就问 —— 请用户给截图 / 数字」缺无人值守分支；`ops-produce:248`「需要真实视频展示的，图文做不了，停下报人」缺无人值守分支（同节 `:247` 已写 AIGC 补底图不停）；粉丝数读不到「问用户一个数」四处（`ops-benchmark:38` / `ops-direction:115` / `launch-stages:23` / `launch-standard:114`）缺无人值守分支，而 `ops-benchmark:58-59` 已有先例。三条裁决全部按推荐项落地，✅ 已闭合（2026-12-20），详见文末 G110 条目。 |
| 横切 · 内容制作 SOP | `ops-produce/references/generation-channels.md` / `model-capability-gate.md` / `ops-benchmark/SKILL.md` / `ops-benchmark-analysis/references/data-collection.md` / `ops-benchmark/references/account-health.md` | **G111** 三条无人值守缺口：`generation-channels.md` 约 10 处「停下报人 / 问人」缺无人值守分支（且媒体中心没连两处与 `ops-produce/SKILL.md:292` G109 已补口径不一致）→ 顶部加无人值守总则 + 两处逐句；`model-capability-gate.md` §3（:30/:33/:38）/ §4（:44/:51）/ §6 异常清单多处「停报人」缺无人值守分支（G107 只补了 :11）→ 逐处补全 + §6 加总则；对标侧四处（`ops-benchmark:226` 与 G110 改过的 :38 同口径未同步、`data-collection:78/:139`、`account-health:76/:88`）缺无人值守分支 → 四处都补。三条裁决全部按推荐项落地，✅ 已闭合（2026-12-20），详见文末 G111 条目。 |
| 横切 · 内容制作 SOP | `ops-publish/SKILL.md` / `ops-review/SKILL.md` / `ops-direction/references/pillar-and-cadence.md` | **G112** 三条无人值守缺口：`ops-publish/SKILL.md` 三处「报给用户」（:225 发布字段拿不准 / :262 发布锁被别人持着 / :293 平台侧查重列表读不到）缺无人值守分支，autoRun 例外段只覆盖了平台审批闸 → autoRun 段加无人值守总则 + 三处逐句；`ops-review/SKILL.md:31` 每日复盘 cron 不在时「报给用户、让用户重启 App」缺无人值守分支（ops-review 本身由这条 cron 无人值守跑）→ 补不补建、写汇报；`ops-direction/references/pillar-and-cadence.md` 快手/知乎频率无基线「问用户能承受的产出量」（:84）与冷启动「问一句一周几条视频」（:88-89）缺无人值守分支（同目录 `launch-stages.md:23` / `launch-standard.md:114` G110 已补）→ 两处都补。三条裁决全部按推荐项落地，✅ 已闭合（2026-12-20），详见文末 G112 条目。 |
| 横切 · 内容制作 SOP | `rules/05-OPS.md` / `ops-publish/SKILL.md` / `ops-publish/references/wechat-mp-publish.md` / `ops-benchmark-analysis/references/wechat-style-distill.md` | **G113** 三条无人值守缺口：`rules/05-OPS.md` :243 粉丝数「读不到问用户」在 G110 只改了四个 skill、漏了规则权威源；:184 数据页入口「报人『这个平台的数据页没找到』」缺无人值守分支 → 两处都补；`ops-publish/SKILL.md:45` 与 `05-OPS.md:148-150` 发布前置表格行「会话没有 Chat 标签页 → 不能」没标 `autoRun` 例外，与下文「唯一例外」矛盾 → 两处表格注明；`wechat-mp-publish.md:97/:121` 草稿没建成报人缺无人值守分支（同文件 :34/:43/:44 已补）、`wechat-style-distill.md:17`「读不到就报给用户」缺无人值守分支 → 两处文件都补。三条裁决全部按推荐项落地，✅ 已闭合（2026-12-20），详见文末 G113 条目。 |
| 横切 · 内容制作 SOP | `ops-publish/references/publish-zhihu.md` / `script-writing-studio/references/04-ai-video-storyboard.md` / `ops-pipeline/SKILL.md` | **G114** 三条无人值守缺口：`publish-zhihu.md:18` 「纯文字页面要图就停下报人」缺无人值守分支（与 G113 补过的 `wechat-mp-publish.md` 同款）→ 只补 :18；`04-ai-video-storyboard.md:53` 「画幅不支持就停下报人」缺无人值守分支（`model-capability-gate.md:51` 同款句子 G111 已补）→ 只补 :53；`ops-pipeline/SKILL.md:342`（在「无人值守完整一轮」节内）「被 store 拒了就说明两个开关都没开，停下报人」措辞与 ops-produce 通则冲突 → 改这一句。三条裁决全部按推荐项落地，✅ 已闭合（2026-12-20），详见文末 G114 条目。 |
| 横切 · 内容制作 SOP | `ops-topic/SKILL.md` / `script-writing-studio/references/04-core-workflow.md` / `ops-schedule/SKILL.md` | **G115** 三条无人值守缺口：`ops-topic/SKILL.md:143/:380`「台账里没有的卖点不许编，缺就报人补物料」两处缺无人值守分支（同文件 :147-149 / :215 已补）→ 两处都补；`04-core-workflow.md:261`「画幅不支持就停下报人」缺无人值守分支（与 G114 补的 04-ai-video-storyboard.md:53、G111 补的 model-capability-gate.md:51 同款）→ 只补 :261；`ops-schedule/SKILL.md:74`「排完把时间表整体报给用户」缺无人值守分支（自动运营 step4 会走到）→ 补 :74。三条裁决全部按推荐项落地，✅ 已闭合（2026-12-20），详见文末 G115 条目。 |
| 横切 · 内容制作 SOP | `rules/05-OPS.md` / `ops-pipeline/SKILL.md` / `script-writing-studio/references/04-core-workflow.md` | **G116** 三条无人值守缺口：`05-OPS.md:314`「browser close 返回 kept → 报给用户并请对方收起采集器板」缺无人值守分支（复盘 cron / 发布收尾也会跑 close）→ 补 :314；`ops-pipeline/SKILL.md`「失败与恢复」表 :375「报原始错误摘要」/:379「只提醒」在无人值守下没人可报可提醒 → 表头加无人值守总则；`04-core-workflow.md:333`「情绪断点主动停下来告诉用户」与 00-short-drama-workflow「无人值守不能停在等人回答」冲突 → 只补 :333。三条裁决全部按推荐项落地，✅ 已闭合（2026-12-20），详见文末 G116 条目。 |
| 横切 · 内容制作 SOP | `ops-review/references/platform-metrics.md` / `ops-signal/references/hotlist-sources.md` / `script-writing-studio/references/05-style-character.md` | **G117** 三条无人值守缺口：`platform-metrics.md:72`「请求被拒（200 0b）→ 停下来查登录；不许记 0」缺无人值守分支（复盘 cron 无人值守跑）→ 补 :72；`hotlist-sources.md:216` 降级链「问用户」缺无人值守分支（无人值守也没有浏览器可跑 browser search）→ 补 :216；`05-style-character.md:19-20`「请用户确认是否锁定 / 必须问一次」与 `ops-produce/SKILL.md:276`「题面没点名风格时按 hit style 权重自判…无人值守直接选」冲突 → 两处都补。三条裁决全部按推荐项落地，✅ 已闭合（2026-12-20），详见文末 G117 条目。 |
| 横切 · 内容制作 SOP | `ops-schedule/SKILL.md` / `ops-benchmark/SKILL.md` / `script-writing-studio/references/04-boundary-diagnostics.md` / `01b-startup-triggers.md` / `01b-boundary-examples.md` | **G118** 三条无人值守缺口：`ops-schedule/SKILL.md:35`「平台 × 形态对不上→停下来告诉用户，让人决定」缺无人值守分支（自动运营 step4 必经）→ 补 :35；`ops-benchmark/SKILL.md:119`「其它平台没有 bench-find 路径——停下报缺口，等接入后再搜」缺无人值守分支 → 补 :119；`script-writing-studio` 五处「停下问用户」（`04-boundary-diagnostics.md:33/40` 输入异常 / 抽象描述转译不出，`01b-startup-triggers.md:56` 与 `01b-boundary-examples.md:190/306` 重要分歧立即停下来追问）缺无人值守分支 → 五处都补。三条裁决全部按推荐项落地，✅ 已闭合（2026-12-20），详见文末 G118 条目。 |
| 横切 · 内容制作 SOP | `script-writing-studio/references/04-boundary-diagnostics.md` / `01-script-creation.md` / `01b-script-drafting.md` / `ops-benchmark-analysis/SKILL.md` / `references/analysis-templates.md` | **G119** 三条无人值守缺口：`04-boundary-diagnostics.md:34/35` 输入异常表剩余两行（场景含义模糊 / 逻辑漏洞）缺无人值守分支 → 补 :34/:35；`01-script-creation.md:50/:810` 两处「重要分歧立即停下来追问」重复（G118 已补同句其他三处）与 `01b-script-drafting.md:44/:79` 大纲冲突确认 / 重写确认缺无人值守分支 → 四处都补；`ops-benchmark-analysis/SKILL.md:291/:359/:372` 与 `analysis-templates.md:16` 四处「要人点头」缺无人值守分支（该文件全无无人值守） → 四处都补。三条裁决全部按推荐项落地，✅ 已闭合（2026-12-20），详见文末 G119 条目。 |
| 横切 · 内容制作 SOP | `ops-benchmark-analysis/references/wechat-style-distill.md` / `data-collection.md` / `ops-direction/references/launch-stages.md` / `launch-standard.md` | **G120** 三条无人值守缺口：`wechat-style-distill.md:28`「打不开 / 登录墙 / 正文是图片 → 停下报用户」缺无人值守分支（同目录 data-collection.md 已补过同型句） → 补 :28；`data-collection.md:150` 抖音表格行「仍读不到就报人并记 --gap」缺无人值守分支（同文件 :78/:138 已补） → 补 :150；`launch-stages.md:85` 与 `launch-standard.md:164` 两处「source: agent 的仍要人点头」缺无人值守分支（ops-benchmark/SKILL.md:58 有总则） → 两处都补。三条裁决全部按推荐项落地，✅ 已闭合（2026-12-20），详见文末 G120 条目。 |
| 横切 · 内容制作 SOP | `script-writing-studio/references/02-startup-workflow.md` / `02-script-doctor.md` / `02-boundary-interface.md` / `01b-startup-triggers.md` / `01b-modes-format.md` / `06-seedance25-adapter.md` | **G121** 三条无人值守缺口（全在 script-writing-studio）：「重要分歧立即停下来追问」剩余 4 处拷贝（`02-startup-workflow.md:35`、`02-script-doctor.md:87`、`02-boundary-interface.md:181/:246`，三文件均 0 处无人值守；G118/G119 已补同句其余处） → 四处都补；`01b-startup-triggers.md:168`（档案大纲与单独粘贴大纲冲突提示确认）与 `:353`（`/模式 X` 警告后等用户回复才重写，同文件 :56 已补） → 两处都补；`01b-modes-format.md:214`（5 集以上先写第 1 集让用户确认风格）与 `06-seedance25-adapter.md:111`（原状态 A 不明确先让用户描述） → 两处都补。三条裁决全部按推荐项落地，✅ 已闭合（2026-12-20），详见文末 G121 条目。 |
| 横切 · 内容制作 SOP | `script-writing-studio/references/04-boundary-diagnostics.md` / `04-ai-video-storyboard.md` / `ops-pipeline/SKILL.md` | **G122** 三条无人值守缺口：`04-boundary-diagnostics.md:32`（12.1 输入异常表最后一行「输入是大纲不是剧本」仍写「提示用户…或选硬拍」，同表其余行 G118/G119 已补） → 补 :32；`ops-pipeline/SKILL.md:190`（阶段 2 门槛「要让用户确认后再落生效状态」无 autoRun 分支，对照阶段 3 :198 与自动档 :334） → 补 :190；`04-boundary-diagnostics.md:174` 与 `04-ai-video-storyboard.md:189`（通用后缀「询问用户/先询问一次」两处同义） → 两处都补。三条裁决全部按推荐项落地，✅ 已闭合（2026-12-20），详见文末 G122 条目。 |
| 横切 · 内容制作 SOP | `script-writing-studio/references/03-dialogue-expert.md` / `01b-workflow-output.md` / `ops-pipeline/SKILL.md` / `ops-intake/SKILL.md` | **G123** 三条无人值守缺口：`03-dialogue-expert.md` 全文件 0 处无人值守，:16 启动检查追问、:497 角色名缺失询问、:503 「继续诊断前我需要确认 3 件事」三处阻塞 → 补 :16/:497/:503；`01b-workflow-output.md` 全文件 0 处无人值守，:21 步骤 5 确认继续、:26 步骤 6 等待确认 → 补步骤 5/6；`ops-pipeline/SKILL.md:179` 阶段 1「判不出的留空并问人」与 `ops-intake/SKILL.md:102`「留空并问人」未带「只在有人在场时」限定（ops-intake:88 已有总则） → 两处都补。三条裁决全部按推荐项落地，✅ 已闭合（2026-12-20），详见文末 G123 条目。 |
| 横切 · 内容制作 SOP | `script-writing-studio/references/01-script-creation.md` / `02-startup-workflow.md` / `CLAUDE.md` | **G124** 三条无人值守缺口：`01-script-creation.md`（仅 2 处无人值守，G119 补的「重要分歧」拷贝）主流程四处硬等用户选择 :386 选方向 / :487 两版选 1 / :551 采纳建议 / :766 信息不足等待补充 → 补四处；`02-startup-workflow.md`（仅 G121 :35 一处）评委会诊三处确认 :114 反推简档给用户确认 / :179 缺档案请用户确认 / :184 等用户回复开始会诊 → 三处都补；根 `CLAUDE.md:313`「该复盘的…等用户点头再动手」与 ops-pipeline 自动档 :337 自动复盘口径冲突 → 补 :313。三条裁决全部按推荐项落地，✅ 已闭合（2026-12-20），详见文末 G124 条目。 |
| 横切 · 内容制作 SOP | `agent-templates/sino/CLAUDE.md` / `ops-benchmark-analysis/references/work-deconstruction.md` | **G125** 三条无人值守缺口：根 `CLAUDE.md` 无文件级通则且对标/形态四处（:181 读不到粉丝数问用户 / :190 source:agent 候选要用户点头 / :240 形态没定停下问、判不准照样问人）与通道三处（:253 媒体中心未连停下报人 / :257 form 与题材对不上停下报人 / :259 商业性判不出问人）均无分支；`work-deconstruction.md:149/:159`「原片下载审批由 browser download 本身弹」无人值守没人点审批 → 补跳过分支。三条裁决全部按推荐项落地，✅ 已闭合（2026-12-20），详见文末 G125 条目。 |
| 横切 · 内容制作 SOP | `script-writing-studio/references/04-core-workflow.md` / `05-handoff-output.md` / `06-diagnostics.md` / `06-core-format.md` | **G126** 三条无人值守缺口：`04-core-workflow.md` 仅 :261/:333 两处，漏 :221 风格方向询问与 :638/:641 情境 ID 询问/授权临时定义 EX01；`05-handoff-output.md:587`「必须告诉用户推荐启用哪些增强项」全文件 0 无人值守；`06-diagnostics.md:233`「必须告诉用户启用或跳过增强」与 `06-core-format.md:184`「提醒用户确认音频版权」同类。三条裁决全部按推荐项落地，✅ 已闭合（2026-12-20），详见文末 G126 条目。 |
| 横切 · 内容制作 SOP | `script-writing-studio/references/04-appendices.md` / `04-field-methods.md` / `07-post-music-sound-design.md` | **G127** 三条无人值守缺口：`04-appendices.md:191` 附录 E「询问用户授权自定义 ID」是 G126 刚补的 `04-core-workflow.md:638/:641` 的附录镜像漏补；`04-field-methods.md:724/:781` 删改告知与自检提醒全文件 0 无人值守；`07-post-music-sound-design.md` 全文件 0 无人值守但有 5 处「提醒用户」。三条裁决全部按推荐项落地，✅ 已闭合（2026-12-20），详见文末 G127 条目。 |
| 横切 · 内容制作 SOP | `script-writing-studio/references/01-script-creation.md` / `02-script-doctor.md` / `ops-produce/references/wechat-mp-article.md` | **G128** 三条无人值守缺口：`01-script-creation.md`（仅 :50/:810 两处）主流程四处硬等用户 :启动检查追问 / DNA 提取逐步审视确认 / 严禁编造规律无出路 / 提取后主动询问报告 + 跳过审稿追问 → 补六处；`02-script-doctor.md:173`「最后要告诉用户最该先做什么」全文件之后仍 0 无人值守（G121/G123 未覆盖） → 补；`ops-produce/references/wechat-mp-article.md:94`「升格为账号固定主题要用户确认」与 `wechat-style-distill.md:13` 同款 → 补。三条裁决按推荐项自定落地，✅ 已闭合（2026-12-20），详见文末 G128 条目。 |
| 横切 · 内容制作 SOP | `script-writing-studio/references/03-dialogue-expert.md` / `06-seedance25-adapter.md` / `06-seedance2-adapter.md` / `ops-produce/references/ai-flavor-gate.md` / `platform-profiles.md` / `ops-benchmark-analysis/references/wechat-style-distill.md` / `ops-publish/references/publish-douyin.md` | **G129** 三条无人值守缺口：`03-dialogue-expert.md:44`「遇到模糊立即停下追问」与 `ai-flavor-gate.md:11`「先问能给什么」缺分支；`06-seedance25-adapter.md:15/:17` 两处提醒用户 + `06-seedance2-adapter.md:94`「先修正或提示用户确认」缺分支；`wechat-style-distill.md:13` 主题升格点头（与 G128 镜像）+ `publish-douyin.md:190`「问用户要不要用作品页看完」+ `platform-profiles.md:28`「form 不在只做的 form 里就停」缺分支。三条裁决按推荐项自定落地，✅ 已闭合（2026-12-20），详见文末 G129 条目。 |
| 横切 · 内容制作 SOP | `script-writing-studio/SKILL.md` / `references/01b-script-drafting.md` / `01b-startup-triggers.md` / `02-startup-workflow.md` / `02-script-doctor.md` / `05-handoff-output.md` / `03-dialogue-expert.md` / `ops-direction/SKILL.md` / `ops-review/SKILL.md` / `ops-publish/references/publish-douyin.md` / `video-storyboard/SKILL.md` | **G130** 三条无人值守缺口：`script-writing-studio/SKILL.md` 总控 5 处（能力门报人 / 阶段告知 / 信息不足追问 / 模板告知 / 任务已确认后追问）+ `03-dialogue-expert.md:623` 速记同款；`publish-douyin.md:198`「`-1`/`Infinity` → 停，报人」+ `01b-script-drafting.md:125` 冲突追问 + `02-script-doctor.md:84` 优先级告知 + `05-handoff-output.md:560` 增强提示 + `video-storyboard/SKILL.md:18` 缺路径追问；`01b-startup-triggers.md:180/:227/:287` + `02-startup-workflow.md:100/:162` 追问/拒绝 + `ops-direction/SKILL.md:36/:63/:150` 与 `ops-review/SKILL.md:192/:762` 点头类。三条裁决按推荐项自定落地，✅ 已闭合（2026-12-20），详见文末 G130 条目。 |
| 横切 · 内容制作 SOP | `script-writing-studio/references/06-core-format.md` / `04-ai-video-storyboard.md` | **G131** 一条无人值守缺口：`06-core-format.md:274`「发现图号混用时先修正或提示用户确认」是 G129 已补的 `06-seedance2-adapter.md:94` 同句镜像漏补；`04-ai-video-storyboard.md:55`「等按能力门停下报人」与同文件 :53（G118 已补）同段漏补。✅ 已闭合（2026-12-20），详见文末 G131 条目。 |
| 横切 · 内容制作 SOP | `ops-direction/references/cover-skeleton.md` / `ops-direction/SKILL.md` / `ops-produce/SKILL.md` / `visual-director.md` / `cover-design.md` / `ops-benchmark-analysis/SKILL.md` / `ops-pipeline/SKILL.md` / `rules/05-OPS.md` / `rules/03-USER.md` / `CLAUDE.md` | **G132** 账号封面骨架：冷启动确认并存档账号级唯一视觉权威（`ops/cover-system/spec.md` + 各画幅 `skeleton-*.png` + 台账 `自有封面骨架` 指针 rule）；制作任何封面 / 首图前先检测骨架（不看 freshness），缺失走重新设计（有人确认，无人值守停 `draft`）；对标封面规范降级为参考。✅ 已闭合（2026-12-20），详见文末 G132 条目。 |
| 横切 · 内容制作 SOP | `ops-produce/references/compliance-gate.md` / `ops-topic/SKILL.md` / `ops-topic/references/candidate-batch.md` / `ops-produce/SKILL.md` / `ops-publish/references/publish-gates.md` / `ops-produce/references/platform-profiles.md` | **G133** 违规避免规范不完备：7 平台只有小红书 / 抖音两节特化，快手 / 视频号 / B站 / 知乎 / 公众号只有 `platform-profiles` 一行「禁忌」；AIGC 标识只有 `publish-gates` 一行「部分平台要求标注」；选题合规门没有同源判据；无违规后处置。✅ 已闭合（2026-12-20），详见文末 G133 条目。 |
| 横切 · 内容制作 SOP | `ops-produce/references/compliance-gate.md` / `sinoDailyReview.ts` / `sinoRuleCheckClient.ts` / `Chat.tsx` / `CLAUDE.md` | **G134** 平台规则来源表没有定期回读：平台规则是动态文档，G133 调研当天写死的版本日期会静默过期，没有人按 30 天重核。App 建常驻任务 `sino-rule-check`（每月 1 日 09:00，约 30 天，无开关），prompt 指向 `compliance-gate.md`「规则来源回读」一节（没变 / 变了 / 打不开三条分支）。✅ 已闭合（2026-12-20），详见文末 G134 条目。 |
| 横切 · 内容制作 SOP | `ops-produce/references/compliance-check.mjs` / `compliance-gate.md` / `ops-produce/SKILL.md` / `ops-publish/SKILL.md` / `publish-gates.md` | **G135** 合规关仍是 prompt 约束，没有代码强制：忘跑、跑了不通过、通过后改了文案，发布照走（唯一机器闸门 `content-guard.mjs` 只扫敏感信息）。plan.json 增加 `compliance: { plan?, publish? }`（verdict + 带时区 checkedAt + rounds?），新增 `compliance-check.mjs --stage plan\|publish` 校验「有结论且 pass、时间顺序对、publish 在 24 小时内」，退出码 7 拦住确认 / 发布。✅ 已闭合（2026-12-20），详见文末 G135 条目。 |
| 横切 · 内容制作 SOP | `src/server/browser/ops-compliance.ts` / `browser-api.ts` / `src/cli/hamuna.ts` / `ops-publish/SKILL.md` / `publish-*.md` / `05-OPS.md` | **G136** G135 的合规闸门靠 SOP 调用工作区脚本，跳过脚本直接 `browser publish` 仍不受拦。服务端 `handleBrowserPublish` 在运营工作区（有 `ops/state.json`）发布前读 `ops/assets/<assetId>.plan.json` 校验 `compliance.publish`（规则与 `compliance-check.mjs --stage publish` 一致，单测 cross-check 钉住），没带 `--asset-id` 或不过直接拒、不碰浏览器；判定以当前会话工作区为准，`--workspace` 绕不过。✅ 已闭合（2026-12-20），详见文末 G136 条目。 |
| 横切 · 内容制作 SOP | `agent-templates/sino/.claude/skills/ops-produce/references/selfcheck.mjs` / `src-tauri/src/ops_store.rs` / `src/cli/hamuna.ts` / `ops-topic/SKILL.md` / `ops-produce/SKILL.md` / `quality-gate.md` / `ai-flavor-gate.md` / `05-OPS.md` / `bundled-skills/hamuna-cli/SKILL.md` | **G137** 选题与内容制作都没有自检门：五道硬门、自我批判、同质取证、去 AI 味门（≥45/50）、综合质量闸（≥35/50）只写在 prompt 里，忘跑 / 没过 / 过了又改文案机器看不见。选题新建落盘 `ops/topics/<slug>.check.json`（`--selfcheck-file`，Rust store 对 Agent 建题强制校验）；制作结论落 plan.json `selfCheck.plan` / `selfCheck.ready`（去 AI 味 + 质量 + 平台规格二值项），Agent 首次置 `ready` 时 Rust store 校验 `compliance.plan` + `selfCheck.plan` + `selfCheck.ready` 全 pass 与时间规则；`selfcheck.mjs --stage topic\|plan\|ready` 与 Rust 两份实现共用 fixture cross-check。人 / `OpsActor::User` 豁免，存量不回溯。✅ 已闭合（2026-12-20），详见文末 G137 条目。 |
| 横切 · 内容制作 SOP | `agent-templates/sino/.claude/skills/baoyu-cover-image/` / `baoyu-xhs-images/` / `ops-produce/SKILL.md` / `ops-produce/references/{generation-channels,visual-director,xiaohongshu-viral-methodology,wechat-mp-article}.md` / `ops-direction/references/cover-skeleton.md` / `ops-benchmark-analysis/{SKILL.md,references/cover-design.md}` / `CLAUDE.md` | **G145** 图文走 `baoyu-xhs-images` skill、封面设计走 `baoyu-cover-image`；图片 backend 固定媒体中心 `hamuna vc`；raster-only + 文字由图片模型画（真值逐字取 `copy.md`）+ ⛔ No bitmap text patching；prompt 先落 `ops/assets/<assetId>/prompts/`；推翻 G132「不搬 baoyu 红线」的裁决。✅ 已闭合（2026-12-21），详见文末 G145 条目。 |
| 横切 · 交互规范 | `agent-templates/sino/CLAUDE.md` / `ops-direction/SKILL.md` / `ops-direction/references/cold-start.md` / `scripts/sino-template-references.unit.test.ts` | **G149** 向用户确认问题的形式此前只在方向 grilling / 冷启动里钉了 `AskUserQuestion` + ≤3 题，其余 ops-* 的「问人 / 让用户点头」没规定形式 → CLAUDE.md 新增全局唯一规则「要用户确认 / 选择 / 拍板必须用 `AskUserQuestion`、一次最多 3 题、无人值守写 memory」，方向 / 冷启动指向它。✅ 已闭合（2026-12-21），详见文末 G149 条目。 |
| 横切 · 冷启动 | `ops-direction/references/cold-start.md` / `CLAUDE.md` / `scripts/sino-template-references.unit.test.ts` | **G148** 冷启动后新登录平台（抖音初始化完又登录小红书）没有增量检测：已登录平台集合是动态的，每平台各缺 active 方向与 `各平台内容形式倾向` 一条 → 第 0 步重算集合，缺项只补新平台、不重问画像 / 不重做骨架。✅ 已闭合（2026-12-21），详见文末 G148 条目。 |
| 横切 · 对标发现 | `src/cli/hamuna.ts` / `ops-benchmark/SKILL.md` / `ops-benchmark/references/keyword-design.md` / `ops-direction/references/launch-standard.md` / `CLAUDE.md` / `bundled-skills/hamuna-cli/SKILL.md` / `src/server/admin-api.ts` | **G147** bench-find 从「关键词搜达人卡」改为「关键词搜爆款作品 → 按点赞筛作品去重出作者 → 开作者主页读粉丝/简介筛同量级与卖家 → 取 topN → 最近 N 条均赞」；`--min-likes` 兼作作品下限与均赞门槛，`filtered` 扩为 `{ rawWorks, belowLikes, authors, inspected, sellers, followerRange }`。✅ 已闭合（2026-12-21），详见文末 G147 条目。 |
| 横切 · 冷启动 | `ops-direction/references/cold-start.md` / `CLAUDE.md` / `ops-direction/SKILL.md` / `ops-pipeline/SKILL.md` / `.claude/rules/03-USER.md` / `src/renderer/i18n/locales/{zh-CN,en-US}/chat.json` | **G146** 冷启动询问清单与「初始化完成」判据收成唯一权威 `cold-start.md`（画像 22 必填标签 / 已登录平台 active 方向五字段 / 封面骨架三样）；每次会话开始第 0 步先查，未完成就从中断处续接 grilling、答一项写一项、磁盘为唯一进度源；关掉 App 或「以后再说」后下次仍优先续问。✅ 已闭合（2026-12-21），详见文末 G146 条目。 |
| 横切 · 内容制作 SOP | `agent-templates/sino/.claude/skills/ops-produce/references/selfcheck.mjs` / `src-tauri/src/ops_store.rs` / `ops-topic/SKILL.md` / `scripts/fixtures/sino-selfcheck/cases.json` | **G138** 同质取证只填 `queries` + `verdict` + `searchedAt`，没有任何真实结果落点 —— Agent 写个 `unique` 就能过差异化门，事后无法复查搜过什么、平台上有几条同类 | ✅ 已闭合（2026-12-21，`similarity.samples` 每个列出的平台至少一条 http(s) 结果链接，每条带对应 `title` / `copy` / `commentFeedback`；JS 脚本与 Rust store 同规则 + 8 条反例 fixture；文档同步） |
| 横切 · 复盘证据 | `ops_store.rs` / `hamuna ops` / `ops-produce` / `ops-publish` / `ops-review` | **G51** 发布前没有可对账的押注，复盘规则是看结果编的事后解释；没有防止发布后改预测的闸 | 🚧 G51（2026-12-19，store 闸门 + CLI + 三份 SOP + 契约测试已落；真发布周期未验） |
| 横切 · 对标筛选 | `ops-benchmark` / `src/cli/hamuna.ts` / `launch-standard` / `launch-stages` | **G52** 找对标没先确认自己粉丝数；`bench-find` 只有粉丝下限、按粉丝降序取 topN，大号占满候选池；没有「最近有爆款 + 起飞趋势」的筛选 | 🚧 G52（2026-12-19，`--max-followers` + 同量级区间 + 起飞趋势判据 + 文档/契约测试已落；2026-12-21 抖音/小红书真账号数据验过区间预筛与 `filtered` 输出，见 G139） |
| 横切 · 公众号编排 | `ops-produce` / `ops-publish` | **G44** 公众号缺内容规范与排版转换；草稿 / 群发 / 回读链路和「草稿已建」状态没有落点 | 🚧 G44（2026-12-18，文档 + 转换器 + 契约测试 + `in_draft_box` 状态已落；真后台未验） |
| 横切 · 公众号风格蒸馏 | `ops-benchmark-analysis` / `ops-produce` | **G45** 用户给一篇公众号链接，系统不能蒸馏它的排版与文字风格；也没有按参考链接生成版式的入口 | ✅ G45（2026-12-18，探针 + 蒸馏规范 + `--style` 已落；真实公众号链接已验证） |
| 横切 · 剧本创作工作室 | `ops-produce` / `script-writing-studio` | **G46** 短剧创作 workflow 与 script-writing-studio 全能力未进模板，`video_aigc` 没有必调的剧本 / 分镜 skill（旧 `aigc-video` / `creative-aigc` / `omniailab-ai-director` 已删） | ✅ 已闭合（2026-12-18，整包迁移 + 00 workflow + video_aigc 必调） |
| 横切 · 爆款视频分镜与模板 | `ops-benchmark-analysis` / `video-storyboard` / `ops-topic` / `ops-produce` | **G47** 对标爆款拆解靠旧 `frames.mjs`，没有 0.1s 精度分镜与可校验时间轴；拆解结论随 7 天 TTL 清掉，沉淀不成可复刻模板，下游选题/制作接不上 | ✅ 已闭合（2026-12-19，`video-storyboard` 随包移植 + `ops/templates/video/` 耐久模板 + topic/produce 消费；契约测试绿，真片未验） |
| 横切 · 爆款拆解卡片与详情 | `OpsHits` / `ops_store.rs` `OpsHit` / `ops-benchmark-analysis` / `video-storyboard` / `hamuna ops hit` | **G164** 爆款页是散文列表（无封面图、无平台筛选、无图文/视频分流拆解）；拆解结果只写在两段散文或 7 天 TTL 的 `ops/refs` 里，面板上读不到封面四块与镜头口播 | ✅ 已闭合（2026-12-24，`OpsHit` 增形态/封面/内页图/图文四块/镜头表/口播稿字段 + Rust/CLI 回写链路 + `OpsHits` 平台筛选 grid 卡片与整页详情 + 派工拆解；Rust 单测 / dom 测试 / 契约断言绿，真工作区 Agent 拆一条未跑） |
| 横切 · 物料库 ↔ 资料库 | `OpsMaterials` / `OpsWizard` / `kbClient` / `src/server/kb` | **G41** Sino 工作区共用一个同名 KB；物料上传不进资料库；无替换清理；知识库未接到 `kb` MCP 与选题 | 🚧 G41（2026-12-15，每工作区独立空 KB + 文本类物料自动入库 + sourceKey 精确替换清理；单测/集成测试绿，App 真跑未验）；✅ 2026-12-23 G159 补：`kb` preset + Sino 新建/存量自动开 + `kb_save` + `ops-topic` Top 3–6 接入 |
| 横切 · 模板升级同步 | `src-tauri/src/workspace_files/template_sync.rs` / `.claude/skills` / `CLAUDE.md` / `HEARTBEAT.md` | **G150** `user_modified` 冻结让升级到不了已被改过的 `CLAUDE.md` / `HEARTBEAT.md` / `.claude/skills/**`：工作区副本一旦被用户或工作区 Agent 编辑，后续每次升级都被跳过，新旧 SOP 永远停在旧版 | ✅ 已闭合（2026-12-21，非 `userOwned` 模板文件一律收敛 + 覆盖前按内容 hash 备份；工作区独有经验先回灌模板） |
| 横切 · 内容产出文案 | `ops-produce/references/ai-flavor-gate.md` / `selfcheck.mjs` / `src-tauri/src/ops_store.rs` / `ops-produce` `ops-topic` `ops-review` `05-OPS` `CLAUDE.md` | **G151** 用户给的「角色扮演与对话演绎」规范未落到 Sino 内容产出：活人感只有评分表一行「有体感细节 vs 机械生硬」，无判据 / 红线 / 单项门槛，写出来的标题、口播、图文仍是通用 AI 口吻<br>**G163** 调 `shuorenhua` bounded 改稿保留原段落骨架，口播 / 图文正文 / 文章机器味重 | ✅ 已闭合（2026-12-21，规范 10 节逐条改适配成 Sino 内容产出映射表 + 八条红线 + 自检六问并入去 AI 味门；`aiFlavor.scores[3]` 活人感单项 ≥8 机器门，JS/Rust 同步 + fixture）<br>✅ G163（2026-12-24，去掉 Sino 全链路 `shuorenhua` 调用；新增 `references/liveness.md` 三体裁活人感规则与正反例直接重写，五维 ≥45 / 活人感 ≥8 机器门不变；契约断言绿，真跑未验） |
| 横切 · 用户交互语气 | `bundled-prompts/global.md` / `agent-templates/{mino,sino}/.claude/rules/02-SOUL.md` / `src/shared/default-soul.md` / `bundled-agents/hamuna_helper/CLAUDE.md` / `commands.rs` | **G152** G151 只覆盖面向观众的内容产出，Agent 与用户对话（桌面聊天 / IM / 轮次汇报 / 子 Agent 汇报）仍带通用助手套话；通用规则与两个模板 SOUL、默认 SOUL、内置小助理没有交互侧活人感口径 | ✅ 已闭合（2026-12-21，十节规范适配成交互版「对话活人感」十条 + 八条红线，写入全局提示与全部模板 SOUL，helper 同步并 bump `ADMIN_AGENT_VERSION=26`；契约测试钉住） |
| 横切 · 会话开场 | `agent-templates/sino/CLAUDE.md` | **G153** 「每个会话开始」0–5 条无条件执行：一句「你好」触发 11 次 Bash、3.5 分钟、累计 66 万 input tokens；顺手直读 `ops/state.json` 违反 05-OPS | ✅ 已闭合（2026-12-21，先判要不要跑：纯寒暄直接回，不调工具；报现状合并成一次 `ops list --attention --json`） |
| 横切 · 静态提示词体积 | `src/shared/default-soul.md` / `agent-templates/{mino,sino}/.claude/rules/02-SOUL.md` / `agent-templates/sino/.claude/rules/05-OPS.md` (拆至 `.claude/ops-ledger-manual.md`) / `src/server/utils/skill-listing.ts` + `.hamuna-template.json` | **G154** 默认提示词过重：活人感在 global + 三个 SOUL 重复抄了一遍；常驻 05-OPS 36KB 里大量命令表 / 判据；工作区 50 个用户级 skill symlink 全量带 description 进系统提示 | ✅ 已闭合（2026-12-21，SOUL 只留角色化 5 行并指向全局「对话活人感」；05-OPS 压到 8.4KB 只留红线 + 索引，详细命令 / 表移入按需 `.claude/ops-ledger-manual.md`；模板声明 `essentialSkills`，SDK `skillOverrides` 把其余 skill 降 `name-only`） |
| 横切 · 静态提示词体积 | `agent-templates/sino/CLAUDE.md` (拆至 `.claude/sino-cli-reference.md`) | **G155** Sans `CLAUDE.md` 常驻仍把 CLI 速查表（11KB：ops / browser / platforms / vc 全部 flag 表）扛在每轮系统提示里 | ✅ 已闭合（2026-12-21，CLI 速查表移入按需 `.claude/sino-cli-reference.md`（11.6KB，不自动注入），CLAUDE.md 只留索引与关键红旗（80.5KB → 70.0KB）；契约测试读两份合并文本） |
| 横切 | 线索 / 对标 / 台账约束 | **G10** 线索缺「观众点题」档<br>**G11** 同一主页换个链接形态能重复添加<br>**G12** 对标获取 / 近期分析 / 冷启动分析三处口径互相矛盾<br>**G10b** 线索「值得跟进」谁说话<br>**G14** 必填与证据约束只落在一扇门<br>**G15** 「去哪找对标号」只有散文，没有可复现的执行路径<br>**G16** 一轮运营的输入 / 方案 / 走到哪没有实体承载<br>**G17** 轮次是可选字段，选题没挂上去，发布段因此空转<br>**G27** 「现在有什么卡在人那儿」散在七个字段，Agent 每轮自己筛、筛法还不一样 | ✅ 已闭合（`af27417a`）<br>✅ 已闭合（`canonical_benchmark_url`）<br>✅ 已闭合<br>✅ 已闭合（2026-12-02）<br>✅ 已闭合（2026-12-02）<br>✅ 已闭合（2026-12-02，`bench-find`）<br>✅ 已闭合（2026-12-02，`runs` 集合）<br>✅ 已闭合（2026-12-03，`--run-id` 必填 + 存在性校验）<br>🚧 G27（2026-12-06，`ops list --attention` 已落成，未在真台账验过） |

### 未闭合（下一轮从这里开始）

| # | 缺口 | 状态 | 说明 |
|---|---|---|---|
| **G13** | Global Sidecar 的 `agentDir` 随 pid 变化，采集器分到假工作区的 profile | ✅ 已闭合 | 见下方条目；两个垃圾 profile 已隔离 |
| **O1** | 整条链**从没真跑过一遍** | 🚧 进行中 | 2026-11-29 真跑通 **signal → topic 段**（热点扫 51 条 + 对标 54 条 DOM 采集 + 两支爆款视频下载拆帧 + 3 候选 → 四门 → 七维 → 自我批判 → 落库 1 条 `source=benchmark` 选题）。剩下 produce → schedule → publish → review 未跑。详见下方 O1 条目。 |
| **O2** | video-canvas 通道未端到端验证 | 🚧 进行中 | `upload → create → poll → download` **2026-12-05 已端到端跑通**（asset 1095 → task 1003 → 产物 1096，5 积分，134 秒）；顺带推翻「agnes 恒为默片」——产物带 aac 立体声。**2026-12-13 补一刀**：发现 4 个视频在平台一条记录都没有，根因是旁路脚本直连 Agnes 从没提交 —— 脚本已删，生成只走 `hamuna vc`。**剩下唯一阻塞**是人没定 `form=video_aigc`，那条正式路径未验。多镜：两模型都无 `prompt_format`，拼接已由 `hamuna media concat` 补齐。详见下方 O2 条目。 |
| **R1** | 复盘的取数路径是「读页面文字」，数字是约数；各平台端点清单没落到文档 | 🚧 进行中 | 端点路径已从参考实现抄进 `ops-review/references/platform-metrics.md`，`analyticsUrl` 已填进 5 个平台规格（抖音 / 小红书 / 快手 / 视频号 / B 站）；**本机 webview 未复测**（App 未运行）。详见下方 R1 条目。 |
| **R2** | 复盘的互动率 / 爆款组 / 提升倍数全靠 Agent 心算，结论没有分母 | 🚧 进行中 | 确定性算分层已落成 `ops-review/references/scoring.mjs`（去重 / 分组 / 爆款组 / 样本量门），方法论在 `references/scoring-and-benchmarks.md`；**未用真实复盘数据验证**，面板也没接这层指标。详见下方 R2 条目。 |
| **G20** | 采完不关浏览器：agent 侧根本没有 close 入口 | ✅ 已闭合（2026-12-05） | 三层都缺：CLI 无 `close` 动词、Sidecar 无 `close` 分支、Rust Management API 无 `/api/browser/close`。唯一的兜底是 idle reaper，而它**只收隐藏采集器**（面板永不回收、被板子接管的采集器也不回收）。详见下方 G20 条目。 |
| **G32** | 对标拆解到「能改写成一句 `--angle`」就停，没有承接进 produce；图文爆款没有下载与版式拆解流程 | 🚧 进行中（2026-12-09，图文流程与 produce 承接已落，真跑未验） | 用户 2026-12-09 提出：图文直接下载分析，视频下载逆向拆解后按账号方向改写重生成。视频侧已有（`browser download` + `frames.mjs` + `video-decomposition.md`），其方法论来源就是 **rea-video**（`JuneYaooo/rea-video`）的四步 pipeline，已内化、不额外装 skill。图文流程已补进 `work-deconstruction.md` 第七节，`ops-produce` 已承接「可借」骨架。红线：只取骨架，字节不复用。**剩下真跑验证**（需 App + 登录态）。详见下方 G32 条目。 |
| **G33** | 拆解产物没有 TTL，脚本与 AI 味规则两处断链 | 🚧 进行中（2026-12-09，文档闭合 + App 侧强制清理已落，真跑未验） | 用户 2026-12-09 提出三件事：① 拆解产物定时清 ② 生成前必须先出内容脚本 ③ 整合 shuorenhua 去 AI 味。落点：`ops-pipeline` 加 7 天 TTL 清理节 + `ops_store.rs::read_state` 顺带 `gc_benchmark_refs`（不再只靠 Agent 记得）；`ops-produce` 加「脚本定稿前不许生成」+ 无人值守自审；`ai-flavor-gate.md` 第一层真的调用 shuorenhua，`ops/assets/<id>.copy.md` 成为文案基稿，`ops-publish` 上传的标题 / 正文逐字取自它（`copy-consistency.md`）。详见下方 G33 条目。 |
| **G34** | 上一轮没收尾时，新一轮照样叠上去，两轮的「看过什么」混在一起 | ✅ 已闭合（2026-12-19，store 闸门 + 必填 goal/sampledAt） | 用户 2026-12-19：开 run 必填 goal + sampledAt、上一轮未收尾闸门落到 store、只有出选题才开 run。判据 = `conclusion` + `blockedOn` 都空；`upsert_run` 新建时校验并拒绝，报错带上一条 id；`ops-pipeline` / sino `CLAUDE.md` 同步 SOP。详见下方 G34 条目。 |
| **G35** | 对标爆款评论区的「需求」没列为选题来源；旧红线「评论唯一用途是找意向客户」散在 5 处 | 🚧 进行中（2026-12-09，文档 + 契约测试已落，真跑未验） | 用户 2026-12-09：「分析对标账号近期爆款内容下面的评论，分析评论中是否有需求，把需求也沉淀成新选题的参考项」。采集链路本已存在（`ops-review` 判 `howto` / `topic`，`ops-topic` 读线索），真缺口是旧红线会让 Agent 拒读评论判需求。落点：`ops-review`「自动抓评论」单点定义两种用法，其余文件改引用；`ops-topic` 来源 2 改为「评论区线索（需求）」；契约测试 2 条。详见下方 G35 条目。 |
| **G41** | Sino 工作区共用一个同名 KB；物料上传不进资料库；重传无精确替换 | 🚧 进行中（2026-12-15，每工作区独立空 KB + 文本类物料自动入库 + sourceKey 精确替换清理；单测/集成测试绿，App 真跑未验） | 用户 2026-12-15 三项决定：① 每个工作区独立空 KB ② 文本类物料上传自动写入 ③ 同来源重传精确清理替换（不留旧实体/关系）。落点：`src/server/kb/{kb-schema,kb-merge,kb-store,kb-service}.ts`、`src/server/kb-ingest.ts`、`src/server/kb-relations.ts`、`src/renderer/api/kbClient.ts`、`src/renderer/components/ops/materialKbSync.ts`、`OpsMaterials.tsx`、`OpsWizard.tsx`、`useAddWorkspace.ts`。详见下方 G41 条目。 |
| **G42** | 选题输入没有 SKU，角度落不到真实产品卖点 | 🚧 进行中（2026-12-16，专用 `skuId` 字段 + CLI + 面板已落；2026-12-17 真跑三方向全卡可行性门、零选题，卡 SKU texts 为空；2026-12-23 纠偏：SKU 仅宣传产品题必填，纯内容题可空） | 用户 2026-12-16 要求 Agent 在选题时读取 SKU 数据用于确定要宣传内容。落点：`src-tauri/src/ops_store.rs`（`OpsTopic.sku_id` + 存在性校验 + 删除 SKU 清引用）、`src/shared/ops.ts`、`src/cli/hamuna.ts`（`--sku-id`）、`src/shared/ops-derive.ts`（`skuName`）、`OpsForms.tsx`（SKU 下拉）、`OpsCards.tsx`（卡片显示 SKU）、`agent-templates/sino/.claude/skills/ops-topic/SKILL.md`（开工先读 `ops list sku --json`、落台账写 `--sku-id` + `--note` 写卖点、不编卖点 / 不把本地路径塞 `--ref`）、`05-OPS.md`、`bundled-skills/hamuna-cli/SKILL.md`。详见下方 G42 条目。 |
| **G159** | `kb_query` 未接入选题；候选池 5–10 条无落盘；方法证据边界模糊；评论一刀切禁进选题 | ✅ 已闭合（2026-12-23，代码 + 文档 + 契约测试已落，真跑未验） | 用户 2026-12-23：「1+2+3+4」：① kb 接入 `ops-topic` 与 Sino 自动挂载 / `kb_save` 沉淀 ② 每轮 5–10 条候选进 `memory/topic-backlog.md`（固定 9 字段），方向 ≤3、台账只落 1 ③ 五方法证据边界（collision 1 母版 + 1 细节、comment 摘录 + 意图类型、知识库 Top 3–6、一条候选一个主方法）④ 评论受控开放（公开评论可作获客线索 / 需求证据；自己作品评论仍只复盘；不做内容拆解、不进 rules）。详见下方 G159 条目。 |
| **G162** | 选题排序用综合分（0.6×热度 + 0.4×关联度）、七维只做体检不排序，口径与 Beav 7 维加权打分不一致 | ✅ 已闭合（2026-12-24，文档 + 契约断言已落，真跑未验） | 用户 2026-12-24：「迁移 Beav 的 7 维打分」→ 选「按 Beav 7 维逻辑给选题打分，排序取 Top 3，自动运营取 Top 1」+ 分数「只写进 check.json，不硬校验」。七维改 Beav 权重（2/2/2/1.5/1/1/0.5，满分 10，低于 7 分默认不进推荐），总分作排序键；综合分只留在热点简报。详见下方 G162 条目。 |
| **G163** | 内容产出调用 `shuorenhua` skill 去 AI 味，bounded 改稿保留 AI 草稿骨架，口播 / 图文正文 / 文章机器味重 | ✅ 已闭合（2026-12-24，文档 + 契约断言已落，真跑未验） | 用户 2026-12-24：「口播，图文正文，文章。去掉shuorenhua skill调用，直接采用liveness.md的活人感规则」。详见下方 G163 条目。 |
| **G165** | G163 去 AI 味只有自评分数无文本机械扫描；连载挂钩逼口播念下期预告与 liveness「说完就停」互搏；评论受控开放误伤自己作品评论区需求证据；复盘缺限流排查先归因内容 | ✅ 已闭合（2026-12-24，代码 + 文档 + 单测/契约断言已落，真跑未验） | 用户对照分析后对我提出的建议 1、2、3 回复「好」授权。详见下方 G165 条目。 |
| **G166** | 活人感 `scores[3]` ≥8 分档绑死「真踩坑 / 亲历细节」且无素材时又禁编，逼模型编生活道具过闸；G158 要求每段都有好奇/质疑/共鸣点，soft 提醒被当清零考卷 → 改完比改前更不像活人写的 | ✅ 已闭合（2026-12-24，文档判据 + soft 正则 + 单测/契约断言已落，真跑未验） | 用户看两轮试稿后说「我怎么觉得改完了之后反而不像活人写的」，并选定「改判据 + soft 免清零」。详见下方 G166 条目。 |
| **G167** | 具体文案/剧本在主上下文写，受 Claude Code preset、全局 system append 与长会话上下文污染，文风带着对话腔/AI 套话（用户 G166 改判据后仍觉不像活人写的深层来源之一） | ✅ 已闭合（2026-12-24，两个工作区专职 subagent + ops-produce/studio/CLAUDE 路由改写 + `verify-copy-sync.mjs` 与单测/契约断言已落，真跑未验） | 用户要求「所有的具体文案/剧本制作放在subagent里执行，避免主Agent上下文污染以及受claude preset影响」，AskUserQuestion 拍板「全部隔离」「工作区 `.claude/agents/*.md`」「subagent 内闭环」三项推荐项。详见下方 G167 条目。 |
| **G43** | 拆解对标账号只拆账号规律和单条封面特征，没有沉淀成可复用的账号级封面设计规范 | 🚧 进行中（2026-12-17，文档 + 契约测试已落；封面拆解真跑已验，produce 读取未验） | 用户 2026-12-17 要求「拆解对标账号时同时要拆解内容封面设计规范」。落点：新增 `ops-benchmark-analysis/references/cover-design.md`（八项维度 / 样本口径 / 落 rule 模板 / produce 读取）；`ops-benchmark-analysis/SKILL.md` 每轮同步拆并落 `对标@<账号名> 封面设计规范`；`ops-produce/SKILL.md` + `visual-director.md` 规划封面时读 fresh 规范写进 `styleRationale`；`work-deconstruction.md` / `viral-patterns.md` / `analysis-templates.md` 指同一份；契约测试登记与断言。详见下方 G43 条目。 |
| **G44** | 公众号只有零散排版规则，没有内容规范与内联样式转换；草稿 / 群发 / 回读链路靠人工，草稿状态在状态机里没有落点 | 🚧 进行中（2026-12-18，文档 + 转换器 + 契约测试 + `in_draft_box` 状态已落；真公众号后台未验） | 用户 2026-12-18 批准三项补齐：① 内容/结构规范 ② 微信内联样式 HTML 排版转换 ③ 草稿箱 / 人工群发 / 回读链路。落点：新增 `ops-produce/references/wechat-mp-article.md`（硬指标 / 8 结构 / 钩子 / 反 AI / 行内标记 / 封面）与 `wechat_html.mjs`（零依赖 Markdown → 内联样式 HTML + preview，转义与危险链接降级）；新增 `ops-publish/references/wechat-mp-publish.md`（现场找入口 / 查重 / 填草稿 / 只用 `browser publish --text "保存为草稿"` / 回读草稿箱 / 本人群发后回读置 `published`）；`ops-produce/SKILL.md`、`platform-profiles.md`、`content-formats.md`、`ops-publish/SKILL.md`、`publish-gates.md` 接入；`scripts/wechat-html.unit.test.ts` 新增，`scripts/sino-template-references.unit.test.ts` 登记两份新文档并断言公众号 token。**未验**：真公众号后台入口 / 按钮文字 / 草稿回读；**已拍板**：新增素材状态 `in_draft_box`（草稿已建，等本人群发）—— Rust `OpsAssetStatus::InDraftBox`（serde 改 `snake_case`）+ TS `OPS_ASSET_STATUSES` + 派生槽位（不算 publish / 不进制作中池 / 算本周完成）+ 待办 `assetDrafted` + 中英文标签 + 分布条颜色 + `05-OPS.md` / HEARTBEAT / ops-pipeline / ops-produce / ops-publish / `bundled-skills/hamuna-cli/SKILL.md`（`SYSTEM_SKILLS_VERSION` 131→132），公众号分支回读草稿后改写 `in_draft_box`。
| **G45** | 用户给一篇公众号链接，系统不能蒸馏它的排版与文字风格；也没有按参考链接生成版式的入口 | ✅ 已闭合（2026-12-18，真实链接「锦江发布·萌宠周末」+ 复杂排版文章已验证） | 用户 2026-12-18 要求「微信公众号排版可否加入排版风格蒸馏功能，用户提供链接，蒸馏对应链接的排版还有文字风格」。落点：新增 `ops-benchmark-analysis/references/wechat-style-distill.md`（公开页读取 / 探针 / 排版 token 档案 / 文字风格 / 先参考再升格 / 同账号 ≥3 篇才落 rule）与 `wechat_style_probe.js`（浏览器内提取正文段落、强调元素、图片、图注、边框盒子、分割线）；`wechat_html.mjs` 新增 `--style <profile.json>`（白名单 token 覆盖，颜色 / px 校验，非法退出码 2）；`ops-benchmark-analysis/SKILL.md`、`ops-produce/SKILL.md`、`wechat-mp-article.md` 接入；`scripts/wechat-html.unit.test.ts` 新增 `--style` 正反用例；`scripts/sino-template-references.unit.test.ts` 登记新 reference 与断言。 |

**O1 要在 O2 之后或同时做** —— O1 跑到 `video_canvas` 那一步就会撞上 O2。

### H7 · 关联度从硬门降为打分维度 ✅ 已闭合（2026-12-02）

**故障模式**：四道硬门的第一道是「关联度：高 / 中 过，低 / 无 毙」。这条门在打分之前就把
候选删掉了，于是「这一轮有没有值得做的题」退化成一个二值判断，而这个判断没有判据 ——
判的人只好拿「标题读起来像不像我这个赛道」去填。

**实测代价（2026-12-02 扫榜）**：六榜 249 条，「中餐申遗成功」在抖音第 36、头条第 3，
是唯一一条能出具体选题的（申遗的落点是「怎么做着吃」这门知识，正好接菌子怎么煮）。
按旧门它被标成「中餐宏观、关联度低」毙掉 —— 毙的理由和真正该问的问题无关。

**改成什么**（来源 Beav `docs/features/hotspots.md`，用户本轮的明确要求）：

- 关联度打 0–10 分，不再分四档、不再是否有否决权。
- 综合分 = `0.6 × 热度分 + 0.4 × 关联度分`。热度分：跨平台上榜 = 10；单榜 =
  `0.6 × 榜位分（10 × (1 - 榜位/榜长)） + 0.4 × 榜内量级分（10 × hot_value / 该榜最大 hot_value）`；
  无榜位（时令 / 线索 / 历史）= 5 并标「热度未测」。取数通道 `xxapi → 60s → newsnow` 降级。
- 硬门从四道降到三道：**差异化 / 可行性 / 合规**。风险表（政治 / 灾难 / 未定性）并进合规门，
  成为热点阶段唯一还带否决权的一节。
- 关联度低不是「毙」，是「排后面」。整批分都低就明说这一轮全网没有好机会，让人自己判。

**落点**：`agent-templates/sino/.claude/skills/ops-signal/references/hot-riding.md` 第三节
（判据表换成打分表 + 综合分公式 + 翻车复盘）；`ops-signal/SKILL.md`（判断四项、简报表加综合分列、
去掉「关联度为门」的话术）；`ops-topic/SKILL.md`（四道硬门 → 三道硬门，保留一段解释为什么关联度不是门）；
`ops-topic/references/candidate-batch.md` 第五、六节（排序公式 + 口径唯一来源指向 hot-riding）；
`scripts/sino-template-references.unit.test.ts` 新增断言，钉住「0.6/0.4 公式在、四档门判据表不许回来」。

**为什么不是别的改法**：(a) 保留四档门、只在门内加综合分排序 —— 低 / 无仍在打分前被扔，跨赛道
热点还是进不来，等于没改；(b) 回到 Easel 只改 sino 一处 —— 会把两份互相矛盾的关联度定义留在
仓库里，下一轮 Agent 读到哪份看运气。这次两边一起改，出处在 `hot-riding.md` 文件头的改动记录里。

**实战验证（同日，三榜 149 条实拉）**：公式给出的第一名正确（中餐申遗），但暴露出两个缺口，
当场补进 `hot-riding.md` 第三节：

- **同事件多条没合并规则**。抖音 #5「让世界见识到中餐的厉害」和 #37「祝贺中餐申遗成功」是同一件事，
  公式把它们当两条独立候选，结果这个事件占了两个名额，其中一条掉到第 5（综合分 4.67）。
  补：**先并成一条、取它出现的最佳榜位，再算分**。
- **榜位比例抹掉绝对量级**。头条 #3 的 `hot_value` 4352 万、抖音 #5 只有 920 万，差 4.7 倍；
  归一到 0–10 后两者只差 0.4 分。补一句边界：**榜位分只用于排序，不能用来断言「谁更热」** ——
  两张榜量纲不同，归一只保证「同榜内前后可比」。

落点加了 `hot-riding.md` 两句 + `scripts/sino-template-references.unit.test.ts` 一条断言
（钉住「先合并再算分」「榜位不跨榜断言量级」），测试 31/31。

**全量喂给模型（同日，最终形态）**：方向上试过两版，第二版推翻了第一版。

- 第一版：从 `direction` 派生 6–10 个方向词，先按关键词挑出「看着沾边」的几条再读。
  当场被否 —— **关键词预筛就是那道刚拆掉的门的另一种形态**。2026-12-02 翻车正是这么翻的：
  「中餐申遗成功」（抖音 #36）标题读起来像宏观新闻，被筛掉，而它是那一轮唯一能出具体选题的。
- 第二版（采纳）：**一百多条全量喂给模型，一次出 JSON**。三榜 149 条连链接不到 30KB，
  没有压体积的必要；先筛一遍就丢一遍信息，而漏掉的那条往往才是唯一的机会。

分工是这一版的要点：

- **算分归代码，判断归模型。** 热度分按合并后的最佳榜位由代码算；模型只给 `relevanceScore`
  和 `relevanceWhy`。让模型自己算热度分，它会把中游位次说成 S 级。
- **算一遍综合分和它对一遍**，差 0.1 以上说明模型在编分，以代码为准。
- **`relevanceWhy` 写不出具体内容的一律退回** —— 写「比较相关」等于没打分。
- **兜底仍在**：跨平台同时上榜的、任一榜前 10 的，必须在输出里出现，没出现就重问一次。

落点：`hotlist-sources.md`「全量喂给模型，一次出 JSON」一节（输入 schema / 输出 schema /
四条校验 / 兜底两类）；`ops-signal/SKILL.md`「一次扫多少」改成同一条（只写在 references 里
扫榜时可能根本没翻到）；`scripts/sino-template-references.unit.test.ts` 钉住
「全量喂、不许预筛、热度分归代码、合并要有 mergedFrom」。测试 32/32。

**实跑校验（同日，149 条真数据）**：把三榜全量喂进去，按 schema 出 JSON，再用代码复核。
第一次输出就暴露了设计缺陷 —— **单层 `candidates` 分不开「看见」和「要做」**：

- 模型把体育 / 娱乐类零关联题直接不输出，30 条前 10 只覆盖 24 条 —— 它自己变成了筛子，
  重演了同一个错。
- 同时它给每一条都编了 `angle`，包括关联度 1 分的体育新闻 —— 那是凑数，会占掉「一次最多 3 条」
  的名额，把真正好的挤掉。

改成两层后校验 0 error：

```json
{ "seen":       [ { "ref": "douyin#1", "relevanceScore": 1, "relevanceWhy": "体育，无关" } ],
  "candidates": [ { "ref": "douyin#5", "mergedFrom": [...], "angle": "…", "stage": "…" } ] }
```

`seen` 覆盖全部 149 条（校验器查 100%），`candidates` 只能从 `seen` 里挑 `relevanceScore ≥ 4`
且有真角度的（校验器查不许有 ≤3 的）。**零关联的短理由（「体育，无关」）是合格输出** ——
逼它给无关条目凑字数，只会凑出编造的理由。

实跑结果：149 条 → 26 条候选 → 11 条 ≥4 分。第一名「中餐申遗成功」综合分 9.2（跨三榜合并
抖音 #5 / #37 与头条 #3），第二名 7.42 —— 差距明显，排序站得住。

落点补：`hotlist-sources.md` 输出 schema 改两层 + 校验四条重写；`scripts/sino-template-references.unit.test.ts`
加断言钉住「seen / candidates 两层、零关联短理由合格」。测试 33/33。

---

### O1 · 整条链真跑一遍 🚧

**2026-11-29 跑通了 signal → topic 这一段。** 这是第一次用真数据、真台账走完，不是文档对齐。

**生成的产物（全部落地，可复核）：**

| 段 | 产物 | 落点 |
|---|---|---|
| signal | 抖音热榜 51 条；判定**零条与食材/饮食相关** → 关联度「无」，本轮无热点可借 | 本轮会话（H5：简报不落盘） |
| benchmark | @菌彩 主页 54 条作品卡片（`open` + `scroll --down 10`×5 + `read`，Beav 同款 DOM 法）；中位 67.5，3 倍阈 202 | `rule-c986c6f9` 的 `evidence` |
| benchmark 视频 | 两支爆款下载 + 逐帧分析：boom1（5633 赞，反常识辩论结构）/ boom2（4681 赞，工序纪录片+专利背书结构） | `/tmp/benchv/`（临时，非台账） |
| topic | 3 候选 → 四门 → 七维 → 自我批判 → **1 条落库** | `topic-03a0dd43`（`source=benchmark`，另两条 `dropped`：`topic-1fea4ff5` / `topic-11ba12dd`） |
| rule | 爆款共性公式（反常识/数字钩子 + 可验证的物/技法 + 落到具体卖点） | `rule-c986c6f9`（conf 0.6，n=73，fresh） |

**本轮暴露的真缺口（都已当轮处理或记进 `gap`）：**

1. **`browser net --match aweme/post` 是死路径**（`data-collection.md` 旧版教的就是它）。
   抖音主页是服务端渲染 + DOM 懒加载，页面**从不**自己请求 `/aweme/post/` JSON，`--match` 永远零命中。
   已改写 `data-collection.md`：主页走 DOM 读；精确统计进单条作品页读 `aweme/detail` 的 `statistics`。
2. **主页卡片数字是点赞约数，不是播放量。** 判爆款倍数用它做相对比较有效（同页口径一致），
   但不能当 `--hotness`（口径是播放量）。`topic-03a0dd43` 的 `hotness=5632` 是点赞数，
   因 CLI `--hotness` 无清空入口、删重建代价更大（要 bump 版本 + 重装 bin），
   故保留并在 `note` 里写明口径，爆款判定改用相对倍数（5632/67.5≈83x）不依赖该字段。
3. **采集器依赖 App 运行。** 17:30 用户手动退 App（`Tray Exit menu clicked`）后
   `hamuna browser` 全断 —— 这不是 bug，是 `browser` 命令的固有前提。O1 后续段（produce/publish）
   必须在 App 开着时跑，否则第一步就撞墙。

**2026-12-02 第二次跑，signal → topic 走通；benchmark 撞登录态整段停。**

| 段 | 结果 | 落点 |
|---|---|---|
| signal | newsnow 抖音 30 + 微博 30（13:03 / 12:59）；**零条**与云南 / 菌子 / 火锅 / 食材相关 | 会话内（简报不落盘，H5） |
| benchmark | **跑不动**：抖音登录态失效。菌彩主页 1058 作品，作品网格返回「服务异常，重新刷新拉取数据」，页头「未登录」 | 无产物 |
| topic | 走「对标规律 + 12 月时令」，避开已有 7 条 idea 题材；1 条落库 | `topic-fbe161f4`（source=manual） |
| 选题方案 | 标题 / 封面大字 / 8 镜分镜 / 合规结论 / 3 条待核实 | `memory/topics/dry-mushroom.md`（草稿，非 plan.json） |

**这一轮暴露的两个新 gap：**

1. **对标段唯一硬依赖是抖音登录态，而它失效时没有任何降级路径。** 主页公开可看，但作品网格
   是两个互相独立的失败面：未登录时页头显示「未登录」、网格显示「服务异常」。`data-collection.md`
   只写了「不要记 0 条作品」，没写「失效时这一轮该给用户什么」。实际结果是对标段整段空转，
   选题只能退回用 3 条 active 规则（sampledAt 11-23 / 11-29，仍在 30 天有效期内）——
   **这不是按设计走，是碰巧规则还没过期**。规则一旦 stale，对标失效就会让选题既无新数据也无旧规律。
   落点：`memory/2026-12-02.md`；规则本身的降级策略待定（见下方「未闭合」）。
2. **「选题方案」在 produce 门禁之前没有落盘位置。** `ops-produce` 规定 plan 写
   `ops/assets/<assetId>.plan.json`，而 assetId 只能从面板「开工」拿；`form` / `formAspect` 又只能人写。
   所以人没点「开工」时，方案只能以文字草稿存在记忆里（本轮 `memory/topics/dry-mushroom.md`），
   台账上不留痕。这是当前设计的有意选择（形态=授权凭据，不能由 Agent 开后门），但代价是
   「人定形态之前的工作」不可检索、不可复核。是否要一个 `ops/proposals/` 之类的草稿区，留待决定。

**还没跑的段**：produce（AIGC 生成 → 撞 O2）、schedule、publish、review。
这一段跑通只能证明「选题能从真数据里长出来」，证明不了「能出片」。

**残留**：两支爆款视频在 `/tmp/benchv/`，重启即失。视频的**叙事结构结论**已进 `rule-c986c6f9`，
但逐帧截图本身没有归进工作区 —— 以后要复用这些画面参考，得重新下。要不要把关键帧
存进 `ops/materials/` 是下一轮的决定。

---

### O2 · video-canvas 通道真跑一次 🚧

**2026-11-29 接通了 OAuth 连接，但还没生成过一个视频。**

**已实测通过的（全部是真实请求，不是文档对齐）：**

| 步骤 | 结果 |
|---|---|
| `.well-known/oauth-authorization-server` | 200，拿到 authorize / token / register 端点 |
| `POST /api/v1/oauth/register`（RFC 7591） | 201，`client_id` 拿到，`token_endpoint_auth_method: none` |
| PKCE S256 | verifier 86 / challenge 43，平台强制 S256 不收 plain |
| `GET /api/v1/oauth/authorize` | 302 → 前端 SPA `localhost:5173/oauth/authorize`（**8080 直接访问是 404 `资源不存在`**） |
| 用户同意 → `POST /api/v1/oauth/token` | 200，Bearer + `expires_in 3600` + `refresh_token` |
| `GET /api/v1/models?kind=video` | 200，1 个模型 |
| `GET /api/v1/credits` | 200，available 995328 |
| **refresh 自愈** | 把 `token` 置坏 + `expireAt=1` → 脚本自动 refresh → cache 落盘、指纹变化（轮换生效）、复跑 exit 0 |

**这轮踩到的坑（都已写进 `generation-channels.md` §3.1 并由测试钉住）：**

1. **令牌端点返回扁平 JSON**，不是本站业务接口的 `{code,msg,data}` 包裹。按后者解析
   得到 `access_token=undefined`，脚本报 `code=undefined (HTTP 200)`。
2. **refresh token 轮换** —— 平台每次 refresh 撤销旧的、新的只在那份响应里。我第一版
   脚本「先解析、后落盘」，解析一失败就永久烧掉一把 refresh，OAuth 连接当场失效，
   只能让用户重新授权一次。现在脚本改成「响应一到先解析并写回，解析失败带原始 body 报人」，
   并把「不许打印 token 片段」写进文档（只输出布尔和剩余秒数）。
3. **同意页在另一个端口**：`GET /api/v1/oauth/authorize` 302 到 vite dev 的 5173，
   后端 8080 直接访问返回 `{"code":10002,"msg":"资源不存在"}`。看到 404 先看 `Location`。
4. **`redirect_uris` 完全相等匹配**（OAuth 2.1），回调必须是 `http://127.0.0.1:<port>` 或 https，
   差一个尾斜杠都不行。

**凭据落点**：`~/.hamuna/projects/sino/.config/video-canvas.json`（mode 600，
OAuth 四件套 `token`/`expireAt`/`refreshToken`/`clientId` + `tokenEndpoint`）。
**凭据区，绝不提交。**

**2026-12-03 · 通道从「二选一」收敛为「媒体中心默认」**（只改文档，未跑真实生成）：

- 生图原来没有明确的通道归属：`generation-channels.md` 把 MCP 工具和 video-canvas 并列，
  谁开着让用户挑，而出图那一档的示例全是 MCP 工具 —— 结果图文素材的封面 / 配图默认走
  MCP，同一批内容一半积分在媒体中心、一半在别处，面板上只看得见前一半。
- 现在**图片和视频都默认走媒体中心**（设置 → 生成通道 连着就走），MCP 工具降为兜底，
  且换道必须汇报原因。文档落点：`generation-channels.md` §一 / §二 / §3.4 / §3.5、
  `ops-produce/SKILL.md` 第 2 步与 `video_aigc` 第 4 步、sino `CLAUDE.md`。
- **`05-OPS.md` 的「`image_text` / `text_only` 一分钱不花在生成上」是错的，已改。**
  生图同样扣积分，那句话会让 Agent 觉得图文不用看余额。现在口径是「形态是发布形状的
  授权，不是花不花钱的开关」，plan 确认前先 `hamuna vc credits`。
- `video-canvas.mjs` 本来就支持 `--kind image`（`create` / `models`），缺的是文档没说
  （该脚本已于 2026-12-13 退役，这段只留作当时的判断记录）。
  现在 §3.4 明确「图片和视频各看各的模型列表」，§3.5 给出 `--kind image` 的调用形状。
- **已被 G5d（2026-12-04）取代**：MCP 兜底整条删掉了，不再有「降为兜底 / 换道要汇报」
  这回事。这一条只留作当时的判断记录。

**还没跑的**：`upload → create → poll → download`。挡在三处，都不在我这边：

1. `form` 是空的 —— 只有人能写（`05-OPS.md`），`video_aigc` 是对外形状的授权。
2. ~~`ops/materials/` 不存在~~ —— **已不成立**，现有 49 条真实门店 / 产品物料。
3. ~~模型 `agnes-video-2.5-flash` **没有 `prompt_format`**，不能在一个 prompt 里写完整分镜序列：
   一次生成 = 一个文件，且平台不对外给拼接、用户机器上没 ffmpeg → 多个镜头接不起来。~~
   **2026-12-04 已解决**：平台仍不给拼接，但 App 现在随包带 ffmpeg / ffprobe
   （Tauri `externalBin`），`hamuna media concat` 在本机把 N 个分镜接成成片，零积分。
   见下方「2026-12-04 · 拼接通道补齐」。

**2026-12-04 实测追加（只走了不花钱的部分，仍停在 `form` 门）：**

| 项 | 实测结果 |
|---|---|
| `vc status` / `credits` | connected，`https://drama.ai.hamuna.club`，9,998,581 积分 |
| `$VC upload` | **通了**，真实物料上传拿到数字 id `1039`（`upload` 这一步从此不再是未知） |
| 视频模型 | 2 个：`agnes-video-2.5-flash`（t2v/omni，5–12s，720P，`generate_audio` 不可开）、`doubao-seedance-2-5-260628`（t2v/i2v/omni，5–10s，720P/1080P/4K，音频可开） |
| `prompt_format` | **两个模型都没有这个字段** —— 多镜一次成片在当前通道上不存在，不是换模型就有 |
| 图片模型 | `agnes-image-2.5-flash`，ops=`t2i/i2i`，`refs.image: on max 4`，**能收参考图**（O2 之前标「未核实」的这一项已核实） |
| 计费 | `per_second`。agnes 1 积分/秒；seedance 2 起，开音频 3、1080P 4、音频+1080P 5、4K 8 |
| 素材覆盖拼图 | 用 App 内置 sharp 本地拼成四格联系表，**零积分**（`/tmp/video-preview/contact-sheet.png`） |

**因此改了四处文档**（都是「照着写会撞墙」的矛盾）：

1. `generation-channels.md` §3.6 补「两个模型都没有 `prompt_format`」与单镜时长实值；
   原文档暗示「换成 seedance / h3 写法」就有多镜 —— 本平台**没有** h3，seedance 也没有该字段。
2. `generation-channels.md` 新增 §3.6b 计费档位，并点明默认模型恒为默片。
3. `visual-director.md` §六 区分「素材覆盖拼图（本地零成本）」与「生成构图拼图」，
   前者优先；字段名从 `shots` 改正为 plan schema 里的 `scenes`。
4. `SKILL.md` 的 `video_aigc` 第 3/4/6 步同步，并明确 `bgmMood` 不是生成参数。

**仍未闭合的**：只剩 `create → poll → download`，等人在面板设 `form=video_aigc`。
多镜不再是缺口 —— 见下一节。

**2026-12-04 补充：`create → poll → download` 已端到端实测通过**（绕开 `form` 门，直接用
sidecar 的 `POST /api/admin/video-canvas/token` 取 Bearer，按当时脚本的请求形状打平台）：

| 能力 | 模型 | 结果 | 产物 | 耗时 |
|---|---|---|---|---|
| 生图 | `agnes-image-2.5-flash` | succeeded，8 积分 | `asset_id 1077`，PNG 1472×2624 | ~12s |
| 生视频 | `agnes-video-2.5-flash` | succeeded，5s 时长 | `asset_id 1078`，MP4 720×1280 / 5184ms | 150s |

这证明通道本身是通的，`form` 门是**唯一**剩下的阻塞点（它是授权凭据，只能人写）。
实测里踩到两处形状坑，当时的直连脚本已经是对的，文档照它写就不会错
（脚本已于 2026-12-13 退役，现在这两条形状由 `hamuna vc` + sidecar 保证）：

- 创建任务的字段是 **`model_id`**，不是 `model`；传 `model` 返回 `code=10001 模型为必填字段`，
  看着像「模型不存在」。
- 响应是 `data.items[]`（每项 `{node_id, task, error}`），不是裸 task；**每个节点单独判**，
  失败藏在 item 的 `error` 里，HTTP 状态码仍是 200/202。

### 2026-12-05 · O2 收尾实测：`upload → create → poll → download` 全链路真跑

上一节证明的是「用 sidecar 取 token、按脚本形状手打平台」。这一节是**走 `video-canvas.mjs`
本体**跑一遍完整流程，用来验证脚本而不是验证平台（脚本已于 2026-12-13 退役，这一节只留作
当时的实测记录）。真实物料、真实积分（5 点）。

| 步骤 | 结果 |
|---|---|
| `upload` 真实门店外景图 | asset id `1095` |
| `create` agnes + `--image 1095` + 9:16 + 5s + 720P | task `1003`，credits 5，pending |
| `poll 1003 --wait` | succeeded，100%，output `asset_id 1096`，5184ms，720×1280，约 134 秒 |
| `download` | `/tmp/vc-e2e/shot-01.mp4`，1,375,696 字节 |

**这轮推翻了文档里的一条错误结论：`agnes-video-2.5-flash` 不是默片。**

`generation-channels.md` §3.6b / §3.7 原来写着「`generate_audio` 是 `open: false` →
这个模型根本没有音轨这一档 → 永远出默片」。实测产物是 h264 + **aac 32kHz 立体声 127kb/s**，
`volumedetect` RMS -15.2 dB / peak -1.9 dB，`astats` 的 Flat factor 是 0（数字静音会顶满），
Zero crossings 0.021 —— 是真实音频内容，不是静音占位。

错在把「开关不可控」读成了「没有这一档」。`open: false` 在 `params` 里的含义是**这个参数
传了会被静默丢弃**（§3.5），不是产物没有该属性。agnes 的音轨随画面一起生成，没有单独计费档。
要**决定**声音有无、或要 1080P / 4K，才需要换 seedance。

**落点**：`generation-channels.md` §3.6b 计费表 + §3.7 音轨节、`ops-produce/SKILL.md`
`video_aigc` 第 6 步、以及 §3.6 拼接节里「默片统一走 agnes」那句（agnes 自带音轨，
「都走 agnes」天然满足「音轨全有」）。

**模型能力刷新**：agnes `refs.image` 实际是 **max 5**（上一节记的是 4，已过期）；
`generate_audio` 仍 `open:false`，`count` 仍 `open:false` options [1]；无 `prompt_format` 的结论不变。

**仍未闭合**：`form` 门（`config.ops` 是 `null`）。这轮是绕开面板直接打通道，不是走
`ops-produce` 的正式路径；等人在面板上设 `form=video_aigc` 才算那条路验过。

### 2026-12-04 · 拼接通道补齐（`hamuna media concat`）

**当时的断点**：两个视频模型都没有 `prompt_format`，一个 prompt 只能出一个镜头。
平台不对外提供拼接，而项目红线禁止依赖用户系统装的运行时（「用户没装 → 功能不可用」），
于是分镜永远是 N 个独立文件，流水线在「出成片」前一步断掉，而 Agent 会把那批文件
当成交付物报上去 —— 台账看起来走完了，用户拿到的是碎片。

**决定**：照 Beav 的做法，把 ffmpeg / ffprobe 作为 Tauri `externalBin` 随包分发，
拼接在本机做。Easel 的方案被否：它 `shutil.which("ffmpeg")` 拿不到就 exit 3，
还要 Remotion + Chrome Headless + Python 3.11 + Whisper large-v3（3.09GB）+ CUDA。

**为什么不是纯 JS**：2026-12-04 实测，mediabunny 只能做 `-c copy` 等价物，
把 1080x1920 的段塞进 720x1280 容器**不报错**，播放时画面错乱。而 agnes 只出 720P、
seedance 出 720P/1080P/4K，混分辨率是常态，必须重编码统一。

**落点**：

| 文件 | 改了什么 |
|---|---|
| `scripts/download_ffmpeg.{sh,ps1}` | 新增。两来源（macOS: martin-riedl；Windows 双架构 + Linux: BtbN），每个都校验 SHA-256。gyan.dev 试过又否掉 —— 单连接 11KB/s，119MB 要三小时 |
| `scripts/ensure_ffmpeg.mjs` | 新增。读 `TAURI_ENV_TARGET_TRIPLE`，串进 `beforeDevCommand` / `beforeBuildCommand`，下完再验一次（`HAMUNA_SKIP_FFMPEG_DOWNLOAD` 会让下载脚本空转 exit 0） |
| `src-tauri/tauri.conf.json` | `externalBin` 加 `binaries/ffmpeg` / `binaries/ffprobe` |
| `build_{macos,windows,linux}.sh` | 三个构建入口都在 tauri build 前调下载脚本（macOS 那处必须在 `[6/7]` 重签之前） |
| `src/server/utils/videoConcat.ts` + `admin-api.ts` `media/concat` 路由 | 拼接实现：每段 `scale/pad/setsar/fps` 归一 + `aresample=async=1:first_pts=0` 对齐 AAC 预延迟，再 `concat=n=N:v=1:a=1` 全量重编码 |
| `src/cli/hamuna.ts` | 新增 `media concat --segment … --out …`，`CLI_VERSION` 78 → 79 |
| `bundled-skills/hamuna-cli/SKILL.md` | 新增拼接一节，`SYSTEM_SKILLS_VERSION` 104 → 105 |
| `generation-channels.md` §3.6 / §3.7、`ops-produce/SKILL.md` | 删掉「没有拼接能力 / 没有通道能把它们接起来」，改成给出命令 + 两条会拒的约束 |
| `scripts/sino-template-references.unit.test.ts` | 断言从「必须说没有拼接能力」翻转为「必须点名 `hamuna media concat` + 宽高比 / 音轨两条约束」 |

**两条会拒的约束**（写进文档，也钉进了 `videoConcat.unit.test.ts` 的 8 条测试）：
宽高比必须一致（混拼等于裁掉画面内容）；音轨必须全有或全无（混拼会让音画在无声段错位）。

**仍然没有的**：把**外部**音轨（TTS 口播 / BGM 文件）混进 mp4 的动词。`media concat`
只让每段自带的音轨跟着拼。文档已改成「没有混音通道」，不再说「没有拼接通道」。

**验证**：Linux x64 真实下载 + 真实拼接通过 —— 720x1280/2s 与 1080x1920/3s 两段
接成 5s / 720x1280 / h264 / 带音轨，分辨率被归一化到第一段。

**残留**：Windows / macOS 分支只验到「下载脚本逻辑正确」+ 真实 HTTP 探测
（2026-12-04：BtbN 归档可达、`checksums.sha256` 里能找到对应哈希；macOS 的
martin-riedl `redirect/latest` 能解析到版本化 URL，`.sha256` 旁挂），没有在真机上
跑过 `tauri build`。Windows 那次真实下载因网络降到 ~170KB/s、跑到 30MB 时中断，
未拿到完整归档 —— 断的是网络，不是脚本逻辑。

**许可证已落定**：`src-tauri/resources/FFMPEG-LICENSE.txt`（GPLv3 全文，已提交），
在 `tauri.conf.json::bundle.resources` 声明。之前担心的「macOS 的 martin-riedl 包内
没有 LICENSE」不再需要发行前手工补 —— 许可文件与二进制解耦，三个平台共用同一份。

**残留**（2026-12-13 更新）：`video-canvas.mjs` 已退役（见下节），它的 refresh 分支随之消失，
跨机器 / 平台换 OAuth 服务器（不同 TTL、不同轮换策略）时仍需现场核一次 `.well-known` ——
但那是 App 侧 OAuth store 的事（`mcp_oauth_state.json`），不再由 Agent 这边兜。
文档里硬编码的默认 TTL（3600 / 30 天）来自 video-canvas 的 `config.WithDefaults`，别当成 OAuth 规范。

### 2026-12-13 · O2 补一刀：旁路脚本退役，生成只走 `hamuna vc`

**这轮查出来的事**：2026-12-13 那条流水线产出的 4 个视频，在 video-canvas 平台上**一条记录都没有**
—— 没有历史、没有扣费凭证、产物也不在媒体中心。根因不是漏记，是**根本没提交**：那条会话
直连 `https://api.agnes-ai.cn/v1` 自己出了片，从没走过 `generation-tasks`，成片是本机 ffmpeg
拼的（`encoder=Lavf60.16.100`）。

**修法**：删掉 `ops-produce/references/video-canvas.mjs`，让生成通道只剩一个 chokepoint。

**落点**：

- 删除 `agent-templates/sino/.claude/skills/ops-produce/references/video-canvas.mjs`
  （模板同步按 hash 三方判定，会回收工作区里的副本）。
- `generation-channels.md` §二 / §3.1–§3.6 全部改用 `hamuna vc` 的子命令
  （`upload` / `models` / `t2i` / `i2i` / `t2v` / `omni` / `poll` / `download`），
  删掉 `--kind` / `--op` / `--node-id` 这些手写请求字段。
- CLI 补两处静默失败点：`buildRoute` 遇到未知 vc 子命令**报错退出 2**（旧版兜底退回 `status`
  并 exit 0，`vc t2i` 打错字时看起来像提交成功）；`vc upload` 的相对路径转绝对（读文件的是
  Sidecar，CLI 的 cwd 不是 App 的 cwd，相对路径会报成「文件不存在」）。
- 契约测试：`scripts/sino-template-references.unit.test.ts` 钉「脚本不许回来」
  （`existsSync === false`）+ 文档不再出现 `video-canvas.mjs`；数字参数转换 / `--image` 可重复 /
  幂等键截断改由 `src/cli/hamuna.unit.test.ts` 与 sidecar 承担。

**为什么删而不是包一层薄壳**：CLI 的子命令已经覆盖脚本的全部能力，还多一道参考图编号硬闸
（路径当 id 传 → 后端拒 → 报错长得像「模型不支持参考图」→ Agent 降级成文生视频 → 产品画歪）。
薄壳会把 flag 语义抄第二遍，抄漏一处就是一处新的静默失败。

**顺带记下的探测坑**：curl 打 `drama.ai.hamuna.club` 会被 TLS reset（exit 35），Node / CLI 链路
却是通的 —— 「平台连不上」常常只是探测方式不对，**不允许因此换个地址自己发**。

**仍未闭合**：`form=video_aigc` 那条正式路径仍未验（那栏只有人能写）。

---

### R1 · 复盘取数：从「读页面文字」换成「读页面自己取回的 JSON」 🚧

**当时的断点**：`ops-review/SKILL.md`「数据从哪来」只写「进数据页 → `browser read` 取数字」。
两个硬问题：① 页面上的数字是**约数**（`1.2w`、`10万+`），抖音看板干脆不给收藏数；
② `browser read` 是整页 HTML → markdown，没有按 selector 取结构化字段的能力，
平台一改版就得重新认版式。`socialPlatforms.ts` 的 `analyticsUrl` 有类型声明、**没有任何平台填过**，
所以 skill 只能写「这个字段没核实过，现场找入口」，最后落到「读不到就问用户要」。

**决定**：取数走 `browser net` —— 页面自己会请求数据接口，`net` 读页面已取回的响应。
不是「替页面再请求一次」（端点带签名，第二遍必然失败）。

**落点**：

- 新增 `ops-review/references/platform-metrics.md` —— 7 个平台的端点 + 字段映射 +
  已知限制 + 「读之前必须确认的三件事」+「核实一次」的流程。
  出处标 MatrixMedia（本地参考仓库 `~/Projects/referer/MatrixMedia` 的
  `dataStats/adapters.js` + `docs/data-stats-design.md` §11，那边在 Chromium 里实测过）。
- `src/shared/socialPlatforms.ts`：抖音 / 小红书 / 快手 / 视频号 / B 站填了 `analyticsUrl`
  （知乎 / 公众号没有可读的作品级数据页，`platform-metrics.md` 里也没有它们；
  头条 / 百家号端点只写在那份 reference 里 —— 注册表没有这两个平台 id）；
  `analyticsUrl` 的注释改成「入口，不是取数方式」。
- `ops-review/SKILL.md` 数据来源一节改成 `open` + `net`，指向新 reference。
- `scripts/sino-template-references.unit.test.ts`：上游清单登记 MatrixMedia，新 reference 进网。

**顺带修的一个真 bug**：`src-tauri/src/browser.rs` 的 XHR 记录器只读
`responseType === ''|'text'` 的 `responseText`。创作者后台普遍用 `responseType='json'`，
那里读 `responseText` 会抛 `InvalidStateError` 被 catch 吞掉 → 记录变成 0 字节 →
CLI 报「200 with 0 bytes = 请求被拒」，**把一个成功的请求说成登录/风控失败**。
这正是 `data-collection.md` 教 agent「不许记 0」的那个症状，但根因在这里。
已补 `json` 分支（`JSON.stringify(xhr.response)`）。

**未完成的（这就是它还 🚧 的原因）**：

1. **端点一条都没在本机 webview 复测过。** App 没在运行，`hamuna` 报
   `Cannot find bundled Node.js runtime`，实测做不了。文档里每条都标了「未实测（2026-12-01）」，
   用之前必须按「核实一次」跑一遍，通过后改成「实测 <日期>」。
2. **分页只有「点下一页」这一种驱动方式。** 抖音 / 快手的游标分页要靠页面自己发请求，
   我们没法在页面里发 fetch —— 拉全量作品列表要滚动/翻页并逐页 `net --index`，
   N 页 = N 次读。是否值得，等实测出一次真实耗时再定。
3. **`responseType='blob'` / service worker 发出的请求仍然抓不到正文。**
   若某平台正文一直 `bodyBytes=0` 而页面数字正常，先怀疑这两条。

**为什么没有走「加 `browser eval` 动词」这条路**：那能一次性解决页面内 fetch / 读 cookie /
复用页面签名函数，但同时开了一个「页面里跑任意 JS」的新权限面，需要和 `submit` / `publish`
同级的审批设计。复盘的取数需求用 `net` 已经能满足 —— 先不在不知道卡在哪的时候扩权限面。
真正的判断依据来自第 1 条实测。

---

### R2 · 复盘加确定性算分层 🚧

**当时的断点**：`ops-review` 只有「录数据 + 提炼规律」两步，中间没有算分。
「互动率」「爆款组」「提升倍数」这类数全靠 Agent 心算，而 `--sampledCount` / `--confidence`
要求结论带分母 —— 分母现在只能靠嘴说。同一个台账、同一批数据，两次复盘能得出两个百分比，
而且都不报错。

**决定**：算分落成脚本（`references/scoring.mjs`），不落成 CLI 动词。
CLI 动词要付 `CLI_VERSION` / `SYSTEM_SKILLS_VERSION` / `bundled-skills/hamuna-cli/SKILL.md`
一圈版本仪式，而算分只读不写台账 —— 它要的是「同一份台账永远给出同一个答案」，
这件事脚本自己就做到了。纯文档更不行：文档里的公式 Agent 会自己算，算一次一个样。

**落点**：

- 新增 `ops-review/references/scoring.mjs` —— 按 `assetId` 去重 → 取最近三个发过东西的 run
  → 按平台分组 → 算互动分 / 两个互动率口径 → 圈组内前 20% 爆款组 → 形态 / 发布时段 / 轮次
  三维分组对比（`liftVsGlobal`）→ 样本量门 → 采样档位混用告警。stdin 收台账，stdout 出 JSON。
- 新增 `ops-review/references/scoring-and-benchmarks.md` —— 算分公式、去重铁律、样本量门、
  跨平台不可比、国内平台基准、Easel 六维内容标尺、Beav 四段式复盘结构。
  出处标 Easel（`social_stats.py` / `aggregate.py` / `benchmarks.md` / `postmortem-dimensions.md`）
  ＋ Beav（`quality.rs` / `weekly-retro`）。
- `ops-review/SKILL.md`：「每天做什么」三步 → 四步（插入算分）；新增「打分与分组对比」
  （数字从脚本来，不许心算）与「六维归因」；「提炼规律」改成 Beav 四段式；
  `--confidence` 上限表按样本量给；「不要做」加「不心算」。
- `scripts/sino-review-scoring.unit.test.ts`（新）—— spawn 真脚本跑夹具，钉住去重、
  爆款组、`liftVsGlobal`、分母为 0 给 `null`、样本量门、档位告警。
- `scripts/sino-template-references.unit.test.ts` —— 新 reference 进网；
  新断言「复盘的判据只有一份」（SKILL.md 与 reference 说的必须是同一件事）
  ＋「算分脚本随模板分发，SKILL.md 指向它」。

**顺带修的两个真 bug**（同一个成因：重复采样未去重 / 口径不同源）：

1. `src/shared/ops-derive.ts::deriveReviewView` 把同素材的三条 review **求和** ——
   面板「总播放」按三倍虚高，「复盘过几条内容」也虚高。`deriveRunView` 用 `find` 取
   **第一条** review（24h 档）当这一轮的成绩。现在两边都按 `assetId` 取 `createdAt` 最晚的一条
   （`latestReviewsByAsset`）。台账里三条都留着 —— 去重只发生在派生层，曲线还得看得见。
2. `src/cli/hamuna.ts` 人类可读的 review 行 `interactions` **不含 `saves`**，
   而 `deriveReviewView::totalInteractions` 含 —— 同一个「互动」在两处是两个数。

**未完成的（这就是它还 🚧 的原因）**：

1. **没在真实复盘数据上验过。** 脚本跑得动 ≠ 结论可信：权重（播放 0.1 / 赞 1 / 评 2 / 转 3 / 藏 2）
   和爆款组比例（前 20%）都是搬来的，没在 sino 自己的数据上对过账。等 R1 产出真 review 后
   回来验并闭合。
2. **面板还没接这层指标。** 面板目前只有总量与排行榜，算分层的结果还没进 UI。
   什么时候搬，取决于 R1 先产出多少真实 review —— 样本不够时面板上的提升倍数只是噪音。

---

## 可以并行的组合

- G1（benchmark 取爆款）与阶段 2 无依赖。
- G5（生成通道）与 G3（合规位置）互不依赖。
- 机械清理（G8 / G9）随时可做，但 **G9 要在 H3 定稿之后**（否则可能删掉正要改的那份）。

**必须串行的**：H6 → H5（不建任务，落盘就降级）；H2 → G2（先定 3 条，才能定谁毙）；G3 → G4（先抽出合规关，才能写自改循环）。

---

# 已闭合条目

> 以下每条保留「当时的现状 + 决定 + 落点」，**不删**。
> 半年后想知道「为什么当时不建那个定时任务」，答案在这里。

## 阶段 1 · Direction / Benchmark

### G1 · 对标「最近流量最好的内容」 ✅

**决定**：落 `ops-benchmark-analysis/SKILL.md`「最近爆款清单（拆解时顺手产出）」，三个选择：

1. **放 benchmark-analysis，只在拆解那一轮顺手产出**，不单独跑一趟 —— 拆解本身就要看最近的作品。
2. **落 `topics`，`--source benchmark`**，`--ref` 用**作品链接**（不是主页）。
   集合存账号，选题存具体那条作品，两者不混。
3. **跟随拆解的 30 天保鲜**，没有独立刷新节奏。

判据用相对倍数（≥ 该号近期中位数 3–5 倍）；拿不到精确互动数就不产清单、只产规律并在 `--gap` 写明。
最多 3 条，`--note` 写可借的具体物（钩子 / 封面 / 开头）。

**当时的断点**：`ops-topic` 输入表里「对标账号」一栏只写「看对手最近在做什么」，没有「取流量最好的 M 条」这个动作。

**落点（2026-12-02 补）· 判据从「猜 URL」变成结构化 `kind`**：G1 的消费端一直写「`sourceRefs` 是作品链接的那几条」，但 `sourceRefs` 当时是裸字符串数组，没有东西能区分「作品」和「主页」—— 两份 skill 对同一字段给出相反定义（`ops-topic:162` 说对标填作品、`ops-benchmark-analysis:174` 说必须填主页），agent 只能按各自读到的那份做，台账里就同时混进了主页和「URL + 日期 + 说明」的整段笔记。修法不是再加一条「请填作品链接」的劝告，而是让 URL 自己带类别：`sourceRefs` 改成 `[{url, kind}]`，`kind` ∈ `work` / `profile` / `other` **由 Rust store 从 host + path 派生，写者传什么都覆盖**。于是「kind 和 URL 不一致」这个状态在结构上不存在，不需要校验去兜。老台账的裸字符串读时重新分类，`other` 是它们的落点；写侧只校验**这一次真的传了 `sourceRefs` 的那次写**，避免拿新规则把老台账锁死。落点 `src-tauri/src/ops_store.rs`（`OpsSourceRefKind` / `classify_source_url` / `validate_source_ref`）、`src/shared/ops.ts`、两份 SKILL.md、`bundled-skills/hamuna-cli/SKILL.md`、`docs/OPS-VIEW.md`，parity 测试钉住两侧枚举。

**增量（2026-11-29）· 空响应 ≠ 没数据**：G1 依赖的精确互动数只能从 `browser net` 读页面自己取回的 JSON。但抖音 `/aweme/post/` 在登录态不被接受时返回 200 + 0 字节（页面显示「服务异常」），旧 `net --index` 把这种响应当 `(empty body)` 打印，agent 读成「这号没作品」→ 拿编的 0 往下做，正好是「下游拿空输入照常跑完」这个断点。修在 CLI 读侧：0 字节且 200 = 请求被拒，点名登录墙、作品数标未知，禁止记 0；平台从 URL 的 cookie 域反推（数据域名 `www.douyin.com` 与发布域 `creator.douyin.com` 不同）。落点 `src/cli/hamuna.ts::formatNetBody` + `--index`/列表输出 + `data-collection.md`。**注意：这只堵了「静默骗成 0」，没解决「为什么被拒」**——sino profile 拿真 cookie 仍被拒（设备级风控），采集通道本身仍不通，O1 跑起来会继续撞。提交 `7c2eaa65`。

---

## 阶段 2 · Signal（热点）

### H6 · `sino-hotspot-topic` 定时任务不存在（幻觉） ✅

**决定：不建这个任务。** `config-types.ts` 的 `PRESET_TEMPLATES` 只带 `agentDefaults`，
`WorkspaceTemplate` 没有任何任务定义字段，Rust 侧也没有读模板任务的代码 ——
「建」它等于新造一套模板带任务的机制，为一个可以不要的能力加一整个概念。

改法：把「定时任务」的措辞全部撤掉。`hotlist-sources.md` 明写「没有热点定时任务」；
`ops-signal/SKILL.md` 明写「没有定时任务替你扫」。无人值守轮次真要扫时走 `curl` 打 xxapi
（降级到 60s / newsnow，见 H8）。

**当时的断点**：`ops-topic/SKILL.md:40` 写「等定时任务产出的简报」，而全仓库 grep `sino-hotspot-topic` 零命中。
Agent 会一直等一个不会来的东西，或者每轮重扫。

### H5 · 简报没有落盘路径 ✅

**决定：不落盘，只同轮传递。**

落盘本身是坑：热榜 5–10 分钟一刷、热点半衰期 0–4 小时，一份存下来的简报到下一轮
看起来和今天的榜一模一样，拿它选题会产出一条过期选题且没人看得出。

下一轮没有简报 = 重扫一遍，代价是一次 `browser open` + `browser read`。

### H8 · 取数只写了 newsnow，`hot_value` 从没真正进过公式 ✅ 已闭合（2026-12-02）

**故障模式**：`ops-signal/SKILL.md` 的「两条取数通道」表里，无人值守那一行只写 newsnow。
60s / xxapi 写在 `references/hotlist-sources.md`，扫榜时未必翻到 —— 于是 Agent 按 skill 走
只会拿 newsnow，而 newsnow **不给热度值**，只有 `title` / `url` / `id`。热度分公式里
写着的「量级」这一项因此从来没被算过：每一轮都退化回纯榜位，`hot_value` 一次也没进过任何判断。

这不是依赖多少的取舍。没有量级就没有排序，没有排序就没有取舍 —— 2026-12-02 那次把
「中餐申遗成功」筛掉，表面上是关键词预筛（见 H7），底层是**根本不知道自己错过了多大的量级**。

**改法（用户本轮要求：xxapi 首选 + 热度值进公式）**：

1. 通道顺序改为 `xxapi → 60s → newsnow`。对照 Easel 源码 `easel/trends/builtin.py:15`，
   它每平台就是 `xxapi 优先 → 60s 兜底`，sino 上一轮写反了。同日实测 60s 三个端点全部
   `429 / error code 1027`（IP 限流），xxapi 四个全 200 —— 顺序不是拍脑袋。
2. 热度分公式从纯榜位改为 `0.6 × 榜位分 + 0.4 × 榜内量级分`。
   - 榜位分 = `10 × (1 - 榜位/榜长)`，跨榜可比（榜首恒 9.8，榜尾恒 0）。
   - 榜内量级分 = `10 × hot_value / 该榜最大 hot_value`，**只在同一张榜内归一**。

**为什么量级分不跨榜**（这一步试错过）：四张榜的 `hot_value` 头尾比差异巨大 —— 抖音 1.6 倍、
微博 13.8 倍、百度 2.5 倍、头条 134 倍。放同一个分母归一会让抖音每一条白拿高分
（抖音 #49 得 6.3 分，高于头条 #25 的 4.9 分，而两者绝对量级根本不可比）。
初版还试过 `√(hot_value / max)`，实测发现 √ 是**抬高**低值而非压低，且掩盖了榜单分布差异，
已改成线性归一。

**落点**：`hot-riding.md` 第三节（公式 + 四榜分布表 + 跨榜不可比的实测论证）；
`hotlist-sources.md`「怎么读」（xxapi 端点字段映射表、`bilibilihot` 不能当榜源的实测、
B站 / 头条官方接口、降级顺序）；`ops-signal/SKILL.md`（通道表补热度值、降级链、
`hot_value` 中文量级串先归一）。

**测试契约同步**：`scripts/sino-template-references.unit.test.ts` 原先钉的
「只用来排序，不用来断言『谁更热』」是旧公式的措辞，已换成钉**不变量**
（`只在同榜内算` + `拿热度分说「头条那条更热」仍然是错的`）—— 约束没放松，钉的是
「量级分不许跨榜」，不是某一句具体的话。35/35 通过。

---

## 阶段 3 · Topic（选题）

### H1 · `candidate-batch.md` 是孤儿 ✅

`ops-topic/SKILL.md`「选题怎么来」改成「一次出一批，不是撞上一个算一个」，显式指向
`references/candidate-batch.md`；输入表加「对标爆款清单」一行（消费 G1 的产出）。

**当时的断点**：`candidate-batch.md` 127 行方法论，`ops-topic/SKILL.md` 全文零引用。
Agent 实际执行的只有 5 行来源列表，等于「一次评估眼前撞上的那一个热点」。

### H2 · 「一次最多提 3 条」的硬约束不存在 ✅

`ops-topic/SKILL.md` 新增「一次最多 3 条候选（硬约束）」：上限 3、不够不凑、
用户当轮明确要三条才放开。`candidate-batch.md` 与 `hotlist-sources.md` 的
「硬约束在 SKILL.md」指针这才指到实处。

### H3 · 72 小时接错门 ✅

72 小时从「四道硬门第 3 条」（实际是可行性门）改成**分类规则**：
超过 72 小时不算热点题，改判常青题（`--source manual`）或毙掉，不拿它卡可行性。
阶段边界（4 小时 / 24 小时 / 72 小时）只在 `ops-signal/references/hot-riding.md` 定义一次。

**当时的断点**：`hot-riding.md` 说「接到硬门第 3 条」，而第 3 条是可行性 ——
照做会拿「素材够不够」去卡「热点新不新」。同一份文档里还有「衰退期 24–72 小时」
和 `ops-signal/SKILL.md` 的「1–3 天」两个口径。

### H4 · `--angle` 字段存在但没让用 ✅

落台账示例带上 `--angle`，并写明**必填**、「四个字是分类，不是角度」——
`ops-produce` 靠这句话定开头钩子。

顺带修掉三处「文档对着不存在的东西说话」：`--source` 曾写成
`system | clue | evolution`（Rust 枚举只有四个值，写别的会被拒）；
`--competitor` 在命令示例里但 `OPS_FIELDS.topic` 没有，写了被静默丢弃。

**落点（2026-12-02 补）**：上面那次只改了文档，CLI 从没真拦过 —— 台账里就是有三条
`angle` 为空的选题（`topic-72ae87fd` / `dffe2aa7` / `bead7901`）。`buildOpsItem` 原先
只判「flag 出现过」，`--angle ""` 照样过。现在 `OPS_FIELDS.topic.angle` 带
`required: true`，且必填字段多判一层「内容不能空白」（update 也拦，否则一次 update
就能把必填清回去；未传仍算「不改」）。回归测试在 `src/cli/hamuna.unit.test.ts`。

### G2 · 三条候选里自我批判选一条 ✅

`ops-topic/SKILL.md` 新增「自我批判：先把候选毙到自己只剩一条」——
四问（最可能怎么失败 / 别人为什么没做 / 扑了损失什么 / `--angle` 三天后还站得住吗），
答不上来就换一条重问，三条都答不上来这一轮不推。
产物是**默认只推 1 条**，另外两条不推不删不落库。

**当时的断点**：3 条全推给用户让他选 —— 而用户要的是 Agent 先自己毙掉两条。

### H9 · 选题没有「真实需求」门 🚧 进行中（2026-12-09，真跑一轮：上半段通，取证段断）

**故障模式**：三道硬门是「差异化 / 可行性 / 合规」，没有一条问「真的有人在等这条内容吗」。
「受众需求」只是七维里 1–10 的一维，答一句「搜的人不少」就能拿 4 分；而排序只看热度 × 关联度，
热度高的题可以一路推到用户面前，事后复盘才发现没人具体在等它。形状是从热点 / 对标往下倒推
题材，不是从人的痛点往上长选题。

**改法**：把一轮的路径固定成「热点 + 对标 → 2–3 个低相关方向 → 每方向单独搜痛点 → 评分 →
top1」，再加第 1 道门「需求」承接搜索步骤 ——

- 方向先归并再出题。两个方向能用同一条内容满足、或共用同一批证据，就是同一个方向：
  合并再补一个。低相关指人群处境 / 痛点不同，不是名词不同。
- 每个方向单独取证，证据不能跨方向复用。必须写出一句具体的话：谁 + 什么场景 +
  现在卡在哪 / 拿什么凑合。写不出就毙。
- 至少两条独立证据（两个人说的 / 两个不相关站点写的；转载、同作者系列算一条），
  其中至少一条是用户原话。
- 证据不取自目标发布平台本身（它上面是已做出来的供给，且推荐受平台意志影响）；
  去搜索引擎联想词、问答站、论坛、电商评论、应用商店、海外社区找。
- 同一方向内按「被不同人问到的次数 → 具体程度 → 已经付出的代价」比对，留最强一组；
  方向之间再把每组最强证据横向排一次，结论进综合分与自我批判。

**和七维不重复**：门是二值的「需求存不存在、有没有证据」，七维那维是「在这个号上有多强」。

**落点**：`ops-topic/SKILL.md`（三道 → 四道硬门、五步路径、新增「需求门」一节、落台账
`--note` 要求写三样证据）；`ops-topic/references/candidate-batch.md`（方向归并 + 低相关判据；
`clue_demand` 是需求**线索**、平台外检索是需求**验证**，两条路分开）；
`ops-signal/SKILL.md`、`references/hot-riding.md`、`references/hotlist-sources.md`
（门表同步成四道，72 小时仍不是门；候选名额口径改成方向）；
`scripts/sino-template-references.unit.test.ts`（断言四道门、需求门、五步顺序与低相关判据，
关联度仍不占门位）。

**为什么是 🚧**：规则是提示词约束，没有代码可编译；要等一轮真实选题（带搜索取证）跑完，
看产出的 `--note` 里是不是真有三样东西，才能判闭合。

**2026-12-09 真跑一轮（外部 CLI，App 未运行）**

| 步 | 结果 |
|---|---|
| 热点输入 | ✅ 拉通 4 个榜（抖音 49 / 微博 50 / 百度 51 / 头条 50）。`curl -k` 必需：本机 TLS 被自签代理拦，`newsnow` 403，`xxapi` / 头条官方接口可用 |
| 方向归并 | ✅ 从四榜归并出 3 个**人群处境不同**的方向：A 本地日常选店（怕贵 / 怕踩坑）、B 外地游客行程（元旦请 4 休 9 是触发器）、C 在家复刻（「馒头界 next level」一类「平凡食材做出新花样」的情绪） |
| 需求取证 | ❌ **断在这里**。`WebSearch` 中文查询全空；Bing 中文结果退化成百度百科 / 政府门户（查询被拆词后优先命中词条）；百度直连返回 227B 反爬页；知乎 / 小红书要登录态，App 未运行、浏览器通道未测 |
| 结论 | 按规则「写不出谁 + 什么场景 + 卡在哪就毙」，三个方向全部过不了门。本轮的正确产出是**零选题 + 停下报人**，不是编证据 |

**这次真跑真正暴露的是 H9b**：规则写了「去哪找证据」，没写「那条通道用不了时怎么办」。
取证段一断，整轮就零产出；更危险的是 Agent 可能把「我搜不到」写成「没有需求」——
这两种状态后果相反（前者是工具问题，后者是选题问题），必须分开记。见 H9b。

### H9b · 需求门缺取证通道的降级链与全不可用时的行为 🚧 进行中（2026-12-09）

**故障模式**：需求门要求「至少两条独立证据，其中一条用户原话」，但没说从哪条通道取、
通道优先级是什么、全不可用时停下来还是继续。实测通道质量差距极大（见上表），
Agent 会拿质量最差的那条（Bing 百科摘要）硬凑「用户原话」，把门做成形式主义。

**要补的规则**（落 `ops-topic/SKILL.md` 需求门节 + `candidate-batch.md` 取证节）：

1. **通道优先级**：登录态浏览器（知乎 / 小红书 / 贴吧 / 电商评论）> 搜索引擎的站内结果 >
   海外社区（Reddit / Quora / YouTube 评论）> 搜索引擎通用结果。前一条能取就不降级。
2. **降级必须写明信源与时刻**：`--note` 里每条证据写「来源 + 取数时刻」，Bing 百科摘要
   这类**不算用户原话**，只能当「有人在搜」的弱信号。
3. **通道全不可用 ≠ 没有需求**：取证未完成时，方向标「未取证」，整轮产出零选题并报人；
   **不许**写「没有需求」，也不许把弱信号升级成证据。
4. **无人值守轮次**没有人在场点审批，浏览器打不开；这种轮次只能走第 3 / 4 条通道，
   并且照旧受第 3 条约束。

**验证方式**：在 App 运行、抖音 / 小红书登录态在的情况下重跑同一轮，三个方向里至少一个
能拿到两条独立证据（含用户原话），且 `--note` 三样齐全。拿不到就说明通道设计还是错的。

### G42 · 选题输入没有 SKU 🚧 进行中（2026-12-16，专用 `skuId` 字段 + CLI + 面板已落；真跑未验）

**故障模式**：选题只看热点 / 对标 / 线索 / 存量 / 时令，不读 `skus`。Agent 能挑出一个「值得做」的角度，却落不到具体产品：不知道这条要宣传哪个 SKU、卖点是什么、有没有可用图片。下游 `ops-produce` 只能重新猜，或者把通用卖点当成产品事实。

**改法**：

- 数据层：`OpsTopic` 新增 `skuId: Option<String>`（TS `OpsTopic.skuId`）；`upsert_topic` 校验 id 存在于 `skus`，删除 SKU 时清空所有指向它的 `topic.sku_id`。
- CLI：`hamuna ops add/update topic --sku-id <skus[].id>`；`OPS_FIELDS.topic` 映射 `skuId`；`bundled-skills/hamuna-cli/SKILL.md` 同步说明。
- 面板：`TopicForm` 用 `CustomSelect` 选 SKU（含「不指定 SKU」）；`deriveTopicView` 派生 `skuName`，选题卡片显示 SKU 名称。
- 文档：`ops-topic/SKILL.md` 开工先读 `hamuna ops list sku --json`，新增「SKU：这条要宣传什么」，落台账写 `--sku-id`，`--note` 写卖点原文，不编卖点 / 不把本地路径写进 `--ref`；`05-OPS.md` 记录 `skuId` 反指与删除清引用。

**为什么是 🚧**：结构化字段、CLI、面板与文档已落，要等一轮真实选题跑完，看 `--sku-id` 是否真的带上主 SKU、卖点只引用原文，才能判闭合。

**2026-12-17 实地测试**：按 `ops-topic` 五步在 sino 工作区跑了一轮新选题（`run-99bb7aeb`，4 个对标主页 + 知乎问题页作 `run-source`）。输入归并 3 个低相关方向后，逐方向在非抖音平台取证（知乎问题页 + 小红书公开搜索页，浏览器通道可读）：方向 A 新手部位/涮秒数、方向 B 辨别合成肉/注水肉、方向 C 聚餐招待/包间点菜。结果三方向全部卡在可行性门，按规则零选题落库、未写 `--sku-id`、未编卖点：A 与已 produced 的 `topic-7142f649` / `topic-76d50678` 撞角度；B 卖点与 `topic-76d50678` 重叠；C 需求与差异化成立、`sku-83266eb3` 的 9 张图（包房/廊道/门头/大堂）正好匹配，但 `skus[].texts` 为空、`ops/materials/` 无 `brief-*.md`，无法引用套餐内容/卖点原文。另暴露：`sku-83266eb3` 的 9 张 images 全是门店环境图，牛肉切面、薄切肉片塔、菌汤锅、品牌墙、检疫证等产品图只在 `materials` 里未挂进 SKU。仍为 🚧：`skuId` 读侧与「不编卖点」闸门已真跑验证，但还没有一条带 `--sku-id` 的选题落库；等用户补 SKU texts（或 brief）后重跑即可闭合。

**2026-12-23 规则纠偏**：SKU 不是所有选题的必选项。只有明确要宣传 / 带货 / 种草的产品题才必须落到具体 SKU 并写 `--sku-id`；纯内容题（知识 / 观点 / 热点 / 经验）不要求 SKU，可行性门改由实测 / 数据 / 步骤 / 踩坑 / 一手资料任一支撑。落点：`agent-templates/sino/.claude/skills/ops-topic/SKILL.md`（输入表、选题五步、SKU 节、可行性门、落台账）与 `references/candidate-batch.md`（关键词地图：有 SKU 时用 SKU 卖点，否则用 direction / 赛道词）；模板镜像同步 `src-tauri/resources/agent-templates/sino/`。仍为 🚧：还没有一条带 `--sku-id` 的产品题真跑落库。

**与 H9b 的关系**：同在 Topic 段，H9b（需求门取证降级链）仍是最靠前的未闭合项；G42 是用户 2026-12-16 点名的增量，不改变 H9b 的优先级。

### G43 · 拆对标账号时同时拆内容封面设计规范 🚧 进行中（2026-12-17，文档 + 契约测试已落，真跑未验）

**用户原话**：「拆解对标账号时同时要拆解内容封面设计规范」。

**断点**：`ops-benchmark-analysis` 只把封面当成单条作品的一个特征（`work-deconstruction.md` 第 3 层 / 第七节）和七项规律里的一个观察点（`viral-patterns.md`「封面有没有视觉锤」），拆完没有账号级、可执行的封面设计规范。下游 `ops-produce` 做封面时只能看单条爆款描述或凭空发挥，同一个对标号的封面骨架 / 文字层级 / 配色 / 品牌锤无法稳定复用。

**决定**：

- 拆账号规律同一轮顺手拆封面规范，不另开浏览器采集；口径与八项维度（固定骨架 / 文字系统 / 文案公式 / 色彩 / 画面 / 品牌锤 / 爆款差异 / 可借不可借）落在新文件 `ops-benchmark-analysis/references/cover-design.md`。
- 落点复用现有 `rules`：每个对标账号多一条名称固定为 `对标@<账号名> 封面设计规范` 的 rule，`--source benchmark --status proposed --basis inference`；重拆 update 同一条；样本量填封面张数，证据写样本分布与作品链接，缺口写进 `--gap`。`reference` 档只记趋势并显式标注不可仿。
- 红线沿既有：只借骨架，不保存原封面图 / 字体文件 / 他人肖像 / 原句；封面样本只在只读公开页里看。
- `ops-produce` 在「先规划，再动手」及 `visual-director.md` 封面表前读取 `fresh` 的对应规范，在 `styleRationale` 写明借了哪一项、换掉了什么；`stale` / `unknown` 与 `reference` 档不当模板。
- 2026-12-17 用户补充封面通道：规范 `画面：` 开头先标 `实拍风格` / `设计风格`（两套并行写 `实拍风格+设计风格`，按选题选对应通道；旧规则无标记按描述判断）；实拍风格优先用本地真实物料，本地确实没有可用真实物料时允许 AIGC 生图出无字底图（有参考图就带，没有就文生图，plan 写明「无真实物料，AIGC 补底图」，不许说成实拍），文字用 `huashu-design` skill 写 HTML 浮在底图上（走 `xhs_render.mjs` 渲染），不把文字交给图片模型生成；其他风格用 `huashu-design` skill 写 HTML 设计封面（字与版式在 HTML/CSS/SVG，走 `xhs_render.mjs` 渲染），不走 AIGC 底图。无 fresh 规范时按选题机制判断（实拍 / 真人 / 真实场景归实拍风格，其余归设计风格）。

**落点**：新增 `agent-templates/sino/.claude/skills/ops-benchmark-analysis/references/cover-design.md`（含用户沉淀出处行）；更新 `ops-benchmark-analysis/SKILL.md`（何时跑 / 拆什么 / 封面设计规范节 / 结论落点 / 写 rule / 交接）、`references/work-deconstruction.md`、`references/viral-patterns.md`、`references/analysis-templates.md`、`ops-produce/SKILL.md`、`ops-produce/references/visual-director.md`、`ops-produce/references/generation-channels.md`；`scripts/sino-template-references.unit.test.ts` 登记新 reference 并加契约断言。2026-12-17 通道补充同步落到 `cover-design.md` 第三节 / 第四节 / 第五节、`ops-benchmark-analysis/SKILL.md`、`ops-produce/SKILL.md`（「先规划，再动手」+ `image_text`/`image_only` 第 4、6 步）、`visual-director.md` 第五节（通道表 + AIGC 底图硬边界）、`generation-channels.md`（§3.9 真实画面来源 + AI 生图限制），契约测试加风格标记与两条通道断言。

**为什么是 🚧**：文档与契约测试已落，还没在真实对标账号上跑一轮，验证封面规范 rule 是否被 `ops-produce` 在 plan 里实际读到并写进 `styleRationale`。

**2026-12-17 实地测试**：在 sino 工作区对 `benchmark-ff25dbef`（八合里潮汕鲜牛肉火锅）按 `cover-design.md` 跑了一轮。近 30 天仅 7 条 <10，放宽到 90 天窗口共 25 条，看过 19 张封面（视频 19 / 图文 0，自有 17 / 共创 2，点赞 ≥1000 初筛爆款 11 / 普通 8），归纳出两套并行系统（红金品牌/活动海报；热梗/人物/无字氛围封面）与爆款差异，落成 `rule-47177bf8`「对标@八合里潮汕鲜牛肉火锅 封面设计规范」（`source benchmark` / `status proposed` / `basis inference` / `confidence 0.6` / `sampledCount 19`，5 个样本作品链接，4 条 `--gap`）。跑通点：样本口径（不足 10 篇放宽窗口并注明）、八项维度、`--rule` 单段必备字段、重拆不新开第二条、样本只在只读公开页看且不把原图落 `ops/`、`reference` 档不可仿。未验：`ops-produce` 做封面时读取该 fresh rule 并写进 `styleRationale` 的那一步尚未真跑；仍为 🚧。

**2026-12-17 封面通道实地测试**：用 `rule-47177bf8`（`画面：实拍风格+设计风格并行`）对 `topic-7142f649`「大雪后第一顿牛肉火锅，云南人先涮哪一片？」两条通道各出一张 9:16 成品，输出放 `hamuna_files/temp/cover-test-1217/`，未写 `ops/`、未建 asset/topic。设计风格：按 `huashu-design` 写 1080×1920 HTML（深绿底 + 金色书法大字 + 品牌落款 + 底部信息条，借八合里骨架但换掉红金/logo/原句），`xhs_render.mjs` 渲染出 `design/export/01.jpg`，首版暴露标题折行与「三把火」印章换行，缩字号后复看通过。实拍风格无真实物料：`hamuna vc t2i`（`agnes-image-2.5-flash`，9:16，1K，4 积分，任务 1384）出 736×1312 无字底图（雪夜沸腾清汤牛肉火锅 + 鲜切牛肉盘，画面无字/无 logo）；首版用 `cover-text.mjs` 叠字，用户 2026-12-17 纠正「AIGC不要直接生成文字（容易乱码），可以生成无文字图片作为背景，然后用huashu_design设计浮在上面的文字」后，改用 `huashu-design` 写 1080×1920 HTML（底图 `background-image: cover` + 顶部渐变 + 大字标题/金色副标题/底部品牌），`xhs_render.mjs` 出 `aigc/export/01.jpg`，复看文字可读、无遮挡；规则同步改为「AIGC 只出无字底图，文字一律 huashu-design HTML 叠字，`cover-text.mjs` 仅兜底」。暴露：`xhs_render.mjs` 在本机找不到随包 playwright-core，需 `MEDIA_RUNTIME_HOME` 指向仓库 `node_modules` 才能跑；`vc t2i` 1K 9:16 实际输出 736×1312，HTML 画布按 1080×1920 铺满仍清晰。仍为 🚧：两条通道出图已验，`ops-produce` 完整流程里读取 fresh rule 写 `styleRationale` 仍未真跑。

### G32 · 对标爆款从「拆解」承接进「改写重生成」🚧 进行中（2026-12-09，文档闭合、真跑未验）

**用户原话**：「选题还可以直接改写对标账号内容，加入对标账号爆款内容提取，包括图文 + 视频。
图文直接可以下载分析，视频下载后可以直接使用 re-video skill 逆向拆解然后根据账号方向进行
改写重新生成属于账号特色的内容」。

**现状清点**（避免重复造）：

| 能力 | 现状 |
|---|---|
| 视频爆款下载 + 抽帧 + 镜头级拆解 | ✅ 已有：`browser download` + `frames.mjs` + `video-decomposition.md`（G30） |
| 拆解结论落台账 | ✅ 已有：`ops add topic --source benchmark`，`--note` 五段卡片（「可借 / 不可借」） |
| 图文作品下载 + 版式拆解 | ✅ 2026-12-09 补进 `work-deconstruction.md` 第七节：`aweme/detail` 的 `images[]` → 逐张 `browser download`；拆封面 / 版式骨架 / 文案分段 / 信息节奏四层；产物 `ops/refs/<platform>-<workId>/` 只留文字包，**原图拆完即删** |
| 拆解 → produce 的承接 | ✅ 2026-12-09 `ops-produce`「先规划」节：`topic.note` 有「可借」时 plan 必须写明借了哪条骨架、换掉了什么；没有就从零起 |
| `rea-video` skill（用户原话写作 re-video） | ✅ **已内化，不额外安装**。`video-decomposition.md` 的方法论来源就是 rea-video 的四步 pipeline（GitHub `JuneYaooo/rea-video`，Apache-2.0），已随 skill 分发；再装一份外部 skill 会形成两套 taxonomy |

**红线（不因这个需求放宽）**：只取骨架（镜数 / 切点 / 构图关系 / 信息节奏 / 版式描述），
**字节不复用**（原片像素、音轨、BGM、字幕字体、他人实拍片段一律不带）。用户 2026-12-09
已确认取这一档。结构照搬 + 全部重生成不构成搬运；像素级相似才是。

**已落地**（2026-12-09）：

1. `work-deconstruction.md` 第七节「图文作品：下载原图，只拆版式」：`aweme/detail` → `images[]`
   批量 `browser download`；拆封面 / 版式骨架 / 文案分段 / 信息节奏四层；产物 `ops/refs/<platform>-<workId>/`
   只留文字包，原图拆完立刻删。原第七、八节顺延为八、九。
2. `ops-produce/SKILL.md`「先规划」节：`topic.note` 有「可借」时，plan 必须写明借了哪条骨架、
   换了什么；没有可借就明说「从零起」。
3. 不新增字段、不新增 skill：`--note` 与 plan 的 `styleRationale` 已经能承载。

**残留**：只做了文档闭合，**没有真跑**「拆一条 → 出一篇」。验证脚本仍然是：拆一条图文爆款 →
出一篇同骨架、全新画面与文案的图文；拆一条视频爆款 → 出一支同节奏、全新画面的片。
两条都不允许出现原片的像素或音轨。真跑需要 App 运行 + 抖音登录态，本机当前不可达。

### G33 · 拆解产物 TTL、脚本先行、去 AI 味保真层 🚧 进行中（2026-12-09，文档闭合、真跑未验）

**用户原话**：「拆解内容产生的文件拆解完毕后定时清除，同时生成任何内容前都必须先出内容脚本，
然后整合 https://github.com/MrGeDiao/shuorenhua 这个 skill 去内容脚本AI味」。
拍板：清理范围 = **全部 7 天后定时清**；无人值守时脚本 = **Agent 自审，过合规门即进**。

三件事，各自的落点与取舍：

| # | 落点 | 为什么这么定 |
|---|---|---|
| 1 | `ops-pipeline/SKILL.md`「每轮开跑前：清过期拆解产物」：`ops/refs/` 与 `hamuna_files/temp/benchv/` 两处，mtime > 7 天即删，删前确认结论已进台账 | 清理点选**每轮开跑前**而不是拆完立刻删：结论落台账之前删包，这一轮取证就失去复核材料。两个目录都列，是因为只清一处会漏掉另一半（文字包 / 原片与抽帧），而原片和帧是别人的版权素材，TTL 是兜底 |
| 2 | `ops-produce/SKILL.md`「先规划，再动手」：脚本定稿前不许生成任何图片 / 视频 / 音频；脚本过合规关 + 去 AI 味门；无人值守分支自审两道门即进，并把「依据哪几条」写进汇报 | 脚本先行是**花钱前**的唯一闸门 —— 图片按张、视频按秒计费，文字改一遍不花钱。无人值守本条与「等人确认」直接冲突，解法是把确认人从「人」换成「门」，而不是新开一条免检通道 |
| 3 | `ops-produce/references/ai-flavor-gate.md` 新增「第一层：真的跑一遍 shuorenhua」+ 原保真判据降为「第二层」；词表是候选；冲突时保真层赢 | shuorenhua 的核心是**反对按词表机械替换**（删「首先 / 值得注意的是」会顺带删事实、条件、责任归属）。第一版只把它的判据抄进文件、没写「去开 agent 执行」—— 用户 2026-12-09 随后收紧：「要真的调用 shuorenhua skill 优化内容文案，包括最终 publish 上传的标题和正文部分」。所以加第一层（开 agent 跑 `~/.hamuna/skills/shuorenhua`、产出即定稿、不再自己润），保真层留作验收器 |
| 4 | `ops-topic/SKILL.md`「标题和角度先过 shuorenhua，再落库」：草稿 → 跑 shuorenhua → `ops add topic`；标题 / 角度原样交回就照草稿落库；落库后改标题回这里 `ops update topic`，不在 produce 另起 | 选题是整个流水线上最早被人看见的字：标题进面板，角度定 produce 的开头钩子。produce 从 `topic.title` 起 `copy.md`，选题不过门，下游就是把一个有 AI 腔的题目翻译成一篇稿子 |
| 5 | `ops/assets/<assetId>.copy.md` 为文案基稿（`ops-produce` 过完 shuorenhua 写下标题 / 正文 / 话题 / 口播，发布时逐字取）；格式与字节口径在 `ops-publish/references/copy-consistency.md`；`ops-publish` 第 5 步写明哪个框送哪一轮、话题不送、「最终发布稿」节回写 | 三种内容（脚本念的、卡片印的、平台框里的）各写各的，改一处漏两处；平台上的字复盘读不到。抖音标题框按**字节**计（0/20，汉字占 3），`copy.md` 量过的长度和框里能放下的不是一个数 —— 截断要回 produce 改，不在发布现场改 |

**App 侧强制清理（A，2026-12-09 补）**：TTL 不再只靠 Agent 记得。

| 落点 | 说明 |
|---|---|
| `src-tauri/src/ops_store.rs::read_state` | 读台账时先跑 `gc_benchmark_refs(workspace_root)`，再读 state。挂在读路径而不是建 cron，理由同 `prune_stale_benchmark_clues`：面板刷新、`hamuna ops list` 都会走到这里；而 cron 要跑一整轮 AI 才做一次 `rm` |
| `BENCHMARK_REF_TTL_DAYS = 7` | 与 `ops-pipeline/SKILL.md` 里的「7 天」是同一个数，由契约测试钉住双向一致 |
| 清理范围 | `ops/refs/` 与 `hamuna_files/temp/benchv/` 下 mtime 超过 TTL 的条目；`symlink_metadata` + `is_symlink()` 跳过链接，不跟随 |
| 可测内核 | `gc_benchmark_refs_before(workspace_root, cutoff)`，cutoff 由测试给（Rust std 改不了 mtime，不为一条删除规则引依赖） |

**回归护栏**：`scripts/sino-template-references.unit.test.ts` 更新「去 AI 味是真的调用
shuorenhua」一条（含第一层 / `~/.hamuna/skills/shuorenhua` / `copy.md` / 发布侧取字 /
字节口径），70 tests 全绿；另有 2 条 Rust 单测（`gc_removes_expired_ref_dirs_only` /
`gc_skips_symlinks`）。

**B 的机检（不是真跑）**：用脏 plan 样例喂 `content-guard.mjs`，命中 api-key / internal-path /
env-name 三条 BLOCK，退出码 7；干净样例退出码 0。这只证明机器判据有效，**不证明** Agent 在
`autoRun` 轮次里会真的先出脚本、真的自审 —— 那需要 App 运行 + 一条无人值守轮次。

**残留 / 未验**：

- 三处规则只做了文档闭合，**没有真跑一轮**验证 Agent 会照做（尤其「无人值守自审」需要一条
  `autoRun` 轮次实测）。
- 与 G32 的关系：G32 会把更多图文产物写进 `ops/refs/`，TTL 清理已覆盖该目录，无需再加一处。

### G34 · 开新轮之前先检查上一轮收没收尾 🚧 进行中（2026-12-09，文档闭合、真跑未验）

**用户原话**：「新开一轮需要检查旧轮数是否完成，如果未完成必须询问用户是否要drop还是继续」。

**为什么这是个真缺口**：`ops-pipeline` 只写了「只在真正开一轮时建 run」，没写「上一轮没收尾
怎么办」。Agent 按「这一轮是新的」直接 `add run`，上一轮的 `sources` / `goal` 就成了一块没人
认领的记录 —— 面板第一屏两条半成品轮次并排，读的人分不清哪条是废的。

**判据只有一个，因为 run 只有一个终态形状**：`OpsRun` 没有 `status` 字段（`ops_store.rs`
的注释写明「正常终态是停在哪 + 为什么停，不是完成 / 未完成」）。所以「未收尾」=
`conclusion` 与 `blockedOn` 都空。改成读某个不存在的状态字段，Agent 就会自己发明一个。

**两路分支 + 无人值守单列**（`ops-pipeline`「每一轮是一张 run」）：

| 情况 | 动作 | 为什么 |
|---|---|---|
| 知道这轮怎么结束的 | 补写 `conclusion` / `blockedOn`，再开新轮 | 补记事实不是替人决策；烂尾的成因常常就是「忘了回写」 |
| 不知道，有人在 | 停下问：「继续用这一轮，还是作废」 | 用户 2026-12-09 明确要求这一问。继续 = 把 `--run-id` 指向上一条；作废 = 回写结论 |
| 无人值守（`autoRun` / 定时任务 / IM） | **从不新开 run**，一律续用最新一条，结束时回写 `conclusion` | 用户 2026-12-09 补充：「无人值守继续最新的一个 run，不会存在开新 run 旧 run 没执行完的情况」。即无人值守没有「叠一轮」这个动作，闸门只拦有人在的那一侧 |

**续跑不碰 `sources`**：它是开轮那一刻的榜的快照，`upsert_run` 里整组替换、上限 5 条
（`OPS_RUN_MAX_SOURCES`）。续跑每天再写一次，就把「当初为什么这么选」覆盖了。续跑看到的
新东西进 `memory/YYYY-MM-DD.md`。

**作废 ≠ `ops remove run`**：`delete_item` 不校验引用，删掉 run 后选题的 `runId` 指向一个不存在的
轮次。面板的轮次视图靠 `topic.runId` 反指现算，那条选题从所有轮次里消失，而台账本身没有异常
可查。作废的落点是 `ops update run --conclusion "作废：<原因>；由 <新轮 id> 接替"`。

**2026-12-19 改判：闸门 + 必填字段落到 store**（推翻上面「没落到 store」的理由）。用户指令：
「开 run 必填 goal + sampledAt + 上一轮未收尾闸门 只有出选题才应该开run」。

- 原「误伤无人值守」不成立：无人值守本来就从不新建 run，闸门只在「新建」时检查，续跑/更新照旧。
  原「扫完没值得做选题」也不成立：那正是该写 conclusion 的终态，不是该留空。
- 落点：`src-tauri/src/ops_store.rs::upsert_run` 新建时校验 `goal` / `sampledAt` 非空，且按
  `createdAt` 取最新 run，若 `conclusion` 与 `blockedOn` 都空则拒绝并报错给出上一条 id 与
  补写 / 问人 / 作废 / 复用该 run 的出路。更新时若把 `goal` / `sampledAt` 改成空同样拒绝。
  CLI `src/cli/hamuna.ts` 的 `OPS_FIELDS.run` 把 `goal`、`sampledAt` 标 `required`，提前拦。
- 「只有出选题才开 run」仍是 SOP 判断（store 无法证明一轮会不会出选题），写进 `ops-pipeline`
  与 sino `CLAUDE.md`。历史遗留的烂尾 run 不受影响（只拦新建）。
- 版本：CLI_VERSION → 103，SYSTEM_SKILLS_VERSION → 134；同步更新
  `bundled-skills/hamuna-cli/SKILL.md` 与 admin-api help。

**回归护栏**：`scripts/sino-template-references.unit.test.ts` 2 条断言（68 tests）+
`ops_store.rs` 新增 `run_requires_goal_and_sampled_at`、
`new_run_is_rejected_while_previous_run_is_unfinished`；`src/cli/hamuna.unit.test.ts`
新增 `refuses a new run without goal or sampledAt`。

**残留**：真台账上「上一轮烂尾」场景跑一轮，确认报错文案让 Agent 走对分支。

### G35 · 对标爆款评论区的「需求」进选题 🚧 进行中（2026-12-09，文档闭合、真跑未验）

**用户原话**：「选题逻辑再加一条，分析对标账号近期爆款内容下面的评论，分析评论中是否有需求，
把需求也沉淀成新选题的参考项」。

**为什么这是个真缺口**：采集链路其实已经在了 —— `ops-review` 的采集脚本早就把评论判成
`howto` / `topic`，`clue` 也有 `origin: benchmark` 和 3 天 TTL，`ops-topic` 也读 `intent=topic`
线索。真正拦人的是一条**旧红线**：「对标号评论区的文字唯一用途是找意向客户」。

**故障模式**：这条红线散在 5 处（`ops-review` / `ops-benchmark-analysis` 的 SKILL、
`data-collection.md` / `viral-patterns.md`、`05-OPS.md`）。Agent 读到任何一处，都会在有需求
线索时按「这不是获客，别用」处理 —— 需求采集在脚本层发生了，在判断层被静默丢掉。
而「需求」恰恰是选题最强的输入：受众直接说出想看什么，不用再猜。

**修法：单点定义 + 其余引用**（防止 5 处再漂移）：

| 文件 | 改法 |
|---|---|
| `ops-review/SKILL.md`「自动抓评论」 | **唯一权威**：评论只有两种用法 —— 找意向客户（`price` / `where`）、找内容需求（`topic` / `howto`），各自落 `clues`；「需求不是客户」「没有第三种用途」 |
| `ops-benchmark-analysis/SKILL.md` | 从「唯一例外：找意向客户」改为「评论区文字可以做两件事」，指向 `ops-review` 不另立一套 |
| `references/data-collection.md` / `viral-patterns.md` / `analysis-templates.md` | 可得性与裁剪段落改为「只读来判需求 / 获客，不做内容拆解」，保留「评论文字不进结论」的边界 |
| `ops-topic/SKILL.md` 来源 2 | 改为「评论区线索（需求）」：`intent=topic` + `intent=howto`、`origin: benchmark`、落点 `--source benchmark` + `--ref` 作品链接 + `--note` 抄原话与评论 id、**3 天后被 App 清掉**所以当轮就判 |
| `05-OPS.md` / sino `CLAUDE.md` | 红线改为「用途只有两种」，禁止项补「拿留言反推『什么内容会爆』」 |

**为什么不加新集合 / 新字段**：`clue` 的 `intent=topic` 本来就是「想看这个题材」，
`origin: benchmark` + 3 天 TTL 也已存在。加一层「需求线索」集合等于把同一个信号存两遍，
还会让 3 天清理覆盖不到。零新概念。

**边界照旧**：评论文字仍不参与内容拆解（「什么内容会爆」只看互动**数**）。问价的人和点题的
人是两拨人，但都不是点赞的人 —— 拿留言反推爆款规律仍然是错的。

**回归护栏**：`scripts/sino-template-references.unit.test.ts` 更新
`评论只读来判需求 / 获客` 一组断言（70 tests 全绿），并钉住「唯一用途是找意向客户」
不许再出现。

**残留**：只做了文档闭合。真跑验证（采集到一条 `intent=topic` 的 benchmark 线索 → 当轮
落成 `source=benchmark` 选题）需要 App 运行 + 抖音登录态，本机不可达。
---

## 阶段 4 · Produce（制作）

### G3 · 合规审查的位置 ✅

抽成 `ops-produce/references/compliance-gate.md`（**唯一一份规则**），
`publish-gates.md` §二 改为指向它，只留发布前才做得到的部分
（画面本身：首帧 / 封面实际渲染的字 / 字幕 / 实际用了哪一批素材）。

三个决定：① 放 `ops-produce/references/`（生产侧更早用到）。
② **跑两次**：plan 确认前 + 发布前。③ 第一次在**花钱之前**。

**当时的断点**：合规关只在发布前。一条违规脚本会先走完整个制作（含付费视频生成）才被拦下 ——
位置不同，差一整条视频的钱。

### G4 · 合规不通过「自动改直到通过」 ✅

自改循环写进 `compliance-gate.md` + `ops-produce/SKILL.md`「合规关跑两次」：
**最多 3 轮**，改完重跑整关（改 A 处常带出 B 处）；第 2 轮卡的是**不同**项 → 回 plan 重想。
3 轮不过 → 停、报人，带三样（哪条规则 / 试过什么改法 / 还剩哪一句）。

到上限的三个兜底**由人定**：放弃 / 换形态（必写 `--downgrade-note`）/ 人工改写后重跑。
明文禁止「删掉不过的项假装通过」。不新建 `ops-compliance` skill ——
规则是一份文件，循环是一段流程，再开一个 skill 只多一层调用。

### G5 · AIGC 平台生成通道 ✅

**原本的断点**：`ops-produce` 第 4 步只写「确认后再生成；默认出带音画成片」，
没说拿什么生成、真实物料怎么进去。Agent 走到这一步会自己编一个做法。

**第一版（`2ef14e25`）**：写成 `ops-produce/references/generation-channels.md`，四个决定：

1. **软绑**：写「先看这个会话里真的有哪个工具」，列表供对照，不硬绑 —— MCP 是否可用取决于 session 配置。
2. 参考图**必须真的传进去**（`images[]` + prompt 里 `<Picture 1>` 指回），不能只在 prompt 描写。
3. 工具缺 / 报错 → 报人；**降级只能由人决定**，且要写 `--downgrade-note`。
4. `gemini-image` 的 `edit_image` **不能**当参考图通道（只接受自己生成的 `contextId`），明文标注。

**第二版（`c4e92341`）**：接上第二条通道 video-canvas（用户自建的 HTTP 生成平台）。

- 新增 `references/video-canvas.mjs`，六个子命令 `login / models / upload / create / poll / download`。
  为什么是脚本而不是文档里一段段 curl：解析 JSON 要 `jq`，Windows 默认没有 ——
  写 `curl | jq` 就是在依赖用户系统装的运行时，踩项目红线。内置 Node 一定有。
  （该脚本已于 2026-12-13 退役：`hamuna vc` 接管了同一件事，这条只留作当时的判断记录。）
- 产物形状改成诚实版本：**一次生成 = 一个文件，没有拼接能力**（平台不对外给 compose，
  本机没 ffmpeg）。只有 `prompt_format` 是 `seedance` / `h3` 的模型能在一个 prompt 里写完整分镜序列。
- 音轨：接口不单独说，模型不一定出 → 拿不准按默片报，不许写「带音画成片」。
- 四处静默失败点写死在文档里并由测试钉住：素材要**数字 id** 不是路径；
  `Idempotency-Key` 不给就退回时间戳 = 重试双扣费；
  `capabilities.params` 只认 `open: true` 的（`open: false` 静默取默认值）；
  `outputs[].url` 可能是相对路径 `/files/...`，直接 `fetch` 会抛 `Failed to parse URL`。

### G5c · 第二条出片通道：代码渲染 ✅（2026-12-04；2026-12-09 换道）

**2026-12-09 换道：lemo → huashu-art-motion。** 用户拍板移除 lemo，代码渲染这一档改由随 App 的
`huashu-art-motion` skill 承担。通道定位不变（非商业 `video_clip`，不花积分），换的是实现：

| 层 | 现在的落点 |
|---|---|
| skill | `bundled-skills/huashu-art-motion/`（进 Git，system skill，seed 到 `~/.hamuna/skills/`） |
| Python / Chromium | 「媒体运行时」按需下载（`~/.hamuna/runtimes/media/<ver>/`，`scripts/media-runtime/`），**不进安装包**（NSIS 2GB 墙） |
| 环境注入 | `agent-session.ts` 注入 `MEDIA_RUNTIME_HOME` / `MEDIA_PYTHON` / `PLAYWRIGHT_BROWSERS_PATH` / `PLAYWRIGHT_CHROME` |
| 路由 | `generation-channels.md` §〇 / §0.1 / §0.3 |
| 画幅 | `formAspect` → `render.py --width/--height`（`9:16`→1080×1920、`1:1`→1080×1080、`16:9`→1920×1080） |

**许可证结论变了**：huashu-art-motion 是 MIT，原「CC-BY-NC-4.0，商业内容即侵权」的门禁不存在。
商业 / 非商业的分流保留，理由改成产物本身：带货片要真实产品画面，代码渲染交不出。
**下面 2026-12-04 的记录保留原样** —— 那是当时的事实，不是现在的状态。


**断点**：媒体中心只会「生成看起来像实拍的画面」。知识讲解 / 数据 / 科普 / 风格化概念片
没有一条能走的路，`video_clip` 因此被硬关掉（文档写「暂不支持」，面板撤掉选项）——
关掉是对的，但等于承认这一类选题做不了。

**落点**：随包 `lemomo-ai/lemo-opuscar`（headless Chrome 逐帧渲染 + ffmpeg 编码，99 个风格包）。

| 层 | 落点 |
|---|---|
| 插件适配层 | `bundled-plugins/lemo-opuscar/`（进 Git） |
| 运行时暂存 | `src-tauri/resources/lemo/`（gitignore，构建期由 `scripts/prepare_lemo_runtime.mjs` 准备） |
| 用户目录 | `~/.hamuna/lemo/`（sidecar 启动时后台建，可写；包内那份只读，见 `docs/bundled-lemo.md`） |
| 插件注册 | `src/server/plugins/bundled-seed.ts`（照 `mcp-bundled-seed.ts` 的 merge 契约） |
| 运行时定位 | `src/server/lemo/runtime.ts` + `agent-session.ts` 注入 `LEMO_OPUSCAR_HOME` / `PLAYWRIGHT_CHROME` |
| 路由 | `ops-produce/references/generation-channels.md` §〇 |
| `video_clip` | `ops-produce/SKILL.md` + `05-OPS.md` + `OpsForms.tsx` 重新打开 |

**路由靠 ops-produce 显式表，不靠收窄插件 description。** 判断顺序写死：
① 画面里有没有必须保持原样的真实产品实拍 → 有就走媒体中心（lemo 画不出真实产品）；
② 没有、且是「讲清楚一件事」→ lemo；③ 用真实档案影像剪一支 → lemo 的 Edit & Documentary。
用户裁决过：插件保持全局默认启用、上游 description 原样，争用靠这张表消解。

**画幅不新增推断**：`formAspect` → `--size`（`9:16`→`1080x1920` / `1:1`→`1080x1080` /
`16:9`→`1920x1080`）。lemo 的 `takeSize()` 原生收任意偶数宽高，不需要转码。

**NC 限制如实写明没有机械约束**：lemo 的风格与指南是 CC-BY-NC-4.0，台账没有商业字段，
判断依据只有 `note` / `brief`，拿不准问人。文档里**不许**写成「已强制」。

**已验证（2026-12-04，Linux x64）**：

- 构建期 `prepare_lemo_runtime.mjs` 跑通并幂等（第二遍 0.2s）；产物 `library 63M / chromium 214M
  / python 334M / wheels 65M`。
- `ensureLemoRuntime()` 首次建 9.9s（拷贝 20MB 库 + 建 venv 装 9 个 wheel），第二遍 0.00s 复用。
- 从 `~/.hamuna/lemo/library` 端到端出片：`1080x1920` 与 `1920x1080` 各一支 3s h264，`ffprobe`
  确认宽高正确 —— 横竖屏不需要转码。
- 插件 seed：临时 HOME 下首次写入 `lemo-opuscar@bundled` + `enabledPlugins=true`，第二遍无写入。
- 卸载守卫：`uninstallPlugin('lemo-opuscar@bundled')` 抛 `BUNDLED_PLUGIN`，目录不变；
  单测 `src/server/plugins/store.uninstall-guard.unit.test.ts` 三条（`builtin` 标记 / 剥掉标记后按
  路径兜底 / 普通插件照常能卸）。
- **全局启用 ≠ 会话启用**（本轮补的第二个洞）：`getDefaultEnabledPluginIdsForWorkspace` 原来对
  「Agent 没选过」返回 `[]`，而 `getEnabledPluginSdkConfigs([])` 把一切都过滤掉 —— 结果是
  设置页显示「已启用」，SDK 会话里一个插件都没注入。改成 `undefined`（没选过）回落到全局可见
  列表，显式 `[]`（用户全关了）仍然尊重。单测见 `workspace-path-identity.unit.test.ts`。

**语音档补全（2026-12-04 第二轮）**：首轮只装 `requirements.txt` 核心档，`tts.py` /
`tts_zh.py` / `asr_check.py` 三个 import 全失败 —— `video_clip` 只能出默片，旁白和字幕时间
都拿不到。补的是三件事：

1. `prepare_lemo_runtime.mjs` 同时装 `requirements.txt` + `requirements-voice.txt`，并且
   **必须带上 `requirements-music.txt`**：`core/audio/pluck.py` 顶层就
   `from numba import njit`，缺配乐档等于「能出画面但配不出乐」。pip 的 `--platform` 改成
   **每个 triple 一族 tag 的列表**：语音档的 `onnxruntime` / `ctranslate2` / `av` 只发
   `manylinux_2_27`+ / `macosx_13_0`+，单个旧 tag 会 `ResolutionImpossible`；而多族 tag 混写
   会在 macOS 目录里落下 `win_amd64` 的 wheel。macOS 用 `macosx_14_0_*` 对齐
   `tauri.conf.json::minimumSystemVersion`。
2. Kokoro 模型（`voice.tar`，337MB，不是 pip 包）从 `tools/assets.json` 的 `packs.voice`
   取 SHA-256 下载，只留 `kokoro-v1.0.onnx` + `voices-v1.0.bin` 两个文件。
3. `runtime.ts` 三档一起装；模型不进用户目录拷贝，和 `node_modules` 一样 symlink 到包内
   只读副本（Windows 退化为硬链接）。幂等戳加 `voiceTier` + `requirements` 字段 —— 首轮那种
   只有核心档的 `~/.hamuna/lemo`，以及依赖档清单改过之后的老暂存目录，都会被判不通过、
   自动重建一次。

**验证（Linux x64）**：离线 wheelhouse 49 个 / 238M，`--no-index` 建 venv 后
`kokoro_onnx` / `edge_tts` / `faster_whisper` 三个 import 全通；`tts.py` 中文与英文各出一组
wav，`asr_check.py` 对英文逐词全过、对中文相似度 ≥0.875（模型听错同音字，属预期，
用 `asr` 字段声明）；`ensureLemoRuntime` 加语音档后首次 16.1s、第二遍 0.0s 复用；
从核心档旧 stamp 升级会重建。

**剩余风险（不假装解决）**：`asr_check.py` 的 Whisper 模型仍是唯一需要联网的一环
（`small` ≈480MB，首次运行从 HuggingFace 下；国内设 `HF_ENDPOINT=https://hf-mirror.com`，
或 `--model <本地目录>`）。不随包的理由：它是唯一一个**只用一次、且能离线替代**的资产，
塞进包里等于每平台再加 480MB；SKILL.md 已写明失败时的两条绕法。
mino / IM / 定时任务的会话里，用户说「做个视频」时 lemo 的 skill 仍会与别的技能竞争；
上游 description 很长，会给所有会话加 prompt 税。
Windows 上 `mux.sh` 要 `sh`，真机未验，不通时退化为「lemo 通道不可用」而非错误产物。
macOS 公证未验（本机是 Linux），`build_macos.sh` 已扩展重签 `chromium/` + `python/`。
**Linux 上带旁白的成片也出不来**：`mux.sh` 硬校验 ffmpeg ≥7，而随包那份被 append 在
`/usr/bin` 之后，解析到系统的 6.1。无声片不受影响。详见 G19 残留 #3。

### G5d · 通道从「MCP 兜底」收敛为「各形态一条专属通道」 ✅（2026-12-04）

**当时的断点**：`generation-channels.md` §一 把 MCP 生成工具写成媒体中心的兜底 ——
媒体中心没连就回落到它。这条兜底本身有三个问题：

1. **计费口径分裂**：媒体中心按张 / 按秒扣积分，面板上看得见；MCP 工具费用跑到别处，
   同一批内容一半账单在这里一半在那里。
2. **产物落点不同**：MCP 工具写它自己的输出目录，和 `$VC download --out ops/assets/...`
   不是一条路，§五 的「产物落盘」对它不成立。
3. **它和 lemo 抢 `video_aigc`**：§〇 原来写「知识讲解 / 数据 / 科普 / 风格化概念片走 lemo」，
   而 `form` 是人定的授权凭据（`05-OPS.md`），不是按题材挑工具。两套判据并存 → Agent 可能
   拿着 `video_aigc` 去走 lemo，产出一支风格完全不同的片子。

**决定**：通道与 `form` 一一绑定，没有第二条候选。

| `form` | 通道 |
|---|---|
| `image_text` / `image_only` | 媒体中心 `--kind image` |
| `video_aigc` | 媒体中心视频，**唯一** |
| `video_clip` | lemo，**唯一** |

未连接 / 库不在时**停下报人**，不换通道、不降级。

**落点**：`generation-channels.md` §〇（重写为形态→通道表）、§一（删 MCP 兜底整节）、
§二（删 MCP 参考图段）、§四（失败路径改成「报人并停」）；`ops-produce/SKILL.md`
`video_aigc` 段删掉「走 lemo 更对」整段；sino `CLAUDE.md` 两段合并为一条。

**保留的**：`edge-tts` 仍是唯一的配音来源（`generation-channels.md` §3.7 提到「没有混音
通道」），但它不在生成通道里，不受这条收敛影响。**注意**：原文 §一 的 MCP 三档表把
`edge-tts` 和 `gemini-image` 一起列在兜底里，删表时两者一并消失；`edge-tts` 的用法
本文件本来就没教（只说「合不进 mp4」），不需要补。

### G5e · 形态可以交给 Agent 定；封面文字改本地合成 ✅（2026-12-04）

**断点一：形态卡在一道人手上。**

`form` / `formAspect` 是付费授权凭据，store 只让人那扇门写。这在「用户每次都盯着」时是对的，
但用户的实际要求是「让 Agent 自己判断填写，不要人参与」—— 于是每一轮都卡在
「先在面板上选形态」，`ops-produce` 根本进不去。

**决定**：加一个全局设置项 `ops.agentMaySetForm`（设置 → 发布授权 → 运营），
形状和 `socialAccounts.*.autoPublish` 一模一样：缺省关，开了这台机器上所有工作区都算。

- 为什么放**全局**而不是台账：它的含义是「这台机器允不允许 Agent 自己花钱定形态」，
  和工作区无关。放台账里，用户在 A 工作区授权过，B 工作区又得再来一遍。
- 为什么和 `form` 的「授权凭据」定位不冲突：授权凭据的意思是**谁在授权**，不是
  「永远只有人」。开关就是人给出的常驻授权，比每条点一次更接近真实意愿。
- 为什么不开时不换个写法绕：Rust 侧 gate 在 `upsert_topic` 里，报错里写明「only the user
  can set…」。绕过它（先建无 `form` 的选题再 update）等于把授权作废。

**断点二：封面文字交给图片模型写。**

图片模型画中文几乎必然错字、缺笔画、糊成一团，而且是一次性付费生成 —— 错了只能重花一次。
`visual-director.md` 原来只写「用 SVG 叠字」，没有脚本，每轮手写一套 px，换画幅就崩。

**决定**：底图**不含任何字**（prompt 硬要求），文字由本机 sharp 叠。

- 新脚本 `ops-produce/references/cover-text.mjs`：字号按短边 6.5% 算，三个画幅同一份命令；
  描边颜色按字色相对亮度**反向**取（白字配亮描边、黑字配暗描边）。6.5% 是实测值，4.5%
  在手机缩略图上要凝神才认。
- `cover-base.png` 留着：换文案重叠不花第二次积分。
- `generation-channels.md` §3.8 是完整命令，`visual-director.md` §五 指过去，不重复写。

**断点三：通道判据还是「形态决定」，但形态现在可以由 Agent 定。**

Agent 能自己定形态之后，「形态决定通道」退化成同义反复 —— 它想用 lemo 就定个 `video_clip`。
所以判据换成**内容是不是商业内容**：商业视频只走媒体中心（lemo 是 CC-BY-NC-4.0，
商业内容用它就是侵权），非商业视频只走 lemo（媒体中心按秒扣积分，做纯讲解既贵又画不像）。
图片另说：`image_text` / `image_only` 只有媒体中心一条，与商业性无关 —— lemo 只出视频。
`form` 和题材对不上 → 停下报人，既不许自己改形态，也不许硬按 `form` 走。

**落点**：`src-tauri/src/ops_store.rs`（`upsert_topic` 加 `agent_form_grant` 参数、新增
`agent_may_set_form()` 与 `upsert_item_with_grant`，两个测试分别钉住有 / 无授权）；
`src-tauri/src/config_io.rs`（`read_agent_may_set_form`）；`src/shared/config-types.ts`
（`AppConfig.ops`）；`PublishAuthorizationSection.tsx`（第三个开关，抽 `GrantRow` 复用）；
两个 locale 的 `settings.json`；`generation-channels.md` §〇 + §3.8；`visual-director.md` §五；
`ops-produce/SKILL.md`（形态门禁 + `video_aigc` 通道理由 + 封面合成）；
`agent-templates/sino/CLAUDE.md`；`.claude/rules/05-OPS.md`；
`scripts/sino-template-references.unit.test.ts`（新增商业性轴与封面合成的断言）。

**没解决的**：商业性只能从 `topic.note` / `direction.brief` 判，台账里没有这个字段，
**没有机械约束**，拿不准只能问人。

### G5f · 图文没有设计系统，出的还是「一张 AI 图」 ✅（2026-12-04）

**断点一：`image_text` 指向媒体中心生图，出的不是图文。**

G5d 把通道收敛成「形态 → 通道」，表里 `image_text` / `image_only` 一行写的是媒体中心
`--kind image`。那个动词出的是**一张生成画面**，文字得靠 prompt 让模型写 —— 中文必然糊。
用户要的是「漂亮的多图拼接 + 文字显示在图上」，那是排版产物，不是绘画产物。

**决定**：图文不出「正常 AI 图」。交付物是**有设计感的多图卡片**，文字和版式是主体，
画面是配料。设计权威 = `huashu-design`（MIT，随包进 `bundled-skills/`）。

- 排版（网格、字阶、色彩、留白）走 huashu 的小红书模块，**不花积分**。
- 真实画面（产品图、门店、实拍）从 `ops/materials/` 取；纯氛围 / 纹理 / 图解本来就用
  CSS + SVG 画，不进模型。
- **AI 生图只在缺一张必须有的真实画面时补，且必须带参考图**；生成的画面里不许有字。

**断点二：huashu 的 Python 渲染器在这个 App 里跑不了。**

`xhs_render.py` / `polish.py` / `design_lint.py` 都要 Python 版 playwright，随包 lemo venv
里没有。但 App **已经随包带了** playwright-core + chromium（`agent-session.ts` 无条件注入
`PLAYWRIGHT_CHROME` / `LEMO_OPUSCAR_HOME`），所以移植一个 Node 版渲染器，零新增依赖。

**决定**：新增 `bundled-skills/huashu-design/scripts/xhs_render.mjs`，是 `xhs_render.py`
的移植。保留它全部硬检查（字号底线 / 字出页面 / 长卷跨缝 / 字压字），✗ 即 exit 1。

**断点三：画布写死 3:4，和 ops 的三档画幅对不上。**

huashu 小红书规范是 1242×1660（≈3:4），ops 是 `9:16` / `1:1` / `16:9`。写死 3:4 意味着
每个模板都要同步维护两份尺寸，或者出图永远是错的画幅。

**决定**：**画布由 HTML 决定**，渲染器不写死。`.xhs-page` 写成 1080×1920 就出 9:16，
写成 1242×1660 就出 3:4。单张按自身 `getBoundingClientRect()` 截图；只有长卷
（`.xhs-strip`，横向 1242×N 排的）推不出页宽，才用 `--width`（默认 1242）。

字号底线按 1242 宽定义（正文 42px / 标签 32px），**按实际画布宽等比换算** —— 否则
1080 宽的画布会拿 1242 的尺子放过偏小的字。

画幅映射（写进 `generation-channels.md` §3.9，仍然只认 `topic.formAspect`）：

| `formAspect` | 画布 | 换算后的底线（正文 / 标签） |
|---|---|---|
| `9:16` | 1080×1920 | 36 / 28 |
| `1:1` | 1080×1080 | 36 / 28 |
| `16:9` | 1920×1080 | 58 / 44 |

**断点四：形态分配没有输入，Agent 只能猜视频占比。**

「除了视频，其余都做图文」这条规则成立的前提是**知道一周有几条视频**，而 cadence
那一格只写了「一周几条」，没写其中视频几条。Agent 遇到这个空格只能自己补一个
「合理的」比例 —— 用户没说，那就是编的。

**决定**：冷启动追问「一周几条视频」，写进 `direction.cadence`。**没填按零条视频算，全做图文**；
用户说「都行」也按零条算，并在汇报里说一句。视频内部再按商业性分通道（G5d 的判据不变）。

**落点**：

- `bundled-skills/huashu-design/`（新增，随包 skill，含 `xhs_render.mjs` 移植）
- `src/shared/systemSkills.ts` + `src-tauri/src/commands.rs`：`SYSTEM_SKILLS_VERSION` 105 → 106。
  **必须两边逐字相等**，只 bump 一边 = 所有 managed workflow 的派发被整批拒掉；Rust 侧注释写明了
  「106 为什么是 106」（新 skill 不 bump 就不会 seed 到已安装的机器）。
- `agent-templates/sino/.claude/skills/ops-produce/references/generation-channels.md`：§〇 表
  `image_text` / `image_only` 一行改向 huashu；新增 §3.9（要什么→走哪、画布映射、出图命令、
  素材来源四条、AI 生图三条限制、设计纪律、huashu 里跑不了的脚本清单）。
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md`：图文段从 3 步改 7 步，
  开头点明「交付物是有设计感的多图卡片，不是「正常 AI 图」」。
- `agent-templates/sino/.claude/rules/03-USER.md` §6：cadence 加「其中视频几条」一格。
- `agent-templates/sino/.claude/skills/ops-direction/SKILL.md` 第 4 步、
  `references/pillar-and-cadence.md`：冷启动必须问视频占比，没填按零条算。
- `scripts/sino-template-references.unit.test.ts`：加两个用例钉住通道文案与画布不写死
  （断言 `xhs_render.mjs` 里不再有 `const W = 1242` / `const H = 1660`）。

**没解决的**：

- **三方向门在无人值守会话里跑不动。**

  - **视频画风 ✅ 已闭合（2026-12-09）。** huashu-art-motion 的三方向硬门原文只约束「新的
    角色诠释或风格方向」，从既有语法 / 风格卡清单里挑不会触发它。Sino 侧把「挑两三个给人选」
    换成自主判定：语法优先、风格卡默认空、研究配方（38–55）默认禁用（启用必须在
    `styleRationale` 写明实做卡为何都不行、且只按单场景验证过）、不发明新方向（清单里没有
    贴题的就停下报人）。落点：`ops-produce/references/generation-channels.md` §0.1 / §0.3、
    `ops-produce/SKILL.md`（video_clip 第 2 步 + plan schema 的 `styleRationale`）、
    `scripts/sino-template-references.unit.test.ts` 的「画风自己定」用例。
  - **图文版式方向 ✅ 已闭合（2026-12-09）。** huashu-design 的三方向门要求三个不同范式的
    封面并排给人挑。Sino 侧保留「三个候选必须落在不同气质」的实质，去掉并排图和等待：三个
    候选按题材契合 × 素材可用度 × 还原度打分自选，只渲染选中的那个，另两个的理由进 plan 的
    `styleRationale`。同分用 `date +%S` 走 huashu 的秒数轮盘兜底，抵消模型偏安静极简的
    确定性偏差。落点：`ops-produce/references/generation-channels.md` §3.9（三方向纪律 +
    「选题 → 范式」八行表 + 打分规则）、`ops-produce/SKILL.md`（图文第 3 步 + plan schema 的
    `paradigm` / `styleRationale`）、`scripts/sino-template-references.unit.test.ts` 的
    「图文版式自己定」用例（逐字核对八个范式名与 `design-styles.md` 一致）。
- **huashu 自己的 `SKILL.md` 没裁剪。** 它仍写 `$HD` 相对路径和 `polish.py` / `design_lint.py`
  等在本 App 里跑不了的脚本。sino 侧 §3.9 已声明哪些能用哪些不能用，但直接读 huashu SKILL.md
  的会话会被误导。
- **`xhs_render.mjs` 的硬检查是 JS 内联的**，和 Python 版是两份实现，上游改规则时不会自动同步。

### G23 · 出站敏感信息没有闸门 ✅（2026-12-06）

**当时的断点**：合规关只查「这条内容会不会被平台处理」——违禁词、极限词、医疗功效。
没有任何一处查「这条内容会不会把我们自己的东西泄出去」。文案是模型写的，而模型读过
system prompt、工作区路径、环境变量名；它把这些写进标题或正文时，发布就是一次收不回来
的外泄，两道人工读的闸却只关心读者会不会举报。

**为什么不是「在 prompt 里叮嘱别泄露」**：模型漏一次就失效一次，代价不可逆（平台已发出，
可能已被抓取）。规则得是机械的、能重跑的、有退出码的。

**为什么规则按本项目重写而不是搬 Easel**：Easel 那份拦的是小红书的内部域名和它自己的内网
地址，和我们的秘密集合几乎不相交。真正会从 sino 漏出去的是 `sk-ant-` / `sk-proj-` 开头的
key、`ANTHROPIC_*` / `HAMUNA_*` 这类环境变量名、`~/.hamuna/...` 这条本机路径、
`127.0.0.1:<port>` 与 `api.anthropic.com`。

**落点**：

- 新脚本 `ops-produce/references/content-guard.mjs`，纯 Node stdlib，三种入参
  （`--text` / `--file` / 位置参数 / stdin）。BLOCK 命中退 7，WARN 只打印退 0；命中值打码，
  报告里不回显原文。
- BLOCK 五类：api-key / env-name / internal-path / internal-host / proxy-ip。WARN 一类：
  AI 措辞（「由 AI 生成」「Claude」「大模型」「system prompt」）。WARN 误伤代价低，宁可宽。
- **搬进 Easel 那条踩坑注释**：私网 IP 的三段前缀必须分开写段数，共享 `{2,3}` 会让
  `macOS 10.15.7`、semver `10.3.2` 命中 BLOCK，把一条正常文案硬拦下来。
- 挂两处、共用一份规则：`ops-produce/SKILL.md` 的合规关（plan 确认前，花钱之前）、
  `ops-publish/SKILL.md` §二（发布前，查画面里实际渲染的字）。`compliance-gate.md`
  顶部只留一句指向，不写第二套规则。
- 测试 `scripts/sino-content-guard.unit.test.ts` 用 `execFile` 跑真脚本而不是抄一份逻辑，
  钉住 BLOCK 退出码、WARN 不拦、`10.15.7` / `10.3.2` 零命中、打码后不回显原文。

### G24 · 制作失败没有落点：未知态只能重试或假装成功 ✅（2026-12-06）

**当时的断点**：素材状态机只有 `draft → ready → published / unverified`。制作阶段失败时
Agent 只有两个选：留在 `draft`（面板显示还在做，下一轮会再提交一遍，重复扣费），或者写
`ready`（把一条没有成品的素材放进发布池）。这一档缺失还顺带污染三处统计 —— `assetSlot()`
的兜底 `return 'draft'` 把失败件记成草稿，`doneThisWeek` 只排除 `draft` 于是失败件被算作
「本周完成」，`notPublished` 把失败件算进「制作中」。

**为什么发布失败不写 `failed`**：发布已经在平台边界上。写 `failed` 等于把一条「可能已经
发出去了」的素材挪回「可以再发一次」，正好绕过 `unverified` 那道防双发闸。按钮点不动留在
`ready`，点了但没有判词写 `unverified`。这条分流不是新规则 —— `05-OPS.md` 和
`HEARTBEAT.md` 早就在描述它，缺的只是一个能承接制作失败的状态值。

**落点**：

- `src/shared/ops.ts` 的 `OpsAssetStatus` 加 `'failed'`；Rust `ops_store.rs` 枚举加
  `Failed`（`serde(rename_all = "lowercase")` 自动得到 `"failed"`），parity 测试列表同步。
- `ops-derive.ts`：`OpsAssetSlot` 加 `'failed'` 并排在 `draft` 之后（失败件是「做不成」，
  不是「还没做」）；`assetSlot()` 在兜底之前判 `failed`；`doneThisWeek` 改成白名单，
  只有 `ready` / `published` / `unverified` 算完成；`notPublished` 排除 `failed`；
  `drafts` / `producing` 仍只数 `draft`。
- i18n 中英两份补 `ops.dist.assetStatus.failed`。这条是动态模板 key
  （`t(\`ops.dist.assetStatus.${key}\`)`），`resourceParity` 的字面量扫描抓不到，漏了会
  直接渲染出原始 key。
- `ops-produce/SKILL.md` 新增「生成结果未知」节：poll 超时 / 网络断 / 回调没回来一律写
  `failed`，`note` 留原始错误，**不许自动重新提交**（重复扣费），重试要人点头；人要重试时
  先把状态显式改回 `draft`。同节写明边界：这一节只管生成任务，`browser publish` 的失败
  按发布纪律走。
- `05-OPS.md` 状态机加 `draft → failed`，「素材状态只有四个值」改成五个，并在同一处写清
  两个阶段的失败为什么不能共用一档。

### 2026-12-14 · 增量：`aigc-video` 风格路由进模板

**当时的断点**：带货 AIGC 视频有三种固定风格（口播 / 外星人科普 / 古代荒诞），
三份规范写得挺全，但**只躺在运行期 sino 工作区的 `.claude/skills/aigc-video/` 里** ——
那是某个工作区的私有目录，不是模板：新建的工作区拿不到，换台机器也看不到，
而模板里没有任何东西记录「这些规范存在过」。

另一半断点：`ops-produce` 的 `video_aigc` 段里**没有任何风格路由**。Agent 拿到
「做一条带货视频」，不知道有风格规范可查 —— 它会自己编一套分镜、编一套台词格式。
而这个段的台词格式恰恰是最容易翻车的地方（用户两次纠正过：台词写进「配音 / 字幕」列，
模型就演成旁白）。

**决定**：规范进模板（`agent-templates/sino/.claude/skills/aigc-video/`），
`ops-produce` 的 `video_aigc` 第 2 步改成「风格先行，脚本在后」。

**口播那份不抄** —— 判据的权威是随包 skill `marketing-ad-skill`
（`bundled-skills/marketing-ad-skill/`，口播的主播脸谱 / 5 维跨镜恒定 / 12s 4 段式 /
10 块 prompt 编译 / 硬负向都在那），模板里只留**指针 + sino 侧的接法**：
落盘归属换成 `ops/assets/<assetId>/`（随包 skill 那套是 `market-workspace/<project-name>/`
加 `project.json`，那是它自己流水线的形状）、plan 按 `ops-produce` 的 `video_aigc` schema、
通道入口仍归 `generation-channels.md` §三。抄一份就多一个会过期的地方 ——
上游改了判据，模板那份不会跟着改，Agent 读到哪份取决于它先打开哪个文件。
这与本仓已有的「合规规则只有一份」「热点判据只有一份」是同一条红线。

**落点**：

| 文件 | 改了什么 |
|---|---|
| `agent-templates/sino/.claude/skills/aigc-video/SKILL.md` | 风格路由表（三种风格各指一份规范）+ 通用 SOP + 分段契约 + 硬门控 + `hamuna vc` 速查 + **写进 plan 的形状**（`video_aigc` schema；风格名不另立字段，体现在每段 `prompt` 的锚点里）+ 落盘结构 + 扩展新风格的 7 节契约 + 自检 |
| `agent-templates/sino/.claude/skills/aigc-video/references/style-alien-science.md` | 外星人科普带货规范（7 条基因 / 段映射 / 台词规则 / 两个视觉模式 / 防崩硬锁 / 自检），出处标「用户沉淀」 |
| `agent-templates/sino/.claude/skills/aigc-video/references/style-ancient-absurd.md` | 古代荒诞带货规范（商品陈列 / 7 条喜剧基因 / 模式 A–H / 六阶段节拍 / 双视角 / 防崩硬锁 / 输出工作流 A–D / 自检），出处标「用户沉淀」 |
| `agent-templates/sino/.claude/skills/aigc-video/references/style-talking-head.md` | **薄契约，不抄判据**：权威指向随包 skill `marketing-ad-skill`；只写 sino 侧的接法（落盘换成 `ops/assets/<assetId>/`、plan 按 `video_aigc` schema、通道归 `generation-channels.md` §三、合规关照跑）+ 与通用契约的两条差异（段长 / 台词承载） |
| `agent-templates/sino/.claude/skills/ops-produce/SKILL.md` | `video_aigc` 第 2 步改成「风格先行，脚本在后」：先读 `../aigc-video/SKILL.md` 定风格，再按它指的那份规范出分镜；明写风格名不另立 plan 字段 |
| `agent-templates/sino/CLAUDE.md` | skills 树加 `aigc-video/`（被 `ops-produce` 调用的能力，也是 skill） |
| `scripts/sino-template-references.unit.test.ts` | 出处登记册加第 7 个上游（随包 skill `marketing-ad-skill`）；skills 树测试改成**截断到 skills 段**（否则 `ops/` 里的 `materials/` `assets/` `refs/` 长得跟 skill 目录一样，会被当成 skill）+ 不再限定 `ops-` 前缀；新增三条断言（风格路由在模板里且被 produce 指向 / 三份规范都在 / **口播判据只有一份**：模板里那份是指针不是副本） |

**为什么模板同步不用改代码**：`sync_template_files` 按目录树遍历，新增 skill 目录自动下发。
运行期已有的同名副本会走「内容不同 → 先备份再覆盖」那条分支（模板从没发过这些路径，
`previous.files` 里没有记录 → 不算用户改动），旧副本进备份目录，不需要人工删。

**残留 / 未验**：

- **真跑没做。** 三种风格都没在真工作区跑过一轮 —— 段切分、台词格式、拼接接缝
  只在契约层面成立。要验就是走一遍 `video_aigc`：出 plan → 生成 → `media concat` → 抽帧。
- **外星人规范有两处表格在原稿里就缺**（默认参数表、品类 → 科普可视化适配表）。
  规范里按原样标注保留、**没补编** —— 补编等于我替产品拥有者写创意规范。要补得原稿给。
- **古代风格的双视角默认出两版（6 段）**，成本不低。规范里写明「默认只生成用户选的那一版」，
  但「用户选了哪一版」这件事在 plan 里没有字段（schema 不许加），只能落在 `prompt` 里。

### 2026-12-14 · 增量：自定义脑洞创意（第四种风格）

**当时的断点**：用户给了第四种风格「自定义脑洞创意」的原始规范 —— 那是一份
**短剧剧本写作规范**（财富逆袭 / 情感满足 / 能力提升 / 命运改写），有三处和
`video_aigc` 的既有契约冲突，原样搬进来会静默破坏它们。

**决定（三处改写，均已向用户确认）**：

| 原始规范 | sino 里的写法 | 不这样改会怎样 |
|---|---|---|
| 纯短剧，无商品 | **仍然带货**：商品必须是爽点或反转的核心载体；保留 `aigc-video` §4 商品可见性 / 真实产品参照硬门控 | 这一档在 `video_aigc` 里是商业内容；没商品等于纯短剧，离开带货通道 |
| 每集 450-550 字 | **一集 = 一条 30s 视频 ≈ 90-120 字**（起号期上限）；450-550 字只是差异表里的原值记录 | 450-550 字念 2-3 分钟，与「起号期视频 15-30 秒是硬上限」差一个量级 |
| 开场白「朋友，准备好…」+ 逐轮等确认 | **不问候套话**；有人在场给 2-3 个脑洞备选等人挑、出大纲 plan 等人确认；**无人值守自审两道门直接过** | SOUL.md 不许套话；无人值守轮次等不到回答会卡死 |

**落点**：

| 文件 | 改了什么 |
|---|---|
| `agent-templates/sino/.claude/skills/aigc-video/references/style-brainhole.md` | 新增：自定义脑洞创意带货规范（三条差异表 / 7 条创作基因 / 30s=3×10s 段映射 / 台词规则 / 有人与无人值守两档 / 防崩硬锁 / 自检），出处标「用户沉淀」 |
| `agent-templates/sino/.claude/skills/aigc-video/SKILL.md` | 路由表加第四行；frontmatter 触发词加「自定义脑洞 / 脑洞创意 / 脑洞短剧 / 脑洞带货」；风格反问句补上第四种 |
| `scripts/sino-template-references.unit.test.ts` | 路由测试循环加 `style-brainhole.md`；钉死清单加该文件；新增一条断言（仍然带货 / 30s 与 90-120 字 / 开场白不许回来 / 无人值守自审 / 路由指得到） |

**残留 / 未验**：

- 同样**没真跑过**一轮脑洞创意的 `video_aigc`。
- 「人物小传」在 `video_aigc` plan schema 里没有字段，按既有规矩落在 plan 前的创意摘要里，
  不进 `steps`。

### 2026-12-14 · 增量：带货片先分析商品优势，卖点长进剧情与场景

**当时的断点**：用户提问「带货要先分析商品优势和特性，然后把优势和特性融合到剧情和场景中，
目前是否有考虑到」。核查结论：**没考虑到**。四种带货风格（口播 / 外星人科普 / 古代荒诞 /
自定义脑洞）里都没有这一步 ——

- 古代荒诞：有「商品陈列」的视觉要求，但卖什么完全由人指定，没有分析优势，
  「整条街震惊」是通用反应，与商品哪个优点无关；
- 外星人科普：「卖点」只作为可选输入出现，剧情由固定 7 条基因驱动，与商品无关；
- 自定义脑洞：写了「商品是发动机」，但没写怎么从商品特性推出爽点；
- 口播：随包 skill 的 4 段式有「产品证明 / 反馈」，同样没有商品优势分析这一步。

**缺这一步的失败是静默的**：片子看着有剧情、有冲突、有商品，商品却只是道具 ——
卖点与剧情之间没有因果，观众看完记不住这货好在哪。

**决定**：加在**通用层**（`aigc-video/SKILL.md` §2），四份风格共用，不各写一遍
（各写一遍 = 四份会漂的副本）。顺序：**商品优势 → 风格 → 脚本**，
卖点没定就挑风格等于给空壳选壳子。

**判据只接一份，不新造**：FAB（特性 → 优势 → 利益）在
`ops-produce/references/copy-frameworks.md`，输出格式在 `copy-structure-templates.md`
的「卖点提炼」。带货视频路径接这两处，不复制定义。

**事实来源也要钉住**：卖点来自人写的 `ops/materials/brief-<日期>.md` 与台账物料的
`note`（`noteSource: 'user'` 才是事实）；没人写过就停下问人 —— 自己编卖点，
整条片子在替用户吹一个不存在的优点。

**「停下问人」在无人值守轮次里是死锁**：autoRun / 定时任务 / IM 轮次没人可问，
照字面执行就是这条永远做不出来。所以补了第三档落法 —— 无人值守时按
`ops-produce`「缺物料就停」办：素材停在 `draft`、只推 `progress`、不动状态，
把「缺卖点事实来源」写进 `memory/YYYY-MM-DD.md` 并在汇报里说清楚，下一轮有人在场时补。
判据复用 `ops-produce` 既有的「卡住但没到失败只推 progress」纪律，没有另立一套状态。

**落点**：

| 文件 | 改了什么 |
|---|---|
| `agent-templates/sino/.claude/skills/aigc-video/SKILL.md` | §2 SOP 第 1 步改成「商品优势先行」并展开 §2.1–§2.4（取事实 / FAB / 融合判据 / 禁用词与合规）；§1 路由表前置一句「先过 §2 再定风格」；§9 自检加 4 条（主打卖点、卖点在画面里、前 10 秒、来源不是自己编的） |
| `agent-templates/sino/.claude/skills/aigc-video/references/style-alien-science.md` | 新增 §1.1：卖点必须是可验证的真实原理；主打卖点 = 基因 2 显形的那个痛点；优势越大嫌弃越有反差；利益落在画面上 |
| `agent-templates/sino/.claude/skills/aigc-video/references/style-ancient-absurd.md` | 新增 §1.1：卖点的量级决定荒唐交换的量级（卖点弱反应强 = 观众不信）；卖点就是被震惊的理由本身；主打卖点在段 1 就要有依据；禁止只夸 |
| `agent-templates/sino/.claude/skills/aigc-video/references/style-talking-head.md` | 新增 §1.1：卖点从通用层 §2.1–§2.2 来（不复制 FAB）；口播里卖点落在 4 段式的「产品证明 / 反馈」两段；优势要给可看的证据 |
| `agent-templates/sino/.claude/skills/aigc-video/references/style-brainhole.md` | 新增 §1.1：优势 = 爽点的成因（检验问句「没有这个卖点，这段戏还成立吗？」）；反转必须由卖点触发；冲突的起因也要是卖点 |
| `agent-templates/sino/.claude/skills/ops-produce/SKILL.md` | `video_aigc` 第 2 步拆成两步：商品优势先行（含取事实 / FAB / 融合），风格与脚本顺延为第 3 步 |
| `scripts/sino-template-references.unit.test.ts` | 新增一条断言：通用层有 FAB 指向与「没融合，重做」；四份风格都有「卖点怎么进这一档的戏」；FAB 定义不许被抄进模板；`aigc-video` 与 `ops-produce` 两处的「商品优势先于风格」顺序 |

**残留 / 未验**：

- 同样**没真跑过**：这套「卖点 → 剧情」的融合判据只在契约层面成立，没在真实素材上验过。
- 「主打卖点占前 10 秒」与古代 / 外星人的段 1 职责（商品钩子 / 叫停）**可能撞车**：
  段 1 同时要承担钩子和卖点展示时，谁优先没定 —— 真跑时按风格的段 1 职责优先，
  卖点前置到段 2。

### 2026-12-15 · 增量：脑洞分支接入 omniailab-ai-director 导演层

**当时的断点**：`omniailab-ai-director` v2.4.0 已整包随模板（2026-12-15 提交），
但只有 `CLAUDE.md` 目录树提到它 —— `aigc-video` 的脑洞分支没有任何一处指向它。
结果是镜头 / 布光 / 表演 / 站位全靠 Agent 临场编：写「悲伤地」得到死脸，
每段只看景别不换角度，多人戏每镜重新掷一次站位。

**决定**：只把**导演能力**接到脑洞分支，不接它的 P0–P6 流程与 OmniAiLab 画布。
新增一份薄接法 `director-brainhole.md`，把六层能力改写到 **30s = 3 段 ×（2–3 镜）**、
`hamuna vc`（10-12s / 段）与 `video_aigc` plan schema 上；细节一律指回包内原文档
（判据只有一份，不抄 20 位导演预设 / 33 套布光 / 16 段块序）。明确写「不要通读
`omniailab-ai-director/SKILL.md`」—— 123KB 会挤掉带货硬门控，且它的确认门在 sino 跑不通。

**落点**：

| 文件 | 改了什么 |
|---|---|
| `agent-templates/sino/.claude/skills/aigc-video/references/director-brainhole.md` | 新增：导演取向一句话 / 机位布光结果语言 / 段内受控多镜 6–10 镜 / 单镜情绪引擎 / 表演任务法 / 站位基线 / 提示词铁律 / 导演层自检 |
| `agent-templates/sino/.claude/skills/aigc-video/references/style-brainhole.md` | §1.2 指向导演层；§3 段内 2–3 镜与情绪节拍；§5 备选脑洞带导演取向；§6 防崩硬锁 + 正向锁定 / 一套光 / 站位 / 表演任务；§7 自检 + 导演层 |
| `scripts/sino-template-references.unit.test.ts` | 出处登记册加 `omniailab-ai-director`；新增一条断言（只取接缝不整包、关键导演能力落到 30s 约束、不许抄导演预设副本、脑洞规范指得到） |

**残留 / 未验**：

- 没真跑过一轮脑洞带货：受控多镜在单条 10s 生成里能不能稳定切 2–3 镜、相邻镜换景别后
  人物 / 商品是否还锁得住，只在契约层面成立。
- 许可注意：包内 `LICENSE` 是 MIT，但多数 md 文件头写了「未经授权禁止复制、传播或二次分发」。
  本文件是**改写**不是逐字搬运；对外分发前仍需确认以哪份为准。

### 2026-12-18 · 增量：创意 AIGC（创意工作流 + 剧本诊断 + 资产库 + 模型感知分镜）

**当时的断点**：Sino 模板只有带货 30s 的 `aigc-video` 四风格路由。创意叙事 / 短剧 / 创意片没有落点：
剧本创作靠临场发挥，剧本诊断和台词精修没有判据，资产编号与图 N 映射缺失；分镜时长和参考图上限
要么没约束、要么照抄上游适配器写死的旧模型数字（Seedance 的时长区间与图数），用户换个默认视频
模型就不成立。`docs/story_brainstorm.md` 里的短剧创意工作流也只有草稿、没有进模板。

**决定**：新增兄弟 skill `creative-aigc`，挂在 `ops-produce` 的 `video_aigc` 之下，与 `aigc-video`
并列，不抢带货四风格：本 skill 只做前期（创意 → 诊断 → 资产 → 分镜 → 编译 `video_aigc` plan），
不调用付费生成；通道 / 形态 / 画幅 / plan schema 仍归 `ops-produce`。分镜前强制读取用户默认视频
模型能力：`hamuna vc status --json`（`videoModel`）+ `hamuna vc models --kind video --json`
（`capabilities.refs.image.max` / `params.duration` / `prompt.max_length` / `prompt_format`），
并把 `videoModel: null`（平台默认但不可识别）明确处理成「单模型 / 问人 / 无人值守按最严交集」，
不许编造默认。`story_brainstorm.md` 的 450–550 字/集只作文学剧本长度，分镜时长按模型能力切；
`script-writing-studio` 无 LICENSE 且带版权声明和固定开场白，只蒸馏方法论，原文不进模板。

**落点**：

| 文件 | 改了什么 |
|---|---|
| `agent-templates/sino/.claude/skills/creative-aigc/SKILL.md` | 新增：边界、路由、模型能力门、产物落盘、有人/无人值守、硬规则、自检 |
| `agent-templates/sino/.claude/skills/creative-aigc/references/creative-workflow.md` | 新增：短剧创意工作流（情感需求、不铺垫/强冲突/快节奏、450–550 字/集、前三秒与集尾钩子、人物小传、梗概） |
| `agent-templates/sino/.claude/skills/creative-aigc/references/script-diagnosis.md` | 新增：剧本医生会诊（防捧杀、强制分歧、输出骨架）与台词精修七维 |
| `agent-templates/sino/.claude/skills/creative-aigc/references/asset-library.md` | 新增：资产前缀 / 版本状态 / ST·CL·NP 三把锁 / 角色四视图 / SCV·SB·MAP·CR / 图 N 映射（预算取模型 `refs.image.max`） |
| `agent-templates/sino/.claude/skills/creative-aigc/references/model-capability-gate.md` | 新增：只读命令、`videoModel` 解析、能力项硬约束、快照模板、异常清单；分镜 / 修订 / 改时长 / 改参考图数 / 编译 plan 前重读，快照先换算成 `storyboard.md` 的分镜约束表 |
| `agent-templates/sino/.claude/skills/creative-aigc/references/storyboard.md` | 新增：分段调度、情绪锚点、11 字段镜头、跨段衔接卡、镜头语言方法、编译 `video_aigc` plan；新增**生成分镜时必须考虑选定模型能力**硬闸：无本轮能力快照不出分镜，Phase 0.5 把 `params.duration.min/max`、`refs.image.on/max`、`prompt.max_length`、`prompt_format`、`ops`、其他参数转成分镜约束表，Phase 4/5/6 与 plan 编译逐项验算，模型中途更换即作废重排 |
| `agent-templates/sino/.claude/skills/ops-produce/SKILL.md` | `video_aigc` 路由补 `../creative-aigc/SKILL.md`；单镜时长改读 `params.duration.max`，去掉写死的模型秒数 |
| `agent-templates/sino/.claude/skills/aigc-video/SKILL.md` | 加创意叙事边界指向 `../creative-aigc/SKILL.md`；段长上限与自检改读 `params.duration.max` |
| `agent-templates/sino/.claude/skills/aigc-video/references/style-brainhole.md` | 段长上限改读 `params.duration.max` |
| `agent-templates/sino/.claude/skills/ops-produce/references/generation-channels.md` | 修正模型能力读取说明：人类可读 `models` 不带能力与「当前选择」，必须 `--json`，选择看 `status --json`；`refs.image` 改为 on/max 参考图数 |
| `agent-templates/sino/.claude/skills/ops-produce/references/visual-director.md` | 镜头时长上限改读当前默认模型 `capabilities.params.duration.max`，不再写死模型秒数 |
| `src/shared/videoCanvasModels.ts` | 补全 video-canvas 模型契约：`refs.image.max` / `on` / `max_mb`；`params` 项增加 `min` / `max`（duration 区间的合法范围），渲染器与 CLI 消费方不再丢失这些字段 |
| `agent-templates/sino/CLAUDE.md` | 技能树加 `creative-aigc/` |
| `scripts/sino-template-references.unit.test.ts` | 出处登记册加 `script-writing-studio`；钉住 5 份新 reference；新增原型 / 能力门 / plan / 版权开场白断言，并断言 storyboard 的模型能力硬闸与 Phase 0.5 分镜约束表 |

**残留 / 未验**：

- 没真跑一轮「创意 → 诊断 → 资产 → 分镜 → 生成」：当前只过契约测试与文档检查，实际模型生成质量、
  `--json` 返回的 `params` 里是否总带 `min`/`max`、以及 `prompt_format` 多镜是否稳定都未实测。
- `videoModel: null` 且存在多个视频模型时，接口无法识别平台默认；已在文档中规定问人 / 最严交集，
  但仍需用户在媒体中心确认真实默认，或后续给 `status --json` 补默认模型标识。
- `generation-channels.md` 同时修正了两处旧描述（人类可读 `models` 输出、`refs.image` 写成的 MB），
  属文档纠偏，未涉及代码行为。
- video-canvas 接口契约已补 `min` / `max` / `refs.image.max`，但平台 `/api/v1/models` 的线上返回
  仍需逐个模型确认真有这些字段（`HamunaAgent` 侧只透传，字段缺失时按能力门异常处理停下报人）。

---

## 阶段 5–7 · Schedule / Publish / Review ✅

**G6 · 生成后直接发布**：`ops-publish` + `unverified` / `published` 回读核实已完备。

### G6b · 多图发布从「只能传一张」放开到一次多选 ✅（2026-12-03）

**当时的断点**：抖音图文最多 12 张，但 CLI 的 `browser upload` 在
`src/cli/hamuna.ts::buildRequestBody` 里有一行 `if (files.length > 1) { …exit(2) }`，
多图直接拒。诡异的是页面层早就支持追加 —— `browser_agent::upload_script` 和
`upload_finalize_script` 都会把 `input.files` 里的旧文件搬进新 `DataTransfer`，
Rust 测试的注释甚至写着「A multi-image publish (Douyin 图文 up to 12)」。
**唯一挡住的是 CLI 那道闸**，所以这个能力一直锁死在单张上。

**为什么不是「多跑几次 --file」**：Easel 的抖音发布用 Playwright
`fi.set_input_files(paths)` 一次把整个列表交给页面，页面只收到**一个** `FileList`
和**一次** `change`。我们的旧做法每传一个文件就 fire 一次 `change`，会让
`drag-upload` 组件反复重扫正在变长的列表，可能把前面的图重复上传。

**落点**：
- `src/cli/hamuna.ts` 删掉 `files.length > 1` 的拒绝；重复 `--file`（或位置参数）
  收成数组，单个仍发标量 `file`（保持最常见形状），多个发 `files`。
- `src/server/browser/browser-api.ts` `BrowserActionPayload` 加 `files?: string[]`；
  数组过不了 `callBrowser` 的字符串过滤，必须显式补进 POST body（POST only，路径不进日志）。
- `src-tauri/src/browser_api.rs` 加 `BrowserRequest.files: Vec<String>`，
  非空即走 `upload_many`：逐个 `validate_file_path` + 单张 12 MiB 上限（多图只走内联，
  视频不能混进来），每个文件以 `dispatch_change=false` 追加，最后
  `browser_agent::upload_commit_script` 只 fire 一次 `change`。
- 测试：CLI 那条 `rejects an upload with more than one file` 改成断言 `files` 数组；
  server 加「files 原样进 body」；Rust 加 `multi_file_upload_defers_the_single_change_to_commit`。
- 文档：`ops-publish/SKILL.md` §4 写明「重复 `--file` = 一次多选、必须传完、先切『发布图文』标签页」，
  `bundled-skills/hamuna-cli/SKILL.md` 同步；`CLI_VERSION` 75→76、`SYSTEM_SKILLS_VERSION` 101→102。

**未闭合**：真实抖音发布页上的一次多选还没跑过（需要登录态 + 有人看着那个页面），
`publish-gates.md` 的「张数按 `limits.maxImages`」仍要在真页面上核一次。

### G6c · 发布判词：拒绝和成功长得一样 ✅ 代码 / ⬜ 真页未验（2026-12-03）

**当时的断点**：`handleBrowserPublish` 的结论是 `published: changed === true`。抖音拒绝
一条发布的方式是**弹一个 toast、不跳页** —— 页面照样变了，`changed` 照样是 `true`。
于是「请上传图片」「不支持该格式」这类拒绝被报成**已发布**，而下游 `ops-review` 拿到的
是一条永远不会出现在作品列表里的素材。这不是「偶尔误报」，是**每一条被拒的发布都误报**。

**Easel 的做法**（真机跑抖音的那份实现）：①点之前先等按钮真的能接点击（可见 + 非 disabled
+ 没被遮罩盖住，连续两次通过，1.5s 间隔）；②点之后读平台的判词 —— URL 跳到
`content/manage` 或 toast 含「成功」= 成功；toast 含失败/错误/不能/不支持/请先/请选择/请上传
= 失败；③超时什么都没说 = `unverified`，**不升级成成功**。

**为什么话术表不写在 Rust 里**：平台话术是平台策略，抖音换一句文案就要改 Rust 重新编译。
表放 `src/shared/socialPlatforms.ts::SocialPlatformSpec.publishVerdict`，Rust 只负责
「等、点、把页面上的 toast 和 URL 原样取回来」，判词由 caller 传进去的短语表决定。

**为什么 readiness 要等两次**：发布按钮在上传期间**一直可见**，只是 disabled；素材处理完
才解除。点一次 disabled 的按钮，页面什么都不做，和「点了但失败」无法区分。第二次确认
（1.5s 后）挡掉的是「刚好在这一帧解除、下一帧又被重新锁上」的抖动。

**落点**：
- `src-tauri/src/browser_agent.rs`：`publish_wait_script`（复用 `__hamunaLocateDetailed` +
  `__hamunaBlocked`，返回 `blocked` 原因而不是裸超时）、`publish_verdict_script`
  （**通用** toast 选择器 `[class*=toast] / [role=alert] / [aria-live]`，不写死
  `.semi-toast-content-text` 这种隔天就变的类名）。`INSTALL_HELPERS` 的注入守卫从布尔
  改成版本号 `2` —— 旧布尔让「更新前就在屏幕上的页面」永远拿不到新 helper，
  而它恰是必须被守卫的那个页面。
- `src-tauri/src/browser_api.rs`：`browser_publish_wait_handler`（`ready_passes >= 2`，
  30s 上限）、`browser_publish_verdict_handler`（先看 URL，再看成功短语，再看失败短语）；
  `BrowserRequest` 加 `success_url` / `success_phrases` / `failure_phrases`（caller 传入）。
  所有轮询都在 Rust 侧，不是每次轮询走一次 HTTP。
- `src/server/browser/browser-api.ts`：传输超时 45s / 30s，**必须高于** Rust 侧上限，
  否则 Rust 还在等、传输层先报 `transport_outcome_unknown`。返回从 `published` 布尔
  扩成 `verdict: success | failure | unverified` + `toasts`。
- `src/cli/hamuna.ts`：发布输出四档（`✓ accepted` / `✗ refused — <toast>` /
  `✗ 点了但页面没变` / `? 变了但没判词`），另加「页面读不回来」单独一档。
  **只认 `verdict`，不认 `published`**：旧响应没有 verdict 时按 unverified 走，
  否则 `changed` 那条老 bug 会从 CLI 这个侧门回来。
- 测试：Rust 单表达式守卫 + dom 脚本 6 例（disabled / aria-disabled / 被遮罩 / 可点 /
  没找到 / 旧 helper 重装）；`browser-api.unit.test.ts` 加 5 例（等不到不点、控件没出现
  给下一步、拒绝不报 published、判词带上平台规格、什么都没说是 unverified）。
- 文档：`bundled-skills/hamuna-cli/SKILL.md` 发布节改成三档；`ops-publish/SKILL.md` §7 同步；
  `CLI_VERSION` 76→77、`SYSTEM_SKILLS_VERSION` 102→103。

**未闭合**：真实抖音发布页还没跑过。两件事必须在真页面上核一次 ——
① 拒绝 toast 的 DOM 是否落在通用选择器里（`semi` 系列的 toast 是否带 `toast` 类名或
ARIA live）；② 成功跳转的实际 URL 是否包含 `content/manage`。任何一条不成立，
判词会稳定落到 `unverified`（不会误报成功，但也没给出结论），届时只需调
`socialPlatforms.ts` 的短语表或 `publish_verdict_script` 的选择器。

### G26 · 发布互斥锁 + 平台侧查重 🚧 进行中（2026-12-06，代码闭合、真页未验）

**当时的断点**：台账的 `state.json.lock` 只在写盘那一瞬间持有，跨不过「打开浏览器 → 上传
→ 点发布 → 回读」这十几分钟。两个会话（心跳 + 用户手动触发）同时发同一条素材时，两次都
过得了那道锁，然后在平台上真的发出两条。

**为什么是租约而不是进程锁**：麦田那份 `publish-lock.mjs` 是长驻 worker 里的模块，靠
`pidAlive(pid)` 判持有者死活。sino 每次 `hamuna` / `node` 调用都是新进程，`acquire` 的 pid
在 `release` 之前早就退出了 —— pid 探测在这里恒为「已死」，照搬会让锁一拿到就被别人判成
stale。所以只认 `until`：持有者失联 TTL（3 分钟）之后才算放弃。TTL 是「失联多久算放弃」，
不是总时长上限，慢了就 renew。

**为什么 owner 必须由调用方带着**：每次调用都是新进程，owner 只能由调用方自己传。没有它，
「A 过期 → B 接管 → A 迟到一步 renew」会变成 A 把 B 的租约往后延，两边都以为自己持着锁 ——
那正好是这把锁要防的双发。

**为什么一个 asset 一个锁文件**：单文件里的 JSON 数组要 read-modify-write，而 `acquire`
就是并发场景：两个进程同时读到「没有锁」再各自写回，必有一个被吞。每个 asset 一个文件，
创建本身原子。

**落点**：

- 新脚本 `ops-publish/references/publish-lock.mjs`，三个一次性命令
  `acquire` / `renew` / `release --asset-id <id>`；锁文件 `ops/publish.lease/<assetId>.lock`，
  内容 `{ assetId, owner, acquiredAt, until }`。退出码 0 成功 / 6 锁被占或租约过期 /
  2 用法错误，stdout 只有 JSON，人读的提示走 stderr。
- **原子创建**：不用 `open(path, 'wx')` 再 write —— 并发时输的一方会在两步之间读到零字节，
  把一次正常争抢误判成「锁文件坏了」。改成写临时文件再 `link(tmp, path)`：`link` 在目标
  存在时同样报 EEXIST，但目标出现的那一刻内容已经完整。
- 过期接管输出 `reclaimedFrom`；`renew` 的 owner 不符报 `reclaimed`、已过期报 `expired`，
  都退 6，并明说「先去后台回读这次发布到底发生了没有」；`release` 幂等，且不删别人的锁。
- `ops-publish/SKILL.md`：§7 之前 acquire，点击前 / 点击后 / 回读前各 renew 一次，§8 写完
  台账 release，失败路径也 release（finally 语义）。
- **平台侧查重**（fail-closed）：发布前按「标题前 12 字」在作品列表里找。找到且时间对得上
  → 不再发，直接走第 8 步置 `published`；找到旧的 → 记下 id 正常发；**列表读不到 → 停住，
  保持 `ready`，原因写进 `--note` 并报人**。读不到不等于没有。
- 发布证据用 `publish` 已返回的 `url` / `toasts` / `verdict` 三元组写进 `--note`；定时偏差
  > 1 分钟告警写进 `--note`。不给 `browser` 加 screenshot 动词 —— 不新增一个只为取证存在
  的动作。
- 测试 `scripts/sino-publish-lock.unit.test.ts` 用临时目录 spawn 真脚本：重复 acquire 报出
  持有者、另一个 assetId 不受影响、过期接管带 `reclaimedFrom`、release 后可重领、
  **并发 acquire 只有一个成功**（这是整个文件存在的理由）。

**未闭合**：真实抖音发布页上没跑过双会话争抢，也没用真后台作品列表验过查重。两件事都要
登录态 + 有人看着那个页面才能做。

### G6d · 发布后完整消费 + 自互动 🚧 进行中（2026-12-08，文档闭合、真页未验）

**当时的断点**：`ops-publish` 到第 8 步回读核实就结束了。作品「发出去了」= 完成，
没有人真的把它播放 / 阅读一遍，也没有任何互动。两条后果都是静默的：

- 发布产物坏了（视频转码失败、图文缺页、音画不同步）时，回读只能证明「列表里有这条」，
  但证明不了「这条能看」。用户是在别人转给他时才发现的。
- 新作品没有任何初始互动，平台拿不到「有人在看」的第一批信号。

**用户原话（2026-12-08）**：「内容发布完成后，老老实实看完刚发布的内容（视频等到播放
结束，图文看完所有内容），然后自己点赞，收藏。」明确说这是给新作品初始互动，顺带验收
成品能不能正常消费。

**推翻了什么**：原来四处硬红线都写「只读，不互动，点赞关注一律留给用户」——
`sino/CLAUDE.md`、`.claude/rules/05-OPS.md`、`01-IDENTITY.md`、`02-SOUL.md`。现在统一
收窄成「唯一例外是**自己账号刚发布的那一条**」：对标号的作品、自己更早的作品都不在内。

**为什么先落文档、不先加一个 `browser like` 原子动词**：`eval` 一次就能把播放与进度挂到
`document.title`，之后用 `status`（自动放行、不弹审批）轮询；点赞 / 收藏用 `click`
（同样自动放行）。真机验证之前，加原子动词等于把还没跑通的选择器和等待逻辑固化进 Rust。
验证通过、且发现轮询确实笨重时再抽。

**落点**：

- `ops-publish/SKILL.md` 新增第 9 步（原第 9 步顺延为 10）：先判 `surface`，拿到作品页
  （点赞收藏按钮只在公开页，用第 8 步的作品 id 拼：视频 `/video/<id>`、图文 `/note/<id>`；
  `browser publish` 输出的 `url` 是后台落地页，不能直接拿来点）；
  视频一次 `eval` 自动静音播放 + `setInterval` 写 `SINO_WATCH k/d`，`status` 轮询到
  `SINO_WATCHED`；图文 `read` + `scroll --to bottom` + 数图；点赞 / 收藏都是 toggle，
  **先读后写**，读不到状态就不点；证据拼进 `--note`
  （`self-engage: watched 62/62s · liked · saved`）。
- `05-OPS.md`：采集边界那条改成「唯一例外是自己账号刚发布的那一条」，新增一节写六条边界
  （完整消费 / 先读后写 / 只给自己 / 成品坏了不互动 / 互动失败不改发布状态 / 无人值守跳过）。
- `CLAUDE.md` 红线、`01-IDENTITY.md`、`02-SOUL.md` 同步同一例外；`HEARTBEAT.md` 的发布流程
  补「无人值守跳过自互动」。
- 测试 `scripts/sino-template-references.unit.test.ts` 新增断言：第 9 步在、播完判据在、
  先读后写在、无人值守跳过在、三份常驻文件的边界同步在。

**为什么不把「互动失败」写进状态机**：`published` 表示「平台上有这一条、我核实过」，
和「我点没点上赞」是两件事。互动失败只记 `--note`，不退回 `unverified` —— 否则下一轮
会把一条已经发出去的作品当成「没核实」再回读一次。

**风控已知风险（用户知情）**：发布后立刻自赞自藏是平台最容易识别的异常模式。边界收在
「只做一次、只自己这条、不补历史、不换账号」；同一账号连续多条都这样，权重仍可能掉。

**未闭合**：真抖音作品页没验过三件事 —— ①`video-player-digg` / `video-player-share` /
`video-player-collect` 这几个 `data-e2e` 选择器是否仍然有效；②静音 `play()` 在作品页是否
会被自动播放策略拒；③作品页是否会把 `document.title` 覆盖到轮询读不到。三件都要登录态 +
有人看着页面。

### G25 · 生命周期分型：被丢弃的时序没人消费 🚧 进行中（2026-12-06）

**当时的断点**：`scoring.mjs` 与 `ops-derive.ts` 都是「每个 asset 只留最新一条 review」，
同一素材的 +24h / +72h / +7d 三档采样，前两档直接丢掉。于是「这条是速爆还是长尾」只能
看最新一条的播放数心算，而累计值本身不含时序信息 —— 两条都是 12 万播放的素材，一条
24 小时就到位、一条爬了七天，靠累计值分不开。

**为什么不给 `OpsReview` 加 `sampleBucket` 字段**：那标的是「第几档」，而分型要的是
「相邻两档之间的增量」。增量由 `ageHours` 排序直接得出，多一个字段就多一处要和真实采样
对账的地方。采集迟到只让 `ageHours` 变大，不会错档。

**为什么阈值不能照抄 Easel**：Easel 的 `_classify` 吃的是日粒度增量 `inc_by_day`，sino 只有
档位粒度。拿累计值套增量公式，结论必错。所以口径改成基于区间增量：`insufficient`
（采样 < 2 档）/ `burst`（峰值在第一段、末段日增量 < 峰值 20%）/ `long-tail`
（末段日增量 ≥ 峰值 50%）/ `steady`（介于两者）。

**落点**：

- `ops-review/references/scoring.mjs` 新增并列输出 `lifecycle[]`：吃全部 review，按
  `assetId` 分组、按 `ageHours` 升序，输出 `samples` / `increments` / `peakIncrementPerDay` /
  `halfLifeHours` / `type`。三档以下 `halfLifeHours` 给 `null` —— 两点之间插值出来的半衰期
  是编的。
- 负增量（掉播放 / 平台修正数据）夹到 0 再算 `perDay`，原始 `deltaViews` 保留负值给人看；
  不夹的话「掉量」会被算成 burst 的反例。
- 每档补一个**派生**的 `bucket`（`< 30` → `first` / `< 96` → `supplement` / 其余 `final`，
  边界故意留宽，采集迟到不该把同一档劈成两档），只进脚本输出、不进台账 —— 派生值不落存储
  是 `ops-freshness.ts` 已有的先例。
- `ops-review/SKILL.md` 新增「生命周期分型」节：脚本给 `type`，Agent 只解释不判类；速爆和
  长尾不能用同一套排序，而现有排序系统性地偏速爆。
- 测试 `scripts/sino-review-scoring.unit.test.ts` 只加新 describe，现有 `groups` / `dedupe`
  的断言一条不改 —— 钉住「并列新增没动老口径」。

**未闭合**：分型阈值没在真实复盘数据上对过账（与 R2 是同一件事：等 R1 产出真 review 后
回来一起验）。

---

## 横切

### G14 · 必填与证据约束只落在一扇门 ✅（2026-12-02）

三条约束原来各自只活在一个地方，另外两扇门照样能写进去：

1. **`topic.angle` 必填**只在 CLI 的字段表里（`hamuna.ts` `required: true`），
   面板新建表只校验 `title`，Agent 直接调管理 API 更没人管。真台账里 7/13 条
   空 angle，而 `ops-produce` 靠这句话定开头钩子 —— 空着只能重新猜。
2. **`asset.status = published`** 谁都能写。`unverified` 这一档存在的全部意义
   就是「提交了但没核实」，可 `published` 本身没校验过任何平台证据，
   回填一个字符串就能冒充发成功。
3. 见 G10b（线索状态）。

**落点**：三条约束全部归置到唯一写者 `ops_store.rs` —— `upsert_topic` /
`upsert_asset` / `upsert_clue`，各扇门共享同一个判据。均只在「这一轮真的动了
这个字段」时校验，不按整条记录校验：老台账里有历史脏数据，按整条拦会让用户
一打开面板就读不出台账（sourceRefs 那次踩过同一个坑）。面板 `TopicForm` 的
`canSubmit` 同步要求 angle 非空，是让人在点之前看到缺什么，不是第二份规则。

### G10b · 线索状态谁来说「值得跟进」✅（2026-12-02）

G10 修掉了「Agent 写 `used` 被拒」，但留下一个更隐蔽的矛盾：`05-OPS.md` 一边在示例里
教 `--status qualified`，一边在下一条纪律里写「值得跟进是人的判断，我不替人标」；
`ops-topic` 也教「用完把线索标成 `qualified`」。三处说法两两冲突，而 store 不拦，
三类文档里挑一句照着做都能写进去。

**落点**：判据统一成「线索离开 `new` 归人」。`upsert_clue` 收到 `actor != User` 且
`status` 离开 `new` 就拒；已被人判过的线索（`qualified` → `archived`）Agent 仍可归档，
那是收尾不是下判断。`05-OPS.md` 与 `ops-topic` 同步改成「用进了哪条选题写进选题
`--note`」，删掉教 Agent 标状态的示例。产品依据：面板那条「待处理 N 条」的计数就是
`status == new`，Agent 自己归档等于让人永远看不到这条线索。

### G10 · 线索缺「观众点题」这一档 ✅（`af27417a`）

`intent` 原本只有 `price / where / howto / other`，全是「在问这件商品」。
观众说「想看露营灯测评」只能塞 `other`，与表情包刷屏同一档，选题时扫不到。
补第五档 `topic`：与价格并列而不是另立集合 —— 选题要扫的是一张表。

同时修掉：`ops-topic` 教 Agent 把线索标成 `used`，而枚举只有 `new / qualified / archived`，
写 `used` 会被 serde 拒；`ops list clue --status` 在 CLI 被解析后直接丢弃，返回全量。

### G11 · 同一个主页换个链接形态能重复添加 ✅

**当时的断点**：对标账号的天然键是 `(platform, profileUrl)`，但 `profileUrl` 只做了
`trim()`。同一个小红书主页，人从分享面板复制一次带 `?from_tab_name=main`，Agent 记
一次不带，面板再手打一次少个 `www.` —— 三条记录长得不一样，指向同一个号，去重完全
失效（「我们有 3 个对标」其实是一家）。`validate_state` 也比原串，所以它同样拦不住。

**落点**：`src-tauri/src/ops_store.rs` 新增唯一权威函数 `canonical_benchmark_url()`，
写入口 `upsert_benchmark` 与读侧 `validate_state` **共用它**——两处各写一套必然分叉。

归一化只做**不改变指向**的动作：scheme 升 https（七个平台全站 301 到 https）、小写
host、去 `www.` 一次、去默认端口、去 fragment、去尾斜杠一层、去追踪参数
（`from_tab_name` / `share_*` / `utm_*`）。**path 原样保留** —— `/user/MS4wLj` 里的大小写
是账号 id 的一部分，改了就认错人。`id` / `user` / `sec_uid` 这类参数不碰。解析失败的串
退回 `trim()` 原值：老台账里可能有手写的非 URL 备注，把它变成空串会让整份台账读不出来，
那比重复一条更坏。

**旧数据怎么办**：只加校验 = 用户一打开面板就是 `Duplicate benchmark`，拿新规则把
已有数据锁死。所以读侧先 `merge_duplicate_benchmarks()` 再 `validate_state()`
（顺序不能反），分组键就是规范形态。合并口径：留 `createdAt` 最早的一条，
`name` / `why` / `evidence` 空的从被删的补齐（非空不覆盖），`source` 有一条是 `user`
就是 `user`。合并过就经 `mutate_state` 的空 mutator **写回磁盘**——不把锁外快照塞回去，
否则会抹掉读与加锁之间别人写进来的新记录；写回失败降级为只返回内存结果并打 warn。

**为什么要合并而不是让人手动删**：被删记录没有任何字段引用（全仓库 grep
`benchmarkId` 零命中），删除不会孤立任何东西；而让人面对一份读不出来的台账，
他只会以为应用坏了。

**残留**：只服务 http 的站会被改写成 https，可能 404——支持的 7 个平台都不是。
平台若改用新的分享参数，需补进 `is_tracking_param`，否则同一主页又会被算成两条。

### G12 · 对标获取 / 近期分析 / 冷启动分析三处口径互相矛盾 ✅

**当时的断点**（四个，全是「文档对着不存在的东西说话」或「两边说话打架」）：

1. **「对标」有两个互斥定义**：`ops-benchmark` 说「方向相近、规模更大，2–3 个」，
   `launch-stages.md` 的 0-500 档又说「对标 3 个同层账号」——而它自己承认
   「sino 里没有现成的一档」，同层与否只能从 `evidence` 的散文里猜。
2. **「近期」有三个窗口**：近 10–20 篇（`SKILL.md` / `data-collection.md`）、
   近 30 天（`viral-patterns.md`）、近 30–90 天（`analysis-templates.md`）。
   爆款判据的分母是「近期中位数」——窗口不同，同一篇作品一会儿爆一会儿不爆。
3. **`benchmarkEntry` 被教成可回填**：它是 `src/shared/socialPlatforms.ts` 里的
   编译期静态常量，全仓库 grep 无任何写者。三处「找到入口就回填」是 Agent
   物理上做不到的指令，只有 `memory/topics/<平台>.md` 真的可写。
4. **小红书没有精确数通道**：`benchmarks.md` 明说曝光量不公开、互动率算不了。
   想现场探一次接口，`hamuna browser status` 报 `HAMUNA_PORT not set`（App 没跑），
   探测没做成——诚实记录，不编结论。

**决定**（用户拍板 Q1a / Q2a / Q3a）：

- **Q2a：删掉「同层」概念。** 对标只留一个语义「方向相近」。同层唯一有用的地方是
  爆款倍数的分母，而分母改成「每个号**自己**的近期中位数」后，大号小号各自跟自己比，
  小号互动率天然偏高的问题自动消失——给台账加规模档位是在补一个不存在的问题。
  **2026-12-02 补新口径**：「方向相近」落成三条可量的线——粉丝 top3 / 近 7 天发布 ≥5 条 /
  近 7 天点赞均值 ≥100。七天的准入窗口与拆解用的 30 天（`viral-patterns.md`）是两个窗口：
  前者筛人，后者拆人。热度只认点赞，抖音 `statistics.play_count` 实测恒为 0，
  任何文档与 CLI 输出都不许把点赞均值写成播放量。
  **2026-12-03 取代**：上面那条「近 7 天发布 ≥5 条」被下了。它量的是发布节奏，
  不是受众规模 —— 一个天天更新但无人问津的号能过，一个周更但条条过万的号会被判死。
  现行判据是 **粉丝 ≥100 万 + 最近 10 条作品点赞均值 ≥500**，「三条线」里第一条（粉丝
  top3）仍是排序不是门槛。样本数是新的计量单位，`--min-posts` / `--window-days` 两个
  flag 一并删除，换成 `--sample-size`。（拆解窗口 30 天不受影响，那是另一回事。）
- **Q3a：「近期」= 固定近 30 天**，不足 10 篇放宽到 90 天并注明。口径只在
  `viral-patterns.md` 定义一次，其余文件引用。
- **Q1a：「冷启动分析」= 拿对标帮 0 档的自己定打法**，不是拆对标自己的
  0→500 历史——那段公开页拿不到，`launch-stages.md` 的旧警告保留并改成正向表述。

**落点**（2026-12-02 追加）：`ops-benchmark/SKILL.md` 冷启动第 3 步改成
`hamuna browser bench-find`，附三门槛表与「点赞 ≠ 播放量」「null ≠ 0」两条；
`launch-stages.md` 的「没有同层这一档」节改写成「对标的门槛：方向相近 + 三条可量的线」，
解释「同层」与「规模档位」是同一件事的被弃方案，不是新增一档；`viral-patterns.md`
补一段说明 7 天准入窗口与 30 天拆解窗口的分工。原落点如下：

`launch-stages.md`（「同层对标」节重写为「没有同层这一档」）+
`ops-direction/SKILL.md`（表格与涨粉逻辑两处镜像）；`viral-patterns.md` 定窗口口径 +
`ops-benchmark-analysis/SKILL.md` / `analysis-templates.md` / `data-collection.md`
三处旧窗口替换；`ops-benchmark/SKILL.md` + `data-collection.md` 的回填指令改为
「写进 `memory/topics/<平台>.md`，`benchmarkEntry` 是编译期常量写不回去」。
测试钉三条：单窗口、无同层、无回填指令（`sino-template-references.unit.test.ts` 28 条全过）。
2026-12-02 追加第四条：三门槛 + 点赞不写成播放量（34 条全过）。

**落点（2026-12-03 改口径）**：`src/cli/hamuna.ts`（`BenchCandidate` 删 `recentPosts` /
`windowCovered`，加 `sampleSize` / `passesSample`；`summarizeWorks(窗口)` 换
`summarizeRecentLikes(样本数)`；`judgeCandidate` 三态分开报「粉丝不够 / 样本不足 /
点赞不够」；`profileWalkDecision` 停条件从「跨过日期下界」换成「攒够 N 条」）+
`src/cli/hamuna.unit.test.ts` + `bundled-skills/hamuna-cli/SKILL.md` +
`src/server/admin-api.ts`（三个 flag 的默认值与说明）+ `ops-benchmark/SKILL.md` +
`launch-stages.md` 三线表 + `viral-patterns.md` 准入判据。`CLI_VERSION` 72→73、
`SYSTEM_SKILLS_VERSION` 99→100。

**残留**：小红书精确数通道未核实（App 未运行，探测没做成）；Q1a 的「冷启动引导问法」
本身在 `ops-benchmark` 四步里已够用，没另加流程。

### G15 · 「去哪找对标号」只有散文，没有可复现的执行路径 ✅ 已闭合（2026-12-02）

**当时的断点**：`ops-benchmark` 的冷启动四步里，第 2 步说「从 `benchmarkEntry` 或
`creatorHomeUrl` 出发，用 `browser open` + `browser read` 现场找入口」，第 3 步说
「读主页看品类、人群、更新频率」。三件事都靠 Agent 现场即兴：

1. **数据抓不到是常态，不是异常。** `browser net` 只保留最近 40 条请求
   （`browser.rs::NET_MAX_ENTRIES`），抖音主页的心跳（`mcs.zijieapi` / `mon.zijieapi` /
   `mssdk.bytedance` / `imapi.douyin`）每秒刷几条。手工 `open` 完再 `net`，
   `aweme/post` 早被挤出窗口——实测两个主页一个立刻命中、一个四次尝试全空，
   而空的那次**看起来像「这个号没有作品」**。
2. **热度口径会被写成假的。** 文档要求「看流量最好的内容」，而抖音
   `statistics.play_count` 实测**恒为 0**。Agent 找不到播放量，就会拿点赞当播放量写，
   或者拿热榜热度值填 `--hotness`——两条红线都踩过。
3. **判断标准散在各处**：「粉丝 top3 / 一周 ≥5 条 / 热度均值」这三个条件在
   `SKILL.md`、`launch-stages.md`、`viral-patterns.md` 三处各有各的写法，
   换个 Agent 重读一遍就得出不同结论。

**决定**：把整条发现流程沉成 CLI 命令 `hamuna browser bench-find <keyword>`。

- 命令内部做「搜达人 → 粉丝 topN → 逐个导航 + **立刻轮询** `browser/net` 取体 →
  算窗口内发布数与点赞均值」，输出候选表 + `--json`。
- `null` 表示未知，不表示 0：抓不到作品流时工具报「未知」并判不通过，
  不让「没读到」变成「没发过」——这正是断点 1 里最危险的形态。
- 门槛只有一处定义：`--min-likes`（默认 500）/ `--min-followers`（默认 1000000）/
  `--sample-size`（默认 10）/ `--top-fans`（默认 3）。skill 只引用，不重述数字。
  （原先是 `--min-likes 100` / `--min-posts 5` / `--window-days 7`，2026-12-03 换掉。）
- **只读、不落库**。候选照旧要人点头才 `ops add benchmark --source agent`。

**落点**：`src/cli/hamuna.ts`（`summarizeWorks` / `pickCandidatesFromSearch` /
`judgeCandidate` / `openAndCapture` / `runBenchFind`，新增 `bench-find` 的
buildRoute / buildRequestBody / main 分发）、`src/cli/hamuna.unit.test.ts`
（11 条纯函数与路由断言）、`bundled-skills/hamuna-cli/SKILL.md`
（新增 `bench-find` 一节 + `CLI_VERSION` 67→68）、`src/server/admin-api.ts`
（`HELP_TEXTS.browser` 补动词与四个 flag）、`ops-benchmark/SKILL.md`
（冷启动第 3 步改成命令 + 三门槛表）、`launch-stages.md`（三线表）、
`viral-patterns.md`（7 天准入 vs 30 天拆解）。`SYSTEM_SKILLS_VERSION` 94→95
（Rust + TS 两侧同步）。

**补丁（2026-12-03，`CLI_VERSION` 70→71）**：首版把「抓不到」当成纯粹的运气问题，
实际有两处会**静默少算**，方向都是把合格号判死：

1. **取「最后一条」= 可能拿到上一个主页的 body。** `browser net` 是页面级累积日志，
   SPA 切主页时旧请求还在。修法：请求 URL 里的 `sec_user_id` 与 body 里的
   `author.sec_uid` 双重认领，任一不符就跳过。
2. **只读首屏 = 低频号覆盖不到窗口。** `aweme/post` 一页 18–21 条。实测一个号首屏 21 条
   最旧落在去年，而 7 天窗口内 4 条作品里有 2 条在第二页 —— 不翻页会把「4 条」读成
   「2 条」。修法：滚动继续取，直到 `has_more=0` 或已载入作品最旧一条早于窗口下界
   （`profileWalkStop` 纯函数，单测钉住）。

同时确认：**`bench-find` 没有调抖音 API，也不会被限流。** 它读的是页面自己发的请求
（`BROWSER_INIT_SCRIPT` 在页面世界挂钩 XHR/fetch），零额外出站。当时测下来纯 DOM 更差：
实测同一主页 DOM 累积 8 次滚动仍漏 2 条 7 天内的作品，且卡片点赞是约数（`22.5万`）。
**（2026-12-03 后被推翻，见 `commands.rs` 条目 64。）** 后来发现 `aweme/post` 在限流下会返
`200` 空体 / `status_code=0` 的伪成功，而 40 条环形缓冲又会被心跳挤掉 —— 那条「DOM 更差」
的实测里，被漏掉的作品其实是因为窗口下界停得太早；改成「滚动到攒够 N 条卡片」之后，
DOM 读全了，而 `net` 那条路仍会静默返回空。**`bench-find` 现在走 DOM**。

**残留**：命令只覆盖抖音（小红书 / 快手等的达人榜没有等价接口，仍走 `browser read`）。
`aweme/post` 是否触发按号而异，实测有一个主页四次都没触发——命令会如实报「未知」，
该条仍无定论（怀疑登录墙或该号的页面渲染路径），下一轮若要全平台覆盖，先查这一条。

### G16 · 一条链每天的「看过什么 → 定下什么」没有实体承载 ✅ 已闭合（2026-12-02）

**当时的断点**：台账有选题、素材、复盘，但没有「这一轮运营」这个概念。于是：

1. **输入是丢的。** 那一轮为什么推这条，只活在 Agent 当轮的上下文里。第二天再看，
   `sourceRefs` 只剩一串链接 —— 点开是另一个东西（热榜几分钟一刷），没人能复核。
2. **「方案」无处可落。** 选题在 `form` 授权之前没有落盘位置（O1 已记）。方案写在
   聊天里，跨轮就没了；写进 `form` 是把付费授权凭据当草稿纸。
3. **「这一轮走到哪」无法回答。** 只能自己把选题 / 素材 / 复盘三条线对着时间轴拼，
   每次拼法还不一样。

**决定**：新增 `runs` 集合，run 是**容器**，不是状态机。

- **输入快照而不是链接。** `sources[]` 每条存 `url / title / metric / benchmarkId`，
  一次 `sampledAt` 封盘。`metric` 存**原文**（`"5633 赞"` / `"热度 86000"`），不解析成
  数字 —— 同一个字段在不同平台是不同的量，解析成数字就得回答「是哪种」，而写的人
  往往不知道，这正是 G15 断点 2 的形态（把点赞写成播放）。
- **`kind` 由 store 派生，不信写者。** 与 `OpsSourceRef` 同一范式。
- **不存 `stage` 字段。** 走到哪从子项反推（`deriveRunView`）：`topic.runId` 反指 →
  素材 → `scheduledAt` → `published/unverified` → 复盘，取最远那条。存 stage 就是
  第二份真相，改挂 / 删子项时必然漂移。
- **反指而非列表。** `OpsTopic.runId` 单指；run 里不存 `topicIds[]` —— 一轮可产 0..n 条，
  列表存两份就要在删除 / 改挂时同步两处。
- **`blockedOn` 而不是「完成 / 未完成」。** 三道门（`form` / `formAspect` 人工写、发布要
  人看见页面并回读、对标候选要人点头）决定「每轮走完全流程」结构上不可能。记「停在哪、
  为什么停」，面板显示「停在 X 段 + 原因」。
- **`conclusion` 是 O1 的落点，但不是 `form` 的后门。** 方案是草稿，`form` 仍是人类
  专属的付费授权凭据；store 继续拒绝 Agent 写 `form`。

**与 H5 的调和**：H5 说「热点简报不落盘」（热榜半衰期 5–10 分钟，存下来的简报下一轮
看起来和今天一样）。run 的 `sources` **不是简报库**，是采样时刻的证据快照：它存在的
理由恰恰是「证明我当时看到的是这个」，而不是「给下一轮复用」。所以它带 `sampledAt`，
且不参与任何跨轮推荐。

**每轮上限 5 条（2026-12-02 追加）**：一轮扫榜动辄 149 条，全存下来面板「看了什么」
就是一堵墙，而其中 140 多条关联度是个位数 —— 对「当初为什么这么选」没有贡献。
上限落在**落库**这一层，不落在采集：扫榜仍全量喂给模型，少喂一条就漏一条机会。

- 上限值与报错话术在 store（`OPS_RUN_MAX_SOURCES`）和 CLI 两处对称，谁先到都报同一句
  「keep the highest-scoring ones」—— 报错要说清下一步，不是只说超了。
- **面板文案从「看了 N 条」改成「记下 N 条」。** 原措辞会让用户以为这一轮只扫了 5 条榜，
  据此判断 Agent 偷懒；`deriveRunView.sourceCount` 的注释同步说明它数的是快照不是采集量。

**落点**：`src-tauri/src/ops_store.rs`（`OpsRun` / `OpsRunSource` + 自定义 Deserialize
派生 `kind`、`OpsTopic.run_id`、`OpsItemKind::Run`、`upsert_run`、`validate_state` 的
source url 校验、4 条测试）、`src/shared/ops.ts`（类型 + `emptyOpsState`）、
`src/shared/ops-derive.ts`（`OPS_RUN_STEPS` / `deriveRunView` / `deriveRunViewList`，
7 条测试）、`src/cli/hamuna.ts`（`OPS_KINDS` / `OPS_SECTIONS` / `OPS_FIELDS.run` /
`topic.runId` / list 渲染 branch / sources url 校验 + 4 条测试）、
`src/renderer/components/ops/OpsRuns.tsx`（只读轮次视图）、`OpsPanel.tsx`、`ops.css`、
`chat.json` 双语、`OpsPanel.test.tsx` + `OpsPanel.start.test.tsx`（共 19 条）。

**面板形态（2026-12-02 定稿）**：轮次是面板的**默认第一屏**，四域降成顶栏的台账入口。
理由是打开运营面板的人第一个问题是「最近这一轮做了什么」，不是「给我四张可写的表」；
可写能力一条没少，只是不再占首屏。

- 轮次之间走**横轴**：一排等高卡片，卡上是日期 / 平台 / 目标 / 五段进度条 / 记下几条
  产出几条。轴上只放概览，因为七段细节同时横排会把每段压成两三列宽的字。
- 选中的一轮在下方走**竖轴**：看了什么 → 这一轮的结论 → 选题 → 内容 → 排期 → 发布 →
  复盘。已到达的段冷青实心点，未到达的空心并只留一行灰字（七段里常有四五段没走到，
  每段都吃满空白会把真正有内容的那几段推到屏幕外）。
- 空态 = 一句「还没有轮次」+ 一个「看台账」出口：轮次是只读记录，没轮次时人唯一能做的
  事就是去写台账。

**行内编辑（2026-12-02 定稿）**：**只有当下这一轮、且只有它当下那一段可写**，其余全部
只读。三把锁叠起来：

- **锁定轮次**：只有最新一轮（`deriveRunViewList` 的 `[0]`，按 `sampledAt` 降序）是
  「当下任务」。更早的轮次是历史，整块只读 —— 哪怕它某段没走完。
- **锁定段**：当下这一轮里，只有 `reached` 指向的那段可写。走到「内容」= 选题已定稿、
  内容还能改。`reached === null`（还没产选题）时把 `topic` 当当下段，因为那一轮的活
  就是产出第一条选题。
- **当下段给一个陶土小圆点**（`.ops-run-now`）：铅笔只在这一段出现，不标出来人会以为
  编辑功能坏了。

为什么锁历史：run 记的是「当初为什么这么选」。事后改它、或改它当时定下的选题角度，
复盘时就分不清是判断错了还是后来手滑改错了。要纠正历史判断就开下一轮。

- 铅笔挂在**行**上而不是段标题上：一轮常产出多条选题，段级铅笔点下去不知道改哪条。
- 加号只从**已经存在的那一层**长出来，且那一层还没有记录：选题←run、素材←还没素材的
  选题、复盘←已发布且还没复盘的素材。理由：`deriveRunView` 按 `topicId` 取第一条素材、
  按 `assetId` 取第一份复盘 —— 给已有记录的层再加一条，新记录在轮次里永远看不见，人会
  以为保存失败。
- 排期 / 发布没有自己的记录（排期是 `asset.scheduledAt`、发布是 `asset.status`），铅笔
  指向素材表单；不给铅笔才是死路，看到日期写错却改不了。
- 编辑走**台账那套现成表单**（`runEditToForm` 把 id 翻成整条记录再 `setForm`），没有
  第二条写入路径。新建时把归属一起写进去：`topic.runId` / `asset.topicId` /
  `review.assetId`。

**胶囊口径（2026-12-02 定稿）**：五颗域胶囊（方向 / 选题 / 素材 / 排期 / 复盘）全部保留。
竖轴回答「这一轮做了什么」，胶囊回答「这类东西整体什么样」（复盘趋势图与规律卡、素材池
按停滞天数排、选题池按平台分组）—— 两件事，删掉任何一边都会缺一块。

**残留（两条）**：

1. **CLI `ops list run` 不打印阶段**：单条记录手上没有子项，自己算一遍就会和面板
   算出两个答案。
2. **`ops-pipeline` skill 原本没有「开 run」这一步 —— 已补，2026-12-02。** 改之前
   11 个 `ops-*` skill 全文零命中 `ops add run` / `runId`：Agent 严格按 skill 走，
   会一路产出选题和素材，却**永远不建 run**，于是 G16 的 `sources` / `conclusion` /
   `blockedOn` 三个字段在真实台账里恒为空，面板第一屏的「最近这一轮做了什么」只能
   靠人手工补。落点：`agent-templates/sino/.claude/skills/ops-pipeline/SKILL.md`
   新增 `## 每一轮是一张 run`（开轮顺序 + 四条例外说明），并在「先看现场」的
   `ops list` 清单里加 `run`、kind 单数警告补 `run`。

   为什么放在 P0–P6 路由表**之前**：路由表回答「接着干哪段」，run 回答「这一轮是
   谁」。放进表里会和 P4（选题）缠在一起，读的人以为每推一段就要开一张 run ——
   而那正是「台账堆满零选题轮次」的来源。所以写成独立一节，先说清**哪些动作算开一轮**
   （P4 扫热点出选题、P5 冷启动）、哪些不算（P0–P3 是接着干已有的活）。

3. **`agent-templates/sino/CLAUDE.md` 仍不提 run。** 它的「工作区结构」把 `ops/`
   列成 `state.json / materials / assets`，「四段怎么串」表也只落到 `topics` /
   `assets` / `reviews`。CLAUDE.md 每次会话自动加载，skill 要等 Agent 决定读才读到，
   所以只装了 skill 的 Agent 在第一次打开面板前仍不知道有 `runs`。补法是把 run 写进
   那张表（它是「看过什么」的容器，不是第五段），是否需要同步由人定。
   → **已补，2026-12-03**：「四段怎么串」上方加 run 容器段（含「选题必须挂 `--run-id`」），
   「每个会话开始」第 1 步改成先 `ops list run --json` 看上一轮停在哪，
   CLI 速查表下加一条说明 `topic --run-id` 实际必填。

### G17 · 轮次是可选字段，于是真实台账里一条选题都没挂上去 ✅ 已闭合（2026-12-03）

**当时的断点**：G16 建了 `runs`，`ops-pipeline` 也写了「选题带着 `--run-id` 落库」。
但 `--run-id` 在 CLI 里只是**可选字段**，store 只存不查，于是三个产出选题的调用点
（`ops-topic` / `ops-benchmark-analysis` / `hot-riding` 的示例命令）**一个都没传**。
台账照常工作，选题照常落库，面板轮次视图永远是空的 —— 用户报的「Sino 整个发布没有创建轮次」
就是这个形状。发布本身确实没有自己的记录（G16 残留 1：发布是 `asset.status`），它靠
`run ← topic.runId ← asset.topicId ← asset.status` 反指链出现在轮次里；链在选题那一环就断了。

**决定**（用户拍板 A + 会话先查状态）：

- **`--run-id` 变成必填，且必须指向真的存在的 run。** 三扇门各拦一次但只写一份口径：
  CLI 在写之前读一次台账校验（`opsRunChainError`），store 在 `upsert_topic` 里再校验一次
  （面板 / 其它写者绕过 CLI 时兜底）。两边都只校验**这一次真的动了 runId** 的写，
  老台账里 `runId` 为空的独立选题仍能改其它字段，`--run-id ""` 在 update 里仍是合法脱钩。
- **报错自带下一步。** 缺 `runId` 时直接列出最近 5 个 run id 和 `ops add run` 的命令；
  否则调用方还得再 `ops list run` 一次，那一遍往返就是它下次跳过校验的理由。
- **不为了校验付往返。** CLI 只在「新建选题」或「update 动了 runId」时多读一次台账，
  改标题之类的补丁不受影响。
- **发布段只做链校验，不硬拦。** `ops-publish` 新增「开工前先读」里的三段反指链检查；
  任何一环断掉发布照做（素材到点了，拦住只会让内容烂在台账里），但要在交接里说清断在
  哪一环，并在发布后 `ops update topic --id … --run-id …` 把选题挂回去。手动导入的素材
  本来就没有 `topicId`，那是合法的。
- **会话入口先看轮次。** `agent-templates/sino/CLAUDE.md`「每个会话开始」第 1 步改成
  `hamuna ops list run --json`：上一轮停在哪决定了这一轮是接着做还是另开，不先看就容易
  把上一轮已经毙掉的角度再推一遍。

**为什么不选「发布也建一张 run」**：`ops-pipeline` 明写 P0–P3（把已排期的发出去、把做好的
素材排上）是接着干已有的活，不新开轮。给每段操作都套一张 run，台账里会堆满一条选题都没有
的轮次，面板第一屏全被它们占掉。

**落点**：`src-tauri/src/ops_store.rs`（`upsert_topic` 的 runId 存在性校验，只在
`patch.contains_key("runId")` 时生效）、`src/cli/hamuna.ts`（`opsRunChainError` 纯函数 +
`main()` 在 `ops/upsert` 前的条件预检）、`src/cli/hamuna.unit.test.ts`（4 条）、
`agent-templates/sino/.claude/skills/ops-topic/SKILL.md`（示例加 `--run-id` + 说明）、
`ops-benchmark-analysis/SKILL.md`、`ops-signal/references/hot-riding.md`、
`ops-publish/SKILL.md`（反指链检查）、`agent-templates/sino/CLAUDE.md`。

**残留**：面板 Hero 的「新建选题」仍不传 `runId`（`OpsPanel.tsx` 的 `onNewTopic`），
落下的是一条不属于任何一轮的选题。store 的校验只在 `patch.contains_key("runId")` 时触发，
所以面板这条路径**不会报错**，而是静默产出轮次视图里看不见的选题 —— 和这次要修的是同一个
形状，只是换了一扇门。从轮次竖轴点「再加一条选题」（`OpsRuns.tsx` → `runEditToForm`）
是带着 `runId` 的，那条路径没问题。

要不要让面板也强制选轮次，取决于「人能不能手动起一条不属于任何一轮的选题」这个产品问题
（`OpsTopic.run_id` 的注释写的是「`None` = 老记录或临时起意」）。**未处理，留给下一轮定。**

### G18 · 发布缺两个必做动作（图文 BGM、话题），复盘没有定时器，也没有横看三个 run 的入口 ✅ 已闭合（2026-12-04；任务创建改由 App 承担，2026-12-05）

**当时的断点**：用户原话两条 ——「抖音发布图文可以添加背景音乐，发布时要选择一个合适的音乐、
话题」「每一个 run 都要在发布之后要定好何时复盘（添加一个每日定时的复盘任务，每个复盘任务
都要复盘最近的三个 run 发布的内容并沉淀反思内容到知识库供下次选题时参考）」。清点下来是
三个独立的洞：

1. **`ops-publish` 只写了话题「写进简介」，完全没提背景音乐。** 抖音的发布图文页有音乐入口，
   不选就是静音图文 —— 完播和停留都吃亏，而且**事后补不了**（改稿 = 删稿重发）。
   `compliance-gate.md` 里虽有「版权音乐」节，那是**风险判断**，不是**发布动作**。
2. **复盘没有任何定时器。** `ops-review` 写的是「投放几天后」，没有具体时间点，也没有
   谁来触发。`HEARTBEAT.md` 里甚至写着「不要自作主张写复盘」—— 于是复盘只能靠人想起来。
3. **复盘的范围是一条素材，不是一轮。** 单条数据的绝对数得不出规律；要横看最近几轮才看得出
   「同题材这轮比上轮好」「同一轮里这条明显好」。而 `runs` 建了之后，复盘段从来没引用过它。

**决定**：

- **BGM 写进 `ops-publish` 第 5 步，作为发布必做动作。** 只说「从平台自带曲库挑、节奏匹配
  不挑最火、选中后回读确认」—— 不写具体选择器，因为页面结构会变，`browser fields` 才是
  唯一可靠的。硬红线：**不下载外部音乐上传**（版权 + 平台对非曲库音频单独限流）。
  选不到合适的宁可不加，在交接里说一句，不要拿不搭的凑。
- **话题明确「写进简介正文的 `#`」，个数按 `limits.topicMaxCount`。** 之前只在一处散文里
  带过，容易被当成独立输入框去找。
- **复盘时间从 `publishedAt` 推，不新增字段**（用户拍板）。+24h 首复 / +72h 补数 / +7d 定论。
  理由是 `run` 和发布之间没有直接关系（`run ← topic ← asset.publishedAt`），一轮发两条、
  相隔几天，一个 run 一个时间点说不清；而 `asset` 加字段要多一处写入门、面板多一栏。
  代价是 `publishedAt` 必须写对 —— 所以 `ops-publish` 和 `HEARTBEAT.md` 都加了一句
  「写真实发布时间，不是点击时刻」。
- **每日定时复盘由 App 自动建**（2026-12-05 修订，原决定是「Agent 首次跑复盘时自建」）：
  `sino-daily-review` 由渲染层在「这个工作区进入运营状态」时幂等创建并启动。**提示词只指路
  不抄正文**（指向 SKILL.md 的「每天做什么」），否则模板升级时 cron 里那份副本不会跟着改。
  cron 任务不在模板文件里，模板拷过去不会带任务 —— 这就是为什么要建，而不是写死在模板里。
  **为什么改掉「Agent 自建」**：那条路径和 `HEARTBEAT.md` 的「别自己重建，等用户点头」互锁
  —— Agent 等一次「第一次跑复盘」，心跳又不许建，结果谁都不动，实测这条任务从来没被建出来过
  （就是下面残留 #2）。写者只能有一个，而判「这是不是 sino 工作区」只有渲染层做得到。
- **沉淀只落两处，不建第三处「知识库」**（用户拍板）：可执行的一句话规律 → `rules`
  （自带 freshness / 30 天过期 / 面板可见 / 选题时会读）；跨轮的判断 → `memory/topics/`。
  再加一个集合，同一句结论会有三个版本，下一轮读到哪份取决于运气。
- **复盘范围 = 最近三个「有已发布素材」的 run。** 顺着 `run ← topic.runId ← asset.topicId`
  挑。一条都没发出去的 run 不是复盘对象（那是 `blockedOn` 的事，归 `ops-pipeline`）。

**为什么没给 run 加 `reviewAt`**：一轮常产出多条选题、分几天发，一个时间点说不清；
而且「何时复盘」是发布的结果，不是这一轮的输入，挂在 `run` 上会把两件事混成一个字段。

**落点**：

- `agent-templates/sino/.claude/skills/ops-publish/SKILL.md`：第 5 步加「话题」「背景音乐」
  两节；第 6 步完整性关加上 BGM；第 8 步补 `--published-at` 口径；新增第 9 步「定复盘时间」。
- `agent-templates/sino/.claude/skills/ops-review/SKILL.md`：新增「每天定时跑一次」
  （cron 建法 + 去重）、「每天做什么」（三步）、「什么时候复盘」（24/72/168h 表）、
  「横看最近三个 run」（含反指链走法和两处沉淀的取舍表）。
- `agent-templates/sino/CLAUDE.md`：闭环那段加「发布不是终点 / 每日复盘任务 / 只落两处」；
  「每个会话开始」第 5 步改成按 24h / 72h / 7d 判断该不该复盘。
- `agent-templates/sino/HEARTBEAT.md`：巡检项改成按节点判、**心跳里不做复盘**（会和
  `sino-daily-review` 撞车）、顺带查任务还在不在；发布项补 `--published-at` 口径。

**残留**：

1. ~~**音乐入口的选择器没实测。**~~ **已闭合 2026-12-04**（真机走完图文发布）。顺带测出
   三个此前是猜的值，全部已在 `src/shared/socialPlatforms.ts` 改正：

   | 项 | 旧值（错） | 实测 |
   |---|---|---|
   | `maxTitleLength` | 30 | **20**（标题框角标 `0/20`） |
   | `maxImages` | 12 | **35**（「最多支持上传35张图片」） |
   | `imageFormats` | 无 webp | 含 **webp** |

   还有一条结构性发现：**标题和正文是两个框**（`input[placeholder="添加作品标题"]` +
   `[contenteditable]`），不是原先写的「同一个描述框」。描述框是富文本，`browser fill`
   对它无效，必须 `execCommand('insertText')`。

   以及话题：**纯文本 `#xxx` 不构成话题实体**。编辑器里只是普通 span，平台不认；
   真话题是 `<div data-mention>`，只能点推荐标签或 `#添加话题` 按钮产生。

   全部细节落在 `memory/topics/douyin.md`（工作区，不随模板同步 —— `memory` 在
   `userOwned` 里），`ops-publish` 第 4 / 5 步已按实测改写。
2. ~~**`sino-daily-review` 的首次创建没人验证过。**~~ **2026-12-05 已改路径并闭合创建环节**：
   创建从「cron session 里跑 `hamuna cron add`」换成「渲染层幂等 ensure」（见上面「决定」节的
   修订说明）。落点：

   | 文件 | 改了什么 |
   |---|---|
   | `src/renderer/components/ops/sinoDailyReview.ts` | 纯函数：按 `name` 判重、构造 `CronTaskConfig`、`shouldStartExistingTask`。**`tz` 显式给** —— Rust 在 `tz: None` 时退回 UTC，不写 tz 这条任务会在北京时间 18:00 跑。 |
   | `src/renderer/components/ops/sinoDailyReviewClient.ts` | `ensureSinoDailyReviewTask`：查 → 缺就建 → 建了就 `startCronTask`（`cmd_create_cron_task` 只写 store，不启动调度）。 |
   | `src/renderer/pages/Chat.tsx` | 两个触发点共用同一个幂等入口：① 挂载 effect，已引导过的工作区判一次冷启动，非冷启动才补建（点过「以后再说」的空工作区不建，否则是另一种骚扰）；② `handleWizardDone`。模块级 `SINO_DAILY_REVIEW_ENSURED` 防重复 IPC，失败时撤掉守卫让下次挂载重试。 |
   | `agent-templates/sino/.claude/skills/ops-review/SKILL.md` | 「第一次跑复盘时建」→「App 建，你只核对；不在就报用户，用户点头才手补」。保留 `hamuna cron add` 段（用户点头后的兜底）与「同名建两条」警告。 |
   | `agent-templates/sino/HEARTBEAT.md` | 「等用户点头」→「直接报，别自己重建」。 |
   | `agent-templates/sino/CLAUDE.md` | 「第一次跑复盘时建」→「App 自动建，Agent 只核对」。 |

   **仍然欠的**：cron session 跑起来之后「→ 隐藏采集器 → `browser net` 读数据页」那条执行链
   仍未实测（复盘是只读操作，不需要人看着）。创建环节与执行环节是两件事，前者现在闭了。
3. **「最近三个 run」的挑法依赖 `topic.runId` 全部有值。** G17 之前建的选题没有 `runId`，
   那些 run 在复盘视图里会漏掉。老台账要么补齐，要么接受这段历史数据不进复盘。
4. **发布后的作品列表回读没验。** `workListUrl` 打开后能读到「作品 (6)」的分组头，
   但具体条目列表要等异步渲染；本次 `browser eval` 连续超时，`browser read` 只拿到
   脚本注释。**没验证「怎么从列表里读回作品 id」** —— 而那正是 `published` 状态
   （必须带 `--platform-work-id`）的唯一证据来源。下次用 `browser read` + 等待，
   不要用 `eval`。
5. **本次只走到「填完文案 + 选好 BGM」，没点发布。** 用户没有授权发这条测试内容，
   所以「发布按钮 → toast 判定 → 作品列表回读」整条链仍未实测。`publishVerdict` 的
   词表来自 Easel，不是本机跑出来的。

### G19 · 「自动运营」开关：无人值守跑完整一轮 ✅ 已闭合（2026-12-05）

**当时的断点**（用户原话：「再加一个自动运营开关，打开后自动 cron 跑完整 pipeline，
不需要人确认」）。表面上只是「缺个开关」，清点下来是四个互相独立的洞 —— 前三个任一
没堵，那个开关打开也只是从「不发」变成「假装发了」：

1. **`handleBrowserPublish` 的 `userWatching` 硬闸。** cron 会话没有 Chat 标签页 →
   浏览器落在隐藏采集器 → `is_user_watching` 恒 false → 硬失败。这才是「不需要人确认」
   的真障碍，不是 SDK 的工具审批弹窗（那个已经有 `autoPublish` 管）。
2. **自动档的沉淀进不了选题。** `ops-review` 新规则一律 `proposed` 等用户升 `active`；
   `ops-topic` 只读 `active` → 无人值守时复盘每天在跑，结论永远不参与选题。和 G18 修掉的
   「等一次首次复盘」是同一种死锁：自动流程里有一环只能由人推进，那一环就是断点。
3. **开关能被 Agent 自己打开。** `ops` 不在 `handleConfigSet` 的 `protectedKeys` 里 →
   `hamuna config set ops.autoRun true` 一句话就给自己授予了自动发布权，闸门等于装饰。
4. **关掉开关不表示停止。** 只做「打开就建任务」的话，用户撤销授权后那条 cron 还在每天
   跑、每天发。「已经撤销的授权继续执行」是这类开关最坏的失效方式。

**决定**：

- **授权族两格，一个写者。** `config.ops` 从单格扩成 `{ agentMaySetForm, autoRun }`。
  `autoRun` = 用户事先授权「无人值守也允许发布」，缺省 `false`；UI 上两格共用
  `PublishAuthorizationSection` 的同一个 `writeOpsGrant`，走 `atomicModifyConfig`
  （根级浅合并会抹掉整份 `ops`）。**不加「工作区级」开关** —— 授权是机器级的，
  和 `socialAccounts.*.autoPublish` 同一形状，纵向切一份会让「这个任务为什么能发」说不清。
- **放行的只是「有没有人看」，不是其余三道。** `isOpsAutoRunEnabled()` 每次发布现读
  `config.json`（关掉必须立刻生效；读不到一律按 false），只解掉 `userWatching`；
  平台域校验、按钮就绪等待、发布后回读核实一律保留，读不到作品 id 仍只能 `unverified`。
- **`ops` 进 `protectedKeys`。** 与 `socialAccounts` 同一条理由：携带无人值守的对外授权，
  CLI 能写就等于 Agent 能自我授权。报错文案指回设置页。
- **规则读侧放开到 `proposed`，写侧不动。** `ops-topic` 同时读 `active` 与 `proposed`，
  后者只当灵感、不进依据；`ops-review` 升级仍只归人 —— 自动档也不许自己升，那等于替人
  盖章，面板上「已验证」会变成假的。
- **时序：复盘 10:00 → 自动运营 10:30。** pipeline 不吃当天没沉淀完的规则（用户纠正，
  原先是反的）。所以 `sino-auto-run` 的 prompt 指向 `ops-pipeline` 的「无人值守完整一轮」
  一节，那一节明说不包含 review 段 —— 重复采集会把 `reviews` 灌成噪声。
- **开关双向同步任务，不是只建不停。** `syncSinoAutoRunTask(workspacePath, enabled)`：
  开 → 幂等 ensure（已有则不重复建）；关 → `stopWorkspaceTaskByName`（`status: 'auto-run disabled'`）。
  判据写死一条命令 `hamuna config get ops.autoRun`，文档里每处例外都指向它，不做二次推断。
- **两条 cron 任务共用骨架。** `sinoCronTasks.ts`（spec 类型 / `findTaskByName` /
  `resolveCronTimezone` / `buildTaskConfig` / `shouldStartExistingTask`）+
  `sinoTaskEnsure.ts`（`ensureWorkspaceTask` / `stopWorkspaceTaskByName`）。原来两条任务
  会重复 90% 的代码 —— 加第三条时必然漂移。`permissionMode` 故意不传（空串是哨兵，
  执行时走 `resolveCronPermissionMode`）；`tz` 显式给（Rust 缺省 UTC，见 G18 残留 #2）。

**落点**：

- `src/shared/config-types.ts`：`ops` 类型扩到 `{ agentMaySetForm?, autoRun? }`，注释写明
  打开后放行哪道闸、保留哪几道。
- `src/server/browser/browser-api.ts`：`isOpsAutoRunEnabled()` + `autoRunGranted` 分支；
  只解 `userWatching`，后面三道不动。
- `src/server/admin-api.ts`：`ops` 进 `protectedKeys` + 专门拒绝文案（指回设置页）。
- `src/renderer/pages/settings/sections/PublishAuthorizationSection.tsx`：第二行
  「自动运营」开关，与形态授权共用 `writeOpsGrant`。
- `src/renderer/components/ops/sinoCronTasks.ts`（新）、`sinoTaskEnsure.ts`（新）、
  `sinoAutoRunClient.ts`（新）、`sinoDailyReview.ts`（重写为两个 spec +
  `SINO_AUTO_RUN_*`）、`sinoDailyReviewClient.ts`（缩成一行委托）。
- `src/renderer/pages/Chat.tsx`：挂载 effect 里 `syncSinoAutoRunOnce(agentDir, autoRun)`，
  键带开关值，改开关即重跑。
- `agent-templates/sino/.claude/skills/ops-pipeline/SKILL.md`：心跳 / 定时任务段重写成
  保守档 / 自动档两档 + 「无人值守完整一轮」六步。
- 同步：`ops-publish/SKILL.md`、`ops-topic/SKILL.md`、`ops-review/SKILL.md`、
  `05-OPS.md`、`HEARTBEAT.md`、`sino/CLAUDE.md`（每处「必须有人看着」都指向
  `ops.autoRun` 这唯一例外）。
- `scripts/sino-template-references.unit.test.ts`：+2 断言（五份文件都指向
  `ops.autoRun` 且判据唯一；`proposed` 读侧放开但升级只归人）。
- `src/server/browser/browser-api.unit.test.ts`：+3 用例（autoRun 放行但仍等就绪 / 回读；
  放行后域外页面照样拒；开关值非字面量 `true` 一律不放行）。
- `src/renderer/components/ops/sinoCronTasks.test.ts`（新）+ `sinoDailyReview.test.ts`
  （重写，含 10:00 < 10:30 时序断言）。

**残留**：

1. **开关三条动作真机未验（阻塞在「谁来拨开关」）。** 需要验的三条：开 → `sino-auto-run`
   建出并 running（`30 10 * * *` / Asia/Shanghai）；关 → 任务被停；开 + `userWatching:false`
   → `browser publish` 放行到域校验。

   **已验证的那一半（2026-12-05）**：`autoRun: false` 时闸门正确拒绝 —— 无 Chat 标签页的会话
   里 `hamuna browser status` 报 `surface: collector (nobody is watching)`，
   `hamuna browser publish --platform douyin` 直接回
   `Publishing needs the user to be watching this page…`。这证明「隐藏采集器 → userWatching=false
   → 闸门拒绝」在真机上成立，而不是只在 mock 里成立。sino 工作区当前只有 `sino-daily-review`
   一条任务，没有 `sino-auto-run`，与 `ops` 为 `null` 一致。

   **为什么另一半没验**：打开 `ops.autoRun` 的唯一合法入口是设置页「运营」组那个开关。
   绕过它的两条路都被正确拦下了 —— 直接 `withConfigLock` 写盘、以及
   `hamuna config set ops.autoRun true`，拦截理由一致：那等于 Agent 自我授权无人值守发布到
   用户真实账号。**这不是待办，是设计生效**：验证这件事本身必须由人提供授权。
2. **`autoRun` 与 `agentMaySetForm` 的耦合 ✅ 已拆（2026-12-05）。** 不是拆成两个独立开关，
   而是在读侧把 `autoRun` 也算进形态授权：`config_io.rs::read_agent_may_set_form_effective()`
   返回 `agentMaySetForm || autoRun`，`ops_store.rs::agent_may_set_form()` 只调这一个函数。
   所以「只开 `autoRun`」不会再让 produce 段卡在写不进 `form`；反过来只开
   `agentMaySetForm` 不会放开发布。两个开关的语义因此是包含关系，不是并列关系。
   单测：`config_io.rs` 的 `read_agent_may_set_form_effective` 四个用例（两个开关各自单独为真、
   都假、非 bool 值）。
3. **`video_clip`（lemo）运行时 ✅ 已接线并实测（2026-12-05）**，但**音频混流那一步有一处
   真实断点**，见下。

   **已实测可用**：`~/.hamuna/lemo/library` + `venv` 就位（`kokoro-onnx` / `edge-tts` /
   `faster_whisper` / `numba` 全部可 import）；`core/render/still.mjs` 出 1080×1920 单帧；
   `video.mjs` 出 `1080x1920` 与 `1920x1080` 两支 h264 成片（3 秒 / 72 帧）；
   离线 `core/tts/tts.py` 中文旁白出 24kHz wav。SDK 子进程的两个变量
   （`LEMO_OPUSCAR_HOME` / `PLAYWRIGHT_CHROME`）由 `agent-session.ts:5965-5980` 注入，
   不依赖 `PATH` 上的 python。

   **断点：`core/render/mux.sh` 拿不到随包的 ffmpeg 7。** 实测在 sidecar 真实 PATH 下
   `ffmpeg` 解析到 `/usr/bin/ffmpeg`（6.1.1），`mux.sh` 直接拒：
   `needs ffmpeg 7 or newer, found 6.1.1-3ubuntu5`。原因不是没打包 ——
   `system_binary.rs::append_app_local_runtime_dirs()` 确实把 app-local 目录推进了 sidecar 的
   PATH（`/proc/<sidecar>/environ` 实测在第 36 位），但它是 **append**：`augmented_path()`
   以集成的那条 PATH 为底，把它接在 `/usr/bin`（第 24 位）后面。`agent-session.ts`
   没有再动这个相对顺序（`pathIncludes` 命中已存在的项就跳过，所以 `/usr/bin` 不会被提到前面，
   随包目录也不会）。
   影响面仅限需要 ≥7 的 `mux.sh`：`video.mjs` 只调 `-c:v libx264`，6.1 也能出片
   （1080x1920 与 1920x1080 都已实测）。

   **修法必须在 owner 上改。** PATH 优先级的唯一 owner 是 `augmented_path()`（Rust），
   `agent-session.ts` 只是再补一遍 GUI 启动会缺的目录。现在的构造顺序是
   `用户原 PATH → app-local runtime → /opt/homebrew、/usr/local、/usr/bin 等兜底`，
   问题在第一步：GUI 进程的「用户原 PATH」本身就是系统 PATH，Linux 与 macOS 都含
   `/usr/bin`，所以随包 ffmpeg 永远排在系统那份之后。目标顺序是
   `用户原 PATH → ~/.hamuna/bin 与 npm-global/bin → app-local runtime → 系统兜底`。
   **不能直接前插 exe 目录了事** —— 实测 `/home/hmcz/.cargo/shared-target/debug/` 里就有
   382MB 的 `hamuna` App 二进制，前插会把 CLI 换掉；prod 安装目录同理。

   这条改动横跨所有子进程（node / git / python / npm 的解析顺序都会变），属于架构层
   变更，未获授权前不动。

   **现状的直接影响**：`video.mjs` 出无声成片可用；带旁白的成片（TTS → `mux.sh`）
   会停在版本检查。也就是说 `video_clip` 目前只能交付无声片。验证时我是手工
   `PATH=<随包目录>:$PATH sh core/render/mux.sh …` 绕过去的（出片成功，实测
   `-14.0 LUFS / LRA 20.0 / Peak -13.3 dBFS`），但**sino 里的 Agent 拿不到那个目录路径** ——
   没有任何 CLI 或环境变量把它暴露出来。所以这条不能当成「已有临时办法」记，
   它是真断点。`generation-channels.md` 里「报这句就把随包的排到前面」对 Agent 是
   不可执行的指令，修 PATH 之后应当改掉这句。

#### G19 修正（2026-12-05）：授权降到工作区级 + 设置胶囊 + 自动抓评论

阶段 4 收尾后回头看 G19，发现三条当时的决定站不住。**这一节覆盖上文 G19「决定」里的
第一条与第三条，其余（只解 `userWatching`、`ops` 进 `protectedKeys`、`proposed` 读侧放开、
时序 10:00→10:30、双向同步任务）不变。**

**为什么推翻「授权是机器级的」。** 原论证说「纵向切一份会让『这个任务为什么能发』说不清」。
实际相反：这台机器上可以有两个工作区各自卖不同的东西、用不同的号；全局一份 `autoRun`
等于在 A 号上授权无人值守发布，B 号跟着一起放开。那不是「说得清」，那是**授权对象错了**——
无人值守发布授权到号、授权到内容，不是授权到这台机器。所以设置整体搬进
`ops/state.json::settings`（`OpsSettings` 单例，形状同 `OpsStyle`）。

**存量迁移只做一次，且只有一个写者。** `cmd_ops_settings`（Rust `ops_store.rs`）是「生效设置」
唯一权威：本工作区从未写过 `settings` 且全局 `config.ops.autoRun === true` → 视为开，写回台账。
renderer 不重写第二份迁移规则——两处各写一份必然漂移，面板显示与发布闸门会对不上。
`config.ops` 的类型保留，注释改成「只作存量迁移来源」。

**闸门读的是生效设置端点，不是裸台账。** 读侧 `isOpsAutoRunEnabled(workspace)` 最初写成
`/api/ops/read` + 「`settings` 缺失就回落全局 `config.ops`」——这等于在 TS 里把 Rust
`workspace_settings()` 的迁移规则**再实现一遍**。两处必然会漂：Rust 改了缺省值 / 加了新字段，
TS 那份不动，症状是「面板显示关着、任务还在发」。所以加了只读端点
`/api/ops/settings`（handler 直接调 `ops_store::effective_settings`），Node 只读它，
读不到一律 false。这个端点**不含写能力**：写设置仍只走 WebView 那扇门（记 `User`）。

**面板上终于有地方拨开关了。** 原 G19 的开关落在设置页「运营」组，但用户要的是运营 panel
里的一个设置胶囊。新增 `OpsSettingsPane.tsx`：自动运营 / 自动复盘 / 自动抓评论三个开关 +
评论采集三个旋钮（每个对标号看最近几条作品、每条作品看前多少条评论、每隔几小时跑一次）。

**评论采集是从零加的一条新链，不是开关已有能力。** 它有三个必须分开的概念：

- **自己作品下的评论 → 复盘材料**（`origin: own`，缺省）。它们是「观众对我做的东西怎么说」，
  喂 `ops-review`。
- **对标号作品下的评论 → 获客线索**（`origin: benchmark`，必须带 `benchmarkId`）。
  它们是「谁在看同类内容、且在问能不能买」，进 `clues` 让 Agent 排序，**永不互动**
  （不点赞、不关注、不发私信、不回别人的评论）。`upsert_clue` 对 `origin=benchmark`
  缺 `benchmarkId` 直接拒。
- **需求信号只从自己作品的评论里出。** `candidate-batch.md` 的 `comment_demand_insight`
  改名 `clue_demand` —— 拿别人受众在别人选题下说的话当自己的题材需求，是错的输入源。

**获客线索按采集时间只留 3 天。** `ops_store.rs::prune_stale_benchmark_clues`（挂载在
`read` 与 `upsert`）：只清 `status === 'new'` 且 `origin === 'benchmark'` 的；`qualified`
（人已经认领去跟进）、`archived`、以及所有 `origin = own` 的不动。用 `createdAt` 而不是
平台发布时间——平台时间可能是三年前的爆款，采集进来就是「刚发现的」。

**拨开关即时生效。** 原先三段同步只在 Chat 挂载时读一次设置，用户在面板上关掉「自动抓评论」
要等下次切 Tab 才停任务，中间它照常按旧频率采集。Chat 监听 `ops:changed`（台账唯一刷新信号，
Rust 写成功后 emit），比对 `workspacePathsEqual`，重读设置后重跑三条同步。守卫键含开关值，
值没变不重复跑；`config.ops?.autoRun` 从依赖里去掉（全局那份只作迁移来源）。

**Agent 侧判据跟着换：`hamuna ops settings`，不再 `config get ops.autoRun`。**
授权降到工作区级后，全局那份只剩迁移语义，Agent 读它会在「本工作区已关、全局还开着」时
答成「可以发」—— 那正好是授权被绕过去的那种失败。所以：

- `ops-pipeline` / `ops-publish` / `HEARTBEAT.md` / `ops-produce` 里所有「先查授权」的写法
  统一换成 `hamuna ops settings --json` 看 `settings.autoRun`；`ops-produce` 的设置页指路也
  改成「运营面板的设置胶囊」，形态授权读 `settings.agentMaySetForm`（`autoRun` 蕴含它）。
- CLI 加一个只读命令 `hamuna ops settings`（`buildRoute` → `ops/settings`，经
  `src/server/index.ts` 路由到 `admin-api.ts::handleOpsSettings` → `/api/ops/settings`）。
  不提供写入口：写设置仍只走 WebView 那扇门（记 `User`），否则 Agent 能给自己授权。
- 测试把旧写法钉死：`scripts/sino-template-references.unit.test.ts` 断言 `ops-pipeline/SKILL.md`
  **必须含** `hamuna ops settings` 且**不含** `hamuna config get ops.autoRun`；`HEARTBEAT.md` /
  `ops-produce` 的断言从 `/ops\.autoRun/` 放宽到 `/autoRun/`（正确写法是 `settings.autoRun`）。

**落点**：

- `src/shared/ops.ts`：`OpsSettings` / `OpsCommentScan` / `OpsClueOrigin`；`OpsClue` 加
  `origin` / `benchmarkId` / `sourceUrl`；`OpsState.settings`。
- `src-tauri/src/ops_store.rs`：`workspace_settings()` + 一次性迁移；`prune_stale_benchmark_clues`
  （3 天 TTL，两个挂载点）；`upsert_clue` 的 `origin=benchmark ⇒ benchmarkId` 校验；`ops:changed`。
- `src-tauri/src/ops_store.rs`：`cmd_ops_settings`（生效设置唯一权威，renderer 经 `lib.rs` 注册）。
- `src-tauri/src/management_api.rs`：`/api/ops/settings`（`ops_settings_handler` → `effective_settings`），
  给 Node 侧闸门用的只读入口；`Cargo` 无新依赖。
- `src-tauri/src/config_io.rs`：删掉 `read_agent_may_set_form` / `read_agent_may_set_form_effective`
  （全局槽位不再承载形态授权，只剩 `read_auto_run` 供迁移），`ops_grant_tests` 重写三例。
- `src/server/browser/browser-api.ts`：`isOpsAutoRunEnabled()` 读 `/api/ops/settings`，
  删掉 `loadConfig` 与「settings 缺失回落全局」的 TS 版迁移。
- `src/renderer/components/ops/OpsSettingsPane.tsx`（新）+ 运营 panel 的设置胶囊。第一行是
  「允许 Agent 自动定形态」——它在设置页被删掉后需要一个新的入口；`autoRun` 开着时该格
  `locked`（显示为开且不可拨），因为 `autoRun` 蕴含它。
- `src/renderer/pages/settings/sections/PublishAuthorizationSection.tsx`：**删掉**「自动运营」与
  「自动定形态」两格（连同 8 个 i18n key）。发布闸门改成先读台账后，这两格会「看起来开着、
  实际不生效」；两个入口两个写者必然漂移，删掉重复的那一个，只留 `socialAccounts.*.autoPublish`。
- `src/renderer/components/ops/sinoDailyReview.ts`：新增 `SINO_COMMENT_SCAN_SPEC`（`0 11 * * *`）
  与 `commentScanSchedule(intervalHours)`；`sinoCommentScanClient.ts`（新）开/停/改排期。
- `src/renderer/pages/Chat.tsx`：`ops:changed` 监听 + 三段同步键含开关值。
- 文档：`ops-review/SKILL.md`（新「自动抓评论」一节 + `--intent` 五档 + 3 天 TTL）、
  `05-OPS.md`、`sino/CLAUDE.md`、`ops-topic/references/candidate-batch.md`、
  `bundled-skills/hamuna-cli/SKILL.md`（新命令 `hamuna ops settings` + 「读工作区级授权、
  不读全局槽位」段）、`ops-pipeline` / `ops-publish` / `ops-produce` / `HEARTBEAT.md`
  （判据从 `config get ops.autoRun` 换成 `hamuna ops settings`）。
- CLI：`src/cli/hamuna.ts` 的 `buildRoute` / `buildRequestBody` / `printResult` 三处加
  `ops settings` 分支 + `printOpsSettings()`；`src/server/admin-api.ts::handleOpsSettings`
  转发 `/api/ops/settings`；`src/server/index.ts` 注册 `ops/settings` 路由。只读，无写入口。
- 版本：`CLI_VERSION` **81** / `SYSTEM_SKILLS_VERSION` **108**（Rust 常量、Rust 断言、
  TS 常量三处拉齐）。81 的理由是旧 CLI 只会读全局槽位，对「本工作区已关」的判据会说反。
- 测试：`browser-api.unit.test.ts` 五个 publish 用例改成「state + `/api/ops/settings`」两次探测，
  新增「设置读不出来 → 按未授权处理，不放行」；`scripts/sino-template-references.unit.test.ts` 加
  「需求信号只从自己作品评论里出」断言 + 「`ops-pipeline` 必须走 `hamuna ops settings`、
  不许再写 `hamuna config get ops.autoRun`」双向断言；Rust `prune_stale_benchmark_clues` 四用例
  + 迁移用例 + `settings_cannot_be_written_by_the_agent`。

**残留**：

1. **3 天 TTL 无法区分「同一个意向客户第二次来问」。** 天然键是 `platform + commentId`，
   同一个人的新评论是新 id，会重新进来 —— 这是对的；但他旧的那条被清掉后，台账里就没有
   「这人问过一次」的历史。要保留联系人历史得另建实体，不在本轮范围。
2. **NC / 商业化边界仍是文档级。** 获客线索来自对标号公开评论，能读到、不能互动；这条靠
   skill 文档约束，没有机械门。

### G20 · 采完不关浏览器：agent 侧根本没有 close 入口 ✅ 已闭合（2026-12-05）

**故障模式**：Sino 每一轮都要开浏览器 —— 扫热榜、读对标主页、拉数据页、抓评论。
每一页都是一整个 WebKit / WebView2 进程，还押着这个工作区的浏览器数据目录。

采完之后没有任何东西收得回来。agent 侧三层都缺这个动词：

| 层 | 现状 |
|---|---|
| CLI | `hamuna browser` 有 open / tabs / select / read / …，没有 close |
| Sidecar | `handleBrowserAction` 的 switch 没有 `close` 分支 |
| Rust Management API | 18 条 `/api/browser/*` 路由，没有 close |

Rust 里确实有 `cmd_browser_close_tab` / `cmd_browser_close_owner`，但它们是 Tauri command，
只给渲染器用（关面板、面板卸载时清理），agent 拿不到 browser tab id。

**唯一兜底是 idle reaper，它只覆盖三分之一的情况。** `stale_collectors` 收的是
`headless && !board_visible` 且带时间戳的：面板标签页永远不回收（面板关了走的是
`cmd_browser_close_owner`，面板开着就一直活）；采集器一旦被用户从托盘接管到板子上
（`board_visible`）也不再回收。会话结束也不回收 —— `session_lifecycle.rs` 与
`sidecar/manager.rs` 都不引用 browser。所以一次采集中途停止、或者用户接管看了一眼之后
就把板子收起来，那个 webview 会一直活到 App 退出。

**改成什么**：

- Rust `browser_api.rs::browser_close_handler`（`POST /api/browser/close`）。要求非空
  session id —— `resolve_owner` 空 id 会兜底到 `any_owner()`（全 App 最近用过的浏览器），
  关掉那个可能就是别的工作区正在登录的页面。逐条 `BrowserManager::close_tab` 出注册表，
  走的是与 `close_tab` command、reaper 相同的那条路，不留幽灵 tab。
- **保留一条：`board_visible` 的采集器。** 板子正显示那一页，人可能正在扫码 / 输验证码，
  那是人的页面。跳过的条目带原因回给调用方，否则下一次 `browser list` 看起来像没关。
  判据用 `board_visible` 而不是 `is_user_watching`：面板分屏是 agent 这次任务开出来的，
  「做完了」就该还回去，拿 `is_user_watching` 会让 Chat 会话里的 close 永远无效。
- `BrowserManager::close_tab` 补 emit `browser:tab-closed:{owner}`。原来它只对 headless
  发 `collector-board:changed`，非 headless 一个事件都不发 —— 因为以前只有渲染器自己调
  close，strip 自己就更新了。现在 Rust 能单方面关面板 tab，不发事件 strip 就留下一个
  指向已销毁 webview 的行。`BrowserPanel.tsx` 监听该事件：从列表移除、活动 tab 被关时
  提升 `remaining.at(-1)`（与 `close_tab` 的提升规则一致，`tabs_of_owner` 按 createdAt 升序）、
  最后一个被关时 `onClose()`。
- Sidecar `handleBrowserClose` + `case 'close'` + default 文案补动词。
- CLI `buildRoute` 默认分支已经能产出 `browser/close`，`buildRequestBody` 靠 browser 分支
  末尾的 `return base` 兜住，实际只改 `printBrowserResult`（打 closed / kept 两段）与
  `TOP_HELP`。
- 文档：`hamuna-cli/SKILL.md` 的 browser 段（新增「采集完自己关掉」+ close 边界）、
  sino `CLAUDE.md` 速查表、`05-OPS.md` 新节「采集完就把浏览器关掉」、
  `ops-signal`（取数表第三步）、`ops-review`（取数段）。
- 版本：`CLI_VERSION` **82** / `SYSTEM_SKILLS_VERSION` **109**（Rust 常量、Rust 断言、TS 常量）。

**为什么不是「定时清理」**：加一个更勤的 reaper 是在症状上叠一层 scheduler —— 它依然猜
不到「这一轮用完了」，只是猜得更频繁，代价是可能关掉用户刚接管的那一页。缺的是动词，
补的是动词。

### G21 · 单条爆款拆不透，也没有跨账号横向对比 ✅ 已闭合（2026-12-06）

**故障模式（两个，同一段 pipeline）**

1. **单条深拆停在第三层。** `work-deconstruction.md` 把拆解分五层，第四层「结构」只能
   「半做」（靠文案分段 + 时长反推），第五层「配乐 / 镜头 / 字幕」默认不做 ——
   因为都要**原片**。而原片拿不到：`hamuna browser` 有 `net` 能读出详情 JSON 里的
   CDN 地址，但**字节过不了 eval 通道**（一条同步表达式 + JSON 返回，二进制进去就是乱码）。
   O1 那次是手工 `curl` 到 `/tmp/benchv/`，重启即失、没进工作区、也没进台账。
   于是「这条 15 秒塞 8 个镜头，靠快剪踩点爆的」这种结论，仅凭文案和封面根本读不出来。

2. **只有「单账号纵向规律」，没有「多账号横向对比」。** `analysis-templates.md` 里的
   竞争矩阵只是一段散文，从没有被执行过：哪些号同赛道、各自靠什么爆、我方在哪一格空着 ——
   这些从未落到一张可复算的表上，Agent 每次选号都凭印象。

**改成什么**

- **Rust 新增 `browser download`**（`browser_api.rs::browser_download_handler`，
  `POST /api/browser/download`）。这条路径承载不了 eval 的约束，所以：
  - 严格 https-only（`parse_download_url`）+ 拒私网 / link-local（复用 `is_private_agent_host`，
    本轮提为 `pub(crate)`）；**重定向每一跳重新校验 scheme 与 host** ——
    否则一个公开 host 302 到 `127.0.0.1` 就能把本机 admin API 当跳板。
  - 走 `proxy_config::build_client_with_proxy`（外部 HTTP，不是 localhost），
    `#[allow(clippy::disallowed_methods)]` 只在这一处。
  - `text/html` 响应直接失败（登录墙 / 反爬伪装成 `.mp4`），声明或流式累计 > 256 MiB 中止。
  - 写入走 `write_workspace_file_no_follow`（O_NOFOLLOW 逐段 + 原子 rename），
    路径是**工作区相对路径**，Agent 只定文件名、不定目录树。
  - `Referer` 缺省取当前页 origin（CDN 防盗链认 origin），所以必须先停在目标页。
- **Sidecar / CLI 三层补齐**：`handleBrowserDownload`（传输超时 330s > Rust 5min 上限，
  避免 `transport_outcome_unknown`）、CLI `download` 动词 + 输出 + `TOP_HELP`。
- **不进自动放行名单。** `download` 与 `image-data` 同类但更重：新发起外部请求 + 写工作区
  持久化，所以让它弹审批（`browser-command-approval.ts` 补注释 + 单测钉住）。
- **`work-deconstruction.md` 回填**：§1 裁剪 #1 不再写「没有下载动词」，改为「有 download、
  但抽帧还没有动词」；§6 给出两步取原片命令；§7 边界改为「抓到 `hamuna_files/temp/`、
  读完立刻删、不进 `ops/assets/`」。
- **`account-health.md`（G22）与横向矩阵同批落盘**，见下方 G22。
- 版本：`CLI_VERSION` **83** / `SYSTEM_SKILLS_VERSION` **110**（Rust 常量 + 断言 + TS 常量）。

**未验证**：`download` 的真抖音 CDN 实测未做（需要 App 在跑 + 登录态）；抽帧仍无动词，
原片层的「看过原片」结论现阶段只能靠人手工 ffmpeg。

**落点**：`src-tauri/src/browser_api.rs`、`src-tauri/src/browser.rs`、
`src-tauri/src/management_api.rs`、`src/server/browser/browser-api.ts`、`src/cli/hamuna.ts`、
`src/server/utils/browser-command-approval.ts`（+ unit test）、`bundled-skills/hamuna-cli/SKILL.md`、
`agent-templates/sino/CLAUDE.md`、`ops-benchmark-analysis/references/work-deconstruction.md`。

### G22 · 收录对标号前不体检，收进来一个已经掉量的号当参照系 ✅ 已闭合（2026-12-06）

**故障模式**：`ops-benchmark` 的准入门只看「粉丝 top / 最近 10 条点赞均值」，
一个号可能粉丝还在、但最近明显掉量（疑似限流 / 降权 / 停更 / 批量搬运）。
把它收进来当参照系，会拿一个**已经在退潮的样本**去定我们的方向 —— 而且这种错不会报错，
它只是让我们越做越像那个正在下滑的号。

**改成什么**：新增 `ops-benchmark/references/account-health.md`，从 Easel
`skill-account-diagnosis` 搬「限流 / 降权信号自检」的**一半**：

- 七条信号里只有四条能在**公开页**观察到，其余三条要创作者后台数据 → 明写「做不到」。
- **结论只能说「疑似」**，推断与事实分开写（「近 10 条均赞 620」是事实，「疑似掉量」是判断）。
- **不进台账、不新开 `ops add rule`**：体检结论是一次观察，不是可聚合的长期结论
  （记进去会伪装成规则、还会触发 30 天保鲜期）。只有当它**改变了一个决定**（不收这个号 /
  暂时不用它的数据）时才写进对应的 `--gap` / `--evidence`。

**落点**：`ops-benchmark/references/account-health.md`、`ops-benchmark/SKILL.md` 准入段、
`scripts/sino-template-references.unit.test.ts`（出处 + 「疑似」/「不进台账」断言）。

### G28 · 受众画像：只有「用户说的」，没有「数据读到的」 ✅ 框架 / 🚧 数据源（2026-12-07）

**当时的断点**：受众只存在 `directions.audience` 一句话里（「想入门露营、预算有限、
怕买错的都市通勤族」），`03-USER.md` 的 `audience` 六维是空模板，`reviews.metrics`
只有作品表现、一个人群维度都没有。于是「这条为什么扑了」永远只能归到钩子 / 封面，
归不到「看的人根本不对」。

**为什么现在只做框架**：借鉴对象是 Easel（`skill-audience-profiler` 八步 +
`references/profiling-frameworks.md` 三层框架 + `skill-persona-check` 一致性评分），
麦田的回读只到粉丝数，Beav 的 `persona` 是顾问角色不是观众。三家都没做「从数据学受众」，
所以这一步没有现成实现可抄，只有框架可借。

**落点**：`ops-direction/references/audience-profile.md`（新文件）。核心决定四条：

1. **不新开 `personas` 集合。** 一句话进 `directions.audience`，带样本量的观测进 `rules`，
   画像卡进 `memory/topics/`。理由同 G27 / 「不要新建知识库」那条 —— 三个版本必分叉。
2. **来源分三档，推断必须标。** 观察（后台 / 评论）> 原话（用户说的）> 推断（从对标推的）。
   冲突时以观察为准。没有数据时人口统计留空标「待观察」，不许编。
3. **画像会过期。** 触发重做：≥3 条复盘数据、粉丝量跨档、同支柱连 5 条没起来。
   重做时更新旧 rule，不新开。
4. **检验方式只有一种：画像能不能解释已发生的事。** 用 `scoring.mjs` 的 `groups` /
   `inTop` 对照预测，对不上就改画像，不改判据。

**没做的**：`persona-check` 那样的发布前硬闸没搬 —— 现在没有画像数据可评，
再加一道闸只会让人绕过去。等有数据了再评估。

**残留（这才是真缺口）**：**数据源仍然没有。** 平台后台的受众页（年龄 / 性别 / 地域）
没人去读，`reviews` 也没有承接字段。现在能做的是「从评论原话 + 用户原话」读受众，
后台那一档要等 `platforms` 补受众页路径 + `reviews` 加字段。sino 现在 2 条抖音素材、
播放 21 / 53、评论 0 —— **样本连一条结论都撑不起来**，先别做预测。

**2026-12-07 找端点失败（记下来免得下一轮再翻）**：MatrixMedia / 麦田 / Easel 三家
参考实现里**一个受众端点都没有** —— 全都在采总量和作品级指标。麦田只从
`fans-data` 页取 `fans/overall_new`（涨掉粉），没有人群维度。所以端点不是「漏抄」，
是上游根本没有。已把「已找过、未核实」写进 `platform-metrics.md` 的「受众画像」一节，
含各平台的页面地址和核实方法。**下一步只能靠人开着 App 现场摸一次** ——
本机 CLI 在 Sidecar 外跑不起来（`HAMUNA_PORT not set`），自动化摸不了。

**还有一个分母问题**：受众数据是**账号级**的，`reviews` 挂在 `assetId` 上是**作品级**的。
账号级画像塞进作品级复盘，两个分母混在一起，算出来的任何率都是错的。真要做，
得先决定承载位置（新集合？还是 `runs` 上加受众快照？），不是加几个字段就完事。

落点测试：`scripts/sino-template-references.unit.test.ts` 的「受众画像不新开集合，
且三档来源必须写清」，钉住三档来源、`assumptions`、不新开集合、冲突以观察为准。
提交：`50fafe2a`。

---

### G27 · 「待你处理」聚合视图 🚧 进行中（2026-12-06）

**当时的断点**：「现在有什么卡在人那儿」这份事实已经在台账里，却散在七个字段：
`direction.proposal`、`rule.status = proposed`、`topic.status = idea`、`clue` 的 `new` 加
商业意图、`asset.status = failed` / `unverified`、`run.blockedOn`。Agent 回答「今天要处理
什么」只能整本台账读一遍再自己筛，每轮筛法还不一样，漏掉一类就少报一件事。

**为什么不是新建 ReviewDocket 集合**：五处待审语义已经挂在实体字段上，再建第五个队列等于
同一个事实两处记录，迟早分叉。G19 也已经用全局 `autoRun` 开关取代逐条审批 —— 人不在屏前
时，批了 docket，`userWatching` 闸照样拦。Beav 那套 19 字段 docket 服务于多人协作 / 指派 /
过期，sino 单人 + 工作区级，这些字段没有消费方。

**落点**：

- 新文件 `src/shared/ops-attention.ts`：`collectAttention(state)` 是纯函数、零依赖
  （只 import 台账类型），与 `ops-freshness.ts` 同一范式 —— CLI 与 renderer 两侧都要能用。
  每条 item 带 `kind` / `id` / `title` / `reason` / `evidence` / `source`，`source` 指向派生
  自哪个字段，排查时不用猜。
- 同一实体最多出一条：`asset` 的 `failed` 判据排在 `unverified` 之前（两者互斥，实现顺序
  也被测试钉住）。
- CLI：`ops list --attention` 只打印聚合列表、跳过全量台账；`--json` 时在
  `markOpsRuleFreshness` 之后挂 `data.attention` —— Agent 读的是这份 JSON，派生值只出现在
  人读界面等于没有。
- `--attention` 与 kind / `--status` 互斥，同时给报错退 2。静默忽略会让
  `ops list asset --attention --status failed` 看起来像「全部待处理只有这几条」。
- `--attention` 必须登记进 `parseArgs` 的 presence-only flag 列表，否则下一个 token 被吃掉
  当它的值。
- 不新增 `ops list attention` 这个 kind：kind 是台账分区，attention 是跨分区视图，混进去
  会让 `OPS_KINDS` 与 Rust `OpsItemKind` 失去一一对应。
- 面板本轮不动。分布条已经能看到 `failed` / `unverified` 两档，等面板真需要时直接 import
  `collectAttention`。
- 测试 `src/shared/ops-attention.unit.test.ts`：七条判据各一正一反、空台账返回 `[]`、
  混排时顺序稳定。

**未闭合**：CLI 侧接好了，但真实工作区台账上没跑过一次（需要本机有一个 ops workspace）。

### G13 · 采集器 cookie 没共享工作区 ✅

**当时的断点**：我上次从外部终端跑 `hamuna browser` 探测平台数据时，采集器拿到的
browser profile 每次 App 重启都变：日志里 12:31 的 `5bfa3f31…` 对应
`/tmp/hamuna-global-2886962`，12:49 的 `dcc9016f…` 对应
`/tmp/hamuna-global-3023994`，而真正的工作区 `/home/hmcz/.hamuna/projects/sino`
是 `67e95691…`。三个 profile 各有一套 cookie，互不共享。

根因不在浏览器层：`getBuiltinWorkspacePath()` 读 `getAgentState().agentDir`，
Session Sidecar 的 `agentDir` 就是任务的工作区（`session_lifecycle.rs:711` 传
`--agent-dir <workspace_path>`）——**所以定时任务 / IM 走的采集器本来就是对的**；坏的是
Global Sidecar 把 `/tmp/hamuna-global-<pid>` 当工作区传给 Node，pid 一变就换 profile。
这正是我从终端连 Global Sidecar 探测时踩到的路径。

**决定**（用户拍板 Q1a / Q2改 / Q3删）：

- **Q1a 无需改代码** —— 任务的 `workspacePath` 已经一路传到 profile 派生；
  没有第二个「采集器工作区」来源需要合并。
- **Q2改：Global Sidecar 用稳定 scope 目录**，不用 pid 临时目录。Global Sidecar
  本来就没有「唯一工作区」，给它安一个具体工作区是错的；正确归置是让它拥有
  `~/.hamuna/global-scope` 这个独立、跨重启稳定的 scope。
- **Q3删：垃圾 profile 不再留在 profile 目录** —— 两个对应已消失 pid 的目录
  隔离到 `~/.hamuna/browser-profiles-retired-2026-11-26/`，保留真实工作区那份。

**落点**：`src-tauri/src/sidecar/instances.rs`（`global_scope_dir()` 纯函数 + 用
`~/.hamuna/global-scope` 取代 pid 临时目录）+ `src-tauri/src/sidecar/types.rs`
（`Drop` 不再删这个持久目录，否则每次退出都 wipe 掉它的浏览器登录态）+ 一条 Rust
单测钉「scope 只由 data root 派生，不含 pid / 时间，且不等于工作区」。

**运行时验证（2026-11-26，两次真实重启）**：

- Global Sidecar 的 argv 从 `--agent-dir /tmp/hamuna-global-<pid>` 变成
  `--agent-dir /home/hmcz/.hamuna/global-scope`，重启后同一路径。
- 采集器派生的 profile key 两次都是 `17c2c6a47516daea9e21d7a5e578d237`
  （= `sha256("/home/hmcz/.hamuna/global-scope")[:32]`），重启前 14:22 / 重启后 14:26
  同值。修复前这两个时刻会得到两个不同 key。
- Global Sidecar 的 cron scope 报 `/home/hmcz/.hamuna/global-scope`（`source: default`），
  不再是 `/tmp/hamuna-global-*`。
- sino 任务会话的 profile 仍是 `67e95691...`（= `~/.hamuna/projects/sino`，434 MB 真实登录态），
  未被本次改动碰到 —— 任务侧本来就是对的。

**残留**：两个隔离目录没有被永久 `rm`，确认无用后可手动删除。Global scope 的浏览器登录态
是新的，与任何工作区都不共享——这是刻意的：它没有工作区，不该冒充工作区。


### G8 · `CLAUDE.md` 目录树过期 ✅

树补到 11 个 skill，并加测试（`CLAUDE.md` 的树 ←→ 磁盘目录一一对应，`└──` 和 `├──` 都匹配）。

### G9 · `ops-topic/references/` 孤儿副本 ✅

两份内容完全相同的副本已删（确认无入站引用），测试的出处白名单同步去掉，
并加「`hot-riding.md` / `hotlist-sources.md` 各只能有一份、且在 `ops-signal` 下」的断言。

**为什么副本是危险的**：改一处忘了另一处，Agent 读到哪份取决于 glob 顺序，
两条互相矛盾的判据同时成立。

---

### G29 · 线索采集按「最近 N 条」而不是「爆款 top N」 🚧 进行中（2026-12-08，文档与默认值已改，真采集未验）

**当时的断点**：G19c 把「自动抓评论」建成一条链时，`commentScan.benchmarkWorks` 的口径是
「每个对标号看**最近**几条作品」——按发布倒序。这条口径有两个说不通的地方：

1. **最新一条的评论区是空的。** 刚发的作品还没人看，样本撑不起一份名单；
   按发布倒序取 3 条，可能 3 条里有 2 条评论数为个位数。
2. **想买的人集中在真有流量的作品下面。** 泛爆款的意向密度低，但绝对量仍大；
   冷启动期的作品连问价的人都没有。

所以排序键必须是**互动量**，不是发布时间。

**改成什么**：

- `benchmarkWorks` 语义改为「每个对标号看**爆款 top N** 条作品的评论区」，默认值 `3 → 5`。
  字段名不变：它回答的仍是「看几个作品」，只是排序键换了。加字段会让「两个刻度同时存在、
  Agent 不知道该看哪个」。
- 排序依据是**相对倍数**：`这条互动量 ÷ 该号最近 30 天互动量中位数`。
  判据与 `viral-patterns.md` 第一节完全一致，两处必须对上，否则拆解和采集会挑出不同的作品。
- **约数可以算倍数，不许跨账号比绝对值。** 抖音精确互动数被风控拒绝（`aweme/post` 返回
  refusal），DOM 只有「1.2w」这种约数；同一账号内部分子分母同口径，误差方向一致，
  相除方向仍成立。跨账号比「1.2w vs 8000」才是假的。台账 `--note` 必须标「按约数估算」。
- **三步走**：列表页粗筛（省时间，不当最终排序）→ 详情页重新读 DOM（比列表页全，
  评论总数只在这里有）→ 算倍数取 top N，再下拉评论区。用户明确要求「先在作品列表粗判断，
  然后进入作品详情页拿 dom」。
- **近 30 天不足 10 条作品就放弃排序**，报「样本不足，未出 top N」。3 条作品的中位数
  做分母，任何一条都是 3 倍。

**平台范围按登录态定，不是「全平台都能采」**：

- 先读 `hamuna ops list account --json` 的 `loginState`，只对 `success` 的平台发采集动作。
  `expired` / `unknown` 跳过 —— 过期 cookie 读作品流拿到的是登录墙，Agent 容易把
  「没读到」当成「这个号没作品」。
- **抖音 / 小红书**：作品流入口已核实（`SocialPlatformSpec.workListUrl` 有值），
  评论区详情页可读，**完整走三步**。小红书评论可用 Easel 已验证的 `comment/page` 接口拦截法。
- **快手 / B站**：后台首页已核实，公开主页作品流**未核实**。只做第 1 步粗筛；
  评论区读不到就如实报「评论未采到」。
- **视频号 / 知乎 / 公众号**：视频号与公众号留言只有作者后台可见（公开页评论区受限），
  知乎是「回答 / 文章」形态、没有「作品流」这个概念。**跳过，报「平台不支持 / 形态不匹配」。**

**同时修掉三处自相矛盾的「评论区不读」**：`ops-benchmark-analysis/SKILL.md`、
`references/data-collection.md`、`references/viral-patterns.md` 三处都写着「评论区不读，
那是别人的数据」，而 `ops-benchmark/SKILL.md` 与 `ops-review/SKILL.md` 写着「可以读来找意向
客户」。真正的断点不是「读不读」，而是**两个用途被写成了同一件事**。统一成：

| 用途 | 读什么 | 落到哪 |
|---|---|---|
| 内容拆解：什么内容会爆 | 互动**数**的结构（赞评藏转比） | `rules` / `topics` |
| 获客：谁想买 | 评论**文字** | `clues`（`origin: benchmark`，3 天 TTL） |

**不许拿获客线索反推「这个号靠什么涨粉」** —— 问价的人和点赞的人是两拨人。

**落点**：

- `src/shared/ops.ts::OpsCommentScan.benchmarkWorks` 注释改成爆款 top N + 相对倍数口径。
- `src-tauri/src/ops_store.rs`：`default_benchmark_works()` `3 → 5`，对应断言同步；
  结构体字段注释同上。
- `agent-templates/sino/.claude/skills/ops-review/SKILL.md`：「自动抓评论」一节新增
  「取哪几条作品的评论区」（三步走 + 相对倍数 + 置顶标记）与「平台范围：按已登录平台逐个试」
  （7 平台表 + 登录态前置判据）。
- `agent-templates/sino/.claude/skills/ops-benchmark-analysis/SKILL.md`：「评论区不读」改成
  「评论区的文字不进这一节的结论」+「唯一例外：找意向客户」；爆款清单的「拿不到精确数就不产
  清单」改成「约数可以算倍数、必须标口径」，并写明「读 5 条」与「台账最多 3 条」是两个刻度。
- `references/data-collection.md` / `references/viral-patterns.md`：同样改成两用途分离。
- `agent-templates/sino/.claude/rules/05-OPS.md`：采集边界补「读哪几条作品」与「平台范围按登录态」。
- `agent-templates/sino/CLAUDE.md`：评论采集段补「爆款 top N，不是最新 N 条」。
- `src/renderer/i18n/locales/{zh-CN,en-US}/chat.json`：`scan.benchmarkWorks` 与
  `autoFetchCommentsHint` 改成爆款口径。
- `src/cli/hamuna.ts::printOpsSettings`：`works` 改成 `viral posts`，口径写进标签。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增三条断言（爆款 top N 口径、
  两用途分离、7 平台范围表完整）。

**执行层（2026-12-08 补）**：文档改了但执行层一行没改，等于规则写了没人执行 ——
直接漏点是「谁把评论响应体变成线索记录」。补的方式不是新加 Rust 动词，而是写一个纯解析脚本：

- `agent-templates/sino/.claude/skills/ops-review/references/scan-comments.mjs`（新）：
  吃 `browser net --index --json` 的输出（或裸响应体），输出归一化评论 + 五档意图 + 统计。
  **不碰浏览器** —— 打开作品页、滚动加载、取响应体仍由 `ops-review/SKILL.md` 编排。
  分开的理由与 `scoring.mjs` 相同：归一化和判定是纯函数，能离线回归；浏览器编排要真机登录态，
  混在一起就测不了。
- 为什么不需要新动词：`browser net` 在页面里装了记录器，页面自己发的评论接口请求本来就能读出来，
  缺的只是「解析 + 意图判定」这一步。
- `scripts/sino-scan-comments.unit.test.ts`（新，spawn 真脚本不 import 副本）：小红书 5 例、
  抖音 3 例、失败形态 2 例、意图边界 12 例 `it.each`。
- 解析里两个会静默出错的坑，测试钉住了：
  1. **小红书响应体自身就带 `data`**（`{success, data:{comments}}`），无条件按 `browser net`
     外壳剥会整层剥掉评论列表，表现为「解析成功但零条」—— 与「真的没人问价」在名单里同形。
     只在 `data` 里真有 `body` 键时才剥。
  2. **楼中楼的 `parentId`**：小红书 `sub_comments` 节点不带 `parent` 字段，只能靠遍历时回填
     直接父 id；抖音优先用自己的 `reply_id`。挂到祖父上会让楼中楼看起来像直接评论。
- 登录墙返回的 HTML 不进 `die()`：一页挡下来不该让整批采集作废，记成 `stats.unparsablePages`，
  与「真的没有评论」分开统计（前者是采集失败，后者可能真没人问价）。
- `ops-review/SKILL.md` 新增「解析与判意图：跑脚本，不手挑」，写明三条统计字段怎么读。

**未闭合**：脚本的字段名取自已知响应体形状（小红书来自 Easel `xhs_comment.py` 真机验证过，
抖音来自 web 评论接口公开结构），**本项目没在真机页面上验证过**。第一次采样后要把实际字段名
回填 `PLATFORM_SHAPES` 并删掉文件头的 ⚠️。详情页 DOM 选择器在各平台也有差异，
未实测前不改 `bench-find` 的实现路径。

---

### G30 · 对标视频只读到「开头钩子」，拆不到镜头级，也沉淀不成可复刻配方 ✅ 已闭合（2026-12-08）

**G21 遗留的那半**：G21 闭合了「能把原片下进工作区」，然后停在一句「**抽帧还没有动词**」——
原片到手，却没有确定性的一步把它切成镜头，于是「这条 15 秒塞了 8 个镜头」只好靠人手工 ffmpeg。
镜头数正是判断「是不是快剪」的依据；依据走样，结论就跟着走样。

单开一条而不是挂 G21 下：G21 是「能下原片」，G30 是「能拆到镜头级并产出可复刻配方」，是两层能力。

**触发条件**（用户 2026-12-08 拍板）：每轮对标分析里，对每个对标账号，拆它**最近 7 天发布、
且互动量 ≥ 该号近 30 天中位数 3 倍**的视频作品。不是用户点名才拆。

**落点**：

- `agent-templates/sino/.claude/skills/ops-benchmark-analysis/references/frames.mjs`（新）：
  一趟 ffmpeg 同时拿时长与切点（`select='gt(scene,0.3)',showinfo`，切点从 stderr 的 `pts_time:`
  解析），再逐镜中点取帧。`parseScan` / `buildShots` 是导出纯函数，import 守卫防止测试时触发 CLI。
  **不新增 `hamuna media frames` 动词**：那要改 7 处 CLI 代码 + 3 处版本 bump，而抽帧的输出结构
  （阈值、代表帧策略、逐镜字段）还要在真实视频上迭代几轮；`hamuna.ts` 又是本仓库并发热点。
  references 下的脚本随模板同步，零 CLI surface 变化 —— 与 `tile.mjs` / `scoring.mjs` /
  `scan-comments.mjs` 同一范式。
- `references/video-decomposition.md`（新）：rea-video 四步（memory → survey → decompose → summary）、
  videomd taxonomy（production 11 / camera 6 / overlays 三组 / flags 2）、通道映射、
  拆解包三文件格式、换皮边界、帧处置。
- `references/work-deconstruction.md`：§4 红线按「**搬运是复用了别人的字节**」重写 ——
  结构、节奏、构图关系、字幕版式**描述**可带走，原始像素 / 音轨 / 字体文件 / 他人实拍片段不可带；
  五层表第五层从 ❌ 改 ✅ 按需；§6 从「问人三个问题」改成写死的 7 日 × 3 倍触发。
- `SKILL.md`：新增「视频逐镜拆解（每轮对标分析自动做）」一节。
- `CLAUDE.md`：工作区结构树加 `ops/refs/`（拆解包，纯文字，运行时创建）。
- 拆解包落 `ops/refs/<platform>-<workId>/`，**不进台账**（`ops add` 无对应 kind），
  **不改模板 manifest**：`ops` 整个是 `userOwned`，写进模板也不会同步到已有工作区；拆解包是数据
  产物，和 `ops/assets/` 一样由 Agent 自己建。逐镜事实进 `ops/refs/`，跨条规律进 `rules` ——
  两者过期速度不同（规律 30 天，事实不会变），混着放会把事实一起丢掉。
- 测试：`scripts/sino-video-frames.unit.test.ts`（新，11 例，只测纯函数不 spawn ffmpeg）；
  `scripts/sino-template-references.unit.test.ts` 登记第四个上游 rea-video + 新文件。

**未验证**：`frames.mjs` 只用 ffmpeg 合成的三段纯色视频冒烟过（切点 2s / 4s，三镜三帧），
**没在真抖音视频上跑过** —— 真实片子的转场、闪白、片尾黑场造成的假切点分布，只能实测后调阈值
默认值。拆解包的三文件格式也还只是设计，第一条真拆出来的包会暴露字段够不够。

### G31 · 复盘只有播放之后的数，判不出「没给量」还是「没人点」 ✅ 已闭合（2026-12-08；曝光端点未实测）

`OpsReviewMetrics` 原来从 `views` 起才有值，没有曝光量。于是复盘只能说「这条播放低」，
说不了「平台没推它」和「推了但没人点」中的哪一种。这两件事的修法完全相反：前者要换选题、
换发布时段，后者才轮到改封面。

外部方法论（media-analyzer 的数据复盘诊断）里的交叉判据正是靠「播放低 + 点击率高」这类组合
做排除。缺曝光时，那套判据退化成猜测，所以本轮把曝光采进来。

**为什么只加 `impressions`，不加 `ctr` 字段**：点击率 = 播放 ÷ 曝光，是派生量。存下来就有两个
可能不同步的真值（平台口径的 CTR 与派生值），而复盘要的是一个确定口径。派生在 `scoring.mjs`
里做，台账只存原始数。

**落点**：

- `src/shared/ops.ts`：`OpsReviewMetrics.impressions: number | null`。
  用 `null` 不用 0，理由同 `completionRate` —— 0 是「推了但没人看见」，`null` 是「平台不给」。
- `src-tauri/src/ops_store.rs`：`impressions: Option<u64>`。老数据缺这个字段时 `#[serde(default)]`
  给 `None`；补丁合并测试加了一条断言，确认只改 `views` 不会把 `impressions` 抹掉。
- `src/cli/hamuna.ts`：review flag 表加 `--impressions`（进 `metrics` 组）。
  同步 bump `CLI_VERSION` 84 → 85，`bundled-skills/hamuna-cli/SKILL.md` 的示例补上这个 flag，
  `SYSTEM_SKILLS_VERSION` 111 → 112。
- `references/scoring.mjs`：`ctrPct()`（分母是曝光，曝光为 `null` / 0 时给 `null`）；
  每条 item 带 `ctrPct`，平台组带 `medianCtrPct` / `avgCtrPct` / `ctrSamples` /
  `medianImpressions` / `impressionSamples`。**中位数只在采到曝光的那几条里算**，
  把没采到的折成 0 会把中位数拉低。
- `ops-review/SKILL.md`：新增「漏斗交叉判据」一节（曝光 → 点击率 → 完播率 → 互动率，
  最先低于该号中位的那一段才是瓶颈），数据口径表加曝光量一行。
- `references/scoring-and-benchmarks.md`：新增第六节，写清四段的公式与「为什么必须先比前一段」；
  原六 / 七节顺延为七 / 八。
- `references/platform-metrics.md`：新增「曝光量」一节，明确**单作品的曝光端点还没有**，
  给了现场找端点的流程与候选字段名（全部标注未核实）。
- `agent-templates/sino/CLAUDE.md` CLI 速查表的 review 行补 `--impressions`；
  `.claude/rules/05-OPS.md` 数字口径表加一行。
- 测试：`scripts/sino-review-scoring.unit.test.ts` 加 3 例（逐条 CTR / 组内中位数分母 /
  曝光为 0 给 `null`），共 30 例。

**没做**：面板上的录入框与展示（`OpsForms.tsx` / `OpsCards.tsx` / `ops-derive.ts`）。
这三个文件当时有并行的未提交改动，本轮只开了 CLI 通道 —— Agent 能采、能算，人暂时只能通过
CLI 录。补面板是下一步，不是遗漏。

**未验证**：抖音单作品的曝光端点。`platform-metrics.md` 里已有的
`/janus/douyin/creator/data/overview/dashboard` 是**账号级日指标**，`work_list` 也不带曝光。
真机登录后要在作品数据详情页找一次，找到再回填字段名。在那之前，曝光采不到就是 `null`，
交叉判据自动退化成后三段。

---

### G36 · 起号打法沉淀成唯一规范（60/25/15、置顶、对标三层筛）✅ 已闭合（2026-12-11，文档层闭合）

**触发**：用户 2026-12-11 给出 `memory/topics/起号通用标准.md`（9 条起号教学视频 + 1 个活样本），
要求「作为 Sino 的账号运营逻辑规范，更新 Sino 模板」。对账后发现两类问题：

1. **缺**：60/25/15 三线配比、前 30 条 2 条强钩子置顶、封面 5 类型/字号/对比度/尺寸硬指标、
   标题 4 条硬规则、赛道差异、高频坑 —— 散落或不存在。
2. **冲突**：对标门槛写死「粉丝 ≥100 万」，与新标准「粉丝 10–100 万、不找赛道最大的号」
   直接矛盾；三处文件（`launch-stages.md` / `ops-benchmark/SKILL.md` / `viral-patterns.md`）
   各写一份、互相引用，改一处漂两处。

**落点**：

- **新增** `ops-direction/references/launch-standard.md`：账号运营逻辑的唯一规范 ——
  底层 6 条共识、前 20 条 60/25/15（前 10 条全主线，与 `launch-stages.md` 的「前 10 条测试」
  写成同一件事）、强钩子置顶（选什么 + 何时 + 验收）、五件套硬指标（封面/选题/标题/正文/
  对标三层筛）、赛道差异、高频坑。公式与格式不复制，指向既有 owner 文件
  （`hook-title-formulas.md` / `content-formats.md` / `pillar-and-cadence.md`）。
- `ops-direction/SKILL.md`：起号段写明「线配比」与「支柱配比」是两个维度（前 20 条就定
  60/25/15，支柱配比测试后再谈）；前 10 条测试加第 3 件事（第 10/20 条强钩子）；交接示例同步。
- `ops-direction/references/launch-stages.md`：对标门槛节改为「按 launch-standard 三层筛」
  （10–100 万），并给 `bench-find` 的起号期调参命令；出口段衔接 60/25/15。
- `ops-benchmark/SKILL.md` + `references/account-health.md` + `ops-benchmark-analysis/references/viral-patterns.md`：
  准入判据统一指向三层筛，`bench-find` 降为「候选初筛工具」，默认值注明是给大号设的。
- `ops-topic/SKILL.md`：起号期每条候选 `--note` 标「线：主线/测试/变现」，复盘按线聚合。
- `ops-produce/references/hook-title-formulas.md`：加标题 4 条硬规则（30 字/前 15 字钩子/
  第一人称证据词/固定 hashtag）。`content-formats.md`：加抖音封面规格（9:16 1080×1920、
  <3MB、对比度 ≥7:1、≤15 字、封面字=标题前 15 字）。
- `ops-publish/SKILL.md`：第 9 步后加「强钩子置顶」（作品管理页点进去、回读第一位、
  有人看着才做、失败不重试）。
- `agent-templates/sino/CLAUDE.md`：自动加载层加一段指向 `launch-standard.md`。

**为什么是新增一个文件而不是拆进各 skill**：标准是一套**互相咬合**的判据（配比决定选题结构，
置顶依赖选题标记，封面/标题/正文的一致性靠同一条规则串起来）。拆开就没有一处能让人
「把起号期打法读全」，而这正是用户给它的用途。各 skill 只保留自己的执行细则并指回它。

**为什么对标门槛以新标准为准**：旧门槛（≥100 万）针对的是「参考标杆」，「爆款-平销比」
才是可复制性的判据；标准明确 10–100 万才是学习对象。两层目的不同，旧门槛把学习对象
直接滤掉了，所以是冲突而不是互补。`bench-find` 的参数可调，调用方式写进了文档。

**未做 / 待对齐**：

- `bench-find` 的 CLI 默认值（`minFollowers: 1_000_000`、`topFans: 3`）仍是旧口径。
  文档已要求调用方传参绕开，但新人/新会话照默认值跑仍会拿不到 10–100 万的候选。
  改默认值属于产品代码变更（`src/cli/hamuna.ts`），需单独做并加测试。
- 标准里「直播电商先拉时长」一节：Sino 没有直播段，只在 `launch-standard.md` 作为通用原则
  （先自然流后付费）保留，没有落成直播流程。
- 全部改动是**文档层**，没有真跑一轮验证 60/25/15 的配比调度；按 O1 的节奏，下一次真跑时
  确认 Agent 会不会真的在 `--note` 里标线、会不会在选题阶段按配比控制数量。

---

### G37 · 模板规范的升级触达：App 启动即收敛，不等到第一个会话 ✅ 已闭合（2026-12-11）

**触发**：用户 2026-12-11：「HamunaAgent 安装新版本或者升级后自动同步新的模板内置 skills 和规范」。
查证后发现收敛机制**已经存在**（`workspace_files/template_sync.rs`：按 `.hamuna-template.json`
的 userOwned + 内容哈希，把工作区收敛到内置模板；sidecar 启动前在
`session_lifecycle::create_new_session_sidecar` 里调用）。真实缺口有三处：

1. **触发面不全**：只有 session sidecar 的创建路径会收敛。用户升级后只开面板、不跑会话，
   工作区就停在旧契约上；`cmd_start_tab_sidecar`（renderer 的 tab-server fallback）走的
   `start_tab_sidecar` 也不收敛。用户看到的「新版本装了但 sino 还是旧规范」就是这两条路径。
2. **失败静默**：`resolve_template_source(...).ok()?` 把「模板解析失败」（打包回归、资源目录
   改名）吞成和「已是最新」一样的 None，日志里查不到任何痕迹。
3. **无并发保护**：启动期新增的 sweep 与 sidecar 启动可能同时收敛同一工作区，而状态文件是
   读-改-写；`write_atomic` 保证单个文件不撕裂，但两次收敛可能各读旧状态、对「谁拥有」
   得出相反结论。

**落点**：

- `template_sync.rs`：`sync_workspace_template` 加**按工作区身份的文件锁**
  （`~/.hamuna/locks/template-sync-<hash16>.lock`，`with_file_lock_blocking`）；模板解析失败
  改为 `ulog_warn` 并写明工作区路径。新增 `sync_all_builtin_workspaces`（读 `projects.json`，
  只对 `templateSource == "builtin"` 的项目收敛）+ 纯函数 `builtin_template_workspaces`
  供单测（BOM / 缺 source / 空 path / 用户模板都覆盖；2 个新测试）。
- `lib.rs` setup：在 `cleanup_stale_sidecars` 的 `spawn_blocking` 末尾（清理之后）跑一次
  `sync_all_builtin_workspaces`。**升级后第一次启动 App 就收敛所有内置模板工作区**，
  不依赖用户打开会话；fail-open，失败不阻塞启动。
- `sidecar/instances.rs::start_tab_sidecar`：在 `manager.lock()` **之前**对 `agent_dir`
  收敛（避免持 manager 互斥锁做磁盘 IO），补上 renderer fallback 路径；global sidecar 跳过。

**为什么不是别的改法**：(a) 只在 renderer 里调一个新命令 —— 收敛的 owner 应该是拥有模板与
工作区知识的 Rust 层，renderer 只消费结果；(b) 把收敛做成独立进程/定时任务 —— 它是幂等的
一次磁盘比对，启动期跑一次足够，不需要新的调度概念；(c) 直接跳过 userOwned 的哈希保护去
「强制覆盖」—— 会把用户改过的 `03-USER.md`、`ops/` 冲掉，那正是保护机制存在的理由。

**未验证**：真升级包（v1.0.52+）安装后的首次启动日志应出现
`[template-sync] startup sweep converged N workspace(s)`；本机用 lib 测试验证了选择逻辑与
收敛本身，没有走完整安装→启动链路。`bench-find` 默认值（G36 的遗留）仍未改。

**补记（2026-12-21）· 打包输入也是同一条链**：核对「Windows 升级后模板是否到最新」时发现
`scripts/prepare_agent_templates.mjs` 没被任何构建入口调用（只有单测在跑它）。暂存目录
`src-tauri/resources/agent-templates/` gitignored，构建不跑它就打到上一轮手动暂存的快照 —— 
运行时收敛再勤也只能收敛到旧内容。已把 `node scripts/prepare_agent_templates.mjs` 前置进
`src-tauri/tauri.conf.json` 的 `beforeDevCommand` / `beforeBuildCommand`（macOS 脚本、Windows
脚本、CI 的 `tauri build` 与 `tauri dev` 都走这两个 hook），`agent-templates-packaging.unit.test.ts`
加断言钉住两个 hook 都含这条命令。运行时收敛链路不变。

---

### G38 · 对标只拆「他做了什么」，没有「他相信什么」 🚧 进行中（2026-12-11，文档 + 契约测试已落，真跑未验）

**触发**：用户 2026-12-11 要求参考 `otter1101/blogger-distiller`（MIT）学习「如何蒸馏对标账号
爆款诀窍」。通读该仓的 `SKILL.md` / `analyze.py` / `deep_analyze.py` 与它那份实际产物
（`references/张咋啦_创作指南.md`）后对账本仓，差距不在工具，在**缺一层**。

**对账结论**：blogger-distiller 做三层蒸馏 —— 认知层（TA 怎么想）/ 策略层（TA 怎么运营）/
内容层（TA 怎么写）。本仓已有后两层：策略层 = `viral-patterns.md`（爆款判据、更新节奏、
涨粉引擎），内容层 = `work-deconstruction.md` 五层 + `video-decomposition.md` taxonomy。
**唯独缺认知层** —— 全仓 grep `认知层|核心信念|观点张力|价值立场|世界观` 零命中。

**为什么缺这一层是真缺口，不是「多一层更全」**：爆款诀窍不是「他用数字标题」，
是「他相信数字标题在这个赛道能成，于是每条都用」。前者是动作，后者是判断。
只学动作会得到一个**像他的号但不像他爆的号** —— 动作抄到了，选题仍是我们自己的直觉，
而 `ops-topic` 需要的恰恰是「他的判断」。认知层同时是防幻觉的：拆认知层最容易出的错
是 AI 编一套听起来很像的信念（「他相信长期主义」）—— 放之四海而皆准，没有一条能从他的
作品里反驳。

**落点**：

- **新增** `ops-benchmark-analysis/references/cognitive-layer.md`：四件套（核心信念 /
  观点张力 / 思维模式 / 价值立场）+ 创作禁区 + 自检四条 + 落点。方法论来源标
  blogger-distiller，**只搬判据不搬产物形态**（它的产出是「创作指南 Skill 文件夹」，
  本项目的产出是台账，且「不出报告文件」是既有红线）。
- **不搬三节**：「情感节奏公式 / 语言 DNA / 正文公式」是内容层形态学，已有覆盖，
  且本项目不产出「照着 TA 的腔调写」这类模仿产物 —— 学动作可以，学腔调会变成洗稿。
- **观点张力要搬**（它是这一层最值钱的部分）：blogger-distiller 给的判据是
  「矛盾不是 Bug，是真实的标志；完全自洽 = 太假了」。真人博主会在不同处境下给不同答案，
  把张力找出来才知道他的信念有棱角，而不是一句正确的废话。
- **原料取正文与口播，不取标题与互动数**。**视频作品的口播逐字稿优先于 `desc`** ——
  抖音视频 `desc` 通常只有 1–3 句，观点在音频里。`hamuna media transcribe`
  （离线 SenseVoice）早就有了（`video-decomposition.md` 第 3 步在用），但那里只把它当
  「逐句台词」判镜头，**从没当观点原料**。同一份转写产物，两种用法。
- **不单独跑一轮**：原料（`desc` + 口播）正好在「最近爆款清单」与「视频逐镜拆解」这两个
  已经在做的动作里被读出来 —— 在它们下游顺手做，不重新采一遍。
- **落点只有 `ops add rule --source benchmark`，不新开集合**：与策略层 / 内容层结论
  同集合、同保鲜期、同 `status` 流转。新开 `personas` / `mindset` = 同一句结论的第二个版本。
- **`work-deconstruction.md` 一处事实订正**：原文「`desc` 是唯一能读到『他说了什么』的字段」
  对图文成立、对**视频不成立**（口播在音频里）。已加限定并指向 `media transcribe`。
- **测试**：`scripts/sino-template-references.unit.test.ts` 登记第六个上游 blogger-distiller
  + 新文件进「方法论网」+ 新增「认知层有判据、落台账、不新开集合」一条断言
  （四件套齐全 / ≥2 条复现门槛 / 观点张力 / 自检四条 / 不新开集合 / 评论不进 /
  口播优先于 desc / SKILL.md 是入口且不单独跑一轮）。

**为什么这一层不新开 skill**：它是 `ops-benchmark-analysis` 的一部分，判据进 references、
结论进同一批 rule —— 新开一个 skill 只多一层调用，不多一份能力。

**残留 / 未验**：

- ~~**文档层闭合，没真跑一轮。**~~ **2026-12-11 已真跑一轮，见下。**
- **复现门槛在本项目更难达成。** blogger-distiller 靠第三方 API 一次拿 30–80 条完整正文，
  本项目没有那条通道，正文只能逐条进作品页读。所以「≥2 条不同作品复现」是**够得着
  但经常够不着**的门槛 —— 够不着写进 `--gap`，**不许降格成「疑似信念」落库**。
- **评论文字一个字不进这一层**（它只有获客 / 需求两种用途，`ops-review`「自动抓评论」是
  唯一权威）。这条已写进 reference 与 SKILL.md 两处并被断言钉住。

### 2026-12-11 真跑一轮（App 运行中，抖音登录态 success）

**对象**：「有史以来最好的科技SHOW」（抖音，88.3 万粉 / 获赞收藏 3415 万 / 最近 10 条
点赞均值 3817 / 扫 26 条作品），`bench-find` 三门槛全过，用户点头后落库
`benchmark-fbab218e`。选它是因为简介「AI 前沿研究员｜大事讲判断，新能力做实测」与
sino 方向的三条支柱逐条对上，且 88.3 万落在 `launch-standard.md` 的 10–100 万区间内。

**样本**：44 条主页作品卡（雪花 id 推发布日期）+ 18 条作品页全文 + 精确互动数
（赞 / 藏 / 评 / 转，来自作品页 `data-e2e`，非主页约数）。

**落 5 条 rule**（`proposed` / `fresh`，run `run-53237f13`）：

| rule | 内容 | conf | n |
|---|---|---|---|
| `rule-203a929b` | 信念：新能力必须自己上手试过才讲 | 0.6 | 3 |
| `rule-edd0bf77` | 信念：判断站「我」的视角，不站产品视角 | 0.55 | 18 |
| `rule-53ec2afd` | 张力：「比别人更懂参数」vs「参数不重要，你的场景才重要」 | 0.5 | 18 |
| `rule-976bb8e8` | 禁区：不写长正文，观点全留视频里 | 0.5 | 18 |
| `rule-e9d41702` | 打法：藏赞比由内容类型决定，不由质量决定 | 0.65 | 18 |

**三个数据自己说出来的事实**（不是统计，是判断的依据）：

1. **他主动转型并接受了数据代价。** 硬件期（2026-06~07）10 条均赞 **15180**，
   AI 期（2026-08 起）8 条均赞 **4692** —— 掉了七成，他没回退。这个方向与 sino 一致，
   所以这条同时是给我们的：转型要付这个代价。
2. **藏赞比全距 0.0%–39.7%，与点赞量无关。** 教程批（9 月）均 21.8%，观点批（11–12 月）
   均 3.6%；同一条 5110 赞的作品可以是 0.0% 藏。**所以藏赞比不能横比，只能同类型内部比** ——
   这条直接影响复盘怎么读数，与 `scoring-and-benchmarks.md` 的「分母拿不到就别算」同源。
3. **张力是时间先后，不是同期矛盾。** A（参数）在 6–7 月、B（场景）在 11 月后，
   合理读法是「先交付资格，再交付判断」—— 但这是推断，已写进 `--gap`。

**本轮暴露的两个真问题：**

1. **`desc` 不是视频正文，正文页的 `h1` 才是。** 认知层的第一版实现假设「`desc` 是唯一
   能读到他说了什么」，实测发现作品页的 `h1` 装的是完整文案（含话题），比列表卡和
   `desc` 都全。18 条正文均 **86 字**、中位 66 字，最短 6 字就是标题本身 ——
   **真正的立场在音频里**，`desc` 只是摘要。这印证了 `cognitive-layer.md` 里
   「口播逐字稿优先于 `desc`」的判断，但也说明：不做转写时，认知层的信念证据天然偏薄。
   已写进 run 的 `blockedOn`（要补得逐条 `media transcribe`，18 条 × 约 1 分钟）。

2. **`data-collection.md` 的「不拼 `/video/<id>`」与实测冲突。** 该规则禁止用作品 id
   拼深链，实测拼 `https://www.douyin.com/video/<id>` **成功**：页面自己发出了
   `aweme/detail`，且作品页 DOM 可直接取全文与精确互动数。真正不可靠的是另一件事 ——
   **页面已缓存时 `browser net` 读不到记录**（记录器只记新请求），
   所以「open → 等 → net」这条顺序在二次访问同一作品时会静默落空。
   两次走弯路的代价都是浏览器往返，不是数据错误。这条待改：
   `data-collection.md` 应区分「深链跳转」与「SPA 内部路由」，把禁令收窄到后者。

**残留 / 未验**：

- **未转写口播**，认知层信念证据只有 `desc` / `h1`。转写后应重跑一次，看是否要改这 5 条。
- **`sampledAt` 写错了 26 分钟**（写成 22:40，实际约 22:05–22:14）。`freshness` 以
  30 天为窗，误差可忽略，但台账里的「采样时刻」是给人复核用的，不该是我挑的整点。
  下一轮写 `date +%FT%T%:z` 的输出，不要手填。

---

### G39 · 对标没有作品级的爆款采集：判据写死、没有文案分析 🚧 进行中（2026-12-12，代码 + 契约测试已落，真采集未跑）

**用户原话**（2026-12-12）：「运营panel加入对标账号近期内容爆款分析抓取（设置中可以设置爆款阈值-点赞，收藏，评论数量）拆解分析，文案分析。」

**当时的断点**：对标在台账里只有**账号级**的一层 —— `benchmarks` 记「参照系是谁」
（平台 / 主页 / 为什么对标它 / 核实到的证据）。「他最近哪几条真的爆了、怎么爆的」
这件事**没有实体承载**：

- G38 那轮真跑拆了一个 88.3 万粉号，18 条正文、落 5 条 rule，但**中间产物无处可去**：
  逐条作品的指标与拆解只活在那次会话的上下文里，下一轮读不到、面板上也看不见。
- 爆款判据**写死**在 `viral-patterns.md` 第一节（互动量 ≥ 该号中位数的 3–5 倍）。
  用户能改的只有「要不要跑」，改不了「多爆算爆」。
- 只有**拆解**（`work-deconstruction.md` 五层），没有**文案分析**：标题公式 / 开头句式 /
  正文分段 / 结尾引导这四组「怎么写出来的」判据不存在，而选题真正要抄的是这一层。

**决定（三条，各自都有代价，记下来）**：

1. **新开 `hits` 集合**，一条 = 一条对标作品 + 它的指标 + 两份分析。天然键
   `(platform, workUrl)` —— 同一条作品反复扫只合并一条，数字刷新、拆分更新。
   **为什么不复用 `topics`**：`topics` 是「**我们**要做的东西」（`angle` 必填、`runId` 必挂一轮），
   而爆款是「**别人**做的东西」的观测。混进 `topics` 的话，「他爆的」和「我们要做的」
   在同一个池子里，选题那一段读 `source=benchmark` 的 topic 时会把两类混在一起。
   **为什么不复用 `rules`**：`rules` 是从多条作品归纳出的**结论**（爆款拉新型 / 藏赞比），
   一条作品是一条**观测**，两者粒度不同。
2. **门槛是用户口径，与「什么内容会爆」的倍数判据分开**：门槛（`viralThreshold`：
   点赞 / 收藏 / 评论三个下限，全都要达到，留空的那维不看）只决定「哪些作品进采集池」；
   「什么内容会爆」仍是相对倍数。**两个口径不是一回事，但各自只有一个定义处** ——
   门槛在设置里、倍数在 `viral-patterns.md` 第一节。这条边界写进了 skill 与契约测试，
   因为最可能的退化是「Agent 拿门槛当爆款判据」，那会让小号的作品被系统性排除。
3. **文案分析是独立的一份分析**，不是拆解的第五层：拆解答「为什么爆」（选题 / 钩子 /
   封面 / 结构 / 可借不可借），文案答「怎么写出来的」（标题公式 / 开头句式 / 正文分段 /
   结尾引导）。拆解给方向，文案给能动的笔的模板 —— 选题时先读拆解选方向，写稿时再读文案套句式。

**落点**：

| 文件 | 改了什么 |
|---|---|
| `src-tauri/src/ops_store.rs` | `OpsHit` 集合 + `OpsViralThreshold` 设置 + `upsert_hit`（天然键合并）+ 校验（缺 `benchmarkId` / `workUrl` 拒；`(platform, workUrl)` 重复拒） |
| `src/shared/ops.ts` | `OpsHit` / `OpsViralThreshold` 类型 + `hits` 进 `OpsState` + `OPS_VIRAL_THRESHOLD_LIMITS` |
| `src/cli/hamuna.ts` | `ops add hit` / `ops list hit` + `ops settings` 打印门槛 + 天然键 |
| `src/renderer/components/ops/OpsHits.tsx`（新） | 面板「爆款」页：按对标账号分组，三个互动数（读不到显示「—」不是 0），两份分析 |
| `src/renderer/components/ops/OpsSettingsPane.tsx` | 设置「爆款门槛」组：三个可空下限（留空 = 不看这一维） |
| `ops-benchmark-analysis/SKILL.md` | 新增「爆款抓取」一节（读设置 → 筛 → 拆解 + 文案 → `ops add hit`） |
| `ops-benchmark-analysis/references/copy-analysis.md`（新） | 文案分析判据：四组指标 + 落点 + 「不抄原句」边界 |
| `bundled-skills/hamuna-cli/SKILL.md` | 文档补 `ops add hit` |
| `05-OPS.md` / `sino/CLAUDE.md` | 记录 `hits` 是什么、门槛在哪、别写死 |

**为什么门槛是「三个都要达到」而不是「任一达标」**：三项的量级天然不同（点赞 ≫ 收藏 ≫ 评论），
任一项达标就放行等于「评论够多就算爆款」—— 一条 20 评论的日常作品照样进池，采集量翻几倍而
样本质量下降。三个维度都要够大，才是「这条作品真的炸了」。**只想看一个信号**时把另外两项
留空（`null`）—— 于是「只看点赞过万的」是 `minLikes=10000`、另两项 `null`。
**没有「关掉一项」这个动作**：用户想要「只看点赞」时会以为门槛是叠加的，结果一条点赞
12000 收藏 3 的作品被丢掉，而那恰恰是只关心点赞时最该看的样本。

**为什么「显式 null」与「键缺失」是两件事**（Rust 侧 `#[serde(default = ...)]` 而不是
`#[serde(default)]`）：前者 = 用户在这一维留空（不看），后者 = 没写过这一项（用缺省）。
用 `#[serde(default)]` 的话，「只改了点赞门槛」的补丁会把另外两维悄悄变成「不看」，
而用户以为只动了一项。

**残留 / 未验**：

- **真采集没跑过。** `ops add hit` 的链路（读设置 → 筛 → 拆解 + 文案 → 落库）只过了契约测试
  与 store 单测，没在真抖音主页上跑过一轮。
- **门槛与倍数的边界只在文档里说清了**，没有机械约束 —— Agent 拿门槛当爆款判据仍可能发生，
  只能靠 skill 文本与契约测试拦。
- **面板「爆款」页只读不写**：删一条有（走 `ops delete`），改一条没有 —— 改的是分析文字，
  应该由采集那轮重写，不是人手动改。

### G40 · 对标入口与对标质量：候选怎么找、怎么判「像」、大佬怎么用 🚧 进行中（2026-12-13，文档 + 代码 + 契约测试已落；2026-12-16 搜索入口收口为 `bench-find` 唯一入口，真跑未验）

**用户原话**（2026-12-13）：「参考 `/home/hmcz/Projects/referer/social-account-doctor` 优化 Sino
模板 对标账号寻找逻辑，账号诊断逻辑，选题内容制作方向和规范。请先完整扫描参考 skill，
然后给我完整建议。」

**参考 skill 值得拿的部分**：它把「找对标」拆成四步循环 `compose → find → crack → adapt`，
`find` 里又是五步（五维本质词 → 矩阵搜索 → 并行搜 → 多模态相似 ≥3 维 → 量与活跃度筛），
并且把封面 / 标题 / 正文 / 钩子做成**有编号的模板库**。Sino 的缺口不是「没有方法论」，
是**同一件事在不同文件里有不同说法，且判断标准不可复现**：

- 「找对标」原来只有一句「按本质词跑 `bench-find`」，本质词怎么拆、跑几次、
  结果合成什么，全靠 Agent 当场发挥。
- 「方向相近」只有一句形容词，没有可驳回的逐维判断。
- 大佬号（≥100 万粉）与起号期该仿的号混在同一个集合里，下游拿到的「对标」可能是一个
  一百倍体量的打法。
- 标题 / 开头 / 结尾的模板散在三个文件，没有稳定编号，拆解结论与写稿引用对不上。

**决定（四条，各自都有被放弃的替代方案，记下来）**：

1. **不出报告文件。** 参考 skill 把结果写到 `./output/`；Sino 不这么干。台账是唯一结构化落点，
   五维卡、体检结论、候选池只活在这一轮对话里。**为什么**：报告文件没有写者也没有读者 ——
   它不会被下一轮读，会和台账说两套话；而「像不像」的逐维证据要能当场被人驳回，
   落成文件就变成又一份没人复核的结论。
2. **对标分三档，`reference` 只做趋势参照。** `benchmarks` 新增 `tier`：`partner`（500–10 万，
   同量级直接抄）/ `role`（10–100 万，仿动作与结构）/ `reference`（≥100 万，只看趋势）。
   **大佬也进台账**，但下游读到 `reference` 禁止仿它的选题、封面和节奏 —— 把「有没有收录」和
   「能不能仿」拆成两个字段，就不再需要 Agent 凭记忆区分。
   **为什么不做成「不收录大佬」**：赛道往哪走只有头部看得出来，趋势判断需要有落点。
3. **候选发现固定成六步**：4–6 个本质词（品类词不算）→ 每个词一条显式 `bench-find`
   （`--top-fans 20 --min-followers 100000 --sample-size 30`）→ 按 `profileUrl` 去重成
   15–30 候选池 → 五维相似卡（载体形态 / 人群处境 / 情绪锚点 / 内容结构 / 反差点，
   ≥3 维「像」才算方向相近）→ 搜索入口只有 `bench-find`（支持抖音 / 小红书，
   `--platform` 默认 `douyin`；其它平台未接入就报缺口，不降级到 `benchmarkEntry`）→ 体检 → 分档给 2–3 个。
   **为什么不建候选池实体**：候选是「这一轮的讨论材料」，进台账的唯一时机是人点头之后；
   给候选建集合会让「没点头的候选」和「已授权的对标」混在一个可查询的池子里。
4. **无人值守轮次不写 `agent` 候选。** 定时任务 / 心跳 / IM 没人点头，把候选和五维卡写进
   这一轮的 `conclusion`，下一轮有人时再提请。这一条与 G19 的「无人值守」边界一致：
   授权能放行动作，放行不了「替人选参照系」。

**顺带闭合的两处口径漂移**：

- **模板库编号统一**：`hook-title-formulas.md` 的注意钩子 H1–H12、标题公式 T1–T19、
  互动引导 C1–C7、视频钩子 V1–V6；`copy-analysis.md` 的四组表改为引用同一套编号，
  一条标题只用一个公式，候选之间要跨编号族。
- **月度横向体检**（`ops-review`）：只比相对量（爆款率 ÷ 中位数、扑街率、中位互动、发布频率），
  样本是我们最近 3 条 + 每个 partner/role 对标最近 3 条，`reference` 排除；六维 1–10 分，
  只有差 ≥2 分才写成 rule（`--source benchmark`，`--gap` 记 3 条样本依据）；
  **漏斗只判自己** —— 对标号的曝光 / 点击率是私域数据，公开页读不到，不许反推。

**2026-12-16 追加（用户原话：「搜索对标账号必须用 bench-find，目前 bench-find 感觉变成兜底的了」）**：
根因有三处 —— `ops-benchmark` 把其它平台导向 `benchmarkEntry` / 公开搜索 / `browser open`，
多份文档把 `bench-find` 叫「候选初筛」；`ops-benchmark-analysis` 与 `data-collection.md`
教了不存在的 `bench-find --platform douyin --profile-url ... --json`，调用失败后 Agent 转手
手开主页；候选池失守后自然感觉 `bench-find` 成了兜底。决定：**搜索对标账号唯一入口 =
`bench-find`**；不存在的参数用法全部删除；拆解已落库主页仍走 `browser open` + `scroll` +
`eval`（与搜索入口分开写清）；非抖音平台目前无 `bench-find` 路径，未接入就报缺口，
不用搜索页 / 榜单 / 公开搜索 / 手开主页兜底。落点同步到契约测试。

**落点**：

| 文件 | 改了什么 |
|---|---|
| `src-tauri/src/ops_store.rs` | `OpsBenchmarkTier` 枚举（`role` / `partner` / `reference`，`#[serde(default)]` 默认 `role` 兼容存量）+ `OpsBenchmark.tier`；`merge_patch` 走 `from_value`，非法值在反序列化时就被拒，不需要额外校验代码 |
| `src/shared/ops.ts` | `OpsBenchmarkTier` / `OPS_BENCHMARK_TIERS` + `OpsBenchmark.tier` |
| `src/cli/hamuna.ts` | `ops add benchmark --tier` / `ops update benchmark` 字段表 |
| `src/renderer/components/ops/OpsBenchmarks.tsx` | 卡片档位徽标 + 表单 `CustomSelect`；改成必填后两个 dom fixture 补 `tier` |
| `src/renderer/components/ops/ops.css` | `reference` 徽标虚线 + 弱化色，视觉上退一档 |
| `i18n/{zh-CN,en-US}/chat.json` | `ops.benchmark.tier.*` / `ops.form.benchmark.tier` |
| `ops-benchmark/SKILL.md` | 六步候选发现 + 五维卡 + 分档表 + 无人值守不写候选 + 落库 `--tier` 规则 |
| `ops-direction/references/launch-standard.md` | 三层筛补 partner 档与 `--tier` 对应 |
| `ops-review/SKILL.md` | 「月度横向体检」一节（相对量、六维、差 ≥2 才成规则、reference 排除、漏斗只判自己） |
| `ops-produce/references/hook-title-formulas.md` | H/T/C/V 稳定编号 |
| `ops-benchmark-analysis/references/copy-analysis.md` | 四组指标改用共享编号 |
| `sino/CLAUDE.md` / `05-OPS.md` | `--tier` 取值、默认值、`reference` 不许当模板 |
**2026-12-16 追加（用户原话：「bench-find可否加入其他平台」→「小红书」）**：

`bench-find` 增加 `--platform`（默认 `douyin` 兼容旧调用），接入小红书：
- 搜索页 `search_result?keyword=...` 解析 `/user/profile/<24位id>` 用户卡；主页解析
  `.note-item` 作品卡（`.like-wrapper .count`，0 赞文案「赞」按 0 计），置顶剔除，
  无发布时间字段按主页最新顺序保留 DOM 顺序（不编时间）。
- **2026-12-17 真机验证（sino 工作区已登录）**：搜索页 URL 的 `type=user` 不生效，
  必须先点 `#user` tab；只扫 `.user-list-item`（默认「全部」里的笔记作者也是
  `/user/profile/<id>` 会误入候选）。用户卡粉丝文案是 `粉丝・3242`（片假名中点）。
  主页点赞在结果页 0 赞显示「赞」、主页网格空白，两者都按 0 计；无点赞节点才算未知。
- 连续实跑会触发小红书「安全验证」拼图（captcha），页面落 `/website-login/captcha`，
  此时后几个主页会读到 0 条；属平台限流，需人工先过验证再重试。
- 其余平台（快手 / 视频号 / B站 / 知乎 / 公众号）传 `--platform` 被拒，明确报缺口。

| `scripts/sino-template-references.unit.test.ts` | 三条契约测试：tier 全链一致 / 公式编号存在且被引用 / 横向体检的四条判据；2026-12-16 追加「搜索对标账号只走 `bench-find`」护栏（禁「候选初筛」与不存在的 `--platform --profile-url` 命令） |
| `ops-benchmark/SKILL.md`、`ops-benchmark-analysis/{SKILL.md,references/data-collection.md,viral-patterns.md,cognitive-layer.md}`、`ops-direction/references/{launch-standard.md,launch-stages.md}`、`ops-review/SKILL.md`、`sino/CLAUDE.md` | 2026-12-16 收口：`bench-find` 是搜索对标账号唯一入口，删「候选初筛」与错误命令，其它平台报缺口；主页拆解改用 `browser open` + `scroll` + `eval` |
| `bundled-skills/hamuna-cli/SKILL.md` + `src-tauri/src/commands.rs` + `src/shared/systemSkills.ts` | CLI skill 同步唯一入口口径；`SYSTEM_SKILLS_VERSION` 128→129（CLI_VERSION 已在 2026-12-16 动态延迟改动中 99→100） |

**残留 / 未验**：

- **真跑没做。** 六步候选发现、五维卡、月度体检都只在契约测试层面成立，没在真平台上跑一轮。
- **「有用户交互时出候选、定时任务单选」没落。** 这条属于 `ops-topic` 的标题候选行为，
  而 H9b（需求门降级链）仍占着那一段 —— 按路线图「只推进最靠前的未闭合段」，
  等 H9b 闭合后再补，不在本轮抢跑。
- **`bench-find` 默认值仍是代码里的旧门槛**，文档要求显式传参；G36 那条「默认值待代码对齐」
  仍未闭合，靠每个调用点明写绕开，属于同一笔账。

---

### G41 · 物料库 ↔ App 资料库：每工作区独立空 KB + 文本类自动入库 + 精确替换 🚧 进行中（2026-12-15，单测/集成测试绿，App 真跑未验）

**2026-12-23 G159 补齐（kb 接进选题）**：`PRESET_MCP_SERVERS` 新增 builtin `kb`（`command: '__builtin__'`，免费）；`ConfigProvider` 对新建 Sino 工作区默认启用 `playwright` + `kb`，并对存量 Sino 工作区做一次性迁移（`Project.sinoKbMcpInitializedAt` 标记，避免覆盖用户后续手动关闭）；`kb-tool.ts` 新增 `kb_save`（`title` / `text` / `sourceKey`，同 key 精确替换，写工作区挂载的第一个 KB）；`ops-topic` 开工先查 `kb_query` Top 3–6 素材、缺失标「知识库未取证」、拆解包 / 视频模板 / 复盘沉淀写完后用 `kb_save` 沉淀。

**用户原话（2026-12-15）**：「1. 每个工作区独立空KB 2. 文本类。3. 精确清理替换。」

**三项决定与落点**：

1. **每工作区独立空 KB**：`kbClient.ts::workspaceKbName(workspace, baseName)` 用
   `normalizeWorkspacePathIdentity(workspace)` 的末段 + FNV-1a 6 位 hash 生成确定性唯一名
   （`Sino 运营知识库 · <leaf> (<hash>)`），`ensureTemplateKb` 按此名查找/创建并合并挂载，
   返回 kbId；`useAddWorkspace.ts` 沿用 `SINO_KB_BASE_NAME`。旧共享同名 KB 不再被新工作区复用。
2. **文本类物料自动写入**：新增 `materialKbSync.ts` 供 `OpsMaterials.tsx::handleUpload` 与
   `OpsWizard.tsx::deliverMaterial` 复用。md/markdown/txt 走 `fileService.readPreview` →
   `addKbText`；pdf/doc/docx/xls/xlsx/csv 走 `fileService.downloadFile` → `ingestKbMaterial`。
   图片/视频/音频跳过且不发任何网络请求；写入失败在面板/向导单独报出。
3. **精确清理替换**：`Doc` 新增 `sourceKey`，`Relation` 新增 `sources`；`addText(..., sourceKey)`
   在事务内删除同 KB 同 key 的旧 Doc、其 PendingTask、以及 sources 仅属于旧 chunks 的
   Entity/Relation（sources 中还有其它来源则只移除旧 chunk id；原本无 sources 的遗留行不碰）。
   `kb-relations` 写回改用 `saveRelationsForChunk` 给实体/关系打上 `[chunkId]` 并在事务内校验
   父 Doc 仍存在，防止替换瞬间的旧 poller 回写复活旧数据。sourceKey 取源文件名（`material:<name>`）
   而非落盘路径 —— `copyPaths` 撞名会改名，用目标路径会导致重传无法替换；wizard 说明文件
   固定 key `wizard-brief` 使重新生成说明时替换旧说明。

**冲突说明**：G18 的「沉淀只落两处，不建第三处知识库」指运营台账的沉淀路径；本次是 App 级
资料库按工作区自动挂载并由物料上传写入，是用户 2026-12-15 明确拍板的新增入口，不新建运营侧
第三处台账沉淀。

**落点**：

| 文件 | 改了什么 |
|---|---|
| `src/server/kb/kb-schema.ts` | `Doc.sourceKey?`；`Relation.sources` 默认 `[]` |
| `src/server/kb/kb-merge.ts` | `KbRelation.sources?`；合并/typed 升级时合并 sources（无 sources 输入不补字段，兼容旧断言） |
| `src/server/kb/kb-store.ts` | `addText` sourceKey 事务替换清理；`saveRelations` 读写 Relation sources + `guardChunkId`；新增 `saveRelationsForChunk` |
| `src/server/kb-relations.ts` | 写回带 chunk 归因 + 失效 chunk 跳过 |
| `src/server/kb/kb-service.ts` / `src/server/kb-ingest.ts` | 透传 `sourceKey` 与 relation sources |
| `src/renderer/api/kbClient.ts` | `workspaceKbName` + 独立 KB `ensureTemplateKb` 返回 kbId；`addKbText` / `ingestKbMaterial` 透传 `sourceKey` |
| `src/renderer/components/ops/materialKbSync.ts` | 复用模块：扩展名分类、sourceKey 派生、按工作区同步 KB、逐文件错误 |
| `src/renderer/components/ops/OpsMaterials.tsx` / `OpsWizard.tsx` | 上传 / 投递后调用 KB 同步；失败提示 |
| `src/shared/ops.ts` / `useAddWorkspace.ts` | `SINO_KB_BASE_NAME` 常量 |
| `i18n/{zh-CN,en-US}/chat.json` | `ops.material.kbFailed` |
| 测试 | `kb-store.integration.test.ts` 精确替换 + guard；`materialKbSync.test.ts`；`kbClient.test.ts`；Ops 组件测试 mock/断言更新 |

**残留 / 未验**：

- **App 真跑未验**：Tauri 文件对话框上传、真实 sidecar KB 往返未在运行中的 App 里点过一遍。
- 仅支持 GlobalKbPanel 已有解析格式（md/txt/pdf/docx/xlsx/csv）；其它纯文本扩展名未纳入。

### G44 · 公众号内容规范 + 排版转换 + 草稿 / 群发 / 回读分支 🚧 进行中（2026-12-18，文档 + 转换器 + 契约测试 + `in_draft_box` 状态已落；真后台未验）

**问题**：Sino 对公众号只有零散的通用图文规则，没有独立的内容 / 结构规范，排版近乎空白（手写 HTML 或临时凑），发布链路也没写过「只存草稿、本人群发、怎么回读」。

**落点**：

- 内容规范：`agent-templates/sino/.claude/skills/ops-produce/references/wechat-mp-article.md`（标题 1–64 / 摘要 0–120 / 正文 1000–3000 推荐、上限 20000 / 封面 2.35:1 900×383 / 8 种结构 / 7 种钩子 / 反 AI 9 条 / 行内标记 / 配图与封面 / 自检）。
- 排版转换：`ops-produce/references/wechat_html.mjs`（零依赖 Node ESM，全内联样式；文本先转义，链接只收 http(s) / mailto，图片只收 http(s) / 相对路径，其余降级为文字；主题 preset（默认，赭金 15px/30px 无底色）/ blue / warm；`--preview` 出 677px 审稿页）。已并入自有公众号排版 Skill：阅读契约（每段 ≤6 行、孤字四步、语义分段、首屏摘要）、版式参数（章节编号槽 / 图片细框 / 三种强调黑粗+赭金标签+赭金下划线）、`wechat_layout_audit.cjs`（375/390px 体检）、封面双构图母图与发布清单。正文仍逐字来自 `ops/assets/<id>.copy.md`。
- 发布分支：`ops-publish/references/wechat-mp-publish.md` + `ops-publish/SKILL.md` 新节。从 `creatorHomeUrl` 现场找草稿箱入口（不猜 URL）；先查重；填草稿；保存只用 `hamuna browser publish --platform wechat-mp --text "保存为草稿"`（按钮文字以 `browser fields` 为准），**不点群发**；wechat-mp 无判词词表，必须回读草稿箱看到草稿；回读看到草稿写 `in_draft_box` + `--note`；本人群发后回读已发表列表，读到作品 id 和真实时间才写 `published --platform-work-id … --published-at …`，读不到才 `unverified --published-at …`。
- 接入：`platform-profiles.md`、`content-formats.md`、`ops-produce/SKILL.md`、`publish-gates.md` 指向上面三份；`scripts/sino-template-references.unit.test.ts` 登记两份 md 并断言 token；新增 `scripts/wechat-html.unit.test.ts`。

**为什么 🚧**：代码与文档已落、两个测试文件绿；真公众号后台的入口 / 按钮文字 / 草稿回读未实测（首次真跑后把路径写进 `memory/topics/wechat-mp.md`）。

**状态机冲突（已拍板，2026-12-18）**：用户同意新增「草稿已建」状态 `in_draft_box`。落点：`src-tauri/src/ops_store.rs`（`OpsAssetStatus::InDraftBox`，serde `rename_all` 改 `snake_case`，契约测试加值）、`src/shared/ops.ts`（类型 + 数组）、`src/shared/ops-derive.ts`（新槽位 `in_draft_box`；不进 `notPublished` 制作中池；算本周完成；不算 `deriveRunView` 到过 publish）、`src/shared/ops-attention.ts`（`assetDrafted`：草稿已建，等本人群发）、i18n zh 草稿已建 / en Draft saved、`ops.css` 分布条色、`05-OPS.md` 状态机与专节、HEARTBEAT / ops-pipeline / ops-produce / ops-publish 与 `wechat-mp-publish.md`（§6 写 `--status in_draft_box`，§9 状态对照表）、`bundled-skills/hamuna-cli/SKILL.md`（补 `in_draft_box` 与 `failed` 行）并 bump `SYSTEM_SKILLS_VERSION` 131→132。**理由**：`published` 必须有 `platformWorkId`（store 拒无 id），`unverified` 语义是「可能已发出去」；草稿已建两者都不是，只能单独成态。**未做**：`platformDraftId` 字段（暂无稳定 id 回读来源）。

---

### G45 · 公众号风格蒸馏：从用户给的链接提取排版 + 文字风格 ✅ 已闭合（2026-12-18，真实链接已验证）

**问题**：用户丢来一篇公众号文章链接，希望「按这篇的排版和文字风格来」，Sino 没有读取单篇链接并蒸馏风格的能力，也没有把参考版式接进 `wechat_html.mjs` 的入口。

**用户拍板（2026-12-18）**：
- 蒸馏出的排版风格**先参考再升格**：默认只作当前稿参考（`--style` 传入），不改默认主题；要固化为账号长期主题须用户明确确认。
- 文字风格**同账号 3 篇起**才写成正式规则（`rule`）；单篇只算低置信度参考。

**落点**：
- 取数探针：`agent-templates/sino/.claude/skills/ops-benchmark-analysis/references/wechat_style_probe.js`（在已打开的公开页上提取 `#js_content` 的正文段落样式、标题/强调候选、图片、图注、边框盒子、分割线、正文文本；只读，不写台账）。
- 蒸馏规范：`ops-benchmark-analysis/references/wechat-style-distill.md`（公开页读取 → 探针 → 写 `ops/refs/wechat-style/<slug>.json` → 文字风格四组 + 认知层 → `--style` 用到当前稿 → 升格条件与 `ops add rule --source manual` 命令；硬约束：先参考再升格 / 单一来源 / 单篇低置信度 / 不抄原文 / 读不到不猜）。
- 转换器：`ops-produce/references/wechat_html.mjs` 新增 `--style <profile.json>`，读取 `layout.tokens`，只接受白名单 token（颜色 `#rgb` / `#rrggbb`、长度 `0–200px`），未知 key 或非法值退出码 2；token 叠在当前主题上。
- 接入：`ops-benchmark-analysis/SKILL.md`（单篇链接走新 reference）、`ops-produce/SKILL.md`（`wechat-mp` 命令加 `[--style …]`）、`wechat-mp-article.md`（§4 版式说明与转换器命令）。
- 测试：`scripts/wechat-html.unit.test.ts` 新增 `--style` 覆盖与拒绝用例；`scripts/sino-template-references.unit.test.ts` 登记新 reference 并断言硬约束。

**实测（2026-12-18）**：同账号「锦江发布」3 篇真实链接跑通探针 → 档案 `agent-templates/sino/ops/refs/wechat-style/jinjiang-pet-weekend.json`（`sampledCount: 3`、`confidence: medium`）→ `--style` 套 demo 稿 → `wechat_layout_audit.cjs` 无错误、无溢出、无长段（仅 demo 文案自身 3–10 条孤行告警）。实测结论：正文 16px / 行高 32px / 字距 1–2px / #3e3e3e–#232324 / 短句居中、无首行缩进；小标题 20px 加粗深灰；图片无框无圆角、图注 13px 浅灰「▲」起头；浅灰底块 #f7f7f7、暖底圆角卡片 #fff9f6、蓝色装饰 #5d81d5 / #8da9e9；文字风格为「近日」或对话起手、一句一行、地点名切段、设问排比、「温馨提示」或评论区提问收尾。达到 3 篇门槛，`writing` 可落 `rule`（本次未写入台账）；未改 `THEMES`。

**能力融合与复杂排版（2026-12-18）**：按用户「不需要单独模板，把蒸馏复刻能力融合进现有工具链」与「还支持 o12OMgJKq77xWYd0g41N_w 这种复杂排版」的要求，把能力沉进转换器与档案契约而不是新建模板：`wechat_html.mjs` 的 `--style` 现在读取 `layout.tokens` + `layout.features`（关闭章节编号/标签/图框/图注/引用左边框）+ `layout.roles`（17 个角色名的追加样式：气泡标题、拍立得图框、彩色提示卡、高亮 chip、旋转/阴影，属性/值白名单校验，非法退出码 2；`backgroundImage` 只收本地/相对/http(s) `url(...)`）；新增 `::: note … :::` 提示块与 `{{文字}}` 行内高亮语法；`wechat_style_probe.js` 补采根宽/背景图/图片渲染宽高与父级 transform/boxShadow、`bgImages` 列表；`jinjiang-pet-weekend.json` 升级为 roles 版，另从复杂文章蒸馏 `ops/refs/wechat-style/jinjiang-cosmo-new.json`（贴纸描边标题 + 拍立得框 + 淡蓝卡片 + 高亮 chip）并用短稿渲染验证；`scripts/wechat-html.unit.test.ts` 新增 features/roles/note/highlight 正反用例；`wechat-style-distill.md` 与 `wechat-mp-article.md` 补写角色契约、位图素材路径与不可 token 化边界（绝对定位拼贴、手绘描边、页脚固定块）。未改 `THEMES`，蒸馏仍只作当篇 `--style` 参考。

**1:1 复刻与骨架（2026-12-18）**：按「锦江发布·萌宠周末」原文 DOM 计算样式与实测坐标做了 350px 内容宽复刻页（`/tmp/wechat-replica/index.html`，配图 42 张本地化，整篇长图 `/tmp/wechat-replica/replica.png` 对照 `original.png`）。骨架：顶部双横幅 → 贴纸主视觉（350×308 绝对定位拼贴）→ 居中短句正文（16/32、字距 1px、行距 0）→ 灰底重点行 `#f7f7f7`（padding 10px 40px、16px 加粗）→ 章节头（左右 30×41 爪印 + 20px 加粗浅灰气泡绿色描边 + 175×28 绿色下划线，上下各空 52px/52px）→ 内容区左右 10px 内缩（图 330px 无框无圆角，图与文间距 32–40px，相邻图 10px）→ 引用块 `rgba(246,245,250,.51)` padding 20px + 160px 并排双图 → 绿色高亮「温馨提示」`#8ec965` → 装饰分割图 350×54 → 14px 署名（`#6f6a8b` 标签）→ `#5d81d5` 页脚 + `#f0f6fa` 卡片 → `#8da9e9` 往期精选条 + `rgba(170,216,255,.74)` 卡片。为此 `wechat_html.mjs` 补 `bodyAlign` 白名单 token（`left|center|justify`，默认 `justify`），档案补 `bodyAlign: center`，单测补正向与注入拒绝用例。


---

### G46 · script-writing-studio 整包迁移 + 短剧 workflow 成为 video_aigc 必调 skill ✅ 已闭合（2026-12-18）

**用户原话**：「我想完整迁移/home/hmcz/下载/script-writing-studio的所有能力并结合剧本创作workflow … 到sino模板，作为video_aigc能力必须调用的skill」「我想先调用：[短剧 workflow] 提示词选定脑洞后启用子Agent写剧本，然后再调用script-writing-studio 中能力完成整个短剧」。

**断点**：旧 `aigc-video` / `creative-aigc` / `omniailab-ai-director` 三套 skill 已从模板删除（763 个文件），`ops-produce` 的 `video_aigc` 仍指向它们，剧本创作能力与短剧工作流全部空置；模型能力门（`model-capability-gate.md`）随 `creative-aigc` 一起消失。

**决定**：
- 整包迁移 `agent-templates/sino/.claude/skills/script-writing-studio/`（SKILL.md / 使用手册.md / agents/openai.yaml / 37 份 references，含原固定开场白、原版权声明；每份 reference 补 `方法论来源` 行）。
- 新增入口层 `references/00-short-drama-workflow.md`：原样保留用户 workflow 规范（开场白 → 2–3 个候选脑洞 → 分集大纲确认 → **必须启用子 Agent 逐集写剧本**（Task / Subagent，每集独立任务，450–550 字，≥1 爽点/反转，集尾钩子，`script.md`，**不要把整篇剧本贴回主对话**）→ 人物小传 + 故事梗概）→ 再按 `02 → 03 → 05 → 04 → 06 → 07` 做完整部短剧；写清「对话模式 vs sino 流水线 / 无人值守」两档（后者跳过开场白与反问、假设进 `direction.md` + memory、确认映射到预览硬门、不卡在等人回答）。
- `ops-produce/SKILL.md` 的 `video_aigc` 第 3 步改为 **必须调用 `../script-writing-studio/SKILL.md`**（先读 `00-short-drama-workflow.md`，不许跳过直接写分镜/prompt），保留「商品优势先行」在它之前（货品卖点先长进剧情和场景）；风格权重按 `ops list hit` + `direction.md`，风格名仍不另立 plan 字段。
- 模型能力门迁到 `ops-produce/references/model-capability-gate.md`（`hamuna vc status --json` + `hamuna vc models --kind video --json`；`videoModel === null`、最严交集、`prompt_format`、`duration`、`refs.image.max`、`prompt.max_length`），`visual-director.md` 与 `generation-channels.md` 改指它。
- 清理旧指针：`CLAUDE.md` skills 树、`05-OPS.md`、`ops-benchmark-analysis/SKILL.md`（保留 `--style` 五个取值）；`scripts/sino-template-references.unit.test.ts` 重写相关断言（旧 AIGC 路由测试 → script-writing-studio 必调 / 完整迁移 / 模型门 / 商品优势先行 / 无人值守断言，并断言三个旧 skill 目录与指针不存在）。

**落点**：`agent-templates/sino/.claude/skills/script-writing-studio/**`（含 2026-12-19 追加 30 秒带货 / 种草短剧独立赛道：4 字/秒、30 秒 = 120 字、高密度对白、3 秒钩子，不套 450–550 字常规口径；2026-12-19 再接入脚本创作分镜前必读媒体中心选定模型能力：`capabilities.refs` 参考资产类型/上限、`params.duration` 秒数范围、`ops` / `prompt_format`，覆盖 04/05/06 与 SKILL.md，模型能力门优先于 Seedance 默认口径；**2026-12-19 按用户最新版 `docs/story_brainstorm.md` 全量改为单集口语径**：`00-short-drama-workflow.md` 改为「只输出单集、不逐集展开」，字数改为「目标时长秒数 × 6 字/秒」动态计算（替换固定 450–550 字与 30 秒 × 4 字/秒 = 120 字），单集 ≥3 个爽点或反转，前三秒强钩子 + 结尾完整收束不设钩子，带货 / 种草改为「必须先索取产品资料或产品图 → 分析产品特点 / 使用场景 / 用户痛点 → 大纲含特点—场景—痛点映射 → 定稿附融合说明」，子 Agent 改为单集统稿；`SKILL.md`、`ops-produce/SKILL.md` 与 `scripts/sino-template-references.unit.test.ts` 同步改断言）、`agent-templates/sino/.claude/skills/ops-produce/SKILL.md`、`ops-produce/references/model-capability-gate.md`、`ops-produce/references/visual-director.md`、`ops-produce/references/generation-channels.md`、`agent-templates/sino/CLAUDE.md`、`.claude/rules/05-OPS.md`、`ops-benchmark-analysis/SKILL.md`、`scripts/sino-template-references.unit.test.ts`。测试：`npx vitest run --project unit scripts/sino-template-references.unit.test.ts`（94 passed）。

**未验**：真实 `video_aigc` 轮次跑通整个短剧流程与子 Agent 写剧本尚未实跑；同轮对话开场白与 sino 无人值守的折中按两档写清，尚未用真模型评估。

---

### G47 · 爆款视频 0.1s 分镜 + 可复刻模板耐久沉淀 ✅ 已闭合（2026-12-19，契约测试绿，真片未验）

**用户原话**：「加入https://github.com/pher9527/video-storyboard-skill.git 这个skill用于对标爆款视频拆解和学习，拆解后内容变成可复刻模板用于后续内容制作方向」。

**断点**：视频拆解已有 `video-decomposition.md`，但分镜靠旧的 `frames.mjs` 抽帧 + 人工读图，没有 0.1s 时间轴、闭合性校验和联系表三帧核对；拆解包落 `ops/refs/<platform>-<workId>/`，7 天 TTL 清掉后「这条结构怎么借」随之消失；`ops-topic` / `ops-produce` 没有读取可复刻模板的入口。

**决定**：
- 上游 MIT skill 整包移植到 `agent-templates/sino/.claude/skills/video-storyboard/`（`LICENSE` + `VERSION` + `SKILL.md` + `scripts/video_storyboard.mjs`）。脚本从上游 Python/Pillow/openpyxl 重写为随包 Node ESM：ffmpeg 走 `HAMUNA_FFMPEG_PATH` / `--ffmpeg`，联系表走 App 自带 sharp（`resolveSharp`），只导出 Markdown（xlsx 明确拒绝，CSV 可直接导入 Excel）。规则与原版一致：`HH:MM:SS.s` 0.1s 精度、时间轴闭合、`low/medium/high` 三档、`validate` 0 error 才能 `export`。
- 拆解事实层（`VIDEO.md` / `timeline.md` / `shots/` / `storyboard.csv` / `storyboard.md`）仍落 `ops/refs/<platform>-<workId>/`，7 天 TTL 不变；旧 `frames.mjs` 文件保留但降级为历史兼容，主流程改走 `video-storyboard`。
- 新增 `ops-benchmark-analysis/references/video-template.md`：每条值得跟的爆款拆完立刻提炼 3–7 个叙事槽位（证据镜号回指 `storyboard.csv`）、镜头语法、变量槽、复刻提示词骨架、换皮边界与 `[待核对]`；耐久落 `ops/templates/video/<platform>-<workId>.md`，ID `VT-<platform>-<workId>`，不在 Rust `read_state` 的 7 天清理范围，不新增台账 schema / 集合。只借结构（镜数、节奏、槽位顺序、构图关系、运镜、字幕版式），不借像素 / 音轨 / 字体 / 他人实拍 / 原句。
- 下游消费：`ops-topic` 开工先 `ls ops/templates/video/`，借模板时在 `--note` 写 `模板：VT-...（借用：…）`；`ops-produce` 的 `video_aigc` / `video_clip` 规划前读模板，按变量槽改写，借用说明写进 `direction.md` 或 plan `styleRationale`（不新增 plan 字段）；`ops-pipeline` 清理节明确 7 天 TTL 只清 `ops/refs/` 与 `hamuna_files/temp/benchv/`，不清 `ops/templates/video/`。

**落点**：`agent-templates/sino/.claude/skills/video-storyboard/{LICENSE,VERSION,SKILL.md,scripts/video_storyboard.mjs}`、`ops-benchmark-analysis/references/{video-template.md,video-decomposition.md,work-deconstruction.md}`、`ops-benchmark-analysis/SKILL.md`、`ops-topic/SKILL.md`、`ops-produce/SKILL.md`、`ops-pipeline/SKILL.md`、`agent-templates/sino/CLAUDE.md`、`scripts/sino-template-references.unit.test.ts`（登记 `video-storyboard` 上游与 provenance 白名单、`video-template.md` 必在清单、vendored 依赖与下游消费契约）。

**未验**：真实爆款视频跑一遍 `analyze → 联系表核对 → validate → export → 提炼模板`，以及 `ops-topic` / `ops-produce` 在真实轮次里消费模板尚未实跑。

---

## 防线

`scripts/sino-template-references.unit.test.ts` 把上面大部分结论钉成了断言：
references 必须有出处行、断开指针必须为零、合规关只能有一份、
`video_clip` 有真通道（huashu-art-motion 代码渲染）且三处一致（skill / rules / 面板选项）、
通道路由表按选题性质分流且画幅只从 `formAspect` 映射、
video-canvas 的四处静默失败点不许被写松、
带货 AIGC 的风格路由必须在模板里且被 `ops-produce` 的 `video_aigc` 指向、
口播的创作判据只能有一份（模板里那份是指针，不许是副本）、
带货片必须先分析商品优势再定风格（FAB 判据只有一份，在 `copy-frameworks.md`），
且卖点必须长在剧情 / 场景里而不是只在台词里。
公众号分支：排版走 `wechat_html.mjs`、只存草稿不群发、草稿已建保持 `ready` + `--note`、本人群发后回读才置 `published`。

**改 sino 文档后 MUST 跑**：`npx vitest run --project unit scripts/sino-template-references.unit.test.ts`

改本文件的进度表不影响测试 —— 但把某条从「已闭合」改回「未开始」时，
对应的测试断言要一起看，否则会出现「文档说做不了、测试说能做」的分叉。


### G48 · 关键词地图 + 选题库：选题缺常备题源 🚧 进行中（2026-12-19，文档已落、真跑未验）

**用户原话**：「参考 https://news.qq.com/rain/a/20230919A03AV000 中所说技巧，优化目前选题逻辑」。

**文章技巧与现状对照**：文章十条找题法里，痛点（需求门）、对标爆款、高赞评论、复制自己爆款、
站外平台已有落点；缺的是**关键词三级拆解 + 平台搜索框下拉/联想词 + 话题标签按最热翻**，
以及**持续积累的选题库**（文章测算半年需 ~96 条题）。现状五源全是「此刻发生了什么」，
热点冷、线索空时没有储备可拿，容易一轮只转述热榜。

**落点**：
- `agent-templates/sino/.claude/skills/ops-topic/SKILL.md` 新增「题源：关键词地图 + 选题库」节，
  输入表加一行；五步第 1 步把关键词地图 / 选题库纳入归并输入。
- `agent-templates/sino/.claude/skills/ops-topic/references/candidate-batch.md` 新增第六节：
  三级关键词地图做法（搜索框联想词 / 标签最热 / 站外筛选）、`memory/topic-backlog.md` 固定表头与纪律
  （入库≠过关、证据 30 天重验、不写 `ops/state.json`）。
- 与现有规则不冲突：关键词热度只排先后、不替代需求门；借爆款只借结构角度，不搬运；
  选题库是 `memory/` 不是台账，不算新集合。

**为什么没改代码 / 台账 schema**：这是提示词层的题源与 SOP 扩展；台账仍只存落地选题，避免「候选库」
变成第二份 topics、在下游冒充可选选题（同 SKILL.md「另外两个方向不推、不删、不落库」）。

**回归护栏**：`npx vitest run --project unit scripts/sino-template-references.unit.test.ts`。

**2026-12-23 G159 补齐**：`memory/topic-backlog.md` 从「固定表头 + 纪律」升级为每轮先写 **5–10 条原始候选**（固定 9 字段：候选题 / method / 来源 / 谁·什么场景·卡在哪 / 证据 / 评分 / 最可能怎么失败 / 取数时刻 / 状态），再归并 2–3 个方向；候选池不是方向数，仍受「一次最多 3 个内部方向」与「台账只落 1 条」约束。

**残留**：真跑一轮验证 Agent 会先扫 `memory/topic-backlog.md`、关键词拆解进 `--run-source`，
以及库文件在无人值守轮次是否被正确维护。

### G49 · 各平台只做的内容形态收口到代码与 SOP ✅ 已闭合（2026-12-19）

**用户原话**：「抖音只做视频（但需要确认是video_clip还是video_aigc) 小红书 图文，公众号图文，快手视频，视频号视频，知乎纯文本或者图文」，补充确认 B站「视频（同抖音）」，视频通道「沿用商业性规则」。

**规则**：
- 抖音 / 快手 / 视频号 / B站：只做 `video_clip` / `video_aigc`；商业内容（带货、种草、品牌、短剧、甲方）→ `video_aigc`，非商业（科普、原理、数据）→ `video_clip`，判不准问人。
- 小红书 / 公众号：只做 `image_text`；知乎：`text_only` 或 `image_text`。

**落点**：
- `src/shared/ops.ts`：新增 `OPS_PLATFORM_FORMS` 与 `allowedFormsForPlatform(spec)`（内容口径 ∩ 平台能力）；`src/shared/socialPlatforms.ts` 补齐快手 / 视频号 / B站的 `video` 与知乎的 `image-text` 能力。
- `src/renderer/components/ops/OpsForms.tsx`：开工面板按 `allowedFormsForPlatform` 置灰 / 限制默认形态。
- `agent-templates/sino/.claude/skills/ops-produce/references/platform-profiles.md`、`ops-produce/SKILL.md`、`rules/05-OPS.md`、`sino/CLAUDE.md` 同步口径表与视频分档规则。
- 测试：`src/shared/ops.unit.test.ts`、`src/renderer/components/ops/OpsPanel.start.test.tsx`。

**残留**：快手 / 视频号 / B站的视频发布通道尚未真机核实（规格标注「未实测」），发布前需现场走一遍。

### G50 · 冷启动向导只剩登录，确认关闭后自动对话引导初始化 ✅ 已闭合（2026-12-19）

**用户原话**：「Sino冷启动向导只保留账户登录。用户确认关闭向导后自动对话引导选择方向和之后初始化必须填写的内容」。

**为什么**：方向原话、物料、画像这些本是 Agent 在对话里逐条就能问齐的东西；塞进向导等于让人先填一张表。向导只保留只有人能做的登录（原生浏览器扫码），其余交给关闭后的对话引导。

**落点**：
- `src/renderer/components/ops/OpsWizard.tsx`：`OPS_WIZARD_STEPS` 收窄为 `['login']`，删除方向 / 物料步骤与上传逻辑；「完成，交给 Sino」直接 `onSendToAgent` + `onDone`（保留「以后再说」逃生阀，不派工）。
- `src/renderer/components/ops/OpsPanel.tsx`：向导步骤条只剩登录一步，不再向 `OpsWizard` 传 `onStep`。
- `src/renderer/i18n/locales/{zh-CN,en-US}/chat.json`：`ops.wizard.dispatch.afterLogin` 给出逐条提问顺序 —— 03-USER.md 必填项（含一周几条视频）→ 按 ops-direction 问方向并拆五字段 → 物料指导 + ops-intake → ops-benchmark → ops-topic → ops-produce / ops-schedule，且禁止发布等授权；删除旧 direction/material 文案。
- 测试：`OpsWizard.test.tsx`、`OpsPanel.wizard.test.tsx` 更新为只验登录步与自动派工。

### G51 · 发布前「一句话押注」→ 复盘对账 🚧 进行中（2026-12-19，store + CLI + SOP + 契约测试已落；真发布周期未验）

**用户原话**：参考 `/home/hmcz/Projects/referer/SuperC-Skill/skills` 的运营思路，完整看一遍后批准先落地第 1 条「发布前押注」。

**为什么**：现状复盘直接从数字提炼规则，没有发布前写下的预测可对照 —— 数据好的那条什么动作都像是有效动作，规则置信度也没有可核对的锚。SuperC 的「一句话押注」用 10 秒成本把复盘变成对账。

**落点**：
- `src-tauri/src/ops_store.rs`：`OpsAsset.prediction`（serde default 兼容老数据）；新升 `ready` 拒空押注（老台账已 ready 的允许继续改其它字段）；进入 `in_draft_box` / `published` / `unverified` 后拒改押注（防马后炮）。`OpsReview.predictionVerdict`（`hit` / `partial` / `miss` 枚举）。
- `src/shared/ops.ts`：`OpsAsset.prediction`、`OpsPredictionVerdict` / `OPS_PREDICTION_VERDICTS` / `isOpsPredictionVerdict`、`OpsReview.predictionVerdict`。
- `src/cli/hamuna.ts`：asset `--prediction` / `--prediction-file`，review `--predictionVerdict`。
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md`：置 `ready` 的命令带 `--prediction`，发布前自检加一项。
- `agent-templates/sino/.claude/skills/ops-publish/SKILL.md`：选素材条件加押注非空；老 ready 素材发布前补写一次，发布后不许改。
- `agent-templates/sino/.claude/skills/ops-review/SKILL.md`：新增「先对账：发布前押注」——定论复盘写 `--predictionVerdict`；`hit` 才能当正向证据，`miss` 不许直接写成有效规则，`partial` 只支撑被兑现的一半。
- `agent-templates/sino/.claude/rules/05-OPS.md`、`bundled-skills/hamuna-cli/SKILL.md` 同步字段与命令。
- 测试：`ops_store.rs::prediction_is_required_before_ready_and_frozen_after_publish`、`src/cli/hamuna.unit.test.ts`、`scripts/sino-template-references.unit.test.ts`。

**残留**：未跑真实发布 → 复盘周期验证 Agent 会写押注与对账；面板尚未展示 `prediction` / `predictionVerdict`（当前只在台账 JSON 与 CLI 可见）。

### G52 · 找对标先确认自己粉丝数，按同量级 + 最近爆款 + 起飞趋势筛 🚧 进行中（2026-12-19，代码 + 文档 + 契约测试已落；真账号数据未验）

**用户原话**：「找对标账号前，先确认自己的粉丝数量, 尽量找粉丝与自己相近但是最近有爆款内容，并且有起飞趋势的」。

**为什么**：旧口径是「粉丝 10–100 万、最近 30 天有爆款」，但 `bench-find` 只有 `--min-followers` 且默认 100 万，再按粉丝降序取 topN —— 候选池会被大号占满，同量级号根本搜不到。而且「方向相近 + 最近有爆款」判不出「这个号自己是不是在起飞」；拿一个粉丝量差一个数量级的号当学习对象，它的起跑条件和我们不同，可复用的打法也少。

**落点**：
- `src/cli/hamuna.ts`：`pickTopByFollowers(cards, topN, maxFollowers)` 新增 `maxFollowers = 0`，先在取 topN 前过滤掉超上限（`followerCount === null` 保留）；`judgeCandidate` gates 加 `maxFollowers`，超上限报 `粉丝 X > max`；`benchGateLine` 显示区间；`bench-find` 请求体与默认值新增 `maxFollowers: 0`。
- `src/server/admin-api.ts`：help 文案加 `--max-followers <n>`。
- `agent-templates/sino/.claude/skills/ops-benchmark/SKILL.md`：开工前先确认自己当前粉丝数 F（`hamuna platforms` → `creatorHomeUrl` → `browser open/read` 后台概况栏；读不到问用户；不拿复盘 `metrics.followers` 当总粉、不估算）；区间 F<500 → 500–5,000，F≥500 → 0.5–3F（优先 1–3F）；`bench-find` 示例带 `--min-followers 4000 --max-followers 24000`；「最近 30 天有爆款」= 点赞 ≥ 该号近 30 天点赞中位数 3 倍；「起飞趋势」= 最近 14 天有更新 + 最近 14 天内有爆款 + 最近 10 条点赞中位数 ≥ 再前 10 条的 1.5 倍（作品不足 20 条算未知）。
- `ops-benchmark/references/account-health.md`：新增「起飞趋势判据」节；准入描述改同量级。
- `ops-direction/references/launch-standard.md` §5：第 0 步先确认自己粉丝数 F；第一层改为方向相近 + 粉丝相近 + 最近 30 天有爆款 + 有起飞趋势；命令带 `--max-followers`；保留 tier 绝对线与三层筛。
- `ops-direction/references/launch-stages.md`：对标门槛与命令示例同步新口径；保留「不找赛道最大的号」「点赞是唯一可算的热度量」。
- `ops-benchmark-analysis/references/viral-patterns.md` 准入行同步「0.5–3 倍 F + 起飞趋势」。
- `agent-templates/sino/CLAUDE.md`、`.claude/rules/05-OPS.md`：bench-find 参数列表补 `--max-followers` 与「支持抖音 / 小红书」；对标账号节补自己粉丝数 / 区间 / 爆款 / 起飞趋势。
- `bundled-skills/hamuna-cli/SKILL.md` 同步 bench-find 示例与参数说明；`src-tauri/src/commands.rs` `CLI_VERSION` 104→105、`SYSTEM_SKILLS_VERSION` 135→136，`src/shared/systemSkills.ts` 同步。
- 测试：`src/cli/hamuna.unit.test.ts`（超上限剔除、judgeCandidate 超限拒绝、默认 body）；`scripts/sino-template-references.unit.test.ts` 更新旧断言并新增 G52 契约测试。

**2026-12-19 追加**：`bench-find` 新增 `--target-followers <n>`（默认 0 = 按粉丝降序；传了按 `|粉丝数 - n|` 升序取 topN，同距离粉丝多的在前），SOP 示例改为显式传自己的 F，同量级候选不再偏向区间上限。`CLI_VERSION` 106 / `SYSTEM_SKILLS_VERSION` 137。

**残留**：未用真实账号公开页跑过 `bench-find`，起飞趋势依赖公开页可读的最近 20 条日期与点赞；粉丝增长曲线公开页读不到，只能靠内容流量趋势推断；「最近 30 天有爆款」在作品更新时间无法精确到天的平台需要按公开日期粗判。G40 遗留的 `bench-find` 默认值（100 万 / top3）仍保留，SOP 要求按自己区间显式传参 —— 没有把默认值改成「必须传自己粉丝数」，因为 CLI 无从知道账号粉丝数。


### G53 · 初始化逐平台 grilling 内容形式倾向，并同步派工文案的对标口径 ✅ 已闭合（2026-12-19）

**用户原话**：「每个平台内容形式倾向在初始化时grilling用户」。

**为什么**：平台只允许固定形态，但同一平台内部仍有选择（视频平台要定 `video_aigc` 商业内容与 `video_clip` 非商业内容各占多少，知乎要定 `text_only` 还是 `image_text`）。旧冷启动流程只问「一周几条视频」，不问逐平台倾向；用户很容易答「都行」导致默认全图文或默认单通道，到选题时才发现 `form` 没定，或者形态与预期不符。另外 G50 的派工文案第 4 步还残留「规模更大的对标账号」，与 G52 的同量级口径直接矛盾。

**落点**：
- `src/renderer/i18n/locales/{zh-CN,en-US}/chat.json` → `ops.wizard.dispatch.afterLogin`：03-USER 必填项加「各平台内容形式倾向」；方向步骤加逐平台 grilling（一次一个平台、按 `platform-profiles.md` 列允许形态、追问「都行」、给出推荐项和理由、仍拒绝才按固定形态默认；结果写进该平台方向 `--cadence` 并回写 `03-USER.md`）；第 4 步改成 G52 口径（自己粉丝量级相近 + 最近 30 天有爆款 + 有起飞趋势）。
- `agent-templates/sino/.claude/skills/ops-direction/SKILL.md`：冷启动流程第 4 步加逐平台 grilling 规则与 `--cadence` 示例（`video_aigc 1 + video_clip 1`），读四节（identity / audience / platforms / cadence）。
- `agent-templates/sino/.claude/rules/03-USER.md`：platforms 节新增「各平台内容形式倾向」行及填写口径；底部冷启动说明同步。
- 测试：`scripts/sino-template-references.unit.test.ts` 增 G53 契约断言；`src/renderer/components/ops/OpsWizard.test.tsx` 派工消息断言加「内容形式倾向」「video_aigc」，并保留「一周几条视频」「不要发布」。

**残留**：派工文案是提示词，用户答「都行」时是否真被追问取决于模型执行；没有运行时硬闸校验 `03-USER.md` 该行必填（初始化对话不是结构化表单，无法在 store 层强制）。


### G54 · 去 AI 味门并入 SuperC-Skill 四点借鉴 ✅ 已闭合（2026-12-19）

**用户原话**：「4点借鉴都移入」。

**为什么**：Sino 原有去 AI 味门强在写后词表、`shuorenhua` 与事实保真，但 AI 味最重的来源是写前没有真东西硬编；开头缺陌生人视角验收；用户手改 / 口述的句子会被精校磨平；交付时看不出主动改了什么。SuperC-Skill 的流程约束正好补这四块。

**落点**：
- `agent-templates/sino/.claude/skills/ops-produce/references/ai-flavor-gate.md`：
  - 新增「第零层：写前真实素材闸门」：先问能给什么、不编经历、缺素材就停 / 无人值守不写需真实经历的段落、草稿 `[待补充]` 不许进定稿（并说明与「不许写占位」不冲突）。
  - 新增「陌生人视角验收」：前 6 字 / 前 50 字 / 前 200 字 / 老粉暗语清零。
  - 新增「人话保真」：用户改过 / 口述句子只做删病句、去重复、顺语序、核红线；优先于词表，冲突时先指出事实问题。
  - 新增「交付：自审简报」：3–4 行说明主动改掉什么、缺哪些真实素材、哪句因人话保真没改；只进对话 / 汇报，不加 plan schema。
- `ops-produce/SKILL.md`：「脚本过两道门」条目同步四点要求。

**残留**：自审简报与追问真实素材仍靠提示词纪律，无运行时硬校验；`[待补充]` 清空依赖模型遵守闸门。


### G55 · 去 AI 味门覆盖所有形态分支，视频旁白统一落文案基稿 ✅ 已闭合（2026-12-19）

**用户原话**：「检查目前去AI味门是否必然触发」。

**为什么**：审计发现 `video_aigc` 分支走 `script-writing-studio` 后直接预览 / 生成，`video_clip` 第 4 步只写合规关，都没有显式「过质量闸」；旁白落 `script.md` 而根 `CLAUDE.md` 说 AIGC 旁白从 `copy.md` 逐字取，口径分裂。全局第 160 行虽有「脚本过两道门」，但分支清单才是实际执行路径。

**落点**：
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md`：
  - `video_aigc` 新增第 4 步「过质量闸」：`script.md` 旁白逐字写入 `copy.md` 的 `## 口播`，过 `ai-flavor-gate.md`（第零层 → 陌生人视角 → `shuorenhua` → 人话保真 → 自审简报）+ `quality-gate.md` + 合规关；不过不许往下走（后续步骤顺延为 5–8，音轨引用同步改为第 7 步）。
  - `video_clip` 新增第 4 步「过质量闸」：旁白 / 字幕写入 `copy.md` 的 `## 口播`，不过不许出片；合规关顺延为第 5 步。
  - `copy.md` 定义补视频形态的 `## 口播`，与 `script.md` / `scenes[]` 一致；发布前自检改为确认门真跑过且 `copy.md` 与 plan / 成品逐字一致；「不要做」加禁止跳过闸门。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G55 契约用例（两条视频分支都含过质量闸 / `ai-flavor-gate.md` / `## 口播`；发布前自检含门）。

**残留**：仍是提示词纪律，`ready` 不检查 `copy.md` / 门是否真跑过；运行时硬闸需改 Rust store（另开）。

### G56 · 选题补连载挂钩检查，复盘补规则定期瘦身 ✅ 已闭合（2026-12-19）

**用户原话**：「好」（批准补 SuperC 有而 Sino 没有的两点：选题「连载挂钩检查」与复盘「规则定期瘦身」）。

**为什么**：Sino 的选题硬门只判「这条值不值得做」，不判「看完有没有理由点关注等下一期」—— 一次性内容发再多也留不住新粉；复盘则只增规则不清理，几轮后台账里会堆满重复和互相打架的条款，下一轮读到的全是噪音。SuperC 的漏斗 4 要求拍完能自然预告下一期并挂进主页连载，复盘每 5–10 条做一次合并 / 清理提案，正好补这两块。

**落点**：
- `agent-templates/sino/.claude/skills/ops-topic/SKILL.md`：四道硬门 → **五道硬门**，新增第 5 道「连载挂钩」（挂得进 `direction` 支柱或已有系列 + 写得出具体下期钩子；热点题可豁免挂系列但要写「一次性，不承担留人」）；新增「连载挂钩门」小节并区分七维「可扩展」（生产视角 vs 观众留人视角）；落台账 `--note` 示例补系列与下期钩子。同步更新 `candidate-batch.md`、`ops-signal/SKILL.md`、`hot-riding.md` 里的门数引用。
- `agent-templates/sino/.claude/skills/ops-review/SKILL.md`：新增「规则定期瘦身」节 —— 每累计复盘 5–10 条查一次，处理重复 / 被推翻 / 过期堆积三类；过期规则仍**不删**（保持「过期规则不是删掉」），被推翻的规则也先提提案；安全阀：只写提案（无人值守写进 `memory/YYYY-MM-DD.md`），用户点头后才 `ops update rule` / `ops remove rule`；「不要做」加「不自动删规则」。
- 测试：`scripts/sino-template-references.unit.test.ts` 更新硬门数断言并新增 G56 契约用例。

**残留**：连载挂钩与瘦身提案仍是提示词纪律，没有运行时校验选题 `--note` 必须写系列 / 下期钩子，也没有记录上次瘦身日期的结构字段。

### G57 · 选题→内容→发布 SOP 自相矛盾 ✅ 已闭合（2026-12-19）

**用户原话**：「检查我们选题->内容->发布 的所有SOP」「列出所有SOP矛盾列表。我们逐一修订」「好，用askuser tool来解决，一次一个问题」。

**为什么**：全链只读审计发现 15 条互相打架的条款（A1–A5 / B1–B3 / C1–C2 / D1–D5）。每条单独看都像正常规则，矛盾处会让 Agent 按其中一条执行、另一条验收，结果看起来跑完但语义相反。

**落点（逐条回写）**：
- **A1** `agent-templates/sino/.claude/skills/ops-schedule/SKILL.md`：删掉过期平台×形态表与「video_clip 没通道 / video_aigc 只有抖音」等旧口径，改指向 `platform-profiles.md`「平台 × 形态」表 + `hamuna platforms <id> --json`（命令赢）；补明用户对各平台的内容形式倾向来自冷启动 `ops-direction` 逐平台 grilling（落 `--cadence` 与 `03-USER.md`「各平台内容形式倾向」），倾向只在平台允许形态内生效；纯文字段落收窄为知乎 `text_only` 现场看表单。
- **A1 测试**：`scripts/sino-template-references.unit.test.ts` 新增 G57 契约断言（引用 platform-profiles / platforms 命令 / 形式倾向，且不含旧表旧结论）。
- **A3**（用户选「移到 image_text」）：`ops-produce/SKILL.md` 把公众号 HTML / `wechat-mp-article.md` 流程从 `text_only` 移到 `image_text` 分支第 8 步，并明确 wechat-mp 不走 huashu-design 卡片；`text_only` 只保留知乎口径。测试：`sino-template-references.unit.test.ts` 新增 G57 A3 断言。
- **A2**（用户选「彻底删除」）：`OpsForms.tsx` 开工形态选项去掉 `image_only`；`agent-templates/sino` 的 `CLAUDE.md`、`05-OPS.md`、`ops-produce/SKILL.md`、`generation-channels.md`、`visual-director.md`、`ops-publish/SKILL.md`、`platform-profiles.md` 全部移除该形态；`bundled-skills/hamuna-cli/SKILL.md` 枚举同步去掉并 bump `SYSTEM_SKILLS_VERSION` 137→138；`src/shared/ops.ts` 与 Rust 枚举保留旧值仅作历史记录兼容与解析。测试：`ops.unit.test.ts`、`sino-template-references.unit.test.ts`、`OpsPanel.start.test.tsx` 同步并通过。

- **A4**（用户原话「发布步骤每个平台都要有一个，现场发现，用户纠偏，然后沉淀到独立平台发布规范」）：新增 6 份平台独立发布规范 `ops-publish/references/publish-{douyin,xiaohongshu,kuaishou,weixin-channels,bilibili,zhihu}.md`（公众号沿用 `wechat-mp-publish.md`），每份含平台口径（形态 / 规格 / 登录态 / 域）、入口与发布步骤、实测记录表、沉淀规则；`ops-publish/SKILL.md` 改为平台无关通用主流程 + 平台规范索引表，删掉硬编码的抖音选择器 / 封面向导 / 文案框 / 话题 / 音乐 / 位置 / 热点 / 自互动内容（全部迁入 `publish-douyin.md`），补「现场发现 → 走通沉淀回平台规范；走不通报人等纠偏 → 纠偏后写回规范」规则。非抖音平台未实测的字段一律标「待实测」，不编选择器。测试：`sino-template-references.unit.test.ts` 新增 G57 A4 契约断言（7 平台索引 + 文件存在 + 主 SKILL 无抖音专属 token + 各规范含现场/纠偏/写回）。

- **A5**（用户选「视频也必填」）：`ops-produce/SKILL.md` Plan schema envelope 改为 `formAspect`（`image_text` / `video_aigc` / `video_clip` 必填，仅 `text_only` 可空），与画幅门禁、`05-OPS.md`「只有 `text_only` 没有画幅 / 视频类同样只认 formAspect」统一，不引入默认画幅。测试：新增 G57 A5 契约断言。
- **B1**（用户选「把质量闸提到出图前」）：`ops-produce/SKILL.md` 的 `image_text` 分支重排为 文案 → 质量闸（`ai-flavor-gate.md` 第零层 → 陌生人视角 → `shuorenhua` 写 `copy.md` → 人话保真 → `quality-gate.md`，不过不许排图/出图/调付费生成）→ 排图定版式 → `huashu-design` HTML → 底图通道 → `xhs_render` → 缺素材 → wechat-mp 排版（基于已定稿 `copy.md`）；与全局「脚本定稿前不许生成任何图片/视频/音频」一致。测试：新增 G57 B1 契约断言（质量闸/`shuorenhua` 在 `huashu-design` / `xhs_render` 之前）。

- **B2**（用户选「autoRun 自审代点头（推荐）」）：`ops-produce/SKILL.md` 明确全分支 plan 确认口径 —— 有人会话报 plan 等人点头（付费生成前预览硬门照等）；`autoRun` 下脚本自审两道门 + 质量闸通过即视为确认（`plan.json` 标 `"autoApproved": true` 与依据），拼图/素材覆盖自检照做后进付费生成；预览硬门补例外，末尾「没确认 plan 不开工」补确认定义。测试：新增 G57 B2 契约断言。

- **B3**（用户选「改成第 8 步」）：`ops-produce/SKILL.md` 形态表音轨引用 7→8、`05-OPS.md` 视频形态行引用 6→8，与 `video_aigc` 分支实际步号一致。测试：新增 G57 B3 契约断言。

- **C1**（用户选「改成四道门并列四项」）：`ops-topic/SKILL.md` 第 4 步改为「再过剩下的四道门（差异化 / 可行性 / 合规 / 连载挂钩）」，与硬门表及 `candidate-batch.md` 一致。测试：新增 G57 C1 契约断言。

- **C2**（用户选「autoRun 开时允许到点无人值守发（推荐）」）：`ops-schedule/SKILL.md` 未来排期拆成两档（autoRun 未开仍停 ready + scheduledAt 要人亮页面并禁止承诺自动发；autoRun 已开则到点由心跳 / 定时任务按 `ops-publish` 无人值守发、回读照旧）；`ops-pipeline/SKILL.md` 排期门槛同步收窄，与 `05-OPS.md` / Publish 门槛一致。测试：新增 G57 C2 契约断言。

- **D1**（用户原话「在 ops-produce 中生成内容前确定选题标题和选题具体文案，这个时候标题和文案都过 shuorenhua，发布时直接取就可以」）：`ops-publish/SKILL.md` 第 5 步删掉发布再送 `shuorenhua` 的表格/指令，改为逐字取 `copy.md`、超长/截断/合规改字退回 `ops-produce` 重过 `shuorenhua`；`ops-produce/SKILL.md` 明确标题+具体文案在出内容前同过 `shuorenhua`、删除「发布前再跑一遍」；`copy-consistency.md` 同步。测试：新增 G57 D1 契约断言。

- **D2**（用户选「回读核实之后才追加（推荐）」）：`ops-publish/SKILL.md` 第 5 步明确「回读核实之后才追加；填框后、发布按钮没点动、发布失败都不追加（没写=没发过）」，与 `copy-consistency.md` 一致。测试：新增 G57 D2 契约断言。

- **D3**（用户选「改成四条都要满足（推荐）」）：`ops-publish/SKILL.md` 选素材条件数量词改为「四条都要满足」，与四个条件项一致。测试：新增 G57 D3 契约断言。

- **D4**（用户选「改成四道闸（推荐）」）：`ops-publish/SKILL.md` 将 `browser publish` 的闸数改为「四道自己的闸」，下文「绕过上面四道闸」同步。测试：新增 G57 D4 契约断言。

- **D5**（用户选「替代 4–9 步，群发后照做自互动」）：`ops-publish/SKILL.md` 公众号分支第 7/9 条合并为一条（群发后回读 → `published`/`unverified`），新增第 8 条明确回读置 `published` 后按第 9 步做完整消费+自互动（`unverified` 不做）、第 10 步复盘照主流程；`wechat-mp-publish.md` 开头明确替代 4–9 步、第 10 步照主流程，§8 改为群发后自互动 + 复盘口径。测试：新增 G57 D5 契约断言。

**残留**：无。15 条（A1–A5 / B1–B3 / C1–C2 / D1–D5）全部定案并回写。

### G58 · 选题口径三条裁决：评论不进选题、平台内外皆可取证、标题归 topic 文案归 produce ✅ 已闭合（2026-12-19）

> **2026-12-23 G159 修正**：本条第 1 条「评论不进选题」只保留一半 —— 自己作品下的评论与互动数据仍只用于复盘沉淀、不进选题；对标 / 公开作品的公开评论可用于获客线索（`origin: benchmark`，3 天）和需求证据 / `comment_demand_insight` 候选（须具体公开评论摘录 + 评论链接或 id + 取数时刻 + 至少两条不同评论者 + 意图类型）。评论正文仍不做内容拆解、不进 `rules`。

**用户原话**：
1. 「选题不考虑评论，自己作品下的评论内容以及互动数据用于复盘沉淀。对标账户下的评论只用来找获客线索。」
2. 「可以取平台证据」
3. 「ops-topic定标题（过shuorenhua），ops-produce定文案（过shuorenhua）」

**为什么**：
- 评论文字来自别人的受众或自己的旧作品，拿它当选题输入会把「评论区热闹」误读成「这个题材有需求」，而且 2026-12-09 落下的「对标评论找内容需求 → 落 topic」与 2026-12-12 起多次写下的「评论只用来找意向客户」在多份文档里互相打架，Agent 读到哪句按哪句做。现在收口成一条：**评论不进选题** —— 自己作品的评论和互动数据只用于复盘沉淀（`ops-review`），对标作品的公开评论只用来找获客线索（`origin: benchmark`，存 3 天）。
- 需求门的旧措辞「证据不取自目标发布平台」把大量可用的平台内证据（站内搜索联想、热榜、问答 / 评价）挡在门外，逼 Agent 去翻站外弱信号。平台证据可用，但平台推荐位 / 「同类内容播放高」只说明有流量，不单独当「有人在等」的用户原话；至少一条仍须用户原话。
- G57 D1 把「选题标题 + 具体文案」都放在 `ops-produce` 过 `shuorenhua`；但标题最早在 `ops-topic` 写、进面板、进候选比较，等到 produce 才过门会让 `ops-topic` 的草稿标题一路脏到内容阶段。按本次裁决拆开：**`ops-topic` 定 `topic.title` + `--angle` 并过 `shuorenhua`；`ops-produce` 定具体文案（正文 / 话题 / 口播）并过 `shuorenhua`**，`copy.md` 标题逐字取 `topic.title`，`ops-publish` 只逐字取、不再送 `shuorenhua`。

**落点**：
- `agent-templates/sino/.claude/skills/ops-topic/SKILL.md`：输入表删「评论线索」；题源改「四个来源」（热点简报 / 对标拆解 / 存量裂变 / 时令），新增「评论不进选题」段；需求门改为「平台证据可以用，站外证据也可以」+ 至少一条用户原话（不含对标作品评论）+ 通道优先级含目标平台站内搜索 / 联想 / 问答；标题节明确「标题在这里定稿，文案在 `ops-produce` 定稿」。
- `agent-templates/sino/.claude/skills/ops-topic/references/candidate-batch.md`：`comment_demand_insight` 不采用；来源表删 `clue_demand` 行 → 四个来源；覆盖检查 / 排序纪律改「四个源」；需求验证改为平台内外均可取证，通道不可用标「未取证」。
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md`：明确选题标题已在 `ops-topic` 定稿并过 `shuorenhua`、这里不改；具体文案（正文 / 话题 / 口播）在出内容前定稿并过 `shuorenhua`；`copy.md` 标题逐字取 `topic.title`；发布前自检同步。
- `agent-templates/sino/.claude/skills/ops-publish/SKILL.md`、`references/copy-consistency.md`：唯一来源 = `copy.md`（标题取 `topic.title`、正文 / 话题取 produce 定稿）；超长回退拆两路（正文 / 话题回 `ops-produce`，标题回 `ops-topic` 改 `topic.title` 并同步 `copy.md`）。
- `agent-templates/sino/.claude/skills/ops-review/SKILL.md`：`--intent topic` 只作复盘记录、不作选题输入；自己作品评论是复盘材料；对标评论只有一种用途「找意向客户」；「想看 X」留言也不进选题；保留「评论文字不能用来判断什么内容会爆」。
- `agent-templates/sino/.claude/skills/ops-benchmark-analysis/SKILL.md` 及 `references/{data-collection,cognitive-layer,viral-patterns,analysis-templates,copy-analysis}.md`：评论文字只用来找意向客户 → `clues`；不做内容拆解、不进选题；删「两种用途」旧说法。
- `agent-templates/sino/.claude/rules/05-OPS.md`：`--intent topic` 改为只作复盘记录；对标评论采集用途改为只有一种（找意向客户），评论文字进 `clues`、不进 `rules` / `topics`；自己作品评论只用于复盘沉淀。
- `agent-templates/sino/CLAUDE.md`：红线段评论用途改为只有一种（找意向客户）、评论不进选题。
- 测试：`scripts/sino-template-references.unit.test.ts` 更新旧断言（五类 → 四类、只判需求/获客 → 只找获客、需求进选题 → 评论不进选题、证据不取自目标发布平台 → 平台内外均可、G57 D1 标题+文案同定 → topic 定标题 / produce 定文案）并新增 G58 契约断言；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 114/114 通过。

**残留**：无。三条裁决在全部模板文档与契约测试中一致落盘；运行时没有硬校验 Agent 不读评论进选题（仍是提示词纪律）。

### G59 · 内容制作 SOP 四条裁决：plan 补字段、物料路径进 plan、问人 / 停下仅限有人交互 ✅ 已闭合（2026-12-19）

**用户原话**：「1.有 2.加上物料路径 3.只有人交互的才需要问 4.人交互的时候才会停」。

**为什么**：
- `text_only` 的 plan schema 只有 `outline[] / title / estimatedWordCount / cta`，后文却要求「`plan` 的 `title` / `body` 逐字取自 `copy.md`」——没有 `body` 字段，Agent 要么漏写正文要么自行加字段（文档又写「`steps` 之外的字段不要加」）。
- 通用流程要求挑中的物料在 plan 里写路径，但 `image_text.images[]` 与 `video_aigc.scenes[]` 都没有对应字段，只有 `video_clip` 有 `materialRef?`。真实产品图只留在 `--source-ref`，下游渲染与自检读不到「这张图该用哪张原件」。
- `ops-produce` 多处在无人值守轮次里也要求「问一句」「停下报人」，但 `autoRun` / 定时任务 / IM 里没有人可回答——只会让 Agent 停在半路或自行编造确认。原先只有 plan 确认写了自审代点头，没有覆盖 QA 重跑与缺物料。

**落点**：
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md`：
  - Plan schema v1：`text_only` 加 `body`（正文，逐字取自 `copy.md`）；`image_text.images[]` 加 `materialRef?`（`ops/materials/` 原件，AIGC 补底图时留空）；`video_aigc.scenes[]` 加 `materialRef?`（产品 / 参考图原件，有产品实拍时必填）。选物料段明确路径写进 plan 的 `materialRef`，仍同时记 `--source-ref`。
  - 无人值守段补通则：「所有『问人 / 等确认 / 停下报人』都只适用于有人交互的会话」，无人值守能自定的自定并写汇报、能用兜底的用兜底、定不了停在 `draft` 写进当天 memory 与轮次汇报、继续本轮其它活。
  - 缺物料段限定「仅限有人交互的会话」，并给出无人值守的兜底 / 停 `draft` 处理；`video_aigc` 第 7 步 QA 重跑改为有人交互才问一句，无人值守自行判断重跑并写汇报，余额不足不再「停下报人」卡住而是停 draft 记汇报。
- `agent-templates/sino/.claude/skills/ops-produce/references/visual-director.md`、`references/generation-channels.md`：重跑规则同步为「有人交互才问一句；无人值守自行判断重跑并写进轮次汇报」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G59 describe（2 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 通过。

**残留**：无。其他参考文档里零散的「停下报人」由 `ops-produce` 的无人值守通则统一收口；后续若再把新分支写成必须等人回答，应优先补该通则而不是逐条加例外。


### G60 · 内容制作 SOP 三条裁决：plan 确认字段、文档顺序、画幅单一来源 ✅ 已闭合（2026-12-19）

**用户原话**：「按照建议」（针对以下三条建议逐条同意）。

**为什么**：
- G57 B2 要求 `autoRun` 下在 `plan.json` 标 `"autoApproved": true` 和依据，但 Plan schema v1 的 envelope 只有 `confirmedAt`（人确认时写入，未确认为空）且写明「`steps` 之外的字段不要加」—— 无人值守 plan 没有合法落点，Agent 要么违反 schema 自加字段，要么把自审伪装成 `confirmedAt`。
- 总流程先写「内容脚本（写进 plan）」再跑 `shuorenhua` 产出 `copy.md`，各形态步骤也先写 plan 再产 `copy.md`，却又要求 plan 的 `title` / `body` / `script` / `narration` 逐字取自 `copy.md`、版式 / 分镜从 `copy.md` 出发 —— 上游不清，容易先写死 plan 再另写一份 `copy.md` 造成两份不一致。
- `05-OPS.md` 规定「画幅只认 `formAspect`」，但 `video_aigc` / `video_clip` 的 plan schema 又各带一个 `aspectRatio`（由人定），`image_text` 没有该字段 —— 同一概念两个来源，写不一致时没有裁决规则。

**落点**：
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md`：
  - Plan schema v1 envelope 增加 `autoApproved?`（无人值守自审通过时写 `true`，有人确认不写）与 `autoApprovedBasis?`（自审依据条目名，`string[]`，仅 `autoApproved: true` 时填）；`autoRun` 段明确依据写进 `autoApprovedBasis`、`confirmedAt` 留空。
  - 「先规划，再动手」与各形态步骤统一顺序：草稿 → `shuorenhua` → `copy.md` 定稿 → 从 `copy.md` 逐字回填 plan（`title` / `body` / `script` / `narration` / `scenes[]`）→ 排图 / 分镜 / 生成；`image_text` / `text_only` / `video_aigc` / `video_clip` 步骤同步改为先起草后写 plan。
  - 删除 `video_aigc` / `video_clip` plan schema 的 `aspectRatio`，`video_clip` 第 3 步改为画幅只认 envelope 的 `formAspect`（即 `topic.formAspect`）。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/00-short-drama-workflow.md`：最终 plan 的字段清单同步（envelope 带 `autoApproved?` / `autoApprovedBasis?`，step 去掉 `aspectRatio`），画幅说明改为只认 `formAspect`。
- 测试：`scripts/sino-template-references.unit.test.ts` 更新 `aspectRatio` 旧断言为「不再存在」并新增 G60 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 119/119 通过。

**残留**：无。`aspectRatio` 已从 sino 模板中清除，画幅唯一来源为 envelope `formAspect`；下游若有读取方（当前无代码消费 plan.json）应改读该字段。


### G61 · 内容制作 SOP 三条裁决：质量闸硬闸、跑两次、三道闸口径统一 ✅ 已闭合（2026-12-20）

**用户原话**：「都按照建议」。

**为什么**：
- `quality-gate.md` 末尾写「最多返工 1 次，第二次仍不达标就交付当前版本并说明问题在哪」，与 `ops-produce/SKILL.md`「不过不许往下走」、`ai-flavor-gate.md`「不过不算写完」冲突；无人值守时也没有「用户决定要不要改」的接手人。
- 质量闸在 SKILL 里跑在排图 / 生成之前（「文案先过质量闸，再动图」），但 `quality-gate.md` 的审核维度包含图片 / 视频文件是否存在、尺寸 / 格式、能否播放、拼接有没有黑屏 —— 生成前没有文件可查，时机与检查项自相矛盾。
- 主流程写「脚本过两道门：合规关 + 去 AI 味门」，无人值守又写「两道门 + 质量闸」；各形态步骤实际要求合规关 + 去 AI 味门 + `quality-gate.md` 三道。两处都叫「五维满分 50」但阈值不同（AI 味 ≥45、综合质量 ≥35），没说清是二选一还是都要过。

**落点**：
- `agent-templates/sino/.claude/skills/ops-produce/references/quality-gate.md`：
  - 改为硬闸：❌ 不达标最多返工 1 次，第二次仍不达标不交付、不置 `ready`、停在 `draft`，把卡点写进当天 memory 与汇报（有人交互会话直接报人），继续本轮其它活；删除「交付当前版本」与「让用户决定要不要改」。
  - 新增「什么时候跑：跑两次」——文字阶段（plan 确认前）查五维 + 文本类维度；成品阶段（`ready` 前）复评五维 + 图片 / 视频类文件维度；明确生成前没有文件可查。
  - 写明本关五维 ≥35/50，与去 AI 味门五维 ≥45/50 是两套独立评分、都要达阈值。
- `agent-templates/sino/.claude/skills/ops-produce/references/ai-flavor-gate.md`：评分节补「本门阈值 ≥45/50；与综合质量闸（≥35/50）两套独立评分，各管各的、都要达阈值」。
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md`：统一为「脚本过三道闸：合规关 + 去 AI 味门 + 综合质量闸」，无人值守 / 预览例外 / 不要做三处「两道门 + 质量闸」同步改为「自审三道闸」；发布前自检查补「综合质量闸成品阶段」检查项。
- 测试：`scripts/sino-template-references.unit.test.ts` 更新两道门 / 自审两道门旧断言，新增 G61 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 122/122 通过。

**残留**：无。质量闸成品阶段的具体文件维度仍需在 `ready` 前实跑；产物文件检查依赖生成/渲染完成，未改变生成前的文字阶段流程。


### G62 · 内容制作 SOP 三条裁决：降级限定同平台形态、画幅残留清理、公众号封面与 `formAspect` 分工 ✅ 已闭合（2026-12-20）

**用户原话**：「按建议修复」。

**为什么**：
- 合规兜底选项写「换形态做（`video_aigc` → `image_text`）」，`05-OPS.md` 的 `--downgrade-note` 示例也写「视频生成返回余额不足，已降级为图文」；但平台固定形态已拍板：抖音 / 快手 / 视频号 / B站只做视频，小红书 / 公众号只做图文，且商业题材不能改用 `video_clip`。按该选项降级后的形态在平台门禁上发不出去。
- `ops-publish/references/publish-gates.md` 仍留「小红书封面比例 3:4 竖版 1080×1440」参考值，与「画幅只认 `formAspect`」冲突；`generation-channels.md` 还写「16:9 … 给视频号和公众号配图」，但视频号只做视频、公众号走自己的长文排版与 2.35:1 封面。
- 公众号只做 `image_text`，schema 要求 `formAspect` 必填，但公众号封面固定 2.35:1（900×383）+ 1:1 双构图、正文走 `wechat_html.mjs`，没有 huashu 卡片画布让 `formAspect` 落地。
- `compliance-gate.md` 指向 `publish-gates.md` 的相对路径少了两层。

**落点**：
- `agent-templates/sino/.claude/skills/ops-produce/references/compliance-gate.md`：删除跨形态降级 `video_aigc → image_text` 选项；写明平台固定形态之间不能降级，只有同平台形态表内允许的形态之间才可换（例：知乎 `image_text` → `text_only`）且要人点头 + 写 `--downgrade-note`；修正 `publish-gates.md` 相对路径为 `../../ops-publish/references/publish-gates.md`。
- `agent-templates/sino/.claude/rules/05-OPS.md`：`--downgrade-note` 示例改为「知乎图文缺可用图片，经人确认降为纯文字」，并说明只在同平台允许形态之间写。
- `agent-templates/sino/.claude/skills/ops-publish/references/publish-gates.md`：小红书封面比例参考值改为「与 `formAspect` 一致，不设平台默认比例」。
- `agent-templates/sino/.claude/skills/ops-produce/references/generation-channels.md`：删掉「16:9 … 给视频号和公众号配图的」错误归属。
- `agent-templates/sino/.claude/skills/ops-produce/references/wechat-mp-article.md`、`ops-produce/SKILL.md`：写明公众号封面固定按 2.35:1（900×383）双构图，不由 `formAspect` 推出；`formAspect` 仍必填，只作用于正文配图比例。
- 测试：`scripts/sino-template-references.unit.test.ts` 更新旧「换形态做」断言，新增 G62 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 125/125 通过。

**残留**：无。公众号正文配图比例按 `formAspect` 的解释已写明，但正文配图实际数量与位置仍按 `wechat-mp-article.md` 执行。


### G63 · 内容制作 SOP 三条裁决：生成通道换形态、删除幽灵平台微博、写死画幅清理 ✅ 已闭合（2026-12-20）

**用户原话**：「三条都按建议修复」（G63-1 / G63-2 / G63-3 逐条选择「按建议修复（推荐）」）。

**为什么**：
- G62 已把降级收口为「同平台允许形态之间才可换、视频平台不能降成图文」，但 `generation-channels.md` §四仍留「降级只能由人决定。真要退回 `image_text` 做……」——视频平台没有 `image_text` 这个合法形态，Agent 照此降级会做出发不出去的成品；且「降级只能由人决定」与 `compliance-gate.md` 的兜底选项（放弃 / 换形态 / 人工改写）口径不一。
- `05-OPS.md` 平台 id 只有 7 个（`xiaohongshu` / `douyin` / `kuaishou` / `weixin-channels` / `bilibili` / `zhihu` / `wechat-mp`），没有微博；但 `visual-director.md` 平台倾向表、`hashtag-strategy.md` 微博小节与标签禁忌、`hook-title-formulas.md` 平台匹配、`content-formats.md` 微博 / 知乎与一稿多平台表仍把微博当发布平台，Agent 可能产出微博格式或把微博当有效主题平台。
- `content-formats.md` 仍写死抖音封面 9:16 1080×1920、小红书 1080×1440 竖版、短视频 9:16、B站中视频 16:9，与 G62「画幅只认 `formAspect`、小红书不设平台默认比例」冲突；`ops-direction/references/launch-standard.md` 抖音封面同样写死 9:16。同文件还引用不存在的 `video-script` skill（当前只有 `script-writing-studio` 与用于拆解现有视频的 `video-storyboard`）。

**落点**：
- `agent-templates/sino/.claude/skills/ops-produce/references/generation-channels.md`：§四结尾改为「换形态不能自己定」——跨平台固定形态之间不能降级（视频平台不能降成图文，指向 `compliance-gate.md`），只有同平台允许形态之间才可换、要人点头、按 `compliance-gate.md` 兜底选项走并写 `--downgrade-note`。
- `ops-produce/references/{visual-director,hashtag-strategy,hook-title-formulas,content-formats}.md`：删除微博平台条目（表格行 / 小节 / 平台匹配 / 禁忌改写为只提小红书）。
- `ops-produce/references/content-formats.md`：封面规格、小红书图文、短视频脚本、B站中视频全部删写死画幅，改为只认 `topic.formAspect`（像素查 `generation-channels.md` §3.9）；`video-script` 死引用改指 `script-writing-studio`。
- `ops-direction/references/launch-standard.md`：抖音封面画幅行同步改为只认 `topic.formAspect`。
- 测试：`scripts/sino-template-references.unit.test.ts` 更新旧「降级只能由人决定」断言并新增 G63 describe（3 个用例：换形态口径 / 无微博平台 / 无写死画幅与死引用）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 128/128 通过。

**残留**：无。`ops-signal` 里的微博热榜抓取源属于公开热点信号采集，不是发布平台，未改。



### G64 · 内容制作 SOP 三条裁决：费用确认口径、长度按粉丝量分档、小红书封面与配图通道 ✅ 已闭合（2026-12-20）

**用户原话**：G64-1 / G64-3 逐条选择「按建议修复（推荐）」；G64-2「按照粉丝量来计算，起号期优先保证完播率，粉丝量上来了再考虑长内容」。

**为什么**：
- 费用确认三处口径打架：`05-OPS.md` 规定「plan 确认前先看余额（`hamuna vc credits`），plan 确认就是这笔钱的确认」；`visual-director.md` 改动 3 明确「去掉积分确认，sino 的付费门在 `form` 那一栏，不在这一步再问一次」；但 `model-capability-gate.md` 的 `pricing` 行仍写「生成前估算费用报人」，`ops-produce/SKILL.md` 没有把「plan 确认前查余额」写进先规划流程，Agent 会在 plan 确认后再多问一次或漏查余额。
- 模板超起号期硬上限：`ops-produce/SKILL.md` 与 `ops-direction/references/launch-stages.md` 规定起号期（0–5k）硬上限图文 4–6 张、视频 15–30 秒，超上限须在 plan 写明并先问人；但 `content-formats.md` 的小红书图文模板写 4–8 张、短视频时间段写到 50 秒、一稿多平台抖音写 30–60 秒；`xiaohongshu-viral-methodology.md` 流程写 7 张卡片结构，与上限直接冲突。
- 小红书方法论与 `generation-channels.md` §3.8–§3.9 通道冲突：`xiaohongshu-viral-methodology.md` 仍写「纯文字卡片 = 代码生成或文生图」「只有纯文字/概念卡才用文生图」「没有实拍就按素材流程生成」，而 `generation-channels.md` 规定纯文字 / 概念卡一律 `huashu-design` HTML 排版（`xhs_render.mjs`）不进模型，AIGC 只用于封面 / 首图实拍风格且本地无可用真实物料的无字底图。

**落点**：
- `agent-templates/sino/.claude/skills/ops-produce/references/model-capability-gate.md`：`pricing` 行改为「估算费用写进 `direction.md` 与 plan 摘要；plan 确认前按 `05-OPS.md` 查一次余额（`hamuna vc credits`），plan 确认就是这笔钱的确认，不另设『生成前报人』确认闸（见 `visual-director.md` 改动 3）」。
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md`：「先规划，再动手」新增「付费形态在 plan 确认前先看余额」—— `image_text` / `video_aigc` 先跑 `hamuna vc credits`；plan 确认就是这笔钱的确认，估算费用写进 `direction.md` 与 plan 摘要，不另设「生成前报人」确认闸。
- `agent-templates/sino/.claude/skills/ops-produce/references/content-formats.md`：顶部新增「长度按粉丝量分档」说明（起号期 0–5k 优先保完播率，图文 4–6 张、视频 15–30 秒是硬上限，下面模板是粉丝量上来后 >5k 的长内容参考，起号期一律按上限砍）；小红书图文补起号期 4–6 张压缩规则；短视频规则补起号期压到 15–30 秒、粉丝量上来后再做 30–60 秒；一稿多平台抖音行同步。
- `agent-templates/sino/.claude/skills/ops-produce/references/xiaohongshu-viral-methodology.md`：顶部声明本文件只讲文案与内容方法论，配图视觉与通道走 `generation-channels.md` §3.8–§3.9；§三纯文字卡片改为 `huashu-design` HTML 排版（`xhs_render.mjs`）不走文生图；§四封面模板声明只约束封面文案（钩子怎么写）；§七 step 2/4/5 与 §八 checklist 改为指向 `generation-channels.md` §3.8–§3.9 的封面 / 配图通道，step 4 写明起号期 0–5k 只做 4–6 张、粉丝量上来后用 7 张结构。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G64 describe（3 个用例：费用只确认一次 / 长度按粉丝量分档 / 小红书方法论通道指回 `ops-produce`）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 131/131 通过。

**残留**：无。`content-formats.md` 的「封面规格（起号期，抖音）」仍按起号期口径写，属于起号期已收敛项；粉丝量阈值 5k 来自 `launch-stages.md`，若后续调整分档需同步 `content-formats.md` 与 `xiaohongshu-viral-methodology.md`。

### G65 · 内容制作 SOP 三条裁决：封面文案口径、起号期 hashtag 规则、模板与合规话术冲突 ✅ 已闭合（2026-12-20）

**用户原话**：G65-1「统一为 ≤15 字且一致（推荐）」；G65-2「定位标签固定、热点轮换，数量按平台（推荐）」；G65-3「模板改掉，删『姐妹们冲』（推荐）」。

**为什么**：
- 封面文案口径打架：`visual-director.md` 写「压到 12 字以内」「封面文案与内容标题不要求一致，但不要一字不差」，而 `content-formats.md`、`hook-title-formulas.md`、`launch-standard.md` 写「≤15 字」「标题前 15 字 = 封面中部文字，不一致按搬运降权」。两套规则同时生效时 Agent 不知道听谁的，按 12 字自由发挥会触发搬运降权。
- 起号期 hashtag 与平台规则冲突：`launch-standard.md` 与 `hook-title-formulas.md` 写「固定 4–5 个，一套固定用」，而 `hashtag-strategy.md` 与 `platform-profiles.md` 写小红书 5–10 个、每篇轮换标签组合，并明列禁忌「不要每条用完全相同的标签组」；一套固定用会踩平台机器人特征。
- 模板推荐了合规闸判定为风险的话术：`compliance-gate.md` 将「冲」列入过度营销感刷屏话术（可能限流），但 `content-formats.md` 末张模板写「姐妹们冲」、`copy-structure-templates.md` 写「姐妹们冲 / 链接在评论」（小红书站外导流禁忌）。

**落点**：
- `agent-templates/sino/.claude/skills/ops-produce/references/visual-director.md`：两处「12 字」改「15 字」；「不要求一致，但不要一字不差」改为「封面中部文字 = 标题前 15 字（图文双通道，不一致按搬运降权，见 `hook-title-formulas.md` 必守规则 4），封面文案与内容标题一致，不另写一套」。
- `agent-templates/sino/.claude/skills/ops-produce/references/hook-title-formulas.md` 与 `ops-direction/references/launch-standard.md`：hashtag 规则改为「定位标签固定 3 个，热点标签每篇轮换 —— 定位标签一套固定用（让系统识别账号标签），当期热点 1–2 个且每篇换组合，不要每条用完全相同的标签组；总数按平台档位补足（抖音 3–5 / 小红书 5–10 / B站 4–10，见 `hashtag-strategy.md`）」。
- `agent-templates/sino/.claude/skills/ops-produce/references/content-formats.md`：末张模板「姐妹们冲」改「收藏慢慢看」。
- `agent-templates/sino/.claude/skills/ops-produce/references/copy-structure-templates.md`：软性引导示例改「收藏慢慢看 / 评论区告诉我 / 自行搜索」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G65 describe（3 个用例：封面 15 字且一致 / hashtag 定位固定热点轮换 / 模板不含合规风险话术）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 134/134 通过。

**残留**：`quality-gate.md:48` 图片类产物仍写「尺寸 / 格式 → 是否符合平台要求（竖屏 9:16 / 横屏 16:9 / 正方形）」，是 G62/G63 画幅收口后的残留口径，留待下一批处理；`launch-standard.md` 第 24 行「固定 hashtag 一套」指定位标签固定，与新规则一致，未改。

### G66 · 内容制作 SOP 三条裁决：画幅残留、合规兜底三选项、hot-riding 死引用 ✅ 已闭合（2026-12-20）

**用户原话**：G66-1 / G66-2 / G66-3 均「按建议（推荐）」——画幅改为只认 formAspect；表格补齐第三行；补全相对路径。

**为什么**：
- 画幅口径残留：G62/G63 已收口「画幅只认 `topic.formAspect`、不回退平台默认」，但 `quality-gate.md:48` 图片类产物仍写「是否符合平台要求（竖屏 9:16 / 横屏 16:9 / 正方形）」，`ops-produce/SKILL.md:424` 发布前自检仍写「画幅 / 时长 / 文件格式符合平台要求」，会让 Agent 又回到按平台默认画幅验收。
- 合规兜底选项数量不一致：`compliance-gate.md:40` 写「三个选项由人来定」，但表格只列了「放弃选题 / 人工改写」两项，「换形态」写在下方 prose 里；`ops-produce/SKILL.md:203` 也称「三个兜底选项（放弃 / 换形态 / 人工改写）全在 compliance-gate.md 里」。
- 死引用：`visual-director.md:82` 写 `hot-riding.md`「五、风险」，但 `ops-produce/references/` 下没有该文件，实际在 `ops-signal/references/hot-riding.md`。

**落点**：
- `agent-templates/sino/.claude/skills/ops-produce/references/quality-gate.md`：图片类产物「尺寸 / 格式」行改为「尺寸符合 `topic.formAspect` 对应像素（见 `generation-channels.md` §3.9），格式能正常打开」。
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md`：发布前自检改为「画幅符合 `topic.formAspect`；时长 / 文件格式符合平台要求（拿不准就现场看发布页）」。
- `agent-templates/sino/.claude/skills/ops-produce/references/compliance-gate.md`：兜底选项表格补第三行「换形态后重跑（仅同平台允许形态之间）」——现有形态改不掉、同平台允许的另一形态能过（例：知乎 `image_text` → `text_only`），换形态要人点头并写 `--downgrade-note`；下方「跨平台固定形态不能降级」保留。
- `agent-templates/sino/.claude/skills/ops-produce/references/visual-director.md`：`hot-riding.md` 改为 `../../ops-signal/references/hot-riding.md`「五、风险」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G66 describe（3 个用例：画幅口径只认 formAspect / 合规三选项在表格 / hot-riding 引用路径）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 137/137 通过。

**残留**：无。

### G67 · 内容制作 SOP 三条裁决：报价文案模板适用范围、标题示例限流词、公众号封面标题 ✅ 已闭合（2026-12-20）

**用户原话**：G67-1 / G67-2 / G67-3 均按推荐——SKILL.md 改指路；改示例词 + 加注；公众号例外。

**为什么**：
- 模板适用范围打架：`copy-structure-templates.md` 开头与文末都声明只保留「带货文案类型结构模板」，纯内容运营走 `copy-frameworks.md` + `content-formats.md`，文件里也确实只有种草 / 信息流 / 卖点 / 活动 / 详情页 / 落地页；但 `ops-produce/SKILL.md:229`（image_text）让它「搭结构」、`:254`（text_only）让它「选长文骨架」，而该文件里没有长文骨架，text_only 会被带去找不存在的骨架。
- 示例踩自己的合规关：`hook-title-formulas.md:57` T7 第二式示例「{人群}闭眼入的{品类}」，`compliance-gate.md:152` 把「闭眼入」列为小红书限流词（与「买它」「冲」同列）。
- 公众号封面标题分工冲突：`wechat-mp-article.md:8` 说平台标题与封面标题分工、不重复长标题；`hook-title-formulas.md:18` 与 `launch-standard.md:99` 的规则 4 说「标题前 15 字 = 封面中部文字（图文双通道）」，没写平台例外。公众号标题最长 64 字、封面是 2.35:1 + 1:1 双构图，规则 4 不适用。

**落点**：
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md`：image_text 第 1 步改为「`content-formats.md` 选结构（只有带货 / 详情页 / 信息流这类明确推产品时才用 `copy-structure-templates.md`）」；text_only 第 1 步改为「从 `content-formats.md`「长文骨架」的 8 种里选一个」。
- `agent-templates/sino/.claude/skills/ops-produce/references/content-formats.md`：新增「长文骨架（`text_only` / 公众号通用）」节，承接原 `wechat-mp-article.md` §2 的 8 种骨架表。
- `agent-templates/sino/.claude/skills/ops-produce/references/wechat-mp-article.md`：§2 的骨架表改为指向 `content-formats.md`「长文骨架」；第 1 节封面标题分工保留。
- `agent-templates/sino/.claude/skills/ops-produce/references/hook-title-formulas.md`：T7 第二式改为 `{人群}都在用的{品类}`；开头加注「公式与示例里的词也要过 `compliance-gate.md` 的小红书限流词清单」；规则 4 补「**公众号除外**：平台标题最长 64 字、封面是 2.35:1 + 1:1 双构图，封面标题另有分工，见 `wechat-mp-article.md` 第 1 节」。
- `agent-templates/sino/.claude/skills/ops-direction/references/launch-standard.md`：规则 4 及上方封面检查同步补公众号例外。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G67 describe（3 个用例：SKILL 两个形态不再指带货模板 + content-formats 长文骨架表 / T7 不含闭眼入 + 加注 / 规则 4 公众号例外）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 140/140 通过（既有 text_only 段不含 wechat-mp 的守卫仍成立，故骨架表下沉到 content-formats）。

**残留**：无。

### G68 · 内容制作 SOP 三条裁决：音轨统一全有、镜头时长下限、纯文字卡片禁 emoji ✅ 已闭合（2026-12-20）

**用户原话**：G68-1「全部默认带音轨」；G68-2 / G68-3 均按推荐——补下限规则；改表格。

**为什么**：
- 音轨拆分守则自相矛盾：`ops-produce/SKILL.md:294-295` 写「音轨要么全有（都走 seedance + `generate_audio=true`），要么全无（都走 agnes）」，但同文件第 8 步（`:300`）和 `generation-channels.md:388` 都写 `agnes-video-2.5-flash` 产物自带音轨（2026-12-05 实测）。「都走 agnes」归到「全无」是错的。
- 镜头时长下限打架：`visual-director.md:197-198` 写「单镜默认 1–3 秒 / 未获明确同意不超过 5 秒」，只按模型 `duration.max` 收口；但 `model-capability-gate.md:46` 要求每个任务 `durationSec` 必须落 `[min, max]`，而 `generation-channels.md:401` 实测两模型时长范围都是 5 秒起（agnes 5–12、seedance 5–10）。1–3 秒排不进任何生成任务。
- emoji 口径打架：`xiaohongshu-viral-methodology.md:52` 表格写「纯文字卡片 | 纯色背景 + emoji」，而 `visual-director.md:139` 明引该文件说「视觉不要靠大 emoji / 手写感」，该文件 §四（`:60`）与 §六（`:116`）也写「不靠大 emoji」「不堆 emoji」。

**落点**：
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md`：视频拆分守则改为「音轨**统一全有**（默认全部带音轨：agnes 自带；seedance 显式传 `generate_audio=true`，单价 2→3 积分/秒）。不拼无声片段。」
- `agent-templates/sino/.claude/skills/ops-produce/references/generation-channels.md`：`media concat` 音轨条改为「**音轨统一全有**（默认全部带音轨）……整批必须同档位，别一半开一半关」；删「所以『都走 agnes』天然满足这一条」。
- `agent-templates/sino/.claude/skills/ops-produce/references/visual-director.md`：镜头时长表新增「下限 = 当前默认模型 `capabilities.params.duration.min`（2026-12-04 实测两模型均为 5 秒，以实时读数为准）」；正文改为「看选中模型的 [min, max] 收口 —— 1–3 秒是叙事切点，单个生成任务落不进区间（两模型 min 都是 5 秒）；模型 min 更高时按 min 生成，剪辑时再切到叙事时长」。
- `agent-templates/sino/.claude/skills/ops-produce/references/xiaohongshu-viral-methodology.md`：纯文字卡片素材行改为「纯色背景 + 色块 / 字号层级」，与 §四 / §六 / visual-director 的禁 emoji 口径统一。
- 测试：`scripts/sino-template-references.unit.test.ts` 更新既有 `音轨必须全有或全无` 断言为 `音轨统一全有`，并新增 G68 describe（3 个用例：SKILL / generation-channels 不再出现「全无（都走 agnes）」/ visual-director 补 duration.min 下限 / 纯文字卡片无 emoji）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 143/143 通过。

**残留**：无。


### G69 · 内容制作 SOP 三条裁决：SKILL 时长下限同步、合规关 CTA 放宽、公众号外链对齐 ✅ 已闭合（2026-12-20）

**用户原话**：G69-1 / G69-2 / G69-3 均按推荐——同步改 SKILL；放宽合规关表述；对齐到 §1。

**为什么**：
- G68 漏改一处：`ops-produce/SKILL.md:284-286` 仍写「单镜时长要同时过两关：叙事需要（默认 1–3 秒，未获同意不超 5 秒）和当前默认模型的 `capabilities.params.duration.max`」——只有 max 没有 min，与 `model-capability-gate.md:46` 的 `[min, max]` 硬约束打架（两模型 min 都是 5 秒）。
- 抖音 CTA 口径自相矛盾：`compliance-gate.md:163` 把「直接请求点赞、关注、转发、收藏」列诱导互动违规，但同文件 :166 判定原则说「自然的内容引导可接受」；`platform-profiles.md:55/65/75/85/95/106` 与 `content-formats.md:44` 却把「关注」列为推荐 CTA。
- 公众号外链自相矛盾：`wechat-mp-article.md:12`（§1）写「正文里出现 URL 只保留文字」，同文件 :85（§4 行内标记表）却写 `[文字](https://…)` 仅保留 http(s) / mailto 链接。

**落点**：
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md`：第 5 步改为「`capabilities.params.duration` 的 `[min, max]` 区间」，补「实测两模型 min 都是 5 秒 —— 1–3 秒是叙事切点，单个任务落不进区间，按 min 生成、剪辑时再切」。
- `agent-templates/sino/.claude/skills/ops-produce/references/compliance-gate.md`：抖音诱导互动第一条改为「机械式 / 利诱式 / 堆叠式索取互动（「双击点赞」「关注不迷路」）；单独一句自然 CTA（关注 / 评论区聊聊 / 看到最后）可接受」。
- `agent-templates/sino/.claude/skills/ops-produce/references/wechat-mp-article.md`：§1 补「不超链接（转换器即使保留链接样式，发布到公众号后外链也不可点）」；§4 行内标记行补「发布到公众号后外链不可点，正文外链跳转一律放「阅读原文」（见 §1）」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G69 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 146/146 通过。

**残留**：无。


### G70 · 内容制作 SOP 三条裁决：公众号封面双构图、配图口径、CTA 选项 ✅ 已闭合（2026-12-20）

**用户原话**：G70-1 / G70-2 / G70-3 均按推荐——补双构图；对齐 wechat-mp；对齐 wechat-mp。

**为什么**：
- 封面漏双构图：`wechat-mp-article.md` §1 与 §5 要求封面按「2.35:1（900×383）+ 1:1 上下双构图母图，两种裁切预览都看」，但 `ops-produce/SKILL.md:248` 只写「2.35:1，900×383」，`platform-profiles.md:105` 写「封面优先 2.35:1（900×383）」；按这两处做会漏掉 1:1 裁切。
- 配图口径打架：`platform-profiles.md:105` 写「正文配图每 600–800 字一张」固定节奏，`wechat-mp-article.md` §5 写「按证明正文哪句 / 提供新增信息挑图，不为填空机械配图」。
- CTA 选项不一致：`platform-profiles.md:106` 写「在看 / 分享 / 关注 / 留言选一个」（四选一），`wechat-mp-article.md` §2 写「在看 / 分享 / 留言选一个，不要堆三个」（三选一，不含关注）。

**落点**：
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md`：image_text 第 8 步改成「封面按文章 §1 / §5 准备（2.35:1，900×383 + 1:1 上下双构图母图，两种裁切预览都要看，不由 `formAspect` 推出…）」。
- `agent-templates/sino/.claude/skills/ops-produce/references/platform-profiles.md`：公众号「封面 / 配图」改为「封面 2.35:1（900×383）+ 1:1 上下双构图母图（见 `wechat-mp-article.md` §1 / §5）；正文配图按「证明正文哪句 / 提供新增信息」挑，不为填空机械配图（见 §5）」；CTA 改为「在看 / 分享 / 留言选一个，结尾给一句具体提问或明确判断」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G70 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 149/149 通过。

**残留**：无。

### G71 · 内容制作 SOP 三条裁决：音轨残留、未定义 $VC、过时引用 ✅ 已闭合（2026-12-20）

**用户原话**：G71-1 / G71-2 / G71-3 均按推荐——对齐到统一全有；改回 `hamuna vc`；同步引用句。

**为什么**：
- G68 漏改一处：`model-capability-gate.md:48` 仍写「多镜头靠 `hamuna media concat` 拼接（画幅一致；音轨全有或全无）」，与 G68 拍板的「音轨统一全有，不拼无声片段」矛盾。
- 未定义变量：`ops-produce/SKILL.md:238`、`:375` 直接用 `$VC`，但 `VC="hamuna vc"` 只在 `generation-channels.md:245` 定义；单独读 SKILL 的 agent 照抄命令时 shell 里 `$VC` 为空，命令直接跑失败。
- 过时引用：`generation-channels.md:408` 引用「`SKILL.md` 里『单镜控制在 15 秒内』」，G69 改完后 SKILL 已无此句（现为「『15 秒』只是上限，不是模型能生成的长度」）。

**落点**：
- `agent-templates/sino/.claude/skills/ops-produce/references/model-capability-gate.md`：`prompt_format` 行拼接约束改为「（画幅一致；音轨统一全有，每镜都带音轨，不拼无声片段）」。
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md`：两处 `$VC` 改为 `hamuna vc`（上传拿素材 id、`hamuna vc poll` 超时）。
- `agent-templates/sino/.claude/skills/ops-produce/references/generation-channels.md`：引用句同步为「`SKILL.md` 里「『15 秒』只是上限，不是模型能生成的长度」说的是**不得超过**，不是「能生成 15 秒」」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G71 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 152/152 通过。

**残留**：无。

### G72 · 内容制作 SOP 三条裁决：小红书卡片去 emoji、公众号标题字数例外、visual-director $VC 残留 ✅ 已闭合（2026-12-20）

**用户原话**：G72-1 / G72-2 / G72-3 均按推荐——去 emoji 改字号层级；规则 1 补公众号例外；改回 `hamuna vc`。

**为什么**：
- G68 漏改一处：`content-formats.md:30` 小红书卡片表仍写「4-8 价值｜每张一个要点，短句 + emoji」，与 G68 拍板的「视觉不要靠大 emoji / 手写感」矛盾（`platform-profiles.md:42` 的「正文少量 emoji」是文案正文，不是卡片视觉）。
- 标题字数矛盾：`hook-title-formulas.md:14` 与源头 `launch-standard.md:94` 的起号期标题硬规则 1 写「30 字以内」，但 `wechat-mp-article.md` §1 / `platform-profiles.md:102` 写公众号标题 1–64 字；G67 只给规则 4 补了公众号例外，规则 1 没补。
- G71 漏改一处：`visual-director.md:116`、`:150` 仍直接用 `$VC`，而该文件没有定义 `VC="hamuna vc"`（只在 `generation-channels.md:245`）。

**落点**：
- `agent-templates/sino/.claude/skills/ops-produce/references/content-formats.md`：小红书卡片表 4-8 行改为「每张一个要点，短句 + 色块 / 字号层级，视觉清爽」。
- `agent-templates/sino/.claude/skills/ops-produce/references/hook-title-formulas.md` 与 `agent-templates/sino/.claude/skills/ops-direction/references/launch-standard.md`：标题硬规则 1 末尾补「**公众号除外**：标题按 1–64 字（见 `wechat-mp-article.md` §1）」。
- `agent-templates/sino/.claude/skills/ops-produce/references/visual-director.md`：两处 `$VC` 改为 `hamuna vc`。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G72 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 155/155 通过。

**残留**：无。

### G73 · 内容制作 SOP 三条裁决：抖音标题按框分口径、抖音两框实测、定位标签固定 ✅ 已闭合（2026-12-20）

**用户原话**：G73-1 / G73-2 / G73-3 均按推荐——按框分口径；以两框实测为准；固定定位标签。

**为什么**：
- 抖音标题字数矛盾：`launch-standard.md:94` / `hook-title-formulas.md:14` 的起号期硬规则 1 要求「30 字以内，前 15 字把核心钩子说完」，规则 4 要求「标题前 15 字 = 封面中部文字」，但 `copy-consistency.md:51-56` 与 `publish-douyin.md:50-55` 实测抖音作品标题框只有 20 字节（约 6 汉字），装不下 15 字。
- 发布页结构矛盾：`publish-gates.md:47` 写抖音「作品描述框：标题 + 正文 + 话题同框」，`platform-profiles.md:50` 写「标题就是作品描述的第一行」，与 `publish-douyin.md:50-55` 实测的两个独立输入框（作品标题框 0/20 字节 + 描述框 0/1000 字节）不符。
- 话题轮换规则打架：`hashtag-strategy.md:20` / `:43` 与 `platform-profiles.md:43` 要求「每篇轮换 / 不要用同一组」，但 `launch-standard.md:96-98` 与 `hook-title-formulas.md:16-18` 的规则 3 要求「定位标签固定 3 个，热点标签每篇轮换」；两条独立执行会互相抵消。

**落点**：
- `agent-templates/sino/.claude/skills/ops-direction/references/launch-standard.md` 与 `agent-templates/sino/.claude/skills/ops-produce/references/hook-title-formulas.md`：标题硬规则 1 与规则 4 补「**抖音除外**」——作品标题按 20 字节压；封面中部 ≤15 字取标题核心，不要求逐字等于标题前 15 字。
- `agent-templates/sino/.claude/skills/ops-produce/references/visual-director.md`、`content-formats.md`：同步抖音封面中部取标题核心的口径。
- `agent-templates/sino/.claude/skills/ops-publish/references/publish-gates.md`、`agent-templates/sino/.claude/skills/ops-produce/references/platform-profiles.md`：抖音改写成两框实测口径（作品标题 20 字节 / 描述框 1000 字节，标题不是描述第一行）。
- `agent-templates/sino/.claude/skills/ops-produce/references/hashtag-strategy.md`、`platform-profiles.md`：小红书改为「定位标签固定 3 个，其余大流量 / 热点标签每篇轮换，不要整组照抄」，对齐 launch-standard 规则 3。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G73 describe（3 个用例），并同步 G65 describe 里两条被本次口径替换的旧断言；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 158/158 通过。

**残留**：无。

### G74 · 内容制作 SOP 三条裁决：音轨残留、公众号小标题自检、去 AI 味扫描轮次注记 ✅ 已闭合（2026-12-20）

**用户原话**：G74-1 / G74-2 按推荐；G74-3 选「保留七轮并注明」。

**为什么**：
- 音轨矛盾：`ops-produce/SKILL.md:102` 写「（音轨见第 8 步，不一定有）」，`05-OPS.md:38` 写「音轨不一定有，也不一定能合成」，与 G68「音轨统一全有」及第 8 步实测（默认模型自带音轨；seedance 显式传 `generate_audio=true`）不一致。
- 小标题矛盾：`wechat-mp-article.md` §6 自检要求「有 3 个以上小标题」，而 §3 反 AI 第 7 条说「不必强行三点；论点讲完就停」、§2 说「不机械每段插图或加小标题」。
- 维度不对齐：`ai-flavor-gate.md` 的「扫描轮次」用七维，同文件「评分」用五维，另有 `quality-gate.md` 五维，三套维度并存容易混用。

**落点**：
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md`：`video_aigc` 产物形状改为「音轨默认自带，拆分拼接统一全有；外部口播 / BGM 没有混音通道」。
- `agent-templates/sino/.claude/rules/05-OPS.md`：同步 `video_aigc` 音轨口径，不再写「不一定有，也不一定能合成」。
- `agent-templates/sino/.claude/skills/ops-produce/references/wechat-mp-article.md` §6：自检项改为「小标题按需分段（不凑数、不机械每段加）」。
- `agent-templates/sino/.claude/skills/ops-produce/references/ai-flavor-gate.md`：扫描轮次表下加注——七轮是改稿检查法，与评分五维不是同一套，不要求一一对应。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G74 describe（3 个用例），并同步 G57 里断言旧音轨句的一条；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 161/161 通过。

**残留**：无。

### G75 · 内容制作 SOP 三条裁决：封面检查抖音例外、固定 hashtag 残留、对标封面字段前 15 字 ✅ 已闭合（2026-12-20）

**用户原话**：G75-1 / G75-2 / G75-3 均按推荐。

**为什么**：
- `launch-standard.md:81` 封面检查项与 `:184` 雷区表仍写「封面中部文字 = 标题前 15 字」，缺 G73 给抖音补的例外。
- `launch-standard.md:24` 共识第 1 条「固定 hashtag 一套」、`:108` 规则 4「固定 hashtag 那套」与 G73 拍板的「定位标签固定 3 个，大流量 / 热点标签每篇轮换」冲突。
- `cover-design.md:28` 对标分析要求填「标题与作品标题前 15 字的关系」，但抖音作品标题只有约 6 个汉字，前 15 字前提不成立。

**落点**：
- `agent-templates/sino/.claude/skills/ops-direction/references/launch-standard.md`：第 81 行封面检查项和第 184 行雷区表补抖音例外（作品标题约 6 个汉字，封面中部取标题核心）；第 24 行改为「定位标签固定 3 个（热点标签每篇轮换）」；第 108 行改为「定位标签固定 3 个，大流量 / 热点标签每篇轮换（见标题规则 3）」。
- `agent-templates/sino/.claude/skills/ops-benchmark-analysis/references/cover-design.md`：第 28 行「标题与作品标题前 15 字的关系」改为「标题与作品标题的关系」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G75 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 164/164 通过。

**残留**：无。

### G76 · 内容制作 SOP 三条裁决：抖音字数口径统一字节、选题标题跟平台规则、起号期小红书卡片构成 ✅ 已闭合（2026-12-20）

**用户原话**：G76-1 / G76-2 按推荐；G76-3 选「统一为封面 + 2–3 正文 + 末张」。

**为什么**：
- 抖音字数文化不一致：`publish-douyin.md:54/57` 写「20 字（按字节计）」「1000 字」，`copy-consistency.md:51` 写「20 字里最多 6 个汉字」，`ops-publish/SKILL.md:200` 写「标题框 20 字 / 描述 1000 字都按字节算」；`publish-gates.md:47` 已是「20 字节 / 1000 字节」，同一平台两套说法会让下游量错长度。
- 选题标题上限冲突：`ops-topic/SKILL.md:307` 写死「不超 20 字」，但 `ops-produce` 逐字取 `topic.title` 当平台标题、不另拟；抖音作品标题框 20 字节约 6 个汉字放不进 20 字标题，公众号标题允许 1–64 字又被 20 字限制截短。
- 起号期卡片构成不一致：`content-formats.md:33` / `launch-stages.md:53` / `ops-produce/SKILL.md:46` 写「4–6 张（封面 + 3–5 张信息图）」，`xiaohongshu-viral-methodology.md:125` 写「4–6 张：封面 + 2–3 张正文 + 末张」——后者按拆分只有 4–5 张。本次按用户裁定以「封面 + 2–3 张正文 + 末张」为准，统一为 4–5 张。

**落点**：
- `agent-templates/sino/.claude/skills/ops-publish/references/publish-douyin.md`：两个框上限改为「20 字节（角标 `0/20`，一个汉字 3 字节，约 6 个汉字）」「1000 字节（角标 `0 / 1000`）」，`limits` 说明同步改字节。
- `agent-templates/sino/.claude/skills/ops-publish/references/copy-consistency.md`：「20 字里最多」改为「20 字节里最多」。
- `agent-templates/sino/.claude/skills/ops-publish/SKILL.md`：「标题框 20 字 / 描述 1000 字都按字节算」改为「标题框 20 字节 / 描述 1000 字节」。
- `agent-templates/sino/.claude/skills/ops-topic/SKILL.md`：选题标题改为「面板上显示一句话；长度按目标平台的标题规则压 —— 抖音 20 字节约 6 个汉字，公众号 1–64 字，其余平台见 launch-standard 标题规则 1」。
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md`、`references/content-formats.md`、`references/xiaohongshu-viral-methodology.md`、`ops-direction/references/launch-stages.md`：起号期图文 / 小红书统一改为「4–5 张（封面 + 2–3 张正文 + 末张）」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G76 describe（3 个用例），并同步一条旧断言（`只做 4–6 张` → `只做 4–5 张`）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 167/167 通过。

**残留**：无。

### G77 · 内容制作 SOP 三条裁决：单镜时长只认模型 max、话题档位补齐快手视频号、platform-profiles 字数归 CLI ✅ 已闭合（2026-12-20）

**用户原话**：G77-1 / G77-2 / G77-3 均按推荐。

**为什么**：
- 单镜时长上限三处对不上：`visual-director.md:200` 写「上限 = 模型 `duration.max` 且不超过 15 秒」，`:202` 写「15 秒是流水线自我约束」，`SKILL.md:286` 写「15 秒只是上限」，而 `generation-channels.md:401` 写「单镜时长上限也不是 15 秒，是两个模型各自的 `params.duration.max`」。实测模型 max 只有 10–12 秒，15 秒封顶是死条款，还让读者以为存在流水线上限。
- 话题条数缺两个平台：`hashtag-strategy.md` 只有小红书 / 抖音 / B站 / 公众号 / 知乎，缺快手和视频号；`platform-profiles.md` 写了快手 3–5 个、视频号「少而准」，`hook-title-formulas.md` 与 `launch-standard.md` 规则 3 的档位表只列抖音 / 小红书 / B站。
- `platform-profiles.md:4` 头部说「不写死字数 / 图片数（这些会变，归 CLI）」，正文却写死公众号标题 1–64 字、正文 ≤20000、封面 900×383、各平台话题数——自己违反自己的口径。

**落点**：
- `agent-templates/sino/.claude/skills/ops-produce/references/visual-director.md`：单镜上限行去掉「且不超过 15 秒」，段首改为「单镜上限只认选中模型的 `capabilities.params.duration.max`（实时读数），不另设流水线封顶」。
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md`：删「『15 秒』只是上限」句，改为「单镜时长上限只认当前默认模型的 `capabilities.params.duration.max`（实时读数），不另设流水线封顶」。
- `agent-templates/sino/.claude/skills/ops-produce/references/generation-channels.md`：标题改为「单镜时长上限只认模型各自的 `params.duration.max`」，删掉对 SKILL 15 秒原句的引用段。
- `agent-templates/sino/.claude/skills/ops-produce/references/hashtag-strategy.md`：新增快手（3–5 个话题 + 定位标签固定 3 个）与视频号（少而准 + 定位标签固定 3 个）两节。
- `agent-templates/sino/.claude/skills/ops-produce/references/hook-title-formulas.md` 与 `ops-direction/references/launch-standard.md`：规则 3 档位表补快手 3–5 / 视频号少而准。
- `agent-templates/sino/.claude/skills/ops-produce/references/platform-profiles.md`：头部改为「平台表单硬上限以 CLI `hamuna platforms <id> --json` 的 `limits` 为准；文中数字是创作口径与推荐值」，公众号标题 / 正文上限 / 封面规格加标「平台硬上限 / 以 CLI `limits` 为准」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G77 describe（3 个用例），并同步 4 条旧断言（拼图门 15 秒 → `duration.max`、G65 话题档位句、G70 公众号封面行、G71 generation-channels 引用句）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 170/170 通过。

**残留**：无。

### G78 · 内容制作 SOP 三条裁决：封面字号收口短边比例、封面规格改全平台、标题硬规则单一源 ✅ 已闭合（2026-12-20）

**用户原话**：G78-1 / G78-2 / G78-3 均按推荐。

**为什么**：
- 封面字号与边距在两份文档各写一套：`launch-standard.md:63-65` 写「留边距 80px，字号按长边比例给（导出时约 60）」「视觉字号约 90（左对齐左边距 100px）」「视觉字号约 40」，`content-formats.md:19` 写「字号不写死 px：按画布短边比例给（中部约短边 9%，账号名约 6%）」。基准（长边 vs 短边）不同、数值也对不上（1080 短边 9% ≈ 97 而非 90），右下数字在比例口径里缺档位。
- `content-formats.md:7` 小节标题写「封面规格（起号期，抖音）」，内容却是全平台统一的起号期五件套封面规格，同一节正文还写「抖音除外」——自己限定抖音又自己排除抖音。
- 起号期标题 4 条硬规则在 `hook-title-formulas.md` 与 `launch-standard.md` 逐字重复两份，且互相指认来源（hook 写「来自 launch-standard」，launch 写「公式库在 hook-title-formulas」），改一处必漂移。

**落点**：
- `agent-templates/sino/.claude/skills/ops-direction/references/launch-standard.md`：封面表改为按画布短边比例（账号名边距约短边 7% / 字号 6%、中部钩子 9% / 左对齐左边距 9%、右下数字 4%）并注明不写死 px；§3 标题 4 条硬规则删副本改为指针「唯一源是 `ops-produce/references/hook-title-formulas.md`」；引用处「见下规则 4」「见标题规则 3」改指 `hook-title-formulas.md` 规则 4 / 3。
- `agent-templates/sino/.claude/skills/ops-produce/references/content-formats.md`：封面规格表补全短边比例与边距，比例句改为「中部 9% / 账号名 6% / 右下数字 4% / 左边距 7%–9%」；小节标题改为「封面规格（起号期，全平台）」并注明逐平台细节以 launch-standard 为准。
- `agent-templates/sino/.claude/skills/ops-produce/references/hook-title-formulas.md`：标题硬规则节注明为唯一源，删掉「来自 launch-standard」。
- `agent-templates/sino/.claude/skills/ops-produce/references/hashtag-strategy.md`（4 处）、`platform-profiles.md`（1 处）、`ops-topic/SKILL.md`（1 处）：对 launch-standard 规则 3 / 标题规则 1 的引用改指 `hook-title-formulas.md` 规则 3 / 规则 1，避免指针删除后悬空。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G78 describe（3 个用例）；同步 7 条旧断言（G65 hashtag 档位、G70 规则 4 公众号例外、G71 起号期标题硬规则 1、G73 抖音除外 / 定位标签 / ops-topic 标题规则、G75 封面检查项与话题条）改为只断言 hook 唯一源 + launch 指针；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 173/173 通过。

**残留**：无。

### G79 · 内容制作 SOP 三条裁决：排期撞车按 cadence 放行、小红书卡片数单一源、起号终点统一 5000 粉 ✅ 已闭合（2026-12-20）

**用户原话**：G79-1 / G79-2 / G79-3 均按推荐。

**为什么**：
- `ops-schedule/SKILL.md:49` 把「同一天同一平台已经有一条了就换天」写成硬规则，而 `pillar-and-cadence.md:77` 的发布频率参考表给抖音成长期 2 次/天、成熟期 2-3 次/天。用户 cadence 明写一天多条时，排期硬规则会直接和用户节奏对撞；频率表只是行业参考，不该覆盖用户 cadence。
- `publish-gates.md:44` 小红书卡片数量兜底参考值「3–9 张（参考值 as of 2026-07）」与 `ops-produce/SKILL.md` / `content-formats.md` 的起号期 4–5 张硬上限、完整结构（封面 + 2-3 + 4-8 + 末张）最多 12 张都对不上——上限 9 两头不靠。
- `ops-direction/SKILL.md:98` 写起号是「从 0 走到第一个 1000 粉」，同文件 goal 示例是「3 个月到 5000 粉」，`launch-stages.md` / `launch-standard.md` 又把起号期定义为 0–5k 档。三处终点不一致。

**落点**：
- `agent-templates/sino/.claude/skills/ops-schedule/SKILL.md`：不撞车规则改为「默认换天；`03-USER.md` 的 `cadence` 明确写了当天发多条时允许同天多条，但两条之间至少错开 4 小时；cadence 没写就换天」，并注明 `pillar-and-cadence.md` 频率表只是行业参考、不覆盖用户 cadence。
- `agent-templates/sino/.claude/skills/ops-publish/references/publish-gates.md`：小红书卡片数量行删掉「3–9 张（参考值 as of 2026-07）」，改为指针「口径见 `../../ops-produce/SKILL.md`「长度先定下来」与 `../../ops-produce/references/content-formats.md`（起号期 4–5 张；平台硬上限以 `limits.maxImages` 为准）」。
- `agent-templates/sino/.claude/skills/ops-direction/SKILL.md`：起号终点改为「从 0 走到 5000 粉（走完起号期）」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G79 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 176/176 通过。

**残留**：无。


### G80 · 内容制作 SOP 三条裁决：brief 文件名统一、平台形态表列举档名、配比指针改赛道自判 ✅ 已闭合（2026-12-20）

**用户原话**：G80-1 / G80-2 / G80-3 均按推荐。

**为什么**：
- 人投的批次说明在 `ops-intake/SKILL.md` 被写死成 `ops/materials/brief.md`（description、目录树、`--brief-file` 例子、判断不出是什么时的查看对象、不要替人改等 7 处），而 `05-OPS.md:386`、`sino/CLAUDE.md`、`ops-produce/SKILL.md:269` 写 `brief-<日期>.md`，`ops-topic/SKILL.md:143/374` 写 `brief-*.md`。人按任一口径放文件，另一半文档就找不到它；带日期还能保留多批说明。
- `platform-profiles.md:20/26`（xiaohongshu / wechat-mp）「做不了的」写「其它四档」，但 `form` 总共只有 4 档（`image_text` / `text_only` / `video_aigc` / `video_clip`），去掉「只做的」那一档应是三档。数数口径会随形态增删再漂。
- `ops-direction/SKILL.md:154`「`--pillar` 2–4 条，配比按 `03-USER.md` 的创作者类型查基线」指向 `03-USER.md` 六维里不存在的字段（只有 identity / style / audience / platforms / redlines / cadence），5 类创作者类型（个人 IP / 好物推荐 / 美食 / 穿搭 / 职场）只存在于 `pillar-and-cadence.md`；同节第 156 行又写「0-500 档先别谈支柱配比」。

**落点**：
- `agent-templates/sino/.claude/skills/ops-intake/SKILL.md`：全文 `brief.md` 改为 `brief-<日期>.md`（可多份，按日期区分；`--brief-file` 传对应那份原文）。
- `agent-templates/sino/.claude/skills/ops-produce/references/platform-profiles.md`：xiaohongshu / wechat-mp 两行「做不了的」改为列举 `text_only` / `video_aigc` / `video_clip`。
- `agent-templates/sino/.claude/skills/ops-direction/SKILL.md`：第 154 行改为「配比按 `references/pillar-and-cadence.md` 的创作者类型基线，按账号赛道对到最接近的一类（写进交接）；0-500 档先别谈配比（见下）」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G80 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 179/179 通过。

**残留**：无。

### G81 · 内容制作 SOP 三条裁决：微博残留清零、出海格式残留删除、平台清单补齐与长文骨架标题 ✅ 已闭合（2026-12-20）

**用户原话**：G81-1 / G81-2 / G81-3 均按推荐（全删微博口径 / 删除两处出海残留 / 补齐 7 平台 + 改标题）。

**为什么**：
- `ops-review/references/scoring-and-benchmarks.md` 仍有微博基准（`interactionRatePct` 标注「抖音 / 微博基准」、跨平台段「微博是阅读数」、整节微博互动率基准表），`scoring.mjs:149` 注释与 `ops-benchmark-analysis/references/analysis-templates.md:24` 平台清单同样带微博，但 `ops-benchmark-analysis/references/benchmarks.md:7` 已写明「微博那节删了 —— 微博不在本项目的平台清单里」，`05-OPS.md` 的 7 个平台 id 没有微博。留着就会让 Agent 给微博套复盘基准、按不存在的平台拆账号。热榜源 `hotlist-sources.md` 的 weibo 是采集源，不属于平台清单，保留不动。
- `content-formats.md` 文首与文末「次要兜底：出海格式」、`hook-title-formulas.md` 第五节第 5 点「出海兜底」仍是 Easel 逐字搬来的 X / LinkedIn 格式，sino 的 7 个平台里没有这两个，写着会让 Agent 以为能排期 / 发布出海内容。
- `content-formats.md` 短视频脚本标题与 `hook-title-formulas.md` 短视频钩子标题漏快手（视频平台有 4 个），内容复用表与 `analysis-templates.md` 平台清单漏快手 / 视频号；`content-formats.md` 的「长文骨架（`text_only` / 公众号通用）」把 form 名和平台名并列，但 `platform-profiles.md` 规定公众号只做 `image_text`、`text_only` 仅知乎。

**落点**：
- `agent-templates/sino/.claude/skills/ops-review/references/scoring-and-benchmarks.md`：删微博互动率基准整节；`interactionRatePct` 改为「抖音基准的分子口径」；跨平台段删「微博是阅读数」。
- `agent-templates/sino/.claude/skills/ops-review/references/scoring.mjs`：注释「抖音 / 微博」改为「抖音」。
- `agent-templates/sino/.claude/skills/ops-benchmark-analysis/references/analysis-templates.md`：平台清单改为「小红书 / 抖音 / 快手 / 视频号 / B站 / 知乎 / 公众号」。
- `agent-templates/sino/.claude/skills/ops-produce/references/content-formats.md`：删文首出海说明与文末「次要兜底：出海格式」整节；短视频脚本标题补快手；长文骨架标题改为「（知乎 `text_only` / 公众号图文长文通用）」；复用表补快手 / 视频号两行。
- `agent-templates/sino/.claude/skills/ops-produce/references/hook-title-formulas.md`：短视频钩子标题补快手；删第五节第 5 点「出海兜底」。
- 测试：`scripts/sino-template-references.unit.test.ts` 更新 G67 长文骨架标题断言，新增 G81 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 182/182 通过。

**残留**：无。

### G82 · 内容制作 SOP 三条裁决：悬空相对路径修正、surface 四种组合口径、P0 路由补 autoRun 例外 ✅ 已闭合（2026-12-20）

**用户原话**：G82-1 / G82-2 / G82-3 均按推荐（修正相对路径 / 对齐实际与 HEARTBEAT / 补 autoRun 例外）。

**为什么**：
- `publish-douyin.md:111`、`compliance-gate.md:48`、`ai-flavor-gate.md:52`、`script-writing-studio/references/{00,04-ai,04-core,05,06-25,06-2}.md` 里的 `../ops-produce/...`、`../../rules/05-OPS.md`、`../ops-publish/...` 按所在目录解析全部指向不存在的路径 —— Agent 顺着读会拿到空文件，然后照记忆往下编。
- `src/cli/hamuna.ts:2788` 的 `surface:` 实际是 `kind = panel | collector` × 括号里 `user can see it | nobody is watching` 共四种组合（`BrowserManager::is_user_watching` 明确采集器被托盘板显示且窗口可见也算看见）。`CLAUDE.md:130` 说「只有两种」、`ops-publish/SKILL.md:305` 说「不是 `panel (user can see it)` 时直接拒」会把「采集器被接管、人正看着」这条合法发布路径误杀，且与 HEARTBEAT.md、05-OPS.md 的「有人看得见就能发」口径不一致。
- `ops-pipeline/SKILL.md` P0 路由表两行和「用户检查点」仍写「没人看 / 没点头只提醒、发布必须人点头且有人看」，与同文件阶段契约 6、自动档章节、05-OPS.md:156 的 `autoRun` 例外冲突 —— 会让人在自动运营开着时到点停住不发。

**落点**：
- `agent-templates/sino/.claude/skills/ops-publish/references/publish-douyin.md`：hashtag-strategy 指针改 `../../ops-produce/references/hashtag-strategy.md`。
- `agent-templates/sino/.claude/skills/ops-produce/references/compliance-gate.md`：05-OPS 指针改 `../../../rules/05-OPS.md`。
- `agent-templates/sino/.claude/skills/ops-produce/references/ai-flavor-gate.md`：copy-consistency 指针改 `../../ops-publish/references/copy-consistency.md`。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/{00-short-drama-workflow,04-ai-video-storyboard,04-core-workflow,05-asset-library,06-seedance25-adapter,06-seedance2-adapter}.md`：`../ops-produce/` 全部改 `../../ops-produce/`（`script-writing-studio/SKILL.md:22` 顶层引用本就正确，不动）。
- `agent-templates/sino/CLAUDE.md:130`：改成四种组合说明，发布闸门只看括号里是否 `user can see it`。
- `agent-templates/sino/.claude/skills/ops-publish/SKILL.md:305`：拒的条件改为「`surface:` 括号里不是 `user can see it`」。
- `agent-templates/sino/.claude/skills/ops-pipeline/SKILL.md`：P0 两行分别补 `settings.autoRun: true` 分支与 `false` 限定；「用户检查点」发布那条补「或本工作区 `autoRun` 已开着」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G82 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 185/185 通过。

**残留**：无。

### G83 · 内容制作 SOP 三条裁决：默认形态按平台固定形态、CLAUDE.md 补 autoRun 分支、心跳发布权以 surface 为准 ✅ 已闭合（2026-12-20）

**用户原话**：G83-1 / G83-2 / G83-3 均按推荐（按平台固定形态默认 / 两处都补 autoRun 分支 / 以 surface 为准）。

**为什么**：
- `03-USER.md` 与 `pillar-and-cadence.md` 写「视频条数没填 → 按零条视频算，全做图文」，但 2026-12-19 拍板的平台固定形态规定抖音 / 快手 / 视频号 / B站只做视频、小红书 / 公众号只做 `image_text`、知乎做 `text_only` 或 `image_text`，『全做图文』会让 Agent 把 `image_text` 排到抖音上（平台做不了）；且「视频条数」在这一口径下只该决定视频平台内部 `video_aigc` / `video_clip` 的分配，与 `ops-direction/SKILL.md:65` 的既有口径对齐。
- `CLAUDE.md`「排到未来 → 不要承诺到点自动发」与「每个会话开始」第 5 条都没写 `autoRun` 例外，与同文件红线 311、`ops-schedule/SKILL.md:84`、`ops-pipeline` 自动档的「autoRun 开着到点无人值守发」冲突。
- `HEARTBEAT.md` 第 1 节说 `surface:` 显示 `user can see it` 就直接发布（不看 autoRun），与 `ops-pipeline` 保守档「无人值守禁止发布」、阶段契约 226「autoRun 未开不能替用户点击发布」、P0/契约「需用户明确要求/同意本次发布」三处打架；产品实际闸门（`05-OPS.md`、`ops-publish`）只看 `user can see it` 或 autoRun，不要求当场另行点头。裁决以 surface 为准：有人看得见就可发，autoRun 是没人看时的唯一例外。

**落点**：
- `agent-templates/sino/.claude/rules/03-USER.md`：cadence「其中视频几条」注释改为视频平台内部档位分配；没填按零条 `video_aigc`（视频平台全走 `video_clip`），小红书 / 公众号图文，知乎默认 `text_only`。
- `agent-templates/sino/.claude/skills/ops-direction/references/pillar-and-cadence.md`：同上改写「视频占比」段与两条默认 bullet，补 `平台 × 形态` 指针。
- `agent-templates/sino/CLAUDE.md`：「排到未来」补 `settings.autoRun: true` 的无人值守分支；「每个会话开始」第 5 条按 surface / autoRun 分档，不再一律等用户点头。
- `agent-templates/sino/.claude/skills/ops-pipeline/SKILL.md`：P0 两行去掉「用户明确要求发布 / 没点头」；阶段契约 6 进条件去掉「且用户同意本次发布」；硬门槛 226 改为 surface 或 autoRun；保守档允许项补「surface: user can see it 时按 ops-publish 发布」、禁止项限定为 surface 不是 user can see it 时，报告文案去掉「并确认后」；「不要做」的发布判据补 surface。
- 测试：`scripts/sino-template-references.unit.test.ts` 更新 G82 两条 P0 旧断言，新增 G83 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 188/188 通过。

**残留**：无。

### G84 · 内容制作 SOP 三条裁决：起号期长度按平台分开、硬门补「连载挂钩」、心跳闸门对齐放行条件 ✅ 已闭合（2026-12-20）

**用户原话**：G84-1 / G84-2 / G84-3 均按推荐（按平台分开写上限 / 补上「连载挂钩」/ 改为「已放行时执行」）。

**为什么**：
- `ops-produce/SKILL.md`「长度先定下来」、`content-formats.md` 文首、`launch-stages.md`「起号期一律做短」都写「起号期（0–5k）**所有平台** 图文 4–5 张 / 视频 15–30 秒硬上限」，但 `wechat-mp-article.md` 规定公众号只做 1000–3000 字长文（平台只做 `image_text`），知乎 `text_only` 是长文骨架 —— Agent 照「所有平台 4–5 张」执行会把公众号长文截成卡片、或把知乎纯文字判成超标。
- `ops-signal/references/hot-riding.md:6` 写「硬门是『需求 / 差异化 / 可行性 / 合规』」（4 道），同文件第 44 行却写「五道硬门里没有时间这一条」，`ops-topic/SKILL.md` 的五道硬门第 5 道是「连载挂钩」—— 少列一道会让选题/热点环节按旧四门口径判断。
- `HEARTBEAT.md:35` 还留着「**以下只在『有人看着』时执行：**」，G83 已把心跳发布权改成「有人看着或 `autoRun` 为 `true`」（上面分支明写 autoRun=true 照常往下发布），这行会把 autoRun 无人值守发布拦住，与同文件第 20-24 行矛盾。

**落点**：
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md`：长度表改为「平台 · 形态」五行 —— 小红书图文 4–5 张、视频平台 15–30 秒、公众号长文按 `wechat-mp-article.md` 1000–3000 字、知乎长文按 `content-formats.md`「长文骨架」、前三秒（视频）钩子；首句补「长文看完读率」。
- `agent-templates/sino/.claude/skills/ops-produce/references/content-formats.md`：文首长度分档句改为「小红书图文 4–5 张、视频 15–30 秒是硬上限；公众号 / 知乎长文不按张数卡，照各自文档」。
- `agent-templates/sino/.claude/skills/ops-direction/references/launch-stages.md`：「起号期一律做短」表格加「公众号长文」「知乎 text_only / 图文」两行（不按张数卡），首句改「完播率（长文看完读率）」。
- `agent-templates/sino/.claude/skills/ops-signal/references/hot-riding.md`：第 6 行硬门清单补「连载挂钩」。
- `agent-templates/sino/HEARTBEAT.md`：第 35 行改为「**以下在已放行时执行（有人看着，或 `autoRun` 为 `true`）：**」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G84 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 191/191 通过。

**残留**：无。

### G85 · 内容制作 SOP 三条裁决：删 hashtag-strategy 出海残留、排期反例换成非法组合、对标候选对齐同量级 ✅ 已闭合（2026-12-20）

**用户原话**：G85-1 / G85-2 / G85-3 均按推荐（删掉出海段和提示句 / 换成真正的非法组合 / 改 ops-direction 对齐同量级）。

**为什么**：
- `ops-produce/references/hashtag-strategy.md` 第 3 行「X/LinkedIn 作为出海次要兜底放文末」与第 57–60 行「次要兜底：出海平台」还在，sino 只有 7 个国内平台（`05-OPS.md` 平台 id 清单没有 X/LinkedIn），是 G81 删 content-formats / hook-title-formulas 出海残留时漏掉的第三处。
- `ops-schedule/SKILL.md:34-36` 写「对不上就停，别排。一条 `image_text` 的素材排到知乎，到点发布时平台根本没有那个表单」，但同段上方写「知乎做 `text_only` 或 `image_text`」，`publish-zhihu.md` 也有「上传（仅 `image_text`）」—— 反例本身是合法组合，会把 Agent 引到误拒知乎图文、或怀疑平台形态表。
- `ops-direction/SKILL.md:143-144` 写「**对标不挑规模**……没有『同层』这一档。冷启动能借的是大号的打法」，与 `05-OPS.md`（候选区间 F < 500 → 500–5,000；F ≥ 500 → 0.5–3F，`reference` ≥ 100 万只做趋势）、`ops-benchmark/SKILL.md`（不找差一个数量级的号）、`launch-standard.md`（先过「与自己粉丝相近」再标 tier）、`launch-stages.md`（同量级起跑条件相似，规模不是越大越好）全部冲突；后半句「借打法不借历史」在 `launch-stages.md` 有独立语境（拆大号时的边界），保留。

**落点**：
- `agent-templates/sino/.claude/skills/ops-produce/references/hashtag-strategy.md`：第 3 行改为「> 主线是国内平台话题机制。」；删除「## 次要兜底：出海平台」整节（X / Twitter、LinkedIn）。
- `agent-templates/sino/.claude/skills/ops-schedule/SKILL.md`：「对不上就停，别排」反例改为「一条 `image_text` 的素材排到抖音（或 `video_clip` 排到知乎）」，后句对应改为「这条是图文，抖音收不了」。
- `agent-templates/sino/.claude/skills/ops-direction/SKILL.md`：那条 bullet 改为「**候选挑同量级，不是越大越好**」—— 爆款判据仍是相对倍数，候选粉丝区间按 `ops-benchmark`（F < 500 → 500–5,000；F ≥ 500 → 0.5–3 倍 F），超过 3F 只记 `reference` 看趋势不做学习对象；拆大号借打法不借历史。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G85 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 194/194 通过。

**残留**：无。

### G86 · 内容制作 SOP 三条裁决：复盘按节点区分 add/update、小红书去掉视频笔记、生成超时允许重试一次 ✅ 已闭合（2026-12-20）

**用户原话**：G86-1「按节点区分（推荐）」、G86-2「改为「图文笔记」（推荐）」、G86-3「保留重试、改上文」。

**为什么**：
- `ops-review/SKILL.md:76-79` 写「一条素材可以复盘多次（24h 一条、72h 一条），所以每次都是 `ops add review` 新建一条，不是 `update` 上一条」，但同文件 `255-266`「录数据」写「数据会变（发布后 24h / 72h / 一周各不同）。补数据用 `update`」—— 跨节点到底是 add 还是 update 无解，Agent 会照后一处把 +72h 数据 update 进 +24h 那条，`scoring.mjs` 按 `assetId` 保留 createdAt 最晚一条的去重与「三个时间点各留一条」设计就被绕过。
- `ops-direction/references/pillar-and-cadence.md:76` 小红书发布频率行的「单条构成参考」写「2-3 图文 + 1 视频笔记」，与同文件 99-100 行和 `05-OPS.md` 的平台固定形态（小红书只做 `image_text`、不做视频）冲突，是 2026-12-19 拍板后残留的 Easel 旧文案。
- `ops-produce/references/generation-channels.md:583` 错误表写「调用报错（余额不足 / 参数不合法 / 超时）→ 重试最多一次」，与同文件 361-364 行及 `ops-produce/SKILL.md:373-391`「poll 超时 / 结果未知一律写 `failed`，不许自动重新提交」直接冲突。用户裁定保留重试：统一改为「最多自动重新提交一次」，超过一次必须等人确认（注意：超时重提存在双扣积分风险，用户已知悉并拍板）。

**落点**：
- `agent-templates/sino/.claude/skills/ops-review/SKILL.md`：「录数据」节改写为「数据会变……**跨节点（+72h 补数）不是 `update` 上一条，而是 `ops add review` 新建一条** —— 见上面『什么时候复盘』。`update` 只用于**同一节点内**漏录 / 修正字段」。
- `agent-templates/sino/.claude/skills/ops-direction/references/pillar-and-cadence.md`：小红书单条构成改为「2-3 条图文笔记」。
- `agent-templates/sino/.claude/skills/ops-produce/references/generation-channels.md`：「不知道」一档改为「**最多自动重新提交一次**；重提可能双扣积分，超过一次必须等人确认（见下面错误处理表）」。
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md`：「生成结果未知就写 `failed`，别原地重试」标题改为「……最多自动重试一次」；正文「不许自动重新提交」改为「**最多自动重新提交一次**（见 `references/generation-channels.md` 的错误处理表）；重提可能双扣积分，超过一次必须等人看过 `--note` 再说……」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G86 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 197/197 通过。

**残留**：无。

### G87 · 复盘指标口径与公众号摘要三条裁决 ✅ 已闭合（2026-12-20）

**用户原话**：G87-1「以实测端点表为准（推荐）」、G87-2「账号级不进单条 review（推荐）」、G87-3「以全文提炼为准（推荐）」。

**为什么**：
- `ops-review/references/platform-metrics.md:358` 写「这些端点里都没有完播率 → **不传**」，`scoring-and-benchmarks.md:217-221` 写「完播率没有已核实的 JSON 端点……一个都不回完播率」；但同文件 `platform-metrics.md:183` 的 2026-12-10 实测记录已把抖音 `work_list` 的 `items[].metrics.completion_rate` 映射到 `--completionRate`（0–1 小数，视频=完播率，图文=图文看完率）。旧结论过期会把 Agent 引向「不传完播率」，漏斗交叉判据第三段（完播率）永远缺数。
- 同文件 `platform-metrics.md:112,115` 把账号级看板 `net_fans_cnt`（日增量）、`completion_rate_5s`（5 秒留存）映射成 `--followers` / `--completionRate`，与同文件 `356` 行「`--followers` 是单条作品的涨粉净增」及 `ops-review/SKILL.md` 数据口径（涨粉 = 这条内容带来的净增；完播率 0–1 单条）冲突；`360` 行「抖音无收藏」也与 `180` 行 `favorite_count` → `--saves` 实测打架。账号级数字写进单条 review 会把分母混淆，导致单条复盘和分组对比失真。
- `ops-publish/references/wechat-mp-publish.md:53` 摘要兜底写「没有单独摘要就写第一段结论」，与 `ops-produce/references/wechat-mp-article.md:9`「首屏摘要必须是全文提炼（1～2 句），不能直接复制原文第一段」冲突；照 publish 执行会把摘要写成第一段复制件。

**落点**：
- `agent-templates/sino/.claude/skills/ops-review/references/platform-metrics.md`：口径段改为「抖音单条取 `items[].metrics.completion_rate`（视频=完播率，图文=图文看完率），其余平台没有这个字段 → 不传；抖音看板 5 秒留存 `completion_rate_5s` 不改写单条 `--completionRate`」「抖音看板的 `net_fans_cnt` 是账号级日增量，不进单条 review」「抖音单条有收藏（`favorite_count` → `--saves`）；B 站无涨粉、快手无收藏无分享」。看板表 `net_fans_cnt` / `completion_rate_5s` 的「对应复盘字段」列改为「—（账号级，不进单条 review）」，并指明单条涨粉 / 完播率取 `work_list` 的 `subscribe_count` / `completion_rate`。
- `agent-templates/sino/.claude/skills/ops-review/references/scoring-and-benchmarks.md`：§六 完播率来源改为「抖音单条取 `work_list` 的 `items[].metrics.completion_rate`；其他平台是作品数据页 UI 上的百分比」，说明段改为「抖音单条完播率有已核实的 JSON 端点……其他平台的端点一个都不回完播率」。
- `agent-templates/sino/.claude/skills/ops-publish/references/wechat-mp-publish.md`：§4 摘要一栏改为「没有单独摘要就按**全文提炼**写 1–2 句完整的话，**不能直接复制正文第一段**（见 `../../ops-produce/references/wechat-mp-article.md` §1）」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G87 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 200/200 通过。

**残留**：无。

### G88 · 爆款判据 / BGM 口径 / 抖音收藏残留三条裁决 ✅ 已闭合（2026-12-20）

**用户原话**：G88-1「点赞 3 倍（推荐）」、G88-2「以只做视频为准（推荐）」、G88-3「改成看板级缺口（推荐）」。

**为什么**：
- 「爆款」在全项目多个文件被定义了三次：`ops-benchmark-analysis/references/viral-patterns.md:31` 写「某篇互动量 ≥ 该账号近期中位数的 3–5 倍，即为爆款」，`ops-benchmark-analysis/SKILL.md:89,116,164,229` 同样写 3–5 倍；`ops-benchmark/SKILL.md:125`、`account-health.md:59`、`launch-standard.md:120`、`launch-stages.md:90-91` 写「点赞 ≥ 该号近 30 天点赞中位数 3 倍」；`video-decomposition.md:15,23`、`work-deconstruction.md:146`、`video-template.md:21` 写「互动量 ≥ 该号近 30 天中位数 3 倍」并引用 viral-patterns 第一节（3–5 倍）。分子（点赞 vs 互动量）和倍数（3 vs 3–5）都不一致，且 homepage 卡片唯一能读到的是点赞约数（`data-collection.md:60`），互动量需逐条进作品页。统一为「点赞 ≥ 该号近 30 天点赞中位数 3 倍」。
- `copy-consistency.md:29,43` 示例与兜底写「图文必选 BGM」，`publish-douyin.md:117-128` 把「选择音乐」标为图文必填并提供整套图文发布分支，`ops-publish/SKILL.md:230` 完整性关卡写「背景音乐（图文必选；视频看有没有原声）」；但 2026-12-19 人拍板平台固定形态：抖音只做视频不做图文，小红书 / 公众号 / 知乎图文没有 BGM 字段。旧「图文必选」会让 Agent 在无图文场景下找不到可填对象、或在视频场景误判 BGM 必选。改为「只有无音轨视频必选 BGM；有原声 / 口播不加；图文平台不写 BGM」，抖音图文分支标注「平台固定形态已禁止抖音图文，仅作平台能力参考」。
- `ops-review/SKILL.md:231-232` 的「为什么不能读页面文字」写「有的指标页面上干脆不给（抖音收藏数）」，与 G87 刚敲定的实测口径（抖音作品列表页直接渲染收藏，`work_list` 的 `items[].metrics.favorite_count` → `--saves`）矛盾；实际拿不到的只是账号级看板。改为「账号级看板不给收藏数；单条收藏从作品列表页 / `work_list` 的 `favorite_count` 取」。

**落点**：
- `agent-templates/sino/.claude/skills/ops-benchmark-analysis/references/viral-patterns.md`：爆款定义改为「某篇**点赞** ≥ 该账号近 30 天**点赞**中位数的 3 倍，即为爆款」。
- `agent-templates/sino/.claude/skills/ops-benchmark-analysis/SKILL.md`：三处「3–5 倍」改为「点赞 ≥ 该号近 30 天点赞中位数的 3 倍」；视频逐镜拆解触发条件改为「点赞 ≥ 该号近 30 天点赞中位数 3 倍（口径见 `viral-patterns.md` 第一节）」。
- `agent-templates/sino/.claude/skills/ops-benchmark-analysis/references/video-decomposition.md` / `work-deconstruction.md` / `video-template.md`：触发条件、倍数公式、样板中的「互动量」统一改为「点赞」及「近 30 天点赞中位」。
- `agent-templates/sino/.claude/skills/ops-publish/references/copy-consistency.md`：示例改为「背景音乐：无（视频有原声 / 口播不加；无音轨时才填曲名）」；兜底改为「无音轨视频必选 BGM（有原声 / 口播不加；小红书 / 公众号 / 知乎图文没有 BGM 字段，不写）」。
- `agent-templates/sino/.claude/skills/ops-publish/references/publish-douyin.md`：图文入口分支标注「平台固定形态已禁止抖音图文（只做视频），本分支仅作平台能力参考，不再用于发布」；扩展信息区标题标注「图文分支已停用，仅作能力参考」；表行改为「选择音乐 / 是（无音轨视频） / 视频有原声 / 口播不加」；背景音乐段改为「视频有原声 / 口播不加，无音轨 AIGC 视频要加；抖音已不做图文，图文平台没有 BGM 字段」；选曲原则「图文宜轻快无人声」改为「无音轨视频宜轻快无人声」。
- `agent-templates/sino/.claude/skills/ops-publish/SKILL.md`：完整性关卡改为「背景音乐（只有无音轨视频必选，有原声 / 口播不加；小红书 / 公众号 / 知乎图文没有 BGM 字段，见第 5 步）」。
- `agent-templates/sino/.claude/skills/ops-review/SKILL.md`：「为什么不能读页面文字」段改为「有的指标账号级看板干脆不给（抖音看板没有收藏数；单条收藏从作品列表页 / `work_list` 的 `favorite_count` 取，见 `references/platform-metrics.md`）」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G88 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 203/203 通过。

**残留**：无。

### G89 · 对标三层筛相对倍数 / BGM 残留 / 抖音图文残留三条裁决 ✅ 已闭合（2026-12-20）

**用户原话**：G89-1「改为相对倍数（推荐）」、G89-2「按 G88 口径改（推荐）」、G89-3「删掉抖音图文举例（推荐）」。

**为什么**：
- G88 已把「爆款」唯一口径定为「点赞 ≥ 该号近 30 天点赞中位数 3 倍」，`ops-benchmark/SKILL.md:125`、`account-health.md:59` 都按相对倍数判；但 `ops-direction/references/launch-standard.md:141-149` 第二层「爆款-平销比」仍用绝对阈值（爆款 >10 万赞、平销 1–5 万赞、残销 <1000 赞）、第三层「只拆单条 10 万赞以上」，`launch-stages.md:72-73` 同写「10 万赞以上」。起号期选对标（F < 500 找 500–5,000 粉）根本不会有 10 万赞，照绝对阈值筛会把健康号全判成「不健康」。
- G88 裁决「只有无音轨视频必选 BGM；图文平台没有 BGM 字段，不写」后，`ops-produce/SKILL.md:347` 发布设置表仍写「图文写风格（轻快无人声 / 温柔 / 有节奏…）；视频有原声写『不加』」，`ops-produce/references/content-formats.md:47` 仍写通用「热门 BGM 加持」，同一件事两套说法。
- 2026-12-19 已定抖音只做视频、`publish-douyin.md` 图文分支已标停用，但 `ops-publish/SKILL.md:170` 多图注释仍写「（抖音图文最多 35 张）」，`:182` 仍举例「抖音的『发布图文』标签页与封面向导」，会误导 Agent 照抖音图文流程走。

**落点**：
- `agent-templates/sino/.claude/skills/ops-direction/references/launch-standard.md`：第二层补爆款口径「爆款口径同 `ops-benchmark-analysis/references/viral-patterns.md`：点赞 ≥ 该号近 30 天点赞中位数的 3 倍；平销 = 中位数的 1/3 到 3 倍之间；残销 = 低于中位数 1/3」，分布表去掉绝对数字；第三层改为「只拆爆款（点赞 ≥ 该号近 30 天点赞中位数的 3 倍）的 1–2 条」。
- `agent-templates/sino/.claude/skills/ops-direction/references/launch-stages.md`：第二 / 三层同步改为相对倍数口径，删「10 万赞以上」。
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md`：发布设置表背景音乐行改为「只填无音轨视频：写风格（轻快无人声 / 温柔 / 有节奏…）；视频有原声 / 口播写『不加』；图文平台没有 BGM 字段，不写」。
- `agent-templates/sino/.claude/skills/ops-produce/references/content-formats.md`：「热门 BGM 加持」改为「无音轨视频才加 BGM（有原声 / 口播不加）」。
- `agent-templates/sino/.claude/skills/ops-publish/SKILL.md`：多图注释改为「张数上限以平台规格为准」；上传入口段删「抖音的『发布图文』标签页与封面向导」，改为「抖音只做视频，见 `references/publish-douyin.md`」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G89 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 206/206 通过。

**残留**：无。

### G90 · 月度体检 / 评论扫描点赞口径 + 窗口天数可配三条裁决 ✅ 已闭合（2026-12-20）

**用户原话**：G90-1「整表统一点赞 3×（推荐）」、G90-2「全部改点赞口径（推荐）」、G90-3「改成可配窗口（推荐）」。

**为什么**：
- G88 已把「爆款」唯一口径定为「点赞 ≥ 该号近 30 天点赞中位数 3 倍」（`viral-patterns.md` 第一节）。但 `ops-review/SKILL.md:731` 月度横向体检的「爆款率」仍写「近 30 条里 ≥3–5× 中位数的条数 ÷ 总条数」，是 G88 前口径；同表「中位互动」用互动量（赞+藏+评），对标公开主页只有点赞约数（`data-collection.md:60`），跨账号实际没法比。
- `ops-review/SKILL.md:336-354` 自动抓评论排序写「按互动量取爆款 top N」「倍数 = 这条的互动量 ÷ 该号最近 windowDays 天所有作品互动量的中位数」，却自称「这也是 `viral-patterns.md` 第一节同一个判据」—— G88 后该判据是点赞，自相矛盾；主页卡片也通常只读得到点赞。
- `CLAUDE.md:290` 写「该号 30 天中位数算出的相对倍数」、`05-OPS.md:293` 写「该号近 30 天按相对倍数（÷ 中位数）排前 `benchmarkWorks` 条」，都写死 30 天；`ops-review/SKILL.md:328-331` 明确窗口是 `commentScan.windowDays`（1–90）且「不要写死 30 / 5 / 20」。

**落点**：
- `agent-templates/sino/.claude/skills/ops-review/SKILL.md`：月度横向体检表改为「爆款率 | 近 30 条里点赞 ≥ 该号近 30 天点赞中位数的 3 倍的条数 ÷ 总条数」「扑街率 | 近 30 条里点赞 < 点赞中位数 1/3 的条数 ÷ 总条数」「中位点赞 | 近 30 条点赞的中位数」，表后补「四项统一按点赞算：对标公开主页通常只读得到点赞约数，互动量只有自己后台有，跨账号比不了。爆款判定同 `../ops-benchmark-analysis/references/viral-patterns.md` 第一节」；自动抓评论排序改「按点赞取爆款 top N」「倍数 = 这条的点赞 ÷ 该号最近 windowDays 天所有作品点赞的中位数」，补「主页卡片通常只读得到点赞」「viral-patterns.md 第一节：点赞 ≥ 中位数 3 倍」，步骤 1 / 2 的「互动约数 / 互动数」改「点赞约数 / 点赞数」。
- `agent-templates/sino/CLAUDE.md`：评论采集排序依据改为「该号最近 windowDays 天（面板设置，不写死天数）点赞中位数算出的相对倍数」。
- `agent-templates/sino/.claude/rules/05-OPS.md`：「该号近 30 天按相对倍数（÷ 中位数）排前 `benchmarkWorks` 条」改为「该号最近 windowDays 天（面板设置，不写死天数）按点赞相对倍数（点赞 ÷ 点赞中位数）排前 `benchmarkWorks` 条」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G90 describe（3 个用例），并同步更新旧契约测试「线索采集按爆款 top N」的排序键断言（互动量 → 点赞）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 209/209 通过。

**残留**：无。

### G91 · BGM 入口残留 / 准入线绝对值口径 / 作品页深链写法三条裁决 ✅ 已闭合（2026-12-20）

**用户原话**：G91-1「删图文入口，只留视频（推荐）」、G91-2「改成相对准入 + 趋势体检（推荐）」、G91-3「去掉 URL 写法（推荐）」。

**为什么**：
- G88/G89 已裁定「只有无音轨视频必选 BGM（有原声 / 口播不加）；小红书 / 公众号 / 知乎图文没有 BGM 字段，不写」。但 `ops-produce/references/generation-channels.md:440-441` 仍写「视频的 BGM 只能在发布时用平台曲库选（`ops-publish` 第 5 步的图文音乐入口；视频发布页有自己的音乐入口）」——引用了一个不存在的图文音乐入口。
- `ops-benchmark/references/account-health.md:34` 写「准入线是**绝对值**，体检看的是**趋势**。两道都要过」，并举例「一个 120 万粉的号，最近 10 条均赞 600 —— 刚好压在 500 的线上」。但 `ops-direction/references/launch-standard.md` 三层筛的准入判据是相对：粉丝 0.5–3F + 最近 30 天点赞 ≥ 该号中位数 3× 的爆款 + 起飞趋势；「500」只是 `bench-find --min-likes` 的工具默认值，而且 120 万粉的号也过不了「粉丝与自己相近」准入。同一份文档两套准入判据。
- 05-OPS 红线是「不许拿拼出来的深链 `/video/<id>` 直接 `browser open`」。`ops-benchmark-analysis/references/data-collection.md:49,136` 却用「点开一条作品（`/video/<id>`）」「点开单条作品页（`/video/<id>`）」描述作品页，括号写法容易被读成要拼 URL（同文件 :53 才写「不拿 id 拼 /video/」）。

**落点**：
- `agent-templates/sino/.claude/skills/ops-produce/references/generation-channels.md`：BGM 句改为「视频的 BGM 只能在**视频发布页**用平台曲库选（`ops-publish` 第 5 步的 `## 发布设置` 定风格，发布时照填；图文平台没有 BGM 字段，不写）」。
- `agent-templates/sino/.claude/skills/ops-benchmark/references/account-health.md`：例子改为「一个号近 30 天点赞中位数 8000，最近 10 条均赞 600 —— 掉到中位数 1/3 以下」；结论改为「准入是**相对判据**（`launch-standard.md` 三层筛：粉丝 0.5–3F + 近 30 天点赞 ≥ 该号中位数 3× 的爆款 + 起飞趋势），体检看的是**趋势**（近 10 条点赞 vs 近 30 天中位数，低于 1/3 算断崖）。两道都要过。`bench-find` 的 `--min-likes 500` 只是工具默认值，不是准入线。」
- `agent-templates/sino/.claude/skills/ops-benchmark-analysis/references/data-collection.md`：两处改为「点开一条作品（从主页作品卡点进去，不拼 `/video/<id>` 深链）」「从主页作品卡点开单条作品页（不拼 `/video/<id>` 深链）」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G91 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 212/212 通过。

**残留**：无。

### G92 · SWOT 评论区证据残留 / 互动量级口径 / 抖音配图张数行三条裁决 ✅ 已闭合（2026-12-20）

**用户原话**：G92-1「删评论区证据（推荐）」、G92-2「全改点赞（推荐）」、G92-3「删掉该行（推荐）」。

**为什么**：
- `ops-benchmark-analysis/references/analysis-templates.md` 顶部裁剪第 2 条写「SWOT 的劣势证据不来自高赞吐槽评论 —— 改用作品列表能看出来的东西」，但模板本体仍写「劣势 W: [… 证据来自评论区吐槽、更新记录]」「劣势证据来源：内容页高赞吐槽评论、『求出教程/讲得不清楚』类追问…」；而且 05-OPS 定对标号评论区只作获客线索、不做内容拆解，裁剪没落到模板里。
- 同文件四处（代表作「互动量级」、选题分布表「平均互动量级」、爆款卡「互动量级: [x]（≈账号中位数的 N 倍）」、竞争矩阵「篇均互动量级」）以及行动建议模板的「XX 量级互动」仍按互动量计。但 `data-collection.md` 写明对标公开主页只读得到点赞约数，互动量只有自己后台有；G88/G90 已把爆款口径统一到点赞。
- `ops-publish/references/publish-gates.md` 平台硬指标表仍有「抖音 | 配图张数 | `limits.maxImages` 为准」—— 2026-12-19 已定抖音只做视频，图文已禁。

**落点**：
- `agent-templates/sino/.claude/skills/ops-benchmark-analysis/references/analysis-templates.md`：模板正文补「互动统一按**点赞**记：对标公开主页只读得到点赞约数，互动量（赞 + 藏 + 评）只有自己后台有（`data-collection.md`）」；四处「互动量级」与行动建议「XX 量级互动」改「点赞」；劣势 W 行与「劣势证据来源」段删掉评论区证据，改为作品列表可观测证据（更新断层、格式重复、选题窄）+「对标号评论区不做内容拆解（评论只作获客线索）」。
- `agent-templates/sino/.claude/skills/ops-publish/references/publish-gates.md`：删掉「抖音 | 配图张数」行（抖音行只留标题框 + 描述框）。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G92 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 215/215 通过。

**残留**：无。

### G93 · 「爆款组」同名异义 / 对标互动率表抖音播放量 / 账号级 play_cnt 映射三条裁决 ✅ 已闭合（2026-12-20）

**用户原话**：G93-1「改叫头部组（推荐）」、G93-2「按实测改表（推荐）」、G93-3「改回 —（推荐）」。

**为什么**：
- G88 已把「爆款」唯一口径定为「点赞 ≥ 该账号近 30 天点赞中位数 3 倍」（`viral-patterns.md` 第一节），`ops-review/SKILL.md` 月度体检的「爆款率」也按这个算。但同 skill 的复盘算分把组内按 `engagementScore` 排的前 20% 也叫「爆款组」（`TOP_PCT = 20`、`topGroup`），同一份 skill 里「爆款」两套判据，Agent 容易把组内前 20% 当成爆款做归因。
- `ops-benchmark-analysis/references/benchmarks.md` 的「拆对标时哪些数算得出来」表写「抖音 / B站 / 快手 / 视频号 | 作品列表公开显示播放量 | 能」算互动率；但 `data-collection.md` 写明「抖音卡片和 `statistics.play_count` 都是 0」「播放量 / 完播率是创作者中心数据，外部不可得」，快手 / 视频号在 `data-collection.md` 还是「作品流入口待核实」。
- `ops-review/references/platform-metrics.md` 抖音看板表把 `play_cnt`（自注「区间内账号总播放，不是单条」）的「对应复盘字段」写成 `--views`；同文档却写「逐条复盘要的是单条不是合计，别拿这个顶」，且 `net_fans_cnt` / `completion_rate_5s` 都标「—（账号级，不进单条 review）」。

**落点**：
- `agent-templates/sino/.claude/skills/ops-review/references/scoring-and-benchmarks.md`：小节「爆款组」改「头部组」，正文 / 分组对比表 / 去重铁律（头部率虚高）同步改词；补一段「『头部组』不是『爆款』：复盘组内按互动分前 20%，样本只有最近几个 run；爆款唯一口径见 `../../ops-benchmark-analysis/references/viral-patterns.md` 第一节」。
- `agent-templates/sino/.claude/skills/ops-review/SKILL.md`：四处「爆款组 / 圈爆款组 / 撑大爆款率 / 进没进爆款组」改头部组口径；`groups[].topGroup` 行注明「不是 3× 中位数的『爆款』」。
- `agent-templates/sino/.claude/skills/ops-review/references/scoring.mjs`：注释 4 处「爆款组 / 爆款率」改「头部组 / 头部率」（输出字段 `topGroup` 不动）。
- `agent-templates/sino/.claude/skills/ops-benchmark-analysis/references/benchmarks.md`：表改为 抖音 **不能**（拿不到，卡片与 `statistics.play_count` 恒为 0）、快手 / 视频号「未核实（作品流入口待核实）」、只留 B站「能」；下方一句改为「算不了互动率的平台（抖音 / 小红书 / 知乎 / 公众号）只能用拿得到的数比结构」。
- `agent-templates/sino/.claude/skills/ops-review/references/platform-metrics.md`：`play_cnt` 对应复盘字段改为「—（账号级，不进单条 review）」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G93 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 218/218 通过；`scripts/sino-review-scoring.unit.test.ts` 30/30 通过。

**残留**：无。

### G94 · benchmark 证据示例 aweme/post / ops-review 抖音精确互动数口径 / 无人值守制作权限三条裁决 ✅ 已闭合（2026-12-20）

**用户原话**：G94-1「改为单条作品页精确值」、G94-2「以 data-collection 为准修 ops-review（推荐）」、G94-3「以 ops-pipeline 为准收窄 ops-produce（推荐）」。

**为什么**：
- `ops-benchmark-analysis/SKILL.md:304` 的 rule 证据示例写「来源：主页直取 + browser net 读到页面自己取回的 aweme/post 响应，精确值」，但同 skill `references/data-collection.md:33-36,91-94` 明令「主页作品流不要靠 `aweme/post` 那份 JSON」「不要拿 `browser net --match aweme/post` 当源」，并写主页卡片只有点赞约数、精确统计在单条作品页；示例等于教 Agent 用被禁的源并称其为精确值。
- `ops-review/SKILL.md:345` 写「抖音精确互动数被风控拒绝（`aweme/post` 返回 refusal），DOM 上只有『1.2w』这种约数」，与 `data-collection.md:49-58,136-138`（单条作品页 `aweme/detail` 的 `statistics` 带精确互动数、要登录态；`aweme/post` 的失败是 `200` 空体 / `status_code=0` 伪成功）冲突；:427 / :437 还把 `/aweme/post/` 写成作品流入口。
- `ops-produce/SKILL.md:173-179` 把无人值守定义为 `settings.autoRun`、定时任务、IM 轮次，并允许脚本自审三道闸代确认后进制作（含付费生成）；但 `ops-pipeline/SKILL.md:276-300` 保守档规定 `autoRun` 没开时无人值守只能做低风险巡检和提醒，唯一例外是有人正看着页面时发布到点素材 —— 没开 autoRun 的定时任务 / IM 进制作会绕过整条授权边界。

**落点**：
- `agent-templates/sino/.claude/skills/ops-benchmark-analysis/SKILL.md`：`--evidence` 示例改为「2026-11-20 读 https://www.douyin.com/user/xxx 主页 12 篇（DOM 约数初筛），爆款 4 篇（来源：主页直取 + 点进单条作品页读页面自己取回的 aweme/detail 精确互动数）」。
- `agent-templates/sino/.claude/skills/ops-review/SKILL.md`：「为什么不用绝对值」改为约数口径 + 精确互动数进单条作品页读 `aweme/detail` 的 `statistics`（要登录态，指向 `../ops-benchmark-analysis/references/data-collection.md`）+ `aweme/post` 限流返回 `200` 空体 / `status_code=0` 伪成功不能当数据源；三步走第 2 步补「要精确互动数就读页面自己取回的 `aweme/detail` 响应」；平台范围表抖音行与「作品列表从主页读」句把 `/aweme/post/` 改为「DOM 读，不拿 `aweme/post` 接口当源」。
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md`：无人值守改为「仅 `settings.autoRun` 开着时」；补「`autoRun` 没开时定时任务 / IM / 心跳属保守档，只能做低风险巡检和提醒（唯一例外是有人看着页面时发布到点素材），不要进制作、不要调付费生成」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G94 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 221/221 通过。

**残留**：无。

### G95 · 置顶作品按窗口判 / 超过 3F 一律记 reference 两条裁决 ✅ 已闭合（2026-12-20）

**用户原话**：G95-1「按窗口判（推荐）」、G95-2「3F 覆盖档位（推荐）」。

**为什么**：
- `ops-benchmark-analysis/SKILL.md` 与 `references/data-collection.md` 多处写「置顶自动剔除 / 置顶剔除」（无条件），但同目录 `references/cover-design.md` 写「置顶帖如果早于窗口……不计入近 30 天样本数」、`ops-review/SKILL.md` 写「置顶作品按窗口判，不按『置顶』判……窗口内的置顶正常参与排序」—— 同一条窗口内的置顶爆款一边剔出中位数、一边算进去，爆款倍数和样本分母不一致。
- `ops-benchmark/SKILL.md` 与根 `CLAUDE.md` 写「粉丝超过 3F 的只记 `reference` 看趋势，不做学习对象」，同一份 SKILL 的档位表却写「按绝对粉丝量落档：partner 500–10 万 / role 10–100 万 / reference ≥100 万」，`launch-standard.md` 与 `05-OPS.md` 同；自己 1,000 粉时 5 万粉候选按 3F 应为 reference、按绝对量级表却是 partner（可直接抄）—— 下游只靠 tier 判「能不能仿」，会拿超量级账号当模板。

**落点**：
- `agent-templates/sino/.claude/skills/ops-benchmark-analysis/SKILL.md`：置顶改为「按窗口判：窗口内正常参与统计，窗口外剔除」；发帖频率段同步改为窗口外剔除、窗口内照常计入。
- `agent-templates/sino/.claude/skills/ops-benchmark-analysis/references/data-collection.md`：四处「置顶剔除 / 自动剔除置顶」改为「按整行比对认出置顶，再按发布时间窗口判：窗口外剔除、窗口内正常计入」。
- `agent-templates/sino/.claude/skills/ops-benchmark/SKILL.md`：档位表后补「超过 3F 一律记 `reference`（即使绝对数落在 500–10 万），只做趋势参照，下游不许仿选题 / 封面 / 节奏」。
- `agent-templates/sino/.claude/skills/ops-direction/references/launch-standard.md`：档位段补「粉丝超过 3F 的候选一律记 `reference`（即使绝对数落在 500–10 万）」。
- `agent-templates/sino/.claude/rules/05-OPS.md`：`--tier` 规则补「粉丝超过 3F 的一律记 `reference`（哪怕绝对数落在 500–10 万）」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G95 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 224/224 通过。

**残留**：无。

### G96 · 形态授权口径 / 精确互动数残留 / sino-auto-run 章节名三条裁决 ✅ 已闭合（2026-12-20）

**用户原话**：G96-1「按 store 为准改 ops-pipeline（推荐）」、G96-2「与 data-collection 对齐（推荐）」、G96-3「改文档标题 + 补根 CLAUDE（推荐）」。

**为什么**：
- `ops-pipeline/SKILL.md` 写自动档定 `form` / `formAspect` 还要另开「允许 Agent 自动定形态」，但 `05-OPS.md`、`ops-produce/SKILL.md` 与 Rust `ops_store.rs` 的 `agent_may_set_form() = agent_may_set_form || auto_run` 都说 `autoRun` 本身蕴含放行 —— Agent 照着 ops-pipeline 写会误以为 autoRun 下不能定形态、停在第一步问人。
- `viral-patterns.md` 第 3 条仍写「抖音精确互动数读不到，DOM 只有『1.2w』」，与 G94 定下的 `data-collection.md` / `ops-review/SKILL.md` / `ops-benchmark-analysis/SKILL.md` 的「进单条作品页读 `aweme/detail` 拿精确值」矛盾。
- App 建的 `sino-auto-run`（10:30）prompt 指向 `ops-pipeline` 的「无人值守完整一轮」一节，但该文件实际标题是「完整一轮怎么走」，Agent 按 prompt 找不到章节；根 `CLAUDE.md` 只记录了 `sino-daily-review` / `sino-comment-scan`，没提这条任务。

**落点**：
- `agent-templates/sino/.claude/skills/ops-pipeline/SKILL.md`：`conclusion` 注记与「无人值守完整一轮」第 2 步改为「`autoRun` 蕴含形态授权，不用另开『允许 Agent 自动定形态』；被 store 拒了就说明两个开关都没开」；章节标题 `#### 完整一轮怎么走` → `#### 无人值守完整一轮`（对齐 App cron prompt）。
- `agent-templates/sino/.claude/skills/ops-benchmark-analysis/references/viral-patterns.md`：第 3 条改为「抖音主页 DOM 只有约数『1.2w』；要精确值就进单条作品页读页面自己取回的 `aweme/detail`（要登录态，见 `data-collection.md`）」。
- `agent-templates/sino/CLAUDE.md`：定时任务段补 `sino-auto-run`（autoRun 打开时 App 建，每天 10:30，prompt 指向「无人值守完整一轮」）。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G96 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 227/227 通过。

**残留**：无。

### G97 · 根 CLAUDE CLI 速查表缺漏 / 形态授权 G96 残留两条裁决 ✅ 已闭合（2026-12-20）

**用户原话**：G97-1「按 CLI 源码补全表格（推荐）」、G97-2「全量清扫残留 4 处（推荐）」。

**为什么**：
- 根 `CLAUDE.md` 的「CLI 速查 —— 照抄，不要凭印象拼 flag」表头承诺「表里没有的 flag 就是不存在」「接口事实以本表为准；两边对不上就报出来」，但对照 `src/cli/hamuna.ts::OPS_FIELDS`：整张表没有 `hit` 这一行（`ops add hit` 在 `ops-benchmark-analysis` 与 `05-OPS` 里高频使用），`topic` 缺 `--sku-id`、`asset` 缺 `--prediction` / `--prediction-file`、`review` 缺 `--prediction-verdict`、`sku` 缺 `--text-files` —— Agent 照表执行会把这些真实存在的接口判成「不存在」或自己编 flag。
- G96 拍板「`autoRun` 蕴含形态授权」后只改了 `05-OPS.md` 与 `ops-pipeline/SKILL.md`；`ops-produce/SKILL.md` 同文件 92-94 行已写 autoRun 也放行，131 行与 135 行门禁却仍写「没开『允许 Agent 自动定形态』→ 这条先别做」，根 `CLAUDE.md` 83 行与 240 行也只提「允许 Agent 自动定形态」。autoRun 打开时 `ops-produce` 会停在门禁问人，与整条无人值守链矛盾。

**落点**：
- `agent-templates/sino/CLAUDE.md`：CLI 速查表新增 `hit` 行（必填 `--platform` / `--work-url` / `--benchmark-id`，其余 `--title` / `--published-at` / `--likes` / `--saves` / `--comments` / `--deconstruction(-file)` / `--copy-analysis(-file)` / `--style` / `--sampled-at`）；`topic` 行补 `--sku-id`，`asset` 行补 `--prediction` / `--prediction-file`，`review` 行补 `--prediction-verdict`（`hit` / `partial` / `miss`），`sku` 行补 `--text-files`（重复）；`topic` 行与形态段（240 行）改为「允许 Agent 自动定形态」或「自动运营」（`settings.autoRun`，蕴含形态授权）两者任一开即放行。
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md`：131 行「改形态要授权」与 135 行门禁改为「允许 Agent 自动定形态」或「自动运营」（后者蕴含形态授权）任一开即放行，与同文件 92-94 行、`05-OPS.md` 一致。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G97 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 230/230 通过。

**残留**：无。

### G98 · 形态授权 G97 残留两处 / 老记录无 form 三条裁决 ✅ 已闭合（2026-12-20）

**用户原话**：G98-1「按 G97 口径改（推荐）」、G98-2「对齐 ops-produce 137（推荐）」、G98-3「05-OPS 加老记录例外（推荐）」。

**为什么**：
- G97 只改了 `ops-produce/SKILL.md` 与根 `CLAUDE.md` 的形态授权残留，漏了 `ops-pipeline/SKILL.md:206`（制作门槛「不自己改 `form/formAspect`」——同文件 130 / 335 行已写 autoRun 蕴含形态授权，门槛句会让 Agent 在自动档下也拒绝定形态）与 `ops-produce/references/generation-channels.md:66`（画幅门禁「`formAspect` 为空 → 停，报人『先在面板上选画幅』。视频类形态也不许自己定画幅」——与 ops-produce 137 行「有授权时同样自己定」矛盾）。
- `05-OPS.md:65` 写「形态没定 = 不开工。`form` 是空的就停下来问，别自己挑一档」，`ops-schedule/SKILL.md:40-42` 却写老记录（选题空 `form`）「按素材实际有什么推 —— 有视频就是视频，有封面配图就是图文…推完交接里说一句」。同一个 `topic.form` 为空的对象两套指令：排期阶段读到 05-OPS 会停下问人，读到 ops-schedule 会按素材推，两条路都能被 Agent 挑着走。

**落点**：
- `agent-templates/sino/.claude/skills/ops-pipeline/SKILL.md:206`：制作门槛改为「形态/画幅未定不调付费生成；不伪造完成；未授权时不自己改 `form/formAspect`（开了「允许 Agent 自动定形态」或「自动运营」才放行，见 `05-OPS.md`）」。
- `agent-templates/sino/.claude/skills/ops-produce/references/generation-channels.md:66`：画幅门禁改为「没开「允许 Agent 自动定形态」/「自动运营」时停下报人「先在面板上选画幅」；开了授权就自己按题材定并写回（同 `ops-produce` 顶栏）。视频类形态同样适用」。
- `agent-templates/sino/.claude/rules/05-OPS.md:65`：「形态没定 = 不开工」补**老记录例外**（`form` 空但素材已经是 `produced`）：排期按素材实际有什么推，并在交接里写明「按素材内容判定为 X」（见 `ops-schedule`）；未开工的 topic `form` 空仍停下问人。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G98 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 233/233 通过。

**残留**：无。

### G99 · fresh 规则读侧口径 / 形态绝对化残留 / 漏斗「后三段」算术三条裁决 ✅ 已闭合（2026-12-20）

**用户原话**：G99-1「改 ops-topic 措辞对齐（推荐）」、G99-2「两处全对齐 G97（推荐）」、G99-3「四处全改为后两段（推荐）」。

**为什么**：
- `ops-topic/SKILL.md:81` 把 `active` + `fresh` 写成「**硬约束**。选题的 `--note` 可以写『依据 rule-xxx』」，但 `05-OPS.md:428` 写 fresh「能，但它是上一轮的结论，这轮数据还没对过」，`ops-review/SKILL.md:500` 更写 fresh 要「当**假设**用：这轮的数据要再对一遍，对上了才继续当依据」。同一条规则在选题侧被当成硬约束直接引用、在复盘侧只是待核对假设，Agent 两边读到的强度相反。
- G97/G98 清扫形态授权残留后仍剩两处绝对化：`ops-schedule/SKILL.md:36`「形态是人的，不是我改的」、`05-OPS.md:44`「**用哪一档由人定**，不由素材够不够决定」——都没带「缺省」前提，与同文件 56-59 行「`autoRun` 蕴含 `agentMaySetForm`」矛盾（授权后 Agent 按题材商业性定档，不该再说「由人定」）。
- `ops-review` 漏斗交叉判据的四段是 曝光 / 点击率 / 完播率 / 互动率；没有曝光时前两段（曝光 + 点击率）都判不了，只剩完播率 / 互动率两段，但 `ops-review/SKILL.md:665`、`references/platform-metrics.md:250`、`references/scoring-and-benchmarks.md:60/236` 四处都写「后三段」（前面那两段 + 后三段 = 5 段）。

**落点**：
- `agent-templates/sino/.claude/skills/ops-topic/SKILL.md:81`：`active` + `fresh` 改为「**可当依据**（上一轮已验证；写进 `--note` 标『依据 rule-xxx』，本轮复盘再对一次）」，与 `05-OPS.md` / `ops-review` 对齐。
- `agent-templates/sino/.claude/skills/ops-schedule/SKILL.md:36`：改为「形态变更要人拍板：形态授权只用于开工时定形态，不用于追溯改已做好的素材」；`agent-templates/sino/.claude/rules/05-OPS.md:44`：改为「**用哪一档缺省由人定（有授权时我按题材定），不由素材够不够决定**」。
- `agent-templates/sino/.claude/skills/ops-review/SKILL.md:665`、`references/platform-metrics.md:250`、`references/scoring-and-benchmarks.md:60/236`：「后三段（完播 / 互动）」→「后两段（完播率 / 互动率）」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G99 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 236/236 通过。

**残留**：无。

### G100 · 视频六维评分 / HEARTBEAT 到点窗口 / 需求门评论边界三条裁决 ✅ 已闭合（2026-12-20）

**用户原话**：G100-1「能看成片就评六维（推荐）」、G100-2「删掉 ±30 分钟窗口（推荐）」、G100-3「ops-topic 补排除口径（推荐）」。

**为什么**：
- `ops-review/SKILL.md:689` 与 `references/scoring-and-benchmarks.md:259` 写「视频素材评不了「视觉 / 排版」和「信息密度」（看不到成片）」，但同文件「月度横向体检」第 3 步要求给「我们最近 3 条 + 对标最近 3 条」按同一套六维打 1–10 分——抖音 / 快手 / 视频号 / B 站等对标全是视频作品，会直接撞上「视频这两维留空」；且 `05-OPS.md:76` 的 asset 有 `--video` 本地成片路径、对标拆解本身也会看公开作品页，成片并非看不到，旧口径会把本可评的维度一律判成留空。
- `HEARTBEAT.md:37` 心跳只发 `scheduledAt`「前后 30 分钟窗口」内的到点素材，超过 30 分钟只在 §2 当漏发提醒；而 `ops-pipeline/SKILL.md:155` P0 与 `ops-publish/SKILL.md` 选素材条件都是「`scheduledAt` 已过 / 已到」，无任何窗口限制。排期过点 31 分钟的素材，心跳按自己的窗口不发布，pipeline / publish 却判定该发，同一状态两条相反结论。
- `ops-topic/SKILL.md:205` 需求门通道 1 把「同类内容下的真实留言与问答」当用户原话来源、`:264` 七维「受众需求」写「评论问过」，都没排除对标号作品；但 `05-OPS.md:289-292` 明确「对标号作品下的公开评论可以读，只有一种用途：找意向客户」「说『想看 X / 怎么做的』的留言也不进选题」，`ops-topic/SKILL.md:134-135` 与 `:198` 也写了对标号作品下评论不进选题——「同类内容」很容易正好是对标号作品，两套口径会打架。

**落点**：
- `agent-templates/sino/.claude/skills/ops-review/SKILL.md:689` 与 `references/scoring-and-benchmarks.md:259`：改为「**视频素材能看成片就评全六维**：本地有 `--video` 成片路径，或对标作品能在公开页看片 / 抽帧，就照常评『视觉 / 排版』和『信息密度』；确实看不到成片才留空这两维，并把『视频素材无法评视觉排版』写进规则的 `--gap`」。
- `agent-templates/sino/HEARTBEAT.md:37`：改为「`scheduledAt <= now`，不设前后 30 分钟窗口 —— 超过 30 分钟照样算到点，与 `ops-pipeline` P0 / `ops-publish` 选素材条件一致」。
- `agent-templates/sino/.claude/skills/ops-topic/SKILL.md:205` 通道 1 补「**不含对标号作品下的评论**，那里只用于找获客线索，见 `05-OPS.md`」；`:264` 七维「受众需求」改为「评论问过（不含对标号作品下的评论）」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G100 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 239/239 通过。

**残留**：无。

### G101 · 形态/画幅授权残留 / 抖音图文分支执行指令 / pipeline 三道闸措辞三条裁决 ✅ 已闭合（2026-12-20）

**用户原话**：G101-1「补授权前提（推荐）」、G101-2「改成纯能力参考（推荐）」、G101-3「统一成『自审三道闸』（推荐）」。

**为什么**：
- G97/G98/G99 清扫过形态授权残留，但还漏了三处写死「人定」的地方：`model-capability-gate.md:51`「来自 `topic.formAspect`（人定）」、`ops-produce/SKILL.md:138`「画幅是人在面板上按这条内容定的」（上一行 137 行刚写「有授权时同样自己定」——同段自相矛盾）、`platform-profiles.md:114`「`form` 是人在每个 topic 上单独定的」。与 `05-OPS.md:30-59`（缺省人定，开了「允许 Agent 自动定形态」/「自动运营」就放行）冲突。
- `publish-douyin.md:19` 已注明平台固定形态禁止抖音图文、「本分支仅作平台能力参考，不再用于发布」，但同分支仍写「两条路都能到，**先试路 A**」「**必须一次传完**…最多 35 张」等操作指令，LLM 读起来像能照着发，而不是停用记录。
- `ops-pipeline/SKILL.md:337` 写「预览硬门在 `autoRun` 下由自审两道门 + 质量闸代点头」，而 `ops-produce/SKILL.md:167/173/283/437` 一律叫「自审三道闸」（合规关 + 去 AI 味门 + 综合质量闸），同一机制两种名字容易让 Agent 少跑一道门。

**落点**：
- `agent-templates/sino/.claude/skills/ops-produce/references/model-capability-gate.md:51`：画幅行改为「来自 `topic.formAspect`（缺省人定；开了「允许 Agent 自动定形态」/「自动运营」就按题材定，见 `05-OPS.md`）」。
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md:138`：改为「画幅缺省由人在面板上按这条内容定（开了「允许 Agent 自动定形态」/「自动运营」就由我按题材定，见 `05-OPS.md`），agent 不推断、不回退。
- `agent-templates/sino/.claude/skills/ops-produce/references/platform-profiles.md:114`：改为「`form` 是每个 topic 上单独定的（缺省人定，开了「允许 Agent 自动定形态」/「自动运营」就按题材定，见 `05-OPS.md`）」。
- `agent-templates/sino/.claude/skills/ops-publish/references/publish-douyin.md:19`「**先试路 A**」→「（实测记录，不作操作指引）」；`:28` 上传行改为「（图文分支已停用，以下为能力记录）图文编辑页只有一个 file input，最后一次 `change` 读整个 `FileList`，分几次传会重复上传…上传后页面显示『已添加 N 张图片』」；`:32` 封面小标题补「；图文分支已停用，仅作能力参考」。
- `agent-templates/sino/.claude/skills/ops-pipeline/SKILL.md:337`：「自审两道门 + 质量闸代点头」→「自审三道闸代点头」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G101 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 242/242 通过。

**残留**：无。

### G102 · 根 CLAUDE/cover-design 授权残留 / generation-channels 无人值守措辞 / 视频画幅示例三条裁决 ✅ 已闭合（2026-12-20）

**用户原话**：G102-A「补授权前提，与 G101 同口径（推荐）」、G102-B「加一句指回无人值守通则（推荐）」、G102-C「改写成 `>=<formAspect>`（推荐）」。

**为什么**：
- G101 改了三处形态/画幅授权前提，但根 `CLAUDE.md:240-242` 仍写「画幅只认人定的那一栏」、`:257` 写「人定的 `form` 和题材对不上」、`cover-design.md:72` 写「以人定的画幅和平台硬指标为准」——与 `05-OPS.md:30-59`（缺省人定，开了「允许 Agent 自动定形态」/「自动运营」就由 Agent 按题材定）冲突，也会让 Agent 在开了授权后仍以为画幅不能自己定。
- `generation-channels.md §0`（`:30`「判不出来就问人」、`:45`「停下报人」、`:93-97`「看得商用 → 停下报人」「看不出来 → 问人」「拿不准又联系不上人 → 停在 plan 阶段报人」）只覆盖了有人交互场景；而 `ops-produce/SKILL.md`「无人值守」通则明确：所有「问人 / 等确认 / 停下报人」只适用于有人交互的会话，无人值守定不了也做不了的把这条停在 `draft`、把卡点写进当天 memory 与轮次汇报，继续别的活。两处措辞打架（「停在 plan 阶段」vs「停在 draft」）。
- `generation-channels.md:317` 视频提交示例写 `--param "<该模型 params 里 open:true 的画幅参数>=9:16"`，而紧接的图片示例写 `>=<formAspect>`，§0.1 也写「画幅只从 `topic.formAspect` 映射，不新增任何推断」。示例被照抄会把视频画幅写死 9:16。

**落点**：
- `agent-templates/sino/CLAUDE.md:240-242`：「画幅只认人定的那一栏」→「画幅缺省只认人定的那一栏」，「之后我能自己写」→「之后我能自己写，画幅也按题材定」。
- `agent-templates/sino/CLAUDE.md:257`：「人定的 `form` 和题材对不上」→「定下的 `form`（人定的，或开了授权后我按题材定的）和题材对不上」。
- `agent-templates/sino/.claude/skills/ops-benchmark-analysis/references/cover-design.md:72`：「以人定的画幅和平台硬指标为准」→「以 `topic.formAspect` 和平台硬指标为准（画幅缺省人定，开了「允许 Agent 自动定形态」/「自动运营」就按题材定，见 `05-OPS.md`）」。
- `agent-templates/sino/.claude/skills/ops-produce/references/generation-channels.md` §0 末尾补「**无人值守轮次按 `ops-produce` 的「通则」处理**：没有人可问，「问人 / 停下报人」只适用于有人交互的会话；定不了也做不了的把这条停在 `draft`、把卡点写进当天 memory 与轮次汇报，继续本轮其它活。」
- `agent-templates/sino/.claude/skills/ops-produce/references/generation-channels.md:317`：视频示例画幅参数值 `>=9:16` → `>=<formAspect>`。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G102 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 245/245 通过。

**残留**：无。

### G103 · unverified 复盘理由 / 实拍通道授权前提 / autoRun 与平台自动发布审批闸三条裁决 ✅ 已闭合（2026-12-20）

**用户原话**：G103-1「更正括号里的理由（推荐）」、G103-2「补授权前提 + 无人值守口径（推荐）」、G103-3「文档补前提（推荐）」。

**为什么**：
- `wechat-mp-publish.md:95` 把 `unverified` 写成「会把这条挡在复盘队列外并阻止有人继续发」。复盘队列的判据是 `publishedAt`（`ops-publish/SKILL.md:564`「没有 `publishedAt` 的素材不会进复盘队列」），而 `ops-review/SKILL.md:74` 明确「`unverified` 的也复盘 —— 提交过就在跑数据」、`:92` 写复盘对象是「有 `published` / `unverified` 素材的 run」。真正的风险是反过来的：草稿还没群发就写 `unverified` + 时间，会按它推 +24h/72h/7d 被当成已发去采样；且 `05-OPS.md:129` 规定 `unverified` 不许回退成 `ready` 重发。错误理由会让 Agent 误判「unverified 不进复盘」。
- `video-decomposition.md:201` 通道映射对 `live_action` / `film_footage` 写「**停下问人** / 这一步人定，别自己挑」，`video-template.md:44/93` 写「需人定」，都没有授权前提：`05-OPS.md:44-46` 是「缺省由人定（有授权时我按题材定）」，开了「允许 Agent 自动定形态」或「自动运营」就该按题材 / 商业性自己定；无人值守轮次更不能停下问人（`ops-produce/SKILL.md` 通则）。
- 自动档（`ops-pipeline/SKILL.md:310`）、无人值守完整一轮、`HEARTBEAT.md:35`、`ops-schedule/SKILL.md:85` 都把 `autoRun` 写成「事先授权、不需要人确认、一路做到 publish，中间不停下来问」。但 `browser publish` 的审批闸只看设置页该平台的「允许自动发布」（`05-OPS.md:160`、`ops-publish/SKILL.md:302`），代码在 `agent-session.ts:4505-4519`：`isAutoPublishGranted(loadAdminConfig().socialAccounts, platform)` 为真才 allow，否则 `promptUser`；`autoRun` 只放开 `browser-api.ts` 的 `userWatching` 闸。CLI 没有读取该授权的入口（`src/cli/hamuna.ts` 无 `autoPublish`），Agent 自己查不到；没开时无人值守会弹审批没人点、卡到超时。

**落点**：
- `agent-templates/sino/.claude/skills/ops-publish/references/wechat-mp-publish.md:95`：括号理由改为「它的语义是「可能已经发出去了」：带 `publishedAt` 会按它推复盘时点、进复盘队列，草稿还没群发就被采样；而且 `unverified` 不许回退成 `ready` 重发，见 `05-OPS.md` 状态机」。
- `agent-templates/sino/.claude/skills/ops-benchmark-analysis/references/video-decomposition.md:201`：`live_action` / `film_footage` 列改为「缺省**停下问人**；有授权时我定」，理由列补「有形态授权时我按题材 / 商业性选 `video_aigc` 或 `video_clip` 并记理由；无人值守不停下，照通则定不了就停在 `draft` + 写 memory」。
- `agent-templates/sino/.claude/skills/ops-benchmark-analysis/references/video-template.md:44`：「需人定」→「需人定（仅未授权时）」，补「授权前提见 05-OPS.md」；`:93` 改「`live_action` / `film_footage` 未授权时写「需人定」，有形态授权时按题材 / 商业性定并写理由」。
- `agent-templates/sino/.claude/skills/ops-pipeline/SKILL.md:312`（自动档开头）：补引用块「`autoRun` 不等于平台自动发布授权……设置页给这个平台开了「允许自动发布」才不弹确认（我读不到这个开关，CLI 没有入口）。没开时无人值守没人点审批，卡到超时 —— 撞上就停下，把「请到设置页给 <平台> 打开『允许自动发布』」写进当天 memory 和轮次汇报，不重试、不用 `click` 绕过」。
- `agent-templates/sino/HEARTBEAT.md:37`（「以下在已放行时执行」下）：补同口径引用块。
- `agent-templates/sino/.claude/skills/ops-schedule/SKILL.md:85`：「`autoRun` 已开」那条括号内补「**平台审批闸不归它管** —— 设置页该平台还要开「允许自动发布」，否则到点弹审批没人点、卡到超时，见 `ops-publish`「点发布」」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G103 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 248/248 通过。

**残留**：无（CLI 没有读取平台「允许自动发布」授权是否要补入口，属产品功能缺口，不在本轮文档口径范围）。

### G104 · in_draft_box 升 published 自相矛盾 / ops-topic 无人值守缺口 / autoRun 审批闸残留主入口三条裁决 ✅ 已闭合（2026-12-20）

**用户原话**：G104-1「改成「群发前不许写」（推荐）」、G104-2「补无人值守分支 + 指回通则（推荐）」、G104-3「补齐所有主入口（推荐）」。

**为什么**：
- `05-OPS.md:114` 写「不许从 `in_draft_box` 直接写 `published`（没有作品 id 本来就过不了校验）」，紧邻的 :113 又写「本人群发后回读已发表列表：读到作品 id → `published --platform-work-id`」；`wechat-mp-publish.md:105-110`、`ops-publish/SKILL.md:423` 同样要求群发后从 `in_draft_box` 升 `published`。store（`ops_store.rs:2530-2535`）对 published 只校验 `platform_work_id` 非空，并不禁止 `in_draft_box → published`。真正禁止的是「本人群发前」写 —— 那时没作品 id，且 `unverified` 带 `publishedAt` 会提前进复盘队列。
- `ops-topic/SKILL.md:147`「SKU 为空或没有文本 / 图片时，说明缺口并问人」、`:214`「把方向标「未取证」，这一轮产出零选题并停下报人」、`candidate-batch.md:56` 同口径，都没区分有人交互与无人值守，也没引用通则；而 `ops-pipeline/SKILL.md:334-342` 无人值守完整一轮里会跑 `ops-signal → ops-topic` 且「中间不停下来问」，`ops-produce/SKILL.md:177` 通则规定所有「问人 / 停下报人」只适用于有人交互的会话（无人值守停在 `draft`、卡点写当天 memory 与轮次汇报）。`ops-topic:86` 本身已承认无人值守轮次存在，属遗漏不是有意。
- G103-3 只在 ops-pipeline 自动档、HEARTBEAT、ops-schedule 补了「`autoRun` 不等于平台自动发布授权」，但最先被读到的根 `CLAUDE.md`（排到未来 / 自动运营任务 / 会话开始第 5 条 / 红线）、`ops-pipeline` P0 表与 Publish 门槛 / 进 / 硬门槛 / 调度表 / 不要做、`ops-publish`「唯一例外」段与四道闸第 4 条仍写「开 `autoRun` 就能无人值守发 / 一路做到 publish」，没提 `browser publish` 的平台「允许自动发布」审批闸（`agent-session.ts:4509`，CLI 读不到该授权）。

**落点**：
- `agent-templates/sino/.claude/rules/05-OPS.md:114`：改为「**不许在本人群发之前写 `published`**（没有作品 id，store 会拒）**或 `unverified`**（带 `publishedAt` 会按它推复盘时点、提前进复盘队列）；本人群发后回读已发表列表，带着作品 id 才能升 `published`（见上一条）。也不许回退成 `ready` 重做」。
- `agent-templates/sino/.claude/skills/ops-topic/SKILL.md:147`：SKU 缺口句后补「无人值守轮次照 `ops-produce` 的「通则」处理：没有人可问，不等回答，把缺口写进当天 memory 与轮次汇报，这一轮不凑题。」；`:215` 取证通道不可用句后补「无人值守轮次照 `ops-produce` 的「通则」处理 —— 没有人可问，不等回答，把卡点写进当天 memory 与轮次汇报、run 记 `blockedOn`。」。
- `agent-templates/sino/.claude/skills/ops-topic/references/candidate-batch.md:56`：补「（无人值守轮次照 `ops-produce` 的「通则」：不等回答，卡点写当天 memory 与轮次汇报、run 记 `blockedOn`）」。
- `agent-templates/sino/CLAUDE.md:270-275 / :295 / :311-312 / :319-322`：排到未来、自动运营任务、会话开始第 5 条、红线四处补「`autoRun` 只放行「有人在看」/不放开平台审批闸，设置页该平台还要开「允许自动发布」（我读不到），卡审批就停下写 memory 报人」。
- `agent-templates/sino/.claude/skills/ops-pipeline/SKILL.md:155 / :214 / :219 / :226 / :253 / :389`：P0 表、排期门槛、Publish 进条件、硬门槛、调度表、不要做六处补平台「允许自动发布」审批闸前提。
- `agent-templates/sino/.claude/skills/ops-publish/SKILL.md:51-58 / :308`：「唯一例外」段补「平台审批闸也不归它管……不重试、不用 `click` 绕过」；四道闸第 4 条补「第 1 条审批闸不归 `autoRun` 管」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G104 describe（3 个用例），并同步 G82 / G83 三条被有意改写的旧断言；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 251/251 通过。

**残留**：无。

### G105 · 爆款窗口口径 / 月度体检分母 / 形态授权问人无人值守三条裁决 ✅ 已闭合（2026-12-20）

**用户原话**：G105-1「viral-patterns 改限定语（推荐）」、G105-2「统一改成近 30 天（推荐）」、G105-3「两处都补无人值守口径（推荐）」。

**为什么**：
- `viral-patterns.md:33` 写「「近期」全项目只有一个口径：近 30 天……这个口径只定义在这里，其它文件引用它」，但 `ops-review/SKILL.md:328` 的评论扫描采样窗口是面板设置 `commentScan.windowDays`（1–90 天，明写「不要写死 30 / 5 / 20」），`:342-346` 又自称和 viral-patterns 是「同一个判据，两边口径必须一致」—— 同一判据两套窗口说法，Agent 读到哪句算哪句。
- `ops-review/SKILL.md:730` 月度横向体检表四项（爆款率 / 扑街率 / 中位点赞 / 发布频率）分母全写「近 30 条」，而 viral-patterns 定义的窗口是「近 30 天（不足 10 篇放宽 90 天，注明窗口）」—— 同段又写「爆款判定同 viral-patterns 第一节」，口径自相矛盾。
- `05-OPS.md:63-65` 与 `ops-produce/SKILL.md:88-96` 形态授权段写「被拒就停下问人 / 判不准照样问人 / 形态空就停下来问」，但 `ops-produce/SKILL.md:177` 的无人值守通则说所有「问人 / 等确认 / 停下报人」只适用有人交互会话，`autoRun` 下没人可问 —— 两处缺无人值守分支。

**落点**：
- `agent-templates/sino/.claude/skills/ops-benchmark-analysis/references/viral-patterns.md:33`：改为「**对标分析的「近期」只有这一个默认口径：近 30 天。**……**唯一例外是评论扫描的采样窗口**：那由面板设置 `commentScan.windowDays`（1–90 天）决定（见 `ops-review` 评论扫描一节），判据（3 倍中位数）同一个，但窗口读配置、不写死 30 天。」
- `agent-templates/sino/.claude/skills/ops-review/SKILL.md:342-346`：补「判据同一个，但采样窗口读面板 `commentScan.windowDays`（1–90 天，见上表），不写死 30 天 —— 对标拆号的默认 30 天窗口是另一处口径（`viral-patterns.md` 第一节）。」
- `agent-templates/sino/.claude/skills/ops-review/SKILL.md:730`：月度体检表四项改为「近 30 天……（不足 10 条放宽到 90 天并注明窗口，同 `viral-patterns.md` 第一节）」。
- `agent-templates/sino/.claude/rules/05-OPS.md:66`：形态段后补「**无人值守轮次（`autoRun` 开着）没有人可问**：照 `ops-produce` 的「无人值守」通则处理 —— 被拒 / 判不准 / 形态空都停在 `draft`，卡点写进当天 memory 与轮次汇报，继续本轮其它活，不等回答。」
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md:96`：形态授权段后补同口径（照本 skill 后面「无人值守」的通则处理）。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G105 describe（3 个用例），并同步 G90 一条被有意改写的旧断言（「近 30 条点赞的中位数」→「近 30 天点赞的中位数（窗口同上）」）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 254/254 通过。

**残留**：无。

### G106 · 爆款-平销比窗口 / rule confidence 类型 / 付费闸无人值守三条裁决 ✅ 已闭合（2026-12-20）

**用户原话**：G106-1「统一改成近 30 天（推荐）」、G106-2「rule 写数字，档案注明（推荐）」、G106-3「四处都补（推荐）」。

**为什么**：
- `launch-standard.md:142` 写「爆款-平销比（最近 30 条作品点赞分布）」、`:150`「30 条里残销 25 条以上」，`launch-stages.md:72`「看最近 30 条的爆款-平销比」；同一句里的爆款判据是「近 30 天点赞中位数的 3 倍」，而 viral-patterns 定义窗口是「近 30 天（不足 10 篇放宽 90 天）」—— 分母窗口两套说法，G105-2 只修了 ops-review:730。
- `wechat-style-distill.md:15` 说「同一账号块 ≥3 篇才可写成 `confidence: "medium"` 的 `rule`」，但 `05-OPS.md:404` 规定 `confidence` 是 0–1 数字，同文件 :140 的 rule 命令写的是 `--confidence 0.5` —— 照 :15 写字符串会撞 CLI 字段口径。
- `ops-produce/SKILL.md:391` 与 `generation-channels.md:364`「重提可能双扣积分，超过一次必须等人看过 --note 再说」、`platform-profiles.md:36`「判不准商业性 → 停下问人」、`ops-produce/SKILL.md:53` 与 `launch-stages.md:61`「超时长上限先问人」都没有 `autoRun` 无人值守分支（G105-3 只补了形态授权两处）。

**落点**：
- `agent-templates/sino/.claude/skills/ops-direction/references/launch-standard.md:142 / :150`：标题改「（近 30 天作品点赞分布；不足 10 篇放宽到 90 天并注明窗口，同 `viral-patterns.md` 第一节）」；表里「30 条里残销 25 条以上」改「近 30 天里残销 25 条以上」。
- `agent-templates/sino/.claude/skills/ops-direction/references/launch-stages.md:72`：改「看近 30 天（不足 10 篇放宽 90 天并注明窗口）的爆款-平销比」。
- `agent-templates/sino/.claude/skills/ops-benchmark-analysis/references/wechat-style-distill.md:15`：改「同一账号块 ≥3 篇才可写成 `--confidence 0.5` 的 `rule`（rule 的 `confidence` 按 `05-OPS.md` 数字口径 0–1，档案 JSON 里的 `"low"` / `"medium"` 只是档案字段，不是 rule 字段）」。
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md:53`：超时长上限句补「（无人值守轮次照「无人值守」通则按上限做，写明理由）」；`launch-stages.md:61` 同补「（无人值守轮次没有人可问，按上限做）」。
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md:392`：重试句补「**无人值守轮次没有人可看**：不重试，写 `failed`，把「已重提一次、卡在双扣积分闸」写进当天 memory 与轮次汇报。」；`generation-channels.md:365` 同口径。
- `agent-templates/sino/.claude/skills/ops-produce/references/platform-profiles.md:36`：补「无人值守轮次照 `generation-channels.md` §〇 的通则处理：没有人可问，停在 `draft` 并把卡点写进当天 memory 与轮次汇报。」
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G106 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 257/257 通过。

**残留**：无。

### G107 · topic 点头 / 合规 3 轮 / 发布与能力硬闸无人值守三条裁决 ✅ 已闭合（2026-12-20）

**用户原话**：G107-1「补无人值守分支（推荐）」、G107-2「补无人值守分支（推荐）」、G107-3「四处都补（推荐）」。

**为什么**：
- `ops-topic/SKILL.md:369`「提给用户……用户点头后进 `ops-produce`」是整份 skill 里唯一没写无人值守分支的出口（:147 / :214 已照 `ops-produce` 通则处理）；`ops-pipeline`「无人值守完整一轮」第 2–3 步却是「出候选、选一条、落 `topic`」直接进 `ops-produce`，自动档开着时两处对不上。
- `compliance-gate.md:35` 写「3 轮还不过 → 停，报人，三个选项由人来定，不自作主张」，无人值守轮次没有人可定；而 `ops-pipeline` 自动档要求一路做到发布，撞上合规上限会卡在「等人」上。
- 发布/能力硬闸四处仍只写「报人 / 等用户纠偏」：`ops-publish/SKILL.md:153`（发布页走不通等用户纠偏）、`wechat-mp-publish.md:34`（走不通就报人）、`wechat-mp-publish.md:44`（已发表列表已有就停下报人）、`model-capability-gate.md:11`（能力读不到或自相矛盾报人）。无人值守轮次没有人可纠偏/可问，缺 `autoRun` 分支。

**落点**：
- `agent-templates/sino/.claude/skills/ops-topic/SKILL.md:371`：「提给用户」节补「**无人值守轮次（`autoRun` 开着）没有人可点头**：照 `ops-pipeline`「无人值守」的授权档位办 —— 自动档落完 `topic` 直接交 `ops-produce`，中间不停下来问；开关没开（保守档）只把选题和判断写进轮次汇报，不进制作。」
- `agent-templates/sino/.claude/skills/ops-produce/references/compliance-gate.md:37`：自改循环第 4 步后补「**无人值守轮次（`autoRun` 开着）没有人可定三个选项**：照 `ops-produce` 的「无人值守」通则处理 —— 停在 `draft`，把三样东西和下面三个选项写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不自行选（换形态始终要人点头）。」
- `agent-templates/sino/.claude/skills/ops-publish/SKILL.md:155-157`：走不通句后补「**无人值守轮次（`autoRun` 开着）没有人可纠偏**：照 `ops-produce` 的「无人值守」通则处理 —— 停下，把卡点写进当天 memory 与轮次汇报，不改状态、不重试、不绕路（不用 `click` 硬点、不拼 URL）。」
- `agent-templates/sino/.claude/skills/ops-publish/references/wechat-mp-publish.md:34`：补「（无人值守轮次没有人可纠偏：停下，把卡点写进当天 memory 与轮次汇报，不改状态、不重试）」；`:43-44` 两条查重报人句各补无人值守分支（停下、写 memory 与轮次汇报、不改状态、不新建）。
- `agent-templates/sino/.claude/skills/ops-produce/references/model-capability-gate.md:11`：补「（无人值守轮次没有人可问：照 `ops-produce` 的「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 memory 与轮次汇报）」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G107 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 260/260 通过。

**残留**：无。

### G108 · 三道闸顺序 / 图文漏合规关 / 合规第二跑落点三条裁决 ✅ 已闭合（2026-12-20）

**用户原话**：G108-1「合规 → AI 味 → 质量（推荐）」、G108-2「两处都补合规关（推荐）」、G108-3「落到 ops-publish 第 6 步（推荐）」。

**为什么**：
- 三道闸顺序两处相反：`quality-gate.md:3-6` 写「合规关跑在**这一关之前**」「去 AI 味门过了之后过这一关」，`ops-produce/SKILL.md:168` 也写「合规关 + 去 AI 味门 + 综合质量闸」；但 `SKILL.md:280-281`（video_aigc 第 4 步）写成「`ai-flavor-gate.md` + `quality-gate.md` + 合规关」，`:323-326`（video_clip 第 4-5 步）把合规关拆到第 5 步放在质量闸之后。
- `image_text` 第 2 步（`:233`）与 `text_only` 第 3 步（`:259`）只写「过质量闸」，漏了合规关；而 `SKILL.md:168` 与 `compliance-gate.md:20` 要求所有形态在 plan 确认前过合规关。
- 合规关第二跑时机对不上：`SKILL.md:191` 写「发布前（成品在手，`ready` 之前）」，但 `ops-produce` 的 `ready` 前自检（`:416-430`）没列合规关，实际执行写在 `ops-publish` 第 6 步（`:235`，补画面本身 + content-guard）。

**落点**：
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md:279-282`：video_aigc 第 4 步改为「**过三道闸并写 plan**」，按「合规关 → 去 AI 味门 → 综合质量闸」顺序写（先过合规关 → ai-flavor → quality-gate）。
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md:324-327`：video_clip 第 4 步合并原第 5 步合规关，同顺序写；原第 6/7 步顺延为第 5/6 步。
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md:233`：image_text 第 2 步改为「**文案先过三道闸，再动图**」，先过合规关（文字部分先审）→ ai-flavor → quality-gate。
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md:259`：text_only 第 3 步改为「过三道闸：按「合规关 → 去 AI 味门 → 综合质量闸」的顺序…」。
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md:191`：合规关第二跑时机改为「**发布前**（成品在手，发布时由 `ops-publish` 第 6 步跑）」。
- `agent-templates/sino/.claude/skills/ops-produce/references/compliance-gate.md:21`：同口径补「（成品已经在手，`ops-publish` 第 6 步跑）」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G108 describe（3 个用例），并同步旧断言「文案先过质量闸，再动图」→「文案先过三道闸，再动图」；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 263/263 通过。

**残留**：无。

### G109 · pipeline 选题门槛 / 短剧目标时长冲突 / 制作硬闸无人值守三条裁决 ✅ 已闭合（2026-12-20）

**用户原话**：G109-1「四处都补自动档分支（推荐）」、G109-2「停在 draft 写汇报（推荐）」、G109-3「两处都补（推荐）」。

**为什么**：
- `ops-pipeline/SKILL.md:198`（阶段契约 3. Topic「用户点头后才进入制作」）、`:203`（4. Produce「进：用户确认的 topic」）、`:244`（状态表「用户确认进入制作」）、`:252`（用户检查点「选题：人选了才做」）四处都写「人点头才做」；但同文件「自动档」写「出候选、选一条、落 `topic`」直接交 `ops-produce`，G107 也已把 `ops-topic` 改成同口径，pipeline 自身契约没跟上。
- `script-writing-studio/references/00-short-drama-workflow.md:146` 写「目标时长与起号期上限冲突时先报人决定目标时长 / 切分，不静默砍剧情」，没写无人值守分支；同文件 `:129` 却写「无人值守时不能停在等人回答」，同文件自相矛盾。
- `ops-produce/SKILL.md:292`（媒体中心没连就停下报人，不换通道）与 `:307`（要自己配口播就报人「模型没出音轨，且没有混音通道」）没写无人值守分支，而同节第 7 步（`:301-303`）已写「有人时报人，无人值守停在这条 `draft` 写进 memory 与汇报」。

**落点**：
- `agent-templates/sino/.claude/skills/ops-pipeline/SKILL.md:198`：门槛补「有人交互时用户点头后才进入制作；`autoRun` 开着（自动档）由主控按 `ops-topic` 选一条落 `topic` 直接交 `ops-produce`，中间不停下来问。」
- `agent-templates/sino/.claude/skills/ops-pipeline/SKILL.md:203`：Produce 进补「（`autoRun` 开着时含主控在自动档落下的 `topic`）」。
- `agent-templates/sino/.claude/skills/ops-pipeline/SKILL.md:244`：状态表 Topic 行补「有人交互时用户确认进入制作，`autoRun` 开着时主控按 `ops-topic` 落 `topic` 直接进制作」。
- `agent-templates/sino/.claude/skills/ops-pipeline/SKILL.md:252`：用户检查点选题行补自动档分支。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/00-short-drama-workflow.md:146`：补「（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把冲突写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不静默砍剧情、不等回答）」。
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md:292`：补「（无人值守轮次没有人可问：照上文「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不换通道）」；`:307` 补「（…停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不假装已经合成了）」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G109 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 266/266 通过。

**残留**：无。

### G110 · 复盘无人值守 / 图文真实视频停 draft / 粉丝数读不到无人值守三条裁决 ✅ 已闭合（2026-12-20）

**用户原话**：G110-1「两处都补无人值守分支（推荐）」、G110-2「停在 draft 写汇报（推荐）」、G110-3「四处都补（推荐）」。

**为什么**：
- `ops-review/SKILL.md` 挂在每天 10:00 的 `sino-daily-review` 定时任务上（`:22`），正是无人值守场景，但 `:207`「读得到就自己读，读不到再问用户要」与 `:226`「读不到就问 —— 请用户给截图 / 数字」都没写无人值守分支 —— 定时任务里执行到这一步只能干等人。
- `ops-produce/SKILL.md:248`「需要真实视频展示的，图文做不了，停下报人并给出拍摄方法」没写无人值守分支，而同节 `:247` 刚写「AIGC 补无字底图，不停」，`ops-produce:178-180` 的「无人值守」通则也要求无人值守不能停下来等人。
- 粉丝数读不到时「问用户一个数」在四处重复（`ops-benchmark/SKILL.md:38`、`ops-direction/SKILL.md:115`、`ops-direction/references/launch-stages.md:23`、`ops-direction/references/launch-standard.md:113`），都没写无人值守分支；而 `ops-benchmark/SKILL.md:58-59` 已有无人值守先例（不写 `agent` 候选，写进 `conclusion`，下一轮有人时再提请点头）。

**落点**：
- `agent-templates/sino/.claude/skills/ops-review/SKILL.md:207`：补「（无人值守轮次没有人可问：不编数据，把「哪条素材哪项数据读不到」留空并写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不等回答；有数据的照常录）」。
- `agent-templates/sino/.claude/skills/ops-review/SKILL.md:226`：同口径补在「读不到就问 —— 请用户给截图 / 数字」之后（无句号列表项）。
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md:248`：补「（拍什么、多长、什么画幅；无人值守轮次没有人可问：照上文「无人值守」通则处理 —— 停在 `draft`，把「需要真实视频展示、图文做不了」与拍摄方法写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不等回答）」。
- `agent-templates/sino/.claude/skills/ops-benchmark/SKILL.md:38`：补「（无人值守轮次没有人可问：不估、不拿 `metrics.followers` 顶替，把「读不到当前粉丝数」写进 `conclusion` 与当天 `memory/YYYY-MM-DD.md`、轮次汇报，下一轮有人时再问）」。
- `agent-templates/sino/.claude/skills/ops-direction/SKILL.md:115`：补「（无人值守轮次没有人可问：不估、不拿 `metrics.followers` 顶替，把「读不到当前粉丝数」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再问）」。
- `agent-templates/sino/.claude/skills/ops-direction/references/launch-stages.md:23`：同口径补在「别自己估」之后。
- `agent-templates/sino/.claude/skills/ops-direction/references/launch-standard.md:114`：同口径补在「没有 F 不跑 `bench-find`」之后。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G110 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 269/269 通过。

**残留**：无。

### G111 · generation-channels 总则 / model-capability-gate 逐处补 / 对标侧报人三条裁决 ✅ 已闭合（2026-12-20）

**用户原话**：G111-1「顶部总则 + 两处逐句（推荐）」、G111-2「逐处补全（推荐）」、G111-3「四处都补（推荐）」。

**为什么**：
- `ops-produce/references/generation-channels.md` 约 10 处「停下报人 / 问人」（:30 商业性判不出、:33 form 与题材冲突、:40 媒体中心没连、:54 huashu skill 不在、:66 formAspect 空、:93/:96/:97 商业性、:105/:164 清单没贴题的语法卡、:174 媒体中心没连）缺无人值守分支；`:40` / `:174` 与 `ops-produce/SKILL.md:292` 是同一句「媒体中心没连就停下报人」，G109 只补了 SKILL 侧，reference 侧没同步。
- `ops-produce/references/model-capability-gate.md` §3（`:30` 未连接停 / `:33` 选中的模型不在列表 / `:38` duration 区间非法）、§4（`:44` 缺 op / `:51` 画幅不支持）与 §6 异常清单 7 条都写「停并报人」没写无人值守分支（G107 只补了 `:11`）。
- 对标侧四处「报人 / 问人」缺无人值守分支：`ops-benchmark/SKILL.md:226`「不要做」里的「读不到就问用户」与 G110 刚改的 `:38` 同口径但没同步；`ops-benchmark-analysis/references/data-collection.md:78`「仍读不到就报人」、`:139`「主页读不出来时先报人」；`ops-benchmark/references/account-health.md:76`「不拆，换一个。报人」、`:88`「问人换不换」。

**落点**：
- `agent-templates/sino/.claude/skills/ops-produce/references/generation-channels.md:10`：顶部加「> **无人值守总则**：本文所有「停下报人 / 问人」在无人值守轮次（`autoRun` 开着）都照 `../SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报。」
- `agent-templates/sino/.claude/skills/ops-produce/references/generation-channels.md:43` / `:177`：媒体中心没连两处逐句同步 G109 口径（「照上文「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不换通道」）。
- `agent-templates/sino/.claude/skills/ops-produce/references/model-capability-gate.md:30` / `:33` / `:38` / `:44` / `:51`：每处「停 / 报人」后补「（无人值守轮次没有人可问：照 `ops-produce` 的「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/ops-produce/references/model-capability-gate.md:77`：§6 异常清单标题下加「无人值守轮次（`autoRun` 开着）遇到下面任何一条都没有人可问：照 `ops-produce` 的「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，继续本轮其它活。」
- `agent-templates/sino/.claude/skills/ops-benchmark/SKILL.md:226`：同步 G110 口径「（无人值守轮次没有人可问：不估、不拿 `metrics.followers` 顶替，把「读不到当前粉丝数」写进 `conclusion` 与当天 `memory/YYYY-MM-DD.md`、轮次汇报，下一轮有人时再问）」。
- `agent-templates/sino/.claude/skills/ops-benchmark-analysis/references/data-collection.md:78` / `:139`：两处「报人」后补「（无人值守轮次没有人可问：不编数 / 不编数字，把「哪条数据读不到」/ 缺口写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再问）」。
- `agent-templates/sino/.claude/skills/ops-benchmark/references/account-health.md:76` / `:88`：表格「报人」后补「（无人值守轮次没有人可问：不拆，把命中的信号写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再问）」；「问人换不换」后补「（无人值守轮次没有人可问：把信号和数写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再问）」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G111 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 272/272 通过。

**残留**：无。

### G112 · ops-publish 发布侧总则 / ops-review cron 不在 / pillar-and-cadence 两处问人三条裁决 ✅ 已闭合（2026-12-20）

**用户原话**：G112-1「总则 + 三处逐句（推荐）」、G112-2「补无人值守分支（推荐）」、G112-3「两处都补（推荐）」。

**为什么**：
- `ops-publish/SKILL.md` 的 `autoRun` 例外段（`:52-57`）只说了「撞上平台审批闸就停下写 memory 与汇报」，其余三处「报给用户」（`:225` 字段拿不准、`:262` 发布锁被别人持着、`:293` 查重列表读不到）没写无人值守时怎么办 —— 无人值守发布（autoRun 开着）走到这里没人可答，容易变成干等或乱猜。
- `ops-review/SKILL.md:31` 发现 `sino-daily-review` 不在时写「报给用户，让用户重启 App（或点头后手动补建）」，但 ops-review 本身正是由这条 cron 无人值守跑的，无人值守轮次里没人可答。
- `ops-direction/references/pillar-and-cadence.md` 两处问人（`:84` 快手/知乎无频率基线「直接问用户能承受的产出量」、`:88-89` 冷启动「问一句一周几条视频」）没写无人值守分支；同目录 `launch-stages.md:23` 与 `launch-standard.md:114` 在 G110 已补过，同目录口径不一致。

**落点**：
- `agent-templates/sino/.claude/skills/ops-publish/SKILL.md:59`：autoRun 例外段后加「> **无人值守总则**：本文所有「报给用户 / 问人 / 等确认」在无人值守轮次（`autoRun` 开着）都照 `ops-produce` 的「无人值守」通则处理 —— 停在 `ready`，不改状态、不重试、不抢锁，把卡点写进 `--note`、当天 `memory/YYYY-MM-DD.md` 与轮次汇报，继续本轮其它活。」
- `agent-templates/sino/.claude/skills/ops-publish/SKILL.md:227`：`拿不准就报人` 后补「（无人值守轮次没有人可问：照上文「无人值守」通则处理 —— 停在 `ready`，不改状态，把「哪个字段拿不准」写进 `--note`、当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不发布）」。
- `agent-templates/sino/.claude/skills/ops-publish/SKILL.md:264`：`locked` 行「否则报给用户」后补「（无人值守轮次没有人可问：照上文「无人值守」通则处理 —— 不抢锁、不重试，停在 `ready`，把 `holder` / `until` 写进 `--note`、当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/ops-publish/SKILL.md:295`：查重列表读不到行「报给用户」后补「（无人值守轮次没有人可问：照上文「无人值守」通则处理 —— 停在 `ready`，不改状态、不发布，把「查重列表读不到」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/ops-review/SKILL.md:32`：「或由用户点头后你手动补一条」后补「（无人值守轮次没有人可问：不补建、不让用户重启，把「每日复盘任务不见了」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再说）」。
- `agent-templates/sino/.claude/skills/ops-direction/references/pillar-and-cadence.md:84`：「直接问用户能承受的产出量」后补「（无人值守轮次没有人可问：不估，按平台起步期频率参考并写明「无基线、按起步期频率」，写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再问）」。
- `agent-templates/sino/.claude/skills/ops-direction/references/pillar-and-cadence.md:89`：「问一句「一周几条视频」」后补「（无人值守轮次没有人可问：不估，照下文「没填 → 按零条 `video_aigc` 算」的默认排，写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再问）」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G112 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 275/275 通过。

**残留**：无。

### G113 · 05-OPS 规则源两处 / 发布表格 autoRun 例外 / wechat-mp 与蒸馏三条裁决 ✅ 已闭合（2026-12-20）

**用户原话**：G113-1「两处都补（推荐）」、G113-2「两处表格都注明（推荐）」、G113-3「两处文件都补（推荐）」。

**为什么**：
- `rules/05-OPS.md` 是规则权威源，`:243` 粉丝数「读不到问用户」在 G110 只改了 `ops-benchmark/SKILL.md:38`、`ops-direction/SKILL.md:115`、`launch-stages.md:23`、`launch-standard.md:114` 四处，漏了这份规则源；`:184`「点不进去、或者进去是空页 → 报人『这个平台的数据页没找到』」缺无人值守分支。
- `ops-publish/SKILL.md:45` 表格行「会话没有 Chat 标签页（定时任务 / IM），采集器还藏着 → 不能 —— 先请用户接管到采集器板」与下文 `:52`「唯一例外：`autoRun` 为 `true` 时 `userWatching` 不再是硬闸」矛盾；`05-OPS.md:148-150` 同样的表格行也没标例外 —— 只看表格会误判「无人值守一律不能发」。
- `ops-publish/references/wechat-mp-publish.md:97/:121`「草稿没建成 → 保持 `ready`，写 `--note` 报人」缺无人值守分支（同文件 `:34/:43/:44` 已补）；`ops-benchmark-analysis/references/wechat-style-distill.md:17`「读不到就报给用户」缺无人值守分支（同目录 `data-collection.md` / `account-health.md` G111 已补）。

**落点**：
- `agent-templates/sino/.claude/rules/05-OPS.md:184`：数据页入口行补「（无人值守轮次没有人可问：照 `ops-produce` 的「无人值守」通则处理 —— 不硬撞，把「这个平台的数据页没找到」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，继续本轮其它活）」。
- `agent-templates/sino/.claude/rules/05-OPS.md:243-244`：粉丝数句尾补「读不到当前粉丝数时（无人值守轮次没有人可问：不估、不拿 `metrics.followers` 顶替，把「读不到当前粉丝数」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再问）」。
- `agent-templates/sino/.claude/rules/05-OPS.md:150`：隐藏采集器行补「（除非本工作区 `autoRun` 已开 —— 见下文唯一例外）」。
- `agent-templates/sino/.claude/skills/ops-publish/SKILL.md:45`：表格行补「（除非本工作区 `autoRun` 已开 —— 见下「唯一例外」）」。
- `agent-templates/sino/.claude/skills/ops-publish/references/wechat-mp-publish.md:97` / `:121`：草稿没建成两处补「（无人值守轮次没有人可问：停在 `ready`，不改状态、不重试、不换写法，把输出写进 `--note`、当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/ops-benchmark-analysis/references/wechat-style-distill.md:17`：补「（无人值守轮次没有人可问：不凭标题猜内容、不编数值，把「读不到」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，跳过这篇继续）」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G113 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 278/278 通过。

**残留**：无。

### G114 · publish-zhihu 页面要图 / 04 分镜画幅 / ops-pipeline 自动档 step2 三条裁决 ✅ 已闭合（2026-12-20）

**用户原话**：G114-1「只补 :18（推荐）」、G114-2「只补 :53（推荐）」、G114-3「改这一句（推荐）」。

**为什么**：
- `ops-publish/references/publish-zhihu.md:18`「纯文字形态不传图，页面要图就停下报人，不要临时补图凑数」缺无人值守分支，和 G113 已补的 `wechat-mp-publish.md:97/:121` 同款缺口；`ops-publish/SKILL.md:59` 的无人值守总则只写在 `ops-publish/SKILL.md`「本文」，references 下平台文件不自动继承。
- `script-writing-studio/references/04-ai-video-storyboard.md:53`「不支持就停下报人，不推断、不回退平台默认」与 `ops-produce/references/model-capability-gate.md:51` 是同一道能力门的两种写法；后者 G111 已补无人值守分支，前者没有，无人值守 `video_aigc` 走 04 分镜时口径分叉。
- `ops-pipeline/SKILL.md:342` 位于「无人值守完整一轮」节内（全程没有人可问），却写「停下报人」；与 `ops-produce` 的「无人值守」通则（能定的自己定、做不了的停在 `draft` 并把卡点写进当天 memory 与轮次汇报、继续本轮其它活）冲突。

**落点**：
- `agent-templates/sino/.claude/skills/ops-publish/references/publish-zhihu.md:18`：「停下报人」后补「（无人值守轮次没有人可问：停在 `ready`，不改状态、不临时补图凑数，把「页面要图」写进 `--note`、当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/04-ai-video-storyboard.md:53`：「停下报人」后补「（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/ops-pipeline/SKILL.md:342`：「停下报人」改为「按 `ops-produce` 的「无人值守」通则处理 —— 把「两个开关都没开」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G114 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 281/281 通过。

**残留**：无。

### G115 · ops-topic 缺卖点两处 / 04-core-workflow 画幅 / ops-schedule 交接三条裁决 ✅ 已闭合（2026-12-20）

**用户原话**：G115-1「两处都补（推荐）」、G115-2「只补 :261（推荐）」、G115-3「补 :74（推荐）」。

**为什么**：
- `ops-topic/SKILL.md:143` 正文与 `:380` 红线清单两处写「台账里没有的卖点不许编，缺就报人补物料」，都没写无人值守分支；而同文件 `:147-149`（缺 SKU 文本 / 图片）与 `:215`（未取证）已经写了「无人值守轮次照 `ops-produce` 的「通则」处理」。自动运营完整一轮的 step2 直接走 `ops-topic`，同一类缺口在同一文件里口径分叉。
- `script-writing-studio/references/04-core-workflow.md:261`「画幅用 `topic.formAspect` 并在模型参数中核对可用；不支持就停下报人」与 G114 刚补的 `04-ai-video-storyboard.md:53`、G111 补的 `model-capability-gate.md:51` 是同一道能力门的第三处写法，前两处已有无人值守分支，这处没有。
- `ops-schedule/SKILL.md:74`「排完把一个周期的时间表整体报给用户」缺无人值守分支，而自动运营完整一轮 step4 会无人值守跑 `ops-schedule`，那时没有人接这份时间表。

**落点**：
- `agent-templates/sino/.claude/skills/ops-topic/SKILL.md:143`：「报人补物料」后补「（无人值守轮次没有人可问：不等回答，把缺口写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，这一轮不凑题）」。
- `agent-templates/sino/.claude/skills/ops-topic/SKILL.md:380`：同上，补在「报人补物料」后、「别自己补「卖点」」前。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/04-core-workflow.md:261`：「停下报人」后补「（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/ops-schedule/SKILL.md:74`：「报给用户（一行一条：日期 + 时间 + 平台 + 标题）」后补「（无人值守轮次没有人可问：写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不等确认）」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G115 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 284/284 通过。

**残留**：无。

### G116 · 05-OPS close kept / ops-pipeline 失败与恢复表 / 04-core-workflow 情绪断点三条裁决 ✅ 已闭合（2026-12-20）

**用户原话**：G116-1「补 :314（推荐）」、G116-2「表头加无人值守总则（推荐）」、G116-3「只补 :333（推荐）」。

**为什么**：
- `rules/05-OPS.md:314`「`close` 返回 `kept …` 时，把是哪个页面卡住了原样报给用户，请对方先收起采集器板，再跑一次 `close`」没写无人值守分支；无人值守轮次（复盘 cron / 发布收尾）同样会执行 `browser close`，那时没人可报、也没人收板。
- `ops-pipeline/SKILL.md`「失败与恢复」表里 `:375`「台账读不到 / CLI 报错 → 停下，报原始错误摘要」与 `:379`「定时任务触发但没人在看页面 → 只提醒，不发布」在无人值守下措辞落空（没人可报、没人可提醒）；整张表其余行同样存在这个语义缺口，加一条表头总则一次覆盖。
- `script-writing-studio/references/04-core-workflow.md:333`「情绪断点→主动停下来告诉用户」与 `00-short-drama-workflow.md`「两种运行模式」里「无人值守时不能停在等人回答」冲突，且 G115 只补了同文件 `:261`。

**落点**：
- `agent-templates/sino/.claude/rules/05-OPS.md:314`：「再跑一次 `close`」后补「（无人值守轮次没有人可问：不再重试 `close`，把 `kept` 原样写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再说）」。
- `agent-templates/sino/.claude/skills/ops-pipeline/SKILL.md:372-374`：「## 失败与恢复」表前加 「无人值守轮次（autoRun 开着）总则：下表里所有「报 / 提醒 / 等人工」都照 ops-produce 的「无人值守」通则处理 —— 写进当天 memory 与轮次汇报，不停下等人，继续本轮其它活。」
- `agent-templates/sino/.claude/skills/script-writing-studio/references/04-core-workflow.md:333`：「**主动停下来告诉用户**」后补「（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把情绪断点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不硬写）」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G116 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 287/287 通过。

**残留**：无。

### G117 · 复盘 200 0b / 信号降级链 / 风格锁问一次三条裁决 ✅ 已闭合（2026-12-20）

**用户原话**：G117-1「补 :72（推荐）」、G117-2「补 :216（推荐）」、G117-3「两处都补（推荐）」。

**为什么**：
- `ops-review/references/platform-metrics.md:72`「请求被拒（200 0b）→ 停下来查登录；不许记 0」缺无人值守分支；每日复盘 cron 无人值守跑，那时没人可问、也无法确认登录态。
- `ops-signal/references/hotlist-sources.md:216` 降级链「榜读不到 → `browser search` → 还是没有 → 问用户」没写无人值守分支；文件末尾虽有「无人值守时怎么取」改用 newsnow 接口，但降级链本身仍把降级走成 browser search / 问用户，且无人值守没有浏览器。
- `script-writing-studio/references/05-style-character.md:19-20`「用户提供参考图→请用户确认是否锁定」「用户没说风格→必须问一次」与 `ops-produce/SKILL.md:276`「题面没点名风格时按 `ops list hit` 爆款 `style` 权重自判…无人值守直接选」口径冲突。

**落点**：
- `agent-templates/sino/.claude/skills/ops-review/references/platform-metrics.md:72`：「不许记 0」后补「（无人值守轮次没有人可问：不记 0、不猜，把「请求被拒（200 0b）」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，跳过这条素材）」。
- `agent-templates/sino/.claude/skills/ops-signal/references/hotlist-sources.md:216`：「问用户」后补「（无人值守轮次没有人可问：不试 `browser search`、不问用户，按下文「无人值守时怎么取」走 newsnow 接口；仍读不到就跳过这个榜，把「榜没取到」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/05-style-character.md:19`：「再请用户确认是否锁定」后补「（无人值守轮次没有人可问：不等确认，把反推的风格锁定卡写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/05-style-character.md:20`：「必须问一次…帮助用户选择」后补「（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 第 3 步自判风格 —— `ops list hit` 同平台爆款的 `style` 权重，把取舍写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不问）」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G117 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 290/290 通过。

**残留**：无。

### G118 · 排期对不上 / 对标入口缺口 / script-writing-studio 边界追问三条裁决 ✅ 已闭合（2026-12-20）

**用户原话**：G118-1「补 :35（推荐）」、G118-2「补 :119（推荐）」、G118-3「五处都补（推荐）」。

**为什么**：
- `ops-schedule/SKILL.md:35` 平台 × 形态对不上时「停下来告诉用户……让人决定」，但自动运营完整一轮的 step4 必走 `ops-schedule`，无人值守时没人决定；同文件 :74 已补过无人值守，这句漏了。
- `ops-benchmark/SKILL.md:119` 其它平台没有 `bench-find` 路径时「停下报缺口，等接入后再搜」，无人值守轮次没人接；且该文件 :58 已写无人值守不写 agent 候选，这句漏了。
- `script-writing-studio` 的 `04-boundary-diagnostics.md:33/40`（输入异常 / 抽象描述转译不出）与 `01b-startup-triggers.md:56`、`01b-boundary-examples.md:190/306`（重要分歧立即停下来追问）共五处都写「停下问用户」，没有任何无人值守分支，与 `ops-produce` 的「无人值守」通则冲突。

**落点**：
- `agent-templates/sino/.claude/skills/ops-schedule/SKILL.md:36`：「让人决定」后补「（无人值守轮次没有人可问：不排这条，把「这条是图文，抖音收不了」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，等下一轮有人时再定）」。
- `agent-templates/sino/.claude/skills/ops-benchmark/SKILL.md:119`：「等接入后再搜」后补「（无人值守轮次没有人可问：不绕路、不手开主页，把这个缺口写进 `conclusion` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报，这一轮跳过该平台）」。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/04-boundary-diagnostics.md:33`：「询问用户是否接受我自创合理动作」后补「（无人值守轮次没有人可问：不硬写，停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/04-boundary-diagnostics.md:40`：「停下问用户」后补「（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把转译不出的那句写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不硬拍）」。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/01b-startup-triggers.md:56`：「停下问用户」后补「（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把分歧写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/01b-boundary-examples.md:190` 与 `:306`：两处同句「停下问」后补「（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把分歧写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G118 describe（3 个用例）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 293/293 通过。

**残留**：无。

### G119 · 边界诊断剩余行 / 写作原则重复句 / 对标分析要人点头三条裁决 ✅ 已闭合（2026-12-20）

**用户原话**：G119-1「补 :34/:35（推荐）」、G119-2「三处都补（推荐）」、G119-3「补四处（推荐）」。

**为什么**：
- `04-boundary-diagnostics.md:34/35` 是 G118 补过的同一张 12.1 输入异常表里剩余两行（场景含义模糊 / 逻辑漏洞），同表 :33 已补，这两行仍写「停下询问 / 停下提示用户」。
- `01-script-creation.md:50` 与 `:810`（引用块重复）是「重要分歧立即停下来追问」的另一份拷贝，G118 补过 `01b-startup-triggers.md:56` 与 `01b-boundary-examples.md:190/306` 同句但漏了这处；`01b-script-drafting.md:44/:79` 的大纲冲突确认 / 重写确认同样无无人值守分支。
- `ops-benchmark-analysis/SKILL.md` 全文件没有任何无人值守分支，三处「要人点头」（:291 起号方案表、:359「拆完别自己写方案」、:372 修订流程）与 `analysis-templates.md:16` 同句，无人值守轮次没人可点头。

**落点**：
- `agent-templates/sino/.claude/skills/script-writing-studio/references/04-boundary-diagnostics.md:34`：「不假装理解硬拍」后补「（无人值守轮次没有人可问：不硬拍，停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/04-boundary-diagnostics.md:35`：「回 Skill 3 修复」后补「（无人值守轮次没有人可问：不硬写，停在 `draft`，把逻辑漏洞写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/01-script-creation.md:50` 与 `:810`：两处「重要分歧立即停下来追问」后补「（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把分歧写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/01b-script-drafting.md:44`：「请用户确认」后补「（无人值守轮次没有人可问：不等确认，以用户单独粘贴的大纲为准并在 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报写明冲突与取舍）」。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/01b-script-drafting.md:79`：「先询问用户确认」后补「（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把要重写的范围与原因写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不擅自重写）」。
- `agent-templates/sino/.claude/skills/ops-benchmark-analysis/SKILL.md:291`：表格行「要人点头」后补「（无人值守轮次没有人可问：不自己写方案，把结论写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再走 `ops-direction`）」。
- `agent-templates/sino/.claude/skills/ops-benchmark-analysis/SKILL.md:359`：「方向要人点头。」后补「（无人值守轮次没有人可问：不自己写方案，把结论写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再走 `ops-direction` 提交）」。
- `agent-templates/sino/.claude/skills/ops-benchmark-analysis/SKILL.md:372`：「要人点头。」后补「（无人值守轮次没有人可问：不自己改方向，把结论写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再提修订）」。
- `agent-templates/sino/.claude/skills/ops-benchmark-analysis/references/analysis-templates.md:16`：「（要人点头）」后补「（无人值守轮次没有人可问：不自己改方向，把结论写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再提修订）」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G119 describe（3 个用例，共 9 条断言）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 296/296 通过。

**残留**：无。

### G120 · 公众号文章打不开 / 抖音表格报人 / 起号文档要人点头三条裁决 ✅ 已闭合（2026-12-20）

**用户原话**：G120-1「补 :28（推荐）」、G120-2「补 :150（推荐）」、G120-3「两处都补（推荐）」。

**为什么**：
- `wechat-style-distill.md:28` 是公众号风格蒸馏的第一步（内嵌浏览器打开文章），「打不开 / 登录墙 / 正文是图片」时只写「停下报用户」；同目录 `data-collection.md` 的同类句子已补过无人值守分支，这是同型遗漏。
- `data-collection.md:150` 是「各平台在本项目里的读法与降级」表的抖音行，仍写「仍读不到就报人并记 `--gap`」；同文件 :78 / :138 已有无人值守分支，表格行漏补。
- `ops-direction/references/launch-stages.md:85` 与 `launch-standard.md:164` 各写一句「`source: agent` 的仍要人点头」，而 `ops-benchmark/SKILL.md:58` 已有总则「无人值守轮次没人点头，所以不写 `agent` 候选」；这两处复述口径时没带上无人值守分支，无人值守轮次读到会等一个不存在的人点头。

**落点**：
- `agent-templates/sino/.claude/skills/ops-benchmark-analysis/references/wechat-style-distill.md:28`：「不往下一步编。」后补「（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 不往下一步编，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，跳过这篇）」。
- `agent-templates/sino/.claude/skills/ops-benchmark-analysis/references/data-collection.md:150`：抖音表格行「（候选搜索只走 `bench-find`）」后补「（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 记 `--gap`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，继续其它平台）」。
- `agent-templates/sino/.claude/skills/ops-direction/references/launch-stages.md:85`：「`source: agent` 的仍要人点头。」后补「（无人值守轮次没有人可问：不写 `agent` 候选，把候选与结论写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再提请点头）」。
- `agent-templates/sino/.claude/skills/ops-direction/references/launch-standard.md:164`：同句补同一条括号。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G120 describe（3 个用例，共 4 条断言）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 299/299 通过。

**残留**：无。

### G121 · 边界原则剩余拷贝 / 启动触发器两处确认 / 多集与 seedance25 确认三条裁决 ✅ 已闭合（2026-12-20）

**用户原话**：G121-1「四处都补（推荐）」、G121-2「两处都补（推荐）」、G121-3「两处都补（推荐）」。

**为什么**：
- 「重要分歧立即停下来追问」在 script-writing-studio 里有多份拷贝，G118 补了 `01b-startup-triggers.md:56` 与 `01b-boundary-examples.md:190/306`、G119 补了 `01-script-creation.md:50/810`，但 `02-startup-workflow.md:35`、`02-script-doctor.md:87`、`02-boundary-interface.md:181/:246` 四处仍只写「停下问」；三个文件均无任何「无人值守」字样。
- `01b-startup-triggers.md:168`（档案大纲与单独粘贴大纲冲突）与 `:353`（`/模式 X` 先警告再询问是否重写）与 G119 已补的 `01b-script-drafting.md:44/:79` 是同类确认句，漏带无人值守分支。
- `01b-modes-format.md:214`「5 集以上必须先写第 1 集让用户确认风格后再批量」与 `06-seedance25-adapter.md:111`「原状态 A 不明确先让用户描述」都是强制等待用户确认的阻塞点，无人值守轮次没有人可确认。

**落点**：
- `agent-templates/sino/.claude/skills/script-writing-studio/references/02-startup-workflow.md:35`：「停下问」后补「（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把分歧写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/02-script-doctor.md:87`：同款括号补在「停下问」后。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/02-boundary-interface.md:181` 与 `:246`：引用块同句「停下问」后补同款括号。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/01b-startup-triggers.md:168`：「确认以新大纲为准吗？」后补「（无人值守轮次没有人可问：不等确认，以单独粘贴的大纲为准并在 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报写明冲突与取舍）」。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/01b-startup-triggers.md:353`：「等用户明确回复才继续。」改为「等用户明确回复才继续（无人值守轮次没有人可问：不擅自重写，把要重写的范围与原因写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，停在 `draft`）。」。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/01b-modes-format.md:214`：句尾补「（无人值守轮次没有人可问：不批量，只写第 1 集停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/06-seedance25-adapter.md:111`：句号前补「（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G121 describe（3 个用例，共 7 条断言，含 2 处重复句计数）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 302/302 通过。

**残留**：无。

### G122 · 输入大纲兜底 / 阶段 2 门槛 / 通用后缀询问三条裁决 ✅ 已闭合（2026-12-20）

**用户原话**：G122-1「补 :32（推荐）」、G122-2「补 :190（推荐）」、G122-3「两处都补（推荐）」。

**为什么**：
- `04-boundary-diagnostics.md:32` 是 12.1 输入异常表的最后一行，只写「提示用户回 Skill 2 写完整剧本，或选"硬拍"模式」，同表 :33/:34/:35 已由 G118/G119 补上无人值守分支，表格行漏补。
- `ops-pipeline/SKILL.md:190` 阶段 2（Direction / Benchmark）门槛写「候选对标、方向修订、起号打法要让用户确认后再落“生效”状态」，没带无人值守分支；同文件阶段 3 :198 已有 `autoRun` 自动档，自动档 :334 已有完整链路说明，阶段 2 不补会让无人值守轮次卡在「等人确认」。
- `04-boundary-diagnostics.md:174`（设计思想速记「通用后缀根据剧本反推 + 询问用户」）与 `04-ai-video-storyboard.md:189`（「用户没有给后缀时，可以先询问一次」）是同一规则的引用与正文两份拷贝，无人值守轮次没有人可问，会等一个不存在的回答。

**落点**：
- `agent-templates/sino/.claude/skills/script-writing-studio/references/04-boundary-diagnostics.md:32`：表格行题述后补「（无人值守轮次没有人可问：不推荐选硬拍，停在 `draft`，把「输入是大纲不是剧本」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/04-boundary-diagnostics.md:174`：句尾补「（无人值守轮次没有人可问：不询问，按剧本合理生成暂定后缀并写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/04-ai-video-storyboard.md:189`：句号前补「（无人值守轮次没有人可问：不询问，按剧本合理生成暂定后缀并写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/ops-pipeline/SKILL.md:190`：句号前补「（无人值守轮次没有人可问：不落“生效”状态，把候选与结论写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再提请点头）」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G122 describe（3 个用例，共 4 条断言）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 305/305 通过。

**残留**：无。

### G123 · 台词诊断三处追问 / 启动流程等待确认 / 物料入库问人三条裁决 ✅ 已闭合（2026-12-20）

**用户原话**：G123-1「补 :16/:497/:503（推荐）」、G123-2「补步骤 5/6（推荐）」、G123-3「两处都补（推荐）」。

**为什么**：
- `script-writing-studio/references/03-dialogue-expert.md` 全文件 0 处「无人值守」：:16 启动检查「类型/角色身份/年代背景缺失才向用户追问」、:497 输入异常表「角色名缺失 → 询问角色身份后再开始」、:503 6.2「继续诊断前我需要确认 3 件事」都是硬等用户回答的阻塞点，无人值守轮次会卡死。
- `script-writing-studio/references/01b-workflow-output.md` 全文件 0 处「无人值守」：流程 9 步里 :21 步骤 5「不在推荐组合 → 提示确认继续吗？」与 :26 步骤 6「等待用户确认或提出特殊要求」都要求用户回复后才能进入第 8 步输出剧本。
- `ops-pipeline/SKILL.md:179` 阶段契约 1 与 `ops-intake/SKILL.md:102` 都复述「判不出的留空并问人」却没带「只在有人在场时」限定；`ops-intake/SKILL.md:88` 已有总则「只在有人在场时扫。心跳 / 定时任务里别扫」，但阶段契约和步骤正文没有该限定，无人值守轮次读到会停在那里等人。

**落点**：
- `agent-templates/sino/.claude/skills/script-writing-studio/references/03-dialogue-expert.md:16`：「才向用户追问」后补「（无人值守轮次没有人可问：不追问，按已知内容合理假设并写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/03-dialogue-expert.md:497`：表格行「询问角色身份后再开始」后补「（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/03-dialogue-expert.md:503`：「继续诊断前我需要确认 3 件事」后（冒号前）补「（无人值守轮次没有人可问：不询问，按已知内容合理假设类型/平台/年代并写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/01b-workflow-output.md:21`：步骤 5 提示后补「（无人值守轮次没有人可问：照推荐组合继续，把「不在推荐组合」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/01b-workflow-output.md:26`：步骤 6 后补「（无人值守轮次没有人可问：不等确认，按步骤 5 解析的模式/节奏/分集开关直接进入步骤 8，把选用的组合写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/ops-pipeline/SKILL.md:179`：「留空并问人」后补「（无人值守轮次没有人可问：照 `ops-intake/SKILL.md` 的「只在有人在场时扫」不扫不猜，把文件名写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再问）」。
- `agent-templates/sino/.claude/skills/ops-intake/SKILL.md:102`：「**留空并问人**」后（冒号前）补「（无人值守轮次没有人可问：不扫、不猜，留空并把文件名写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再问）」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G123 describe（3 个用例，共 7 条断言）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 308/308 通过。

**残留**：无。

### G124 · 剧本主流程四处选择 / 评委会诊确认 / 根 CLAUDE 复盘点头三条裁决 ✅ 已闭合（2026-12-20）

**用户原话**：G124-1「补四处（推荐）」、G124-2「三处都补（推荐）」、G124-3「补 :313（推荐）」。

**为什么**：
- `script-writing-studio/references/01-script-creation.md` 只有 2 处「无人值守」（G119 补的「重要分歧」拷贝），但主流程四道硬等用户选择的卡口没有分支：:386 发散后请用户选方向、:487 两版大纲请用户选 1 版、:551 请用户选择采纳哪些建议、:766 信息不足等待用户补充。无人值守轮次读到会停在那里等人。
- `script-writing-studio/references/02-startup-workflow.md`（Skill 3 评委会诊）只有 G121 补的 :35 一处：:114 没有档案时反推简档「展示给用户确认」、:179 流程图「请用户确认」、:184「等用户回复"开始会诊"或调整评委」都还没补无人值守分支。
- 根 `agent-templates/sino/CLAUDE.md:313`「该复盘的：一句话说出来…然后等用户点头再动手」与 `ops-pipeline/SKILL.md` 自动档 :337「复盘结果已经在台账里了」直接冲突：自动档不等人点头而是直接读复盘结果，根 CLAUDE 写反了。

**落点**：
- `agent-templates/sino/.claude/skills/script-writing-studio/references/01-script-creation.md:386`：「请用户选择 1 个方向」后补「（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 自选一个方向并写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/01-script-creation.md:487`：「请用户从两版中选 1 版（按上述命名指代，如"我选稳健版"）」后补「（无人值守轮次没有人可问：自选一版并写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报，取舍理由一并写明）」。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/01-script-creation.md:551`：「请用户选择采纳哪些建议（可全选 / 部分选 / 全不选）」后补「（无人值守轮次没有人可问：自行采纳并写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/01-script-creation.md:766`：「等待用户补充」后补「（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 不瞎猜，按已知信息继续并标注假设，把待补充项写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/02-startup-workflow.md:114`：「展示给用户确认」后（冒号前）补「（无人值守轮次没有人可问：直接按反推简档召集评委，把简档写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/02-startup-workflow.md:179`：「请用户确认」后补「（无人值守轮次没有人可问：直接按反推简档继续）」。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/02-startup-workflow.md:184`：「等用户回复"开始会诊"或调整评委」后补「（无人值守轮次没有人可问：不等回复，直接开始会诊，把评委名单写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/CLAUDE.md:313`：句尾补「（无人值守轮次：`autoRun` 开着直接走 `ops-review`；开关没开（保守档）只写进轮次汇报不动手）」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G124 describe（3 个用例，共 8 条断言）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 311/311 通过。

**残留**：无。

### G125 · 根 CLAUDE 对标/形态/通道七处 + 原片下载审批无人值守分支 ✅ 已闭合（2026-12-20）

**用户原话**：G125-1「四处逐处补（推荐）」、G125-2「三处逐处补（推荐）」、G125-3「补跳过并写 memory（推荐）」。

**为什么**：
- 根 `agent-templates/sino/CLAUDE.md` 已有 7 处「无人值守」（:220/:267/:271/:274/:295/:313/:320/:322），但没有文件级总则。对标与形态两节的四处、通道一节的四处仍写「问用户 / 问人 / 停下报人」没有分支；而对应 skill 文档（`05-OPS.md:66`、`generation-channels.md:10/:47`、`ops-benchmark/SKILL.md:58`、`model-capability-gate.md` §6）都已有无人值守兜底。根 CLAUDE 是每次会话先读的入口，读到无分支版本会停在那里等人。
- `ops-benchmark-analysis/references/work-deconstruction.md:149/:159` 写「审批由 `browser download` 本身弹」「会弹审批」但全文件 0 处无人值守：无人值守轮次没人点审批会卡到超时，且原片拆解是可选增强层，不是必须产物。

**落点**：
- `agent-templates/sino/CLAUDE.md:181`：「读不到问用户」后补「（无人值守轮次没有人可问：不估、不拿复盘里的单条净增当总数，把「读不到当前粉丝数」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再问）」。
- `agent-templates/sino/CLAUDE.md:190`：「我找的候选要用户点头才落库」句尾补「（无人值守轮次没有人可问：不写 `source: agent` 候选，把候选与结论写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再提请点头）」。
- `agent-templates/sino/CLAUDE.md:240`：「形态没定就停下来问」后补「（无人值守轮次没有人可问：`autoRun` 开着按 `05-OPS.md` 自己定并写回，开关没开停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/CLAUDE.md:242`：「判不准照样问人」后补「（无人值守轮次没有人可问：`autoRun` 开着按 `05-OPS.md` 判不准就停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/CLAUDE.md:253`：「没连就停下报人」后补「（无人值守轮次没有人可问：照 `ops-produce` 的「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/CLAUDE.md:257`：「→ 停下报人」后补「（无人值守轮次没有人可问：照 `ops-produce` 的「无人值守」通则处理 —— 不自己改形态、不硬按 `form` 走，停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/CLAUDE.md:259`：句尾补「（无人值守轮次没有人可问：照 `ops-produce` 的「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/ops-benchmark-analysis/references/work-deconstruction.md:151`：「别下一条问一次」段后新增一段「**无人值守轮次（定时任务 / 心跳 / IM）没有人点审批**：跳过原片下载与拆解，只做文字层分析，把「原片拆解跳过，需人工点审批」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报。」
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G125 describe（3 个用例，共 8 条断言）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 314/314 通过。

**残留**：无。

### G126 · 04 核心流程风格/情境 ID + 05 交接告知 + 06 诊断/版权提醒无人值守分支 ✅ 已闭合（2026-12-20）

**用户原话**：G126-1「两处都补（推荐）」、G126-2「补写进文档与汇报（推荐）」、G126-3「补 :233 + :184（推荐）」。

**为什么**：
- `script-writing-studio/references/04-core-workflow.md` 只有两处无人值守（:261 画幅、:333 情绪断点），但 :221「资产库无风格锁也可以询问用户一次想要的风格方向」与 :638/:641「情境 ID 不在标准库 → 询问用户」「用户授权 → 临时定义 EX01」没有分支。无人值守轮次读到会停在那里等人，且 EX01 自创会绕过授权语义。
- `05-handoff-output.md:587`「进入 04/06 前必须告诉用户推荐启用哪些增强项」与 `06-diagnostics.md:233`「不在用户不知道的情况下启用或跳过 SCV/FF/MAP/SB…必须在交接或输出前告诉用户」、`06-core-format.md:184`「音频参考必须提醒用户确认版权或可商用性」都是交付告知句；前两文件 0 处无人值守，无人值守轮次没人可听，告知内容会整段蒸发。

**落点**：
- `agent-templates/sino/.claude/skills/script-writing-studio/references/04-core-workflow.md:221`：「也可以询问用户一次想要的风格方向」句尾补「（无人值守轮次没有人可问：不自问，直接按剧本、参考图和项目类型反推暂定风格并标注「暂定，可改」，把假设写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- 同文件 `:638`：「仍找不到 → 询问用户」后补「（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把找不到标准库的情境写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- 同文件 `:641`：句尾补「（无人值守轮次没有人可授权：不自创 EX01，停在 `draft`，把待授权的情境写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/05-handoff-output.md:587`：句尾补「（无人值守轮次没有人可听：写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/06-diagnostics.md:233`：句尾补「（无人值守轮次没有人可问：不跳过也不自启动，把决定与理由写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/06-core-format.md:184`：句尾补「（无人值守轮次没有人可听：写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G126 describe（3 个用例，共 5 条断言）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 317/317 通过。

**残留**：无。

### G127 · 附录 E 自定义 ID + 04 字段法告知句 + 07 音乐模块文件级总则 ✅ 已闭合（2026-12-20）

**用户原话**：G127-1「补同款分支（推荐）」、G127-2「两处都补（推荐）」、G127-3「加文件级无人值守句（推荐）」。

**为什么**：
- `04-appendices.md:191`「速查不命中时回查本附录…仍找不到 → 询问用户授权自定义 ID」与 G126 刚补的 `04-core-workflow.md:638/:641` 是同一条流程的两处镜像，只补了正文漏了附录。
- `04-field-methods.md:724`「删/改了用户原始示意中的镜头必须在最终输出末尾告知用户」与 `:781` 自检项「是否已明确提醒用户」在无人值守轮次没人可听，且该文件 0 处无人值守。
- `07-post-music-sound-design.md` 全文件 0 处无人值守，但有 5 处「提醒用户检查授权 / 复核时间码 / 下一步」（:24/:78/:279/:391/:395），无人值守轮次整段提醒会蒸发。

**落点**：
- `agent-templates/sino/.claude/skills/script-writing-studio/references/04-appendices.md:191`：句尾补「（无人值守轮次没有人可授权：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 不自创 ID，停在 `draft`，把找不到标准库的情境写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/04-field-methods.md:724`：「必须在最终输出末尾告知用户」后补「（无人值守轮次没有人可听：写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- 同文件 `:781`：句尾补「（无人值守轮次写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/07-post-music-sound-design.md:5`：文件头新增「无人值守总则」引用块，覆盖全文件 5 处「提醒用户 / 确认」，句式照 `generation-channels.md:10`。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G127 describe（3 个用例，共 4 条断言）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 320/320 通过。

**残留**：无。

### G128 · 01 剧本创作主流程 6 处 + 02 剧本医生交付提示 + 公众号主题升格确认 ✅ 已闭合（2026-12-20）

**用户原话**：「继续检查所有矛盾点，自行修复，按照你的建议，最后给我结果即可」（自主模式，按推荐项自定落地，无 AskUserQuestion）。

**为什么**：
- `01-script-creation.md` 全文件仅 2 处无人值守（G119 补的「重要分歧」拷贝），主流程 6 处阻塞（启动检查追问、DNA 提取的审视/确认/严禁编造、报告主动询问、跳过审稿追问）在无人值守轮次会停在等人回答。
- `02-script-doctor.md:173`「最后要告诉用户最该先做什么」在无人值守轮次没人可听，告知内容会蒸发。
- `ops-produce/references/wechat-mp-article.md:94`「升格为账号固定主题要用户确认」与 `wechat-style-distill.md:13` 是同一动作的两处说明，只补一处会留下矛盾。

**落点**：
- `agent-templates/sino/.claude/skills/script-writing-studio/references/01-script-creation.md`：6 处补无人值守分支（追问改成按已知信息假设并写进 `direction.md` / memory / 汇报；审视与确认不等，按暂定规律继续并标注未经人确认；严禁编造规律补停 `draft` 分支；DNA 报告询问跳过并写 memory；跳过审稿追问改成直接锁定并写 memory）。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/02-script-doctor.md:173`：句尾补「（无人值守轮次没有人可听：写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/ops-produce/references/wechat-mp-article.md:94`：句尾补「（无人值守轮次没有人可确认：不升格，只按本条 `--style` 用，把「可升格为固定主题」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G128 describe（3 个用例，共 6 条断言）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 323/323 通过。

**残留**：无。

### G129 · 台词模糊追问 + Seedance 2.5/2.0 提醒确认 + 公众号升格/抖音搜索/形态停 7 处 ✅ 已闭合（2026-12-20）

**用户原话**：「继续检查所有矛盾点，自行修复，按照你的建议，最后给我结果即可」（自主模式，按推荐项自定落地）。

**为什么**：
- `03-dialogue-expert.md:44`「遇到模糊立即停下追问」与 `:16/:497/:503`（G123 已补）同文件但漏补。
- `ai-flavor-gate.md:11`「先问能给什么」与下一条 `:13-14`「缺素材就停（有人…无人值守…）」同节，`:11` 缺分支。
- `06-seedance25-adapter.md:15/:17` 两处「提醒用户可切换 2.5」在无人值守轮次没人可听；`06-seedance2-adapter.md:94`「发现图号混用时先修正或提示用户确认」无人值守无法确认。
- `wechat-style-distill.md:13`「必须用户明确点头」与 G128 刚补的 `wechat-mp-article.md:94` 是同一动作的两处说明。
- `publish-douyin.md:190`「问用户要不要用作品页看完」在无人值守轮次没有人可问（`05-OPS.md`「没人在看就不做」已规定跳过自互动）。
- `platform-profiles.md:28`「form 不在只做的 form 里就停」只说停，未说停在哪（应停 `draft` 并写 memory）。

**落点**：
- `agent-templates/sino/.claude/skills/script-writing-studio/references/03-dialogue-expert.md:44`：句尾补「（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把模糊项写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/ops-produce/references/ai-flavor-gate.md:11`：句尾补「（无人值守轮次没有人可问：不追问，只按已知事实写，缺真实素材的段落照下一条「缺素材就停」处理）」。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/06-seedance25-adapter.md:15/:17`：两处句尾补「（无人值守轮次没有人可听：把这条提醒/提示写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/06-seedance2-adapter.md:94`：「提示用户确认」后补「（无人值守轮次没有人可确认：先自行修正，修不好就停在 `draft`，把混用的编号写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/ops-benchmark-analysis/references/wechat-style-distill.md:13`：句尾补「（无人值守轮次没有人可点头：不升格，只作当篇 `--style` 参考，把「可升格为固定主题」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/ops-publish/references/publish-douyin.md:190`：「问用户要不要用作品页看完」后补「（无人值守轮次照 `../../../rules/05-OPS.md`「没人在看就不做」跳过自互动，把「搜索暂未收录」写进 `--note` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/ops-produce/references/platform-profiles.md:28`：句尾补「（无人值守轮次照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G129 describe（3 个用例，共 7 条断言）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 326/326 通过。

**残留**：无。

### G130 · script-writing-studio 总控 5 处 + 追问/告知/点头类 16 处无人值守闭环 ✅ 已闭合（2026-12-20）

**用户原话**：「继续检查所有矛盾点，自行修复，按照你的建议，最后给我结果即可」（自主模式，按推荐项自定落地）。

**为什么**：
- `script-writing-studio/SKILL.md` 是全 skill 总控，仅 :18 一处提到无人值守，总控原则 5 处「问人 / 告诉用户 / 追问」在无人值守轮次会停下或蒸发；`03-dialogue-expert.md:623` 速记与 :44（G129 已补）同句。
- `publish-douyin.md:198`「`-1`/`Infinity` → 停，报人」在自互动环节，照 `05-OPS.md` 无人值守本就跳过自互动，需写明落点；`01b-script-drafting.md:125`、`02-script-doctor.md:84`、`05-handoff-output.md:560`、`video-storyboard/SKILL.md:18` 各缺一处分支。
- `01b-startup-triggers.md` 三处追问与 `02-startup-workflow.md` 两处追问/拒绝无默认兜底；`ops-direction/SKILL.md` 修订同意与冷启动内容形式 grilling 三处、`ops-review/SKILL.md` 规则升 `active` / 删规则两处未写无人值守时怎么记。

**落点**：
- `agent-templates/sino/.claude/skills/script-writing-studio/SKILL.md`：5 处补无人值守分支（能力门报人停 `draft`；阶段告知与模板告知写 `direction.md` / memory / 汇报；信息不足不追问、严重矛盾停 `draft`；任务已确认后追问改暂定并写回）。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/03-dialogue-expert.md:623`：补与 :44 同款分支。
- `agent-templates/sino/.claude/skills/ops-publish/references/publish-douyin.md:198`：补「无人值守照 `../../../rules/05-OPS.md`「没人在看就不做」跳过自互动，写 `--note` 与 memory 和轮次汇报」。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/01b-script-drafting.md:125`、`02-script-doctor.md:84`、`05-handoff-output.md:560`、`agent-templates/sino/.claude/skills/video-storyboard/SKILL.md:18`：各补对应分支。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/01b-startup-triggers.md:180/:227/:287`、`02-startup-workflow.md:100/:162`：追问类补「不追问按 1.4 默认值继续 / 停 `draft` 写 memory 与轮次汇报」。
- `agent-templates/sino/.claude/skills/ops-direction/SKILL.md:36/:63/:150`、`ops-review/SKILL.md:192/:762`：点头类补「无人值守不改 `active` / 不升不删，只写提案进 memory 与轮次汇报」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G130 describe（3 个用例，共 17 条断言）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 329/329 通过。

**残留**：无。

### G131 · 06-core-format 图号确认 + 04 能力门报人 2 处镜像漏补 ✅ 已闭合（2026-12-20）

**用户原话**：「继续检查所有矛盾点，自行修复，按照你的建议，最后给我结果即可」（自主模式，按推荐项自定落地）。

**为什么**：
- `06-core-format.md:274` 的「发现图号混用时先修正或提示用户确认」与 G129 刚补的 `06-seedance2-adapter.md:94` 是同一规则的正文/适配器两份拷贝，只补一份会留下矛盾。
- `04-ai-video-storyboard.md:55`「等按能力门停下报人」与同文件 :53 画幅报人（G118 已补）同段相邻，`:224` 自检项也引用此处。

**落点**：
- `agent-templates/sino/.claude/skills/script-writing-studio/references/06-core-format.md:274`：「提示用户确认」后补「（无人值守轮次没有人可确认：先自行修正，修不好就停在 `draft`，把混用的编号写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- `agent-templates/sino/.claude/skills/script-writing-studio/references/04-ai-video-storyboard.md:55`：「停下报人」后补「（无人值守轮次照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）」。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G131 describe（1 个用例，2 条断言）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 330/330 通过。

**残留**：无。

### G132 · 账号封面骨架：确认、存档与制作前检测 ✅ 已闭合（2026-12-20）

**用户原话**：「按建议做，默认封面骨架设计后存档，未来所有设计都要依照规范。制作封面前先检测，如果检测没有默认封面骨架，走重新设计流程」。

**为什么**：
- 之前封面视觉没有账号级权威：每轮只参照对标号拆出的 `对标@<账号名> 封面设计规范`（会过期、是别人的体系），同一账号不同封面容易漂移；冷启动也只定方向 / 对标，没定自己的视觉系统。
- 封面骨架应是**永久资产**，不是按 30 天采样的推论：不传 `--sampledAt`、检测时忽略 `freshness`，否则半年后会被误判过期而重做视觉。
- 参考 `/home/hmcz/Projects/referer/baoyu-skills/skills/baoyu-cover-image` 只借六维选型（type / palette / rendering / text / mood / font）、26 个风格预设和「推荐 + 备选 + 用户点头」确认策略；**不搬**它的 raster-only、禁止 HTML 叠字、文字交给图片模型与自带生成后端 —— sino 仍走真实物料 / AIGC 无字底图 / `huashu-design` HTML + `xhs_render.mjs`。
- 无人值守（`autoRun` / 定时任务 / 心跳 / IM）没人可点头：不自己定骨架、不落 `spec.md`、不建 rule；正在做的素材停 `draft`，写当天 memory 与轮次汇报，避免自动档越权替用户定账号视觉系统。
- 检测三样齐全才算有骨架：台账 rule（`name=自有封面骨架`、`source=manual`、`status=active`）+ `ops/cover-system/spec.md` + 所需画幅 `skeleton-*.png`（`wechat-mp` 需 `skeleton-2.35x1.png` + `skeleton-1x1.png`）。任一缺失 = 没有默认封面骨架 → 重新设计；部分缺失只补缺、不推翻已确认部分。

**落点**：
- 新建 `agent-templates/sino/.claude/skills/ops-direction/references/cover-skeleton.md`：六维菜单 + 26 预设 + 优先级（`formAspect` / 平台硬指标 > 骨架 spec > 对标规范 > visual-director）、≤4 题确认流程（本地 HTML 零积分样张、不用 AIGC 出样张）、无人值守分支、出图通道、`spec.md` 模板、`skeleton-<画幅>.png` 命名、`自有封面骨架` rule 字段与存档流程、制作前检测硬闸。
- `agent-templates/sino/.claude/skills/ops-direction/SKILL.md`：新增「冷启动最后一步：确认账号封面骨架」节（有人：确认 + 存档 + 落 rule + 回写 `03-USER.md`；无人值守：不自己定骨架）。
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md`：「先规划，再动手」加封面骨架检测硬闸与缺失分支；版式 / 通道 / 自检 / 不要做全部改为依照 `ops/cover-system/spec.md`；对标规范降为参考。
- `agent-templates/sino/.claude/skills/ops-produce/references/visual-director.md`：第五节改为先检测骨架，缺失按 `cover-skeleton.md` 重新设计；通道表改为「骨架 spec 风格（对标规范仅对照）」。
- `agent-templates/sino/.claude/skills/ops-benchmark-analysis/references/cover-design.md`：第五节先检测骨架；对标规范只作参考、冲突以骨架为准；通道以骨架 spec 为准。
- `agent-templates/sino/.claude/skills/ops-benchmark-analysis/SKILL.md`：封面设计规范节标明只作参考，唯一权威是 `ops/cover-system/spec.md`。
- `agent-templates/sino/.claude/skills/ops-pipeline/SKILL.md`：Produce 门槛补封面骨架检测硬闸，缺失时有人重新设计 / 无人值守停 `draft`。
- `agent-templates/sino/.claude/rules/05-OPS.md`：「不在 `ops/assets/` 之外放成品」加 `ops/cover-system/` 例外（仅骨架母版）；新增「账号级封面骨架（永久资产，不过期）」节。
- `agent-templates/sino/.claude/rules/03-USER.md`：封面风格指向 `ops/cover-system/spec.md`。
- `agent-templates/sino/CLAUDE.md`：目录树加 `cover-system/`；说明骨架是账号级永久资产与制作前检测。
- 测试：`scripts/sino-template-references.unit.test.ts` 登记 `baoyu-cover-image` 上游、expected 列表加 `cover-skeleton.md`、新增 G132 describe（2 个用例，50 条 expect 断言）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 332/332 通过。

**残留**：无。

### G133 · 七平台最新违规规范调研落地：选题 / 制作前 / 制作后同源合规关 ✅ 已闭合（2026-12-20）

**用户原话**：「调研我们支持平台的最新违规规范，选题，制作前要严格遵循，制作后也需要根据违规规范审查是否内容违规」。

**为什么**：
- 7 个支持平台里只有小红书、抖音在 `compliance-gate.md` 有平台特化节；快手 / 视频号 / B站 / 知乎 / 公众号只有 `platform-profiles.md` 一行「禁忌」（创作口径，不是违规条款）—— 等于这 5 个平台制作和发布时没有可执行的违规判据。
- AIGC 标识只有 `publish-gates.md` 版权表一行「部分平台要求标注 AI 生成，按平台规则来」，没有国家《人工智能生成合成内容标识办法》（2025-09-01 施行）与各平台声明的可执行判据。
- 选题阶段 `ops-topic` 第 4 步合规门只写「平台会限流、封号，或者有法律 / 品牌风险」，没有指向唯一规则；制作前（plan 确认前）和制作后（发布前）虽已跑同一关，但规则本身不全。
- 没有「发布后被平台判定违规」的处置流程，踩过的平台规则不会沉淀。

**落点**：
- `agent-templates/sino/.claude/skills/ops-produce/references/compliance-gate.md`：
  - 新增「规则来源（调研日期 2026-12-20）」表：7 平台 + AIGC 标识办法的条款依据、版本日期、来源 URL（小红书《社区公约 2.0》2026-01-19 上线；抖音社区自律公约 + 规则中心公告；快手社区管理规范；视频号运营规范 + 营销信息发布规范 2023-05-08 生效；B站社区公约违规分类 + 投稿规范；知乎协议 2025-03-25 生效；微信公众平台运营规范）。
  - 「什么时候跑」从两处扩为三处：选题阶段（`ops-topic` 第 4 步只查一票否决，命中直接毙、不进自改循环）→ plan 确认前（文字全量）→ 发布前（文字 + 画面 + 素材 + AIGC 声明）。
  - 通用规则新增「一票否决（选题阶段先过）」与灾难 / 涉事未定性、对立歧视挂人、标题党题文不符、诱导互动与诱导分享、未成年人保护、站外导流与私下交易；扩写虚假宣传（虚假人设 / 伪装素人 / 伪造口碑 / 数据造假）、违禁内容（封建迷信 / 违禁品）、版权与搬运（转载冒充自制 / 未授权字幕 / 录屏 / 购碟压制 / 倍速倒放镜像补帧）。
  - 新增「AIGC 标识」节：显著标识、不冒充真实、不删改隐匿标识；发布页有「AI 生成 / 创作声明」选项必须如实勾选；未按平台要求声明 = 发布前不通过。
  - 补齐快手（诱导欺骗点击 / 标题党封面党 / 站外私下交易 / 假装亲历 / 不良价值观）、视频号（营销规范绝对化用语 / 恶意对比 / 线下交易 / 诱导点击 / 隐藏遮挡 / 广告显著标明 / 诱导分享关注）、B站（9 类违规 / 自制 vs 转载 / 涉事未定性 / 创作公平与低质）、知乎（协议违法 12 项 + 不良信息 9 项 / 事实与软文 / 搬运引流 / AIGC 显著标识）、公众号（诱导分享关注 / 标题党旧闻翻炒 / 低俗违法 / 营销外链 / 洗稿版权 / 违规后果）5 个平台特化节；小红书补《社区公约 2.0》反对制造对立、拒绝虚假人设、主动标明 AI、有序经营；抖音补虚假人设与矩阵号、同质化低质。
  - 判定写法补「发布后被平台判定违规怎么处置」：停同类选题、写当天 memory、提 `proposed` rule、汇报不自作主张申诉不删记录。
- `agent-templates/sino/.claude/skills/ops-topic/SKILL.md`：第 4 步合规门改为指向 `../ops-produce/references/compliance-gate.md` 的「通用规则 → 一票否决」+ 对应平台特化节，命中直接毙。
- `agent-templates/sino/.claude/skills/ops-topic/references/candidate-batch.md`：合规门指向同一份规则。
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md`：合规关段补「选题阶段已由 `ops-topic` 第 4 步按同一份规则筛过一票否决」。
- `agent-templates/sino/.claude/skills/ops-publish/references/publish-gates.md`：合规关由「跑两次」改「跑三次」（选题 / plan 前 / 发布前），发布前补素材来源 + AIGC 声明；版权表 AIGC 行改指 `compliance-gate.md`「AIGC 标识」节。
- `agent-templates/sino/.claude/skills/ops-produce/references/platform-profiles.md`：使用说明注明「禁忌」是创作风格口径，违规条款以 `compliance-gate.md` 对应平台节为准。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G133 describe（2 个用例，覆盖 7 平台节 / 来源表 / AIGC 标识 / 一票否决 / 三阶段同源）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` 334/334 通过。

**残留**：平台规则是动态文档（快手 / B站 / 公众号 / 视频号未标明确版本日期），下一轮调研时按来源表回读更新；`content-guard.mjs` 仍是出站敏感信息机器闸门，违禁词 / 限流词未做机器词表（靠合规关人读 + 平台特化节）。

### G134 · 平台规则来源每 30 天回读提醒（`sino-rule-check`） ✅ 已闭合（2026-12-20）

**用户原话**：「好」（回应「要不要我下一轮把平台规则回读做成一条定时提醒（比如每 30 天核对一次来源表 URL 是否变更）？」）。

**为什么**：
- G133 的来源表记的是 2026-12-20 调研当天的平台版本；平台规则是动态文档，超过 30 天没人回读，表里的版本日期和条款就会静默过期，合规关仍按旧条款放行。
- 台账规则有 30 天 `freshness` 机制，`compliance-gate.md` 的来源表没有对应的定期回读触发点。

**落点**：
- `src/renderer/components/ops/sinoDailyReview.ts`：新增 `SINO_RULE_CHECK_TASK_NAME = 'sino-rule-check'`、`SINO_RULE_CHECK_CRON = '0 9 1 * *'`（每月 1 日 09:00，约 30 天）、prompt 指向 `ops-produce/references/compliance-gate.md` 的「规则来源回读」一节。
- `src/renderer/components/ops/sinoRuleCheckClient.ts`：常驻任务接线（无开关，进入 sino 工作区就幂等 ensure）。
- `src/renderer/pages/Chat.tsx`：`ensureSinoRuleCheckOnce` 模块级守卫 + 挂载时与另外三条常驻任务一起调用。
- `agent-templates/sino/.claude/skills/ops-produce/references/compliance-gate.md`：来源表后新增「规则来源回读」一节（逐行打开 URL 比对版本 / 日期；没变只记 memory；变了更新表与特化节并提醒同步回模板仓库；打不开记「未核对 + 原因」不猜）。
- `agent-templates/sino/CLAUDE.md`：记录 `sino-rule-check` 是 App 建的常驻任务、不归 Agent 建。
- 测试：`src/renderer/components/ops/sinoDailyReview.test.ts` 新增 rule-check 两个用例；`scripts/sino-template-references.unit.test.ts` 新增 G134 describe（2 个用例）；两个文件 347/347 通过。

**残留**：模板仓库与工作区副本不自动同步 —— 工作区里改了规则只在汇报里提醒「同步回模板仓库」，回流仍靠人；任务真机触发未验（与另外三条常驻任务同一路径，首次触发要等到下个月 1 日）。

### G135 · 合规关结论落盘 + 机器闸门（`compliance-check.mjs`） ✅ 已闭合（2026-12-20）

**用户原话**：「好」（回应「要不要我把合规关也做成机器闸门（比如 `plan.json` 里写 `compliance: { checkedAt, verdict }`，发布前脚本校验「有结论且通过」才放行）？」）。

**为什么**：
- G133 / G134 把合规规则和来源回读补全了，但合规关仍是 prompt / SOP 约束，没有代码强制：`hamuna ops` CLI、`browser publish`、`publish-lock.mjs` 都不检查合规结论，`plan.json` 没有合规字段；唯一机器闸门是 `content-guard.mjs`，它只扫出站敏感信息，不回答「合规判定跑没跑、过没过、是不是发布前刚跑的」。
- 合规判定（这句话违不违规）靠人读规则，机器判不了；机器能卡的是「有没有跑过、结论是什么、是不是发布前刚跑的」—— 把这三件事落成 plan.json 字段 + 脚本校验，忘跑 / 不通过 / 过期三种情况就不再能静默放行。
- 不通过也要落盘（`verdict: "fail"`）：否则「跑了 3 轮没过」和「还没跑」在机器眼里一样都是缺字段，分不出该继续改还是该停。

**落点**：
- 新建 `agent-templates/sino/.claude/skills/ops-produce/references/compliance-check.mjs`：`--stage plan|publish --file <plan.json>`（位置参数等价 `--file`）；退出码 0 = 放行、7 = 不许往下走、2 = 用法错误；stdout JSON `{ ok, stage, problems:[…] }`。校验：`compliance.plan` / `compliance.publish` 存在且 `verdict: "pass"`、`checkedAt` 带时区 ISO、`rounds` 1–3；plan 阶段结论不晚于 `confirmedAt`；publish 阶段要求 plan 与 publish 都 pass、publish 不早于 plan、在 24 小时内、不在未来。`fail` 会被明确拦下，不当成「还没跑」。
- `agent-templates/sino/.claude/skills/ops-produce/references/compliance-gate.md`：新增「结论落盘与校验（机器闸门）」节：两阶段各写哪一格、校验命令、JSON 形状、字段说明、判据表。
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md`：「合规关跑两次」补落盘 `compliance.plan` + `--stage plan` 校验，退出码 7 不许确认 plan（不写 `confirmedAt`，无人值守不写 `autoApproved`）；Plan schema envelope 加 `compliance?`。
- `agent-templates/sino/.claude/skills/ops-publish/SKILL.md` 第 6 步二、合规：补写 `compliance.publish` + `--stage publish` 校验，退出码 7 不许进第 7 步。
- `agent-templates/sino/.claude/skills/ops-publish/references/publish-gates.md` §二：补「结论落盘是机器闸门」段指向脚本。
- 测试：新建 `scripts/sino-compliance-check.unit.test.ts`（15 个用例，spawn 真脚本覆盖 plan / publish 放行与拦住、时区、顺序、24 小时过期、未来时间、rounds、用法错误）；`scripts/sino-template-references.unit.test.ts` 新增 G135 describe（2 个用例）；`npx vitest run --project unit scripts/sino-compliance-check.unit.test.ts scripts/sino-template-references.unit.test.ts` 353/353 通过。

**残留**：闸门靠 SOP 调用（与 `content-guard.mjs` 同一层），没嵌进 `hamuna browser publish` 或 `publish-lock.mjs acquire` —— 跳过脚本直接发布仍不受机器阻拦；记录由 Agent 自己写，机器校验的是「记录存在且自洽」，不是「判定真的做对了」；真发布链路未验。

### G136 · 发布合规闸门进服务端 `browser publish`（不可绕过） ✅ 已闭合（2026-12-20）

**用户原话**：「下一步」（对应 G135 汇报里的下一步：「如果要让闸门真正不可绕过，下一轮把校验接进 `publish-lock.mjs acquire` 或 `browser publish` 入口。」）。

**为什么**：
- G135 的 `compliance-check.mjs` 是工作区里的文件，Agent 能改、也能跳过不跑；`publish-lock.mjs acquire` 同样在工作区里 —— 两个都不是真闸门。
- `hamuna browser publish` 是唯一合规发布通道，服务端代码随 App 打包，Agent 改不动；闸门放在 `handleBrowserPublish` 里才真正拦得住。
- 绕过向量：`--workspace` 能让 `workspaceFor(payload)` 指向别的目录 —— 所以闸门判定取「当前会话 workspacePath」优先，显式 workspace 只作兜底；`assetId` 用正则防路径穿越。

**落点**：
- 新建 `src/server/browser/ops-compliance.ts`：`isOpsWorkspace`（判据 `ops/state.json` 存在）、`planPathForAsset`（`ASSET_ID = /^[A-Za-z0-9][A-Za-z0-9_-]*$/` 防穿越）、`validatePublishCompliance`（纯函数，规则同 `compliance-check.mjs --stage publish`：plan/publish 都 pass、带时区 ISO checkedAt、rounds 1–3、5 分钟时钟偏差、publish ≥ plan、24 小时保鲜期）、`checkPublishCompliance`（读 `ops/assets/<assetId>.plan.json`）。
- `src/server/browser/browser-api.ts`：`BrowserActionPayload` 加 `assetId?: string`；新增 `checkOpsPublishCompliance(payload)`，在 `handleBrowserPublish` 平台 / 目标校验之后、`/api/browser/state` 之前调用；运营工作区缺 `--asset-id` 或校验不过直接返回 `success:false` + error / suggestedCommand / recoveryHint，不碰浏览器；非运营工作区行为不变。
- `src/cli/hamuna.ts`：`publish` 分支透传 `--asset-id`（`assertStringFlag` + 非空才进 body）；`TOP_HELP` 发布示例加 `--asset-id`。
- `src-tauri/src/commands.rs`：`CLI_VERSION` 107→108、`SYSTEM_SKILLS_VERSION` 139→140。
- 文档：`bundled-skills/hamuna-cli/SKILL.md`（发布示例与发布闸说明）；sino 模板 `ops-publish/SKILL.md`（第 7 步命令加 `--asset-id`，四道闸 → 五道闸，第 6 步说明服务端再校验）、7 份 `publish-*.md` / `wechat-mp-publish.md` 命令、`05-OPS.md` 发布纪律、`CLAUDE.md`、`HEARTBEAT.md`、`compliance-gate.md`、`publish-gates.md` §二。
- 测试：新建 `src/server/browser/ops-compliance.unit.test.ts`（20 个用例：规则正反例、读工作区、非法 assetId、与 `compliance-check.mjs --stage publish` 的 10 个 fixture cross-check）；`src/server/browser/browser-api.unit.test.ts` 新增 5 个闸门用例（缺 assetId / 缺文件 / fail / 过期拒且不调浏览器、通过放行、`--workspace` 绕不过、非运营工作区不变）；`src/cli/hamuna.unit.test.ts` 新增 assetId 透传用例；`scripts/sino-template-references.unit.test.ts` 新增 G136 describe。

**残留**：`browser click` 绕过仍靠 SOP 封禁（服务端自动放行名单机制未改）；非运营工作区（没有 `ops/state.json`）不受闸门约束；`publish-lock.mjs acquire` 保持只做互斥、不叠加合规校验（职责分离）；真发布链路未验；模板与工作区副本不自动同步。

### G137 · 选题 + 内容制作自检门（`selfcheck.mjs` + Rust store 闸门） ✅ 已闭合（2026-12-20）

**用户原话**：「选题和内容制作都要有自检门, 我们要确定自检范围」→ 多轮 grilling 敲定（只拦 Agent 写入、人豁免；选题新建必交 check.json；制作复用合规关并落 `selfCheck.plan` / `selfCheck.ready`；三闸共用 `rounds` 1–3）→「确认」。

**为什么**：
- 五道硬门（需求 / 差异化 / 可行性 / 合规 / 连载挂钩）+ 自我批判四问 + 同质取证，以及去 AI 味门（五维 ≥45/50）、综合质量闸（五维 ≥35/50），此前只写在 prompt 与 SOP 里：Agent 可以忘跑、没过就往下走、过了之后又改文案 —— 机器都看不见。和 G135 / G136 同一思路：模型判不了「写得好不好」，但机器能卡「有没有跑过、结论是什么、分数够不够、是不是成品刚跑的」。
- 选题是整条链最上游，烂选题在下游全流程照常跑完、产物看起来是对的；制作阶段则要卡在花钱之前（文字阶段）和成品置 `ready` 之前（成品阶段）。
- 只拦 Agent 写入（`OpsActor::Agent`，即 CLI → management API 那扇门），不外溢到 `OpsActor::User`：人在面板上没有自检文件输入口，也不该被流程闸拦住。存量选题 / 已 ready 老素材不回溯。

**落点**：
- 新建 `agent-templates/sino/.claude/skills/ops-produce/references/selfcheck.mjs`：`--stage topic|plan|ready --file <json>`；退出码与 `compliance-check.mjs` 同构（0 放行 / 7 拦 / 2 用法错）；stdout 只有 JSON `{ ok, stage, problems:[…], verdict?, checkedAt? }`。校验规则：topic = 五道硬门 verdict `pass` + 非空 evidence、`gates.difference.similarity`（`queries` 非空、`platforms` 含目标平台 + `"web"`、`verdict` `unique|adaptable|block`、`searchedAt` 带时区不超前 5 分钟）、`selfCritique` 四问非空、`stage: "topic"`、`verdict: "pass"`、`checkedAt` 带时区不超前 5 分钟、`rounds` 1–3；plan = `compliance.plan` + `selfCheck.plan.gates.aiFlavor/quality`（5 项 1–10、`total === sum`、aiFlavor ≥45 / quality ≥35、verdict pass）、`plan.checkedAt ≤ confirmedAt`；ready = plan 全部 + `compliance.plan` + `selfCheck.ready`（含 `platformSpec` 二值项：`checks` 非空、`measured ≤ limit`、有 `min` 时 `measured ≥ min`）、`ready.checkedAt ≥ plan.checkedAt`、`ready.checkedAt` 距今 ≤24h；所有 `checkedAt` 带时区且不超前 5 分钟。
- 新建 `scripts/fixtures/sino-selfcheck/cases.json`：三组共 36 用例（topic 13 / producePlan 10 / produceReady 13），时间用 `{{now}}` / `{{now-10m}}` 等 token 两边各自替换成 +08:00 ISO；新建 `scripts/sino-selfcheck.unit.test.ts`（38 用例：fixture 三组 spawn 真脚本 + 用法错误 exit 2 + 文件缺失 exit 7）。
- `src-tauri/src/ops_store.rs`：新增与脚本同规则的一套 Rust 校验（`validate_topic_selfcheck` / `validate_produce_selfcheck` / `check_asset_ready_selfcheck` 等）；`upsert_topic` 在 Agent 新建（`existing.is_none() && actor != OpsActor::User`）时读 `selfcheckFile`（路径 canonicalize + 必须在 workspace 内）并校验，不过直接拒；`upsert_asset` 在 Agent 首次置 `ready`（`draft → ready`）时读 `ops/assets/<assetId>.plan.json` 校验 `compliance.plan` + `selfCheck.plan` + `selfCheck.ready` 与时间规则；`selfcheckFile` 在 `merge_patch` 前 `patch.remove` 防止污染 `OpsTopic`。Rust 单测：新增 `selfcheck_rules_match_the_shared_script_fixtures`（`include_str!` 同一份 fixture cross-check）、`agent_topic_create_requires_a_passing_selfcheck_file`、`user_can_create_a_topic_without_a_selfcheck_file`、`agent_asset_ready_requires_a_passing_plan_selfcheck`；旧 topic 测试经 `topic_upsert` helper 自动带合法 check 文件、prediction 测试自动 seed 合法 plan.json。
- `src/cli/hamuna.ts`：`OPS_FIELDS.topic` 加 `selfcheckFile`；`buildOpsItem` 把相对路径按 `process.cwd()` 解析成绝对路径；`src/cli/hamuna.unit.test.ts` 新增 `--selfcheck-file` 透传用例。
- `src-tauri/src/commands.rs`：`CLI_VERSION` 108→109、`SYSTEM_SKILLS_VERSION` 140→141（并更新 `system_skills_tests` 断言与 `src/shared/systemSkills.ts` 常量到 141）；未动 `ADMIN_AGENT_VERSION`。
- 文档：`ops-topic/SKILL.md`（新增「自检门：新建选题要交 check.json」节 + 落台账命令加 `--selfcheck-file` + 全毙 / 2 轮换源 / `blockedOn` 规则 + 不要做补一条）；`ops-produce/SKILL.md`（新增「制作自检：三闸落盘」节 + Plan schema envelope 加 `selfCheck?` + 发布前自检 + 做完命令先跑 `selfcheck.mjs --stage ready` + 合规 3 轮与 selfCheck 共用 rounds）；`quality-gate.md`（返工上限 1 次 → 三闸共用 3 轮、补 platformSpec 说明）；`ai-flavor-gate.md`（简报正文不进 plan.json，分数结论进 selfCheck）；`05-OPS.md`（新增「自检门（G137）」表）；`agent-templates/sino/CLAUDE.md`（topic 行加 `--selfcheck-file` + 说明段）；`bundled-skills/hamuna-cli/SKILL.md`（topic 示例 + 速查示例带 `--selfcheck-file`、flag 说明与 ready 服务端闸）；**各层 SOP 入口同步**：`ops-signal/references/hot-riding.md`（热点落台账）、`ops-benchmark-analysis/SKILL.md`（写 topic）及 `references/work-deconstruction.md` / `references/video-decomposition.md`、`ops-topic/references/candidate-batch.md`、`ops-pipeline/SKILL.md`（Topic / Produce 门槛 + 无人值守完整一轮 2–3 步）都写明先过选题/制作自检门再落库 / 置 ready —— 否则这些入口的示例命令会被 store 拒，SOP 走不通；`scripts/sino-template-references.unit.test.ts` 新增 G137 describe（含各层入口指向自检门的断言）。

**残留**：脚本 `selfcheck.mjs` 在工作区里，Agent 能改或跳过 —— 真正的裁决在 Rust store（选题新建 / 首次 `ready`），脚本只是提前自检；plan 阶段（`selfCheck.plan`）没有服务端闸（靠脚本 + plan 确认流程）；`ready` 后编辑与选题状态流转不重验；机器校验的是「记录存在且自洽、分数达阈值」，不是「判定真的做对了」；真工作区跑一轮选题 → 制作为未验；模板与工作区副本不自动同步。


### G138 · 同质取证补真实结果链接（`similarity.samples`） ✅ 已闭合（2026-12-21）

**用户原话**：「选题出来之后看看平台上有没有重复内容，以及如何做出同选题差异化」→ 确认后「好」；随后要求「校验加上链接对应标题，文案，评论反馈」。

**为什么**：
- G137 落了 `gates.difference.similarity` 机器闸，但只校验 `queries` / `platforms` / `verdict` / `searchedAt` —— 这些全是 Agent 自己写的话，没有任何真实结果落点。写一个 `unique` 就能过差异化门，事后没人能复查当时搜了什么、平台上有几条同类。
- 加验证链接：`samples` 每个列出的平台至少一条 http(s) 链接（搜到的同题内容链接；真一条同题都没搜到时贴搜索结果页链接）。机器仍只验形状不验可达 —— 它拦不住「编一个能打开的链接」，但至少留下可抽查的落点，也让「没搜过」写不出自洽的 check。
- 光贴 URL 还说明不了它跟本题什么关系，每条样本再带 `title` / `copy` / `commentFeedback` 三个非空字符串：链接对应的标题、文案、评论反馈（没评论写「无评论」之类），事后能对上「这条到底讲了什么、观众在问什么」。

**落点**：
- `agent-templates/sino/.claude/skills/ops-produce/references/selfcheck.mjs`：`isHttpUrl` + `checkSimilarity` 校验 `samples` 非空数组、每项 `{ platform, url, title, copy, commentFeedback }`、`platform` 在 `platforms` 里、`url` 是 http(s)、`title` / `copy` / `commentFeedback` 非空字符串、`platforms` 每个平台至少一条样本。
- `src-tauri/src/ops_store.rs`：同规则 Rust 实现（`is_http_url` + `check_similarity`），`valid_topic_check` 测试夹具补 `samples`（含三字段）。
- `scripts/fixtures/sino-selfcheck/cases.json`：topic 用例的 `samples` 补 `title` / `copy` / `commentFeedback`，共 8 条反例（缺 samples / 缺某平台样本 / url 非 http(s) / sample platform 不在 platforms 里 / 缺 title / 缺 copy / 缺 commentFeedback / title 为空）。
- 文档：`ops-topic/SKILL.md`（形状示例 + 规则表 + 差异化门行）；`05-OPS.md`、`ops-benchmark-analysis/SKILL.md`、`ops-signal/references/hot-riding.md`、`bundled-skills/hamuna-cli/SKILL.md` 同步点出 `samples` 及三字段。
- `src-tauri/src/commands.rs`：`SYSTEM_SKILLS_VERSION` 141→142（samples）→143（三字段，并更新 `system_skills_tests` 断言）；`src/shared/systemSkills.ts` 常量同步 143。

**残留**：`samples` 只验形状（http(s)、平台覆盖、三字段非空），不抓页面确认链接可达 / 标题文案评论真是页面上那些；同质搜索本身仍靠 Agent 用 `hamuna browser search` 手动做，没有专用查重工具；存量选题 check.json 不回溯重验。
### G139 · 对标 / 爆款拆解 / 评论线索提速与 bench-find 关键词预筛 ✅ 已闭合（2026-12-21）

**用户原话**：「实跑一下 对标账户查找，近期爆款内容拆解，评论线索搜寻功能， 目前感觉整体时间偏长，希望压缩90%的时间达到同样的效果。尤其是对标账户查找，关键词拆分经常不准确，导致找到的对标账号和方向偏差较大」。

**为什么**：
- 耗时大头不是页面加载，是 `callApi` 在每个 `browser/*` 路由后强制注入拟人停顿（navigate 2–5s、click 0.3–0.9s、eval 0.6–1.6s、scroll 0.4–1.1s），加上 `humanScroll` 把 1400px 拆成 4–5 次小滚动、主页之间 `humanPause(1.5–3.2s)`。改前实测抖音 112s、小红书 277s。
- 关键词偏商品词时（「大模型API免费」「免费API」），搜索结果被 API 中转商 / 卖家霸屏，按粉丝 topN 直接开主页会把内容号全部挤掉；旧代码也没有输出简介，Agent 看不出候选是卖家。
- 拆解与评论采集原本要 Agent 自己拼 open/scroll/eval/net 多条命令，每条都叠拟人停顿。
- 快速模式的第一个坑：eval 停顿压到 5–15ms 后，SPA 还没渲染完就被读成空，bench-find 返回 0 条作品、搜索页报「没有解析到达人」。修法是渲染就绪轮询（搜索页 40×200ms、主页先等首批作品卡最多 4s），不是固定大 sleep。

**落点**：
- `src/cli/hamuna.ts`：`--fast`（`FAST_ACTION_PAUSE_MS` navigate 120–200ms / click 20–50ms / eval 5–15ms / scroll 10–30ms；`humanScroll` fast 一步滚完；主页间 80–180ms）；搜索 / 主页渲染就绪轮询；`SearchUserCard` 增加 `bio`（`extractBio`），`isSellerCard` 按昵称+简介识别卖家/中转/招商号，开主页前预筛卖家与粉丝区间并输出 `filtered`（raw/sellers/followerRange）；`NO_CANDIDATES_AFTER_FILTER` 区分「搜索页解析不到人」与「解析到但被预筛清空」；候选 JSON/人读输出带 `bio`；新增 `browser profile-works` 复合命令（打开主页 → 滚够 → 推发布时间 → 均赞/中位数，内部固定快速节奏）。
- `src/cli/hamuna.unit.test.ts`：callApi 静态断言改为快速/默认两态；208 tests 通过。
- 文档：`ops-benchmark/SKILL.md`（商品词不算本质词、卖家过半换人群处境/场景词、`--fast` 采集专用、预筛输出）；`ops-benchmark-analysis/references/data-collection.md`（首选 `profile-works`）；`ops-review/SKILL.md`（抖音评论默认收起、`feed-comment-icon` 第一个图标、`net` 40 条缓冲、`--index 0`、小红书 `xsec_token` + 自动发 `comment/page`）；`memory/topics/douyin.md`；`bundled-skills/hamuna-cli/SKILL.md`。
- `src-tauri/src/commands.rs`：`CLI_VERSION` 109→110、`SYSTEM_SKILLS_VERSION` 143→144；`src/shared/systemSkills.ts` 同步 144；模板镜像同步到 `src-tauri/resources/agent-templates/sino/` 与真实工作区。
- 真跑（2026-12-21，Linux Tauri dev，抖音/小红书登录态）：
  - 抖音 `bench-find "大模型评测" --fast` 15.8s（改前 112s，-86%）；`大模型测评` 17.4s；`AI工具测评` 预筛后候选超区间被清空（4.4s，正确报 `NO_CANDIDATES_AFTER_FILTER`）。
  - 小红书 `bench-find "AI工具推荐" --fast` 33.5s（改前 277s，-88%）；`大模型测评` 26.9s；`大模型测评` 找到 179 万粉 / 142 万粉内容号，`AI工具推荐` 找到 1.7 万粉号且门槛全过。
  - `profile-works` 抖音 3.9s / 小红书 4.0s，输出 works、均赞、中位数。
  - 评论线索：抖音主页点作品进 `?modal_id=…` → 点 `feed-comment-icon`（第一个）→ `net --match comment/list --index 0` → `scan-comments.mjs` 解析 13 条保留 1 条；小红书点 `xsec_token` 链接进详情页自动发 `comment/page` → `scan-comments.mjs` 正确识别 price 意图。采完 `browser close`。

**残留**：`--fast` 压缩的是采集等待，不是页面加载本身，单次搜索仍需 15–35s（主要是打开搜索页 + 3 个主页）；面向平台的写动作（publish / 投票 / 互动）仍保持默认拟人节奏；小红书候选卡简介只读到「笔记・N」，没读到真正 bio；抖音搜索词噪音（「大模型评测」命中汽车模型 / 玩具模型）靠 Agent 按文档换人群处境词，不是代码能完全拦；`profile-works` 抖音卡标题偶发取成账号名，待后续看 DOM 行序。

### G140 · bench-find 搜索词设计细化（命中方向目标） ✅ 已闭合（2026-12-21）

**用户原话**：「搜索词可否更详细一点，尽可能的命中方向目标」。

**为什么**：
- G139 只写了「4–6 个本质词 + 品类词 / 商品词不算」，没给拆词公式、长度上限、歧义行业词的处理和「跑完一个词怎么判命中」；Agent 仍可能写出「大模型评测」这类被车模 / 玩具模型占屏的词，或者只换近义词凑数。
- `bench-find` 是词驱动的搜索工具，代码无法改写出词；能拦住方向漂移的是拆词前一手的写法与跑完后的判据。

**落点**：
- 新建 `agent-templates/sino/.claude/skills/ops-benchmark/references/keyword-design.md`：取词来源（`03-USER.md` audience / direction / 已落库爆款标题）、`[人群身份/阶段] + [使用场景/处境] + [痛点或任务] + [内容形态]` 公式、三组正反例（AI 工具 / 露营 / Excel）、6–14 字与 2–4 个限定词、4–6 个本质词覆盖不同角度、行业词歧义加限定、主词命中后派生变体、跑完一个词的命中判据表（`filtered.sellers` 占比、前 20 条昵称 / bio 目标人群词比例、五维 ≥3 维、`NO_CANDIDATES_AFTER_FILTER`）、落进 `conclusion` 的最小搜索词记录。
- `agent-templates/sino/.claude/skills/ops-benchmark/SKILL.md` 第 1 步改写为公式 + 长度 + 覆盖角度 + 逐词判命中，并指向 `references/keyword-design.md`；保留测试钉住的 `4–6 个本质词` / `品类词不算` 等表述。
- `bundled-skills/hamuna-cli/SKILL.md` bench-find 段补关键词写法与跑完判据。
- `src-tauri/src/commands.rs`：`SYSTEM_SKILLS_VERSION` 144→145（同步把过期断言 `CLI_VERSION` 109→110、`SYSTEM_SKILLS_VERSION` 143→145）；`src/shared/systemSkills.ts` 同步 145；模板镜像同步到 `src-tauri/resources/agent-templates/sino/` 与真实工作区。

**残留**：仍是 SOP 层约束，`bench-find` 不会自动拒绝商品词 / 歧义词；小红书候选卡简介只读到「笔记・N」，判「方向跑偏」时小红书只能靠昵称与标题。

### G141 · 选账号方向前用 `AskUserQuestion` grilling 消除歧义 ✅ 已闭合（2026-12-21）

**用户原话**：「用户选择账号方向时 grilling 用户消除所有歧义，使用 askuser tool」。

**为什么**：
- 旧 `ops-direction` 写着「没有方向或 draft 直接写回」「你要补的是他自己没说但一定会同意」—— 等于 Agent 替用户猜完定位 / 受众 / 支柱 / 目标 / 节奏，只把结果当成品交回去；没说清的决策没有变成问题，歧义就沉进了 `directions`。
- 用户要的是写回前多轮 grilling：把决策树里前置已定的 frontier 一轮轮问完，只问决策、不问能自己查到的事实，且必须用 `AskUserQuestion` 工具而不是纯文本追问。
- 与旧「用户点了交给 Agent 整理就你来定」不冲突：grilling 是问决策不是求二次点头，问清后直接落库，写回后不再确认。
- 无人值守轮次没有人可答，不能假装 grilling，也不能自己把待定方向拍成 `active`。

**落点**：
- `agent-templates/sino/.claude/skills/ops-direction/SKILL.md`：「两个动作」表改为 draft 先 `AskUserQuestion` grilling 再一次写回；新增「写回前必须用 `AskUserQuestion` grilling 消除歧义」：先查事实（`03-USER.md` / `ops` / 粉丝数）且矛盾交用户裁决、7 项歧义清单（定位差异 / 受众场景 / 支柱边界 / 目标阶段 / 变现产品 / 节奏产能 / 平台形式）与合格答案、frontier 协议（每轮 1–3 题，依赖答案的题放下一轮）、选项要求（2–4 个互斥项、推荐项第一并标「推荐」+ 理由、header ≤12 字）、「都行 / 你定」不消歧（追问二选一，连续两次拒绝才按推荐默认）、问完直接 `--status active` 写回不再求点头、无人值守不假装 grilling（写 draft + memory + 待问 frontier）；逐平台形式倾向补用 `AskUserQuestion`。
- `agent-templates/sino/CLAUDE.md`：「方向是四段的前提」改为选方向先多轮 grilling 再拆五字段，并补无人值守不落 `active`。
- `scripts/sino-template-references.unit.test.ts`：新增 G141 describe，钉住硬闸关键措辞与 CLAUDE.md 同步。
- 模板镜像同步到 `src-tauri/resources/agent-templates/sino/` 与真实工作区 `~/.hamuna/projects/sino/`。

**残留**：仍是 SOP 层约束，`AskUserQuestion` 由 Agent 自觉调用，store 不会拦截 Agent 在没 grilling 时直接写 direction；真实会话里多轮 grilling 的题量 / 轮数尚未实跑校准；封面骨架仍是独立一次性 ≤4 题确认，不走本 grilling 循环。
### G142 · 最终推荐选题必须「反常识但合理」 ✅ 已闭合（2026-12-21）

**用户原话**：「目前的Agent最终选题偏常识化，没有吸引让人看下去的冲动。希望找到反常识但合理的选题」。

**为什么**：
- 旧选题链只要求 `--angle` 写一句「专业解读：这条里没人说清的一点是 XXX」；常识版题目也能填出这句话并通过差异化门，最终推给用户的题观众心里早有答案，没有点开冲动。
- 「反常识」和「合理」是对立的：只反转没依据就是标题党 / 造谣，会撞合规门；不加结构约束，Agent 容易用稻草人、个例当规律、或是「为反而反」凑反差。
- 需求门只证明「有人卡在这」，不等于「他们信的常识可以被反过来」；反常识必须在差异化门里独立取证，且不能当成综合分之外的第二排序器，否则无证据的怪题会靠「够反」排到前面。

**落点**：
- `agent-templates/sino/.claude/skills/ops-topic/SKILL.md`：差异化门判据升级为「反常识且有依据的 `--angle`」；新增「反常识闸：先写常识版，再写反常识版」——`commonBelief`（观众真信的常识）/ `claim`（与常识相反的一句话，同 `--angle`）/ `evidence`（至少一条可验证依据 + 机制解释）/ `boundary`（成立与不成立条件）四件套缺一就毙，列五类反转来源（成本 / 因果 / 条件 / 主流失效 / 数值边界）与三类不许互相顶替（需求证据 ≠ 反转证据、合规仍一票否决、同质 ≠ 观众预期）；自我批判 `angleDurability` 改问证据能否撑住；`--angle` 示例改为「反常识判断：大家默认…，其实… —— 因为…」；`--note` 必写反常识四项；自检 JSON 示例与规则表加 `gates.difference.counterintuitive`。
- `agent-templates/sino/.claude/skills/ops-topic/references/candidate-batch.md`：五步路径第 4 步先写常识版再定反常识版；撞题的反差要落在真常识上；补「反常识不是排序维度」——通过反常识闸后才能进综合分排序。
- `agent-templates/sino/.claude/skills/ops-signal/references/hot-riding.md`：六种角度是分类不是免检牌；「反向观点」无证据只是抬杠，不算反常识；`--angle` 示例与自检说明同步。
- `agent-templates/sino/.claude/rules/05-OPS.md`、`agent-templates/sino/CLAUDE.md`：自检门与选题出口同步 `counterintuitive` 四项。
- `agent-templates/sino/.claude/skills/ops-produce/references/selfcheck.mjs` 与 `src-tauri/src/ops_store.rs`：新增 `checkCounterintuitive` / `check_counterintuitive`，四项都须非空；`scripts/fixtures/sino-selfcheck/cases.json` 为全部 topic 用例补合法四项，并新增「反常识四项缺失 → 拦」「反常识 claim 为空 → 拦」；`ops_store.rs` 的 `valid_topic_check` 同步。
- `scripts/sino-template-references.unit.test.ts`：新增 G142 describe，钉住 SOP / 排序边界 / JS 与 Rust 校验 / fixture 同步。
- 模板镜像同步到 `src-tauri/resources/agent-templates/sino/` 与真实工作区 `~/.hamuna/projects/sino/`。

**残留**：机器闸只验四项非空，不能判断「观众是否真信这条常识」「证据是否真实充分」「反转是否偷换概念」，语义真假仍由 Agent 取证与人工复核兜底；存量已落库选题和旧 check.json 不回溯重验；没有真实跑一轮验证新选题的吸引力数据，下一轮真实选题后看点击 / 完播表现再校准。

### G143 · 吸收 SuperC 两条选题自检：前 2 秒四问 + 手里真能给什么 ✅ 已闭合（2026-12-21）

**用户原话**：「`/home/hmcz/Projects/referer/SuperC-Skill/skills` 这里选题方法论可否学习」→ 评估后「按这两条改」。

**为什么**：
- SuperC 的「评论区 / 私信真需求最高优先级」与 sino 2026-12-19 拍板的「评论不进选题」直接冲突；固定配比、固定完播阈值、三栏池、回看曲线拆题也分别与现有 60/25/15、设置里的爆款阈值、选题库、复盘数据字段重复或条件不够，所以只吸收两条。
- 「前 2 秒四问」（跟我有关 / 我在乎 / 和我想的不一样 / 我能马上看懂）里前三问已被需求门和反常识闸覆盖，第四问「马上看懂」补的是标题和角度的表达清晰度；放在 `shuorenhua` 之前做写法自检，不新增门 / 字段 / 分数，避免变成第二排序器。
- 「手里真能给什么」补可行性门只查素材 / 时间却放过空讲道理的缺口：要求写明具体交付物（实测 / 复算数据 / 步骤清单 / 踩坑 / 一手资料 / SKU 事实）及来源，沿用现有 `gates.feasibility.evidence`，不扩展 schema。

**落点**：
- `agent-templates/sino/.claude/skills/ops-topic/SKILL.md`：可行性门行补「手里真拿不出具体东西」；新增「可行性门：手里真能给什么」并明确写进 `gates.feasibility.evidence`、不是新增门和字段；新增「先过前 2 秒四问，再过 `shuorenhua`」四问与「不新增门 / 字段 / 分数，不参与综合分排序」；自检示例 `feasibility.evidence` 改为具体交付物；规则表、推给用户、不要做同步。
- `agent-templates/sino/.claude/skills/ops-topic/references/candidate-batch.md`：五步路径可行性门写清手里真能给什么。
- `agent-templates/sino/.claude/skills/ops-signal/references/hot-riding.md`：热点角度定稿前过前 2 秒四问；自检说明补可行性 evidence 要求。
- `agent-templates/sino/.claude/rules/05-OPS.md`、`agent-templates/sino/CLAUDE.md`、`agent-templates/sino/.claude/skills/ops-pipeline/SKILL.md`：自检门与选题四段表同步两条自检。
- `scripts/sino-template-references.unit.test.ts`：新增 G143 describe，钉住四问 / 可行性交付物 / 不新增门字段排序 / 文档同步。
- 模板镜像同步到 `src-tauri/resources/agent-templates/sino/` 与真实工作区 `~/.hamuna/projects/sino/`。

**残留**：两条仍是 SOP 层自检，store 不校验「是否真的 2 秒看懂」和「交付物是否真实充分」（只验 `evidence` 非空）；未引用 SuperC 原文，也没有新增评论 / 私信 / 固定阈值 / 回看数据采集；需真实跑一轮选题看标题点击与完播表现再校准。

### G144 · 堵住 Agent 手工补自检 / 凭记忆重建 plan（shuorenhua 调用方式 + 磁盘唯一事实源 + envelope 校验） ✅ 已闭合（2026-12-21）

**用户原话**：粘贴 2026-12-21 一段 sino 执行日志（`shuorenhua CLI 不可用。直接按规则手工改稿` / `plan.json 还没建（上一轮 compaction 前建了但没保存进来）。直接现在建` / 连续补 `selfCheck` 字段直到 `selfcheck.mjs` exit 0）→「Agent自动随便补内容了」。

**故障链（`~/.hamuna/logs/2026-12-21-d7b5e7b5-….log`，模型 `agnes-3.0-flash`）**：
- `ai-flavor-gate.md` 只写「真的跑一遍 shuorenhua / 调用 `~/.hamuna/skills/shuorenhua`」，没写工具入口。Agent 用 Bash + python3 找 CLI 失败 → 宣称「CLI 不可用」→ 「直接按规则手工改稿」覆盖 `copy.md`，并把自评从 43/50 改成 47/50。历史会话里 shuorenhua 是通过 `Skill` 工具调用的，不是 CLI。
- 上下文反复 auto-compaction 后，Agent 断言「plan.json 建过但没保存进来」，直接新建 `plan.json`：缺 `version` / `topicId` / `steps`，却写满 `selfCheck.plan` / `selfCheck.ready`（`basis` 写「shuorenhua 定稿」但从未运行；`checkedAt`/`confirmedAt` 填 `12:45`，实际约 `14:27`；`platformSpec` 写图片数 7，当时 export 目录为空）。
- `selfcheck.mjs` 与 Rust `validate_plan_part` 都只读 `selfCheck` / `compliance`，不认 envelope，所以这个只有自检字段的壳文件 `exit 0` 通过。plan 阶段原本就没有服务端闸。

**改法**（根因在 SOP 的调用方式缺失 + 失败策略缺失 + 没有「磁盘优先于记忆」规则；机器闸补上 envelope）：
- `ops-produce/references/ai-flavor-gate.md` 第一层：写明用 `Skill` 工具调 `shuorenhua`（`{"skill":"shuorenhua"}`）、目录里没有 CLI 不要用 Bash/python 找；工具失败就写 `verdict:"fail"` 停 `draft` 报原始错误，不许手工改稿冒充定稿、不许把分数写成过线；分数只能来自这一版稿子刚跑完的一遍；压缩/换会话后要在当前稿真重跑、`checkedAt` 写当前时间、文件不在不许补建。
- `ops-produce/SKILL.md`：第一层的引用同步；新增「上下文被压缩 / 换会话接手：磁盘是唯一事实源」规则；补「脚本只验形状/阈值/时间顺序，验不了真的跑过」与 `platformSpec` 实测要求；规则列表补 envelope 规则。
- `ops-topic/SKILL.md`：标题/角度过 `shuorenhua` 写明 `Skill` 工具入口与调不到就停。
- `05-OPS.md` 自检门：补 Skill 调用方式 + 失败即停、磁盘唯一事实源 / 不许凭记忆补写、envelope 校验写进 store 闸门表。
- `agent-templates/sino/CLAUDE.md`：「总纲」与 `--selfcheck-file` 段同步 Skill 调用与磁盘优先。
- `selfcheck.mjs` + `src-tauri/src/ops_store.rs`：`validatePlanPart` / `validate_plan_part` 增加 envelope 校验（`version === 1`、`assetId` / `topicId` 非空、`steps` 为对象），共享 fixture 新增两条拦截用例（缺 steps 壳 plan / 缺 version 等）；Rust `seed_ready_plan` 测试构造补 envelope。
- `scripts/sino-template-references.unit.test.ts`：新增 G144 describe，钉住 Skill 入口 / 失败即停 / 磁盘优先 / envelope 校验与 fixture。
- 模板镜像同步到 `src-tauri/resources/agent-templates/sino/` 与真实工作区 `~/.hamuna/projects/sino/`。

**残留**：机器仍验不了「分数是不是真的」「shuorenhua 是否真的跑过」——这是语义真伪，靠 SOP 失败策略与下次实跑观察；`checkedAt` 填一个过去的假时间（脚本只拦超前 5 分钟）仍无法机器识别；复跑一轮完整 produce 验证新 SOP 生效。


### G145 · 图文走 baoyu-xhs-images、封面设计走 baoyu-cover-image（backend 固定媒体中心 hamuna vc） ✅ 已闭合（2026-12-21）

**用户原话**：图文走baoyu-xhs-images skill, 封面设计走 baoyu-cover-image。

**为什么 / 与 G132 的冲突**：G132（2026-12-20）把 baoyu-cover-image 只当「选型菜单」，明文裁决「不搬 baoyu 的 raster-only / 禁止 HTML 叠字 / 把文字交给图片模型 / 自带生成后端」，封面仍走 `huashu-design` HTML + `xhs_render.mjs` + AIGC 无字底图。用户新指令直接反转了这条裁决：两个 baoyu skill 整包引入（`agent-templates/sino/.claude/skills/baoyu-cover-image/` 与 `baoyu-xhs-images/`，保留上游 MIT LICENSE + 写 `VERSION`，让 vendored 出处测试整包跳过），图文卡片与封面设计都走 skill 自己的选型与流程，图片 backend 在 sino 固定为媒体中心 `hamuna vc`（skill 自带的 Codex / Cursor / `baoyu-image-gen` 本机不存在：不找、不装、不换、不问人）。代价明确：文字由图片模型画（推翻「文字不进模型」），错字 / 溢出靠改 prompt 重生成并换新 `--key` 保留旧候选，不用 ImageMagick / Pillow / Canvas / HTML / OCR 改位图（skill 的 ⛔ No bitmap text patching）。

**改法**：
- `generation-channels.md`：重写 §3.8（封面走 `baoyu-cover-image`：六维选型、`--quick --aspect <画幅>`、prompt 写进 `ops/assets/<ASSET_ID>/prompts/cover-<画幅>.md` 再 `$VC i2i|t2i --prompt-file ... --key "$ASSET_ID-cover" --wait --out`；有真实物料带参考图，没有才 `t2i` 且 plan 写明「无真实物料，AIGC 补底图」；raster-only + No bitmap text patching；`wechat-mp` 另出 2.35:1 900×383 + 1:1）与 §3.9（图文走 `baoyu-xhs-images`：三个方向内部走完不问人、`--yes`、先出封面作 anchor 后续 `--ref`、`prompts/NN-{type}-{slug}.md`、画幅按 `formAspect` 三档不采用 skill 默认 3:4、失败只重试失败项一次）。§0 表格 `image_text` 行、§四工具缺失表（baoyu skill 不在 → 报人同步模板，不拿 huashu-design 顶替）、§五产物落盘（prompts 目录随产物留档）同步。
- `ops-produce/SKILL.md`：`image_text` 第 3–8 步改走两个 baoyu skill；plan schema `paradigm` 含义改为 skill 选中的 style / layout 组合名；封面硬闸段（骨架检测保留）通道句改为 `baoyu-cover-image` + `hamuna vc`；`wechat-mp` 正文排版仍走 `wechat_html.mjs`，封面按 §3.8；兜底句与「完整规则」句同步。
- `visual-director.md` §五：通道表改为 baoyu-cover-image + hamuna vc（实拍有物料 i2i / 无物料 t2i / 其他风格 t2i），删「无字底图」「HTML 叠字」；保留骨架检测与「一眼就懂」三问，出图步骤写 prompt 落盘、`--quick --aspect`、换新 `--key`、逐张看字。
- `cover-skeleton.md`：六维 / 26 预设仍作选型菜单，但出图直接走 `baoyu-cover-image`；样张改用 `baoyu-cover-image` + `hamuna vc` 生成（先 `hamuna vc credits` 看余额），删「明确不照搬 baoyu 红线 / 禁止 HTML 叠字 / 不用 AIGC 出样张」；§五标题与正文重写。
- `cover-design.md` §五、`ops-benchmark-analysis/SKILL.md`、`xiaohongshu-viral-methodology.md`、`wechat-mp-article.md` 同步通道表述；模板 `CLAUDE.md` skills 树登记两个 baoyu skill 目录。
- `scripts/sino-template-references.unit.test.ts`：出处登记补 `baoyu-xhs-images`；重写图文三范式 / 封面 HTML 叠字 / 图文 huashu-design 三条契约与 G57 B1 / 小红书方法论 / cover-design 通道断言；G132 describe 去掉反转条款；新增 G145 describe 钉住两个 skill 的 LICENSE / VERSION、§3.8 / §3.9 新通道、No bitmap text patching、prompt 落盘、`--yes` / `--quick --aspect`、wechat-mp 分支保留。

**测试**：`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` → 359 passed。

**残留**：`cover-text.mjs` 旧脚本仍留在磁盘（不再被封面 SOP 引用，测试只保留文件存在断言），后续可随模板清理；`xhs_render.mjs` 仍随 bundled `huashu-design` skill 分发（测试保留脚本自身契约），只是 sino 封面 / 图文 SOP 不再走它；新通道未用真实 `hamuna vc` 跑一轮完整封面 / 图文出图，需实跑验证模型对中文字形的稳定性与 `--key` 幂等行为；模板镜像需同步到真实工作区（`~/.hamuna/projects/sino/` 尚未含两个 baoyu skill 目录）。

### G146 · 冷启动询问清单唯一权威 + 每次会话开始先查初始化是否完整 ✅ 已闭合（2026-12-21）

**用户原话**：「还需要确定一下冷启动询问内容，同时，如果不小心关掉了，每次优先检查冷启动是否初始化完成，如果未初始化完整，则重新进入冷启动grilling阶段」。

**为什么**：
- 冷启动询问内容原本散在三处且互不一致：向导派工文案 `ops.wizard.dispatch.afterLogin` 列 11 项、`03-USER.md` footer 列 6 项、`ops-direction/SKILL.md` 列 7 项决策 + 逐平台形式倾向；没有一份写清「问什么、按什么顺序、落到哪个文件 / 字段」，Agent 读哪份取决于会话先加载什么。
- 向导点「完成，交给 Sino」会写 `sinoOnboardedAt` 并派一条消息，但模板 `CLAUDE.md`「每个会话开始」1–5 步没有冷启动检查；用户中途关掉 App 后，下一次会话直接进入正常运营，Agent 不会续问，画像和方向永远停在半成品（`isProfileFilled` 只要任一字段非空就算填了，更看不出缺项）。
- 把「进度」放在对话记忆里必然在压缩 / 换会话后蒸发；唯一可靠事实源只能是磁盘（`03-USER.md` + 台账 + `ops/cover-system/`）。

**改法**：
- 新增 `agent-templates/sino/.claude/skills/ops-direction/references/cold-start.md` 作为唯一权威：三件完成判据（`03-USER.md` 24 标签中 22 个必填非空，`典型开头` / `典型结尾` 可空；至少一个已登录平台且每个已登录平台有 `status: active` 方向五字段全非空；封面骨架三样：`自有封面骨架` active manual rule + `spec.md` 非空 + 画幅矩阵对应 `skeleton-*.png`）；每次会话开始第 0 步先检测；中断续问五条（磁盘唯一进度源、从第一缺项续问、答一项写一项、用户说停只停本轮并写 memory、无人值守不假装 grilling）；三阶段询问清单（画像六维必填标签顺序 → 方向 7 决策 + 逐平台形式倾向 → 封面骨架 ≤4 题 + 样张 + 点头存档）；全部遵守 `AskUserQuestion` 一次 ≤3 题、推荐项第一等既有 grilling 硬闸。
- `agent-templates/sino/CLAUDE.md`「每个会话开始」前加第 0 步：先查冷启动初始化是否完整，未完成本轮先续接 grilling，不先出选题 / 做稿。
- `ops-direction/SKILL.md` 冷启动节顶部指向 `references/cold-start.md`；顺手修掉残留的「本地 HTML 渲染零积分样张」，改为 `baoyu-cover-image` + 媒体中心 `hamuna vc`（与 G145 一致）。
- `ops-pipeline/SKILL.md` 优先级表最前加「冷启动（最先）」行。
- `.claude/rules/03-USER.md` footer 改为指向 `cold-start.md` 的询问清单并写明答一项写一项、下次会话接着问（不覆盖真实工作区的用户版本）。
- zh-CN / en-US `chat.json` 的 `ops.wizard.dispatch.afterLogin` 开头补「每次会话先按 `cold-start.md` 检查 / 续问 / 每次最多 3 题、答一项写一项」，保留原 6 步与既有断言关键词。
- `scripts/sino-template-references.unit.test.ts`：出处预期表登记 `ops-direction/references/cold-start.md`，新增 G146 describe 钉住判据 / 续问规则 / 各文件接线与 HTML 残留已清；`OpsWizard.test.tsx` 补 `cold-start.md` 与「每次会话一开始先按」断言。

**测试**：`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` → 361 passed（含新增 2 条）。

**残留**：仍为 SOP 层约束——「初始化完成」检测与续问由 Agent 每次会话读 `CLAUDE.md` 第 0 步后自行执行，App 侧 `sinoColdStart.ts` 只看三件「一件都没做」才自动弹向导，不判定「半成品」；真实关掉 App 再进入会话的续问尚未实跑验证。

### G147 · bench-find 从「关键词搜达人」改为「搜爆款作品 → 作品作者」 ✅ 已闭合（2026-12-21）

**用户原话**：「bench-find找对标账号的逻辑也有问题。目前是直接根据关键词找用户，不对，应该是根据关键词先找爆款作品，通过作品去找用户」。

**为什么**：`bench-find` 原来在搜索页直接解析达人卡，按粉丝排序取候选池 —— 搜出来的是「关键词命中的大号」，不是「做出过关键词相关爆款内容的号」。找对标的目的是找「这条赛道最近什么内容爆了、谁做爆的」，从达人卡出发会漏掉粉丝不多但单条爆款的新号，也会被搜索页里大量卖家 / 招商号淹没。从作品出发才能先确认「真的有爆款」，再顺作者回主页筛量级。

**改法**：
- `src/cli/hamuna.ts`：`benchSearchUrl` 抖音改 `?type=video`，小红书保持笔记结果页（不再点 `#user`）；新增作品卡 DOM 解析（`SEARCH_WORK_QUERY` / `XHS_SEARCH_WORK_QUERY` → `worksFromSearchEval`）→ 按 `--min-likes` 筛爆款作品并按最高赞作品排序去重出作者（`hotWorkAuthorsFromWorks`）→ 巡检 `max(3×topN, 12)` 个作者主页读头部统计与简介（`PROFILE_HEADER_QUERY` / `profileHeaderFromEval`，支持数字在前 / 标签在前两种排版）→ 卖家信号与粉丝区间预筛 → `pickTopByFollowers` 取 topN → 沿用 `captureProfilePages` / `summarizeRecentLikes` / `judgeCandidate`。`--min-likes` 兼作爆款作品下限与最近 N 条均赞门槛；`filtered` 改为 `{ rawWorks, belowLikes, authors, inspected, sellers, followerRange }`；错误码保留并新增 `NO_CANDIDATES_AFTER_FILTER`（读到作品但无达标爆款 / 筛完无候选）。
- 文档同步：`ops-benchmark/SKILL.md`、`references/keyword-design.md`（卖家判别改 `sellers / inspected` + 新增 `authors === 0 && rawWorks > 0`）、`ops-direction/references/launch-standard.md`、`agent-templates/sino/CLAUDE.md`、`bundled-skills/hamuna-cli/SKILL.md`、`src/server/admin-api.ts` 帮助文本。
- `src-tauri/src/commands.rs`：`CLI_VERSION` 110→111、`SYSTEM_SKILLS_VERSION` 145→146。
- `src/cli/hamuna.unit.test.ts`：删旧达人卡解析测试，新增作品解析 / 爆款作者排序去重 / 主页头统计排版 / 搜索 URL 测试；`scripts/sino-template-references.unit.test.ts` 新增 G147 describe。

**测试**：`npx vitest run --project unit src/cli/hamuna.unit.test.ts` → 206 passed；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` → 见提交记录。

**残留**：本机无法启动真实浏览器（`hamuna browser status` 报 `HAMUNA_PORT not set` / 模块缺失），新 DOM 查询（抖音作品卡、小红书笔记卡、作者主页头部统计）按既有语义锚点与稳定类名编写，尚未在真实登录页面上验证；首次实跑若卡片结构有变，按 `no candidates` / `filtered` 计数定位选择器。模板镜像与 `~/.hamuna/projects/sino/` 需同步。

### G148 · 新登录平台触发增量冷启动 ✅ 已闭合（2026-12-21）

**用户原话**：「有一个问题，如果我先登录抖音账号进行冷启动了，又登录了小红书，是否也需要检测出来进行新登录平台的冷启动？」

**为什么**：原判定里方向一项已写「每个已登录平台都有一条 active 方向」，逻辑上会因小红书缺方向而再次不完整；但「22 个必填标签非空」把 `各平台内容形式倾向` 当成一个整体标签，抖音填了即非空，新平台不会触发缺项；CLAUDE.md 第 0 步也只列 22 标签，容易被读成「一次填完永久完成」。

**改法**：
- `ops-direction/references/cold-start.md`：判据 1 的 `各平台内容形式倾向` 明确为「每个已登录平台各一条，缺某平台一条即缺项」；判据 2 下声明「已登录平台集合是动态的」；第二节加「新登录平台（增量冷启动）」条目：按续问规则只补新平台缺项（形式倾向 + 方向五字段 + active），不重问画像 / 不重做已有平台方向与封面骨架；画幅缺口留到制作前按 `cover-skeleton.md` 第七节补（需用户点头）；同一会话内登录后立即补一次第 0 步检测，退出登录的平台不计入缺项。
- `agent-templates/sino/CLAUDE.md` 第 0 步同步一句动态集合与增量冷启动口径。
- `scripts/sino-template-references.unit.test.ts` 新增 G148 describe 钉住以上契约。

**测试**：`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` → 后续验证。

**残留**：仍是 SOP / 文档层检测，没有 App 侧代码在登录成功瞬间强制触发第 0 步；跨会话的增量冷启动要等真实登录新平台后再实跑验证。

### G149 · 向用户确认一律用 AskUserQuestion 且一次最多 3 题 ✅ 已闭合（2026-12-21）

**用户原话**：「如果Agent想让用户确认某些问题，必须使用Askuserquestion，并且一次最多问3个问题」。

**为什么**：`AskUserQuestion` 与「每轮最多 3 题」原本只写在 `ops-direction/SKILL.md` 的 grilling 硬闸和 `cold-start.md` 里；ops-topic 选题确认、ops-produce 形态 / 素材确认、ops-benchmark 候选点头、ops-schedule / ops-review 等其余流程只说「问人 / 让用户点头」，没规定提问形式 —— 这些流程仍可能把问题写成正文、一次抛五个问题等用户打字回复。规则散落在两处，新 skill 也要再抄一遍。

**改法**：
- `agent-templates/sino/CLAUDE.md` 在「红线」前新增全局唯一规则节「向用户确认：只用 AskUserQuestion，一次最多 3 题」：凡让用户确认 / 选择 / 拍板的提问必须调用 `AskUserQuestion`，不许正文等回复；一次最多 3 题；每题一个决策、2–4 个互斥选项、推荐项第一 + 理由、header ≤12 字；能自己查到的事实不问；用户说「都行」时用 `AskUserQuestion` 二选一确认；无人值守 / 工具不可用时不调用、写 memory 与轮次汇报；发布平台审批闸不归本节管。
- `ops-direction/SKILL.md`、`cold-start.md` 的既有 grilling 硬闸指向该节（保留原细则，不删除）。
- `scripts/sino-template-references.unit.test.ts` 新增 G149 describe 钉住全局规则与两处指向。

**测试**：`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` → 365 passed。

**残留**：规则为 SOP 层约束，平台 / 工具本身不会替 Agent 强制调用 `AskUserQuestion`；其余 ops-* skill 的「问人」措辞未逐条改写成「用 AskUserQuestion」，靠 CLAUDE.md 全局规则覆盖。

### G150 · 模板升级必须完整同步 skills / CLAUDE.md / HEARTBEAT.md ✅ 已闭合（2026-12-21）

**用户原话**：「sino 中 skills需要完整同步还有CLAUDE.md还有HEARTBEAT.md」。

**为什么**：`template_sync.rs` 原来的 `user_modified` 规则是「工作区副本被改过就归用户，从此不再由 App 管」。这条规则看起来保护用户，实际后果是升级到不了用户的 SOP：工作区里的 `CLAUDE.md`、`HEARTBEAT.md`、`.claude/skills/**`、`.claude/rules/01-IDENTITY.md` / `02-SOUL.md` / `05-OPS.md` 一旦被用户或工作区里的 Agent 编辑过一次（哪怕只是加了一句实测笔记），后续每次升级 template_sync 都把它记进 `user_modified` 并跳过 —— 新版规则、修好的脚本、新 skill 全部卡在旧副本外面，用户以为升级了其实没变。`userOwned`（`.gitignore` / `03-USER.md` / `04-MEMORY.md` / `memory/` / `ops/`）才是「归用户」的边界。

**改法**：
- `src-tauri/src/workspace_files/template_sync.rs`：去掉 `Some(current)` 分支的 `user_touched` 冻结；凡不在 `userOwned` 里的模板文件，缺失就补、陈旧就覆盖、被编辑过也照样覆盖成模板版本。`user_modified` 字段保留，含义收窄为「工作区路径是目录 / 软链接，或退役文件无法证明是我方发的」—— 不覆盖也不删除。
- `backup_existing` 的备份文件名改为 `<rel_path>.<sha256前8位>.bak`，并跳过已存在的同 hash 备份：否则下一次升级会把上一次捕获的用户编辑覆盖掉，备份等于没有。
- 测试 `keeps_a_file_the_user_edited_after_we_wrote_it` 换成 `overwrites_a_template_owned_file_the_user_edited_and_backs_it_up`：验证模板前进 v2、工作区被改 `mine` → 覆盖成 v2、备份里有 `mine`；模板再到 v3 → 仍收敛且 v1 备份不被覆盖。
- 强同步会覆盖本机两个 builtin 工作区（`~/.hamuna/projects/sino`、`/home/hmcz/图片/pangpang`）里工作区独有的经验，先把它们回灌 `agent-templates/sino/`（模板是单一源），再合入强同步：`ops-review/references/scan-comments.mjs` 的 `pathToFileURL(process.argv[1])` 中文路径守卫（手拼 `file://` 在含中文的工作区路径下永不相等，脚本 exit 0 却什么都不做）；`ops-review/references/platform-metrics.md` 小红书 2026-12-14 实测（端点 B 结构、`内容分析` 端点 / 字段映射 / DOM 数字顺序警告）；`.claude/rules/02-SOUL.md` 2026-12-19 例外句「用户说的状态也只是线索」。
- 不收进模板：工作区 `publish-douyin.md` 里 2026-12-20 的抖音图文实测段落到模板（G89 / G101 已定平台固定形态禁止抖音图文，模板只留能力记录，不接执行配方）；工作区旧版 `scoring-and-benchmarks.md` 比模板落后（模板已改「头部组」口径），以模板为准。

**测试**：`cargo test --manifest-path src-tauri/Cargo.toml --lib workspace_files::template_sync` → 18 passed；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts scripts/sino-scan-comments.unit.test.ts` → 391 passed（`sino-template-references` 新增 G150 describe 钉住三处回灌；`sino-scan-comments` 新增含中文路径目录实跑脚本的回归测试）。

**残留**：用户 / Agent 对模板文件的下一次就地编辑仍会在下一次升级被覆盖（旧副本在 `~/.hamuna/template-backups/<workspace-key>/` 留底）；想让改动永久生效必须回写 `agent-templates/sino/` 并按路线图落条目。说明：本机工作区里 2026-12-20 抖音图文实测记录会随本次强同步从 `~/.hamuna/projects/sino` 移除（备份留底）。

### G151 · Sino 内容产出活人感（角色扮演规范逐条适配进现有去 AI 味门） ✅ 已闭合（2026-12-21）

> **后续变更（G163，2026-12-24）**：本条中的「先 `shuorenhua` 改稿再按活人感层验收 / 重喂 shuorenhua」环节已被用户推翻，改为 Agent 直接按 `ops-produce/references/liveness.md` 重写并自评五维；十节映射、八红线、自检六问与 `scores[3] ≥8` 机器门继续保留。

**用户原话**：「我想让Sino Agent有活人感，包括Agent写出来的东西，参考如下规范：」（附「角色扮演与对话演绎」10 节规范：最高原则与底层逻辑 / 情绪系统 / 台词工艺 / 独立性认知盲区边界 / 关系梯度 / 身体语言环境交互 / 叙述风格去 AI 味 / 多轮对话连贯性 / 特殊高压场景 / 八条硬性红线与回应前内部自检六问）。三点裁决：**作用面 = 内容产出为主**（选题、标题、口播稿、图文文案、封面文案、评论回复、复盘拆解；对用户汇报保持 `02-SOUL.md` 不引入摆烂 / 冷场 / 不配合）；**落点 = 扩现有门**（并入 `ai-flavor-gate.md` + `selfcheck.mjs` + Rust store，不动 gate 结构、不造第二套）；**冲突条款 = 全量吸收并逐条改适配**（写成完整映射表）。

**为什么**：去 AI 味门原来只有 `shuorenhua` 一层风格规则和五维表里「活人感 | 有体感细节 vs 机械生硬」一行，没有可执行判据 —— 评分可以靠总分凑过线（其他四维拉高、活人感 6 分也过），也没有说清「角色扮演规范里哪些条款能搬进无人值守内容流水线、哪些不能」。原规范是面向角色扮演对话写的，直接搬会与 Sino 的硬闸冲突（无人值守必须交付完整内容、陌生人视角前 6/50/200 字、真实素材第零层、合规关）；不翻译就落不了地。

**改法**：
- `agent-templates/sino/.claude/skills/ops-produce/references/ai-flavor-gate.md`：新增「活人感层（G151，写稿时按它写、shuorenhua 交回后按它验收）」节 —— 明确作用面（观众 / 平台可见文案 + 复盘拆解；不作用于对用户汇报）、与硬闸的优先级（合规 / 第零层 / 陌生人视角 / 保真层赢）、**十节规范 → Sino 内容产出映射表**（逐条写清做法与明确排除项：允许不配合 / 冷场 / 摆烂不搬进无人值守，私欲偏见不越合规，偶尔跳脱不挤占前 200 字，不编造「有人问我」等）、**活人感层八条硬性红线**、**回应前内部自检六问**（只在内部过一遍不输出）；评分表「活人感」行指向本层判据，加单项门槛 ≥8/10 与 9–10 / 7–8 / 5–6 / 1–4 分档；页脚出处补记来源。
- `agent-templates/sino/.claude/skills/ops-produce/references/selfcheck.mjs`：`SCORE_DIMENSION_FLOORS = { aiFlavor: [{ index: 3, min: 8, name: '活人感' }] }`，`checkScoreGate` 在总分校验之外检查 `scores[3] ≥ 8`（gate 结构 / 字段 / 阈值不变）。
- `src-tauri/src/ops_store.rs`：同规则 `SCORE_DIMENSION_FLOORS` + `check_score_gate` 单项检查，与 JS 共用 `scripts/fixtures/sino-selfcheck/cases.json` 交叉校验。
- `scripts/fixtures/sino-selfcheck/cases.json`：`producePlan` 新增「总分 46 但活人感 7 → 拦」「活人感刚好 8 总分 45 → 放行」；`produceReady` 新增「成品阶段总分 46 但活人感 7 → 拦」。
- `ops-produce/SKILL.md`：写稿流程接入活人感层（草稿前读、`shuorenhua` 交回后验收，命中禁用项回草稿改再重跑第一层，不手工改定稿）；自检规则补 `aiFlavor.scores[3] ≥8`。
- `ops-topic/SKILL.md`（标题 / 角度）、`ops-review/SKILL.md`（复盘拆解）、`.claude/rules/05-OPS.md`（自检门）、`agent-templates/sino/CLAUDE.md`（总纲）各加指向，作用面覆盖选题 / 标题 / 口播 / 图文 / 封面文案 / 评论钩子 / 复盘拆解；对用户汇报保持 `02-SOUL.md`。
- `scripts/sino-template-references.unit.test.ts`：新增 G151 describe 钉住映射表覆盖十节与排除项、八条红线、自检六问、评分单项门槛、JS/Rust/fixture 同步与各入口指向。
- 模板镜像同步到 `src-tauri/resources/agent-templates/sino/` 与真实工作区 `~/.hamuna/projects/sino/`（不碰 `ops/state.json`）。

**测试**：`npx vitest run --project unit scripts/sino-selfcheck.unit.test.ts`（53 passed，含新增 3 条边界）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts` → 见提交记录；`cargo test --manifest-path src-tauri/Cargo.toml --lib ops_store` → 见提交记录。

**残留**：对用户交互侧的活人感不在本条目（见 G152）；单项门槛仍是自评分数（机器只能验「活人感分 ≥8」，验不了分数真假，与 G144 残留同性质）；禁用高频套词 / 对举 / 四段模板目前靠活人感层清单 + `shuorenhua` + 自审人读，未做词表自动扫描（避免误伤正常用词）；映射表是 SOP 约束，需实跑一轮完整 produce 观察模型是否真的按活人感层写；模板镜像已同步但真实工作区下一次实际选题需观察。

### G152 · Agent 与用户交互的「对话活人感」（全局规则 + 全部模板 SOUL + 默认 SOUL + 小助理） ✅ 已闭合（2026-12-21）

**用户原话**：「另外我希望用户与Agent交互Agent也要表达出活人感，请检查agent-templates所有的模板还有通用规则」。

**为什么**：G151 把「角色扮演与对话演绎」规范落到了观众可见的内容产出（`ops-produce/references/ai-flavor-gate.md`），并明确「不作用在对用户汇报」。结果 Agent 和用户直接对话时仍然是通用助手口吻：客服式开场、模板化四段汇报、堆形容词、无视人格设定、每轮重新介绍自己。规范里的角色本位 / 情绪克制 / 口语化为 / 去 AI 味 / 多轮连贯 / 高压场景本来就不只适用于写稿，也适用于对用户说的每一句话；通用规则（`bundled-prompts/global.md`）和两个模板的 SOUL、默认工作区 SOUL、内置小助理都是落点。

**改法**（与 G151 分层：G151 管写给观众 / 平台看的文案，G152 管对用户说的话；两者共用同一份规范源但各自适配，保留「不摆烂 / 不冷场 / 不拒答 / 不编造」红线）：
- `bundled-prompts/global.md`：新增「## 对话活人感（与用户交互时生效）」—— 十条（角色本位动机先行 / 情绪底色不表演 / 口语短句不说满 / 独立判断有边界 / 关系按熟悉度 / 可观察事实代替形容词 / 去 AI 味禁用套词与对举与四段模板与 emoji / 多轮连贯 / 高压场景 / 回应前内部过一遍不输出）+ 八条红线（不编造、不读心、不 OOC、不越权限、不留 AI 味、不牺牲正确性、不借活人感摆烂、不伪造关系互动）。适用于所有 Agent，角色 SOUL 只改语气不改红线。
- `agent-templates/sino/.claude/rules/02-SOUL.md`：新增「## 活人感（和用户对话时）」，按 Sino 运营人格改写（具体做事的人不是客服 / 认错具体 / 不装熟群聊不代言 / 不越过 `05-OPS.md` 合规发布边界 / 指向 G151 内容侧）。
- `agent-templates/mino/.claude/rules/02-SOUL.md`：新增「## Human-Feel Rules (every conversation)」（userOwned 文件，只随模板影响新工作区）。`src/shared/default-soul.md` 新增「## Interaction」（无模板工作区默认 SOUL 播种，Rust `memory_rules.rs` include）。
- `bundled-agents/hamuna_helper/CLAUDE.md`：「沟通风格」追加 5 条；`src-tauri/src/commands.rs` bump `ADMIN_AGENT_VERSION` 25 → 26（存量 `~/.hamuna/` 同步），对应 Rust 测试改名 + 断言 + 新增 `v26_helper_has_human_feel_style_rules`。
- G151 关联措辞同步：`agent-templates/sino/.claude/skills/ops-produce/references/ai-flavor-gate.md`、`agent-templates/sino/CLAUDE.md`、`ops-review/SKILL.md` 由「对用户汇报保持 02-SOUL、不搬摆烂冷场」改为指向 `02-SOUL.md` 活人感 + 全局「对话活人感」（同样不摆烂 / 冷场）。
- 契约测试：`scripts/sino-template-references.unit.test.ts` G151 describe 断言同步（sino SOUL 正向含活人感）；新增 `scripts/agent-interaction-human-feel.unit.test.ts` 钉住四处落点 + 八条红线 + 禁用套词 + helper 版本。
- 模板镜像同步到 `src-tauri/resources/agent-templates/` 与真实工作区 `~/.hamuna/projects/sino/`（`ops/state.json` 不动）。

**测试**：`npx vitest run --project unit scripts/sino-template-references.unit.test.ts scripts/agent-interaction-human-feel.unit.test.ts`；`cargo test --manifest-path src-tauri/Cargo.toml --lib commands::tests`。

**残留**：提示词层约束，靠模型遵守、无运行时硬闸；「禁词 / 对举 / 四段模板」未做自动扫描（同 G151 残留）；`mino` 的 SOUL 是 `userOwned`，存量用户工作区不会自动更新（只新建工作区生效）。

### G153 · 寒暄不触发会话开始巡检 ✅ 已闭合（2026-12-21）

**用户原话**：「sino塞了多少提示词，发一个你好调用了一堆工具」。

**为什么**：`agent-templates/sino/CLAUDE.md` 的 `## 每个会话开始` 把「0 冷启动检测 → 1 ops list run → 2 ops list → 3 读 memory → 4 topics → 5 到点检查」写成每轮无条件步骤。模型收到「你好」照单执行：11 次 Bash、12 轮、TTFT 208s、累计 input 66 万 tokens（缓存读 61 万）、花费 $3.64，最终上下文涨到 127k。静态提示词本就有约 10.9 万字节（CLAUDE.md 38.5KB + 05-OPS 36KB + 其他 rules 19KB + global.md 13.7KB）+ 65 个 skill 的 frontmatter 3 万字符，寒暄也全量加载；报现状还被拆成多条命令重复拉 40KB 的 `ops list --json`。

**改法**：
- `agent-templates/sino/CLAUDE.md` 的 `## 每个会话开始` 顶部加闸：纯寒暄 / 致谢 / 非运营闲聊直接按 `02-SOUL.md` 回一句，不跑 0–5 也不调工具；问现状 / 接上一轮 / 给运营指令才跑；报现状优先一次 `hamuna ops list --attention --json`，能合并的合并。
- `scripts/sino-template-references.unit.test.ts` 新增 G153 describe 钉住闸门与合并命令。
- 同步模板镜像 `src-tauri/resources/agent-templates/sino/CLAUDE.md` 与两个真实 Sino 工作区（`~/.hamuna/projects/sino`、`/home/hmcz/图片/pangpang`）。

**测试**：`npx vitest run --project unit scripts/sino-template-references.unit.test.ts`。

**残留**：只挡寒暄；真正问状态时仍会加载全量静态提示词（CLAUDE.md + 05-OPS + 65 skill 列表），要降首字延迟得拆小 CLAUDE.md / 精简 skill 清单，另开条目。

### G154 · 默认提示词瘦身（活人感去重 / 拆 05-OPS / 精简 skill 清单） ✅ 已闭合（2026-12-21）

**用户原话**：「默认提示词是不是太多了」→ 从三项削减里选「1,2,3」。

**为什么**：G152 把交互活人感十条 + 八条红线全文抄进了 `global.md` 和三个 SOUL（`src/shared/default-soul.md`、mino / sino `02-SOUL.md`），同一会话重复注入 3–4k 字；常驻 `05-OPS.md` 36KB 把命令表、状态机细节、采集流程全放进了每轮系统提示；工作区同步了 50 个用户级 skill symlink，SDK 默认把描述全部塞进系统提示（虽受 `skillListingBudgetFraction=0.01` 截断，512K 窗口仍约 5K 字符/轮）。

**改法**：
- **活人感去重**：`bundled-prompts/global.md` 保留完整十条 + 八条红线；`src/shared/default-soul.md`、mino / sino `02-SOUL.md` 各只留 5 条角色化要点 + 指向全局「对话活人感」。`scripts/agent-interaction-human-feel.unit.test.ts` 改为断言 SOUL 指向全局且不再重复禁词表。
- **拆 05-OPS**：`agent-templates/sino/.claude/rules/05-OPS.md` 从 36KB 压到 8.4KB，常驻只留唯一写者 / 绝对不做 / 补丁语义 / 形态授权红线 / 自检门红线 / 状态机红线 / 发布红线 / 采集边界红线 / 平台 id 与索引；详细命令、表格、流程移到按需读的 `agent-templates/sino/.claude/ops-ledger-manual.md`（34KB，不在自动注入范围）。契约测试改为读两份合并文本，保留历史断言。
- **精简 skill 清单**：`agent-templates/sino/.hamuna-template.json` 声明 `essentialSkills`（15 个模板 skill + 自检门必需的 `shuorenhua`、通道必需的 `huashu-art-motion`、`marketing-ad-skill`、`hamuna-cli` / `hamuna-docs` / `hamuna-writing-system` / `hamuna-memory-*`）；新增 `src/server/utils/skill-listing.ts::buildSkillOverrides`，`agent-session.ts` 启动时读取模板清单与工作区 `.claude/skills/`，把名单外的 skill 以 SDK 原生 `settings.skillOverrides` 设为 `name-only`（仍可按名发现 / 调用，只是描述不进系统提示）。无模板清单的工作区行为不变。
- 同步模板镜像（`prepare_agent_templates.mjs`）与两个真实 Sino 工作区（`~/.hamuna/projects/sino`、`/home/hmcz/图片/pangpang`）。

**测试**：`npx vitest run --project unit scripts/sino-template-references.unit.test.ts scripts/agent-interaction-human-feel.unit.test.ts src/server/utils/skill-listing.unit.test.ts` → 379 passed；`npm run typecheck` 通过。

**残留**：`CLAUDE.md` 38KB 本身仍未拆（G153 残留里的另一项，用户本轮只选 1/2/3）；`essentialSkills` 名单需要模板 skill 增减时同步维护（改模板 skill 目录时一起改 `.hamuna-template.json`）；外部 runtime（Claude Code / Codex / Gemini）不经 SDK `skillOverrides`，清单瘦身只作用于 builtin。

### G155 · CLAUDE.md 的 CLI 速查表拆到按需文件 ✅ 已闭合（2026-12-21）

**用户原话**：同意 G154 后提出的下一步「拆 CLAUDE.md（把 CLI 速查表移到按需手册）」→「好」。

**为什么**：G154 把 05-OPS 拆到 8.4KB 后，`agent-templates/sino/CLAUDE.md` 仍以 80.5KB 常驻系统提示；其中「CLI 速查」一节 11KB 全是 `hamuna ops/browser/platforms/vc` 的命令行 flag 表，只在真要调命令时才需要，每轮寒暄、汇报都在为它付输入 token。

**改法**：
- 新建 `agent-templates/sino/.claude/sino-cli-reference.md`（11.6KB，按需读），承接原 CLI 速查全文。
- `agent-templates/sino/CLAUDE.md` 的 CLI 速查只留索引 + 关键红旗（flag 不存在、文件版 flag、`--dry-run` 无、`--run-id` / `--selfcheck-file` 必填、不传 `--as-user`），文件从 80.5KB 降到 70.0KB。
- `scripts/sino-template-references.unit.test.ts` 新增 `readSinoClaude()` 合并读取 CLAUDE.md + 参考文件，历史断言不丢。
- 同步模板镜像与两个真实 Sino 工作区（`~/.hamuna/projects/sino`、`/home/hmcz/图片/pangpang`）。

**测试**：`npx vitest run --project unit scripts/sino-template-references.unit.test.ts scripts/agent-interaction-human-feel.unit.test.ts` → 376 passed。

**残留**：CLAUDE.md 的 41KB「自然语言写作规则」长节已于 2026-12-22 按用户拍板删除（「不要了」），删后 28.5KB（只剩总纲：copy.md + `shuorenhua` skill + G151 活人感层）；其中「四段怎么串」约 11KB 可继续按需化（另开条目）。

### G156 · 运营全流程内置 webview 操作实测与可复用流程手册 ✅ 已闭合（2026-12-22）

**用户原话**：「跑通所有整个运营流程所有需要操作内置webview的步骤（需要获取到真实数据，并且可以一次成功），然后push到github然后发windows版本。另外 ops-topic：选 browser search "<词>" 看不同平台话题热度 是必须执行的步骤」。

**为什么**：
- 旧流程散落在各 ops skill / references 中，且部分选择器已随平台改版漂移（抖音标题 placeholder、小红书发布 tab / 搜索链接 `xsec_token`、主页统计节点变化），Agent 每次要靠现场重新摸索，容易拿到空数据或报错。
- `ops-topic` 关键词地图只把 `browser search` 写成括号里的可选写法，容易被跳过，导致话题热度没有站外维度。

**落点**：
- 新建 `agent-templates/sino/.claude/sino-webview-playbook.md`：2026-12-22 实测的抖音 / 小红书全流程（创作者后台首页、数据中心 / 内容分析 `net` 端点、内容管理 / 笔记管理、评论管理 / 详情评论线索、发布表单、搜索页 `xsec_token` 链接、主页作品 `profile-works` / `bench-find`、热榜、图片下载）与 5 个未登录平台的阻塞记录。
- `ops-topic/SKILL.md`：明确 `hamuna browser search "<词>"` 是必须执行的步骤并写入 `--run-source`。
- `ops-publish/references/publish-douyin.md`：标题选择器改为 `input.semi-input` / 新 placeholder，补上传实测与草稿提示；`publish-xiaohongshu.md` 补直接 publishUrl 切 tab 的实测。
- `ops-review/references/platform-metrics.md`、`ops-signal/references/hotlist-sources.md`、`ops-benchmark/SKILL.md`、`ops-direction/SKILL.md`：补 2026-12-22 复测说明并指向 playbook。
- `src/cli/hamuna.ts`：`PROFILE_HEADER_QUERY` 支持小红书相邻行统计，`PROFILE_CARD_QUERY` 只取卡片节点，`cardFromLines` 跳过「热点」角标，`SEARCH_WORK_QUERY` 读 React fiber 作者，`captureProfilePages` 等标题/点赞水合；`src/cli/hamuna.unit.test.ts` 补回归测试。
- `src/server/admin-api.ts`：`browser search --help` 默认引擎文案 `360 (default)` 改为 `bing (default)`（与实际 Rust 默认一致）。
- `src-tauri/src/commands.rs`：`CLI_VERSION` 114、`SYSTEM_SKILLS_VERSION` 149。

**残留**：快手 / 视频号 / B站 / 知乎 / 公众号当前工作区未登录，只能停到登录页，需用户扫码后补测；真实 `browser publish` 提交与发布后回读 / 自互动未执行（不可逆外部动作，需有人在场与平台审批）。

### G157 · video_aigc 由 script-writing-studio 端到端出剧本 / 资产图 / 分镜 / 成片 ✅ 已闭合（2026-12-22）

**用户原话**：「选题如果走到video_aigc直接让skill自动完成出剧本，资产图，分镜，最后成片，不用再自己写脚本」。

**为什么**：
- 旧链路只把 studio 当「前期文字 + 提示词」上游，`ops-produce` 仍要自己按 `visual-director.md` 另起草分镜、自己调生成；同一个 `video_aigc` 事实源被拆成两套文档，Agent 容易跳过 studio 自己写脚本 / 分镜。
- studio 的 05 资产库只输出资产 prompt、不实际出图，`06` 之后也没有把生成和拼接收进同一轮调用，用户要的是一句「走 video_aigc」就自动拿到 `final.mp4`。

**落点**：
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md`：`video_aigc` 第 3 步改为**必须调用 `script-writing-studio/SKILL.md` 端到端做完**——剧本、资产表与资产图、分镜、视频提示词、最终成片全归 studio，ops-produce 不再自己写剧本 / 分镜 / prompt；产物统一落 `ops/assets/<assetId>/`（`script.md` / `diagnosis.md` / `assets.md` + `assets/` / `prompts/` / `storyboard.md` / `direction.md` / `final.mp4`）。三道闸、plan、预览硬门与 `autoRun` 代点头保留，放行后由 studio 执行付费生成（`generation-channels.md` §三）。
- `script-writing-studio/SKILL.md`、`references/00-short-drama-workflow.md`：新增 sino `video_aigc` 端到端模式说明与输出接口（资产图 `assets/`、prompt `prompts/`、成片 `final.mp4`）；把「本 skill 只做前期文字、不调用付费生成」改为「对话模式不调；sino 端到端模式在 ops-produce 放行后按 generation-channels 调媒体中心」。
- `script-writing-studio/references/05-asset-library.md`：新增「sino video_aigc 端到端：资产图实际生成」——资产表 / prompt 落盘、`hamuna vc upload` + `i2i|t2i`、真实物料优先、稳定 `--key`、产物改名落 `assets/`、失败处理与瓦片修补禁止。
- `script-writing-studio/references/04-ai-video-storyboard.md`：注明直接消费 05 资产表 / 资产图，分镜落 `storyboard.md` 后继续 06，不交回 ops-produce 另写。
- `scripts/sino-template-references.unit.test.ts`：更新旧「不调用付费生成」断言为端到端生成契约（studio 负责生成、ops-produce 只管闸门 / 验收 / plan）。

**残留**：仍是 prompt / SOP 层约束，无代码级强制校验「真的走了 studio 并产出 final.mp4」；`visual-director.md` 仍保留给图文封面 / 拼图判据，不删；真实付费视频生成链路仍按用户在设置里选定的媒体中心 / 模型执行，未连接时停在 `draft` 报人。

### G158 · 选题要说清解决观众什么问题，内容不写通用稿 ✅ 已闭合（2026-12-23）

**用户原话**：「选题除了选题内容之外还要解决以下两个问题：1. 这个选题解决了我什么问题。2. 不要写通用内容，要加入具体场景，真实细节和有立场的观点。每一段设置都需要让观众好奇，质疑或者共鸣的点，结尾留下可讨论的缺口」；此前同意从 Beav 选题逻辑借鉴「题够不够小」自检与 `method + 具体读者问题` 进 `--note`。

**为什么**：
- 旧需求门只证明「谁在什么场景卡在哪、有两条证据」，没有强制用观众听得懂的话回答「这个选题解决我什么问题」；候选来源方法（`trend_check` / `history_extension` / `knowledge_similar` / `collision`）和读者问题也不进 `--note`，下一轮不知道补哪个源，复盘无法按读者问题聚合。
- 旧选题 SOP 与 produce 都不拦通用稿：方向级的大题（「XX 装备怎么选」）也能过门，写稿容易退化成「XX 的 5 个技巧 / 全攻略 / 见仁见智」的平铺信息，没有具体场景、真实细节、立场，也没有逐段钩子和结尾讨论缺口。
- 是 SOP / 交接契约层收敛，不新增门 / 字段 / 分数，不参与综合分排序；真实细节与不编造仍由 produce 第零层真实素材闸门兜底。

**落点**：
- `agent-templates/sino/.claude/skills/ops-topic/SKILL.md`：需求门从三样改为四样，新增「这个选题解决了我什么问题」并要求写进 `gates.demand.evidence` 与 `--note`；新增「题够不够小」三问自检；新增「内容写法硬要求：不写通用稿」（具体场景 / 真实细节 / 有立场的观点 / 每段好奇·质疑·共鸣点 / 结尾可讨论缺口 / 通用稿判据 + `--note` 交接单格式）；自检示例 demand evidence、规则表、`--note` 示例、落台账新增 `method + 具体读者问题` 与内容写法交接单要求、「不要做」补三条。
- `agent-templates/sino/.claude/skills/ops-topic/references/candidate-batch.md`：五步路径补题够不够小与读者问题，方法表后写清 `--note` 的 `method + 具体读者问题`，撞题自检补内容写法。
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md`：先规划读 `topic.note` 时逐条照做内容写法，不写通用稿，缺素材回第零层停或回 `ops-topic`。
- `agent-templates/sino/.claude/skills/ops-produce/references/ai-flavor-gate.md`：新增「不写通用稿（G158，写前和交付前各查一遍）」五条。
- `agent-templates/sino/CLAUDE.md`、`.claude/sino-cli-reference.md`、`.claude/skills/ops-pipeline/SKILL.md`、`.claude/ops-ledger-manual.md`：选题出口条件与自检门口径同步。
- `scripts/sino-template-references.unit.test.ts`：新增 G158 describe，钉住上述措辞与各文档同步。
- 模板镜像同步到 `src-tauri/resources/agent-templates/sino/`；两个真实工作区（`~/.hamuna/projects/sino/`、`/home/hmcz/图片/pangpang/`）复制被权限闸拦截，未写入，等用户确认后再同步。

**测试**：`npx vitest run --project unit scripts/sino-template-references.unit.test.ts`。

**残留**：仍是 SOP 层约束，store 只验 `gates.demand.evidence` 非空，验不了「问题是否真的解决」、内容是否真不通用、每段钩子是否成立；存量选题与旧 check.json 不回溯；下一步真跑一轮选题 + produce 看点击 / 完播 / 评论缺口效果再校准。

### G159 · kb 接入选题 + 候选池 5–10 条 + 方法证据边界 + 评论受控开放 ✅ 已闭合（2026-12-23，真跑未验）

**用户原话**：「1+2+3+4」：① 把现有 `kb_query` 接入 `ops-topic`（Sino 自动挂载 / 开启 `kb` MCP、对标拆解包·视频模板·复盘沉淀入库、选题先查 Top 3–6）；② 恢复候选池（每轮 5–10 条候选写 `memory/topic-backlog.md`，字段固定，方向 ≤3、台账仍只落 1 条）；③ 补方法边界（`collision` = 1 母版 + 1 细节来源；评论洞察须具体公开评论摘录；知识库题须引用 `kb_query` Top 3–6；一条候选只认一个主方法、证据不混）；④ 评论决策受控开放（自己作品评论只复盘；对标 / 公开作品公开评论可用于获客线索 + 需求证据 / `comment_demand_insight` 候选，须具体摘录 + 评论链接或 id + 取数时刻 + 至少两条不同评论者 + 意图类型；不做内容拆解、不进 `rules`、不直接落选题）。

**为什么**：
- `kb` 在 builtin MCP meta 里已有 `kb_query`，但既不在 `PRESET_MCP_SERVERS`，Sino 工作区也只默认启用 `playwright`，选题段拿不到知识库；同时没有写入通路，拆解包 / 模板 / 复盘沉淀无法回流成选题语料。
- 候选池只活在当轮对话里，5–10 条原始候选无法保留、复用与复盘失败原因；候选数与「一次最多 3 个内部方向」「台账只落 1 条」三层容易混。
- 五种方法证据边界未钉死，容易出现把 `collision` 两份证据平均、把知识库说成「有」但拿不出素材、或把评论概括当需求证据。
- 2026-12-19「评论不进选题」与公开评论可用于需求证据的现实冲突，一刀切会让可用需求证据被 Agent 拒读。

**落点**：
- `src/shared/config-types.ts`：`PRESET_MCP_SERVERS` 新增 `kb`（`__builtin__`、内置、免费）；`Project.sinoKbMcpInitializedAt` 一次性迁移标记。
- `src/renderer/config/ConfigProvider.tsx`：新建 Sino 工作区启用 `playwright` + `kb` 并写标记；存量 Sino 工作区 `load()` 时幂等迁移（先 `toggleMcpServerEnabled('kb', true)`，失败下轮重试，不覆盖用户后续手动关闭）。
- `src/server/tools/kb-tool.ts`：新增 `kb_save`（`title` / `text` / `sourceKey?`，同 key 替换，写工作区首个挂载 KB；空 title/text/无工作区/无挂载均返回错误）；`src/server/tools/kb-tool.unit.test.ts` 覆盖。
- `src/renderer/config/ConfigProvider.addProject.test.tsx`：覆盖 Sino 新建启用 `playwright` + `kb` 与迁移标记。
- `agent-templates/sino/.claude/skills/ops-topic/SKILL.md`：开工先查 `kb_query` Top 3–6、缺失标「知识库未取证」不编造；候选池 5–10 条与固定 9 字段写 `memory/topic-backlog.md`；`kb_save` 沉淀规则与 `sourceKey`；六步路径；五方法列表；证据边界；评论受控开放口径；`method` 扩展 `comment_demand_insight`。
- `agent-templates/sino/.claude/skills/ops-topic/references/candidate-batch.md`：五方法表（新增 `comment_demand_insight` 与「证据边界」列）、`collision` 1 母版 + 1 细节、知识库 Top 3–6、一条候选一个主方法、候选池 5–10 条与 9 字段表、知识库降级、候选池≠方向数、台账仍 1 条。
- `agent-templates/sino/CLAUDE.md`、`.claude/rules/05-OPS.md`、`.claude/ops-ledger-manual.md`、`ops-review/SKILL.md`、`ops-benchmark/SKILL.md`、`ops-benchmark-analysis/SKILL.md` 及其 `references/{analysis-templates,copy-analysis,data-collection,viral-patterns,cognitive-layer}.md`：评论口径统一改受控开放，保留不做内容拆解 / 不进 `rules` / 自己作品评论只复盘。
- `scripts/sino-template-references.unit.test.ts`：更新旧评论 / 路径 / method 断言，新增 G159 契约 describe。

**测试**：`npx vitest run --project unit scripts/sino-template-references.unit.test.ts`（3 个 baoyu-infographic 既有失败与本次无关）；`npx vitest run --project unit src/server/tools/kb-tool.unit.test.ts`；`npx vitest run --project dom src/renderer/config/ConfigProvider.addProject.test.tsx`。

**残留**：
1. 真跑一轮未验：Sino 工作区里 Agent 是否真的先 `kb_query` Top 3–6 并写入 `topic-backlog.md`、`kb_save` 是否把拆解包 / 模板 / 复盘沉淀成功入库。
2. `kb_query` / `kb_save` 只在内置 Runtime 可用；外部 Runtime 不承载内置 MCP，按文档降级标「知识库未取证」，不编造。
3. `kb_save` 写工作区挂载的第一个 KB（`kbIds[0]`）；多 KB 挂载时目标 KB 选择后续按需补参数。
4. 存量 Sino 工作区迁移依赖 App 重新加载 `ConfigProvider` 才执行；`sinoKbMcpInitializedAt` 保证一次性，不覆盖用户后续手动关闭。
5. 模板镜像 `src-tauri/resources/agent-templates/sino/` 同步与两个真实工作区（`~/.hamuna/projects/sino/`、`/home/hmcz/图片/pangpang/`）复刻待本轮完成 / 用户确认。

### G160 · 对标爆款拆解自动沉淀进知识库 ✅ 已闭合（2026-12-23，真跑未验）

**用户原话**：「自动拆解对标账号热点内容然后沉淀进知识库是否可以」→ 方案第 1 步「在 `ops-benchmark-analysis` 爆款抓取后加 `kb_save`，不新增定时任务」→「好」。

**为什么**：
- `ops-benchmark-analysis` 已自动抓取 `viralThreshold` 爆款并落 `hit`（五层拆解 + 文案分析 + 风格标签）与可复刻模板，但拆完只留在台账 / `ops/templates/video/`，没进知识库；下轮 `ops-topic` 的 `kb_query` 查不到这些新鲜语料，知识库不会随拆解自动长大。
- 不新增定时任务：把 `kb_save` 挂在已有 hit 落库与模板落盘之后，零新调度面。

**落点**：
- `agent-templates/sino/.claude/skills/ops-benchmark-analysis/SKILL.md`：hit 流程新增第 4 步「沉淀进知识库（每条 hit 落库后立刻做，不另起一轮）」——`sourceKey=benchmark:<benchmarkId>:<workUrl>`、title `对标爆款拆解 · <账号名> · <作品标题>`、text 平台 / 账号 / 链接 / 标题 / 发布时间 / 互动数 / style / 五层拆解 / 文案分析 / 可借与不可借 / 模板 ID；只存结论与可复用结构，不存原视频、完整字幕、评论正文；`kb_save` 不可用 / 未挂载 / 空库标「知识库未取证」跳过、不编造、不中断本轮；模板落盘后同步 `kb_save`（`sourceKey=video-template:<VT-id>`）；「结论落到哪」表新增知识库行。
- `agent-templates/sino/.claude/skills/ops-topic/SKILL.md`：`kb_save` 示例 `sourceKey` 统一为 `benchmark:<benchmarkId>:<workUrl>`。
- `scripts/sino-template-references.unit.test.ts`：旧断言统一 `benchmarkId`，新增 G160 describe。
- 模板镜像同步到 `src-tauri/resources/agent-templates/sino/`。

**测试**：`npx vitest run --project unit scripts/sino-template-references.unit.test.ts`（G160 3 断言通过；3 个 baoyu-infographic 既有失败与本次无关）。

**残留**：
1. 未新增 `sino-benchmark-scan` 定时任务（用户只同意第 1 步）；拆解仍需既有入口触发。
2. 真跑一轮未验：hit 落库后 Agent 是否真调 `kb_save`、`kb_query` 下轮能否命中。
3. `kb_save` 只在内置 Runtime 可用；外部 Runtime 按文档跳过。

### G161 · Beav「做同款」+ 创作模板 + 素材库零件化 + 写作风格库 ✅ 已闭合（2026-12-24，真跑未验）

**用户原话**：「Beav还有什么没有拆解的内容么」→ 我列出值得拆的 1–4 项 →「1+2+3+4」。

**为什么**：
- Beav 的四个未移植能力都断在 Sino 的「拆解 → 生产」之间：拆解只沉淀视频模板，缺「同款配方」与从配方到成片的路径；模板没有草稿/确认状态、表单和三栏边界；拆解碎片与生成记录只留在 `refs/`（7 天 TTL）或 `assets/` 里无法复用；写稿只有一份 `03-USER.md` 风格概述，没有多风格库和可跨轮生效的长期偏好。
- 全部走工作区文件承载，不新增台账 kind、不改 `ops/state.json` / Rust / TS schema，避免为单点需求发明新集合。

**落点**：
- 新增 `agent-templates/sino/.claude/skills/ops-benchmark-analysis/references/content-template.md`：三栏（会照着做 / 需要你提供 / 不会照搬）、`## 表单` 表（`字段 | 必填 | 默认值 | 谁来填 | 说明`）、图文 / 文章模板落 `ops/templates/content/<platform>-<workId>.md`（`CT-`，`状态：草稿 | 已确认（YYYY-MM-DD）`）、只改这一次 vs 存进模板、五类可建模板体裁（剧情 / 舞蹈 / 纯音乐不建）、Agent 不能自己确认草稿。
- 新增 `agent-templates/sino/.claude/skills/ops-intake/references/library-parts.md`：拆解碎片 `ops/library/fragments/<platform>-<workId>/<nn>-<slug>.md`、生成记录收藏 `ops/library/collected/<assetId>-<nn>.md`（只放指针不搬文件）、商品卡用现有 `OpsSku` 的 `images`（真实照片）+ `texts` 固定前缀字段（`价格：` / `卖点：` / `适合人群：` / `规格：` / `不能说的话：`），不知道留空不写；店铺卡 `ops/library/shop-cards/<slug>.md`。
- 新增 `agent-templates/sino/.claude/skills/ops-produce/references/writing-styles.md`：`memory/styles/<slug>.md`（适用范围 / 默认 / 共通原则 / 风格规则 / 认可的范例表）、挑选与冲突顺序（合规红线 > 真实素材与事实 > 用户认可的风格规则 > 去 AI 味通用规则）、冷启动第一版风格总结、长期偏好落 `04-MEMORY.md`「长期偏好」表（`本空间` / `平台:<id>` / `账号` 三档，按空间隔离）。
- `ops-benchmark-analysis/references/video-template.md`：新增「同款配方」表（A/B 段、画面来源枚举、实测节奏）；新增第六节「做同款：配方 → A/B 段 → 预览确认 → 成片」（Sino 没有数字人出镜通道：没人给真实口播就把 A 段退成画外旁白、不伪造真人出镜；没有视频剪辑器：低清粗剪映射为 `ops-produce` 预览硬门）；新模板 `状态：草稿`；原第六节顺延为第七节。
- `ops-intake/SKILL.md`、`ops-benchmark-analysis/{SKILL.md,references/work-deconstruction.md,references/video-decomposition.md}`、`ops-topic/SKILL.md`、`ops-produce/{SKILL.md,references/ai-flavor-gate.md}`、`ops-direction/references/cold-start.md`、`ops-pipeline/SKILL.md`（`ops/templates/content/` 与 `ops/library/` 不清理）、`ops-ledger-manual.md`（商品卡固定字段 + 店铺卡指针）、`rules/03-USER.md`（写作风格指针）、`rules/04-MEMORY.md`（长期偏好表）、`CLAUDE.md`（工作区树补三目录）：接入对应消费点与指针。
- `scripts/sino-template-references.unit.test.ts`：新 reference 加进「搬进来的方法论文件都在这个网里」清单，新增 G161 describe（4 条契约断言）。
- 镜像同步 `src-tauri/resources/agent-templates/sino/`。

**测试**：`npx vitest run --project unit scripts/sino-template-references.unit.test.ts`（G161 4 断言通过；3 个 baoyu-infographic 既有失败与本次无关）。

**残留**：
1. 真跑一轮未验：拆解是否真产出同款配方与草稿模板、`ops-intake` 是否按路径落库零件、`ops-produce` 是否真按风格库与长期偏好写稿并走预览硬门。
2. Sino 没有数字人出镜通道与视频剪辑器；A 段退化规则与「低清粗剪 = 预览硬门」是文档层映射，没有新工具或通道支撑。
3. 两个真实工作区（`~/.hamuna/projects/sino/`、`/home/hmcz/图片/pangpang/`）同步需用户明确授权后再做。

### G162 · 迁移 Beav 7 维加权打分为选题排序键 ✅ 已闭合（2026-12-24，真跑未验）

**用户原话**：「迁移Beav的7维打分」→ 形态选「按照 Beav 7 维逻辑给选题打分，然后排序取 Top3，自动运营的话则取 Top1」→ 落点选「只写进 check.json，不硬校验」。

**为什么**：
- Sino 旧口径把「七维体检（1–10，不设总分）」和「综合分 0.6×热度 + 0.4×关联度排序」拆成两套：一条题排第一靠的是热度和关联度，七个维度只用来找短板，跟「这条题值不值得做」的判断脱节。
- Beav `content-topic-miner` §候选评分的七维权重本身就是总分制（满分 10、低于 7 分不进推荐），能直接当排序键；而且「足够小一篇讲透」「风险低事实边界清楚」两维补上了旧综合分看不见的判断。
- 不把分数做成硬闸：先跑几轮看分布，避免模型自评分数被阈值卡成「永远差 0.2 分」；`selfcheck.mjs` 和 `ops_store.rs` 不校验 `scores`，不引入新失败模式。

**落点**：
- `agent-templates/sino/.claude/skills/ops-topic/SKILL.md`：旧「七维打分」（1–10 体检）整节替换为「七维加权打分（迁移自 Beav content-topic-miner）」；权重 匹配创作者档案和账号方向 2 / 有明确目标读者和真实用户问题 2 / 有知识库·评论·历史内容支撑 2 / 传播钩子 1.5 / 能延展成系列或长期栏目 1 / 足够小一篇能讲透 1 / 风险低事实边界清楚 0.5，满分 10，低于 7 分默认不进推荐；`scores` 只写进 `ops/topics/<slug>.check.json`，脚本与 store 不硬校验；六步路径、自我批判（逐条顺延，答不下就毙）、「交互式推 Top 3 / 自动运营取 Top 1」、落台账、提给用户、`--note`/字段说明同步；关联度段注明综合分只留在 `ops-signal` 简报；check.json 示例与规则表加 `scores`。
- `agent-templates/sino/.claude/skills/ops-topic/references/candidate-batch.md`：改动第 4/6 条、§一顺序句、§五整节改成「排序只用七维加权总分」（表加总分列、综合分仅参考）、《总分并列时不硬排》；§六候选池说明同步。
- `agent-templates/sino/.claude/skills/ops-signal/references/hot-riding.md`：72 小时常青改判不再提旧「时效性」维度；「排序之后」前注明综合分只在热点简报排先后、不是选题最终排序键。
- `scripts/sino-template-references.unit.test.ts`：改写「七维体检 / 排序归综合分」旧契约测试为 G162 新契约（权重、7 分线、Top 3 / Top 1、scores 不硬校验、旧口径不许回来），同步 5 处旧断言。
- `docs/sino-pipeline-gaps.md`：进度表 Topic 行 + 未闭合表 + 本条。H9b（需求门取证降级链）仍是最靠前的未闭合段，本条不改变推进顺序。

**测试**：`npx vitest run --project unit scripts/sino-template-references.unit.test.ts`（385 passed；3 个 baoyu-infographic / CLAUDE skills 树既有失败与本次无关）。

**残留**：
1. 真跑一轮未验：模型自评的七维总分分布是否稳定、7 分线是否常态全毙（若是再考虑调阈值或降为提示）。
2. `scores` 未进 `selfcheck.mjs` / `ops_store.rs`：目前只记录不校验；若后续要硬校验需两处同步。
3. ~~两个真实工作区与 `src-tauri/resources/agent-templates/` 镜像未同步~~ 已于 2026-12-24 同步（`prepare_agent_templates.mjs` + 三份文件拷贝；两个工作区旧文件备份在 `/tmp/sino-workspace-skill-backup-20261224-161519`）。

### G163 · 去掉 shuorenhua 改稿环，直接用 liveness.md 活人感规则写口播 / 图文正文 / 文章 ✅ 已闭合（2026-12-24，真跑未验）

**用户原话**：「目前Agent调用op-produce脚本机器味很重，查看liveness.md增加输出活人感特征」→ 追问后用户裁决：「口播，图文正文，文章。去掉shuorenhua skill调用，直接采用liveness.md的活人感规则」。

**为什么**：
- G151 把活人感规则放进了 `ai-flavor-gate.md` 的映射表，但流程上第一层强制「先真跑 `shuorenhua` skill 产出即定稿，命中问题重喂 `shuorenhua`，不许手工改定稿」。`shuorenhua` 的 bounded 模式明文「不直接删整句、不并句、不重排；句内清理」，原样保留 AI 草稿的段落骨架与书面长句；G151 的活人感层只能在旁边打分验收，改不动骨架，机器味照旧。
- 此外映射表只有抽象规则，没有 `docs/liveness.md` 里可直接模仿的正反例（推茶杯式具体微动作、潜台词半句、句长起伏、反自我拉扯等），也没有给口播 / 图文 / 文章分开写落法。
- 运行时 Sino 在自己工作区运行，读不到 git 仓库的 `docs/liveness.md`，所以完整规则随模板落进 `ops-produce/references/liveness.md`。
- 保留既有硬闸：五维自评 ≥45 且 `scores[3]` 活人感 ≥8 的代码闸（`selfcheck.mjs` 与 `ops_store.rs` 本来只验分数、不验 `shuorenhua`，未改）；第零层真实素材闸、保真层（数字/条件/情态/责任不丢）、人话保真（用户原句优先）、合规关、G158 不写通用稿、前 6/50/200 字陌生人视角、发布只逐字取 `copy.md`。

**落点**：
- 新增 `agent-templates/sino/.claude/skills/ops-produce/references/liveness.md`（`方法论来源：用户沉淀（docs/liveness.md）`）：优先级边界（合规 > 真实素材保真 > 陌生人视角前 6/50/200 字 > 活人感；不搬摆烂、不编经历）+ liveness 十节规则与正反例 + 三体裁清单（A 口播：短句默读测试、去演讲腔、具体参照物、结尾不念结束语；B 图文正文：短段落、emoji 克制、物件价格进前两句；C 文章：破题不宏大、句长起伏、人话小标题、结尾收具体事）+ 交稿前内部自检六问。
- `ops-produce/references/ai-flavor-gate.md`：第一层「真的跑一遍 shuorenhua」整节替换为「按 `liveness.md` 活人感规则重写草稿（不调外部改稿 skill）」，明确允许拆句并句重排、3 轮不过停 `draft` 写 `fail`、压缩后按磁盘重审重评；活人感层标题与正文、保真层引注、人话保真、页脚出处去掉 shuorenhua 依赖，保留十节映射 / 八红线 / 自检六问 / 45 与 8 门槛。
- 全链路清理 shuorenhua 调用要求（保留「不再调用 shuorenhua」的说明）：
  - `agent-templates/sino/.hamuna-template.json`：从 `essentialSkills` 移除 `"shuorenhua"`，使模板工作区 skill 清单瘦身不再给模型挂载该 skill（全局 `SYSTEM_SKILLS` 不动，`~/.hamuna/skills/shuorenhua` 不被清理，其它非 Sino 工作区仍可用）。
  - `ops-produce/SKILL.md`：顺序固定改为「草稿 → 按 `liveness.md` 重写活人感并过三道闸 → `copy.md` 定稿 → 逐字回填 plan → 排图 / 分镜 / 生成」；`image_text`（含 wechat-mp 走清单 C）/ `text_only` / `video_aigc` / `video_clip` 各步同步替换；`video_aigc` 口播按清单 A 重写定稿后同步回写 `script.md` 对应镜旁白句（只改口播文字，不动分镜结构 / 画面 prompt / 时长），保证 `copy.md` / `script.md` / plan 三处一致。
  - `ops-topic/SKILL.md`：「标题和角度先过 shuorenhua」改为按 `liveness.md` 与活人感层自检改稿落库（保留前 2 秒四问、平台字节长度规则、标题在 topic 定稿 produce 不改）。
  - `ops-publish/SKILL.md` 与 `references/copy-consistency.md`：改为「发布这一步不润色、不改写，也不允许现场改字」，超长回退分别重过 `liveness.md` / 活人感规则；口播节引用清单 A。页首方法论来源行去掉 shuorenhua（保留 `Easel` 字样过出处测试）。
  - `rules/05-OPS.md`、`ops-ledger-manual.md`、`sino-cli-reference.md`、根 `CLAUDE.md` 总纲、`wechat-mp-article.md`、`platform-profiles.md`、`wechat-style-distill.md` 同步替换为 `liveness.md` 写法 + 五维真实自评口径。
- `scripts/sino-template-references.unit.test.ts`：`liveness.md` 加进「搬进来的方法论文件都在这个网里」；改写 7 处旧 shuorenhua 断言（第一层顺序、图文排版前锚点、title/produce/publish 定稿分工、固定顺序句、G143 前 2 秒四问后接 liveness、G144 shuorenhua 调用测试反转为禁止调用指令并保留磁盘为准断言、G151 活人感层标题）；新增 G163 describe（4 条断言：文件内容与出处、全模板禁止调用指令正则、`essentialSkills` 不含 shuorenhua 与三体裁指针、代码闸未动）。

**测试**：`npx vitest run --project unit scripts/sino-template-references.unit.test.ts`（389 passed / 3 failed，3 个均为 baoyu-infographic 既有失败，与本次无关）。

**残留**：
1. 真跑一轮未验：Agent 按 `liveness.md` 直接改稿后的实际口播 / 图文 / 文章质感与五维自评 ≥8 的稳定性需真跑观察。
2. 五维分数仍是模型自评 + `selfcheck.mjs` / `ops_store.rs` 阈值硬闸，未做套词 / 对举自动扫描（沿用 G151 残留）。
3. ~~镜像与真实工作区未同步~~ 已完成：`prepare_agent_templates.mjs` 同步 `src-tauri/resources/agent-templates/sino/`，两个真实工作区（`~/.hamuna/projects/sino/`、`/home/hmcz/图片/pangpang/`）上述 14 个文件已覆盖同步（覆盖前备份在 `/tmp/sino-workspace-g163-backup-20261224-163426`）。全局 `bundled-skills/shuorenhua/` 刻意保留（非 Sino 会话仍可使用），其 orphan 清理由 `SYSTEM_SKILLS` 独立管理、不受 `essentialSkills` 影响。

**后续补充（2026-12-24，剧情对白例外，用户「好」拍板）**：发现 `video_aigc` 剧情演绎的初稿是角色对白，若拿偏「对镜头讲解」的清单 A 去改会把戏剧冲突磨平。在 `liveness.md` 零节新增第 6 条「剧情对白例外（只针对角色对白，不含对镜头讲解旁白）」（人物性格 / 潜台词 / 戏剧冲突优先，只套口语颗粒、去套词对举、情绪惯性与该镜时长内自然语速可说完；对镜头旁白、带货口播、`video_clip` 讲解不适用），清单 A 开头加指引，`ops-produce/SKILL.md` `video_aigc` 第 4 步同步半句呼应，G163 describe 加第 5 条断言。测试 390 passed / 3 failed（仍为 baoyu-infographic 既有失败）；镜像与两个真实工作区的这 2 个文件已同步（覆盖前备份在 `/tmp/sino-workspace-g163-dialogue-backup-20261224-164424`）。

### G164 · 爆款页分平台封面卡片墙与详情拆解 ✅ 已闭合（2026-12-24，真跑 Agent 拆解未验）

**用户原话**：「爆款页面改为分平台，使用grid 卡片展现形式，卡片上显示封面图，还有内容数据（点赞，收藏，评论），点击进去后显示拆解和分析。拆解包括图文内容拆解和视频内容拆解，图文内容拆解包括封面图设计，内容页设计，文字内容，为何会抓住用户。同时参考 /home/hmcz/Projects/referer/SuperC-Skill/skills，beav，maitian内容拆解逻辑。视频内容拆解需要拆解出镜头设计，口播稿，使用video-storyboard skill进行拆解」

**为什么与取舍**：
- 原爆款页按对标账号分组平铺 `deconstruction` / `copyAnalysis` 散文，没有封面、没有平台筛选、没有图文/视频形态分流；视频分镜结果落在 `ops/refs/<platform>-<workId>/` 的 7 天 TTL 目录里，7 天后面板永远补不回来。
- **不新建台账 kind，扩展 `OpsHit`**：爆款身份仍是 `(platform, workUrl)`，`hit` 本来就是作品级观测的落点；加 `contentType`（`image_text` / `video`）、`coverUrl`、`images[]`、图文四块（`coverDesign` / `pageDesign` / `textContent` / `whyItWorks`）、视频 `shots[]`（`no/start/end/duration/shotSize/cameraMove/visual/voice`）与 `voiceover`，保留旧 `deconstruction` / `copyAnalysis` 作详情页补充小节。
- **封面只存 https URL，不下载像素文件进 `ops/`**：遵守「原图/原片是版权素材，拆完立刻删」红线（`ops/refs` 与 `hamuna_files/temp/benchv` 都会清像素），图链过期或防盗链失败时前端 `onError` 回退首字色牌。代价：平台签名图链过期后封面回落占位（点原作品可看），不为这个去改版权边界。
- **三家调研的真实边界**：Beav（`docs/features/references.md` + `social-cover-director` + `image-director`）供封面注意力机制、逐卡论点/图上文案与逐镜字段；SuperC（`superc-benchmark` + `superc-cover`）供前 6 字/50–200 字留存、收藏与评论分开归因、250px 缩略图可读；**mdldm-maitian 没有对标爆款拆解方法**（它是自身发布与同龄复盘工具），只借鉴其「整页详情 + 顶部返回 + 数据条」界面组织，不伪造它的方法论来源（出处白名单只加 `SuperC`）。
- **镜头数字段与显示分工**：落库存 `video-storyboard` 校验通过的逐镜事实（时间码原串 `HH:MM:SS.s`），平均镜长 / 镜头数由前端从 `shots` 现算，不落第二份真相。重拆时 `--shot` 传全量镜头（数组整体替换）。

**落点**：
- 数据层：`src/shared/ops.ts`（`OpsHitContentType` / `OpsHitShot` / `OpsHit` 扩展字段）、`src-tauri/src/ops_store.rs`（`OpsHit` + `OpsHitShot` serde 结构、`contentType` 枚举校验、`hit_breakdown_fields_roundtrip_and_patch_keeps_untouched_fields` 单测）、`src/cli/hamuna.ts`（`OPS_FIELDS.hit` 增 `contentType` / `coverUrl` / `image` / 四块 `*-file` / `shot` jsonList / `voiceover-file`）；`src-tauri/src/commands.rs` `CLI_VERSION` → 115、`SYSTEM_SKILLS_VERSION` → 150；同步 `bundled-skills/hamuna-cli/SKILL.md` 与 `.claude/sino-cli-reference.md`。
- 拆解流程：`ops-benchmark-analysis/SKILL.md`（结构化字段写入 + 第 4 节面板派工「让 AI 拆解 / 重新拆解」执行规则）、`references/work-deconstruction.md`（第七节四块判据表 + `--xxx-file` 回写命令 + `可借：/不可借：` 保留，出处补 Beav social-cover-director/image-director 与 SuperC 并写明麦田无拆解方法）、`references/video-decomposition.md`（第八节回写 `hit`：CSV → `--shot`、字幕/transcribe → `--voiceover-file`）；`scripts/sino-template-references.unit.test.ts` 白名单加 `SuperC` 与 G164 describe。
- 前端：`src/renderer/components/ops/OpsHits.tsx`（平台胶囊带计数 + `ops-hit-wall` 封面卡片墙：形态标、已拆解/待拆解状态、两行截断标题、账号、赞/藏/评 `null`→`—`、封面失败回退首字；点卡片整页切详情：返回按钮、封面+赞藏评统计+原作品链接+「让 AI 拆解 / 重新拆解」、图文原图页序图集+四块拆解、视频镜头统计+镜头表+口播稿、待拆解空状态卡、`useCloseLayer` 不需要因为非弹窗；删除按钮保留面板确认框）、`OpsPanel.tsx`（`onAnalyze` → `onSendToAgent(t('ops.hit.analyzePrompt'))`，沿用既有「关闭运营面板回到对话执行」的派工语义）、`ops.css`（封面卡片、详情、镜头表、容器查询 760/380px、深胶囊浅字激活态、字阶只用 12/14/16/20/22/28px）、`zh-CN`/`en-US` `chat.json`。

**测试**：`cargo test --manifest-path src-tauri/Cargo.toml --lib hit_breakdown`（1 passed）；`npx vitest run --project dom src/renderer/components/ops`（23 files / 121 tests passed）；`npm run typecheck` + 改动文件 eslint 通过；`sino-template-references.unit.test.ts` 新增 G164 断言通过（baoyu-infographic 3 个既有失败保持基线）。

**残留**：
1. 未在真实 Tauri 窗口跑过「点让 AI 拆解 → Agent 真下原片/原图 → `video-storyboard` 校验 → 台账回写 → 面板刷新」端到端链路；平台签名图链过期后封面回落占位属预期。
2. `onSendToAgent` 会关闭运营面板（Chat.tsx 既有实现），派工后用户在对话里看进度，手动重开爆款页看结果；未为此改 `Chat.tsx` 的共享行为。
3. 封面比例统一 `3:4` 裁切（横屏 B站封面在卡片里裁上下），详情镜头表无原片缩略图（守版权红线）。


### G165 · 去 AI 味机械扫描 + 连载口播预告解互搏 + 评论归因/需求证据拆分 + 限流四步排查 ✅ 已闭合（2026-12-24，真跑未验）

**用户原话**：「好」（对我提出的对照太上老君工作流建议 1、2、3 授权；建议 4 标题收丹解耦与建议 5 号主原话库**未授权、未做**）。

**为什么与取舍**：
1. **去 AI 味机械硬闸（`deai-check.mjs`）**：G163 后去 AI 味只有 `liveness.md` 重写 + 五维自评分数，模型自己给自己的分没有独立文本扫描兜底。太上老君仓库的去 AI 味 Python 脚本是 CC BY-NC 4.0，**不照抄源码**，按假对比句式结构用 Node 独立编写。硬拦只放 12 类结构化假对比骨架（`不是…而是…`、`与其说…不如说…`、`不在于…而在于…`、`你以为…其实…`、`不只是/不仅…更是…`、`只…不够还要…`、`只有…才是…`、`X不是问题Y才是`、`不叫/不算X叫Y`、指代对举、`既…又…`（排除「既然/既是」）、`一方面…另一方面…`），命中退出码 7 毙稿；**故意不硬拦**「不是 A，是 B」（`liveness.md` 正例「不是贵，是光圈小了一档」）与「似乎/仿佛」（保真层情态），这两类进 soft 提醒。soft（套词 / 伪深度 / 商务黑话 / 报幕腔 / 一句 ≥4 个「的」/ 四字三连排比 / 破折号 >5 处）只提醒不毙稿，由保真层逐句裁决。
2. **接进 `selfcheck.mjs` 不改 Rust schema**：`plan` / `ready` 且 `assetId` 合法时自动扫同目录 `<assetId>.copy.md`，`copy.md` 不存在就跳过 —— 因此 `scripts/fixtures/sino-selfcheck/cases.json` 与 `src-tauri/src/ops_store.rs` 交叉校验零影响、Rust 侧不改。白名单查找 `ops/deai-allow.txt`（assets 上级，一行一原句片段，`#` 注释）→ `copy.md` 同目录；只豁免 hard。主入口守卫用 `fileURLToPath(import.meta.url)`（非 ASCII 工作区 `/home/hmcz/图片/pangpang` 下 `new URL().pathname` 百分号编码会让 CLI 永不执行）。测试中还发现 soft 结构匹配原本放在切了逗号的分句上导致「不是 A，是 B」永远扫不到，已改为跨逗号句段匹配（词频仍在分句查避免刷屏）。
3. **连载挂钩门解互搏**：旧五道门第 5 门要求「写得出下期钩子」且选题 `--note` 交接单让 Agent 在结尾念下期预告，直接撞 `liveness.md` 清单 A 第 7 条「说完就停」（预告一亮正片结束信号、完播率跳水）。改为 `--note` 记「下期选题关系」（给下一轮选题看的后台备忘），明文「口播 / 正文结尾不念下期预告」，想留人用真实资料锚点（清单放置顶评论）不用口头预告；`content-formats.md` B站结构结尾同步改「不念下期预告」。
4. **评论红线精确化**：G159 受控开放把「防拿评论反推爆款归因」扩大成了「自己作品评论不进选题 / 不直接落选题」，误伤自己评论区反复出现的具体问题这个最真的需求来源。拆成两件事：归因/内容拆解/进 `rules` 禁令保留并写明「不拿做爆款归因」；评论区反复出现的具体问题摘录（**自己作品评论区也算**）按「具体原话 + 链接或 id + 取数时刻 + ≥2 评论者 + 意图类型」作需求门证据 / `comment_demand_insight` 候选。同步 `ops-review`、`ops-topic`、`05-OPS.md`、`CLAUDE.md` 红线、`ops-ledger-manual.md`、`ops-benchmark-analysis`、`ai-flavor-gate.md` 第八节、`candidate-batch.md`。
5. **限流四步排查（复盘盲区）**：`ops-review` 漏斗「曝光塌了」原先直接归因选题热度/时段/权重。先走限流四步（① 官方违规通知与账号体检 ② 推荐页流量占比接近 0% 才是限流，推了几百停住是前几秒没留住人 ③ 付费加热测审拿驳回理由 —— **只建议人去点，Agent 不自行投流、不花一分钱** ④ 四个连坐坑：字幕/封面敏感词比口播多、背景隐私敏感招牌、主页简介站外导流、AI 未声明或频繁删稿），四步都排除才按漏斗表归因内容。

**落点**：
- 新增 `agent-templates/sino/.claude/skills/ops-produce/references/deai-check.mjs`；修改 `selfcheck.mjs`（`checkCopyDeai` / `isSafeAssetId`）。
- `ops-produce/SKILL.md`、`ops-produce/references/ai-flavor-gate.md`（「机械扫描（G165）」节）、`ops-produce/references/liveness.md`（第七节对举变体指针）、`content-formats.md`。
- `ops-topic/SKILL.md`（连载挂钩门、`--note` 模板、评论受控开放段）、`ops-topic/references/candidate-batch.md`。
- `ops-review/SKILL.md`（限流四步节、漏斗曝光行、评论需求证据口径）、`rules/05-OPS.md`、`ops-ledger-manual.md`、`agent-templates/sino/CLAUDE.md`、`ops-benchmark-analysis/SKILL.md` 与 `references/data-collection.md`。
- 测试：新增 `scripts/sino-deai-check.unit.test.ts`（12 类 hard 各一条、liveness 正例不硬拦、白名单只豁 hard、soft 不毙稿、破折号、de-chain、CLI 退出码 0/7/2 与白名单文件）；`scripts/sino-template-references.unit.test.ts` 更新连载/评论契约断言并新增 G165 describe。

**测试**：`npx vitest run --project unit scripts/sino-template-references.unit.test.ts scripts/sino-deai-check.unit.test.ts scripts/sino-selfcheck.unit.test.ts` → 476 passed / 3 failed（3 个均为 baoyu-infographic 既有失败，基线不变）。

**残留**：
1. 真跑未验：Agent 在真实制作轮次写 `copy.md` 后被 `deai-check.mjs` 拦下重写、以及 `ops/deai-allow.txt` 的实际命中率需真跑观察。
2. `selfcheck.mjs` 自动扫 `copy.md` 只覆盖 `plan` / `ready` 阶段且 `copy.md` 存在时；Rust `ops_store.rs` 不校验文案文本（只校 `selfCheck` 分数与时间），绕过脚本直写 Rust 的调用不经过这道文本硬闸（与 `content-guard.mjs` 同属脚本层闸）。
3. 太上老君去 AI 味脚本为 CC BY-NC 4.0 非商业许可，本实现全部独立编写未复制源码；限流四步同样按方法论独立重写。


### G166 · 活人感判据改为「判断与取舍」而非亲历细节 + soft 免清零 + 段落钩子降为参考 ✅ 已闭合（2026-12-24，真跑未验）

**用户原话**：「我怎么觉得改完了之后反而不像活人写的」→ AskUserQuestion 选定「改判据 + soft 免清零（推荐）」。

**为什么与取舍**（根因诊断，三处规则互搏造出「范文腔」）：
1. **≥8 分机器门逼模型编经历**：G151 分档写「9–10 = 只有这个号主写得出的具体选择（真踩坑 / 真偏好 / 真边界），7–8 = 有具体细节与立场」，同时卡 `scores[3] ≥ 8`；而第零层与 `liveness.md` 零节第 2 条明令没素材不许编经历。没有号主亲历素材时，模型想过 8 分闸，只能现场编造「我家就放着两个小喷瓶 / 这点我试过」这类伪生活道具，读者一眼假。
2. **五段 checklist 太齐整**：G158 要求「每一段都要设置好奇/质疑/共鸣点」「结尾留下可讨论的缺口」，加上画像格式硬要求，产出的稿固定是「痛点钩子→编号步骤→原理解释→适用边界→结尾引导」五段闭环，节奏均匀像作业。
3. **soft 被当考卷清零**：G165 `deai-check.mjs` 虽声明 soft 不毙稿，模型看到 soft 命中列表仍会本能消项，把正常口语也磨平（例如把「不是完全不粘，是得先把锅烧透」这类口语纠正也改掉）。

**落点**：
- `ops-produce/references/ai-flavor-gate.md`：
  - 活人感分档改写（**硬闸 `scores[3] ≥ 8` 与总分 ≥45 保持不变，JS/Rust 一行未动**）：9–10 改为「判断鲜明、取舍清楚 + 真实资料细节支撑，**不要求写第一人称经历**」；7–8 为「观点明确、边界说清、读着顺口」；明确「为过 8 分门编造亲历细节 = 第零层违规，判 1–4 低分」。
  - 「不写通用稿」：场景 / 真实事实细节（明写指参数、用量、时间、现象，非生活道具）/ 有立场的观点保留硬要求；**每段钩子、结尾讨论缺口降为参考**，允许步骤/参数段平实；明写 `03-USER.md` 格式硬要求（如结尾引导收藏、步骤编号）优先。
  - 「机械扫描（G165）」节补「soft 不毙稿也不许为 `softCount` 清零去磨平口语，只有命中第一层套词 / 读着不像人话才整句重写」。
- `ops-produce/references/liveness.md` 第七节补「活人感不靠编亲历（G166）」。
- `ops-topic/SKILL.md`（内容写法段、`--note` 模板 `段落钩子` 改参考提示 / `结尾缺口` 改 `结尾收口`、落库段、不要做段）、`ops-topic/references/candidate-batch.md`（自检问句与来源行注）、`ops-produce/SKILL.md`（G158 接手段 + G165 soft 描述）、`agent-templates/sino/CLAUDE.md`（选题行内容写法）同步。`--note` 字段机器本就不在 `selfcheck.mjs` / `ops_store.rs` 校验，无 schema 影响。
- `ops-produce/references/deai-check.mjs`：`four-char-stack` 正则从 `四字[、，]四字[、，]四字` 收窄为**只查顿号列举** `四字、四字、四字`，修掉「腕没劲的，这锅别买，端着确实」误报。

**测试**：`npx vitest run --project unit scripts/sino-template-references.unit.test.ts scripts/sino-deai-check.unit.test.ts scripts/sino-selfcheck.unit.test.ts` → **481 passed / 3 failed**（3 个均为 baoyu-infographic 既有失败）。G158 describe 断言同步更新为新判据（不弱化 `scores[3]≥8` 机器门断言），新增 G166 describe（3 条）与四字排比误报单测（2 条）。

**残留**：
1. 真跑未验：真实 Sino 会话自评五维时是否还会惯性编亲历 / 给自评分灌水仍需观察（自评分本质仍是模型自评，机器闸只能卡数字卡不了「这分是不是真值 8」）。
2. 选题 `--note` 里已有的旧 `段落钩子` / `结尾缺口` 字段文本仍会被读取，但按新口径只作参考提示处理；未批量改写存量台账。

### G167 · 文案与剧本制作全面下沉专职 Subagent ✅ 已闭合（2026-12-24，真跑未验）

**用户原话**：「所有的具体文案/剧本制作放在subagent里执行，避免主Agent上下文污染以及受claude preset影响」。AskUserQuestion 三项拍板全选推荐：**隔离范围 = 全部隔离**（标题角度外的正文/口播/卡片文字/长文，及 `script-writing-studio` 剧本-会诊-台词-资产 prompt-分镜-视频 prompt 全部在 subagent 内写盘）；**落地方式 = 工作区 `.claude/agents/*.md`**（靠 SDK `settingSources: ['project']` 从磁盘自动发现，Chat 与 cron/无人值守都能用，不依赖 Chat 前端 push `agents`）；**门禁归属 = subagent 内闭环**（subagent 自己读 `liveness.md`、跑 `deai-check.mjs` 与五维自评，主 Agent 只跑机械脚本核验，不读全文初稿）。

**根因与为什么这样解**（实证代码 / SDK 二进制核对后的结论）：
- 主会话 system prompt 由 Claude Code preset + 主会话 `appendSystemPrompt`（`global.md` 等）+ 长会话历史组成，既有对话腔、又有 G162–G166 一路叠下来的规则讨论痕迹；直接在主上下文写正文/剧本，等于让刚聊完台账和门禁的「运营经理」顺手当「撰稿人」，文风和视角都被污染。
- 从 SDK 二进制（`claude`）确认：磁盘 `.claude/agents/*.md` 子代理的 system prompt = `frontmatter` 后的 body + CLI 固定 Notes，**不含 `claude_code` preset、不含主会话 `appendSystemPrompt`**；工作区 `CLAUDE.md` 仍会通过 `userContext` 注入（`omitClaudeMd` 是内建 agent 专用字段，磁盘 frontmatter 不支持），所以两个 agent 的 body **自带**全部写作硬规则（G166 禁编亲历、`scores[3]` 分档、soft 免清零、`03-USER.md` 格式优先、剧情对白例外），并写明每次任务用 Read 重读 `liveness.md` / `ai-flavor-gate.md` / `03-USER.md` 磁盘最新版。
- CLI 合并优先级 `projectSettings` 会被 `flagSettings`（SDK `agents` 选项）覆盖，故命名用 `sino-copywriter` / `sino-scriptwriter` 且 `frontmatter.name` 与文件名一致；frontmatter 不写 `permissionMode`（SDK `toSdkAgentDefinition` 不透传）、省略 `model`（继承主会话模型，避免第三方 provider 不认 `sonnet` 别名或 context-window suffix 误包 `'inherit'`）；`tools: Read, Write, Edit, Glob, Grep, Bash`（native build 必须显式含 Grep/Glob 才注册专用工具）；`disallowedTools: Agent, Task, AskUserQuestion`（防嵌套派生与弹问人卡；缺事实返回 `status: "blocked"` 交主 Agent）。
- CLI Notes 要求「最终回复是返回值，不贴大段内容；作为下游工具输入的文件可以写盘」，因此两份 agent 与两个 skill 都明确声明：`copy.md` / `script.md` / `storyboard.md` / `assets.md` / `prompts/*.md` / `direction.md` / `plan.json` 是下游门禁、渲染、发布工具的**输入文件**必须写盘，而最终消息只回路径、分数、字数与 3–4 行简报，**绝不贴全文**。

**落点**：
- 新增 `agent-templates/sino/.claude/agents/sino-copywriter.md`：负责正文/口播/话题/长文/卡片文字，写 `ops/assets/<assetId>.copy.md`（`## 标题` 逐字取 `topic.title`、`## 正文`、`## 话题`、`## 口播`、`## 发布设置`，不写发布后才有的 `## 最终发布稿`）与 `plan.json` 的文案 `steps`、`compliance.plan`、`selfCheck.plan`；`video_aigc` 同步回写 `script.md` 对应镜台词（不动分镜结构与画面 prompt）。子代理内跑 `deai-check.mjs` 到 exit 0 并自评五维，三闸共用 `rounds` ≤3；Bash 被权限拒时如实报 `deaiCheck: "denied"` 交主 Agent 代跑，不伪造结果。
- 新增 `agent-templates/sino/.claude/agents/sino-scriptwriter.md`（仅 `video_aigc`）：一次任务统稿跑完 studio 文字链路（大纲自审 → 单集剧本与人物小传梗概 → `02` 会诊 `diagnosis.md` → `03` 台词 → `05` `assets.md` 与资产 prompt → `04` `storyboard.md` → `06` 视频 prompt → `07` 声音与模型能力快照写入 `direction.md`）。**严禁付费出图出片、不写 `copy.md` / `plan.json`、不碰 `state.json`**；资产图（`assets/`）留到预览硬门放行后生成。分镜与 prompt 受 `model-capability-gate.md` 实时模型能力约束，台词字数按 `目标秒数 × 6` 用脚本核验。
- 新增机械一致性脚本 `ops-produce/references/verify-copy-sync.mjs`：stdout 只输出 JSON（`ok/form/wordCounts/sceneCount/durationSum/problems`），**不打印正文原文**；比对 `copy.md` 标题与 `topic.title` / `steps.title`、正文与 `steps.body`、话题与 `hashtags`；视频比对 `## 口播` 与 `steps.script`（`video_clip` 另核 `scenes[].narration` 拼接，`video_aigc` 另核口播每段已回写进 `script.md` 且各镜旁白在 `## 口播` 内）。为免纯断句差异误报，`video_aigc` 比对去标点/空白/说话人前缀后的连续片段。
- `ops-produce/SKILL.md`：「先规划，再动手」顶部新增 G167 硬规则块（分工、brief 必带字段、禁 `run_in_background: true`、禁 `worktree`、主 Agent 只跑 `deai-check` / `verify-copy-sync` / `content-guard` / `compliance-check` / `selfcheck` 并把 `problems` 发回 subagent、`rounds` 三闸共用、IM 群聊禁 Bash/Edit/Write 时如实报 blocker 不在主上下文代写）；`image_text`（含 `wechat-mp` 第 8 步，排版 `wechat_html.mjs` 仍主 Agent 跑）、`text_only`、`video_aigc`（先 `sino-scriptwriter` 再 `sino-copywriter` 串行，不并发抢 `script.md`）、`video_clip` 四形态全部改为委派写法。所有原契约不变量（三闸顺序、先 `copy.md` 后 `plan`、FAB 先于调 skill、画幅只认 `formAspect`、`script-writing-studio` 端到端出片）原样保留。
- `script-writing-studio/SKILL.md` 与 `references/00-short-drama-workflow.md`：sino 流水线模式下文字产物统一交 `sino-scriptwriter` 一次落盘，主上下文只核 `metrics` 与文件存在性、不读回全文；付费生成留在主 Agent 过三道闸、plan 确认与预览硬门后按原 studio 生成规则执行（不再回头重写剧本）。非 sino 的对话模式保持原互动与通用子 Agent 约定不变。
- `agent-templates/sino/CLAUDE.md`（目录树加 `.claude/agents/` 两项；「自然语言写作规则」总纲首段加 G167 纪律）与 `.claude/rules/05-OPS.md`（自检门 G137 补分工说明）。`userOwned` 仅 `03-USER.md` / `04-MEMORY.md` / `memory` / `ops` / `.gitignore`，`.claude/agents/` 与上述文件均非 userOwned，`template_sync` 会自动下发到既有工作区。
- 测试：新增 `scripts/sino-copy-sync.unit.test.ts`（4 条纯函数 + CLI 用例，验证图文/纯文字/两视频分支、标题锁定 `topic.title`、`script.md` 未回写拦截、报错不含正文原文）；`scripts/sino-template-references.unit.test.ts` 尾部新增 G167 describe（5 条：frontmatter 工具与禁嵌套、两个 agent 关键规则、四形态委派与禁后台/worktree、studio 与 CLAUDE/OPS 同步）。

**权限与兼容性残留风险（已查实，未改 App 代码）**：
1. **SDK 规范工具名是 `Agent`（`Task` 只是别名），而 `src/server/agent-session.ts` 的 `allowedTools` / step 1.5 自动放行只硬编码匹配 `'Task'`**（`matchesPattern` 精确相等，别名不互通）：在 `auto`（acceptEdits）模式下，模型若用 `Agent` 工具名调用，首次会走 `promptUser` 弹权限卡（无超时，等人点允许/始终允许）；Bash 同理不在 `auto` 自动放行清单。`fullAgency` 与 cron（`resolveScheduledTurnPermissionMode` 默认 `fullAgency`）不会卡。文档已要求前台同步调用并向用户如实说明首次权限确认；若希望 `auto` 下连首次都不弹，需要 App 侧在 `agent-session.ts` 把 `Agent` 与 `Task` 一并纳入放行（本次未改服务端权限代码）。
2. **后台子代理默认被拒**：`backgroundAgentPermissionMode` 默认 `'inherit'`，`run_in_background: true` 的子代理用未「始终允许」过的 `Write`/`Bash` 会被 `PermissionRequest` hook 直接 deny。故两处 agent 描述、body 与 `ops-produce` 全部硬写禁 `run_in_background: true`。
3. **IM 群聊渠道禁用 `Bash`/`Edit`/`Write`**（`DEFAULT_GROUP_TOOLS_DENY`）在 `bypassPermissions` 下同样是硬闸：群里跑 subagent 无法写盘。已在 `ops-produce` 写明此时停下报 blocker 或建议到 Chat/私聊执行，不在主上下文代写。
4. 真跑未验：还没在真实 Sino 桌面会话里跑通「主 Agent 派 `sino-copywriter` / `sino-scriptwriter` 落盘 + 打回返工 + 后续生图出片」全链路。

**测试**：`npx vitest run --project unit scripts/sino-copy-sync.unit.test.ts scripts/sino-template-references.unit.test.ts scripts/sino-deai-check.unit.test.ts scripts/sino-selfcheck.unit.test.ts scripts/agent-templates-packaging.unit.test.ts` → **502 passed / 3 failed**（G167 相关测试全部通过；`sino-template-references` 仍有 3 个 `baoyu-infographic` 相关失败，来自工作区并发 writer 新增的未跟踪目录 `agent-templates/sino/.claude/skills/baoyu-infographic/` 缺方法论来源且未列进 `CLAUDE.md` skills 树，与 G167 无关）。另 `npm run test:classification` 报 `src/server/browser/ops-compliance.unit.test.ts` 直接 import `child_process`（他人并发改动，本次未触碰）。

**2026-12-24 增补（口播留存写法，借鉴 SuperC-Skill）**：用户问 `/home/hmcz/Projects/referer/SuperC-Skill/skills` 可借鉴否；对照后只取 2 条 sino 现存缺口，其余（前 6/50/200 字、禁用词、事实四问、原意保真、押注 `--prediction` 已有）不搬，标题重设定 / 下期预告收尾 / 五步逐步确认 3 条与 sino 红线冲突不搬。落点：`ops-produce/references/liveness.md` 零节第 3 条补「第 50–200 字做一次拉人回来的转折（破误区 / 先曝踩坑 / 痛点提问 / 人群二分，四选一，每句只新增一个具体信息，不复述标题）」；`ops-produce/references/content-formats.md` 短视频脚本节补「**槽位写法：**」段（每格标占总时长比例与留人动作，只借槽位顺序与占比不照抄样本原句）。`scripts/sino-template-references.unit.test.ts` 加 1 条契约断言；模板打包（sino 2 个变化）并同步 `/home/hmcz/.hamuna/projects/sino` 与 `/home/hmcz/图片/pangpang`（备份 `/tmp/sino-workspace-oral-retention-backup-20261224-202504`）。

### G168 · 复盘页左侧图表留白 + 小红书口径「曝光数 / 观看数」纠偏 ✅ 已闭合（2026-12-25，浏览器实测 1440/800/390；真跑未验）

**用户原话**：「复盘页面 [Image #2] 中给你的建议太多的话会导致左侧每日发布表现大面积留白。另外小红书采集数据1837总播放不对，1837叫曝光数，真正的播放量数据叫观看数」。

**根因与取舍**：
- **留白**：复盘域 `chart adv` 同行，网格 stretch 让左右卡片等高；右侧建议一长，整行被拉高。但 `.trend-plot` 写死 `height:196px`，`.ops-card` 是 flex column，剩余高度全空在左卡底部。修法是让图表吃满卡片而不是给行高设上限：`.trend-plot` 改 `flex:1 1 auto; min-height:196px; margin-top:4px; margin-bottom:26px`；`.chart-empty` 加 `margin:auto 0`；`OpsChartCard` 的 HTML 覆盖层（圆点 / 参考线 / 峰值标签）从绝对 px 改百分比（`yPct(v) = yp(v)/CHART_H*100`），与 SVG `viewBox="0 0 1000 196"` + `preserveAspectRatio="none"` 一起伸缩。实测 1440 宽：左卡与建议卡等高 722px、plot 622px 填满，无留白；800 / 390 单列退化为 196px 高，正常。
- **顺带修掉的既有窄屏塌陷**：在 760 宽实测时发现 `@container (max-width:960px)` 把复盘域 `.ops-body` 压成单列 `minmax(0,1fr)`，但 `grid-template-areas` 仍是两栏 → areas 撑出隐式第二列，`1fr` 被挤成 `0px`，图表卡塌成 34px 竖条、Hero 也消失（570–960 宽整域受影响）。修法是同一断点里 `grid-template-areas:none` + `:is(.ops-hero,.ops-card,.ops-next){grid-area:auto}` 回到单列 DOM 顺序；用 `:is()` 是为了不破坏 `OpsPanel.layout.test.tsx` 对 `.ops-k { grid-area: x }` 的正则解析。
- **小红书口径**：原台账 `review-6a0886e5` 的 `views=1837, impressions=4123` 是编造（小红书没有这个接口口径）。真机重采 note `6b288d1b0000000009014b12`：`imp_count=1164`（曝光数）、`read_count=165`（观看数）、点赞 5 / 评论 4 / 收藏 8 / 分享 1 / 涨粉 0。用户已拍板：小红书 1837 这类数叫**曝光数**，真正的播放量叫**观看数**。面板所有可见术语改成平台感知（`ops.term.views/viewsXhs/impressions/impressionsXhs` + `viewsWord()` / `impressionsWord()`），抖音等平台仍叫「播放 / 曝光」；混合平台聚合保持中性「播放」。
- **为什么不改数据模型**：`metrics.views` 字段仍是「观看 / 播放」一列，只换标签与平台语义；小红书 `imp_count` 进 `impressions`、`read_count` 进 `views`，与既有存储和抖音口径兼容，不新增字段。

**落点**：
- `src/renderer/components/ops/ops.css`：`.ops-c-chart` 图表撑满（`.trend-plot` flex + `.chart-empty` margin）＋ 960 断点 domains 单列拆 areas / 重置 grid-area。
- `src/renderer/components/ops/OpsPanel.tsx`：`OpsChartCard` 覆盖层坐标改百分比（`yPct` / 网格线 / 圆点 / 峰值标签），`scopeNote`、`aria-label`、`DarkCard when` 接 `viewsWord(t, platform)`。
- `src/renderer/components/ops/opsFormat.ts`：新增 `viewsWord` / `impressionsWord`（小红书取 Xhs 键）。
- `src/renderer/components/ops/OpsReviewBoard.tsx`：平台卡单位与「表现最好」数值用平台词。
- `src/renderer/components/ops/OpsCards.tsx`：分布条 note 用 `viewsWord`；复盘行曝光数用 `impressionsWord`。
- `src/renderer/components/ops/OpsForms.tsx`：复盘录入表单字段 label 按选中平台切换（曝光 / 曝光数、播放 / 观看数）。
- `src/shared/ops-derive.ts`：`deriveReviewView` 全部复盘为小红书时首指标 key 用 `ops.metric.review.viewsXhs`（zh「总观看」），混合平台保持 `views`（「总播放」）。
- `src/renderer/i18n/locales/{zh-CN,en-US}/chat.json`：新增 `ops.term.*`、`ops.metric.review.viewsXhs`、`ops.form.review.viewsXhs`；删 `ops.form.review.impressions` / `ops.pool.review.col2` / `ops.reviewBoard.views`；`ops.row.impressions` / `ops.chart.aria` / `ops.chart.scopeNote` / `ops.reviewBoard.bestViews` / `ops.dark.review.when` 改 `{{word}}` 模板。
- 5 份 sino 文档硬口径：`agent-templates/sino/.claude/skills/ops-review/SKILL.md`、`ops-review/references/platform-metrics.md`、`ops-review/references/scoring-and-benchmarks.md`、`sino-webview-playbook.md`、`ops-ledger-manual.md`（小红书 `imp_count`=曝光数 / `read_count`=观看数 / 单条完播率不给；不得把「播放 / 播放量」写成小红书口径）。
- 真实台账纠偏（`HAMUNA_PORT=31416 hamuna ops update`）：`review-6a0886e5`（小红书：impressions 1164 / views 165 / likes 5 / comments 4 / saves 8 / shares 1 / followers 0，note 改口径说明）、`review-40497a52`（同口径更正）、`rule-21c956f6`（去掉把曝光数当播放量的规则依据）。
- 真实工作区记忆纠偏：`~/.hamuna/projects/sino/memory/2026-12-24.md` 与 `memory/topics/xiaohongshu.md` 写入小红书曝光数 / 观看数硬口径。
- 测试：`src/shared/ops-derive.unit.test.ts`（新增「全部小红书复盘聚合叫总观看」）；`src/renderer/components/ops/OpsPanel.test.tsx`（aria-label / 分平台标签 / 表单曝光数·观看数）；`scripts/sino-template-references.unit.test.ts` 更新 G168 相关旧断言。
- 接线验证：`npx vitest run --project unit src/shared/ops-derive.unit.test.ts`（89 passed）、`--project dom src/renderer/components/ops/OpsPanel.test.tsx`（19 passed）、`OpsPanel.layout.test.tsx`（5 passed）、`npm run typecheck`、改动 TS/TSX eslint 全绿；`sino-template-references` 余 3 个既有失败来自并发 session 的 `baoyu-infographic/` 与未跟踪 `CLAUDE.md`，与 G168 无关。

**残留**：
1. 真机 `/review` 会话未跑；台账更正后未触发真实复盘 Agent 重核。
2. 390 宽下 15 个日期刻度仍然拥挤重叠（既有问题，G168 未动）。
3. `docs/sino-pipeline-gaps.md` 只回写本条目；未 commit（并发 writer 常态，改动留工作区）。

### G169 · 账号方向三问 + 固定句式定位 ✅ 已闭合（2026-12-26，契约断言绿，真跑未验）

**用户原话**：「Sino账号方向改为以下三个维度：第一步：先锁死账号方向（定位）… 1. 给谁看：人群画像（年龄、痛点、兴趣、目标） 2. 提供什么价值：是干货、情绪、避坑、娱乐、资讯、审美、教程？ 3. 差异化标签：别人和你同类账号相比，你的独特视角是什么？ 定位越窄，选题越好出… 输出一句话定位：我为【谁】提供【什么价值】，区别于同类账号的点是【xxx】。」

**取舍**（AskUserQuestion 拍板）：只改定位部分，不碰内容支柱 / 目标 / 节奏 / 形式倾向，下游 ops-topic、launch-standard 60/25/15、发布验收不受影响；落库复用现有两字段 —— `--positioning` 写固定句式，`--audience` 写人群画像一句，不新增字段、不改 Rust/TS/CLI/面板。`--positioning` 的【谁】是 `--audience` 同一人群的缩写；人群画像没有后台数据时人口统计仍标「待观察」不编（沿 `audience-profile.md`）。

**落点**：
- `agent-templates/sino/.claude/skills/ops-direction/SKILL.md`：grilling 决策表「定位与差异点 / 受众与场景」改为「给谁看 / 提供什么价值 / 差异化标签」三行；「四步」1–2 改为先写 `--audience` 再按固定句式拼 `--positioning`；示例命令与顶部导语同步。
- `agent-templates/sino/.claude/skills/ops-direction/references/cold-start.md`：阶段 1 identity 标注固定句式；阶段 2 决策清单改为「给谁看（人群画像）/ 提供什么价值 / 差异化标签 / 内容支柱 / 目标与阶段 / 变现与产品 / 节奏与产能约束 / 平台与形式倾向」8 项（增量冷启动的计数同步）。
- `agent-templates/sino/.claude/rules/03-USER.md`：identity 提示补固定句式（保留并发 writer 的「写作风格」行）。
- `scripts/sino-template-references.unit.test.ts`：新增 G169 describe 两条契约断言；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts -t G169` → 2 passed（全文件仍有 3 个既有 `baoyu-infographic` 并发失败，与本次无关）。

**残留**：真会话跑一轮冷启动方向 grilling 未验。

### G170 · 对标搜索词两级拆词闸门（大类 × 细分，不许漂成相邻泛品类）✅ 已闭合（2026-12-26，契约断言 + 脚本单测绿，真跑未验）

**用户原话**：「对标账号分词还是有问题，明明选定赛道为AI薅羊毛，但选择的对标账号分词最终变成了AI工具」。2026-12-21 只改过 `keyword-design.md` 一轮（prompt 版），这次复现说明文档自觉不够。之后用户又校正拆词模型（2026-12-26 二次反馈）：「应该先拆大类，AI，然后再是省钱，白嫖，薅羊毛之类的。这样会更加地精准。」

**根因**（两处叠加）：
1. **few-shot 示例反向诱导**：`keyword-design.md` 第一行示例是「给普通人讲 AI 工具 → 零基础学AI工具 / 普通人AI工具测评 / 打工人AI提效 / AI工具避坑」，`ops-benchmark/SKILL.md` 也拿「普通人AI工具测评」「零基础学AI工具」当 ✅ 范例。模型照抄，任何 AI 相邻方向都被拉回「AI 工具」。
2. **没有结构约束也没有机器闸**：拆词是纯 LLM 自由输出，代码侧 `bench-find` 只执行关键词；「AI工具避坑」6 字、像观众会敲的话、有内容形态，所有 prompt 硬规则都满足，只是换了赛道 —— 没有任何环节能拦。

**拆词模型校正（初版锚词模型已废弃）**：初版把「AI」当泛词拉黑、要求每个词带方向原文逐字锚词；方向「AI省钱」时只会拆出「省钱…」，白嫖 / 薅羊毛这种同向近义扩展进不来，且放过「省钱App实测」这类丢大类的词。改为**两级拆词再组合**：大类（1–2 个，品类词 AI / 大模型 / 露营 / Excel）× 细分（2–4 个，方向核心角度词 省钱 / 白嫖 / 薅羊毛 / 免费；至少 1 个出自方向原文，其余可近义扩展）→ 每个搜索词**同时含 ≥1 大类 + ≥1 细分**；两级都不能是泛内容词（工具 / 推荐 / 测评 / 教程 / 软件 / 攻略 …）。这样「AI省钱」拆出「AI省钱」「AI白嫖」「AI薅羊毛」「AI免费额度」，丢大类（「省钱攻略」）和丢细分（「AI工具」）两头都拦。

**取舍**：不加新状态、不改 CLI / 面板 / 台账 schema；`keyword-check.mjs` 机器闸与 `selfcheck.mjs` 同构（stdout JSON、0 放行 / 7 拦 / 2 用法错）。方向原文读不到时 fail-closed（7），不放行。

**落点**：
- `agent-templates/sino/.claude/skills/ops-benchmark/references/keyword-check.mjs`（新）：`--platform` / `--direction-file`（测试与非 App 环境回退；否则 `hamuna ops list direction --json`）/ `--category a,b` / `--sub a,b` + 位置参数搜索词；校验大类 1–2 个、细分 2–4 个且至少 1 个出自方向原文、两级非泛内容词、每个词同时含大类 + 细分、搜索词 4–6 个 / 4–16 字 / 不重复。
- `agent-templates/sino/.claude/skills/ops-benchmark/references/keyword-design.md`：重写为「拆大类 → 拆细分 → 组合成词 → 过机器闸 → 命中判定」；删掉「给普通人讲 AI 工具」整行示例，首行换成「AI 省钱」正反例（含「大模型 API Token 薅羊毛」行）；长度口径对齐脚本 4–16 字。
- `agent-templates/sino/.claude/skills/ops-benchmark/SKILL.md` 步骤 1：改为两级拆词 + 每词带大类 + 细分 + 跑 `bench-find` 前 MUST 过 `keyword-check.mjs`（退出非 0 不许跑）；删掉「普通人AI工具测评」「零基础学AI工具」范例，明确「AI工具 / AI工具避坑 / AI工具推荐」是只保大类的泛词。
- `scripts/sino-keyword-check.unit.test.ts`（新）：8 例 —— AI省钱两级通过、AI工具泛词（丢细分）全拦、省钱攻略（丢大类）拦、泛内容词细 / 大类拦、细分全不出自原文拦、数量 / 长度 / 重复拦、读不到方向 fail-closed、用法错退出 2。
- `scripts/sino-template-references.unit.test.ts`：新增 G170 describe 断言两级拆词规则、机器闸命令、旧锚词模型与 AI 工具范例已移除。
- 真实工作区 `~/.hamuna/projects/sino/.claude/skills/ops-benchmark/` 已同步（`keyword-check.mjs` + `keyword-design.md` + `SKILL.md`，与模板 diff 空）。

**残留**：真会话按新流程拆词 + 过闸跑一轮 `bench-find` 未验；真实工作区旧词（2026-12-23 那批「AI工具实测对比 / 零基础学AI工具」等）需要按新闸重拆。

### G171 · 选题方向匹配两级拆词闸门（大类 × 细分，别把「AI 会员订阅」当「API Token 平台」）✅ 已闭合（2026-12-26，契约断言 + 脚本单测绿，真跑未验）

**用户原话**：「选题生成匹配的逻辑我觉得还是有问题」（用户选「先跑一遍看现象」后，从真实工作区 2026-12-26 那轮 `run-41ef0e50` 取证）。

**现象（真实工作区 `~/.hamuna/projects/sino`）**：`direction` `dir-douyin` 的定位是「每天实测一个免费或高性价比的大模型 API Token 平台」，受众是「用大模型 API 写代码搭应用的个人开发者」，支柱「免费额度实测 / 性价比平台对比 / 薅羊毛时效播报 / 避坑」。但该轮落库的三条选题全是 AI 会员订阅题材 —— 「Claude被降级」（Claude Code / Pro 订阅者）、「充值别反复试」（美区 Apple 礼品卡订 AI 会员）、「20刀别信换算图」（$20 会员订阅换算）—— 七维里的 `profileFit` 三条全打了 **2/2** 满分。

**根因**（三处叠加）：
1. **方向匹配只有 2 分自评**：`scores.profileFit` 判据一句「符合 `direction` 定的调性、受众、禁区吗？」，脚本和 store 都不校验；`避坑` 这类泛支柱能吸收任何 AI 题材，没有硬门。
2. **对标账号本身按旧判据入库**：`benchmark-9ee6b2fc`（冰话AI，2026-12-23 入库，早于 G170）的 `why` 写「同样做 AI 会员/订阅省钱与避坑」——这是 AI 会员订阅号，不是 API Token 平台号；`ops-topic` 把它的爆款（Claude 降级 / 礼品卡 / $20 会员）当合法原料，选题一路顺着漂。
3. **与 G170 同一个病，只修了搜索词那侧**：方向「大模型 API Token 平台免费额度实测」的两级是 大类（API / Token）× 细分（免费额度 / 薅羊毛 / 实测 / 平台）；三条选题只沾了 Token / API 字面（20 刀那条的 Token 只是计量单位），细分全落在会员 / 订阅 / 礼品卡 —— 和「AI 薅羊毛 → AI 工具」同构的「只保大类丢细分」。

**修法**：方向匹配复用 G170 的两级拆词模型并加机器闸 —— 先拆大类（1–2 个，品类词 API / Token / 大模型 / AI）× 细分（2–4 个，方向核心角度词，至少 1 个出自 03-USER.md 赛道 / 一句话定位 / 差异点 + direction positioning / pillar / goal，不读 audience），每条候选的「标题 + 角度」必须同时含 ≥1 大类 + ≥1 细分；归并方向 / 痛点搜索前 MUST 跑 `direction-check.mjs`，退出 7 = 拦下（候选毙或回源重找，不许改 `--sub` 凑词迁就）。七维 `profileFit` 判据同步改为「过 G171 闸门才算匹配」。

**取舍**：不加新状态、不改 CLI / 面板 / 台账 schema；脚本与 `keyword-check.mjs` / `selfcheck.mjs` 同构（stdout JSON、0 放行 / 7 拦 / 2 用法错）；闸门只校验结构 + 原文锚定，不判语义（与 G170 同一信任模型）；方向读不到 fail-closed（7）。存量对标账号没有回溯重筛（残留）。

**落点**：
- `agent-templates/sino/.claude/skills/ops-topic/references/direction-check.mjs`（新）：`--platform` / `--direction-file`（测试与非 App 环境回退；否则 `hamuna ops list direction --json`）/ `--category a,b` / `--sub a,b` + 位置参数候选（每条 = `标题 + 角度`）；校验大类 1–2 个、细分 2–4 个且至少 1 个出自方向原文、两级非泛内容词、每条候选同时含大类 + 细分、候选去重；读不到方向 fail-closed。
- `agent-templates/sino/.claude/skills/ops-topic/SKILL.md`：六步路径在「写 5–10 条候选」后插入「每条候选过方向匹配闸门（G171）」；新增「方向匹配闸门」节（两级拆词 + 跑闸命令 + 正反例表：三条真实漂移选题作 ❌）；七维表 `profileFit` 判据改为「过 G171 方向匹配闸门（同时命中 大类 × 细分），只沾大类不算」。
- `agent-templates/sino/.claude/skills/ops-topic/references/candidate-batch.md`：一、路径顺序补「每条候选过方向匹配闸门（G171，`direction-check.mjs`）」。
- `scripts/sino-direction-check.unit.test.ts`（新）：8 例 —— 两级都带放行、2026-12-26 真实三条漂移选题全拦（Claude 降级只沾 API 无细分 / 礼品卡两级都无 / 20刀只有 Token 计量单位）、只保大类拦、只保细分拦、泛内容词当大类 / 细分拦、细分全不出自原文拦、audience 独有词不算原文（不读 audience）、读不到方向 fail-closed、用法错退出 2。
- `scripts/sino-template-references.unit.test.ts`：新增 G171 describe 两条契约断言（SKILL.md 闸门规则 / 命令 / 旧 `profileFit` 自评口径已替换；candidate-batch 顺序 + 脚本存在）。
- 真实工作区 `~/.hamuna/projects/sino/.claude/skills/ops-topic/` 已同步（`SKILL.md` + `references/direction-check.mjs` + `references/candidate-batch.md`，与模板 diff 空）。

**测试**：`npx vitest run --project unit scripts/sino-direction-check.unit.test.ts` → 8 passed；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts -t G171` → 2 passed。

**残留**：
- 真会话按 G171 闸门重跑一轮选题未验；用户没要求本轮重出选题 / 改已落库的三条（仍留在台账）。
- 真实工作区存量对标 `benchmark-9ee6b2fc`（冰话AI）是 AI 会员订阅号，与 `dir-douyin` 的 API Token 平台方向两级都不匹配；G171 只在选题口拦下它带出的候选，对标本身应另行按新判据重筛（换掉 / 降为 reference），未做。

### G172 · 可选：千问网页版起草原料（写稿前跳千问网页版，取回初稿，仍归 subagent 过闸）✅ 已闭合（2026-12-26，单测 + 契约断言绿，真实网页未验）

**用户原话**：「可否写剧本/口播的时候跳转到千问网页版，将选题，规范发给网页版，等到其生成后再返回」；选「网页版当起草原料（推荐）」。追加：「qwen默认使用Qwen4模型，如果没有登录则提示用户登录」——脚本默认 `--model Qwen4`（自动点选模型选择器，没选中退出 7，`--model-selector` 校准）；未登录（登录页 / 页面有登录按钮）退出 7 并提示「请先在内置 webview 打开 https://chat.qwen.ai/ 登录，登录后重跑本脚本」，主 Agent 原样报给用户，不代登录。

**取舍与边界（为什么不是「把全部规范贴给千问让它直接出定稿」）**：
- `liveness.md` + `ai-flavor-gate.md` + `03-USER.md` 约 5 万字符，千问网页版输入框放不下；只能由主 Agent 写精简 brief（选题 + 事实素材 + 写稿要求摘要）。
- 网页版是聊天框不是 agent：读不到工作区、跑不了 `deai-check.mjs`、写不了 `copy.md`。所以它只产出**起草原料** `ops/assets/<assetId>.draft-qwen.md`，仍交 `sino-copywriter` 按 `liveness.md` 重写并过三道闸，不许逐字当 `copy.md` / `plan.json`。
- 不走千问 API：项目已有内置千问 provider（`src/shared/config-types.ts`），想走 API 直接配 provider；网页版只服务「不花 API 额度」的场景。
- 依赖 App 内置 webview 的 `hamuna browser`（`HAMUNA_PORT`）与用户已登录千问；**无人值守轮次（autoRun / 定时 / IM）不跑**（没人处理登录墙 / 验证码），停在 `draft` 写 memory 与汇报。
- DOM 不猜死：输入框 / 回复节点自动探测 + `--input-selector` / `--reply-selector` 校准；取不到 / 登录墙 / 超时 / 回复太短一律退出 7 fail-closed。

**落点**：
- `agent-templates/sino/.claude/skills/ops-produce/references/qwen-draft.mjs`（新）：`--brief-file` `--out` `--workspace` `--url`（默认 `https://chat.qwen.ai/`）`--model`（默认 `Qwen4`）`--model-selector` `--input-selector` `--reply-selector` `--timeout`（秒）`--poll`（毫秒）`--stable` `--min-chars`；流程 = `browser open` → 登录探针（登录页 / 登录按钮 → 退出 7 提示登录）→ 选模型（已是 Qwen4 跳过；否则点开模型选择器点 Qwen4；选不到退出 7，可用 `--model-selector` 显式点选项）→ 探测输入框（20s 内）→ `browser paste --value-file` → 记 baseline 最后一条回复 → `browser press Enter` → 轮询最后一条回复非 baseline、够 min-chars 且连续 stable 次相同 → 写 out；stdout JSON（含 `model`）；退出 0 / 7 / 2。
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md`：新增「可选：千问网页版起草原料（G172，仅用户点名时）」节（brief 写法、命令、取回只是原料、无人值守不跑）。
- `scripts/sino-qwen-draft.unit.test.ts`（新）：7 例 —— 新对话端到端（open/paste/press 且每次带 `--workspace`、探针选 Qwen4、写 out 并回报 model）、已有旧回复必须等新回复稳定（不把旧回复取回）、一直等不到新回复退出 7、未登录退出 7 并提示登录、没选中 Qwen4 退出 7、`--model-selector` 兜底、缺 brief 退出 2（用 fake `hamuna` 注入 PATH）。
- `scripts/sino-template-references.unit.test.ts`：新增 G172 describe 2 条契约断言（SKILL 规则 + 脚本站点与 fail-closed）。
- 真实工作区 `~/.hamuna/projects/sino/.claude/skills/ops-produce/` 已同步（`SKILL.md` + `references/qwen-draft.mjs`）。

**测试**：`npx vitest run --project unit scripts/sino-qwen-draft.unit.test.ts` → 7 passed；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts -t G172` → 2 passed。

**残留**：
- 真实千问网页版（`https://chat.qwen.ai/`）在 App 内置 webview 里的 DOM 探测（登录按钮 / Qwen4 模型选择器 / 输入框 / 最后一条回复节点 / 是否 Enter 发送）未实测；首次真跑若探不到，按报错提示用 `hamuna browser snapshot` 校准 `--model-selector` / `--input-selector` / `--reply-selector`。
- 登录态需用户自己在内置 webview 登录千问；脚本只检测并提示，不代登录、不等待登录完成。

> **G174（2026-12-26）取代本条的「仅用户点名才走」与「无人值守不跑」**：剧本（`video_aigc`）与逐字口播稿（`video_aigc` / `video_clip`）默认先走千问网页版，千问不可访问才回退 subagent 直写；`image_text` / `text_only` 仍是用户点名时的可选项。详见文末 G174 条目。

### G173 · 每轮选题必先跑全网热点扫描，run 的输入快照必须含热榜条目 ✅ 已闭合（2026-12-26，单测 + 契约断言绿，真跑未验）

**用户原话**：「找选题时，没有找全网热点，导致轮次中看了什么一直是空」。

**现象**（2026-12-26 实测修正）：真实台账唯一 run `run-41ef0e50` 的 `sources` 其实有 5 条
（2 条抖音对标作品 + github issue + anthropic news + modeldial），不是字面上的空 ——
但**一条热榜条目都没有**；00:19 开轮那个会话读到的是 `runs: 0 / topics: 0`，面板「看了什么」
里看不出任何全网热点。当天 `memory/2026-12-26.md` 与会话日志确认全程没跑 `ops-signal`。

**根因**：
- `ops-topic/SKILL.md` 原文写着「没有热点或热榜与定位无关时，靠两条常备的题源继续出题」+
  「**没有热点简报时，不要自己去扫热榜。** 需要热点输入就先跑 `ops-signal`」—— 被读成
  「今天没热点 / 热榜无关 → 可以跳过 `ops-signal`」。规则只说「不要自己扫」，没说「每轮必先跑
  `ops-signal`」。
- `ops-pipeline` 开一轮顺序第 2 步只是陈述式说明（「`ops-signal` 跑完，手上有榜的条目和链接，
  `sources` 才有东西可存」），没有写成不可跳过的闸。
- CLI / store 对 `sources` 只校验单 URL + 上限 5，不要求非空或含热榜条目，Agent 跳过扫描
  照样能开轮。

**修法（规则层 + 机器闸，两层缺一不可）**：
- 规则层：把「每轮选题开工第一件事是跑 `ops-signal` 扫全网热榜」写进 `ops-topic`（frontmatter、
  题源、输入表、六步路径、开 run 的 `--run-source` 要求、不要做）；`ops-signal` 标明是每轮选题
  开工的固定第一步；`ops-pipeline`、`CLAUDE.md`、`sino-cli-reference.md`、`candidate-batch.md`
  同步。写明扫完发现整批无关也是结论（写进 `--run-source` + `--note`），不是跳过的理由；
  两条通道：交互用 browser，无人值守（心跳 / IM / 定时）用 `curl` 打聚合接口
  （`ops-signal/references/hotlist-sources.md`）。
- 机器闸：`OpsRunSource` 新增 `hotlist: boolean`（TS `src/shared/ops.ts` + Rust `OpsRunSource` /
  `RawRunSource`，旧数据 `#[serde(default)]` 读 `false`）。store `upsert_run(state, patch, actor)`
  在 `creating && actor != OpsActor::User` 时要求 `run.sources.iter().any(|s| s.hotlist)`，否则拒并
  提示先跑 `ops-signal` + 传 `--run-source '{"url":"…","title":"…","metric":"…","hotlist":true}'`；
  CLI `buildOpsItem` 在 `kind === 'run' && creating` 同样提前 exit 2；`admin-api` 帮助文本与示例
  同步。面板 `OpsRuns`「看了什么」在 `hotlist` 条目 meta 前标「热榜 / Hot list」。

**取舍（为什么不是「CLI 里要求 `--run-source` 非空」就够）**：
- 非空不等于扫了热榜：`run-41ef0e50` 的 5 条非空且全是链接抓取，照样没扫全网热点。必须有一个
  显式字段 `hotlist` 标明「这条来自本轮热榜扫描」；不从 `url` / `kind` 推断（同一个作品链接既可能
  来自热榜也可能来自对标拆解，`skillType`/`kind` 已有注释说明这是 `source` 的事）。
- 不能用 `kind: 'hotspot'` 承载：`OpsSourceRefKind` 注释明确拒绝（URL 判不出是否热榜）。
- 只拦 Agent 新建、不拦 User：面板 `TopicForm` 手加选题会经 `upsert_item_by(..., User)` 建一条
  无 sources 的 run，不能把人手操作卡住；update 也不拦（老轮次回写 `conclusion` 不带 sources）。
- 沿用 G34 unfinished-run 门先例：prompt 规则会被当成可选项，关键不变量必须落 store 由 actor 判。

**落点**：
- `agent-templates/sino/.claude/skills/ops-topic/SKILL.md`（8 处：frontmatter、题源、`--run-source`
  要求、输入表热点简报行、热点简报必跑段、六步路径、开 run 输入要求、不要做）。
- `agent-templates/sino/.claude/skills/ops-signal/SKILL.md`（frontmatter「每轮选题开工的固定第一步
  （G173）」+ 交接节「开 run 的输入快照里必须有本轮热榜条目（G173）」）。
- `agent-templates/sino/.claude/skills/ops-pipeline/SKILL.md`（新建 run 必填、开一轮顺序第 2 步、
  示例 `--run-source` 加 `"hotlist":true`、P4 注）。
- `agent-templates/sino/.claude/skills/ops-topic/references/candidate-batch.md`（顺序 prepend 先跑
  `ops-signal`、扫源清单前加必跑）。
- `agent-templates/sino/CLAUDE.md`（四段怎么串的 run 必填）。
- `agent-templates/sino/.claude/sino-cli-reference.md`（run 行建时必填 + `--run-source` 补 `hotlist`）。
- `src/shared/ops.ts`（`OpsRunSource.hotlist: boolean` + 注释）。
- `src-tauri/src/ops_store.rs`（`OpsRunSource` / `RawRunSource` / `Deserialize` 加 `hotlist`；
  `upsert_run(state, patch, actor)` 第 4 道门；`upsert_item_with_grant` 传 `actor`；6 个既有 run 测试
  补热榜条目 + 新增 `agent_run_requires_a_hot_list_source_but_a_user_run_does_not` 覆盖 Agent 空 /
  Agent 仅非热榜 / Agent 带热榜 / User 无 sources 四态）。
- `src/cli/hamuna.ts`（`OPS_FIELDS.run` 注释 + `buildOpsItem` creating 时 hotlist 门）+
  `src/cli/hamuna.unit.test.ts`（更新 4 个既有用例 + 新增无热榜 / update 放行用例）。
- `src/renderer/components/ops/OpsRuns.tsx`（meta 前加 `ops.run.fromHotlist`）+
  `src/renderer/i18n/locales/{zh-CN,en-US}/chat.json`（`ops.run.fromHotlist` 热榜 / Hot list）+
  `OpsPanel.test.tsx` fixture 加 `hotlist: false`。
- `src/server/admin-api.ts`（`--run-source` 字段说明、on add 必须有 `hotlist: true`、示例）。
- `docs/sino-pipeline-gaps.md`（本条目 + 总览表 Signal 行）。
- `scripts/sino-template-references.unit.test.ts`（G173 describe 契约断言）。
- 模板镜像 `src-tauri/resources/agent-templates/sino/` 与真实工作区 `~/.hamuna/projects/sino/`
  同步（镜像 gitignored，不进 git）。

**测试**：`npx vitest run --project unit scripts/sino-template-references.unit.test.ts -t G173`；
`npx vitest run --project unit src/cli/hamuna.unit.test.ts`；Rust `ops_store` run 相关测试；
`npm run typecheck`；eslint 改动文件。

**残留**：
- 真会话按 G173 重跑一轮选题未验（真跑时交互用 browser、无人值守用 curl 打聚合接口是否顺畅，
  以及面板「热榜」标签的真实显示）。
- `OpsRunSource.hotlist` 是新增字段，存量 `run-41ef0e50` 的 5 条 sources 会被读成 `hotlist: false`
  （正确：当初确实没扫热榜），不回溯。
- 模板镜像 `src-tauri/resources/agent-templates/` 被 `.gitignore:95` 忽略，只能本地同步，不进 git；
  发版打包时随构建重新生成。

### G174 · 剧本 / 逐字口播稿默认先走千问网页版，整合规范成 brief，不可访问才回退 ✅ 已闭合（2026-12-26，单测 + 契约断言绿，真实网页未验）

**用户原话**：「默认都走千问，除非千问不可访问。由目前剧本/逐字口播稿规范整合后提交到千问上」。

**现状 / 根因**：
- G172 把千问网页版做成「仅用户点名时」的可选项，默认写剧本（`sino-scriptwriter`）和写逐字口播稿（`sino-copywriter`）都不调用千问。
- G172 的 brief 要求是「主 Agent 写精简 brief（选题 + 素材 + `03-USER.md` 语气 + `liveness.md` 要点摘要）」，没有一份固化下来的整合规范，每次靠主 Agent 临场摘抄，容易漏约束、随规范演进而漂移。
- 没有「千问不可访问时怎么办」的默认路径：旧规则是交互等用户登录、无人值守整条不跑。

**修法**：
- 新增 `ops-produce/references/qwen-writing-spec.md`（G174 整合稿）：把现有剧本规范（`script-writing-studio` 单集完整 / 前 3 秒强钩子 / ≥3 爽点反转 / 对白总字数 = 目标秒数 × 6 / 结尾完整收束不设下集钩子 / 带货只使用真实 FAB 与资料 / 禁用套词与对举 / 合规 / 分镜式输出格式）与逐字口播稿规范（`liveness.md` 清单 A 的 15–25 字长短交错 / 前 3 句定生死 / 书面词改口语 / 数字给参照物 / 结尾说完就停 / 保真不编亲历 / 禁用套词对举 / 标点 / 合规 / 剧情对白例外 / 按段只输出要念的字）压成两节可直接粘贴的 brief 规范。仍在网页版输入框容量内，不再贴 5 万字符全量规范。
- `ops-produce/SKILL.md` 将 G172 可选节换成「**默认：千问网页版起草剧本 / 逐字口播稿（G174；不可访问才回退）**」：
  - 范围：`video_aigc` 写剧本（交 `sino-scriptwriter` 前）与 `video_aigc` / `video_clip` 写逐字口播稿（交 `sino-copywriter` 前）默认先走千问；`image_text` / `text_only` 不动（用户点名仍按 G172 可选）。
  - brief 文件：`.qwen-brief-script.md` / `.qwen-brief-oral.md` = `qwen-writing-spec.md` 对应节原文 + 本题事实（选题、真实素材与 FAB、平台画幅、目标时长、模板槽位、`03-USER.md` 语气禁用词；口播另贴 `script.md` 台词段或 `video_clip` 场景规划）。用 Bash 拼文件，不把全文读回主上下文。
  - 产出：`draft-qwen-script.md` / `draft-qwen-oral.md`，仍只是**起草原料**，写进对应 subagent brief 的输入材料；`sino-scriptwriter` / `sino-copywriter` 仍按全量规范重写、过三道闸并落 `script.md` / `copy.md` / `plan.json`，不许逐字照抄。
  - 回退：`qwen-draft.mjs` 退出 `7`（未登录 / 未选中 Qwen4 / 登录墙 / 超时 / 找不到输入框 / 回复太短）/ 退出 `2` / 命令不可用 = 千问不可访问 → `problems` 原样写进当天 memory 与轮次汇报，有人会话告知用户一次后**继续回退 G167 直写链路**，不停等登录、不中断本轮；无人值守同样先尝试千问，失败记 memory 回退。
  - 流程落地：`video_aigc` 第 3 步（scriptwriter 前）与第 4 步（copywriter 前）、`video_clip` 第 3 步（copywriter 前）与 G167 brief 输入清单均补千问起草原料位。
- `sino-scriptwriter.md` / `sino-copywriter.md`：新增「千问起草原料」输入约定（只作参考初稿，仍按 studio / `liveness.md` 重写并过闸，不许逐字照抄），最终回复新增 `qwenDraftUsed` 布尔。
- `qwen-draft.mjs`：只更新头部注释与用法路径（G174 默认、`-script` / `-oral`、不可访问回退），脚本行为与退出码不变（G172 单测仍覆盖）。
- `scripts/sino-template-references.unit.test.ts`：G172 describe 改写为 G174 契约（默认走千问、整合规范文件存在且含两节关键约束、回退语义、subagents 输入约定、旧「仅用户点名 / 无人值守不跑」文案已移除；`qwen-draft.mjs` 常量断言保留）。

**取舍与边界（为什么千问仍只产起草原料、不直接定稿）**：
- 网页版是聊天框不是 agent：读不到工作区文件、跑不了 `deai-check.mjs` / `verify-copy-sync.mjs` / `selfcheck.mjs`，也没法保证合规与五维自评；定稿必须仍归 `sino-scriptwriter` / `sino-copywriter` 过三道闸，避免为了默认走千问绕过机器闸。
- 规范整合成一份静态文件而不是每次让主 Agent 临场摘要：G172 的简洁 brief 容易漏「剧情对白例外 / 带货不编参数 / 目标秒数 × 6 / 禁用对举」这类硬约束；固化后模板与规范同仓演进，契约测试可钉住。
- 「千问不可访问」选择回退而不是停下等登录：用户要的是「默认都走千问，除非不可访问」，登录墙 / 页面改版 / 无 App webview 都不该让当日生产停摆；交互会话只提醒一次，用户登录后下一轮自动恢复默认千问。
- 不走千问 API：项目已有内置千问 provider，网页版只服务「不花 API 额度」的默认路径。
- 不改台账 / CLI / plan schema、不动 `image_text` / `text_only` 默认链路，也不新增状态或命令。

**落点**：
- `agent-templates/sino/.claude/skills/ops-produce/references/qwen-writing-spec.md`（新）：G174 剧本 / 逐字口播稿整合规范（两节：硬约束 + 输出格式）。
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md`：G172 可选节改为 G174 默认节；G167 规则、brief 输入清单、`video_aigc` 第 3/4 步、`video_clip` 第 3 步补千问前置与回退。
- `agent-templates/sino/.claude/agents/sino-scriptwriter.md` / `sino-copywriter.md`：千问起草原料输入约定 + `qwenDraftUsed` 返回字段。
- `agent-templates/sino/.claude/skills/ops-produce/references/qwen-draft.mjs`：头部注释与用法路径更新（行为不变）。
- `docs/sino-pipeline-gaps.md`：本条目 + 总览表 Produce 行 G174 + G172 条目取代注。
- `scripts/sino-template-references.unit.test.ts`：G174 契约断言（取代 G172 的旧默认口径断言）。
- 模板镜像 `src-tauri/resources/agent-templates/sino/` 与真实工作区 `~/.hamuna/projects/sino/` 同步（镜像 gitignored，不进 git）。

**测试**：`npx vitest run --project unit scripts/sino-template-references.unit.test.ts -t "G17[24]"`；`npx vitest run --project unit scripts/sino-qwen-draft.unit.test.ts`。

**残留**：
- 真实千问网页版（`https://chat.qwen.ai/`）在 App 内置 webview 里的 DOM 探测仍沿用 G172 的未实测状态；`qwen-writing-spec.md` 整合 brief 的真实输入长度上限与千问回复质量 / 稳定性未真跑验证。
- 无人值守轮次（`autoRun` / 定时 / IM）实际遇到登录墙 / 超时后回退写 memory 的链路未真跑验证。
- 模板镜像 `src-tauri/resources/agent-templates/` 被 `.gitignore:95` 忽略，只能本地同步，不进 git。

### G175 · 千问起草保留会话：新工作新建千问 session，修改意见回原 session 补发 ✅ 已闭合（2026-12-26，单测 + 契约断言绿，真实网页未验）

**缺口**：G174 的 `qwen-draft.mjs` 每次都 `open` 首页贴一段独立 brief，千问侧没有上下文延续——用户对同一份剧本 / 文案提修改意见时，原对话丢了，只能从零再生成一版；而如果脚本改成总是延续上一段对话，新选题 / 新剧本又会串进旧话题。

**用户原话**：「写文案和剧本，将设计好的内容+已有的文案/剧本规范发给千问，等其返回结果，需要保留qianwen使用session，如果用户有修改意见则需要返回到千问session中补发用户需求。每次一个新的选题，剧本，文案工作需要在qianwen建立新的session」。

**做法**：
- `qwen-draft.mjs` 新增 `--session <状态文件>`（可选）与 `--resume`：
  - 带 `--session`、不带 `--resume`（默认）= **新建**千问对话：打开首页，若首页仍停在旧对话（`/c/` 等非根路径）先点「新建对话」并复查；成功后把对话 URL、模型、轮次、时间写进 session 文件。每次新选题 / 剧本 / 文案工作用新的 session 文件即可强制新 session。
  - `--resume` + 同一 `--session` 文件 = 打开原对话地址，把 brief（修改意见）补发进同一千问对话，等新回复稳定取回并覆盖 out；轮次累加。session 文件缺失 / 非法 / 打开后不在对话地址（失效）都退出 7，不静默新开。
  - `--resume` 必须配 `--session`（退出 2）；`--session` 不能和 `--out` 同文件。
  - 成功输出 JSON 增加 `session` / `resumed` / `turns`；退出码与 `EXIT_BLOCK=7` / `EXIT_USAGE=2` 不变。
- 文档：`ops-produce/SKILL.md` 第 2 步补 session 文件命名（`.qwen-session-script.json` / `.qwen-session-oral.json`）与修改流程（写 `.qwen-revise-script.md` / `-oral` → 同 session 文件 + `--resume`）；`CLAUDE.md` G174 第 2 步同步；`qwen-writing-spec.md` 补「同一份稿子会话」说明。
- `scripts/sino-qwen-draft.unit.test.ts` 新增 4 条会话用例（新 session 写状态、resume 回原 URL 轮次 +1、缺失 session 退出 7、`--resume` 缺 `--session` 退出 2）；fake `hamuna` 用 URL 文件模拟发送后 URL 从首页变为 `/c/<id>`。
- `scripts/sino-template-references.unit.test.ts` 新增 G175 契约 describe（SKILL / CLAUDE / 规范 / 脚本均含会话新建与 `--resume` 规则）。

**落点**：
- `agent-templates/sino/.claude/skills/ops-produce/references/qwen-draft.mjs`：session 状态读写、新建对话校验、`--session` / `--resume`。
- `agent-templates/sino/.claude/skills/ops-produce/SKILL.md` / `CLAUDE.md` / `references/qwen-writing-spec.md`：会话规则与命名。
- `scripts/sino-qwen-draft.unit.test.ts` / `scripts/sino-template-references.unit.test.ts`：会话单测 + 契约断言。
- 模板镜像 `src-tauri/resources/agent-templates/sino/` 与真实工作区 `~/.hamuna/projects/sino/` 同步。

**测试**：`npx vitest run --project unit scripts/sino-qwen-draft.unit.test.ts`；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts -t "G175"`。

**残留**：
- 真实 chat.qwen.ai 的「新建对话」按钮选择器与 `/c/<id>` 形态未在 App 内置 webview 实测；首次真跑若「新建对话」点不到会退出 7 并提示，需按现场 `hamuna browser snapshot` 校准。
- 模板镜像 `src-tauri/resources/agent-templates/` 被 `.gitignore:95` 忽略，只能本地同步，不进 git。

### G175 追加 · 千问默认模型 Qwen4 选不到兜底 Qwen3.8 ✅ 已闭合（2026-12-26，单测 12/12 绿，真实网页未验）

**缺口**：`chat.qwen.ai` 页面模型列表只有 `Qwen3.7-Plus` / `Qwen3.8-Max`，脚本默认写死 `Qwen4`，真跑必然退出 7。
**用户原话**：「默认Qwen4 fallback Qwen3.8」。
**做法**：`DEFAULT_MODEL = 'Qwen4'` 不动，新增 `FALLBACK_MODEL = 'Qwen3.8'`；`selectModel` 在 `--model` 仍是默认值时候选为 `[Qwen4, Qwen3.8]` 依次探，选到哪个回报哪个（`model` 字段是实际选中的模型名）；显式传 `--model` 不兜底；两个都没选到才退出 7（提示列出 `Qwen4 / Qwen3.8`），`--model-selector` 仍是最后的显式兜底。
**落点**：`agent-templates/sino/.claude/skills/ops-produce/references/qwen-draft.mjs`（`FALLBACK_MODEL` / `trySelectModel` / `selectModel`）、`scripts/sino-qwen-draft.unit.test.ts`（fake 按 `const want` 区分模型、新增「Qwen4 不在页面上 → 兜底 Qwen3.8 并回报所选模型」；原「没选中 Qwen4」改为两个都没选中）、`agent-templates/sino/CLAUDE.md`、`ops-produce/SKILL.md`。
**残留**：真实页面里 `Qwen3.8` 的展示文案（是否为 `Qwen3.8-Max`）与 `modelSelectExpr` 的模糊匹配是否命中未实测；对了页面若显示 `Qwen3.8-Max`，正则按字符间距补 `\s*` 的匹配（Q·w·e·n·3·.·8 能匹配中间插空格，但 `-Max` 后缀不受影响）理论能命中。

### G176 · 写剧本 / 写逐字口播稿 / 写文案默认调用 `ops-produce` skill ✅ 已闭合（2026-12-26，契约断言绿）

**缺口**：`ops-produce` 只写在流水线位置，用户直接开口说「写个剧本 / 写个口播稿 / 写文案」时主 Agent 可能跳过 skill 直接委派 `sino-scriptwriter` / `sino-copywriter`，或直接跑 `qwen-draft.mjs` —— 跳过形态门、brief 清单、三闸。CLAUDE.md 总纲只写了 G167 委派和 G174 千问前置，没有把「先调 ops-produce skill」钉成默认入口。
**用户原话**：「写剧本，写口播稿，写文案都默认调用op-produce skill」。
**做法**：CLAUDE.md 总纲第一段新增 G176：写剧本 / 逐字口播稿 / 文案（任何形态）默认先调用 `ops-produce` skill（Skill 工具 `ops-produce`），走它的完整流程（形态门 → 素材 id → brief → G174 千问前置 → 委派专职 subagent → 三道闸）；不跳过它直接在主上下文写、也不跳过它直接委派；只有用户明确说「不走 ops-produce」才例外。G174 句的「不管是不是走 ops-produce 流水线、是不是直接委托」改为「按 G176 默认先调 ops-produce skill；不管是不是用户直接开口要…」。`ops-produce` frontmatter description 加入「写剧本」「写口播稿」「写文案」触发词与默认调用声明；SKILL 顶部新增「默认入口（G176）」节；两个 subagent 的 description 同步提示主 Agent 默认先调 `ops-produce` skill。
**落点**：`agent-templates/sino/CLAUDE.md`、`agent-templates/sino/.claude/skills/ops-produce/SKILL.md`、`agent-templates/sino/.claude/agents/sino-copywriter.md`、`sino-scriptwriter.md`、`scripts/sino-template-references.unit.test.ts`（G176 describe）。
**测试**：契约断言绿。
**残留**：真会话中 Skill 工具是否会因用户口语触发 `ops-produce`（标题 / 描述触发词）未真跑验证。

### G177 · 选题敲定默认走千问网页版：全部已收集数据发千问，千问给结果 ✅ 已闭合（2026-12-26，单测 + 契约断言绿；2026-12-27 真实网页端到端复测通过）

**缺口**：`ops-topic` 的扫源、5–10 候选、归并方向、五道硬门、七维打分与自我批判全在主 Agent 上下文里推演；已经 `ops-signal` 扫来的热点简报、`direction` / `sku` / `benchmark` / `rule` / `topic` 台账、`kb_query` 素材、`topic-backlog.md`、模板与关键词 / 痛点搜索取证数据没有发给千问网页版，也没让千问给结果。G174 只把「写稿」路由到千问，选题仍不经过千问。
**用户原话**：「选题敲定也路由到Qwen网页端，把所有收集到的数据发到Qwen网页上，让Qwen给结果。」
**做法**：
- 新增 `.claude/skills/ops-topic/references/qwen-topic-spec.md`（G177 千问选题规范整合稿）：角色、数据边界（只能用 brief 里的事实/链接/原话，不许编造，缺源写「未取证」）、候选池 5–10 条字段与方法、G171 方向匹配两级词、最多 3 个低相关方向、五道硬门 + 反常识四项 + 同质取证、七维加权打分（<7 分不进推荐）、自我批判四问、Top 3 / 自动 Top 1、内容写法交接单与活人感规则、严格输出格式（候选池表 + 方向归并 + 推荐候选 JSON，字段与 `check.json` 对齐）。
- `ops-topic/SKILL.md` 新增「**默认：选题敲定先走千问网页版（G177；不可访问才回退）**」节：① 拼 `memory/topics/<runId>.qwen-brief.md` = `qwen-topic-spec.md` 原文 + 本轮模式/平台/runId + 全部已收集数据（`03-USER.md`、direction/sku/benchmark/rule/topic/run 完整 JSON、ops-signal 热点简报、kb_query Top 3–6、topic-backlog、模板/碎片、`hamuna browser search` 关键词结果、痛点搜索原话/评论摘录；重复原文可去重但每条证据的链接/标题/原话/取数时刻不能删，不替千问先下结论）；② 跑 `qwen-draft.mjs --brief-file memory/topics/<runId>.qwen-brief.md --out memory/topics/<runId>.qwen-draft.md --session memory/topics/<runId>.qwen-session.json --workspace ~/.hamuna/projects/sino`（默认 `Qwen4` 兜底 `Qwen3.8`；每 runId 新 session，修改意见/闸门问题写 `<runId>.qwen-revise.md` 同 session `--resume`）；③ 推荐候选 JSON 原样落 `ops/topics/<slug>.check.json`，主 Agent 只跑 `direction-check.mjs` 与 `selfcheck.mjs --stage topic`（非 0 写 revise 用 `--resume` 改，最多 3 轮；不过不落库），并核对链接/原话/数字/取数时刻能在 brief 对上（编造按不落库处理）；候选池同步 `memory/topic-backlog.md`，推荐数交互 Top 3 / 自动 Top 1；④ 千问不可访问（退出 7 / 2 / `hamuna browser` 不可用 / 登录墙 / 真人验证码）不停等登录，`problems` 写当天 memory 与轮次汇报（有人在场告知一次），回退原六步由主 Agent 自己推演；无人值守同样先尝试千问。
- `agent-templates/sino/CLAUDE.md` 自动加载层写死 G177 默认前置与 session / 回退规则；`.claude/rules/05-OPS.md` 自检门节补一行；`ops-topic/SKILL.md` 六步路径旁标明默认先走千问、description 加 G177，并在「不要做」禁止跳过千问或自己先选好再让千问复述。
- `qwen-draft.mjs`：`--model-wait`（默认 15s）等 SPA 首屏把模型按钮渲染出来再判 `no-trigger`，`modelSelectExpr` 的文本匹配并入 `aria-label`（页面刚打开时按钮只有 `aria-label="Select Model"`、文字未渲染）；`selectModel` 改 async 轮询到 `--model-wait` 截止。`scripts/sino-qwen-draft.unit.test.ts` 基础参数加 `--model-wait 0.05` 并新增 SPA 竞态用例。
- `scripts/sino-template-references.unit.test.ts` 新增 G177 契约断言（ops-topic / qwen-topic-spec / CLAUDE.md / 05-OPS.md / qwen-draft 新参数）。
**取舍与边界**：
- 选题仍保留主 Agent 的机器闸门（`direction-check.mjs`、`selfcheck.mjs`、store 校验）：千问输出的是选题结论，但台账格式与硬门可机械校验的部分仍由本地脚本把关；不过就对不上不落库，不替千问改成 pass。
- 回退口径同 G174：千问不可访问不停等登录 / 不中断本轮，写 memory 后回退原六步；真人验证码不代解。
**落点**：`agent-templates/sino/.claude/skills/ops-topic/references/qwen-topic-spec.md`（新）、`agent-templates/sino/.claude/skills/ops-topic/SKILL.md`、`agent-templates/sino/CLAUDE.md`、`agent-templates/sino/.claude/rules/05-OPS.md`、`agent-templates/sino/.claude/skills/ops-produce/references/qwen-draft.mjs`、`scripts/sino-qwen-draft.unit.test.ts`、`scripts/sino-template-references.unit.test.ts`、`docs/sino-pipeline-gaps.md`。
**测试**：`npx vitest run --project unit scripts/sino-template-references.unit.test.ts`、`npx vitest run --project unit scripts/sino-qwen-draft.unit.test.ts`。

**真跑复测（2026-12-27，真实 `chat.qwen.ai` 网页版，隐藏采集器 webview）**：人在内置 webview 过完滑块验证后，三份 brief 端到端跑通——① 口播稿 brief（187 字露营口播，session `9f31881a…`）+ 同 session `--resume` 补发修改意见取回改后稿（turns 2）；② 单集剧本 brief《第 17 个耳标》第 1 集（2855 字，含镜号 / 台词 / 卖点融合）；③ 选题 brief 67571 字（`qwen-topic-spec.md` 原文 + `03-USER.md` + direction/sku/benchmark/rule/topic/run/review/clue/hit/asset 全部台账 JSON + 模板骨架）→ 千问返回 22829 字（候选池 10 条含 3 条推荐 + 方向归并 + 推荐候选 JSON）。真跑暴露并修掉 5 个只在隐藏 webview 出现的坑（`qwen-draft.mjs`）：
- 首页 rAF 被挂起 → 双 rAF 初始化卡住、`pool.currentSession` 为 null 时发送静默 return：新增 `controllerStartExpr`/`ensureController`（动态 import main.js 取 controller）+ `ensureSessionExpr`（首页 `createChat()`；`--resume` 会话页不自动加载 → 手动 `loadChat(chatId)`）。
- 会话页没有模型选择器（模型随会话）：`--resume` 时用 `modelSelectorPresentExpr` 探一下，页面有才重选，没有沿用 session 记录的模型。
- DOM 不渲染（rAF 挂起）：`replyProbeExpr` 默认改从会话 store 读（`stateManager.localState.history` 中 `content_list` 的 `phase==='answer'` 段；`m.content` 常为空），DOM 仅在 `--reply-selector` 或 store 不可用时兜底；不再重载页面取回复。
- `#splash-screen` / `.chat-detail-skeleton` 遮罩不会自己撤，挡住输入框让 paste 报 `covered by another element`：新增 `dismissSplashExpr` 藏掉两层。
- 长生成（选题 brief 约 8 分钟、剧本 4 集版把 `thinking_summary` 跑成 4.4 万 reasoning token 未出正文）会耗尽 timeout：终态后 store 的 `done===true` 直接收回复，不等连续稳定采样；等待生成前仍按 `sendStateExpr` 状态机判 `sending/streaming/…` 到终态（不重载）。剧本 brief 须单集下发（4 集一次会让推理跑飞）。
- 登录判定 `assertLoggedIn` 改 async：首开页面渲染中间态会闪出登录按钮，800ms 复探一次再判，避免误报「千问未登录」。
**残留**：真人验证码仍需人在内置 webview 手动过一次（脚本探测到 `#nocaptcha` / `访问验证` 退 7 不代解）；4 集剧本一次下发会推理跑飞（thinking 4.4 万 token 不出正文），当前靠 brief 写「单集」规避，未在脚本层设限制。

### G178 · 千问不可访问 fallback 豆包网页版：同一份 brief 跑 `doubao-draft.mjs`，豆包也不可访问才回退原口径 ✅ 已闭合（2026-12-27，单测 17/17 + 契约断言绿，真机端到端通过）

**缺口**：G174（剧本 / 口播）与 G177（选题）都写死「千问不可访问（退出 7 / 2 / `hamuna browser` 不可用）才回退原口径」（写稿不带 draft 直接委派 subagent / 选题回主 Agent 六步）。千问登录墙、滑块验证或站点不可用时，本轮直接退化成无外部草稿底线，没有第二站可选。
**用户原话**：「千问如果无法访问，可以fallback到豆包」。
**做法**：
- 回退链改成两级：**千问 → 豆包网页版（G178）→ 原口径**。千问失败时把 `problems` 写进 memory 与轮次汇报后，**先用同一份 brief** 跑 `doubao-draft.mjs`（选题用 `memory/topics/<runId>.qwen-brief.md`，写稿用 `ops/assets/<assetId>.qwen-brief-{script,oral}.md`，不重拼 brief）；豆包成功（退出 0）结果与千问 draft 同等地位（`memory/topics/<runId>.doubao-draft.md` / `.doubao-session.json`，`ops/assets/<assetId>.draft-doubao-{script,oral}.md` / `.doubao-session-{script,oral}.json`），照样交给 subagent / 过机器闸门；豆包也退出 7 / 2 / 命令不可用才回退原口径。
- 新增 `.claude/skills/ops-produce/references/draft-common.mjs`：qwen / doubao 两个脚本共用的管道件（`EXIT_BLOCK = 7` / `die` / `sleep` / `defaultBrowser`（`hamuna browser` 注入封装）/ `evalJson` / `looksLikeLogin` / `assertLoggedIn`（登录按钮命中 800ms 复探）/ `readSessionFile` / `writeSessionFile`）；`qwen-draft.mjs` 改为从它 import，站点探针留在各自脚本。
- 新增 `.claude/skills/ops-produce/references/doubao-draft.mjs`：与 `qwen-draft.mjs` 同一 CLI 合同（`--brief-file` / `--out` / `--workspace` / `--url` / `--session` / `--resume` / `--input-selector` / `--reply-selector` / `--input-wait` / `--timeout` / `--poll` / `--stable` / `--min-chars`），退出码 0 / 7 / 2 同构；session 文件多一个 `site:'doubao'`。站点探针按豆包实测结论落死：默认首页 `https://www.doubao.com/chat/`（空状态，发送即新开对话）；「新对话」是 DIV 点不动，新工作直接 open 首页，首页若停在旧对话才尝试点它，仍停在旧对话就退出 7 不写进旧对话；输入框是 React 受控 textarea，**`hamuna browser paste` 打不进去，必须 `fill --selector <sel> --value-file <path>`** 再 `press Enter`；生成中认 `[data-testid="chat_input_local_break_button"]` 或 `send_button[disabled]`；回复取最后一个 `[data-testid="receive_message"] [data-testid="message_content"]` 的 innerText；模型标签 `[data-testid="chat_input_action_model"]`（「快速」，纯记录），不提供 `--model`；新建对话 URL 先 `https://www.doubao.com/chat/local_<临时 id>` 再变正式 `/chat/<数字 id>`，`--session` 时等正式地址落定再写；未登录 = 可见 `登录|立即登录|去登录|登录/注册` 按钮；验证码只认 `#captcha` / `[id*="captcha" i]` / `[class*="captcha" i]` / `iframe[src*="captcha" i]` 可见节点，探测到退出 7 不代解。
- 文档回退口径统一改写：`agent-templates/sino/CLAUDE.md`（G177 段与 G174 段）、`.claude/rules/05-OPS.md`、`ops-produce/SKILL.md`（默认入口 / 150 行 / 165 行输入材料 / 236–250 默认前置与回退路径 / 426、432、470 三处委派前）、`ops-topic/SKILL.md`（description / 默认节 / 第 4 节豆包 fallback / 178 行 / 676 行）、两个 subagent（`sino-copywriter.md` / `sino-scriptwriter.md` description 与正文 item 7）、`qwen-writing-spec.md` / `qwen-topic-spec.md` 各加「千问不可访问时的 fallback（G178）」；G174 / G177 契约断言同步到新回退链，新增 G178 契约 describe。
- 残留：豆包未验证限流 / 排队形态（若回复极慢靠 `--timeout` 默认 180s 兜底）；豆包页面无模型选择，不提供 `--model`。
**落点**：`agent-templates/sino/.claude/skills/ops-produce/references/draft-common.mjs`（新）、`doubao-draft.mjs`（新）、`qwen-draft.mjs`（改用 draft-common）、`scripts/sino-doubao-draft.unit.test.ts`（新，17 用例）、`scripts/sino-template-references.unit.test.ts`（G174/G177 断言更新 + G178 describe）、`agent-templates/sino/CLAUDE.md`、`agent-templates/sino/.claude/rules/05-OPS.md`、`ops-produce/SKILL.md`、`ops-topic/SKILL.md`、`sino-copywriter.md`、`sino-scriptwriter.md`、`qwen-writing-spec.md`、`qwen-topic-spec.md`。
**测试**：`npx vitest run --project unit scripts/sino-doubao-draft.unit.test.ts`（17/17）、`npx vitest run --project unit scripts/sino-qwen-draft.unit.test.ts`、`npx vitest run --project unit scripts/sino-template-references.unit.test.ts -t "G17"`。

**真机端到端复测（2026-12-27，真实 `www.doubao.com`，隐藏采集器 webview）**：① 新对话 brief「请只回复四个字：收到。」→ `ok:true, chars:3, url:https://www.doubao.com/chat/38462262260865282, model:快速, turns:1`，session 落盘 `site:doubao`；② 同 session 加 `--resume` 补发「再回复两个字：好的。」→ `resumed:true, turns:2`，同 URL；③ 67KB 真实 brief 生成完成（回复 13287 字）。实测探针结论（已写进脚本注释）：paste 无效须 `fill --value-file`；新对话按钮 DIV 点不动须 open 首页；新建 URL 先 `/chat/local_…` 后换正式数字 id；隐藏 webview 下 DOM 正常渲染，直接读 `receive_message` 的 `message_content`。

### G178 补充 · 千问思考中被误判不可访问 → 改按网页状态判断（2026-12-27）✅ 已闭合（单测 39/39 + 契约断言绿，真机未复测）

**缺口**：`qwen-draft.mjs` 只有单一 `--timeout` 180s，到点退出 7；主 Agent 见退出 7 就按「千问不可访问」fallback 豆包。实测千问长推理（选题全量 brief ~8 分钟）还在思考，脚本 180s 就判死，把正在生成的千问结果丢掉换豆包。
**用户原话**：「发给千问后，千问在思考过程中，Agent默认失败又fallback到豆包了」「需要判断网页千问的状态，而不仅仅是根据过期时间判断timeout」。
**做法**：
- `qwen-draft.mjs` 新增 `classifyPageState()`：读 `sendStateExpr()` 的会话状态机（`sending/streaming/...` 活跃，`ready/finished/waiting_user/error` 终态）+ 最后一条助手消息的 `done` / `hasThinking` / `thinkingActive` / `error` 标记，判 `working` / `finished` / `error` / `idle`。网页显示在思考 / 生成就一直等（不再按 180s 判死）；页面 `error` 立即失败（`kind=unavailable`，可 fallback）；到 `--gen-timeout`（默认 900s）上限时再读一次网页状态，仍在思考 → `kind=generation-timeout`（**不是不可访问，不许 fallback 豆包**）。
- `draft-common.mjs` 新增 `BlockError` / `KIND_UNAVAILABLE` / `KIND_GENERATION_TIMEOUT` / `failurePayload()`；两个起草脚本退出 7 的 stdout JSON 带 `kind` 字段。`doubao-draft.mjs` 同步 `--gen-timeout`（生成中 `generating` 后切换预算）与 `kind`。
- 文档口径补「退出 7 先看 kind：只有 unavailable 才 fallback 豆包；generation-timeout 用更大的 --gen-timeout 重跑（不要加 --resume）」：CLAUDE.md 两处、05-OPS、ops-produce/SKILL、ops-topic/SKILL、两份 spec。
**落点**：`draft-common.mjs`、`qwen-draft.mjs`、`doubao-draft.mjs`、`scripts/sino-qwen-draft.unit.test.ts`、`scripts/sino-doubao-draft.unit.test.ts`、上述文档。
**测试**：`npx vitest run --project unit scripts/sino-qwen-draft.unit.test.ts scripts/sino-doubao-draft.unit.test.ts`（39/39）。

### G178 补充 2 · 豆包起草先点「帮我写作」进入写作模式再发 brief（2026-12-27）✅ 已闭合（单测 21/21 + 契约断言绿，真机端到端通过）

**缺口**：`doubao-draft.mjs` 打开豆包首页直接往普通对话 textarea 填 brief 发送；用户要求豆包 fallback 时先打开豆包页面上的「帮我写作」功能再写。
**用户原话**：「修改使用豆包时打开帮我写作功能再写」。
**做法**：
- `doubao-draft.mjs` 新增 `writeModeProbeExpr()`（写作模式判定：可见 textarea 数为 0 且可见 `.ProseMirror[contenteditable="true"]` 存在）与 `writeEntryExpr()`（按可见 button 文本「帮我写作」查找并点击）。`ensureWriteMode()` 在新建对话确认之后、等输入框之前调用：已是写作模式跳过（已 resume 的写作会话也跳过），否则点「帮我写作」并轮询等输入框切成 ProseMirror（`--input-wait` 上限）；找不到入口 / 切换超时退出 7 并提示用 `hamuna browser snapshot` 看现场。
- `inputProbeExpr()` 写作模式回退找可见 `.ProseMirror[contenteditable="true"]` 打标记（`--input-selector` 显式指定仍优先）；此后 `fill --value-file` 与 `press Enter` 均对 ProseMirror 有效（真机实测）。普通对话（含 `--resume` 原对话）点击「帮我写作」不新开会话。
- 文档与测试：`ops-produce/SKILL.md`、`agent-templates/sino/CLAUDE.md` 各补一句；`scripts/sino-doubao-draft.unit.test.ts` fake 增加 `sino-doubao-write-mode` / `sino-doubao-write-entry` 分支与 3 条用例（先点帮我写作再填、入口缺失退 7、探针 DOM 单测）。
**落点**：`agent-templates/sino/.claude/skills/ops-produce/references/doubao-draft.mjs`、`scripts/sino-doubao-draft.unit.test.ts`、`agent-templates/sino/.claude/skills/ops-produce/SKILL.md`、`agent-templates/sino/CLAUDE.md`。
**测试**：`npx vitest run --project unit scripts/sino-doubao-draft.unit.test.ts`（21/21）。
**真机端到端复测（2026-12-27，真实 `www.doubao.com`，隐藏采集器 webview）**：① 新工作：脚本自动点「帮我写作」→ ProseMirror 输入 brief「写一段 100 字左右的露营装备避坑口播稿。」→ `ok:true, chars:236, turns:1`；② 同 session `--resume` 补发修改意见 → `resumed:true, turns:2`，URL 不变。

### G178 补充 3 · 豆包「帮我写作」开关判定改成认激活标签，关着必点开（2026-12-30）✅ 已闭合（单测 45/45 + 真机首页验证）

**缺口**：用户报「豆包生成需要打开帮我写作开关然后再发送」——豆包现在两种模式输入框都是 `.ProseMirror[contenteditable="true"]`（没有 textarea），补充 2 的 `writeModeProbeExpr()`（无 textarea + 有 ProseMirror）恒为 true，`ensureWriteMode()` 永远跳过点击，brief 发在没开「帮我写作」的普通对话里。
**做法**：
- `writeModeProbeExpr()` 改判「输入框左侧有激活技能标签」：可见 `[data-testid="skill_input_exit_button"]` 且文字含「帮我写作」。`writeEntryExpr()` 只点可见（`offsetParent !== null` 且 class 不带 `opacity-0`，跳过技能栏溢出隐藏项）且文字为「帮我写作」的按钮。`ensureWriteMode()` 流程不变（已开跳过 → 点入口 → 轮询等激活标签出现，`--input-wait` 上限）。
- 真机 2026-12-30 实测（sino 工作区内置 webview）：打开 https://www.doubao.com/chat/ 首页 `writeMode:false` → 点入口 `clicked:true` → 1.5s 后 `writeMode:true`（出现 `skill_input_exit_button`「帮我写作」标签）；之前关着开关的页面也确认有 ProseMirror。
**落点**：`agent-templates/sino/.claude/skills/ops-produce/references/doubao-draft.mjs`、`scripts/sino-doubao-draft.unit.test.ts`、`agent-templates/sino/.claude/skills/ops-produce/SKILL.md`。
**测试**：`npx vitest run --project unit scripts/sino-doubao-draft.unit.test.ts scripts/sino-qwen-draft.unit.test.ts`（45/45）。

### G179 · 剧本写作规范对齐上游 video_canvas 画布 Agent 的 script-studio skill（整包迁移 + 3 个冲突裁决）✅ 已闭合（2026-12-28，契约断言绿，真跑未验）

**缺口**：sino 模板的 `script-writing-studio` 来自早一版上游 `video-canvas/backend/internal/agent/skills/skills/script-studio/`，上游后来更新了剧本方法论：带货改成「前文完全正常剧情 + 最后 3 秒口播核实卖点」的默认范式、剧本改为行格式（`角色（情绪，神态，动作）:「对白」` / `:无对白`，剧本阶段不写镜号 / 时长 / 景别 / 运镜 / 时间片）、新增 `01c-product-story` 系列（剧情带货 + 取材 / 桥段 / 案例 / 讲货）与角色设计 / 角色活人感；sino 本地仍是旧带货（反直给 / 延迟揭示 / 去品类、卖点长进剧情）、旧格式。`qwen-writing-spec.md`、两个 subagent、`ops-produce` 的「商品优势先行 / FAB 卖点长进剧情」也按旧规范写。
**用户原话**：「sino模板的剧本写作规范请同步上游video_canvas 画布Agent的script-studio skill的规范」；先整理确认再合并。
**用户 2026-12-28 三个冲突裁决**：
1. **带货规范**：按上游新默认——前文是完整正常剧情且不让人联想到品类、每约 5 秒一个意想不到的反转、最后 3 秒才口播核实过的卖点、进入带货突兀但细想合理；旧「延迟揭示 / 去品类」仅在用户明确要求时启用；无现成故事先联网搜非政治热点（禁搜带货 / 种草目的词）。同步改 `ops-produce` 与 `qwen-writing-spec`。
2. **剧本格式**：全量采纳上游行格式；剧本阶段不写镜号 / 时长 / 景别 / 运镜 / 时间片；同步改 `sino-scriptwriter`、`sino-copywriter`（按行格式台词行定位）与 `qwen-writing-spec`。
3. **语速 / 字数口径**：用户自定义「6 字/秒 + 85% 硬门」——本地 6 字/秒基数 + 上游「对白占比 ≥85% 硬门、低于判不合格不得交稿、交付写实测 / 目标 / 占比」；带货同样 6 字/秒 + 0.5 秒气口 + ≥85%；**不**采用上游 4 字/秒与带货 5 字/秒，也不改 04/06 分镜的 4-5 / 5-6 字/秒估算。
**做法**：
- `references/`：19 份既有文件用上游版本覆盖（保留本地 18 份 repo-only 的 00/04/06 与本地「无人值守」补丁），新增 7 份 `01c-product-{story,research,motifs,cases,scenes}.md`、`character-design.md`、`character-liveness.md`（共 44 份），每份第 2 行补 `> **方法论来源**：script-writing-studio（用户本地提供，整包迁移进 sino 模板；2026-12-18）`；本地接口转换：`画布`→`sino`、`storyboard-studio`→本地 04/06、`canvas-adapter.md`→`00-short-drama-workflow.md` / `01c-product-story.md` / `character-liveness.md`、`create_node` 角色卡→`assets.md` + `prompts/asset-<编号>.md`、`web_search/web_fetch`→主 Agent 在 brief 里给取材材料（`sino-scriptwriter` 缺料返回 blocked）、`outline_check` 机检→内部逐项自检；残留 `web_search` / `canvas-adapter` / `storyboard-studio` / `create_node` 已清零。
- `script-writing-studio/SKILL.md`、`00-short-drama-workflow.md`：入口写明 3 个方向梗概、对白预算 `目标时长 × 6 字/秒 × 85%` + 交付三数 + 85% 硬门、通用短剧 ≥3 爽点（带货不套）、前三秒三要素、每场详写、结尾收束、行格式无镜号、带货硬路由 `01c-product-story.md`；`02` 会诊与 `03` 台词精修必跑。
- `sino-scriptwriter.md`：必读新增 01c 系列 + character-design / character-liveness；brief 要主 Agent 提供联网取材材料、缺料 blocked；`script.md` 按行格式、头部含故事出处 / 底色判断与最后 3 秒卖点；metrics 改 `expectedDialogueChars = 目标秒数 × 6` / `dialogueRatio` / `targetDialogueChars`（× 85%）。
- `sino-copywriter.md`：`video_aigc` 回写 `script.md` 改为「先读该段全文，按角色名 + 场次顺序定位台词行，只替换台词文字，不动括号描述 / 小传 / 梗概 / 行格式」。
- `ops-produce/SKILL.md`：「商品优势先行」改「商品事实先行」——FAB 只用来写最后 3 秒口播、不再要求长进前文剧情；无现成故事主 Agent 联网搜非政治热点写进 brief（禁目的词）；copywriter 定稿只回写对应台词行；验收 `dialogueChars ÷（目标秒数 × 6）` 低于 85% 打回。
- `qwen-writing-spec.md`：硬约束 1/2/3/5/6、输出格式 3/4 同步到新带货默认、行格式、6 字/秒 × 85% 硬门。
- 契约测试 `scripts/sino-template-references.unit.test.ts`：旧带货 / 格式 / 卖点长进剧情断言改新契约；G124/G128 中上游已删的「两版中选一 / 采纳建议 / 跳过审稿」两处改 `not.toContain`、`Step 2-7`→`Step 1-5`、G163 `对应镜的旁白`→`对应台词行`。
- 残留：7 份 repo-only 04/06 文件原有 CRLF 未处理；真跑一条带货剧本未验。
**落点**：`agent-templates/sino/.claude/skills/script-writing-studio/SKILL.md`、`references/**`（19 覆盖 + 7 新增：01c-product-story / 01c-product-research / 01c-product-motifs / 01c-product-cases / 01c-product-scenes / character-design / character-liveness）、`agent-templates/sino/.claude/agents/sino-scriptwriter.md`、`sino-copywriter.md`、`agent-templates/sino/.claude/skills/ops-produce/SKILL.md`、`ops-produce/references/qwen-writing-spec.md`、`scripts/sino-template-references.unit.test.ts`、`docs/sino-pipeline-gaps.md`。
**测试**：`npx vitest run --project unit scripts/sino-template-references.unit.test.ts`（437/439 通过；剩 2 条为既有 `baoyu-infographic` 4 份文件缺方法论来源，与本条无关）。

### G180 · 分镜/视频提示词加入上游 video_canvas 画布 Agent 规定的反向提示词（`【画面规范】`）✅ 已闭合（2026-12-28，契约断言绿，真跑未验）

**缺口**：上游 `video-canvas/backend/internal/agent/prompts/system.md` 与 `script-studio/references/canvas-adapter.md` 第 3 节规定，每个视频节点提示词固定四块骨架，最后一块是单独一行的 `【画面规范】…` 固定画质反向提示词（每次必写、只写画质类、绝不点名这一镜不出镜的人物 / 场景 / 道具、按场景裁剪、人群按空间性质改写）。画布链路没有代码注入，必须 Agent 自己写进 prompt；线上事故 canvas 25 四镜全漏反向词 → 面部崩坏 / 多手指。sino 模板的 `06-seedance2-adapter.md`、`06-seedance25-adapter.md`、`06-diagnostics.md`、`06-core-format.md` 与 `sino-scriptwriter.md` 都没有这个块，06 生成的 `prompts/NN-video-*.md` 会漏。
**用户原话**：「分镜提示词需要加入video_canvas里agent画布规定的反向提示词」。
**做法**：
- 新增唯一权威 `script-writing-studio/references/06-picture-norm.md`：逐字固定块（`五官稳定，面部自然，……，画外音人物不开口（包括手机打电话声音)。`）、放置与格式（最后一段单独一行、前方空一行、位于 `段末状态` / `【全局补充】` 之后、每次必写不因字数删除、内嵌 prompt 因 `hamuna vc` 无独立 negative 参数）、内容红线（只写画质类、不点名本镜不出镜资产、按场景裁剪如现代戏不写「现代物品穿帮」、无路人追加「禁止额外人物、路人、群演」、有路人改写「路人不得看镜头、不得遮挡主角脸部、不同脸复制」）。
- `06-seedance2-adapter.md`：按需读取路线加「任何 06 生成任务必读 `06-picture-norm.md`」；C/A 模板末尾加 `【画面规范】` 行；C 硬规则加第 11 条；快速自检加第 11 条。
- `06-seedance25-adapter.md`：四段式模板末尾加 `【画面规范】` 行；关键规则与快速自检各加一条。
- `06-core-format.md` 适配原则加第 29 条；`06-diagnostics.md` 自检加第 50 条、红线加第 36 条；`04-ai-video-storyboard.md` 硬规则第 7 条写明反向块由 06 统一追加、04 不重复抄写也不点名不出镜资产。
- `sino-scriptwriter.md`：必读加 `06-picture-norm.md`；步骤 5 加每条视频 prompt 末尾追加要求；交稿前自检加第 6 条（缺块判不合格不得交稿）。
- 契约测试加 G180 断言：固定块逐字出现在 `06-picture-norm.md`、06 两套 adapter / 诊断 / core / 04 / scriptwriter 均引用并约束（必写、不点名不出镜资产、按场景裁剪、人群改写）。
**落点**：`agent-templates/sino/.claude/skills/script-writing-studio/references/06-picture-norm.md`、`06-seedance2-adapter.md`、`06-seedance25-adapter.md`、`06-core-format.md`、`06-diagnostics.md`、`04-ai-video-storyboard.md`、`agent-templates/sino/.claude/agents/sino-scriptwriter.md`、`scripts/sino-template-references.unit.test.ts`、`docs/sino-pipeline-gaps.md`。
**测试**：`npx vitest run --project unit scripts/sino-template-references.unit.test.ts`。

### G181 · 新增 `video_oral` 口播讲解形态与 wallstreet-explainer 通道（无真人口播视频时媒体中心生成）✅ 已闭合（2026-12-28，契约断言绿，真跑未验）

**缺口**：Sino 的视频只有两档 —— 商业 `video_aigc`（媒体中心生成）/ 非商业 `video_clip`（huashu-art-motion 代码渲染）。非商业、**有出镜讲解人**的口播讲解没有形态归属与渲染通道；有真人素材时无处挂，没素材时也不会用媒体中心生成口播视频再包装。`video_clip` 重新设计暂缓，本轮先把口播讲解单列出来。
**用户原话**：「口播讲解单独和 video_aigc 区分开」；通道选择「/home/hmcz/Projects/referer/wallstreet-explainer 完整参考这个 skill」；「用无真人口播视频时媒体中心生成口播视频然后视频和口播稿交给 wallstreet-explainer skill」。
**做法**：
- 形态 `video_oral` 横切面：`src/shared/ops.ts`（`OpsContentForm` / `OPS_CONTENT_FORMS` / `mediaKindsForForm` → `['video']` / 四个视频平台 `OPS_PLATFORM_FORMS` 加 `video_oral`）、`src-tauri/src/ops_store.rs`（`VideoOral` 与顺序一致）、`OpsForms.tsx`（`FORM_OPTIONS` / `FORM_NEEDS_ASPECT`）、zh-CN / en-US `ops.start.kind.video_oral` + `ops.start.pick.video_oral`、`src/cli/hamuna.ts` 注释、`src/shared/ops.unit.test.ts`。
- 引入上游 `wallstreet-explainer`（v2.7.2，MIT，HeyChengC/wallstreet-explainer）到 `.claude/skills/wallstreet-explainer/`，带 `LICENSE` + `VERSION`（`2.7.2-hamuna.1`）；本地适配：`scripts/_browser.mjs`（loadPlaywright / launchOptions）供 `render.mjs` / `snap_news.mjs` 共用；新增 `scripts/host_asr_sensevoice.py`（SenseVoice 离线转写 → `[{start,end,text,words}]`，供 `host_timeline.py --asr`）；`SKILL.md` 末尾追加「Hamuna / Sino 运行环境」适配说明并把参考指针指向 `../ops-produce/references/oral-explainer.md`。
- 新增 `ops-produce/references/oral-explainer.md`（`video_oral` 唯一通道说明：判据、`hostSource` material/generated、真人口播 7 站流程、产物落点与失败处理）。`generation-channels.md` 加 `### 0.4 video_oral → wallstreet-explainer 真人口播模式`（判据表、通道三条、失败表、产物落盘）；`ops-produce/SKILL.md` 加 `### video_oral` 六步（先判口播视频来源 → 前置检查 → 稿 → wallstreet-explainer 渲染 → 验收 → 落盘）与 plan schema `hostSource` / 余额 / 预览硬门 / 自检 / 不要做。
- **无真人口播视频时的生成口径**：`ops/materials/` 有单机位真人视频 → `hostSource: 'material'` 直接用；没有 → `hostSource: 'generated'`，按 `copy.md ## 口播` 分段（5–12s/段）用媒体中心视频（agnes 自带音轨；seedance 显式 `generate_audio=true`）生成同一主播、同一段人物/服装/场景/机位描述逐字复用，`ffprobe` 确认有音轨，`hamuna media concat` 拼 `ops/assets/<assetId>/host.mp4`，`host_asr_sensevoice.py` 核对漏句/念错数字；生成前口播稿必须定稿、plan 已确认、余额已查；不把生成口播说成真人实拍；题材是带货/种草/品牌广告/短剧 → 停下报人（该是 `video_aigc`）。
- 跨文档同步：`sino/CLAUDE.md`（skills 树、形态、平台固定形态、通道三条、冲突例、素材行、G174 范围）、`ops-ledger-manual.md`、`rules/03-USER.md`、`platform-profiles.md`（视频三档怎么选）、`ops-direction/{SKILL.md,cold-start.md,launch-stages.md,pillar-and-cadence.md}`、`ops-schedule/SKILL.md`、`ops-publish/{SKILL.md,references/publish-*.md}`、`ops-produce/references/{qwen-writing-spec.md,liveness.md,verify-copy-sync.mjs}`、`sino-copywriter.md`、`ops-benchmark-analysis/references/{video-template.md,video-decomposition.md,content-template.md}`、`script-writing-studio/references/00-short-drama-workflow.md`。
- 契约测试 `scripts/sino-template-references.unit.test.ts`：登记 wallstreet-explainer 上游、allowlist 正则、`oral-explainer.md` 进方法论网、两处 clip slice 终点改 `### \`video_oral\``、G55 / G108 加 oral slice 断言、精确串同步、新增 `video_oral` 契约测试（形态/通道/六步/生成口径）。
**落点**：`agent-templates/sino/.claude/skills/wallstreet-explainer/**`（新）、`agent-templates/sino/.claude/skills/ops-produce/references/oral-explainer.md`（新）、`generation-channels.md`、`ops-produce/SKILL.md`、`agent-templates/sino/CLAUDE.md`、上述跨文档同步列表、`src/shared/ops.ts`、`src-tauri/src/ops_store.rs`、`src/renderer/components/ops/OpsForms.tsx`、`src/renderer/i18n/locales/{zh-CN,en-US}/chat.json`、`src/cli/hamuna.ts`、`src/shared/ops.unit.test.ts`、`scripts/sino-template-references.unit.test.ts`、`docs/sino-pipeline-gaps.md`。
**测试**：`npx vitest run --project unit scripts/sino-template-references.unit.test.ts`（441/443 通过；剩 2 条为既有 `baoyu-infographic` 4 份文件缺方法论来源，与本条无关）；`npx vitest run --project unit src/shared/ops.unit.test.ts`（22 passed）。


### G184 · 运营面板账号页登录完进入设置：比例 / 默认类型 / 时长 / 最大图片数量 / 字数 ✅ 已闭合（2026-12-28，tsc / eslint / dom / cargo / 契约断言绿，真跑未验）

**缺口**：登录完的平台只能「重新登录」，没有一个地方定「这个号习惯发什么形态、什么画幅、多长 / 几张图 / 多少字」；每次开工都从零选形态和画幅。
**用户原话**：「运营panel账号页登录完的平台可以进入设置，包括比例，默认类型，时长（如果是视频），最大图片数量（如果是图文），字数（如果是纯文字）」。
**用户拍板（2026-12-28）**：① 「默认类型」= 生产形态 `form`（不是 G183 的内容体裁 `direction.contentTypes`，避免双权威）；② 比例 / 时长 / 图片数 / 字数 = **仅预填默认**，开工表单带出、人可改，**不是硬约束**（画幅硬门不变）；③ 存 **账号台账** `OpsAccount` 可选字段，**仅 `loginState === 'success'`** 给设置入口，天然键 `platform`。
**做法**：
- **schema / store**：`OpsAccount` 新增可选 `defaultForm` / `defaultAspect` / `defaultDurationSec` / `defaultMaxImages` / `defaultWordCount`（TS 与 Rust `skip_serializing_if` 同步）；Rust `validate_account_defaults` 拒 `image_only` 与平台不收的形态（与 `OPS_PLATFORM_FORMS` 同源），时长限 1–600s、图片 1–120 张、字数 1–20000（前端再按平台 `limits` 收紧）。清空显式传 `null`，补丁语义不动其它字段。
- **面板**：`OpsAccounts` 在 `state === 'success'` 卡底加「设置」按钮（已失效 / 未登录不给）；新 `AccountDefaultsForm` 按所选形态条件显隐画幅 / 时长 / 配图张数 / 字数，平台收不了的形态置灰，`form === null` 时其余默认一并清掉。`TopicStartForm` 带出该账号 `defaultForm`（须在 `allowedFormsForPlatform` 内）与 `defaultAspect`（仅在选定了默认形态时带出），人仍可改。
- **时长 / 图片数 / 字数为什么不在 `OpsTopic` 加列**：它们只是做稿 brief 的起点，落 topic 列会制造「账号默认改了旧选题跟不跟」的双源同步问题。改由 `ops-produce` 读 `hamuna ops list account --json` 对应字段作起点，与既定口径冲突时以口径为准；`topic.form` / `formAspect` 授权与画幅硬门不变（账号默认不是授权凭据）。
- **CLI / 文档**：`OPS_FIELDS.account` 增 5 个 camelCase `flag`（parseArgs 产出 camelCase key，`flag` 写 kebab 会读不到），`sino-cli-reference.md`、`bundled-skills/hamuna-cli/SKILL.md`（`SYSTEM_SKILLS_VERSION` 152）、`admin-api.ts` 帮助同步，`CLI_VERSION` bump 117，`ops-produce/SKILL.md` 写明「账号开工默认只是预填（G184），不是硬约束」。
**落点**：`src/shared/ops.ts`、`src-tauri/src/ops_store.rs`、`src-tauri/src/commands.rs`、`src/shared/systemSkills.ts`、`src/cli/hamuna.ts`、`src/server/admin-api.ts`、`bundled-skills/hamuna-cli/SKILL.md`、`src/renderer/components/ops/{AccountDefaultsForm.tsx,OpsAccounts.tsx,OpsPanel.tsx,OpsForms.tsx,ops.css}`、`src/renderer/i18n/locales/{zh-CN,en-US}/chat.json`、`agent-templates/sino/.claude/sino-cli-reference.md`、`agent-templates/sino/.claude/skills/ops-produce/SKILL.md`、`scripts/sino-template-references.unit.test.ts`、`OpsPanel.{accounts,start}.test.tsx`。
**测试**：`OpsPanel.accounts.test.tsx` / `OpsPanel.start.test.tsx` 19/19；`cargo test ops_store::tests::account_` 5/5；契约断言 G184 describe 绿（全文件仅剩 2 条既有 `baoyu-infographic` 失败）。真机打开面板点设置未验。

### G183 · 冷启动逐平台定内容体裁偏好 `direction.contentTypes` + 选题 / 制作硬门 ✅ 已闭合（2026-12-28，契约断言 + 脚本单测 + tsc/面板绿，真跑未验）

**缺口**：冷启动只问「各平台内容形式倾向」（生产通道 `form` 配比），没问这个平台观众爱看什么**内容体裁**（口播讲解 / 测评对比 / 避坑清单…）。台账没有结构化字段，`ops-topic` 建题不按体裁过滤，`ops-produce` 不按体裁选结构骨架，10 种体裁全套一个四段式。`form`（花钱形态）、`contentType`（拍什么类型）、`pillar`（长期栏目名）三个概念一直混着说。
**用户原话**：「冷启动需要定一下每个平台用户的内容类型偏好」。
**用户拍板（2026-12-28）**：① 「内容类型偏好」= 内容体裁/类型（口播讲解、剧情短剧、测评对比、避坑清单、干货教程、热点解读等），不是生产形式 `form` 配比，也不是 `pillar` 栏目名；② 落点 = 写进台账 `direction.contentTypes` 结构化字段 + 下游硬门（`ops-topic` 建题按它过滤/标体裁，`ops-produce` 按体裁选模板骨架，面板可见可改）。
**做法**：
- **词表（10 slug，TS / Rust / direction-check.mjs 三处同源，契约测试交叉校验）**：`oral_explainer` 口播讲解 / `review_compare` 测评对比 / `avoid_pitfalls` 避坑清单 / `tutorial` 干货教程 / `news_explainer` 热点解读 / `drama_skit` 剧情短剧 / `product_seeding` 种草带货 / `list_roundup` 盘点合集 / `vlog_story` 日常纪实 / `qa_opinion` 观点问答。1–4 个有序，越前越主做。
- **schema / store**：`src/shared/ops.ts` 加 `OpsContentType` / `OPS_CONTENT_TYPES` / `isOpsContentType`、`OpsTopic.contentType?`、`OpsDirection.contentTypes`、`OpsDirectionProposal.contentTypes?`；`ops-derive.ts` 透传 `OpsDirectionRow.contentTypes`；`ops_store.rs` 枚举 + normalize + MAX=4，store 闸：Agent 新建选题缺 `--genre` 拒、`active` 方向缺/清空 `contentTypes` 拒、超 4 个拒、命中放行、老选题改状态不回溯；User 面板写 `contentType` 选填、可清空 `contentTypes`（转 `active` 仍拒空）。
- **机器闸 `direction-check.mjs`**：加 `--genres`（复数，与候选一一对应）。方向 `status !== 'draft'` 且 `contentTypes` 非空 → 强制每条候选带 `--genres` 且属偏好；存量无 `contentTypes` 不强制、传了只校验 slug 合法。stdout JSON 带 `contentTypes` 与逐候选 `contentType`。
- **CLI**：`hamuna ops` 方向 `--content-types`（可重复或逗号分隔）、选题 `--genre`（避开 `hit --content-type` 媒体种类）；`admin-api` 帮助同步。
- **模板文档 8 份**：`cold-start.md` 完成判据加 `contentTypes` 非空 + 增量冷启动只补这一项；`ops-direction/SKILL.md` 逐平台体裁 grilling + 三概念别混；`sino/CLAUDE.md` 第 0 步判据与写回；`05-OPS.md` 体裁偏好三红线；`ops-topic/SKILL.md` 体裁偏好闸 + `--genre` 必填；`qwen-topic-spec.md` 每条候选必带 `contentType` 且只能取自偏好列表；`ops-produce/SKILL.md` 体裁骨架硬门（体裁与 `form` 明显冲突就停，老选题不回填）；`content-formats.md` 体裁 → 结构骨架权威表（10 行）。
- **面板 / i18n**：`DirectionGenreForm` 独立体裁编辑（`ops-genre-chip` 选中序号徽标，CSS Token 无写死色）；`OpsDirectionCard` 展示胶囊 + 「改体裁偏好」；`TopicForm` 体裁下拉（有 active 方向只列偏好，默认第一个；无方向退全词表）；zh-CN / en-US 同步（`resourceParity` 7/7）。
**落点**：`src/shared/ops.ts`、`ops-derive.ts`、`ops-derive.unit.test.ts`、`src-tauri/src/ops_store.rs`、`src-tauri/tests/ops_management_api.rs`、`src-tauri/src/commands.rs`、`src/shared/systemSkills.ts`、`src/cli/hamuna.ts`、`src/server/admin-api.ts`、`bundled-skills/hamuna-cli/SKILL.md`、`agent-templates/sino/.claude/sino-cli-reference.md`、`ops-ledger-manual.md`、`rules/05-OPS.md`、`ops-direction/SKILL.md`、`ops-direction/references/cold-start.md`、`ops-topic/SKILL.md`、`ops-topic/references/direction-check.mjs`、`ops-topic/references/qwen-topic-spec.md`、`ops-topic/references/candidate-batch.md`、`ops-produce/SKILL.md`、`ops-produce/references/content-formats.md`、`sino/CLAUDE.md`、`src/renderer/components/ops/{opsFormat.ts,DirectionBriefForm.tsx,OpsDirectionCard.tsx,OpsPanel.tsx,OpsForms.tsx,ops.css}`、`src/renderer/i18n/locales/{zh-CN,en-US}/chat.json`、`scripts/sino-direction-check.unit.test.ts`、`scripts/sino-template-references.unit.test.ts`、面板测试 fixture。
**测试**：`npx vitest run --project unit scripts/sino-template-references.unit.test.ts`（449/451 通过；剩 2 条为既有 `baoyu-infographic` 缺方法论来源，与本条无关）；`scripts/sino-direction-check.unit.test.ts` 13/13；`npx tsc --noEmit` 0 错；`resourceParity` 7/7；面板相关 dom 测试绿。真跑一轮冷启动 grilling + 选题过闸未验。

### G182 · `video_oral` 口播视频必须建在合适场景里（场景锚点 + 首帧验收），纠正 `items`/`swap` 抠像前提 ✅ 已闭合（2026-12-28，契约断言绿）

**缺口**：用户实测 `video_oral` 成片「口播应该建立在一个合适的场景中，而不是白色背景」。根因：`oral-explainer.md` / `ops-produce` 第 1 步只要求「同一段场景描述逐字复用」，没规定场景必须是什么，媒体中心生成模型在没指定环境时默认出纯白 / 无缝影棚背景；而 wallstreet-explainer 的 `scene:'host'` 直接拿原片帧当背景（`host.js::roomHTML`），白底原样铺满画布。
**顺查发现的事实错误**：`host.js::roomHTML` 在有 `items` 时叠 `assets/cut/host/` 抠像层、`swap` 检查 `box.json`，`items` / `swap` **需要抠像**；`oral-explainer.md` 与 vendored `SKILL.md` 末尾适配说明误写成不需要，且环境缺 `onnxruntime` 与 `~/.rembg/models/` 模型时会静默把人挡住照片。
**用户原话**：「试过了，有一点缺陷就是口播应该建立在一个合适的场景中，而不是白色背景」。
**做法**：
- 场景锚点（`oral-explainer.md` §2.1、`ops-produce/SKILL.md` `video_oral` 第 1 步、`generation-channels.md` §0.4）：按题材选真实布置房间（财经→书房书架+暖光台灯；科技→工作台；生活→客厅/厨房；新闻→工位），头肩两侧与肩膀上方留空给画布挂照片，人物居中腰以上双手可见、服装与背景有对比、暖色侧光；**硬禁纯白背景 / 无缝白棚 / 灰棚 / 纯绿蓝幕 / 无陈设纯色墙**，也不做 AI 电影感幻想场景；锚点写进 `direction.md`，每段 prompt 逐字复用 + 末尾固定加「背景是真实布置的房间…禁止纯白背景」约束句。
- 验收：每段生成后抽首帧看图，不是该房间 / 白底 / 头肩两侧没留空 / 换脸就重生成该段（最多一次）再拼；`zoom` 1.15–1.2 倍在 720p 上会糊，能出 1080P 先核费用出 1080P，只能用 720p 时 `zoom` 限 1–1.1。
- 抠像前提订正（`oral-explainer.md` 第 4 步 + `wallstreet-explainer/SKILL.md` Hamuna 节）：只有 `scene:'host'` 全屏（含 `zoom`）与 `pip` / `window` 不需抠像，`items` / `swap` 需要；无抠像环境时镜头表以 `scene:'host'` 全屏为地面（`presenter.md`：全屏在房间占 31–60%），证据用 `pip` / `window` 承载，不硬排 `items` / `swap`。
- 契约测试加断言：`oral-explainer.md` / `SKILL.md` / `generation-channels.md` 含 `场景锚点` / `纯白背景` / `头肩两侧` / `首帧`。
**落点**：`agent-templates/sino/.claude/skills/ops-produce/references/oral-explainer.md`、`ops-produce/SKILL.md`、`ops-produce/references/generation-channels.md`、`wallstreet-explainer/SKILL.md`（Hamuna 适配节）、`scripts/sino-template-references.unit.test.ts`、`docs/sino-pipeline-gaps.md`。
**测试**：`npx vitest run --project unit scripts/sino-template-references.unit.test.ts`（441/443 通过；剩 2 条为既有 `baoyu-infographic` 4 份文件缺方法论来源）。真跑重出片未验；既有 `generated` 资产已生成的白底 `host.mp4` 需重生成口播视频（花积分）。

### G185 增量 · wallstreet-explainer 借鉴 FredTalk 动效 / 文字 / 交接 / 音效 / 成对样例 ✅ 已闭合（2026-12-28，契约断言绿，真跑未验）

**缺口**：`video_oral` 的 wallstreet-explainer 只有「该像什么」（`motion.md` 量化目标、`grammar.md` 走法、`audio.md` 口味）的结论，缺**具体写法**（怎么插值、怎么刷出、怎么退成背景、推近倍数怎么算），缺对象换手 / 文字换法的词汇和边界，缺音效触发点与全片限量，也缺「同一句口播做对做错」的对照与镜头选型依据 —— 生成时容易只用熟的两三个场景、配「差不多」的素材，技术检查能过但画面没讲清。
**用户原话**：「参考/home/hmcz/Projects/referer/FredTalk 在特效细节和效果丰富度上有没有咱们口播skill可以借鉴的」；「把值得抄的都借鉴进来，并确保下次生成时可以调用得到」。
**做法**（借鉴 FredTalk 2.5 的 `motion-craft.md` / `text-presentation.md` / `object-transitions.md` / `sound-effects.md` / `paired-examples.md`，按本 skill 画风裁剪：不回弹、不扫光、不打字机、真像素前景、底色与模板不变）：
- **写法进 `references/motion.md`** 新增「写法：让动作顺」节：每帧从 t 算、终态先算再插值（字号 `min(上限, 可用宽/文字宽)`）；一个进度驱动多属性；对象连续换状态（圆角 `min(w,h)/2`）；`clipPath` 刷出 / 揭示 / 擦除；过冲默认关闭，仅用户明确「砸下来」的标题胶囊 3%–5.5% + 0.14–0.3s 回落并写 `why`；退成背景 = `scale` 0.92–0.96 + `blur` 12–19px + 蒙版同进度（要读的表 / 列表失焦 ≤4px 或不失焦，只压材料层）；相机约 0.6s 两端零速 + 停稳读 0.85–1.65s、`zoom = min(1.32, 1760/目标宽)`（保留全镜慢漂 3%/s 但不当停稳用）；错峰按口播 / 0.5–1.2s / 小件 0.045–0.075s；前景真像素不画假 UI；自查看过冲最大帧、两对象交接中间帧、新字首帧、退出末帧。
- **新 `references/text-effects.md`**：字词 / 文字流 / 载体三层；保留五类呈现（逐字输出与光标仅输入 / 原话、横向刷出、纵向遮罩揭示、文字流整卷、数值递变落定非滚轮、淡入淡出）；排除短词错峰 / 同槽换词 / 打字机 / 扫光 / 回弹；换文案保留五条（终态排版优先、按字素测量、区分 clipPath/translate/opacity、按口播节奏读完再走、结束态干净）；三件套（透明占位 + 零宽光标、两层反色跟 clipPath、退灰 + 墨线中线生长）；交片前查文字五个时刻。
- **`references/grammar.md`** 新增「交接」节：三问（旧对象退到哪 / 谁接管 / 什么必须留下）；T01–T10 十类过渡对照到我们的模板与手法（T01 锚点+缩放插值公式、T07 = 卡片人旁冒出时巨字失焦、T10 = `frameFill`/`popWindow`/`through` 等）；边界（路过锚点≠停靠点、同载体交接只做一件事、旧句末可读帧↔新句首可读帧不丢帧、尺寸挂真 cue、文字不非等比拉伸、层级稳定、读稳不让给动作）；交接动作词表（退出：留原地/退后/淡出/切走/横移出画/上移出画；进入：已经在/淡入/升起/长出/倒桌/推入/冲进/虚化当底/甩入）。
- **`references/audio.md`** 新增「动作 → 声音」表（`whoosh_soft` / `whoosh_up` / `impact_low` / `tick_soft` 对应哪些动作 + move-start/reveal/settle/contact 触发点）、全片限量（撞击 ≤2–3 次、同类改轻或静音、不按字/帧响、同一刻只留承担交接的一声、虚化淡出读稳静音）、音量（`peak` 归一到目标 dB，口播时线性 0.5≈-6dB 起配，配乐 -18dB，`mix.py` loudnorm 到 -14 LUFS / TP=-1.5 dBTP，复核用 `ebur128=peak=true` 看 True peak ≤ -1.0）。
- **新 `references/paired-examples.md`**：八组好坏对照（开场第一秒真出处打底 + 数字落回原位 vs 空底计数器；一览卡放可比信息且一排居中；主体先居中再让位；口播名词画面看得到；要读的字 ≥24px + 推近；列举按词点亮；真界面不乱画；段尾总结回收前文对象）；动手前自查三问；每镜「手法」列 2–3 个候选 + 选中 / 淘汰理由的选型留痕模板。
- **`references/review.md`**：每镜加三问；连续帧加交接中间帧、文字五个时刻、过冲最大帧、退成背景失焦 ≤4px、推近停稳、真像素前景；整片加真峰值复核、音效全片统计、同载体交接接缝。
- **接进出片流程（下次生成调用得到）**：`wallstreet-explainer/SKILL.md` 动手前先读改成首读 `paired-examples.md`（加 `text-effects.md`）、「读哪份」表加两行并扩 motion / grammar 描述、站 2 导演表「手法」列写候选与理由、站 6 加 `review.md` 检查项；`ops-produce/references/oral-explainer.md` 第 3 节读单加三份、第 7 步写 `film.js` 前读样例与候选、第 8 步自检加 `review.md` 项、§四闸门表站 2/站 6 同步；`ops-produce/SKILL.md` `video_oral` 第 5 步同步引用；`VERSION` bump `2.7.2-hamuna.2`，`CHANGELOG.md` 置顶记录。模板同步按 `.hamuna-template.json` 自动收敛 `.claude/skills/**`，无需改 App（不要手改 `src-tauri/resources/agent-templates/`）。
**落点**：`agent-templates/sino/.claude/skills/wallstreet-explainer/{references/{motion.md,grammar.md,audio.md,review.md,text-effects.md,paired-examples.md},SKILL.md,VERSION,CHANGELOG.md}`、`agent-templates/sino/.claude/skills/ops-produce/references/oral-explainer.md`、`agent-templates/sino/.claude/skills/ops-produce/SKILL.md`、`docs/sino-pipeline-gaps.md`。
**测试**：`npx vitest run --project unit scripts/sino-template-references.unit.test.ts`（451/453 通过；剩 2 条为既有 `baoyu-infographic` 缺方法论来源，与本条无关）。下次真实出一条 `video_oral` 成片未验。

### G186 · 跟用户说人话（形态选项不用 slug）+ `video_oral` 不是零成本档 ✅ 已闭合（2026-12-30，契约断言绿，真跑未验）

**缺口**：冷启动 / 方向 grilling 用 `AskUserQuestion` 问形态配比时，选项直接把 `video_aigc` / `video_clip` / `video_oral` 这些内部 slug 摆给用户；`CLAUDE.md`、`platform-profiles.md`、`pillar-and-cadence.md`、`generation-channels.md`、`ops-produce/SKILL.md`、`oral-explainer.md` 多处写「画布渲染本地不花积分」，读起来像 `video_oral` 零成本——实际上没有 `ops/materials/` 里的真人素材时，口播视频要媒体中心生成、按秒扣积分。
**用户原话**：「video_oral,video_clip,video_aigc 在agent askuserquestion时换成用户可理解的表达。同时video_oral也不是不花积分，如果不是真实人出镜的话需要媒体中心生成口播视频，需要花积分。Agent与人对话不要说术语，以5岁小孩能理解的方式和用户交流」。
**做法**：
- `CLAUDE.md`「向用户确认」加硬规则：选项里不出现 slug / `form` / 通道名 / skill 名 / `AIGC` / `Motion`，说成 5 岁小孩能懂的大白话并带花不花积分；视频三选项定稿为「AI 直接做画面」（按长短花积分）/「动画讲清一件事」（不花积分）/「有人出镜讲」（自己有真人视频不花积分，没有要 AI 生成出镜视频、按长短花积分），slug 自己记着只落台账命令。
- `02-SOUL.md` 说话规则：行业词可留，系统内部词不许说给用户听。
- `ops-direction/SKILL.md` 与 `cold-start.md` 的逐平台形式倾向 grilling 同步改大白话选项。
- 积分口径订正：`CLAUDE.md`、`pillar-and-cadence.md`、`platform-profiles.md`、`generation-channels.md`、`ops-produce/SKILL.md`、`oral-explainer.md` 统一写「有真人素材不花积分；没有真人素材要媒体中心生成口播视频，按秒扣积分」。
**落点**：上述文件 + `scripts/sino-template-references.unit.test.ts`（更新 G146 改写后的断言 + 新增 G186 describe）。
**测试**：`npx vitest run --project unit scripts/sino-template-references.unit.test.ts`（453/455 通过；剩 2 条为既有 `baoyu-infographic` 缺方法论来源，与本条无关）。真跑一轮 AskUserQuestion 未验。

### G187 · 抖音粉丝数读数不把「关注」当「粉丝」 ✅ 已闭合（2026-12-30，单测 + 契约断言绿，真跑未验）

**缺口**：用户报「当前获取抖音账号粉丝数量有bug，把我的关注数量看成了粉丝数量」。账号真实数据：创作者后台概况栏 `关注\n45\n\n粉丝指数\n9\n\n获赞\n0`（2026-12-26 实测 innerText；抖音标签字面是「粉丝指数」，关注 45、粉丝 9）。三条路径都可能串数：
- `sino-webview-playbook.md` 概况栏 eval 用 `/粉丝[^\d]*([\d.]+)/`：`[^\d]*` 跨行跨标签，只要「粉丝」前面先出现别的标签或页面别处有「粉丝」字样，就会抢到第一个数字（如 45）。
- `ops-direction/SKILL.md`、`launch-stages.md`、`launch-standard.md`、`ops-benchmark/SKILL.md`、`CLAUDE.md` 只写「浏览器读后台概况栏 / `browser read`」，读整页 HTML 或 snapshot 时两行式布局（关注 / 45 / 粉丝指数 / 9）最容易被模型配错。
- `src/cli/hamuna.ts::parseDouyinStats` 兜底 `${num}[ \t]*粉丝数?` 在压平文本 `关注 45 粉丝指数 9 获赞 0` 上命中 `45 粉丝`，且 `粉丝数?` 吃掉「粉丝指数」前缀，返回 45。

**做法**：
- `parseDouyinStats`：标签在前只认 `(?:粉丝指数|粉丝数|粉丝)` 紧跟同一行数字（不跨行）；数字在前只收 `数字 粉丝` 且 `粉丝` 后不能还有汉字（拦住 `45 粉丝指数`），数字前不能是「关注」标签（`关注 45 粉丝` 宁可返回 null 也不拿关注数顶替）。
- playbook 概况栏 eval 改成按行找 `^(粉丝指数|粉丝数|粉丝)$` 标签行再取下一行纯数字，再兜底同行 `标签 数字`；返回空串 = 读不到 → 问用户，不拿关注数顶替；写明「「关注」数不是粉丝数」。
- 四处指引（`ops-direction/SKILL.md` / `launch-stages.md` / `launch-standard.md` / `ops-benchmark/SKILL.md`）+ `CLAUDE.md` 统一指向 playbook 的 eval，并写明「「关注」数不是粉丝数」。
- 回归测试：`src/cli/hamuna.unit.test.ts` 锁 `关注 45 / 粉丝指数 9 / 获赞 0`、压平版、`关注 45 粉丝` 三种输入；`scripts/sino-template-references.unit.test.ts` 新增 G187 describe 锁 playbook eval 形态与五处文档口径。

**落点**：`src/cli/hamuna.ts`、`src/cli/hamuna.unit.test.ts`、`agent-templates/sino/.claude/sino-webview-playbook.md`、`agent-templates/sino/.claude/skills/ops-direction/SKILL.md`、`ops-direction/references/{launch-stages,launch-standard}.md`、`ops-benchmark/SKILL.md`、`agent-templates/sino/CLAUDE.md`、`scripts/sino-template-references.unit.test.ts`、`docs/sino-pipeline-gaps.md`。
**测试**：`npx vitest run --project unit src/cli/hamuna.unit.test.ts`（215/215 通过）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts`（455/457 通过；剩 2 条为既有 `baoyu-infographic` 缺方法论来源，与本条无关）。真机重读创作者后台未验（App 未运行）。

### G188 · 千问 / 豆包未登录（`login-required`）停下等用户登录，不 fallback ✅ 已闭合（2026-12-30，单测 + 契约断言绿，真机登录页未验）

**缺口**：用户要求「Sino访问千问，豆包如果未检测到登录（显示登录页）停下等待用户登录，不要fallback」。旧实现把未登录（登录页 / 页面登录按钮 / 登录 URL）和站点不可访问混成同一个 `kind: unavailable`：`draft-common.mjs::assertLoggedIn` 与两脚本的 `looksLikeLogin` 分支抛普通 `Error`，`failurePayload` 归为 `unavailable`，`ops-topic` / `ops-produce` / `CLAUDE.md` / `05-OPS.md` 据此写明「不停下等登录，先 fallback 豆包 / 回退直写」。

**做法**：
- `draft-common.mjs` 新增 `KIND_LOGIN_REQUIRED = 'login-required'`，`assertLoggedIn` 两处登录命中改抛 `BlockError(..., KIND_LOGIN_REQUIRED)`。
- `qwen-draft.mjs` / `doubao-draft.mjs` 的 `looksLikeLogin(url)` 分支（无输入框、发前 probe、采样 / 取回复时跳登录页）全部改抛 `BlockError(..., KIND_LOGIN_REQUIRED)`；头部注释与 stdout JSON 说明同步。非登录类失败（验证码 / 没选中模型 / 找不到输入框 / 没开始生成 / 页面报错 / 退出 2 / `hamuna browser` 不可用）仍是 `unavailable`，`generation-timeout` 不变。
- 文档口径统一：`ops-topic/SKILL.md`（两处 + 不要做）、`ops-produce/SKILL.md`（brief / 默认路径 / 步骤 2 / 步骤 4）、`CLAUDE.md`（G177 + G174 两段）、`05-OPS.md`、`qwen-writing-spec.md`、`qwen-topic-spec.md`：`login-required` → 停下等用户在内置 webview 登录千问 https://chat.qwen.ai/ 或豆包 https://www.doubao.com/chat/，不切豆包、不直写、不回退原六步；把 `problems` 写进 memory 与轮次汇报（无人值守停在这一步等下一轮）。只有非登录类 `unavailable` 才走豆包 fallback → 原六步。
- 测试：`scripts/sino-qwen-draft.unit.test.ts` / `scripts/sino-doubao-draft.unit.test.ts` 未登录用例断言 `kind === 'login-required'`；`scripts/sino-template-references.unit.test.ts` 更新 G177/G178 受影响的旧字符串断言并新增 G188 describe 锁代码分类与 6 处文档口径。

**落点**：`agent-templates/sino/.claude/skills/ops-produce/references/{draft-common,qwen-draft,doubao-draft}.mjs`、`ops-produce/SKILL.md`、`ops-produce/references/qwen-writing-spec.md`、`ops-topic/SKILL.md`、`ops-topic/references/qwen-topic-spec.md`、`agent-templates/sino/CLAUDE.md`、`agent-templates/sino/.claude/rules/05-OPS.md`、`scripts/sino-qwen-draft.unit.test.ts`、`scripts/sino-doubao-draft.unit.test.ts`、`scripts/sino-template-references.unit.test.ts`、`docs/sino-pipeline-gaps.md`。
**测试**：`npx vitest run --project unit scripts/sino-qwen-draft.unit.test.ts scripts/sino-doubao-draft.unit.test.ts scripts/sino-template-references.unit.test.ts`（500/502 通过；剩 2 条为既有 `baoyu-infographic` 缺方法论来源，与本条无关）；`npm run typecheck` 通过。真机未登录页未验。

### G189 · 用户另开新工作先问人：继续上一轮还是废掉上一轮开新轮 ✅ 已闭合（2026-12-30，契约断言绿，真跑未验）

**缺口**：用户报「有一个工作没有做完，但是又想重开一个新工作，但是 Agent 经常又会找到原来没做完的工作继续」。根因是 Sino 没有「多个工作」的模型：同一工作区只有一张 `ops/state.json` 台账和一份 `memory/`，新会话不是新工作；`CLAUDE.md`「每个会话开始」第 1 步强制 `hamuna ops list run --json` 看最近一轮，`ops-pipeline` 优先级表把旧的 `planned` 选题排在 P2 先取；`ops_store.rs` 在上一轮 `conclusion` 与 `blockedOn` 都空时拒建新 run（报错还劝复用旧轮）；无人值守一律续用最新一条；`memory/YYYY-MM-DD.md` 又复述旧工作停在哪。旧轮只分「收尾 / 停在哪 / 作废」，没有「用户要另开新工作」的询问出口。
**用户原话**：「可以AskUser，是否继续上一轮或者废掉上一轮，开新轮」。
**做法**：
- `CLAUDE.md`「四段怎么串」新增 G189 段：用户说「另开一件新工作 / 换件事做」时先 `ops list run --json` 看 `createdAt` 最新一轮；已收尾直接开新轮；没收尾必须 `AskUserQuestion` 问「废掉上一轮，开新工作」（推荐）/「继续上一轮」；选废掉再问旧轮没做完的选题「一起丢掉（`--status dropped`）/ 留着」；作废回写 `--conclusion "作废：…"` 不是 `ops remove run`，旧轮收尾后开新轮，建好再补「由 <新轮 id> 接替」；无人值守不适用。「每个会话开始」第 1 步同步指向该规则。
- `ops-pipeline/SKILL.md`「开新轮之前先看上一条收没收尾」新增触发段（不要等走到 `ops add run` 才看上一轮）、表格新增「用户要另开新工作，有人在（G189）」一行；作废命令示例改为先写 `--conclusion "作废：用户决定另开新工作"` 再开新轮补 id；优先级表注记「不要被 P2 的旧 `planned` 选题带回旧活」。
- `05-OPS.md` 新增「另开新工作先问人（G189）」自动加载红线。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G189 describe 锁三处文档口径。

**落点**：`agent-templates/sino/CLAUDE.md`、`agent-templates/sino/.claude/skills/ops-pipeline/SKILL.md`、`agent-templates/sino/.claude/rules/05-OPS.md`、`scripts/sino-template-references.unit.test.ts`、`docs/sino-pipeline-gaps.md`。
**测试**：`npx vitest run --project unit scripts/sino-template-references.unit.test.ts`（461/463 通过；剩 2 条为既有 `baoyu-infographic` 缺方法论来源，与本条无关）。真跑一轮未验。

### G190 · 真人验证（`human-verification`）停下等人，只有 `sino-auto-run` 定时任务才 fallback 豆包 ✅ 已闭合（2026-12-30，单测 + 契约断言绿，真机验证码页未验）

**缺口**：用户报「sino 被真人验证拦了（kind: unavailable），按 G178 走豆包网页版。这个不对，真人验证拦了之后应该停下等人继续。除非是定时任务自动运营才需要fallback到豆包」。旧实现两脚本的 `assertNoCaptcha` 抛普通 `Error`，`failurePayload` 归为 `unavailable`，文档据此直接 fallback 豆包 —— 交互会话里人被绕开了，没机会在 App 内置 webview 里拖一下滑块。

**做法**：
- `draft-common.mjs` 新增 `KIND_HUMAN_VERIFICATION = 'human-verification'`、`AUTO_RUN_TASK_NAME = 'sino-auto-run'`、`isAutoRun()`（`spawnSync('hamuna', ['cron', 'status', '--json'])` 读 `data.currentTask.taskName`）与 `humanVerificationStopsForHuman()`（`!isAutoRun()`）。**不用 `cron exit` 当探针**——`canExit=true` 时它有 `markCronTaskExitRequested` 副作用，会真的请求退出任务。
- `src/server/admin-api.ts::handleCronStatus` 在 `wrapped.success` 块内挂只读 `data.currentTask = { taskId, taskName, canExit } | null`（`getCronTaskContext()` + `/api/cron/list` 按 id 查 name）；`/cron/exit` 路由与 CLI 不变（不新增路由、不 bump `CLI_VERSION`）。
- `qwen-draft.mjs` / `doubao-draft.mjs` 的 `assertNoCaptcha`：命中验证码时 `humanVerificationStopsForHuman() ? KIND_HUMAN_VERIFICATION : KIND_UNAVAILABLE`；头部注释与 stdout 合同同步。交互会话 / 非 `sino-auto-run` 定时任务 → `human-verification` 停下等人；`sino-auto-run` 定时任务 → `unavailable` 走原 G178 fallback。
- 文档口径统一（`ops-topic/SKILL.md`、`ops-produce/SKILL.md`、`CLAUDE.md`、`05-OPS.md`、`qwen-topic-spec.md`、`qwen-writing-spec.md`）：`human-verification`（真人验证 / 验证码 / 滑块）→ 停下等人在 App 内置 webview 手动完成验证后重跑，不许 fallback 豆包、不许回退原六步；唯一例外是定时任务自动运营 `sino-auto-run`（脚本把真人验证当 `unavailable`，才走豆包 fallback）。`unavailable` 的说明里删掉「真人验证 / 验证码」。
- 测试：`scripts/sino-qwen-draft.unit.test.ts` / `scripts/sino-doubao-draft.unit.test.ts` 的 fake `hamuna` 增加 `cron status` 桩（`SINO_FAKE_CRON_TASK` 控 currentTask），验证码用例断言 `kind === 'human-verification'`，另加 `sino-auto-run` → `unavailable`、其它任务 → `human-verification` 用例；`scripts/sino-template-references.unit.test.ts` 更新 G177/G178 受影响的旧字符串断言并新增 G190 describe 锁代码分类、`currentTask` 与 6 处文档口径。

**落点**：`agent-templates/sino/.claude/skills/ops-produce/references/{draft-common,qwen-draft,doubao-draft}.mjs`、`ops-produce/SKILL.md`、`ops-produce/references/qwen-writing-spec.md`、`ops-topic/SKILL.md`、`ops-topic/references/qwen-topic-spec.md`、`agent-templates/sino/CLAUDE.md`、`agent-templates/sino/.claude/rules/05-OPS.md`、`src/server/admin-api.ts`、`scripts/sino-qwen-draft.unit.test.ts`、`scripts/sino-doubao-draft.unit.test.ts`、`scripts/sino-template-references.unit.test.ts`、`docs/sino-pipeline-gaps.md`。
**测试**：`npx vitest run --project unit scripts/sino-qwen-draft.unit.test.ts scripts/sino-doubao-draft.unit.test.ts`（45/45 通过）；`npx vitest run --project unit scripts/sino-template-references.unit.test.ts`（464/467 通过；剩 3 条为既有失败：2 条 `baoyu-infographic` 缺方法论来源 + 1 条 skills 树对应，与本条无关）；`npm run typecheck` 通过。真机验证码页未验。

### G191 · `video_clip` / `video_oral` 按体裁（`topic.contentType`）路由画风、画面语言与声音 ✅ 已闭合（2026-12-30，文档路由表 + 契约断言绿，真跑未验）

**缺口**：用户要求「参考 AI-Coding-Video ，优化 video_clip 和 video_oral 适应不同类型内容的视频效果」。现状三层路由都不看体裁：`content-formats.md`（G183）只按 `topic.contentType` 路由**文字结构骨架**；`generation-channels.md` §0.3 只按「选题在讲什么」路由 `video_clip` 语法，没有 `theme` 色板、没有分镜节奏 / 混用硬约束；`oral-explainer.md` §2.1 只按 4 类题材路由**房间**，场景族、她 vs 证据的分量、竖屏组件、`bgmMood` 全凭发挥。结果是同一个体裁换个题材画风就漂、a片一个样。

**决定**：
- 参考项目按「内容类型（体裁）+ 手上的材料 + 用途」选样式、重复命中优先；在我方各落一张表，**「重复命中」的分派写进 `styleRationale`**（谁优先：材料 > 体裁 > 题材）。
- `video_clip`（`generation-channels.md` §0.3）：新增「按体裁定画面语言（`topic.contentType`）」表（8 个可落 `video_clip` 的体裁 → 首选 / 备选语法、`theme` 色板名（只用 huashu 已有 8 套 `paper/poster/ink/navy/bauhaus/snow/wood/chalk`，避蓝紫）、画面主角；`drama_skit` / `product_seeding` 是商业体裁走 `video_aigc`，`form` 写 `video_clip` 按 §〇 停下报人；`review_compare` 没有真产品画面就停下报人）、「手里有什么（材料优先于题材）」表、「混用与统一」硬规则（一片最多 2 种语法、一套 `theme` 管到最后一帧；一格一句、单句 ≤40 字、一格 4–5 秒最长 6 秒；3–8 秒片段 2–5 cue、文字 cue ≤一半、同 kind 不连 3 次、上屏 ≤14 字；开头 3 秒具体画面不是片名；文字主导镜 ≤30%）。**不新增 plan schema 字段**：`theme` 写进 `styleRationale` 与镜头表。
- `video_oral`（`oral-explainer.md`）：新增 §2.2「按体裁定画面与声音（`topic.contentType`）」表：房间（扩到 11 行，覆盖 8 个体裁 + 科技 / 健康 / 历史文化三类题材）、画布场景族（只用 `kit/README.md` / `VERTICAL.md` 已有场景与 `vp-` 组件名）、她 vs 证据的分量、`bgmMood` 调子；竖屏 vpro 按体裁主打 `vp-` 组件表；节奏（开头 4 秒只做一件事、撞击 ≤2–3 次、音色 / 配乐跟体裁）。画布本身（深蓝织物舞台 + 金数字）**不动** —— 上游没给可调色板 token，不编造参数。§2.1 step 2 的 4 条房间范例改为指向 §2.2；§三 step 7 与 §四 `styleRationale` / `bgmMood` 口径同步。
- `ops-produce/SKILL.md`：「体裁骨架」节加一句「体裁不只定文字骨架，也定画面语言（G191）」；`video_clip` step 2/3、`video_oral` step 1/3 的 brief 带上 `contentType` 与对应路由结果（`theme` / 混用规则 / 房间 / 场景族 / `vp-` 组件 / `bgmMood`）。
- 测试：`scripts/sino-template-references.unit.test.ts` 新增 G191 describe 锁两张路由表关键串与「选了哪个、淘汰了哪个都写 `styleRationale`」口径。

**落点**：`agent-templates/sino/.claude/skills/ops-produce/references/generation-channels.md`、`agent-templates/sino/.claude/skills/ops-produce/references/oral-explainer.md`、`agent-templates/sino/.claude/skills/ops-produce/SKILL.md`、`scripts/sino-template-references.unit.test.ts`、`docs/sino-pipeline-gaps.md`。
**测试**：`npx vitest run --project unit scripts/sino-template-references.unit.test.ts`（469/471 通过；剩 2 条为既有 `baoyu-infographic` 缺方法论来源，与本条无关）。真跑未验。

### G192 · 移植 AI-Coding-Video（代码渲染 + 本地口播 + 代码配乐）并按选题自动匹配视频风格 ✅ 已闭合（2026-12-30，整包引入 + 匹配脚本 + 文档 + 单测 / 契约断言绿，真跑出片未验）

**缺口**：用户要求「完整移植 `/home/hmcz/Projects/referer/AI-Coding-Video` 的口播和代码生成视频能力，并可以根据用户选题自动匹配视频风格」。`video_clip` 只有 huashu-art-motion 一个引擎（y1–y5/t1–t3 语法 + 风格配方卡），没有参考项目的 356 风格库、没有本地 Kokoro 旁白、没有代码合成配乐音效，也没有一个确定性工具把 `topic`（`contentType` / 材料 / 标题 / 角度）映射到风格候选。

**决定**：
- **不替换 huashu-art-motion**（第一原则：复用既有抽象；G191 的 huashu 路由表与契约断言保留）。ai-coding-video 作为 `video_clip` 的**第二引擎**，一支片只走一个引擎不混用：匹配脚本有够分候选 → `engine: 'ai-coding-video'`（默认）；没有 → `engine: 'huashu'` 回退 §0.3。`drama_skit` / `product_seeding` 退出码 3 → 商业体裁走 `video_aigc`，不自改形态，停下报人。
- **整包移植**：上游 `skills/ai-coding-video/`（MIT，0.53.0）复制到 `agent-templates/sino/.claude/skills/ai-coding-video/`，保留上游 LICENSE + 新建 `VERSION` `0.53.0`；无 `node_modules` / `.git`。环境只用媒体运行时 `$MEDIA_PYTHON`（已含 playwright / numpy / scipy / pillow / sherpa-onnx / ffmpeg），**不 pip install、不 npm i**；需要 `node_modules` 字体的样式跳过。旁白走 `AICV_TTS_CMD="$MEDIA_PYTHON …/samples/tools/adapters/kokoro.py"` 本地 Kokoro（首次下载模型到 `~/.cache/aicv/models/` 或 `AICV_MODELS`）；配乐音效 `samples/lib/synth.py` 代码合成，整片零积分。
- **自动匹配脚本** `ops-produce/references/match-video-style.mjs`（纯确定性，读 `ai-coding-video/data/styles.json` 的 `styles` 数组）：`contentType` 映射到上游 `content_type`（+40/+28）、材料关键词识别到 `materials` 词表（+12/项，无线索默认 `生图`+`语音合成`）、C 类按 `media_fit` 与是否有真实素材加减分（原生 +15 / 条件 +8 / 闭环 −25；纯代码 +10）、T 类无真实素材 −30、已验证 `Playwright + ffmpeg` +5 / 未验证 −15；按分降序取前 3（阈值 30）输出 `{engine, aspect, contentType, detectedMaterials, mappedContentTypes, candidates[], styleRationale, notes}`。`formAspect` 为空写 notes 不猜画幅。
- 文档：`generation-channels.md` 新增 §0.5（引擎选择、环境、六步、命令、边界）+ §0.3 开头指向脚本 + §0.2 许可证补 ai-coding-video + §一 通道表加一行；`ops-produce/SKILL.md` 的 `video_clip` 形态表 / 总述 / step 2–6 与 plan 字段（`engine` / `styleId`）按引擎分支；`agent-templates/sino/CLAUDE.md` skills 树与通道说明各加一条。
- 测试：新增 `scripts/sino-match-video-style.unit.test.ts`（调真脚本断言：`tutorial` + `照片,数据` → `ai-coding-video` 且候选非空 / 理由非空；`oral_explainer` 默认材料；`drama_skit` 退出 3 / `engine: 'video_aigc'`；`--topic` 数组 + `--id`；缺 contentType 仍给 huashu 或候选并在 notes 提示）；`scripts/sino-template-references.unit.test.ts` 头部登记上游 `ai-coding-video` + 新增 G192 describe 锁 §0.5 / SKILL / CLAUDE.md 关键串。

**落点**：`agent-templates/sino/.claude/skills/ai-coding-video/`（整包）、`agent-templates/sino/.claude/skills/ops-produce/references/match-video-style.mjs`、`ops-produce/references/generation-channels.md`、`ops-produce/SKILL.md`、`agent-templates/sino/CLAUDE.md`、`scripts/sino-match-video-style.unit.test.ts`、`scripts/sino-template-references.unit.test.ts`、`docs/sino-pipeline-gaps.md`。
**测试**：`npx vitest run --project unit scripts/sino-match-video-style.unit.test.ts scripts/sino-template-references.unit.test.ts`（480/482 通过，7 条匹配脚本单测全绿；剩 2 条为既有 `baoyu-infographic` 缺方法论来源，与本条无关）。真跑出片未验。
