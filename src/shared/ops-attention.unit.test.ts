import { describe, expect, it } from 'vitest';
import { collectAttention } from './ops-attention';
import type {
  OpsAsset,
  OpsClue,
  OpsDirection,
  OpsRule,
  OpsRun,
  OpsTopic,
} from './ops';

// 「待你处理」只做一件事：把散在各实体字段里的「等人」状态收成一份列表。
// 这里钉的是**判据**，不是文案排版 —— 判据错一条，CLI 就会把「这一轮停了」
// 报成「没事」，或者把已经处理完的东西一直挂在列表上。

/** 每条记录只填判据用到的字段，其余交给断言前的类型擦除。 */
const make =
  <T>(base: Record<string, unknown>) =>
  (over: Record<string, unknown> = {}) =>
    ({ ...base, ...over }) as unknown as T;

const direction = make<OpsDirection>({ id: 'dir-1', platform: 'douyin' });
const rule = make<OpsRule>({ id: 'rule-1', name: '前 3 秒给数字', status: 'proposed' });
const topic = make<OpsTopic>({ id: 'topic-1', title: '露营桌实测', status: 'idea' });
const clue = make<OpsClue>({
  id: 'clue-1',
  platform: 'xiaohongshu',
  authorName: '露营小王',
  status: 'new',
  intent: 'price',
});
const asset = make<OpsAsset>({ id: 'asset-1', title: '折叠桌图文', status: 'ready' });
const run = make<OpsRun>({ id: 'run-1', goal: '扫一轮热点', blockedOn: '' });

describe('collectAttention：空台账', () => {
  it('什么都没卡住时返回空数组，而不是一条「暂无」占位', () => {
    expect(collectAttention({})).toEqual([]);
    expect(
      collectAttention({ directions: [], rules: [], topics: [], clues: [], assets: [], runs: [] }),
    ).toEqual([]);
  });
});

describe('collectAttention：七条判据', () => {
  it('direction.proposal 非空 → 有修订待采纳；null → 不出现', () => {
    const hit = collectAttention({
      directions: [direction({ proposal: { positioning: '更垂直', rationale: '近 14 天转化更高' } })],
    });
    expect(hit).toHaveLength(1);
    expect(hit[0]).toMatchObject({
      kind: 'direction',
      id: 'dir-1',
      reasonKey: 'directionProposal',
      evidence: '近 14 天转化更高',
      source: 'direction.proposal',
    });

    expect(collectAttention({ directions: [direction({ proposal: null })] })).toEqual([]);
  });

  it('rule.status = proposed → 待人升级；active → 不出现', () => {
    const hit = collectAttention({ rules: [rule({ evidence: '11/03 复现一次' })] });
    expect(hit[0]).toMatchObject({ kind: 'rule', reasonKey: 'ruleProposed', evidence: '11/03 复现一次' });
    expect(collectAttention({ rules: [rule({ status: 'active' })] })).toEqual([]);
  });

  it('topic.status = idea → 待人开工；produced / dropped → 不出现', () => {
    expect(collectAttention({ topics: [topic()] })[0]).toMatchObject({
      kind: 'topic',
      title: '露营桌实测',
      reasonKey: 'topicIdea',
    });
    expect(collectAttention({ topics: [topic({ status: 'planned' })] })).toEqual([]);
    expect(collectAttention({ topics: [topic({ status: 'dropped' })] })).toEqual([]);
  });

  it('clue 只有 new 且带商业意图才算等人；topic / other 意图和已处理的不算', () => {
    expect(collectAttention({ clues: [clue()] })[0]).toMatchObject({
      kind: 'clue',
      title: '露营小王',
      reasonKey: 'clueIntent',
    });
    expect(collectAttention({ clues: [clue({ intent: 'where' })] })).toHaveLength(1);
    expect(collectAttention({ clues: [clue({ intent: 'howto' })] })).toHaveLength(1);

    expect(collectAttention({ clues: [clue({ intent: 'topic' })] })).toEqual([]);
    expect(collectAttention({ clues: [clue({ intent: 'other' })] })).toEqual([]);
    expect(collectAttention({ clues: [clue({ status: 'qualified' })] })).toEqual([]);
  });

  it('asset = failed → 待人决定重试；unverified → 待人回读；其余状态不出现', () => {
    expect(collectAttention({ assets: [asset({ status: 'failed', note: '生成余额不足' })] })[0])
      .toMatchObject({ reasonKey: 'assetFailed', evidence: '生成余额不足' });

    const unverified = collectAttention({
      assets: [asset({ status: 'unverified', platformWorkId: '7462xxx' })],
    });
    expect(unverified[0]).toMatchObject({ reasonKey: 'assetUnverified', evidence: null });

    expect(
      collectAttention({ assets: [asset({ status: 'in_draft_box', note: '草稿已建 2026-12-18' })] })[0],
    ).toMatchObject({ reasonKey: 'assetDrafted', evidence: '草稿已建 2026-12-18' });

    for (const status of ['draft', 'ready', 'published']) {
      expect(collectAttention({ assets: [asset({ status })] })).toEqual([]);
    }
  });

  it('unverified 没有 platformWorkId 时把这条缺口当证据', () => {
    const hit = collectAttention({ assets: [asset({ status: 'unverified', platformWorkId: null })] });
    expect(hit[0].evidence).toBe('没有 platformWorkId');
  });

  it('run.blockedOn 非空 → 这一轮停在哪；空串 → 不出现', () => {
    const hit = collectAttention({ runs: [run({ blockedOn: '登录态失效，等用户扫码' })] });
    expect(hit[0]).toMatchObject({ kind: 'run', reasonKey: 'runBlocked' });
    expect(hit[0].reason).toContain('登录态失效');
    expect(collectAttention({ runs: [run({ blockedOn: '' })] })).toEqual([]);
  });
});

describe('collectAttention：同一实体只出一条', () => {
  it('failed 优先，不会同时再报一条 unverified', () => {
    // 两个判据互斥（一个 asset 只有一个 status），这里钉的是实现顺序：
    // 先判 failed 并 continue，将来谁把两个 if 改成两个独立 push 就会红。
    const hit = collectAttention({ assets: [asset({ status: 'failed', platformWorkId: null })] });
    expect(hit).toHaveLength(1);
    expect(hit[0].reasonKey).toBe('assetFailed');
  });

  it('多本账混在一起时逐条收上来，不重不漏', () => {
    const hit = collectAttention({
      directions: [direction({ proposal: { rationale: 'r' } })],
      rules: [rule()],
      topics: [topic()],
      clues: [clue()],
      assets: [asset({ status: 'failed' }), asset({ id: 'asset-2', status: 'unverified' })],
      runs: [run({ blockedOn: '缺素材' })],
    });
    expect(hit.map((item) => item.kind)).toEqual([
      'direction',
      'rule',
      'topic',
      'clue',
      'asset',
      'asset',
      'run',
    ]);
  });
});

describe('collectAttention：标题兜底', () => {
  it('线索没有作者名时退回平台 id，不返回空标题', () => {
    expect(collectAttention({ clues: [clue({ authorName: '' })] })[0].title).toBe('xiaohongshu');
  });

  it('轮次没有 goal / platform 时退回 id', () => {
    expect(
      collectAttention({ runs: [run({ goal: '', platform: '', blockedOn: '卡住' })] })[0].title,
    ).toBe('run-1');
  });
});
