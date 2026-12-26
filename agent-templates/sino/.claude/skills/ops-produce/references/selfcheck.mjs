#!/usr/bin/env node
// 自检门（G137）的机器闸门：校验选题 check 与制作 selfCheck 结论。
//
// 为什么要有这个东西：选题的五道硬门 + 自我批判 + 同质取证，以及制作阶段的
// 去 AI 味门 / 综合质量闸 / 平台规格二值项，判「内容好不好、有没有同款」靠模型，
// 机器判不了；但「有没有跑过、结论是什么、分数够不够、是不是成品刚跑的」机器
// 可以卡。之前全靠 prompt 自觉 —— 忘跑、没过、过了又改文案，机器都看不见。
//
// 三种阶段：
//   --stage topic --file ops/topics/<slug>.check.json
//       选题新建前的自检记录（五道硬门 verdict + 证据、差异化门的同质取证、
//       自我批判四问）。
//   --stage plan  --file ops/assets/<id>.plan.json
//       文字阶段 / plan 确认前的自检结论：selfCheck.plan 里去 AI 味门（≥45/50）
//       与综合质量闸（≥35/50）都要 pass。
//   --stage ready --file ops/assets/<id>.plan.json
//       成品阶段 / 置 ready 前的自检结论：compliance.plan + selfCheck.plan +
//       selfCheck.ready（含平台规格二值项）都 pass；ready 不早于 plan，且距现在
//       不超过 24 小时。
//
// stdout 只有 JSON：{ ok, stage, problems:[…], verdict?, checkedAt? }。
// 退出码与 compliance-check.mjs 同构：0 = 放行；7 = 不许往下走；2 = 用法错误。
//
// 服务端有一份同规则实现（`src-tauri/src/ops_store.rs` 的
// `validate_topic_selfcheck` / `validate_produce_selfcheck`），两边用
// `scripts/fixtures/sino-selfcheck/cases.json` 做 cross-check 单测。

import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { scanDeai, parseAllowlist } from './deai-check.mjs';

/** 不通过时的退出码，与 compliance-check.mjs 一致。 */
const EXIT_BLOCK = 7;
const EXIT_USAGE = 2;

/** ready 结论的保鲜期：超过它说明成品可能改过，必须重跑成品阶段自检。 */
const READY_RECORD_MAX_AGE_MS = 24 * 60 * 60 * 1000;

/** 允许的时钟偏差：checkedAt 略超前于本机现在不算错。 */
const FUTURE_SKEW_MS = 5 * 60 * 1000;

/** 带时区的 ISO 8601：`2026-12-20T10:30:00+08:00` / `...Z` / 带毫秒。 */
const ISO_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/;

const TOPIC_GATES = ['demand', 'difference', 'feasibility', 'compliance', 'series'];
const COUNTERINTUITIVE_KEYS = ['commonBelief', 'claim', 'evidence', 'boundary'];
const SELF_CRITIQUE_KEYS = ['failure', 'whyOthers', 'downside', 'angleDurability'];
const SCORE_GATES = [
  ['aiFlavor', 45],
  ['quality', 35],
];
// 去 AI 味门五维顺序：直接性 / 节奏 / 信任度 / 活人感 / 精炼度。
// 总分够不等于活人感够（G151）：活人感单项 ≥8，Rust store 同规则。
const SCORE_DIMENSION_FLOORS = {
  aiFlavor: [{ index: 3, min: 8, name: '活人感' }],
};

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
      if (stage === undefined) die('--stage 缺值（topic | plan | ready）');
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
  if (stage !== 'topic' && stage !== 'plan' && stage !== 'ready') {
    die('必须给 --stage topic、--stage plan 或 --stage ready');
  }
  if (!file) die('必须给 --file <check.json 或 plan.json>（或位置参数）');
  return { stage, file };
}

function isObj(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function nonEmptyStr(value) {
  return typeof value === 'string' && value.trim() !== '';
}

/** http(s) 链接：有协议、有主机名、无空白。不做网络可达校验（机器闸只看形状）。 */
function isHttpUrl(value) {
  return typeof value === 'string' && !/\s/.test(value) && /^https?:\/\/[^/?#]+/.test(value);
}

function finiteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function parseIsoWithTz(value) {
  if (typeof value !== 'string' || !ISO_WITH_TZ.test(value)) return null;
  const at = Date.parse(value);
  return Number.isNaN(at) ? null : at;
}

function checkNotFuture(at, label, now, problems) {
  if (at !== null && at > now + FUTURE_SKEW_MS) {
    problems.push(
      `${label}.checkedAt 在未来（${new Date(at).toISOString()}）：写错了时间，或拿计划时间顶替了实际检查时间`,
    );
  }
}

/**
 * 校验一条带 verdict / checkedAt / rounds 的自检结论。
 * 返回 checkedAt 的 epoch 毫秒；不合法时返回 null。
 */
function checkStamp(record, label, problems) {
  if (!isObj(record)) {
    problems.push(`${label} 缺失：自检还没跑，或跑了没把结论写进文件`);
    return null;
  }
  if (record.verdict === 'fail') {
    problems.push(`${label}.verdict 是 fail：自检没过，不许往下走（改不动就停 draft / 换题报人）`);
  } else if (record.verdict !== 'pass') {
    problems.push(`${label}.verdict 只能是 "pass" 或 "fail"，当前是 ${JSON.stringify(record.verdict)}`);
  }
  const checkedAt = parseIsoWithTz(record.checkedAt);
  if (checkedAt === null) {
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
  return checkedAt;
}

function checkEvidenceGate(gates, key, label, problems) {
  const gate = isObj(gates) ? gates[key] : undefined;
  if (!isObj(gate)) {
    problems.push(`${label}.gates.${key} 缺失：五道硬门缺一不可`);
    return null;
  }
  if (gate.verdict === 'fail') {
    problems.push(`${label}.gates.${key}.verdict 是 fail：这道门没过`);
  } else if (gate.verdict !== 'pass') {
    problems.push(`${label}.gates.${key}.verdict 只能是 "pass" 或 "fail"，当前是 ${JSON.stringify(gate.verdict)}`);
  }
  if (!nonEmptyStr(gate.evidence)) {
    problems.push(`${label}.gates.${key}.evidence 不能为空：结论要附证据`);
  }
  return gate;
}

function checkCounterintuitive(differenceGate, label, problems) {
  const c = isObj(differenceGate) ? differenceGate.counterintuitive : undefined;
  if (!isObj(c)) {
    problems.push(
      `${label}.gates.difference.counterintuitive 缺失：差异化门要交反常识四项（commonBelief / claim / evidence / boundary）。写不出有依据的反转就换角度或换方向，不许用常识版占位`,
    );
    return;
  }
  const hints = {
    commonBelief: '目标观众真的相信 / 正在做的那句常识',
    claim: '与常识相反的一句话判断，和 --angle 同一句',
    evidence: '至少一条可验证依据 + 一句机制解释',
    boundary: '在什么条件下成立、什么条件下反过来',
  };
  for (const key of COUNTERINTUITIVE_KEYS) {
    if (!nonEmptyStr(c[key])) {
      problems.push(`${label}.gates.difference.counterintuitive.${key} 不能为空：${hints[key]}`);
    }
  }
}

function checkSimilarity(differenceGate, label, now, problems) {
  const sim = isObj(differenceGate) ? differenceGate.similarity : undefined;
  if (!isObj(sim)) {
    problems.push(`${label}.gates.difference.similarity 缺失：同质搜索是差异化门的取证`);
    return;
  }
  if (!Array.isArray(sim.queries) || sim.queries.length === 0 || !sim.queries.every(nonEmptyStr)) {
    problems.push(`${label}.gates.difference.similarity.queries 必须是非空的搜索词数组`);
  }
  if (!Array.isArray(sim.platforms) || !sim.platforms.every(nonEmptyStr)) {
    problems.push(`${label}.gates.difference.similarity.platforms 必须是平台 id 数组`);
  } else {
    if (!sim.platforms.includes('web')) {
      problems.push(`${label}.gates.difference.similarity.platforms 必须包含 "web"（站外通用检索）`);
    }
    if (!sim.platforms.some((p) => p !== 'web')) {
      problems.push(`${label}.gates.difference.similarity.platforms 必须包含目标发布平台`);
    }
  }
  // 同质取证的样本：只有 queries + verdict 时 Agent 写个 unique 就能过，
  // 事后没人能复查它到底搜了什么。每个列出的平台至少一条真实结果链接，
  // 链接要带对应的标题、文案、评论反馈，光贴 URL 说明不了它跟本题什么关系。
  const listed = Array.isArray(sim.platforms) ? sim.platforms.filter(nonEmptyStr) : [];
  const sampleFields = [
    ['title', '标题'],
    ['copy', '文案'],
    ['commentFeedback', '评论反馈'],
  ];
  if (!Array.isArray(sim.samples) || sim.samples.length === 0) {
    problems.push(
      `${label}.gates.difference.similarity.samples 必须是非空的结果样本数组（每项 { platform, url, title, copy, commentFeedback }）`,
    );
  } else {
    const covered = new Set();
    sim.samples.forEach((sample, i) => {
      const at = `${label}.gates.difference.similarity.samples[${i}]`;
      if (!isObj(sample)) {
        problems.push(`${at} 必须是对象 { platform, url, title, copy, commentFeedback }`);
        return;
      }
      if (!nonEmptyStr(sample.platform) || !listed.includes(sample.platform)) {
        problems.push(
          `${at}.platform 必须是 platforms 里列出的平台 id，当前是 ${JSON.stringify(sample.platform)}`,
        );
      } else {
        covered.add(sample.platform);
      }
      if (!isHttpUrl(sample.url)) {
        problems.push(`${at}.url 必须是真实结果的 http(s) 链接，当前是 ${JSON.stringify(sample.url)}`);
      }
      for (const [key, label2] of sampleFields) {
        if (!nonEmptyStr(sample[key])) {
          problems.push(`${at}.${key} 必须是非空字符串（${label2}）`);
        }
      }
    });
    for (const platform of listed) {
      if (!covered.has(platform)) {
        problems.push(
          `${label}.gates.difference.similarity.samples 缺平台 ${platform} 的样本：platforms 里列了它就得给一条搜到的结果链接`,
        );
      }
    }
  }
  if (sim.verdict === 'block') {
    problems.push(`${label}.gates.difference.similarity.verdict 是 block：同类内容已被占位，差异化门没过`);
  } else if (sim.verdict !== 'unique' && sim.verdict !== 'adaptable') {
    problems.push(
      `${label}.gates.difference.similarity.verdict 只能是 "unique" / "adaptable" / "block"，当前是 ${JSON.stringify(sim.verdict)}`,
    );
  }
  const searchedAt = parseIsoWithTz(sim.searchedAt);
  if (searchedAt === null) {
    problems.push(
      `${label}.gates.difference.similarity.searchedAt 必须是带时区的 ISO 时间，当前是 ${JSON.stringify(sim.searchedAt)}`,
    );
  } else if (searchedAt > now + FUTURE_SKEW_MS) {
    problems.push(`${label}.gates.difference.similarity.searchedAt 在未来：取证时间不能早于现在`);
  }
}

function checkScoreGate(gates, key, min, label, problems) {
  const gate = isObj(gates) ? gates[key] : undefined;
  if (!isObj(gate)) {
    problems.push(`${label}.gates.${key} 缺失`);
    return;
  }
  if (gate.verdict === 'fail') {
    problems.push(`${label}.gates.${key}.verdict 是 fail：这道闸没过`);
  } else if (gate.verdict !== 'pass') {
    problems.push(`${label}.gates.${key}.verdict 只能是 "pass" 或 "fail"，当前是 ${JSON.stringify(gate.verdict)}`);
  }
  let sum = null;
  if (!Array.isArray(gate.scores) || gate.scores.length !== 5) {
    problems.push(`${label}.gates.${key}.scores 必须是 5 维分数的数组`);
  } else {
    let total = 0;
    let valid = true;
    for (const score of gate.scores) {
      if (!Number.isInteger(score) || score < 1 || score > 10) {
        problems.push(`${label}.gates.${key}.scores 每项必须是 1–10 的整数`);
        valid = false;
        break;
      }
      total += score;
    }
    if (valid) {
      sum = total;
      for (const floor of SCORE_DIMENSION_FLOORS[key] ?? []) {
        if (gate.scores[floor.index] < floor.min) {
          problems.push(
            `${label}.gates.${key}.scores[${floor.index}]（${floor.name}）${gate.scores[floor.index]} 低于单项门槛 ${floor.min}`,
          );
        }
      }
    }
  }
  if (sum !== null) {
    if (!Number.isInteger(gate.total) || gate.total !== sum) {
      problems.push(`${label}.gates.${key}.total 必须等于五维分数之和（${sum}）`);
    } else if (gate.total < min) {
      problems.push(`${label}.gates.${key}.total ${gate.total} 低于门槛 ${min}（满分 50）`);
    }
  }
}

function checkPlatformSpec(gates, problems) {
  const spec = isObj(gates) ? gates.platformSpec : undefined;
  if (!isObj(spec)) {
    problems.push(
      'selfCheck.ready.gates.platformSpec 缺失：成品阶段要填平台规格二值项（标题 / 正文字数、图片数、时长）',
    );
    return;
  }
  if (spec.verdict === 'fail') {
    problems.push('selfCheck.ready.gates.platformSpec.verdict 是 fail：成品不满足平台规格');
  } else if (spec.verdict !== 'pass') {
    problems.push(
      `selfCheck.ready.gates.platformSpec.verdict 只能是 "pass" 或 "fail"，当前是 ${JSON.stringify(spec.verdict)}`,
    );
  }
  if (!Array.isArray(spec.checks) || spec.checks.length === 0) {
    problems.push('selfCheck.ready.gates.platformSpec.checks 必须是非空数组');
    return;
  }
  spec.checks.forEach((check, index) => {
    const p = `selfCheck.ready.gates.platformSpec.checks[${index}]`;
    if (!isObj(check)) {
      problems.push(`${p} 必须是对象`);
      return;
    }
    if (!nonEmptyStr(check.item)) problems.push(`${p}.item 必须是非空字符串`);
    if (!finiteNumber(check.measured) || !finiteNumber(check.limit)) {
      problems.push(`${p}.measured 和 .limit 必须是数字`);
      return;
    }
    if (check.measured > check.limit) {
      problems.push(`${p}.measured ${check.measured} 超过上限 ${check.limit}`);
    }
    if (check.min !== undefined) {
      if (!finiteNumber(check.min)) {
        problems.push(`${p}.min 必须是数字`);
      } else if (check.measured < check.min) {
        problems.push(`${p}.measured ${check.measured} 低于下限 ${check.min}`);
      }
    }
  });
}

function validateTopic(record, now, problems) {
  if (!isObj(record)) {
    problems.push('选题自检文件不是 JSON 对象');
    return null;
  }
  if (record.stage !== 'topic') {
    problems.push(`stage 必须是 "topic"，当前是 ${JSON.stringify(record.stage)}`);
  }
  const checkedAt = checkStamp(record, 'check', problems);
  checkNotFuture(checkedAt, 'check', now, problems);

  for (const key of TOPIC_GATES) {
    const gate = checkEvidenceGate(record.gates, key, 'check', problems);
    if (key === 'difference') {
      checkCounterintuitive(gate, 'check', problems);
      checkSimilarity(gate, 'check', now, problems);
    }
  }

  const critique = record.selfCritique;
  if (!isObj(critique)) {
    problems.push('selfCritique 缺失：自我批判四问要逐条写答案');
  } else {
    for (const key of SELF_CRITIQUE_KEYS) {
      if (!nonEmptyStr(critique[key])) {
        problems.push(`selfCritique.${key} 不能为空`);
      }
    }
  }
  return record;
}

function checkPlanEnvelope(plan, problems) {
  if (plan.version !== 1) {
    problems.push(`plan.json 的 version 必须是 1，当前是 ${JSON.stringify(plan.version)}`);
  }
  for (const key of ['assetId', 'topicId']) {
    if (!nonEmptyStr(plan[key])) {
      problems.push(
        `plan.json 的 ${key} 必须是非空字符串（envelope 字段）；只装 selfCheck 的壳不是 plan`,
      );
    }
  }
  if (!isObj(plan.steps)) {
    problems.push(
      'plan.json 的 steps 必须是对象（按 form 写的 title / body / script / scenes 等正文内容）；只写 selfCheck 的 plan.json 不是 plan',
    );
  }
}

function validatePlanPart(plan, now, problems) {
  checkPlanEnvelope(plan, problems);
  const selfCheck = isObj(plan.selfCheck) ? plan.selfCheck : {};
  const planRecord = selfCheck.plan;
  const planAt = checkStamp(planRecord, 'selfCheck.plan', problems);
  checkNotFuture(planAt, 'selfCheck.plan', now, problems);
  if (isObj(planRecord)) {
    for (const [key, min] of SCORE_GATES) {
      checkScoreGate(planRecord.gates, key, min, 'selfCheck.plan', problems);
    }
  }
  const confirmedAt = parseIsoWithTz(plan.confirmedAt);
  if (planAt !== null && confirmedAt !== null && planAt > confirmedAt) {
    problems.push('selfCheck.plan.checkedAt 晚于 confirmedAt：结论要在确认 plan 之前写');
  }
  return planAt;
}

function validateReady(plan, now, problems) {
  const compliance = isObj(plan.compliance) ? plan.compliance : {};
  const complianceAt = checkStamp(compliance.plan, 'compliance.plan', problems);
  checkNotFuture(complianceAt, 'compliance.plan', now, problems);

  const planAt = validatePlanPart(plan, now, problems);

  const selfCheck = isObj(plan.selfCheck) ? plan.selfCheck : {};
  const readyRecord = selfCheck.ready;
  const readyAt = checkStamp(readyRecord, 'selfCheck.ready', problems);
  checkNotFuture(readyAt, 'selfCheck.ready', now, problems);
  if (isObj(readyRecord)) {
    for (const [key, min] of SCORE_GATES) {
      checkScoreGate(readyRecord.gates, key, min, 'selfCheck.ready', problems);
    }
    checkPlatformSpec(readyRecord.gates, problems);
  }
  if (planAt !== null && readyAt !== null && readyAt < planAt) {
    problems.push('selfCheck.ready.checkedAt 早于 selfCheck.plan.checkedAt：成品阶段这一遍要在 plan 之后重跑');
  }
  if (readyAt !== null && now - readyAt > READY_RECORD_MAX_AGE_MS) {
    problems.push(
      `selfCheck.ready.checkedAt 超过 24 小时（${new Date(readyAt).toISOString()}）：成品可能已经改过，置 ready 前这一遍要重跑并重写结论`,
    );
  }
  return readyRecord;
}

/**
 * G165：plan / ready 阶段顺带机械扫 `ops/assets/<assetId>.copy.md`。
 * copy.md 不存在就跳过（不是所有阶段都有文案基稿，fixture / 壳 plan 不因此失败）。
 * 只把 hard 命中记成 problems；soft 由 Agent 改稿时按保真层裁决，不毙稿。
 */
async function checkCopyDeai(planFile, assetId, problems) {
  if (!isSafeAssetId(assetId)) {
    return;
  }
  const copyFile = join(dirname(resolve(planFile)), `${assetId}.copy.md`);
  if (!existsSync(copyFile)) {
    return;
  }
  let text;
  try {
    text = await readFile(copyFile, 'utf8');
  } catch {
    problems.push(`读不到 ${copyFile}：${assetId}.copy.md 存在但读取失败`);
    return;
  }
  const allowPath = join(dirname(copyFile), 'deai-allow.txt');
  // 白名单读 ops/ 下与 assets 同级的位置，其次 copy.md 同目录
  let allow = [];
  for (const candidate of [join(dirname(dirname(copyFile)), 'deai-allow.txt'), allowPath]) {
    if (existsSync(candidate)) {
      try {
        allow = parseAllowlist(await readFile(candidate, 'utf8'));
        break;
      } catch {
        // 读不到白名单就按无豁免扫
      }
    }
  }
  const result = scanDeai(text, { allow });
  if (result.hardCount > 0) {
    for (const hit of result.hard) {
      problems.push(
        `去 AI 味机械扫描命中「${hit.type}」（ops/assets/${assetId}.copy.md 第 ${hit.line} 行）：${hit.excerpt} —— ${hit.hint}；真对比 / 事实纠正句把原句片段写进 ops/deai-allow.txt 豁免`,
      );
    }
  }
}

/** 与 ops_store.rs::is_valid_asset_id 同形：只许字母数字开头 + 字母数字下划线连字符。 */
function isSafeAssetId(id) {
  return typeof id === 'string' && /^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(id);
}

async function main() {
  const { stage, file } = parseArgs(process.argv);
  const problems = [];

  let doc;
  try {
    doc = JSON.parse(await readFile(file, 'utf8'));
  } catch (err) {
    problems.push(`读不到文件（${file}）：${err.message}`);
    out({ ok: false, stage, problems });
    process.exit(EXIT_BLOCK);
  }
  const now = Date.now();

  let record;
  if (stage === 'topic') {
    record = validateTopic(doc, now, problems);
  } else {
    if (!isObj(doc)) {
      problems.push(`plan.json（${file}）不是对象`);
    } else if (stage === 'plan') {
      record = isObj(doc.selfCheck) ? doc.selfCheck.plan : undefined;
      validatePlanPart(doc, now, problems);
    } else {
      record = isObj(doc.selfCheck) ? doc.selfCheck.ready : undefined;
      validateReady(doc, now, problems);
    }
    if (isObj(doc) && nonEmptyStr(doc.assetId)) {
      await checkCopyDeai(file, doc.assetId, problems);
    }
  }

  if (problems.length > 0) {
    out({ ok: false, stage, problems });
    process.exit(EXIT_BLOCK);
  }

  out({ ok: true, stage, verdict: record.verdict, checkedAt: record.checkedAt });
}

await main();
