/**
 * 「待你处理」的聚合视图。
 *
 * **只读派生，不新建集合。** 待审状态本来就散在各实体自己的字段里
 * （`direction.proposal` / `rule.status` / `clue.status` / `asset.status` / `run.blockedOn`），
 * 再建一个 docket 集合就是同一个事实记两处，迟早分叉 —— 而且「无人值守时确认无处可留」
 * 这个真问题不是靠加队列解决的，靠的是「有没有人看着」（见 `05-OPS.md` 的发布纪律）。
 *
 * 这里只回答一个问题：**现在有哪几件事卡在人那儿**。写侧一个字段都不动。
 *
 * 零依赖（只 import 台账的类型），CLI 与 renderer 两侧都能直接用 —— 同
 * `ops-freshness.ts` 的理由。
 */

import type { OpsState } from './ops';

/**
 * 只要求「那几本账」，不要求完整的 `OpsState`。
 *
 * 调用方拿到的是 store 序列化出来的 JSON，不是类型系统管的对象；写成
 * `Partial<Pick<…>>` 让「某本账这里是空的」成为合法输入，而不是靠调用方
 * 先补一个 `emptyOpsState()` 才能编译。
 */
export type OpsAttentionSource = Partial<
  Pick<OpsState, 'directions' | 'rules' | 'topics' | 'clues' | 'assets' | 'runs'>
>;

/** 一条待处理项。`kind` 是它属于哪个台账分区，不是新的分类维度。 */
export type OpsAttentionKind = 'direction' | 'rule' | 'topic' | 'clue' | 'asset' | 'run';

export interface OpsAttentionItem {
  kind: OpsAttentionKind;
  /** 那条记录的 id。 */
  id: string;
  /** 人读的标题（选题标题 / 素材标题 / 规则名 / 平台 id…）。 */
  title: string;
  /**
   * 为什么在等你：一句话，**不重复 title**。
   *
   * 文案由 renderer 走 i18n 取更合适，但这里是 CLI 的输出口径（人读分支直接打印），
   * 所以给中文原文；前端要译的话按 `reasonKey` 取。
   */
  reason: string;
  /** 和 `reason` 配套的 i18n key，renderer 用。 */
  reasonKey: OpsAttentionReason;
  /** 证据（可空）。排查时不用再点进去看。 */
  evidence: string | null;
  /** 从哪个字段派生出来的 —— 半年后回来看，不用猜这条是从哪算的。 */
  source: string;
}

export type OpsAttentionReason =
  | 'directionProposal'
  | 'ruleProposed'
  | 'topicIdea'
  | 'clueIntent'
  | 'assetUnverified'
  | 'assetFailed'
  | 'assetDrafted'
  | 'runBlocked';

/**
 * 收一遍所有卡在人那儿的事。
 *
 * 判据与落点**一一对应到已有字段**，不新建任何状态位：
 *
 * | 来源字段 | 判据 | 为什么算「等人」 |
 * |---|---|---|
 * | `direction.proposal` | 非空 | 修订只有人能采纳 |
 * | `rule.status` | `proposed` | 升 `active` 是人盖章，自动档不许自己升 |
 * | `topic.status` | `idea` | 落库了但没开工，下一步是人选形态 |
 * | `clue.status` + `intent` | `new` 且有商业意图 | `qualified` / `archived` 只有人能标 |
 * | `asset.status` | `unverified` | 提交过没证据，要人看一眼 |
 * | `asset.status` | `in_draft_box` | 平台草稿箱已有，群发要本人点 |
 * | `asset.status` | `failed` | 制作失败，重试与否是人决定（重试要花钱） |
 * | `run.blockedOn` | 非空 | 这一轮自己说了停在哪 |
 *
 * **同一实体最多一条**：`asset` 的三条判据互斥（`failed` / `in_draft_box` / `unverified`
 * 不可能同时成立）。
 */
export function collectAttention(state: OpsAttentionSource): OpsAttentionItem[] {
  const items: OpsAttentionItem[] = [];

  for (const direction of state.directions ?? []) {
    if (!direction.proposal) continue;
    items.push({
      kind: 'direction',
      id: direction.id,
      title: direction.platform,
      reason: '方向有修订待采纳',
      reasonKey: 'directionProposal',
      evidence: direction.proposal.rationale || direction.proposal.evidence || null,
      source: 'direction.proposal',
    });
  }

  for (const rule of state.rules ?? []) {
    if (rule.status !== 'proposed') continue;
    items.push({
      kind: 'rule',
      id: rule.id,
      title: rule.name,
      reason: '规则待升级为 active',
      reasonKey: 'ruleProposed',
      evidence: rule.evidence || null,
      source: 'rule.status',
    });
  }

  for (const topic of state.topics ?? []) {
    if (topic.status !== 'idea') continue;
    items.push({
      kind: 'topic',
      id: topic.id,
      title: topic.title,
      reason: '选题待开工',
      reasonKey: 'topicIdea',
      evidence: topic.note || null,
      source: 'topic.status',
    });
  }

  for (const clue of state.clues ?? []) {
    // 只有「要一件商品 / 要一个答案」的留言才算待人处理；「哈哈」「好看」不是。
    // `topic` 是「想看这个题材」，那是下一条选题的输入，不是要回的话。
    if (clue.status !== 'new') continue;
    if (clue.intent !== 'price' && clue.intent !== 'where' && clue.intent !== 'howto') continue;
    items.push({
      kind: 'clue',
      id: clue.id,
      title: clue.authorName || clue.platform,
      reason: '观众在问，待回复',
      reasonKey: 'clueIntent',
      evidence: clue.content || null,
      source: 'clue.status+clue.intent',
    });
  }

  for (const asset of state.assets ?? []) {
    if (asset.status === 'failed') {
      items.push({
        kind: 'asset',
        id: asset.id,
        title: asset.title,
        reason: '制作失败，需人决定是否重试',
        reasonKey: 'assetFailed',
        evidence: asset.note || asset.downgradeNote || null,
        source: 'asset.status',
      });
      continue;
    }
    if (asset.status === 'in_draft_box') {
      items.push({
        kind: 'asset',
        id: asset.id,
        title: asset.title,
        reason: '草稿已建，等本人群发',
        reasonKey: 'assetDrafted',
        evidence: asset.note || null,
        source: 'asset.status',
      });
      continue;
    }
    if (asset.status !== 'unverified') continue;
    items.push({
      kind: 'asset',
      id: asset.id,
      title: asset.title,
      reason: '待回读核实',
      reasonKey: 'assetUnverified',
      evidence: asset.platformWorkId ? null : '没有 platformWorkId',
      source: 'asset.status',
    });
  }

  for (const run of state.runs ?? []) {
    if (!run.blockedOn) continue;
    items.push({
      kind: 'run',
      id: run.id,
      title: run.goal || run.platform || run.id,
      reason: `这一轮停了：${run.blockedOn}`,
      reasonKey: 'runBlocked',
      evidence: run.conclusion || null,
      source: 'run.blockedOn',
    });
  }

  return items;
}
