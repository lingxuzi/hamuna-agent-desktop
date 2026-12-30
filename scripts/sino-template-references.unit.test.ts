import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Sino CLAUDE.md 常驻只留索引，CLI 命令表拆到按需的 .claude/sino-cli-reference.md。
const readSinoClaude = () =>
  [
    readFileSync(join(process.cwd(), 'agent-templates/sino/CLAUDE.md'), 'utf8'),
    readFileSync(join(process.cwd(), 'agent-templates/sino/.claude/sino-cli-reference.md'), 'utf8'),
  ].join('\n');

// 05-OPS.md 常驻只留红线 + 索引，详细命令 / 表拆到按需手册；
// 断言历史口径时读两份合并文本，避免为拆文件把契约丢掉。
const OPS_MANUAL = 'agent-templates/sino/.claude/ops-ledger-manual.md';
const readOpsRules = () =>
  [
    readFileSync(join(process.cwd(), 'agent-templates/sino/.claude/rules/05-OPS.md'), 'utf8'),
    readFileSync(join(process.cwd(), OPS_MANUAL), 'utf8'),
  ].join('\n');

// 方法论是从**别的仓库**搬进来的，出处必须留在文件里。
//
// sino 的 references 正文大多来自 Easel（另一个仓库）。搬的时候漏掉出处行，
// 半年后就没法知道这段判据该跟谁同步 —— 上游改了、这边没改，两边悄悄分叉，
// 而且分叉发生在「看起来还是对的」内容上，比硬报错更难发现。
//
// 这条测试盯的就是那行出处。
//
// 只能盯「有出处行 + 出处指向一个已登记的上游」：**「源文件还在不在」这一半在这儿断不了** ——
// Easel / Beav 都不在本仓库里，本地 CI 看不见它们。源文件的存在性靠人同步时确认。
//
// SuperC（SuperC-Skill `skills/superc-benchmark` 与 `superc-cover`：留存引擎、收藏/评论分开归因、
// 250px 封面可读性；2026-12-24 起登记）。mdldm-maitian 无对标爆款拆解方法，不作为方法论上游。
// 上游目前有：Easel（运营方法论的大头）、Beav（内容制作 / 蹭热点：封面与分镜导演、
// 候选批产与排序）、MatrixMedia（各平台创作者后台的取数端点 —— 本地参考仓库
// `~/Projects/referer/MatrixMedia`）、rea-video（视频逐镜拆解与复刻 —— GitHub 公开仓库
// https://github.com/JuneYaooo/rea-video）、blogger-distiller（对标账号的三层蒸馏 ——
// GitHub 公开仓库 https://github.com/otter1101/blogger-distiller，MIT；认知层判据的出处，
// 2026-12-11 起）、用户沉淀（sino 工作区 `memory/topics/`
// 里产品拥有者给的运营规范 —— `launch-standard.md` 的出处，2026-12-11 起）、
// 随包 skill `marketing-ad-skill`（本仓库 `bundled-skills/marketing-ad-skill/`，运行期
// seed 到 `~/.hamuna/skills/marketing-ad-skill`；口播创作判据的出处，2026-12-14 起）、
// `script-writing-studio`（用户本地下载 `/home/hmcz/下载/script-writing-studio`，
// 2026-12-18 起整包迁进 `agent-templates/sino/.claude/skills/script-writing-studio/`，
// 保留原版权声明、固定开场白与全部模块；ops-produce 的 `video_aigc` 必须调用它）、
// `video-storyboard`（GitHub https://github.com/pher9527/video-storyboard-skill，MIT；
// 2026-12-19 起移植为随包 Node 脚本放进 `agent-templates/sino/.claude/skills/video-storyboard/`，
// 0.1s 分镜拆解爆款视频，结论沉淀为 `ops/templates/video/` 可复刻模板）。
// `baoyu-cover-image` / `baoyu-xhs-images`（上游 `/home/hmcz/Projects/referer/baoyu-skills`，MIT；
// 2026-12-21 起整包引入，保留原 LICENSE / VERSION；图片 backend 固定为媒体中心 `hamuna vc`，
// 封面走 cover-image、图文走 xhs-images，推翻 G132「不搬 baoyu 红线」的裁决）。
// `wallstreet-explainer`（上游 GitHub https://github.com/HeyChengC/wallstreet-explainer，MIT；
// 2026-12-28 起整包引入 `agent-templates/sino/.claude/skills/wallstreet-explainer/`，保留原
// LICENSE / VERSION `2.7.2-hamuna.1`；`video_oral` 口播讲解的渲染链路，方法论文档在
// `ops-produce/references/oral-explainer.md`）。
// `ai-coding-video`（上游 GitHub https://github.com/Chans-gh/AI-Coding-Video，MIT，v0.53.0；
// 2026-12-30 起整包引入 `agent-templates/sino/.claude/skills/ai-coding-video/`，保留原 LICENSE +
// VERSION；`video_clip` 第二引擎：356 风格库 + 本地 Kokoro 旁白 + 代码合成配乐，匹配脚本
// `ops-produce/references/match-video-style.mjs` 按选题自动选风格，`G192`）。
// **新增上游时，要么在这里登记，要么别搬** ——
// 出处行写了个没人认识的名字，半年后同样不知道跟谁同步。
//
// MatrixMedia 是**本地参考仓库**，不在本仓库里也不在 CI 上 —— 和 Easel / Beav / rea-video
// 一样，「源文件还在不在」这一半断不了。rea-video 的 taxonomy 变化只能同步时对着上游核。
// 「端点是否仍然有效」只能靠
// `ops-review/references/platform-metrics.md` 的「核实一次」现场验。

const SKILLS_ROOT = join(process.cwd(), 'agent-templates/sino/.claude/skills');

/** 出处行的形状：`> **方法论来源**：…`。 */
const PROVENANCE_LINE = /^> \*\*方法论来源\*\*：/;

/**
 * 整包引入的第三方 skill（自带 LICENSE + VERSION）的 references 是它自己的子技能文档，
 * 不是从 sino 方法论上游拆出来搬的，出处由它自己的 SKILL.md frontmatter / LICENSE 声明。
 * 给这些文件硬加 `> **方法论来源**：` 只能逼人写假出处，所以整包跳过出处检查。
 */
function isVendoredSkill(skillDir: string): boolean {
  return existsSync(join(skillDir, 'LICENSE')) && existsSync(join(skillDir, 'VERSION'));
}

function referenceFiles(): string[] {
  const files: string[] = [];
  for (const skill of readdirSync(SKILLS_ROOT, { withFileTypes: true })) {
    if (!skill.isDirectory()) continue;
    if (isVendoredSkill(join(SKILLS_ROOT, skill.name))) continue;
    const refsDir = join(SKILLS_ROOT, skill.name, 'references');
    let entries: string[];
    try {
      entries = readdirSync(refsDir);
    } catch {
      continue; // 这个 skill 没有 references 目录
    }
    for (const entry of entries) {
      if (entry.endsWith('.md')) files.push(join(refsDir, entry));
    }
  }
  return files.sort();
}

function provenanceLine(file: string): string | null {
  const line = readFileSync(file, 'utf8')
    .split('\n')
    .find((candidate) => PROVENANCE_LINE.test(candidate.trim()));
  return line ? line.trim() : null;
}

describe('sino 方法论文件的出处', () => {
  it('每个 references/*.md 都写了方法论来源', () => {
    const files = referenceFiles();
    // 非空断言：目录路径写错时下面的循环会空跑，测试会假绿。
    expect(files.length).toBeGreaterThan(0);

    const missing = files.filter((file) => provenanceLine(file) === null);
    expect(missing).toEqual([]);
  });

  it('出处指向已登记的上游（Easel / Beav / MatrixMedia / rea-video / blogger-distiller / 用户沉淀 / marketing-ad-skill / script-writing-studio / video-storyboard / baoyu-cover-image / baoyu-xhs-images / wallstreet-explainer / SuperC）—— 搬的是哪本经，得写在脸上', () => {
    for (const file of referenceFiles()) {
      const line = provenanceLine(file);
      expect(line, file).not.toBeNull();
      expect(line, file).toMatch(/Easel|Beav|MatrixMedia|rea-video|blogger-distiller|用户沉淀|marketing-ad-skill|script-writing-studio|video-storyboard|baoyu-cover-image|baoyu-xhs-images|wallstreet-explainer|SuperC/);
    }
  });

  it('搬进来的方法论文件都在这个网里', () => {
    // 钉住具体文件：glob 写错（比如 skill 目录改名）时，上面两条会一起空跑。
    const files = referenceFiles();
    for (const expected of [
      'ops-benchmark-analysis/references/viral-patterns.md',
      'ops-benchmark-analysis/references/cognitive-layer.md',
      'ops-benchmark-analysis/references/work-deconstruction.md',
      'ops-benchmark-analysis/references/cover-design.md',
      'ops-benchmark-analysis/references/copy-analysis.md',
      'ops-benchmark-analysis/references/video-decomposition.md',
      'ops-benchmark/references/account-health.md',
      'ops-direction/references/launch-standard.md',
      'ops-direction/references/cover-skeleton.md',
      'ops-direction/references/cold-start.md',
      'ops-signal/references/hot-riding.md',
      'ops-signal/references/hotlist-sources.md',
      'ops-topic/references/candidate-batch.md',
      'ops-produce/references/visual-director.md',
      'ops-produce/references/oral-explainer.md',
      'ops-review/references/platform-metrics.md',
      'ops-review/references/scoring-and-benchmarks.md',
      'ops-produce/references/model-capability-gate.md',
      'script-writing-studio/references/00-short-drama-workflow.md',
      'script-writing-studio/references/01-script-creation.md',
      'script-writing-studio/references/01b-script-drafting.md',
      'script-writing-studio/references/02-script-doctor.md',
      'script-writing-studio/references/03-dialogue-expert.md',
      'script-writing-studio/references/05-asset-library.md',
      'script-writing-studio/references/04-ai-video-storyboard.md',
      'script-writing-studio/references/06-seedance2-adapter.md',
      'script-writing-studio/references/06-seedance25-adapter.md',
      'script-writing-studio/references/06-picture-norm.md',
      'script-writing-studio/references/07-post-music-sound-design.md',
      'ops-produce/references/wechat-mp-article.md',
      'ops-publish/references/wechat-mp-publish.md',
      'ops-benchmark-analysis/references/wechat-style-distill.md',
      'ops-benchmark-analysis/references/video-template.md',
      'ops-benchmark-analysis/references/content-template.md',
      'ops-intake/references/library-parts.md',
      'ops-produce/references/writing-styles.md',
      'ops-produce/references/liveness.md',
    ]) {
      // join() 用平台分隔符：Windows 上是 `\`，写死 `/` 会让这条断言在 Windows
      // 上永远为 false（2026-12-11 实测），把「文件在不在」的守卫变成常红噪音。
      expect(files.some((file) => file.endsWith(join(expected))), expected).toBe(true);
    }
  });

  it('热榜 / 蹭热点的判据只有一份 —— 副本会让两边悄悄分叉', () => {
    // 这两份在 `ops-topic/references/` 下曾有内容完全相同的副本，而全模板没有一处
    // 引用它们（SKILL.md 明确指向 `ops-signal` 那份）。副本的危险不是占空间：改一处
    // 忘了另一处，Agent 读到哪份取决于 glob 顺序，两条互相矛盾的判据同时成立。
    const files = referenceFiles();
    for (const name of ['hot-riding.md', 'hotlist-sources.md']) {
      // 同上：分隔符用平台自己的，别写死 `/`。
      const holders = files.filter((file) => file.endsWith(join(name)));
      expect(holders, name).toHaveLength(1);
      expect(holders[0], name).toContain('ops-signal');
    }
  });

  it('HEARTBEAT.md 里提到的 references 都真的存在', () => {
    // 心跳清单会直接点名某个 reference（「榜源清单见 …」）。
    // 那个文件要是没了，Agent 读到的是一个断掉的指针 —— 它不会报错，只会照着没有的内容往下编。
    const heartbeatPath = join(process.cwd(), 'agent-templates/sino/HEARTBEAT.md');
    const body = readFileSync(heartbeatPath, 'utf8');
    const missing: string[] = [];
    for (const match of body.matchAll(/\.claude\/skills\/([\w.-]+)\/references\/([\w.-]+\.md)/g)) {
      const target = join(SKILLS_ROOT, match[1], 'references', match[2]);
      if (!existsSync(target)) missing.push(match[0]);
    }
    expect(missing).toEqual([]);
  });

  it('hotness 的口径是播放量 —— 热榜热度值不是', () => {
    // 蹭热点时最容易犯的错：把热榜上的 hot_value（平台算法分，八位数）填进 --hotness。
    // 台账里 hotness = 参考内容的播放量，填错就是往复盘口径里灌假数，且没人看得出来。
    // 口径写在两处：常驻的 05-OPS.md 和用它的 ops-topic/SKILL.md，两处都要在。
    const rules = readOpsRules();
    expect(rules).toContain('播放量');
    expect(rules).toMatch(/热榜.{0,12}热度值.{0,20}不是播放量/);

    const skillMd = readFileSync(
      join(SKILLS_ROOT, 'ops-topic/SKILL.md'),
      'utf8',
    );
    expect(skillMd).toMatch(/热榜.{0,12}热度值.{0,20}不是播放量/);
  });

  it('无人值守取数通道写死了域名和 UA —— 别让 Agent 自己猜', () => {
    // 实战事故（2026-11-21）：定时任务里判据文件没被打包进工作区，Agent 找不到
    // 端点说明，自己编了一个 `newsnow.busiyi.com`（真名是 `.world`），白跑 8 分钟。
    // 消歧只靠这一处：域名写错、UA 要求被删，都会让下一次无人值守跑空。
    const body = readFileSync(
      join(SKILLS_ROOT, 'ops-signal/references/hotlist-sources.md'),
      'utf8',
    );
    expect(body).toContain('https://newsnow.busiyi.world/api/s?id=');
    // 不带 UA 会 403（实测）。要求写在命令旁边，不能只在散文里提。
    expect(body).toMatch(/User-Agent/);
    // 少了这条，Agent 可能把热榜热度值填进 --hotness 去复盘口径里灌假数。
    expect(body).toMatch(/不(给|返回).{0,8}热度值/);
  });

  it('没有人假装「到点会自动发」', () => {
    // 没有任何东西在轮询 `scheduledAt`：没有定时器、没有订阅、面板只在 `ops:changed`
    // 刷新。发布还必须发生在**有人看得见那个页面**的时刻 —— 闸门是
    // `userWatching`（Chat 分屏在前台，或采集器被接管到板上且板子没收起），
    // 不是「是不是采集器」。无人值守的心跳 / 定时任务跑起来时屏前没人，
    // 除非用户把采集器板打开并接管那一页。
    //
    // 这两条任何一条被写反，Agent 就会排完期说「到点自动发」然后什么都不做 ——
    // 用户以为发出去了而停止跟进，等到几天后才发现一条都没发。这是最贵的那种错。
    const root = join(process.cwd(), 'agent-templates/sino');
    const publish = readFileSync(join(SKILLS_ROOT, 'ops-publish/SKILL.md'), 'utf8');
    expect(publish).toContain('scheduledAt');
    expect(publish).toMatch(/不会自己触发/);
    // 无人值守这件事必须写在文件里，否则下一个改 prompt 的人会重新把发布派给 cron。
    expect(publish).toMatch(/定时任务/);
    // 闸门的判据必须落在「有人看得见」上，不能退回「有没有面板」——
    // 后者会让采集器板上的页面永远发不出去。
    expect(publish).toMatch(/userWatching|有人看得见|有人看着/);
    expect(publish).toMatch(/采集器/);

    const schedule = readFileSync(join(SKILLS_ROOT, 'ops-schedule/SKILL.md'), 'utf8');
    expect(schedule).toMatch(/不会自己发/);
    // 「说成有个人会去发」= 承诺自动发布。这种句子只能出现在否定句里。
    for (const [name, body] of [
      ['HEARTBEAT.md', readFileSync(join(root, 'HEARTBEAT.md'), 'utf8')],
      ['CLAUDE.md', readSinoClaude()],
      ['ops-schedule', schedule],
    ] as const) {
      expect(body, name).not.toMatch(/(会|将|自动)在?到点自动发/);
    }
    // 心跳第 1 步必须先探「有没有人看得见」，再决定发不发。
    const heartbeat = readFileSync(join(root, 'HEARTBEAT.md'), 'utf8');
    expect(heartbeat).toMatch(/hamuna browser list/);
    expect(heartbeat).toMatch(/surface:/);
    expect(heartbeat).toMatch(/没人在看|nobody is watching/);
  });

  it('排期形态口径只指向 platform-profiles，不再带过期的平台表（G57）', () => {
    // 旧表说 video_clip 没通道、video_aigc 只有抖音、text_only 七个平台都收，
    // 与 2026-12-19 拍板的固定形态（抖音/快手/视频号/B站只做视频，小红书/公众号只做
    // image_text，知乎 text_only/image_text）直接打架。排期按旧表放行，到发布页才发现
    // 平台不收这种形态，一轮白做。倾向来自冷启动逐平台 grilling（G53），不能另立一套口径。
    const schedule = readFileSync(join(SKILLS_ROOT, 'ops-schedule/SKILL.md'), 'utf8');
    expect(schedule).toContain('platform-profiles.md');
    expect(schedule).toContain('hamuna platforms <id> --json');
    expect(schedule).toContain('各平台内容形式倾向');
    expect(schedule).not.toMatch(/目前只有抖音/);
    expect(schedule).not.toMatch(/video_clip` 已经没有制作通道/);
    expect(schedule).not.toMatch(/\| `image_text` \| `image-text` \| 除知乎外的六个 \|/);
  });

  it('公众号 HTML 分支挂在 image_text，不在 text_only 下（G57）', () => {
    // wechat-mp 只做 image_text；分支挂在 text_only 会让模型按文字分支找公众号排版，
    // 或把公众号稿写成纯文字再做图文，链路自相矛盾。image_only 已删，三段按顺序分段断言。
    const skill = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    const imageText = skill.slice(skill.indexOf('### `image_text`'), skill.indexOf('### `text_only`'));
    const textOnly = skill.slice(skill.indexOf('### `text_only`'), skill.indexOf('### `video_aigc`'));
    expect(imageText).toContain('wechat-mp-article.md');
    expect(imageText).toContain('wechat_html.mjs');
    expect(textOnly).not.toContain('wechat-mp');
  });

  it('视觉导演守住 sino 的两条硬约束 —— 不推画幅、不锁模型', () => {
    // 从 Beav 搬封面/分镜方法论时，最容易连它的实现假设一起搬：
    // (1) 按平台给默认画幅（小红书 3:4 / 抖音 9:16）。sino 的画幅**只有** formAspect 一个来源，
    //     从平台推等于猜错一次就废掉一笔钱。
    // (2) 把视频路由写死到具体模型。sino 只允许用用户已启用的工具。
    // 这两条被写反，产物会「看起来能跑」，但绕过了 form 授权和工具门。
    const body = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/references/visual-director.md'),
      'utf8',
    );
    expect(body).toMatch(/画幅[^\n]*只认 `formAspect`/);
    expect(body).toMatch(/不给任何平台默认值/);
    expect(body).toMatch(/不锁模型|只用用户已启用的工具/);
  });

  it('视频仍然有一道「先看拼图再花钱」的门', () => {
    // Beav 的 video-director 把「出分镜拼图」放在付费生成之前。删掉这道门，
    // 就会变成「先花一整条视频的钱，再发现构图不对」。
    const body = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(body).toMatch(/预览硬门/);
    expect(body).toMatch(/分镜拼图/);
    expect(body).toMatch(/capabilities\.params\.duration\.max/);
  });

  it('爆款卡片必须同时写「可借」和「不可借」—— 只写可借等于教人照搬', () => {
    // Beav 的「形式迁移理解」要求写清「原作者主体不能带走」。一条清单只写「可借」，
    // 读的人会以为整套都能照搬，结果抄了他的题材、抄不动他的粉丝盘子。
    // 这两行任何一行被删，卡片就退化成「抄这个」的许可。
    const body = readFileSync(
      join(SKILLS_ROOT, 'ops-benchmark-analysis/references/work-deconstruction.md'),
      'utf8',
    );
    expect(body).toContain('可借：');
    expect(body).toContain('不可借：');
  });

  it('账号体检只写「疑似」，且不新开规则、不进台账', () => {
    // 平台不通知限流，公开页只能推断。写成事实就是在替平台下判决；
    // 记进台账则会让一轮观察伪装成一条长期结论（还会触发 30 天保鲜期）。
    const body = readFileSync(
      join(SKILLS_ROOT, 'ops-benchmark/references/account-health.md'),
      'utf8',
    );
    expect(body).toMatch(/只能说「疑似」|只写「疑似」/);
    expect(body).toMatch(/不要新开一条 `ops add rule`/);
    expect(body).toMatch(/不进台账/);
  });

  it('认知层有判据、落台账、不新开集合 —— 三条都不许被「精简」掉', () => {
    // 认知层是 2026-12-11 从 blogger-distiller 搬进来的：它答的是「他相信什么」，
    // 策略层（viral-patterns）与内容层（work-deconstruction）都答不了这件事。
    // 缺了它，拆解只剩「他做了什么」，学动作学不到爆款诀窍。
    const body = readFileSync(
      join(SKILLS_ROOT, 'ops-benchmark-analysis/references/cognitive-layer.md'),
      'utf8',
    );
    // 四件套齐全 —— 少一件这层就退化成「他是个爱写反转的人」这种废话。
    for (const part of ['核心信念', '观点张力', '思维模式', '价值立场', '创作禁区']) {
      expect(body, part).toContain(part);
    }
    // 复现门槛：一条信念只有 1 条作品支撑时，不许当成信念落库 ——
    // 那是「他相信长期主义」这类不可反驳句的入口。
    expect(body).toMatch(/≥2 条不同作品复现/);
    expect(body).toMatch(/不许降格成「疑似信念」/);
    // 观点张力是这一层最值钱的部分：完全自洽 = 太假了。
    expect(body).toMatch(/矛盾不是 Bug/);
    // 自检四条防 AI 编造 —— 拆认知层最容易出的错就是编一套听起来很像的信念。
    expect(body).toMatch(/不能编造 TA 从未表达过的观点/);
    expect(body).toMatch(/不能把通用写作建议包装成/);
    // 落点只有 `ops add rule`，不许新开集合（同一句结论的第二个版本必然分叉）。
    expect(body).toMatch(/全部落 `hamuna ops add rule --source benchmark`/);
    expect(body).toMatch(/不新开集合/);
    expect(body).not.toMatch(/ops add (persona|mindset)/);
    // 评论文字不进这一层 —— 自己作品的评论只复盘，对标评论只找获客线索。
    expect(body).toMatch(/评论一个字都不进/);
    // 视频口播优先于 desc：抖音视频 desc 只有 1–3 句，观点在音频里。
    expect(body).toMatch(/口播逐字稿是这一层的首选原料/);
    expect(body).toMatch(/media transcribe/);

    // SKILL.md 是入口：只写在 references 里，扫榜时可能根本没翻到。
    const skill = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/SKILL.md'), 'utf8');
    expect(skill).toContain('references/cognitive-layer.md');
    expect(skill).toMatch(/他相信什么/);
    // 视频逐镜拆解那一节已经在下载原片，认知层的口播原料就在那儿 ——
    // 不许让 Agent 为了认知层单独再跑一轮采集。
    expect(skill).toMatch(/不单独跑一轮/);
  });

  it('爆款门槛从设置读，且与「什么内容会爆」的倍数判据分开', () => {
    // 门槛是**用户在这个工作区定的绝对下限**。写死在这里 = 用户在面板上改了
    // 门槛，采集还是按旧数跑，而面板上看不出任何异常。
    const skill = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/SKILL.md'), 'utf8');
    expect(skill).toMatch(/hamuna ops settings --json/);
    expect(skill).toMatch(/viralThreshold/);
    // 门槛只管「哪些作品进池」，倍数仍判「什么内容会爆」。两者混成一条，
    // 相对倍数的口径就废了（G12 定的「近期/爆款判据只有一份」）。
    expect(skill).toMatch(/门槛只管.*哪些作品进池/);
    expect(skill).toMatch(/相对倍数/);
    // 门槛是三个下限且「要填的都达到」：写成任一达标就放行，等于「评论够多
    // 就算爆款」—— 一条 20 评论的日常作品照样进池。
    expect(skill).toMatch(/要填的都达到才算爆款/);
    // 读不到的数字不许填 0：0 与「平台没给」在判断爆款时是相反的两件事。
    expect(skill).toMatch(/读不到就不填|绝不拿别的数顶替/);
    // 天然键：同一条作品反复扫只合并，不重复堆。
    expect(skill).toMatch(/天然键是 `?\(platform, workUrl\)`?/);
    expect(skill).toMatch(/--sampled-at/);
  });

  it('文案分析有判据，且不抄原句', () => {
    // 文案分析是四组可对比的形态（标题公式 / 开头句式 / 正文分段 / 结尾引导），
    // 不是「写得好」这种形容词 —— 后者下一轮没法用。
    const body = readFileSync(
      join(SKILLS_ROOT, 'ops-benchmark-analysis/references/copy-analysis.md'),
      'utf8',
    );
    for (const group of ['标题公式', '开头句式', '正文分段', '结尾引导']) {
      expect(body, group).toContain(group);
    }
    // 抄整段原文 = 存了别人的文本，不是分析。
    expect(body).toMatch(/不抄原句|不抄他的原句/);
    // 结论要能落进 hit 的两个字段，不新开集合。
    expect(body).toMatch(/hit\.copyAnalysis/);
    expect(body).toMatch(/不单开集合/);
    // SKILL.md 是入口：只写在 references 里，扫榜时可能根本没翻到。
    const skill = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/SKILL.md'), 'utf8');
    expect(skill).toContain('references/copy-analysis.md');
    expect(skill).toMatch(/hamuna ops add hit/);
  });


  it('公众号风格蒸馏：先参考再升格、单篇低置信度、不抄原文', () => {
    // 用户 2026-12-18 拍板：蒸馏出的排版只作当篇参考，升格为账号固定主题必须用户确认；
    // 文字风格同账号 3 篇起才落 rule，单篇只算低置信度参考。
    const body = readFileSync(
      join(SKILLS_ROOT, 'ops-benchmark-analysis/references/wechat-style-distill.md'),
      'utf8',
    );
    expect(body).toMatch(/先参考再升格/);
    expect(body).toMatch(/不改 `wechat_html\.mjs` 的 `THEMES`|不改默认主题/);
    expect(body).toMatch(/≥3 篇/);
    expect(body).toMatch(/不抄原文|不复制整段原句/);
    expect(body).toMatch(/不凭标题猜内容|读不到.*不.*编/);
    // 转换器必须真有 `--style` 入口，且只收白名单 token。
    const script = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/references/wechat_html.mjs'),
      'utf8',
    );
    expect(script).toMatch(/--style/);
    expect(script).toMatch(/sanitizeTokens/);
    expect(script).toMatch(/未知排版 token/);
    // 探针只读采集，不落台账、不写数据。
    const probe = readFileSync(
      join(SKILLS_ROOT, 'ops-benchmark-analysis/references/wechat_style_probe.js'),
      'utf8',
    );
    expect(probe).toMatch(/getComputedStyle/);
    expect(probe).not.toMatch(/fetch\(|XMLHttpRequest|localStorage\.setItem/);
    // SKILL.md 是入口：单篇链接必须能从入口找到蒸馏规范。
    const skill = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/SKILL.md'), 'utf8');
    expect(skill).toContain('references/wechat-style-distill.md');
    expect(skill).toMatch(/单篇公众号/);
  });

  it('候选批产的排序不把榜位冒充播放量', () => {
    // Beav 的综合分是「热度 60% + 关联度 40%」，它的热度来自有热度数值的数据源。
    // sino 的热榜只给标题和榜位，--hotness 的口径是参考内容的播放量。
    // 一旦有人把榜位换算成数填进 --hotness，复盘口径就被灌了假数，且看不出来。
    const body = readFileSync(
      join(SKILLS_ROOT, 'ops-topic/references/candidate-batch.md'),
      'utf8',
    );
    expect(body).toMatch(/不许填进 `--hotness`/);
    // 2026-12-24 精确化：禁拿评论做爆款归因 / 进 rules；评论区反复出现的具体问题摘录
    // （自己作品评论区也算）可作需求门证据 / comment_demand_insight 候选（须具体摘录 + 意图类型）。
    // 对标 / 公开评论还可作获客线索。需求**验证**另走公开渠道。
    expect(body).toMatch(/自己作品评论区/);
    expect(body).toMatch(/不拿做爆款归因/);
    expect(body).toMatch(/公开评论可用于获客线索/);
    expect(body).toMatch(/作需求门证据 \/ `comment_demand_insight` 候选/);
    expect(body).toMatch(/需求\*\*验证\*\*/);
    expect(body).toMatch(/平台内外都可以取证/);
  });

  it('选题先归并低相关方向，再逐方向搜痛点', () => {
    // 2026-12-09 定稿的顺序：热点 + 对标 → 2–3 个低相关方向 → 每个方向单独搜痛点 →
    // 评分 → top1。颠倒成「先列题目再补需求证据」时，搜索只会变成替已选题写的辩护词。
    const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
    expect(topic).toMatch(/写 5–10 条原始候选进 `memory\/topic-backlog\.md` → 归并出 2–3 个低相关方向 → 每个方向单独做痛点搜索 → 过五道硬门 → 七维加权打分 → 自我批判 → 选出 Top 3（自动运营 Top 1）/);
    expect(topic).toMatch(/方向之间相关性要低/);
    expect(topic).toMatch(/人群处境或\s+痛点不同|人群处境或痛点不同/);
    const batch = readFileSync(
      join(SKILLS_ROOT, 'ops-topic/references/candidate-batch.md'),
      'utf8',
    );
    expect(batch).toMatch(/方向之间为什么必须低相关/);
  });

  it('不存在的东西不许被写成「有」—— 定时任务与 CLI flag 两处', () => {
    // 两类幻觉，形状相同：文档对着一个**不存在的东西**说话，Agent 照着做就是空转。
    //
    // (1) `sino-hotspot-topic` 定时任务：曾有文档写「热点选题搬进了这个定时任务」，
    //     而全仓库零命中。`ops-topic` 于是「等一个永远不会来的简报」。
    // (2) `--competitor`：CLI 的 OPS_FIELDS.topic 里没有这个 flag，写了会被静默丢弃
    //     （不报错、不落库），对标信息在选题这一步丢掉。
    const root = join(process.cwd(), 'agent-templates/sino');
    const offenders: string[] = [];
    for (const skill of readdirSync(SKILLS_ROOT, { withFileTypes: true })) {
      if (!skill.isDirectory()) continue;
      const targets = [join(SKILLS_ROOT, skill.name, 'SKILL.md')];
      const refsDir = join(SKILLS_ROOT, skill.name, 'references');
      try {
        for (const entry of readdirSync(refsDir)) {
          if (entry.endsWith('.md')) targets.push(join(refsDir, entry));
        }
      } catch { /* 没有 references 目录 */ }
      for (const target of targets) {
        let body: string;
        try {
          body = readFileSync(target, 'utf8');
        } catch {
          continue;
        }
        if (/sino-hotspot-topic/.test(body)) offenders.push(`${target}: sino-hotspot-topic`);
        // 只在**可复制的命令块**里查 `--competitor`：散文里写「没有这个 flag，
        // 写了会被丢弃」是正确写法，把那种警告也判违规只会逼人删掉警告。
        for (const block of body.matchAll(/```(?:bash|sh)?\n([\s\S]*?)```/g)) {
          if (/--competitor\b/.test(block[1])) offenders.push(`${target}: --competitor`);
        }
      }
    }
    expect(offenders).toEqual([]);
    // 反向断言：模板里真有一个 cron 配置的话，这条测试会看不见 —— `PRESET_TEMPLATES`
    // 目前只带 heartbeat，没有任务定义。等哪天加了，这里要一起改。
    expect(readFileSync(join(process.cwd(), 'src/shared/config-types.ts'), 'utf8'))
      .not.toMatch(/sino-hotspot-topic/);
    void root;
  });

  it('选题的三个新硬约束真的落在 SKILL.md 上，且和 CLI 一致', () => {
    // 三处都是「别的文档指过来，但这里没有」的断指针，修法是让断言钉在落点上：
    const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');

    // (a) 一次最多 3 个方向 —— candidate-batch.md 和 hotlist-sources.md 都写着
    //     「硬约束在 SKILL.md」，这里必须真有。2026-12-09 起候选的单位是方向（痛点不重复）。
    expect(topic).toMatch(/一次最多 3 个方向/);
    // (b) 自我批判：排完总分再过自我批判，交互推 Top 3、自动运营取 Top 1（2026-12-24 迁移 Beav 七维）。
    expect(topic).toMatch(/自我批判/);
    expect(topic).toMatch(/交互式：推 Top 3/);
    // (c) --angle 必须落库：ops-signal 算出了角度，ops-topic 不落就等于丢了。
    expect(topic).toMatch(/--angle/);

    // (d) --source 的取值必须就是 Rust 枚举那四个，多写一个就是被 store 拒。
    const rust = readFileSync(join(process.cwd(), 'src-tauri/src/ops_store.rs'), 'utf8');
    const enumBody = rust.match(/pub enum OpsTopicSource \{([\s\S]*?)\n\}/)?.[1] ?? '';
    expect(enumBody).not.toBe('');
    const rustSources = [...enumBody.matchAll(/^\s{4}([A-Z]\w*),/gm)]
      .map((m) => m[1].toLowerCase())
      .sort();
    expect(rustSources).toEqual(['benchmark', 'hotspot', 'manual', 'reflection']);
    // SKILL.md 那句 `--source` 说明里，四个值都得在。
    const sourceLine = topic.split('\n').find((line) => line.includes('`--source`')) ?? '';
    for (const source of rustSources) expect(sourceLine, source).toContain(source);
    // 曾经写错的三个值不许回来。
    for (const ghost of ['system', 'clue', 'evolution']) {
      expect(sourceLine, ghost).not.toMatch(new RegExp(`\`${ghost}\``));
    }
  });

  it('关联度是打分维度，不是门 —— 门版会把跨赛道大热点在打分前扔掉', () => {
    // 2026-12-02 实战：扫六榜 249 条，「中餐申遗成功」（抖音 #36 / 头条 #3）是唯一真机会，
    // 被旧的四档门当成「中餐宏观、关联度低」毙掉 —— 毙的理由是「标题读起来不像饮食」，
    // 不是任何一条真判据。门把判断力压成二值，人只好拿无关线索去填。
    // 现在：关联度 0–10 打分 + 综合分 0.6×热度 + 0.4×关联度，只有合规还有否决权。
    const riding = readFileSync(join(SKILLS_ROOT, 'ops-signal/references/hot-riding.md'), 'utf8');
    expect(riding).toMatch(/关联度 = 排序维度，不是门/);
    expect(riding).toMatch(/0\.6 × 热度分 \+ 0\.4 × 关联度分/);
    // 四档门（高 / 中 / 低 / 无）不许作为「判据表」回来 —— 它只允许出现在复盘那段历史里。
    expect(riding).not.toMatch(/^\| 关联度 \| 判据 \|/m);
    // SKILL.md 的硬门表也必须同步：关联度不许再占一行。
    // 2026-12-19 起硬门是五道：第 5 道「连载挂钩」（G56）。关联度仍不许占一行 ——
    // 需求门问的是「有没有证据证明有人在等」，和「这条热点跟我们像不像」不是一回事。
    const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
    expect(topic).toMatch(/五道硬门/);
    expect(topic).not.toMatch(/四道硬门|三道硬门/);
    expect(topic).toMatch(/需求门：先证明有人在等这条内容/);
    // 2026-12-19 拍板：平台证据可以用，站外证据也可以。
    expect(topic).toMatch(/平台证据可以用，站外证据也可以/);
    expect(topic).toMatch(/至少一条仍须是用户原话/);
    expect(topic).not.toMatch(/证据不取自目标发布平台/);
    expect(topic).toMatch(/关联度不是门，是排序维度/);
  });

  it('同事件多条先并成一条再算分 —— 不合并会让一个事件占两个名额、各自被稀释', () => {
    // 2026-12-02 实测：抖音 #5「让世界见识到中餐的厉害」与 #37「祝贺中餐申遗成功」是同一件事。
    // 不合并时两条各算各的，其中一条掉到第 5 名 —— 事件本身反而排不上去。
    const riding = readFileSync(join(SKILLS_ROOT, 'ops-signal/references/hot-riding.md'), 'utf8');
    expect(riding).toMatch(/先把同一件事的多条并成一条，再算分/);
    expect(riding).toMatch(/合并后取\*\*它出现的最佳榜位\*\*/);
    // 2026-12-02 第二轮：热度分引入 hot_value，但**只在同榜内**归一。四张榜的量纲不同
    // （抖音 #1/#49 = 1.6 倍、头条 = 134 倍），跨榜放同一个分母等于让抖音每条白拿高分。
    // 这两条断言钉的是「量级分不许跨榜」这个不变量，不是某句措辞。
    expect(riding).toMatch(/只在同榜内算/);
    expect(riding).toMatch(/拿热度分说「头条那条更热」仍然是错的/);
  });

  it('全量喂给模型，不许关键词预筛 —— 预筛掉的那条往往才是唯一机会', () => {
    // 2026-12-02 翻车：先按「标题读起来像不像饮食」筛一遍，把抖音 #36 的「中餐申遗成功」
    // 筛掉了，而它是那一轮唯一能出具体选题的。全量喂进去正是让这一步不可能出错。
    const src = readFileSync(join(SKILLS_ROOT, 'ops-signal/references/hotlist-sources.md'), 'utf8');
    expect(src).toMatch(/全量喂给模型/);
    expect(src).toMatch(/不要用关键词先筛再读/);
    // 算法归代码、判断归模型 —— 让模型自己算热度分，它会把中游位次说成 S 级。
    expect(src).toMatch(/热度分由代码按榜位算/);
    expect(src).toMatch(/同事件合并|mergedFrom/);
    // S KILL.md 也要带上，只写在 references 里扫榜时可能根本翻不到。
    const signal = readFileSync(join(SKILLS_ROOT, 'ops-signal/SKILL.md'), 'utf8');
    expect(signal).toMatch(/全量喂给模型/);
    expect(signal).toMatch(/热度分由代码算，模型只打关联度/);
  });

  it('模型输出必须两层：seen 全看见，candidates 才挑要做的', () => {
    // 实测（2026-12-02，149 条）：只给一个 candidates 列表时，模型把体育娱乐零关联题直接丢了
    // （前 10 漏 6 条）—— 那是筛子；同时给每个候选都编了 angle，包括关联度 1 分的体育新闻 ——
    // 那是凑数。两个毛病同源：没分开「看见」和「要做」。拆成两层后校验 0 error。
    const src = readFileSync(join(SKILLS_ROOT, 'ops-signal/references/hotlist-sources.md'), 'utf8');
    expect(src).toMatch(/"seen":/);
    expect(src).toMatch(/"candidates":/);
    expect(src).toMatch(/`seen` \*\*一条都不能漏\*\*/);
    expect(src).toMatch(/只能从 `seen` 里挑 `relevanceScore ≥ 4`/);
    // 零关联的短理由必须被接受 —— 逼它凑字数会凑出编造的理由。
    expect(src).toMatch(/「体育话题，零关联」这种六个字的判断 —— \*\*这是合格的\*\*/);
  });

  it('72 小时不挂在硬门上 —— 它是分类规则，不是第二个可行性门', () => {
    // 历史事故：hot-riding.md 写「生命周期接到四道硬门第 3 条（超过 72 小时）」，
    // 而第 3 条实际是「可行性」。照做会拿「素材够不够」去卡「热点新不新」。
    // 现在它是分类规则：超过 72 小时改判常青题（--source manual），不毙掉。
    const body = readFileSync(join(SKILLS_ROOT, 'ops-signal/references/hot-riding.md'), 'utf8');
    expect(body).toMatch(/72 小时不是硬门/);
    expect(body).toMatch(/--source/);
    // 阶段边界只写一次：SKILL.md 不许再写 1–3 天那套旧口径。
    const signal = readFileSync(join(SKILLS_ROOT, 'ops-signal/SKILL.md'), 'utf8');
    expect(signal).not.toMatch(/衰退期（1–3 天）/);
    expect(signal).toMatch(/衰退期（24–72 小时）/);
  });

  it('简报不落盘 —— 存下来的榜会被当成今天的榜', () => {
    // 曾经的写法是「等定时任务产出的简报」，任务不存在；改成落盘又会留下另一坑：
    // 三天前的简报看起来和今天的榜一模一样，拿它选题产出的是一条过期选题。
    const signal = readFileSync(join(SKILLS_ROOT, 'ops-signal/SKILL.md'), 'utf8');
    expect(signal).toMatch(/简报不落盘/);
    const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
    expect(topic).toMatch(/没有定时任务替你扫/);
    expect(topic).not.toMatch(/等定时任务产出/);
  });

  it('CLAUDE.md 的 skills 树和磁盘上的目录一一对应', () => {
    // 目录树是 Agent 的「这里有什么」清单。少列一个 skill，等于那一段的能力在
    // 主 prompt 里不存在 —— 想改对标的 Agent 不会去翻 ops-benchmark-analysis。
    // 多列一个，则是点向一个不存在的目录。
    const body = readSinoClaude();
    // 树只取 skills 那一段：再往下是 `ops/` 和 `memory/` 两棵别的树，里面的
    // `materials/`、`assets/`、`refs/` 长得跟 skill 目录一模一样 —— 不截断就会
    // 把它们当成 skill，测试永远红。
    const lines = body.split('\n');
    const start = lines.findIndex((line) => line.includes('.claude/skills/'));
    const tree: string[] = [];
    for (let i = start; i < lines.length; i++) {
      // 顶格的树项（`├── ` / `└── `）= 上一棵树到头了。
      if (i > start && /^[├└]── /.test(lines[i])) break;
      tree.push(lines[i]);
    }
    // 树里最后一项用 `└──`，其余用 `├──` —— 只匹配前者会漏掉最后一个 skill。
    // skill 名不限定 `ops-` 前缀：`aigc-video` 这类被别的 skill 调用的
    // 能力也是 skill，漏列等于那一段的能力在主 prompt 里不存在。
    const listed = new Set(
      [...tree.join('\n').matchAll(/^│\s+[├└]── ([\w-]+)\//gm)].map((m) => m[1]),
    );
    const onDisk = new Set(
      readdirSync(SKILLS_ROOT, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name),
    );
    expect([...listed].sort()).toEqual([...onDisk].sort());
  });

  it('script-writing-studio 是 video_aigc 必调 skill —— 旧 AIGC 视频路由已下线', () => {
    const studio = join(SKILLS_ROOT, 'script-writing-studio/SKILL.md');
    expect(existsSync(studio)).toBe(true);
    const body = readFileSync(studio, 'utf8');
    // 入口 workflow 与 01–07 专科模块都必须从 SKILL.md 路由得到。
    for (const ref of [
      'references/00-short-drama-workflow.md',
      'references/02-script-doctor.md',
      'references/03-dialogue-expert.md',
      'references/05-asset-library.md',
      'references/04-ai-video-storyboard.md',
      'references/06-seedance2-adapter.md',
      'references/06-seedance25-adapter.md',
      'references/07-post-music-sound-design.md',
    ]) {
      expect(body, ref).toContain(ref);
    }
    const produce = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(produce).toContain('../script-writing-studio/SKILL.md');
    expect(produce).toContain('../script-writing-studio/references/00-short-drama-workflow.md');
    expect(produce).toMatch(/必须调用/);
    expect(produce).toMatch(/不许跳过/);
    expect(produce).toContain('script.md');
    expect(produce).toContain('direction.md');
    // 风格名不进 plan（schema 不许加字段），它体现在每段 prompt 的锚点里。
    expect(produce).toMatch(/风格名不另立 plan 字段/);
    expect(produce).toContain('ops list hit');
    expect(produce).toContain('style');
    const bm = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/SKILL.md'), 'utf8');
    expect(bm).toContain('--style');
    for (const style of ['talking-head', 'alien-science', 'ancient-absurd', 'brainhole', 'other']) {
      expect(bm, style).toContain(style);
    }
    const ops = readOpsRules();
    expect(ops).toContain('--style');
    // 旧三套技能已删，模板里不许再留指针。
    for (const dead of ['aigc-video', 'creative-aigc', 'omniailab-ai-director']) {
      expect(existsSync(join(SKILLS_ROOT, dead)), dead).toBe(false);
      expect(produce, dead).not.toContain(dead);
      expect(bm, dead).not.toContain(dead);
      expect(ops, dead).not.toContain(dead);
    }
  });

  it('video-storyboard 随包移植 + 爆款拆解沉淀为耐久可复刻模板，下游能消费', () => {
    // 用户 2026-12-19 要求引入 video-storyboard 拆对标爆款，并把结论变成可复刻模板。
    // 关键约束：不能要求用户装 Python/Pillow/openpyxl；模板必须脱离 7 天 TTL 的拆解包，
    // 否则学到的结构一周后就没了；下游（topic / produce）必须真的读它，否则模板是死文件。
    const dir = join(SKILLS_ROOT, 'video-storyboard');
    for (const file of ['LICENSE', 'VERSION', 'SKILL.md', 'scripts/video_storyboard.mjs']) {
      expect(existsSync(join(dir, file)), file).toBe(true);
    }
    const skill = readFileSync(join(dir, 'SKILL.md'), 'utf8');
    expect(skill).toContain('video_storyboard.mjs analyze');
    expect(skill).toContain('video_storyboard.mjs frame');
    expect(skill).toContain('video_storyboard.mjs validate');
    expect(skill).toContain('video_storyboard.mjs export');
    expect(skill).toMatch(/0\.1\s*秒/);
    expect(skill).toContain('HAMUNA_FFMPEG_PATH');
    expect(skill).not.toMatch(/^\s*python3? /m);
    const script = readFileSync(join(dir, 'scripts/video_storyboard.mjs'), 'utf8');
    expect(script).toContain('HAMUNA_FFMPEG_PATH');
    expect(script).toMatch(/function resolveSharp/);
    expect(script).toMatch(/0\.1/);
    expect(script).toMatch(/只支持 --format md/);

    const dissection = readFileSync(
      join(SKILLS_ROOT, 'ops-benchmark-analysis/references/video-decomposition.md'),
      'utf8',
    );
    expect(dissection).toContain('video-storyboard');
    expect(dissection).toContain('storyboard.csv');
    expect(dissection).toContain('ops/templates/video/');
    const template = readFileSync(
      join(SKILLS_ROOT, 'ops-benchmark-analysis/references/video-template.md'),
      'utf8',
    );
    expect(template).toContain('ops/templates/video/<platform>-<workId>.md');
    expect(template).toContain('VT-<platform>-<workId>');
    expect(template).toContain('变量槽');
    expect(template).toContain('换皮边界');
    expect(template).toContain('[待核对]');
    const bm = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/SKILL.md'), 'utf8');
    expect(bm).toContain('video-storyboard');
    expect(bm).toContain('ops/templates/video/');
    expect(bm).toMatch(/不在.*7 天 TTL|不受.*TTL/);

    const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
    expect(topic).toContain('ops/templates/video/');
    expect(topic).toContain('VT-<platform>-<workId>');
    expect(topic).toMatch(/--note/);
    const produce = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(produce).toContain('ops/templates/video/VT-*.md');
    expect(produce).toContain('direction.md');
    expect(produce).toContain('styleRationale');
    const pipeline = readFileSync(join(SKILLS_ROOT, 'ops-pipeline/SKILL.md'), 'utf8');
    expect(pipeline).toMatch(/ops\/templates\/video\/` 不在清理范围/);
  });

  it('短剧 workflow 对齐单集口径：开场白 / 版权声明 / 时长×6字/秒 / 子 Agent 写剧本', () => {
    const workflow = readFileSync(
      join(SKILLS_ROOT, 'script-writing-studio/references/00-short-drama-workflow.md'),
      'utf8',
    );
    // 固定开场白与版权声明必须保留。
    expect(workflow).toContain('朋友，准备好开启咱们的爆款短剧之旅了吗？告诉我，你脑子里现在有什么好玩的故事灵感？');
    expect(workflow).toContain('朋友，我们今天想搞个什么样的故事？是战神归来，还是萌宝助攻？或者你心里有啥模糊的想法，说出来，我们一起盘盘！');
    expect(workflow).toContain('版权声明：本 Skill 为原创开发，请认准正版，谨防盗版。');
    // 2026-12-19 按最新版 story_brainstorm 改为单集口径：字数按目标时长动态算，不再固定 450–550。
    expect(workflow).toContain('目标时长秒数×6字/秒');
    expect(workflow).toContain('单集内必须至少有三个爽点或反转');
    expect(workflow).toContain('结尾以完整故事收束，不设计“欲罢不能”的结尾钩子');
    expect(workflow).toContain('前三秒仍必须有反常识、反套路');
    expect(workflow).toContain('不铺垫、强冲突、快节奏');
    expect(workflow).toContain('爽点');
    expect(workflow).toContain('反转');
    expect(workflow).toContain('钩子');
    expect(workflow).toContain('人物小传');
    expect(workflow).toContain('故事梗概');
    expect(workflow).not.toMatch(/450[–-]550\s*字/);
    // 选定脑洞 / 确认大纲后必须启用子 Agent 写单集剧本，主上下文只 brief 与验收。
    expect(workflow).toContain('必须启用子 Agent（Task / Subagent）写单集剧本');
    expect(workflow).toContain('整个单集由一个子 Agent 任务统稿');
    expect(workflow).toContain('不要把整篇剧本贴回主对话');
    expect(workflow).toContain('ops/assets/<assetId>/script.md');
    // 带货 / 种草：先拿产品资料，按 01c 默认「最后 3 秒带货」（每约 5 秒反转、行格式剧本）。
    // 2026-12-28 对齐上游 script-studio：旧「特点—场景—痛点映射 / 卖点与剧情融合说明」已删。
    expect(workflow).toContain('必须要求用户提供产品资料或产品图');
    expect(workflow).toContain('每约 5 秒一个意想不到的反转');
    expect(workflow).toContain('最后约 3 秒才由角色口播核实过的卖点');
    expect(workflow).toContain('剧本按行格式');
    // 两种运行模式：对话模式保留开场白/反问；sino 无人值守跳过开场白、不卡在等人回答。
    expect(workflow).toContain('对话模式');
    expect(workflow).toContain('sino 流水线');
    expect(workflow).toContain('跳过开场白');
    expect(workflow).toContain('预览硬门');
    // 入口层不是第二套能力：定完脑洞/剧本后必须回到 02→03→05→04→06→07 专科模块。
    for (const mod of ['02-script-doctor.md', '03-dialogue-expert.md', '05-asset-library.md', '04-ai-video-storyboard.md', '06-seedance2-adapter.md', '07-post-music-sound-design.md']) {
      expect(workflow, mod).toContain(mod);
    }
    const body = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/SKILL.md'), 'utf8');
    expect(body).toContain('版权声明：本 Skill 为原创开发，请认准正版，谨防盗版。');
    expect(body).toContain('00-short-drama-workflow.md');
  });

  it('分镜前读默认视频模型能力：能力门归 ops-produce，sino 端到端模式由 studio 按能力门执行生成', () => {
    const gate = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/references/model-capability-gate.md'),
      'utf8',
    );
    for (const token of [
      'hamuna vc status --json',
      'hamuna vc models --kind video --json',
      'videoModel === null',
      '最严交集',
      'capabilities.refs.image',
      'params.duration',
      'prompt.max_length',
      'prompt_format',
      'hamuna media concat',
      'direction.md',
    ]) {
      expect(gate, token).toContain(token);
    }
    const workflow = readFileSync(
      join(SKILLS_ROOT, 'script-writing-studio/references/00-short-drama-workflow.md'),
      'utf8',
    );
    expect(workflow).toContain('../ops-produce/references/model-capability-gate.md');
    expect(workflow).toContain('hamuna vc status --json');
    expect(workflow).toContain('hamuna vc models --kind video --json');
    expect(workflow).toContain('prompt_format');
    expect(workflow).toContain('hamuna media concat');
    expect(workflow).toContain('estimatedDurationSec');
    expect(workflow).toContain('formAspect');
    expect(workflow).not.toContain('aspectRatio');
    expect(workflow).toContain('图 N：<角色>');
    expect(workflow).toContain('generation-channels.md');
    expect(workflow).toContain('final.mp4');
    expect(workflow).toContain('hamuna vc i2i|t2i');
    expect(workflow).toContain('对白总字数「目标时长秒数 × 6 字/秒」是');
    // 带货 / 种草单集：先要产品资料，6 字/秒口径，高密度对白，前三秒三要素，每约 5 秒反转。
    // 2026-12-28 对齐上游 script-studio：旧「开头 3 秒…反常识强钩子」与「商品优势先行」已换成三要素与最后 3 秒带货。
    for (const token of [
      '带货 / 种草单集',
      '先要产品资料再设计',
      '高密度对白',
      '前三秒三要素',
      '每约 5 秒一个意想不到的反转',
      '最后约 3 秒',
    ]) {
      expect(workflow, token).toContain(token);
    }
    const produce = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(produce).toContain('model-capability-gate.md');
    expect(produce).toContain('hamuna vc status --json');
    expect(produce).toContain('hamuna vc models --kind video --json');
    for (const rel of ['visual-director.md', 'generation-channels.md']) {
      const text = readFileSync(join(SKILLS_ROOT, 'ops-produce/references', rel), 'utf8');
      expect(text, rel).toContain('model-capability-gate.md');
      expect(text, rel).not.toMatch(/creative-aigc/);
    }
  });

  it('带货片先确认商品事实再调 skill —— 卖点只在最后 3 秒口播', () => {
    // 2026-12-28 对齐上游 script-studio 默认「最后 3 秒带货」：不再要求把卖点长进前文剧情 / 场景元素。
    const produce = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(produce).toContain('商品事实先行');
    expect(produce).toContain('不再要求把卖点长进前文剧情');
    expect(produce).toContain('FAB');
    expect(produce).toContain('copy-frameworks.md');
    expect(produce).toContain('brief-');
    expect(produce).toMatch(/停下来问人|停下问人/);
    expect(produce).toMatch(/无人值守/);
    expect(produce).toContain('缺卖点事实来源');
    expect(produce).toContain('memory/YYYY-MM-DD.md');
    // FAB 的定义不许被抄进模板 —— 判据只有一份。
    expect(produce).not.toMatch(/Feature 特性/);
    expect(produce).not.toMatch(/Benefit 利益/);
    // 顺序：商品事实先行在必调 skill 之前。
    expect(produce.indexOf('商品事实先行')).toBeLessThan(produce.indexOf('必须调用'));
  });

  it('合规规则只有一份 —— 两份会分叉成「制作时放行、发布时拦下」', () => {
    // 原来合规规则只在 `ops-publish/references/publish-gates.md` §二。位置的问题不是
    // 重复，是**顺序**：脚本在 `ops-produce` 写成，一路跑到发布前才审 —— 违规脚本已经
    // 花完整条视频的钱。抽出来之后 `publish-gates` 只能指向它，不许自己再写一套。
    const gatePath = join(SKILLS_ROOT, 'ops-produce/references/compliance-gate.md');
    expect(existsSync(gatePath)).toBe(true);
    const gate = readFileSync(gatePath, 'utf8');
    // 具体规则得真在这份里（判定词是规则的证据，删掉就只剩一个标题）。
    expect(gate).toMatch(/绝对化用语/);
    expect(gate).toMatch(/导流外站/);
    expect(gate).toMatch(/诱导互动/);

    const publishGates = readFileSync(
      join(SKILLS_ROOT, 'ops-publish/references/publish-gates.md'),
      'utf8',
    );
    expect(publishGates).toContain('compliance-gate.md');
    // 副本的判据：这条规则如果两份都有，改一份另一份就静默过期。
    expect(publishGates).not.toMatch(/导流外站/);
    expect(publishGates).not.toMatch(/诱导互动/);
  });

  it('合规关跑在花钱之前，且自改循环有上限', () => {
    // 没有上限的自改会烧 token，而且越改越像在规避审查 —— 比原样违规更糟。
    // 没有「在 plan 阶段就跑」则等于这条关白抽。
    const skill = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(skill).toMatch(/合规关跑两次/);
    expect(skill).toMatch(/plan 确认前/);
    expect(skill).toMatch(/最多 3 轮/);

    const gate = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/references/compliance-gate.md'),
      'utf8',
    );
    // 到上限后的兜底选项，缺一个 Agent 就会自己发明第四个（通常是"降级发布"）。
    // 换形态只限平台允许的形态之间（G62 删掉了跨形态 video_aigc → image_text）。
    for (const escape of ['放弃这条选题', '换形态', '人工改写后重跑']) {
      expect(gate, escape).toContain(escape);
    }
    // 「删掉不过的项假装通过」是最隐蔽的失败形状，必须明文禁掉。
    expect(gate).toMatch(/不许把不过的项删掉/);
  });

  it('视频生成的工具链路写清了，且不锁模型名', () => {
    // 原来的第 4 步只写「确认后再生成」，没说拿什么生成、真实物料怎么进去 ——
    // 与本轮目标（必须结合资产库真实资产）断在这里。
    const skill = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(skill).toMatch(/generation-channels\.md/);

    const channels = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/references/generation-channels.md'),
      'utf8',
    );
    // 参考图必须真的传进去，不能只在 prompt 里描写 —— 这是"结合真实资产"的落点。
    expect(channels).toMatch(/参考图必须真的传进去/);
    // 不许自己换形态：用户以为拿到视频、实际拿到图文，比直接失败更坏。
    // 换形态也只在同平台允许的形态之间，视频平台不能降成图文（G62 / G63）。
    expect(channels).toContain('换形态不能自己定');
    expect(channels).toContain('跨平台的固定形态之间不能降级');
    expect(channels).not.toContain('退回 `image_text`');
    // 素材 id 与路径不能混：传路径进去，后端按「素材不存在」拒，报错长得像
    // 「模型不支持参考图」，接着就会被误判成「只能文生视频」。
    expect(channels).toMatch(/路径和 id 不能混/);
  });

  it('生成通道按商业性定，MCP 兜底整条删掉', () => {
    // 曾经有三条路并存：媒体中心（默认）、MCP 工具（媒体中心没连时兜底）、代码渲染（按题材）。
    // 前两条的后果是静默的：计费口径分裂（MCP 的费用跑到面板看不见的地方）、产物落点
    // 不同（`$VC download --out ops/assets/` 那条规则不成立）。
    //
    // 现在只剩两条通道，判据是**内容是不是商业内容**，不是「哪条顺手」：
    // 带货片要真实产品画面，代码渲染交不出；反过来媒体中心按张按秒扣积分，做纯知识
    // 内容既贵又画不像。这条测试钉住这个判据和它的两条硬约束。
    const channels = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/references/generation-channels.md'),
      'utf8',
    );
    // (1) 兜底整条删掉 —— 任何一处「回落到 MCP」都会把计费口径重新劈开。
    expect(channels).not.toMatch(/回落到 MCP/);
    // (2) 判据落在商业性上，且说清为什么不是偏好问题（侵权 + 成本）。
    expect(channels).toMatch(/先判形态，视频再判商业性/);
    expect(channels).toMatch(/这条内容是不是商业内容/);
    expect(channels).toMatch(/带货片要的是真实产品画面/);
    // 代码渲染的许可证是 MIT —— 旧的 CC-BY-NC 门禁不许再被写回来。
    expect(channels).toMatch(/huashu-art-motion 是 \*\*MIT\*\*/);
    expect(channels).not.toMatch(/CC-BY-NC/);
    // (3) 未连接时停下报人，不换通道。
    expect(channels).toMatch(/媒体中心没连就停，不要换通道/);
    // (4) 两条通道各自的硬约束：商业只走媒体中心、非商业只走 huashu-art-motion，互为禁区。
    expect(channels).toMatch(/商业视频只能走媒体中心/);
    expect(channels).toMatch(/非商业视频只能走 huashu-art-motion/);
    // (5) form 与商业性冲突时停下报人，不许自己改形态、也不许硬按 form 走。
    expect(channels).toMatch(/停下报人/);
    expect(channels).toMatch(/不要硬按 `form` 走/);
    // (6) 图片和视频用不同的子命令，不是同一个动词加开关：要带产品图就必须走
    //     图生那档（图片 `i2i`、视频 `omni`）。选错档不会报错，只是参考图被忽略，
    //     产物是「按提示词凭空画的」，看着能交差。
    expect(channels).toMatch(/图片是 `i2i`/);
    expect(channels).toMatch(/视频是 `omni`/);
    // (7) 图片和视频的模型列表 / 参数名不通用 —— 照抄会静默取默认值。
    expect(channels).toMatch(/图片和视频各看各的/);

    // skill 正文也得收口，否则 Agent 只看 SKILL.md 就分叉了。
    const skill = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(skill).not.toMatch(/MCP\s*\n?\s*生成工具/);
    expect(skill).toMatch(/`video_aigc` 是商业内容的通道/);

    // 项目 CLAUDE.md 里同一句话也要收口，不然主 prompt 每轮教一次旧规则。
    const claude = readSinoClaude();
    expect(claude).not.toMatch(/回落到会话里的 `mcp__\*` 生成工具/);
    expect(claude).toMatch(/通道先看形态，视频再按商业性分/);
    // 它只出视频 —— 少了这条，Agent 会拿「非商业」当理由把图文也塞给它。
    expect(claude).toMatch(/它只出视频/);

    // 生图也扣积分 —— 旧口径「图文一分钱不花在生成上」会让 Agent 不看余额就开做。
    const rules = readOpsRules();
    expect(rules).not.toMatch(/一分钱不花在生成上/);
    expect(rules).toMatch(/封面和配图照样计费/);
  });

  it('制作的两处收尾有人写 —— 素材 id 有出处、选题能走到 produced', () => {
    // 这两条都是「文档在，动作没人做」的断链：
    //
    // (a) 素材记录。skill 里一直只写 `ops update asset <id>`，而那个 id 从来没人
    //     产出 —— Agent 拿到派工第一步就没有落点。现在面板开工时建好并在派工
    //     消息里带 id，skill 必须说清这一点，否则 Agent 会自己 `ops add asset`
    //     再建一条，面板上挂两条同一选题的成品。
    // (b) 选题状态。做完只把素材置 ready、不把选题置 produced，主控每轮扫到
    //     `planned` 就重新派工 —— 同一条选题被反复做，钱也反复花。
    const skill = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(skill).toMatch(/素材记录由面板/);
    expect(skill).toMatch(/ops add asset/);
    expect(skill).toMatch(/--status produced/);
    expect(skill).toMatch(/两条都要写/);
  });

  it('开工入口在 planned 上也给 —— 只能点一次就是卡死', () => {
    // 面板的「开工」原来只在 status === 'idea' 时出现。开工写的是 planned，
    // 于是一次没跑完的开工（Agent 崩了 / 形态选错）就再也没有入口回到那里，
    // 那条选题永远停在 planned。这不是 UI 细节，是唯一能把 planned 推下去的按钮。
    const cards = readFileSync(
      join(process.cwd(), 'src/renderer/components/ops/OpsCards.tsx'),
      'utf8',
    );
    expect(cards).toMatch(/row\.status === 'idea' \|\| row\.status === 'planned'/);
  });

  it('video-canvas 的调用契约写死在最容易错的几处', () => {
    // 这个通道是 HTTP，没有工具描述可以现场读 —— Agent 只能照文档写 curl。
    // 这几处一旦写松，产物就悄悄错，而且错得很像成功：
    //
    // (1) `input.images[]` 要的是**上传后拿到的素材 id**，不是 `ops/materials/` 的路径。
    //     塞路径进去后端按「参考素材不存在」拒掉，而 Agent 会读成「模型不支持参考图」，
    //     接着降级成文生视频 —— 产品就画歪了，正好违反这条流水线的初衷。
    // (2) `Idempotency-Key` 必填，且同一个键重发返回同一个任务。用随机数当键 = 每次重试
    //     都新建一条任务、再冻结一次积分。平台不报错，账单会说话。
    // (3) 拼接走 `hamuna media concat`（随包 ffmpeg）。文档必须点名这个动词 ——
    //     只写「拆成多个任务」不写怎么接起来，Agent 会把一堆单镜文件当成「拼好的
    //     成片」交上去；反过来，继续写「没有拼接能力」会让它在拿到 N 个文件后就停下，
    //     差一步出成片。
    //
    // 另外「默认出带音画成片」是**错的**：生成接口不单独说音轨，模型也不一定出，
    // 而 `media concat` 只接片段自带的音轨，没有把外部音轨混进 mp4 的动词 ——
    // 那句承诺谁也兑现不了。
    const channels = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/references/generation-channels.md'),
      'utf8',
    );
    expect(channels).toMatch(/素材 id/);
    expect(channels).toMatch(/Idempotency-Key/);
    expect(channels).toMatch(/同一个键重发|同一个键重复提交/);
    // 拼接动词要写明，且把「会拒」的两条（宽高比 / 音轨全有全无）一起写出来 ——
    // 只给命令不给约束，Agent 拼一次被拒后才回头重生成，那批积分白烧。
    // 2026-12-20 G68 裁决：音轨统一「全有」—— 默认全部带音轨（agnes 自带 / seedance 传
    // generate_audio=true），不再允许「全无」这一档（旧文把「都走 agnes」错归为全无）。
    expect(channels).toMatch(/hamuna media concat/);
    expect(channels).toMatch(/宽高比必须一致/);
    expect(channels).toMatch(/音轨统一全有/);
    // 通道靠 `hamuna vc` 收口，不是文档里一段段 curl：解析 JSON 要 jq，Windows 默认没有，
    // 而红线是不依赖用户系统装的运行时。文档里留裸 curl 示例，Agent 就会照着抄。
    // 2026-12-13 之前这里是附带脚本 `video-canvas.mjs` 直连平台 API —— 那条旁路
    // 绕过了 Sidecar，产出 4 个视频在媒体中心一条记录都没有。唯一入口必须是 CLI。
    expect(channels).not.toMatch(/\| *jq /);
    expect(channels).toMatch(/hamuna vc/);
    expect(channels).not.toMatch(/video-canvas\.mjs/);
    // 提示词走文件：多行 / 含引号的 prompt 塞 argv 会被嚼坏，而报错长得像模型拒收。
    expect(channels).toMatch(/--prompt-file/);
    // --key 不给会退回时间戳 = 每次重试新建任务再扣一次费。
    expect(channels).toMatch(/--key/);
    // 直连脚本已下线；如果有人把它加回来，这条就红 —— 生成必须过 Sidecar 的
    // 参考图硬闸与凭据单持有者。
    const script = join(SKILLS_ROOT, 'ops-produce/references/video-canvas.mjs');
    expect(existsSync(script)).toBe(false);
    // 音轨只能按实际报，不许默认承诺。`media concat` 只让每段自带的音轨跟着拼，
    // 文档必须说清「没有混音动词」，否则 Agent 会以为拼完就能补一条 TTS 口播进去。
    const skill = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(skill).not.toMatch(/默认出带音画成片/);
    expect(skill).toMatch(/没有.*混进 mp4|合不进 mp4/);
    expect(channels).toMatch(/没有通道能合进 mp4/);
    // 凭据归 App 管：Agent 自己造一个 baseUrl / 账号就是对着一个不存在的通道空转。
    expect(channels).toMatch(/凭据不落在工作区|凭据归 App 管/);
    // (4) 参数只认 `open: true` 的。后端对 `open: false` 的参数静默取默认值 ——
    //     不报错、不提示，于是「我传了画幅」和「没传」在产物上完全一样，
    //     而 Agent 会以为画面比例是自己定的。
    expect(channels).toMatch(/open: true/);
    // (5) `outputs[].url` 可能是相对路径 `/files/...`。直接 `fetch(url)` 在 Node 里
    //     抛 Failed to parse URL，Agent 会误判成「产物没生成」。
    expect(channels).toMatch(/相对路径/);
    // 数字参数转换 / `--image` 可重复 / 幂等键截断原先钉在直连脚本的源码形状上，
    // 脚本退役后这些行为由 `src/cli/hamuna.unit.test.ts` 的 vc 段与 sidecar 承担 ——
    // 这里只负责把「脚本不许回来」钉死（见上面 existsSync 那条）。
  });

  it('video-canvas 凭据归 App，CLI 只借 Bearer，直连脚本不许回来', () => {
    // 上一版：文档教 Agent 从工作区 `.config/video-canvas.json` 走完整 OAuth 七步并自己
    // refresh。这在那时是对的，但它有一个死穴 —— 平台每次 refresh 都轮换 token、旧的
    // 立即撤销，于是 App 的 Global Sidecar 和脚本各持一把、各自 refresh，每小时互相
    // 撤销对方刚拿到的那一把，表现为「跑着跑着突然要求重新授权」，且看不出是谁干的。
    //
    // 现在的契约：凭据只有 App 一个持有者（`mcp_oauth_state.json`），CLI 每次向
    // Sidecar 要一份已经可用的 Bearer，**没有 refresh 能力**。这条测试把
    // 两件事钉死：文档必须这么教；直连脚本（曾绕过 Sidecar，4 个视频没留任何平台
    // 记录）不许再出现在模板里。
    const channels = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/references/generation-channels.md'),
      'utf8',
    );
    // 凭据在 App，不在工作区。
    expect(channels).not.toMatch(/\.config\/video-canvas\.json/);
    expect(channels).toMatch(/mcp_oauth_state\.json/);
    // CLI 取令牌的唯一入口。
    expect(channels).toMatch(/hamuna vc token/);
    // 连接 / 换账号在设置页，Agent 不碰。
    expect(channels).toMatch(/设置 → 生成通道/);
    // 不许教人自己走 OAuth 拿 refresh token。
    expect(channels).not.toMatch(/grant_type=authorization_code/);
    expect(channels).not.toMatch(/refresh token 会轮换/);
    // 不打印令牌。
    expect(channels).toMatch(/不要打印 token/);

    // 直连脚本已下线：唯一入口是 `hamuna vc`。哪一版把脚本加回来，这里就红。
    const script = join(SKILLS_ROOT, 'ops-produce/references/video-canvas.mjs');
    expect(existsSync(script)).toBe(false);
  });

  it('video_clip 有真通道 —— 走 huashu-art-motion，不再写「做不了」', () => {
    // 这一档曾经被硬关掉：整条链路里没有任何剪辑能力，文档写着能做、面板给得出
    // 选项，Agent 走到「剪」那一步必然断，然后自己编一个替代。关掉是对的。
    //
    // 现在随 App 带了 huashu-art-motion。它收两种活：有真实素材就满幅用素材
    // （Vox 调查桌），没有就纯代码渲染 —— 后者很关键，早先的写法把这一档钉死在
    // 「必须有档案素材」，于是「科普：为什么天是蓝的」这类选题在台账里无家可归
    // （video_aigc 是商业通道不能走）。
    //
    // 这条测试钉住三处一致：skill 写了怎么做、rules 认这一档、面板给得出选项。
    // 任何一处退回去（比如把面板选项删了、或文档又写「暂不支持」），这里就红。
    const skill = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(skill).not.toMatch(/`video_clip` 现在做不了/);
    expect(skill).not.toMatch(/`video_clip`.*暂不支持/);
    expect(skill).toMatch(/`video_clip` 走 huashu-art-motion/);
    expect(skill).toMatch(/Vox/);
    // 两种活都要写出来：有档案剪档案，没有就纯代码渲染。
    expect(skill).toMatch(/\| `video_clip` \| 非商业视频/);
    expect(skill).toMatch(/纯代码渲染/);
    // plan schema 里要有它 —— 没有 schema 就等于「不给它写 plan」。
    // materialRef 必须可选：纯代码渲染的片子没有档案素材可填。
    expect(skill).toMatch(/\*\*`video_clip`\*\*：`grammar`/);
    expect(skill).toMatch(/materialRef\?/);
    // 不许自己换档：缺素材报人，不改成 video_aigc。
    expect(skill).toMatch(/不要自己改成 `video_aigc`|不要拿生成画面顶替/);

    const rules = readOpsRules();
    expect(rules).not.toMatch(/`video_clip`.*不可用/);
    expect(rules).toMatch(/`video_clip` \| 视频：非商业内容/);

    // 面板侧：选项表是真正的出口，只断言文案不够。
    const forms = readFileSync(
      join(process.cwd(), 'src/renderer/components/ops/OpsForms.tsx'),
      'utf8',
    );
    const options = forms.match(/const FORM_OPTIONS[^=]*=\s*\[([\s\S]*?)\]/)?.[1] ?? '';
    expect(options).not.toBe('');
    expect(options).toContain('video_clip');
    // 视频档要问画幅 —— render.py 的 --width/--height 就是从这里映射的。
    const aspectForms = forms.match(/const FORM_NEEDS_ASPECT[^=]*=\s*\[([\s\S]*?)\]/)?.[1] ?? '';
    expect(aspectForms).toContain('video_clip');
  });

  it('video_oral 有真通道 —— wallstreet-explainer 真人口播模式，无真人口播视频用媒体中心生成', () => {
    const skill = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(skill).toMatch(/`video_oral` 走 wallstreet-explainer/);
    expect(skill).toMatch(/\| `video_oral` \| 非商业口播讲解/);
    expect(skill).toMatch(/\*\*`video_oral`\*\*：`hostSource`/);
    expect(skill).toContain('oral-explainer.md');
    expect(skill).toContain('host_timeline.py');
    expect(skill).toContain('不换回 `video_aigc` / `video_clip`');

    const channels = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/references/generation-channels.md'),
      'utf8',
    );
    expect(channels).toContain('### 0.4 video_oral → wallstreet-explainer 真人口播模式');
    expect(channels).toMatch(/`video_oral` \| \*\*wallstreet-explainer 真人口播模式/);
    expect(channels).toContain('## 一、通道只有三条，没有第四条');

    const oral = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/references/oral-explainer.md'),
      'utf8',
    );
    expect(oral).toContain('wallstreet-explainer');
    expect(oral).toContain('hostSource');
    expect(oral).toContain('hamuna media concat');
    expect(oral).toContain('host_timeline.py');
    expect(oral).toContain('mix.py');
    // 口播必须建在合适场景里，不能是模型默认的白底影棚；头肩两侧留空给画布挂东西
    expect(oral).toContain('场景锚点');
    expect(oral).toContain('纯白背景');
    expect(oral).toContain('头肩两侧');
    expect(oral).toContain('首帧');
    expect(skill).toContain('场景锚点');
    expect(skill).toContain('首帧');
    expect(channels).toContain('场景锚点');

    const forms = readFileSync(
      join(process.cwd(), 'src/renderer/components/ops/OpsForms.tsx'),
      'utf8',
    );
    const options = forms.match(/const FORM_OPTIONS[^=]*=\s*\[([\s\S]*?)\]/)?.[1] ?? '';
    expect(options).toContain('video_oral');
    const aspectForms = forms.match(/const FORM_NEEDS_ASPECT[^=]*=\s*\[([\s\S]*?)\]/)?.[1] ?? '';
    expect(aspectForms).toContain('video_oral');
  });

  it('通道路由表按商业性分流，画幅只从 formAspect 映射', () => {
    // 判据是**内容是不是商业内容**，不是「哪条工具顺手」。曾经按「讲清楚一件事」
    // 这类题材分流，而 `form` 又另说一套，两套判据打架时 Agent 会拿 `video_aigc`
    // 走代码渲染，产出一支风格完全不同的片子。
    //
    // 现在的契约：`form` 和商业性必须对得上（`video_aigc`↔商业、`video_clip`↔非商业），
    // 对不上就停下报人 —— 既不许自己改形态，也不许硬按 `form` 走。
    const channels = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/references/generation-channels.md'),
      'utf8',
    );
    expect(channels).toMatch(/## 〇、先判形态，视频再判商业性/);
    // 路由表里四个 form 都在（image_only 已删除，见 G57）。
    expect(channels).toMatch(/`image_text` \|/);
    expect(channels).toMatch(/`text_only`/);
    expect(channels).toMatch(/`video_aigc`/);
    expect(channels).toMatch(/`video_clip`/);
    // form 与商业性的映射写死，冲突时的动作写死。
    expect(channels).toMatch(/`video_aigc` \| \*\*媒体中心视频/);
    expect(channels).toMatch(/`video_clip` \| \*\*huashu-art-motion/);
    // 画幅映射三档齐全，且明说只认 formAspect。
    expect(channels).toMatch(/`9:16` \| `1080` × `1920`/);
    expect(channels).toMatch(/`1:1` \| `1080` × `1080`/);
    expect(channels).toMatch(/`16:9` \| `1920` × `1080`/);
    expect(channels).toMatch(/画幅只从 `topic\.formAspect` 映射/);
    // 商业性没有机械约束（台账没有这个字段），不许写成「已强制」。
    expect(channels).toMatch(/没有机械约束/);
    expect(channels).not.toMatch(/已强制/);
    // 研究配方不是实做档、要出现人就要 AI 生帧 —— 这两条是选画风时的真实边界。
    expect(channels).toMatch(/研究配方不是实做档/);
    expect(channels).toMatch(/要出现人就要 AI 生帧/);
    // 语法选型表在 §0.3，讲解类先选语法再挑画风。
    expect(channels).toMatch(/### 0\.3 选题 → 语法 \/ 画风/);
    expect(channels).toMatch(/`y1 Kurzgesagt`/);
  });

  it('画风自己定：不问人，研究配方默认禁用，不自创方向', () => {
    // 需求原话：「以后不需要问用户，Agent 自己判断」。
    //
    // 改回「挑两三个给人选」会静默地让无人值守整条链停在选题之后 —— 定时任务里
    // 没人回答，会话一直等，台账上那条素材永远停在 draft。三种失败形状分别钉住：
    // (a) 又把选择推给用户；(b) 研究配方被当成实做卡随便用，多场景成片崩；
    // (c) 清单里没有就自己造一个方向，绕过 huashu 的三方向硬门。
    const channels = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/references/generation-channels.md'),
      'utf8',
    );
    expect(channels).toMatch(/### 0\.3 选题 → 语法 \/ 画风（自己定，不问人）/);
    expect(channels).toMatch(/画风由我自己定/);
    expect(channels).not.toMatch(/挑两三个贴题的给人选/);
    // 研究配方默认不用，启用要写两处理由 —— 不是「优先选实做卡」那种软约束。
    expect(channels).toMatch(/\*\*研究配方（38–55）默认不用。\*\*/);
    expect(channels).toMatch(/实做卡全部打不到题材时才允许启用/);
    expect(channels).toMatch(/styleRationale/);
    // 只从既有清单选，新方向要停 —— 三方向硬门在自动链里没法跑。
    expect(channels).toMatch(/不发明新的风格方向/);
    expect(channels).toMatch(/停下报人，说明题材/);

    const skill = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(skill).toMatch(/\*\*不问人\*\*/);
    expect(skill).toMatch(/`styleRationale`/);
    // plan 里的字段名是 grammar / styleCard，写 `style` 等于指一个不存在的字段。
    expect(skill).not.toMatch(/写进 plan 的 `style`。/);
  });

  it('图文版式自己定：三个方向在内部走完，不给人选（G145 起由 baoyu-xhs-images 选型）', () => {
    // 同一个失败模式换了一层：图文的三方向门原版要把三个范式的封面并排给用户挑，
    // 无人值守时照样卡在制作前。G145 换到 baoyu-xhs-images 选型后，这条契约照旧：
    // 只出一个选中方案，候选在内部比较，不问人。
    const channels = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/references/generation-channels.md'),
      'utf8',
    );
    expect(channels).toMatch(/\*\*三个方向在内部走完，不给人选\*\*/);
    expect(channels).toMatch(/候选必须落在不同气质/);
    // 理由要落到 plan 里，否则下一轮看不到为什么选它。
    expect(channels).toMatch(/写进 plan 的 `paradigm`/);
    expect(channels).toMatch(/styleRationale/);

    const skill = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(skill).toMatch(/三个方向在内部想完、自己挑一个/);
    expect(skill).not.toMatch(/按设计三方向门先出三个方向给人选/);
    expect(skill).toMatch(/`paradigm`/);
    expect(skill).toMatch(/baoyu-xhs-images/);
  });

  it('封面走 baoyu-cover-image，图片 backend 固定媒体中心，raster-only 且禁止位图改字', () => {
    // 用户原话（2026-12-21）：「封面设计走 baoyu-cover-image」。推翻 G132 的
    // 「文字不进模型 / HTML 叠字」裁决：封面是图片模型出的 raster 位图，文字由模型画，
    // 真值逐字取 copy.md；错字不许用 ImageMagick/Pillow/Canvas/HTML/OCR 改位图（skill 的
    // ⛔ No bitmap text patching），改 prompt 重生成并换新 --key 保留旧候选。
    const channels = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/references/generation-channels.md'),
      'utf8',
    );
    expect(channels).toMatch(/### 3\.8 封面设计：走 `baoyu-cover-image`/);
    expect(channels).toMatch(/raster-only/i);
    expect(channels).toMatch(/No bitmap text patching/);
    expect(channels).toMatch(/prompts\/cover-<画幅>\.md/);
    expect(channels).toMatch(/--quick --aspect/);
    expect(channels).toMatch(/copy\.md/);
    expect(channels).toMatch(/换新 `--key`/);
    expect(channels).toMatch(/wechat-mp/);
    // backend 只能是媒体中心，不能回落到 skill 自带的 Codex/Cursor 生成器。
    expect(channels).toMatch(/Image Generation Tools 在 sino 固定为媒体中心 `hamuna vc`/);

    // 视觉导演那一节要给同一套做法，不然两个文件各说一套。
    const director = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/references/visual-director.md'),
      'utf8',
    );
    expect(director).toMatch(/走 `baoyu-cover-image`，图片 backend 走媒体中心/);
    expect(director).toMatch(/No bitmap text patching/);
    expect(director).toMatch(/baoyu-cover-image` skill/);

    // cover-text.mjs 仍留在磁盘上（旧脚本，不再被封面 SOP 引用），且不写死 px。
    const scriptPath = join(SKILLS_ROOT, 'ops-produce/references/cover-text.mjs');
    expect(existsSync(scriptPath)).toBe(true);
    const script = readFileSync(scriptPath, 'utf8');
    expect(script).toMatch(/shortSide \* 0\.065/);
    // 描边跟字色同色、只是把字形撑粗 —— 这正是 `isLightColor` 在判的东西。
    expect(script).toMatch(/isLightColor/);
  });

  it('图文走 baoyu-xhs-images，backend 固定媒体中心，不出「正常 AI 图」', () => {
    const channels = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/references/generation-channels.md'),
      'utf8',
    );
    expect(channels).toMatch(/`image_text` \| \*\*图文卡片走 `baoyu-xhs-images`（§3\.9）\*\*/);
    expect(channels).toMatch(/### 3\.9 图文：走 `baoyu-xhs-images`/);
    expect(channels).toMatch(/Image Generation Tools 在 sino 固定为媒体中心 `hamuna vc`/);
    expect(channels).toMatch(/--yes/);
    expect(channels).toMatch(/--ref/);
    expect(channels).toMatch(/prompts\/NN-\{type\}-\{slug\}\.md/);
    expect(channels).toMatch(/No bitmap text patching/);
    expect(channels).toMatch(/换新 `--key`/);
    // 画布必须由 formAspect 定，三档都要出现（skill 默认 3:4，写死就会出一批比例错的图）。
    for (const dim of ['1080 × 1920', '1080 × 1080', '1920 × 1080']) {
      expect(channels, dim).toContain(dim);
    }
    // 有真实物料就带参考图 i2i；没有才 t2i 并写明「无真实物料，AIGC 补底图」。
    expect(channels).toMatch(/有真实物料就/);
    expect(channels).toMatch(/AIGC 补底图/);
    expect(channels).toMatch(/不许把生成画面说成实拍/);
    // 需要真实视频时必须给拍摄方法，而不是硬做图文。
    expect(channels).toMatch(/给出拍摄方法/);
  });

  it('xhs_render.mjs 的画布由 HTML 决定，长卷才用 --width', () => {
    // 上一版把 1242×1660 写死在脚本里（照搬 Python 版）。ops 的画幅是三档，
    // 写死 3:4 就只能出 3:4 —— 而画幅是人定的授权，不是脚本的默认值。
    const scriptPath = join(
      process.cwd(),
      'bundled-skills/huashu-design/scripts/xhs_render.mjs',
    );
    expect(existsSync(scriptPath)).toBe(true);
    const script = readFileSync(scriptPath, 'utf8');
    // 单张不再有写死的 W / H 常量。
    expect(script).not.toMatch(/^const W = 1242;/m);
    expect(script).not.toMatch(/^const H = 1660;/m);
    // 字号底线按画布宽等比换算，不是写死 42。
    expect(script).toMatch(/BASE_W/);
    // 长卷分页宽可覆盖。
    expect(script).toMatch(/--width/);
    // 它必须能从媒体运行时找到 playwright-core —— 那是「零新增依赖」的全部依据。
    expect(script).toMatch(/MEDIA_RUNTIME_HOME/);
    expect(script).toMatch(/playwright-core/);
  });

  it('路线图在版本库里，且状态词表只有三种', () => {
    // 这份文件曾是 `specs/prd/` 下的一份 gitignored 草稿。规则写着「自动运营开发
    // 必须参考它」，而它不进版本库 —— 换个 clone 这条规则就指向空气，而且没有任何
    // 东西会报错。挪到 docs/ 之后，这条测试守住两件事：
    // (1) 它还在被追踪的位置上（被挪回 ignored 目录 / 被删，这里就红）；
    // (2) 进度表只用三种状态词。出现「基本完成」这类就说明有人在模糊进度，
    //     下一个人读到的「做完了没」会是错的。
    const roadmap = join(process.cwd(), 'docs/sino-pipeline-gaps.md');
    expect(existsSync(roadmap)).toBe(true);
    const body = readFileSync(roadmap, 'utf8');
    expect(body).toMatch(/✅ 已闭合/);
    expect(body).toMatch(/⬜ 未开始/);
    // 模糊措辞不许出现在**进度表的状态列**里。只扫表格行 —— 规则正文要能写
    // 「不写『基本完成』这类话」，拿全文管道会把这条规则本身判成违规。
    const statusRows = body.split('\n').filter((line) => /^\|\s*\*\*[A-Z]\d|\|\s*[0-9]\./.test(line));
    expect(statusRows.length).toBeGreaterThan(5);
    expect(statusRows.filter((line) => /基本完成|大部分完成|差不多了/.test(line))).toEqual([]);
    // 根 CLAUDE.md 必须把「先读它」写成硬规则，否则这份文件只是又一份文档。
    const claude = readFileSync(join(process.cwd(), 'CLAUDE.md'), 'utf8');
    expect(claude).toContain('docs/sino-pipeline-gaps.md');
    expect(claude).toMatch(/唯一路线图/);
  });

  it('run 存采样快照，不存阶段 —— 阶段从子项反推', () => {
    // 两件事必须一起钉：少一件，这个实体就会慢慢长回「状态机 + 简报库」。
    //
    // (1) **不存 stage。** 阶段是 `topic.runId` 反指算出来的派生值。存了就是第二份
    //     真相：删一条选题 / 把选题改挂到另一轮，run 上那个字段不会跟着变。
    // (2) **快照不是简报库（与 H5 的调和）。** H5 说热点简报不落盘 —— 热榜几分钟
    //     一刷，存下来的简报下一轮看起来和今天一样。run 的 sources 存在的理由是
    //     「证明我当时看到的是这个」，所以它带 `sampledAt` 且不参与跨轮复用；
    //     要是有人把它当简报缓存，H5 那个故障会原样回来。
    const ops = readFileSync(join(process.cwd(), 'src/shared/ops.ts'), 'utf8');
    const runBody = ops.slice(ops.indexOf('export interface OpsRun {'));
    const runInterface = runBody.slice(0, runBody.indexOf('\n}'));

    expect(runInterface).toMatch(/sampledAt/);
    expect(runInterface).toMatch(/sources:\s*OpsRunSource\[\]/);
    expect(runInterface).not.toMatch(/\bstage\b|\bstatus\b/);
    // 产出靠反指：run 里不许出现 topic id 列表。
    expect(runInterface).not.toMatch(/topicIds|topics:/);

    const derive = readFileSync(join(process.cwd(), 'src/shared/ops-derive.ts'), 'utf8');
    expect(derive).toMatch(/export function deriveRunView/);
    expect(derive).toMatch(/topic\.runId !== run\.id/);

    // 路线图里这条结论必须有落点，否则半年后又得从头推一遍。
    const roadmap = readFileSync(join(process.cwd(), 'docs/sino-pipeline-gaps.md'), 'utf8');
    expect(roadmap).toMatch(/G16/);
    expect(roadmap).toMatch(/不存 `stage` 字段/);
  });

  it('发布必须选 BGM 和话题 —— 缺一个就是静音 / 无标签发出去了', () => {
    // 用户原话（2026-12-04）：「抖音发布图文可以添加背景音乐，发布时要选择一个合适的音乐、话题」。
    // 这两件事的共同点：**发出去之后补不了**（改稿 = 删稿重发），所以必须在发布动作里，
    // 不能只在合规关里当「风险判断」。BGM 尤其容易漏 —— 抖音图文不选音乐就是静音发出。
    const publish = readFileSync(join(SKILLS_ROOT, 'ops-publish/references/publish-douyin.md'), 'utf8');
    expect(publish).toMatch(/背景音乐/);
    // 必须点名「平台自带曲库」并禁掉外部下载：外部音乐是版权高危 + 平台单独限流。
    expect(publish).toMatch(/平台自带曲库/);
    expect(publish).toMatch(/不要下载外部音乐/);
    // 选完要回读确认 —— 没确认就点发布等于静音发出去，而且查不出来。
    expect(publish).toMatch(/没确认选上[\s\S]{0,40}静音/);
    // 用户 2026-12-10 拍板：「图文必须加」。曲库挑不出贴的就换分类再挑，
    // 不存在「宁可不加」这条退路 —— 那句旧兜底会让 agent 遇到难挑的题材时直接静音发。
    expect(publish).toMatch(/换分类继续找，不许静音发/);
    expect(publish).not.toMatch(/宁可不加/);
    // 话题写进简介正文，个数按平台上限。
    expect(publish).toMatch(/topicMaxCount/);
    // 完整性关在主流程里，必须把 BGM 列进去，否则前面写了也只是一段散文。
    const publishSkill = readFileSync(join(SKILLS_ROOT, 'ops-publish/SKILL.md'), 'utf8');
    expect(publishSkill).toMatch(/一、完整性[\s\S]{0,160}背景音乐/);
  });

  it('关联热点必搜一次：搜到 top3 就挂，搜不到就放弃 —— 不许跳过，也不许硬蹭', () => {
    // 用户原话（2026-12-10）：「发布也要加入热点词」「先根据内容搜索，找到 top3 的，
    // 如果没有则放弃」。
    //
    // 两条相反的失败方式都要挡住：① 完全跳过这一步（写成「可选 / 默认不填」）；
    // ② 为了多一个曝光入口，从全榜里挑一个热度高但无关的词 —— 会被推给不相关人群，
    // 完播率比不关联更差。
    const publish = readFileSync(join(SKILLS_ROOT, 'ops-publish/references/publish-douyin.md'), 'utf8');
    expect(publish).toMatch(/每条必搜一次/);
    expect(publish).toMatch(/搜不到就放弃/);
    expect(publish).toMatch(/NONE/);
    // 平台是单选且没有清空入口 —— 不写清楚，agent 会先随便点一条再想改，改不回来。
    expect(publish).toMatch(/单选，选了清不掉/);
    expect(publish).not.toMatch(/关联热点 \| 否 \|/);

    // 发布设置里存的是搜索词不是热词：热榜几小时一刷，写死的词第二天就过期。
    const copy = readFileSync(join(SKILLS_ROOT, 'ops-publish/references/copy-consistency.md'), 'utf8');
    expect(copy).toMatch(/热点搜索词/);
    expect(copy).not.toMatch(/关联热点：不关联/);
    const produce = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(produce).toMatch(/热点搜索词/);
  });

  it('复盘有定时任务，且范围是最近三个 run —— 单条数据得不出规律', () => {
    // 用户原话：「添加一个每日定时的复盘任务，每个复盘任务都要复盘最近的三个 run 发布的内容
    // 并沉淀反思内容到知识库供下次选题时参考」。
    //
    // 三个断言对应三件容易丢的事：
    // (1) 任务名固定 —— 不固定就没法判重，同名建两条会一天跑两遍。
    // (2) 复盘时间从 publishedAt 推，不另存字段 —— 存了就是第二份真相。
    // (3) 沉淀只落 rules + memory/topics，不建第三个「知识库」集合。
    const review = readFileSync(join(SKILLS_ROOT, 'ops-review/SKILL.md'), 'utf8');
    expect(review).toMatch(/sino-daily-review/);
    expect(review).toMatch(/hamuna cron add/);
    expect(review).toMatch(/cron add[\s\S]{0,200}按名字去重|同名建两条/);
    // 时间点从 publishedAt 推。
    expect(review).toMatch(/publishedAt/);
    expect(review).toMatch(/\+24h/);
    expect(review).toMatch(/\+72h/);
    expect(review).toMatch(/\+7d/);
    // 横看三个 run。
    expect(review).toMatch(/最近三个/);
    // 不建第三处沉淀。
    expect(review).toMatch(/不要新建一个「知识库」集合/);
    expect(review).toMatch(/rules/);
    expect(review).toMatch(/memory\/topics/);

    // 心跳里不许做复盘 —— 会和每日任务撞车，同一批数据被采两遍。
    const heartbeat = readFileSync(join(process.cwd(), 'agent-templates/sino/HEARTBEAT.md'), 'utf8');
    expect(heartbeat).toMatch(/不要在这里做复盘/);

    // 路线图里留证据。
    const roadmap = readFileSync(join(process.cwd(), 'docs/sino-pipeline-gaps.md'), 'utf8');
    expect(roadmap).toMatch(/G18/);
    expect(roadmap).toMatch(/为什么没给 run 加 `reviewAt`/);
  });

  it('复盘的判据只有一份 —— SKILL.md 与 reference 说的必须是同一件事', () => {
    // 复盘的判据（去重 / 样本量门 / 六维 / 四段式）在两个文件里都出现：
    // SKILL.md 讲怎么用，reference 讲为什么这么定。改了一处忘了另一处，
    // Agent 读到哪份取决于它先读了哪个文件 —— 而两份说不一样的话，
    // 不会有任何一处报错，只会让同一轮复盘得出两个结论。
    //
    // 数值判据只住在 reference 一处（公式、档位刻度），SKILL.md 指过去就行。
    // 数值抄两遍必然漂：改了一处，另一处安静地变成旧口径。
    const skill = readFileSync(join(SKILLS_ROOT, 'ops-review/SKILL.md'), 'utf8');
    const reference = readFileSync(
      join(SKILLS_ROOT, 'ops-review/references/scoring-and-benchmarks.md'),
      'utf8',
    );

    // 去重铁律：三个时间点，不是三个样本。
    for (const body of [skill, reference]) {
      expect(body).toContain('三个时间点');
      expect(body).toContain('不是三个样本');
    }
    // 样本量门：少于 3 条不出结论，平台组少于 5 条带警告。
    for (const body of [skill, reference]) {
      expect(body).toContain('少于 3 条');
      expect(body).toContain('5 条');
    }
    // 六维：两个文件都要列出全部六维（SKILL.md 讲看什么，reference 讲几分算几分）。
    for (const dim of ['Hook 力', '内容结构', '信息密度', '互动引导', '平台适配']) {
      expect(skill, dim).toContain(dim);
      expect(reference, dim).toContain(dim);
    }
    // 四段式：有效动作 / 问题 / 下周假设 / 优先级动作。
    for (const segment of ['有效动作', '下周假设', '优先级动作']) {
      expect(skill, segment).toContain(segment);
      expect(reference, segment).toContain(segment);
    }

    // 数值判据只在 reference 一处。
    const formula = '播放 × 0.1 + 赞 × 1 + 评论 × 2 + 转 × 3 + 藏 × 2';
    expect(reference).toContain(formula);
    expect(skill).not.toContain(formula);
    // 六维的档位刻度同理 —— SKILL.md 只说「1-10 分」，刻度查 reference。
    expect(reference).toContain('1-3');
    expect(reference).toContain('9-10');
    expect(skill).not.toContain('9-10');
  });

  it('算分脚本随模板分发，SKILL.md 指向它 —— 指针断了就退回心算', () => {
    // 脚本是判据的落地。SKILL.md 里那条命令跑不通时，Agent 不会停下来报错，
    // 它会照着文档里的公式自己算 —— 而心算每次都不一样。
    const script = join(SKILLS_ROOT, 'ops-review/references/scoring.mjs');
    expect(existsSync(script)).toBe(true);

    const skill = readFileSync(join(SKILLS_ROOT, 'ops-review/SKILL.md'), 'utf8');
    expect(skill).toContain('.claude/skills/ops-review/references/scoring.mjs');
    // 命令形态也要钉住：stdin 收台账、stdout 出结果，Agent 才知道怎么接。
    expect(skill).toMatch(/hamuna ops list --json \| node .*scoring\.mjs/);
  });

  it('SKILL.md 里提到的 references 都真的存在', () => {
    // skill 正文里写着「见 references/xxx.md」，那个文件要是没了，
    // Agent 读到的是一个断掉的指针 —— 它不会报错，只会照着没有的内容往下编。
    //
    // 路径按**相对这个文件的真实位置**解析，不假定同 skill：合规关抽出去之后，
    // `ops-publish` 的 SKILL.md 会用 `../ops-produce/references/…` 指别人的文件。
    const missing: string[] = [];
    for (const skill of readdirSync(SKILLS_ROOT, { withFileTypes: true })) {
      if (!skill.isDirectory()) continue;
      const skillMd = join(SKILLS_ROOT, skill.name, 'SKILL.md');
      let body: string;
      try {
        body = readFileSync(skillMd, 'utf8');
      } catch {
        continue; // 这个 skill 没有 SKILL.md
      }
      for (const match of body.matchAll(/(?:\.\.?\/)*(?:[\w-]+\/)?references\/[\w.-]+\.md/g)) {
        const target = resolve(dirname(skillMd), match[0]);
        if (!existsSync(target)) missing.push(`${skill.name}: ${match[0]}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('「近期」窗口只有一个口径：近 30 天（不足 10 篇放宽到 90 天）', () => {
    // 三个文件曾各写各的（近 10–20 篇 / 近 30 天 / 近 30–90 天）。爆款判据的分母是
    // 「近期中位数」，窗口不同 → 同一篇作品一会儿爆一会儿不爆。口径只在
    // viral-patterns.md 定义一次，别处引用。
    const viral = readFileSync(
      join(SKILLS_ROOT, 'ops-benchmark-analysis/references/viral-patterns.md'),
      'utf8',
    );
    expect(viral).toMatch(/近 30 天/);
    expect(viral).toMatch(/不足 10 篇/);
    // 旧的多窗口口径不许再出现
    for (const file of referenceFiles()) {
      const body = readFileSync(file, 'utf8');
      expect(body, file).not.toMatch(/近 10–20 篇|近 30–90 天|近 20 篇样本/);
    }
  });

  it('对标没有「同层」这一档 —— 分母是每个号自己的中位数', () => {
    // 「同层对标」曾要求按规模再挑一遍号。爆款判据改成相对每个号自己的中位数后，
    // 大号小号各自跟自己比，同层问题自动消失 —— 留着这档只会让人白找一轮。
    // 2026-12-02 起对标准入改成三条可量的线（粉丝 top3 / 近 7 天 ≥5 条 / 点赞均值 ≥100），
    // 也**不是**按规模档位筛；「同层」这个说法仍然不许回来。
    for (const rel of [
      'ops-direction/references/launch-stages.md',
      'ops-direction/SKILL.md',
    ]) {
      const body = readFileSync(join(SKILLS_ROOT, rel), 'utf8');
      expect(body, rel).not.toMatch(/对标 3 个同层|拆同层对标|同层才叫同层/);
    }
  });

  it('对标准入按起号三层筛，bench-find 是搜索对标账号唯一入口，热度只认点赞', () => {
    // 口径演进：2026-12-03 的「粉丝 > 100 万」是给**参考标杆**设的；2026-12-11 产品
    // 拥有者给的 `起号通用标准` 明确「不找赛道最大的号」，学习对象是粉丝 10–100 万、
    // 最近 30 天有爆款、爆款-平销比健康的号。最终判据只有一处：
    // `launch-standard.md` 第三节 5（三层筛）。2026-12-16 用户明确「搜索对标账号必须用
    // bench-find」—— 它是唯一入口，不再称「候选初筛」，也不许绕路兜底。
    //
    // 抖音实测 statistics.play_count 恒为 0，播放量读不到 —— 热度只认点赞。
    // 准入判据和拆解用的 30 天窗口（viral-patterns.md）是两件事，别合成一个。
    const bench = readFileSync(join(SKILLS_ROOT, 'ops-benchmark/SKILL.md'), 'utf8');
    expect(bench).toContain('hamuna browser bench-find');
    // 起号期调参：不能照默认值跑（默认 100 万会把 10–100 万的号滤掉）。
    expect(bench).toMatch(/--top-fans 20/);
    // 2026-12-19：先确认自己粉丝数，按自己区间找同量级号（示例 F=8000 → 4000–24000）。
    expect(bench).toMatch(/--min-followers 4000/);
    expect(bench).toMatch(/--max-followers 24000/);
    expect(bench).toMatch(/搜索对标账号必须用 `bench-find`/);
    expect(bench).not.toMatch(/候选初筛/);
    // 指向唯一判据（相对路径，跨 skill）。
    expect(bench).toMatch(/\.\.\/ops-direction\/references\/launch-standard\.md/);
    // 样本不足和点赞不达标必须分开报 —— 合成一个「没通过」就分不清「没法判」和「判了不行」。
    expect(bench).toMatch(/样本不足/);
    // 红线：点赞均值不许被当成播放量说。文档里只允许出现「禁止这样写」的那句，
    // 不允许出现 `播放量均值` 这种把两者合并的字段名。
    expect(bench).toMatch(/不许把点赞均值写成播放量/);
    expect(bench).not.toMatch(/播放量均值|点赞均值就是播放量/);
    expect(bench).toMatch(/play_count/);

    const launch = readFileSync(join(SKILLS_ROOT, 'ops-direction/references/launch-stages.md'), 'utf8');
    expect(launch).toMatch(/自己当前粉丝数/);
    expect(launch).toMatch(/0\.5–3 倍/);
    expect(launch).toMatch(/不找赛道最大的号/);
    expect(launch).toMatch(/三层筛/);
    expect(launch).toMatch(/点赞是唯一可算的热度量/);

    // 标准本体钉住：三层筛、60/25/15、置顶、封面硬指标 —— 少一条就是有人「精简」掉了。
    const standard = readFileSync(
      join(SKILLS_ROOT, 'ops-direction/references/launch-standard.md'),
      'utf8',
    );
    expect(standard).toMatch(/三层筛/);
    expect(standard).toMatch(/60\/25\/15/);
    expect(standard).toMatch(/强钩子置顶/);
    expect(standard).toMatch(/对比度 ≥7:1/);
    expect(standard).toMatch(/封面中部文字 = 标题前 15 字/);
  });

  it('搜索对标账号只走 bench-find，其它平台报缺口、不教不存在的参数', () => {
    const bench = readFileSync(join(SKILLS_ROOT, 'ops-benchmark/SKILL.md'), 'utf8');
    expect(bench).toMatch(/搜索入口只有 `bench-find`，不许绕过它/);
    expect(bench).toMatch(/其它平台目前没有/);
    expect(bench).toMatch(/不绕过 `bench-find` 搜对标账号/);

    const docs = [
      'ops-benchmark/SKILL.md',
      'ops-benchmark-analysis/SKILL.md',
      'ops-benchmark-analysis/references/data-collection.md',
      'ops-benchmark-analysis/references/viral-patterns.md',
      'ops-direction/references/launch-standard.md',
      'ops-direction/references/launch-stages.md',
    ];
    for (const rel of docs) {
      const body = readFileSync(join(SKILLS_ROOT, rel), 'utf8');
      // 不存在的命令用法把 Agent 逼去手开主页，正是 bench-find 变兜底的入口。
      // `--platform` 已真实支持（抖音 / 小红书），但不存在的 `--profile-url` 仍不许教。
      expect(body, rel).not.toMatch(/bench-find[^\n]*--profile-url\s+</);
      expect(body, rel).not.toMatch(/候选初筛/);
    }

    const analysis = readFileSync(
      join(SKILLS_ROOT, 'ops-benchmark-analysis/SKILL.md'),
      'utf8',
    );
    expect(analysis).toMatch(/拆解的是台账里已经落库的账号/);
    expect(analysis).toMatch(/没有 `--profile-url` 参数/);

    const dataCollection = readFileSync(
      join(SKILLS_ROOT, 'ops-benchmark-analysis/references/data-collection.md'),
      'utf8',
    );
    expect(dataCollection).toMatch(/这里只处理\*\*已经落库的账号\*\*/);
    expect(dataCollection).toMatch(/不许另开平台内搜索、公开搜索或手开主页/);

    const rootClaude = readSinoClaude();
    expect(rootClaude).toMatch(/搜索对标账号必须用 `bench-find`/);
    expect(rootClaude).toMatch(/支持抖音 \/ 小红书/);
  });

  it('找对标前先确认自己的粉丝数，按同量级区间 + 最近爆款 + 起飞趋势筛（G52）', () => {
    // 2026-12-19 用户要求：先确认自己的粉丝数，找粉丝与自己相近、最近有爆款并且有起飞趋势的号。
    // 旧口径「粉丝 10–100 万」会把同量级号全滤掉（bench-find 默认 100 万下限），
    // 现在 bench-find 支持 --max-followers，先剔大号再取 topN。
    const bench = readFileSync(join(SKILLS_ROOT, 'ops-benchmark/SKILL.md'), 'utf8');
    expect(bench).toMatch(/开工前必须先确认自己账号的当前粉丝数/);
    expect(bench).toMatch(/0\.5–3 倍 F/);
    expect(bench).toMatch(/500–5,000/);
    expect(bench).toMatch(/4,000–24,000/);
    expect(bench).toMatch(/--max-followers/);
    expect(bench).toMatch(/--target-followers 8000/);
    expect(bench).toMatch(/--target-followers/);
    expect(bench).toMatch(/最近 30 天有爆款/);
    expect(bench).toMatch(/起飞趋势/);
    expect(bench).toMatch(/不足 20 条/);
    expect(bench).toMatch(/不估/);

    const standard = readFileSync(
      join(SKILLS_ROOT, 'ops-direction/references/launch-standard.md'),
      'utf8',
    );
    expect(standard).toMatch(/先确认自己当前粉丝数 F/);
    expect(standard).toMatch(/0\.5–3 倍 F/);
    expect(standard).toMatch(/--max-followers 24000/);
    expect(standard).toMatch(/--target-followers 8000/);
    expect(standard).toMatch(/最近 30 天有爆款/);
    expect(standard).toMatch(/起飞趋势/);

    const health = readFileSync(
      join(SKILLS_ROOT, 'ops-benchmark/references/account-health.md'),
      'utf8',
    );
    expect(health).toMatch(/起飞趋势判据/);
    expect(health).toMatch(/最近 14 天内至少 1 条爆款/);
    expect(health).toMatch(/1\.5 倍/);
    expect(health).toMatch(/不足 20 条/);

    const oos = readOpsRules();
    expect(oos).toMatch(/找之前先确认自己当前粉丝数/);
    expect(oos).toMatch(/0\.5–3 倍 F/);

    const direction = readFileSync(join(SKILLS_ROOT, 'ops-direction/SKILL.md'), 'utf8');
    expect(direction).toMatch(/逐平台 grilling 用户的内容形式倾向/);
    expect(direction).toMatch(/video_aigc 1 \+ video_clip 1/);

    const user = readFileSync(join(process.cwd(), 'agent-templates/sino/.claude/rules/03-USER.md'), 'utf8');
    expect(user).toMatch(/各平台内容形式倾向/);

    const rootClaude = readSinoClaude();
    expect(rootClaude).toMatch(/找之前先确认自己当前粉丝数 F/);
    expect(rootClaude).toMatch(/--max-followers/);
    expect(rootClaude).toMatch(/起飞趋势/);

    const viral = readFileSync(
      join(SKILLS_ROOT, 'ops-benchmark-analysis/references/viral-patterns.md'),
      'utf8',
    );
    expect(viral).toMatch(/0\.5–3 倍 F/);
    expect(viral).toMatch(/起飞趋势/);

    // CLI 真支持 --max-followers（默认 0 = 不设上限，先过滤再取 topN）。
    const cli = readFileSync(join(process.cwd(), 'src/cli/hamuna.ts'), 'utf8');
    expect(cli).toMatch(/maxFollowers/);
    expect(cli).toMatch(/targetFollowers/);
  });

  it('找对标先拆本质词、五维相似卡过 3 维，落库分 role / partner / reference 三档', () => {
    // 2026-12-13：对标从「搜一次关键词取前 3」改成「4–6 个本质词 × bench-find 合并成
    // 15–30 候选池 × 五维卡 ≥3 维」。只对上品类不算方向相近 —— 品类词搜出来的是
    // 赛道排行榜，不是可仿对象。
    const bench = readFileSync(join(SKILLS_ROOT, 'ops-benchmark/SKILL.md'), 'utf8');
    expect(bench).toMatch(/4–6 个本质词/);
    expect(bench).toMatch(/品类词不算/);
    expect(bench).toMatch(/15–30 个候选池/);
    for (const dim of ['载体形态', '人群处境', '情绪锚点', '内容结构', '反差点']) {
      expect(bench, dim).toContain(dim);
    }
    expect(bench).toMatch(/≥3 维/);
    // 大佬进台账但只做趋势参照：档位是机器可读标记，下游据此禁止仿写。
    expect(bench).toMatch(/--tier partner/);
    expect(bench).toMatch(/reference[\s\S]{0,80}禁止/);

    // 三档必须三处同时存在（Rust 是写者，shared 是类型，CLI 是人的入口）。
    const rust = readFileSync(join(process.cwd(), 'src-tauri/src/ops_store.rs'), 'utf8');
    const shared = readFileSync(join(process.cwd(), 'src/shared/ops.ts'), 'utf8');
    const cli = readFileSync(join(process.cwd(), 'src/cli/hamuna.ts'), 'utf8');
    for (const [name, body] of [['rust', rust], ['shared', shared], ['cli', cli]] as const) {
      expect(body, name).toContain('role');
      expect(body, name).toContain('partner');
      expect(body, name).toContain('reference');
    }
    expect(rust).toMatch(/pub tier: OpsBenchmarkTier/);
    expect(shared).toMatch(/tier: OpsBenchmarkTier/);
    expect(cli).toMatch(/field: 'tier'/);

    // 起号期伙伴档从 500 粉起 —— 门槛写在唯一规范里，skill 只引用。
    const standard = readFileSync(
      join(SKILLS_ROOT, 'ops-direction/references/launch-standard.md'),
      'utf8',
    );
    expect(standard).toMatch(/500–10 万/);
    expect(standard).toMatch(/--tier partner/);
  });

  it('拆解、选题、做稿共用一套公式编号，不各说各话', () => {
    // 拆解说「数字 + 反常识」，做稿说「反常识公式」，选题说「数字型」——
    // 三处近义词对不上，Agent 就得每次重新映射，漏一次就套错公式。
    const formulas = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/references/hook-title-formulas.md'),
      'utf8',
    );
    expect(formulas).toMatch(/\*\*编号 H1–H12\*\*/);
    expect(formulas).toMatch(/\*\*编号 T1–T19\*\*/);
    expect(formulas).toMatch(/\*\*编号 C1–C7\*\*/);
    expect(formulas).toMatch(/\*\*编号 V1–V6\*\*/);

    const copy = readFileSync(
      join(SKILLS_ROOT, 'ops-benchmark-analysis/references/copy-analysis.md'),
      'utf8',
    );
    expect(copy).toMatch(/T1–T19/);
    expect(copy).toMatch(/H1–H12/);
    expect(copy).toMatch(/C1–C7/);
    expect(copy).toMatch(/V1–V6/);
  });

  it('月度横向体检只比相对量，漏斗只判自己', () => {
    // 跨账号绝对点赞不可比；对标的曝光数据我们拿不到，拿公开互动反推漏斗
    // 会把「没数据」写成「转化差」。六维差 1 分不落规则：3 条样本上的一分差
    // 下一批就翻回去了。
    const review = readFileSync(join(SKILLS_ROOT, 'ops-review/SKILL.md'), 'utf8');
    expect(review).toMatch(/月度横向体检/);
    expect(review).toMatch(/爆款率/);
    expect(review).toMatch(/扑街率/);
    expect(review).toMatch(/中位互动/);
    expect(review).toMatch(/发布频率/);
    expect(review).toMatch(/差 ≥2 分/);
    expect(review).toMatch(/漏斗只判自己/);
    expect(review).toMatch(/reference.*不参与横向比较/);
  });

  it('不许再教 Agent 回填 benchmarkEntry —— 那是编译期常量，没有写者', () => {
    // `benchmarkEntry` 在 src/shared/socialPlatforms.ts 里是静态常量，运行时改不了。
    // 「找到入口就回填」是一条 Agent 物理上做不到的指令；能落笔的只有 memory/topics/。
    for (const rel of [
      'ops-benchmark/SKILL.md',
      'ops-benchmark-analysis/references/data-collection.md',
    ]) {
      const body = readFileSync(join(SKILLS_ROOT, rel), 'utf8');
      expect(body, rel).not.toMatch(/回填\s*`?hamuna platforms|回填.*benchmarkEntry/);
    }
  });

  it('「自动运营」开关是发布闸门的唯一例外，且每一份文件都必须指向同一个判据', () => {
    // `config.ops.autoRun` 打开后，无人值守也允许发布。这条授权一旦只写在一处，
    // 另外几处仍然写着「没人看着不能发」，Agent 读到哪一份取决于它读文件的顺序 ——
    // 于是同一个开关有时生效、有时不生效。授权必须由**同一个判据**
    // （`hamuna ops settings` 的 `autoRun`）在每一份文件里表达。
    const root = join(process.cwd(), 'agent-templates/sino');
    const files = [
      'CLAUDE.md',
      'HEARTBEAT.md',
      '.claude/rules/05-OPS.md',
      '.claude/skills/ops-pipeline/SKILL.md',
      '.claude/skills/ops-publish/SKILL.md',
    ];
    for (const rel of files) {
      const body = readFileSync(join(root, rel), 'utf8');
      // 授权降到工作区级后，字段全名是 `settings.autoRun`；写法可以不统一，
      // 但这条例外必须在每一份里出现，否则 Agent 读到哪份取决于 glob 顺序。
      expect(body, `${rel} 必须写明 autoRun 这条例外`).toMatch(/autoRun|自动运营/);
    }
    // 判据只有一条命令；写出别名（比如 `config get ops.automation`）会让人去查一个
    // 不存在的键，而那一次查询失败会被读成「没开」。
    //
    // 这条命令必须是 `ops settings`，不是 `config get ops.autoRun`：授权已经降到
    // 工作区级（`ops/state.json::settings`），全局那份只剩一次性迁移的来源。
    // 读全局会在「本工作区已关、全局还开着」时答成「可以发」—— 那正是授权被
    // 绕过去的那种失败。
    const pipeline = readFileSync(join(SKILLS_ROOT, 'ops-pipeline/SKILL.md'), 'utf8');
    expect(pipeline).toContain('hamuna ops settings');
    expect(pipeline).not.toContain('hamuna config get ops.autoRun');
    // 例外不等于取消回读核实 —— 这条是唯一防止「把失败当成功」的闸，任何档位都不放宽。
    const publish = readFileSync(join(SKILLS_ROOT, 'ops-publish/SKILL.md'), 'utf8');
    expect(publish).toMatch(/回读核实/);
  });

  it('自动运营蕴含形态授权 —— 否则那条链第一步就断', () => {
    // 无人值守从选题开始，而选题的 `form` 缺省只有人能写。只授权「跑完整流程」
    // 却不许定形态 = 授权了一条第二天就走不下去的流水线，而且断得很安静
    // （任务每天照常触发，每天停在同一个地方）。
    // store 侧的判据在 `ops_store::OpsSettings::agent_may_set_form`，
    // 这里盯的是**文档不许把两个开关说成正交**。
    const ops = readOpsRules();
    expect(ops).toMatch(/autoRun/);
    expect(ops).toMatch(/蕴含|同样放行/);
    const produce = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(produce).toMatch(/autoRun/);
    expect(produce).toMatch(/蕴含|也放行/);
  });

  it('规则读侧放开到 proposed，但升级仍然只归人', () => {
    // 无人值守时没有人来升 `active`。只读 `active` ⇒ 复盘沉淀在自动轮次里永远进不了
    // 选题（沉淀白做）；让 Agent 自己升 ⇒ 替人盖章，面板上「已验证」变假的。
    // 所以只放宽**读**侧。
    const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
    expect(topic).toMatch(/proposed/);
    expect(topic).toMatch(/只当灵感|不算已验证|不能写进.*依据/);

    const review = readFileSync(join(SKILLS_ROOT, 'ops-review/SKILL.md'), 'utf8');
    expect(review).toMatch(/proposed/);
    // 写侧不动：「升级是人的动作」这句必须在。
    expect(review).toMatch(/升级是人的动作|不许自己升/);
    // 自动档也不许自己升 active。
    expect(review).not.toMatch(/自动.*升.*active[^。]*允许/);
  });

  it('七维加权总分是排序器（Beav 权重），综合分只留在热点简报', () => {
    // 2026-12-24 拍板迁移 Beav content-topic-miner §候选评分：七维从「只体检、1–10 分、
    // 不设总分」换成 Beav 的 2/2/2/1.5/1/1/0.5 权重、满分 10 分；总分就是排序键，
    // 低于 7 分默认不进推荐；交互推 Top 3、自动运营取 Top 1。
    // 综合分（0.6×热度 + 0.4×关联度）只留在 ops-signal 热点简报里排热点先后。
    // 两套口径必须只有这一份说法，否则 Agent 照着读会排出两个第一名。
    const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
    expect(topic).toContain('## 七维加权打分（迁移自 Beav content-topic-miner）');
    expect(topic).toContain('| 有传播钩子 | 1.5 |');
    expect(topic).toContain('| 风险低、事实边界清楚 | 0.5 |');
    expect(topic).toContain('低于 7 分默认不进推荐');
    expect(topic).toContain('交互式：推 Top 3');
    expect(topic).toContain('只取 Top 1');
    // 旧口径不许回来。
    expect(topic).not.toContain('七维是体检，不是排序器');
    expect(topic).not.toContain('不设总分阈值');
    // 打分只写进 check.json 的 scores，脚本和 store 不硬校验。
    expect(topic).toContain('只写进 `ops/topics/<slug>.check.json` 的 `scores` 字段，不硬校验');
    expect(topic).toContain('"scores": {');
    // 顺序句里不许再有裸的旧「打分排序」口径。
    expect(topic).not.toMatch(/剩下的打分排序/);

    const batch = readFileSync(
      join(SKILLS_ROOT, 'ops-topic/references/candidate-batch.md'),
      'utf8',
    );
    expect(batch).toContain('排序只用七维加权总分');
    expect(batch).toContain('低于 7 分默认不进推荐');
    expect(batch).not.toContain('排序只用综合分，七维不参与');
    expect(batch).not.toMatch(/剩下的打分排序/);
    // 排序表的列：`短板` 在，`七维` 作为一列不在。
    expect(batch).toMatch(/\| 短板 \|/);
    expect(batch).not.toMatch(/\| 七维 \|/);
    // 并列时不编 tiebreak —— 编出来的理由和真判据分不开。
    expect(batch).toContain('总分并列时不硬排');
  });

  it('覆盖检查的对象是「读过哪些源」，不是「候选里有几类」', () => {
    // 候选上限 3 条，五个源各出一条在算术上不可能。把「覆盖五类」当产出要求，
    // 只会用凑数占掉那 3 个名额，把真正好的那条挤掉。
    const batch = readFileSync(
      join(SKILLS_ROOT, 'ops-topic/references/candidate-batch.md'),
      'utf8',
    );
    expect(batch).toMatch(/检查的是\*\*读过哪几个源\*\*/);
    expect(batch).toMatch(/在算术上就不可能/);

    // SKILL.md 那侧的覆盖检查同样要改口径，否则两处又分叉。
    const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
    expect(topic).toMatch(/检查的对象是「读过哪几个源」/);
    expect(topic).toMatch(/用 `--run-source`/);
  });

  it('Beav 的四个方法与 SKILL.md 的四类不是一一映射', () => {
    // 2026-12-19 起评论不进选题，两边都是「四个」：SKILL.md 有「对标拆解」「存量」
    // 「时令」，reference 有「知识延伸」「撞题」。不写明边界，Agent 按哪份执行取决于它先读了哪个文件。
    const batch = readFileSync(
      join(SKILLS_ROOT, 'ops-topic/references/candidate-batch.md'),
      'utf8',
    );
    expect(batch).toMatch(/不是 `SKILL\.md`\s*\n?「四类来源」那份清单的翻译/);
    expect(batch).toMatch(/`collision`（撞题）\s*是跨源操作/);
    expect(batch).not.toMatch(/「五类候选」/);
  });

  it('受众画像不新开集合，且三档来源必须写清', () => {
    // 画像最容易变成「一个谁都不知道从哪来的文档」。Easel 的 skill-audience-profiler
    // 有完整框架，但它把画像存成独立文档；sino 不这么做 —— 台账已有的
    // `directions.audience`（一句话）/ `rules`（带样本量的观测）/ `memory/topics/`（散文）
    // 已经装得下，再加一个 `personas` 集合就是同一句结论的三个版本。
    //
    // 三档来源（观察 / 原话 / 推断）是这份框架的核心纪律：推断不标出来，
    // 三个月后没人分得清哪句是数据读到的、哪句是猜的。
    const profile = readFileSync(
      join(SKILLS_ROOT, 'ops-direction/references/audience-profile.md'),
      'utf8',
    );
    expect(profile).toContain('观察');
    expect(profile).toContain('原话');
    expect(profile).toContain('推断');
    expect(profile).toMatch(/assumptions/);
    expect(profile).toMatch(/不要新开 `personas` 集合|没有 `personas` 集合/);
    // 三档冲突以观察为准 —— 用户说的受众和后台读到的受众冲突时，这条决定谁赢。
    expect(profile).toMatch(/冲突.*观察|以后台为准/);
    // 没有数据时不许编人口统计。
    expect(profile).toMatch(/不要在这一步编人口统计|不许猜/);

    // SKILL.md 是指针：指向 reference，且不许把框架正文抄一遍（抄了必然漂）。
    const skill = readFileSync(join(SKILLS_ROOT, 'ops-direction/SKILL.md'), 'utf8');
    expect(skill).toContain('references/audience-profile.md');
    expect(skill).toMatch(/不要新开 `personas` 集合/);
    // 复盘侧的沉淀落点也要指向同一份框架，否则两处各说一套。
    const review = readFileSync(join(SKILLS_ROOT, 'ops-review/SKILL.md'), 'utf8');
    expect(review).toContain('../ops-direction/references/audience-profile.md');
    expect(review).toMatch(/不新开 `personas` 集合/);
  });

  it('线索采集按爆款 top N，不按发布时间倒序', () => {
    // 旧口径是「每个对标号看最近 N 条作品」。那会踩两个坑：
    // 1) 最新一条可能刚发、评论区是空的，样本撑不起名单；
    // 2) 想买的人集中在真有流量的作品下面，泛人群爆款的意向密度本来就低，
    //    但只要量大，绝对线索数仍多于冷启动作品。
    //
    // 所以排序键必须是互动量，而**不是**「发布倒序最近的」。这条断言盯的就是
    // 有人把文档改回「按发布倒序取最近的」。
    const review = readFileSync(join(SKILLS_ROOT, 'ops-review/SKILL.md'), 'utf8');
    expect(review).toMatch(/按点赞取爆款 top N|爆款 top N/);
    // 排序依据是相对倍数（同号 windowDays 天点赞中位数做分母），不是跨账号比绝对值。
    // 分母窗口是设置里的 `windowDays`（默认 30），不再写死。
    // G90：口径从互动量统一到点赞 —— 与 viral-patterns.md 第一节（点赞 ≥ 中位数 3 倍）对齐，
    // 且公开主页只读得到点赞约数。
    expect(review).toMatch(/倍数 = 这条的点赞 ÷ 该号最近 windowDays 天/);
    // 「约数可以算倍数，但必须标口径」—— 不标的话下一轮会当精确结论继承。
    const analysis = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/SKILL.md'), 'utf8');
    expect(analysis).toMatch(/约数可以算倍数，但不许跨账号比绝对值/);
    expect(analysis).toMatch(/按约数估算/);
    // 「读 5 条」与「台账最多 3 条」是两个刻度，不许被人合并成一个。
    expect(analysis).toMatch(/读 5 条的评论区是为了捞线索，进台账的选题仍最多 3 条/);
  });

  it('评论受控开放：获客线索 + 需求证据，不做内容拆解/不进 rules', () => {
    // 2026-12-23：自己作品评论只复盘；对标公开评论可作获客线索或需求证据
    // （具体摘录 + 评论链接或 id + 取数时刻 + 至少两条不同评论者 + 意图类型）。
    // 内容拆解只看互动数，评论不进 rules / 不直接落选题。
    const analysis = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/SKILL.md'), 'utf8');
    expect(analysis).toMatch(/评论区的文字不进这一节的结论/);
    expect(analysis).toMatch(/评论区文字可用于获客线索 \+ 需求证据/);
    expect(analysis).toMatch(/comment_demand_insight/);
    expect(analysis).toMatch(/不许拿这些线索反推/);

    const dataCollection = readFileSync(
      join(SKILLS_ROOT, 'ops-benchmark-analysis/references/data-collection.md'),
      'utf8',
    );
    expect(dataCollection).toMatch(/只读来找获客线索或需求证据，不做内容拆解、不直接进选题/);
    expect(dataCollection).toMatch(/两类用语落在不同集合，不能混/);
    expect(dataCollection).toMatch(/评论不进 `rules`/);
    expect(dataCollection).not.toMatch(/需求线索被采纳就落成 `topic`/);

    const viral = readFileSync(
      join(SKILLS_ROOT, 'ops-benchmark-analysis/references/viral-patterns.md'),
      'utf8',
    );
    expect(viral).toMatch(/评论正文不参与内容拆解/);
    expect(viral).toMatch(/获客线索或需求证据/);
    expect(viral).toMatch(/两类用语落不同集合/);
  });

  it('采集平台范围按已登录平台逐个试，五种平台明确标「不支持 / 未核」', () => {
    // 「全平台」在物理上做不到：`SocialPlatformSpec.workListUrl` 只有抖音与小红书有值，
    // 视频号 / 公众号的留言只有作者本人才看得到。写成「全平台都能采」会让 Agent
    // 在没法读的平台上空转，然后把「没读到」冒充成「没有意向客户」。
    //
    // 这条断言把「哪些平台能做、哪些只能粗筛、哪些直接跳过」钉进文档，
    // 有人把它简化成「所有平台一样处理」就会红。
    const review = readFileSync(join(SKILLS_ROOT, 'ops-review/SKILL.md'), 'utf8');
    // 登录态是采集范围的前置判据。
    expect(review).toMatch(/只对 `loginState === 'success'` 的平台发采集动作/);
    // 七个平台都必须在这张表里出现，缺一个 = 有人把某个平台悄悄当「不需要说明」。
    for (const platform of [
      '抖音',
      '小红书',
      '快手',
      'B站',
      '视频号',
      '知乎',
      '公众号',
    ]) {
      expect(review, `平台范围表缺 ${platform}`).toContain(platform);
    }
    // 「读不到」与「真的没人问价」必须分开报。
    expect(review).toMatch(/读不到的如实说|采集失败和真的没人问价是两件事/);
  });

  it('发布后完整消费再自互动 —— 例外只覆盖自己刚发布的那一条', () => {
    // 用户原话（2026-12-08）：「内容发布完成后，老老实实看完刚发布的内容
    // （视频等到播放结束，图文看完所有内容），然后自己点赞，收藏。」
    //
    // 这条要求推翻了原来四处「只读，不互动」的绝对写法。推翻的边界必须同时钉住：
    // 下一次改文档的人如果只看到「可以点赞」，把「只给自己这条」漏掉，就等于放开
    // 给对标号和别人的内容点赞 —— 那是最容易触发平台风控的方向。
    //
    // 另外三件事都是静默失败：视频没播完不算消费；点赞 / 收藏是开关，重复点会取消；
    // 无人值守时 `browser eval` 的审批没人点，硬做会卡到超时。
    const publish = readFileSync(join(SKILLS_ROOT, 'ops-publish/SKILL.md'), 'utf8');
    expect(publish).toMatch(/## 9\. 完整消费 \+ 自互动/);
    expect(publish).toMatch(/播到自然结束/);
    expect(publish).toMatch(/SINO_WATCHED/);
    expect(publish).toMatch(/正文读完、所有图看完/);
    expect(publish).toMatch(/先读后写/);
    expect(publish).toMatch(/再点一次，会把赞取消/);
    expect(publish).toMatch(/跳过.*unattended/);
    expect(publish).toMatch(/互动失败不改发布状态/);

    // 例外边界：自己账号、刚发布、那一条。三份常驻文件都要写，Agent 读到哪份
    // 取决于加载顺序；少一处就会出现「这份说可以、那份说不行」。
    const ops = readOpsRules();
    expect(ops).toMatch(/唯一例外是自己账号刚发布的那一条/);
    expect(ops).toMatch(/别人的内容永远不点赞不收藏/);

    const claude = readSinoClaude();
    expect(claude).toMatch(/唯一例外是自己账号\*\*刚发布的那一条\*\*/);
    expect(claude).toMatch(/别人的内容永远不点赞不收藏/);

    const identity = readFileSync(
      join(process.cwd(), 'agent-templates/sino/.claude/rules/01-IDENTITY.md'),
      'utf8',
    );
    expect(identity).toMatch(/别人的内容\s*\n?\s*不点赞不收藏/);
  });

  it('拆解产物 7 天后清掉 —— 清理范围与触发时机都钉住', () => {
    // 用户原话（2026-12-09）：「拆解内容产生的文件拆解完毕后定时清除」。
    // 拍板：「全部 7 天后定时清」。清理点选在**每轮开跑前**，不是拆解完立刻删 ——
    // 拆解结论落进台账之前就把包删了，这一轮的取证就没了复核材料。
    //
    // 两个目录必须都列出来：只清 `ops/refs/` 会留下几百 MB 原片和抽帧，
    // 只清 `benchv/` 会留下文字包。两处都是别人的版权素材，TTL 是兜底。
    const pipeline = readFileSync(join(SKILLS_ROOT, 'ops-pipeline/SKILL.md'), 'utf8');
    expect(pipeline).toMatch(/## 每轮开跑前：清过期拆解产物/);
    expect(pipeline).toMatch(/mtime 超过 7 天/);
    expect(pipeline).toContain('ops/refs/');
    expect(pipeline).toContain('hamuna_files/temp/benchv/');
    // 「删之前确认结论已落进台账」是这条规则的安全前提，不是可选提示。
    expect(pipeline).toMatch(/确认目录里的结论已经落进台账/);
  });

  it('出内容脚本先于生成 —— 无人值守时用门代替人确认', () => {
    // 用户原话（2026-12-09）：「生成任何内容前都必须先出内容脚本」。
    // 冲突点：`settings.autoRun` / 定时任务 / IM 轮次里没有人回答「确认」。
    // 拍板：「Agent 自审，过合规门即进」—— 不新增第四种状态，而是把确认人从人换成门。
    //
    // 三件事都容易在改动里退化：脚本退成占位（「这里讲三个点」）、
    // 无人值守分支退成「跳过门直接做」、自审结论不写进汇报（下一轮无法复核）。
    const skill = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(skill).toMatch(/脚本定稿前不许\s*\n?\s*生成任何图片/);
    expect(skill).toMatch(/不许写「这里讲三个点」这种占位/);
    expect(skill).toMatch(/脚本过三道闸：合规关 \+ 去 AI 味门 \+ 综合质量闸/);
    // 无人值守不是跳过门，是把确认人从「人」换成「门」——这两句一起才算完整规则。
    expect(skill).toMatch(/无人值守/);
    expect(skill).toMatch(/这不是跳过门，是把确认人从「人」换成「门」/);
    expect(skill).toMatch(/自审通过、依据哪几条/);
  });

  it('去 AI 味按 liveness.md 直接重写草稿（不调外部改稿 skill），保真层只做验收 —— 词表是候选', () => {
    // G163（2026-12-24）用户拍板：「去掉 shuorenhua skill 调用，直接采用 liveness.md 的活人感规则」。
    // shuorenhua 的 bounded 改稿保留原段落骨架，口播/图文/文章机器味重；改由 Agent 按 liveness.md 重写并自评五维。
    // 发布侧不变量仍保留：上传的标题 / 正文只能取自 copy.md，不在这里再写一遍。
    const gate = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/references/ai-flavor-gate.md'),
      'utf8',
    );
    expect(gate).toMatch(/## 第一层：按 `liveness\.md` 活人感规则重写草稿/);
    expect(gate).toContain('不再调用 `shuorenhua` skill');
    expect(gate).toMatch(/## 第二层：保真/);
    expect(gate).toMatch(/这一层是判据，词表是候选/);
    expect(gate).toMatch(/不许按词表机械替换/);

    const produce = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(produce).toContain('写完的第一件事是按 `references/liveness.md` 重写活人感');

    const topicSkill = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
    expect(topicSkill).toMatch(/## 标题和角度先过活人感自检，再落库/);
    expect(produce).toMatch(/ops\/assets\/<assetId>\.copy\.md/);

    const publish = readFileSync(join(SKILLS_ROOT, 'ops-publish/SKILL.md'), 'utf8');
    expect(publish).toMatch(/ops\/assets\/<assetId>\.copy\.md/);
    expect(publish).toMatch(/作品标题、描述里的正文/);
    expect(publish).toMatch(/发布这一步不润色、不改写，也不允许现场改字/);

    const consistency = readFileSync(
      join(SKILLS_ROOT, 'ops-publish/references/copy-consistency.md'),
      'utf8',
    );
    expect(consistency).toMatch(/## 最终发布稿/);
    expect(consistency).toMatch(/没写「最终发布稿」节 = 没发过/);
    expect(consistency).toMatch(/按\*\*字节\*\*计/);
  });

  it('取证通道有优先级，且取证失败 ≠ 没有需求', () => {
    // H9b 真跑（2026-12-09）暴露的失败形状：取证通道全断时，最省事的写法是
    // 「这个方向没有需求」—— 那是把工具问题记成选题问题，后果相反：
    // 前者换个通道还能补，后者等于永久毙掉一个方向。
    //
    // 通道优先级也必须写死，否则 Agent 会拿最容易的一条（搜索引擎通用结果）
    // 凑数，而百科 / 媒体转述根本不算用户原话。
    const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
    expect(topic).toMatch(/通道有优先级，按顺序试/);
    expect(topic).toMatch(/取不全|取证做不完/);
    expect(topic).toMatch(/没有需求.*是错的|写「没有需求」是错的/);
    expect(topic).toMatch(/标「未取证」/);
    // 需求验证走公开渠道，平台内外都可以取证 —— 评论不是需求验证的来源。
    // candidate-batch 里也要有一遍，与 SKILL.md 不许分叉。
    const batch = readFileSync(
      join(SKILLS_ROOT, 'ops-topic/references/candidate-batch.md'),
      'utf8',
    );
    expect(batch).toMatch(/需求\*\*验证\*\*仍然到具体公开渠道搜证据/);
    expect(batch).toMatch(/平台内外都可以取证/);
    expect(batch).toMatch(/公开评论可用于获客线索/);
  });

  it('图文爆款能下载原图并拆版式，产物只留文字包', () => {
    // 用户原话（2026-12-09）：「图文直接可以下载分析」。
    // 视频侧已有 video-decomposition.md；图文缺的是「从哪拿图源」和
    // 「拆完之后留什么」。两处都缺的话，Agent 会拿作品卡缩略图猜版式。
    const doc = readFileSync(
      join(SKILLS_ROOT, 'ops-benchmark-analysis/references/work-deconstruction.md'),
      'utf8',
    );
    expect(doc).toMatch(/## 七、图文作品：下载原图，只拆版式/);
    expect(doc).toMatch(/aweme\/detail/);
    expect(doc).toMatch(/images\[\]/);
    // 产物只留文字：原图是别人的版权素材，留在工作区等于留一份可被误用的副本。
    expect(doc).toMatch(/原图拆完立刻删/);
    expect(doc).toMatch(/ops\/refs\/<platform>-<workId>\//);

    // produce 必须承接拆解结论：借了哪条骨架要写进 plan，否则「拆解」和
    // 「制作」仍是两条互不相干的链。
    const produce = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(produce).toMatch(/借了哪条骨架/);
  });

  it('拆对标账号同时拆账号级封面设计规范，下游 produce 读取并写进 styleRationale', () => {
    // 用户原话（2026-12-17）：「拆解对标账号时同时要拆解内容封面设计规范」。
    // 单条封面特征（work-deconstruction）只答「这一张怎么做的」；账号级规范
    // 必须落成独立 rule，否则 produce 做封面时没有稳定的骨架 / 品牌锤可复用，
    // 要么照抄某一条爆款，要么凭空发挥。
    const doc = readFileSync(
      join(SKILLS_ROOT, 'ops-benchmark-analysis/references/cover-design.md'),
      'utf8',
    );
    for (const field of [
      '固定骨架',
      '文字系统',
      '文案公式',
      '色彩',
      '画面',
      '品牌锤',
      '爆款差异',
      '可借',
      '不可借',
    ]) {
      expect(doc, field).toContain(field);
    }
    expect(doc).toMatch(/对标@<账号名> 封面设计规范/);
    // 与既有版权红线一致：只取骨架，不带走原图 / 字体 / 肖像 / 原句。
    expect(doc).toMatch(/只取骨架，不带字节/);

    const skill = readFileSync(
      join(SKILLS_ROOT, 'ops-benchmark-analysis/SKILL.md'),
      'utf8',
    );
    expect(skill).toMatch(/封面设计规范（每轮对标分析同时做）/);
    expect(skill).toMatch(/references\/cover-design\.md/);
    expect(skill).toMatch(/对标@<账号名> 封面设计规范/);

    const produce = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(produce).toMatch(/封面设计规范/);
    expect(produce).toMatch(/styleRationale/);
    expect(produce).toMatch(/reference.*不当模板/);

    // 用户原话（2026-12-21）：「封面设计走 baoyu-cover-image」—— 风格标记仍写在
    // rule 的 `画面：` 开头，但选通道的结果是「带参考图 i2i」还是「t2i 文生图」，
    // backend 固定媒体中心 hamuna vc（G145）。
    expect(doc).toMatch(/`画面：` 开头先标风格/);
    expect(doc).toMatch(/实拍风格/);
    expect(doc).toMatch(/设计风格/);
    expect(doc).toMatch(/实拍风格\+设计风格/);
    expect(doc).toMatch(/baoyu-cover-image/);
    expect(doc).toMatch(/hamuna vc/);
    expect(doc).toMatch(/No bitmap text patching/);
    expect(produce).toMatch(/封面设计走 `baoyu-cover-image` skill/);
    expect(produce).toMatch(/本地确实没有可用真实物料才 `t2i`/);
    expect(produce).toMatch(/No bitmap text patching/);
    const director = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/references/visual-director.md'),
      'utf8',
    );
    expect(director).toMatch(/实拍风格/);
    expect(director).toMatch(/baoyu-cover-image/);
    expect(director).toMatch(/hamuna vc/);
    expect(director).toMatch(/No bitmap text patching/);
  });

  it('Rust 的拆解产物 TTL 与 skill 文档是同一个数', () => {
    // App 侧在 `read_state` 里清 `ops/refs/` 与 `hamuna_files/temp/benchv/`，
    // 用的是 ops_store.rs 的 BENCHMARK_REF_TTL_DAYS；skill 文档写的是 7 天。
    // 两边漂移时，Agent 以为 7 天、App 按另一个数删，取证材料会提前消失。
    const rust = readFileSync(join(process.cwd(), 'src-tauri/src/ops_store.rs'), 'utf8');
    const ttl = rust.match(/BENCHMARK_REF_TTL_DAYS: i64 = (\d+)/);
    expect(ttl, 'ops_store.rs 里找不到拆解产物 TTL 常量').not.toBeNull();

    const pipeline = readFileSync(join(SKILLS_ROOT, 'ops-pipeline/SKILL.md'), 'utf8');
    expect(pipeline).toContain(`mtime 超过 ${ttl![1]} 天`);

    // 两个目录 App 侧都覆盖，缺一个就会剩下一半产物。
    expect(rust).toContain('"ops/refs"');
    expect(rust).toContain('"hamuna_files/temp/benchv"');
  });
});

describe('开新轮之前的收尾闸', () => {
  // 用户 2026-12-09：新开一轮前必须检查上一轮收没收尾，没收尾要问人 drop 还是继续。
  //
  // run 没有 status 字段，终态就是 `conclusion` + `blockedOn`。所以判据只能写成
  // 「两个都空 = 烂尾」—— 写「状态的值为 xx」这类判据，Agent 会自己发明一个字段。
  it('上一轮没收尾时先停下问人，不叠着开', () => {
    const pipeline = readFileSync(join(SKILLS_ROOT, 'ops-pipeline/SKILL.md'), 'utf8');
    expect(pipeline).toContain('开新轮之前先看上一条收没收尾');
    expect(pipeline).toMatch(/`conclusion` 与 `blockedOn` 都空/);
    // 有人在场：必须问，不能自己选。
    expect(pipeline).toContain('不知道，有人在');
    expect(pipeline).toContain('**停下问人**');

    // 无人值守从不新开 run，所以这一档没有「叠着开」的问题；它的 run 结束时也回写结论，
    // 不会在下次有人会话时被这道闸拦下。
    expect(pipeline).toContain('无人值守这一档根本不进入上面两步');
    expect(pipeline).toMatch(/结束时照常回写 `conclusion`/);
    // 续跑覆盖 sources 会抹掉「当初为什么这么选」，那是 run 存在的理由。
    expect(pipeline).toMatch(/续跑不碰 `sources`/);

    // 自动加载的那一层也得有这条闸，否则只在跑一轮时才读到 skill。
    const claude = readSinoClaude();
    expect(claude).toContain('开新轮之前先看上一条收没收尾');
  });

  it('作废是回写 conclusion，不是删 run', () => {
    // `ops remove run` 不校验引用：选题的 runId 会指向一个不存在的轮次，
    // 那条选题就从面板的轮次视图里消失，而台账本身看不出异常。
    const pipeline = readFileSync(join(SKILLS_ROOT, 'ops-pipeline/SKILL.md'), 'utf8');
    expect(pipeline).toContain('不要 `ops remove run`');
    expect(pipeline).toMatch(/--conclusion "作废/);
    expect(pipeline).toContain('面板轮次视图里空一块');

    const claude = readSinoClaude();
    expect(claude).toMatch(/不是 `ops remove run`/);
  });
});

describe('评论受控开放：不拿做爆款归因，具体问题摘录可作需求证据（2026-12-24 精确化）', () => {
  // 2026-12-24 起把「评论不进选题」精确化：禁止的是拿评论反推爆款归因 / 内容拆解 / 进 rules；
  // 允许把评论区反复出现的具体问题摘录（自己作品也算）作需求门证据 / comment_demand_insight 候选
  // （须具体摘录 + 评论链接或 id + 取数时刻 + 至少两条不同评论者 + 意图类型）。
  it('评论用途定义在 ops-review，别处引用不另立', () => {
    const review = readFileSync(join(SKILLS_ROOT, 'ops-review/SKILL.md'), 'utf8');
    expect(review).toContain('需求证据 / `comment_demand_insight` 候选');
    expect(review).toContain('评论文字不能用来判断「什么内容会爆」');
    expect(review).toContain('自己作品下的评论');
    expect(review).toContain('不进 `rules`');

    const analysis = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/SKILL.md'), 'utf8');
    expect(analysis).toContain('评论区文字可用于获客线索 + 需求证据');
    expect(analysis).toContain('comment_demand_insight');
  });

  it('发布后自互动：从首页搜索进、看完、点赞收藏、留一条评论钩子', () => {
    const publish = readFileSync(join(SKILLS_ROOT, 'ops-publish/SKILL.md'), 'utf8');
    expect(publish).toMatch(/唯一入口是平台首页的搜索框/);
    expect(publish).toMatch(/### 评论钩子/);
    expect(publish).toMatch(/不写空话/);
    expect(publish).not.toMatch(/从作品管理列表里点这一条\s*\n?\s*的标题进公开页/);

    const rules = readOpsRules();
    expect(rules).toMatch(/留一条评论钩子/);
    expect(rules).toMatch(/仅自己可见的作品做不了这一步/);
  });

  it('选题只从四类来源来，红线与自动加载层同步写受控开放口径', () => {
    const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
    expect(topic).toContain('评论受控开放');
    expect(topic).toContain('四个来源');
    expect(topic).not.toContain('需求是选题最强的输入');
    expect(topic).not.toContain('五类来源');
    expect(topic).not.toContain('评论线索');

    const rules = readOpsRules();
    expect(rules).toContain('可用于获客线索（`origin: benchmark`，3 天）和需求证据 / `comment_demand_insight` 候选');
    expect(rules).toContain('评论正文不做内容拆解、不进 `rules`');
    expect(rules).toContain('不拿做爆款归因');

    const claude = readSinoClaude();
    expect(claude).toContain('用途两种：获客线索');
    expect(claude).toContain('需求证据 / `comment_demand_insight` 候选');
    expect(claude).toContain('评论正文不做内容拆解、不进 `rules`');
    expect(claude).toContain('不拿做爆款归因');
  });

  it('平台证据可以用，至少一条仍是用户原话（2026-12-19）', () => {
    const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
    expect(topic).toContain('平台证据可以用，站外证据也可以');
    expect(topic).toContain('至少一条仍须是用户原话');
  });

  it('选题输入接 SKU：先读 SKU，卖点只引用原文，本地路径不进 --ref', () => {
    const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
    expect(topic).toContain('hamuna ops list sku --json');
    expect(topic).toContain('SKU：这条要宣传什么');
    expect(topic).toContain('--sku-id');
    expect(topic).toContain('用到的卖点：<引用 texts 原文或 brief 原句>');
    expect(topic).not.toContain('topic 没有专门的 SKU 字段');
    expect(topic).toContain('不要凭空编 SKU 卖点');
    expect(topic).toContain('不要把本地图片路径写进 `--ref`');
  });
});

// ---------------------------------------------------------------------------
// 访问运营数据只能点进去，不许拼 URL（用户 2026-12-10）
//
// 拼出来的深链（`/video/<id>`、`/creator-micro/...`）本机没验过。SPA 的深层路由靠页面里的
// 登录态和内部路由状态才成立，直接 open 往往给一个空页，`browser net` 记不到任何请求。
// 于是「没采到」被读成「这号没数据」，台账上落一个 0 —— 比空着坏得多，而且不报错。
//
// 这条测试盯的是文档里的**命令示例**：Agent 学的是例子。例子写错了，红线写十遍也没用。
// 只认 `hamuna browser open <目标>` 这种真实调用；正文里提到 `browser open` 这个词不算。
const DEEP_ROUTE_MARKERS = [
  '/creator-micro/', // 抖音创作者后台的深层路由
  '/data-center/', // 抖音数据看板 / 单作品数据
  '/video/', // 作品详情页（从 id 拼出来的那种）
  '/note/', // 小红书笔记详情
  '/user/', // 平台账号主页（应由 bench-find / profileUrl 给出，不是拿 uid 拼）
  '/article/manage', // 快手作品管理
  '/statistics/', // 小红书数据页
];

const BROWSER_OPEN_CALL = /hamuna browser open\s+["'`]?(https?:\/\/[^\s"'`]+|<[^>]+>)/;

function markdownFiles(root: string): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.md')) out.push(full);
    }
  };
  walk(root);
  return out.sort();
}

describe('访问运营数据只能从后台点进去', () => {
  const root = join(process.cwd(), 'agent-templates/sino');

  it('sino 文档里没有 `browser open <深链>` 的示例', () => {
    const files = markdownFiles(root);
    // 非空断言：目录写错时下面的循环空跑，测试会假绿。
    expect(files.length).toBeGreaterThan(20);

    const violations: string[] = [];
    for (const file of files) {
      readFileSync(file, 'utf8')
        .split('\n')
        .forEach((line, index) => {
          const match = BROWSER_OPEN_CALL.exec(line);
          if (!match) return;
          const marker = DEEP_ROUTE_MARKERS.find((m) => match[1].includes(m));
          if (!marker) return;
          violations.push(`${relative(process.cwd(), file)}:${index + 1} ${marker} → ${line.trim()}`);
        });
    }

    expect(
      violations,
      `这些地方要改成从 creatorHomeUrl / profileUrl 点进去（见 05-OPS.md「复盘与评论：从后台点进去，不拼 URL」）:\n${violations.join('\n')}`,
    ).toEqual([]);
  });

  it('红线文件里写着这条规则', () => {
    const rules = readOpsRules();
    expect(rules).toContain('从后台点进去，不拼 URL');
  });
});

describe('剧本创作工作室（script-writing-studio）', () => {
  const readSkill = (rel: string) => readFileSync(join(SKILLS_ROOT, rel), 'utf8');

  it('整包迁移：SKILL.md / 使用手册 / agents / 37 份 reference 都在，出处已登记', () => {
    const skill = readSkill('script-writing-studio/SKILL.md');
    expect(skill).toContain('版权声明：本 Skill 为原创开发，请认准正版，谨防盗版。');
    expect(skill).toContain('00-short-drama-workflow.md');
    expect(existsSync(join(SKILLS_ROOT, 'script-writing-studio/使用手册.md'))).toBe(true);
    expect(existsSync(join(SKILLS_ROOT, 'script-writing-studio/agents/openai.yaml'))).toBe(true);
    const refsDir = join(SKILLS_ROOT, 'script-writing-studio/references');
    const refs = readdirSync(refsDir).filter((name) => name.endsWith('.md'));
    expect(refs.length).toBeGreaterThanOrEqual(37);
    for (const ref of refs) {
      const body = readFileSync(join(refsDir, ref), 'utf8');
      const line = body.split(/\r?\n/).find((l) => l.startsWith('> **方法论来源**：'));
      expect(line, ref).toBeTruthy();
      expect(line, ref).toContain('script-writing-studio');
    }
    // 原包专科模块一个不少，路由能指到。
    for (const ref of [
      '01-script-creation.md',
      '01b-script-drafting.md',
      '02-script-doctor.md',
      '03-dialogue-expert.md',
      '05-asset-library.md',
      '04-ai-video-storyboard.md',
      '04b-camera-action-cheatsheet.md',
      '04b-free-combat.md',
      '04b-wuxia-weapons.md',
      '04b-superpower-action.md',
      '04b-battlefield-action.md',
      '06-seedance2-adapter.md',
      '06-seedance25-adapter.md',
      '07-post-music-sound-design.md',
    ]) {
      expect(existsSync(join(refsDir, ref)), ref).toBe(true);
    }
  });

  it('ops-produce 的 video_aigc 必调 script-writing-studio，产物与 plan 对齐 sino 接口', () => {
    const produce = readSkill('ops-produce/SKILL.md');
    expect(produce).toContain('../script-writing-studio/SKILL.md');
    expect(produce).toContain('../script-writing-studio/references/00-short-drama-workflow.md');
    const workflow = readSkill('script-writing-studio/references/00-short-drama-workflow.md');
    for (const token of [
      'ops/assets/<assetId>/script.md',
      'ops/assets/<assetId>/diagnosis.md',
      'ops/assets/<assetId>/assets.md',
      'ops/assets/<assetId>/storyboard.md',
      'ops/assets/<assetId>/direction.md',
      'ops/assets/<assetId>.plan.json',
      'formAspect',
      'estimatedDurationSec',
      '图 N：<角色>',
      'prompt_format',
      'hamuna media concat',
      'final.mp4',
      'generation-channels.md',
      '对白总字数「目标时长秒数 × 6 字/秒」是',
    ]) {
      expect(workflow, token).toContain(token);
    }
    // 生成规则 / 模型能力门仍归 ops-produce；闸门放行后由 studio 端到端执行资产图 + 视频 + 成片。
    expect(produce).toContain('端到端做完');
    expect(produce).toContain('不许由 ops-produce 自己写剧本');
    expect(produce).toContain('付费生成也由该 skill 执行');
    const assets = readSkill('script-writing-studio/references/05-asset-library.md');
    expect(assets).toContain('sino `video_aigc` 端到端：资产图实际生成');
    expect(assets).toContain('ops/assets/<assetId>/assets/');
    // 生成通道 / 模型能力门仍归 ops-produce，skill 不越权。
    const gate = readSkill('ops-produce/references/model-capability-gate.md');
    for (const token of [
      'hamuna vc status --json',
      'hamuna vc models --kind video --json',
      'videoModel === null',
      '最严交集',
      'capabilities.refs.image',
      'params.duration',
      'prompt.max_length',
      'prompt_format',
      'hamuna media concat',
    ]) {
      expect(gate, token).toContain(token);
    }
    // 分镜判据不再写死模型秒数 / 固定张数。
    expect(produce).not.toContain('agnes 12 秒');
    expect(produce).toContain('model-capability-gate.md');
  });

  it('分镜前必读媒体中心选定模型能力：参考资产数量/类型、秒数范围、prompt_format 都落进分镜', () => {
    const skill = readSkill('script-writing-studio/SKILL.md');
    const storyboard = readSkill('script-writing-studio/references/04-ai-video-storyboard.md');
    const core = readSkill('script-writing-studio/references/04-core-workflow.md');
    const assets = readSkill('script-writing-studio/references/05-asset-library.md');
    const seedance2 = readSkill('script-writing-studio/references/06-seedance2-adapter.md');
    const seedance25 = readSkill('script-writing-studio/references/06-seedance25-adapter.md');
    const workflow = readSkill('script-writing-studio/references/00-short-drama-workflow.md');
    for (const [name, text] of [
      ['SKILL.md', skill],
      ['04-ai-video-storyboard.md', storyboard],
      ['04-core-workflow.md', core],
      ['05-asset-library.md', assets],
      ['06-seedance2-adapter.md', seedance2],
      ['06-seedance25-adapter.md', seedance25],
      ['00-short-drama-workflow.md', workflow],
    ] as const) {
      expect(text, name).toContain('../ops-produce/references/model-capability-gate.md');
    }
    for (const token of [
      'hamuna vc status --json',
      'hamuna vc models --kind video --json',
      'capabilities.refs',
      'refs.image',
      'on !== true',
      'capabilities.params.duration',
      'min',
      'max',
      'default',
      'open',
      'capabilities.ops',
      'prompt_format',
      'hamuna media concat',
      '模型能力门优先',
    ]) {
      expect(skill, token).toContain(token);
    }
    expect(storyboard).toContain('模型能力硬前置');
    expect(storyboard).toContain('模型能力对账');
    expect(core).toContain('模型能力快照');
    expect(assets).toContain('capabilities.refs');
    expect(seedance2).toContain('模型能力门优先');
    expect(seedance25).toContain('模型能力门优先');
  });

  it('sino 无人值守适配：跳过开场白、不卡在等人回答，假设写进 direction.md 与 memory', () => {
    const workflow = readSkill('script-writing-studio/references/00-short-drama-workflow.md');
    for (const token of [
      '跳过开场白',
      '不能停在等人回答',
      '预览硬门',
      '假设与取舍写进',
      'memory/YYYY-MM-DD.md',
      '对话模式',
      'sino 流水线',
    ]) {
      expect(workflow, token).toContain(token);
    }
    // 短剧写作用子 Agent：主上下文不贴整篇剧本，单集独立任务。
    for (const token of [
      '必须启用子 Agent（Task / Subagent）写单集剧本',
      '整个单集由一个子 Agent 任务统稿',
      '不要把整篇剧本贴回主对话',
      '目标时长秒数 × 6 字/秒',
      '不铺垫、强冲突、快节奏',
      '人物小传',
      '故事梗概',
    ]) {
      expect(workflow, token).toContain(token);
    }
  });

  it('发布前押注：produce 置 ready 必写，publish 发布后冻结，review 先对账再提炼', () => {
    const produce = readSkill('ops-produce/SKILL.md');
    expect(produce).toContain('--prediction');
    expect(produce).toContain('一句话押注');
    expect(produce).toContain('--status ready');

    const publish = readSkill('ops-publish/SKILL.md');
    expect(publish).toContain('prediction');
    expect(publish).toContain('别再动它');
    expect(publish).toContain('拒改');

    const review = readSkill('ops-review/SKILL.md');
    expect(review).toContain('先对账：发布前押注');
    expect(review).toContain('--predictionVerdict');
    for (const verdict of ['hit', 'partial', 'miss']) {
      expect(review, verdict).toContain(verdict);
    }
    expect(review).toContain('miss');

    const opsRules = readOpsRules();
    expect(opsRules).toContain('--prediction');
    expect(opsRules).toContain('--prediction-verdict');

    const cliSkill = readFileSync(
      join(process.cwd(), 'bundled-skills/hamuna-cli/SKILL.md'),
      'utf8',
    );
    expect(cliSkill).toContain('--prediction');
    expect(cliSkill).toContain('--predictionVerdict');
  });

  it('公众号分支：排版走转换器，只存草稿不群发，回读后才写 published', () => {
    // 公众号没有已核实的发布页 / 判词词表：browser publish 点下去只会回
    // 「nothing confirmed it」，分清草稿与发布是本分支的核心约束。
    const article = readSkill('ops-produce/references/wechat-mp-article.md');
    for (const token of ['1–64', '0–120', '20000', '900×383', 'wechat_html.mjs', '阅读原文']) {
      expect(article, token).toContain(token);
    }
    const produce = readSkill('ops-produce/SKILL.md');
    expect(produce).toContain('wechat-mp-article.md');
    expect(produce).toContain('wechat_html.mjs');

    const publish = readSkill('ops-publish/SKILL.md');
    expect(publish).toContain('wechat-mp-publish.md');
    expect(publish).toContain('保存为草稿');
    expect(publish).toContain('草稿已建');
    expect(publish).toMatch(/不点群发|不替本人/);

    const branch = readSkill('ops-publish/references/wechat-mp-publish.md');
    for (const token of [
      '保存为草稿',
      '草稿已建 ≠ 已发布',
      'in_draft_box',
      '--note',
      'platform-work-id',
      'unverified',
    ]) {
      expect(branch, token).toContain(token);
    }
    expect(publish).toContain('--status in_draft_box');
    const opsRules = readOpsRules();
    expect(opsRules).toContain('in_draft_box');
    // 转换器文件必须真在 references 目录里，不是只被文档点名。
    expect(
      existsSync(join(SKILLS_ROOT, 'ops-produce/references/wechat_html.mjs')),
    ).toBe(true);
  });

  it('去 AI 味门包含写前真实素材、陌生人开头、人话保真与自审简报（G54）', () => {
    const gate = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/references/ai-flavor-gate.md'),
      'utf8',
    );
    expect(gate).toContain('第零层：写前真实素材闸门');
    expect(gate).toContain('先问能给什么');
    expect(gate).toContain('不编经历');
    expect(gate).toContain('[待补充]');
    expect(gate).toContain('陌生人视角验收');
    expect(gate).toContain('前 6 个字');
    expect(gate).toContain('前 50 个字');
    expect(gate).toContain('老粉暗语清零');
    expect(gate).toContain('人话保真');
    expect(gate).toContain('只做删病句、去重复、顺语序、核红线');
    expect(gate).toContain('自审简报');
    expect(gate).toContain('不加进 plan schema');
    const produce = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/SKILL.md'),
      'utf8',
    );
    expect(produce).toContain('第零层真实素材闸门');
    expect(produce).toContain('自审简报');
  });

  it('每条形态分支都必须显式过去 AI 味门，视频旁白统一落 copy.md ## 口播（G55）', () => {
    const skill = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/SKILL.md'),
      'utf8',
    );
    const aigcStart = skill.indexOf('### `video_aigc`');
    const clipStart = skill.indexOf('### `video_clip`', aigcStart);
    const aigc = skill.slice(aigcStart, clipStart);
    expect(aigc).toContain('过质量闸');
    expect(aigc).toContain('ai-flavor-gate.md');
    expect(aigc).toContain('`## 口播`');
    expect(aigc).toContain('不过不许往下走');
    const oralStart = skill.indexOf('### `video_oral`', clipStart);
    const clip = skill.slice(clipStart, oralStart);
    expect(clip).toContain('过质量闸');
    expect(clip).toContain('ai-flavor-gate.md');
    expect(clip).toContain('不过不许出片');
    const oral = skill.slice(oralStart, skill.indexOf('## 产物放哪', oralStart));
    expect(oral).toContain('过质量闸');
    expect(oral).toContain('ai-flavor-gate.md');
    expect(oral).toContain('不过不许出片');
    expect(oral).toContain('`## 口播`');
    expect(skill).toContain('视频形态一样');
    expect(skill).toContain('发布前自检');
    expect(skill).toMatch(/去 AI 味门真跑过/);
  });

  it('选题加连载挂钩门、复盘加规则定期瘦身（G56）', () => {
    const topic = readFileSync(
      join(SKILLS_ROOT, 'ops-topic/SKILL.md'),
      'utf8',
    );
    expect(topic).toContain('连载挂钩门');
    expect(topic).toContain('挂得进系列');
    expect(topic).toContain('下期选题关系');
    expect(topic).toContain('口播 / 正文结尾不念');
    expect(topic).toContain('热点题可以豁免挂系列');
    expect(topic).toContain('一批题全是这种');
    const review = readFileSync(
      join(SKILLS_ROOT, 'ops-review/SKILL.md'),
      'utf8',
    );
    expect(review).toContain('规则定期瘦身');
    expect(review).toContain('每累计复盘 5–10 条');
    expect(review).toContain('合并表达重复');
    expect(review).toContain('不自动改');
    expect(review).toContain('不自动删规则');
    expect(review).toContain('ops remove rule --id');
  });

  it('每个平台都有独立发布规范：主流程平台无关，现场发现与用户纠偏要沉淀回该平台规范（G57 A4）', () => {
    const skill = readFileSync(join(SKILLS_ROOT, 'ops-publish/SKILL.md'), 'utf8');
    const platforms = [
      ['douyin', 'publish-douyin.md'],
      ['xiaohongshu', 'publish-xiaohongshu.md'],
      ['kuaishou', 'publish-kuaishou.md'],
      ['weixin-channels', 'publish-weixin-channels.md'],
      ['bilibili', 'publish-bilibili.md'],
      ['zhihu', 'publish-zhihu.md'],
      ['wechat-mp', 'wechat-mp-publish.md'],
    ] as const;
    for (const [id, file] of platforms) {
      expect(skill, id).toContain(`references/${file}`);
      expect(skill, id).toContain('| `' + id + '` | `references/' + file + '` |');
      expect(existsSync(join(SKILLS_ROOT, 'ops-publish/references', file)), file).toBe(true);
    }
    // 主流程不再硬编码抖音专属选择器；它们收进 publish-douyin.md。
    for (const token of ['data-e2e', 'cover-aR0IPJ', 'semi-tag-content', '添加作品标题', '选择音乐']) {
      expect(skill, token).not.toContain(token);
    }
    const douyin = readSkill('ops-publish/references/publish-douyin.md');
    for (const token of ['添加作品标题', 'cover-aR0IPJ', 'data-e2e', '作品管理']) {
      expect(douyin, token).toContain(token);
    }
    // 每个平台规范都要写清：现场发现、待实测不能编、用户纠偏后写回本文件。
    for (const [, file] of platforms) {
      const doc = readSkill(`ops-publish/references/${file}`);
      expect(doc, file).toContain('现场');
      expect(doc, file).toMatch(/用户纠偏/);
      expect(doc, file).toContain('写回本文件');
    }
    // 非抖音平台规范必须诚实标出未实测，不许写假选择器。
    for (const file of ['publish-xiaohongshu.md', 'publish-kuaishou.md', 'publish-weixin-channels.md', 'publish-bilibili.md', 'publish-zhihu.md']) {
      const doc = readSkill(`ops-publish/references/${file}`);
      expect(doc, file).toContain('待实测');
      expect(doc, file).not.toMatch(/data-e2e|semi-select-option|cover-aR0IPJ/);
    }
    expect(skill).toMatch(/走通之后\*\*把实测结果沉淀回该平台的发布规范/);
    expect(skill).toMatch(/等用户纠偏/);
  });

  it('视频画幅同样必填：门禁、schema、05-OPS 三处口径一致（G57 A5）', () => {
    const produce = readSkill('ops-produce/SKILL.md');
    expect(produce).toContain('`image_text` / `video_aigc` / `video_clip` / `video_oral` 必填，仅 `text_only` 可空');
    expect(produce).not.toContain('视频可空');
    expect(produce).toMatch(/`form` 是 `image_text \/ video_aigc \/ video_clip \/ video_oral` 且 `topic\.formAspect` 为空/);
    const ops = readOpsRules();
    expect(ops).toContain('只有 `text_only` 没有画幅');
    expect(ops).toContain('不推断、不回退平台默认值');
  });

  it('图文先定文案过活人感与质量闸，再排版出图（G57 B1；G163 改用 liveness）', () => {
    const produce = readSkill('ops-produce/SKILL.md');
    const imageText = produce.slice(produce.indexOf('### `image_text`'), produce.indexOf('### `text_only`'));
    expect(imageText).toContain('文案先过三道闸，再动图');
    expect(imageText).toContain('不过不许排图 / 出图，也不许调任何付费生成');
    const gate = imageText.indexOf('清单 B. 图文正文');
    const layout = imageText.indexOf('**图文卡片走 `baoyu-xhs-images` skill**');
    const render = imageText.indexOf('hamuna vc t2i|i2i');
    expect(gate).toBeGreaterThan(-1);
    expect(layout).toBeGreaterThan(gate);
    expect(render).toBeGreaterThan(layout);
  });

  it('autoRun 下自审两门+质量闸代 plan 确认，有人会话仍硬等预览点头（G57 B2）', () => {
    const produce = readSkill('ops-produce/SKILL.md');
    expect(produce).toContain('`plan.json` 标 `"autoApproved": true`');
    expect(produce).toMatch(/全分支（图文 \/ 视频 \/ 纯文字）的 plan 确认都按这一条/);
    expect(produce).toMatch(/例外\*\*：`settings\.autoRun` 下由自审三道闸代点头/);
    expect(produce).not.toMatch(/^- 不要在没确认 plan 的情况下开始产出成品。$/m);
  });

  it('音轨引用指向 video_aigc 第 8 步，不再写错位步号（G57 B3）', () => {
    const produce = readSkill('ops-produce/SKILL.md');
    expect(produce).toContain('（音轨默认自带，拆分拼接统一全有；外部口播 / BGM 没有混音通道，见第 8 步）');
    expect(produce).not.toContain('音轨见第 7 步');
    const ops = readOpsRules();
    expect(ops).toContain('见 ops-produce 第 8 步');
    expect(ops).not.toContain('见 ops-produce 第 6 步');
  });

  it('选题剩下硬门是四道（含连载挂钩），不再写三道门（G57 C1）', () => {
    const topic = readSkill('ops-topic/SKILL.md');
    expect(topic).toContain('过剩下的四道门**（差异化 / 可行性 / 合规 / 连载挂钩）');
    expect(topic).not.toContain('剩下的三道门');
  });

  it('未来排期在 autoRun 开时允许到点无人值守发，未开仍要人亮页面（G57 C2）', () => {
    const schedule = readSkill('ops-schedule/SKILL.md');
    expect(schedule).toMatch(/`autoRun` 没开\*\*：\*\*明说「到点需要你把这一条亮出来说一声」/);
    expect(schedule).toMatch(/`autoRun` 已开[\s\S]{0,120}到点由心跳 \/ 定时任务按 `ops-publish` 无人值守发/);
    expect(schedule).toMatch(/`autoRun` 没开时不要写「已排期，到点自动发布」/);
    const pipeline = readSkill('ops-pipeline/SKILL.md');
    expect(pipeline).not.toContain('排期不是发布。不要写“到点自动发布”。');
  });

  it('ops-topic 定标题过活人感规则、ops-produce 定文案过 liveness，发布只逐字取（G163）', () => {
    const publish = readSkill('ops-publish/SKILL.md');
    expect(publish).toContain('发布这一步不润色、不改写，也不允许现场改字');
    expect(publish).not.toContain('送 `shuorenhua` 的轮次');
    expect(publish).not.toContain('每次上传前送一次');
    expect(publish).toMatch(/退回 `ops-produce` 改 `copy\.md` 并按 `liveness\.md` 重过活人感与去 AI 味自评/);
    expect(publish).toMatch(/退回 `ops-topic` 改 `topic\.title`（重过活人感规则）并同步 `copy\.md`/);

    const topic = readSkill('ops-topic/SKILL.md');
    expect(topic).toContain('标题在这里定稿，文案在 `ops-produce` 定稿');
    expect(topic).toContain('`copy.md` 的标题逐字取 `topic.title`');
    expect(topic).toMatch(/要改标题回这里 `ops update topic --title`/);

    const produce = readSkill('ops-produce/SKILL.md');
    expect(produce).toContain('选题标题已在 `ops-topic` 按活人感规则定稿，这里不改');
    expect(produce).toContain('具体文案（正文 / 话题 / 口播）在这一步（出内容前）按 `liveness.md` 定下来并过五维自评');
    expect(produce).not.toContain('选题标题和具体文案都在这一步（出内容前）定下来');
    expect(produce).not.toContain('发布前再跑一遍');

    const cc = readSkill('ops-publish/references/copy-consistency.md');
    expect(cc).toContain('发布时只逐字取，不再改写、不改字');
    expect(cc).toContain('必须改标题时回 `ops-topic` 改 `topic.title`');
  });

  it('最终发布稿在回读核实之后才追加，填框/失败都不写（G57 D2）', () => {
    const publish = readSkill('ops-publish/SKILL.md');
    expect(publish).toContain('**回读核实之后才追加**（附时间与平台）；填框后、发布按钮没点动、发布失败都不追加');
    expect(publish).toContain('「没写=没发过」');
    const cc = readSkill('ops-publish/references/copy-consistency.md');
    expect(cc).toContain('发布回读核实之后才追加');
  });

  it('选素材条件是四条都要满足，不再写三条（G57 D3）', () => {
    const publish = readSkill('ops-publish/SKILL.md');
    expect(publish).toContain('选素材的条件，四条都要满足：');
    expect(publish).not.toContain('选素材的条件，三条都要满足');
  });

  it('browser publish 是五道闸（含有人在看 + G136 服务端合规闸），不再写三道 / 四道（G57 D4 → G136）', () => {
    const publish = readSkill('ops-publish/SKILL.md');
    expect(publish).toContain('它有五道自己的闸：');
    expect(publish).toContain('绕过上面五道闸');
    expect(publish).not.toContain('三道自己的闸');
    expect(publish).not.toContain('四道自己的闸');
  });

  it('公众号分支替代 4–9 步、群发回读后照做自互动，第 7/9 条去重（G57 D5）', () => {
    const publish = readSkill('ops-publish/SKILL.md');
    const branch = publish.slice(publish.indexOf('## 公众号（wechat-mp）分支'), publish.indexOf('## 9. 完整消费'));
    expect(branch).not.toContain('\n9. ');
    expect((branch.match(/本人群发/g) ?? []).length).toBeGreaterThan(0);
    expect(branch).toMatch(/回读置 `published` 之后按第 9 步做完整消费 \+ 自互动/);
    expect(branch).not.toContain('第 9 步自互动不适用');
    const ref = readSkill('ops-publish/references/wechat-mp-publish.md');
    expect(ref).toContain('**替代 `ops-publish` 第 4–9 步**');
    expect(ref).toMatch(/本人群发并回读置 `published` 之后，按 `ops-publish` §9 做完整消费 \+ 自互动/);
    expect(ref).toContain('存草稿阶段（`in_draft_box`）不做自互动、不进复盘队列');
  });
});

describe('内容制作 SOP 四条裁决（2026-12-19）', () => {
  it('text_only plan 有 body，image_text / video_aigc 的 plan 有 materialRef 物料路径', () => {
    const skill = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    // text_only 的正文在 plan 里有字段，不能只有 outline 占位。
    expect(skill).toMatch(/\*\*`text_only`\*\*：`outline\[\]`（章节标题 \+ 每节要点）、`title`、`body`（正文，逐字取自 `copy\.md`）/);
    // 选中的物料路径进 plan，不只记 --source-ref。
    expect(skill).toMatch(/images\[\]`（每张 `\{role: cover\|illustration, prompt, text_on_image\?, composition\?, materialRef\?\}/);
    expect(skill).toMatch(/scenes\[\]`（`\{prompt, durationSec, transition\?, narration\?, materialRef\?\}/);
    expect(skill).toContain('写进 plan 的 `materialRef`');
  });

  it('问人 / 停下报人只在有人交互的会话；无人值守不停下来等人', () => {
    const skill = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(skill).toContain('所有「问人 / 等确认 / 停下报人」都只适用于有人交互的会话');
    expect(skill).toContain('有人在交互的会话重跑前问一句；无人值守轮次没有人可问，自己判断重跑');
    expect(skill).not.toContain('每张重跑前问一句');
    expect(skill).toContain('缺物料就停（仅限有人交互的会话）');
    const vd = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/visual-director.md'), 'utf8');
    expect(vd).not.toContain('**需要重跑的问一句再跑**');
    expect(vd).toContain('有人在交互的会话重跑前问一句');
    const gc = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/generation-channels.md'), 'utf8');
    expect(gc).toContain('有人在交互的会话重跑前问一句');
  });
});

describe('内容制作 SOP 三条裁决：plan 确认字段 / 文档顺序 / 画幅单一来源（2026-12-19）', () => {
  it('autoApproved 与依据进 envelope，无人值守 confirmedAt 留空', () => {
    const skill = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(skill).toMatch(/`autoApproved\?`（无人值守自审通过时写 `true`；有人确认就不写）/);
    expect(skill).toMatch(/`autoApprovedBasis\?`（自审通过依据的条目名，`string\[\]`；仅 `autoApproved: true` 时填）/);
    expect(skill).toContain('依据哪几条写进 `autoApprovedBasis`，`confirmedAt` 留空');
    const workflow = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/00-short-drama-workflow.md'), 'utf8');
    expect(workflow).toContain('autoApproved? / autoApprovedBasis?');
  });

  it('顺序固定：草稿 → 按 liveness.md 重写活人感并过三道闸 → copy.md 定稿 → 逐字回填 plan → 排图 / 分镜 / 生成', () => {
    const skill = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(skill).toContain('**先出内容脚本草稿**（还不写进 plan）');
    expect(skill).toContain('**顺序固定：草稿 → 按 `liveness.md` 重写活人感并过三道闸 → `copy.md` 定稿 → 从 `copy.md` 逐字回填 plan（`title` / `body` / `script` / `narration` / `scenes[]`）→ 排图 / 分镜 / 生成**');
    expect(skill).not.toContain('**先出内容脚本**（写进 plan）');
    const imageText = skill.slice(skill.indexOf('### `image_text`'), skill.indexOf('### `text_only`'));
    expect(imageText).toContain('写成文案草稿（**还不写进 plan**）');
    expect(imageText).toContain('定稿后再写 plan，`title` / `body` / `hashtags` 逐字取自 `copy.md`');
  });

  it('画幅单一来源：plan 不再有 aspectRatio，只认 envelope 的 formAspect', () => {
    const skill = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(skill).not.toContain('aspectRatio');
    expect(skill).toContain('画幅只认 envelope 的 `formAspect`（即 `topic.formAspect`）');
    const workflow = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/00-short-drama-workflow.md'), 'utf8');
    expect(workflow).not.toContain('aspectRatio');
    expect(workflow).toContain('画幅只认 envelope 的 `formAspect`（即 `topic.formAspect`）');
  });
});

describe('内容制作 SOP 三条裁决：质量闸硬闸 / 跑两次 / 三道闸口径统一（2026-12-20）', () => {
  it('质量闸不过不许交付：三闸共用 3 轮仍不过停在 draft 写卡点', () => {
    const gate = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/quality-gate.md'), 'utf8');
    expect(gate).toContain('本关是**硬闸**：不过不许往下走，没有「先交付再说」');
    expect(gate).toContain('3 轮仍不达标：**不交付、不置 `ready`**，这条停在 `draft`');
    expect(gate).toContain('三道闸（合规关 / 去 AI 味门 / 本关）共用同一个 `rounds` 记账');
    expect(gate).not.toContain('交付当前版本并说明问题在哪');
  });

  it('质量闸跑两次：文字阶段查文本，成品阶段查图片 / 视频文件', () => {
    const gate = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/quality-gate.md'), 'utf8');
    expect(gate).toContain('## 什么时候跑：跑两次');
    expect(gate).toContain('**文字阶段（plan 确认前，生成 / 排版之前）**');
    expect(gate).toContain('**成品阶段（`ready` 之前，成品在手）**');
    expect(gate).toContain('生成前的文字阶段没有图片 / 视频文件可查');
    const skill = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(skill).toContain('综合质量闸成品阶段跑过');
  });

  it('三道闸口径统一，两个五维评分各管各的都要达阈值', () => {
    const skill = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(skill).not.toContain('两道门');
    expect(skill).toContain('脚本过三道闸：合规关 + 去 AI 味门 + 综合质量闸');
    const gate = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/quality-gate.md'), 'utf8');
    expect(gate).toContain('本关五维 ≥35/50');
    expect(gate).toContain('去 AI 味门另有一套五维 ≥45/50，两套评分各管各的、都要达阈值');
    const flavor = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/ai-flavor-gate.md'), 'utf8');
    expect(flavor).toContain('**本门阈值 ≥45/50**');
    expect(flavor).toContain('两套独立评分，\n各管各的、都要达阈值');
  });
});

describe('内容制作 SOP 三条裁决：降级限定平台形态 / 画幅残留清理 / 公众号 formAspect 分工（2026-12-20）', () => {
  it('跨平台固定形态之间不能降级，只有同平台允许形态才可换并写 downgrade-note', () => {
    const gate = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/compliance-gate.md'), 'utf8');
    expect(gate).not.toContain('换形态做（`video_aigc` → `image_text`）');
    expect(gate).toContain('**跨平台的固定形态不能降级。**');
    expect(gate).toContain('同一平台形态表内允许的形态之间才可换');
    expect(gate).toContain('../../ops-publish/references/publish-gates.md');
    const ops = readOpsRules();
    expect(ops).not.toContain('已降级为图文');
    expect(ops).toContain('只在**同一平台允许的形态之间**写');
  });

  it('画幅只认 formAspect：小红书不再有 3:4 参考值，16:9 不归视频号和公众号配图', () => {
    const gates = readFileSync(join(SKILLS_ROOT, 'ops-publish/references/publish-gates.md'), 'utf8');
    expect(gates).not.toContain('3:4 竖版 1080×1440');
    expect(gates).toContain('与 `formAspect` 一致，不设平台默认比例');
    const gc = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/generation-channels.md'), 'utf8');
    expect(gc).not.toContain('那是给视频号和公众号配图的');
  });

  it('公众号封面固定 2.35:1，formAspect 仍必填但只作用于正文配图', () => {
    const art = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/wechat-mp-article.md'), 'utf8');
    expect(art).toContain('**封面比例固定按本条，不由 `formAspect` 推出**');
    expect(art).toContain('`formAspect` 在公众号仍必填');
    const skill = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(skill).toContain('不由 `formAspect` 推出；`formAspect` 仍必填，只作用于正文配图比例');
  });
});

describe('内容制作 SOP 三条裁决：生成通道换形态 / 删除幽灵平台 / 写死画幅清理（2026-12-20）', () => {
  it('生成通道不再写视频降级成图文，换形态只在同平台允许形态之间', () => {
    const gc = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/generation-channels.md'), 'utf8');
    expect(gc).toContain('换形态不能自己定');
    expect(gc).toContain('跨平台的固定形态之间不能降级');
    expect(gc).toContain('只有同一平台允许的形态之间才可换');
    expect(gc).not.toContain('退回 `image_text`');
  });

  it('ops-produce 参考不再把微博当平台（平台 id 只有 7 个）', () => {
    const files = [
      'ops-produce/references/visual-director.md',
      'ops-produce/references/hashtag-strategy.md',
      'ops-produce/references/hook-title-formulas.md',
      'ops-produce/references/content-formats.md',
    ];
    for (const f of files) {
      expect(readFileSync(join(SKILLS_ROOT, f), 'utf8')).not.toContain('微博');
    }
  });

  it('content-formats / launch-standard 不再写死平台画幅，video-script 死引用改指 script-writing-studio', () => {
    const cf = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/content-formats.md'), 'utf8');
    expect(cf).not.toContain('1080×1440');
    expect(cf).not.toContain('9:16');
    expect(cf).not.toContain('16:9');
    expect(cf).toContain('只认 `topic.formAspect`');
    expect(cf).not.toContain('video-script');
    expect(cf).toContain('script-writing-studio');
    const ls = readFileSync(join(SKILLS_ROOT, 'ops-direction/references/launch-standard.md'), 'utf8');
    expect(ls).toContain('只认 `topic.formAspect`');
    expect(ls).not.toContain('竖版 9:16（1080×1920）');
  });
});

describe('内容制作 SOP 三条裁决：费用确认口径 / 长度按粉丝量分档 / 小红书封面与配图通道（2026-12-20）', () => {
  it('费用只确认一次：plan 确认前查 vc credits，不再另设生成前报人闸', () => {
    const gate = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/model-capability-gate.md'), 'utf8');
    expect(gate).toContain('hamuna vc credits');
    expect(gate).toContain('plan 确认就是这笔钱的确认');
    expect(gate).not.toContain('生成前估算费用报人');
    expect(gate).not.toContain('本 skill 不直接生成');
    const skill = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(skill).toContain('**付费形态在 plan 确认前先看余额**');
    expect(skill).toContain('不另设「生成前报人」确认闸');
  });

  it('模板长度按粉丝量分档：起号期优先完播率，粉丝量上来后再做长内容', () => {
    const cf = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/content-formats.md'), 'utf8');
    expect(cf).toContain('**长度按粉丝量分档：**');
    expect(cf).toContain('优先保完播率');
    expect(cf).toContain('起号期一律按上限砍');
    expect(cf).toContain('起号期 15–30s，粉丝量上来后 30–60s');
    const xhs = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/xiaohongshu-viral-methodology.md'), 'utf8');
    expect(xhs).toContain('起号期 0–5k 优先保完播率');
    expect(xhs).toContain('只做 4–5 张');
  });

  it('小红书方法论不再把纯文字卡片丢给文生图，封面视觉与通道指回 ops-produce', () => {
    const xhs = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/xiaohongshu-viral-methodology.md'), 'utf8');
    expect(xhs).not.toContain('代码生成或文生图');
    expect(xhs).not.toContain('只有纯文字/概念卡才用文生图');
    expect(xhs).not.toContain('没有实拍就按素材流程生成');
    expect(xhs).toContain('baoyu-xhs-images');
    expect(xhs).toContain('hamuna vc');
    expect(xhs).toContain('封面视觉与通道以 `generation-channels.md` §3.8–§3.9 为准');
    expect(xhs).not.toContain('xhs_render');
  });
});

describe('封面文案 / hashtag / 合规话术三条裁决（2026-12-20 G65）', () => {
  it('封面字数与一致性统一到 15 字 + 封面中部文字 = 标题前 15 字', () => {
    const vd = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/visual-director.md'), 'utf8');
    expect(vd).not.toContain('压到 12 字以内');
    expect(vd).not.toContain('不要求一致，但不要一字不差');
    expect(vd).toContain('压到 15 字以内');
    expect(vd).toContain('封面中部文字 = 标题前 15 字');
    expect(vd).toContain('主标题压到 15 字以内');
    const htf = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/hook-title-formulas.md'), 'utf8');
    expect(htf).toContain('标题前 15 字 = 封面中部文字');
    const cf = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/content-formats.md'), 'utf8');
    expect(cf).toContain('≤15 字');
    expect(cf).toContain('封面中部文字取标题核心（≤15 字；抖音作品标题按 20 字节压，见 `../../ops-publish/references/copy-consistency.md`）');
  });

  it('hashtag：定位标签固定 3 个，热点标签每篇轮换，总数按平台档位', () => {
    const doc = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/hook-title-formulas.md'), 'utf8');
    expect(doc).toContain('定位标签固定 3 个，热点标签每篇轮换');
    expect(doc).toContain('不要每条用完全相同的标签组');
    expect(doc).toContain('抖音 3–5 / 快手 3–5 / 小红书 5–10 / B站 4–10 / 视频号少而准');
    expect(doc).not.toContain('固定 4–5 个 hashtag');
    expect(doc).not.toContain('一套固定用；');
    const ls = readFileSync(join(SKILLS_ROOT, 'ops-direction/references/launch-standard.md'), 'utf8');
    expect(ls).not.toContain('定位标签固定 3 个，热点标签每篇轮换');
    expect(ls).toContain('唯一源是 `ops-produce/references/hook-title-formulas.md`');
    const hs = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/hashtag-strategy.md'), 'utf8');
    expect(hs).toContain('定位标签不轮换；其余大流量 / 热点标签每篇轮换，避免整组完全重复');
  });

  it('模板不再推荐 compliance-gate 列为刷屏话术的「姐妹们冲 / 链接在评论」', () => {
    const cf = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/content-formats.md'), 'utf8');
    expect(cf).not.toContain('姐妹们冲');
    expect(cf).toContain('收藏引导（"码住"、"收藏慢慢看"）');
    const cst = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/copy-structure-templates.md'), 'utf8');
    expect(cst).not.toContain('姐妹们冲');
    expect(cst).not.toContain('链接在评论');
    expect(cst).toContain('软性引导（收藏慢慢看 / 评论区告诉我 / 自行搜索）');
    const gate = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/compliance-gate.md'), 'utf8');
    expect(gate).toContain('「买它」「冲」「闭眼入」等刷屏式话术');
  });
});

describe('画幅残留 / 合规兜底三选项 / hot-riding 引用三条裁决（2026-12-20 G66）', () => {
  it('quality-gate 与发布前自检的画幅口径只认 topic.formAspect', () => {
    const qg = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/quality-gate.md'), 'utf8');
    expect(qg).not.toContain('竖屏 9:16 / 横屏 16:9 / 正方形');
    expect(qg).toContain('尺寸符合 `topic.formAspect` 对应像素');
    expect(qg).toContain('generation-channels.md` §3.9');
    const skill = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(skill).not.toContain('画幅 / 时长 / 文件格式符合平台要求');
    expect(skill).toContain('画幅符合 `topic.formAspect`；时长 / 文件格式符合平台要求');
  });

  it('compliance-gate 三个兜底选项都在表格里（放弃 / 换形态 / 人工改写）', () => {
    const gate = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/compliance-gate.md'), 'utf8');
    expect(gate).toContain('三个选项由人来定');
    expect(gate).toContain('| 换形态后重跑（仅同平台允许形态之间） |');
    expect(gate).toContain('| 放弃这条选题 |');
    expect(gate).toContain('| 人工改写后重跑 |');
    const skill = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(skill).toContain('三个兜底选项（放弃 / 换形态 / 人工改写）全在 `compliance-gate.md` 里');
  });

  it('visual-director 的 hot-riding 引用指向真实路径', () => {
    const vd = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/visual-director.md'), 'utf8');
    expect(vd).not.toContain('（`hot-riding.md`「五、风险」）');
    expect(vd).toContain('`../../ops-signal/references/hot-riding.md`「五、风险」');
  });
});

describe('报价文案模板适用范围 / 标题示例限流词 / 公众号封面标题三条裁决（2026-12-20 G67）', () => {
  it('SKILL.md 的两个形态不再让带货模板库搭结构 / 选长文骨架', () => {
    const skill = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(skill).not.toContain('`copy-structure-templates.md` 搭结构');
    expect(skill).toContain('`content-formats.md` 选结构（只有带货 / 详情页 / 信息流这类明确推产品时才用 `copy-structure-templates.md`）');
    expect(skill).not.toContain('`copy-structure-templates.md` 选长文骨架');
    expect(skill).toContain('从 `content-formats.md`「长文骨架」的 8 种里选一个');
    const cf = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/content-formats.md'), 'utf8');
    expect(cf).toContain('## 长文骨架（知乎 `text_only` / 公众号图文长文通用）');
    expect(cf).toContain('| data-first | 有硬数字、结果结论 | 一个反直觉的数据 |');
    const wm = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/wechat-mp-article.md'), 'utf8');
    expect(wm).toContain('8 种长文骨架见 `content-formats.md`「长文骨架」');
    const cst = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/copy-structure-templates.md'), 'utf8');
    expect(cst).toContain('本文件只保留**带货文案类型结构模板 + 分段写法**');
  });

  it('hook-title-formulas 的 T7 示例不再用合规关列为限流词的「闭眼入」', () => {
    const f = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/hook-title-formulas.md'), 'utf8');
    expect(f).not.toContain('{人群}闭眼入的{品类}');
    expect(f).toContain('{人群}都在用的{品类}');
    expect(f).toContain('公式与示例里的词也要过 `compliance-gate.md` 的小红书限流词清单');
  });

  it('规则 4 标注公众号例外，wechat-mp 的封面标题分工保留', () => {
    const f = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/hook-title-formulas.md'), 'utf8');
    expect(f).toContain('**公众号除外**：平台标题最长 64 字、封面是 2.35:1 + 1:1 双构图');
    const ls = readFileSync(join(SKILLS_ROOT, 'ops-direction/references/launch-standard.md'), 'utf8');
    expect(ls).not.toContain('**公众号除外**：平台标题最长 64 字、封面是 2.35:1 + 1:1 双构图');
    expect(ls).toContain('不一致按搬运降权处理；公众号除外，见 `hook-title-formulas.md` 规则 4');
    const wm = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/wechat-mp-article.md'), 'utf8');
    expect(wm).toContain('平台标题与封面标题分工：平台标题说主题与对象，封面标题说疑问 / 判断 / 阅读吸引点，不重复长标题');
  });
});

describe('音轨统一全有 / 镜头时长下限 / 纯文字卡片禁 emoji 三条裁决（2026-12-20 G68）', () => {
  it('SKILL 与 generation-channels 拆分守则统一为「音轨全有」，不再出现「全无（都走 agnes）」', () => {
    const skill = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(skill).not.toContain('全无（都走 agnes）');
    expect(skill).not.toContain('音轨要么全有');
    expect(skill).toContain('音轨**统一全有**（默认\n   全部带音轨：agnes 自带；seedance 显式传 `generate_audio=true`');
    const ch = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/generation-channels.md'), 'utf8');
    expect(ch).not.toContain('音轨必须全有或全无');
    expect(ch).not.toContain('所以「都走 agnes」天然满足这一条');
    expect(ch).toContain('**音轨统一全有**（默认全部带音轨）');
  });

  it('visual-director 镜头时长表补模型 duration.min 下限，并说明 1–3 秒是叙事切点', () => {
    const vd = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/visual-director.md'), 'utf8');
    expect(vd).toContain('| 下限 | **当前默认模型 `capabilities.params.duration.min`**');
    expect(vd).toContain('[min, max] 收口 —— 1–3 秒是叙事切点，单个生成任务落不进区间（两模型 min 都是 5 秒）');
    expect(vd).not.toContain('再看选中模型的\nmax 收口');
  });

  it('小红书纯文字卡片素材行不再写 emoji，与 visual-director 禁大 emoji 一致', () => {
    const m = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/xiaohongshu-viral-methodology.md'), 'utf8');
    expect(m).not.toContain('纯色背景 + emoji');
    expect(m).toContain('| **纯文字卡片** | 纯色背景 + 色块 / 字号层级 |');
    const vd = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/visual-director.md'), 'utf8');
    expect(vd).toContain('**视觉不要靠大 emoji / 手写感**');
  });
});

describe('SKILL 时长下限同步 / 合规关 CTA 放宽 / 公众号外链对齐 三条裁决（2026-12-20 G69）', () => {
  it('SKILL.md 视频单镜时长同时要求模型 duration 的 [min, max] 区间', () => {
    const skill = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(skill).toContain('`capabilities.params.duration` 的 `[min, max]` 区间**');
    expect(skill).not.toContain('`capabilities.params.duration.max`**（`hamuna vc status --json` 看 `videoModel`');
    expect(skill).toContain('1–3 秒是叙事切点，单个任务落不进区间，按 min 生成、剪辑时再切');
  });

  it('compliance-gate 抖音诱导互动只禁机械 / 利诱 / 堆叠，自然 CTA 可接受', () => {
    const gate = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/compliance-gate.md'), 'utf8');
    expect(gate).not.toContain('- 直接请求点赞、关注、转发、收藏（「双击点赞」「关注不迷路」）');
    expect(gate).toContain('机械式 / 利诱式 / 堆叠式索取互动（「双击点赞」「关注不迷路」）；单独一句自然 CTA（关注 / 评论区聊聊 / 看到最后）可接受');
    const pp = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/platform-profiles.md'), 'utf8');
    expect(pp).toContain('- **CTA**：关注 / 评论区聊聊 / 看到最后。');
  });

  it('wechat-mp-article 外链口径统一到 §1：正文 URL 只保留文字，外链跳转放阅读原文', () => {
    const wm = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/wechat-mp-article.md'), 'utf8');
    expect(wm).toContain('正文里出现 URL 只保留文字，不超链接（转换器即使保留链接样式，发布到公众号后外链也不可点）');
    expect(wm).toContain('仅保留 http(s) / mailto 链接标记；其它 scheme 降级为纯文字。发布到公众号后外链不可点，正文外链跳转一律放「阅读原文」（见 §1）');
  });
});

describe('公众号封面双构图 / 配图不按字数机械排 / CTA 三选一 三条裁决（2026-12-20 G70）', () => {
  it('SKILL 与 platform-profiles 的公众号封面都补齐 1:1 双构图母图', () => {
    const skill = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(skill).toContain('封面按文章 §1 / §5 准备（2.35:1，900×383 + 1:1 上下双构图母图，两种裁切预览都要看，不由 `formAspect` 推出');
    const pp = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/platform-profiles.md'), 'utf8');
    expect(pp).not.toContain('封面优先 2.35:1（900×383）');
    expect(pp).toContain('- **封面 / 配图**：封面 2.35:1（900×383）+ 1:1 上下双构图母图（封面规格以 CLI `limits` 为准，见 `wechat-mp-article.md` §1 / §5）');
  });

  it('platform-profiles 公众号配图不再按每 600–800 字机械配图，对齐 wechat-mp §5', () => {
    const pp = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/platform-profiles.md'), 'utf8');
    expect(pp).not.toContain('每 600–800 字一张');
    expect(pp).toContain('正文配图按「证明正文哪句 / 提供新增信息」挑，不为填空机械配图（见 §5）');
    const wm = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/wechat-mp-article.md'), 'utf8');
    expect(wm).toContain('不为填空机械配图');
  });

  it('platform-profiles 公众号 CTA 与 wechat-mp §2 同为三选一（不含关注）', () => {
    const pp = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/platform-profiles.md'), 'utf8');
    expect(pp).not.toContain('在看 / 分享 / 关注 / 留言选一个');
    expect(pp).toContain('- **CTA**：在看 / 分享 / 留言选一个，结尾给一句具体提问或明确判断。');
    const wm = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/wechat-mp-article.md'), 'utf8');
    expect(wm).toContain('（在看 / 分享 / 留言选一个，不要堆三个）');
  });
});

describe('model-capability-gate 音轨残留 / SKILL 未定义 $VC / generation-channels 过时引用 三条裁决（2026-12-20 G71）', () => {
  it('model-capability-gate 拆分约束与 G68 统一为「音轨统一全有」，不再出现「全有或全无」', () => {
    const gate = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/model-capability-gate.md'), 'utf8');
    expect(gate).not.toContain('音轨全有或全无');
    expect(gate).toContain('（画幅一致；音轨统一全有，每镜都带音轨，不拼无声片段）');
  });

  it('SKILL 不再使用未定义的 $VC，直接写 hamuna vc', () => {
    const skill = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(skill).not.toContain('$VC');
    expect(skill).toContain('（`hamuna vc upload` 拿素材 id，用 `i2i --image` 带参考图）');
    expect(skill).toContain('- `hamuna vc poll` 超时，`status` 一直是 `queued` / `running`');
  });

  it('generation-channels 对 SKILL 单镜上限的引用同步到现行原句', () => {
    const ch = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/generation-channels.md'), 'utf8');
    expect(ch).not.toContain('15 秒');
    expect(ch).toContain('**单镜时长上限只认模型各自的 `params.duration.max`：**');
    const skill = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(skill).toContain('单镜时长上限只认当前默认模型的 `capabilities.params.duration.max`（实时读数），不另设流水线封顶。');
  });
});

describe('小红书卡片视觉去 emoji / 公众号标题字数例外 / visual-director $VC 残留 三条裁决（2026-12-20 G72）', () => {
  it('content-formats 小红书卡片模板不再写 emoji，改为色块 / 字号层级', () => {
    const cf = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/content-formats.md'), 'utf8');
    expect(cf).not.toContain('每张一个要点，短句 + emoji');
    expect(cf).toContain('| 4-8 | 价值 | 每张一个要点，短句 + 色块 / 字号层级，视觉清爽。 |');
  });

  it('起号期标题硬规则 1 的唯一源在 hook-title-formulas 补上公众号例外，launch-standard 只留指针', () => {
    const h = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/hook-title-formulas.md'), 'utf8');
    expect(h).toContain('1. **30 字以内，前 15 字把核心钩子说完。** **公众号除外**：标题按 1–64 字（见 `wechat-mp-article.md` §1）。');
    const ls = readFileSync(join(SKILLS_ROOT, 'ops-direction/references/launch-standard.md'), 'utf8');
    expect(ls).not.toContain('1. **30 字以内，前 15 字把核心钩子说完。**');
    expect(ls).toContain('唯一源是 `ops-produce/references/hook-title-formulas.md`');
  });

  it('visual-director 不再使用未定义的 $VC，直接写 hamuna vc', () => {
    const vd = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/visual-director.md'), 'utf8');
    expect(vd).not.toContain('$VC');
    expect(vd).toContain('（用 `hamuna vc` 的 `outputs[].width/height`，别用画幅比例估）');
    expect(vd).toContain('（`hamuna vc i2i`，一次提交出一张）');
  });
});

describe('抖音两框 / 标题按框分口径 / 定位标签固定 三条裁决（2026-12-20 G73）', () => {
  it('标题 30 字 / 前 15 字规则只约束长标题平台，抖音按 20 字节压，封面中部取标题核心', () => {
    const s = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/hook-title-formulas.md'), 'utf8');
    expect(s).toContain('**抖音除外**：作品标题框按 20 字节算（约 6 个汉字，见 `../../ops-publish/references/copy-consistency.md`），标题压到 20 字节内。');
    expect(s).toContain('**抖音除外**：作品标题只有约 6 个汉字，封面中部 ≤15 字取标题核心，不要求逐字等于标题前 15 字。');
    const ls = readFileSync(join(SKILLS_ROOT, 'ops-direction/references/launch-standard.md'), 'utf8');
    expect(ls).not.toContain('**抖音除外**：作品标题框按 20 字节算');
    expect(ls).toContain('唯一源是 `ops-produce/references/hook-title-formulas.md`');
    const vd = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/visual-director.md'), 'utf8');
    expect(vd).toContain('抖音作品标题只有约 6 个汉字，封面中部取标题核心，不要求逐字等于前 15 字');
    const cf = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/content-formats.md'), 'utf8');
    expect(cf).toContain('封面中部文字取标题核心（≤15 字；抖音作品标题按 20 字节压，见 `../../ops-publish/references/copy-consistency.md`）');
  });

  it('抖音发布页是两个框：独立作品标题框 20 字节 + 描述框 1000 字节，标题不是描述第一行', () => {
    const pg = readFileSync(join(SKILLS_ROOT, 'ops-publish/references/publish-gates.md'), 'utf8');
    expect(pg).not.toContain('标题 + 正文 + 话题同框');
    expect(pg).toContain('两个框分开填：作品标题 20 字节（约 6 个汉字，角标 0/20）、描述框 1000 字节（角标 0 / 1000，正文 + 话题）；标题不是描述第一行');
    const pp = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/platform-profiles.md'), 'utf8');
    expect(pp).not.toContain('标题就是作品描述的第一行');
    expect(pp).toContain('发布页是两个框：作品标题写在独立标题框（20 字节，约 6 个汉字，见 `../../ops-publish/references/copy-consistency.md`），正文 + 话题写描述框（1000 字节）');
  });

  it('定位标签固定 3 个，大流量 / 热点标签每篇轮换，不要整组照抄', () => {
    const hs = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/hashtag-strategy.md'), 'utf8');
    expect(hs).toContain('定位标签固定 3 个（让系统识别账号标签，规则见 `hook-title-formulas.md` 规则 3）；大流量泛标签（1-2 个）与垂直精准标签（2-4 个）每篇轮换');
    expect(hs).not.toContain('每篇轮换标签组合，避免完全重复');
    expect(hs).toContain('**不要**整组照抄：定位标签固定 3 个，其余大流量 / 热点标签每篇轮换');
    const pp = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/platform-profiles.md'), 'utf8');
    expect(pp).toContain('定位标签固定 3 个，大流量 + 垂直标签每条轮换，不要整组照抄');
  });
});

describe('音轨残留 / 公众号小标题自检 / 去 AI 味扫描轮次注记 三条裁决（2026-12-20 G74）', () => {
  it('video_aigc 音轨口径对齐统一全有，不再写「不一定有」', () => {
    const produce = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(produce).not.toContain('音轨见第 8 步，不一定有');
    expect(produce).toContain('生成画面 → 视频文件（音轨默认自带，拆分拼接统一全有；外部口播 / BGM 没有混音通道，见第 8 步）');
    const ops = readOpsRules();
    expect(ops).not.toContain('音轨不一定有，也不一定能合成');
    expect(ops).toContain('视频：按产品 AIGC 生成画面（音轨默认自带，拆分拼接统一全有；外部口播 / BGM 没有混音通道 —— 见 ops-produce 第 8 步）');
  });

  it('公众号 §6 自检不再卡 3 个小标题数量', () => {
    const wx = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/wechat-mp-article.md'), 'utf8');
    expect(wx).not.toContain('有 3 个以上小标题');
    expect(wx).toContain('小标题按需分段（不凑数、不机械每段加），段落短、语义清楚、重点按三种强调标？');
  });

  it('去 AI 味门扫描轮次七轮保留，并注明与评分五维不是同一套维度', () => {
    const af = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/ai-flavor-gate.md'), 'utf8');
    expect(af).toContain('| 7 | 风险 | 是否有歧义、冒犯、法律风险？ |');
    expect(af).toContain('七轮是逐轮改稿的检查法，和上面的评分五维不是同一套维度：改稿时一轮只盯一件事，改完再按五维自评打分，不要求轮次与维度一一对应。');
  });
});

describe('封面检查抖音例外 / 共识固定 hashtag 残留 / 对标封面字段前 15 字 三条裁决（2026-12-20 G75）', () => {
  it('launch-standard 封面检查项与雷区表都补抖音例外', () => {
    const ls = readFileSync(join(SKILLS_ROOT, 'ops-direction/references/launch-standard.md'), 'utf8');
    expect(ls).toContain('- **封面中部文字 = 标题前 15 字**（图文双通道，不一致按搬运降权处理；公众号除外，见 `hook-title-formulas.md` 规则 4；抖音作品标题只有约 6 个汉字，封面中部取标题核心，不要求逐字等于标题前 15 字）。');
    expect(ls).toContain('| 4 | 封面-标题-正文不一致 | 被判搬运降权 | 封面中部文字 = 标题前 15 字（抖音作品标题只有约 6 个汉字，封面中部取标题核心，不要求逐字等于标题前 15 字）；正文首句补封面没说的 |');
  });

  it('launch-standard 共识第 1 条与正文话题条对齐定位标签固定口径', () => {
    const ls = readFileSync(join(SKILLS_ROOT, 'ops-direction/references/launch-standard.md'), 'utf8');
    expect(ls).not.toContain('固定 hashtag 一套');
    expect(ls).not.toContain('固定 hashtag 那套');
    expect(ls).toContain('前 10–20 条反复打同一个标签：选题、标题前 15 字、封面钩子句式、定位标签固定 3 个（热点标签每篇轮换），四处都指向同一个赛道，不跑到相邻赛道');
    expect(ls).toContain('4. **话题**：定位标签固定 3 个，大流量 / 热点标签每篇轮换（见 `hook-title-formulas.md` 规则 3）。');
  });

  it('cover-design 对标封面对比字段不再绑定「前 15 字」', () => {
    const cd = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/references/cover-design.md'), 'utf8');
    expect(cd).not.toContain('标题与作品标题前 15 字的关系');
    expect(cd).toContain('标题与作品标题的关系（相同 / 缩写 / 另起一句）');
  });
});

describe('抖音字数口径统一字节 / 选题标题跟平台规则 / 起号期小红书卡片构成 三条裁决（2026-12-20 G76）', () => {
  it('抖音发布页与 copy-consistency 统一写字节，不再混用「20 字 / 1000 字」', () => {
    const pd = readFileSync(join(SKILLS_ROOT, 'ops-publish/references/publish-douyin.md'), 'utf8');
    expect(pd).not.toContain('20 字（角标');
    expect(pd).not.toContain('1000 字（角标');
    expect(pd).toContain('20 字节（角标 `0/20`，一个汉字 3 字节，约 6 个汉字）');
    expect(pd).toContain('1000 字节（角标 `0 / 1000`）');
    expect(pd).toContain('`limits.maxTitleLength` 指作品标题框那 20 字节；`maxBodyLength` 指描述框 1000 字节。');
    const cc = readFileSync(join(SKILLS_ROOT, 'ops-publish/references/copy-consistency.md'), 'utf8');
    expect(cc).not.toContain('20 字里最多');
    expect(cc).toContain('20 字节里最多 **6 个汉字左右**');
    const ps = readFileSync(join(SKILLS_ROOT, 'ops-publish/SKILL.md'), 'utf8');
    expect(ps).not.toContain('标题框 20 字 / 描述 1000 字');
    expect(ps).toContain('标题框 20 字节 / 描述 1000 字节');
  });

  it('ops-topic 选题标题长度跟目标平台标题规则走，不再固定「不超 20 字」', () => {
    const ot = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
    expect(ot).not.toContain('不超 20 字');
    expect(ot).toContain('标题长度按目标平台规则压（抖音 20 字节约 6 个汉字，公众号 1–64 字，其余平台见');
  });

  it('起号期小红书卡片统一为 4–5 张（封面 + 2–3 张正文 + 末张）', () => {
    for (const p of [
      'ops-produce/SKILL.md',
      'ops-direction/references/launch-stages.md',
      'ops-produce/references/content-formats.md',
      'ops-produce/references/xiaohongshu-viral-methodology.md',
    ]) {
      const s = readFileSync(join(SKILLS_ROOT, p), 'utf8');
      expect(s).not.toContain('4–6 张');
      expect(s).not.toContain('3–5 张信息图');
    }
    expect(readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8')).toContain('4–5 张（封面 + 2–3 张正文 + 末张）');
    expect(readFileSync(join(SKILLS_ROOT, 'ops-direction/references/launch-stages.md'), 'utf8')).toContain('4–5 张（封面 + 2–3 张正文 + 末张）');
    expect(readFileSync(join(SKILLS_ROOT, 'ops-produce/references/content-formats.md'), 'utf8')).toContain('只做 4–5 张（封面 + 2–3 张正文 + 末张）');
    expect(readFileSync(join(SKILLS_ROOT, 'ops-produce/references/xiaohongshu-viral-methodology.md'), 'utf8')).toContain('只做 4–5 张：封面 + 2–3 张正文 + 末张');
  });
});

describe('单镜时长只认模型 max / 话题档位补齐快手视频号 / platform-profiles 字数归 CLI 三条裁决（2026-12-20 G77）', () => {
  it('单镜视频时长上限统一只认模型 capabilities.params.duration.max，不再有 15 秒封顶', () => {
    const vd = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/visual-director.md'), 'utf8');
    expect(vd).not.toContain('且不超过 15 秒');
    expect(vd).not.toContain('「15 秒」是这条流水线的自我约束');
    expect(vd).toContain('**单镜上限只认选中模型的 `capabilities.params.duration.max`（实时读数），不另设流水线封顶。**');
    const sk = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(sk).not.toContain('「15 秒」只是上限');
    expect(sk).toContain('单镜时长上限只认当前默认模型的 `capabilities.params.duration.max`（实时读数），不另设流水线封顶。');
    const gc = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/generation-channels.md'), 'utf8');
    expect(gc).not.toContain('单镜时长上限也不是 15 秒');
    expect(gc).not.toContain('「『15 秒』只是上限');
    expect(gc).toContain('**单镜时长上限只认模型各自的 `params.duration.max`：**');
  });
  it('hashtag-strategy 补快手与视频号两节，hook-title-formulas 档位表补全', () => {
    const hs = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/hashtag-strategy.md'), 'utf8');
    expect(hs).toContain('### 快手\n- 3-5 个话题，贴内容和人群，不堆无关大词');
    expect(hs).toContain('### 视频号\n- 少而准，跟内容强相关，不堆标签');
    const ht = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/hook-title-formulas.md'), 'utf8');
    expect(ht).toContain('总数按平台档位补足（抖音 3–5 / 快手 3–5 / 小红书 5–10 / B站 4–10 / 视频号少而准，见 `hashtag-strategy.md`）。');
  });
  it('platform-profiles 头部不再说「不写死字数」，平台硬上限标注归 CLI', () => {
    const pp = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/platform-profiles.md'), 'utf8');
    expect(pp).not.toContain('不写死字数 / 图片数（这些会变，归 CLI）');
    expect(pp).toContain('平台表单硬上限（标题 / 正文上限 / 图片数）以 CLI `hamuna platforms <id> --json` 的 `limits` 为准，本文件不另立一套');
    expect(pp).toContain('- **标题**：1–64 字（平台硬上限，以 `hamuna platforms wechat-mp --json` 的 `limits` 为准），关键词前置');
    expect(pp).toContain('1000–3000 字推荐（平台硬上限 20000，以 CLI `limits` 为准）');
  });
});

describe('封面字号收口短边比例 / 封面规格改全平台 / 标题硬规则单一源 三条裁决（2026-12-20 G78）', () => {
  it('封面字号与边距只认画布短边比例，launch-standard 不再写死 px 和长边比例', () => {
    const ls = readFileSync(join(SKILLS_ROOT, 'ops-direction/references/launch-standard.md'), 'utf8');
    expect(ls).not.toContain('字号按长边比例给（导出时约 60）');
    expect(ls).not.toContain('视觉字号约 90');
    expect(ls).not.toContain('视觉字号约 40');
    expect(ls).not.toContain('留边距 80px');
    expect(ls).toContain('边距约短边 7%，字号约短边 6%');
    expect(ls).toContain('字号约短边 9%');
    expect(ls).toContain('字号约短边 4%');
    expect(ls).toContain('字号不写死 px，一律按画布短边比例给');
    const cf = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/content-formats.md'), 'utf8');
    expect(cf).toContain('字号与边距都不写死 px：按画布短边比例给（中部 9% / 账号名 6% / 右下数字 4% / 左边距 7%–9%）');
    expect(cf).not.toContain('边距 80px');
  });
  it('content-formats 封面规格不再限定抖音，改为起号期全平台', () => {
    const cf = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/content-formats.md'), 'utf8');
    expect(cf).not.toContain('## 封面规格（起号期，抖音）');
    expect(cf).toContain('## 封面规格（起号期，全平台）');
    expect(cf).toContain('规范来自 `ops-direction/references/launch-standard.md`');
  });
  it('起号期标题 4 条硬规则只留 hook-title-formulas 一份，launch-standard 只留指针且无悬空规则编号', () => {
    const h = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/hook-title-formulas.md'), 'utf8');
    expect(h).toContain('起号期标题硬规则的唯一源（`ops-direction/references/launch-standard.md` 只引用本处）');
    expect(h).not.toContain('来自 `ops-direction/references/launch-standard.md`');
    const ls = readFileSync(join(SKILLS_ROOT, 'ops-direction/references/launch-standard.md'), 'utf8');
    expect(ls).not.toContain('1. **30 字以内，前 15 字把核心钩子说完。**');
    expect(ls).not.toContain('2. **带第一人称证据词**');
    expect(ls).not.toContain('3. **定位标签固定 3 个，热点标签每篇轮换**');
    expect(ls).not.toContain('4. **标题前 15 字 = 封面中部文字。**');
    expect(ls).toContain('唯一源是 `ops-produce/references/hook-title-formulas.md`');
    expect(ls).toContain('见 `hook-title-formulas.md` 规则 4');
    expect(ls).toContain('见 `hook-title-formulas.md` 规则 3');
    const hs = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/hashtag-strategy.md'), 'utf8');
    expect(hs).not.toContain('launch-standard.md` 规则 3');
    const pp = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/platform-profiles.md'), 'utf8');
    expect(pp).toContain('规则见 `hook-title-formulas.md` 规则 3');
    const ot = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
    expect(ot).toContain('`../ops-produce/references/hook-title-formulas.md` 规则 1');
  });
});

describe('排期撞车按 cadence 放行 / 小红书卡片数单一源 / 起号终点统一 5000 粉 三条裁决（2026-12-20 G79）', () => {
  it('排期不撞车按 cadence 放行并错开时段，频率表不覆盖用户 cadence', () => {
    const s = readFileSync(join(SKILLS_ROOT, 'ops-schedule/SKILL.md'), 'utf8');
    expect(s).not.toContain('同一天同一平台已经有一条了，就换天。两条同平台同天发会互相抢流量。');
    expect(s).toContain('同一天同一平台已经有一条了，默认换天');
    expect(s).toContain('`03-USER.md` 的 `cadence` 明确写了当天发多条时，允许同天多条，但两条之间至少错开 4 小时；cadence 没写就换天');
    expect(s).toContain('`../ops-direction/references/pillar-and-cadence.md` 的频率表只是行业参考，不覆盖用户 cadence');
  });
  it('publish-gates 小红书卡片数量不再写 3–9 张，改指针到 produce 口径', () => {
    const p = readFileSync(join(SKILLS_ROOT, 'ops-publish/references/publish-gates.md'), 'utf8');
    expect(p).not.toContain('3–9 张（参考值 as of 2026-07）');
    expect(p).toContain('口径见 `../../ops-produce/SKILL.md`「长度先定下来」与 `../../ops-produce/references/content-formats.md`（起号期 4–5 张；平台硬上限以 `limits.maxImages` 为准）');
  });
  it('ops-direction 起号终点统一为 5000 粉 / 0–5k 档', () => {
    const d = readFileSync(join(SKILLS_ROOT, 'ops-direction/SKILL.md'), 'utf8');
    expect(d).not.toContain('个号怎么从 0 走到第一个 1000 粉');
    expect(d).toContain('**起号回答「这个号怎么从 0 走到 5000 粉（走完起号期）」**');
  });
});

describe('brief 文件名统一 / 平台形态表列举档名 / 配比指针改赛道自判 三条裁决（2026-12-20 G80）', () => {
  it('ops-intake 的批次说明统一为 brief-<日期>.md，不再写 brief.md', () => {
    const s = readFileSync(join(SKILLS_ROOT, 'ops-intake/SKILL.md'), 'utf8');
    expect(s).not.toContain('brief.md');
    expect(s).toContain('`brief-<日期>.md` 是人写给人看的自由格式（可有多份，拿不准就用对应那份）');
    expect(s).toContain('- `brief-<日期>.md` 的内容用 `--brief-file ops/materials/brief-<日期>.md` 附上（原文，不改写）。');
    expect(s).toContain('- **不要替人改 `brief-<日期>.md`。**');
  });
  it('platform-profiles 形态表「做不了的」列举档名，不再写「其它四档」', () => {
    const s = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/platform-profiles.md'), 'utf8');
    expect(s).not.toContain('其它四档');
    expect(s).toContain('| xiaohongshu | image-text | `image_text` | `text_only` / `video_aigc` / `video_clip` / `video_oral` |');
    expect(s).toContain('| wechat-mp | image-text | `image_text` | `text_only` / `video_aigc` / `video_clip` / `video_oral` |');
  });
  it('ops-direction 配比指针指向 pillar-and-cadence 并按赛道自判，不再指向 03-USER.md 的创作者类型', () => {
    const d = readFileSync(join(SKILLS_ROOT, 'ops-direction/SKILL.md'), 'utf8');
    expect(d).not.toContain('配比按 `03-USER.md` 的创作者类型查基线');
    expect(d).toContain('配比按 `references/pillar-and-cadence.md` 的创作者类型基线，按账号赛道对到最接近的一类（写进交接）；0-500 档先别谈配比（见下）');
  });
});

describe('微博残留清零 / 出海格式残留删除 / 平台清单补齐 7 平台与长文骨架标题 三条裁决（2026-12-20 G81）', () => {
  it('复盘算分与拆解模板不再提微博，平台清单补齐 7 平台', () => {
    const sb = readFileSync(join(SKILLS_ROOT, 'ops-review/references/scoring-and-benchmarks.md'), 'utf8');
    expect(sb).not.toContain('微博');
    expect(sb).toContain('| `interactionRatePct` | （赞 + 评 + 转）÷ 播放 × 100 | 抖音基准的分子口径 |');
    expect(sb).toContain('小红书是**观看数**（不是曝光数，也不是播放量）。');
    const sm = readFileSync(join(SKILLS_ROOT, 'ops-review/references/scoring.mjs'), 'utf8');
    expect(sm).not.toContain('微博');
    expect(sm).toContain('抖音的外部基准用的是这个口径');
    const at = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/references/analysis-templates.md'), 'utf8');
    expect(at).not.toContain('微博');
    expect(at).toContain('以下模板全部面向小红书 / 抖音 / 快手 / 视频号 / B站 / 知乎 / 公众号的账号拆解。');
  });
  it('content-formats 与 hook-title-formulas 不再保留 X / LinkedIn 出海兜底', () => {
    const cf = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/content-formats.md'), 'utf8');
    expect(cf).not.toContain('出海');
    expect(cf).not.toContain('LinkedIn');
    expect(cf).not.toContain('Twitter');
    expect(cf).toContain('> 主线是国内平台原生格式。');
    const hf = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/hook-title-formulas.md'), 'utf8');
    expect(hf).not.toContain('出海兜底');
    expect(hf).not.toContain('LinkedIn');
  });
  it('短视频脚本 / 钩子标题补快手，复用表补快手 / 视频号，长文骨架标题不再把 text_only 与公众号并列', () => {
    const cf = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/content-formats.md'), 'utf8');
    expect(cf).toContain('## 短视频脚本（抖音 / 快手 / 视频号 / B站）');
    expect(cf).toContain('## 长文骨架（知乎 `text_only` / 公众号图文长文通用）');
    expect(cf).toContain('| 快手 | 1 条讲解视频脚本（同抖音口径） |');
    expect(cf).toContain('| 视频号 | 1 条讲解视频脚本（同抖音口径） |');
    const hf = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/hook-title-formulas.md'), 'utf8');
    expect(hf).toContain('## 四、短视频钩子（抖音 / 快手 / 视频号 / B站）');
  });
});

describe('悬空相对路径修正 / surface 四种组合口径 / P0 路由补 autoRun 例外 三条裁决（2026-12-20 G82）', () => {
  it('三份 skill reference 与 script-writing-studio references 的 ../ 指针不再少一级目录', () => {
    const publishDouyin = readFileSync(join(SKILLS_ROOT, 'ops-publish/references/publish-douyin.md'), 'utf8');
    expect(publishDouyin).toContain('`../../ops-produce/references/hashtag-strategy.md`');
    expect(publishDouyin).not.toContain('`../ops-produce/references/hashtag-strategy.md`');
    const compliance = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/compliance-gate.md'), 'utf8');
    expect(compliance).toContain('`../../../rules/05-OPS.md`');
    expect(compliance).not.toContain('`../../rules/05-OPS.md`');
    const aiFlavor = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/ai-flavor-gate.md'), 'utf8');
    expect(aiFlavor).toContain('`../../ops-publish/references/copy-consistency.md`');
    expect(aiFlavor).not.toContain('`../ops-publish/references/copy-consistency.md`');
    const swsRefs = join(SKILLS_ROOT, 'script-writing-studio/references');
    for (const f of ['00-short-drama-workflow.md', '04-ai-video-storyboard.md', '04-core-workflow.md', '05-asset-library.md', '06-seedance25-adapter.md', '06-seedance2-adapter.md']) {
      const s = readFileSync(join(swsRefs, f), 'utf8');
      expect(s, f).not.toMatch(/(?<!\.\.\/)\.\.\/ops-produce\//);
      expect(s, f).toContain('../../ops-produce/');
    }
    expect(existsSync(join(swsRefs, '../../ops-produce/references/model-capability-gate.md'))).toBe(true);
    expect(existsSync(join(swsRefs, '../../ops-produce/SKILL.md'))).toBe(true);
  });
  it('surface 口径对齐实际四种组合，发布闸门只看括号里是否 user can see it', () => {
    const claude = readSinoClaude();
    expect(claude).not.toContain('`surface:` 只有两种');
    expect(claude).toContain('是 `panel` / `collector` 两种 × 括号里的 `user can see it` / `nobody is watching` 两种，共四种组合');
    expect(claude).toContain('发布闸门只看括号里是不是 `user can see it`');
    const publish = readFileSync(join(SKILLS_ROOT, 'ops-publish/SKILL.md'), 'utf8');
    expect(publish).not.toContain('不是 `panel (user can see it)` 时直接拒');
    expect(publish).toContain('`surface:` 括号里不是 `user can see it` 时直接拒');
  });
  it('ops-pipeline P0 路由表与用户检查点补 autoRun 例外', () => {
    const p = readFileSync(join(SKILLS_ROOT, 'ops-pipeline/SKILL.md'), 'utf8');
    expect(p).toContain('或本工作区 `settings.autoRun` 为 `true`（不管有没有人看；`autoRun` 只放行「有人在看」');
    expect(p).toContain('但没人在看页面（`settings.autoRun` 为 `false` 时）');
    expect(p).toContain('或本工作区 `autoRun` 已开着（`hamuna ops settings --json` 的 `settings.autoRun: true`），到点无人值守发（仍要设置页该平台开了「允许自动发布」，否则卡审批，见「自动档」引用块）。');
    expect(p).not.toContain('- 发布：人明确同意、且有人看得见那个页面才发。\n');
  });
});

describe('默认形态按平台固定形态 / CLAUDE.md 补 autoRun 分支 / 心跳发布权以 surface 为准 三条裁决（2026-12-20 G83）', () => {
  it('cadence 没填视频条数时按平台固定形态默认，不再写「全做图文」', () => {
    const user = readFileSync(join(process.cwd(), 'agent-templates/sino/.claude/rules/03-USER.md'), 'utf8');
    expect(user).not.toContain('全做图文');
    expect(user).not.toContain('按「一周零条视频」算');
    expect(user).toContain('没填就按零条 `video_aigc` 算，视频平台全走 `video_clip`；小红书 / 公众号只做图文，知乎默认纯文字。');
    const pc = readFileSync(join(SKILLS_ROOT, 'ops-direction/references/pillar-and-cadence.md'), 'utf8');
    expect(pc).not.toContain('全图文');
    expect(pc).toContain('没填 → 按零条 `video_aigc` 算（视频平台全走 `video_clip`），小红书 / 公众号 `image_text`，\n  知乎默认 `text_only`。');
    expect(pc).toContain('视频按零条 `video_aigc` 排，要改说一声');
  });
  it('CLAUDE.md 排到未来与会话开始第 5 条都补 autoRun 分支', () => {
    const claude = readSinoClaude();
    expect(claude).toContain('`settings.autoRun` 为 `true` 时，到点由心跳 / 定时任务按 `ops-publish` 无人值守发并回写台账');
    expect(claude).toContain('`autoRun` 没开时明说\n  「到点需要你亮出那个页面说一声」，不要承诺「到点自动发」。');
    expect(claude).toContain('到点未发：`surface:` 显示 `user can see it`，或 `settings.autoRun` 为 `true` → 直接走\n     `ops-publish`（平台「允许自动发布」没开时会卡审批，见 `ops-publish`「点发布」）；两者都不满足 → 一句话报给用户');
    expect(claude).not.toContain('有就一句话说出来（「douyin 那条到点了，要发吗」「上周那三条可以复盘了」），\n   然后等用户点头再动手 —— 这两件事都要有人看着那个页面，问一句才不算白猜。');
  });
  it('ops-pipeline 心跳/无人值守发布权以 surface 为准，不再要求用户当场点头', () => {
    const p = readFileSync(join(SKILLS_ROOT, 'ops-pipeline/SKILL.md'), 'utf8');
    expect(p).not.toContain('且用户同意本次发布');
    expect(p).not.toContain('用户明确要求发布');
    expect(p).not.toContain('不能替用户点击发布');
    expect(p).toContain('| P0 | 有 `ready` 且 `scheduledAt` 已过，且用户看得见浏览器页面（Chat 分屏在前台 / 采集器被接管到板上，`surface:` 显示 `user can see it`）；或本工作区 `settings.autoRun` 为 `true`（不管有没有人看；`autoRun` 只放行「有人在看」，平台「允许自动发布」审批闸仍要设置页开着，我读不到，卡审批就停下写 memory 报人，见自动档引用块） | 走发布 | `ops-publish` |');
    expect(p).toContain('只有 `surface:` 显示 `user can see it`（有人正看着那个页面）才能发布，否则只能提醒；开了则视为事先授权、无人看也能发');
    expect(p).toContain('唯一例外是有人正看着页面\n（`surface:` 显示 `user can see it`）时照常发布到点素材（见 `HEARTBEAT.md` 第 1 节）。');
    expect(p).toContain('需要你把这一条亮出来（托盘 → 采集器接管，或打开 Chat 分屏），我再走 ops-publish。');
    expect(p).not.toContain('并确认后，我再走 ops-publish');
  });
});

describe('起号期长度按平台分开 / 硬门补连载挂钩 / 心跳闸门对齐放行条件 三条裁决（2026-12-20 G84）', () => {
  it('起号期长度上限按平台分开：小红书卡片 / 视频按上限，公众号与知乎长文不按张数卡', () => {
    const produce = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(produce).not.toContain('| 图文 | 4–5 张（封面 + 2–3 张正文 + 末张），每张只讲一件事 |');
    expect(produce).toContain('| 小红书图文（`image_text` 卡片） | 4–5 张（封面 + 2–3 张正文 + 末张），每张只讲一件事 |');
    expect(produce).toContain('| 公众号长文（`image_text`） | 不按张数卡；照 `references/wechat-mp-article.md`，正文 1000–3000 字推荐 |');
    expect(produce).toContain('| 知乎长文（`text_only` / `image_text`） | 不按张数卡；照 `references/content-formats.md`「长文骨架」，起号期同样一个核心观点 |');
    const cf = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/content-formats.md'), 'utf8');
    expect(cf).not.toContain('优先保完播率，图文 4–5 张、视频 15–30 秒是硬上限');
    expect(cf).toContain('公众号 / 知乎长文不按张数卡，照 `wechat-mp-article.md` 与本文件「长文骨架」的字数和结构');
    const ls = readFileSync(join(SKILLS_ROOT, 'ops-direction/references/launch-stages.md'), 'utf8');
    expect(ls).toContain('| 小红书图文 | 4–5 张（封面 + 2–3 张正文 + 末张） |');
    expect(ls).toContain('| 公众号长文 | 不按张数卡；照 `ops-produce/references/wechat-mp-article.md`（1000–3000 字推荐），只讲一个核心观点 |');
    expect(ls).toContain('| 知乎 `text_only` / 图文 | 不按张数卡；照 `ops-produce/references/content-formats.md`「长文骨架」，起号期一个核心观点 |');
  });
  it('hot-riding 的硬门清单补上第五道「连载挂钩」', () => {
    const hr = readFileSync(join(SKILLS_ROOT, 'ops-signal/references/hot-riding.md'), 'utf8');
    expect(hr).not.toContain('硬门是「需求 / 差异化 / 可行性 / 合规」，没有一条讲时间。');
    expect(hr).toContain('硬门是「需求 / 差异化 / 可行性 / 合规 / 连载挂钩」，没有一条讲时间。');
    const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
    expect(topic).toContain('## 五道硬门');
    expect(topic).toContain('| 5 | **连载挂钩** |');
  });
  it('HEARTBEAT 第 1 节闸门句与 autoRun 分支对齐，不再只限「有人看着」', () => {
    const hb = readFileSync(join(process.cwd(), 'agent-templates/sino/HEARTBEAT.md'), 'utf8');
    expect(hb).not.toContain('**以下只在「有人看着」时执行：**');
    expect(hb).toContain('**以下在已放行时执行（有人看着，或 `autoRun` 为 `true`）：**');
    expect(hb).toContain('为 `true`（用户授权了无人值守发布）→ 照常往下发布。');
  });
});

describe('删出海残留 / 排期反例换成非法组合 / 对标候选对齐同量级 三条裁决（2026-12-20 G85）', () => {
  it('hashtag-strategy 删掉 X / LinkedIn 出海残留', () => {
    const hs = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/hashtag-strategy.md'), 'utf8');
    expect(hs).not.toContain('X/LinkedIn 作为出海次要兜底放文末');
    expect(hs).not.toContain('## 次要兜底：出海平台');
    expect(hs).not.toContain('**X / Twitter**');
    expect(hs).not.toContain('**LinkedIn**');
    expect(hs).toContain('> 主线是国内平台话题机制。');
  });
  it('ops-schedule 的「对不上就停」反例换成平台真做不了的组合', () => {
    const s = readFileSync(join(SKILLS_ROOT, 'ops-schedule/SKILL.md'), 'utf8');
    expect(s).not.toContain('一条 `image_text` 的素材排到知乎');
    expect(s).not.toContain('这条是图文，知乎收不了');
    expect(s).toContain('一条 `image_text` 的素材排到抖音（或 `video_clip` 排到知乎）');
    expect(s).toContain('这条是图文，抖音收不了');
  });
  it('ops-direction 对标候选改为同量级（0.5–3F），大号只记 reference 看趋势', () => {
    const d = readFileSync(join(SKILLS_ROOT, 'ops-direction/SKILL.md'), 'utf8');
    expect(d).not.toContain('对标不挑规模');
    expect(d).not.toContain('没有「同层」这一档');
    expect(d).toContain('**候选挑同量级，不是越大越好**');
    expect(d).toContain('F < 500 → 500–5,000；F ≥ 500 → 0.5–3 倍 F');
    expect(d).toContain('`reference` 看趋势，不做学习对象');
  });
});

describe('复盘按节点区分 add/update / 小红书去掉视频笔记 / 超时允许重试一次 三条裁决（2026-12-20 G86）', () => {
  it('ops-review 区分跨节点新建与同节点 update', () => {
    const r = readFileSync(join(SKILLS_ROOT, 'ops-review/SKILL.md'), 'utf8');
    expect(r).not.toContain('补数据用 `update`，只传变化的字段');
    expect(r).toContain('**跨节点（+72h 补数）不是 `update` 上一条，而是 `ops add review` 新建一条**');
    expect(r).toContain('`update` 只用于**同一节点内**漏录 / 修正字段');
  });
  it('pillar-and-cadence 小红书单条构成改为纯图文笔记', () => {
    const p = readFileSync(join(SKILLS_ROOT, 'ops-direction/references/pillar-and-cadence.md'), 'utf8');
    expect(p).not.toContain('2-3 图文 + 1 视频笔记');
    expect(p).toContain('| 小红书 | 3-4 次/周 | 5-7 次/周 | 每日 | 2-3 条图文笔记 |');
  });
  it('生成结果未知改为最多自动重试一次（保留错误表的重试口径）', () => {
    const gc = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/generation-channels.md'), 'utf8');
    expect(gc).not.toContain('**不许自动重新提交**');
    expect(gc).toContain('**最多自动重新提交一次**');
    expect(gc).toContain('调用报错（余额不足 / 参数不合法 / 超时） | 重试**最多一次**');
    const sk = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(sk).not.toContain('**不许自动重新提交。**');
    expect(sk).toContain('**最多自动重新提交一次**');
    expect(sk).toContain('### 生成结果未知就写 `failed`，最多自动重试一次');
  });
});

describe('复盘指标口径三条裁决（2026-12-20 G87）', () => {
  it('platform-metrics 口径段与实测端点表对齐：完播率有端点、单条有收藏、账号级不进单条 review', () => {
    const pm = readFileSync(join(SKILLS_ROOT, 'ops-review/references/platform-metrics.md'), 'utf8');
    expect(pm).not.toContain('这些端点里都没有完播率 → **不传**');
    expect(pm).not.toContain('抖音无收藏、B 站无涨粉');
    expect(pm).not.toContain('| `--followers`（账号级） |');
    expect(pm).not.toContain('| `--completionRate`（账号级） |');
    expect(pm).toContain('抖音单条取 `items[].metrics.completion_rate`');
    expect(pm).toContain('抖音单条有收藏（`favorite_count` → `--saves`）');
    expect(pm).toContain('抖音看板的\n   `net_fans_cnt` 是账号级日增量，**不进单条 review**');
  });
  it('scoring-and-benchmarks 完播率来源改为抖音实测端点、其他平台仍靠页面读数', () => {
    const sb = readFileSync(join(SKILLS_ROOT, 'ops-review/references/scoring-and-benchmarks.md'), 'utf8');
    expect(sb).not.toContain('**完播率没有已核实的 JSON 端点。**');
    expect(sb).toContain('**抖音单条完播率有已核实的 JSON 端点**');
    expect(sb).toContain('**其他平台的端点一个都不回完播率**');
  });
  it('公众号摘要兜底改为全文提炼，不再写「第一段结论」', () => {
    const wp = readFileSync(join(SKILLS_ROOT, 'ops-publish/references/wechat-mp-publish.md'), 'utf8');
    expect(wp).not.toContain('没有单独摘要就写第一段结论');
    expect(wp).toContain('没有单独摘要就按**全文提炼**写 1–2 句完整的话，**不能直接复制正文第一段**');
    const wa = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/wechat-mp-article.md'), 'utf8');
    expect(wa).toContain('首屏摘要必须是全文提炼（1～2 句），不能直接复制原文第一段');
  });
});

describe('G88 三条裁决（2026-12-20）', () => {
  it('爆款判据统一为点赞 ≥ 该号近 30 天点赞中位数 3 倍', () => {
    const vp = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/references/viral-patterns.md'), 'utf8');
    expect(vp).not.toContain('3–5 倍');
    expect(vp).toContain('某篇**点赞** ≥ 该账号近 30 天**点赞**中位数的 3 倍，即为爆款');
    const oba = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/SKILL.md'), 'utf8');
    expect(oba).not.toContain('3–5 倍');
    expect(oba).not.toContain('互动量 ≥ 该号近 30 天中位数 3 倍');
    expect(oba).toContain('点赞 ≥ 该号近 30 天点赞中位数的 3 倍');
    const vd = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/references/video-decomposition.md'), 'utf8');
    expect(vd).not.toContain('互动量 ≥ 该号近 30 天中位数');
    expect(vd).toContain('点赞 ≥ 该号近 30 天点赞中位数 3 倍的');
    const wd = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/references/work-deconstruction.md'), 'utf8');
    expect(wd).not.toContain('互动量 ≥ 该号近 30 天中位数 3 倍');
    expect(wd).toContain('点赞 ≥ 该号近 30 天点赞中位数 3 倍的');
  });
  it('BGM 不再写「图文必选」，改为只对无音轨视频要求', () => {
    const cc = readFileSync(join(SKILLS_ROOT, 'ops-publish/references/copy-consistency.md'), 'utf8');
    expect(cc).not.toContain('图文必选');
    expect(cc).toContain('无音轨视频必选 BGM');
    expect(cc).toContain('小红书 / 公众号 / 知乎图文没有\n  BGM 字段，不写');
    const pd = readFileSync(join(SKILLS_ROOT, 'ops-publish/references/publish-douyin.md'), 'utf8');
    expect(pd).not.toContain('图文必选');
    expect(pd).toContain('平台固定形态已禁止抖音图文（只做视频）');
    const ps = readFileSync(join(SKILLS_ROOT, 'ops-publish/SKILL.md'), 'utf8');
    expect(ps).not.toContain('图文必选');
    expect(ps).toContain('只有无音轨视频必选，有原声 / 口播不加');
  });
  it('ops-review SKILL 抖音收藏改为账号级看板缺口，单条收藏走作品列表 favorite_count', () => {
    const rs = readFileSync(join(SKILLS_ROOT, 'ops-review/SKILL.md'), 'utf8');
    expect(rs).not.toContain('有的指标页面上干脆不给\n（抖音收藏数）');
    expect(rs).not.toContain('（抖音收藏数）');
    expect(rs).toContain('有的指标账号级看板干脆不给');
    expect(rs).toContain('单条收藏从作品列表页 / `work_list` 的 `favorite_count` 取');
  });
});

describe('G89 三条裁决（2026-12-20）', () => {
  it('对标三层筛的爆款-平销比改用相对倍数，不再写 10 万赞绝对阈值', () => {
    const ls = readFileSync(join(SKILLS_ROOT, 'ops-direction/references/launch-standard.md'), 'utf8');
    expect(ls).not.toContain('>10 万赞');
    expect(ls).not.toContain('1–5 万赞');
    expect(ls).not.toContain('<1000 赞');
    expect(ls).not.toContain('只拆单条 10 万赞以上');
    expect(ls).toContain('点赞 ≥ 该号近 30 天点赞中位数的 3 倍');
    expect(ls).toContain('只拆爆款（点赞 ≥ 该号近 30 天点赞中位数的 3 倍）的 1–2 条');
    const st = readFileSync(join(SKILLS_ROOT, 'ops-direction/references/launch-stages.md'), 'utf8');
    expect(st).not.toContain('10 万赞以上');
    expect(st).toContain('爆款 = 点赞 ≥ 该号近 30 天点赞中位数 3 倍');
    expect(st).toContain('只拆爆款（点赞 ≥ 该号近 30 天点赞中位数 3 倍）的 1–2 条');
  });
  it('G88 残留清零：发布设置表与短视频规则不再写图文 BGM', () => {
    const os = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(os).not.toContain('图文写风格');
    expect(os).toContain('只填无音轨视频：写风格');
    expect(os).toContain('图文平台没有 BGM 字段，不写');
    const cf = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/content-formats.md'), 'utf8');
    expect(cf).not.toContain('热门 BGM 加持');
    expect(cf).toContain('无音轨视频才加 BGM（有原声 / 口播不加）');
  });
  it('ops-publish SKILL 删掉抖音图文举例，不再暗示抖音可发图文', () => {
    const ps = readFileSync(join(SKILLS_ROOT, 'ops-publish/SKILL.md'), 'utf8');
    expect(ps).not.toContain('抖音图文最多 35 张');
    expect(ps).not.toContain('「发布图文」标签页与');
    expect(ps).toContain('张数上限以平台规格为准');
    expect(ps).toContain('抖音只做视频，见');
  });
});

describe('G90 三条裁决（2026-12-20）', () => {
  it('月度体检整表改点赞口径，爆款率不再写 3–5× 区间', () => {
    const rv = readFileSync(join(SKILLS_ROOT, 'ops-review/SKILL.md'), 'utf8');
    expect(rv).not.toContain('≥3–5× 中位数');
    expect(rv).not.toContain('| 中位互动 | 近 30 条互动量（赞 + 藏 + 评）的中位数 |');
    expect(rv).toContain('点赞 ≥ 该号近 30 天点赞中位数的 3 倍的条数 ÷ 总条数');
    expect(rv).toContain('点赞 < 点赞中位数 1/3 的条数 ÷ 总条数');
    expect(rv).toContain('| 中位点赞 | 近 30 天点赞的中位数（窗口同上） |');
    expect(rv).toContain('四项统一按**点赞**算');
  });
  it('自动抓评论排序改点赞口径，与 viral-patterns 第一节对齐', () => {
    const rv = readFileSync(join(SKILLS_ROOT, 'ops-review/SKILL.md'), 'utf8');
    expect(rv).not.toContain('按互动量取爆款 top N');
    expect(rv).not.toContain('倍数 = 这条的互动量 ÷ 该号最近 windowDays 天所有作品互动量的中位数');
    expect(rv).toContain('按点赞取爆款 top N');
    expect(rv).toContain('倍数 = 这条的点赞 ÷ 该号最近 windowDays 天所有作品点赞的中位数');
    expect(rv).toContain('viral-patterns.md` 第一节：点赞 ≥ 中位数 3 倍');
    expect(rv).toContain('DOM 上读每条的点赞**约数**');
  });
  it('CLAUDE.md 与 05-OPS.md 不再写死评论扫描窗口 30 天', () => {
    const claude = readSinoClaude();
    expect(claude).not.toContain('排序依据是该号 30 天中位数算出的相对倍数');
    expect(claude).toContain('最近 windowDays 天（面板设置，不写死天数）点赞中位数');
    const ops = readOpsRules();
    expect(ops).not.toContain('该号近 30 天按相对倍数（÷ 中位数）排前');
    expect(ops).toContain('最近 windowDays 天（面板设置，不写死天数）按点赞相对倍数（点赞 ÷ 点赞中位数）排前');
  });
});

describe('G91 三条裁决（2026-12-20）', () => {
  it('generation-channels 删掉图文音乐入口，BGM 只在视频发布页选', () => {
    const gc = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/generation-channels.md'), 'utf8');
    expect(gc).not.toContain('图文音乐入口');
    expect(gc).toContain('视频的 BGM 只能在**视频发布页**用平台曲库选');
    expect(gc).toContain('图文平台没有 BGM 字段，不写');
  });
  it('account-health 改相对准入 + 趋势体检，删掉绝对值准入线与 500 线例子', () => {
    const ah = readFileSync(join(SKILLS_ROOT, 'ops-benchmark/references/account-health.md'), 'utf8');
    expect(ah).not.toContain('准入线是**绝对值**');
    expect(ah).not.toContain('刚好压在 500 的线上');
    expect(ah).not.toContain('120 万粉的号，最近 10 条均赞 600');
    expect(ah).toContain('准入是**相对判据**');
    expect(ah).toContain('体检看的是**趋势**');
    expect(ah).toContain('`bench-find` 的 `--min-likes 500` 只是工具默认值，不是准入线');
    expect(ah).toContain('一个号近 30 天点赞中位数 8000，最近 10 条均赞 600');
  });
  it('data-collection 作品页不再用 /video/<id> 括号写法，统一写从主页点进去', () => {
    const dc = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/references/data-collection.md'), 'utf8');
    expect(dc).not.toContain('点开一条作品（`/video/<id>`）');
    expect(dc).not.toContain('点开单条作品页（`/video/<id>`）');
    expect(dc).toContain('点开一条作品（从主页作品卡点进去，不拼 `/video/<id>` 深链）');
    expect(dc).toContain('从主页作品卡点开单条作品页（不拼 `/video/<id>` 深链）');
  });
});

describe('G92 三条裁决（2026-12-20）', () => {
  it('analysis-templates SWOT 劣势证据删掉评论区，只用作品列表可观测证据', () => {
    const at = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/references/analysis-templates.md'), 'utf8');
    expect(at).not.toContain('证据来自评论区吐槽、更新记录');
    expect(at).not.toContain('劣势证据来源：内容页高赞吐槽评论');
    expect(at).toContain('劣势证据来源：作品列表本身能看出来的东西（更新断层、格式重复、选题窄）');
    expect(at).toContain('对标号评论区不做内容拆解（评论可作获客线索或需求证据）');
  });
  it('analysis-templates 互动量级全部改为点赞，并注明公开主页只读得到点赞约数', () => {
    const at = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/references/analysis-templates.md'), 'utf8');
    expect(at).not.toContain('互动量级');
    expect(at).toContain('1. [标题] — [点赞] — [爆点拆解]');
    expect(at).toContain('| 选题方向 | 占比 | 代表篇 | 平均点赞 | 是否常青 |');
    expect(at).toContain('爆款: [标题]  平台: [x]  点赞: [x]（≈账号中位数的 N 倍）');
    expect(at).toContain('| 篇均点赞 |');
    expect(at).toContain('互动统一按**点赞**记');
  });
  it('publish-gates 平台硬指标表删掉抖音配图张数行', () => {
    const pg = readFileSync(join(SKILLS_ROOT, 'ops-publish/references/publish-gates.md'), 'utf8');
    expect(pg).not.toContain('| 抖音 | 配图张数 |');
    expect(pg).toContain('| 抖音 | 作品标题框 + 描述框 |');
  });
});

describe('G93 三条裁决（2026-12-20）', () => {
  it('复盘算分把「爆款组」改叫「头部组」，并注明它不是 3× 中位数的爆款', () => {
    const sb = readFileSync(join(SKILLS_ROOT, 'ops-review/references/scoring-and-benchmarks.md'), 'utf8');
    expect(sb).not.toContain('爆款组');
    expect(sb).toContain('### 头部组');
    expect(sb).toContain('「头部组」不是「爆款」');
    const rv = readFileSync(join(SKILLS_ROOT, 'ops-review/SKILL.md'), 'utf8');
    expect(rv).not.toContain('圈爆款组');
    expect(rv).toContain('头部组（组内前 20%；**不是** 3× 中位数的「爆款」）');
    const sm = readFileSync(join(SKILLS_ROOT, 'ops-review/references/scoring.mjs'), 'utf8');
    expect(sm).not.toContain('爆款组');
    expect(sm).toContain('头部组 = 组内前 20%');
  });
  it('benchmarks 对标互动率表：抖音不能算，快手/视频号未核实，只留 B站能算', () => {
    const bm = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/references/benchmarks.md'), 'utf8');
    expect(bm).not.toContain('| 抖音 | 作品列表公开显示播放量 | 能 |');
    expect(bm).not.toContain('| 快手 | 作品列表公开显示播放量 | 能 |');
    expect(bm).not.toContain('| 视频号 | 作品列表公开显示播放量 | 能 |');
    expect(bm).toContain('| 抖音 | 拿不到（卡片和 `statistics.play_count` 恒为 0，见 `data-collection.md`） | **不能** |');
    expect(bm).toContain('| 快手 | 未核实（作品流入口待核实） | 未核实 |');
    expect(bm).toContain('| 视频号 | 未核实（作品流入口待核实） | 未核实 |');
    expect(bm).toContain('算不了互动率的平台（抖音 / 小红书 / 知乎 / 公众号）');
  });
  it('platform-metrics 抖音看板 play_cnt 不再映射到单条 review 的 --views', () => {
    const pm = readFileSync(join(SKILLS_ROOT, 'ops-review/references/platform-metrics.md'), 'utf8');
    expect(pm).not.toContain('| `play_cnt` | 播放量 | `--views` |');
    expect(pm).toContain('| `play_cnt` | 播放量 | —（账号级，不进单条 review） |');
  });
});

describe('G94 三条裁决（2026-12-20）', () => {
  it('benchmark-analysis 的 rule 证据示例改用单条作品页 aweme/detail 精确值，不再教 aweme/post', () => {
    const ba = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/SKILL.md'), 'utf8');
    expect(ba).not.toContain('aweme/post 响应，精确值');
    expect(ba).toContain('主页 12 篇（DOM 约数初筛）');
    expect(ba).toContain('点进单条作品页读页面自己取回的 aweme/detail 精确互动数');
  });
  it('ops-review 抖音精确互动数改回 data-collection 口径：aweme/detail 可读，aweme/post 是空体/伪成功不是 refusal', () => {
    const rv = readFileSync(join(SKILLS_ROOT, 'ops-review/SKILL.md'), 'utf8');
    expect(rv).not.toContain('aweme/post` 返回 refusal');
    expect(rv).not.toContain('主页作品流在 `/aweme/post/`');
    expect(rv).toContain('进单条作品页读页面自己取回的 `aweme/detail` 的 `statistics`（要登录态');
    expect(rv).toContain('`aweme/post` 接口限流时返回 `200` 空体或 `status_code=0` 伪成功');
  });
  it('ops-produce 无人值守收窄到仅 autoRun，autoRun 没开走 ops-pipeline 保守档只巡检', () => {
    const pr = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(pr).not.toContain('- **无人值守**（`settings.autoRun`、定时任务、IM 轮次）');
    expect(pr).toContain('**无人值守（仅 `settings.autoRun` 开着时）**');
    expect(pr).toContain('`autoRun` 没开时定时任务 / IM / 心跳属保守档，只能做低风险巡检和提醒');
  });
});

describe('G95 两条裁决（2026-12-20）', () => {
  it('benchmark-analysis 置顶改按窗口判，不再无条件自动剔除', () => {
    const ba = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/SKILL.md'), 'utf8');
    expect(ba).not.toContain('置顶自动剔除');
    expect(ba).toContain('置顶按窗口判，不按「置顶」判：发布时间在统计窗口内的正常参与统计，窗口外的剔除');
    expect(ba).toContain('窗口内的置顶照常计入');
  });
  it('data-collection 置顶改按窗口判（窗口外剔除、窗口内正常计入）', () => {
    const dc = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/references/data-collection.md'), 'utf8');
    expect(dc).not.toContain('自动剔除「置顶」');
    expect(dc).not.toContain('置顶剔除');
    expect(dc).toContain('**窗口外的剔除**');
    expect(dc).toContain('**窗口内的正常计入**');
    expect(dc).toContain('按整行比对认出置顶，再按发布时间窗口判');
  });
  it('tier 落档：超过 3F 一律记 reference（覆盖绝对粉丝量档位表），四处口径一致', () => {
    const bench = readFileSync(join(SKILLS_ROOT, 'ops-benchmark/SKILL.md'), 'utf8');
    const ls = readFileSync(join(SKILLS_ROOT, 'ops-direction/references/launch-standard.md'), 'utf8');
    const rules = readOpsRules();
    expect(bench).toContain('**超过 3F 一律记 `reference`。**');
    expect(ls).toContain('**粉丝超过 3F 的候选一律记 `reference`**（即使绝对数落在 500–10 万）');
    expect(rules).toContain('**粉丝超过 3F 的一律记 `reference`**（哪怕绝对数落在 500–10 万）');
  });
});

describe('G96 三条裁决（2026-12-20）', () => {
  it('形态授权口径：autoRun 蕴含 agentMaySetForm，ops-pipeline 不再要求另开开关', () => {
    const p = readFileSync(join(SKILLS_ROOT, 'ops-pipeline/SKILL.md'), 'utf8');
    expect(p).not.toContain('这需要「允许 Agent 自动定形态」也打开');
    expect(p).toContain('「自动运营」（`settings.autoRun`，它蕴含形态授权）');
    expect(p).toContain('「自动运营」已蕴含形态授权，这里不用另开「允许 Agent 自动定形态」');
  });
  it('viral-patterns 第 3 条与 data-collection 的精确互动数口径对齐', () => {
    const vp = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/references/viral-patterns.md'), 'utf8');
    expect(vp).not.toContain('抖音精确互动数读不到');
    expect(vp).toContain('要精确值就进单条作品页读页面自己取回的 `aweme/detail`');
    expect(vp).toContain('不许跨账号比绝对值');
  });
  it('sino-auto-run 的 prompt 指向的「无人值守完整一轮」在 ops-pipeline 中存在，根 CLAUDE 记录了该任务', () => {
    const p = readFileSync(join(SKILLS_ROOT, 'ops-pipeline/SKILL.md'), 'utf8');
    expect(p).toContain('#### 无人值守完整一轮');
    const claude = readSinoClaude();
    expect(claude).toContain('`sino-auto-run`');
    expect(claude).toContain('无人值守完整一轮');
  });
});

describe('G97 两条裁决（2026-12-20）', () => {
  it('根 CLAUDE CLI 速查表按 CLI 源码补全：新增 hit 行，topic/asset/review/sku 补缺的 flag', () => {
    const claude = readSinoClaude();
    expect(claude).toContain('| `hit` | `--platform`、`--work-url`、`--benchmark-id` |');
    expect(claude).toContain('`--deconstruction` / `--deconstruction-file`');
    expect(claude).toContain('`--copy-analysis` / `--copy-analysis-file`');
    expect(claude).toContain('`--run-id`、`--sku-id`');
    expect(claude).toContain('`--prediction` / `--prediction-file`');
    expect(claude).toContain('`--prediction-verdict`');
    expect(claude).toContain('`--text-files`（重复）');
  });
  it('根 CLAUDE 形态授权口径与 05-OPS 一致（autoRun 蕴含形态授权）', () => {
    const claude = readSinoClaude();
    expect(claude).toContain('「允许 Agent 自动定形态」或「自动运营」（`settings.autoRun`，蕴含形态授权）才放行');
    expect(claude).toContain('开了「允许 Agent 自动定形态」或「自动运营」\n（后者蕴含形态授权）之后我能自己写');
  });
  it('ops-produce 改形态与门禁两行不再只认 agentMaySetForm，与同文件 92-94 行对齐', () => {
    const produce = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(produce).not.toContain('且没开「允许 Agent 自动定形态」→ 这条先别做');
    expect(produce).toContain('没开「允许 Agent 自动定形态」或「自动运营」（后者蕴含形态授权）时只有人能改');
    expect(produce).toContain('且「允许 Agent 自动定形态」与「自动运营」都没开 → 这条先别做');
  });
});

describe('G98 三条裁决（2026-12-20）', () => {
  it('ops-pipeline 制作门槛对齐形态授权口径（G97 清扫残留）', () => {
    const pipeline = readFileSync(join(SKILLS_ROOT, 'ops-pipeline/SKILL.md'), 'utf8');
    expect(pipeline).not.toContain('不伪造完成；不自己改 `form/formAspect`。');
    expect(pipeline).toContain('未授权时不自己改 `form/formAspect`（开了「允许 Agent 自动定形态」或「自动运营」才放行，见 `05-OPS.md`）');
  });
  it('generation-channels 画幅门禁对齐 ops-produce 137：有授权可自己定画幅', () => {
    const gc = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/generation-channels.md'), 'utf8');
    expect(gc).not.toContain('视频类形态也**不许**自己定画幅');
    expect(gc).toContain('没开「允许 Agent 自动定形态」/「自动运营」时停下报人「先在面板上选画幅」');
    expect(gc).toContain('开了授权就自己按题材定并写回（同 `ops-produce` 顶栏）');
  });
  it('05-OPS 形态门禁补老记录例外，与 ops-schedule 按素材推形态一致', () => {
    const rules = readOpsRules();
    const schedule = readFileSync(join(SKILLS_ROOT, 'ops-schedule/SKILL.md'), 'utf8');
    expect(rules).toContain('**老记录例外**（`form` 空但素材已经是 `produced`）');
    expect(rules).toContain('见 `ops-schedule`');
    expect(schedule).toContain('按素材实际有什么推');
  });
});

describe('G99 三条裁决（2026-12-20）', () => {
  it('ops-topic 规则读侧对齐 05-OPS / ops-review：fresh 是可当依据的上轮结论，不是硬约束', () => {
    const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
    expect(topic).not.toContain('**硬约束**。选题的 `--note` 可以写「依据 rule-xxx」');
    expect(topic).toContain('**可当依据**（上一轮已验证；写进 `--note` 标「依据 rule-xxx」，本轮复盘再对一次）');
  });
  it('形态授权绝对化残留对齐 G97：ops-schedule 与 05-OPS 都补授权前提', () => {
    const schedule = readFileSync(join(SKILLS_ROOT, 'ops-schedule/SKILL.md'), 'utf8');
    const rules = readOpsRules();
    expect(schedule).not.toContain('形态是人的，不是我改的');
    expect(schedule).toContain('形态授权只用于开工时定形态');
    expect(rules).toContain('**用哪一档缺省由人定（有授权时我按题材定），不由素材够不够决定**');
  });
  it('漏斗交叉判据「无曝光只剩两段」算术一致，四处不再写后三段', () => {
    const review = readFileSync(join(SKILLS_ROOT, 'ops-review/SKILL.md'), 'utf8');
    const pm = readFileSync(join(SKILLS_ROOT, 'ops-review/references/platform-metrics.md'), 'utf8');
    const sb = readFileSync(join(SKILLS_ROOT, 'ops-review/references/scoring-and-benchmarks.md'), 'utf8');
    expect(review).toContain('**没有曝光就只跑后两段**（完播率 / 互动率）');
    expect(pm).toContain('只跑后两段\n（完播率 / 互动率）');
    expect(sb).not.toContain('后三段');
    expect(review).not.toContain('后三段');
    expect(pm).not.toContain('后三段');
  });
});

describe('G100 三条裁决（2026-12-20）', () => {
  it('视频素材六维打分：能看成就评全六维，看不到成片才留空并记 gap', () => {
    const review = readFileSync(join(SKILLS_ROOT, 'ops-review/SKILL.md'), 'utf8');
    const sb = readFileSync(join(SKILLS_ROOT, 'ops-review/references/scoring-and-benchmarks.md'), 'utf8');
    expect(review).not.toContain('**视频素材评不了「视觉 / 排版」和「信息密度」**（看不到成片）');
    expect(review).toContain('**视频素材能看成片就评全六维**');
    expect(review).toContain('本地有 `--video` 成片路径');
    expect(sb).not.toContain('**视频素材评不了「视觉 / 排版」和「信息密度」**（看不到成片）');
    expect(sb).toContain('**视频素材能看成片就评全六维**');
  });
  it('HEARTBEAT 到点发布删掉 ±30 分钟窗口，对齐 ops-pipeline P0 / ops-publish', () => {
    const hb = readFileSync(join(process.cwd(), 'agent-templates/sino/HEARTBEAT.md'), 'utf8');
    expect(hb).not.toContain('（前后 30 分钟窗口）');
    expect(hb).toContain('`scheduledAt <= now`，不设前后 30 分钟窗口');
  });
  it('ops-topic 需求门与七维「受众需求」按 2026-12-23 受控开放口径接入公开评论', () => {
    const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
    expect(topic).toContain('对标 / 公开作品的公开评论可读，只用于获客线索或需求证据');
    expect(topic).toContain('公开评论问过（含对标公开评论摘录 + 意图类型）');
    expect(topic).toContain('至少两条不同评论者');
  });
});

describe('G101 三条裁决（2026-12-20）', () => {
  it('形态/画幅授权残留三处补授权前提：model-capability-gate / ops-produce / platform-profiles', () => {
    const gate = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/model-capability-gate.md'), 'utf8');
    const produce = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    const profiles = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/platform-profiles.md'), 'utf8');
    expect(gate).not.toContain('来自 `topic.formAspect`（人定）');
    expect(gate).toContain('来自 `topic.formAspect`（缺省人定；开了「允许 Agent 自动定形态」/「自动运营」就按题材定，见 `05-OPS.md`）');
    expect(produce).not.toContain('画幅是人在面板上按这条内容定的');
    expect(produce).toContain('画幅缺省由人在面板上按这条内容定（开了「允许 Agent 自动定形态」/「自动运营」就由我按题材定，见 `05-OPS.md`）');
    expect(profiles).not.toContain('`form` 是人在每个 topic 上单独定的。');
    expect(profiles).toContain('`form` 是每个 topic 上单独定的（缺省人定，开了「允许 Agent 自动定形态」/「自动运营」就按题材定，见 `05-OPS.md`）');
  });
  it('publish-douyin 图文分支已停用：去掉执行指令，只留能力记录', () => {
    const douyin = readFileSync(join(SKILLS_ROOT, 'ops-publish/references/publish-douyin.md'), 'utf8');
    expect(douyin).not.toContain('**先试路 A**');
    expect(douyin).toContain('两条路都能到（实测记录，不作操作指引）');
    expect(douyin).not.toContain('**必须一次传完**');
    expect(douyin).toContain('（图文分支已停用，以下为能力记录）');
    expect(douyin).toContain('图文分支已停用，仅作能力参考');
  });
  it('ops-pipeline 预览硬门代点头统一为「自审三道闸」，对齐 ops-produce', () => {
    const pipeline = readFileSync(join(SKILLS_ROOT, 'ops-pipeline/SKILL.md'), 'utf8');
    expect(pipeline).not.toContain('自审两道门 + 质量闸代点头');
    expect(pipeline).toContain('自审三道闸代点头（`ops-produce/SKILL.md`「无人值守」）');
  });
});

describe('G102 三条裁决（2026-12-20）', () => {
  it('根 CLAUDE.md 与 cover-design 三处形态/画幅授权残留补授权前提', () => {
    const root = readSinoClaude();
    const cover = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/references/cover-design.md'), 'utf8');
    expect(root).not.toContain('画幅只认\n人定的那一栏');
    expect(root).toContain('画幅缺省只认\n人定的那一栏');
    expect(root).toContain('画幅也按题材定');
    expect(root).not.toContain('- 人定的 `form` 和题材对不上');
    expect(root).toContain('- 定下的 `form`（人定的，或开了授权后我按题材定的）和题材对不上');
    expect(cover).not.toContain('以人定的画幅和平台硬指标为准');
    expect(cover).toContain('以 `topic.formAspect` 和平台硬指标为准');
  });
  it('generation-channels §0 补无人值守通则引用', () => {
    const gc = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/generation-channels.md'), 'utf8');
    expect(gc).toContain('**无人值守轮次按 `ops-produce` 的「通则」处理**');
    expect(gc).toContain('定不了也做不了的把这条停在 `draft`、把卡点写进当天 memory 与轮次汇报');
  });
  it('generation-channels 视频示例画幅改用 formAspect，不再写死 9:16', () => {
    const gc = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/generation-channels.md'), 'utf8');
    expect(gc).not.toContain('的画幅参数>=9:16');
    expect(gc).toContain('的画幅参数>=<formAspect>');
  });
});

describe('G103 三条裁决（2026-12-20）', () => {
  it('wechat-mp-publish 更正 unverified 的理由：会进复盘队列而非挡在外面', () => {
    const wx = readFileSync(join(SKILLS_ROOT, 'ops-publish/references/wechat-mp-publish.md'), 'utf8');
    expect(wx).not.toContain('会把这条挡在复盘队列外');
    expect(wx).toContain('带 `publishedAt` 会按它推复盘时点、进复盘队列');
    expect(wx).toContain('`unverified` 不许回退成 `ready` 重发');
  });
  it('live_action / film_footage 通道映射补形态授权前提与无人值守口径', () => {
    const vd = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/references/video-decomposition.md'), 'utf8');
    const vt = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/references/video-template.md'), 'utf8');
    expect(vd).not.toContain('**停下问人** | 可以重拍，也可以生成 —— 这一步人定，别自己挑');
    expect(vd).toContain('缺省**停下问人**；有授权时我定');
    expect(vd).toContain('无人值守不停下，照通则定不了就停在 `draft` + 写 memory');
    expect(vt).toContain('需人定（仅未授权时）');
    expect(vt).toContain('`live_action` / `film_footage` 未授权时写「需人定」，有形态授权时按题材 / 商业性定并写理由');
  });
  it('自动档 / 心跳 / 排期补 autoRun 不等于平台自动发布授权', () => {
    const pipeline = readFileSync(join(SKILLS_ROOT, 'ops-pipeline/SKILL.md'), 'utf8');
    const heartbeat = readFileSync(join(process.cwd(), 'agent-templates/sino/HEARTBEAT.md'), 'utf8');
    const schedule = readFileSync(join(SKILLS_ROOT, 'ops-schedule/SKILL.md'), 'utf8');
    expect(pipeline).toContain('**`autoRun` 不等于平台自动发布授权。**');
    expect(pipeline).toContain('把「请到设置页给 <平台> 打开『允许自动发布』」写进当天 memory 和轮次汇报');
    expect(heartbeat).toContain('**`autoRun` 不等于平台自动发布授权。**');
    expect(schedule).toContain('**平台审批闸不归它管**');
  });
});

describe('G104 三条裁决（2026-12-20）', () => {
  it('05-OPS in_draft_box 改成「本人群发前不许写 published / unverified」', () => {
    const rules = readOpsRules();
    expect(rules).not.toContain('不许从 `in_draft_box` 直接写 `published`');
    expect(rules).toContain('**不许在本人群发之前写 `published`**');
    expect(rules).toContain('带着作品 id 才能升 `published`');
  });
  it('ops-topic / candidate-batch 的问人与报人补无人值守分支并指回通则', () => {
    const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
    const batch = readFileSync(join(SKILLS_ROOT, 'ops-topic/references/candidate-batch.md'), 'utf8');
    expect(topic.match(/无人值守轮次照 `ops-produce` 的「通则」/g)?.length).toBe(2);
    expect(topic).toContain('这一轮产出零选题并停下报人；无人值守轮次照 `ops-produce` 的「通则」');
    expect(batch).toContain('（无人值守轮次照 `ops-produce` 的「通则」：不等回答，卡点写当天 memory 与轮次汇报、run 记 `blockedOn`）');
  });
  it('autoRun 授权主入口补齐平台自动发布审批闸前提（根 CLAUDE / ops-pipeline / ops-publish）', () => {
    const root = readSinoClaude();
    const pipeline = readFileSync(join(SKILLS_ROOT, 'ops-pipeline/SKILL.md'), 'utf8');
    const publish = readFileSync(join(SKILLS_ROOT, 'ops-publish/SKILL.md'), 'utf8');
    expect(root).toContain('`autoRun` 只放行「有人在看」这道闸');
    expect(root).toContain('**它不放开平台审批闸**');
    expect(pipeline).toContain('**平台「允许自动发布」审批闸不归 `autoRun` 管**');
    expect(pipeline.match(/卡审批就停下写 memory 报人|卡审批，见「自动档」引用块/g)?.length).toBeGreaterThanOrEqual(3);
    expect(publish).toContain('**平台审批闸也不归它管**');
    expect(publish).toContain('第 1 条审批闸不归 `autoRun` 管');
  });
});

describe('G105 三条裁决（2026-12-20）', () => {
  it('viral-patterns 把「全项目唯一口径」改成对标默认口径，并点出评论扫描 windowDays 例外', () => {
    const viral = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/references/viral-patterns.md'), 'utf8');
    const review = readFileSync(join(SKILLS_ROOT, 'ops-review/SKILL.md'), 'utf8');
    expect(viral).not.toContain('「近期」全项目只有一个口径：近 30 天');
    expect(viral).toContain('**对标分析的「近期」只有这一个默认口径：近 30 天。**');
    expect(viral).toContain('**唯一例外是评论扫描的采样窗口**：那由面板设置 `commentScan.windowDays`（1–90 天）决定');
    expect(review).toContain('判据同一个，但采样窗口读面板 `commentScan.windowDays`（1–90 天，见上表），不写死 30 天');
  });
  it('ops-review 月度横向体检四项窗口从「近 30 条」统一改成「近 30 天（不足 10 条放宽 90 天）」', () => {
    const review = readFileSync(join(SKILLS_ROOT, 'ops-review/SKILL.md'), 'utf8');
    expect(review).not.toContain('| 爆款率 | 近 30 条里点赞');
    expect(review).toContain('| 爆款率 | 近 30 天里点赞 ≥ 该号近 30 天点赞中位数的 3 倍的条数 ÷ 总条数（不足 10 条放宽到 90 天并注明窗口，同 `viral-patterns.md` 第一节） |');
    expect(review).toContain('| 发布频率 | 近 30 天的总条数 ÷ 4（每周几条；窗口同上） |');
  });
  it('05-OPS 与 ops-produce 形态授权段补无人值守口径，指回 ops-produce 通则', () => {
    const rules = readOpsRules();
    const produce = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(rules).toContain('**无人值守轮次（`autoRun` 开着）没有人可问**：照 `ops-produce` 的「无人值守」通则处理');
    expect(produce).toContain('**无人值守轮次（`autoRun` 开着）没有人可问**：照本 skill 后面「无人值守」的通则处理');
  });
});

describe('G106 三条裁决（2026-12-20）', () => {
  it('爆款-平销比窗口从「最近 30 条」统一成「近 30 天（不足 10 篇放宽 90 天）」', () => {
    const std = readFileSync(join(SKILLS_ROOT, 'ops-direction/references/launch-standard.md'), 'utf8');
    const stages = readFileSync(join(SKILLS_ROOT, 'ops-direction/references/launch-stages.md'), 'utf8');
    expect(std).not.toContain('（最近 30 条作品点赞分布）');
    expect(std).toContain('（近 30 天作品点赞分布；不足 10 篇放宽到 90 天并注明窗口，同 `viral-patterns.md` 第一节）');
    expect(std).toContain('| 近 30 天里残销 25 条以上 |');
    expect(stages).not.toContain('看最近 30 条的爆款-平销比');
    expect(stages).toContain('看近 30 天（不足 10 篇放宽 90 天并注明窗口）的爆款-平销比');
  });
  it('wechat-style-distill 的 rule confidence 改成数字，档案字段注明不是 rule 字段', () => {
    const wsd = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/references/wechat-style-distill.md'), 'utf8');
    expect(wsd).not.toContain('`confidence: "medium"` 的 `rule`');
    expect(wsd).toContain('同一账号块 ≥3 篇才可写成 `--confidence 0.5` 的 `rule`（rule 的 `confidence` 按 `05-OPS.md` 数字口径 0–1，档案 JSON 里的 `"low"` / `"medium"` 只是档案字段，不是 rule 字段）');
  });
  it('付费相关闸门补无人值守分支（重试 / 商业性 / 超时长上限）', () => {
    const produce = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    const gc = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/generation-channels.md'), 'utf8');
    const prof = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/platform-profiles.md'), 'utf8');
    const stages = readFileSync(join(SKILLS_ROOT, 'ops-direction/references/launch-stages.md'), 'utf8');
    expect(produce).toContain('**无人值守轮次没有人可看**：不重试，写 `failed`，把「已重提一次、卡在双扣积分闸」写进当天 memory 与轮次汇报');
    expect(gc).toContain('无人值守轮次没有人可确认，不重试、写 `failed`，把卡点写进当天 memory 与轮次汇报');
    expect(prof).toContain('无人值守轮次照 `generation-channels.md` §〇 的通则处理：没有人可问，停在 `draft` 并把卡点写进当天 memory 与轮次汇报');
    expect(produce).toContain('无人值守轮次照「无人值守」通则按上限做，写明理由');
    expect(stages).toContain('无人值守轮次没有人可问，按上限做');
  });
});

describe('G107 三条裁决（2026-12-20）', () => {
  it('ops-topic「提给用户」补无人值守分支，指回 ops-pipeline 授权档位', () => {
    const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
    expect(topic).toContain('**无人值守轮次（`autoRun` 开着）没有人可点头**：照 `ops-pipeline`「无人值守」的授权档位办 —— 自动档只取 Top 1，落完 `topic` 直接交 `ops-produce`，中间不停下来问；开关没开（保守档）只把选题和判断写进轮次汇报，不进制作。');
  });
  it('compliance-gate 自改循环 3 轮不过补无人值守分支', () => {
    const cg = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/compliance-gate.md'), 'utf8');
    expect(cg).toContain('**无人值守轮次（`autoRun` 开着）没有人可定三个选项**：照 `ops-produce` 的「无人值守」通则处理 —— 停在 `draft`，把三样东西和下面三个选项写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不自行选（换形态始终要人点头）。');
  });
  it('发布/能力硬闸四处补无人值守分支', () => {
    const pub = readFileSync(join(SKILLS_ROOT, 'ops-publish/SKILL.md'), 'utf8');
    const wx = readFileSync(join(SKILLS_ROOT, 'ops-publish/references/wechat-mp-publish.md'), 'utf8');
    const mcg = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/model-capability-gate.md'), 'utf8');
    expect(pub).toContain('**无人值守轮次（`autoRun` 开着）没有人可纠偏**：照 `ops-produce`\n   的「无人值守」通则处理 —— 停下，把卡点写进当天 memory 与轮次汇报，不改状态、不重试、不绕路\n   （不用 `click` 硬点、不拼 URL）。');
    expect(wx).toContain('走不通就报人，不要拼 URL 硬撞（无人值守轮次没有人可纠偏：停下，把卡点写进当天 memory 与轮次汇报，不改状态、不重试）');
    expect(wx).toContain('不是就报人（无人值守轮次没有人可问：停下，把卡点写进当天 memory 与轮次汇报，不改状态、不新建）');
    expect(wx).toContain('不写 `published` 也不新建（无人值守同样停下，把卡点写进当天 memory 与轮次汇报，不改状态、不新建）');
    expect(mcg).toContain('读不到或自相矛盾时停下来报人，不猜（无人值守轮次没有人可问：照 `ops-produce` 的「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 memory 与轮次汇报）');
  });
});

describe('G108 三条裁决（2026-12-20）', () => {
  it('三道闸顺序统一为 合规关 → 去 AI 味门 → 综合质量闸，video_aigc / video_clip 不再把合规关放最后', () => {
    const skill = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    const aigcStart = skill.indexOf('### `video_aigc`');
    const clipStart = skill.indexOf('### `video_clip`', aigcStart);
    const aigc = skill.slice(aigcStart, clipStart);
    const oralStart = skill.indexOf('### `video_oral`', clipStart);
    const clip = skill.slice(clipStart, oralStart);
    expect(aigc).toContain('4. **过三道闸并写 plan**');
    expect(aigc).toContain('按「合规关 → 去 AI 味门 → 综合质量闸」的顺序：先过合规关（`references/compliance-gate.md`，文字部分先审）→');
    expect(aigc).not.toContain('+ `quality-gate.md` + 合规关（文字部分先审）');
    expect(clip).toContain('4. **过三道闸并写 plan**');
    expect(clip).toContain('按「合规关 → 去 AI 味门 → 综合质量闸」的顺序：先过合规关（`references/compliance-gate.md`，文字部分先审）→');
    expect(clip).not.toContain('5. **过合规关**');
    expect(clip).toContain('5. **出片**');
    const oral = skill.slice(oralStart, skill.indexOf('## 产物放哪', oralStart));
    expect(oral).toContain('4. **过三道闸并写 plan**');
    expect(oral).toContain('按「合规关 → 去 AI 味门 → 综合质量闸」的顺序：先过合规关（`references/compliance-gate.md`，文字部分先审）→');
    expect(oral).not.toContain('5. **过合规关**');
    expect(oral).toContain('5. **出片**');
  });
  it('image_text 与 text_only 分支都补上合规关（文字部分先审）', () => {
    const skill = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    const imageText = skill.slice(skill.indexOf('### `image_text`'), skill.indexOf('### `text_only`'));
    const textOnly = skill.slice(skill.indexOf('### `text_only`'), skill.indexOf('### `video_aigc`'));
    expect(imageText).toContain('2. **文案先过三道闸，再动图**（按「合规关 → 去 AI 味门 → 综合质量闸」的顺序：先过合规关（`references/compliance-gate.md`，文字部分先审）→');
    expect(textOnly).toContain('3. 过三道闸：按「合规关 → 去 AI 味门 → 综合质量闸」的顺序，先过合规关（`references/compliance-gate.md`，文字部分先审）→');
  });
  it('合规关第二跑落点统一为 ops-publish 第 6 步', () => {
    const skill = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    const cg = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/compliance-gate.md'), 'utf8');
    expect(skill).toContain('| **发布前**（成品在手，发布时由 `ops-publish` 第 6 步跑） |');
    expect(skill).not.toContain('（成品在手，`ready` 之前）');
    expect(cg).toContain('| **发布前**（成品已经在手，`ops-publish` 第 6 步跑） |');
  });
});

describe('G109 三条裁决（2026-12-20）', () => {
  it('ops-pipeline 四处选题门槛补自动档分支，与同文件自动档口径对齐', () => {
    const pipe = readFileSync(join(SKILLS_ROOT, 'ops-pipeline/SKILL.md'), 'utf8');
    expect(pipe).toContain('**门槛**：不写正文、不画封面、不改已有选题状态。有人交互时用户点头后才进入制作；`autoRun` 开着（自动档）由主控按 `ops-topic` 选一条落 `topic` 直接交 `ops-produce`，中间不停下来问。');
    expect(pipe).toContain('- **进**：用户确认的 topic（`autoRun` 开着时含主控在自动档落下的 `topic`），或用户明确点名的素材。');
    expect(pipe).toContain('| Topic | 选题记录、状态 | 有人交互时用户确认进入制作，`autoRun` 开着时主控按 `ops-topic` 落 `topic` 直接进制作；Agent 不擅自改状态语义 | 选题是决策记录，不是成品 |');
    expect(pipe).toContain('- 选题：有人交互时人选了才做；`autoRun` 开着（自动档）由主控按 `ops-topic` 选一条落 `topic` 直接交 `ops-produce`，中间不停下来问。');
    expect(pipe).not.toContain('- 选题：人选了才做。');
  });
  it('短剧 workflow 目标时长冲突补无人值守分支：停 draft 写汇报，不静默砍剧情', () => {
    const wf = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/00-short-drama-workflow.md'), 'utf8');
    expect(wf).toContain('目标时长与起号期上限冲突时先报人决定目标时长 / 切分，不静默砍剧情（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把冲突写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不静默砍剧情、不等回答）');
  });
  it('ops-produce 媒体中心没连 / 无混音通道两处硬闸补无人值守分支', () => {
    const prod = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(prod).toContain('设置 → 生成通道）。没连就停下报人，**不换通道**（无人值守轮次没有人可问：照上文「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不换通道）。');
    expect(prod).toContain('要自己配口播就报人「模型没出音轨，且没有混音通道」，别假装已经合成了（无人值守轮次没有人可问：照上文「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不假装已经合成了）。');
  });
});

describe('G110 三条裁决（2026-12-20）', () => {
  it('ops-review 两处「读不到就问用户」补无人值守分支：不编数据、留空写汇报', () => {
    const review = readFileSync(join(SKILLS_ROOT, 'ops-review/SKILL.md'), 'utf8');
    expect(review).toContain('见 `05-OPS.md` 的「采集边界」。读得到就自己读，读不到再问用户要（无人值守轮次没有人可问：不编数据，把「哪条素材哪项数据读不到」留空并写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不等回答；有数据的照常录）。');
    expect(review).toContain('2. **读不到就问** —— 请用户给截图 / 数字（无人值守轮次没有人可问：不编数据，把「哪条素材哪项数据读不到」留空并写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不等回答；有数据的照常录）');
  });
  it('ops-produce 图文做不了真实视频展示的「停下报人」补无人值守分支：停 draft 写汇报', () => {
    const prod = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(prod).toContain('**需要真实视频展示的，图文做不了，停下报人并给出拍摄方法**（拍什么、多长、什么画幅；无人值守轮次没有人可问：照上文「无人值守」通则处理 —— 停在 `draft`，把「需要真实视频展示、图文做不了」与拍摄方法写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不等回答）。');
  });
  it('粉丝数读不到「问用户一个数」四处都补无人值守分支：不估、不顶替、写汇报', () => {
    const bench = readFileSync(join(SKILLS_ROOT, 'ops-benchmark/SKILL.md'), 'utf8');
    expect(bench).toContain('读不到（没登录态 / 页面改了）就**问用户一个数**，别自己估（无人值守轮次没有人可问：不估、不拿 `metrics.followers` 顶替，把「读不到当前粉丝数」写进 `conclusion` 与当天 `memory/YYYY-MM-DD.md`、轮次汇报，下一轮有人时再问）。');
    const dir = readFileSync(join(SKILLS_ROOT, 'ops-direction/SKILL.md'), 'utf8');
    expect(dir).toContain('读不到就问用户一个数，别自己估（无人值守轮次没有人可问：不估、不拿 `metrics.followers` 顶替，把「读不到当前粉丝数」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再问）。');
    const stages = readFileSync(join(SKILLS_ROOT, 'ops-direction/references/launch-stages.md'), 'utf8');
    expect(stages).toContain('读不到（没登录态 / 页面改了）就**问用户一个数**。Easel 那边也是靠问 —— 别自己估（无人值守轮次没有人可问：不估、不拿 `metrics.followers` 顶替，把「读不到当前粉丝数」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再问）。');
    const std = readFileSync(join(SKILLS_ROOT, 'ops-direction/references/launch-standard.md'), 'utf8');
    expect(std).toContain('`metrics.followers` 顶替**，也不许估。没有 F 不跑 `bench-find`（无人值守轮次没有人可问：不估、不拿 `metrics.followers` 顶替，把「读不到当前粉丝数」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再问）。');
  });
});

describe('G111 三条裁决（2026-12-20）', () => {
  it('generation-channels 顶部加无人值守总则，两处媒体中心没连逐句同步 G109 口径', () => {
    const gc = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/generation-channels.md'), 'utf8');
    expect(gc).toContain('> **无人值守总则**：本文所有「停下报人 / 问人」在无人值守轮次（`autoRun` 开着）都照 `../SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报。');
    expect(gc).toContain('huashu-art-motion 顶替 —— 代码画的示意图替代不了真实产品画面（无人值守轮次没有人可问：照上文「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不换通道）。');
    expect(gc).toContain('然后停在这一步（无人值守轮次没有人可问：照上文「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不换通道）。');
  });
  it('model-capability-gate §3/§4 逐处补无人值守分支，§6 异常清单标题下加总则', () => {
    const mcg = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/model-capability-gate.md'), 'utf8');
    const U = '（无人值守轮次没有人可问：照 `ops-produce` 的「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）';
    expect(mcg).toContain('1. `connected !== true` → **停**。告诉用户「去 设置 → 生成通道 连接」，不换通道、不猜地址、不生成' + U + '。');
    expect(mcg).toContain('   - 找不到 → **停**，报「当前选的 <key> 不在视频模型列表里」，让用户重选；不自动回退到别的模型' + U + '。');
    expect(mcg).toContain('4. 任一模型缺少 `params.duration` 的 `min`/`max`，或区间非法（min > max）→ 停下报人，不猜' + U + '。');
    expect(mcg).toContain('只有纯文生视频时不能假装能带图，停报人' + U + ' |');
    expect(mcg).toContain('不可用 → 停报人，不推断、不回退平台默认' + U + ' |');
    expect(mcg).toContain('## 6. 异常清单（遇到就停并报人）\n\n无人值守轮次（`autoRun` 开着）遇到下面任何一条都没有人可问：照 `ops-produce` 的「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，继续本轮其它活。');
  });
  it('对标侧四处「报人 / 问人」补无人值守分支：不估不编、写汇报、下一轮有人时再问', () => {
    const bench = readFileSync(join(SKILLS_ROOT, 'ops-benchmark/SKILL.md'), 'utf8');
    expect(bench).toContain('- **不跳过「先确认自己粉丝数」直接搜。** 读不到就问用户，不估、不拿 `metrics.followers` 顶替（无人值守轮次没有人可问：不估、不拿 `metrics.followers` 顶替，把「读不到当前粉丝数」写进 `conclusion` 与当天 `memory/YYYY-MM-DD.md`、轮次汇报，下一轮有人时再问）。');
    const dc = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/references/data-collection.md'), 'utf8');
    expect(dc).toContain('仍读不到就报人，不许拿编的数继续往下走（无人值守轮次没有人可问：不编数，把「哪条数据读不到」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再问）。');
    expect(dc).toContain('也不许编数字（无人值守轮次没有人可问：不编数字，把缺口写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再问）。');
    const ah = readFileSync(join(SKILLS_ROOT, 'ops-benchmark/references/account-health.md'), 'utf8');
    expect(ah).toContain('报人，说清是哪一个信号（无人值守轮次没有人可问：不拆，把命中的信号写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再问） |');
    expect(ah).toContain('然后问人换不换（无人值守轮次没有人可问：把信号和数写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再问）。');
  });
});

describe('G112 三条裁决（2026-12-20）', () => {
  it('ops-publish 加无人值守总则，三处报给用户逐句补停 ready 写汇报分支', () => {
    const pub = readFileSync(join(SKILLS_ROOT, 'ops-publish/SKILL.md'), 'utf8');
    expect(pub).toContain('> **无人值守总则**：本文所有「报给用户 / 问人 / 等确认」在无人值守轮次（`autoRun` 开着）都照 `ops-produce` 的「无人值守」通则处理 —— 停在 `ready`，不改状态、不重试、不抢锁，把卡点写进 `--note`、当天 `memory/YYYY-MM-DD.md` 与轮次汇报，继续本轮其它活。');
    expect(pub).toContain('拿不准就报人（无人值守轮次没有人可问：照上文「无人值守」通则处理 —— 停在 `ready`，不改状态，把「哪个字段拿不准」写进 `--note`、当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不发布）。');
    expect(pub).toContain('`until` 快到了就等它过期，否则报给用户（无人值守轮次没有人可问：照上文「无人值守」通则处理 —— 不抢锁、不重试，停在 `ready`，把 `holder` / `until` 写进 `--note`、当天 `memory/YYYY-MM-DD.md` 与轮次汇报） |');
    expect(pub).toContain('| **列表读不到**（登录墙 / 没加载出来 / `workListUrl` 缺失） | **停住，保持 `ready`**，原因写进 `--note`，报给用户（无人值守轮次没有人可问：照上文「无人值守」通则处理 —— 停在 `ready`，不改状态、不发布，把「查重列表读不到」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报） |');
  });
  it('ops-review 每日复盘 cron 不在时补无人值守分支：不补建、写汇报、下一轮有人时再说', () => {
    const rev = readFileSync(join(SKILLS_ROOT, 'ops-review/SKILL.md'), 'utf8');
    expect(rev).toContain('或者由用户点头后你手动补一条（无人值守轮次没有人可问：不补建、不让用户重启，把「每日复盘任务不见了」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再说）：');
  });
  it('pillar-and-cadence 快手/知乎频率与视频占比两处问人补无人值守分支', () => {
    const pc = readFileSync(join(SKILLS_ROOT, 'ops-direction/references/pillar-and-cadence.md'), 'utf8');
    expect(pc).toContain('发布建议、同行的实际频率）再定，或者直接问用户能承受的产出量（无人值守轮次没有人可问：不估，按平台起步期频率参考并写明「无基线、按起步期频率」，写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再问）。');
    expect(pc).toContain('（拍一条实拍要按天算），所以冷启动时问一句「一周几条视频」（无人值守轮次没有人可问：不估，照下文「没填 → 按零条 `video_aigc` 算」的默认排，写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再问），和频率一起写进');
  });
});

describe('G113 三条裁决（2026-12-20）', () => {
  it('05-OPS.md 数据页入口与粉丝数两处补无人值守分支', () => {
    const ops = readOpsRules();
    expect(ops).toContain('- 点不进去、或者进去是空页 → 报人「这个平台的数据页没找到」，**不许改回拼 URL 硬撞**（无人值守轮次没有人可问：照 `ops-produce` 的「无人值守」通则处理 —— 不硬撞，把「这个平台的数据页没找到」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，继续本轮其它活）。');
    expect(ops).toContain('读不到当前粉丝数时（无人值守轮次没有人可问：不估、不拿 `metrics.followers` 顶替，把「读不到当前粉丝数」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再问）。');
  });
  it('发布表格行注明 autoRun 例外（ops-publish 与 05-OPS 两处）', () => {
    const pub = readFileSync(join(SKILLS_ROOT, 'ops-publish/SKILL.md'), 'utf8');
    expect(pub).toContain('| 会话没有 Chat 标签页（定时任务 / IM），采集器还藏着 | **不能**（除非本工作区 `autoRun` 已开 —— 见下「唯一例外」）—— 先请用户接管到采集器板 |');
    const ops = readOpsRules();
    expect(ops).toContain('**不能发**（除非本工作区 `autoRun` 已开 —— 见下文唯一例外）。让用户从托盘把「采集器」板打开、把这个工作区的那一页接管上去，');
  });
  it('wechat-mp 草稿没建成与 wechat-style-distill 读不到两处补无人值守分支', () => {
    const wm = readFileSync(join(SKILLS_ROOT, 'ops-publish/references/wechat-mp-publish.md'), 'utf8');
    expect(wm).toContain('草稿没建成 → 保持 `ready`，把 `browser publish` 的输出写进 `--note` 报人（无人值守轮次没有人可问：停在 `ready`，不改状态、不重试、不换写法，把输出写进 `--note`、当天 `memory/YYYY-MM-DD.md` 与轮次汇报）；按钮点不动不是');
    expect(wm).toContain('| 草稿没建成 / 按钮点不动 | `ready` | 无；输出写 `--note` 报人（无人值守轮次没有人可问：停在 `ready`，把输出写进 `--note`、当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不重试） |');
    const ws = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/references/wechat-style-distill.md'), 'utf8');
    expect(ws).toContain('（无人值守轮次没有人可问：不凭标题猜内容、不编数值，把「读不到」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，跳过这篇继续）。');
  });
});

describe('G114 三条裁决（2026-12-20）', () => {
  it('publish-zhihu.md 纯文字页面要图补无人值守分支', () => {
    const zh = readFileSync(join(SKILLS_ROOT, 'ops-publish/references/publish-zhihu.md'), 'utf8');
    expect(zh).toContain('纯文字形态不传图，页面要图就停下报人（无人值守轮次没有人可问：停在 `ready`，不改状态、不临时补图凑数，把「页面要图」写进 `--note`、当天 `memory/YYYY-MM-DD.md` 与轮次汇报），**不要临时补图凑数**。');
  });
  it('04-ai-video-storyboard.md 画幅不支持补无人值守分支（与 model-capability-gate 对齐）', () => {
    const sb = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/04-ai-video-storyboard.md'), 'utf8');
    expect(sb).toContain('不支持就停下报人（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报），不推断、不回退平台默认。');
  });
  it('ops-pipeline 无人值守完整一轮 step2 store 拒了改为写 memory 与轮次汇报', () => {
    const pl = readFileSync(join(SKILLS_ROOT, 'ops-pipeline/SKILL.md'), 'utf8');
    expect(pl).toContain('被 store 拒了就说明两个开关都没开：按 `ops-produce` 的「无人值守」通则处理 —— 把「两个开关都没开」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不要换写法绕）。');
  });
});

describe('G115 三条裁决（2026-12-20）', () => {
  it('ops-topic 两处缺卖点报人补物料补无人值守分支', () => {
    const t = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
    expect(t).toContain('**台账里没有的卖点不许编**，缺就报人补物料（无人值守轮次没有人可问：不等回答，把缺口写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，这一轮不凑题）。');
    expect(t).toContain('  报人补物料（无人值守轮次没有人可问：不等回答，把缺口写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，这一轮不凑题），别自己补「卖点」。');
  });
  it('04-core-workflow.md 画幅不支持补无人值守分支（与 04-ai-video-storyboard / model-capability-gate 对齐）', () => {
    const cw = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/04-core-workflow.md'), 'utf8');
    expect(cw).toContain('- 画幅用 `topic.formAspect` 并在模型参数中核对可用；不支持就停下报人（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）。');
  });
  it('ops-schedule 交接行补无人值守分支', () => {
    const sc = readFileSync(join(SKILLS_ROOT, 'ops-schedule/SKILL.md'), 'utf8');
    expect(sc).toContain('排完把一个周期的时间表整体报给用户（一行一条：日期 + 时间 + 平台 + 标题）（无人值守轮次没有人可问：写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不等确认），不要一条条问"这条行吗"。');
  });
});

describe('G116 三条裁决（2026-12-20）', () => {
  it('05-OPS.md browser close kept 补无人值守分支', () => {
    const ops = readOpsRules();
    expect(ops).toContain('请对方先收起采集器板，再跑一次 `close`（无人值守轮次没有人可问：不再重试 `close`，把 `kept` 原样写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再说）。**不许说成「已关闭」。**');
  });
  it('ops-pipeline 失败与恢复表加无人值守总则', () => {
    const pl = readFileSync(join(SKILLS_ROOT, 'ops-pipeline/SKILL.md'), 'utf8');
    expect(pl).toContain('> **无人值守轮次（`autoRun` 开着）总则**：下表里所有「报 / 提醒 / 等人工」都照 `ops-produce` 的「无人值守」通则处理 —— 写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不停下等人，继续本轮其它活。');
  });
  it('04-core-workflow.md 情绪断点停下告诉用户补无人值守分支', () => {
    const cw = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/04-core-workflow.md'), 'utf8');
    expect(cw).toContain('**主动停下来告诉用户**（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把情绪断点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不硬写）：');
  });
});

describe('G117 三条裁决（2026-12-20）', () => {
  it('platform-metrics.md 200 0b 行补无人值守分支', () => {
    const pm = readFileSync(join(SKILLS_ROOT, 'ops-review/references/platform-metrics.md'), 'utf8');
    expect(pm).toContain('| 停下来查登录；**不许记 0**（无人值守轮次没有人可问：不记 0、不猜，把「请求被拒（200 0b）」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，跳过这条素材） |');
  });
  it('hotlist-sources.md 降级链问用户补无人值守分支', () => {
    const hs = readFileSync(join(SKILLS_ROOT, 'ops-signal/references/hotlist-sources.md'), 'utf8');
    expect(hs).toContain('榜读不到 → `browser search` 找公开榜页 → 还是没有 → **问用户**（截图，或者直接说他看到的热点）（无人值守轮次没有人可问：不试 `browser search`、不问用户，按下文「无人值守时怎么取」走 newsnow 接口；仍读不到就跳过这个榜，把「榜没取到」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）');
  });
  it('05-style-character.md 风格锁两处补无人值守分支', () => {
    const sc = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/05-style-character.md'), 'utf8');
    expect(sc).toContain('- 用户提供参考图：先反推风格锁定卡，再请用户确认是否锁定（无人值守轮次没有人可问：不等确认，把反推的风格锁定卡写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）。');
    expect(sc).toContain('- 用户没说风格也没给参考图：进入资产库前必须问一次，用 3-7 个选项帮助用户选择（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 第 3 步自判风格 —— `ops list hit` 同平台爆款的 `style` 权重，把取舍写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不问）。');
  });
});

describe('G118 三条裁决（2026-12-20）', () => {
  it('ops-schedule/SKILL.md 平台 × 形态对不上补无人值守分支', () => {
    const sc = readFileSync(join(SKILLS_ROOT, 'ops-schedule/SKILL.md'), 'utf8');
    expect(sc).toContain('换平台还是改形态」，让人决定（无人值守轮次没有人可问：不排这条，把「这条是图文，抖音收不了」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，等下一轮有人时再定）—— 形态变更要人拍板：');
  });
  it('ops-benchmark/SKILL.md 未接入对标搜索补无人值守分支', () => {
    const sb = readFileSync(join(SKILLS_ROOT, 'ops-benchmark/SKILL.md'), 'utf8');
    expect(sb).toContain('`bench-find` 路径 —— 停下来把「该平台未接入对标搜索」当缺口报出来，等接入后再搜（无人值守轮次没有人可问：不绕路、不手开主页，把这个缺口写进 `conclusion` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报，这一轮跳过该平台）。');
  });
  it('script-writing-studio 五处停下问用户补无人值守分支', () => {
    const bd = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/04-boundary-diagnostics.md'), 'utf8');
    expect(bd).toContain('| 剧本完全没有动作描述（纯对白） | 询问用户是否接受我自创合理动作（无人值守轮次没有人可问：不硬写，停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报） |');
    expect(bd).toContain('如果剧本里出现某个抽象描述**实在转译不出**（如"他感受到宇宙的孤独"），停下问用户（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把转译不出的那句写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不硬拍）：');
    const st = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/01b-startup-triggers.md'), 'utf8');
    expect(st).toContain('7. **重要分歧立即停下来追问**：碰到与档案冲突 / 大纲冲突 / 模糊指令时，停下问用户（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把分歧写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报），绝不假装理解后硬写。');
    const be = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/01b-boundary-examples.md'), 'utf8');
    const line = '> 7. **重要分歧立即停下来追问**：碰到与档案 / 大纲冲突或模糊指令时停下问（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把分歧写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报），绝不假装理解后硬写。';
    expect(be.split(line).length - 1).toBe(2);
  });
});

describe('G119 三条裁决（2026-12-20）', () => {
  it('04-boundary-diagnostics.md 输入异常表剩余两行补无人值守分支', () => {
    const bd = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/04-boundary-diagnostics.md'), 'utf8');
    expect(bd).toContain('| 剧本场景含义模糊 | 停下询问场景细节，不假装理解硬拍（无人值守轮次没有人可问：不硬拍，停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报） |');
    expect(bd).toContain('| 剧本含明显逻辑漏洞 | 停下提示用户回 Skill 3 修复（无人值守轮次没有人可问：不硬写，停在 `draft`，把逻辑漏洞写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报） |');
  });
  it('script-writing-studio 写作原则 / 草案两处补无人值守分支', () => {
    const sc = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/01-script-creation.md'), 'utf8');
    const line = '4. **重要分歧立即停下来追问**（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把分歧写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报），不要假装理解后硬写。';
    expect(sc.split(line).length - 1).toBe(2);
    const sd = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/01b-script-drafting.md'), 'utf8');
    expect(sd).toContain('若两者冲突，以用户单独粘贴的大纲为准，但必须提示并请用户确认（无人值守轮次没有人可问：不等确认，以用户单独粘贴的大纲为准并在 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报写明冲突与取舍）。');
    expect(sd).toContain('若需要重写已写部分，先询问用户确认（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把要重写的范围与原因写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不擅自重写）。');
  });
  it('ops-benchmark-analysis 要人点头四处补无人值守分支', () => {
    const bma = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/SKILL.md'), 'utf8');
    expect(bma).toContain('| 我们自己的起号方案（目标 / 节奏 / 支柱 / 前 10 条测试发什么） | 走 `ops-direction` —— **要人点头**（无人值守轮次没有人可问：不自己写方案，把结论写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再走 `ops-direction`） |');
    expect(bma).toContain('拆完别自己写方案。**方案是方向，方向要人点头。**（无人值守轮次没有人可问：不自己写方案，把结论写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再走 `ops-direction` 提交）');
    expect(bma).toContain('走 `ops-direction` 的修订流程，要人点头（无人值守轮次没有人可问：不自己改方向，把结论写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再提修订）。');
    const at = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/references/analysis-templates.md'), 'utf8');
    expect(at).toContain('>    要改方向的走 `ops-direction` 的修订流程（要人点头）（无人值守轮次没有人可问：不自己改方向，把结论写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再提修订）。');
  });
});

describe('G120 三条裁决（2026-12-20）', () => {
  it('wechat-style-distill.md 打不开文章补无人值守分支', () => {
    const ws = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/references/wechat-style-distill.md'), 'utf8');
    expect(ws).toContain('打不开 / 登录墙 / 正文是图片 → 停下报用户，不往下一步编（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 不往下一步编，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，跳过这篇）。');
  });
  it('data-collection.md 抖音表格行报人补无人值守分支', () => {
    const dc = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/references/data-collection.md'), 'utf8');
    expect(dc).toContain('读不到先查登录态，仍读不到就报人并记 `--gap`（候选搜索只走 `bench-find`）（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 记 `--gap`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，继续其它平台）');
  });
  it('ops-direction 两处 source: agent 要人点头补无人值守分支', () => {
    const ls = readFileSync(join(SKILLS_ROOT, 'ops-direction/references/launch-stages.md'), 'utf8');
    expect(ls).toContain('收进台账前按三层筛判，`source: agent` 的仍要人点头（无人值守轮次没有人可问：不写 `agent` 候选，把候选与结论写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再提请点头）。');
    const lstd = readFileSync(join(SKILLS_ROOT, 'ops-direction/references/launch-standard.md'), 'utf8');
    expect(lstd).toContain('`source: agent` 的仍要人点头（无人值守轮次没有人可问：不写 `agent` 候选，把候选与结论写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再提请点头）。');
  });
});

describe('G121 三条裁决（2026-12-20）', () => {
  it('script-writing-studio 边界原则剩余 4 处补无人值守分支', () => {
    const sw = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/02-startup-workflow.md'), 'utf8');
    expect(sw).toContain('5. **重要分歧立即停下来追问**：碰到与档案 / 大纲冲突 / 模糊指令时，停下问（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把分歧写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报），绝不假装理解后硬评');
    const sd = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/02-script-doctor.md'), 'utf8');
    expect(sd).toContain('6. **重要分歧立即追问**：碰到与项目档案、大纲或用户目标冲突的地方，停下问（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把分歧写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报），不假装理解后硬评。');
    const bi = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/02-boundary-interface.md'), 'utf8');
    const line = '> 5. **重要分歧立即停下来追问**：碰到与档案 / 大纲冲突 / 模糊指令时停下问（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把分歧写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）';
    expect(bi.split(line).length - 1).toBe(2);
  });
  it('01b-startup-triggers.md 大纲冲突与 /模式 X 重写确认补无人值守分支', () => {
    const st = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/01b-startup-triggers.md'), 'utf8');
    expect(st).toContain('**如档案中大纲与单独粘贴大纲冲突**：以单独粘贴的大纲为准，但提示用户"已检测到与档案不一致，确认以新大纲为准吗？"（无人值守轮次没有人可问：不等确认，以单独粘贴的大纲为准并在 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报写明冲突与取舍）');
    expect(st).toContain('等用户明确回复才继续（无人值守轮次没有人可问：不擅自重写，把要重写的范围与原因写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，停在 `draft`）。 |');
  });
  it('01b-modes-format 多集确认与 seedance25 原状态 A 补无人值守分支', () => {
    const mf = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/01b-modes-format.md'), 'utf8');
    expect(mf).toContain('- **集数较多时（5 集以上）**：必须先写第 1 集让用户确认风格后再批量（无人值守轮次没有人可问：不批量，只写第 1 集停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）');
    const sa = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/06-seedance25-adapter.md'), 'utf8');
    expect(sa).toContain('原状态 A 不明确时，先让用户描述当前颜色/材质/服装/位置或上传参考帧，未确认 A 前不擅自写"把 A 替换为 B"（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）。');
  });
});

describe('G122 三条裁决（2026-12-20）', () => {
  it('04-boundary-diagnostics.md 输入大纲与通用后缀询问两处补无人值守分支', () => {
    const bd = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/04-boundary-diagnostics.md'), 'utf8');
    expect(bd).toContain('| 输入是大纲不是剧本 | 提示用户回 Skill 2 写完整剧本，或选"硬拍"模式（无人值守轮次没有人可问：不推荐选硬拍，停在 `draft`，把「输入是大纲不是剧本」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报） |');
    expect(bd).toContain('9. **通用后缀根据剧本反推 + 询问用户**——不预设档位（无人值守轮次没有人可问：不询问，按剧本合理生成暂定后缀并写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）');
  });
  it('ops-pipeline/SKILL.md 阶段 2 门槛补无人值守分支', () => {
    const op = readFileSync(join(SKILLS_ROOT, 'ops-pipeline/SKILL.md'), 'utf8');
    expect(op).toContain('- **门槛**：候选对标、方向修订、起号打法要让用户确认后再落“生效”状态；候选可先落库但要标清状态（无人值守轮次没有人可问：不落“生效”状态，把候选与结论写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再提请点头）。');
  });
  it('04-ai-video-storyboard.md 通用后缀先询问一次补无人值守分支', () => {
    const sb = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/04-ai-video-storyboard.md'), 'utf8');
    expect(sb).toContain('如果用户要直接继续，按项目合理生成暂定后缀（无人值守轮次没有人可问：不询问，按剧本合理生成暂定后缀并写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）。');
  });
});

describe('G123 三条裁决（2026-12-20）', () => {
  it('03-dialogue-expert.md 启动检查 / 角色名缺失 / 类型不明确认三处补无人值守分支', () => {
    const de = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/03-dialogue-expert.md'), 'utf8');
    expect(de).toContain('只有剧本类型、角色身份、年代背景等缺失且会影响判断时，才向用户追问（无人值守轮次没有人可问：不追问，按已知内容合理假设并写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）。');
    expect(de).toContain('| 角色名缺失（只有"A：" "B："） | 询问角色身份后再开始（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报） |');
    expect(de).toContain('继续诊断前我需要确认 3 件事（无人值守轮次没有人可问：不询问，按已知内容合理假设类型/平台/年代并写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）：');
  });
  it('01b-workflow-output.md 步骤 5 确认继续与步骤 6 等待确认补无人值守分支', () => {
    const wo = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/01b-workflow-output.md'), 'utf8');
    expect(wo).toContain('        ├─ 不在推荐组合 → 提示"该组合不太常见，确认继续吗？"（无人值守轮次没有人可问：照推荐组合继续，把「不在推荐组合」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）');
    expect(wo).toContain('        - 等待用户确认或提出特殊要求（无人值守轮次没有人可问：不等确认，按步骤 5 解析的模式/节奏/分集开关直接进入步骤 8，把选用的组合写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）');
  });
  it('ops-pipeline 阶段 1 与 ops-intake 判不出问人两处补无人值守分支', () => {
    const op = readFileSync(join(SKILLS_ROOT, 'ops-pipeline/SKILL.md'), 'utf8');
    expect(op).toContain('判不出的留空并问人（无人值守轮次没有人可问：照 `ops-intake/SKILL.md` 的「只在有人在场时扫」不扫不猜，把文件名写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再问）。');
    const oi = readFileSync(join(SKILLS_ROOT, 'ops-intake/SKILL.md'), 'utf8');
    expect(oi).toContain('还判断不出就**留空并问人**（无人值守轮次没有人可问：不扫、不猜，留空并把文件名写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再问）：');
  });
});

describe('G124 三条裁决（2026-12-20）', () => {
  it('01-script-creation.md 主流程硬等选择补无人值守分支', () => {
    // 2026-12-28 对齐上游 script-studio：方向选择去掉了「发散完成后，」前缀；旧「两版中选 1 版 / 采纳哪些建议」两步上游已删。
    const sc = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/01-script-creation.md'), 'utf8');
    expect(sc).toContain('- 请用户选择 1 个方向（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 自选一个方向并写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）');
    expect(sc).not.toContain('两版中选 1 版');
    expect(sc).not.toContain('选择采纳哪些建议');
    expect(sc).toContain('不要瞎猜。明确说："信息不足以判断 X，需要补充以下内容：____"，然后等待用户补充（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 不瞎猜，按已知信息继续并标注假设，把待补充项写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）。');
  });
  it('02-startup-workflow.md 评委会诊三处确认补无人值守分支', () => {
    const sw = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/02-startup-workflow.md'), 'utf8');
    expect(sw).toContain('**没有档案时的处理**：LLM 在自动召集前主动从剧本反推一份"简档"（5-8 行），展示给用户确认（无人值守轮次没有人可问：直接按反推简档召集评委，把简档写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）：');
    expect(sw).toContain('       ├─ 缺档案 → 自动反推简档，请用户确认（无人值守轮次没有人可问：直接按反推简档继续）');
    expect(sw).toContain('       - 等用户回复"开始会诊"或调整评委（无人值守轮次没有人可问：不等回复，直接开始会诊，把评委名单写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）');
  });
  it('根 CLAUDE.md 复盘点头补 autoRun 两档分支', () => {
    const claude = readSinoClaude();
    expect(claude).toContain('   - 该复盘的：一句话说出来（「上周那三条可以复盘了」），然后等用户点头再动手（无人值守轮次：`autoRun` 开着直接走 `ops-review`；开关没开（保守档）只写进轮次汇报不动手）。');
  });
});

describe('G125 三条裁决（2026-12-20）', () => {
  it('根 CLAUDE.md 对标与形态四处补无人值守分支', () => {
    const claude = readSinoClaude();
    expect(claude).toContain('读不到问用户（无人值守轮次没有人可问：不估、不拿复盘里的单条净增当总数，把「读不到当前粉丝数」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再问），不拿复盘里的单条净增当总数，');
    expect(claude).toContain('- **我找的候选要用户点头才落库**（`source: agent`）—— 方向是策略，对标是策略的参照系（无人值守轮次没有人可问：不写 `source: agent` 候选，把候选与结论写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再提请点头）。');
    expect(claude).toContain('形态没定就停下来问（无人值守轮次没有人可问：`autoRun` 开着按 `05-OPS.md` 自己定并写回，开关没开停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报），画幅缺省只认');
    expect(claude).toContain('判不准照样问人（无人值守轮次没有人可问：`autoRun` 开着按 `05-OPS.md` 判不准就停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）。详见 `05-OPS.md`。');
  });
  it('根 CLAUDE.md 通道三处补无人值守分支', () => {
    const claude = readSinoClaude();
    expect(claude).toContain('地址）。没连就停下报人（无人值守轮次没有人可问：照 `ops-produce` 的「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报），**不换通道**。');
    expect(claude).toContain('→ 停下报人（无人值守轮次没有人可问：照 `ops-produce` 的「无人值守」通则处理 —— 不自己改形态、不硬按 `form` 走，停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报），说明按题材');
    expect(claude).toContain('- 视频题材判不出商业性 → 问人「这条是商用吗」，别自己挑一档（无人值守轮次没有人可问：照 `ops-produce` 的「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）。');
  });
  it('work-deconstruction.md 原片下载审批补无人值守跳过分支', () => {
    const wd = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/references/work-deconstruction.md'), 'utf8');
    expect(wd).toContain('**审批次数** —— 先算完这一轮要拆几条，再一次下完，别下一条问一次。\n\n**无人值守轮次（定时任务 / 心跳 / IM）没有人点审批**：跳过原片下载与拆解，只做文字层分析，把「原片拆解跳过，需人工点审批」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报。');
  });
});

describe('G126 三条裁决（2026-12-20）', () => {
  it('04-core-workflow.md 风格方向询问与情境 ID 询问/授权两处补无人值守分支', () => {
    const cw = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/04-core-workflow.md'), 'utf8');
    expect(cw).toContain('也可以询问用户一次想要的风格方向（无人值守轮次没有人可问：不自问，直接按剧本、参考图和项目类型反推暂定风格并标注「暂定，可改」，把假设写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）。');
    expect(cw).toContain('3. 仍找不到 → 询问用户（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把找不到标准库的情境写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）：');
    expect(cw).toContain('4. 用户授权 → 临时定义 EX01 + 在文档中标注"用户自定义情境"（无人值守轮次没有人可授权：不自创 EX01，停在 `draft`，把待授权的情境写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）');
  });
  it('05-handoff-output.md 推荐增强项告知补无人值守写进文档分支', () => {
    const ho = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/05-handoff-output.md'), 'utf8');
    expect(ho).toContain('进入 04/06 前必须告诉用户推荐启用哪些增强项（无人值守轮次没有人可听：写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）。');
  });
  it('06-diagnostics.md 增强启用告知与 06-core-format.md 音频版权提醒补无人值守分支', () => {
    const dg = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/06-diagnostics.md'), 'utf8');
    expect(dg).toContain('必须在交接或输出前告诉用户（无人值守轮次没有人可问：不跳过也不自启动，把决定与理由写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）。');
    const cf = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/06-core-format.md'), 'utf8');
    expect(cf).toContain('6. 音频参考必须提醒用户确认版权或可商用性（无人值守轮次没有人可听：写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）。');
  });
});

describe('G127 三条裁决（2026-12-20）', () => {
  it('04-appendices.md 附录 E 自定义 ID 补无人值守分支', () => {
    const ap = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/04-appendices.md'), 'utf8');
    expect(ap).toContain('> - 速查不命中时回查本附录的"适用情境"细分；仍找不到 → 询问用户授权自定义 ID（无人值守轮次没有人可授权：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 不自创 ID，停在 `draft`，把找不到标准库的情境写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）');
  });
  it('04-field-methods.md 删改告知与自检项提醒两处补无人值守分支', () => {
    const fm = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/04-field-methods.md'), 'utf8');
    expect(fm).toContain('如果在验证中删/改了某个用户原始示意中的镜头，**必须在最终输出末尾告知用户**（无人值守轮次没有人可听：写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）：');
    expect(fm).toContain('□ 如果需要 SCV 多角度空间包、FF 首帧图、MAP 调度图、SB 空间侧别锁定卡、CR 人群调度、CL 光影设计卡或声音叙事层，是否已明确提醒用户（无人值守轮次写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）');
  });
  it('07-post-music-sound-design.md 加文件级无人值守总则', () => {
    const pm = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/07-post-music-sound-design.md'), 'utf8');
    expect(pm).toContain('> **无人值守总则**：本文所有「提醒用户 / 确认」在无人值守轮次（定时任务 / 心跳 / IM）都照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 不停下等人，把提醒内容写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报。');
  });
});

describe('G128 三条裁决（2026-12-20）', () => {
  it('01-script-creation.md 启动检查追问补无人值守分支', () => {
    // 2026-12-28 对齐上游 script-studio：旧「跳过审稿追问」步骤上游已删。
    const sc = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/01-script-creation.md'), 'utf8');
    expect(sc).toContain('只有信息不足会影响后续创作时才追问（无人值守轮次没有人可问：不追问，按已知信息合理假设并写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）。');
    expect(sc).not.toContain('跳过审稿');
  });
  it('01-script-creation.md 对标 DNA 提取审视/编造禁止/报告询问三处补无人值守分支', () => {
    const sc = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/01-script-creation.md'), 'utf8');
    expect(sc).toContain('4. 邀请用户审视：保留 / 修改 / 删除 / 补充（无人值守轮次没有人可问：不等审视，直接把提取的规律作为暂定前提继续并写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）');
    // 2026-12-28 对齐上游 script-studio：上游主流程从 Step 2-7 缩为 Step 1-5。
    expect(sc).toContain('5. 用户确认后，这些规律成为本次会话的隐性约束，后续 Step 1-5 所有产出必须参照（无人值守轮次没有人可确认：按暂定规律继续，并在产出里标注「基于自动提取、未经人确认」）');
    expect(sc).toContain('> **严禁编造规律。**（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把「不熟悉该作品、无法提取规律」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）');
    expect(sc).toContain('完成 DNA 提取并经用户确认后，**主动询问**（无人值守轮次没有人可问：不询问，跳过独立报告，把「可输出 DNA 提取报告」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）：');
  });
  it('02-script-doctor.md 交付提示与 wechat-mp-article.md 主题升格确认补无人值守分支', () => {
    const sd = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/02-script-doctor.md'), 'utf8');
    expect(sd).toContain('最后要告诉用户最该先做什么（无人值守轮次没有人可听：写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）。');
    const wm = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/wechat-mp-article.md'), 'utf8');
    expect(wm).toContain('`--style` 不改变默认主题，升格为账号固定主题要用户确认（无人值守轮次没有人可确认：不升格，只按本条 `--style` 用，把「可升格为固定主题」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）。');
  });
});
describe('G129 三条裁决（2026-12-20）', () => {
  it('03-dialogue-expert 模糊追问与 ai-flavor-gate 先问能给什么补无人值守分支', () => {
    const dlg = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/03-dialogue-expert.md'), 'utf8');
    expect(dlg).toContain('剧本类型不明、角色身份模糊、年代背景不清时，先问，不假装理解硬诊（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把模糊项写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）');
    const ai = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/ai-flavor-gate.md'), 'utf8');
    expect(ai).toContain('- **先问能给什么**：用户只给了模糊想法时，先用 2–3 个具体问题确认真实素材，再写稿（无人值守轮次没有人可问：不追问，只按已知事实写，缺真实素材的段落照下一条「缺素材就停」处理）。');
  });
  it('06-seedance25-adapter 两处提醒与 06-seedance2-adapter 图号确认补无人值守分支', () => {
    const s25 = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/06-seedance25-adapter.md'), 'utf8');
    expect(s25).toContain('需要的话我帮你转成 2.5 版。"（无人值守轮次没有人可听：把这条提醒写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）');
    expect(s25).toContain('时，主动提示用户可切换 2.5（无人值守轮次没有人可听：把这条提示写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）。');
    const s20 = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/06-seedance2-adapter.md'), 'utf8');
    expect(s20).toContain('发现图号混用时先修正或提示用户确认（无人值守轮次没有人可确认：先自行修正，修不好就停在 `draft`，把混用的编号写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报），不直接交付。');
  });
  it('wechat-style-distill 主题升格 + publish-douyin 搜索未收录 + platform-profiles 形态停补无人值守分支', () => {
    const ws = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/references/wechat-style-distill.md'), 'utf8');
    expect(ws).toContain('要把它升格为账号长期主题，必须**用户明确点头**（无人值守轮次没有人可点头：不升格，只作当篇 `--style` 参考，把「可升格为固定主题」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）；');
    const pd = readFileSync(join(SKILLS_ROOT, 'ops-publish/references/publish-douyin.md'), 'utf8');
    expect(pd).toContain('报「搜索暂未收录」，问用户要不要用作品页看完（无人值守轮次照 `../../../rules/05-OPS.md`「没人在看就不做」跳过自互动，把「搜索暂未收录」写进 `--note` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报），');
    const pp = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/platform-profiles.md'), 'utf8');
    expect(pp).toContain('`form` 不在「只做的 form」里就**停**（无人值守轮次照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报），不要做完再发现发不出去或不归这个平台做。');
  });
});
describe('G130 三条裁决（2026-12-20）', () => {
  it('script-writing-studio/SKILL.md 5 处与 03-dialogue-expert 速记补无人值守分支', () => {
    const sw = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/SKILL.md'), 'utf8');
    expect(sw).toContain('按能力门规则停下报人，不猜（无人值守轮次没有人可问：照 `../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）。');
    expect(sw).toContain('每个阶段结束时告诉用户下一步、所需材料和可直接复制的调用语（无人值守轮次没有人可听：写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）。');
    expect(sw).toContain('会导致下游严重错误时再追问（无人值守轮次没有人可问：不追问，会触发下游严重错误时停在 `draft`，把暂定项与卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）。');
    expect(sw).toContain('多人调度或强声音叙事时使用（无人值守轮次没有人可听：写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）。');
    expect(sw).toContain('只有缺少会影响结果的关键信息时才追问（无人值守轮次没有人可问：不追问，按已知信息合理暂定并写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）。');
    const dlg = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/03-dialogue-expert.md'), 'utf8');
    expect(dlg).toContain('7. **遇到模糊先问，绝不假装理解**（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把模糊项写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）');
  });
  it('publish-douyin 时长读不出 + 01b-script-drafting 冲突追问 + 02-script-doctor 优先级 + 05-handoff 增强提示 + video-storyboard 路径追问', () => {
    const pd = readFileSync(join(SKILLS_ROOT, 'ops-publish/references/publish-douyin.md'), 'utf8');
    expect(pd).toContain('`-1` / `Infinity` → 停，报人（无人值守轮次照 `../../../rules/05-OPS.md`「没人在看就不做」跳过自互动，把「视频时长读不出」写进 `--note` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）。');
    const dr = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/01b-script-drafting.md'), 'utf8');
    expect(dr).toContain('停下追问，不假装理解后硬写（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把冲突或模糊项写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）。');
    const sd = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/02-script-doctor.md'), 'utf8');
    expect(sd).toContain('3. **必须有优先级**：问题要区分高 / 中 / 低优先级，告诉用户先改什么（无人值守轮次没有人可听：写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）。');
    const ho = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/05-handoff-output.md'), 'utf8');
    expect(ho).toContain('CR 人群调度卡（无人值守轮次写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）：');
    const vs = readFileSync(join(SKILLS_ROOT, 'video-storyboard/SKILL.md'), 'utf8');
    expect(vs).toContain('没给视频路径就先问路径（无人值守轮次没有人可问：停下不分析，把「缺视频路径」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）；');
  });
  it('01b-startup-triggers / 02-startup-workflow 追问 + ops-direction / ops-review 点头类补无人值守分支', () => {
    const tr = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/01b-startup-triggers.md'), 'utf8');
    expect(tr).toContain('（无人值守轮次没有人可问：不追问，按未激活 DNA 继续，把「缺 DNA 提取报告」写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）');
    expect(tr).toContain('**作品类型模糊或未填写时**，LLM 必须追问（无人值守轮次没有人可问：不追问，按本文件 1.4 默认值继续，把假设写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）：');
    expect(tr).toContain('**第 3 步：分集开关（仅当作品类型不明确时追问；明确时按 1.4 默认值自动设定）**（无人值守轮次没有人可问：不追问，按 1.4 默认值自动设定，把假设写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）');
    const sw2 = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/02-startup-workflow.md'), 'utf8');
    expect(sw2).toContain('提示用户先回 Skill 2 写出大纲（无人值守轮次照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报） |');
    expect(sw2).toContain('**类型不明确时**，LLM 必须追问（无人值守轮次没有人可问：不追问，按 1.4 默认值继续，把假设写进 `direction.md` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）：');
    const dir = readFileSync(join(SKILLS_ROOT, 'ops-direction/SKILL.md'), 'utf8');
    expect(dir).toContain('| `status: active`（方向已经定过） | **提修订**（`--proposal`），等人采纳（无人值守轮次没有人可点头：不自动改 `active` 方向，把修订提案写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报） |');
    expect(dir).toContain('按该平台固定形态默认、视频按零条 `video_aigc` 算（无人值守轮次没有人可问：不追问，直接按该平台固定形态默认并写回 `--cadence`，把假设写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）。');
    expect(dir).toContain('已经 `active` 的提修订等人点头（无人值守轮次没有人可点头：只写提案、不改 `active`，把修订提案写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）：');
    const rv = readFileSync(join(SKILLS_ROOT, 'ops-review/SKILL.md'), 'utf8');
    expect(rv).toContain('（见下；无人值守轮次没有人可升：不升，把提议升 `active` 的规则写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）。');
    expect(rv).toContain('用户点头后才 `ops remove rule`（无人值守轮次没有人可点头：只提提案，写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）。');
  });
});
describe('G131 一条裁决（2026-12-20）', () => {
  it('06-core-format 图号确认与 04-ai-video-storyboard 能力门报人补无人值守分支', () => {
    const cf = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/06-core-format.md'), 'utf8');
    expect(cf).toContain('发现图号混用时先修正或提示用户确认（无人值守轮次没有人可确认：先自行修正，修不好就停在 `draft`，把混用的编号写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报），不直接交付。');
    const av = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/04-ai-video-storyboard.md'), 'utf8');
    expect(av).toContain('（按最严交集，见能力门）等按能力门停下报人（无人值守轮次照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）。');
  });
});
describe('G132 账号封面骨架：确认、存档与制作前检测（2026-12-20）', () => {
  it('cover-skeleton.md 六维 / 26 预设 / ≤4 题确认 / 存档格式与 rule 索引 / 检测三样 / 无人值守停 draft / 不搬 baoyu 红线', () => {
    const cs = readFileSync(join(SKILLS_ROOT, 'ops-direction/references/cover-skeleton.md'), 'utf8');
    expect(cs).toContain('baoyu-cover-image');
    for (const dim of ['**type**', '**palette**', '**rendering**', '**text**', '**mood**', '**font**']) expect(cs, dim).toContain(dim);
    for (const preset of ['`elegant`', '`watercolor`', '`pixel-art`', '`cinematic`', '`vector-illustration`', '`editorial-infographic`']) expect(cs, preset).toContain(preset);
    expect(cs).toContain('**26 个风格预设**');
    expect(cs).toContain('不超过 4 题');
    expect(cs).toContain('**先出样张再确认**');
    expect(cs).toContain('`hamuna vc credits`');
    expect(cs).toContain('## 五、出图通道：走 `baoyu-cover-image`，图片 backend 走媒体中心');
    expect(cs).toContain('No bitmap text patching');
    expect(cs).toContain('**用户点头才算确认。**');
    expect(cs).toContain('ops/cover-system/spec.md');
    expect(cs).toContain('`skeleton-9x16.png` / `skeleton-1x1.png` / `skeleton-16x9.png` / `skeleton-2.35x1.png`');
    expect(cs).toContain('--name "自有封面骨架"');
    expect(cs).toContain('--source manual');
    expect(cs).toContain('--status active');
    expect(cs).toContain('不传 `--sampledAt`，检测时也不看 `freshness`');
    expect(cs).toContain('无人值守轮次（`autoRun` / 定时任务 / 心跳 / IM）没有人可点头');
    expect(cs).not.toContain('先出色板再确认');
    expect(cs).toContain('**任一缺失 = 没有默认封面骨架 → 走重新设计流程：**');
    expect(cs).toContain('`topic.formAspect` 与平台硬指标');
    expect(cs).toContain('`wechat-mp` 封面固定 `2.35:1` 900×383 + `1:1` 上下双构图母图');
    expect(cs).toContain('停在 `draft`');
  });
  it('冷启动（ops-direction）与制作侧（ops-produce / visual-director / cover-design / ops-pipeline / 05-OPS / 03-USER / CLAUDE.md）接线', () => {
    const dir = readFileSync(join(SKILLS_ROOT, 'ops-direction/SKILL.md'), 'utf8');
    expect(dir).toContain('### 冷启动最后一步：确认账号封面骨架');
    expect(dir).toContain('见 `references/cover-skeleton.md`');
    expect(dir).toContain('**用户点头**后存档到 `ops/cover-system/spec.md`');
    expect(dir).toContain('无人值守轮次没有人可点头：**不自己定骨架**');

    const pr = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(pr).toContain('**做封面 / 首图前先检测账号封面骨架（硬闸）**');
    expect(pr).toContain('**任一缺失 = 没有默认封面骨架**');
    expect(pr).toContain('**所有封面设计都依照 `ops/cover-system/spec.md`**');
    expect(pr).toContain('版式照 `ops/cover-system/spec.md` 与对应画幅骨架');
    expect(pr).toContain('无人值守不许偏离');
    expect(pr).toContain('且依照 `ops/cover-system/spec.md` 的对应画幅骨架');
    expect(pr).toContain('不要跳过封面骨架检测');

    const vd = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/visual-director.md'), 'utf8');
    expect(vd).toContain('**做之前先检测并读账号封面骨架 `ops/cover-system/spec.md` + 对应画幅 `skeleton-*.png`**');
    expect(vd).toContain('检测三样');
    expect(vd).toContain('缺任一按 `../../ops-direction/references/cover-skeleton.md` 走重新设计流程');

    const cd = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/references/cover-design.md'), 'utf8');
    expect(cd).toContain('**先检测账号封面骨架（唯一权威）**');
    expect(cd).toContain('**任一缺失 = 没有默认封面骨架**');
    expect(cd).toContain('所有封面设计都依照 `ops/cover-system/spec.md`');
    expect(cd).toContain('本文件的账号级拆解规范只作参考');

    const bm = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/SKILL.md'), 'utf8');
    expect(bm).toContain('**它只作参考**：下游做封面时以账号封面骨架 `ops/cover-system/spec.md` 为唯一权威');

    const pl = readFileSync(join(SKILLS_ROOT, 'ops-pipeline/SKILL.md'), 'utf8');
    expect(pl).toContain('做封面 / 首图前先检测账号封面骨架');
    expect(pl).toContain('缺失时有人在先走重新设计确认，无人值守停 `draft`');

    const ops = readOpsRules();
    expect(ops).toContain('例外：`ops/cover-system/` 只放账号级封面骨架母版');
    expect(ops).toContain('## 账号级封面骨架（永久资产，不过期）');
    expect(ops).toContain('检测时不看 `freshness`');
    expect(ops).toContain('不直接改这条 rule 或 `spec.md`');

    const usr = readFileSync(join(SKILLS_ROOT, '../rules/03-USER.md'), 'utf8');
    expect(usr).toContain('以工作区 `ops/cover-system/spec.md` 为准');

    const cl = readSinoClaude();
    expect(cl).toContain('cover-system/           # 账号级封面骨架');
    expect(cl).toContain('**封面骨架是账号级永久资产**');
  });
});

describe('G133 七平台最新违规规范调研落地（2026-12-20）', () => {
  const gate = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/compliance-gate.md'), 'utf8');
  it('合规关补齐 7 个平台特化节 + 来源表 + AIGC 标识 + 一票否决', () => {
    for (const platform of ['## 小红书（通用规则之上叠加）', '## 抖音（通用规则之上叠加）', '## 快手（通用规则之上叠加）', '## 视频号（通用规则之上叠加）', '## B站（通用规则之上叠加）', '## 知乎（通用规则之上叠加）', '## 公众号（通用规则之上叠加）']) {
      expect(gate, platform).toContain(platform);
    }
    expect(gate).toContain('调研日期 2026-12-20');
    expect(gate).toContain('cac.gov.cn/2025-03/14/c_1743654684782215.htm');
    expect(gate).toContain('kuaishou.com/norm');
    expect(gate).toContain('member.bilibili.com/studio/convention/');
    expect(gate).toContain('zhihu.com/terms');
    expect(gate).toContain('## AIGC 标识');
    expect(gate).toContain('### 一票否决（选题阶段先过）');
    expect(gate).toContain('未按平台要求声明 = 发布前不通过');
    expect(gate).toContain('发布后被平台判定违规怎么处置');
  });
  it('选题 / 制作前 / 制作后三个阶段都指向同一份合规规则', () => {
    const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
    expect(topic).toContain('`../ops-produce/references/compliance-gate.md` 的「通用规则 → 一票否决」');
    const batch = readFileSync(join(SKILLS_ROOT, 'ops-topic/references/candidate-batch.md'), 'utf8');
    expect(batch).toContain('`../../ops-produce/references/compliance-gate.md`');
    const produce = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(produce).toContain('选题阶段已由 `ops-topic` 第 4 步按同一份规则筛过「一票否决」');
    const publishGates = readFileSync(join(SKILLS_ROOT, 'ops-publish/references/publish-gates.md'), 'utf8');
    expect(publishGates).toContain('同一个关跑三次');
    expect(publishGates).toContain('`../../ops-produce/references/compliance-gate.md`「AIGC 标识」节');
    const profiles = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/platform-profiles.md'), 'utf8');
    expect(profiles).toContain('违规条款（限流 / 封号 / 法律风险）以 `compliance-gate.md` 的对应平台节为准');
  });
});

describe('G134 平台规则来源每 30 天回读提醒（2026-12-20）', () => {
  it('compliance-gate.md 有「规则来源回读」一节，写清变更 / 未变 / 打不开三条分支', () => {
    const gate = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/compliance-gate.md'), 'utf8');
    expect(gate).toContain('## 规则来源回读');
    expect(gate).toContain('sino-rule-check');
    expect(gate).toContain('**没变**');
    expect(gate).toContain('**变了**');
    expect(gate).toContain('**页面打不开 / 要登录 / 已迁移**');
    expect(gate).toContain('建议同步回模板仓库');
  });
  it('sino 根 CLAUDE.md 记录 sino-rule-check 是 App 建的常驻任务，不归 Agent 建', () => {
    const claude = readSinoClaude();
    expect(claude).toContain('`sino-rule-check`');
    expect(claude).toContain('「规则来源回读」一节');
    expect(claude).toContain('它由 App 建，不归 Agent 建');
  });
});

describe('G135 合规关结论落盘 + 机器闸门（2026-12-20）', () => {
  const gate = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/compliance-gate.md'), 'utf8');
  it('compliance-gate.md 有「结论落盘与校验（机器闸门）」一节，写清字段、两阶段命令与判据', () => {
    expect(gate).toContain('## 结论落盘与校验（机器闸门）');
    expect(gate).toContain('compliance-check.mjs --stage plan');
    expect(gate).toContain('compliance-check.mjs --stage publish');
    expect(gate).toContain('compliance.plan');
    expect(gate).toContain('compliance.publish');
    expect(gate).toContain('"verdict": "pass"');
    expect(gate).toContain('24 小时内');
    expect(gate).toContain('`rounds` 可选');
  });
  it('produce / publish 的 SOP 都要求写结论并跑闸门，脚本文件在', () => {
    expect(existsSync(join(SKILLS_ROOT, 'ops-produce/references/compliance-check.mjs'))).toBe(true);
    const produce = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(produce).toContain('compliance-check.mjs --stage plan');
    expect(produce).toContain('compliance.plan');
    expect(produce).toContain('`compliance?`');
    const publish = readFileSync(join(SKILLS_ROOT, 'ops-publish/SKILL.md'), 'utf8');
    expect(publish).toContain('compliance-check.mjs --stage publish');
    expect(publish).toContain('compliance.publish');
    const publishGates = readFileSync(join(SKILLS_ROOT, 'ops-publish/references/publish-gates.md'), 'utf8');
    expect(publishGates).toContain('compliance-check.mjs --stage publish');
    expect(publishGates).toContain('结论落盘是机器闸门');
  });
});

describe('G136 发布合规闸门进服务端 browser publish（2026-12-20）', () => {
  it('ops-publish 与平台发布参考的命令都带 --asset-id，说明服务端合规闸', () => {
    const publish = readFileSync(join(SKILLS_ROOT, 'ops-publish/SKILL.md'), 'utf8');
    expect(publish).toContain('hamuna browser publish --platform <平台 id> --asset-id <assetId>');
    expect(publish).toContain('五道自己的闸');
    expect(publish).toContain('服务端在点之前读 `ops/assets/<assetId>.plan.json` 的 `compliance.publish`');
    expect(publish).toContain('hamuna browser publish --platform wechat-mp --asset-id <assetId>');

    for (const file of [
      'publish-kuaishou.md',
      'publish-weixin-channels.md',
      'publish-xiaohongshu.md',
      'publish-bilibili.md',
      'publish-zhihu.md',
    ]) {
      const doc = readFileSync(join(SKILLS_ROOT, 'ops-publish/references', file), 'utf8');
      expect(doc, file).toContain('--asset-id <assetId>');
    }
    const douyin = readFileSync(join(SKILLS_ROOT, 'ops-publish/references/publish-douyin.md'), 'utf8');
    expect(douyin).toContain('hamuna browser publish --platform douyin --asset-id <assetId>');
    const wechat = readFileSync(join(SKILLS_ROOT, 'ops-publish/references/wechat-mp-publish.md'), 'utf8');
    expect(wechat).toContain('hamuna browser publish --platform wechat-mp --asset-id <assetId>');
  });

  it('规则 / 根 CLAUDE / 心跳 / 合规文档都指向服务端闸门', () => {
    const ops = readOpsRules();
    expect(ops).toContain('hamuna browser publish --platform <id> --asset-id <assetId>');
    expect(ops).toContain('合规校验');
    expect(ops).toContain('服务端直接拒，连浏览器都不碰');

    const claude = readSinoClaude();
    expect(claude).toContain('hamuna browser publish --platform <id> --asset-id <assetId>');
    expect(claude).toContain('服务端会校验 `ops/assets/<assetId>.plan.json` 的 `compliance.publish`');

    const heartbeat = readFileSync(join(process.cwd(), 'agent-templates/sino/HEARTBEAT.md'), 'utf8');
    expect(heartbeat).toContain('hamuna browser publish --platform <id> --asset-id <assetId>');

    const gate = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/compliance-gate.md'), 'utf8');
    expect(gate).toContain('`hamuna browser publish` 在运营工作区里会由服务端再校验一次 `compliance.publish`');

    const publishGates = readFileSync(join(SKILLS_ROOT, 'ops-publish/references/publish-gates.md'), 'utf8');
    expect(publishGates).toContain('**服务端也会拦。**');

    const cliSkill = readFileSync(join(process.cwd(), 'bundled-skills/hamuna-cli/SKILL.md'), 'utf8');
    expect(cliSkill).toContain('--asset-id');
    expect(cliSkill).toContain('ops/assets/<assetId>.plan.json');
  });
});

describe('G137 选题 + 制作自检门（2026-12-20）', () => {
  it('selfcheck.mjs 存在，三条 SOP 文档写清自检门与落盘位置', () => {
    expect(existsSync(join(SKILLS_ROOT, 'ops-produce/references/selfcheck.mjs'))).toBe(true);

    const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
    expect(topic).toContain('## 自检门：新建选题要交 check.json');
    expect(topic).toContain('--selfcheck-file ops/topics/<slug>.check.json');
    expect(topic).toContain('selfcheck.mjs --stage topic');
    expect(topic).toContain('selfCritique');
    expect(topic).toContain('similarity');
    expect(topic).toContain('"web"');
    expect(topic).toContain('--blocked-on');

    const produce = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(produce).toContain('## 制作自检：三闸落盘（G137）');
    expect(produce).toContain('selfcheck.mjs --stage plan');
    expect(produce).toContain('selfcheck.mjs --stage ready');
    expect(produce).toContain('`selfCheck?`');
    expect(produce).toContain('selfCheck.plan');
    expect(produce).toContain('selfCheck.ready');
    expect(produce).toContain('platformSpec');
    expect(produce).toContain('三道闸共用同一个 `rounds`');

    const quality = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/quality-gate.md'), 'utf8');
    expect(quality).toContain('selfCheck');
    expect(quality).toContain('platformSpec');
    expect(quality).not.toContain('**最多返工 1 次**');

    const aiFlavor = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/ai-flavor-gate.md'), 'utf8');
    expect(aiFlavor).toContain('selfCheck');

    const ops = readOpsRules();
    expect(ops).toContain('## 自检门（G137）');
    expect(ops).toContain('--selfcheck-file');
    expect(ops).toContain('ready.checkedAt');

    const claude = readSinoClaude();
    expect(claude).toContain('--selfcheck-file');
    expect(claude).toContain('selfcheck.mjs --stage topic');

    const cliSkill = readFileSync(join(process.cwd(), 'bundled-skills/hamuna-cli/SKILL.md'), 'utf8');
    expect(cliSkill).toContain('--selfcheck-file');
    expect(cliSkill).toContain('selfcheck.mjs --stage topic');
    expect(cliSkill).toContain('selfCheck.ready');
  });

  it('会落选题 / 置 ready 的每一层 SOP 入口都指向自检门，命令示例不再漏 flag', () => {
    const topicEntryPoints = [
      'ops-signal/references/hot-riding.md',
      'ops-benchmark-analysis/SKILL.md',
      'ops-benchmark-analysis/references/work-deconstruction.md',
      'ops-benchmark-analysis/references/video-decomposition.md',
      'ops-topic/references/candidate-batch.md',
      'ops-pipeline/SKILL.md',
    ];
    for (const rel of topicEntryPoints) {
      const text = readFileSync(join(SKILLS_ROOT, rel), 'utf8');
      expect(text, `${rel} 缺自检门指向`).toContain('自检门');
      expect(text, `${rel} 缺 --selfcheck-file`).toContain('--selfcheck-file');
    }

    const pipeline = readFileSync(join(SKILLS_ROOT, 'ops-pipeline/SKILL.md'), 'utf8');
    expect(pipeline).toContain('selfCheck.plan');
    expect(pipeline).toContain('selfCheck.ready');
    expect(pipeline).toContain('selfcheck.mjs --stage topic');

    const cliSkill = readFileSync(join(process.cwd(), 'bundled-skills/hamuna-cli/SKILL.md'), 'utf8');
    expect(cliSkill).toContain('--selfcheck-file ops/topics/<slug>.check.json');
  });
});

describe('G138 同质取证补真实结果链接（2026-12-21）', () => {
  it('SOP / CLI / 05-OPS 都写明 similarity.samples 必填且每个平台至少一条', () => {
    const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
    expect(topic).toContain('"samples"');
    expect(topic).toContain('samples` 非空数组');
    expect(topic).toContain('每个平台至少一条');

    const ops = readOpsRules();
    expect(ops).toContain('`samples`');

    const cliSkill = readFileSync(join(process.cwd(), 'bundled-skills/hamuna-cli/SKILL.md'), 'utf8');
    expect(cliSkill).toContain('`samples`');
  });

  it('selfcheck.mjs 与 Rust store 都校验 samples', () => {
    const script = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/selfcheck.mjs'), 'utf8');
    expect(script).toContain('similarity.samples 必须是非空的结果样本数组');
    expect(script).toContain('缺平台 ');

    const store = readFileSync(join(process.cwd(), 'src-tauri/src/ops_store.rs'), 'utf8');
    expect(store).toContain('similarity.samples 必须是非空的结果样本数组');
    expect(store).toContain('fn is_http_url');

    const fixture = readFileSync(
      join(process.cwd(), 'scripts/fixtures/sino-selfcheck/cases.json'),
      'utf8',
    );
    expect(fixture).toContain('同质取证缺 samples → 拦');
    expect(fixture).toContain('同质取证 samples 缺某个平台的样本 → 拦');
    expect(fixture).toContain('同质取证样本 url 不是 http(s) → 拦');
    expect(fixture).toContain('同质取证样本 platform 不在 platforms 里 → 拦');
  });

  it('samples 每条还要带 title / copy / commentFeedback，JS / Rust / 文档 / fixture 同步', () => {
    const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
    expect(topic).toContain('commentFeedback');
    expect(topic).toContain('title` / `copy` / `commentFeedback` 是该链接对应的标题、文案、评论反馈');

    const script = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/selfcheck.mjs'), 'utf8');
    expect(script).toContain("['commentFeedback', '评论反馈']");
    expect(script).toContain('必须是非空字符串（');

    const store = readFileSync(join(process.cwd(), 'src-tauri/src/ops_store.rs'), 'utf8');
    expect(store).toContain('("commentFeedback", "评论反馈")');
    expect(store).toContain('必须是非空字符串（');

    const fixture = readFileSync(
      join(process.cwd(), 'scripts/fixtures/sino-selfcheck/cases.json'),
      'utf8',
    );
    expect(fixture).toContain('同质取证样本缺 title → 拦');
    expect(fixture).toContain('同质取证样本缺 copy → 拦');
    expect(fixture).toContain('同质取证样本缺 commentFeedback → 拦');
    expect(fixture).toContain('同质取证样本 title 为空 → 拦');
  });
});

describe('G141 选方向先用 AskUserQuestion grilling 消除歧义（2026-12-21）', () => {
  it('ops-direction 把 grilling 写成写回前硬闸：frontier、每轮 ≤3 题、推荐项、追问都行、无人值守不假装', () => {
    const direction = readFileSync(join(SKILLS_ROOT, 'ops-direction/SKILL.md'), 'utf8');
    expect(direction).toContain('写回前必须用 `AskUserQuestion` grilling 消除歧义');
    expect(direction).toContain('不许用纯文本提问代替 `AskUserQuestion`');
    expect(direction).toContain('直到决策树的 frontier 为空');
    expect(direction).toContain('每次最多 3 题');
    expect(direction).toContain('推荐项放第一并标「推荐」');
    expect(direction).toContain('「都行 / 你定 / 随便」不算消歧');
    expect(direction).toContain('问完就写，不再求第二次点头');
    expect(direction).toContain('无人值守轮次没有人可问：不假装 grilling');
    expect(direction).toContain('事实是 Agent 的活，不是用户的问题');
    expect(direction).not.toContain('你要补的是**他自己没说但一定会同意**的部分');
  });

  it('CLAUDE.md 与 ops-direction 同步：先 grilling 再写回，不把待定方向落 active', () => {
    const rootClaude = readSinoClaude();
    expect(rootClaude).toContain('先用 `AskUserQuestion` 多轮 grilling');
    expect(rootClaude).toContain('选方向必须先 grilling 消除歧义');
    expect(rootClaude).toContain('无人值守轮次不假装问人，不把待定方向落 `active`');
  });
});

describe('G142 最终推荐选题必须「反常识但合理」（2026-12-21）', () => {
  it('ops-topic 把反常识闸写进差异化门：常识版 → 反常识版 → 依据 → 边界，四件套缺一就毙', () => {
    const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
    expect(topic).toContain('反常识闸：先写常识版，再写反常识版');
    expect(topic).toContain('commonBelief');
    expect(topic).toContain('claim');
    expect(topic).toContain('evidence');
    expect(topic).toContain('boundary');
    expect(topic).toContain('需求证据不等于反转证据');
    expect(topic).toContain('合规门一票否决');
    expect(topic).toContain('不要用常识版占推荐名额');
    expect(topic).toContain('写不出「常识真、反转有依据」');
    expect(topic).toContain('反常识判断：大家默认…，其实… —— 因为…');
  });

  it('六种角度是分类不是免检牌；排序不参与反常识打分', () => {
    const hot = readFileSync(
      join(SKILLS_ROOT, 'ops-signal/references/hot-riding.md'),
      'utf8',
    );
    expect(hot).toContain('六种角度是分类，不是免检牌');
    expect(hot).toContain('没有证据撑腰就算抬杠，不算反常识');

    const batch = readFileSync(
      join(SKILLS_ROOT, 'ops-topic/references/candidate-batch.md'),
      'utf8',
    );
    expect(batch).toContain('反常识不做独立加分项');
    expect(batch).toContain('反常识闸在门前一票否决');
  });

  it('自检门 JS / Rust / fixture / 05-OPS / CLAUDE 同步校验 counterintuitive 四项', () => {
    const script = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/selfcheck.mjs'), 'utf8');
    expect(script).toContain('checkCounterintuitive');
    expect(script).toContain("['commonBelief', 'claim', 'evidence', 'boundary']");

    const store = readFileSync(join(process.cwd(), 'src-tauri/src/ops_store.rs'), 'utf8');
    expect(store).toContain('fn check_counterintuitive');
    expect(store).toContain('["commonBelief", "claim", "evidence", "boundary"]');

    const fixture = readFileSync(
      join(process.cwd(), 'scripts/fixtures/sino-selfcheck/cases.json'),
      'utf8',
    );
    expect(fixture).toContain('反常识四项缺失 → 拦');
    expect(fixture).toContain('反常识 claim 为空 → 拦');

    const ops = readOpsRules();
    expect(ops).toContain('`counterintuitive`');
    expect(ops).toContain('commonBelief` / `claim` / `evidence` / `boundary`');

    const rootClaude = readSinoClaude();
    expect(rootClaude).toContain('反常识四项');
    expect(rootClaude).toContain('过反常识闸');
  });
});

describe('G143 吸收 SuperC 两条选题自检：前 2 秒四问与手里真能给什么（2026-12-21）', () => {
  it('ops-topic 把前 2 秒四问放在标题 / 角度定稿前，且明确不新增门 / 字段 / 排序', () => {
    const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
    expect(topic).toContain('先过前 2 秒四问，再按 `liveness.md` 活人感规则过一遍字句。');
    expect(topic).toContain('跟我有关吗？');
    expect(topic).toContain('我在乎吗？');
    expect(topic).toContain('和我想的不一样吗？');
    expect(topic).toContain('我能马上看懂吗？');
    expect(topic).toContain('四问是写法自检，不新增门、字段或分数，不参与七维加权打分');
    expect(topic).toContain('不要靠加长标题硬补');
  });

  it('可行性门要求写清手里真能给什么，并落进现有 feasibility.evidence', () => {
    const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
    expect(topic).toContain('可行性门：手里真能给什么');
    expect(topic).toContain('自己的实测 / 真实过程');
    expect(topic).toContain('可执行的步骤、清单或可复用工具');
    expect(topic).toContain('写不出、只剩「讲道理 / 讲概念 / 二手转述」');
    expect(topic).toContain('把这一项写进 `gates.feasibility.evidence`');
    expect(topic).toContain('不是新增的门和字段');
    expect(topic).toContain('不要拿空讲道理的题凑数');
  });

  it('candidate-batch / hot-riding / 05-OPS / CLAUDE / pipeline 同步两条自检', () => {
    const batch = readFileSync(
      join(SKILLS_ROOT, 'ops-topic/references/candidate-batch.md'),
      'utf8',
    );
    expect(batch).toContain('可行性门（写清手里真能给什么');

    const hot = readFileSync(
      join(SKILLS_ROOT, 'ops-signal/references/hot-riding.md'),
      'utf8',
    );
    expect(hot).toContain('前 2 秒四问');
    expect(hot).toContain('可行性门 evidence 写清「手里真能给什么」');

    const ops = readOpsRules();
    expect(ops).toContain('可行性门 evidence 要写清「手里真能给什么」及来源');

    const rootClaude = readSinoClaude();
    expect(rootClaude).toContain('可行性门 evidence 要写清「手里真能给什么」及来源');
    expect(rootClaude).toContain('标题和角度过前 2 秒四问');
    expect(rootClaude).toContain('具体可交付物');

    const pipeline = readFileSync(
      join(SKILLS_ROOT, 'ops-pipeline/SKILL.md'),
      'utf8',
    );
    expect(pipeline).toContain('可行性门写清手里真能给什么');
  });
});

describe('G144 堵住 Agent 手工补自检 / 凭记忆重建 plan（2026-12-21）', () => {
  it('G163 起不再要求调用 shuorenhua skill；上下文压缩后磁盘为准重审不变', () => {
    const gate = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/references/ai-flavor-gate.md'),
      'utf8',
    );
    expect(gate).not.toContain('用 `Skill` 工具调 `shuorenhua`');
    expect(gate).not.toContain('调不到就停');
    expect(gate).toContain('上下文被压缩 / 换会话接手后重审');

    const produce = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(produce).not.toContain('用 `Skill` 工具调 `shuorenhua`');
    expect(produce).not.toContain('调不到就停');

    const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
    expect(topic).not.toContain('`Skill` 工具调 `shuorenhua`');
  });

  it('压缩 / 换会话后磁盘是唯一事实源：不许凭记忆补建 plan.json 或 selfCheck', () => {
    const produce = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(produce).toContain('上下文被压缩 / 换会话接手：磁盘是唯一事实源，不是记忆');
    expect(produce).toContain('不许凭记忆断言');
    expect(produce).toContain('脚本只验形状、阈值和时间顺序，验不了「真的跑过」');

    const ops = readOpsRules();
    expect(ops).toContain('去 AI 味门按 `liveness.md` 活人感规则直接重写并自评五维分数');
    expect(ops).toContain('上下文压缩 / 换会话接手后，磁盘是唯一事实源');
    expect(ops).toContain('不许凭记忆「补建」plan.json');

    const rootClaude = readSinoClaude();
    expect(rootClaude).not.toContain('用 `Skill` 工具调');
    expect(rootClaude).toContain('不许凭记忆补建 `plan.json`');
  });

  it('selfcheck.mjs / Rust / fixture 同步校验 plan.json envelope（壳 plan 过不了）', () => {
    const script = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/selfcheck.mjs'), 'utf8');
    expect(script).toContain('function checkPlanEnvelope');
    expect(script).toContain("for (const key of ['assetId', 'topicId'])");
    expect(script).toContain('只写 selfCheck 的 plan.json 不是 plan');

    const store = readFileSync(join(process.cwd(), 'src-tauri/src/ops_store.rs'), 'utf8');
    expect(store).toContain('plan.json 的 version 必须是 1');
    expect(store).toContain('只装 selfCheck 的壳不是 plan');

    const fixture = readFileSync(
      join(process.cwd(), 'scripts/fixtures/sino-selfcheck/cases.json'),
      'utf8',
    );
    expect(fixture).toContain('缺 steps / 只有 selfCheck 的壳 plan → 拦');
    expect(fixture).toContain('version / assetId / topicId 缺失 → 拦');
  });
});

describe('G145 图文走 baoyu-xhs-images、封面走 baoyu-cover-image，backend 固定媒体中心（2026-12-21）', () => {
  const channels = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/generation-channels.md'), 'utf8');
  it('两个 baoyu skill 整包随模板分发，带 LICENSE / VERSION（vendored 判据）', () => {
    for (const skill of ['baoyu-cover-image', 'baoyu-xhs-images']) {
      const dir = join(SKILLS_ROOT, skill);
      expect(existsSync(join(dir, 'SKILL.md')), skill).toBe(true);
      expect(existsSync(join(dir, 'LICENSE')), skill).toBe(true);
      expect(readFileSync(join(dir, 'VERSION'), 'utf8').trim(), skill).toMatch(/-hamuna\.\d+$/);
    }
  });
  it('generation-channels：§3.8 / §3.9 指向两个 skill，backend 固定 hamuna vc，prompt 先落盘', () => {
    expect(channels).toContain('### 3.8 封面设计：走 `baoyu-cover-image`，图片 backend 走媒体中心');
    expect(channels).toContain('### 3.9 图文：走 `baoyu-xhs-images`，图片 backend 走媒体中心');
    expect(channels).toContain('Image Generation Tools 在 sino 固定为媒体中心 `hamuna vc`');
    expect(channels).toContain('不找、不装、不换、不问人');
    expect(channels).toContain('raster-only');
    expect(channels).toContain('⛔ No bitmap text patching');
    expect(channels).toContain('换新 `--key` 并保留旧候选');
    expect(channels).toContain('ops/assets/<ASSET_ID>/prompts/cover-<画幅>.md');
    expect(channels).toContain('prompts/NN-{type}-{slug}.md');
    expect(channels).toContain('真值唯一来源是 `ops/assets/<id>.copy.md`');
    expect(channels).toContain('--quick --aspect <画幅>');
    expect(channels).toContain('传 `--yes`');
    expect(channels).toContain('失败只重试失败项一次');
    expect(channels).toContain('不拿 huashu-design / 手写 HTML 顶替封面和图文');
  });
  it('ops-produce 与相关 references 自洽：wechat-mp 正文排版仍走 wechat_html.mjs，封面走 cover-image', () => {
    const skill = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(skill).toContain('**图文卡片走 `baoyu-xhs-images` skill**');
    expect(skill).toContain('**封面设计走 `baoyu-cover-image` skill**');
    expect(skill).toContain('wechat_html.mjs');
    expect(skill).toContain('不走上面对 `baoyu-xhs-images` 的卡片');
    expect(skill).not.toContain('xhs_render.mjs` <cards.html>');

    const vd = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/visual-director.md'), 'utf8');
    expect(vd).not.toContain('文字不进模型');
    expect(vd).not.toContain('底图我先出、再合成上去');
    expect(vd).toContain('封面字就这一行，逐字进 prompt，先出封面再看字');

    const wx = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/wechat-mp-article.md'), 'utf8');
    expect(wx).toContain('走 `baoyu-cover-image`');
    expect(wx).toContain('2.35:1（900×383）+ 1:1');

    const bm = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/SKILL.md'), 'utf8');
    expect(bm).toContain('baoyu-cover-image');
    expect(bm).toContain('hamuna vc');
  });
});

describe('G146 冷启动询问清单唯一权威 + 每次会话开始先查初始化是否完整（2026-12-21）', () => {
  const cold = readFileSync(join(SKILLS_ROOT, 'ops-direction/references/cold-start.md'), 'utf8');
  const rootClaude = readSinoClaude();
  const dir = readFileSync(join(SKILLS_ROOT, 'ops-direction/SKILL.md'), 'utf8');
  it('cold-start.md 是唯一权威：完成判据三件 + 磁盘唯一进度源 + 续问不重问', () => {
    expect(cold).toContain('**本文件是冷启动询问内容与「初始化完成」判据的唯一权威。**');
    expect(cold).toContain('22 个必填标签全非空');
    expect(cold).toContain('`典型开头`、`典型结尾` 两项可空');
    expect(cold).toContain('`loginState === "success"`');
    expect(cold).toContain('`status === "active"`');
    expect(cold).toContain('positioning` / `audience` / `pillar`（非空数组）/ `goal` / `cadence`');
    expect(cold).toContain('`name === "自有封面骨架"`');
    expect(cold).toContain('`ops/cover-system/spec.md` 存在且非空');
    expect(cold).toContain('`skeleton-<画幅>.png`');
    expect(cold).toContain('磁盘是唯一进度源');
    expect(cold).toContain('从第一缺项开始续问');
    expect(cold).toContain('答一项写一项');
    expect(cold).toContain('下次会话开始仍走第 0 步、仍优先续问');
    expect(cold).toContain('不调 `AskUserQuestion`、不假装 grilling');
    expect(cold).toContain('每次 1–3 题');
    expect(cold).toContain('阶段 1：画像');
    expect(cold).toContain('阶段 2：方向');
    expect(cold).toContain('阶段 3：账号封面骨架');
    expect(cold).toContain('用大白话问三种视频各占多少');
    expect(cold).toContain('baoyu-cover-image` + 媒体中心 `hamuna vc');
  });
  it('CLAUDE.md / ops-direction / ops-pipeline / 03-USER 都指向它，不另抄一份清单', () => {
    expect(rootClaude).toContain('0. 先查冷启动初始化是否完整（优先于下面所有步骤）');
    expect(rootClaude).toContain('ops-direction/references/cold-start.md');
    expect(rootClaude).toContain('本轮先续接冷启动 grilling');
    expect(rootClaude).toContain('磁盘是唯一进度源');

    expect(dir).toContain('完整的冷启动询问清单（画像 / 方向 / 封面骨架）、「初始化完成」判据与中断续问规则见 `references/cold-start.md`（唯一权威）');
    expect(dir).not.toContain('本地 HTML 渲染零积分样张');

    const pl = readFileSync(join(SKILLS_ROOT, 'ops-pipeline/SKILL.md'), 'utf8');
    expect(pl).toContain('| 冷启动（最先） | 冷启动初始化未完成');
    expect(pl).toContain('优先续接冷启动 grilling');

    const usr = readFileSync(join(SKILLS_ROOT, '../rules/03-USER.md'), 'utf8');
    expect(usr).toContain('ops-direction/references/cold-start.md');
    expect(usr).toContain('答一项写一项');
    expect(usr).toContain('下次会话开始我会先检查哪些行还空着');
  });
});

describe('G149 向用户确认一律用 AskUserQuestion 且一次最多 3 题（2026-12-21）', () => {
  const rootClaude = readSinoClaude();
  const dir = readFileSync(join(SKILLS_ROOT, 'ops-direction/SKILL.md'), 'utf8');
  const cold = readFileSync(join(SKILLS_ROOT, 'ops-direction/references/cold-start.md'), 'utf8');
  it('CLAUDE.md 有全局唯一规则；方向 / 冷启动指向它而不是各写一套', () => {
    expect(rootClaude).toContain('## 向用户确认：只用 AskUserQuestion，一次最多 3 题');
    expect(rootClaude).toContain('必须调用 `AskUserQuestion` 工具');
    expect(rootClaude).toContain('不许把问题写在正文里等用户打字回复');
    expect(rootClaude).toContain('**一次最多 3 题**（硬上限；1–3 题都行）');
    expect(rootClaude).toContain('无人值守轮次（心跳 / 定时任务 / IM / `autoRun`）或工具不可用');
    expect(dir).toContain('全局规则见 `CLAUDE.md`「向用户确认：只用 AskUserQuestion，一次最多 3 题」');
    expect(cold).toContain('全局规则见 `CLAUDE.md`「向用户确认：只用 AskUserQuestion，一次最多 3 题」');
  });
});

describe('G186 跟用户说人话（形态选项不用 slug）+ video_oral 生成口播花积分（2026-12-30）', () => {
  const rootClaude = readSinoClaude();
  const dir = readFileSync(join(SKILLS_ROOT, 'ops-direction/SKILL.md'), 'utf8');
  const cold = readFileSync(join(SKILLS_ROOT, 'ops-direction/references/cold-start.md'), 'utf8');
  const profiles = readFileSync(
    join(SKILLS_ROOT, 'ops-produce/references/platform-profiles.md'),
    'utf8',
  );
  const soul = readFileSync(join(SKILLS_ROOT, '../rules/02-SOUL.md'), 'utf8');
  const channels = readFileSync(
    join(SKILLS_ROOT, 'ops-produce/references/generation-channels.md'),
    'utf8',
  );

  it('AskUserQuestion 选项用 5 岁小孩能懂的大白话，不吐 slug', () => {
    expect(rootClaude).toContain('选项说人话，不吐内部黑话');
    expect(rootClaude).toContain('5 岁小孩也能听懂的大白话');
    expect(rootClaude).toContain('「AI 直接做画面」');
    expect(rootClaude).toContain('「动画讲清一件事」');
    expect(rootClaude).toContain('「有人出镜讲」');
    expect(dir).toContain('选项用大白话，不许把 slug 念给用户听');
    expect(cold).toContain('不许把 `video_aigc` / `video_clip` / `video_oral` 这些 slug 念给用户');
    expect(soul).toContain('不许说给用户听');
    expect(soul).toContain('5 岁小孩能听懂的大白话');
  });

  it('video_oral 不是零成本档：没有真人素材时媒体中心生成口播视频按秒扣积分', () => {
    expect(rootClaude).toContain('`video_oral` 不是零成本档');
    expect(rootClaude).toContain('没有真人素材就得用媒体中心生成单机位口播视频，这一步按秒扣积分');
    expect(profiles).toContain('没有真人素材就用媒体中心生成单机位口播视频，按秒扣积分');
    expect(channels).toContain('真人素材不花积分，没有就用媒体中心生成、按秒扣积分');
    expect(soul).toContain('没有要 AI 生成出镜视频就按长短花积分');
    expect(dir).toContain('自己有真人视频不花积分，没有要 AI 生成出镜视频、按视频长短花积分');
  });
});

describe('G187 抖音粉丝数读数不把「关注」当「粉丝」（2026-12-30）', () => {
  const playbook = readFileSync(
    join(process.cwd(), 'agent-templates/sino/.claude/sino-webview-playbook.md'),
    'utf8',
  );
  const dir = readFileSync(join(SKILLS_ROOT, 'ops-direction/SKILL.md'), 'utf8');
  const stages = readFileSync(join(SKILLS_ROOT, 'ops-direction/references/launch-stages.md'), 'utf8');
  const standard = readFileSync(
    join(SKILLS_ROOT, 'ops-direction/references/launch-standard.md'),
    'utf8',
  );
  const bench = readFileSync(join(SKILLS_ROOT, 'ops-benchmark/SKILL.md'), 'utf8');
  const rootClaude = readSinoClaude();

  it('playbook 概况栏 eval 按标签行配对，不跨行抢数字', () => {
    expect(playbook).toContain('「关注」数不是粉丝数');
    expect(playbook).toContain('^(粉丝指数|粉丝数|粉丝)$');
    expect(playbook).toContain('lines[i+1]');
    expect(playbook).not.toContain('t.match(/粉丝[^');
  });

  it('四处粉丝数读取指引统一指向 playbook eval 并写明关注数不是粉丝数', () => {
    for (const [name, body] of [
      ['ops-direction/SKILL.md', dir],
      ['launch-stages.md', stages],
      ['launch-standard.md', standard],
      ['ops-benchmark/SKILL.md', bench],
      ['CLAUDE.md', rootClaude],
    ] as const) {
      expect(body, name).toContain('「关注」数不是粉丝数');
      expect(body, name).toContain('粉丝指数');
    }
  });
});

describe('G188 千问 / 豆包未登录（login-required）停下等用户登录，不 fallback（2026-12-30）', () => {
  const qwen = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/qwen-draft.mjs'), 'utf8');
  const doubao = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/doubao-draft.mjs'), 'utf8');
  const common = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/draft-common.mjs'), 'utf8');
  const produce = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
  const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
  const claude = readSinoClaude();
  const opsRule = readFileSync(join(SKILLS_ROOT, '../rules/05-OPS.md'), 'utf8');
  const writingSpec = readFileSync(
    join(SKILLS_ROOT, 'ops-produce/references/qwen-writing-spec.md'),
    'utf8',
  );
  const topicSpec = readFileSync(
    join(SKILLS_ROOT, 'ops-topic/references/qwen-topic-spec.md'),
    'utf8',
  );

  it('draft-common 独立 KIND_LOGIN_REQUIRED，assertLoggedIn 抛 BlockError 而非普通 Error', () => {
    expect(common).toContain("export const KIND_LOGIN_REQUIRED = 'login-required';");
    expect(common).toContain('throw new BlockError(`${hint}');
    expect(common).toContain('KIND_LOGIN_REQUIRED');
  });

  it('两个脚本的登录页 / 登录按钮分支都标 login-required，不再混进 unavailable', () => {
    for (const body of [qwen, doubao]) {
      expect(body).toContain('KIND_LOGIN_REQUIRED');
      expect(body).toContain('throw new BlockError(`${LOGIN_HINT}');
      expect(body).not.toContain('throw new Error(`${LOGIN_HINT}');
    }
  });

  it('文档统一：login-required 停下等用户登录、不许 fallback；非登录类 unavailable 才 fallback', () => {
    for (const [name, body] of [
      ['ops-produce/SKILL.md', produce],
      ['ops-topic/SKILL.md', topic],
      ['CLAUDE.md', claude],
      ['05-OPS.md', opsRule],
      ['qwen-writing-spec.md', writingSpec],
      ['qwen-topic-spec.md', topicSpec],
    ] as const) {
      expect(body, name).toContain('login-required');
      expect(body, name).not.toContain('不停下等登录');
    }
    expect(produce).toContain('停下等用户登录，不 fallback');
    expect(produce).toContain('不切豆包、不直写');
    expect(topic).toContain('停下等用户登录，不 fallback');
    expect(topic).toContain('不跑豆包 fallback、不换站、不回退原六步');
    expect(topic).toContain('豆包退出 7 同样先看 `kind`');
    expect(topic).toContain('停下等用户在内置 webview 打开 https://www.doubao.com/chat/ 登录豆包，不 fallback 原六步');
    expect(claude).toContain('不许 fallback 豆包、不许回退原六步');
    expect(opsRule).toContain('不许 fallback');
    expect(opsRule).toContain('豆包 `login-required` 同样停下等登录');
  });
});

describe('G190 真人验证（human-verification）停下等人，只有 sino-auto-run 定时任务才 fallback 豆包（2026-12-30）', () => {
  const qwen = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/qwen-draft.mjs'), 'utf8');
  const doubao = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/doubao-draft.mjs'), 'utf8');
  const common = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/draft-common.mjs'), 'utf8');
  const produce = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
  const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
  const claude = readSinoClaude();
  const opsRule = readFileSync(join(SKILLS_ROOT, '../rules/05-OPS.md'), 'utf8');
  const writingSpec = readFileSync(
    join(SKILLS_ROOT, 'ops-produce/references/qwen-writing-spec.md'),
    'utf8',
  );
  const topicSpec = readFileSync(
    join(SKILLS_ROOT, 'ops-topic/references/qwen-topic-spec.md'),
    'utf8',
  );
  const adminApi = readFileSync(join(process.cwd(), 'src/server/admin-api.ts'), 'utf8');

  it('draft-common 独立 KIND_HUMAN_VERIFICATION + AUTO_RUN_TASK_NAME，isAutoRun 走只读 cron status 而不是会请求退出的 cron exit', () => {
    expect(common).toContain("export const KIND_HUMAN_VERIFICATION = 'human-verification';");
    expect(common).toContain("export const AUTO_RUN_TASK_NAME = 'sino-auto-run';");
    expect(common).toContain("spawnSync('hamuna', ['cron', 'status', '--json']");
    expect(common).not.toContain("['cron', 'exit'");
    expect(common).toContain('data?.success === true && data?.data?.currentTask?.taskName === AUTO_RUN_TASK_NAME');
    expect(common).toContain('return !isAutoRun();');
  });

  it('两个脚本验证码分支：交互会话 human-verification 停下，sino-auto-run 定时任务仍按 unavailable fallback', () => {
    for (const body of [qwen, doubao]) {
      expect(body).toContain('humanVerificationStopsForHuman() ? KIND_HUMAN_VERIFICATION : KIND_UNAVAILABLE');
    }
  });

  it('cron status 响应带只读 currentTask（taskId + taskName），脚本据此判是不是 sino-auto-run', () => {
    expect(adminApi).toContain('getCronTaskContext()');
    expect(adminApi).toContain('.currentTask = ctx.taskId');
    expect(adminApi).toContain('taskName = tasks.find((t) => t.id === ctx.taskId)?.name ?? null');
  });

  it('文档统一：human-verification 停下等人不 fallback，唯一例外是定时任务自动运营 sino-auto-run', () => {
    for (const [name, body] of [
      ['ops-produce/SKILL.md', produce],
      ['ops-topic/SKILL.md', topic],
      ['CLAUDE.md', claude],
      ['05-OPS.md', opsRule],
      ['qwen-writing-spec.md', writingSpec],
      ['qwen-topic-spec.md', topicSpec],
    ] as const) {
      expect(body, name).toContain('human-verification');
      expect(body, name).toContain('sino-auto-run');
    }
    expect(topic).toContain('在 App 内置 webview 手动完成验证后重跑，不切豆包、不回退原六步');
    expect(produce).toContain('在 App 内置 webview 手动完成验证后重跑），不 fallback**——唯一例外是定时任务自动运营（`sino-auto-run`');
    expect(claude).toContain('`kind: "human-verification"`（真人验证 / 验证码 / 滑块）→ 停下等人**：在 App 内置 webview 手动完成验证后重跑，**不切豆包、不直写**');
    expect(opsRule).toContain('`human-verification`（真人验证 / 验证码 / 滑块）→ **停下等人**');
    expect(topicSpec).toContain('`human-verification`（真人验证 / 验证码 / 滑块）→ 交互会话停下等人');
    expect(writingSpec).toContain('`human-verification`（真人验证 / 验证码 / 滑块）→ 交互会话停下等人');
  });
});

describe('G148 新登录平台触发增量冷启动（2026-12-21）', () => {
  const cold = readFileSync(join(SKILLS_ROOT, 'ops-direction/references/cold-start.md'), 'utf8');
  const rootClaude = readSinoClaude();
  it('已登录平台集合动态：新平台缺方向 / 形式倾向 → 增量冷启动，只补缺项', () => {
    expect(cold).toContain('**已登录平台集合是动态的**');
    expect(cold).toContain('先登录了抖音并完成冷启动、后来又登录小红书');
    expect(cold).toContain('**新登录平台（增量冷启动）**');
    expect(cold).toContain('每个已登录平台各一条');
    expect(cold).toContain('只补该平台缺的项');
    expect(cold).toContain('不重问画像里已有答案的字段、不重做已有平台的方向、不重做封面骨架');
    expect(cold).toContain('新平台登录后，同一会话内立即补一次第 0 步检测');
    expect(cold).toContain('已退出登录（`loginState !== "success"`）的平台不计入缺项');
    expect(rootClaude).toContain('**已登录平台集合是动态的**');
    expect(rootClaude).toContain('按增量冷启动只补该平台缺项、不重问已答画像');
  });
});

describe('G147 bench-find 从「关键词搜达人」改为「搜爆款作品 → 作品作者」（2026-12-21）', () => {
  const bench = readFileSync(join(SKILLS_ROOT, 'ops-benchmark/SKILL.md'), 'utf8');
  const kw = readFileSync(join(SKILLS_ROOT, 'ops-benchmark/references/keyword-design.md'), 'utf8');
  const rootClaude = readSinoClaude();
  const cliSkill = readFileSync(join(process.cwd(), 'bundled-skills/hamuna-cli/SKILL.md'), 'utf8');

  it('ops-benchmark 写清发现从爆款作品出发、新 filtered 字段与新错误判据', () => {
    expect(bench).toContain('搜爆款作品 → 按点赞筛作品并去重出作者 → 开作者主页读粉丝/简介预筛 → 逐个开主页 → 算最近 N 条点赞均值');
    expect(bench).toContain('搜索从作品出发');
    expect(bench).toContain('爆款作品点赞下限');
    expect(bench).toContain('从爆款作品作者里取多少个开主页算均值的候选');
    expect(bench).toContain('{ rawWorks, belowLikes, authors, inspected, sellers,');
    expect(bench).toContain('followerRange }');
    expect(bench).toContain('`filtered.authors` 为 0');
    expect(bench).toContain('`filtered.sellers / filtered.inspected` 一半以上');
  });

  it('keyword-design / CLAUDE.md / CLI skill 同步新口径', () => {
    expect(kw).toContain('`filtered.sellers / filtered.inspected` > 50%');
    expect(kw).toContain('`filtered.authors === 0` 且 `rawWorks > 0`');

    expect(rootClaude).toContain('它按关键词**先搜爆款作品**');
    expect(rootClaude).toContain('按最高赞作品排序去重出作者');
    expect(rootClaude).toContain('巡检 3×topN、至少 12 个');

    expect(cliSkill).toContain('搜爆款作品 → 按作品点赞排序去重出作者');
    expect(cliSkill).toContain('发现从作品出发，不直接搜用户');
    expect(cliSkill).toContain('{ rawWorks, belowLikes, authors, inspected, sellers, followerRange }');
  });
});

describe('G150 强同步前回灌的工作区独有经验（2026-12-21）', () => {
  it('scan-comments.mjs 入口守卫按 pathToFileURL 比较，含中文路径也会执行', () => {
    const src = readFileSync(join(SKILLS_ROOT, 'ops-review/references/scan-comments.mjs'), 'utf8');
    expect(src).toContain("import { pathToFileURL } from 'node:url';");
    expect(src).toContain('if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {');
    expect(src).not.toContain('if (import.meta.url === `file://${process.argv[1]}`) {');
  });

  it('platform-metrics 小红书标记实测并记下内容分析端点与 DOM 顺序警告', () => {
    const pm = readFileSync(join(SKILLS_ROOT, 'ops-review/references/platform-metrics.md'), 'utf8');
    expect(pm).toContain('### 小红书 · 内容分析（逐条曝光与停留）');
    expect(pm).toContain('端点 B：`GET /api/galaxy/creator/datacenter/note/analyze/list?post_begin_time=<ms>&post_end_time=<ms>&type=0&page_size=10&page_num=1`');
    expect(pm).toContain('作品列表页的 DOM 数字顺序是 观看 | 评论 | 点赞 | 收藏 | 分享');
    expect(pm).toContain('- 状态：**实测 2026-12-14**');
  });

  it('02-SOUL 收录「用户说的状态也只是线索」', () => {
    const soul = readFileSync(join(process.cwd(), 'agent-templates/sino/.claude/rules/02-SOUL.md'), 'utf8');
    expect(soul).toContain('**用户说的状态也只是线索。**（2026-12-19）');
  });
});

describe('G151 Sino 内容产出活人感（2026-12-21）', () => {
  const flavor = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/ai-flavor-gate.md'), 'utf8');

  it('活人感层写进去 AI 味门：十节映射表 + 八条红线 + 内部自检六问 + 作用面排除项', () => {
    expect(flavor).toContain('## 活人感层（G151；G163 起具体写法与正反例统一看 `liveness.md`）');
    expect(flavor).toContain('**作用面：写给观众 / 平台看的字**');
    expect(flavor).toContain('**对用户的交互 / 汇报另按');
    expect(flavor).toContain('全局「对话活人感」');
    expect(flavor).toContain('### 十节规范 → Sino 内容产出映射表（全量吸收，逐条改适配）');
    for (const row of [
      '一、最高原则',
      '二、情绪系统',
      '三、台词工艺',
      '四、独立性',
      '五、关系梯度',
      '六、身体语言与环境交互',
      '七、叙述风格去 AI 味',
      '八、多轮连贯性',
      '九、特殊高压场景',
      '十、八条硬性红线',
    ]) {
      expect(flavor).toContain(row);
    }
    expect(flavor).toContain('「允许不配合 / 误解 / 冷场 / 不递话」**不搬进无人值守交付**');
    expect(flavor).toContain('「沉默与极短回应的合法性」**不等于可以交半截稿或冷场**');
    expect(flavor).toContain('### 活人感层八条硬性红线');
    expect(flavor).toContain('不编造粉丝评论 / 私信 / 提问');
    expect(flavor).toContain('### 回应前内部自检六问（只在内部过一遍，不输出）');
    expect(flavor).toContain('**观众可见文案禁用高频套词**');
    expect(flavor).toContain('嘴角勾起一抹');
    expect(flavor).toContain('「不是…而是…」「与其说…不如说…」「既…又…」「一方面…另一方面…」');
    expect(flavor).toContain('**自然重于热闹**');
  });

  it('活人感单项门槛 ≥8 写进评分规则，JS / Rust 同规则并有 fixture 边界用例', () => {
    expect(flavor).toContain('**活人感维度（第 4 维，`scores[3]`）单项门槛 ≥8/10**');
    const mjs = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/selfcheck.mjs'), 'utf8');
    expect(mjs).toContain('const SCORE_DIMENSION_FLOORS = {');
    expect(mjs).toContain("aiFlavor: [{ index: 3, min: 8, name: '活人感' }]");
    expect(mjs).toContain('低于单项门槛');
    const rust = readFileSync(join(process.cwd(), 'src-tauri/src/ops_store.rs'), 'utf8');
    expect(rust).toContain('const SCORE_DIMENSION_FLOORS: [(&str, usize, f64, &str); 1] = [("aiFlavor", 3, 8.0, "活人感")];');
    expect(rust).toContain('低于单项门槛');
    const fixture = readFileSync(join(process.cwd(), 'scripts/fixtures/sino-selfcheck/cases.json'), 'utf8');
    expect(fixture).toContain('去 AI 味总分 46 但活人感 7 低于单项门槛 → 拦');
    expect(fixture).toContain('去 AI 味活人感刚好 8 总分 45 → 放行');
    expect(fixture).toContain('成品阶段去 AI 味总分 46 但活人感 7 → 拦');
  });

  it('各内容产出入门都指向活人感层，对用户交互也按 SOUL.md 的活人感', () => {
    const produce = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(produce).toContain('「活人感层」（G151）');
    expect(produce).toContain('`aiFlavor.scores[3]`（活人感）单项 ≥8');
    const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
    expect(topic).toContain('「活人感层（G151）」');
    const review = readFileSync(join(SKILLS_ROOT, 'ops-review/SKILL.md'), 'utf8');
    expect(review).toContain('「活人感层（G151）」');
    const ops = readOpsRules();
    expect(ops).toContain('「活人感层（G151）」');
    const claude = readSinoClaude();
    expect(claude).toContain('「活人感层（G151）」');
    expect(claude).toContain('对用户的交互 / 汇报按 `02-SOUL.md` 的「活人感」与全局「对话活人感」表达');
    const soul = readFileSync(join(process.cwd(), 'agent-templates/sino/.claude/rules/02-SOUL.md'), 'utf8');
    expect(soul).toContain('## 活人感（和用户对话时）');
    expect(soul).toContain('不借着活人感摆烂');
  });
});

describe('G153 寒暄不触发会话开始巡检（2026-12-21）', () => {
  it('CLAUDE.md 每个会话开始先判要不要跑，纯寒暄直接回一句', () => {
    const claude = readSinoClaude();
    expect(claude).toContain('**先判这条消息要不要跑这一节。**');
    expect(claude).toContain('纯寒暄 / 致谢 / 非运营闲聊');
    expect(claude).toContain('不跑下面 0–5，也不为此调任何工具');
    expect(claude).toContain('hamuna ops list --attention --json');
  });
});

describe('G158 选题解决观众什么问题 + 内容不写通用稿（2026-12-23）', () => {
  const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
  const batch = readFileSync(join(SKILLS_ROOT, 'ops-topic/references/candidate-batch.md'), 'utf8');
  const produce = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
  const flavor = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/ai-flavor-gate.md'), 'utf8');
  const rootClaude = readSinoClaude();
  const ops = readOpsRules();
  const pipeline = readFileSync(join(SKILLS_ROOT, 'ops-pipeline/SKILL.md'), 'utf8');

  it('ops-topic 需求门新增「这个选题解决了我什么问题」与「题够不够小」', () => {
    expect(topic).toContain('这一门要四样东西，**缺一条就毙**');
    expect(topic).toContain('**这个选题解决了我什么问题**');
    expect(topic).toContain('用一句观众听得懂的话回答');
    expect(topic).toContain('不算过；写进');
    expect(topic).toContain('`gates.demand.evidence` 和 `--note`');
    expect(topic).toContain('**题够不够小**');
    expect(topic).toContain('一个具体人群、一个具体场景、');
    expect(topic).toContain('换谁都能看 = 太大，切小再过门');
    expect(topic).toContain('`demand.evidence` 必须写出「谁 + 什么场景 + 卡在哪」和「这个选题解决了他什么问题」');
  });

  it('ops-topic 内容写法硬要求：具体场景 / 真实细节 / 立场 / 每段钩子 / 结尾缺口', () => {
    expect(topic).toContain('## 内容写法硬要求：不写通用稿（选题定下来，produce 照做）');
    expect(topic).toContain('具体场景');
    expect(topic).toContain('真实细节');
    expect(topic).toContain('有立场的观点');
    expect(topic).toContain('段落钩子与结尾收口降为参考（G166）');
    expect(topic).toContain('允许步骤、参数核对段平铺直叙');
    expect(topic).toContain('一句明确的取舍判断或真实边界收得住更好');
    expect(topic).toContain('不写空泛的「你怎么看」');
    expect(topic).toContain('判断「通用稿」');
    expect(topic).toContain('不是新增的门 / 字段 / 分数，不参与七维加权打分');
    expect(topic).toContain('`具体读者问题：<…>；内容写法：场景=<…> / 细节=<…> / 立场=<…> /');
    expect(topic).toContain('不要拿通用稿的题凑数');
  });

  it('--note 落 method + 具体读者问题 + 内容写法交接单，并同步 candidate-batch', () => {
    expect(topic).toContain('method：<trend_check | history_extension | knowledge_similar | collision | comment_demand_insight>');
    expect(topic).toContain('具体读者问题：<这个选题解决观众什么问题>');
    expect(topic).toContain('内容写法交接单写进 `--note`');
    expect(batch).toContain('每个方向先过「题够不够小」并写清「这个选题解决观众什么问题」');
    expect(batch).toContain('`method：<trend_check | history_extension | knowledge_similar | collision | comment_demand_insight>`');
    expect(batch).toContain('`具体读者问题：<这个选题解决观众什么问题>`');
    expect(batch).toContain('能不能写出具体场景、真实细节、有立场的观点');
    expect(batch).toContain('段落钩子与结尾缺口只作参考提示');
  });

  it('ops-produce / AI 味门接手内容写法要求，不写通用稿', () => {
    expect(produce).toContain('不写通用稿（G158，G166 调整）');
    expect(produce).toContain('场景 / 真实事实细节 / 有立场的观点**是硬要求');
    expect(produce).toContain('段落钩子` 与 `结尾收口`（旧 `结尾缺口`）是**参考提示**');
    expect(produce).toContain('不逐段硬凑好奇点');
    expect(flavor).toContain('### 不写通用稿（G158，写前和交付前各查一遍）（G166 起段落钩子与结尾缺口降为参考）');
    expect(flavor).toContain('段落顺序顺，允许平实段（参考，不强求每段都有钩子）');
    expect(flavor).toContain('第零层没有素材支撑的第一人称经历');
    expect(flavor).toContain('结尾给判断、收得住即可');
    expect(flavor).toContain('也不许为了 `softCount` 清零');
  });

  it('CLAUDE / 05-OPS / cli-reference / pipeline 同步口径', () => {
    expect(rootClaude).toContain('需求门写清「这个选题解决了我什么问题」并自检「题够不够小」');
    expect(rootClaude).toContain('内容写法定下具体场景 / 真实细节 / 立场（段落钩子与结尾收口仅作参考提示，不逐段硬凑）');
    expect(rootClaude).toContain('需求门 evidence 要写清「谁 + 什么场景 + 卡在哪」与「这个选题解决了他什么问题」');
    expect(ops).toContain('需求门 evidence 要写清「谁 + 什么场景 + 卡在哪」与「这个选题解决了他什么问题」');
    expect(pipeline).toContain('需求门写清「这个选题解决了我什么问题」并自检题够不够小');
  });
});

describe('G159 知识库接入选题 + 候选池 + 方法边界 + 评论受控开放（2026-12-23）', () => {
  const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
  const batch = readFileSync(join(SKILLS_ROOT, 'ops-topic/references/candidate-batch.md'), 'utf8');
  const claude = readSinoClaude();
  const ops = readOpsRules();

  it('ops-topic 开工先查 kb_query Top 3–6，缺失时降级不编造', () => {
    expect(topic).toContain('开工先用 `kb_query` 查当前工作区知识库，拿 Top 3–6 条相关素材');
    expect(topic).toContain('知识库未取证');
    expect(topic).toContain('不编造素材');
    expect(topic).toContain('kb_save');
    expect(topic).toContain('benchmark:<benchmarkId>:<workUrl>');
    expect(topic).toContain('video-template:<VT-id>');
    expect(topic).toContain('review:<runId>');
  });

  it('每轮 5–10 条原始候选进 backlog，字段固定，方向 ≤3、台账只落 1 条', () => {
    expect(topic).toContain('5–10 条原始候选');
    expect(topic).toContain('候选题 | method | 来源 | 谁 / 什么场景 / 卡在哪 | 证据 | 评分 | 最可能怎么失败 | 取数时刻 | 状态');
    expect(topic).toContain('台账 `ops/state.json` 只落推给用户的候选（交互 Top 3 / 自动运营 Top 1）');
    expect(topic).toContain('一次最多 3 个方向（硬约束）');
    expect(batch).toContain('每轮扫源后先把 5–10 条原始候选写入这里');
    expect(batch).toContain('候选池 5–10 条是**原始候选**，不是方向数');
    expect(batch).toContain('一次最多 3 个内部方向');
  });

  it('方法证据边界：collision 1 母版 + 1 细节、comment_demand_insight 具体摘录 + 意图类型、不混证据', () => {
    expect(batch).toContain('必须 **1 个母版 + 1 个细节来源**');
    expect(batch).toContain('必须具体评论摘录 + 评论链接或 id + 取数时刻 + 至少两条不同评论者 + 意图类型');
    expect(batch).toContain('一条候选只认一个主方法');
    expect(batch).toContain('不同方法的证据不能混成一锅');
    expect(topic).toContain('一条候选只认**一个主方法**');
    expect(topic).toContain('`collision` = 1 个母版 + 1 个细节来源');
    expect(topic).toContain('`knowledge_similar` 必须引用 `kb_query` 拿到的 Top 3–6 素材');
  });

  it('评论受控开放口径在 CLAUDE / 05-OPS / ops-topic / ops-review 同步', () => {
    expect(claude).toContain('需求证据 / `comment_demand_insight` 候选');
    expect(claude).toContain('评论正文不做内容拆解、不进 `rules`');
    expect(ops).toContain('需求证据 / `comment_demand_insight` 候选');
    expect(ops).toContain('不拿做爆款归因');
    expect(ops).toContain('自己作品评论区反复出现的具体问题');
    expect(topic).toContain('comment_demand_insight');
    expect(topic).toContain('至少两条不同评论者');
    expect(topic).toContain('不做内容拆解');
  });
});

describe('G160 对标爆款拆解自动沉淀进知识库（2026-12-23）', () => {
  const analysis = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/SKILL.md'), 'utf8');
  const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');

  it('每条 hit 落库后立刻 kb_save，用稳定 sourceKey 幂等覆盖', () => {
    expect(analysis).toContain('沉淀进知识库（每条 hit 落库后立刻做，不另起一轮）');
    expect(analysis).toContain('sourceKey`：`benchmark:<benchmarkId>:<workUrl>`');
    expect(analysis).toContain('同一条作品重扫覆盖旧文，不堆重复');
    expect(analysis).toContain('对标爆款拆解 · <账号名> · <作品标题>');
    expect(analysis).toContain('可复刻模板 ID');
    expect(topic).toContain('benchmark:<benchmarkId>:<workUrl>');
  });

  it('视频模板落盘后同步 kb_save，sourceKey 用 VT-id', () => {
    expect(analysis).toContain('sourceKey=video-template:<VT-id>');
    expect(analysis).toContain('同模板重拆覆盖旧文');
  });

  it('只存结论与可复用结构，不存原视频/完整字幕/评论正文；kb 不可用就跳过', () => {
    expect(analysis).toContain('只存结论与可复用结构；不把原视频、完整字幕、评论正文塞进知识库');
    expect(analysis).toContain('知识库未取证');
    expect(analysis).toContain('不编造文档、不因此中断本轮');
    expect(analysis).toContain('`hit` 已落库的仍保留');
  });
});

describe('G161 Beav「做同款」+ 创作模板 + 素材库零件化 + 写作风格库（2026-12-24）', () => {
  const vt = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/references/video-template.md'), 'utf8');
  const ct = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/references/content-template.md'), 'utf8');
  const lib = readFileSync(join(SKILLS_ROOT, 'ops-intake/references/library-parts.md'), 'utf8');
  const style = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/writing-styles.md'), 'utf8');
  const produce = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
  const intake = readFileSync(join(SKILLS_ROOT, 'ops-intake/SKILL.md'), 'utf8');
  const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
  const claude = readSinoClaude();
  const ops = readOpsRules();
  const user = readFileSync(join(process.cwd(), 'agent-templates/sino/.claude/rules/03-USER.md'), 'utf8');
  const memory = readFileSync(join(process.cwd(), 'agent-templates/sino/.claude/rules/04-MEMORY.md'), 'utf8');
  const coldStart = readFileSync(join(SKILLS_ROOT, 'ops-direction/references/cold-start.md'), 'utf8');
  const pipeline = readFileSync(join(SKILLS_ROOT, 'ops-pipeline/SKILL.md'), 'utf8');

  it('做同款：同款配方 A/B 段、无数字人通道退画外旁白、低清粗剪映射预览硬门', () => {
    expect(vt).toContain('## 同款配方');
    expect(vt).toContain('## 六、做同款：配方 → A/B 段 → 预览确认 → 成片');
    expect(vt).toContain('没有数字人出镜通道');
    expect(vt).toContain('不伪造真人出镜');
    expect(vt).toContain('低清粗剪的等价物');
    expect(vt).toContain('分镜拼图');
    expect(vt).toContain('人没点头不调付费生成');
    expect(produce).toContain('同款配方');
    expect(produce).toContain('预览硬门');
  });

  it('创作模板：三栏 / 表单 / 草稿确认 / 只改这一次 vs 存进模板 / 体裁边界', () => {
    expect(ct).toContain('会照着做');
    expect(ct).toContain('需要你提供');
    expect(ct).toContain('不会照搬');
    expect(ct).toContain('ops/templates/content/<platform>-<workId>.md');
    expect(ct).toContain('CT-<platform>-<workId>');
    expect(ct).toContain('状态：草稿');
    expect(ct).toContain('已确认（YYYY-MM-DD）');
    expect(ct).toContain('只改这一次');
    expect(ct).toContain('存进模板');
    expect(ct).toContain('剧情、舞蹈、纯音乐不建模板');
    expect(topic).toContain('ops/templates/content/');
    expect(produce).toContain('content-template.md');
    expect(claude).toContain('templates/content/');
    expect(pipeline).toContain('ops/library/');
  });

  it('素材库零件化：拆解碎片 / 生成记录收藏 / 商品卡 / 店铺卡，只放指针不搬原件', () => {
    expect(lib).toContain('ops/library/fragments/<platform>-<workId>/<nn>-<slug>.md');
    expect(lib).toContain('ops/library/collected/<assetId>-<nn>.md');
    expect(lib).toContain('ops/library/shop-cards/<slug>.md');
    expect(lib).toContain('不能说的话');
    expect(lib).toContain('留空不写');
    expect(lib).toContain('不复制文件');
    expect(intake).toContain('references/library-parts.md');
    expect(ops).toContain('ops-intake/references/library-parts.md');
    expect(claude).toContain('library/');
    expect(pipeline).toContain('ops/library/');
  });

  it('写作风格库 + 长期偏好：按空间隔离、冲突顺序、默认风格指针、冷启动第一版', () => {
    expect(style).toContain('memory/styles/<slug>.md');
    expect(style).toContain('适用范围：<全部 | 平台:<id> | 栏目:<名字>>');
    expect(style).toContain('## 认可的范例');
    expect(style).toContain('只收用户明确认可的范例');
    expect(style).toContain('按空间隔离');
    expect(style).toContain('合规红线 > 真实素材与事实 > 用户认可的风格规则');
    expect(user).toContain('写作风格：');
    expect(memory).toContain('## 长期偏好');
    expect(memory).toContain('| 偏好 | 适用范围 | 记下日期 | 来源 |');
    expect(coldStart).toContain('memory/styles/default.md');
    expect(produce).toContain('writing-styles.md');
    expect(claude).toContain('写作风格库');
  });
});

describe('G163 去掉 shuorenhua 调用，口播 / 图文正文 / 文章直接用 liveness.md 活人感规则（2026-12-24）', () => {
  const readSkill = (rel: string) => readFileSync(join(SKILLS_ROOT, rel), 'utf8');
  const tplRoot = join(process.cwd(), 'agent-templates/sino');
  const livenessPath = join(SKILLS_ROOT, 'ops-produce/references/liveness.md');

  it('liveness.md 随模板分发、出处合规、十节与三体裁清单与八红线齐全', () => {
    const text = readFileSync(livenessPath, 'utf8');
    expect(text).toMatch(/^> \*\*方法论来源\*\*：.*用户沉淀/m);
    for (const sec of ['一、', '二、', '三、', '四、', '五、', '六、', '七、', '八、', '九、']) {
      expect(text).toContain('## ' + sec);
    }
    expect(text).toContain('### A. 口播');
    expect(text).toContain('### B. 图文正文');
    expect(text).toContain('### C. 文章');
    expect(text).toContain('嘴角勾起一抹');
    expect(text).toContain('不是…而是…');
    expect(text).toContain('严禁心理咨询师模板');
    expect(text).toContain('不编**「我实测三天」');
  });

  it('模板与 Sino 各入口不再要求调用 shuorenhua skill', () => {
    const manifest = JSON.parse(readFileSync(join(tplRoot, '.hamuna-template.json'), 'utf8'));
    expect(manifest.essentialSkills).not.toContain('shuorenhua');

    const filesToCheck = [
      'CLAUDE.md',
      '.claude/rules/05-OPS.md',
      '.claude/ops-ledger-manual.md',
      '.claude/sino-cli-reference.md',
      '.claude/skills/ops-produce/SKILL.md',
      '.claude/skills/ops-produce/references/ai-flavor-gate.md',
      '.claude/skills/ops-produce/references/wechat-mp-article.md',
      '.claude/skills/ops-produce/references/platform-profiles.md',
      '.claude/skills/ops-topic/SKILL.md',
      '.claude/skills/ops-publish/SKILL.md',
      '.claude/skills/ops-publish/references/copy-consistency.md',
      '.claude/skills/ops-benchmark-analysis/references/wechat-style-distill.md',
    ];
    for (const rel of filesToCheck) {
      const content = readFileSync(join(tplRoot, rel), 'utf8');
      // 允许「不再调用 shuorenhua」这类说明性提及，但不允许任何调用指令 / 路径 / Skill 工具调用
      expect(content, rel).not.toMatch(/Skill`? 工具调[^\n]{0,10}shuorenhua|\{"skill":\s*"shuorenhua"\}|~\/\.hamuna\/skills\/shuorenhua/);
      expect(content, rel).not.toMatch(/跑 `shuorenhua`|真跑 `shuorenhua`|跑过 `shuorenhua`|过完 `shuorenhua`|重喂 `shuorenhua`|重过 `shuorenhua`|过 `shuorenhua`|过过 `shuorenhua`/);
      expect(content, rel).toContain('liveness.md');
    }
  });

  it('三体裁落点明确：口播、图文正文、文章、标题各自指向 liveness.md 对应规则', () => {
    const produce = readSkill('ops-produce/SKILL.md');
    expect(produce).toContain('清单 B. 图文正文');
    expect(produce).toContain('清单 C. 文章');
    expect(produce).toContain('清单 A. 口播');
    expect(produce).toContain('同步回写 `script.md` 对应台词行');

    const wechat = readSkill('ops-produce/references/wechat-mp-article.md');
    expect(wechat).toContain('清单 C. 文章');
    const cc = readSkill('ops-publish/references/copy-consistency.md');
    expect(cc).toContain('清单 A. 口播');
    const topic = readSkill('ops-topic/SKILL.md');
    expect(topic).toContain('../ops-produce/references/liveness.md');
  });

  it('既有硬闸不动：五维阈值与活人感 ≥8 代码未变，copy.md 唯一基稿与压缩后磁盘为准保留', () => {
    const mjs = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/selfcheck.mjs'), 'utf8');
    expect(mjs).toContain("aiFlavor: [{ index: 3, min: 8, name: '活人感' }]");
    const produce = readSkill('ops-produce/SKILL.md');
    expect(produce).toContain('磁盘是唯一事实源');
    expect(produce).toContain('`total ≥ 45` 且 `scores[3]` 活人感 ≥8');
    expect(readSinoClaude()).toContain('不许凭记忆补建 `plan.json`');
  });

  it('剧情对白例外：角色对白不强改成讲解短句，旁白与讲解句仍按清单 A（2026-12-24）', () => {
    const liveness = readFileSync(livenessPath, 'utf8');
    expect(liveness).toContain('剧情对白例外（只针对角色对白，不含对镜头讲解旁白）');
    expect(liveness).toContain('自然语速加停顿能在该镜时长内说完');
    expect(liveness).toContain('**不适用**此例外，仍按清单 A 全量执行');
    const produce = readSkill('ops-produce/SKILL.md');
    expect(produce).toContain('剧情演绎类角色对白按 `liveness.md` 零节第 6 条例外处理');
  });
});

describe('G164 爆款卡片墙与详情拆解契约（2026-12-24）', () => {
  it('图文四块判据与回写命令齐全，可借/不可借纪律不丢，麦田不被当作方法论上游', () => {
    const wd = readFileSync(
      join(SKILLS_ROOT, 'ops-benchmark-analysis/references/work-deconstruction.md'),
      'utf8',
    );
    for (const flag of [
      '--cover-design-file',
      '--page-design-file',
      '--text-content-file',
      '--why-it-works-file',
      '--cover-url',
      '--content-type image_text',
    ]) {
      expect(wd, flag).toContain(flag);
    }
    for (const word of ['封面图设计', '内容页设计', '文字内容', '为何会抓住用户', '可借：', '不可借：']) {
      expect(wd, word).toContain(word);
    }
    expect(wd).toContain('SuperC');
    expect(wd).toContain('无对标爆款拆解方法');
  });

  it('视频拆解把镜头设计（--shot 全量）与完整口播稿（--voiceover-file）写回 hit，不只落 7 天 TTL 目录', () => {
    const vd = readFileSync(
      join(SKILLS_ROOT, 'ops-benchmark-analysis/references/video-decomposition.md'),
      'utf8',
    );
    expect(vd).toContain('回写 `hit` 台账');
    expect(vd).toContain('--shot');
    expect(vd).toContain('--voiceover-file');
    expect(vd).toContain('video-storyboard');
    expect(vd).toContain('validate');
    expect(vd).not.toContain('不进台账 —— `ops add` 没有对应 kind');
  });

  it('SKILL.md 约定面板派工只拆指定 hit（不开新 run、不出选题），CLI 与 i18n 契约一致', () => {
    const bm = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/SKILL.md'), 'utf8');
    expect(bm).toContain('用户在爆款详情点「让 AI 拆解 / 重新拆解」时');
    expect(bm).toContain('不要新开 run、不要顺手产出选题');
    const cli = readFileSync(join(process.cwd(), 'src/cli/hamuna.ts'), 'utf8');
    for (const field of ["'contentType'", "'coverUrl'", "'coverDesign'", "'pageDesign'", "'textContent'", "'whyItWorks'", "'shots'", "'voiceover'"]) {
      expect(cli, field).toContain(`field: ${field}`);
    }
    const rust = readFileSync(join(process.cwd(), 'src-tauri/src/ops_store.rs'), 'utf8');
    expect(rust).toContain('pub shots: Vec<OpsHitShot>');
    expect(rust).toContain('"image_text" | "video"');
  });
});

describe('G165：去 AI 味机械扫描 + 连载口播预告解互搏 + 评论归因/需求证据拆分 + 限流四步排查（2026-12-24）', () => {
  it('deai-check.mjs 存在并导出 scanDeai / parseAllowlist，支持 CLI --file 与白名单', async () => {
    const script = join(SKILLS_ROOT, 'ops-produce/references/deai-check.mjs');
    expect(existsSync(script)).toBe(true);
    const mod = await import(`file://${script}`);
    expect(typeof mod.scanDeai).toBe('function');
    expect(typeof mod.parseAllowlist).toBe('function');
    const bad = mod.scanDeai('这款锅不是涂层好，而是火候难控。');
    expect(bad.ok).toBe(false);
    const allowed = mod.scanDeai('这款锅不是涂层好，而是火候难控。', {
      allow: ['不是涂层好，而是火候难控'],
    });
    expect(allowed.ok).toBe(true);
  });

  it('selfcheck.mjs 接入 copy.md 机械扫描（hard 进 problems，白名单读 ops/deai-allow.txt）', () => {
    const selfcheck = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/references/selfcheck.mjs'),
      'utf8',
    );
    expect(selfcheck).toContain("import { scanDeai, parseAllowlist } from './deai-check.mjs';");
    expect(selfcheck).toContain('checkCopyDeai(file, doc.assetId, problems)');
    expect(selfcheck).toContain('deai-allow.txt');
  });

  it('ops-produce / ai-flavor-gate / liveness 指向 deai-check.mjs，hard 不过不许确认 / ready', () => {
    const produce = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    const gate = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/references/ai-flavor-gate.md'),
      'utf8',
    );
    const liveness = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/references/liveness.md'),
      'utf8',
    );
    expect(produce).toContain('deai-check.mjs --file ops/assets/<assetId>.copy.md');
    expect(gate).toContain('机械扫描（G165');
    expect(gate).toContain('deai-check.mjs --file ops/assets/<assetId>.copy.md');
    expect(liveness).toContain('deai-check.mjs');
  });

  it('连载挂钩门不再要求口播念下期预告（与 liveness 清单 A 第 7 条解互搏）', () => {
    const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
    expect(topic).toContain('下期选题关系');
    expect(topic).toContain('口播 / 正文结尾不念');
    expect(topic).toContain('不念「下期再见');
    const liveness = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/references/liveness.md'),
      'utf8',
    );
    expect(liveness).toContain('说完最后一条干货或边界就停');
    const claude = readSinoClaude();
    expect(claude).toContain('口播结尾不念下期预告');
  });

  it('评论归因禁令保留，自己作品具体问题可作需求证据；限流四步排查与投流边界在 ops-review', () => {
    const review = readFileSync(join(SKILLS_ROOT, 'ops-review/SKILL.md'), 'utf8');
    expect(review).toContain('先查限流');
    expect(review).toContain('Agent 不自行投流');
    expect(review).toContain('不拿做爆款归因');
    expect(review).toContain('自己作品评论区反复出现的具体问题');
    const ops = readOpsRules();
    expect(ops).toContain('不拿做爆款归因');
    expect(ops).toContain('自己作品评论区反复出现的具体问题');
  });
});

describe('G166：活人感不靠编亲历 + soft 免清零 + 段落钩子降为参考（2026-12-24）', () => {
  it('活人感 ≥8 分档改由判断 / 取舍 / 边界支撑，明令编造亲历判低分；分数硬闸不变', () => {
    const flavor = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/references/ai-flavor-gate.md'),
      'utf8',
    );
    expect(flavor).toContain('分档（G166 修正：高分靠判断与取舍，不靠编经历）');
    expect(flavor).toContain('**不要求写第一人称经历**');
    expect(flavor).toContain('不许靠撒谎过活人感门');
    const liveness = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/references/liveness.md'),
      'utf8',
    );
    expect(liveness).toContain('活人感不靠编亲历（G166）');
    // scores[3] >= 8 机器门保持不动（JS / Rust 原断言照旧绿）
  });

  it('soft 不毙稿且不许为清零磨平口语；selfcheck.mjs 只把 hard 记进 problems', () => {
    const flavor = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/references/ai-flavor-gate.md'),
      'utf8',
    );
    expect(flavor).toContain('也不许为了 `softCount` 清零');
    const selfcheck = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/references/selfcheck.mjs'),
      'utf8',
    );
    expect(selfcheck).toContain('if (result.hardCount > 0)');
  });

  it('段落钩子 / 结尾缺口从硬要求降为参考提示，画像格式硬要求优先', () => {
    const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
    const produce = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    const flavor = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/references/ai-flavor-gate.md'),
      'utf8',
    );
    expect(topic).toContain('段落钩子与结尾收口降为参考（G166）');
    expect(produce).toContain('`03-USER.md` 格式硬要求（如结尾引导收藏）优先');
    expect(flavor).toContain('账号画像 `03-USER.md` 的格式硬要求（如「结尾引导收藏」「步骤必须编号」）优先于本条参考');
  });
});

describe('G167：文案与剧本制作全面下沉专职 Subagent（2026-12-24）', () => {
  const AGENTS_ROOT = join(SKILLS_ROOT, '../agents');
  const readAgent = (name: string) => readFileSync(join(AGENTS_ROOT, `${name}.md`), 'utf8');

  it('两个专职 subagent 文件存在，frontmatter 声明精确名字、必要工具并禁嵌套与问人卡', () => {
    for (const name of ['sino-copywriter', 'sino-scriptwriter']) {
      const text = readAgent(name);
      expect(text.startsWith('---\n')).toBe(true);
      const frontmatter = text.slice(4, text.indexOf('\n---\n', 4));
      expect(frontmatter).toContain(`name: ${name}`);
      for (const tool of ['Read', 'Write', 'Edit', 'Glob', 'Grep', 'Bash']) {
        expect(frontmatter).toContain(tool);
      }
      expect(frontmatter).toContain('disallowedTools: Agent, Task, AskUserQuestion');
      // 不透传 permissionMode（SDK 不支持），省略 model 让其继承主会话模型
      expect(frontmatter).not.toContain('permissionMode:');
      expect(frontmatter).not.toMatch(/^model:/m);
      expect(text).toContain('工作区根');
    }
  });

  it('sino-copywriter 写死 G166 不编亲历、五维阈值、soft 免清零、03-USER 优先与剧情对白例外', () => {
    const c = readAgent('sino-copywriter');
    expect(c).toContain('活人感不靠编亲历');
    expect(c).toContain('`scores[3]`（活人感）≥ 8');
    expect(c).toContain('soft 免清零');
    expect(c).toContain('格式硬要求');
    expect(c).toContain('优先于');
    expect(c).toContain('零节第 6 条例外');
    expect(c).toContain('连载挂钩不进口播结尾');
    expect(c).toContain('deai-check.mjs');
    expect(c).toContain('compliance.plan');
    expect(c).toContain('selfCheck.plan');
    expect(c).toContain('`"denied"`');
    expect(c).toContain('回复里一个字正文 / 口播全文都不要贴');
    // 不碰台账与付费生成
    expect(c).toContain('绝不读/写/改 `ops/state.json`');
    expect(c).toContain('绝不执行 `hamuna vc t2i/i2i/omni/t2v`');
  });

  it('sino-scriptwriter 覆盖 studio 文字全链路，且严禁付费出图、不写 copy.md 与 plan.json', () => {
    const s = readAgent('sino-scriptwriter');
    for (const mod of ['02-script-doctor.md', '03-dialogue-expert.md', '05-asset-library.md', '04-ai-video-storyboard.md', '06-seedance2-adapter.md', '07-post-music-sound-design.md']) {
      expect(s).toContain(mod);
    }
    for (const out of ['script.md', 'diagnosis.md', 'assets.md', 'storyboard.md', 'direction.md', 'prompts/']) {
      expect(s).toContain(out);
    }
    expect(s).toContain('零付费生成、零资产出图');
    expect(s).toContain('不写 `copy.md`、不写 `plan.json`');
    expect(s).toContain('绝不把剧本、分镜、prompt 全文贴回主对话');
    expect(s).toContain('目标时长秒数 × 6');
    expect(s).toContain('model-capability-gate.md');
    expect(s).toContain('结尾完整故事收束');
  });

  it('ops-produce 硬规则：前台同步调用、禁后台与 worktree、主 Agent 不代写只跑机械脚本复核', () => {
    const produce = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(produce).toContain('文案 / 剧本一律委派专职 subagent 写盘（G167 硬规则）');
    expect(produce).toContain('sino-copywriter');
    expect(produce).toContain('sino-scriptwriter');
    expect(produce).toContain('严禁 `run_in_background: true`');
    expect(produce).toContain('严禁 `isolation: "worktree"`');
    expect(produce).toContain('主 Agent 验收只跑机器脚本，不读正文全文');
    expect(produce).toContain('verify-copy-sync.mjs');
    expect(produce).toContain('不在主上下文代写');
    expect(produce).toContain('发回 `sino-copywriter`');
    // 四形态都已委派
    expect(produce).toContain('先定文案（委派 `sino-copywriter`）');
    expect(produce).toContain('委派 `sino-copywriter` 一次写完，G167');
    expect(produce).toContain('文字子链路委派 `sino-scriptwriter`');
    expect(produce).toContain('起草分镜（委派 `sino-copywriter` 写文字与分镜口播）');
    // verify-copy-sync 脚本存在且 import 不执行 CLI
    expect(() => readFileSync(join(SKILLS_ROOT, 'ops-produce/references/verify-copy-sync.mjs'), 'utf8')).not.toThrow();
  });

  it('script-writing-studio 的 sino 模式与 CLAUDE.md / 05-OPS.md 同步 G167 分工', () => {
    const studio = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/SKILL.md'), 'utf8');
    const workflow = readFileSync(join(SKILLS_ROOT, 'script-writing-studio/references/00-short-drama-workflow.md'), 'utf8');
    expect(studio).toContain('sino-scriptwriter');
    expect(studio).toContain('不读回剧本/分镜全文');
    expect(workflow).toContain('文字创作全面下沉 `sino-scriptwriter` subagent');
    expect(workflow).toContain('主上下文不读回全文验收');
    expect(workflow).toContain('付费生成留在主 Agent 闸门后执行');

    const claudeMd = readFileSync(join(SKILLS_ROOT, '../../CLAUDE.md'), 'utf8');
    expect(claudeMd).toContain('sino-copywriter.md');
    expect(claudeMd).toContain('sino-scriptwriter.md');
    expect(claudeMd).toContain('具体文案与剧本一律在专职 subagent 里写并写盘，不在主上下文代写（G167）');
    const ops = readOpsRules();
    expect(ops).toContain('文案 / 剧本由 subagent 写盘（G167）');
    expect(ops).toContain('verify-copy-sync.mjs');
  });

  it('口播留存写法：第 50–200 字留人转折四选一，短视频骨架标槽位占比与留人动作', () => {
    const liveness = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/liveness.md'), 'utf8');
    expect(liveness).toContain('第 50–200 字做一次拉人回来的转折（破误区 / 先曝踩坑 / 痛点提问 / 人群二分，四选一，每句只新增一个具体信息，不复述标题）');
    const cf = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/content-formats.md'), 'utf8');
    expect(cf).toContain('**槽位写法：**');
    expect(cf).toContain('只借槽位顺序与占比，不照抄样本原句');
  });
});

describe('G169 账号方向三问 + 固定句式定位（2026-12-26）', () => {
  const dir = readFileSync(join(SKILLS_ROOT, 'ops-direction/SKILL.md'), 'utf8');
  const cold = readFileSync(join(SKILLS_ROOT, 'ops-direction/references/cold-start.md'), 'utf8');
  const user = readFileSync(join(process.cwd(), 'agent-templates/sino/.claude/rules/03-USER.md'), 'utf8');

  it('ops-direction 以给谁看 / 提供什么价值 / 差异化标签三问定方向，positioning 用固定句式', () => {
    expect(dir).toContain('| 给谁看 |');
    expect(dir).toContain('| 提供什么价值 |');
    expect(dir).toContain('| 差异化标签 |');
    expect(dir).toContain('我为【谁】提供【什么价值】，区别于同类账号的点是【xxx】');
    expect(dir).not.toContain('| 定位与差异点 |');
    expect(dir).not.toContain('| 受众与场景 |');
    // 下游契约：内容形式倾向 / 五字段写回不变
    expect(dir).toContain('逐平台 grilling 用户的内容形式倾向');
    expect(dir).toContain('video_aigc 1 + video_clip 1');
  });

  it('cold-start / 03-USER 同步固定句式，决策清单含三问', () => {
    expect(cold).toContain('我为【谁】提供【什么价值】，区别于同类账号的点是【xxx】');
    expect(cold).toContain('给谁看（人群画像：年龄 / 痛点 / 兴趣 / 目标）/ 提供什么价值 / 差异化标签');
    expect(user).toContain('我为【谁】提供【什么价值】，区别于同类账号的点是【xxx】');
  });
});

describe('G170 对标搜索词两级拆词闸门（2026-12-26）', () => {
  const bench = readFileSync(join(SKILLS_ROOT, 'ops-benchmark/SKILL.md'), 'utf8');
  const design = readFileSync(join(SKILLS_ROOT, 'ops-benchmark/references/keyword-design.md'), 'utf8');

  it('ops-benchmark 步骤 1 两级拆词（大类 × 细分）+ 跑 bench-find 前必须过 keyword-check.mjs', () => {
    expect(bench).toContain('两级拆词（大类 × 细分）');
    expect(bench).toContain('先拆大类（1–2 个）');
    expect(bench).toContain('再拆细分（2–4 个）');
    expect(bench).toContain('同时含 ≥1 大类 + ≥1 细分');
    expect(bench).toContain('--category AI --sub 省钱,白嫖,薅羊毛,免费');
    expect(bench).toContain('非 0 不许跑 `bench-find`');
    // 旧 AI 工具 ✅ 范例已移除，改为明确的反例
    expect(bench).not.toContain('普通人AI工具测评');
    expect(bench).not.toContain('零基础学AI工具');
    expect(bench).toContain('只保大类的泛词也不算');
    // 初版锚词模型已废弃
    expect(bench).not.toContain('锚词 2–4 个');
  });

  it('keyword-design 以 AI省钱 为例两级拆词，不读 audience，不保留旧锚词模型', () => {
    expect(design).toContain('两级拆词（大类 × 细分）');
    expect(design).toContain('大类 **`AI`**');
    expect(design).toContain('`省钱`、`白嫖`、`薅羊毛`、`免费`');
    expect(design).toContain('不读 audience 人群字段');
    expect(design).toContain('每个词必须同时含 ≥1 大类 + ≥1 细分');
    expect(design).toContain('keyword-check.mjs');
    expect(design).not.toContain('给普通人讲 AI 工具');
    expect(design).not.toContain('先定锚词');
    // 脚本站点存在
    expect(() =>
      readFileSync(join(SKILLS_ROOT, 'ops-benchmark/references/keyword-check.mjs'), 'utf8'),
    ).not.toThrow();
  });
});

describe('G171 选题方向匹配闸门（2026-12-26）', () => {
  const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
  const batch = readFileSync(join(SKILLS_ROOT, 'ops-topic/references/candidate-batch.md'), 'utf8');

  it('ops-topic 候选归并前必须过 direction-check.mjs，两级拆词 大类 × 细分', () => {
    expect(topic).toContain('方向匹配闸门（G171）');
    expect(topic).toContain('先拆大类（1–2 个）');
    expect(topic).toContain('再拆细分（2–4 个）');
    expect(topic).toContain('同时含 ≥1 大类 + ≥1 细分');
    expect(topic).toContain('direction-check.mjs');
    expect(topic).toContain('--platform douyin --category API,Token --sub 免费额度,薅羊毛,实测,平台');
    expect(topic).toContain('非 0 不许往下做痛点搜索、五道硬门、打分或落库');
    expect(topic).toContain('不许改 `--sub` 凑词迁就候选');
    expect(topic).toContain('过 G171 方向匹配闸门');
    // 旧口径：profileFit 只写一句「符合调性、受众、禁区」自评 → 已被两级闸门替换
    expect(topic).not.toContain('| 匹配创作者档案和账号方向 | 2 | 符合 `direction` 定的调性、受众、禁区吗？ |');
  });

  it('candidate-batch 顺序含方向匹配闸门，脚本存在', () => {
    expect(batch).toContain('方向匹配闸门（G171，`direction-check.mjs`');
    expect(() =>
      readFileSync(join(SKILLS_ROOT, 'ops-topic/references/direction-check.mjs'), 'utf8'),
    ).not.toThrow();
  });
});

describe('G174 剧本 / 逐字口播稿默认先走千问网页版，整合规范成 brief，不可访问回退（2026-12-26）', () => {
  const produce = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
  const script = readFileSync(
    join(SKILLS_ROOT, 'ops-produce/references/qwen-draft.mjs'),
    'utf8',
  );
  const draftCommon = readFileSync(
    join(SKILLS_ROOT, 'ops-produce/references/draft-common.mjs'),
    'utf8',
  );
  const spec = readFileSync(
    join(SKILLS_ROOT, 'ops-produce/references/qwen-writing-spec.md'),
    'utf8',
  );
  const AGENTS_ROOT = join(SKILLS_ROOT, '../agents');
  const scriptwriter = readFileSync(join(AGENTS_ROOT, 'sino-scriptwriter.md'), 'utf8');
  const copywriter = readFileSync(join(AGENTS_ROOT, 'sino-copywriter.md'), 'utf8');
  const claude = readFileSync(join(SKILLS_ROOT, '../../CLAUDE.md'), 'utf8');

  it('ops-produce 默认剧本与逐字口播稿先走千问，规范整合成 brief，不可访问回退且无人值守同样先尝试', () => {
    expect(produce).toContain('默认：千问网页版起草剧本 / 逐字口播稿（G174；未登录停下等登录、不可访问才回退）');
    expect(produce).toContain('qwen-writing-spec.md');
    expect(produce).toContain('qwen-brief-script.md');
    expect(produce).toContain('qwen-brief-oral.md');
    expect(produce).toContain('draft-qwen-script.md');
    expect(produce).toContain('draft-qwen-oral.md');
    expect(produce).toContain('qwen-draft.mjs --brief-file');
    expect(produce).toContain('不贴全量规范');
    expect(produce).toContain('只是**起草原料，不是定稿**');
    expect(produce).toContain('不许把千问返回逐字当 `script.md` / `copy.md` / `plan.json`');
    expect(produce).toContain('千问不可访问');
    expect(produce).toContain('回退路径');
    expect(produce).toContain('**无人值守同样先尝试千问 → 豆包**');
    expect(produce).toContain('--input-selector` / `--reply-selector` 校准');
    expect(produce).toContain('默认模型 **`Qwen4`**');
    expect(produce).toContain('--model-selector` 校准');
    expect(produce).toContain('请先在内置 webview 打开 https://chat.qwen.ai/ 登录');
    // G172 旧口径（仅用户点名 / 无人值守不跑）已被 G174 取代
    expect(produce).not.toContain('可选：千问网页版起草原料（G172，仅用户点名时）');
    expect(produce).not.toContain('无人值守轮次（`autoRun` / 定时 / IM）不跑这条');
  });

  it('CLAUDE.md 自动加载层写死 G174 默认前置（直接委托 / 非 ops 流水线也必须走千问）', () => {
    expect(claude).toContain('写剧本 / 逐字口播稿前先走千问网页版取起草原料（G174，默认前置；未登录停下等用户登录不 fallback G188；千问不可访问 → 先 fallback 豆包网页版 G178；豆包也不可访问才回退直写）');
    expect(claude).toContain('按 G176 默认先调 `ops-produce` skill');
    expect(claude).toContain('不管是不是用户直接开口要、是不是走 `ops-produce` 流水线、是不是 `.scratch/` 等任意目录');
    expect(claude).toContain('qwen-writing-spec.md');
    expect(claude).toContain('qwen-draft.mjs --brief-file');
    expect(claude).toContain('不许跳过千问（→ 豆包）直接委派');
    expect(claude).toContain('image_text` / `text_only` 长文不在默认范围');
  });

  it('两个 subagent 的 description 提醒主 Agent 委派前先跑千问（选 agent 时就能看到）', () => {
    expect(scriptwriter.split('---')[1]).toContain('G174');
    expect(scriptwriter.split('---')[1]).toContain('qwen-draft.mjs');
    expect(copywriter.split('---')[1]).toContain('G174');
    expect(copywriter.split('---')[1]).toContain('qwen-draft.mjs');
  });

  it('qwen-writing-spec.md 整合剧本与逐字口播稿规范（两节 + 关键硬约束）', () => {
    expect(spec).toContain('## 一、剧本规范（`video_aigc` 剧本起草）');
    expect(spec).toContain('## 二、逐字口播稿规范（`video_aigc` / `video_clip` / `video_oral` 口播起草）');
    for (const s of [
      '目标时长秒数 × 6 字/秒',
      '至少 **3 个爽点或反转**',
      '开头 3 秒（约 18 字）',
      '结尾必须完整收束',
      '严禁编造产品参数、价格、功效、销量',
      '不是…而是…',
      '## 镜 01',
    ]) {
      expect(spec).toContain(s);
    }
    for (const s of [
      '句均 15–25 字',
      '前 3 句定生死',
      '不编亲历',
      '剧情对白例外',
      '以上就是本期视频的全部内容',
      '按 brief 给的段 / 镜顺序分段输出',
    ]) {
      expect(spec).toContain(s);
    }
  });

  it('两个 subagent 接受千问起草原料但不许逐字照抄，并回报 qwenDraftUsed', () => {
    expect(scriptwriter).toContain('draft-qwen-script.md');
    expect(scriptwriter).toContain('千问起草原料');
    expect(scriptwriter).toContain('不许逐字照抄');
    expect(scriptwriter).toContain('qwenDraftUsed');
    expect(copywriter).toContain('draft-qwen-oral.md');
    expect(copywriter).toContain('千问起草原料');
    expect(copywriter).toContain('不许逐字照抄');
    expect(copywriter).toContain('qwenDraftUsed');
  });

  it('qwen-draft.mjs 默认千问国内站点 + 默认 Qwen4 + 未登录提示，退出 7 fail-closed', () => {
    expect(script).toContain("https://chat.qwen.ai/");
    expect(script).toContain("const DEFAULT_MODEL = 'Qwen4';");
    expect(script).toContain("const FALLBACK_MODEL = 'Qwen3.8';");
    expect(script).toContain('千问未登录：请先在内置 webview 打开');
    expect(script).toContain('没选中模型');
    // 出口码 7 与共享管道件抽到 draft-common.mjs（G178 起 qwen / doubao 共用）
    expect(draftCommon).toContain('EXIT_BLOCK = 7');
    expect(script).toContain("from './draft-common.mjs'");
    expect(script).toContain('等千问开始生成超时');
    expect(script).toContain('G174 起为默认前置');
    expect(script).toContain('qwen-brief-script.md');
  });
});

describe('G176 写剧本 / 写口播稿 / 写文案默认调用 ops-produce skill（2026-12-26）', () => {
  const produce = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
  const claude = readFileSync(join(SKILLS_ROOT, '../../CLAUDE.md'), 'utf8');
  const copywriter = readFileSync(join(SKILLS_ROOT, '../agents/sino-copywriter.md'), 'utf8');
  const scriptwriter = readFileSync(join(SKILLS_ROOT, '../agents/sino-scriptwriter.md'), 'utf8');

  it('CLAUDE.md 总纲写死：写剧本 / 口播稿 / 文案默认先调 ops-produce skill', () => {
    expect(claude).toContain('**写剧本、写逐字口播稿、写文案（任何形态）默认先调用 `ops-produce` skill（G176）。**');
    expect(claude).toContain('不跳过 `ops-produce` 直接在主上下文写，也不跳过它直接委派 `sino-copywriter` / `sino-scriptwriter`');
    expect(claude.indexOf('G176')).toBeLessThan(claude.indexOf('（G167）。'));
  });

  it('ops-produce description 与顶部写明默认入口，覆盖用户直接开口让写', () => {
    const front = produce.split('---')[1];
    expect(front).toContain('「写剧本」「写口播稿」「写文案」');
    expect(front).toContain('写剧本、写逐字口播稿、写文案默认一律先调用本 skill（G176）');
    expect(produce).toContain('## 默认入口（G176）');
    expect(produce).toContain('不管用户是直接开口让写、还是从面板开工、还是 `.scratch/` 等任意目录的临时稿');
    expect(produce).toContain('不跳过本 skill 直接在主上下文写，也不跳过它直接委派 subagent');
  });

  it('两个 subagent description 同步：主 Agent 默认先调 ops-produce skill', () => {
    expect(copywriter.split('---')[1]).toContain('ops-produce` skill（G176）');
    expect(scriptwriter.split('---')[1]).toContain('ops-produce` skill（G176）');
  });
});

describe('G175 千问起草保留会话：新工作新建千问 session，修改意见 --resume 回原对话补发（2026-12-26）', () => {
  const produce = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
  const script = readFileSync(
    join(SKILLS_ROOT, 'ops-produce/references/qwen-draft.mjs'),
    'utf8',
  );
  const spec = readFileSync(
    join(SKILLS_ROOT, 'ops-produce/references/qwen-writing-spec.md'),
    'utf8',
  );
  const claude = readFileSync(join(SKILLS_ROOT, '../../CLAUDE.md'), 'utf8');

  it('ops-produce 写明 session 文件命名、新工作新建 session、修改意见 --resume 补发', () => {
    expect(produce).toContain('--session ops/assets/<assetId>.qwen-session-script.json');
    expect(produce).toContain('.qwen-session-oral.json');
    expect(produce).toContain('**每次新的选题 / 剧本 / 文案工作用一个新 session 文件、不带 `--resume`**');
    expect(produce).toContain('同一个 `--session` 文件加 `--resume`');
    expect(produce).toContain('qwen-revise-script.md');
  });

  it('CLAUDE.md 自动加载层同步 session 规则（新工作新 session / 修改同 session --resume）', () => {
    expect(claude).toContain('--session <name>.qwen-session-script.json');
    expect(claude).toContain('每次新的选题 / 剧本 / 文案工作用新 session 文件、不带 `--resume`');
    expect(claude).toContain('同一个 `--session` 文件加 `--resume`');
  });

  it('qwen-draft.mjs 实现 --session / --resume、新建对话校验与 session 状态落盘', () => {
    expect(script).toContain("'--session'");
    expect(script).toContain("'--resume'");
    expect(script).toContain('isConversationUrl');
    expect(script).toContain('newChatExpr');
    expect(script).toContain('resumed: Boolean(priorSession)');
    expect(script).toContain('turns');
    expect(script).toContain('--resume 需要配合 --session');
    expect(script).toContain('读不到千问 session');
  });

  it('qwen-writing-spec.md 说明同一份稿子的会话规则', () => {
    expect(spec).toContain('同一份稿子的会话（G175）');
    expect(spec).toContain('--resume');
  });
});

describe('G173 每轮选题必先跑全网热点，run 至少 1 条 hotlist 快照（2026-12-26）', () => {
  const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
  const pipeline = readFileSync(join(SKILLS_ROOT, 'ops-pipeline/SKILL.md'), 'utf8');
  const signal = readFileSync(join(SKILLS_ROOT, 'ops-signal/SKILL.md'), 'utf8');
  const batch = readFileSync(join(SKILLS_ROOT, 'ops-topic/references/candidate-batch.md'), 'utf8');
  const claude = readSinoClaude();

  it('ops-topic 每轮开工必先跑 ops-signal，旧「没有热点简报不要自己扫热榜」许可已移除', () => {
    expect(topic).toContain('每轮开工必先跑 ops-signal 扫全网热点（G173）');
    expect(topic).toContain('每轮开工第一件事是跑 `ops-signal` 扫全网热榜（G173）');
    expect(topic).toContain('**热点简报是每轮选题的前置输入，不是可选项（G173）。**');
    expect(topic).toContain('**先跑 `ops-signal` 扫全网热榜拿本轮热点简报（G173，每轮必跑）→');
    expect(topic).toContain('至少 1 条必须来自本轮热点简报，并标 `"hotlist": true`');
    expect(topic).toContain('**`--run-source` 必须至少有一条来自本轮热点简报、标 `"hotlist": true`**');
    // 旧许可文案必须消失：它被当成了跳过 ops-signal 的理由。
    expect(topic).not.toContain('没有热点简报时，不要自己去扫热榜');
    expect(topic).not.toContain('不要自己去扫热榜');
    // 两条通道：交互 browser / 无人值守 curl
    expect(topic).toContain('交互式扫榜要能开浏览器');
    expect(topic).toContain('用 `curl` 打聚合接口');
  });

  it('ops-pipeline / ops-signal / CLAUDE.md / CLI 参考同步 hotlist 机器闸', () => {
    expect(pipeline).toContain('**扫输入。先跑 `ops-signal` 扫全网热榜（G173，每轮必跑，不是可选）。**');
    expect(pipeline).toContain('"hotlist": true');
    expect(pipeline).toContain('"hotlist":true');
    expect(pipeline).toContain('store 和 CLI 都会拒 Agent 新建的无热榜轮次');
    expect(signal).toContain('每轮选题开工的固定第一步（G173，每轮必跑，交互和无人值守都一样），不是可选项。');
    expect(signal).toContain('**开 run 的输入快照里必须有本轮热榜条目（G173）。**');
    expect(signal).toContain('对标账号作品用 `benchmarkId` 标、不标 `hotlist`');
    expect(batch).toContain('先跑 `ops-signal` 扫全网热榜拿本轮热点简报（G173，每轮必跑）');
    expect(claude).toContain('`"hotlist": true`**（G173，store 会拒 Agent 新建的无热榜轮次）');
    expect(claude).toContain('新建时 `--run-source` 至少 1 条 `"hotlist": true`（G173');
  });
});

describe('G177 选题敲定默认走千问网页版：全部已收集数据发千问，千问给结果（2026-12-26）', () => {
  const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
  const spec = readFileSync(
    join(SKILLS_ROOT, 'ops-topic/references/qwen-topic-spec.md'),
    'utf8',
  );
  const claude = readFileSync(join(SKILLS_ROOT, '../../CLAUDE.md'), 'utf8');
  const opsRule = readFileSync(join(SKILLS_ROOT, '../rules/05-OPS.md'), 'utf8');
  const script = readFileSync(
    join(SKILLS_ROOT, 'ops-produce/references/qwen-draft.mjs'),
    'utf8',
  );

  it('ops-topic 写明默认先走千问：全部已收集数据拼 brief → qwen-draft → 千问给结果 → 主 Agent 只跑机器闸门落台账', () => {
    expect(topic.split('---')[1]).toContain('G177');
    expect(topic).toContain('默认：选题敲定先走千问网页版（G177；未登录停下等用户登录不 fallback G188；非登录类不可访问先 fallback 豆包 G178，再才回退）');
    expect(topic).toContain('把全部数据发给千问网页版，让千问给选题结果');
    expect(topic).toContain('qwen-topic-spec.md');
    expect(topic).toContain('memory/topics/<runId>.qwen-brief.md');
    expect(topic).toContain('memory/topics/<runId>.qwen-draft.md');
    expect(topic).toContain('memory/topics/<runId>.qwen-session.json');
    expect(topic).toContain('memory/topics/<runId>.qwen-revise.md');
    expect(topic).toContain('全部已收集数据');
    expect(topic).toContain('`--run-source` 里的条目');
    expect(topic).toContain('`kb_query` Top 3–6 素材');
    expect(topic).toContain('`memory/topic-backlog.md` 里的待用候选');
    expect(topic).toContain('`hamuna browser search` 输出');
    expect(topic).toContain('每条证据的链接、标题、原话、取数时刻一条不能删');
    expect(topic).toContain('不自己重写标题、角度、分数或证据');
    expect(topic).toContain('direction-check.mjs');
    expect(topic).toContain('selfcheck.mjs --stage topic');
    expect(topic).toContain('千问不可访问 → 先 fallback 豆包网页版（G178）→ 豆包也不可访问才回退原六步');
    expect(topic).toContain('不代解验证码');
    expect(topic).toContain('不要跳过千问直接自己定选题');
  });

  it('qwen-topic-spec.md 整合选题规范：数据边界 / 五道硬门 / 七维打分 / 自我批判 / JSON 输出格式', () => {
    for (const s of [
      '只输出下面「输出格式」要求的内容',
      '不许编造 URL、评论、播放量、价格、SKU 卖点或搜索结果',
      '候选池 5–10 条',
      '方向匹配闸门（G171）',
      '最多 3 个方向',
      '五道硬门',
      '反常识闸',
      '七维加权打分（满分 10）',
      '低于 7 分不进推荐',
      '自我批判四问',
      '交互模式推荐 Top 3',
      '自动运营模式只取 Top 1',
      '推荐候选 JSON',
      'directionCheck',
      '"stage"',
    ]) {
      expect(spec).toContain(s);
    }
  });

  it('CLAUDE.md 自动加载层与 05-OPS.md 同步 G177 规则', () => {
    expect(claude).toContain('选题敲定默认先走千问网页版，让千问给结果（G177）');
    expect(claude).toContain('qwen-topic-spec.md');
    expect(claude).toContain('memory/topics/<runId>.qwen-brief.md');
    expect(claude).toContain('memory/topics/<runId>.qwen-draft.md');
    expect(claude).toContain('memory/topics/<runId>.qwen-session.json');
    expect(claude).toContain('其余 `kind: "unavailable"`（非登录、非真人验证的不可访问：未选中模型 / 找不到输入框 / 没开始生成 / 页面明确报错等）才算千问不可访问（退出 2 / `hamuna browser` 不可用同）→ 先用同一份 brief 跑 `doubao-draft.mjs` fallback 豆包网页版（G178）');
    expect(claude).toContain('豆包也不可访问（`kind: "unavailable"` / 退出 2 / 不可用；豆包 `kind: "login-required"` 同样停下等用户打开 https://www.doubao.com/chat/ 登录豆包、`kind: "human-verification"` 交互同样停下等人（`sino-auto-run` 定时任务除外）、不许回退原六步）才回退原六步由主 Agent 自己推演');
    expect(opsRule).toContain('选题敲定默认先走千问网页版（G177）');
  });

  it('qwen-draft.mjs 支持 --model-wait 与 aria-label 匹配，避免 SPA 首屏竞态误判没选中模型', () => {
    expect(script).toContain("'--model-wait'");
    expect(script).toContain('modelWaitSec: 15');
    expect(script).toContain("getAttribute('aria-label')");
    expect(script).toContain('await selectModel(browser, opts)');
  });
});

describe('G178 千问不可访问 fallback 豆包网页版：同一份 brief 跑 doubao-draft.mjs，豆包也不可访问才回退原口径（2026-12-27）', () => {
  const produce = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
  const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
  const claude = readFileSync(join(SKILLS_ROOT, '../../CLAUDE.md'), 'utf8');
  const opsRule = readFileSync(join(SKILLS_ROOT, '../rules/05-OPS.md'), 'utf8');
  const copywriter = readFileSync(join(SKILLS_ROOT, '../agents/sino-copywriter.md'), 'utf8');
  const scriptwriter = readFileSync(join(SKILLS_ROOT, '../agents/sino-scriptwriter.md'), 'utf8');
  const writingSpec = readFileSync(
    join(SKILLS_ROOT, 'ops-produce/references/qwen-writing-spec.md'),
    'utf8',
  );
  const topicSpec = readFileSync(
    join(SKILLS_ROOT, 'ops-topic/references/qwen-topic-spec.md'),
    'utf8',
  );
  const doubao = readFileSync(
    join(SKILLS_ROOT, 'ops-produce/references/doubao-draft.mjs'),
    'utf8',
  );
  const common = readFileSync(
    join(SKILLS_ROOT, 'ops-produce/references/draft-common.mjs'),
    'utf8',
  );
  const qwen = readFileSync(
    join(SKILLS_ROOT, 'ops-produce/references/qwen-draft.mjs'),
    'utf8',
  );

  it('doubao-draft.mjs 与 qwen-draft.mjs 同 CLI 合同，站点探针按豆包实测写死', () => {
    expect(doubao).toContain("const DEFAULT_URL = 'https://www.doubao.com/chat/';");
    expect(doubao).toContain("'--brief-file'");
    expect(doubao).toContain("'--out'");
    expect(doubao).toContain("'--session'");
    expect(doubao).toContain("'--resume'");
    expect(doubao).toContain("'--input-wait'");
    expect(doubao).toContain('--resume 需要配合 --session');
    // 受控 textarea：fill --value-file，不能用 paste
    expect(doubao).toContain("browser(['fill', '--selector', inputSel, '--value-file', resolve(opts.briefFile)])");
    expect(doubao).not.toContain("'paste'");
    // 豆包没有模型选择
    expect(doubao).not.toContain("'--model'");
    expect(doubao).not.toContain("'--model-selector'");
    expect(doubao).toContain('export function isSettledConversationUrl');
    expect(doubao).toContain('豆包未登录：请先在内置 webview 打开 ${DEFAULT_URL} 登录，登录后重跑本脚本');
    expect(doubao).toContain('脚本不代解验证码');
    expect(doubao).toContain('等豆包开始生成超时');
    expect(doubao).toContain('等豆包回复稳定超时');
    expect(doubao).toContain('豆包没能新开对话');
    expect(doubao).toContain("site: 'doubao'");
    expect(doubao).toContain("from './draft-common.mjs'");
    expect(qwen).toContain("from './draft-common.mjs'");
    expect(common).toContain('EXIT_BLOCK = 7');
    expect(common).toContain('export function writeSessionFile');
    expect(common).toContain("hamuna browser 不可用（需要 App 运行时注入的 HAMUNA_PORT）");
  });

  it('ops-produce / CLAUDE.md / 05-OPS 回退链改成两级：千问 → 豆包（G178）→ 原口径', () => {
    expect(produce).toContain('**豆包 fallback（G178，千问不可访问时才跑）**');
    expect(produce).toContain('doubao-draft.mjs --brief-file');
    expect(produce).toContain('draft-doubao-script.md');
    expect(produce).toContain('draft-doubao-oral.md');
    expect(produce).toContain('.doubao-session-script.json');
    expect(produce).toContain('请先在内置 webview 打开 https://www.doubao.com/chat/ 登录豆包');
    expect(produce).toContain('**回退路径（两级）**');
    expect(produce).toContain('其余千问不可访问（非登录、非真人验证的 `unavailable` / 退出 2 / `hamuna browser` 不可用）→ 先 fallback 豆包网页版（G178，同一份 brief 跑 `doubao-draft.mjs`，同 CLI 合同）');
    expect(produce).toContain('豆包也不可访问才回退原 G167 链路直接写');
    expect(produce).toContain('**豆包也不可访问（`kind: "unavailable"` / 退出 2 / 命令不可用）**');
    expect(claude).toContain('**其余非登录类失败（`kind: "unavailable"` / 退出 2 / `hamuna browser` 不可用）= 千问不可访问**：把原因写进当天 memory 与轮次汇报（有人在场时告知一次），**先 fallback 豆包网页版（G178）**：同一份 brief 跑');
    expect(claude).toContain('doubao-draft.mjs --brief-file <brief>');
    expect(claude).toContain('draft-doubao-script.md|draft-doubao-oral.md');
    expect(claude).toContain('**豆包也不可访问（`kind: "unavailable"` / 退出 2 / `hamuna browser` 不可用）才不带 draft 路径按 brief 直接委派**');
    expect(claude).toContain('**不许跳过千问（→ 豆包）直接委派**');
    expect(opsRule).toContain('千问不可访问先 fallback 豆包网页版（G178，`doubao-draft.mjs`');
    expect(opsRule).toContain('豆包也不可访问（`unavailable` / 退出 2 / 不可用）才回退原六步');
  });

  it('ops-topic 选题回退链同步：同一份 qwen-brief 跑豆包，结果落 doubao-draft / doubao-session', () => {
    expect(topic).toContain('### 4. 千问未登录停下等登录；千问不可访问 → 先 fallback 豆包网页版（G178）→ 豆包也不可访问才回退原六步');
    expect(topic).toContain('--brief-file memory/topics/<runId>.qwen-brief.md');
    expect(topic).toContain('--out memory/topics/<runId>.doubao-draft.md');
    expect(topic).toContain('--session memory/topics/<runId>.doubao-session.json');
    expect(topic).toContain('先用同一份 `memory/topics/<runId>.qwen-brief.md` 跑豆包网页版 fallback');
    expect(topic).toContain('不代解验证码');
    expect(topic).toContain('无人值守同样先尝试千问 → 豆包，两次都失败才回退');
  });

  it('两个 subagent 与 spec 文档接受豆包 fallback 起草原料，同样不许照抄', () => {
    expect(scriptwriter.split('---')[1]).toContain('doubao-draft.mjs');
    expect(scriptwriter.split('---')[1]).toContain('G178');
    expect(copywriter.split('---')[1]).toContain('doubao-draft.mjs');
    expect(copywriter.split('---')[1]).toContain('G178');
    expect(scriptwriter).toContain('draft-doubao-script.md');
    expect(copywriter).toContain('draft-doubao-oral.md');
    expect(scriptwriter).toContain('千问与豆包都不可访问时直接按 brief 写');
    expect(copywriter).toContain('千问与豆包都不可访问时直接按 brief 写');
    expect(writingSpec).toContain('千问不可访问时的 fallback（G178）');
    expect(writingSpec).toContain('本文的规范要求对豆包同样适用');
    expect(topicSpec).toContain('千问不可访问时的 fallback（G178）');
    expect(topicSpec).toContain('本文的规范要求对豆包同样适用');
  });
});

describe('G180 分镜/视频提示词末尾加入 video_canvas 画布 Agent 规定的反向提示词（【画面规范】，2026-12-28）', () => {
  const refs = join(SKILLS_ROOT, 'script-writing-studio/references');
  const norm = readFileSync(join(refs, '06-picture-norm.md'), 'utf8');
  const adapter2 = readFileSync(join(refs, '06-seedance2-adapter.md'), 'utf8');
  const adapter25 = readFileSync(join(refs, '06-seedance25-adapter.md'), 'utf8');
  const core = readFileSync(join(refs, '06-core-format.md'), 'utf8');
  const diagnostics = readFileSync(join(refs, '06-diagnostics.md'), 'utf8');
  const storyboard = readFileSync(join(refs, '04-ai-video-storyboard.md'), 'utf8');
  const scriptwriter = readFileSync(join(SKILLS_ROOT, '../agents/sino-scriptwriter.md'), 'utf8');

  it('06-picture-norm.md 是唯一权威：固定块逐字对齐上游 canvas-adapter 第 3 节', () => {
    expect(norm).toContain(
      '【画面规范】五官稳定，面部自然，脸部清晰，人物身份一致，表情真实，皮肤纹理自然，正常双手，正常手指，左右肢体比例协调，头颈连接自然，身体结构准确，服装稳定，背景稳定，光线连续，画面流畅，无闪烁，无抖动，无突变，无畸形，无多余肢体，无缺失肢体，无扭曲，无崩坏，无恐怖感，同一人物不复制，画外音人物不开口（包括手机打电话声音)。',
    );
    expect(norm).toContain('每次都要写，不是可选');
    expect(norm).toContain('绝不点名这一镜不出镜的人物 / 场景 / 道具');
    expect(norm).toContain('现代戏不要写「现代物品穿帮」');
    expect(norm).toContain('禁止额外人物、路人、群演');
    expect(norm).toContain('路人不得看镜头、不得遮挡主角脸部、不同脸复制');
    expect(norm).toContain('最后一段');
    expect(norm).toContain('空一行');
  });

  it('06 两套 adapter / core / 诊断 / 04 分镜都引用该块并钉死必写与裁剪规则', () => {
    for (const [name, text] of [
      ['06-seedance2-adapter.md', adapter2],
      ['06-seedance25-adapter.md', adapter25],
      ['06-core-format.md', core],
      ['06-diagnostics.md', diagnostics],
      ['04-ai-video-storyboard.md', storyboard],
    ] as const) {
      expect(text, name).toContain('06-picture-norm.md');
      expect(text, name).toContain('【画面规范】');
    }
    // 2.0 C/A 模板与规则
    expect(adapter2).toContain('每条纯净提示词最后必须空一行、单独一行写 `【画面规范】…`');
    expect(adapter2).toContain('缺该块判不合格不得交付');
    // 2.5 四段式模板与自检
    expect(adapter25).toContain('每条 prompt 最后必须空一行、单独一行写 `【画面规范】…`');
    expect(adapter25).toContain('缺该块判不合格不得交付');
    // 诊断红线
    expect(diagnostics).toContain('不省略每条纯净提示词末尾的 `【画面规范】…` 反向提示词');
    // 04 只交接不重复抄写
    expect(storyboard).toContain('由 06 统一追加');
  });

  it('sino-scriptwriter 必读 + 步骤 5 + 交稿自检都要求每条视频 prompt 以【画面规范】收尾', () => {
    expect(scriptwriter).toContain('`06-picture-norm.md`（每条视频 prompt 末尾的 `【画面规范】` 反向提示词固定块与裁剪规则，每次必读）');
    expect(scriptwriter).toContain('每条视频 prompt 最后必须空一行、单独一行写 `【画面规范】…` 反向提示词');
    expect(scriptwriter).toContain('每条 `prompts/NN-video-*.md` 都以单独一行的 `【画面规范】…` 收尾');
    expect(scriptwriter).toContain('缺该块判不合格不得交稿');
  });
});

describe('G183 冷启动定每个平台内容体裁偏好 direction.contentTypes + 下游硬门（2026-12-28）', () => {
  const opsShared = readFileSync(join(process.cwd(), 'src/shared/ops.ts'), 'utf8');
  const check = readFileSync(
    join(SKILLS_ROOT, 'ops-topic/references/direction-check.mjs'),
    'utf8',
  );
  const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
  const batch = readFileSync(join(SKILLS_ROOT, 'ops-topic/references/candidate-batch.md'), 'utf8');
  const qwenSpec = readFileSync(join(SKILLS_ROOT, 'ops-topic/references/qwen-topic-spec.md'), 'utf8');
  const coldStart = readFileSync(
    join(SKILLS_ROOT, 'ops-direction/references/cold-start.md'),
    'utf8',
  );
  const directionSkill = readFileSync(join(SKILLS_ROOT, 'ops-direction/SKILL.md'), 'utf8');
  const produce = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
  const formats = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/content-formats.md'), 'utf8');
  const claude = readSinoClaude();
  const opsRules = readOpsRules();

  const SLUGS = [
    'oral_explainer',
    'review_compare',
    'avoid_pitfalls',
    'tutorial',
    'news_explainer',
    'drama_skit',
    'product_seeding',
    'list_roundup',
    'vlog_story',
    'qa_opinion',
  ] as const;

  it('体裁 slug 词表三处同源：ops.ts / direction-check.mjs / content-formats.md', () => {
    for (const slug of SLUGS) {
      expect(opsShared).toContain(`'${slug}'`);
      expect(check).toContain(`'${slug}'`);
      expect(formats).toContain(`\`${slug}\``);
    }
    expect(opsShared).toContain('export const OPS_CONTENT_TYPES');
    expect(check).toContain('const CONTENT_TYPE_SLUGS');
  });

  it('direction-check.mjs 有 --genres 体裁闸：active 方向配了 contentTypes 就逐条强制', () => {
    expect(check).toContain("--genres");
    expect(check).toContain("genres.length !== candidates.length");
    expect(check).toContain('非法体裁 slug');
    expect(check).toContain('不在本平台方向体裁偏好');
    // 候选结果逐条带 contentType
    expect(check).toContain('contentType: genres[index] ?? null');
    // stdout 暴露 contentTypes 供调用方核对
    expect(check).toContain('contentTypes: preferred');
  });

  it('ops-topic：候选过体裁偏好闸，--genre Agent 新建必填，与 hit --content-type 区分', () => {
    expect(topic).toContain('体裁偏好闸（G183）');
    expect(topic).toContain('--genres oral_explainer,review_compare');
    expect(topic).toContain('--genre oral_explainer');
    expect(topic).toContain('Agent 新建必填');
    expect(topic).toContain('跟 `hit --content-type`');
    expect(topic).toContain('体裁 ≠ 形态');
    // candidate-batch 顺序句：G171 原子串保留，G183 追加在后面
    expect(batch).toContain('方向匹配闸门（G171，`direction-check.mjs`');
    expect(batch).toContain('体裁偏好闸（G183');
    expect(batch).toContain('direction.contentTypes');
  });

  it('冷启动判据与增量冷启动都含 contentTypes，写回用 --content-types', () => {
    expect(coldStart).toContain('并且 `contentTypes`（体裁偏好）是非空数组（1–4 个 slug，G183）');
    expect(coldStart).toContain('逐平台体裁偏好 grilling（G183');
    expect(coldStart).toContain('--content-types');
    expect(coldStart).toContain('存量已 `active` 但缺 `contentTypes`');
    expect(coldStart).toContain('体裁偏好唯一权威是台账 `direction.contentTypes`');
  });

  it('ops-direction SKILL 写清三概念分离与 slug 词表', () => {
    expect(directionSkill).toContain('内容类型偏好（体裁 `contentTypes`）');
    expect(directionSkill).toContain('逐平台 grilling 体裁偏好（G183）');
    expect(directionSkill).toContain('三个概念别混');
    expect(directionSkill).toContain('"contentTypes": ["review_compare", "avoid_pitfalls"]');
  });

  it('ops-produce 按体裁选骨架：硬门冲突就停，不回填老选题', () => {
    expect(produce).toContain('体裁骨架：先看 `topic.contentType`，再选结构（G183）');
    expect(produce).toContain('硬门：体裁与已定 `form` 明显冲突就停');
    expect(produce).toContain('不回填台账');
    expect(produce).toContain('「体裁 → 结构骨架权威表」');
  });

  it('content-formats 是体裁 → 骨架权威表，写了方法论来源', () => {
    expect(formats).toContain('## 体裁 → 结构骨架权威表（G183）');
    expect(formats).toContain('**方法论来源**：用户拍板（2026-12-28）');
    expect(formats).toContain('src/shared/ops.ts::OPS_CONTENT_TYPES');
    expect(formats).toContain('| `oral_explainer` | 口播讲解 |');
    expect(formats).toContain('| `review_compare` | 测评对比 |');
  });

  it('自动加载层 / OPS 红线 / 千问规范 / 手册命令表都带上 G183', () => {
    expect(claude).toContain('体裁偏好 `contentTypes`');
    expect(claude).toContain('--content-types');
    expect(claude).toContain('--genre` 体裁');
    expect(opsRules).toContain('## 体裁偏好（G183）');
    expect(opsRules).toContain('Agent 新建选题必传 `--genre <slug>`');
    expect(qwenSpec).toContain('体裁偏好（G183）');
    expect(qwenSpec).toContain('"contentType": "oral_explainer"');
    expect(opsRules).toContain('方向定稿与选题体裁（G183）');
  });
});

describe('G184 运营面板账号页登录完可进入开工默认设置（2026-12-28）', () => {
  const opsShared = readFileSync(join(process.cwd(), 'src/shared/ops.ts'), 'utf8');
  const opsStore = readFileSync(join(process.cwd(), 'src-tauri/src/ops_store.rs'), 'utf8');
  const cli = readFileSync(join(process.cwd(), 'src/cli/hamuna.ts'), 'utf8');
  const cliRef = readFileSync(
    join(process.cwd(), 'agent-templates/sino/.claude/sino-cli-reference.md'),
    'utf8',
  );
  const produce = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
  const cliSkill = readFileSync(join(process.cwd(), 'bundled-skills/hamuna-cli/SKILL.md'), 'utf8');
  const accountsTsx = readFileSync(
    join(process.cwd(), 'src/renderer/components/ops/OpsAccounts.tsx'),
    'utf8',
  );

  it('账号台账五字段在 TS / Rust / CLI / 文档同源，且 CLI flag 用 camelCase 查 key', () => {
    for (const key of [
      'defaultForm',
      'defaultAspect',
      'defaultDurationSec',
      'defaultMaxImages',
      'defaultWordCount',
    ]) {
      expect(opsShared).toContain(`${key}?:`);
      expect(cli).toContain(`field: '${key}', flag: '${key}'`);
    }
    for (const field of [
      'default_form',
      'default_aspect',
      'default_duration_sec',
      'default_max_images',
      'default_word_count',
    ]) {
      expect(opsStore).toContain(`pub ${field}:`);
    }
    expect(opsStore).toContain('fn validate_account_defaults(');
    expect(opsStore).toContain('OpsContentForm::ImageOnly');
  });

  it('只有 loginState === success 给设置入口；CLI 速查与 produce skill 写明仅预填非授权', () => {
    expect(accountsTsx).toContain("state === 'success'");
    expect(cliRef).toContain('--default-form');
    expect(cliRef).toContain('--default-duration-sec');
    expect(cliRef).toContain('--default-max-images');
    expect(cliRef).toContain('--default-word-count');
    expect(produce).toContain('账号开工默认只是预填（G184）');
    expect(produce).toContain('defaultDurationSec');
    expect(cliSkill).toContain('--default-duration-sec');
    expect(cliSkill).toContain('不是授权凭据 `form`');
  });
});

describe('G189 用户另开新工作先 AskUserQuestion：继续上一轮还是废掉上一轮开新轮（2026-12-30）', () => {
  const claude = readSinoClaude();
  const pipeline = readFileSync(join(SKILLS_ROOT, 'ops-pipeline/SKILL.md'), 'utf8');
  const opsRule = readFileSync(join(SKILLS_ROOT, '../rules/05-OPS.md'), 'utf8');

  it('CLAUDE.md 会话开始第 1 步与会话开头先问规则都写入 G189', () => {
    expect(claude).toContain('G189');
    expect(claude).toContain('先问人：继续上一轮还是废掉上一轮开新轮（G189）');
    expect(claude).toContain('「废掉上一轮，开新工作」');
    expect(claude).toContain('「继续上一轮」');
    expect(claude).toContain('上一轮没做完的选题怎么办');
    expect(claude).toContain('--status dropped');
    expect(claude).toContain('不是 `ops remove run`');
    expect(claude).toContain('先看最近一轮');
    expect(claude).toContain('不要顺着台账捡旧活');
  });

  it('ops-pipeline 把「用户要另开新工作」列为第三行分支，且不被 P2 旧选题带回', () => {
    expect(pipeline).toContain('用户要另开新工作，有人在（G189）');
    expect(pipeline).toContain('不要等走到 `ops add run` 才看上一轮');
    expect(pipeline).toContain('AskUserQuestion');
    expect(pipeline).toContain('不要被 P2 的旧 `planned` 选题带回旧活');
    expect(pipeline).toContain('--conclusion "作废：用户决定另开新工作"');
    expect(pipeline).toContain('再把「；由 <新轮 id> 接替」补进旧轮 `conclusion`');
  });

  it('05-OPS.md 自动加载层有 G189 出口，且无人值守从不新开 run', () => {
    expect(opsRule).toContain('## 另开新工作先问人（G189）');
    expect(opsRule).toContain('「废掉上一轮，开新工作」（推荐）');
    expect(opsRule).toContain('无人值守从不新开 run');
  });
});

describe('G191 video_clip / video_oral 按体裁（topic.contentType）路由画风、画面语言与声音（2026-12-30）', () => {
  const channels = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/generation-channels.md'), 'utf8');
  const oralDoc = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/oral-explainer.md'), 'utf8');
  const produce = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');

  it('generation-channels §0.3 有体裁路由表（8 体裁 → 语法 / theme / 主角）与材料路由表', () => {
    expect(channels).toContain('**先按体裁定画面语言（`topic.contentType`）**');
    for (const genre of [
      '`oral_explainer` 口播讲解',
      '`avoid_pitfalls` 避坑清单',
      '`tutorial` 干货教程',
      '`news_explainer` 热点解读',
      '`vlog_story` 日常纪实',
      '`list_roundup` 盘点合集',
      '`qa_opinion` 观点问答',
      '`review_compare` 测评对比',
    ]) {
      expect(channels).toContain(genre);
    }
    for (const theme of ['`navy`', '`paper`', '`poster`', '`snow`', '`wood`', '`bauhaus`']) {
      expect(channels).toContain(theme);
    }
    expect(channels).toContain('**再看手里有什么（材料优先于题材）**');
    expect(channels).toContain('`drama_skit` / `product_seeding` 是商业体裁，走 `video_aigc`');
    expect(channels).toContain('一张真产品画面都没有 → 停下报人');
  });

  it('generation-channels §0.3 有混用与统一硬规则（一套 theme / 最多 2 种语法 / 一格节奏）', () => {
    expect(channels).toContain('**一片最多 2 种语法，一套 `theme` 色板管到最后一帧**');
    expect(channels).toContain('**一格一句、口播单句 ≤40 字、一格 4–5 秒、最长 6 秒**');
    expect(channels).toContain('开头 3 秒给具体画面');
    expect(channels).toContain('文字主导的镜头 ≤30%');
    expect(channels).toContain('不许每镜匀速慢推');
  });

  it('oral-explainer §2.2 有体裁表（房间 / 场景族 / 她 vs 证据 / bgmMood）', () => {
    expect(oralDoc).toContain('### 2.2 按体裁定画面与声音（`topic.contentType`）');
    expect(oralDoc).toContain('| `oral_explainer` 口播讲解 |');
    expect(oralDoc).toContain('| `news_explainer` 热点解读 |');
    expect(oralDoc).toContain('| `tutorial` 干货教程 |');
    expect(oralDoc).toContain('| `avoid_pitfalls` 避坑清单 |');
    expect(oralDoc).toContain('| `list_roundup` 盘点合集 |');
    expect(oralDoc).toContain('| `qa_opinion` 观点问答 |');
    expect(oralDoc).toContain('| `vlog_story` 日常纪实 |');
    expect(oralDoc).toContain('| `review_compare` 测评对比 |');
    expect(oralDoc).toContain('**竖屏（9:16，vpro）按体裁选组件**');
    expect(oralDoc).toContain('vp-words');
    expect(oralDoc).toContain('vp-newspile');
    expect(oralDoc).toContain('vp-versus');
    expect(oralDoc).toContain('开头 4 秒只做一件事');
    expect(oralDoc).toContain('撞击全片 ≤2–3 次');
    expect(oralDoc).toContain("照 §2.2 体裁表");
    expect(oralDoc).not.toContain('财经 / 算账 / 商业机制 → 书房或私人办公室');
  });

  it('ops-produce SKILL 把 contentType 路由写进体裁骨架与两步 brief', () => {
    expect(produce).toContain('体裁不只定文字骨架，也定画面语言（G191）');
    expect(produce).toContain('先读 `topic.contentType`（老选题按 `angle` / `note` 推）查 §0.3「按体裁定画面语言」表');
    expect(produce).toContain('查 `oral-explainer.md` §2.2 体裁表定**场景锚点**');
  });
});


describe('G192 移植 AI-Coding-Video 为 video_clip 第二引擎 + 按选题自动匹配风格（2026-12-30）', () => {
  const channels = readFileSync(join(SKILLS_ROOT, 'ops-produce/references/generation-channels.md'), 'utf8');
  const produce = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
  const claude = readFileSync(join(process.cwd(), 'agent-templates/sino/CLAUDE.md'), 'utf8');
  const skillDir = join(SKILLS_ROOT, 'ai-coding-video');
  const matcher = join(SKILLS_ROOT, 'ops-produce/references/match-video-style.mjs');

  it('ai-coding-video skill 整包在模板里（SKILL.md / data / tools / LICENSE / VERSION）', () => {
    expect(existsSync(join(skillDir, 'SKILL.md'))).toBe(true);
    expect(existsSync(join(skillDir, 'LICENSE'))).toBe(true);
    expect(readFileSync(join(skillDir, 'VERSION'), 'utf8').trim()).toBe('0.53.0');
    expect(existsSync(join(skillDir, 'data/styles.json'))).toBe(true);
    expect(existsSync(join(skillDir, 'data/by-use.json'))).toBe(true);
    expect(existsSync(join(skillDir, 'data/by-material.json'))).toBe(true);
    expect(existsSync(join(skillDir, 'samples/tools/voice.py'))).toBe(true);
    expect(existsSync(join(skillDir, 'samples/tools/film.py'))).toBe(true);
    expect(existsSync(join(skillDir, 'samples/tools/adapters/kokoro.py'))).toBe(true);
    expect(existsSync(join(skillDir, 'samples/lib/synth.py'))).toBe(true);
    expect(existsSync(matcher)).toBe(true);
  });

  it('generation-channels §0.5 描述 ai-coding-video 引擎（匹配脚本 / Kokoro / film.py / 不 npm i / 不混用）', () => {
    expect(channels).toContain('### 0.5 video_clip 第二引擎：ai-coding-video（G192）');
    expect(channels).toContain('match-video-style.mjs');
    expect(channels).toContain('**一支片只走一个引擎，不混用**');
    expect(channels).toContain('samples/tools/adapters/kokoro.py');
    expect(channels).toContain('tools/film.py ../videos/<短名> --typical');
    expect(channels).toContain('tools/film.py ../videos/<短名> all -j 2');
    expect(channels).toContain('tools/film.py ../videos/<短名> --join');
    expect(channels).toContain('不 pip install、不 npm i');
    expect(channels).toContain('整片零积分');
    expect(channels).toContain('drama_skit` / `product_seeding` 退出 3');
    expect(channels).toContain('ai-coding-video（随模板带的 skill）');
  });

  it('ops-produce SKILL 的 video_clip 按匹配脚本结果分引擎出片', () => {
    expect(produce).toContain('match-video-style.mjs --topic <topic.json> --id <topicId>');
    expect(produce).toContain("engine: 'ai-coding-video'");
    expect(produce).toContain("engine: 'huashu'");
    expect(produce).toContain('film.py all -j 2');
    expect(produce).toContain('一支片只走一个引擎，不混用');
    expect(produce).toContain('`engine`（`\'ai-coding-video\'` | `\'huashu\'`');
  });

  it('sino CLAUDE.md 登记 ai-coding-video skill 与通道说明', () => {
    expect(claude).toContain('ai-coding-video/');
    expect(claude).toContain('match-video-style.mjs');
  });
});
