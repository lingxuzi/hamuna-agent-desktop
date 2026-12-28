import { describe, it, expect } from 'vitest';
import { PRESET_TEMPLATES } from './config-types';
import {
  OPS_ASSET_STATUSES,
  OPS_BENCHMARK_SOURCES,
  OPS_CLUE_INTENTS,
  OPS_CLUE_STATUSES,
  OPS_DIRECTION_STATUSES,
  OPS_DOMAIN_IDS,
  OPS_RULE_BASES,
  OPS_RULE_SOURCES,
  OPS_RULE_STATUSES,
  OPS_SOURCE_REF_KINDS,
  OPS_STATE_VERSION,
  OPS_TOPIC_SOURCES,
  OPS_TOPIC_STATUSES,
  SINO_TEMPLATE_ID,
  allowedFormsForPlatform,
  canPublishFormTo,
  emptyOpsState,
  isOpsAssetStatus,
  isOpsBenchmarkSource,
  isOpsClueIntent,
  isOpsClueStatus,
  isOpsDirectionStatus,
  isOpsRuleBasis,
  isOpsRuleSource,
  isOpsRuleStatus,
  isOpsTopicSource,
  isOpsTopicStatus,
  mediaKindsForForm,
} from './ops';
import { getSocialPlatformSpec } from './socialPlatforms';

describe('ops 枚举', () => {
  it('只接受文档里列出的状态值', () => {
    expect(isOpsTopicStatus('idea')).toBe(true);
    expect(isOpsTopicStatus('planned')).toBe(true);
    expect(isOpsTopicStatus('produced')).toBe(true);
    expect(isOpsTopicStatus('dropped')).toBe(true);
    expect(isOpsTopicStatus('archived')).toBe(false);
    expect(isOpsTopicStatus('')).toBe(false);
    expect(isOpsTopicStatus(null)).toBe(false);
    expect(isOpsTopicStatus(undefined)).toBe(false);
    expect(isOpsTopicStatus(3)).toBe(false);
  });

  it('素材状态不接受排期态——排期是派生出来的位置，不是存储状态', () => {
    expect(isOpsAssetStatus('draft')).toBe(true);
    expect(isOpsAssetStatus('ready')).toBe(true);
    expect(isOpsAssetStatus('published')).toBe(true);
    expect(isOpsAssetStatus('scheduled')).toBe(false);
    expect(isOpsAssetStatus('pending')).toBe(false);
  });

  it('failed 是制作阶段的终止态，属存储状态', () => {
    // 它不是「排期 / 位置」那类派生值，而是素材真实的结局：做砸了。
    // 发布阶段的失败不走这里（发布失败保持 ready / 写 unverified），见 05-OPS.md。
    expect(isOpsAssetStatus('failed')).toBe(true);
    expect(isOpsAssetStatus('in_draft_box')).toBe(true);
  });

  it('规则状态与来源分别判定', () => {
    expect(isOpsRuleStatus('proposed')).toBe(true);
    expect(isOpsRuleStatus('active')).toBe(true);
    expect(isOpsRuleStatus('retired')).toBe(false);
    expect(isOpsRuleSource('reflection')).toBe(true);
    expect(isOpsRuleSource('manual')).toBe(true);
    expect(isOpsRuleSource('dialog')).toBe(true);
    expect(isOpsRuleSource('auto')).toBe(false);
  });

  it('选题来源覆盖热点 / 对标 / 手动 / 复盘回流', () => {
    expect(OPS_TOPIC_SOURCES).toEqual(['hotspot', 'benchmark', 'manual', 'reflection']);
    expect(isOpsTopicSource('hotspot')).toBe(true);
    expect(isOpsTopicSource('trend')).toBe(false);
  });

  it('来源线索的 kind 三档，由 store 派生', () => {
    // kind 是派生值：Rust 侧反序列化只取 url 重新分类，写者传错也会被覆盖。
    // 这里钉住集合本身，Rust parity 测试钉住两侧一致。
    expect(OPS_SOURCE_REF_KINDS).toEqual(['work', 'profile', 'other']);
  });

  it('枚举清单与判定函数互相自洽', () => {
    for (const status of OPS_TOPIC_STATUSES) expect(isOpsTopicStatus(status)).toBe(true);
    for (const status of OPS_ASSET_STATUSES) expect(isOpsAssetStatus(status)).toBe(true);
    for (const status of OPS_RULE_STATUSES) expect(isOpsRuleStatus(status)).toBe(true);
    for (const source of OPS_RULE_SOURCES) expect(isOpsRuleSource(source)).toBe(true);
    for (const source of OPS_TOPIC_SOURCES) expect(isOpsTopicSource(source)).toBe(true);
    for (const basis of OPS_RULE_BASES) expect(isOpsRuleBasis(basis)).toBe(true);
  });

  it('证据性质四档，判定函数只认文档里列的值', () => {
    // 强度（confidence）说「多可信」，性质（basis）说「凭的是什么」。两者不能
    // 互相替代：一个 0.9 的推断仍然是推断。所以判定函数必须是白名单——
    // 拼错的 `author-report` 落不进去，否则界面上会渲染一个空徽标。
    expect(OPS_RULE_BASES).toEqual(['verified', 'author_report', 'inference', 'unresolved']);
    expect(isOpsRuleBasis('verified')).toBe(true);
    expect(isOpsRuleBasis('author_report')).toBe(true);
    expect(isOpsRuleBasis('inference')).toBe(true);
    expect(isOpsRuleBasis('unresolved')).toBe(true);
    expect(isOpsRuleBasis('author-report')).toBe(false);
    expect(isOpsRuleBasis('reported')).toBe(false);
    expect(isOpsRuleBasis('')).toBe(false);
    expect(isOpsRuleBasis(null)).toBe(false);
    expect(isOpsRuleBasis(undefined)).toBe(false);
    expect(isOpsRuleBasis(3)).toBe(false);
  });

  it('五个域与模板 id 是稳定契约', () => {
    // 方向排在第一位：它是其余四域共用的前提，面板默认落地就在这一域。
    expect(OPS_DOMAIN_IDS).toEqual(['direction', 'topic', 'asset', 'schedule', 'review']);
    expect(SINO_TEMPLATE_ID).toBe('sino');
  });

  it('Sino 模板的心跳间隔够得着热点的爆发期', () => {
    // 热点有半衰期：爆发期 0-4 小时。间隔一旦超过 60 分钟，心跳扫到的热点
    // 必然已经过了能抢的窗口 —— 蹭热点就只剩「复述发生了什么」这一种打法，
    // 那还不如不做。Mino 没有扫热榜这步，间隔保持 240，不受这条约束。
    const sino = PRESET_TEMPLATES.find(t => t.id === SINO_TEMPLATE_ID);
    const interval = sino?.agentDefaults?.heartbeat?.intervalMinutes;
    expect(interval).toBeDefined();
    expect(interval!).toBeLessThanOrEqual(60);
  });

  it('方向状态两态：草案（可被 Agent 直接写）与已生效（只能提修订）', () => {
    expect(OPS_DIRECTION_STATUSES).toEqual(['draft', 'active']);
    expect(isOpsDirectionStatus('draft')).toBe(true);
    expect(isOpsDirectionStatus('active')).toBe(true);
    expect(isOpsDirectionStatus('archived')).toBe(false);
  });

  it('线索意图五档，判定函数只认文档里列的值', () => {
    expect(OPS_CLUE_INTENTS).toEqual(['price', 'where', 'howto', 'topic', 'other']);
    expect(isOpsClueIntent('price')).toBe(true);
    expect(isOpsClueIntent('howto')).toBe(true);
    // 选题的最强输入：观众自己点名要的题材。它必须能被判定函数认出来，
    // 否则 `ops list clue` 筛出来的永远是空表。
    expect(isOpsClueIntent('topic')).toBe(true);
    expect(isOpsClueIntent('how_to')).toBe(false);
    expect(isOpsClueIntent('')).toBe(false);
    expect(isOpsClueIntent(null)).toBe(false);
  });

  it('线索状态三档', () => {
    expect(OPS_CLUE_STATUSES).toEqual(['new', 'qualified', 'archived']);
    expect(isOpsClueStatus('new')).toBe(true);
    expect(isOpsClueStatus('qualified')).toBe(true);
    expect(isOpsClueStatus('archived')).toBe(true);
    expect(isOpsClueStatus('dropped')).toBe(false);
  });

  it('对标来源两档：人给的与 Agent 找的', () => {
    expect(OPS_BENCHMARK_SOURCES).toEqual(['user', 'agent']);
    expect(isOpsBenchmarkSource('user')).toBe(true);
    expect(isOpsBenchmarkSource('agent')).toBe(true);
    expect(isOpsBenchmarkSource('auto')).toBe(false);
  });
});

describe('emptyOpsState', () => {
  it('是合法空骨架，不是 undefined 字段', () => {
    const state = emptyOpsState();
    expect(state.version).toBe(OPS_STATE_VERSION);
    expect(state.directions).toEqual([]);
    expect(state.topics).toEqual([]);
    expect(state.assets).toEqual([]);
    expect(state.reviews).toEqual([]);
    expect(state.rules).toEqual([]);
    expect(state.clues).toEqual([]);
    expect(state.benchmarks).toEqual([]);
    expect(state.style).toBeNull();
  });

  it('每次调用返回新对象，不共享引用', () => {
    const a = emptyOpsState();
    const b = emptyOpsState();
    a.topics.push({} as never);
    expect(b.topics).toHaveLength(0);
  });
});

describe('形态能不能投这个平台', () => {
  const spec = (id: 'douyin' | 'zhihu') => getSocialPlatformSpec(id);

  it('纯文字两条路都走：抖音的图文框能发，知乎的文章也能发', () => {
    // 映射成一个值就会错拦其中一半 —— 这条测试盯的就是它。
    expect(canPublishFormTo(spec('douyin'), 'text_only')).toBe(true);
    expect(canPublishFormTo(spec('zhihu'), 'text_only')).toBe(true);
  });

  it('知乎也收图文（2026-12-19 起知乎允许纯文本或图文）', () => {
    expect(canPublishFormTo(spec('douyin'), 'image_text')).toBe(true);
    expect(canPublishFormTo(spec('zhihu'), 'image_text')).toBe(true);
  });

  it('视频三档只看平台收不收 video，与画面从哪来无关', () => {
    expect(canPublishFormTo(spec('douyin'), 'video_clip')).toBe(true);
    expect(canPublishFormTo(spec('douyin'), 'video_aigc')).toBe(true);
    expect(canPublishFormTo(spec('douyin'), 'video_oral')).toBe(true);
    expect(canPublishFormTo(spec('zhihu'), 'video_clip')).toBe(false);
    expect(canPublishFormTo(spec('zhihu'), 'video_oral')).toBe(false);
  });

  it('纯图片走图文的通道 —— 平台没有单独的纯图类型', () => {
    expect(mediaKindsForForm('image_only')).toEqual(['image-text']);
  });
});

describe('每个平台只做的形态（OPS_PLATFORM_FORMS）', () => {
  const allowed = (id: Parameters<typeof getSocialPlatformSpec>[0]) =>
    allowedFormsForPlatform(getSocialPlatformSpec(id));

  it('抖音 / 快手 / 视频号 / B站只做视频三档', () => {
    for (const id of ['douyin', 'kuaishou', 'weixin-channels', 'bilibili'] as const) {
      expect(allowed(id).sort()).toEqual(['video_aigc', 'video_clip', 'video_oral']);
    }
  });

  it('小红书 / 公众号只做图文；知乎做纯文本或图文', () => {
    expect(allowed('xiaohongshu')).toEqual(['image_text']);
    expect(allowed('wechat-mp')).toEqual(['image_text']);
    expect(allowed('zhihu').sort()).toEqual(['image_text', 'text_only']);
  });
});
