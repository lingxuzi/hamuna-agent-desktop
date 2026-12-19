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
| 1. Direction / Benchmark | `ops-direction` / `ops-benchmark-analysis` | **G1** 对标只拆规律，不取最近爆款条目<br>**G21** 只拆「规律」，单条爆款能不能拆透取决于有没有原片；且从没做过跨账号横向对比<br>**G22** 收录对标号前不体检，收进来一个已经被限流 / 停更的号当参照系<br>**G30** 视频爆款拆不到镜头级，拆解包也沉淀不成可复刻配方 | ✅ 已闭合<br>✅ G21（2026-12-06，新增 `browser download` + 单条深拆 / 横向矩阵两份 reference）<br>✅ G22（2026-12-06，新增 `account-health.md`）<br>✅ G30（2026-12-08，`frames.mjs` 抽帧 + `video-decomposition.md`；真片未验；2026-12-19 起主引擎升级为 `video-storyboard`，见 G47） |
| 2. Signal 热点（topic 的输入） | `ops-signal` | **H6** 定时任务是幻觉<br>**H5** 简报没有落盘路径<br>**H7** 关联度被做成硬门，跨赛道大热点在打分前就被扔<br>**H8** 取数只用 newsnow，`hot_value` 从没进过公式 | ✅ 已闭合（不建任务 / 不落盘）<br>✅ 已闭合（2026-12-02，见 H7 条目）<br>✅ 已闭合（2026-12-02，见 H8 条目） |
| 3. Topic 选题 | `ops-topic` | **H1** `candidate-batch.md` 是孤儿<br>**H2** 「最多提 3 条」约束不存在<br>**H3** 72 小时接错门<br>**H4** `--angle` 没落库<br>**G2** 三条候选没有自我批判<br>**H9** 选题没有「真实需求」门，也没先归并低相关方向<br>**H9b** 需求门没写取证通道的降级链，「搜不到」会被当成「没需求」<br>**G42** 选题输入没有 SKU，角度落不到真实产品卖点 | ✅ 已闭合（四门 → 三硬门 随 H7 同步）<br>🚧 H9（2026-12-09，规则已落；真跑一轮：热点与方向归并可用，取证通道断在原地）<br>🚧 H9b（2026-12-09，真跑暴露；规则待补）<br>🚧 G42（2026-12-16，专用 `skuId` 字段 + CLI + 面板已落；2026-12-17 真跑：三方向全卡可行性门、零选题，卡 SKU texts 为空） |
| 4. Produce 制作 | `ops-produce` | **G3** 合规审查在发布前，不在生成前<br>**G4** 合规不过没有自改循环<br>**G5** AIGC 生成通道断链<br>**G5b** 分镜接不成成片<br>**G5c** 知识讲解 / 档案剪辑类选题无通道，`video_clip` 被硬关<br>**G5d** MCP 兜底与 lemo 抢 `video_aigc`<br>**G5e** 形态只能人定，Agent 进不了 produce；封面文字交给模型<br>**G5f** 图文指向生图，出的不是设计卡片；画布写死 3:4；视频占比没有输入<br>**G23** 只查「会不会被平台处理」，不查「会不会把我们自己的东西泄出去」<br>**G24** 制作失败没有落点，未知态只能重试或假装成功 | ✅ 已闭合（`2ef14e25`）<br>✅ 增量：video-canvas 通道（`c4e92341`）<br>✅ 已闭合（2026-12-04，随包 ffmpeg + `media concat`）<br>✅ 已闭合（2026-12-04，第二条出片通道；2026-12-09 换为 huashu-art-motion，见 G5c）<br>✅ 已闭合（2026-12-04，见 G5d）<br>✅ 已闭合（2026-12-04，见 G5e）<br>✅ 已闭合（2026-12-04，见 G5f）<br>✅ G23（2026-12-06，`content-guard.mjs`）<br>✅ G24（2026-12-06，`failed` 状态 + 三处统计修复）<br>✅ 增量：`aigc-video` 风格路由（2026-12-14，带货 AIGC 视频四种风格进模板）<br>✅ 增量：商品优势先行（2026-12-14，卖点分析 → 卖点长进剧情与场景）<br>✅ 增量：创意 AIGC（2026-12-18，创意工作流 / 剧本诊断 / 资产库 / 模型感知分镜） |
| 5. Schedule 排期 | `ops-schedule` | — | ✅ |
| 6. Publish 发布 | `ops-publish` | **G6c** 拒绝和成功在页面上长得一样，`changed` 把每次拒绝都报成已发布<br>**G26** 发布锁只持有写盘瞬间，跨不过浏览器提交；两个会话能同时发同一条<br>**G6d** 发布后没有完整消费与自互动，「发出去」就结束了<br>**G44** 公众号只有零散排版规则，没有内容规范与内联样式转换；草稿 / 群发 / 回读链路靠人工，草稿状态在状态机里没有落点 | ✅ G6 / G6b<br>🚧 G6c（代码闭合，真抖音页未验）<br>🚧 G26（2026-12-06，代码闭合，真页未验）<br>🚧 G6d（2026-12-08，文档闭合，真页未验）<br>🚧 G44（2026-12-18，文档 + 转换器 + 契约测试 + 草稿已建状态 `in_draft_box` 已落；真公众号后台未验） |
| 7. Review 复盘 | `ops-review` | **G18** 复盘没有定时器，也不横看多个 run；发布缺 BGM / 话题两个必做动作<br>**R2** 互动率 / 爆款组 / 提升倍数全靠心算，结论没有分母<br>**G25** 每个 asset 只留最新一条 review，+24h / +72h 的时序全丢，「速爆还是长尾」只能心算<br>**G31** 复盘没有曝光量，判不出「平台没给量」还是「给了量没人点」 | ✅ 已闭合（2026-12-04，见 G18）<br>✅ 定时任务改由 App 建（2026-12-05，见 G18 残留 #2）<br>🚧 R2（2026-12-06，算分层已落成，未用真数据验证）<br>🚧 G25（2026-12-06，`lifecycle[]` 已落成，未用真数据验证）<br>✅ G31（2026-12-08，曝光字段 + 点击率 + 漏斗判据；面板录入与单作品曝光端点未落） |
| 横切 · 无人值守 | 设置页 + `ops-pipeline` | **G19** 无人值守时整条链走不到发布；沉淀进不了选题；开关可被自我授权、关掉后不停<br>**G19c** 授权是全局的、面板无处可拨、评论采集没有入口<br>**G19d** 拨了开关不生效，要等下次切 Tab | ✅ 已闭合（2026-12-05，见 G19）<br>✅ 已闭合（2026-12-05，见 G19「修正」）<br>✅ 已闭合（2026-12-05，见 G19「拨开关即时生效」） |
| 全局 | 文档 / references | **G8** `CLAUDE.md` 目录树过期<br>**G9** `ops-topic/references/` 孤儿副本 | ✅ 已闭合 |
| 横切 | 受众画像 | **G28** 画像只有「用户自己说的一句话」，没有从数据读到的受众；也没有「会过期」的意识 | ✅ G28 框架（2026-12-07，`audience-profile.md` 落成；数据源仍缺，见条目） |
| 横切 · 起号打法 | `ops-direction` / `ops-topic` / `ops-produce` / `ops-publish` | **G36** 起号期打法散在各文件、缺 60/25/15 配比与置顶策略；对标门槛（≥100 万）与产品新标准（10–100 万）冲突 | ✅ 已闭合（2026-12-11，新增 `launch-standard.md` 为唯一规范，全段对齐；`bench-find` 默认值待代码对齐） |
| 横切 · 模板升级触达 | `template_sync.rs` / `lib.rs` / `start_tab_sidecar` | **G37** 升级后模板规范只在新会话启动时才收敛；fallback 启动路径不收敛；失败静默；sweep 与启动无并发锁 | ✅ 已闭合（2026-12-11，启动期 sweep + 全部入口收敛 + 工作区锁 + 失败日志；真升级包未验） |
| 横切 · 对标认知层 | `ops-benchmark-analysis` | **G38** 对标只拆「他做了什么、效果如何」，没有「他相信什么」——爆款诀窍只学动作学不到 | 🚧 G38（2026-12-11，文档 + 契约测试 + 真跑一轮已落：拆 88.3 万粉号，18 条正文，落 5 条 rule；口播未转写、`data-collection.md` 深链禁令待收窄） |
| 横切 · 线索采集 | `ops-review` / `ops-benchmark-analysis` | **G29** 线索采集按「最近 N 条」而不是「爆款 top N」；三处「评论区不读」与两处「可读来获客」互相矛盾 | 🚧 G29（2026-12-08，文档 + 默认值 + 解析脚本已落，真机字段名未验） |
| 横切 · 对标爆款采集 | `ops-benchmark-analysis` | **G39** 对标只有账号级参照系，没有作品级的「他最近哪几条真的爆了」；爆款判据写死相对倍数，用户改不了；只有拆解没有文案分析 | 🚧 G39（2026-12-12，`hits` 集合 + `viralThreshold` 设置 + `copy-analysis.md` + 面板「爆款」页已落；真采集未跑） |
| 横切 · 对标入口与质量 | `ops-benchmark` / `ops-direction` / `ops-review` | **G40** 候选发现不可复现（本质词怎么拆、跑几次没写）；「方向相近」没有可驳回的逐维判据；大佬号与可仿对象混在一档；模板库无稳定编号，拆解结论与写稿对不上 | 🚧 G40（2026-12-13，tier 三档全链落库 + 六步候选 + 五维卡 + 月度横向体检 + H/T/C/V 编号；2026-12-16 搜索对标账号收口为 `bench-find` 唯一入口；真跑未验；标题候选等 H9b 闭合） |
| 横切 · 对标封面规范 | `ops-benchmark-analysis` / `ops-produce` | **G43** 拆解对标账号只拆账号规律和单条封面特征，没有沉淀成可复用的账号级封面设计规范 | 🚧 G43（2026-12-17，文档 + 契约测试已落；封面拆解真跑已验，produce 读取未验） |
| 横切 · 公众号编排 | `ops-produce` / `ops-publish` | **G44** 公众号缺内容规范与排版转换；草稿 / 群发 / 回读链路和「草稿已建」状态没有落点 | 🚧 G44（2026-12-18，文档 + 转换器 + 契约测试 + `in_draft_box` 状态已落；真后台未验） |
| 横切 · 公众号风格蒸馏 | `ops-benchmark-analysis` / `ops-produce` | **G45** 用户给一篇公众号链接，系统不能蒸馏它的排版与文字风格；也没有按参考链接生成版式的入口 | ✅ G45（2026-12-18，探针 + 蒸馏规范 + `--style` 已落；真实公众号链接已验证） |
| 横切 · 剧本创作工作室 | `ops-produce` / `script-writing-studio` | **G46** 短剧创作 workflow 与 script-writing-studio 全能力未进模板，`video_aigc` 没有必调的剧本 / 分镜 skill（旧 `aigc-video` / `creative-aigc` / `omniailab-ai-director` 已删） | ✅ 已闭合（2026-12-18，整包迁移 + 00 workflow + video_aigc 必调） |
| 横切 · 爆款视频分镜与模板 | `ops-benchmark-analysis` / `video-storyboard` / `ops-topic` / `ops-produce` | **G47** 对标爆款拆解靠旧 `frames.mjs`，没有 0.1s 精度分镜与可校验时间轴；拆解结论随 7 天 TTL 清掉，沉淀不成可复刻模板，下游选题/制作接不上 | ✅ 已闭合（2026-12-19，`video-storyboard` 随包移植 + `ops/templates/video/` 耐久模板 + topic/produce 消费；契约测试绿，真片未验） |
| 横切 · 物料库 ↔ 资料库 | `OpsMaterials` / `OpsWizard` / `kbClient` / `src/server/kb` | **G41** Sino 工作区共用一个同名 KB；物料上传不进资料库；无替换清理 | 🚧 G41（2026-12-15，每工作区独立空 KB + 文本类物料自动入库 + sourceKey 精确替换清理；单测/集成测试绿，App 真跑未验） |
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
| **G34** | 上一轮没收尾时，新一轮照样叠上去，两轮的「看过什么」混在一起 | 🚧 进行中（2026-12-09，文档 + 契约测试已落，真跑未验） | 用户 2026-12-09：「新开一轮需要检查旧轮次是否完成，如果未完成必须询问用户是否要 drop 还是继续」。判据只能落在 `conclusion` + `blockedOn`（run 没有 status 字段）。落点：`ops-pipeline`「每一轮是一张 run」新增三路分支（补写 / 问人 / 无人值守不新开不作废）+ 「作废不是 `remove run`」；sino `CLAUDE.md` 加同一道闸。详见下方 G34 条目。 |
| **G35** | 对标爆款评论区的「需求」没列为选题来源；旧红线「评论唯一用途是找意向客户」散在 5 处 | 🚧 进行中（2026-12-09，文档 + 契约测试已落，真跑未验） | 用户 2026-12-09：「分析对标账号近期爆款内容下面的评论，分析评论中是否有需求，把需求也沉淀成新选题的参考项」。采集链路本已存在（`ops-review` 判 `howto` / `topic`，`ops-topic` 读线索），真缺口是旧红线会让 Agent 拒读评论判需求。落点：`ops-review`「自动抓评论」单点定义两种用法，其余文件改引用；`ops-topic` 来源 2 改为「评论区线索（需求）」；契约测试 2 条。详见下方 G35 条目。 |
| **G41** | Sino 工作区共用一个同名 KB；物料上传不进资料库；重传无精确替换 | 🚧 进行中（2026-12-15，每工作区独立空 KB + 文本类物料自动入库 + sourceKey 精确替换清理；单测/集成测试绿，App 真跑未验） | 用户 2026-12-15 三项决定：① 每个工作区独立空 KB ② 文本类物料上传自动写入 ③ 同来源重传精确清理替换（不留旧实体/关系）。落点：`src/server/kb/{kb-schema,kb-merge,kb-store,kb-service}.ts`、`src/server/kb-ingest.ts`、`src/server/kb-relations.ts`、`src/renderer/api/kbClient.ts`、`src/renderer/components/ops/materialKbSync.ts`、`OpsMaterials.tsx`、`OpsWizard.tsx`、`useAddWorkspace.ts`。详见下方 G41 条目。 |
| **G42** | 选题输入没有 SKU，角度落不到真实产品卖点 | 🚧 进行中（2026-12-16，专用 `skuId` 字段 + CLI + 面板已落；2026-12-17 真跑三方向全卡可行性门、零选题，卡 SKU texts 为空） | 用户 2026-12-16 要求 Agent 在选题时读取 SKU 数据用于确定要宣传内容。落点：`src-tauri/src/ops_store.rs`（`OpsTopic.sku_id` + 存在性校验 + 删除 SKU 清引用）、`src/shared/ops.ts`、`src/cli/hamuna.ts`（`--sku-id`）、`src/shared/ops-derive.ts`（`skuName`）、`OpsForms.tsx`（SKU 下拉）、`OpsCards.tsx`（卡片显示 SKU）、`agent-templates/sino/.claude/skills/ops-topic/SKILL.md`（开工先读 `ops list sku --json`、落台账写 `--sku-id` + `--note` 写卖点、不编卖点 / 不把本地路径塞 `--ref`）、`05-OPS.md`、`bundled-skills/hamuna-cli/SKILL.md`。详见下方 G42 条目。 |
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

**没落到 store 的理由**：闸门要「问人」，store 不能问；把它做成「上一轮没 conclusion 就拒建新
run」会同时误伤两种正常情况 —— 一轮扫完确实没有值得做的选题（该写结论，但历史数据里没写），
以及无人值守时唯一能走的「接着推进」。靠文档 + 契约测试拦，理由和 G27 的 `--attention` 一样：
这是调度判断，不是数据约束。

**回归护栏**：`scripts/sino-template-references.unit.test.ts` 新增 2 条断言（68 tests）。

**残留**：只做了文档闭合，没有在真台账上撞到一次「上一轮烂尾」的场景验证 Agent 会停下来问。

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

**当时的断点**：`generation-channels.md` §一 把 MCP 工具（`mcp__multimedia-creator__` 的
`agnes25_*`）写成媒体中心的兜底 —— 媒体中心没连就回落到它。这条兜底本身有三个问题：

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
