#!/usr/bin/env node
// 合规关结论的机器闸门：校验 plan.json 里的 compliance 记录。
//
// 为什么要有这个东西：合规关（compliance-gate.md）判「这句话会不会被平台处理」
// 靠人读规则，机器判不了；但「有没有跑过、结论是什么、是不是发布前刚跑的」机器
// 可以卡。之前这三件事全靠 prompt 自觉 —— 忘了跑、跑了不通过、通过后又改了文案，
// 机器都看不见，发布照走。
//
// 所以每次跑完合规关，把结论写进 plan.json 的 compliance 字段（plan 确认前写
// compliance.plan，发布前写 compliance.publish），本脚本校验它：
// - 有结论，且 verdict 是 pass（fail 也要写 —— 写 fail 的会被拦住，不会当成「还没跑」）；
// - checkedAt 是带时区的 ISO 时间，顺序对（plan 不晚于 confirmedAt；publish 不早于 plan）；
// - publish 结论在 24 小时内（成品 / 文案改过就要重跑，旧结论不算数）。
//
// 用法：
//   node compliance-check.mjs --stage plan    --file ops/assets/<id>.plan.json
//   node compliance-check.mjs --stage publish --file ops/assets/<id>.plan.json
//   node compliance-check.mjs --stage publish ops/assets/<id>.plan.json   # 位置参数等价于 --file
//
// stdout 只有 JSON：{ ok, stage, problems:[…] }（通过时带 verdict / checkedAt）。
// 退出码：0 = 放行；7 = 不许往下走（合规结论缺失 / fail / 时间不对 / 文件读不出）；2 = 用法错误。

import { readFile } from 'node:fs/promises';

/** 不通过时的退出码，与 content-guard.mjs 一致：调用方据它区分「闸门拦住」和「脚本自己崩了」。 */
const EXIT_BLOCK = 7;
const EXIT_USAGE = 2;

/** 发布前结论的保鲜期：超过它说明成品 / 文案可能改过，必须重跑合规关。 */
const PUBLISH_RECORD_MAX_AGE_MS = 24 * 60 * 60 * 1000;

/** 允许的时钟偏差：checkedAt 略超前于本机现在不算错。 */
const FUTURE_SKEW_MS = 5 * 60 * 1000;

/** 带时区的 ISO 8601：`2026-12-20T10:30:00+08:00` / `...Z` / 带毫秒。 */
const ISO_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/;

function die(msg) {
  console.error(msg);
  process.exit(EXIT_USAGE);
}

function out(obj) {
  console.log(JSON.stringify(obj, null, 2));
}

function parseArgs(argv) {
  const args = argv.slice(2);
  let stage = null;
  let file = null;
  for (let i = 0; i < args.length; i += 1) {
    const token = args[i];
    if (token === '--stage') {
      stage = args[i + 1];
      if (stage === undefined) die('--stage 缺值（plan | publish）');
      i += 1;
    } else if (token === '--file' || token === '-f') {
      file = args[i + 1];
      if (file === undefined) die('--file 缺值');
      i += 1;
    } else if (token.startsWith('-')) {
      die(`不认识的参数：${token}`);
    } else if (file === null) {
      file = token;
    } else {
      die(`多出来的参数：${token}`);
    }
  }
  if (stage !== 'plan' && stage !== 'publish') {
    die('必须给 --stage plan 或 --stage publish');
  }
  if (!file) die('必须给 --file <plan.json>（或位置参数）');
  return { stage, file };
}

function parseIsoWithTz(value) {
  if (typeof value !== 'string' || !ISO_WITH_TZ.test(value)) return NaN;
  return Date.parse(value);
}

/**
 * 校验一条合规记录。problems 里每条都带「是什么 + 怎么办」，读到的人不用再翻规则。
 * 返回 checkedAt 的 epoch 毫秒；不合法时返回 null。
 */
function checkRecord(record, label, problems) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    problems.push(`${label} 缺失：合规关还没跑，或跑了没把结论写进 plan.json`);
    return null;
  }
  if (record.verdict === 'fail') {
    problems.push(
      `${label}.verdict 是 fail：合规关没过，不许往下走（改不动就停在 draft 报人，见 compliance-gate.md「自改循环」）`,
    );
  } else if (record.verdict !== 'pass') {
    problems.push(`${label}.verdict 只能是 "pass" 或 "fail"，当前是 ${JSON.stringify(record.verdict)}`);
  }
  const checkedAt = parseIsoWithTz(record.checkedAt);
  if (Number.isNaN(checkedAt)) {
    problems.push(
      `${label}.checkedAt 必须是带时区的 ISO 时间（如 2026-12-20T10:30:00+08:00），当前是 ${JSON.stringify(record.checkedAt)}`,
    );
  }
  if (record.rounds !== undefined) {
    if (!Number.isInteger(record.rounds) || record.rounds < 1 || record.rounds > 3) {
      problems.push(
        `${label}.rounds 只能是 1–3 的整数（自改循环最多 3 轮），当前是 ${JSON.stringify(record.rounds)}`,
      );
    }
  }
  return Number.isNaN(checkedAt) ? null : checkedAt;
}

async function main() {
  const { stage, file } = parseArgs(process.argv);
  const problems = [];

  let plan;
  try {
    plan = JSON.parse(await readFile(file, 'utf8'));
  } catch (err) {
    problems.push(`读不到 plan.json（${file}）：${err.message}`);
    out({ ok: false, stage, problems });
    process.exit(EXIT_BLOCK);
  }
  if (!plan || typeof plan !== 'object' || Array.isArray(plan)) {
    problems.push(`plan.json（${file}）不是对象`);
    out({ ok: false, stage, problems });
    process.exit(EXIT_BLOCK);
  }

  const compliance =
    plan.compliance && typeof plan.compliance === 'object' && !Array.isArray(plan.compliance)
      ? plan.compliance
      : {};
  const now = Date.now();

  const checkNotFuture = (at, label) => {
    if (at !== null && at > now + FUTURE_SKEW_MS) {
      problems.push(
        `${label}.checkedAt 在未来（${new Date(at).toISOString()}）：写错了时间，或拿计划时间顶替了实际检查时间`,
      );
    }
  };

  const planAt = checkRecord(compliance.plan, 'compliance.plan', problems);
  checkNotFuture(planAt, 'compliance.plan');

  if (stage === 'plan') {
    // plan 确认前写的结论不能晚于确认时间 —— 先确认再补检查等于没查。
    const confirmedAt = parseIsoWithTz(plan.confirmedAt);
    if (planAt !== null && !Number.isNaN(confirmedAt) && planAt > confirmedAt) {
      problems.push('compliance.plan.checkedAt 晚于 confirmedAt：结论要在确认 plan 之前写');
    }
  } else {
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
  }

  if (problems.length > 0) {
    out({ ok: false, stage, problems });
    process.exit(EXIT_BLOCK);
  }

  const record = stage === 'plan' ? compliance.plan : compliance.publish;
  out({ ok: true, stage, verdict: record.verdict, checkedAt: record.checkedAt });
}

await main();
