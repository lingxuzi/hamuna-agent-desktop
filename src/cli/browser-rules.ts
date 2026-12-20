/**
 * Browser operation rules — "walk it once, replay it next time".
 *
 * WHY THIS EXISTS
 * ---------------
 * Driving a website with the embedded browser is trial and error: snapshot,
 * guess a selector, click, wait, retry. That discovery is paid on every task
 * even when the flow is identical (publish a note, read the creator inbox).
 * The user asked for the successful path to be stored so the next run reads
 * it directly, and for a failed stored path to be replaced by the new path
 * once the agent has re-explored and succeeded.
 *
 * WHAT A RULE IS
 * --------------
 * A parameterized `browser script` template, keyed by `<site>:<action>`.
 * The script reads one-off values (title, body file, account) from the
 * injected `params` object; the rule stores only the parameter *names*, never
 * their values — credentials and per-run text must not be persisted here.
 *
 * The CLI flow built on top of this module (`hamuna browser script --rule`):
 *   - `--rule <key>` with a script  → run it; on success save/overwrite the rule
 *   - `--rule <key>` without script → load the rule and replay it
 *   - replay fails                  → keep the old rule, bump failCount/lastError
 *   - re-run with script + same key → success overwrites the old rule
 *
 * STORAGE
 * -------
 * `~/.hamuna/browser-rules.json`, written through `withFileLock` (the repo's
 * single-writer invariant) with an atomic tmp+rename so a concurrent reader
 * never sees a half-written store.
 */

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { withFileLock } from '../server/utils/file-lock';

export interface BrowserRule {
  key: string;
  /** Hostname (without `www.`) the rule was first verified against. */
  site: string;
  title: string;
  url: string;
  script: string;
  /** Parameter names referenced as `params.<name>` in the script (sorted). */
  params: string[];
  successCount: number;
  failCount: number;
  createdAt: string;
  updatedAt: string;
  lastVerifiedAt?: string;
  lastFailedAt?: string;
  lastError?: string;
}

export interface BrowserRuleStore {
  version: 1;
  rules: Record<string, BrowserRule>;
}

export interface BrowserRulesCommand {
  subcommand: 'list' | 'get' | 'delete';
  key?: string;
  site?: string;
}

export interface BrowserRulesResult {
  success: boolean;
  data?: unknown;
  error?: string;
  /** Human-readable rendering for non-`--json` output. */
  text?: string;
}

const MAX_KEY_LENGTH = 120;
const MAX_ERROR_LENGTH = 500;

/** Path of the rule store; `HAMUNA_BROWSER_RULES_PATH` overrides for tests. */
export function getBrowserRulesPath(env: NodeJS.ProcessEnv = process.env): string {
  const override = env.HAMUNA_BROWSER_RULES_PATH;
  if (override && override.trim()) return resolve(override.trim());
  return resolve(homedir(), '.hamuna', 'browser-rules.json');
}

function emptyStore(): BrowserRuleStore {
  return { version: 1, rules: {} };
}

function normalizeRule(raw: unknown, key: string): BrowserRule | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.script !== 'string' || !r.script.trim()) return null;
  return {
    key,
    site: typeof r.site === 'string' ? r.site : '',
    title: typeof r.title === 'string' && r.title ? r.title : key,
    url: typeof r.url === 'string' ? r.url : '',
    script: r.script,
    params: Array.isArray(r.params)
      ? r.params.filter((p): p is string => typeof p === 'string')
      : extractRuleParams(r.script),
    successCount: typeof r.successCount === 'number' ? r.successCount : 0,
    failCount: typeof r.failCount === 'number' ? r.failCount : 0,
    createdAt: typeof r.createdAt === 'string' ? r.createdAt : '',
    updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : '',
    ...(typeof r.lastVerifiedAt === 'string' ? { lastVerifiedAt: r.lastVerifiedAt } : {}),
    ...(typeof r.lastFailedAt === 'string' ? { lastFailedAt: r.lastFailedAt } : {}),
    ...(typeof r.lastError === 'string' ? { lastError: r.lastError } : {}),
  };
}

/**
 * Read the store. A missing file is an empty store; a corrupt file throws —
 * silently treating corruption as "no rules" would let the next successful
 * run overwrite every rule the user had accumulated.
 */
export function readBrowserRules(path: string = getBrowserRulesPath()): BrowserRuleStore {
  if (!existsSync(path)) return emptyStore();
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(path, 'utf-8'));
  } catch (err) {
    throw new Error(
      `browser rules file is not valid JSON (${path}): ${err instanceof Error ? err.message : String(err)}`,
    );
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(`browser rules file has an unexpected shape (${path})`);
  }
  const rulesRaw = (parsed as Record<string, unknown>).rules;
  const rules: Record<string, BrowserRule> = {};
  if (rulesRaw && typeof rulesRaw === 'object' && !Array.isArray(rulesRaw)) {
    for (const [key, value] of Object.entries(rulesRaw as Record<string, unknown>)) {
      const rule = normalizeRule(value, key);
      if (rule) rules[key] = rule;
    }
  }
  return { version: 1, rules };
}

function writeBrowserRulesAtomic(path: string, store: BrowserRuleStore): void {
  mkdirSync(dirname(path), { recursive: true });
  const tmpPath = `${path}.${process.pid}.tmp`;
  writeFileSync(tmpPath, JSON.stringify(store, null, 2), { encoding: 'utf-8', mode: 0o600 });
  renameSync(tmpPath, path);
}

/**
 * Serialized read-modify-write of the rule store (cross-process file lock).
 * The modifier mutates `store` in place; it is written only when it returns.
 */
export async function updateBrowserRules<T>(
  path: string,
  mutate: (store: BrowserRuleStore) => T | Promise<T>,
): Promise<T> {
  mkdirSync(dirname(path), { recursive: true });
  return withFileLock(
    { lockPath: `${path}.lock`, timeoutMs: 5000, staleMs: 30000 },
    async () => {
      const store = readBrowserRules(path);
      const result = await mutate(store);
      writeBrowserRulesAtomic(path, store);
      return result;
    },
  );
}

/** A rule key: non-empty, no whitespace/control chars, bounded length. */
export function validateRuleKey(key: string): string | null {
  const trimmed = key.trim();
  if (!trimmed) return 'rule key is empty';
  if (trimmed.length > MAX_KEY_LENGTH) return `rule key is longer than ${MAX_KEY_LENGTH} characters`;
  if (/\s/.test(trimmed)) return 'rule key must not contain whitespace or control characters';
  for (let i = 0; i < trimmed.length; i++) {
    const code = trimmed.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) {
      return 'rule key must not contain whitespace or control characters';
    }
  }
  return null;
}

/** Parameter names referenced as `params.foo` or `params['foo']`. */
export function extractRuleParams(script: string): string[] {
  const names = new Set<string>();
  for (const m of script.matchAll(/\bparams\s*\.\s*([A-Za-z_$][\w$]*)/g)) {
    if (m[1]) names.add(m[1]);
  }
  for (const m of script.matchAll(/\bparams\s*\[\s*['"]([^'"]+)['"]\s*\]/g)) {
    if (m[1]) names.add(m[1]);
  }
  return [...names].sort();
}

/** First literal URL passed to `page.goto(...)` / `page.newTab(...)`. */
export function extractRuleUrl(script: string): string {
  const m = script.match(/page\s*\.\s*(?:goto|newTab)\s*\(\s*(['"`])([^'"`]+)\1/);
  if (!m || !m[2] || m[2].includes('${')) return '';
  return m[2].trim();
}

/** Hostname without a leading `www.`; empty string when not a URL. */
export function siteFromUrl(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, '');
  } catch {
    return '';
  }
}

/** Parse `--param k=v` entries; throws on a malformed entry. */
export function parseRuleParams(entries: readonly string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const entry of entries) {
    const eq = entry.indexOf('=');
    if (eq <= 0) {
      throw new Error(`--param must be key=value, got "${entry}"`);
    }
    const key = entry.slice(0, eq).trim();
    if (!key) throw new Error(`--param must be key=value, got "${entry}"`);
    out[key] = entry.slice(eq + 1);
  }
  return out;
}

export interface SaveRuleInput {
  key: string;
  script: string;
  title?: string;
  url?: string;
  site?: string;
  now?: string;
}

export interface SaveRuleOutcome {
  rule: BrowserRule;
  action: 'created' | 'updated' | 'verified';
  scriptChanged: boolean;
}

/**
 * Record a successful run. A new script overwrites the stored one; a replay
 * of the same script only bumps counters and clears the last failure.
 */
export function saveRuleOnSuccess(store: BrowserRuleStore, input: SaveRuleInput): SaveRuleOutcome {
  const now = input.now ?? new Date().toISOString();
  const existing = store.rules[input.key];
  const url = input.url?.trim() || extractRuleUrl(input.script) || existing?.url || '';
  const site = input.site?.trim() || siteFromUrl(url) || existing?.site || '';
  const title = input.title?.trim() || existing?.title || input.key;
  const params = extractRuleParams(input.script);
  const scriptChanged = !existing || existing.script !== input.script;

  const rule: BrowserRule = {
    key: input.key,
    site,
    title,
    url,
    script: input.script,
    params,
    successCount: (existing?.successCount ?? 0) + 1,
    failCount: existing?.failCount ?? 0,
    createdAt: existing?.createdAt || now,
    updatedAt: scriptChanged ? now : existing?.updatedAt || now,
    lastVerifiedAt: now,
  };
  store.rules[input.key] = rule;
  return {
    rule,
    action: !existing ? 'created' : scriptChanged ? 'updated' : 'verified',
    scriptChanged,
  };
}

/** Record a failed replay against an existing rule; returns null if none. */
export function recordRuleFailureOnStore(
  store: BrowserRuleStore,
  key: string,
  error: string,
  now: string = new Date().toISOString(),
): BrowserRule | null {
  const existing = store.rules[key];
  if (!existing) return null;
  const message = error.length > MAX_ERROR_LENGTH ? `${error.slice(0, MAX_ERROR_LENGTH)}…` : error;
  const updated: BrowserRule = {
    ...existing,
    failCount: existing.failCount + 1,
    lastFailedAt: now,
    lastError: message,
  };
  store.rules[key] = updated;
  return updated;
}

export async function saveBrowserRuleSuccess(
  path: string,
  input: SaveRuleInput,
): Promise<SaveRuleOutcome> {
  return updateBrowserRules(path, (store) => saveRuleOnSuccess(store, input));
}

export async function recordBrowserRuleFailure(
  path: string,
  key: string,
  error: string,
  now?: string,
): Promise<BrowserRule | null> {
  return updateBrowserRules(path, (store) => recordRuleFailureOnStore(store, key, error, now));
}

/** Rules sorted by most recently updated/verified first, optionally site-filtered. */
export function listRules(store: BrowserRuleStore, site?: string): BrowserRule[] {
  const filter = site?.trim().toLowerCase();
  const rules = Object.values(store.rules).filter((rule) => {
    if (!filter) return true;
    return rule.site.toLowerCase().includes(filter) || rule.url.toLowerCase().includes(filter);
  });
  return rules.sort((a, b) => {
    const aTime = a.lastVerifiedAt || a.updatedAt || '';
    const bTime = b.lastVerifiedAt || b.updatedAt || '';
    return bTime.localeCompare(aTime);
  });
}

function formatRuleLine(rule: BrowserRule): string {
  const params = rule.params.length ? rule.params.join(', ') : '-';
  return `${rule.key}  site=${rule.site || '-'}  params=[${params}]  ok=${rule.successCount} fail=${rule.failCount}  last=${rule.lastVerifiedAt || rule.updatedAt || '-'}  ${rule.title}`;
}

export function formatRuleDetail(rule: BrowserRule): string {
  const lines = [
    `key: ${rule.key}`,
    `title: ${rule.title}`,
    `site: ${rule.site || '-'}`,
    `url: ${rule.url || '-'}`,
    `params: ${rule.params.length ? rule.params.join(', ') : '-'}`,
    `successCount: ${rule.successCount}`,
    `failCount: ${rule.failCount}`,
    `createdAt: ${rule.createdAt || '-'}`,
    `updatedAt: ${rule.updatedAt || '-'}`,
    `lastVerifiedAt: ${rule.lastVerifiedAt || '-'}`,
  ];
  if (rule.lastFailedAt) lines.push(`lastFailedAt: ${rule.lastFailedAt}`);
  if (rule.lastError) lines.push(`lastError: ${rule.lastError}`);
  lines.push('', 'script:', rule.script);
  return lines.join('\n');
}

/**
 * Execute a `hamuna browser rules list|get|delete` request against the local
 * store. No Sidecar call is involved — rules are a local file.
 */
export async function runBrowserRulesCommand(
  cmd: BrowserRulesCommand,
  path: string = getBrowserRulesPath(),
): Promise<BrowserRulesResult> {
  try {
    if (cmd.subcommand === 'list') {
      const rules = listRules(readBrowserRules(path), cmd.site);
      return {
        success: true,
        data: { rules },
        text: rules.length
          ? rules.map(formatRuleLine).join('\n')
          : 'No browser rules saved.',
      };
    }

    const key = (cmd.key ?? '').trim();
    const keyError = validateRuleKey(key);
    if (keyError) return { success: false, error: keyError };

    if (cmd.subcommand === 'get') {
      const rule = readBrowserRules(path).rules[key];
      if (!rule) return { success: false, error: `no browser rule named "${key}"` };
      return { success: true, data: { rule }, text: formatRuleDetail(rule) };
    }

    if (cmd.subcommand === 'delete') {
      const deleted = await updateBrowserRules(path, (store) => {
        if (!store.rules[key]) return false;
        delete store.rules[key];
        return true;
      });
      if (!deleted) return { success: false, error: `no browser rule named "${key}"` };
      return { success: true, data: { key, deleted: true }, text: `Deleted browser rule "${key}".` };
    }

    return { success: false, error: `unknown browser rules subcommand "${String(cmd.subcommand)}"` };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}
