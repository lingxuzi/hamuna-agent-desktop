// 运营轮次：每一轮看了什么、选了哪条、走到哪。
//
// **只有当下这一轮、且只有它当下那一段，可编辑。**
//
// 两条边界叠起来：
// - **轮次级**：只有最新那一轮是「当下任务」，更早的轮次是历史，整块只读。
// - **段级**：一轮里走到的最远那段（`reached`）是正在做的那段，给铅笔和加号；
//   更早的段已经定稿，锁死。走到「内容」= 选题已定稿、内容还能改。
//
// 为什么锁历史：run 记的是「当初为什么这么选」，事后改它就不再是当时的判断；
// 而它产出的选题 / 素材 / 复盘同样 —— 昨天定下的角度今天被改掉，复盘时就分不清
// 是判断错了还是后来手滑改错了。要纠正历史判断，就开下一轮。
//
// 产出全部从 `topic.runId` 反指现算（`deriveRunView`），不读 run 上任何阶段字段
// —— 那个字段不存在，存了就是第二份真相。
//
// 布局：轮次之间走**横轴**（一眼看到最近几轮的时间跨度），选中的那一轮在下方
// 展开成**竖轴**（看了什么 → 结论 → 选题 → 内容 → 排期 → 发布 → 复盘）。
// 横轴只放概览，是因为七段细节同时横排会把每段压成两三列宽的字。

import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ExternalLink, Pencil, Plus } from 'lucide-react';

import type { OpsRun, OpsState } from '../../../shared/ops';
import {
  OPS_RUN_STEPS,
  deriveRunViewList,
  type OpsRunOutputRow,
  type OpsRunStep,
} from '../../../shared/ops-derive';
import { platformLabel, shortDate } from './opsFormat';
import { openExternal } from '@/utils/openExternal';

/**
 * 竖轴上可编辑的那几条记录。轮次自己（`run`）不在里面 —— 它不该被事后改。
 *
 * 每一段只编辑**那一条**产出，不编辑「这一轮的某一段」：选题 / 素材 / 复盘的
 * id 都是稳定主键，表单拿 id 走同一个 `opsUpsert` 就行，不需要为轮次视图另造
 * 一套写入路径。
 */
export type OpsRunsEditTarget =
  | { kind: 'topic:new'; run: OpsRun }
  | { kind: 'topic:edit'; topicId: string }
  | { kind: 'asset:new'; topicId: string }
  | { kind: 'asset:edit'; assetId: string }
  | { kind: 'review:new'; assetId: string }
  | { kind: 'review:edit'; reviewId: string };

export interface OpsRunsProps {
  /** 完整台账：阶段要从子项（选题 / 素材 / 复盘）反推，单给 runs 算不出来。 */
  state: OpsState;
  /** 当前时刻。派生里所有「几天前」都走它，测试可钉死。 */
  now: Date;
  /** 空态下回方向视图（唯一还有写入口的地方）。 */
  onOpenLedger?: () => void;
  /**
   * 竖轴上的行内编辑。不传 = 纯只读（测试与预览壳可以省掉）。
   *
   * 每个段只在该段**已经有记录**时给铅笔；「还没走到」的段给的是加号，
   * 因为没有可编辑的东西 —— 两个图标分开，是因为空态下画铅笔会让人点进去
   * 看「编辑一个不存在的东西」。
   */
  onEdit?: (target: OpsRunsEditTarget) => void;
}

/** 这一轮走到哪一段（五段轨道用）。没产出选题 = 第 0 段都没到。 */
function reachedIndex(reached: OpsRunStep | null): number {
  return reached ? OPS_RUN_STEPS.indexOf(reached) : -1;
}

/** 一条产出在某一阶段的一句话。空串 = 这一阶段还没发生。 */
function stageNote(
  output: OpsRunOutputRow,
  step: OpsRunStep,
  reviewNote: (id: string) => string,
  t: (key: string, options?: Record<string, unknown>) => string,
): string {
  switch (step) {
    case 'topic':
      return output.topicTitle;
    case 'asset':
      return output.assetTitle ?? '';
    case 'schedule':
      return output.scheduledAt
        ? t('ops.run.scheduledAt', { at: output.scheduledAt.slice(0, 10) })
        : '';
    case 'publish':
      // 定过时间不等于发过：`unverified` 也算发过（提交了，只是没有回读证据）。
      return output.assetStatus === 'published' || output.assetStatus === 'unverified'
        ? t('ops.run.publishedAt', { platform: platformLabel(t, output.platform) })
        : '';
    case 'review':
      return output.reviewId ? reviewNote(output.reviewId) || t('ops.run.reviewed') : '';
  }
}

export function OpsRuns({ state, now, onOpenLedger, onEdit }: OpsRunsProps) {
  const { t, i18n } = useTranslation('chat');
  // 手动选中的那一轮。`null` = 跟随默认（最新一轮），这样打开面板就有东西看，
  // 不用先点一下才知道「最近这轮干了什么」。
  const [pickedId, setPickedId] = useState<string | null>(null);

  const views = useMemo(() => deriveRunViewList(state, now), [state, now]);

  const benchmarkName = useMemo(() => {
    const map = new Map<string, string>();
    for (const benchmark of state.benchmarks) map.set(benchmark.id, benchmark.name);
    return (id: string) => map.get(id) ?? '';
  }, [state.benchmarks]);

  /** 选题的「方案」（角度 / 为什么值得做）不在 run 上，按 id 回台账取。 */
  const topicById = useMemo(() => {
    const map = new Map(state.topics.map((topic) => [topic.id, topic]));
    return (id: string) => map.get(id);
  }, [state.topics]);

  /** 复盘的结论也不在 run 上：`output.reviewId` 反指。 */
  const reviewNote = useMemo(() => {
    const map = new Map(state.reviews.map((review) => [review.id, review]));
    return (id: string) => map.get(id)?.note.trim() ?? '';
  }, [state.reviews]);

  if (views.length === 0) {
    return (
      <section className="ops-card ops-c-run">
        <div className="ops-card-head">
          <h2>{t('ops.run.title')}</h2>
        </div>
        <div className="ops-run-empty">
          <p className="ops-empty">{t('ops.run.empty')}</p>
          {onOpenLedger && (
            <button type="button" className="ops-ghost" onClick={onOpenLedger}>
              {t('ops.run.backToLedger')}
            </button>
          )}
        </div>
      </section>
    );
  }

  const activeId = pickedId && views.some((v) => v.run.id === pickedId) ? pickedId : views[0].run.id;
  const active = views.find((v) => v.run.id === activeId) ?? views[0];

  // 只有**最新那一轮**是当下任务（`views` 已按采样时间降序，[0] 就是它）。
  // 更早的轮次整块只读：判定放在这里而不是每段各判一次，段级只再叠一层
  // `step === reached`。
  const activeIsCurrent = active.run.id === views[0].run.id;
  /**
   * 哪一段是「正在做的那段」。
   *
   * - 还没产出选题（`reached === null`）：这一轮的活就是「产出第一条选题」，
   *   所以 `topic` 段可写。
   * - 其余：`reached` 自己。走到「内容」= 选题已定稿、内容还能改。
   */
  const editableStep: OpsRunStep | null = active.reached ?? 'topic';

  return (
    <section className="ops-card ops-c-run">
      <div className="ops-card-head">
        <h2>{t('ops.run.title')}</h2>
        <span className="ops-sp" />
        <span className="ops-meta">{t('ops.run.summary', { count: views.length })}</span>
      </div>
      <p className="ops-acc-scope">{t('ops.run.scopeHint')}</p>

      {/* 横轴：轮次之间排开，点一张换下面的竖轴。轴线是每张卡自己往右伸出的
          一小段（`li::after`），所以只存在于卡与卡之间，最后一张后面没有线 ——
          画在 ol 上时会一路拖到面板右边缘，看着像「还有内容没加载出来」。 */}
      <ol className="ops-runs-axis" aria-label={t('ops.run.axisLabel')}>
        {views.map((view) => {
          const { run } = view;
          const isActive = run.id === activeId;
          const when = run.sampledAt || run.createdAt;

          return (
            <li key={run.id}>
              <button
                type="button"
                className={`ops-run-node${isActive ? ' is-active' : ''}`}
                aria-pressed={isActive}
                onClick={() => setPickedId(run.id)}
              >
                <span className="ops-run-pin" aria-hidden="true" />
                <span className="ops-run-when">
                  {/* `12/7` 而不是 `2026-12-07`：横轴是「最近几轮」的序列，
                      年份在每个格子里重复五次只是噪声，还挤掉了平台名。 */}
                  <b>{shortDate(when, i18n.language) || '—'}</b>
                  <small>
                    {platformLabel(t, run.platform || null) || t('ops.run.allPlatforms')}
                  </small>
                </span>
                <strong className="ops-run-goal">{run.goal.trim() || t('ops.run.noGoal')}</strong>
                {/* 三段各自成块：窄卡里允许换行，但不能把「产出 0 条」拆成
                    「产出 0」+ 孤零零一个「条」。
                    原来这里还有一条五段进度条，删了：下面的「停在复盘」已经
                    说了同一件事，而那排无说明的小横条单独看像骨架屏占位。 */}
                <span className="ops-run-counts">
                  <span>
                    {t('ops.run.reached', {
                      stage: view.reached ? t(`ops.run.step.${view.reached}`) : t('ops.run.step.none'),
                    })}
                  </span>
                  <span>{t('ops.run.inputs', { count: view.sourceCount })}</span>
                  <span>{t('ops.run.outputs', { count: view.outputs.length })}</span>
                  {/* 「卡住」与三段计数同一行尾部：卡住不是另一类信息，是这一轮
                      最后一个状态词。复用通用 `.ops-chip`，不另起一套徽章。 */}
                  {run.blockedOn && (
                    <span className="ops-chip warn plain">{t('ops.run.blocked')}</span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      {/* 竖轴：选中那一轮走完的七段。
          `key` 挂 run id：换轮次时整块重挂载，入场动画才重播 —— 否则内容
          瞬间替换，人分不清「换了」还是「滚动位置跑了」。 */}
      <div className="ops-run-detail" key={active.run.id}>
        <h3 className="ops-run-detail-head">
          {active.run.goal.trim() || t('ops.run.noGoal')}
        </h3>

        {active.run.blockedOn && (
          <p className="ops-run-line">
            <b>{t('ops.run.blockedOn')}</b>
            {active.run.blockedOn}
          </p>
        )}

        <ol className="ops-run-rail" aria-label={t('ops.run.track')}>
          <RailItem done={active.sourceCount > 0} label={t('ops.run.inputsTitle')}>
            {active.run.sources.length === 0 ? (
              <p className="ops-empty">{t('ops.run.noInputs')}</p>
            ) : (
              <ul className="ops-run-sources">
                {active.run.sources.map((source, index) => (
                  <li key={`${source.url}-${index}`}>
                    <button
                      type="button"
                      className="ops-run-link"
                      onClick={() => void openExternal(source.url)}
                      title={source.url}
                    >
                      {source.title || source.url}
                      <ExternalLink size={11} aria-hidden="true" />
                    </button>
                    <small>
                      {[source.metric, benchmarkName(source.benchmarkId ?? '')]
                        .filter(Boolean)
                        .join(' · ')}
                    </small>
                  </li>
                ))}
              </ul>
            )}
          </RailItem>

          <RailItem done={Boolean(active.run.conclusion)} label={t('ops.run.conclusion')}>
            {active.run.conclusion ? (
              <p className="ops-run-text">{active.run.conclusion}</p>
            ) : (
              <p className="ops-empty">{t('ops.run.noConclusion')}</p>
            )}
          </RailItem>

          {OPS_RUN_STEPS.map((step) => {
            const rows = active.outputs
              .map((output) => ({ output, note: stageNote(output, step, reviewNote, t) }))
              .filter((row) => row.note !== '');
            const stageIndex = OPS_RUN_STEPS.indexOf(step);
            // 两把锁同时合上才可写：这一轮是当下任务，且这一段正是 reached。
            const editable = activeIsCurrent && step === editableStep;
            return (
              <RailItem
                key={step}
                // 严格小于：正在做的那段还没走完，用 is-current 的空心神环表示
                // （设计稿 mt.js:434 同口径）。写成 `<=` 它会被填成实心，和
                // 「已经做完的段」混成一片。
                done={stageIndex < reachedIndex(active.reached)}
                label={t(`ops.run.step.${step}`)}
                // 「进行中」= 这一轮停在这一段（设计稿 `is-current`），不看它是不是
                // 最新一轮 —— 翻看旧轮次时人同样要知道「这轮当初停在哪」。
                // 可编辑是另一件事（`editable`），只影响铅笔与加号。
                current={stageIndex === reachedIndex(active.reached)}
              >
                {rows.length === 0 ? (
                  <p className="ops-empty">{t('ops.run.notReached')}</p>
                ) : (
                  // 只有一条、且没有副行的阶段画成普通文字：一块又一块同色的
                  // 纸底会把七段压成七张一样的卡，看不出「哪几段是真的有内容」。
                  <ul className={`ops-run-rows${
                    rows.length === 1 && step !== 'topic' ? ' is-plain' : ''
                  }`}>
                    {rows.map(({ output, note }) => {
                      const target = editTarget(step, output);
                      return (
                        <li key={output.topicId}>
                          <span>{note}</span>
                          {/* 选题那一段补上「为什么这么切」：方案是选题卡上的 angle，
                              不在产出行的字段里，但用户要看的正是它。 */}
                          {step === 'topic' && topicById(output.topicId)?.angle.trim() && (
                            <small>{topicById(output.topicId)?.angle}</small>
                          )}
                          {/* 铅笔挂在**行**上而不是段标题上：一轮常产出多条选题，
                              段级铅笔点下去无法确定改哪一条。
                              只有当下这一轮、当下这一段才给。 */}
                          {onEdit && editable && target && (
                            <button
                              type="button"
                              className="ops-run-row-edit"
                              aria-label={t('ops.run.editRow', { title: note })}
                              title={t('ops.run.editRow', { title: note })}
                              onClick={() => onEdit(target)}
                            >
                              <Pencil size={11} aria-hidden="true" />
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
                {/* 各段的「再加一条」。每个只能从**已经存在的那一层**长出来：
                    选题需要 run（这一轮就是）、素材需要选题、复盘需要素材。
                    没有上一层时不给加号 —— 点了也只会弹一个所有下拉都空的表单。
                    同样只开在当下那一轮、当下那一段。 */}
                {onEdit && editable && addTarget(step, active.outputs, active.run) && (
                  <button
                    type="button"
                    className="ops-run-row-add"
                    onClick={() => onEdit(addTarget(step, active.outputs, active.run)!)}
                  >
                    <Plus size={11} aria-hidden="true" />
                    {t(`ops.run.add.${step}`)}
                  </button>
                )}
              </RailItem>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

/**
 * 这一行能编辑什么。`null` = 这一层还没有记录，没有可编辑的东西。
 *
 * 每层只指向**自己的 id**，不碰父级：改素材标题不该重写选题，改复盘数字
 * 不该重写素材。表单各自 `opsUpsert` 一条，跟台账里行内铅笔走的是同一条路。
 */
function editTarget(step: OpsRunStep, output: OpsRunOutputRow): OpsRunsEditTarget | null {
  switch (step) {
    case 'topic':
      return { kind: 'topic:edit', topicId: output.topicId };
    case 'asset':
      return output.assetId ? { kind: 'asset:edit', assetId: output.assetId } : null;
    case 'review':
      return output.reviewId ? { kind: 'review:edit', reviewId: output.reviewId } : null;
    // 排期 / 发布**没有自己的记录**：排期是素材上的 `scheduledAt`，发布是素材的
    // `status`。铅笔指向资产的同一条表单 —— 虽然三段打开的是同一个对话框，但
    // 人是在哪一段发现问题就在哪一段点，不能要求他先往上找到「素材」那行再点。
    // 不给铅笔才是死路：看到日期写错却改不了。
    case 'schedule':
    case 'publish':
      return output.assetId ? { kind: 'asset:edit', assetId: output.assetId } : null;
  }
}

/**
 * 这一段的「再加一条」往哪加。不加 = `null`。
 *
 * 每一层只能从**已经存在的那一层**长出来，这是台账的外键结构，不是 UI 选择：
 * - 选题：属于这一轮（run 就在手边）
 * - 素材：必须挂某条选题 → 用这一轮产出的第一条（一轮内加素材，默认就挂那儿）
 * - 复盘：必须挂某条素材 → 用这一轮第一条已发布的素材
 *
 * 一轮里有多条选题时，素材表单里的选题下拉仍然可选 —— 这里给的只是默认值。
 */
function addTarget(
  step: OpsRunStep,
  outputs: OpsRunOutputRow[],
  run: OpsRun,
): OpsRunsEditTarget | null {
  switch (step) {
    case 'topic':
      return { kind: 'topic:new', run };
    case 'asset': {
      // **只给还没素材的那条选题。** `deriveRunView` 按 `topicId` 取第一条素材
      // （一条选题对应一份成品），对已有素材的选题再加一条，新记录在轮次里
      // 永远看不到 —— 人会以为保存失败了。
      const bare = outputs.find((o) => o.assetId === null);
      return bare ? { kind: 'asset:new', topicId: bare.topicId } : null;
    }
    case 'review': {
      // 同理：一条素材只有一份复盘。只有已发布、且还没复盘的那条才给加号
      // （替草稿写「播了多少」是编数据）。
      const reviewable = outputs.find(
        (o) =>
          o.assetId &&
          o.reviewId === null &&
          (o.assetStatus === 'published' || o.assetStatus === 'unverified'),
      );
      return reviewable?.assetId ? { kind: 'review:new', assetId: reviewable.assetId } : null;
    }
    // 排期是素材上的字段、发布是素材状态，都不产生新记录。
    case 'schedule':
    case 'publish':
      return null;
  }
}

/**
 * 竖轴的一段：一个节点、一条连线、右侧内容。
 *
 * `current` = 这一轮正在做的这一段。它唯一的视觉差别是标题旁多一个「进行中」，
 * 因为铅笔只在这里出现 —— 不标出来，翻到一轮走完的轮次时会以为编辑功能没了。
 */
function RailItem({
  done,
  current = false,
  label,
  children,
}: {
  done: boolean;
  current?: boolean;
  label: string;
  children: React.ReactNode;
}) {
  const { t } = useTranslation('chat');
  return (
    <li
      className={`ops-run-rail-item${done ? ' is-done' : ''}${current ? ' is-current' : ''}`}
    >
      <span className="ops-run-dot" aria-hidden="true" />
      <div className="ops-run-rail-body">
        <h4>
          {label}
          {current && <span className="ops-run-now">{t('ops.run.inProgress')}</span>}
        </h4>
        {children}
      </div>
    </li>
  );
}
