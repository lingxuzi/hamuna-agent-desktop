// 运营工作区的发布合规闸门（服务端权威实现）。
//
// 为什么闸门在这里、不在工作区脚本里：合规关的结论写在
// `ops/assets/<assetId>.plan.json` 的 `compliance` 字段，校验规则同时有一份
// 工作区脚本（`agent-templates/sino/.claude/skills/ops-produce/references/
// compliance-check.mjs`）给 Agent 自检用。但工作区文件 Agent 自己能改 ——
// 只有随 App 打包的这份服务端代码改不动，所以真正的拦阻放在
// `handleBrowserPublish` 里，脚本只是提前告诉 Agent 哪里没过。
//
// 规则必须与 compliance-check.mjs 的 `--stage publish` 一致（字段、时间顺序、
// 24 小时保鲜期、时钟偏差）。`ops-compliance.unit.test.ts` 把两边钉在同一批
// fixture 上对照，改一边没改另一边会红。

import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { OPS_ASSETS_RELATIVE_DIR, OPS_STATE_RELATIVE_PATH } from '../../shared/ops';

export interface ComplianceCheckResult {
  ok: boolean;
  problems: string[];
  verdict?: string;
  checkedAt?: string;
}

/** 发布前结论的保鲜期：超过它说明成品 / 文案可能改过，必须重跑合规关。 */
const PUBLISH_RECORD_MAX_AGE_MS = 24 * 60 * 60 * 1000;

/** 允许的时钟偏差：checkedAt 略超前于本机现在不算错。 */
const FUTURE_SKEW_MS = 5 * 60 * 1000;

/** 带时区的 ISO 8601：`2026-12-20T10:30:00+08:00` / `...Z` / 带毫秒。 */
const ISO_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/;

/** 台账生成的 id 形如 `asset-1a2b3c4d`。拒掉路径分隔符 / `..`，防越出 ops/assets。 */
const ASSET_ID = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;

/** 这个工作区是不是运营工作区：判据是台账文件在不在。 */
export function isOpsWorkspace(workspace: string): boolean {
  const root = workspace.trim();
  return root !== '' && existsSync(join(root, OPS_STATE_RELATIVE_PATH));
}

/**
 * 发布合规闸门读哪个工作区的台账。
 *
 * 显式 `--workspace` 优先，其次会话工作区；两者都必须是运营工作区（有
 * `ops/state.json`）才算数。不能让 Agent 靠 `--workspace` 指去空目录绕过闸门：
 * 那条路径不是运营工作区，会落回会话工作区继续校验。浏览器 profile、autoRun
 * 开关都是按显式 `--workspace` 选的（`workspaceFor`），闸门必须读同一份台账，
 * 否则从 CLI 给另一个运营工作区发布会去查会话所在工作区的 plan.json。
 */
export function resolveOpsPublishWorkspace(
  sessionWorkspace: string | undefined,
  explicitWorkspace: string | undefined,
  isOps: (workspace: string) => boolean = isOpsWorkspace,
): string | undefined {
  const candidates = [explicitWorkspace, sessionWorkspace].map((w) => (w ?? '').trim());
  return candidates.find((w) => w !== '' && isOps(w));
}

/** plan.json 的路径；assetId 不是合法 id 时返回 null（不拼路径）。 */
export function planPathForAsset(workspace: string, assetId: string): string | null {
  if (!ASSET_ID.test(assetId)) return null;
  return join(workspace, OPS_ASSETS_RELATIVE_DIR, `${assetId}.plan.json`);
}

function parseIsoWithTz(value: unknown): number {
  if (typeof value !== 'string' || !ISO_WITH_TZ.test(value)) return NaN;
  return Date.parse(value);
}

/** 校验一条合规记录，problems 里每条都带「是什么 + 怎么办」。返回 checkedAt 毫秒。 */
function checkRecord(record: unknown, label: string, problems: string[]): number | null {
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    problems.push(`${label} 缺失：合规关还没跑，或跑了没把结论写进 plan.json`);
    return null;
  }
  const entry = record as Record<string, unknown>;
  if (entry.verdict === 'fail') {
    problems.push(
      `${label}.verdict 是 fail：合规关没过，不许往下走（改不动就停在 draft 报人，见 compliance-gate.md「自改循环」）`,
    );
  } else if (entry.verdict !== 'pass') {
    problems.push(`${label}.verdict 只能是 "pass" 或 "fail"，当前是 ${JSON.stringify(entry.verdict)}`);
  }
  const checkedAt = parseIsoWithTz(entry.checkedAt);
  if (Number.isNaN(checkedAt)) {
    problems.push(
      `${label}.checkedAt 必须是带时区的 ISO 时间（如 2026-12-20T10:30:00+08:00），当前是 ${JSON.stringify(entry.checkedAt)}`,
    );
  }
  if (entry.rounds !== undefined) {
    if (!Number.isInteger(entry.rounds) || (entry.rounds as number) < 1 || (entry.rounds as number) > 3) {
      problems.push(
        `${label}.rounds 只能是 1–3 的整数（自改循环最多 3 轮），当前是 ${JSON.stringify(entry.rounds)}`,
      );
    }
  }
  return Number.isNaN(checkedAt) ? null : checkedAt;
}

/**
 * 纯函数：校验 plan.json 的发布前合规结论（对应脚本 `--stage publish`）。
 * `now` 由调用方传入，测试里不依赖真实时钟。
 */
export function validatePublishCompliance(plan: unknown, now: number): ComplianceCheckResult {
  if (!plan || typeof plan !== 'object' || Array.isArray(plan)) {
    return { ok: false, problems: ['plan.json 不是对象'] };
  }
  const problems: string[] = [];
  const rawCompliance = (plan as Record<string, unknown>).compliance;
  const compliance =
    rawCompliance && typeof rawCompliance === 'object' && !Array.isArray(rawCompliance)
      ? (rawCompliance as Record<string, unknown>)
      : {};

  const checkNotFuture = (at: number | null, label: string) => {
    if (at !== null && at > now + FUTURE_SKEW_MS) {
      problems.push(
        `${label}.checkedAt 在未来（${new Date(at).toISOString()}）：写错了时间，或拿计划时间顶替了实际检查时间`,
      );
    }
  };

  const planAt = checkRecord(compliance.plan, 'compliance.plan', problems);
  checkNotFuture(planAt, 'compliance.plan');

  const publishAt = checkRecord(compliance.publish, 'compliance.publish', problems);
  checkNotFuture(publishAt, 'compliance.publish');

  if (planAt !== null && publishAt !== null && publishAt < planAt) {
    problems.push('compliance.publish.checkedAt 早于 compliance.plan.checkedAt：发布前这一遍要在 plan 之后重跑');
  }
  if (publishAt !== null && now - publishAt > PUBLISH_RECORD_MAX_AGE_MS) {
    problems.push(
      `compliance.publish.checkedAt 超过 24 小时（${new Date(publishAt).toISOString()}）：成品或文案可能已经改过，发布前这一遍要重跑并重写结论`,
    );
  }

  if (problems.length > 0) return { ok: false, problems };
  const publish = compliance.publish as Record<string, unknown>;
  return {
    ok: true,
    problems: [],
    verdict: String(publish.verdict),
    checkedAt: String(publish.checkedAt),
  };
}

/** 读工作区里的 `ops/assets/<assetId>.plan.json` 并校验发布前合规结论。 */
export async function checkPublishCompliance(
  workspace: string,
  assetId: string,
  now: number = Date.now(),
): Promise<ComplianceCheckResult> {
  const file = planPathForAsset(workspace, assetId);
  if (!file) {
    return { ok: false, problems: [`assetId 不合法（${JSON.stringify(assetId)}）：只能是台账生成的 id`] };
  }
  let plan: unknown;
  try {
    plan = JSON.parse(await readFile(file, 'utf8'));
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    return { ok: false, problems: [`读不到 plan.json（${file}）：${reason}`] };
  }
  return validatePublishCompliance(plan, now);
}
