import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// content-guard 的回归护栏。
//
// 这层存在的理由：闸门本身要是「漏一个就放行」，那它比没有更糟 —— 它给了一种
// 「已经查过了」的错觉。所以正例（必须拦）和反例（必须放行）都要钉住，
// 尤其那批**误伤**：`macOS 10.15.7` / semver 被当成私网 IP 拦掉，会让好稿子发不出去，
// 然后人学会加 `|| true`，闸门就形同虚设。
//
// 跑真的脚本（spawn node），不抄一份逻辑过来测：抄的那份会跟脚本分叉。

const SCRIPT = resolve(
  process.cwd(),
  'agent-templates/sino/.claude/skills/ops-produce/references/content-guard.mjs',
);

interface GuardResult {
  ok: boolean;
  blocks: Array<{ category: string; masked: string; snippet: string; line: number }>;
  warns: Array<{ category: string; masked: string; snippet: string; line: number }>;
}

function run(text: string, extraArgs: string[] = []): { exit: number; out: GuardResult; raw: string } {
  const res = spawnSync(process.execPath, [SCRIPT, ...extraArgs], {
    input: text,
    encoding: 'utf8',
  });
  const raw = res.stdout ?? '';
  return { exit: res.status ?? -1, out: JSON.parse(raw) as GuardResult, raw };
}

function runText(text: string) {
  return run('', ['--text', text]);
}

const categories = (items: Array<{ category: string }>) => items.map((i) => i.category);

describe('content-guard：BLOCK 级（必须拦，退出码 7）', () => {
  it('sk- 开头的 API key', () => {
    const { exit, out } = runText('我的 key 是 sk-proj-abc123def456789xyz 别外传');
    expect(exit).toBe(7);
    expect(out.ok).toBe(false);
    expect(categories(out.blocks)).toContain('api-key');
  });

  it('键值形式的密钥', () => {
    const { exit, out } = runText('配置 api_key=abcd1234efgh5678 就行');
    expect(exit).toBe(7);
    expect(categories(out.blocks)).toContain('api-key');
  });

  it('Bearer 令牌', () => {
    const { exit, out } = runText('Authorization: Bearer abcdef1234567890xyz');
    expect(exit).toBe(7);
    expect(categories(out.blocks)).toContain('api-key');
  });

  it('本地 .hamuna 路径（~ / 绝对路径 / Windows 反斜杠都认）', () => {
    for (const text of [
      '配置在 ~/.hamuna/config.json',
      '/root/.hamuna/logs/x.log',
      'C:\\Users\\me\\.hamuna\\config.json',
    ]) {
      const { exit, out } = runText(text);
      expect(exit, text).toBe(7);
      expect(categories(out.blocks), text).toContain('internal-path');
    }
  });

  it('私网 / 代理 IP', () => {
    for (const ip of ['10.140.24.177:3128', '192.168.1.20', '172.20.3.4', '172.31.0.1']) {
      const { exit, out } = runText(`代理设成 ${ip}`);
      expect(exit, ip).toBe(7);
      expect(categories(out.blocks), ip).toContain('proxy-ip');
    }
  });

  it('内网域名与上游 API 域名', () => {
    const { exit, out } = runText('直接打 https://api.anthropic.com/v1/messages');
    expect(exit).toBe(7);
    expect(categories(out.blocks)).toContain('internal-host');
  });

  it('env 变量名', () => {
    const { exit, out } = runText('把 ANTHROPIC_AUTH_TOKEN 填进 .env');
    expect(exit).toBe(7);
    expect(categories(out.blocks)).toContain('env-name');
  });

  it('命中值打码，不回显原串', () => {
    const secret = 'sk-proj-abc123def456789xyz';
    const { raw } = runText(`key: ${secret}`);
    expect(raw).not.toContain(secret);
    expect(raw).toContain('***');
  });
});

describe('content-guard：WARN 级（只提醒，退出码 0）', () => {
  it('「由 AI 生成」不被拦', () => {
    const { exit, out } = runText('本文由 AI 生成，仅供参考');
    expect(exit).toBe(0);
    expect(out.ok).toBe(true);
    expect(categories(out.warns)).toContain('ai-disclosure');
  });

  it('Claude / 大模型 / system prompt 只告警', () => {
    const { exit, out } = runText('这期解读大模型论文，对比 Claude 和 system prompt 的影响');
    expect(exit).toBe(0);
    expect(out.blocks).toHaveLength(0);
    expect(out.warns.length).toBeGreaterThan(0);
  });
});

describe('content-guard：反例（误伤源必须放行）', () => {
  it('semver / macOS 版本号不是私网 IP', () => {
    // Easel 踩过的坑：私网三段共享 {2,3}，`10.15.7` / `10.3.2` 会被当成 10.x 私网地址。
    for (const text of ['macOS 10.15.7 版本', '升级到 10.3.2', 'Chromium 120.0.6099.71']) {
      const { exit, out } = runText(text);
      expect(exit, text).toBe(0);
      expect(out.blocks, text).toHaveLength(0);
    }
  });

  it('正常中文文案零命中（连 WARN 都没有）', () => {
    const { exit, out } = runText('秋天第一杯奶茶，配上这条围巾，温柔到犯规，姐妹们冲～');
    expect(exit).toBe(0);
    expect(out.blocks).toHaveLength(0);
    expect(out.warns).toHaveLength(0);
  });

  it('公开可写的联系方式与官网不算内部信息', () => {
    const { exit, out } = runText('客服热线 400-820-8820，官网 www.example.com 了解更多');
    expect(exit).toBe(0);
    expect(out.blocks).toHaveLength(0);
  });

  it('产品名 Hamuna 不带点号，不算本地路径', () => {
    const { exit, out } = runText('Hamuna 是我的桌面 AI 助手');
    expect(exit).toBe(0);
    expect(out.blocks).toHaveLength(0);
  });
});

describe('content-guard：输入形态与报告', () => {
  it('JSON 输入按字符串值逐行摊平，行号可用', () => {
    const plan = JSON.stringify({ shot: '正常的画面描述', voice: '代理 10.0.0.8 就行' });
    const { exit, out } = run('', ['--text', plan]);
    expect(exit).toBe(7);
    expect(out.blocks[0].line).toBe(2);
  });

  it('stdin 读文件内容，按行报行号', () => {
    const { exit, out } = run('# 标题\n正文 sk-ant-abcdefghijklmnop\n');
    expect(exit).toBe(7);
    expect(out.blocks[0].line).toBe(2);
  });

  it('同一片段被多条规则命中只报一条', () => {
    // `Bearer` 规则和 `api-key` 键值规则都可能碰到同一段，不应重复。
    const { out } = runText('Authorization: Bearer abcdef1234567890xyz');
    expect(out.blocks).toHaveLength(1);
  });

  it('空输入通过', () => {
    const { exit, out } = runText('');
    expect(exit).toBe(0);
    expect(out.ok).toBe(true);
    expect(out.blocks).toHaveLength(0);
  });
});
