import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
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
// 上游目前有两个：Easel（运营方法论的大头）和 Beav（内容制作 / 蹭热点：封面与分镜导演、
// 候选批产与排序）。**新增第三个上游时，要么在这里登记，要么别搬** —— 出处行写了个
// 没人认识的名字，半年后同样不知道跟谁同步。

const SKILLS_ROOT = join(process.cwd(), 'agent-templates/sino/.claude/skills');

/** 出处行的形状：`> **方法论来源**：…`。 */
const PROVENANCE_LINE = /^> \*\*方法论来源\*\*：/;

function referenceFiles(): string[] {
  const files: string[] = [];
  for (const skill of readdirSync(SKILLS_ROOT, { withFileTypes: true })) {
    if (!skill.isDirectory()) continue;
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

  it('出处指向已登记的上游（Easel / Beav）—— 搬的是哪本经，得写在脸上', () => {
    for (const file of referenceFiles()) {
      const line = provenanceLine(file);
      expect(line, file).not.toBeNull();
      expect(line, file).toMatch(/Easel|Beav/);
    }
  });

  it('搬进来的方法论文件都在这个网里', () => {
    // 钉住具体文件：glob 写错（比如 skill 目录改名）时，上面两条会一起空跑。
    const files = referenceFiles();
    for (const expected of [
      'ops-benchmark-analysis/references/viral-patterns.md',
      'ops-signal/references/hot-riding.md',
      'ops-signal/references/hotlist-sources.md',
      'ops-topic/references/candidate-batch.md',
      'ops-produce/references/visual-director.md',
      'ops-review/references/scoring-and-benchmarks.md',
    ]) {
      expect(files.some((file) => file.endsWith(expected)), expected).toBe(true);
    }
  });

  it('热榜 / 蹭热点的判据只有一份 —— 副本会让两边悄悄分叉', () => {
    // 这两份在 `ops-topic/references/` 下曾有内容完全相同的副本，而全模板没有一处
    // 引用它们（SKILL.md 明确指向 `ops-signal` 那份）。副本的危险不是占空间：改一处
    // 忘了另一处，Agent 读到哪份取决于 glob 顺序，两条互相矛盾的判据同时成立。
    const files = referenceFiles();
    for (const name of ['hot-riding.md', 'hotlist-sources.md']) {
      const holders = files.filter((file) => file.endsWith(`/${name}`));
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

  it('候选批产的排序不把榜位冒充播放量', () => {
    // Beav 的综合分是「热度 60% + 关联度 40%」，它的热度来自有热度数值的数据源。
    // sino 的热榜只给标题和榜位，--hotness 的口径是参考内容的播放量。
    // 一旦有人把榜位换算成数填进 --hotness，复盘口径就被灌了假数，且看不出来。
    const body = readFileSync(
      join(SKILLS_ROOT, 'ops-topic/references/candidate-batch.md'),
      'utf8',
    );
    expect(body).toMatch(/不许填进 `--hotness`/);
    expect(body).toMatch(/别人作品的评论区/);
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

    // (a) 一次最多 3 条候选 —— candidate-batch.md 和 hotlist-sources.md 都写着
    //     「硬约束在 SKILL.md」，这里必须真有。
    expect(topic).toMatch(/一次最多 3 条/);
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
    const tree = body.slice(body.indexOf('.claude/skills/'));
    // 树里最后一项用 `└──`，其余用 `├──` —— 只匹配前者会漏掉最后一个 skill。
    const listed = new Set(
      [...tree.matchAll(/^│\s+[├└]── (ops-[\w-]+)\//gm)].map((m) => m[1]),
    );
    const onDisk = new Set(
      readdirSync(SKILLS_ROOT, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name),
    );
    expect([...listed].sort()).toEqual([...onDisk].sort());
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
    // gemini-image 的 edit_image 收不了本地参考图，写错了会让 Agent 拿它做产品图。
    expect(channels).toMatch(/不能\*\*当参考图通道/);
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
    // (3) 没有拼接能力。多个任务 = 多个文件，接不起来。写怂了 Agent 会把一堆单镜文件
    //     当成「拼好的成片」交上去，用户以为拿到视频。
    //
    // 另外「默认出带音画成片」是**错的**：生成接口不单独说音轨，模型也不一定出，
    // 而本机没有 ffmpeg、平台不对外给拼接 —— 那句承诺谁也兑现不了。
    const channels = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/references/generation-channels.md'),
      'utf8',
    );
    expect(channels).toMatch(/素材 id/);
    expect(channels).toMatch(/Idempotency-Key/);
    expect(channels).toMatch(/同一个键重发|同一个键重复提交/);
    expect(channels).toMatch(/没有拼接能力|没有通道能把它们接起来/);
    // 通道靠附带脚本走，不是文档里一段段 curl：解析 JSON 要 jq，Windows 默认没有，
    // 而红线是不依赖用户系统装的运行时。文档里留裸 curl 示例，Agent 就会照着抄。
    expect(channels).not.toMatch(/\| *jq /);
    expect(channels).toMatch(/video-canvas\.mjs/);
    // 提示词走文件：多行 / 含引号的 prompt 塞 argv 会被嚼坏，而报错长得像模型拒收。
    expect(channels).toMatch(/--prompt-file/);
    // --key 不给会退回时间戳 = 每次重试新建任务再扣一次费。
    expect(channels).toMatch(/--key/);
    // 脚本必须真的存在，且能跑起来 —— 文档指向一个跑不通的脚本比没有更坏。
    const script = join(SKILLS_ROOT, 'ops-produce/references/video-canvas.mjs');
    expect(existsSync(script)).toBe(true);
    expect(readFileSync(script, 'utf8')).toMatch(/Idempotency-Key/);
    // 音轨只能按实际报，不许默认承诺。
    const skill = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(skill).not.toMatch(/默认出带音画成片/);
    expect(skill).toMatch(/没有合成通道|合不进 mp4/);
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

    // 脚本的三处形状，错了都不报错、只是产物悄悄不对：
    const source = readFileSync(script, 'utf8');
    // (6) 命令行只给得出字符串，而平台的 number 参数**不接受字符串**（报「必须是整数」）。
    //     枚举参数无所谓（选项匹配按文本和数值两种都比），但时长 / 数量这类全是数字，
    //     不转就会被拒 —— 而报错落在「参数非法」上，看着像参数名写错。
    expect(source).toMatch(/Number\.isFinite\(n\) \? n : raw/);
    // (7) 同一个 flag 重复出现必须累积。以前直接覆盖：`--image 12 --image 13` 只剩 13，
    //     平台照收，于是「多图参考」的那几张图从来没生效过，也没有任何报错。
    expect(source).toMatch(/repeatable = new Set\(/);
    expect(source).toMatch(/'image', 'video', 'audio', 'param', 'node-id'/);
    // (8) Idempotency-Key 列宽 128，平台内部还会拼 `#<序号>`；默认键拼的是 model key
    //     （可到 128）+ 时间戳，不截断就报「Idempotency-Key 过长」，跟真正原因看不出关系。
    expect(source).toMatch(/\.slice\(0, 120\)/);
    // 生成数量（fanout）>1 时平台要求 node_ids 条数相等；模型带 fanout 参数时
    // `--param count=2` 不带节点会被「数量必须相等」拒掉。
    expect(source).toMatch(/body\.node_ids = nodeIds/);
  });

  it('video-canvas 凭据归 App，脚本只借 Bearer，自己不做 refresh', () => {
    // 上一版：文档教 Agent 从工作区 `.config/video-canvas.json` 走完整 OAuth 七步并自己
    // refresh。这在那时是对的，但它有一个死穴 —— 平台每次 refresh 都轮换 token、旧的
    // 立即撤销，于是 App 的 Global Sidecar 和脚本各持一把、各自 refresh，每小时互相
    // 撤销对方刚拿到的那一把，表现为「跑着跑着突然要求重新授权」，且看不出是谁干的。
    //
    // 现在的契约：凭据只有 App 一个持有者（`mcp_oauth_state.json`），脚本每次向
    // `hamuna vc token` 要一份已经可用的 Bearer，**没有 refresh 能力**。这条测试把
    // 两件事钉死：文档必须这么教；脚本必须真的这么写，不能把 refresh 又加回来。
    const channels = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/references/generation-channels.md'),
      'utf8',
    );
    // 凭据在 App，不在工作区。
    expect(channels).not.toMatch(/\.config\/video-canvas\.json/);
    expect(channels).toMatch(/mcp_oauth_state\.json/);
    // 脚本取令牌的唯一入口。
    expect(channels).toMatch(/hamuna vc token/);
    // 连接 / 换账号在设置页，Agent 不碰。
    expect(channels).toMatch(/设置 → 生成通道/);
    // 不许教人自己走 OAuth 拿 refresh token。
    expect(channels).not.toMatch(/grant_type=authorization_code/);
    expect(channels).not.toMatch(/refresh token 会轮换/);
    // 不打印令牌。
    expect(channels).toMatch(/不要打印 token/);

    // 脚本必须真的走 CLI 借 Bearer，且不含 refresh 逻辑。
    const script = readFileSync(
      join(SKILLS_ROOT, 'ops-produce/references/video-canvas.mjs'),
      'utf8',
    );
    expect(script).toMatch(/runCli\(\['vc',\s*'token'\]\)/);
    expect(script).not.toMatch(/grant_type: 'refresh_token'/);
    expect(script).not.toMatch(/async function refreshOAuth/);
    // token 从 CLI 来，不从工作区文件读。
    expect(script).not.toMatch(/\.config\/video-canvas\.json/);
  });

  it('做不了的形态明说做不了 —— 不许留着「文档说能做、跑起来会断」', () => {
    // `video_clip`（剪辑已有素材）要求按 editPlan 剪现成素材，而整条链路里
    // 没有任何剪辑能力：没有内置 ffmpeg（项目红线是不依赖用户系统装的运行时），
    // 也没有剪辑类 MCP。文档写着能做、面板给得出选项，Agent 走到「剪」那一步
    // 必然断，然后自己编一个替代（拼图当视频 / 生成画面顶替实拍）——
    // 人以为拿到成片，实际不是，台账上还记着一档做不到的形态。
    //
    // 正确形状是**明说暂不支持 + 停下报人**。这条测试钉住三处：
    const skill = readFileSync(join(SKILLS_ROOT, 'ops-produce/SKILL.md'), 'utf8');
    expect(skill).toMatch(/`video_clip` 现在做不了/);
    expect(skill).toMatch(/`video_clip`.*暂不支持/);
    expect(skill).toMatch(/不要凑|不许自己找替代/);
    // 形态表里不能再有「能做」的那一行（只剩划掉的 + 见下）。
    expect(skill).not.toMatch(/\| `video_clip` \| 手里有现成素材/);

    const rules = readFileSync(join(process.cwd(), 'agent-templates/sino/.claude/rules/05-OPS.md'), 'utf8');
    expect(rules).toMatch(/`video_clip`.*不可用/);

    // 面板侧：选项表里真的没它了。只断言文案不够 —— 选项表才是出口。
    const forms = readFileSync(
      join(process.cwd(), 'src/renderer/components/ops/OpsForms.tsx'),
      'utf8',
    );
    const options = forms.match(/const FORM_OPTIONS[^=]*=\s*\[([\s\S]*?)\]/)?.[1] ?? '';
    expect(options).not.toBe('');
    expect(options).not.toContain('video_clip');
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
    for (const rel of [
      'ops-direction/references/launch-stages.md',
      'ops-direction/SKILL.md',
    ]) {
      const body = readFileSync(join(SKILLS_ROOT, rel), 'utf8');
      expect(body, rel).not.toMatch(/对标 3 个同层|拆同层对标|同层才叫同层/);
    }
    expect(readFileSync(join(SKILLS_ROOT, 'ops-direction/references/launch-stages.md'), 'utf8'))
      .toMatch(/没有「同层」这一档/);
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
});
