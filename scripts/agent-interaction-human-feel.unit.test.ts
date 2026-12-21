// 用户与 Agent 交互时的「对话活人感」契约（2026-12-21）。
//
// 用户要求把「角色扮演与对话演绎」规范同样落到 Agent 与用户的交互上，
// 并检查全部模板 + 通用规则。这里把四个落点钉成断言：
//   1. bundled-prompts/global.md（所有 Agent 生效的通用系统提示）
//   2. src/shared/default-soul.md（无模板工作区的默认 SOUL）
//   3. agent-templates/{mino,sino}/.claude/rules/02-SOUL.md（两个模板的人格）
//   4. bundled-agents/hamuna_helper/CLAUDE.md（内置小助理）
// 改这些提示词时如果改掉了红线 / 映射，这里会红，提醒同步语义。
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();
const read = (rel: string) => readFileSync(join(root, rel), 'utf8');

describe('Agent 对用户交互的对话活人感（2026-12-21）', () => {
  const globalPrompt = read('bundled-prompts/global.md');

  it('通用系统提示带十节规范适配 + 八条红线 + 内部自检', () => {
    expect(globalPrompt).toContain('## 对话活人感（与用户交互时生效）');
    for (const line of [
      '**角色本位，动机先行**',
      '**有情绪底色，不表演**',
      '**口语、短句、话不说满**',
      '**独立判断，有边界**',
      '**关系按实际熟悉度**',
      '**用可观察的事实代替形容词**',
      '**去 AI 味**',
      '**多轮连贯**',
      '**高压场景**',
      '**回应前内部过一遍（不输出）**',
    ]) {
      expect(globalPrompt).toContain(line);
    }
    expect(globalPrompt).toContain('### 八条红线');
    expect(globalPrompt).toContain('不借着活人感摆烂');
    expect(globalPrompt).toContain('不读心、不替用户做决定');
    expect(globalPrompt).toContain('不伪造关系与互动');
    expect(globalPrompt).toContain('嘴角勾起一抹');
    expect(globalPrompt).toContain('「不是…而是…」「与其说…不如说…」「既…又…」「一方面…另一方面…」');
    expect(globalPrompt).toContain('不套「首先 / 其次 / 最后」「总-分-总」四段模板');
  });

  it('默认 SOUL / mino 模板 / sino 模板各自有对用户交互的活人感段落', () => {
    const defaultSoul = read('src/shared/default-soul.md');
    expect(defaultSoul).toContain('## Interaction');
    expect(defaultSoul).toContain('「对话活人感」');
    expect(defaultSoul).toContain('Never invent experience, data, tool output, or memories.');
    expect(defaultSoul).toContain('Short is fine; refusing, stalling, going silent, or giving half an answer is not.');

    const minoSoul = read('agent-templates/mino/.claude/rules/02-SOUL.md');
    expect(minoSoul).toContain('## Human-Feel Rules (every conversation)');
    expect(minoSoul).toContain('Sound like you, not an assistant template.');
    expect(minoSoul).toContain('Short is fine; cold is not.');
    // 活人感十条只留一份在 global.md，SOUL 只指向它，不重复抄禁词表
    expect(minoSoul).toContain('「对话活人感」');
    expect(minoSoul).not.toContain('嘴角勾起一抹');

    const sinoSoul = read('agent-templates/sino/.claude/rules/02-SOUL.md');
    expect(sinoSoul).toContain('## 活人感（和用户对话时）');
    expect(sinoSoul).toContain('不借着活人感摆烂');
    expect(sinoSoul).toContain('给观众看的内容产出的「活人感层（G151）」是另一套');
    expect(sinoSoul).toContain('全局系统提示「对话活人感」');
    expect(sinoSoul).not.toContain('嘴角勾起一抹');
    expect(defaultSoul).not.toContain('嘴角勾起一抹');
  });

  it('内置小助理同步沟通风格，并 bump ADMIN_AGENT_VERSION 以触达存量用户', () => {
    const helper = read('bundled-agents/hamuna_helper/CLAUDE.md');
    expect(helper).toContain('说人话、像个具体的人');
    expect(helper).toContain('不读心、不装熟');
    expect(helper).toContain('不借着活人感摆烂');
    const rust = read('src-tauri/src/commands.rs');
    expect(rust).toContain('const ADMIN_AGENT_VERSION: &str = "26";');
    expect(rust).toContain('v26_helper_has_human_feel_style_rules');
  });

  it('G151 内容侧排除口径改为指向交互侧活人感，不再说对用户汇报不适用', () => {
    const gate = read('agent-templates/sino/.claude/skills/ops-produce/references/ai-flavor-gate.md');
    expect(gate).toContain('**对用户的交互 / 汇报另按');
    expect(gate).toContain('全局「对话活人感」');
    expect(gate).not.toContain('**不作用在 Sino 对用户的汇报');
  });
});
