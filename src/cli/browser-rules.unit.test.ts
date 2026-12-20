import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  extractRuleParams,
  extractRuleUrl,
  formatRuleDetail,
  listRules,
  parseRuleParams,
  readBrowserRules,
  recordRuleFailureOnStore,
  runBrowserRulesCommand,
  saveBrowserRuleSuccess,
  saveRuleOnSuccess,
  siteFromUrl,
  updateBrowserRules,
  validateRuleKey,
  type BrowserRuleStore,
} from './browser-rules';

const emptyStore = (): BrowserRuleStore => ({ version: 1, rules: {} });

describe('browser rules pure helpers', () => {
  it('extracts parameter names from params.x and params["x"]', () => {
    const script = `
      await page.paste('#title', params.title);
      await page.upload('#file', params['cover-file']);
      const note = params.body ?? params.title;
    `;
    expect(extractRuleParams(script)).toEqual(['body', 'cover-file', 'title']);
  });

  it('extracts the first literal goto/newTab URL and derives the site', () => {
    expect(extractRuleUrl("await page.goto('https://www.douyin.com/creator');")).toBe('https://www.douyin.com/creator');
    expect(extractRuleUrl('await page.newTab("https://example.com/x");')).toBe('https://example.com/x');
    expect(extractRuleUrl('await page.goto(`https://example.com/${params.id}`);')).toBe('');
    expect(extractRuleUrl('await page.click("#x");')).toBe('');
    expect(siteFromUrl('https://www.douyin.com/creator')).toBe('douyin.com');
    expect(siteFromUrl('not a url')).toBe('');
  });

  it('rejects empty, oversized and whitespace rule keys', () => {
    expect(validateRuleKey('douyin:publish-note')).toBeNull();
    expect(validateRuleKey('')).not.toBeNull();
    expect(validateRuleKey('douyin publish')).not.toBeNull();
    expect(validateRuleKey('a'.repeat(121))).not.toBeNull();
  });

  it('parses --param k=v and rejects malformed entries', () => {
    expect(parseRuleParams(['title=标题', 'body=ops/a.txt', 'eq=a=b'])).toEqual({
      title: '标题',
      body: 'ops/a.txt',
      eq: 'a=b',
    });
    expect(() => parseRuleParams(['novalue'])).toThrow(/key=value/);
    expect(() => parseRuleParams(['=v'])).toThrow(/key=value/);
  });
});

describe('rule store transitions', () => {
  it('creates a rule on first success and overwrites on a changed script', () => {
    const store = emptyStore();
    const first = saveRuleOnSuccess(store, {
      key: 'douyin:publish-note',
      script: "await page.goto('https://www.douyin.com/upload'); await page.paste('#editor', params.title);",
      now: '2026-12-20T01:00:00.000Z',
    });
    expect(first.action).toBe('created');
    expect(first.rule.site).toBe('douyin.com');
    expect(first.rule.params).toEqual(['title']);
    expect(first.rule.successCount).toBe(1);

    const replay = saveRuleOnSuccess(store, {
      key: 'douyin:publish-note',
      script: first.rule.script,
      now: '2026-12-20T02:00:00.000Z',
    });
    expect(replay.action).toBe('verified');
    expect(replay.rule.createdAt).toBe('2026-12-20T01:00:00.000Z');
    expect(replay.rule.updatedAt).toBe('2026-12-20T01:00:00.000Z');
    expect(replay.rule.lastVerifiedAt).toBe('2026-12-20T02:00:00.000Z');
    expect(replay.rule.successCount).toBe(2);

    const updated = saveRuleOnSuccess(store, {
      key: 'douyin:publish-note',
      script: "await page.goto('https://www.douyin.com/upload'); await page.paste('#editor', params.body);",
      now: '2026-12-20T03:00:00.000Z',
    });
    expect(updated.action).toBe('updated');
    expect(updated.rule.params).toEqual(['body']);
    expect(updated.rule.createdAt).toBe('2026-12-20T01:00:00.000Z');
    expect(updated.rule.updatedAt).toBe('2026-12-20T03:00:00.000Z');
    expect(updated.rule.successCount).toBe(3);
  });

  it('clears the previous failure when a replay succeeds again', () => {
    const store = emptyStore();
    saveRuleOnSuccess(store, { key: 'k', script: 'await page.goto("https://a.com");', now: '2026-12-20T01:00:00.000Z' });
    recordRuleFailureOnStore(store, 'k', 'selector not found', '2026-12-20T02:00:00.000Z');
    const recovered = saveRuleOnSuccess(store, {
      key: 'k',
      script: 'await page.goto("https://a.com");',
      now: '2026-12-20T03:00:00.000Z',
    });
    expect(recovered.rule.failCount).toBe(1);
    expect(recovered.rule.lastError).toBeUndefined();
    expect(recovered.rule.lastFailedAt).toBeUndefined();
  });

  it('records failures against an existing rule without touching the script', () => {
    const store = emptyStore();
    saveRuleOnSuccess(store, { key: 'k', script: 'await page.click("#a");', now: '2026-12-20T01:00:00.000Z' });
    const failed = recordRuleFailureOnStore(store, 'k', 'boom', '2026-12-20T02:00:00.000Z');
    expect(failed?.failCount).toBe(1);
    expect(failed?.lastError).toBe('boom');
    expect(failed?.script).toBe('await page.click("#a");');
    expect(recordRuleFailureOnStore(store, 'missing', 'boom')).toBeNull();
  });

  it('lists rules filtered by site and sorted by most recent verification', () => {
    const store = emptyStore();
    saveRuleOnSuccess(store, { key: 'douyin:a', script: 'await page.goto("https://www.douyin.com/a");', now: '2026-12-20T01:00:00.000Z' });
    saveRuleOnSuccess(store, { key: 'xhs:b', script: 'await page.goto("https://www.xiaohongshu.com/b");', now: '2026-12-20T03:00:00.000Z' });
    saveRuleOnSuccess(store, { key: 'douyin:c', script: 'await page.goto("https://www.douyin.com/c");', now: '2026-12-20T02:00:00.000Z' });
    expect(listRules(store).map((r) => r.key)).toEqual(['xhs:b', 'douyin:c', 'douyin:a']);
    expect(listRules(store, 'douyin.com').map((r) => r.key)).toEqual(['douyin:c', 'douyin:a']);
  });
});

describe('browser rules file store', () => {
  let dir: string;
  let path: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'hamuna-browser-rules-'));
    path = join(dir, 'browser-rules.json');
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('round-trips rules through disk and serializes concurrent updates', async () => {
    expect(readBrowserRules(path).rules).toEqual({});

    await saveBrowserRuleSuccess(path, {
      key: 'douyin:publish-note',
      script: 'await page.goto("https://www.douyin.com/upload"); await page.paste("#editor", params.title);',
    });
    expect(readBrowserRules(path).rules['douyin:publish-note']?.params).toEqual(['title']);

    await Promise.all([
      updateBrowserRules(path, (store) => {
        store.rules.a = { ...store.rules['douyin:publish-note']!, key: 'a' };
      }),
      updateBrowserRules(path, (store) => {
        store.rules.b = { ...store.rules['douyin:publish-note']!, key: 'b' };
      }),
    ]);
    expect(Object.keys(readBrowserRules(path).rules).sort()).toEqual(['a', 'b', 'douyin:publish-note']);
  });

  it('throws on a corrupt store instead of silently dropping rules', () => {
    writeFileSync(path, '{not json', 'utf-8');
    expect(() => readBrowserRules(path)).toThrow(/not valid JSON/);
  });

  it('runs list/get/delete commands against the local store', async () => {
    await saveBrowserRuleSuccess(path, {
      key: 'douyin:publish-note',
      title: '发布图文',
      script: 'await page.goto("https://www.douyin.com/upload");',
    });

    const list = await runBrowserRulesCommand({ subcommand: 'list' }, path);
    expect(list.success).toBe(true);
    expect(list.text).toContain('douyin:publish-note');

    const filtered = await runBrowserRulesCommand({ subcommand: 'list', site: 'xiaohongshu.com' }, path);
    expect(filtered.success).toBe(true);
    expect(filtered.text).toBe('No browser rules saved.');

    const got = await runBrowserRulesCommand({ subcommand: 'get', key: 'douyin:publish-note' }, path);
    expect(got.success).toBe(true);
    expect(got.text).toContain('发布图文');
    expect(got.text).toContain('await page.goto');

    const missing = await runBrowserRulesCommand({ subcommand: 'get', key: 'nope' }, path);
    expect(missing.success).toBe(false);

    const deleted = await runBrowserRulesCommand({ subcommand: 'delete', key: 'douyin:publish-note' }, path);
    expect(deleted.success).toBe(true);
    expect(readBrowserRules(path).rules).toEqual({});

    const deletedAgain = await runBrowserRulesCommand({ subcommand: 'delete', key: 'douyin:publish-note' }, path);
    expect(deletedAgain.success).toBe(false);
  });

  it('formats a rule detail including its script', () => {
    const store = emptyStore();
    const { rule } = saveRuleOnSuccess(store, { key: 'k', script: 'await page.click("#a");' });
    const detail = formatRuleDetail(rule);
    expect(detail).toContain('key: k');
    expect(detail).toContain('await page.click("#a");');
  });
});
