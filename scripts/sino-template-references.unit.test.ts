import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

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
// 上游目前有八个：Easel（运营方法论的大头）、Beav（内容制作 / 蹭热点：封面与分镜导演、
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

  it('出处指向已登记的上游（Easel / Beav / MatrixMedia / rea-video / blogger-distiller / 用户沉淀 / marketing-ad-skill / script-writing-studio）—— 搬的是哪本经，得写在脸上', () => {
    for (const file of referenceFiles()) {
      const line = provenanceLine(file);
      expect(line, file).not.toBeNull();
      expect(line, file).toMatch(/Easel|Beav|MatrixMedia|rea-video|blogger-distiller|用户沉淀|marketing-ad-skill|script-writing-studio|video-storyboard/);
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
      'ops-signal/references/hot-riding.md',
      'ops-signal/references/hotlist-sources.md',
      'ops-topic/references/candidate-batch.md',
      'ops-produce/references/visual-director.md',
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
      'script-writing-studio/references/07-post-music-sound-design.md',
      'ops-produce/references/wechat-mp-article.md',
      'ops-publish/references/wechat-mp-publish.md',
      'ops-benchmark-analysis/references/wechat-style-distill.md',
      'ops-benchmark-analysis/references/video-template.md',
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
    const rules = readFileSync(join(process.cwd(), 'agent-templates/sino/.claude/rules/05-OPS.md'), 'utf8');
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
      ['CLAUDE.md', readFileSync(join(root, 'CLAUDE.md'), 'utf8')],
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
    expect(body).toMatch(/15 秒/);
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
    // 评论文字不进这一层 —— 它只有获客 / 需求两种用途。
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
    // 需求**线索**只有一个来源：观众在我们自己作品下面说的话。对标号作品的评论区
    // 只用来找意向客户（`origin: benchmark`，存 3 天），不能拿它当题材需求 ——
    // 那是别人的受众在别人的选题下说的话。
    // 2026-12-09 起需求**验证**另走一条路（目标平台之外的公开检索），两者不许合并。
    expect(body).toMatch(/需求线索只从观众在自己作品下面说的话里出/);
    expect(body).toMatch(/需求\*\*验证\*\*/);
  });

  it('选题先归并低相关方向，再逐方向搜痛点', () => {
    // 2026-12-09 定稿的顺序：热点 + 对标 → 2–3 个低相关方向 → 每个方向单独搜痛点 →
    // 评分 → top1。颠倒成「先列题目再补需求证据」时，搜索只会变成替已选题写的辩护词。
    const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
    expect(topic).toMatch(/热点简报 \+ 对标 → 归并出 2–3 个低相关方向 → 每个方向单独做痛点搜索 → 打分 → 选出 top 1/);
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
    // (b) 自我批判：三条候选不是全推给用户。
    expect(topic).toMatch(/自我批判/);
    expect(topic).toMatch(/默认只推 1 条/);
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
    // 2026-12-09 起硬门是四道：第 1 道「需求」（H9）。关联度仍不许占一行 ——
    // 需求门问的是「有没有证据证明有人在等」，和「这条热点跟我们像不像」不是一回事。
    const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
    expect(topic).toMatch(/四道硬门/);
    expect(topic).not.toMatch(/三道硬门/);
    expect(topic).toMatch(/需求门：先证明有人在等这条内容/);
    expect(topic).toMatch(/证据不取自目标发布平台/);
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
    const body = readFileSync(join(process.cwd(), 'agent-templates/sino/CLAUDE.md'), 'utf8');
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
    const ops = readFileSync(join(process.cwd(), 'agent-templates/sino/.claude/rules/05-OPS.md'), 'utf8');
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
    // 带货 / 种草：先拿产品资料，再做特点—场景—痛点映射与融合说明。
    expect(workflow).toContain('必须要求用户提供产品资料或产品图');
    expect(workflow).toContain('产品特点—场景—痛点映射');
    expect(workflow).toContain('产品卖点与剧情融合说明');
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

  it('分镜前读默认视频模型能力：能力门归 ops-produce，script-writing-studio 不调付费生成', () => {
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
    expect(workflow).toContain('aspectRatio');
    expect(workflow).toContain('formAspect');
    expect(workflow).toContain('图 N：<角色>');
    expect(workflow).toContain('不调用付费生成');
    expect(workflow).toContain('对白总字数「目标时长秒数 × 6 字/秒」是');
    // 带货 / 种草单集：先要产品资料，6 字/秒口径，高密度对白，3 秒强钩子。
    for (const token of [
      '带货 / 种草单集',
      '先要产品资料再设计',
      '高密度对白',
      '开头 3 秒（约 18 字，按 6 字/秒）必须有反常识、反套路强钩子',
      '商品优势先行',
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

  it('带货片先分析商品优势再调 skill —— 卖点必须长在剧情和场景里', () => {
    const produce = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(produce).toContain('商品优势先行');
    expect(produce).toContain('FAB');
    expect(produce).toContain('copy-frameworks.md');
    expect(produce).toContain('brief-');
    expect(produce).toMatch(/停下来问人|停下问人/);
    expect(produce).toMatch(/无人值守/);
    expect(produce).toContain('缺卖点事实来源');
    expect(produce).toContain('memory/YYYY-MM-DD.md');
    expect(produce).toContain('每个卖点变成剧情 / 场景里的一个具体元素');
    // FAB 的定义不许被抄进模板 —— 判据只有一份。
    expect(produce).not.toMatch(/Feature 特性/);
    expect(produce).not.toMatch(/Benefit 利益/);
    // 顺序：商品优势先行在必调 skill 之前。
    expect(produce.indexOf('商品优势先行')).toBeLessThan(produce.indexOf('必须调用'));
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
    // 到上限后的三个兜底选项，缺一个 Agent 就会自己发明第四个（通常是"降级发布"）。
    for (const escape of ['放弃这条选题', '换形态做', '人工改写后重跑']) {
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
    // 不许自己降级形态：用户以为拿到视频、实际拿到图文，比直接失败更坏。
    expect(channels).toMatch(/降级只能由人决定/);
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
    expect(channels).not.toMatch(/mcp__multimedia-creator__/);
    expect(channels).not.toMatch(/agnes25_/);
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
    const claude = readFileSync(join(process.cwd(), 'agent-templates/sino/CLAUDE.md'), 'utf8');
    expect(claude).not.toMatch(/回落到会话里的 `mcp__\*` 生成工具/);
    expect(claude).toMatch(/通道先看形态，视频再按商业性分/);
    // 它只出视频 —— 少了这条，Agent 会拿「非商业」当理由把图文也塞给它。
    expect(claude).toMatch(/它只出视频/);

    // 生图也扣积分 —— 旧口径「图文一分钱不花在生成上」会让 Agent 不看余额就开做。
    const rules = readFileSync(join(SKILLS_ROOT, '../rules/05-OPS.md'), 'utf8');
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
    expect(channels).toMatch(/hamuna media concat/);
    expect(channels).toMatch(/宽高比必须一致/);
    expect(channels).toMatch(/音轨必须全有或全无/);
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

    const rules = readFileSync(join(process.cwd(), 'agent-templates/sino/.claude/rules/05-OPS.md'), 'utf8');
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
    // 路由表里五个 form 都在。
    expect(channels).toMatch(/`image_text` \/ `image_only`/);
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

  it('图文版式自己定：内部三个范式，只渲染选中的那个', () => {
    // 同一个失败模式换了一层：图文的三方向门原版要把三个范式的封面并排给用户挑，
    // 无人值守时照样卡在制作前。视频那层已经改成自选（§0.3），图文留在原地就等于
    // 一半的产出还得等人。
    //
    // 三个候选不能省：huashu-design 的核心纪律是「三个不同范式的骨架」，只出一个
    // 方案就会滑回 AI 模板味。省的是并排图和等待，不是候选本身。
    const channels = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/references/generation-channels.md'),
      'utf8',
    );
    expect(channels).toMatch(/\*\*三个方向在内部走完，不给人选。\*\*/);
    expect(channels).toMatch(/候选必须落在不同气质/);
    expect(channels).toMatch(/选题 → 范式（不问人）/);
    // 表里八个首选范式必须和 design-styles.md 逐字一致 —— 写错名字等于指空气，
    // 而 Agent 会照着这个名字去 HTML 里编一个不存在的版式。
    const styles = readFileSync(
      join(process.cwd(), 'bundled-skills/huashu-design/references/design-styles.md'),
      'utf8',
    );
    for (const name of [
      '标本志 Specimen Journal',
      '贴纸本 Product Notebook',
      '索引 Index Ink',
      '长卷 Panorama Strip',
      '日报 Daily Paper',
      '集换卡 Trading Cards',
      '留白 Blank & Vertical',
      '信息图 Area Infographic',
    ]) {
      expect(channels, name).toContain(name);
      expect(styles, name).toContain(name);
    }
    // 同分兜底借的是 huashu 的秒数轮盘，不是自己发明的抽签。
    expect(channels).toMatch(/date \+%S/);
    expect(channels).toMatch(/秒数轮盘/);
    // 理由要落到 plan 里，否则下一轮看不到为什么选它。
    expect(channels).toMatch(/写进 plan 的 `paradigm`/);

    const skill = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(skill).toMatch(/三个方向在内部想完、自己挑一个/);
    expect(skill).not.toMatch(/按设计三方向门先出三个方向给人选/);
    expect(skill).toMatch(/`paradigm`/);
  });

  it('封面文字 huashu-design HTML 叠字：底图无字，文字不进模型', () => {
    // 图片模型写中文几乎必然出错（错字、缺笔画、糊成一团），而且一次付费生成改不了。
    // 所以文字不进模型：底图 prompt 明确禁止文字，文字用 huashu-design 写 HTML 浮在底图上。
    //
    // 这条契约有两个失败形状，都静默：
    // (a) 底图 prompt 没写「不要出现任何文字」→ 模型画了字，又叠一层字，封面作废。
    // (b) 只写「文字本地合成」不指明 HTML 设计 → 又退回模型画字或固定模板压字。
    const channels = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/references/generation-channels.md'),
      'utf8',
    );
    expect(channels).toMatch(/### 3\.8 封面文字：huashu-design HTML 叠字，不进模型/);
    expect(channels).toMatch(/画面中不要出现任何文字、字母、数字、水印、logo/);
    expect(channels).toMatch(/huashu-design/);
    expect(channels).toMatch(/xhs_render\.mjs/);
    // 底图留着，换文案重排 HTML 不花第二次积分 —— 这是本地合成的收益，没写就没人这么做。
    expect(channels).toMatch(/cover-base\.png/);

    // 视觉导演那一节要给同一套做法，不然两个文件各说一套。
    const director = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/references/visual-director.md'),
      'utf8',
    );
    expect(director).toMatch(/先按风格选通道，文字不进模型/);
    expect(director).toMatch(/huashu-design` skill 写 HTML 浮在底图上/);
    expect(director).toMatch(/xhs_render\.mjs/);

    // cover-text.mjs 仍保留为无 huashu-design 时的兜底，且不写死 px。
    const scriptPath = join(SKILLS_ROOT, 'ops-produce/references/cover-text.mjs');
    expect(existsSync(scriptPath)).toBe(true);
    const script = readFileSync(scriptPath, 'utf8');
    expect(script).toMatch(/shortSide \* 0\.065/);
    // 描边跟字色同色、只是把字形撑粗 —— 这正是 `isLightColor` 在判的东西。
    expect(script).toMatch(/isLightColor/);
  });

  it('图文走 huashu-design 排版出图，不出「正常 AI 图」', () => {
    // 需求原话：「图文不要出正常图，有设计感的多图拼接+文字」。
    //
    // 交付物是有版式的多图卡片，不是几张 AI 生成的漂亮照片。写反了会静默变成
    // 「每张图扣一次积分、做出一堆一眼 AI 的东西」，而台账上看起来是正常产物。
    const channels = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/references/generation-channels.md'),
      'utf8',
    );
    // 通道表里 image_text / image_only 这一行必须指向 huashu-design，不是媒体中心。
    expect(channels).toMatch(/`image_text` \/ `image_only` \| \*\*huashu-design HTML 排版/);
    expect(channels).toMatch(/### 3\.9 图文：huashu-design 排版出图/);
    // 渲染器落点，且是随包 skill 里的那个 —— 写别的路径等于指空气。
    expect(channels).toMatch(/\$HOME\/\.hamuna\/skills\/huashu-design/);
    expect(channels).toMatch(/scripts\/xhs_render\.mjs/);
    // 画布必须由 formAspect 定，三档都要出现（huashu 默认 1242×1660 是 3:4，
    // 和小红书以外的画幅都对不上，写死就会出一批比例错的图）。
    for (const dim of ['1080px × 1920px', '1080px × 1080px', '1920px × 1080px']) {
      expect(channels, dim).toContain(dim);
    }
    // AI 生图限制（2026-12-17 按封面通道规则改）：只走实拍风格 / 有参考图就带 /
    // 画面里不能有字；其他风格走 huashu-design HTML 设计，不走 AIGC 底图。
    expect(channels).toMatch(/只走实拍风格/);
    expect(channels).toMatch(/有参考图就带/);
    expect(channels).toMatch(/画面里不能有字/);
    expect(channels).toMatch(/实拍风格 \+ 本地确实没有可用真实物料/);
    expect(channels).toMatch(/其他风格.*huashu-design.*不走 AIGC 底图/);
    expect(channels).toMatch(/不许把生成画面说成实拍/);
    // 需要真实视频时必须给拍摄方法，而不是硬做图文。
    expect(channels).toMatch(/给出拍摄方法/);
    // 跑不了的 py 脚本要点名，否则 Agent 会照着 SKILL.md 去调 polish.py 然后卡住。
    expect(channels).toMatch(/polish\.py shot/);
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
    const publish = readFileSync(join(SKILLS_ROOT, 'ops-publish/SKILL.md'), 'utf8');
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
    // 完整性关必须把 BGM 列进去，否则前面写了也只是一段散文。
    expect(publish).toMatch(/一、完整性[\s\S]{0,160}背景音乐/);
  });

  it('关联热点必搜一次：搜到 top3 就挂，搜不到就放弃 —— 不许跳过，也不许硬蹭', () => {
    // 用户原话（2026-12-10）：「发布也要加入热点词」「先根据内容搜索，找到 top3 的，
    // 如果没有则放弃」。
    //
    // 两条相反的失败方式都要挡住：① 完全跳过这一步（写成「可选 / 默认不填」）；
    // ② 为了多一个曝光入口，从全榜里挑一个热度高但无关的词 —— 会被推给不相关人群，
    // 完播率比不关联更差。
    const publish = readFileSync(join(SKILLS_ROOT, 'ops-publish/SKILL.md'), 'utf8');
    expect(publish).toMatch(/每条发布都要走一遍/);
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
    expect(bench).toMatch(/--min-followers 100000/);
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
    expect(launch).toMatch(/10–100 万/);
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

    const rootClaude = readFileSync(join(process.cwd(), 'agent-templates/sino/CLAUDE.md'), 'utf8');
    expect(rootClaude).toMatch(/搜索对标账号必须用 `bench-find`/);
    expect(rootClaude).toMatch(/目前只支持抖音/);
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
    const ops = readFileSync(join(process.cwd(), 'agent-templates/sino/.claude/rules/05-OPS.md'), 'utf8');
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

  it('七维只做体检，排序归综合分 —— 两套口径不许再各说各的', () => {
    // 曾经 SKILL.md 写「过门 → 打分排序」，而七维「不设总分阈值」，等于宣布了
    // 一个不存在的排序器；真正能排序的只有综合分（candidate-batch.md 第五节）。
    // Agent 照着读时，两边给出不同的第一名，谁也不报错。
    const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
    expect(topic).toMatch(/七维是体检，不是排序器/);
    // 顺序句里「排序」必须紧跟综合分，不许再是裸的「打分排序」。
    expect(topic).not.toMatch(/剩下的打分排序/);

    const batch = readFileSync(
      join(SKILLS_ROOT, 'ops-topic/references/candidate-batch.md'),
      'utf8',
    );
    expect(batch).toMatch(/排序只用综合分，七维不参与/);
    // 顺序句也要同口径 —— 只改 SKILL.md 那句，reference 里还留着「剩下的打分排序」，
    // 就是同一份文档里两个顺序。
    expect(batch).not.toMatch(/剩下的打分排序/);
    // 排序表的列：`短板` 在，`七维` 作为一列不在。上一版那列「七维 68」
    // 放在排序表里，读起来像它在参与排名。
    expect(batch).toMatch(/\| 短板 \|/);
    expect(batch).not.toMatch(/\| 七维 \|/);
    // 并列时不编 tiebreak —— 编出来的理由和真判据分不开。
    expect(batch).toMatch(/综合分并列时不硬排/);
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

  it('Beav 的五个方法与 SKILL.md 的五类不是一一映射', () => {
    // 两张清单都自称「五个来源」，但 SKILL.md 有「对标拆解」「时令」，reference 有
    // 「知识延伸」「撞题」。不写明边界，Agent 按哪份执行取决于它先读了哪个文件。
    const batch = readFileSync(
      join(SKILLS_ROOT, 'ops-topic/references/candidate-batch.md'),
      'utf8',
    );
    expect(batch).toMatch(/不是 `SKILL\.md`「五类候选」那份清单的翻译/);
    expect(batch).toMatch(/`collision`（撞题）是跨源操作/);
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
    expect(review).toMatch(/按互动量取爆款 top N|爆款 top N/);
    // 排序依据是相对倍数（同号 30 天中位数做分母），不是跨账号比绝对值。
    // 分母窗口是设置里的 `windowDays`（默认 30），不再写死。
    expect(review).toMatch(/倍数 = 这条的互动量 ÷ 该号最近 windowDays 天/);
    // 「约数可以算倍数，但必须标口径」—— 不标的话下一轮会当精确结论继承。
    const analysis = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/SKILL.md'), 'utf8');
    expect(analysis).toMatch(/约数可以算倍数，但不许跨账号比绝对值/);
    expect(analysis).toMatch(/按约数估算/);
    // 「读 5 条」与「台账最多 3 条」是两个刻度，不许被人合并成一个。
    expect(analysis).toMatch(/读 5 条的评论区是为了捞线索，进台账的选题仍最多 3 条/);
  });

  it('评论只读来判需求 / 获客，不做内容拆解 —— 两类用语落两个集合', () => {
    // 模板里曾经有两种互斥说法：`ops-benchmark-analysis` 写「评论区不读，那是别人的数据」，
    // 而 `ops-review` 写「可以读来找意向客户」。真正的问题不是「读不读」，而是
    // **用途被写成了同一件事**。现在统一成两种用途：
    //   - 内容拆解（什么内容会爆）只用互动**数**
    //   - 获客（谁想买）与判需求（想看什么）只用评论**文字**
    //   - 两边落点分别是 `rules` / `topics` 和 `clues`，不许混
    //
    // 2026-12-09 用户要求把「需求」也沉淀成选题来源。如果有人把这里改回
    // 「唯一用途是找意向客户」，需求线索那条链会被静默关掉，这里就会红。
    const analysis = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/SKILL.md'), 'utf8');
    expect(analysis).toMatch(/评论区的文字不进这一节的结论/);
    expect(analysis).toMatch(/评论区文字可以做两件事：找意向客户、找内容需求/);
    expect(analysis).toMatch(/需求不是客户/);
    expect(analysis).toMatch(/不许拿这些线索反推/);

    const dataCollection = readFileSync(
      join(SKILLS_ROOT, 'ops-benchmark-analysis/references/data-collection.md'),
      'utf8',
    );
    expect(dataCollection).toMatch(/只读来判需求 \/ 获客，不做内容拆解/);
    expect(dataCollection).toMatch(/两类用语落在不同集合，不能混/);
    expect(dataCollection).toMatch(/需求线索被采纳就落成 `topic`/);

    const viral = readFileSync(
      join(SKILLS_ROOT, 'ops-benchmark-analysis/references/viral-patterns.md'),
      'utf8',
    );
    expect(viral).toMatch(/评论正文不参与内容拆解/);
    expect(viral).toMatch(/只用来找意向客户 \/ 内容需求/);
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
    const ops = readFileSync(
      join(process.cwd(), 'agent-templates/sino/.claude/rules/05-OPS.md'),
      'utf8',
    );
    expect(ops).toMatch(/唯一例外是自己账号刚发布的那一条/);
    expect(ops).toMatch(/别人的内容永远不点赞不收藏/);

    const claude = readFileSync(join(process.cwd(), 'agent-templates/sino/CLAUDE.md'), 'utf8');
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
    expect(skill).toMatch(/脚本过两道门：合规关 \+ 去 AI 味门/);
    // 无人值守不是跳过门，是把确认人从「人」换成「门」——这两句一起才算完整规则。
    expect(skill).toMatch(/无人值守/);
    expect(skill).toMatch(/这不是跳过门，是把确认人从「人」换成「门」/);
    expect(skill).toMatch(/自审通过、依据哪几条/);
  });

  it('去 AI 味是真的调用 shuorenhua，保真层只做验收 —— 词表是候选', () => {
    // 用户原话（2026-12-09）：「整合 shuorenhua 这个 skill 去内容脚本 AI 味」，
    // 随后收紧：「要真的调用 shuorenhua skill 优化内容文案，包括最终 publish 上传的
    // 标题和正文部分」。
    //
    // 第一版把 shuorenhua 的保真判据抄进 ai-flavor-gate.md 就收手了 —— 那不是调用，
    // 是「我眼中的 shuorenhua」。读 SKILL.md 记住几条原则再自己改，和开一个 agent 真的
    // 跑一遍，产出会越差越远。缺口就在「没有一句写着去开 agent」。
    //
    // 同时钉住发布侧：上传的标题 / 正文只能取自 copy.md（过完 shuorenhua 的那份），
    // 不在这里再写一遍 —— 否则台上传的和本地记的是两段字，复盘读不到平台上的原文。
    const gate = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/references/ai-flavor-gate.md'),
      'utf8',
    );
    expect(gate).toMatch(/## 第一层：真的跑一遍 shuorenhua/);
    expect(gate).toMatch(/~\/.hamuna\/skills\/shuorenhua/);
    expect(gate).toMatch(/真的把 `shuorenhua` skill 跑一遍/);
    expect(gate).toMatch(/重新喂/);
    expect(gate).toMatch(/## 第二层：保真/);
    expect(gate).toMatch(/这一层是判据，词表是候选/);
    expect(gate).toMatch(/不许按词表机械替换/);

    const produce = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(produce).toMatch(/写完的第一件事是跑 `shuorenhua`/);

    // 选题是最早被人看见的字：标题进面板、角度定开头钩子。落库前先过同一道门。
    const topicSkill = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
    expect(topicSkill).toMatch(/## 标题和角度先过 shuorenhua，再落库/);
    expect(topicSkill).toMatch(/`~\/.hamuna\/skills\/shuorenhua`/);
    expect(produce).toMatch(/ops\/assets\/<assetId>\.copy\.md/);

    const publish = readFileSync(join(SKILLS_ROOT, 'ops-publish/SKILL.md'), 'utf8');
    expect(publish).toMatch(/ops\/assets\/<assetId>\.copy\.md/);
    expect(publish).toMatch(/作品标题、描述里的正文/);
    expect(publish).toMatch(/送 `shuorenhua` 的轮次/);

    const consistency = readFileSync(
      join(SKILLS_ROOT, 'ops-publish/references/copy-consistency.md'),
      'utf8',
    );
    expect(consistency).toMatch(/## 最终发布稿/);
    expect(consistency).toMatch(/没写「最终发布稿」节 = 没发过/);
    // 抖音标题框按字节计 —— 「一句话标题」按字数算没问题，进框就被截。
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
    // 线索（观众主动说）不等于需求验证，candidate-batch 里也要有一遍。
    const batch = readFileSync(
      join(SKILLS_ROOT, 'ops-topic/references/candidate-batch.md'),
      'utf8',
    );
    expect(batch).toMatch(/线索.*不是需求\*\*验证\*\*/);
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

    // 用户原话（2026-12-17）：「如果对标账号封面为实拍风格，但本地没有真实物料可以使用
    // AIGC 生图。如果是其他风格使用 huashu-design skill 使用 HTML 设计」。
    // 风格标记写在 rule 的 `画面：` 开头，produce 据此选通道，避免两套通道靠感觉挑。
    expect(doc).toMatch(/`画面：` 开头先标风格/);
    expect(doc).toMatch(/实拍风格/);
    expect(doc).toMatch(/设计风格/);
    expect(doc).toMatch(/实拍风格\+设计风格/);
    expect(doc).toMatch(/huashu-design/);
    expect(doc).toMatch(/xhs_render\.mjs/);
    expect(doc).toMatch(/AIGC 生图出\*\*无字底图\*\*/);
    // 用户原话（2026-12-17）：「AIGC不要直接生成文字（容易乱码），可以生成无文字图片
    // 作为背景，然后用huashu_design设计浮在上面的文字」。
    expect(doc).toMatch(/再用 `huashu-design` skill 写 HTML 把文字浮在底图上/);
    expect(produce).toMatch(/本地确实没有可用真实物料时，允许用 AIGC 生图补无字底图/);
    expect(produce).toMatch(/文字用 `huashu-design` skill 写 HTML 浮在底图上/);
    expect(produce).toMatch(/huashu-design` skill 写 HTML 设计封面/);
    expect(produce).toMatch(/不走 AIGC 底图/);
    const director = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/references/visual-director.md'),
      'utf8',
    );
    expect(director).toMatch(/实拍风格/);
    expect(director).toMatch(/AIGC 生图出无字底图/);
    expect(director).toMatch(/文字用 `huashu-design` skill 写 HTML 浮在底图上/);
    expect(director).toMatch(/huashu-design` skill 写 HTML 设计封面/);
    expect(director).toMatch(/不走 AIGC 底图/);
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
    const claude = readFileSync(join(process.cwd(), 'agent-templates/sino/CLAUDE.md'), 'utf8');
    expect(claude).toContain('开新轮之前先看上一条收没收尾');
  });

  it('作废是回写 conclusion，不是删 run', () => {
    // `ops remove run` 不校验引用：选题的 runId 会指向一个不存在的轮次，
    // 那条选题就从面板的轮次视图里消失，而台账本身看不出异常。
    const pipeline = readFileSync(join(SKILLS_ROOT, 'ops-pipeline/SKILL.md'), 'utf8');
    expect(pipeline).toContain('不要 `ops remove run`');
    expect(pipeline).toMatch(/--conclusion "作废/);
    expect(pipeline).toContain('面板轮次视图里空一块');

    const claude = readFileSync(join(process.cwd(), 'agent-templates/sino/CLAUDE.md'), 'utf8');
    expect(claude).toMatch(/不是 `ops remove run`/);
  });
});

describe('对标评论区的需求进选题', () => {
  // 用户 2026-12-09：「分析对标账号近期爆款内容下面的评论，分析评论中是否有需求，
  // 把需求也沉淀成新选题的参考项」。
  //
  // 这条改动的陷阱在于「用途」这句话散在五处（05-OPS 红线、sino CLAUDE.md、
  // ops-review、ops-benchmark-analysis 及其两个 reference）。只改一处，其余四处仍然
  // 写着「只有一种用途：找意向客户」，Agent 读到哪句就按哪句做，行为随读取顺序漂移。
  it('评论文字两种用途定义在 ops-review，别处引用不另立', () => {
    const review = readFileSync(join(SKILLS_ROOT, 'ops-review/SKILL.md'), 'utf8');
    expect(review).toContain('只有两种用法');
    expect(review).toContain('需求不是客户');
    // 保留原来的边界：不能拿留言反推爆款原因。
    expect(review).toContain('没有第三种用法');

    const analysis = readFileSync(join(SKILLS_ROOT, 'ops-benchmark-analysis/SKILL.md'), 'utf8');
    expect(analysis).toContain('评论区文字可以做两件事');
    expect(analysis).toContain('需求不是客户');
  });

  it('发布后自互动：从首页搜索进、看完、点赞收藏、留一条评论钩子', () => {
    // 用户 2026-12-10 拍板：入口必须是首页搜索（观众视角那一页），并且要留评论钩子。
    // 后台点封面跳的是个人主页，私密作品还不在里面 —— 那条路走不到点赞收藏。
    const publish = readFileSync(join(SKILLS_ROOT, 'ops-publish/SKILL.md'), 'utf8');
    expect(publish).toMatch(/唯一入口是平台首页的搜索框/);
    expect(publish).toMatch(/### 评论钩子/);
    expect(publish).toMatch(/不写空话/);
    expect(publish).not.toMatch(/从作品管理列表里点这一条\s*\n?\s*的标题进公开页/);

    const rules = readFileSync(
      join(process.cwd(), 'agent-templates/sino/.claude/rules/05-OPS.md'),
      'utf8',
    );
    expect(rules).toMatch(/留一条评论钩子/);
    expect(rules).toMatch(/仅自己可见的作品做不了这一步/);
  });

  it('需求线索落成选题，而不是留在 clues 里过期', () => {
    const topic = readFileSync(join(SKILLS_ROOT, 'ops-topic/SKILL.md'), 'utf8');
    // howto 也算需求：问「怎么用」的人，要的是能解决这个问题的内容。
    expect(topic).toContain('`intent=howto`');
    expect(topic).toContain('需求是选题最强的输入');
    expect(topic).toContain('3 天后被 App 清掉');

    // 红线文件与自动加载层不能还写着「只有一种用途」。
    const rules = readFileSync(
      join(process.cwd(), 'agent-templates/sino/.claude/rules/05-OPS.md'),
      'utf8',
    );
    expect(rules).toContain('只有两种用途');
    expect(rules).not.toContain('只有一种用途');

    const claude = readFileSync(join(process.cwd(), 'agent-templates/sino/CLAUDE.md'), 'utf8');
    expect(claude).toContain('找内容需求');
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
    const rules = readFileSync(join(root, '.claude/rules/05-OPS.md'), 'utf8');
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
      'aspectRatio',
      '图 N：<角色>',
      'prompt_format',
      'hamuna media concat',
      '不调用付费生成',
      '对白总字数「目标时长秒数 × 6 字/秒」是',
    ]) {
      expect(workflow, token).toContain(token);
    }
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
    const opsRules = readFileSync(
      join(process.cwd(), 'agent-templates/sino/.claude/rules/05-OPS.md'),
      'utf8',
    );
    expect(opsRules).toContain('in_draft_box');
    // 转换器文件必须真在 references 目录里，不是只被文档点名。
    expect(
      existsSync(join(SKILLS_ROOT, 'ops-produce/references/wechat_html.mjs')),
    ).toBe(true);
  });
});
