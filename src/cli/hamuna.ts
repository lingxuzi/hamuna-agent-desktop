/**
 * hamuna — Self-Configuration CLI for HamunaAgent
 *
 * A thin wrapper that parses CLI arguments and forwards them as HTTP requests
 * to the Sidecar's Admin API. All business logic lives in the Sidecar.
 *
 * Environment:
 *   HAMUNA_PORT — Sidecar port (injected by buildClaudeSessionEnv)
 *   HAMUNA_SESSION_ID — current HamunaAgent session id for attached-session tasks
 *
 * No shebang here. `npm run build:cli` (esbuild) injects `#!/usr/bin/env node`
 * through `--banner:js` so the *built* `hamuna.js` artifact is what carries
 * the shebang. A leftover `#!/usr/bin/env bun` on this source file used to
 * stack with the banner and produced a TWO-shebang artifact (issue #107):
 * bun parses the first line as shebang, the second line `#!/usr/bin/env node`
 * is then read as JS and rejected as a syntax error. Same outcome under node.
 */

import { ruleFreshness } from '../shared/ops-freshness';
import {
  SOCIAL_PLATFORMS,
  getSocialPlatform,
  getSocialPlatformPublishProfile,
  loginCookieDomains,
  isSocialPlatformId,
} from '../shared/socialPlatforms';

// ---------------------------------------------------------------------------
// Port discovery
// ---------------------------------------------------------------------------

// Port is resolved after arg parsing (--port flag can override env)
let PORT = process.env.HAMUNA_PORT ?? '';
let BASE = '';

// ---------------------------------------------------------------------------
// Argument parsing
// ---------------------------------------------------------------------------

const rawArgs = process.argv.slice(2);

function isSpaceJsonInvocation(): boolean {
  return (rawArgs[0] === 'space' || rawArgs[0] === 'issue')
    && rawArgs.some(arg => arg === '--json' || arg.startsWith('--json='));
}

/** Parse CLI arguments into structured flags and positional args */
export function parseArgs(args: string[]): { positional: string[]; flags: Record<string, unknown> } {
  const positional: string[] = [];
  const flags: Record<string, unknown> = {};
  const repeatable = new Set([
    'args', 'env', 'headers', 'models', 'model-names', 'image', 'file', 'attachment',
    // ops ledger: repeatable fields of a topic / asset / direction / rule
    'tag', 'ref', 'shot', 'evidence-bar', 'pillar', 'gap',
  ]);

  // PRD 0.2.18 cross-review fix (Codex): added short-flag → long-flag mapping
  // so `hamuna session send <sid> -p "..."` works as documented in PRD §3.1
  // and SKILL.md. Only specific aliases are mapped; bare `-` prefixed positional
  // args remain valid (none of the current commands actually use bare-`-`
  // positional, but the explicit allow-list keeps the door open if needed).
  const shortFlagAliases: Record<string, string> = {
    'p': 'prompt',
    // Add more here if PRD documents additional short flags.
  };

  let i = 0;
  while (i < args.length) {
    const arg = args[i];
    if (arg.startsWith('--')) {
      // Support both `--key value` and `--key=value` forms. The equals form
      // is ubiquitous in GNU-style CLIs; without it, callers (especially AI
      // agents) get silently-dropped values + confusing "missing flag" errors
      // downstream.
      const raw = arg.slice(2);
      const eq = raw.indexOf('=');
      const key = eq >= 0 ? raw.slice(0, eq) : raw;
      const inlineValue = eq >= 0 ? raw.slice(eq + 1) : undefined;
      if (key === 'human-only') {
        const nextValue = args[i + 1];
        if (inlineValue !== undefined) {
          flags.humanOnly = inlineValue;
        } else if (nextValue === 'true' || nextValue === 'false') {
          flags.humanOnly = nextValue;
          i++;
        } else {
          // Preserve the historical bare form as true. Keep (but do not
          // consume) an invalid adjacent value so Space validators can emit
          // BOOLEAN_VALUE_INVALID instead of silently treating it as true.
          flags.humanOnly = true;
          if (nextValue !== undefined && !nextValue.startsWith('-')) {
            flags.humanOnlyInvalidValue = nextValue;
          }
        }
        i++;
        continue;
      }
      // Boolean flags (no value follows). Missing entries trigger the
      // generic key-value branch below — which consumes the NEXT token as
      // value when it doesn't start with `--`. That silently eats short
      // flags like `-p` (cross-review CC BLOCKER #2: `session send <sid>
      // --no-reply -p "..."` parsed `noReply='-p'` and dropped the prompt).
      // Add any new presence-only flag here.
      if (
        key === 'help' ||
        key === 'json' ||
        key === 'dry-run' ||
        key === 'disable-nonessential' ||
        key === 'full' ||
        key === 'no-reply' ||
        key === 'clear-provider-override' ||
        key === 'clear-runtime-override' ||
        key === 'purge' ||
        key === 'stdin' ||
        key === 'active' ||
        key === 'archived' ||
        key === 'include-archived' ||
        key === 'clear-goal' ||
        key === 'create-attached' ||
        key === 'rollback' ||
        // `--as-user` 是 presence-only：凭据走 stdin，不走 argv。加进这里
        // 是因为通用分支会把紧跟其后的位置参数当成它的值（`--as-user foo`
        // → asUser='foo'），那就不是 true 了，整条断言被静默忽略。
        key === 'as-user'
      ) {
        flags[camelCase(key)] = key === 'create-attached'
          ? parseInlineBooleanFlag(key, inlineValue)
          : true;
        i++;
        continue;
      }
      // Repeatable flags: ALWAYS consume the next token as a value, even if it
      // starts with '--' (e.g. --args "--stdio"). The boolean-fallback check
      // below must NOT run for repeatable flags — it would overwrite the
      // accumulated array with `true`.
      if (repeatable.has(key)) {
        const cKey = camelCase(key);
        const arr = (flags[cKey] as string[]) || [];
        if (inlineValue !== undefined) {
          arr.push(inlineValue);
          flags[cKey] = arr;
          i++;
          continue;
        }
        const value = args[i + 1];
        const requiresOrdinaryPathValue = key === 'file' || key === 'attachment';
        if (value === undefined || (requiresOrdinaryPathValue && value.startsWith('--'))) {
          // No value — normalize to empty array (not boolean) to keep type consistent
          if (!flags[cKey]) flags[cKey] = [];
          if (requiresOrdinaryPathValue) flags[`${cKey}ValueMissing`] = true;
          i++;
          continue;
        }
        arr.push(value);
        let j = i + 2;
        while (j < args.length && !args[j].startsWith('--')) {
          arr.push(args[j]);
          j++;
        }
        flags[cKey] = arr;
        i = j;
        continue;
      }
      // Key-value flags (non-repeatable)
      if (inlineValue !== undefined) {
        flags[camelCase(key)] = inlineValue;
        i++;
        continue;
      }
      const value = args[i + 1];
      if (value === undefined || value.startsWith('--')) {
        flags[camelCase(key)] = true;
        i++;
        continue;
      }
      flags[camelCase(key)] = value;
      i += 2;
    } else if (arg.length === 2 && arg.startsWith('-') && shortFlagAliases[arg.slice(1)]) {
      // Short flag (e.g. -p) maps to long flag (--prompt). Always consumes the
      // next token as value (or treats as boolean if next is missing/another flag).
      const longKey = shortFlagAliases[arg.slice(1)]!;
      const value = args[i + 1];
      if (value === undefined || value.startsWith('-')) {
        flags[camelCase(longKey)] = true;
        i++;
      } else {
        flags[camelCase(longKey)] = value;
        i += 2;
      }
    } else {
      positional.push(arg);
      i++;
    }
  }
  return { positional, flags };
}

/**
 * Reject flags that arrived without a value (parser fell back to `true`
 * when the next token was another `--flag`). Surfaces a clear, exit-1
 * CLI error BEFORE any HTTP call — prevents the downstream handler from
 * seeing a bool where it expected a string and returning an opaque
 * "transport/parse failed" error to the AI caller.
 */
function assertStringFlag(value: unknown, flagName: string): asserts value is string | undefined {
  if (value === true) {
    console.error(`Error: --${flagName} requires a value (e.g. --${flagName} foo or --${flagName}=foo)`);
    process.exit(2);
  }
}

/**
 * Read a single value out of a flag the parser collected as repeatable.
 *
 * `--file` / `--tag` live in the parser's repeatable set because *some*
 * command takes them many times (`space attachment add --file a --file b`).
 * The parser can't know which command it is serving, so it always hands
 * back `string[]`. A scalar consumer that reads `flags.file` as a string
 * either drops the value (the array isn't a string) or ships the array
 * itself into a JSON body, where Rust expects a plain string.
 *
 * Multi-value consumers use the whole array; scalar consumers take the
 * first entry.
 */
function firstFlagValue(value: unknown): string | undefined {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) {
    const first = value[0];
    return typeof first === 'string' ? first : undefined;
  }
  return undefined;
}

function parseGoalDeadlineFlag(raw: unknown): string | undefined {
  if (raw === undefined) return undefined;
  if (typeof raw !== 'string' || !raw.trim()) {
    console.error('Error: --deadline requires an ISO-8601 timestamp with an explicit timezone offset or Z.');
    process.exit(2);
  }
  const value = raw.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?([zZ]|[+-](\d{2}):(\d{2}))$/.exec(value);
  if (!match) {
    console.error(`Error: --deadline "${raw}" must include an explicit timezone offset or Z (e.g. 2026-07-22T09:00:00+08:00).`);
    process.exit(2);
  }
  const [, yearText, monthText, dayText, hourText, minuteText, secondText, , offset, offsetHourText, offsetMinuteText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const second = Number(secondText ?? '0');
  const offsetHour = Number(offsetHourText ?? '0');
  const offsetMinute = Number(offsetMinuteText ?? '0');
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const calendarIsValid = month >= 1
    && month <= 12
    && day >= 1
    && day <= daysInMonth[month - 1]!
    && hour <= 23
    && minute <= 59
    && second <= 59
    && (offset.toLowerCase() === 'z' || (offsetHour <= 23 && offsetMinute <= 59));
  const timestamp = Date.parse(value);
  if (!calendarIsValid || Number.isNaN(timestamp)) {
    console.error(`Error: --deadline "${raw}" is not a valid ISO-8601 timestamp.`);
    process.exit(2);
  }
  return new Date(timestamp).toISOString();
}

function parseGoalMaxExecutionsFlag(raw: unknown): number | undefined {
  if (raw === undefined) return undefined;
  const value = typeof raw === 'number'
    ? raw
    : typeof raw === 'string' && /^\d+$/.test(raw.trim())
      ? Number(raw.trim())
      : Number.NaN;
  if (!Number.isSafeInteger(value) || value < 1 || value > 0xFFFF_FFFF) {
    console.error('Error: --max-executions must be a positive integer between 1 and 4294967295.');
    process.exit(2);
  }
  return value;
}

function parseGoalAiCanExitFlag(raw: unknown): boolean | undefined {
  if (raw === undefined) return undefined;
  if (typeof raw === 'string') {
    const value = raw.trim().toLowerCase();
    if (value === 'true') return true;
    if (value === 'false') return false;
  }
  console.error('Error: --ai-can-exit must be true or false.');
  process.exit(2);
}

function parseInlineBooleanFlag(key: string, inlineValue: string | undefined): boolean {
  if (inlineValue === undefined) return true;
  const normalized = inlineValue.trim().toLowerCase();
  if (['1', 'true', 'yes', 'on'].includes(normalized)) return true;
  if (['0', 'false', 'no', 'off'].includes(normalized)) return false;
  console.error(`Error: --${key} expects a boolean value when using --${key}=...`);
  process.exit(2);
}

function camelCase(s: string): string {
  return s.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
}

/**
 * Demand a positional argument BEFORE issuing an API call. Issue #149: on
 * Windows some commands' positional args were getting silently dropped
 * before reaching the server, surfacing as a server-side "Missing required
 * argument" or "missing field" — which makes the AI think the CLI itself
 * is at fault. This shortcut exits at the CLI boundary with a concrete
 * usage hint so the AI's recovery path is clearer than parsing a server
 * 422.
 *
 * If `value` is non-empty, returns it (narrowed to `string`). If empty,
 * exits 1 with a `hamuna <command>` usage line for the AI to follow.
 *
 * `flagAlternative` documents the `--<flag>` form a caller can use as a
 * workaround when shell quoting drops a positional.
 */
function requirePositional(
  value: string | undefined,
  argName: string,
  command: string,
  flagAlternative?: string,
): string {
  const v = (value ?? '').trim();
  if (v) return v;
  console.error(`Error: ${command} requires <${argName}>.`);
  console.error(`  Usage: hamuna ${command} <${argName}>${flagAlternative ? ` (or --${flagAlternative} <${argName}>)` : ''}`);
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Help text
// ---------------------------------------------------------------------------

export const TOP_HELP = `hamuna — HamunaAgent Self-Configuration CLI

Usage: hamuna <command> [options]

Commands:
  mcp       Manage MCP tool servers
  browser   Drive the app's embedded browser (search/open/read/click/scroll/fill/upload/publish/submit/net)
  vision    Official image-understanding CLI tool
  tool      Manage registered CLI tools (Lab-gated; enable in Settings first)
  model     Manage model providers
  agent     Manage agents & channels (+ 'agent show <id>' for effective defaults)
  runtime   Inspect Agent Runtimes (list installed + describe models/modes)
  skill     Manage skills (install from URL, list, enable/disable, sync)
  cron      Manage scheduled tasks (list/add/runs/exit ...)
  goal      Manage the current session Goal (get/create/update)
  ops       Manage the operations ledger (directions / topics / assets / reviews / rules)
  task      Manage Task Center tasks (list/get/update-status/run/rerun ...)
  thought   Manage Task Center thoughts (list/create)
  space     Discover Cloud Goals and manage Space Issues/attachments
  im        IM runtime actions for current chat (send-media)
  session   Session-to-session messaging (send prompts, watch completion/result events)
  widget    Generative UI widget design guidelines (readme)
  plugin    Manage OpenClaw channel plugins (IM npm-packaged adapters)
  cc-plugin Manage Claude plugins (PRD 0.2.17 — Anthropic plugin protocol)
  config    Read/write application config
  status    Show app running state
  version   Show app version
  reload    Hot-reload configuration
  diagnose  Diagnose external runtime state (auth, features, MCP, apps, env)

Global flags:
  --help      Show help for any command
  --json      Output as JSON
  --dry-run   Preview only commands whose exact leaf help documents support;
              unsupported mutations fail without applying changes
  --port NUM  Override Sidecar port (default: $HAMUNA_PORT)

Examples:
  hamuna mcp list
  hamuna mcp show playwright
  hamuna mcp add --id playwright --type stdio --command npx --args @playwright/mcp@latest
  hamuna mcp enable playwright --scope both
  hamuna mcp oauth discover notion-mcp
  hamuna mcp oauth start notion-mcp
  hamuna vision readme
  hamuna vision analyze --image hamuna_files/screenshot.png --prompt "Summarize the UI state"
  hamuna browser search "tauri webview"         # search through the embedded browser
  hamuna browser open https://example.com        # drive the app's embedded browser
  hamuna browser open https://example.com --new-tab   # open it in a new tab
  hamuna browser tabs                           # list the open tabs
  hamuna browser select --tab 0                 # bring tab 0 to the front
  hamuna browser read                           # current page as markdown
  hamuna browser scroll --down 3                # mouse wheel: 3 notches down
  hamuna browser scroll --delta 800             # trackpad: 800 pixels
  hamuna browser scroll --to bottom             # jump to the end of the page
  hamuna browser click --text "Sign in"
  hamuna browser fill --selector "#q" --value "hamuna"
  hamuna browser fill --selector "#desc" --value-file ops/assets/a.publish.txt  # multi-line text
  hamuna browser upload --selector "input[type=file]" --file ./cover.png
  hamuna browser fields                          # discover the page's form fields
  hamuna browser net --match aweme/post          # what the page itself fetched (exact numbers live here)
  hamuna browser net --match aweme/post --index 2  # print that request's response body
  hamuna browser publish --platform douyin --text "发布"   # the gated publish path
  hamuna platforms                              # publish specs for every social platform
  hamuna platforms douyin                       # one platform's forms, limits and URLs
  hamuna model list
  hamuna model set-key deepseek sk-xxx
  hamuna skill list
  hamuna skill add vercel-labs/skills --skill react-best-practices
  hamuna skill add https://github.com/anthropics/skills --plugin document-skills
  hamuna skill add "npx skills add foo/bar --skill baz" --force
  hamuna skill remove my-skill
  hamuna skill sync
  hamuna cron list
  hamuna goal get
  hamuna ops list
  hamuna ops add direction --platform douyin --brief "想让人记住我们懂露营装备"
  hamuna ops update direction --platform douyin --positioning "夜间露营装备测评" \\
      --pillar 装备测评 --pillar 露营场景 --status active
  hamuna ops update direction --platform douyin \\
      --proposal '{"positioning":"夜间露营测评","rationale":"晚间内容表现更好"}'  # agent proposes
  hamuna ops update direction --platform douyin --accept-proposal                  # human accepts
  hamuna ops update direction --platform douyin --reject-proposal                  # human declines
  hamuna ops add topic --title "选题标题" --platform douyin --tag 热点 --source hotspot
  hamuna ops update topic --id topic-1a2b3c4d --status produced
  hamuna ops add review --asset-id asset-1a2b3c4d --platform douyin \\
      --published-at 2026-11-10T09:00:00+00:00 --views 12000 --likes 300
  hamuna goal create --objective-file goal-objective.txt --max-executions 12
  hamuna goal update --status complete
  hamuna runtime list                       # see installed runtimes + install hints
  hamuna runtime describe codex             # models + permission modes
  hamuna runtime diagnose codex             # auth / features / MCP / apps / env snapshot (issue #194)
  hamuna diagnose runtime codex             # alias for runtime diagnose
  hamuna agent list --archived              # archived Agent workspaces
  hamuna agent show <agent-id>              # effective defaults for a workspace
  hamuna agent archive <agent-id>
  hamuna agent unarchive <agent-id>
  hamuna task list
  hamuna task get <taskId>            # returns metadata + docs paths
                                        # (task.md / verify.md / progress.md /
                                        #  alignment.md — read/edit them with
                                        #  standard Read/Edit/Write tools)
  hamuna task update-status <taskId> running --message "starting work"
  hamuna task update-status <taskId> verifying
  hamuna task update-status <taskId> done --message "bundle size dropped 40%"
  hamuna task append-session <taskId> <sessionId>
  hamuna task run <taskId>
  hamuna task rerun <taskId>
  hamuna task create-direct --name "review PR" \\
      --workspaceId proj --workspacePath /path/to/proj \\
      --taskMdContent "Review this PR and file findings in progress.md" \\
      --runtime codex --model gpt-5.2 --permissionMode full-auto
    # Per-task runtime/model/permissionMode overrides — consult
    #   hamuna runtime list  +  hamuna runtime describe <runtime>
    # before choosing values. Omit any flag to inherit the agent workspace default.
  hamuna task create-from-alignment <alignmentSessionId> --name "新任务"
    # Backend auto-inherits workspaceId / workspacePath / sourceThoughtId
    # from the alignment session's metadata (set when 「AI 讨论」 launched).
    # Pass --run to dispatch immediately in the same call.
    # Pass --json for machine-readable output (task_id + docs_path).
    # Same per-task override flags as create-direct apply here.
  hamuna task create-attached --name "Space Issue #123" \\
      --workspaceId proj --workspacePath /path/to/proj \\
      --taskMdContent-file task.md --source space-issue --sourceIssueId iss_123
  hamuna space list --json
  hamuna space --help
  hamuna space whoami --space <slug> --json
  hamuna space goal list --space <slug> --json
  hamuna space issue list --space <slug> --goal <goalId> --state todo --limit 30
  hamuna space issue view <issueId> --space <slug> --comments --json
  hamuna space issue claim <issueId> --space <slug> --deliveryId <deliveryId>
  hamuna space issue claim <issueId> --space <slug> --deliveryId <deliveryId> --create-attached \\
      --workspaceId proj --workspacePath /path/to/proj \\
      --name "Space Issue #123" --taskMdContent-file task.md
  hamuna space issue comment <issueId> --space <slug> --body-file result.md --attachment report.pdf
  hamuna space issue comment get <issueId> <commentId> --space <slug> --json
  hamuna space issue complete <issueId> --space <slug> --taskId <taskId> --body-file result.md \\
      --message "completed Space issue"
  hamuna space issue attachment add <issueId> --space <slug> --file report.pdf
  hamuna space issue close <issueId> --space <slug>
  hamuna space attachment download <attachmentId> --space <slug> --output hamuna_files/space/file.bin
  hamuna thought list
  hamuna plugin list
  hamuna cc-plugin list
  hamuna cc-plugin install anthropics/example-plugin
  hamuna cc-plugin install file:///path/to/dev-plugin
  hamuna cc-plugin enable my-plugin
  hamuna version
  hamuna reload

Run 'hamuna <command> --help' for details on a specific command.`;

// ---------------------------------------------------------------------------
// HTTP client
// ---------------------------------------------------------------------------

async function callApi(route: string, body: Record<string, unknown> = {}): Promise<Record<string, unknown>> {
  try {
    const resp = await fetch(`${BASE}/${route}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    // Non-JSON error bodies (e.g. axum 4xx returns plain text like
    // "Failed to deserialize query string: missing field `doc`") would
    // crash `resp.json()` with a SyntaxError — translate to an
    // AdminResponse-shaped error so the caller can surface it cleanly.
    const contentType = resp.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      const text = await resp.text();
      return {
        success: false,
        error: text.trim() || `HTTP ${resp.status} ${resp.statusText}`,
      };
    }
    return await resp.json() as Record<string, unknown>;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('ECONNREFUSED') || msg.includes('fetch failed')) {
      if (isSpaceJsonInvocation()) {
        console.log(JSON.stringify({
          success: false,
          code: 'HAMUNA_UNAVAILABLE',
          error: 'Cannot connect to the HamunaAgent app.',
          suggestion: 'Start HamunaAgent and retry the same Space command.',
        }, null, 2));
        process.exit(3);
      }
      console.error('Error: Cannot connect to HamunaAgent. Is the app running?');
      if (process.env.CODEX_SANDBOX || process.env.CODEX_SANDBOX_NETWORK_DISABLED === '1') {
        console.error('  This command appears to be running inside the Codex sandbox.');
        console.error('  If HamunaAgent is running on localhost, switch Codex to no-restrictions or run the command from your normal terminal.');
      }
      process.exit(3);
    }
    throw err;
  }
}

// ---------------------------------------------------------------------------
// Output formatting
// ---------------------------------------------------------------------------

export function printResult(
  group: string,
  action: string,
  result: Record<string, unknown>,
  jsonMode: boolean,
  flags: Record<string, unknown> = {},
  rest: string[] = [],
): void {
  if (jsonMode) {
    if (group === 'ops') {
      // `hamuna ops list rule --json` must return only that kind. The store
      // always hands back the whole ledger; the narrowing belongs on the
      // read side. Without it, a skill that asks for "the rules" gets every
      // record and has to filter the JSON itself.
      const cmd = parseOpsCommand(action, rest);
      const scoped = cmd.kind ? filterOpsStateByKind(result, cmd.kind) : result;
      // `--status` on a list is a real filter, not decoration: it used to be
      // dropped on the floor, so `ops list clue --status new` handed back
      // every clue and the caller believed it had narrowed.
      const status = typeof flags.status === 'string' ? flags.status.trim() : '';
      const byStatus = status ? applyOpsStatusFilter(scoped, cmd.kind, status) : scoped;
      // 规则的新鲜度一起带上：Agent 靠这份 JSON 继承上一轮的结论，
      // 过期信号只出现在人读的界面里 = 等于没有。
      console.log(JSON.stringify(markOpsRuleFreshness(byStatus, new Date()), null, 2));
      return;
    }
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  if (!result.success) {
    console.error(`Error: ${result.error}`);
    const hasSuggestion = typeof result.suggestion === 'string' && result.suggestion.trim();
    if (hasSuggestion) {
      console.error(`Suggestion: ${result.suggestion}`);
    }
    if (typeof result.suggestedCommand === 'string' && result.suggestedCommand.trim()) {
      console.error(`  \u2192 Run: ${result.suggestedCommand}`);
      return;
    }
    if (hasSuggestion) {
      return;
    }
    // Structured recovery hint (v0.1.69+): print `→ Run: <command>   <message>`
    // below the error line in human mode so a downstream AI reader has a
    // concrete next step, not just a rejection. JSON mode preserves the full
    // shape via the `JSON.stringify` branch above.
    const hint = result.recoveryHint as { recoveryCommand?: string; message?: string } | undefined;
    if (hint && typeof hint === 'object') {
      if (hint.recoveryCommand) {
        const suffix = hint.message ? `   ${hint.message}` : '';
        console.error(`  \u2192 Run: ${hint.recoveryCommand}${suffix}`);
      } else if (hint.message) {
        console.error(`  ${hint.message}`);
      }
    }
    return;
  }

  // Dry-run
  if (result.dryRun) {
    console.log('[DRY RUN] Would apply:');
    console.log(formatObject(result.preview as Record<string, unknown>));
    console.log('\nRun without --dry-run to apply.');
    return;
  }

  // Group-specific formatting
  if (group === 'mcp' && action === 'list') {
    printMcpList(result.data as Array<Record<string, unknown>>);
    return;
  }
  if (group === 'platforms') {
    if (!result.success) {
      console.error(`Error: ${String(result.error ?? 'Unknown error')}`);
      return;
    }
    printPlatforms(result.data);
    return;
  }
  if (group === 'video-canvas' || group === 'vc') {
    const data = (result.data as Record<string, unknown>) ?? {};
    if (action === 'token') {
      // jsonMode 在上面已经整份打印过 result 了。人类模式**不打印令牌** ——
      // 它会被完整写进终端历史和聊天记录，而这条命令存在的意义就是让脚本
      // 用 `--json` 机械消费。
      console.log(`baseUrl: ${String(data.baseUrl ?? '')}`);
      console.log('token: (hidden — use --json to consume it)');
      return;
    }
    if (action === 'credits') {
      console.log(`credits: ${String(data.available ?? '—')}`);
      return;
    }
    if (action === 'models') {
      const list = Array.isArray(result.data) ? (result.data as Array<Record<string, unknown>>) : [];
      for (const m of list) {
        console.log(`${String(m.key ?? '')}  ${String(m.label ?? '')}`.trimEnd());
      }
      if (list.length === 0) console.log('(no models)');
      return;
    }
    if (action === 'select-model' || action === 'model') {
      console.log(`✓ ${String(data.kind ?? '')}: ${data.key ? String(data.key) : '(platform default)'}`);
      return;
    }
    if (action === 'connect') {
      // 授权 URL 是给人点的，不是给脚本读的 —— 人类模式原样打印，别加引号。
      console.log(`open in browser: ${String(data.authUrl ?? '')}`);
      console.log('waiting for callback…（回调落在本机，完成后回 `hamuna vc status` 确认）');
      return;
    }
    if (action === 'disconnect' || action === 'logout') {
      console.log('disconnected');
      return;
    }
    const connected = data.connected === true;
    console.log(`status: ${String(data.status ?? 'disconnected')}`);
    if (data.baseUrl) console.log(`baseUrl: ${String(data.baseUrl)}`);
    console.log(`image model: ${data.imageModel ? String(data.imageModel) : '(platform default)'}`);
    console.log(`video model: ${data.videoModel ? String(data.videoModel) : '(platform default)'}`);
    if (!connected) {
      console.log('→ Connect in Settings → Generation channel, or run: hamuna vc token');
    }
    return;
  }
  if (group === 'mcp' && action === 'show') {
    printMcpShow(result.data as Record<string, unknown>);
    return;
  }
  if (group === 'mcp' && action === 'test') {
    printMcpTest(result.data as Record<string, unknown>, result.hint);
    return;
  }
  if (group === 'tool' && action === 'list') {
    const data = result.data as { tools?: Array<Record<string, unknown>> } | undefined;
    printToolList(data?.tools ?? []);
    if (result.hint) console.log(`\n${result.hint}`);
    return;
  }
  if (group === 'tool' && action === 'env') {
    const data = (result.data as Record<string, unknown>) ?? {};
    const env = (data.env as Record<string, unknown>) ?? {};
    if (Object.keys(env).length > 0) {
      console.log(formatObject(env));
    } else {
      console.log('(no env vars set)');
    }
    const missing = data.missingKeys as string[] | undefined;
    if (missing && missing.length > 0) {
      console.log(`\nDeclared but unconfigured: ${missing.join(', ')}`);
      console.log(`  → Run: hamuna tool env ${String(data.name)} set ${missing[0]}=<value>`);
    }
    if (result.hint) console.log(`\n${result.hint}`);
    return;
  }
  if (group === 'model' && action === 'list') {
    printModelList(result.data as Array<Record<string, unknown>>);
    return;
  }
  if (group === 'agent' && action === 'list') {
    printAgentList(result.data as Array<Record<string, unknown>>);
    return;
  }
  if (group === 'cron' && action === 'list') {
    printCronList(result.data as Array<Record<string, unknown>>);
    // Surface the workspace-scope note so an empty list isn't misread as
    // "no cron tasks anywhere" (#320 secondary). --json carries it inline.
    if (result.hint) console.log(`\n${result.hint}`);
    return;
  }
  if (group === 'cron' && action === 'runs') {
    printCronRuns(result.data as Array<Record<string, unknown>>, !!flags.full);
    return;
  }
  if (group === 'cron' && action === 'run-now') {
    const data = result.data as Record<string, unknown> | undefined;
    if (!data) {
      console.log('✓ Triggered.');
      return;
    }
    console.log(`✓ Triggered ${data.taskId ?? '(unknown)'}`);
    if (data.sessionId) console.log(`  session: ${data.sessionId}`);
    if (data.dispatchedAt) {
      console.log(`  dispatched: ${formatCronInstantWithUtc(data.dispatchedAt, resolveLocalTimezone())}`);
    }
    console.log(`  runs:    hamuna cron runs ${data.taskId ?? '<id>'} --limit 1`);
    return;
  }
  if (group === 'cron' && action === 'stop') {
    const data = result.data as Record<string, unknown> | undefined;
    const taskId = data?.taskId ?? '(unknown)';
    const status = data?.status ?? 'unknown';
    console.log(`✓ Task ${taskId} is not running`);
    console.log(`  status: ${status}`);
    if (status === 'blocked') {
      console.log(`  restart: hamuna cron start ${taskId}`);
    }
    return;
  }
  if (group === 'cron' && action === 'update') {
    // Issue #115 — echo the computed next fire time + tz so users see
    // exactly when their schedule edit will fire next. Avoids the
    // strict-after-now confusion ("I changed to minute 33, why does
    // list show 33 next hour") by anchoring the display at update time.
    const task = result.data as Record<string, unknown> | null;
    const taskId = task?.id ?? '<id>';
    console.log(`✓ Updated ${taskId}`);
    if (task) {
      const tz = cronDisplayTimezone(task.schedule);
      console.log(`  schedule: ${formatCronTaskScheduleForDisplay(task, 'long')}`);
      const nextRaw = task.nextExecutionAt as string | undefined;
      if (nextRaw) {
        const nextMs = parseInstantMs(nextRaw);
        if (nextMs !== null) {
          const local = formatCronInstantForDisplay(nextMs, tz.timezone, 'long');
          const diffMs = nextMs - Date.now();
          const diffStr = diffMs > 0
            ? ` (in ${formatRelativeMs(diffMs)})`
            : ' (in the past)';
          console.log(`  next fire: ${local}${diffStr}`);
        }
      }
    }
    return;
  }
  if (group === 'cron' && action === 'status') {
    printCronStatus(result.data as Record<string, unknown>);
    if (result.hint) console.log(`\n${result.hint}`);
    return;
  }
  if (group === 'goal') {
    printGoalResult(action, result.data as Record<string, unknown> | undefined);
    return;
  }
  if (group === 'ops') {
    const cmd = parseOpsCommand(action, rest);
    const data = (result.data as Record<string, unknown> | undefined) ?? {};
    const state = (data.state as Record<string, unknown> | undefined) ?? {};
    // The store mints the id of a new record, so the write response carries
    // it back; for update/remove the caller already knows the id.
    const id = typeof data.id === 'string' && data.id
      ? data.id
      : (typeof flags.id === 'string' ? flags.id : '');
    if (cmd.verb === 'list') {
      // Same narrowing as the JSON branch — a human reading the list would
      // otherwise see records the agent's JSON did not, and the two are
      // supposed to answer the same question.
      const status = typeof flags.status === 'string' ? flags.status.trim() : '';
      printOpsState(
        status ? filterOpsStateByStatus(state, cmd.kind, status) : state,
        cmd.kind,
      );
      return;
    }
    printOpsWriteResult(cmd.verb, cmd.kind, state, id);
    return;
  }
  if (group === 'space' && action === 'goal' && (rest[0] || 'list') === 'list') {
    printSpaceGoalList(result.data as Record<string, unknown>, flags);
    return;
  }
  if (group === 'space' && action === 'issue' && rest[0] === 'update') {
    printSpaceIssueUpdate(result.data as Record<string, unknown>, flags);
    return;
  }
  if (group === 'plugin' && action === 'list') {
    printPluginList(result.data as Array<Record<string, unknown>>);
    return;
  }
  if (group === 'cc-plugin' && action === 'list') {
    printCcPluginList(result.data as Array<Record<string, unknown>>);
    return;
  }
  if (group === 'task' && action === 'list') {
    printTaskList(result.data as Array<Record<string, unknown>>);
    return;
  }
  if (group === 'task' && action === 'get') {
    printTaskDetail(result.data as Record<string, unknown>);
    return;
  }
  if (group === 'thought' && action === 'list') {
    printThoughtList(result.data as Array<Record<string, unknown>>);
    return;
  }
  if (group === 'skill' && action === 'list') {
    printSkillList(result.data as Array<Record<string, unknown>>);
    return;
  }
  if (group === 'skill' && action === 'info') {
    printSkillInfo(result.data as Record<string, unknown>);
    return;
  }
  if (group === 'skill' && action === 'add') {
    printSkillAdd(result as Record<string, unknown>);
    return;
  }
  if (group === 'mcp' && action === 'oauth') {
    printMcpOAuth(result.data as Record<string, unknown>);
    return;
  }
  if (group === 'version') {
    console.log((result.data as { version: string })?.version ?? 'Unknown');
    return;
  }
  if (group === 'agent' && action === 'runtime-status') {
    printAgentRuntimeStatus(result.data as Record<string, unknown>);
    return;
  }
  if (group === 'agent' && action === 'channel') {
    // `agent channel list/add/remove` — list returns an array of channel
    // descriptors; add/remove return small ack objects. Issue #149.
    const subAction = (typeof flags.action === 'string' ? flags.action : undefined)
      ?? (Array.isArray(result.data) ? 'list' : undefined);
    if (Array.isArray(result.data) || subAction === 'list') {
      printChannelList(result.data as Array<Record<string, unknown>>);
      return;
    }
    // add/remove fallthrough to generic ✓ formatter below
  }
  if (group === 'config' && action === 'get') {
    // Issue #149: was falling through to `✓ get` (id-only generic
    // formatter). Now show the actual key + (possibly redacted) value.
    const data = (result.data as Record<string, unknown>) ?? {};
    const key = data.key ?? '';
    const value = data.value;
    if (typeof value === 'object' && value !== null) {
      console.log(`${key}:`);
      console.log(formatObject(value as Record<string, unknown>));
    } else {
      console.log(`${key}: ${value === undefined ? '(unset)' : String(value)}`);
    }
    return;
  }
  if (group === 'mcp' && action === 'env') {
    // `mcp env get/set/delete` — generic ✓ formatter swallowed values for
    // get. Render env map for any sub-action (issue #149).
    const data = (result.data as Record<string, unknown>) ?? {};
    const env = (data.env as Record<string, unknown>) ?? data;
    if (env && typeof env === 'object' && Object.keys(env).length > 0) {
      console.log(formatObject(env as Record<string, unknown>));
    } else {
      console.log('(no env vars set)');
    }
    if (result.hint) console.log(`\n${result.hint}`);
    return;
  }
  if (group === 'agent' && action === 'show') {
    printAgentShow(result.data as Record<string, unknown>);
    return;
  }
  if (group === 'runtime' && action === 'list') {
    printRuntimeList(result.data as Array<Record<string, unknown>>);
    return;
  }
  if (group === 'runtime' && action === 'describe') {
    printRuntimeDescribe(result.data as Record<string, unknown>);
    return;
  }
  if (group === 'runtime' && action === 'diagnose') {
    printRuntimeDiagnose(result.data as Record<string, unknown>);
    return;
  }
  if (group === 'vision' && action === 'analyze') {
    const data = result.data as Record<string, unknown> | undefined;
    const text = typeof data?.text === 'string' ? data.text : '';
    if (text.trim()) {
      console.log(text);
    } else {
      console.log('\u2713 vision analyze completed');
    }
    return;
  }
  if (group === 'browser') {
    printBrowserResult(action, result, flags);
    return;
  }
  if (group === 'diagnose') {
    // `hamuna diagnose runtime <type>` — sugar for `runtime diagnose`.
    printRuntimeDiagnose(result.data as Record<string, unknown>);
    return;
  }
  if (group === 'status') {
    printStatus(result.data as Record<string, unknown>);
    return;
  }
  if (group === 'session' && action === 'send') {
    const messageId = result.messageId ? ` ${result.messageId}` : '';
    console.log(`\u2713 session send delivered${messageId}`);
    if (result.replyBack === false) {
      console.log('  notification: one-way; HamunaAgent will not push the target turn result back here.');
    } else {
      console.log('  notification: HamunaAgent will push the target turn result back as a <hamuna-session-event type="send.result"> block.');
    }
    return;
  }
  if (group === 'session' && action === 'watch') {
    if (typeof result.eventPrompt === 'string' && result.eventPrompt.trim()) {
      console.log(result.eventPrompt);
      return;
    }
    console.log(`\u2713 session watch registered ${result.watchId ?? ''}`.trim());
    console.log(`  target: ${result.targetSessionId ?? '(unknown)'}`);
    console.log(`  state:  ${result.targetStateAtRegistration ?? 'unknown'}`);
    console.log('  result: HamunaAgent will push a <hamuna-session-event type="watch.completed"> block when the target finishes.');
    return;
  }
  if (group === 'help') {
    console.log((result.data as { text: string })?.text ?? '');
    return;
  }

  // Tool readmes: `cron readme` / `im readme` / any `widget ...` form all
  // return a raw text body in result.data.text. Print it as-is — no padding,
  // no status line, no ticks — so AI can consume it directly as context.
  if (action === 'readme' || group === 'widget') {
    console.log((result.data as { text: string })?.text ?? '');
    return;
  }

  // Task create-* — AI-facing flow: print task_id + docs path + next-step
  // hint + any override echo so the caller doesn't have to guess the id via
  // `ls -lt ~/.hamuna/tasks/`. JSON mode above returns the full payload.
  // All create-* forms go through the same enriched server-side response.
  // `enrichTaskCreateResponse` server-side, so one printer covers both.
  if (group === 'task' && (action === 'create-direct' || action === 'create-from-alignment' || action === 'create-attached')) {
    printTaskCreateResult(result.data as Record<string, unknown>);
    return;
  }
  if (group === 'space' && action === 'issue' && shouldCreateAttachedTaskForClaim(flags)) {
    printSpaceClaimAttachedResult(result.data as Record<string, unknown>);
    return;
  }
  if (group === 'space' && action === 'issue' && objectValue(result.data)?.issueComplete !== undefined) {
    printSpaceIssueCompleteResult(result.data as Record<string, unknown>);
    return;
  }

  // Task run — print the engine/model the task will execute on, plus the
  // task_id echo so the caller has observability on what was dispatched.
  if (group === 'task' && (action === 'run' || action === 'rerun')) {
    printTaskDispatchResult(action, result.data as Record<string, unknown>);
    return;
  }

  // Generic success output
  const symbol = '\u2713'; // ✓
  const hint = result.hint ? ` ${result.hint}` : '';
  const id = (result.data as Record<string, unknown>)?.id ?? '';
  console.log(`${symbol} ${action} ${id}${hint}`);
}

/**
 * Format output for task create-* commands.
 *
 * AI scripts need at minimum the `task_id` of the newly minted task so they
 * can either dispatch it (`create-direct` / `create-from-alignment`) or keep
 * working in the current session (`create-attached`). Also surfaces
 * `docs_path` because the AI often wants to tell the human "I wrote the task
 * docs to X" and having that string in the CLI output saves a re-lookup.
 *
 * Plaintext shape deliberately mirrors what `--json` produces so readers
 * can mentally switch between the two without re-learning fields:
 *
 *   ✓ Task created
 *     task_id:   <uuid>
 *     name:      <string>
 *     docs_path: ~/.hamuna/tasks/<uuid>/
 *     next:      hamuna task run <uuid>          # non-attached tasks
 *     complete:  hamuna task update-status ...   # attached tasks
 */
function printTaskCreateResult(data: Record<string, unknown>): void {
  // Handler returns { task, dispatched?, runResult? } — `task` is the full
  // Task record; `dispatched/runResult` appear when the caller passed --run.
  const task = (data?.task as Record<string, unknown>) ?? data;
  const id = String(task?.id ?? '');
  const name = String(task?.name ?? '');
  const home = process.env.HOME ?? '';
  const absDocs = `${home}/.hamuna/tasks/${id}/`;
  const displayDocs = home && absDocs.startsWith(home)
    ? `~${absDocs.slice(home.length)}`
    : absDocs;

  console.log('\u2713 Task created');
  if (id) console.log(`  task_id:   ${id}`);
  if (name) console.log(`  name:      ${name}`);
  console.log(`  docs_path: ${displayDocs}`);

  // Surface which runtime/model/permission overrides actually landed on the
  // persisted task (read from the server-returned Task record, not echoed
  // from the request). Visible here — not buried in --json — because the AI
  // needs to confirm "the override I specified stuck" before dispatching.
  // A mismatch between `overridesRequested` and `overridden` indicates the
  // server silently dropped a field, which the AI should flag to the user.
  const overridden = (data?.overridden as string[] | undefined) ?? [];
  const overridesRequested = (data?.overridesRequested as string[] | undefined) ?? [];
  const overrides = (data?.overrides as Record<string, unknown> | undefined) ?? {};
  if (overridden.length > 0) {
    console.log(`  overrides: ${overridden.join(', ')}`);
    for (const field of overridden) {
      const v = overrides[field];
      if (v !== null && v !== undefined && v !== '') {
        const display = typeof v === 'object' ? JSON.stringify(v) : String(v);
        console.log(`    ${field.padEnd(14)} = ${display}`);
      }
    }
  } else {
    console.log('  overrides: (none — inherits workspace defaults)');
  }
  // Drift warning: requested override didn't reach the persisted task.
  const droppedFields = overridesRequested.filter(f => !overridden.includes(f));
  if (droppedFields.length > 0) {
    console.log('');
    console.log(`  \u26A0 warning: requested overrides were NOT persisted: ${droppedFields.join(', ')}`);
    console.log('    This likely indicates a server-side deserialization gap — please report.');
  }

  const nextSteps = data?.nextSteps as Record<string, string> | undefined;
  const isAttached = task?.dispatchOrigin === 'attached-session';
  const dispatch = nextSteps?.dispatch ?? (!isAttached && id ? `hamuna task run ${id}` : '');
  if (dispatch) console.log(`  next:      ${dispatch}`);
  const inspect = nextSteps?.inspect;
  if (inspect && isAttached) console.log(`  inspect:   ${inspect}`);
  const complete = nextSteps?.complete;
  if (complete) console.log(`  complete:  ${complete}`);

  // If --run was bundled with create, the backend also dispatched; echo
  // the dispatch summary inline so the caller sees both in one output.
  const runResult = data?.runResult as Record<string, unknown> | undefined;
  if (runResult) {
    console.log('');
    printTaskDispatchResult('run', runResult);
  }
}

function printSpaceClaimAttachedResult(data: Record<string, unknown>): void {
  const claim = objectValue(data.claim) ?? {};
  const taskData = objectValue(data.taskCreate) ?? {};
  const task = objectValue(data.task) ?? objectValue(taskData.task) ?? {};
  const issueId = String(data.issueId ?? claim.issueId ?? '');
  const claimId = String(claim.id ?? claim.claimId ?? '');
  const taskId = String(task.id ?? task.taskId ?? '');
  const sessionId = String(data.localSessionId ?? task.currentSessionId ?? process.env.HAMUNA_SESSION_ID ?? '');
  const workspacePath = typeof task.workspacePath === 'string' && task.workspacePath.trim()
    ? task.workspacePath.trim()
    : '';
  const workspaceArg = workspacePath ? ` --workspacePath ${shellQuoteArg(workspacePath)}` : '';
  const spaceArg = typeof data.spaceSlug === 'string' && data.spaceSlug.trim()
    ? ` --space ${shellQuoteArg(data.spaceSlug.trim())}`
    : '';

  console.log('\u2713 Issue claimed and attached task created');
  if (issueId) console.log(`  issue_id:  ${issueId}`);
  if (claimId) console.log(`  claim_id:  ${claimId}`);
  if (taskId) console.log(`  task_id:   ${taskId}`);
  if (sessionId) console.log(`  session:   ${sessionId}`);
  if (taskId) console.log(`  inspect:   hamuna task get ${taskId}`);
  if (issueId && taskId) {
    console.log(`  finish:    hamuna space issue complete ${shellQuoteArg(issueId)}${spaceArg}${workspaceArg} --taskId ${shellQuoteArg(taskId)} --body-file result.md --message "completed Space issue"`);
  } else if (issueId) {
    console.log(`  complete:  hamuna space issue complete ${shellQuoteArg(issueId)}${spaceArg}${workspaceArg}`);
  }
}

function printSpaceIssueCompleteResult(data: Record<string, unknown>): void {
  const issueId = String(data.issueId ?? '');
  const issueComplete = objectValue(data.issueComplete) ?? {};
  const taskUpdate = objectValue(data.taskUpdate) ?? {};
  const task = objectValue(taskUpdate.task) ?? taskUpdate;
  const taskId = String(data.taskId ?? task.id ?? '');
  const taskStatus = String(data.taskStatus ?? task.status ?? '');
  const comment = data.comment ? 'yes' : 'no';

  console.log('\u2713 Issue completion recorded');
  if (issueId) console.log(`  issue_id:  ${issueId}`);
  if (issueComplete.state || issueComplete.status) {
    console.log(`  issue:     ${String(issueComplete.state ?? issueComplete.status)}`);
  }
  console.log(`  comment:   ${comment}`);
  if (taskId) console.log(`  task_id:   ${taskId}`);
  if (taskStatus) console.log(`  task:      ${taskStatus}`);
}

function printSpaceGoalList(data: Record<string, unknown>, flags: Record<string, unknown>): void {
  const items = Array.isArray(data?.items) ? data.items as Array<Record<string, unknown>> : [];
  const slug = typeof flags.space === 'string' ? flags.space : '';
  const includeArchived = flags.includeArchived === true;
  if (items.length === 0) {
    console.log(`No ${includeArchived ? '' : 'active '}Goals in Space "${slug}".`);
    console.log('Create the Issue without --goal to place it in Inbox.');
    return;
  }

  console.log(`Goals in Space "${slug}"`);
  console.log('');
  console.log(includeArchived ? 'GOAL ID                 STATUS      PATH' : 'GOAL ID                 PATH');
  for (const goal of items) {
    const id = String(goal.id ?? '');
    const depth = typeof goal.depth === 'number' ? Math.max(0, goal.depth) : 0;
    const path = `${'  '.repeat(depth)}${String(goal.goalPathLabel ?? goal.title ?? '')}`;
    if (includeArchived) {
      const status = goal.archivedAt ? 'archived' : 'active';
      console.log(`${id.padEnd(24)}${status.padEnd(12)}${path}`);
    } else {
      console.log(`${id.padEnd(24)}${path}`);
    }
  }
  console.log('');
  console.log('Use an active GOAL ID exactly as returned:');
  console.log(`  create: hamuna space issue create --space ${shellQuoteArg(slug)} ... --goal <goalId>`);
  console.log(`  move:   hamuna space issue update <issueId> --space ${shellQuoteArg(slug)} --goal <goalId>`);
  console.log(`  inbox:  hamuna space issue update <issueId> --space ${shellQuoteArg(slug)} --clear-goal`);
}

function printSpaceIssueUpdate(data: Record<string, unknown>, flags: Record<string, unknown>): void {
  const issue = objectValue(data?.issue) ?? data;
  const issueId = String(issue.id ?? '');
  const state = String(issue.state ?? issue.status ?? '');
  const goalId = typeof issue.goalId === 'string' && issue.goalId.trim() ? issue.goalId.trim() : '';
  const goalPathLabel = typeof issue.goalPathLabel === 'string' && issue.goalPathLabel.trim()
    ? issue.goalPathLabel.trim()
    : '';
  const slug = typeof flags.space === 'string' ? flags.space : '';

  console.log('\u2713 Issue updated');
  if (issueId) console.log(`  issue_id: ${issueId}`);
  console.log(`  goal: ${goalId ? `${goalPathLabel || '(unnamed Goal)'} (${goalId})` : 'Inbox'}`);
  if (state) console.log(`  state: ${state}`);
  if (issueId && slug) {
    console.log(`  inspect: hamuna space issue view ${shellQuoteArg(issueId)} --space ${shellQuoteArg(slug)} --json`);
  }
}

/**
 * Format `hamuna runtime list` output.
 *
 * Structure each row as `runtime  installed  version  displayName`, with
 * non-installed rows following up on the next line with the install hint.
 * AI callers scan this to learn which `--runtime` values are safe to pass.
 */
function printRuntimeList(rows: Array<Record<string, unknown>>): void {
  if (!rows || rows.length === 0) {
    console.log('No runtimes found.');
    return;
  }
  const pad = (s: string, n: number) => s.padEnd(n);
  console.log(pad('RUNTIME', 14) + pad('INSTALLED', 11) + pad('VERSION', 18) + 'NAME');
  for (const row of rows) {
    const rt = String(row.runtime ?? '');
    const installed = row.installed ? 'yes' : 'no';
    const version = String(row.version ?? '').split('\n')[0].slice(0, 16) || '-';
    console.log(pad(rt, 14) + pad(installed, 11) + pad(version, 18) + String(row.displayName ?? ''));
    const hint = row.notInstalledHint;
    if (hint) console.log(`    \u2192 ${String(hint)}`);
  }
  console.log('');
  console.log('Describe a runtime:  hamuna runtime describe <runtime>');
}

/**
 * Format `hamuna runtime describe <runtime>` output.
 *
 * Show the four things an AI needs before choosing override values:
 *   - install state (version string when installed, install hint otherwise)
 *   - available models  (`--model` accepts any of these)
 *   - permission modes  (`--permissionMode` accepts any of these)
 *   - default permission mode (so the caller knows what "no override" means)
 */
function printRuntimeDescribe(data: Record<string, unknown>): void {
  const runtime = String(data.runtime ?? '');
  const name = String(data.displayName ?? runtime);
  const installed = data.installed ? 'yes' : 'no';
  const version = data.version ? ` (${String(data.version).split('\n')[0]})` : '';
  console.log(`${name}  [${runtime}]`);
  console.log(`  installed: ${installed}${version}`);
  const defaultMode = String(data.defaultPermissionMode ?? '');
  if (defaultMode) console.log(`  default permissionMode: ${defaultMode}`);

  const models = (data.models as Array<Record<string, unknown>>) ?? [];
  console.log('');
  console.log('Models:');
  if (models.length === 0) {
    console.log('  (none reported — runtime may not be installed, or has no static model list)');
  } else {
    for (const m of models) {
      const value = String(m.value ?? '');
      const display = String(m.displayName ?? '');
      const mark = m.isDefault ? ' *' : '';
      console.log(`  ${value.padEnd(28) || '(default)'}  ${display}${mark}`);
    }
  }

  const modes = (data.permissionModes as Array<Record<string, unknown>>) ?? [];
  console.log('');
  console.log('Permission modes:');
  if (modes.length === 0) {
    console.log('  (runtime uses the built-in PermissionMode enum; set via --permissionMode)');
  } else {
    for (const mode of modes) {
      const value = String(mode.value ?? '');
      const label = String(mode.label ?? '');
      const desc = String(mode.description ?? '');
      console.log(`  ${value.padEnd(22)} ${label}${desc ? '  —  ' + desc : ''}`);
    }
  }

  const note = data.note;
  if (note) {
    console.log('');
    console.log(`Note: ${String(note)}`);
  }
}

/**
 * Format `hamuna diagnose runtime <type>` output.
 *
 * Five sections: header (runtime + version + installed state) + auth + features
 * + mcpServers + apps + effectiveEnv. Each section reports `unsupported` or an
 * `error` string when the underlying RPC didn't complete. Designed for paste-
 * to-issue triage of issue #194 / future runtime-divergence reports.
 */
function printRuntimeDiagnose(data: Record<string, unknown>): void {
  if (!data) {
    console.log('(no diagnostic data)');
    return;
  }
  const runtime = String(data.runtime ?? '');
  const version = String(data.version ?? '');
  console.log(`Runtime: ${runtime}${version ? `  (${version})` : ''}`);

  const diag = (data.diagnostics ?? {}) as Record<string, unknown>;
  const status = (diag.status ?? {}) as Record<string, unknown>;
  const issues = (diag.issues as Array<Record<string, unknown>>) ?? [];

  const renderStatus = (s: unknown): string => {
    if (s === 'ok') return 'ok';
    if (s === 'unsupported') return 'unsupported by this runtime';
    if (s && typeof s === 'object' && 'error' in (s as Record<string, unknown>)) {
      return `error: ${String((s as { error: unknown }).error)}`;
    }
    return '(not reported)';
  };

  // Auth
  console.log('');
  console.log(`Auth [${renderStatus(status.auth)}]`);
  const auth = diag.auth as Record<string, unknown> | undefined;
  if (auth) {
    console.log(`  method: ${auth.authMethod ?? '(null)'}`);
    if (auth.requiresLogin) console.log('  requiresLogin: true');
    if (auth.details) console.log(`  details: ${auth.details}`);
  }

  // Features
  console.log('');
  console.log(`Feature flags [${renderStatus(status.features)}]`);
  const features = (diag.features as Array<Record<string, unknown>>) ?? [];
  if (features.length === 0) {
    if (status.features === 'ok') console.log('  (none enabled / all at default)');
  } else {
    for (const f of features) {
      const name = String(f.name ?? '');
      const enabled = f.enabled ? 'on ' : 'off';
      const def = f.defaultEnabled ? 'default-on ' : 'default-off';
      const stage = f.stage ? ` (${String(f.stage)})` : '';
      console.log(`  ${enabled}  ${name.padEnd(38)}  ${def}${stage}`);
    }
  }

  // MCP servers
  console.log('');
  console.log(`MCP servers [${renderStatus(status.mcpServers)}]`);
  const mcp = (diag.mcpServers as Array<Record<string, unknown>>) ?? [];
  if (mcp.length === 0) {
    if (status.mcpServers === 'ok') console.log('  (none)');
  } else {
    for (const s of mcp) {
      const name = String(s.name ?? '');
      const tools = Number(s.toolCount ?? 0);
      const resources = Number(s.resourceCount ?? 0);
      const authStatus = s.authStatus ? ` auth=${String(s.authStatus)}` : '';
      console.log(`  ${name.padEnd(28)} tools=${tools} resources=${resources}${authStatus}`);
    }
  }

  // Apps — THE diagnostic for issue #194
  console.log('');
  console.log(`Apps [${renderStatus(status.apps)}]`);
  const apps = (diag.apps as Array<Record<string, unknown>>) ?? [];
  if (apps.length === 0) {
    if (status.apps === 'ok') console.log('  (none — app discovery returned an empty list)');
  } else {
    for (const a of apps) {
      const id = String(a.id ?? '');
      const enabled = a.isEnabled ? 'enabled ' : 'disabled';
      const accessible = a.isAccessible ? 'accessible' : 'NOT accessible';
      const needs = a.needsAuth ? ' needs-auth' : '';
      console.log(`  ${enabled}  ${accessible.padEnd(15)}  ${id}${needs}`);
    }
  }

  // Effective env
  console.log('');
  console.log('Effective env (sanitized):');
  const env = (diag.effectiveEnv ?? {}) as Record<string, unknown>;
  console.log(`  cwd: ${env.cwd ?? '(unknown)'}`);
  const proxy = (env.proxy ?? {}) as Record<string, unknown>;
  console.log(`  HTTP_PROXY:  ${proxy.http ?? '(unset)'}`);
  console.log(`  HTTPS_PROXY: ${proxy.https ?? '(unset)'}`);
  console.log(`  ALL_PROXY:   ${proxy.all ?? '(unset)'}`);
  console.log(`  NO_PROXY:    ${proxy.no ?? '(unset)'}`);
  console.log(`  proxyPolicy: ${env.proxyPolicy ?? 'hamuna'}`);
  console.log(`  HAMUNA_PROXY_INJECTED: ${env.hamunaProxyInjected ? 'yes' : 'no'}`);
  const sandbox = env.codexSandbox as Record<string, unknown> | undefined;
  if (sandbox) {
    console.log(`  Codex sandbox detected: ${sandbox.detected ? 'yes' : 'no'}`);
    if ('networkDisabled' in sandbox) {
      console.log(`  Codex sandbox network disabled: ${sandbox.networkDisabled ? 'yes' : 'no'}`);
    }
    const probe = sandbox.proxyProbe as Record<string, unknown> | undefined;
    if (probe) {
      console.log(`  Loopback proxy probe: ${probe.reachable ? 'reachable' : 'blocked'} (${probe.url ?? 'unknown'})${probe.error ? ` — ${probe.error}` : ''}`);
    }
  }
  const pathHead = (env.pathHead as string[]) ?? [];
  if (pathHead.length > 0) {
    console.log(`  PATH (first ${pathHead.length}): ${pathHead.join(' : ')}`);
  }
  console.log(`  has OPENAI_API_KEY:     ${env.hasOpenaiApiKey ? 'yes' : 'no'}`);
  console.log(`  has ANTHROPIC_API_KEY:  ${env.hasAnthropicApiKey ? 'yes' : 'no'}`);
  console.log(`  has CODEX_HOME:         ${env.hasCodexHome ? 'yes' : 'no'}`);
  console.log(`  has XDG_CONFIG_HOME:    ${env.hasXdgConfigHome ? 'yes' : 'no'}`);

  if (issues.length > 0) {
    console.log('');
    console.log('Issues:');
    for (const issue of issues) {
      const sev = String(issue.severity ?? 'warn').toUpperCase();
      console.log(`  [${sev}] ${issue.code ?? 'runtime_issue'}: ${issue.title ?? issue.message ?? ''}`);
      if (issue.message) console.log(`        ${issue.message}`);
      if (issue.hint) console.log(`        Hint: ${issue.hint}`);
    }
  }

  console.log('');
  console.log(`Collected at: ${diag.timestamp ?? '(unknown)'}`);
}

/**
 * Format `hamuna agent show <id>` output.
 *
 * Exposes the resolved defaults an AI would need to decide whether a task
 * override is meaningful or a no-op. Keys are printed one-per-line with
 * `(inherits provider / workspace default)` for null/empty values so the
 * reader doesn't have to guess what an absent field means.
 */
function printAgentShow(data: Record<string, unknown>): void {
  if (!data) {
    console.log('No agent data.');
    return;
  }
  console.log(`Agent:       ${String(data.name ?? '')}`);
  console.log(`  id:        ${String(data.id ?? '')}`);
  console.log(`  enabled:   ${data.enabled ? 'yes' : 'no'}`);
  if (data.workspacePath) console.log(`  workspace: ${String(data.workspacePath)}`);
  const channelCount = data.channelCount;
  if (typeof channelCount === 'number') console.log(`  channels:  ${channelCount}`);
  console.log('');
  console.log('Effective defaults:');
  const defaults = (data.effectiveDefaults as Record<string, unknown>) ?? {};
  const fmt = (v: unknown): string => {
    if (v === null || v === undefined || v === '') return '(inherits default)';
    if (typeof v === 'object') return JSON.stringify(v);
    return String(v);
  };
  console.log(`  runtime:        ${fmt(defaults.runtime)}`);
  console.log(`  model:          ${fmt(defaults.model)}`);
  console.log(`  permissionMode: ${fmt(defaults.permissionMode)}`);
  console.log(`  providerId:     ${fmt(defaults.providerId)}`);
  if (defaults.runtimeConfig) {
    console.log(`  runtimeConfig:  ${JSON.stringify(defaults.runtimeConfig)}`);
  }
  console.log('');
  console.log('Describe this runtime:  hamuna runtime describe <runtime>');
}

/**
 * Format output for `task run` / `task rerun`.
 *
 * Answers the "what will this actually run on?" question so the AI caller
 * can relay engine/model back to the human in chat. `runtime` and `model`
 * are read from the updated Task record — both can be null/undefined
 * (meaning "use agent default" / "use provider default"); we explicitly
 * label that case rather than hiding it.
 */
function printTaskDispatchResult(
  action: string,
  data: Record<string, unknown>,
): void {
  const task = (data?.task as Record<string, unknown>) ?? data;
  const id = String(task?.id ?? '');
  const runtime = (task?.runtime as string) || 'builtin';
  const model = (task?.model as string) || '(agent default)';

  console.log(`\u2713 Task ${action === 'rerun' ? 'redispatched' : 'dispatched'}`);
  if (id) console.log(`  task_id:  ${id}`);
  console.log(`  runtime:  ${runtime}`);
  console.log(`  model:    ${model}`);
}

function printToolList(tools: Array<Record<string, unknown>>): void {
  if (!tools || tools.length === 0) {
    console.log('No CLI tools registered.');
    return;
  }
  const pad = (s: string, n: number) => s.padEnd(n);
  console.log(pad('NAME', 22) + pad('KIND', 8) + pad('STATUS', 10) + 'DESCRIPTION');
  for (const t of tools) {
    const status = t.enabled ? 'enabled' : 'disabled';
    const desc = String(t.description ?? '').replace(/\s+/g, ' ');
    const missing = (t.missingEnvKeys as string[] | undefined) ?? [];
    const warn = missing.length > 0 ? `  [missing env: ${missing.join(', ')}]` : '';
    console.log(pad(String(t.name), 22) + pad(String(t.kind ?? ''), 8) + pad(status, 10) + desc.slice(0, 80) + warn);
  }
  const enabled = tools.filter(t => t.enabled).length;
  console.log(`\n${tools.length} CLI tools (${enabled} in AI context)`);
}

function printMcpList(servers: Array<Record<string, unknown>>): void {
  if (!servers || servers.length === 0) {
    console.log('No MCP servers configured.');
    return;
  }
  const pad = (s: string, n: number) => s.padEnd(n);
  console.log(pad('ID', 24) + pad('Type', 8) + pad('Status', 10) + 'Name');
  for (const s of servers) {
    const status = s.enabled ? 'enabled' : 'disabled';
    const builtin = s.isBuiltin ? ' (built-in)' : '';
    console.log(pad(String(s.id), 24) + pad(String(s.type), 8) + pad(status, 10) + String(s.name) + builtin);
  }
  const enabled = servers.filter(s => s.enabled).length;
  console.log(`\n${servers.length} MCP servers (${enabled} enabled)`);
}

function printPlatforms(data: unknown): void {
  const specs = Array.isArray(data)
    ? (data as Array<Record<string, unknown>>)
    : [data as Record<string, unknown>];

  if (specs.length === 0) {
    console.log('No social platform specs.');
    return;
  }

  // One platform → show the whole spec. The list form stays one line per
  // platform: the agent's common question is "which platform can take this
  // asset", not "what is every field of every platform".
  if (!Array.isArray(data)) {
    const spec = specs[0];
    console.log(`Platform: ${String(spec.id)}`);
    console.log(`  Forms:     ${(spec.mediaKinds as string[] | undefined)?.join(', ') ?? '(unknown)'}`);
    console.log(`  Creator:   ${String(spec.creatorHomeUrl ?? '(unknown)')}`);
    console.log(`  Publish:   ${String(spec.publishUrl ?? '(not verified — find it from the creator page)')}`);
    console.log(`  Work list: ${String(spec.workListUrl ?? '(not verified — find it from the creator page)')}`);
    console.log(`  Analytics: ${String(spec.analyticsUrl ?? '(not verified)')}`);
    console.log(`  Login:     ${String(spec.loginUrl ?? '(unknown)')}`);
    // The probe line is what keeps the publish loop from clicking "发布" on a
    // login wall: `url` means compare the current URL, `text` means look for
    // the wall markers in the page text.
    console.log(`  Probe:     ${String(spec.loginProbe ?? 'url')}`);
    const markers = spec.loginWallMarkers as string[] | undefined;
    if (markers?.length) console.log(`  Wall text: ${markers.join(' / ')}`);
    const limits = spec.limits as Record<string, unknown> | undefined;
    if (limits) {
      const parts = Object.entries(limits).map(([k, v]) => `${k}=${Array.isArray(v) ? v.join('/') : String(v)}`);
      console.log(`  Limits:    ${parts.join('  ')}`);
    }
    if (spec.source) console.log(`  Source:    ${String(spec.source)}`);
    if (spec.verifiedAt) console.log(`  Verified:  ${String(spec.verifiedAt)}`);
    return;
  }

  const pad = (s: string, n: number) => s.padEnd(n);
  console.log(pad('ID', 18) + pad('Forms', 22) + 'Publish page');
  for (const spec of specs) {
    const forms = (spec.mediaKinds as string[] | undefined)?.join(',') ?? '?';
    console.log(pad(String(spec.id), 18) + pad(forms, 22) + String(spec.publishUrl ?? '(not verified)'));
  }
  console.log(`\n${specs.length} platforms. Run 'hamuna platforms <id>' for one platform's detail.`);
}

function printCuseDiagnostics(cuse: Record<string, unknown>, indent = '  '): void {
  const bundled = (cuse.bundled as Record<string, unknown> | undefined) ?? {};
  console.log(`${indent}path:       ${String(bundled.path ?? '(not resolved)')}`);
  console.log(`${indent}version:    ${String(bundled.rawVersion ?? bundled.version ?? '(unknown)')}`);
  if (bundled.error) console.log(`${indent}error:      ${String(bundled.error)}`);

  const marker = cuse.versionMarker as Record<string, unknown> | null | undefined;
  if (marker) {
    const markerState = marker.matchesBundled === false ? 'mismatch' : 'ok';
    console.log(`${indent}marker:     ${String(marker.rawVersion ?? marker.version ?? '(unknown)')} (${markerState})`);
    console.log(`${indent}markerPath: ${String(marker.path ?? '')}`);
  }

  const latest = cuse.r2Latest as Record<string, unknown> | null | undefined;
  if (latest) {
    const suffix = latest.error ? ` (${String(latest.error)})` : '';
    console.log(`${indent}r2Latest:   ${String(latest.version ?? '(unknown)')}${suffix}`);
  }

  const caches = (cuse.skillCaches as Array<Record<string, unknown>> | undefined) ?? [];
  if (caches.length > 0) {
    console.log(`${indent}skill caches:`);
    for (const cache of caches) {
      const status = cache.differsFromBundledHash === true
        ? 'fingerprint differs'
        : cache.differsFromBundledHash === false
          ? 'same fingerprint'
          : 'fingerprint unknown';
      const size = typeof cache.sizeBytes === 'number' ? `, ${cache.sizeBytes} bytes` : '';
      console.log(`${indent}  - ${String(cache.label ?? cache.source ?? 'skill')}: ${status}${size}`);
      console.log(`${indent}    ${String(cache.path ?? '')}`);
      if (cache.sha256) console.log(`${indent}    sha256: ${String(cache.sha256).slice(0, 12)}...`);
      if (cache.checkCommand) console.log(`${indent}    check: ${String(cache.checkCommand)}`);
      if (cache.error) console.log(`${indent}    note: ${String(cache.error)}`);
    }
  }

  const warnings = (cuse.warnings as string[] | undefined) ?? [];
  if (warnings.length > 0) {
    console.log(`${indent}warnings:`);
    for (const warning of warnings) {
      console.log(`${indent}  - ${warning}`);
    }
  }
}

/**
 * Format `hamuna mcp show <id>` output.
 *
 * Parallels printAgentShow — prints the user-visible config + enable state
 * (global / per-project) for a single server. Env and headers are rendered
 * as `key = <redacted>` lines when values exist; AI callers can read the
 * structure without ever seeing a secret.
 */
function printMcpShow(data: Record<string, unknown>): void {
  if (!data) {
    console.log('No MCP data.');
    return;
  }
  console.log(`MCP Server:   ${String(data.name ?? '')}`);
  console.log(`  id:         ${String(data.id ?? '')}`);
  console.log(`  type:       ${String(data.type ?? '')}`);
  if (data.description) console.log(`  description:${String(data.description)}`);
  console.log(`  built-in:   ${data.isBuiltin ? 'yes' : 'no'}`);

  const enabled = (data.enabled as { global?: boolean; project?: boolean | null }) ?? {};
  const globalState = enabled.global ? 'enabled' : 'disabled';
  const projectState = enabled.project === null || enabled.project === undefined
    ? '(no active workspace)'
    : enabled.project
      ? 'enabled'
      : 'disabled';
  console.log('');
  console.log('Enable state:');
  console.log(`  global:     ${globalState}`);
  console.log(`  project:    ${projectState}`);
  if (data.workspacePath) console.log(`  workspace:  ${String(data.workspacePath)}`);

  console.log('');
  console.log('Transport:');
  if (data.command) console.log(`  command:    ${String(data.command)}`);
  if (data.resolvedCommand) console.log(`  resolved:   ${String(data.resolvedCommand)}`);
  if (Array.isArray(data.args) && (data.args as unknown[]).length > 0) {
    console.log(`  args:       ${(data.args as unknown[]).map(String).join(' ')}`);
  }
  if (data.url) console.log(`  url:        ${String(data.url)}`);

  const diagnostics = data.diagnostics as Record<string, unknown> | undefined;
  const cuse = diagnostics?.cuse as Record<string, unknown> | undefined;
  if (cuse) {
    console.log('');
    console.log('Bundled cuse:');
    printCuseDiagnostics(cuse);
  }

  const env = data.env as Record<string, string> | undefined;
  if (env && Object.keys(env).length > 0) {
    console.log('');
    console.log('Env (values redacted):');
    for (const [k, v] of Object.entries(env)) {
      console.log(`  ${k} = ${v}`);
    }
  }
  const headers = data.headers as Record<string, string> | undefined;
  if (headers && Object.keys(headers).length > 0) {
    console.log('');
    console.log('Headers (values redacted):');
    for (const [k, v] of Object.entries(headers)) {
      console.log(`  ${k} = ${v}`);
    }
  }

  if (data.requiresConfig) {
    console.log('');
    console.log('Note: this server requires configuration before it can be enabled.');
    if (data.websiteUrl) console.log(`  See: ${String(data.websiteUrl)}`);
  }
}

function printMcpTest(data: Record<string, unknown>, hint?: unknown): void {
  const id = String(data?.id ?? 'unknown');
  console.log(`✓ MCP ${id} validated`);
  const cuse = data?.cuse as Record<string, unknown> | undefined;
  if (cuse) {
    console.log('');
    console.log('Bundled cuse:');
    printCuseDiagnostics(cuse);
    return;
  }
  if (hint) console.log(`\n${String(hint)}`);
}

function printModelList(providers: Array<Record<string, unknown>>): void {
  if (!providers || providers.length === 0) {
    console.log('No model providers configured.');
    return;
  }
  const pad = (s: string, n: number) => s.padEnd(n);
  console.log(pad('ID', 24) + pad('Status', 12) + 'Name');
  for (const p of providers) {
    // Disabled providers retain their verify status but the disabled label
    // overrides — they can't be used until re-enabled in Settings.
    const status = p.enabled === false ? 'disabled' : String(p.status);
    console.log(pad(String(p.id), 24) + pad(status, 12) + String(p.name));
  }
}

function printAgentList(agents: Array<Record<string, unknown>>): void {
  if (!agents || agents.length === 0) {
    console.log('No agents configured.');
    return;
  }
  const pad = (s: string, n: number) => s.padEnd(n);
  console.log(pad('ID', 38) + pad('Status', 11) + pad('Channels', 10) + 'Name');
  for (const a of agents) {
    const status = a.archived ? 'archived' : (a.enabled ? 'enabled' : 'disabled');
    console.log(pad(String(a.id).slice(0, 36), 38) + pad(status, 11) + pad(String(a.channelCount), 10) + String(a.name));
  }
}

function printStatus(data: Record<string, unknown>): void {
  const mcp = data.mcpServers as Record<string, number>;
  console.log(`MCP Servers: ${mcp?.total ?? 0} total, ${mcp?.enabled ?? 0} enabled`);
  console.log(`Active MCP in session: ${data.activeMcpInSession}`);
  console.log(`Default provider: ${data.defaultProvider}`);
  console.log(`Agents: ${data.agents}`);
}

export function resolveLocalTimezone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return tz && isValidTimezone(tz) ? tz : 'UTC';
  } catch {
    return 'UTC';
  }
}

function isValidTimezone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz }).format(new Date(0));
    return true;
  } catch {
    return false;
  }
}

function parseInstantMs(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const raw = value.trim();
    const asNumber = /^-?\d+$/.test(raw) ? Number(raw) : Number.NaN;
    if (Number.isFinite(asNumber)) return asNumber;
    const parsed = new Date(raw).getTime();
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function timezoneOffset(ms: number, timezone: string, prefix: 'utc' | 'plain' = 'utc'): string {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      timeZoneName: 'shortOffset',
    }).formatToParts(new Date(ms));
    const raw = parts.find((part) => part.type === 'timeZoneName')?.value ?? '';
    if (raw === 'GMT' || raw === 'UTC') return prefix === 'utc' ? 'UTC+00:00' : '+00:00';
    const match = raw.match(/^(?:GMT|UTC)([+-])(\d{1,2})(?::(\d{2}))?$/);
    if (!match) return prefix === 'utc' ? raw.replace(/^GMT/, 'UTC') : raw;
    const [, sign, hour, minute = '00'] = match;
    const normalized = `${sign}${hour.padStart(2, '0')}:${minute}`;
    return prefix === 'utc' ? `UTC${normalized}` : normalized;
  } catch {
    return prefix === 'utc' ? 'UTC?' : '?';
  }
}

function formatDateTimeInTimezone(ms: number, timezone: string, withSeconds = false): string {
  try {
    return new Intl.DateTimeFormat('sv-SE', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      ...(withSeconds ? { second: '2-digit' } : {}),
      hour12: false,
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toISOString();
  }
}

export function formatCronInstantForDisplay(
  value: unknown,
  timezone = resolveLocalTimezone(),
  style: 'long' | 'table' | 'tableSeconds' = 'long',
): string {
  const ms = parseInstantMs(value);
  if (ms === null) return '—';
  const tz = isValidTimezone(timezone) ? timezone : 'UTC';
  const local = formatDateTimeInTimezone(ms, tz, style === 'tableSeconds');
  if (style === 'table' || style === 'tableSeconds') {
    return `${local} ${timezoneOffset(ms, tz, 'plain')}`;
  }
  return `${local} ${tz} (${timezoneOffset(ms, tz, 'utc')})`;
}

function formatCronInstantWithUtc(value: unknown, timezone = resolveLocalTimezone()): string {
  const ms = parseInstantMs(value);
  if (ms === null) return '—';
  return `${formatCronInstantForDisplay(ms, timezone, 'long')} [UTC ${new Date(ms).toISOString()}]`;
}

function cronDisplayTimezone(schedule: unknown): { timezone: string; label: string } {
  if (schedule && typeof schedule === 'object') {
    const s = schedule as Record<string, unknown>;
    if (s.kind === 'cron') {
      const raw = typeof s.tz === 'string' ? s.tz.trim() : '';
      if (!raw) return { timezone: 'UTC', label: 'UTC(default)' };
      if (isValidTimezone(raw)) return { timezone: raw, label: raw };
      return { timezone: 'UTC', label: `${raw}(invalid; UTC shown)` };
    }
  }
  const local = resolveLocalTimezone();
  return { timezone: local, label: local };
}

export function formatCronTaskScheduleForDisplay(
  task: Record<string, unknown>,
  style: 'short' | 'long' = 'short',
): string {
  const schedule = task.schedule as Record<string, unknown> | undefined;
  if (schedule && typeof schedule === 'object') {
    switch (schedule.kind) {
      case 'cron': {
        const expr = String(schedule.expr ?? '').trim() || '<empty cron>';
        const tz = cronDisplayTimezone(schedule);
        return style === 'long' ? `${expr} @ ${tz.label}` : expr;
      }
      case 'every': {
        const minutes = Number(schedule.minutes);
        return Number.isFinite(minutes) ? `every ${minutes}m` : 'every ?m';
      }
      case 'at': {
        if (style === 'long') {
          const tz = cronDisplayTimezone(schedule);
          return `once @ ${formatCronInstantForDisplay(schedule.at, tz.timezone, 'long')}`;
        }
        return 'once';
      }
      case 'loop':
        return 'loop';
      default:
        return String(schedule.kind ?? 'unknown');
    }
  }
  const interval = Number(task.intervalMinutes);
  return Number.isFinite(interval) ? `every ${interval}m` : 'every ?m';
}

function clipCell(value: string, width: number): string {
  if (value.length <= width) return value;
  if (width <= 3) return value.slice(0, width);
  return `${value.slice(0, width - 3)}...`;
}

function printCronList(tasks: Array<Record<string, unknown>>): void {
  if (!tasks || tasks.length === 0) {
    console.log('No cron tasks configured.');
    return;
  }
  const pad = (s: string, n: number) => s.padEnd(n);

  // R9: status carries the raw enum name (Running / Stopped) — the
  // scheduler-state vocabulary. The transient "currently executing" state
  // is a separate concept, surfaced via `t.currentlyExecuting` and
  // rendered as a `*` marker after the task ID. See `cron readme` for
  // the full vocabulary explanation.

  const fmtDuration = (ms: unknown): string => {
    if (typeof ms !== 'number' || !Number.isFinite(ms)) return '—';
    if (ms < 1000) return `${ms}ms`;
    return `${(ms / 1000).toFixed(1)}s`;
  };

  console.log(
    pad('ID', 24) +
    pad('Status', 10) +
    pad('Schedule', 22) +
    pad('TZ', 20) +
    pad('Next', 26) +
    pad('Last', 28) +
    pad('Dur', 9) +
    pad('Runs', 6) +
    'Name'
  );
  for (const t of tasks) {
    const schedule = formatCronTaskScheduleForDisplay(t, 'short');
    const tz = cronDisplayTimezone(t.schedule);
    const lastOk = t.lastRunOk;
    const lastMark = lastOk === true ? '✓ ' : lastOk === false ? '✗ ' : '  ';
    const lastTime = formatCronInstantForDisplay(t.lastExecutedAt, tz.timezone, 'table');
    const last = lastTime === '—' ? '—' : `${lastMark}${lastTime}`;
    // Asterisk marker = a tick is firing this very instant (scheduled or
    // run-now). Distinct from `Running` status — see `cron readme`.
    const idDisplay = `${String(t.id).slice(0, 22)}${t.currentlyExecuting ? '*' : ''}`;
    console.log(
      pad(idDisplay, 24) +
      pad(String(t.status), 10) +
      pad(clipCell(schedule, 20), 22) +
      pad(clipCell(tz.label, 18), 20) +
      pad(formatCronInstantForDisplay(t.nextExecutionAt, tz.timezone, 'table'), 26) +
      pad(clipCell(last, 26), 28) +
      pad(fmtDuration(t.lastRunDurationMs), 9) +
      pad(String(t.executionCount ?? 0), 6) +
      String(t.name ?? (t.prompt as string)?.slice(0, 40) ?? '')
    );
  }
  const running = tasks.filter(t => t.status === 'Running').length;
  const executing = tasks.filter(t => t.currentlyExecuting === true).length;
  const execNote = executing > 0 ? `, ${executing} executing now` : '';
  console.log(`\n${tasks.length} cron tasks (${running} running${execNote})`);
}

function printCronRuns(runs: Array<Record<string, unknown>>, full: boolean = false): void {
  if (!runs || runs.length === 0) {
    console.log('No execution records.');
    return;
  }
  const pad = (s: string, n: number) => s.padEnd(n);

  // PRD 0.2.5 R7 \u2014 collapse all whitespace runs (newlines included) so a
  // multi-line content cell doesn't break column alignment of the next row.
  // `full` mode keeps original content but renders one line per row anyway \u2014
  // user opts into that explicitly.
  const formatCell = (s: string, maxLen: number): string => {
    const collapsed = s.replace(/\s+/g, ' ').trim();
    if (full || collapsed.length <= maxLen) return collapsed;
    return collapsed.slice(0, maxLen - 1) + '\u2026';
  };

  const outputMaxLen = full ? Number.POSITIVE_INFINITY : 80;
  const localTz = resolveLocalTimezone();
  console.log(`Times shown in ${localTz} (${timezoneOffset(Date.now(), localTz, 'utc')}). Raw timestamps are available with --json.`);
  console.log(pad('Time', 31) + pad('Status', 8) + pad('Duration', 12) + 'Output');
  for (const r of runs) {
    const time = formatCronInstantForDisplay(r.ts, localTz, 'tableSeconds');
    const status = r.ok ? '\u2713' : '\u2717';
    const dur = r.durationMs ? `${(Number(r.durationMs) / 1000).toFixed(1)}s` : '?';
    const raw = r.ok ? String(r.content ?? '') : String(r.error ?? '');
    const output = formatCell(raw, outputMaxLen);
    console.log(pad(time, 31) + pad(status, 8) + pad(dur, 12) + output);
  }
}

function printCronStatus(data: Record<string, unknown>): void {
  const localTz = resolveLocalTimezone();
  console.log(`Total tasks: ${data.totalTasks ?? 0}`);
  console.log(`Running:     ${data.runningTasks ?? 0}`);
  if (data.lastExecutedAt) {
    console.log(`Last executed: ${formatCronInstantWithUtc(data.lastExecutedAt, localTz)}`);
  }
  if (data.nextExecutionAt) {
    console.log(`Next execution: ${formatCronInstantWithUtc(data.nextExecutionAt, localTz)}`);
  }
  if (data.lastExecutedAt || data.nextExecutionAt) {
    console.log(`Display timezone: ${localTz} (${timezoneOffset(Date.now(), localTz, 'utc')}); per-task cron tz is shown by 'hamuna cron list'.`);
  }
}

export function printGoalResult(action: string, data?: Record<string, unknown>): void {
  const goal = (data?.goal as Record<string, unknown> | null | undefined) ?? null;
  if (!goal) {
    console.log('No active Goal in the current session.');
    return;
  }
  const prefix = action === 'create'
    ? '✓ Goal created'
    : action === 'update'
      ? '✓ Goal updated'
      : 'Goal';
  console.log(prefix);
  console.log(`  id:            ${goal.id ?? '(unknown)'}`);
  console.log(`  status:        ${goal.status ?? '(unknown)'}`);
  console.log(`  settled turns: ${goal.turnCount ?? 0}`);
  if (typeof goal.executionNumber === 'number') {
    console.log(`  current turn:  ${goal.executionNumber}${goal.isExecuting === true ? ' (executing)' : ''}`);
  }
  if (goal.updatedAt) console.log(`  updated: ${goal.updatedAt}`);
  if (goal.terminalReason) console.log(`  reason:  ${goal.terminalReason}`);
  const endConditions = goal.endConditions as Record<string, unknown> | undefined;
  if (endConditions && (
    endConditions.deadline !== undefined
    || endConditions.maxExecutions !== undefined
    || typeof endConditions.aiCanExit === 'boolean'
  )) {
    console.log('  end conditions:');
    if (endConditions.deadline !== undefined) {
      console.log(`    deadline:       ${formatCronInstantWithUtc(endConditions.deadline, resolveLocalTimezone())}`);
    }
    if (endConditions.maxExecutions !== undefined) {
      console.log(`    max executions: ${endConditions.maxExecutions}`);
    }
    if (typeof endConditions.aiCanExit === 'boolean') {
      console.log(`    AI can exit:    ${endConditions.aiCanExit ? 'yes' : 'no'}`);
    }
  }
  if (goal.objective) {
    const objective = String(goal.objective).replace(/\s+/g, ' ').trim();
    console.log(`  objective: ${objective.length > 180 ? `${objective.slice(0, 179)}…` : objective}`);
  }
}

function printChannelList(channels: Array<Record<string, unknown>>): void {
  if (!channels || channels.length === 0) {
    console.log('No channels configured for this agent.');
    return;
  }
  const pad = (s: string, n: number) => s.padEnd(n);
  console.log(pad('ID', 38) + pad('Type', 26) + pad('Enabled', 10) + 'Name');
  for (const ch of channels) {
    const id = String(ch.id ?? '?').slice(0, 36);
    const type = String(ch.type ?? '?').slice(0, 24);
    const enabled = ch.enabled === false ? 'off' : 'on';
    const name = String(ch.name ?? '');
    console.log(pad(id, 38) + pad(type, 26) + pad(enabled, 10) + name);
  }
  console.log(`\n${channels.length} channel(s)`);
}

function printCcPluginList(plugins: Array<Record<string, unknown>>): void {
  if (!plugins || plugins.length === 0) {
    console.log('No Claude plugins installed.');
    return;
  }
  const pad = (s: string, n: number) => s.padEnd(n);
  console.log(pad('STATUS', 10) + pad('NAME', 24) + pad('VERSION', 12) + pad('SOURCE', 24) + 'DESCRIPTION');
  for (const p of plugins) {
    const enabled = p.enabled === true;
    const status = p.status as string;
    const statusLabel = status === 'ok'
      ? (enabled ? '✓ enabled' : '· disabled')
      : `! ${status}`;
    const name = String(p.name ?? '?').slice(0, 22);
    const version = String(p.version ?? '?').slice(0, 10);
    const source = String(p.sourceUrl ?? '').slice(0, 22);
    const desc = String(p.description ?? '');
    console.log(pad(statusLabel, 10) + pad(name, 24) + pad(version, 12) + pad(source, 24) + desc);
  }
  console.log(`\n${plugins.length} plugin(s) installed`);
}

function printPluginList(plugins: Array<Record<string, unknown>>): void {
  if (!plugins || plugins.length === 0) {
    console.log('No plugins installed.');
    return;
  }
  // Issue #149: Rust returns plugin objects with `pluginId / npmSpec /
  // packageVersion / manifest` fields, NOT `id / name / version /
  // description`. The previous formatter read the wrong fields and printed
  // `?` for every cell. The display name comes from the manifest's `name`
  // (a friendly label like "Feishu" or "WeChat"); the `pluginId` is a
  // slug-style internal id. Description lives at `manifest.description`.
  const pad = (s: string, n: number) => s.padEnd(n);
  console.log(pad('ID', 28) + pad('Version', 14) + pad('Name', 22) + 'Description');
  for (const p of plugins) {
    const manifest = (p.manifest as Record<string, unknown> | undefined) ?? {};
    const id = String(p.pluginId ?? p.npmSpec ?? '?').slice(0, 26);
    const version = String(p.packageVersion ?? '?');
    const name = String(manifest.name ?? p.npmSpec ?? '').slice(0, 20);
    const desc = String(manifest.description ?? '');
    console.log(pad(id, 28) + pad(version, 14) + pad(name, 22) + desc);
  }
  console.log(`\n${plugins.length} plugin(s) installed`);
}

function printSkillList(skills: Array<Record<string, unknown>>): void {
  if (!skills || skills.length === 0) {
    console.log('No skills installed.');
    return;
  }
  const pad = (s: string, n: number) => s.padEnd(n);
  console.log(pad('Folder', 28) + pad('Scope', 10) + pad('Enabled', 10) + 'Description');
  for (const s of skills) {
    const enabled = s.enabled === false ? 'off' : 'on';
    const desc = String(s.description ?? '').slice(0, 60);
    console.log(
      pad(String(s.folderName ?? s.name ?? '?').slice(0, 26), 28) +
      pad(String(s.scope ?? 'user'), 10) +
      pad(enabled, 10) +
      desc,
    );
  }
  console.log(`\n${skills.length} skill(s)`);
}

function printSkillInfo(data: Record<string, unknown>): void {
  if (!data) {
    console.log('Skill not found.');
    return;
  }
  const fm = (data.frontmatter as Record<string, unknown>) || {};
  console.log(`Name:        ${fm.name ?? data.name ?? '?'}`);
  console.log(`Folder:      ${data.folderName ?? '?'}`);
  console.log(`Scope:       ${data.scope ?? 'user'}`);
  console.log(`Description: ${fm.description ?? ''}`);
  if (fm.author) console.log(`Author:      ${fm.author}`);
  if (fm['allowed-tools']) console.log(`Allowed:     ${JSON.stringify(fm['allowed-tools'])}`);
  console.log(`Path:        ${data.path ?? ''}`);
}

function printSkillAdd(result: Record<string, unknown>): void {
  const installed = result.installed as Array<Record<string, unknown>> | undefined;
  if (installed && installed.length > 0) {
    console.log(`\u2713 Installed ${installed.length} skill(s):`);
    for (const s of installed) {
      console.log(`  - ${s.folderName} — ${s.description ?? ''}`);
    }
    if (result.sourceUrl) console.log(`\nSource: ${result.sourceUrl}`);
    return;
  }
  // Fall-through: preview / dry-run / error path already handled by generic branch
  console.log(`\u2713 ${result.hint ?? 'done'}`);
}

function printTaskList(tasks: Array<Record<string, unknown>>): void {
  if (!tasks || tasks.length === 0) {
    console.log('(no tasks)');
    return;
  }
  console.log(`Tasks (${tasks.length}):`);
  for (const t of tasks) {
    const status = String(t.status ?? '?');
    const mode = String(t.executionMode ?? 'once');
    const origin = String(t.dispatchOrigin ?? 'direct');
    console.log(`  ${t.id}  [${status}]  ${t.name}`);
    console.log(
      `     mode=${mode}  origin=${origin}  workspace=${t.workspaceId}  sessions=${
        Array.isArray(t.sessionIds) ? (t.sessionIds as string[]).length : 0
      }`,
    );
  }
}

function printTaskDetail(task: Record<string, unknown>): void {
  if (!task) {
    console.log('(task not found)');
    return;
  }

  // Identity + top-line state
  console.log(`Task: ${task.name ?? '(unnamed)'}`);
  console.log(`  ID:             ${task.id}`);
  const statusLine = String(task.status ?? '?');
  const updatedAt = typeof task.updatedAt === 'number' ? new Date(task.updatedAt).toISOString() : undefined;
  console.log(`  Status:         ${statusLine}${updatedAt ? ` (updated ${updatedAt})` : ''}`);
  console.log(`  Executor:       ${task.executor ?? '?'}`);
  console.log(`  Execution mode: ${task.executionMode ?? '?'}`);
  console.log(`  Dispatch:       ${task.dispatchOrigin ?? '?'}`);
  if (task.workspacePath || task.workspaceId) {
    console.log(`  Workspace:      ${task.workspacePath ?? task.workspaceId}`);
  }
  if (task.description) console.log(`  Description:    ${task.description}`);
  if (task.runMode) console.log(`  Run mode:       ${task.runMode}`);
  if (task.runtime) console.log(`  Runtime:        ${task.runtime}`);
  if (task.model) console.log(`  Model override: ${task.model}`);
  if (task.permissionMode) console.log(`  Permission:     ${task.permissionMode}`);
  if (Array.isArray(task.tags) && (task.tags as string[]).length > 0) {
    console.log(`  Tags:           ${(task.tags as string[]).join(', ')}`);
  }

  // Docs paths — the highlight of `task get`. AI consumers read these
  // files with standard Read/Edit/Write tools; there are no separate
  // `show-doc` / `write-doc` CLIs (removed v0.1.69+).
  const docs = task.docs as Record<string, string | undefined> | undefined;
  if (docs) {
    console.log('\nDocs (read/edit/write these directly — they are YOUR workspace):');
    if (docs.dir) console.log(`  Dir:            ${docs.dir}`);
    if (docs.taskMd) console.log(`  task.md:        ${docs.taskMd}`);
    if (docs.verifyMd) console.log(`  verify.md:      ${docs.verifyMd}`);
    if (docs.progressMd) console.log(`  progress.md:    ${docs.progressMd}`);
    if (docs.alignmentMd) console.log(`  alignment.md:   ${docs.alignmentMd}`);
  }

  // Schedule — only for scheduled / recurring / loop tasks
  const mode = String(task.executionMode ?? 'once');
  if (mode !== 'once') {
    console.log('\nSchedule:');
    if (task.cronExpression) {
      const cronTz = typeof task.cronTimezone === 'string' && task.cronTimezone.trim()
        ? task.cronTimezone.trim()
        : 'UTC(default legacy)';
      console.log(
        `  Cron:           ${task.cronExpression} @ ${cronTz}`,
      );
    } else if (task.intervalMinutes) {
      console.log(`  Interval:       every ${task.intervalMinutes} minute(s)`);
    } else if (task.dispatchAt) {
      console.log(`  Dispatch at:    ${formatCronInstantWithUtc(task.dispatchAt, resolveLocalTimezone())}`);
    }
    if (task.lastExecutedAt) {
      console.log(`  Last executed:  ${formatCronInstantWithUtc(task.lastExecutedAt, resolveLocalTimezone())}`);
    }
  }

  // End conditions — when present, they're decision-relevant
  const end = task.endConditions as Record<string, unknown> | undefined;
  if (end && (end.deadline || end.maxExecutions || end.aiCanExit === false)) {
    console.log('\nEnd conditions:');
    if (end.deadline) {
      console.log(`  Deadline:       ${formatCronInstantWithUtc(end.deadline, resolveLocalTimezone())}`);
    }
    if (end.maxExecutions) console.log(`  Max executions: ${end.maxExecutions}`);
    if (end.aiCanExit === false) console.log(`  AI can exit:    no (must run to end conditions)`);
  }

  // Notification — for unattended modes (recurring / scheduled / loop), the
  // absence of a bot channel is decision-relevant: the task runs to disk but
  // nothing reaches the user's IM. Surface this even when `notification` is
  // None so CLI users don't have to grep `management_api.rs` to learn the
  // mechanism exists (issue #205 gap #6).
  const notif = task.notification as Record<string, unknown> | undefined;
  const unattended = mode === 'recurring' || mode === 'scheduled' || mode === 'loop';
  if (notif) {
    console.log('\nNotification:');
    console.log(`  Desktop:        ${notif.desktop !== false ? 'on' : 'off'}`);
    if (notif.botChannelId) {
      console.log(`  Bot channel:    ${notif.botChannelId}`);
    } else if (unattended) {
      console.log('  Bot channel:    (not set — IM push disabled; set --notificationBotChannelId via `task update`)');
    }
    if (Array.isArray(notif.events) && (notif.events as string[]).length > 0) {
      console.log(`  Events:         ${(notif.events as string[]).join(', ')}`);
    }
  } else if (unattended) {
    console.log('\nNotification:');
    console.log('  Desktop:        on (default)');
    console.log('  Bot channel:    (not set — IM push disabled; set --notificationBotChannelId via `task update`)');
  }

  // Sessions + source thought
  const sessionIds = Array.isArray(task.sessionIds) ? (task.sessionIds as string[]) : [];
  if (sessionIds.length > 0) {
    console.log(`\nSessions:         ${sessionIds.join(', ')} (${sessionIds.length} total)`);
  }

  // Recent status changes — last 5, with counter
  const hist = task.statusHistory as Array<Record<string, unknown>> | undefined;
  if (hist && hist.length > 0) {
    const last5 = hist.slice(-5);
    console.log(`\nRecent changes (${last5.length} of ${hist.length}):`);
    for (const h of last5) {
      const at = typeof h.at === 'number' ? new Date(h.at).toISOString() : String(h.at ?? '');
      const actor = String(h.actor ?? '?');
      const source = h.source ? `/${h.source}` : '';
      const from = h.from ?? '—';
      const msg = h.message ? `   "${h.message}"` : '';
      console.log(`  ${at}  ${actor}${source}  ${from} → ${h.to}${msg}`);
    }
  }

  // Footer — next-step hints so the AI / user doesn't have to guess
  console.log('\nNext steps:');
  console.log('  hamuna task update-status <id> <status> [--message ...]  # transition state machine');
  console.log('  hamuna task run <id>                                     # dispatch immediately');
  console.log('  hamuna task rerun <id>                                   # re-arm stopped/blocked task');
  console.log('  hamuna task --help                                       # full Task CLI reference');
}

function printThoughtList(thoughts: Array<Record<string, unknown>>): void {
  if (!thoughts || thoughts.length === 0) {
    console.log('(no thoughts)');
    return;
  }
  console.log(`Thoughts (${thoughts.length}):`);
  for (const t of thoughts) {
    const content = String(t.content ?? '');
    const preview = content.length > 80 ? content.slice(0, 77) + '...' : content;
    const tags = Array.isArray(t.tags) ? (t.tags as string[]) : [];
    const convCount = Array.isArray(t.convertedTaskIds)
      ? (t.convertedTaskIds as string[]).length
      : 0;
    console.log(`  ${t.id}  ${preview}`);
    if (tags.length || convCount) {
      const bits: string[] = [];
      if (tags.length) bits.push(`tags=${tags.join(',')}`);
      if (convCount) bits.push(`tasks=${convCount}`);
      console.log(`     ${bits.join('  ')}`);
    }
  }
}

/**
 * Render one recorded request's body for `browser net --index`.
 *
 * WHY THIS IS NOT "print the body, or print (empty body)"
 * -------------------------------------------------------
 * A 0-byte response is not "this page/work has no data". On a signed endpoint
 * that requires a session, the platform returns HTTP 200 with an empty body
 * when it refuses the request — e.g. Douyin answers `/aweme/v1/web/aweme/post/`
 * with `{status:200, bodyBytes:0}` and the page shows 「服务异常」 when the
 * profile's login state is not accepted. The old `(empty body)` line made that
 * indistinguishable from "a legitimately empty response", so the agent
 * concluded the account had no works and moved on with fabricated inputs.
 *
 * Every non-body outcome now names which of the three states it is:
 *   (a) no body captured at all  → the recording is incomplete, not "no data"
 *   (b) body captured but empty  → the request was refused; check login state
 *   (c) body present             → print it raw (the payload the agent wants)
 *
 * `platform` is the publish-profile id (`--platform`, or inferred from the
 * entry URL); when known, its real `loginWallMarkers` are quoted so the message
 * reuses the vocabulary the publish path already checks instead of inventing a
 * new one. Pure, so the three branches are unit-testable without a live page.
 */
export function formatNetBody(input: {
  body: unknown;
  status: number;
  url: string;
  platformId?: string | null;
}): string {
  const { body, status, url } = input;
  const shownUrl = url || '(unknown url)';

  if (typeof body !== 'string') {
    return [
      `(no body captured for ${shownUrl})`,
      'The recorder kept the request but not its response — it was a streaming',
      'or non-text response, or an older entry whose body was already dropped.',
      'This is NOT "the request returned nothing". Re-open the page and retry.',
    ].join('\n');
  }

  if (body.length > 0) {
    return body;
  }

  // body === '' : recorded, zero bytes. This is the refused case — a JSON
  // endpoint that answers 200 with nothing is rejecting the request, not
  // reporting an empty result.
  const wallText = loginWallHint(input.platformId ?? null, url);
  const headline = `(empty response — HTTP ${status || 200}, 0 bytes from ${shownUrl})`;
  const why =
    status >= 400
      ? 'The platform returned an error status — the request was rejected.'
      : 'A 200 with an empty body from an endpoint that returns JSON means the '
        + 'request was refused (typically a missing or unrecognised login '
        + 'session) — NOT that this account has no data. Treat the count as '
        + 'unknown; do not record "0 works".';
  const lines = [headline, why];
  if (wallText) lines.push(wallText);
  return lines.join('\n');
}

/**
 * The login-state hint for `formatNetBody`, built from the platform's existing
 * `loginWallMarkers` rather than a hardcoded phrase. Returns '' when the
 * platform is unknown — a generic guess would be worse than silence.
 */
function loginWallHint(platformId: string | null, url: string): string {
  const id = platformId ?? platformFromHost(url);
  if (!id || !isSocialPlatformId(id)) return '';
  const profile = getSocialPlatformPublishProfile(id);
  const wall = profile.loginWallMarkers.join(' / ');
  return (
    `If this is a login-gated endpoint: confirm the browser is signed in — ` +
    `the page will show one of: ${wall}. Re-open with ` +
    `\`browser open <url> --workspace <this workspace>\` so it uses the right ` +
    `profile, log in if needed, then retry. Do not invent numbers from an empty body.`
  );
}

/**
 * Map a request URL to the platform whose **cookie domain** it falls under.
 *
 * Not the publish hosts: the agent reads numbers from data endpoints on the
 * registrable domain (`www.douyin.com/aweme/v1/…`), which is a different host
 * from the creator console (`creator.douyin.com`). The login-cookie domains
 * (`douyin.com`, `xiaohongshu.com`, …) are exactly the whole-site scope, so a
 * data-endpoint URL resolves to the right platform and reuses the same
 * domain-match rule the login path already trusts. Returns null when nothing
 * matches — unknown stays unknown.
 */
function platformFromHost(url: string): string | null {
  if (!url) return null;
  let host = '';
  const m = /^[a-z][a-z0-9+.-]*:\/\/([^/?#]+)/i.exec(url.trim());
  if (m) {
    const authority = m[1];
    const at = authority.lastIndexOf('@');
    host = (at >= 0 ? authority.slice(at + 1) : authority).split(':')[0].toLowerCase();
  }
  if (!host) return null;
  for (const p of SOCIAL_PLATFORMS) {
    const domains = loginCookieDomains(getSocialPlatform(p.id));
    if (domains.some((d) => host === d || host.endsWith(`.${d}`))) return p.id;
  }
  return null;
}

/**
 * Render a `hamuna browser …` result.
 *
 * `read` prints the markdown page body raw — that IS the payload the agent
 * wants, and wrapping it in a label would only add noise for an LLM reader.
 */
function printBrowserResult(action: string, result: Record<string, unknown>, flags: Record<string, unknown>): void {
  const data = (result.data as Record<string, unknown>) ?? {};

  if (action === 'read') {
    const markdown = typeof data.markdown === 'string' ? data.markdown : '';
    console.log(markdown.trim() || '(page had no readable content)');
    return;
  }

  if (action === 'status' || action === 'state' || action === 'list') {
    const title = typeof data.title === 'string' ? data.title : '';
    const url = typeof data.url === 'string' ? data.url : '';
    console.log(`title: ${title || '(untitled)'}`);
    console.log(`url:   ${url || '(unknown)'}`);
    const readyState = typeof data.readyState === 'string' ? data.readyState : '';
    if (readyState) console.log(`state: ${readyState}`);
    // 发布闸门只认这一条：现在有没有人看得见这个页面。不打印的话，
    // Agent 只能靠「发一次失败」来试，而不是先自己判断该不该发。
    const watching = data.userWatching === true;
    const kind = data.headless === true ? 'collector' : 'panel';
    console.log(`surface: ${kind} (${watching ? 'user can see it' : 'nobody is watching'})`);
    return;
  }

  if (action === 'open' || action === 'navigate') {
    const url = typeof data.url === 'string' ? data.url : '';
    console.log(`✓ opened ${url}`);
    if (data.opened === true) {
      console.log('  (the browser panel was opened for this session)');
    }
    return;
  }

  if (action === 'fields') {
    const fields = Array.isArray(data.fields) ? data.fields : [];
    if (!fields.length) {
      console.log('(no visible form fields on this page)');
      return;
    }
    // One line per field: enough to pick a target by eye, with the selector
    // the agent can then hand back to `click` / `fill` / `upload`.
    for (const item of fields) {
      if (!item || typeof item !== 'object') continue;
      const field = item as Record<string, unknown>;
      const kind = String(field.kind ?? 'field');
      const type = typeof field.type === 'string' && field.type ? ` [${field.type}]` : '';
      const placeholder =
        typeof field.placeholder === 'string' && field.placeholder
          ? ` placeholder="${field.placeholder}"`
          : '';
      const label =
        typeof field.text === 'string' && field.text ? ` "${field.text}"` : '';
      console.log(`${kind}${type}${placeholder}${label}\n    ${String(field.selector ?? '')}`);
    }
    console.log(`\n${fields.length} fields. Use the selector with click / fill / upload.`);
    return;
  }

  if (action === 'net') {
    const entries = Array.isArray(data.entries) ? data.entries : [];
    // `--index` prints one entry's body raw and nothing else — the same split
    // `images` / `image-data` uses, for the same reason: a page fetches many
    // bodies, and printing all of them would bury the one the agent came for.
    if (typeof flags.index === 'string' || typeof flags.index === 'number') {
      const index = Number.parseInt(String(flags.index), 10);
      const entry = entries[index] as Record<string, unknown> | undefined;
      if (!entry) {
        console.error(
          `Error: no recorded request at index ${index} (this page logged ${entries.length}).`,
        );
        process.exit(2);
      }
      // The body arrives in its own top-level field. `null` = not captured;
      // `''` = captured but 0 bytes (a refused request, NOT "no data"). Both
      // are explained by `formatNetBody` — see its doc for why the old
      // "(empty body)" line caused the agent to record fabricated zeros.
      const status = typeof entry.status === 'number' ? entry.status : 0;
      const url = typeof entry.url === 'string' ? entry.url : '';
      const platformId = typeof flags.platform === 'string' ? flags.platform : null;
      console.log(formatNetBody({ body: data.body, status, url, platformId }));
      return;
    }

    if (data.recorded !== true) {
      console.log(
        '(this page was loaded before recording started — reopen it with `browser open <same-url>` so it loads again, then call `net` again)',
      );
      return;
    }
    if (!entries.length) {
      console.log(
        data.total
          ? `(no recorded request matched; the page made ${data.total} — drop --match to see them all)`
          : '(the page has not fetched anything yet)',
      );
      return;
    }
    for (let i = 0; i < entries.length; i++) {
      const item = entries[i] as Record<string, unknown>;
      const status = typeof item.status === 'number' ? item.status : 0;
      const bytes = typeof item.bodyBytes === 'number' ? item.bodyBytes : 0;
      // A 200 carrying 0 bytes from an endpoint that normally returns JSON is
      // the refused-response signature (Douyin answers /aweme/post with exactly
      // this when the login is not accepted). Flag it here so the agent doesn't
      // read the 0 as "this account has no data" without even fetching the body.
      // Scoped to 200: 204/205 are legitimately empty and must not be flagged.
      const flag = status === 200 && bytes === 0
        ? '  ⚠ empty 200 — if this is a data API the request was likely refused (check login), not "no data"'
        : '';
      console.log(`[${i}] ${status} ${bytes}b ${String(item.url ?? '')}${flag}`);
    }
    console.log(
      `\n${entries.length} of ${typeof data.total === 'number' ? data.total : entries.length} recorded requests. Use --index <n> to print one body.`,
    );
    if (data.truncated === true) {
      console.log('  (older requests were dropped — only the most recent 40 are kept)');
    }
    return;
  }

  if (action === 'tabs') {
    const tabs = Array.isArray(data.tabs) ? data.tabs : [];
    if (!tabs.length) {
      console.log('(no browser tabs open)');
      return;
    }
    for (const item of tabs) {
      if (!item || typeof item !== 'object') continue;
      const row = item as Record<string, unknown>;
      const index = typeof row.index === 'number' ? row.index : 0;
      const url = typeof row.url === 'string' && row.url ? row.url : '(unknown url)';
      const selected = row.selected === true ? '  ← selected' : '';
      console.log(`[${index}] ${url}${selected}`);
    }
    return;
  }

  if (action === 'select') {
    const index = typeof data.index === 'number' ? data.index : 0;
    const url = typeof data.url === 'string' && data.url ? data.url : '';
    console.log(`✓ selected tab ${index}${url ? ` (${url})` : ''}`);
    return;
  }

  if (action === 'click') {
    const label = typeof data.label === 'string' && data.label ? data.label : '(unlabeled)';
    const changed = typeof data.changed === 'boolean' ? data.changed : null;
    // "clicked" alone was the whole answer, and it was true for a click that
    // hit a dead overlay too — so the agent retried until it wore the page
    // out. The verdict now comes from comparing the page before and after.
    const mark = changed === true ? '✓' : changed === false ? '✗' : '·';
    const verdict = changed === true
      ? ''
      : changed === false
        ? ' (delivered, but the page did not change — re-read it before retrying)'
        : ' (click delivered; the page could not be read back)';
    console.log(`${mark} clicked ${label}${verdict}`);
    const page = data.page && typeof data.page === 'object' ? data.page as Record<string, unknown> : undefined;
    if (page && typeof page.url === 'string' && page.url) {
      const from = typeof data.fromUrl === 'string' && data.fromUrl !== page.url ? ` (was ${data.fromUrl})` : '';
      console.log(`  ${page.url}${from}`);
    }
    // When the text query matched several controls, say which one won and
    // what the others were. Without it the agent has no way to tell that
    // "发布" resolved to the toolbar instead of the button.
    const matches = Array.isArray(data.matches) ? data.matches : [];
    if (matches.length > 1) {
      const clickedSelector = typeof data.selector === 'string' ? data.selector : '';
      console.log('  several elements matched that text:');
      for (const item of matches.slice(0, 5)) {
        if (!item || typeof item !== 'object') continue;
        const row = item as Record<string, unknown>;
        const mLabel = typeof row.label === 'string' ? row.label : '(unlabeled)';
        const mTag = typeof row.tag === 'string' ? row.tag : '?';
        const mSel = typeof row.selector === 'string' ? row.selector : '';
        // The first entry is the one that got clicked (the list is ranked
        // best-first); marking it is what tells the agent whether the
        // resolution was the one it meant.
        const hit = clickedSelector && mSel === clickedSelector ? '  ← clicked' : '';
        console.log(`    <${mTag}> ${mLabel}${mSel ? `  ${mSel}` : ''}${hit}`);
      }
      const others = matches
        .slice(1, 5)
        .map((item) => item as Record<string, unknown>)
        .map((row) => (typeof row.selector === 'string' ? row.selector : ''))
        .filter(Boolean);
      if (others.length) {
        console.log(`  to target another one: --selector "${others[0]}"`);
      }
    }
    return;
  }

  if (action === 'scroll') {
    if (data.scrollable === false) {
      console.log('(nothing to scroll — this page has no scrollable area)');
      return;
    }
    const moved = typeof data.moved === 'number' ? data.moved : 0;
    const offset = typeof data.offset === 'number' ? data.offset : 0;
    const target = typeof data.target === 'string' && data.target ? data.target : '(page)';
    console.log(`✓ scrolled ${target} by ${moved > 0 ? '+' : ''}${moved}px (now at ${offset})`);
    if (data.atTop === true) console.log('  (at the top of the scroll area)');
    if (data.atBottom === true) console.log('  (at the bottom of the scroll area)');
    return;
  }

  if (action === 'fill') {
    const label = typeof data.label === 'string' && data.label ? data.label : '(unlabeled)';
    console.log(`✓ filled ${label}`);
    return;
  }

  if (action === 'upload') {
    const name = typeof data.name === 'string' ? data.name : '(unnamed)';
    const size = typeof data.size === 'number' ? data.size : 0;
    console.log(`✓ uploaded ${name} (${size} bytes)`);
    // More than one file input means the page has several slots (cover vs
    // gallery); say so, because the agent may need to target the next one.
    if (typeof data.inputCount === 'number' && data.inputCount > 1) {
      console.log(`  (page has ${data.inputCount} file inputs — this one only)`);
    }
    return;
  }

  if (action === 'submit') {
    const label = typeof data.label === 'string' && data.label ? data.label : '(form)';
    console.log(`✓ submitted ${label}`);
    return;
  }

  if (action === 'publish') {
    const platform = typeof data.platform === 'string' ? data.platform : '(unknown platform)';
    const label = typeof data.label === 'string' && data.label ? data.label : '(unlabeled)';
    const accepted = data.published === true;
    console.log(
      accepted
        ? `✓ publish clicked on ${platform}: ${label}`
        : `✗ publish click on ${platform} did not change the page: ${label}`,
    );
    if (typeof data.url === 'string' && data.url) console.log(`  ${data.url}`);
    // Clicking the button is only half the job — the platform's work list
    // decides whether it really went out. Say so, so the agent does not
    // mark the item published on the strength of a click.
    console.log(
      accepted
        ? '  Now read it back on the work list page to confirm it posted.'
        : '  Nothing was submitted. Re-read the page before clicking again — do not retry blindly.',
    );
    return;
  }

  if (action === 'images') {
    const images = Array.isArray(data.images) ? data.images : [];
    if (!images.length) {
      console.log('(no visible images on this page)');
      return;
    }
    for (const item of images) {
      if (!item || typeof item !== 'object') continue;
      const row = item as Record<string, unknown>;
      const index = typeof row.index === 'number' ? row.index : 0;
      const w = typeof row.width === 'number' ? row.width : 0;
      const h = typeof row.height === 'number' ? row.height : 0;
      const alt = typeof row.alt === 'string' && row.alt ? row.alt : '(no alt)';
      console.log(`[${index}] ${w}x${h} ${alt}`);
      // The src is informational. A captcha URL resolves differently per
      // cookie, so the agent must read pixels through `image-data`, not here.
      if (typeof row.src === 'string' && row.src) console.log(`    ${row.src}`);
    }
    console.log('');
    console.log('Read one with: hamuna browser image-data --index <n>');
    return;
  }

  if (action === 'image-data') {
    const dataUrl = typeof data.dataUrl === 'string' ? data.dataUrl : '';
    const w = typeof data.width === 'number' ? data.width : 0;
    const h = typeof data.height === 'number' ? data.height : 0;
    if (!dataUrl) {
      console.log(formatObject(data));
      return;
    }
    const match = /^data:([^;]+);base64,(.+)$/.exec(dataUrl);
    if (!match) {
      console.error('Error: browser returned a malformed data URL.');
      process.exit(1);
    }
    const [, mime, b64] = match;
    const ext = mime === 'image/jpeg' ? 'jpg' : mime.split('/')[1] || 'png';
    // Default output path is the spec the prompt tells the agent to use:
    // `hamuna_files/temp/` is already gitignored and is one of the prefixes
    // the attachment readers accept.
    const rel = typeof flags.output === 'string' && flags.output.trim()
      ? flags.output.trim()
      : `hamuna_files/temp/captcha-${Date.now()}.${ext}`;
    const path = require('path') as typeof import('path');
    const absolute = path.isAbsolute(rel) ? rel : path.resolve(process.cwd(), rel);
    const fs = require('fs') as typeof import('fs');
    fs.mkdirSync(path.dirname(absolute), { recursive: true });
    fs.writeFileSync(absolute, Buffer.from(b64, 'base64'));
    // Print the workspace-relative path — that is what a `Read` tool accepts,
    // and an absolute path would leak the user's home directory into the turn.
    console.log(`✓ saved ${w}x${h} image (${mime}) → ${path.isAbsolute(rel) ? absolute : rel}`);
    return;
  }

  if (action === 'login') {
    const captcha = data.captcha === true;
    const kind = typeof data.captchaKind === 'string' ? data.captchaKind : 'none';
    console.log('✓ filled username and password');
    if (captcha) {
      console.log(`  captcha: yes (${kind}) — read it before submitting:`);
      console.log('    1) hamuna browser images');
      console.log('    2) hamuna browser image-data --index <n>');
      console.log('    3) decode the data URL to a workspace file, then Read it');
      console.log('    4) hamuna browser fill --selector "<captcha input>" --value "<code>"');
    } else {
      console.log('  captcha: no');
    }
    console.log('  (nothing submitted yet — call `hamuna browser submit` when ready)');
    return;
  }

  if (action === 'search') {
    const results = Array.isArray(data.results) ? data.results : [];
    if (!results.length) {
      console.log('(no results)');
      return;
    }
    for (const item of results) {
      if (!item || typeof item !== 'object') continue;
      const row = item as Record<string, unknown>;
      const title = typeof row.title === 'string' ? row.title : '';
      const url = typeof row.url === 'string' ? row.url : '';
      const snippet = typeof row.snippet === 'string' ? row.snippet : '';
      console.log(`${title}`);
      console.log(url);
      if (snippet) console.log(snippet);
      console.log('');
    }
    return;
  }

  console.log(formatObject(data));
}

function printMcpOAuth(data: Record<string, unknown>): void {
  if (!data) return;
  const id = data.id ?? '';

  // discover result
  if (data.required !== undefined) {
    console.log(`MCP: ${id}`);
    console.log(`OAuth required: ${data.required ? 'yes' : 'no'}`);
    if (data.supportsDynamicRegistration) console.log('Dynamic registration: supported (zero-config)');
    if (data.scopes) console.log(`Scopes: ${(data.scopes as string[]).join(', ')}`);
    return;
  }

  // status result
  if (data.status !== undefined) {
    const symbol = data.status === 'connected' ? '\u2713' : data.status === 'expired' ? '\u26A0' : '\u2717';
    console.log(`${symbol} ${id}: ${data.status}`);
    if (data.expiresAt) console.log(`  Expires: ${new Date(Number(data.expiresAt)).toLocaleString()}`);
    if (data.scope) console.log(`  Scope: ${data.scope}`);
    return;
  }

  // start result (authUrl present)
  if (data.authUrl) {
    console.log(`OAuth authorization URL:\n  ${data.authUrl}`);
    return;
  }

  // Generic fallback (revoke, etc.)
  console.log(`\u2713 ${id}: done`);
}

function printAgentRuntimeStatus(data: Record<string, unknown>): void {
  const entries = Object.values(data);
  if (entries.length === 0) {
    console.log('No agents running.');
    return;
  }
  for (const a of entries as Array<Record<string, unknown>>) {
    const enabled = a.enabled ? 'enabled' : 'disabled';
    console.log(`Agent: ${a.agentName} (${a.agentId}) [${enabled}]`);
    const channels = (a.channels as Array<Record<string, unknown>>) ?? [];
    if (channels.length === 0) {
      console.log('  No channels');
    } else {
      const pad = (s: string, n: number) => s.padEnd(n);
      for (const ch of channels) {
        const uptime = ch.uptimeSeconds ? `uptime: ${Math.round(Number(ch.uptimeSeconds) / 60)}m` : '';
        const err = ch.errorMessage ? `error: ${ch.errorMessage}` : '';
        console.log(`  ${pad(String(ch.channelId).slice(0, 16), 18)} ${pad(String(ch.channelType), 12)} ${pad(String(ch.status), 12)} ${uptime || err}`);
      }
    }
    console.log('');
  }
}

/// Issue #115 — format a millisecond-precision delta into a coarse
/// "in X" string for `cron update` next-fire echoes. Reads naturally for
/// the cases users care about: a few seconds, a few minutes, an hour-ish,
/// a day-ish. Beyond a day we fall back to days+hours.
function formatRelativeMs(ms: number): string {
  const sec = Math.round(ms / 1000);
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  const remSec = sec % 60;
  if (min < 60) return remSec > 0 ? `${min}m ${remSec}s` : `${min}m`;
  const hr = Math.floor(min / 60);
  const remMin = min % 60;
  if (hr < 24) return remMin > 0 ? `${hr}h ${remMin}m` : `${hr}h`;
  const day = Math.floor(hr / 24);
  const remHr = hr % 24;
  return remHr > 0 ? `${day}d ${remHr}h` : `${day}d`;
}

function formatObject(obj: Record<string, unknown> | undefined, indent = '  '): string {
  if (!obj) return `${indent}(empty)`;
  return Object.entries(obj)
    .filter(([, v]) => v !== undefined && v !== null)
    .map(([k, v]) => {
      if (Array.isArray(v)) return `${indent}${k}: ${v.join(' ')}`;
      if (typeof v === 'object') return `${indent}${k}: ${JSON.stringify(v)}`;
      return `${indent}${k}: ${v}`;
    })
    .join('\n');
}

// ---------------------------------------------------------------------------
// Operations ledger commands (hamuna ops)
//
// The ledger's only writer is the Rust `ops_store.rs`. This layer translates
// CLI flags into a WRITE PAYLOAD: `kind` plus the fields that changed in
// this call. Fields left out are NOT cleared — the merge happens inside the
// Rust file lock, so a writer never has to echo back fields it did not touch.
//
// Both `hamuna ops add topic` (verb first) and `hamuna ops topic add` (kind
// first) are accepted: an AI caller will guess either one, and a 404 on a
// mis-guessed argument order is a wasted round trip.
// ---------------------------------------------------------------------------

const OPS_VERBS = ['list', 'add', 'update', 'remove'] as const;
const OPS_KINDS = [
  'direction',
  'topic',
  'asset',
  'review',
  'rule',
  'account',
  'clue',
  'benchmark',
  'material',
] as const;

type OpsKind = (typeof OPS_KINDS)[number];

/**
 * 天然键类型：id 能从别的字段推出来，所以 `update` 不要求 `--id`。
 *
 * 这类记录的 update 不要求 `--id`——调用方手上通常只有天然键，让它先 list
 * 一遍把 id 抄回来是白跑一趟（Rust 侧会用天然键找到同一条）。
 *
 * 方向 / 账号的天然键是平台；线索是 `(platform, commentId)`；对标账号是
 * `(platform, profileUrl)`。天然键少一半都定位不到唯一一条。
 */
const OPS_NATURAL_KEY: Partial<Record<OpsKind, string[]>> = {
  direction: ['platform'],
  account: ['platform'],
  clue: ['platform', 'commentId'],
  benchmark: ['platform', 'profileUrl'],
};

interface OpsCommand {
  verb: string;
  kind: string;
}

/** One writable field of one ops record type. */
interface OpsFieldSpec {
  /** Key in the ops entity. */
  field: string;
  /** Flag key after parseArgs' camelCase pass (`--topic-id` → `topicId`). */
  flag: string;
  type: 'text' | 'number' | 'list' | 'jsonList' | 'jsonObj';
  /** Mandatory when creating a record. Updates don't need it. */
  required?: boolean;
  /** Nested object the field lives in (review metrics). */
  group?: string;
  /** Alternative source: a file the value can be read from. */
  fileFlag?: string;
}

const OPS_FIELDS: Record<OpsKind, OpsFieldSpec[]> = {
  direction: [
    { field: 'platform', flag: 'platform', type: 'text', required: true },
    { field: 'brief', flag: 'brief', type: 'text', fileFlag: 'briefFile' },
    { field: 'positioning', flag: 'positioning', type: 'text' },
    { field: 'audience', flag: 'audience', type: 'text' },
    { field: 'pillars', flag: 'pillar', type: 'list' },
    { field: 'goal', flag: 'goal', type: 'text' },
    { field: 'cadence', flag: 'cadence', type: 'text' },
    { field: 'status', flag: 'status', type: 'text' },
    // The revision the agent is proposing. Accepting it is NOT expressed as
    // "copy every field here" — that would duplicate the field list into every
    // caller. `--accept-proposal` / `--reject-proposal` become flags the Rust
    // store applies atomically (see `upsert_direction`).
    // `--proposal-file` exists because a revision carries four multi-line
    // Chinese fields; inline shell quoting on that is where the caller loses
    // a day. Same file source as `--body-file`.
    { field: 'proposal', flag: 'proposal', type: 'jsonObj', fileFlag: 'proposalFile' },
  ],
  topic: [
    { field: 'title', flag: 'title', type: 'text', required: true },
    { field: 'platform', flag: 'platform', type: 'text', required: true },
    { field: 'note', flag: 'note', type: 'text' },
    { field: 'angle', flag: 'angle', type: 'text' },
    { field: 'status', flag: 'status', type: 'text' },
    { field: 'source', flag: 'source', type: 'text' },
    { field: 'hotness', flag: 'hotness', type: 'number' },
    { field: 'tags', flag: 'tag', type: 'list' },
    { field: 'sourceRefs', flag: 'ref', type: 'list' },
    // 形态与画幅：**人**在面板上确认开工时写下，Agent 只读不改。
    // 可选值 image_text / text_only / image_only / video_clip / video_aigc；
    // 画幅 9:16 / 1:1 / 16:9。写错会被 Rust 拒（枚举反序列化）。
    { field: 'form', flag: 'form', type: 'text' },
    { field: 'formAspect', flag: 'formAspect', type: 'text' },
  ],
  asset: [
    { field: 'title', flag: 'title', type: 'text', required: true },
    { field: 'platform', flag: 'platform', type: 'text', required: true },
    { field: 'topicId', flag: 'topicId', type: 'text' },
    { field: 'body', flag: 'body', type: 'text', fileFlag: 'bodyFile' },
    { field: 'product', flag: 'product', type: 'text' },
    { field: 'cta', flag: 'cta', type: 'text' },
    { field: 'sourceRef', flag: 'sourceRef', type: 'text' },
    { field: 'cover', flag: 'cover', type: 'text' },
    { field: 'status', flag: 'status', type: 'text' },
    { field: 'scheduledAt', flag: 'scheduledAt', type: 'text' },
    { field: 'publishedAt', flag: 'publishedAt', type: 'text' },
    { field: 'platformWorkId', flag: 'platformWorkId', type: 'text' },
    { field: 'progress', flag: 'progress', type: 'number' },
    { field: 'images', flag: 'image', type: 'list' },
    { field: 'shots', flag: 'shot', type: 'jsonList' },
    // 视频产物单独一个字段，不塞进 --image：两者是不同产物，混在一列里
    // 「有几张图」这种计数会在有视频时失去意义。
    { field: 'video', flag: 'video', type: 'text' },
    // 没按要求的形态做出来时写清原因（降级）。空 = 按要求做出来了。
    { field: 'downgradeNote', flag: 'downgradeNote', type: 'text' },
    // 这条成品拿去怎么用。`noteSource` 不进白名单，理由同 material。
    { field: 'note', flag: 'note', type: 'text', fileFlag: 'noteFile' },
  ],
  review: [
    { field: 'assetId', flag: 'assetId', type: 'text', required: true },
    { field: 'platform', flag: 'platform', type: 'text', required: true },
    { field: 'publishedAt', flag: 'publishedAt', type: 'text', required: true },
    { field: 'note', flag: 'note', type: 'text' },
    // 一条观众原话：复盘结论的证据常常就是这一句。留原文，长文本走文件。
    { field: 'commentSample', flag: 'commentSample', type: 'text', fileFlag: 'commentSampleFile' },
    { field: 'views', flag: 'views', type: 'number', group: 'metrics' },
    { field: 'likes', flag: 'likes', type: 'number', group: 'metrics' },
    { field: 'comments', flag: 'comments', type: 'number', group: 'metrics' },
    { field: 'shares', flag: 'shares', type: 'number', group: 'metrics' },
    { field: 'saves', flag: 'saves', type: 'number', group: 'metrics' },
    { field: 'followers', flag: 'followers', type: 'number', group: 'metrics' },
    { field: 'completionRate', flag: 'completionRate', type: 'number', group: 'metrics' },
  ],
  rule: [
    { field: 'name', flag: 'name', type: 'text', required: true },
    { field: 'rule', flag: 'rule', type: 'text', required: true },
    { field: 'source', flag: 'source', type: 'text' },
    { field: 'status', flag: 'status', type: 'text' },
    { field: 'confidence', flag: 'confidence', type: 'number' },
    // 证据性质：verified / author_report / inference / unresolved。
    // 与 --confidence 互补——强度说「多可信」，这个说「凭的是什么」。
    { field: 'basis', flag: 'basis', type: 'text' },
    // 样本量：confidence 的分母。没它，0.7 是自说自话——是看了 3 条还是 30 条？
    { field: 'sampledCount', flag: 'sampledCount', type: 'number' },
    // 依据的采样时刻。结论会过期：采样时刻是「保鲜期起点」。
    { field: 'sampledAt', flag: 'sampledAt', type: 'text' },
    { field: 'evidence', flag: 'evidence', type: 'text' },
    // 这条结论还缺什么。重复传多个。
    { field: 'gaps', flag: 'gap', type: 'list' },
    { field: 'evidenceBars', flag: 'evidenceBar', type: 'jsonList' },
  ],
  account: [
    { field: 'platform', flag: 'platform', type: 'text', required: true },
    // 只有账号名是 Agent 能写的。登录态与「上次确认时间」**不给 Agent 写**：
    // 登录态的权威是浏览器 cookie，Agent 自己说「已登录」不算数——那会让
    // 界面显示「已登录」而实际没登录，然后照着这个假状态去自动发布。
    { field: 'displayName', flag: 'displayName', type: 'text' },
  ],
  clue: [
    { field: 'platform', flag: 'platform', type: 'text', required: true },
    // 天然键的一半：同一段评论反复采集只合并成一条。没有它就判不了重，
    // 重复采集会把「多少人问价」灌上假数。
    { field: 'commentId', flag: 'commentId', type: 'text', required: true },
    { field: 'assetId', flag: 'assetId', type: 'text' },
    { field: 'parentCommentId', flag: 'parentCommentId', type: 'text' },
    { field: 'authorUid', flag: 'authorUid', type: 'text' },
    { field: 'authorName', flag: 'authorName', type: 'text' },
    // 评论正文可能带引号和换行，inline shell 引号是灾难——照 --body-file 的
    // 先例，长文本走文件。
    { field: 'content', flag: 'content', type: 'text', fileFlag: 'contentFile' },
    { field: 'intent', flag: 'intent', type: 'text' },
    { field: 'status', flag: 'status', type: 'text' },
    { field: 'note', flag: 'note', type: 'text' },
  ],
  benchmark: [
    { field: 'platform', flag: 'platform', type: 'text', required: true },
    // 天然键的一半：同一个主页只能有一条对标。
    { field: 'profileUrl', flag: 'profileUrl', type: 'text', required: true },
    { field: 'name', flag: 'name', type: 'text' },
    { field: 'why', flag: 'why', type: 'text', fileFlag: 'whyFile' },
    { field: 'evidence', flag: 'evidence', type: 'text', fileFlag: 'evidenceFile' },
    { field: 'source', flag: 'source', type: 'text' },
  ],
  material: [
    // 天然键：上传流程刚把文件放到哪，就只知道这个。要求它先 list 一遍
    // 找 id 是白跑一轮。
    { field: 'path', flag: 'path', type: 'text', required: true },
    // `fileName` 不在白名单里 —— store 从 `path` 末段推。要求每个写者自己
    // 算一遍，等于把「文件名怎么从路径取」复制到每个调用方。
    { field: 'note', flag: 'note', type: 'text', fileFlag: 'noteFile' },
    { field: 'brief', flag: 'brief', type: 'text', fileFlag: 'briefFile' },
    // `noteSource` 同样不在白名单里：它由写入门决定（人门 = user，CLI =
    // agent），调用方写不了。放进白名单就等于给了 Agent 一个自称「用户写的」
    // 的入口，而这一栏存在的全部意义就是防止这件事。
  ],
};

/** State keys of the ledger, per record kind. */
const OPS_SECTIONS: Array<{ key: string; kind: OpsKind; label: string }> = [
  { key: 'directions', kind: 'direction', label: 'Directions' },
  { key: 'topics', kind: 'topic', label: 'Topics' },
  { key: 'assets', kind: 'asset', label: 'Assets' },
  { key: 'reviews', kind: 'review', label: 'Reviews' },
  { key: 'rules', kind: 'rule', label: 'Rules' },
  { key: 'accounts', kind: 'account', label: 'Accounts' },
  { key: 'clues', kind: 'clue', label: 'Clues' },
  { key: 'benchmarks', kind: 'benchmark', label: 'Benchmarks' },
  { key: 'materials', kind: 'material', label: 'Materials' },
];

/**
 * Normalize the argument order of `hamuna ops …`.
 *
 * Accepts `hamuna ops add topic` (verb first) and `hamuna ops topic add`
 * (kind first). An AI caller will guess either one.
 */
function parseOpsCommand(action: string, rest: string[]): OpsCommand {
  if ((OPS_VERBS as readonly string[]).includes(action)) {
    const kind = rest.find((value) => (OPS_KINDS as readonly string[]).includes(value)) ?? '';
    return { verb: action, kind };
  }
  if ((OPS_KINDS as readonly string[]).includes(action)) {
    const verb = rest.find((value) => (OPS_VERBS as readonly string[]).includes(value)) ?? '';
    return { verb, kind: action };
  }
  return { verb: action, kind: '' };
}

/** Flag key → the flag the user types (`topicId` → `--topic-id`). */
function opsFlagLabel(flag: string): string {
  return `--${flag.replace(/[A-Z]/g, (char) => `-${char.toLowerCase()}`)}`;
}

/**
 * The workspace the ledger belongs to.
 *
 * Only sent when the caller names one: the ledger lives in the workspace the
 * Session is working in, and the Sidecar resolves that. Defaulting to
 * `process.cwd()` here would put the ledger wherever the shell happened to
 * be — usually not the Session's workspace, and a stray `ops/state.json`
 * nobody looks at.
 */
function opsWorkspaceFlag(flags: Record<string, unknown>): string | undefined {
  const explicit = typeof flags.workspace === 'string' ? flags.workspace.trim() : '';
  return explicit || undefined;
}

function opsStringFlag(flags: Record<string, unknown>, key: string): string | undefined {
  const value = flags[key];
  if (value === undefined) return undefined;
  if (typeof value !== 'string') {
    console.error(`Error: ${opsFlagLabel(key)} requires a value.`);
    process.exit(2);
  }
  return value;
}

function opsNumberFlag(flags: Record<string, unknown>, key: string): number | undefined {
  const raw = flags[key];
  if (raw === undefined) return undefined;
  if (typeof raw !== 'string' && typeof raw !== 'number') {
    console.error(`Error: ${opsFlagLabel(key)} requires a value.`);
    process.exit(2);
  }
  const value = Number(raw);
  if (!Number.isFinite(value)) {
    console.error(`Error: ${opsFlagLabel(key)} must be a number, got "${raw}".`);
    process.exit(2);
  }
  return value;
}

function opsListFlag(flags: Record<string, unknown>, key: string): string[] | undefined {
  const value = flags[key];
  if (value === undefined) return undefined;
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.map((entry) => String(entry));
  console.error(`Error: ${opsFlagLabel(key)} requires a value.`);
  process.exit(2);
}

/**
 * Structured values (shots, evidence bars) travel as JSON objects — one
 * encoding for every structured field, so the caller doesn't have to learn a
 * second mini-syntax.
 */
function opsJsonListFlag(flags: Record<string, unknown>, key: string): unknown[] | undefined {
  const raw = opsListFlag(flags, key);
  if (!raw || raw.length === 0) return undefined;
  return raw.map((entry) => {
    try {
      const parsed = JSON.parse(entry) as unknown;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not an object');
      return parsed;
    } catch {
      console.error(`Error: ${opsFlagLabel(key)} must be a JSON object, got "${entry}".`);
      process.exit(2);
    }
  });
}

/** Read one structured JSON object (direction proposals). */
function opsJsonObjFlag(flags: Record<string, unknown>, key: string): Record<string, unknown> | undefined {
  const raw = opsStringFlag(flags, key);
  if (raw === undefined) return undefined;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not an object');
    return parsed as Record<string, unknown>;
  } catch {
    console.error(`Error: ${opsFlagLabel(key)} must be a JSON object, got "${raw}".`);
    process.exit(2);
  }
}

/** Read one field out of the flags. `undefined` means "not passed". */
function readOpsField(spec: OpsFieldSpec, flags: Record<string, unknown>): unknown {
  let value: unknown;
  if (spec.type === 'text') value = opsStringFlag(flags, spec.flag);
  else if (spec.type === 'number') value = opsNumberFlag(flags, spec.flag);
  else if (spec.type === 'list') value = opsListFlag(flags, spec.flag);
  else if (spec.type === 'jsonObj') value = opsJsonObjFlag(flags, spec.flag);
  else value = opsJsonListFlag(flags, spec.flag);

  if (value === undefined && spec.fileFlag) {
    const path = opsStringFlag(flags, spec.fileFlag);
    if (path) {
      const raw = readTextFileFlag(path, opsFlagLabel(spec.fileFlag).replace(/^--/, '')).trim();
      // A JSON field read from a file must still end up an object, not a
      // string — handing Rust a string makes it fail schema validation.
      if (spec.type === 'jsonObj') {
        try {
          value = JSON.parse(raw) as unknown;
        } catch {
          console.error(`Error: ${opsFlagLabel(spec.fileFlag)} must contain a JSON object.`);
          process.exit(2);
        }
      } else {
        value = raw;
      }
    }
  }
  return value;
}

/**
 * 终端口令 —— `--as-user` 的凭据。
 *
 * **只从 stdin 读**：
 *
 * - 不走命令行参数 —— argv 会进 shell history，`ps` 也看得见（和
 *   `--password-stdin` 同一个理由）。
 * - 不走环境变量 —— app 派生的子进程会继承它，Agent 就拿到了。
 *
 * 交互式终端：提示一句，读一行。管道 / 重定向：按 `--password-stdin` 的
 * 先例读 fd 0 到底，脚本可以 `printf %s "$CODE" | hamuna ... --as-user`。
 */
async function readTerminalCode(): Promise<string> {
  const fs = require('fs') as typeof import('fs');
  if (process.stdin.isTTY) {
    const readline = require('readline') as typeof import('readline');
    const rl = readline.createInterface({ input: process.stdin, output: process.stderr });
    const answer = await new Promise<string>((resolve) => {
      rl.question('Terminal code (generate one in the operations panel): ', resolve);
    });
    rl.close();
    return answer.trim();
  }
  let raw = '';
  try {
    raw = fs.readFileSync(0, 'utf-8');
  } catch {
    raw = '';
  }
  return (raw.split('\n')[0] ?? '').trim();
}

/**
 * `--as-user` 带出来的口令。
 *
 * 读 stdin 是异步的，所以 `main()` 先把口令读进 `flags.userCode`，这里只是
 * 取出来。取不到就是「没给」——`--as-user` 是一次断言，不是开关：没有凭据
 * 就该报错，而不是安静地记成 Agent（人以为记成自己了，实际没有）。
 */
function opsUserCode(flags: Record<string, unknown>): string | undefined {
  if (flags.asUser !== true) return undefined;
  const code = typeof flags.userCode === 'string' ? flags.userCode.trim() : '';
  if (!code) {
    console.error('Error: --as-user needs a terminal code on stdin.');
    console.error('  Generate one in the operations panel, then run the command again');
    console.error('  and paste the code when prompted.');
    process.exit(2);
  }
  return code;
}

/**
 * `--as-user` 只对「写」有意义：读不记人，删也不记人（台账不留删除者）。
 *
 * 两处都要查：`main()` 在**读口令之前**查（别让人贴完口令才告诉他这条命令
 * 不支持），`buildRequestBody` 再查一次（它是被直接调用的，不经过 `main()`）。
 * 文案只有这一份 —— 两处各写一遍，早晚漂成两句不一样的报错。
 */
function assertUserCodeVerb(verb: string): void {
  if (verb === 'add' || verb === 'update') return;
  console.error('Error: --as-user only applies to `hamuna ops add` / `hamuna ops update`.');
  process.exit(2);
}

/**
 * Translate the flags into the fields this call changes. Fields that were
 * not passed stay out of the payload: the Rust store merges the patch onto
 * the existing record, so an absent field means "leave it alone", not
 * "clear it".
 */
function buildOpsItem(
  kind: OpsKind,
  flags: Record<string, unknown>,
  creating: boolean,
): Record<string, unknown> {
  const item: Record<string, unknown> = {};
  const missing: string[] = [];
  for (const spec of OPS_FIELDS[kind]) {
    const value = readOpsField(spec, flags);
    if (value === undefined) {
      if (creating && spec.required) missing.push(opsFlagLabel(spec.flag));
      continue;
    }
    if (spec.group) {
      const group = (item[spec.group] as Record<string, unknown> | undefined) ?? {};
      group[spec.field] = value;
      item[spec.group] = group;
    } else {
      item[spec.field] = value;
    }
  }
  if (missing.length > 0) {
    console.error(`Error: hamuna ops add ${kind} requires ${missing.join(' and ')}.`);
    process.exit(2);
  }
  if (kind === 'direction') {
    // Accepting / rejecting a revision is a store-side action, not a caller-side
    // field copy — the caller must not have to know which fields a proposal
    // contains. Both flags are mutually exclusive with each other and with
    // --proposal.
    const accept = flags.acceptProposal === true;
    const reject = flags.rejectProposal === true;
    if (accept && reject) {
      console.error('Error: --accept-proposal and --reject-proposal are mutually exclusive.');
      process.exit(2);
    }
    if ((accept || reject) && item.proposal !== undefined) {
      console.error('Error: cannot combine --proposal with --accept-proposal / --reject-proposal.');
      process.exit(2);
    }
    if (accept) item.acceptProposal = true;
    if (reject) item.rejectProposal = true;
  }
  return item;
}

function opsRequireKind(kind: string): OpsKind {
  if ((OPS_KINDS as readonly string[]).includes(kind)) return kind as OpsKind;
  console.error(`Error: hamuna ops requires a kind (${OPS_KINDS.join('|')}).`);
  process.exit(2);
}

function opsRecords(state: Record<string, unknown>, key: string): Record<string, unknown>[] {
  const list = state[key];
  return Array.isArray(list) ? (list as Record<string, unknown>[]) : [];
}

function opsRecordById(
  state: Record<string, unknown>,
  kind: string,
  id: string,
): Record<string, unknown> | undefined {
  const section = OPS_SECTIONS.find((entry) => entry.kind === kind);
  if (!section) return undefined;
  return opsRecords(state, section.key).find((record) => record.id === id);
}

/**
 * Narrow a ledger read to one record kind.
 *
 * The store answers every read with the whole ledger; the caller asked for
 * one kind. The other sections come back as empty lists rather than being
 * dropped, so the JSON shape stays stable across kinds.
 */
function filterOpsStateByKind(result: Record<string, unknown>, kind: string): Record<string, unknown> {
  const data = (result.data as Record<string, unknown> | undefined) ?? {};
  const state = (data.state as Record<string, unknown> | undefined) ?? {};
  const section = OPS_SECTIONS.find((entry) => entry.kind === kind);
  if (!section) return result;
  const narrowed: Record<string, unknown> = {};
  for (const entry of OPS_SECTIONS) {
    narrowed[entry.key] = entry.key === section.key ? (state[entry.key] ?? []) : [];
  }
  return { ...result, data: { ...data, state: narrowed } };
}

/**
 * Narrow a ledger state (already scoped to one kind) by `--status`.
 *
 * WHY THIS EXISTS AT ALL
 * Before this, `ops list clue --status new` returned every clue and the flag
 * vanished without a word — so a skill that trusted it would treat "all
 * clues" as "the new ones" and re-read the same comments every round.
 *
 * Status values are a closed enum per kind on the Rust side, so a record
 * whose status differs is the only way the filter can miss; no value
 * validation is needed here — `filter` on the literal string is exact.
 */
function filterOpsStateByStatus(
  state: Record<string, unknown>,
  kind: string,
  status: string,
): Record<string, unknown> {
  const section = OPS_SECTIONS.find((entry) => entry.kind === kind);
  // No kind given: `ops list --status new` across every section is a real
  // question ("what is new anywhere"), so filter each list on its own.
  const keys = section ? [section.key] : OPS_SECTIONS.map((entry) => entry.key);
  const filtered: Record<string, unknown> = { ...state };
  for (const key of keys) {
    filtered[key] = opsRecords(state, key).filter(
      (record) => String(record.status ?? '') === status,
    );
  }
  return filtered;
}

/** Same filter, applied to the store's `{ data: { state } }` envelope. */
function applyOpsStatusFilter(
  result: Record<string, unknown>,
  kind: string,
  status: string,
): Record<string, unknown> {
  const data = (result.data as Record<string, unknown> | undefined) ?? {};
  const state = (data.state as Record<string, unknown> | undefined) ?? {};
  return {
    ...result,
    data: { ...data, state: filterOpsStateByStatus(state, kind, status) },
  };
}

/**
 * 给规则记录挂上新鲜度读数。
 *
 * 继承式回流的热路径是 `hamuna ops list rule --json`：Agent 靠它拿「上一轮的
 * 结论」去选题。过期信号只出现在人读的界面里等于没有 —— Agent 读到的是一条
 * 没写采样时刻的旧结论，它以为那就是现在的观察。
 *
 * 派生值标在记录上（`freshness` / `sampledAgeDays`），不写回台账：台账是唯一的
 * 事实来源，派生值存进去就得定时器去维护它。
 */
function markOpsRuleFreshness(
  result: Record<string, unknown>,
  now: Date,
): Record<string, unknown> {
  const data = result.data as Record<string, unknown> | undefined;
  const state = data?.state as Record<string, unknown> | undefined;
  if (!data || !state || !Array.isArray(state.rules)) return result;
  const rules = state.rules.map((rule) => {
    const record = (rule ?? {}) as Record<string, unknown>;
    const sampledAt = typeof record.sampledAt === 'string' ? record.sampledAt : undefined;
    const { freshness, ageDays } = ruleFreshness({ sampledAt }, now);
    return { ...record, freshness, sampledAgeDays: ageDays };
  });
  return { ...result, data: { ...data, state: { ...state, rules } } };
}

/**
 * 规则的新鲜度：人和 Agent 都要看得见「这条结论是多久前的观察」。
 *
 * `unknown`（没记采样时刻）单独一档 —— 老台账里的规则都是这一档，它不等于
 * 「刚采的」，也不等于「过期的」。
 */
function opsRuleFreshnessNote(record: Record<string, unknown>, now: Date): string {
  const sampledAt = typeof record.sampledAt === 'string' ? record.sampledAt : undefined;
  const { freshness, ageDays } = ruleFreshness({ sampledAt }, now);
  if (freshness === 'unknown') return ' · sampled time unknown';
  if (freshness === 'stale') return ` · STALE · sampled ${ageDays}d ago`;
  return ` · sampled ${ageDays}d ago`;
}

/** Human-readable ledger view. `--json` carries the full state. */
function printOpsState(state: Record<string, unknown>, onlyKind: string): void {
  const now = new Date();
  const sections = onlyKind
    ? OPS_SECTIONS.filter((section) => section.kind === onlyKind)
    : OPS_SECTIONS;

  let printed = 0;
  for (const section of sections) {
    const records = opsRecords(state, section.key);
    console.log(`${section.label} (${records.length})`);
    for (const record of records) {
      printed++;
      const id = typeof record.id === 'string' ? record.id : '-';
      if (section.kind === 'direction') {
        const proposal = record.proposal ? ' · revision pending' : '';
        const line = record.positioning || record.brief || '';
        console.log(
          `  ${id}  ${String(record.platform ?? '')} · ${String(record.status ?? '')}${proposal}`,
        );
        if (line) console.log(`    ${String(line)}`);
      } else if (section.kind === 'topic') {
        const hotness = typeof record.hotness === 'number' ? ` · hotness ${record.hotness}` : '';
        console.log(
          `  ${id}  ${String(record.title ?? '')}  ` +
          `${String(record.platform ?? '')} · ${String(record.status ?? '')}${hotness}`,
        );
      } else if (section.kind === 'asset') {
        const scheduled = record.scheduledAt ? ` · scheduled ${String(record.scheduledAt)}` : '';
        console.log(
          `  ${id}  ${String(record.title ?? '')}  ` +
          `${String(record.platform ?? '')} · ${String(record.status ?? '')} · ` +
          `${String(record.progress ?? 0)}%${scheduled}`,
        );
      } else if (section.kind === 'review') {
        const metrics = (record.metrics ?? {}) as Record<string, unknown>;
        const interactions =
          Number(metrics.likes ?? 0) + Number(metrics.comments ?? 0) + Number(metrics.shares ?? 0);
        console.log(
          `  ${id}  ${String(record.publishedAt ?? '')}  ` +
          `${String(record.platform ?? '')} · views ${String(metrics.views ?? 0)} · ` +
          `interactions ${interactions}`,
        );
      } else if (section.kind === 'account') {
        // 账号清单：平台 + 登录态 + 账号名。登录态是**缓存的确认**，不是实时
        // 状态——所以打印成「上次确认」而不是「已登录」。
        const name = String(record.displayName ?? '');
        const checked = record.lastCheckedAt ? ` · checked ${String(record.lastCheckedAt)}` : '';
        console.log(
          `  ${id}  ${String(record.platform ?? '')} · ` +
          `${String(record.loginState ?? 'unknown')}${checked}${name ? `  ${name}` : ''}`,
        );
      } else if (section.kind === 'clue') {
        // 线索：意图 + 状态是两根轴，正文才是内容。作者名可能空（没读到昵称）。
        const author = String(record.authorName ?? '');
        const content = String(record.content ?? '');
        console.log(
          `  ${id}  ${String(record.platform ?? '')} · ${String(record.intent ?? 'other')} · ` +
          `${String(record.status ?? 'new')}${author ? `  ${author}` : ''}`,
        );
        if (content) console.log(`    ${content}`);
      } else if (section.kind === 'benchmark') {
        // 对标账号：来源徽标（人给的 / 我找的）+ 主页链接 + 为什么。
        console.log(
          `  ${id}  ${String(record.platform ?? '')} · ${String(record.source ?? 'user')}  ` +
          `${String(record.name ?? '')}`,
        );
        console.log(`    ${String(record.profileUrl ?? '')}`);
        if (record.why) console.log(`    ${String(record.why)}`);
      } else if (section.kind === 'material') {
        // 物料：文件名 + 路径 + 描述的作者。
        //
        // **作者必须打出来。** Agent 扫描出来的描述和用户手写的在账本里是同一
        // 个字段；这一行是 Agent 读台账时唯一能分出「这是用户说的」还是
        // 「这是我上一轮猜的」的地方。不打印，下一次扫描就会把上轮的猜测
        // 当成既定事实继续用。
        const source = record.noteSource === 'user' ? '用户写的' : record.noteSource === 'agent' ? 'Agent 推测' : '无描述';
        console.log(`  ${id}  ${String(record.fileName ?? '')}  ${source}`);
        console.log(`    ${String(record.path ?? '')}`);
        if (record.note) console.log(`    ${String(record.note)}`);
      } else {
        // 规则：强度之外还要看种类——「核实过的 0.5」和「推出来的 0.9」不是一回事。
        console.log(
          `  ${id}  ${String(record.name ?? '')}  ` +
          `${String(record.status ?? '')} · confidence ${String(record.confidence ?? 0)} · ` +
          `basis ${String(record.basis ?? 'unresolved')}` +
          opsRuleFreshnessNote(record, now),
        );
      }
    }
    if (records.length > 0) console.log('');
  }
  if (printed === 0) console.log('The ledger is empty.');
}

/** Echo the record that was written — its id is the handle for later edits. */
function printOpsWriteResult(
  verb: string,
  kind: string,
  state: Record<string, unknown>,
  id: string,
): void {
  if (verb === 'remove') {
    console.log(`✓ Removed ${kind} ${id}`);
    return;
  }
  console.log(`✓ ${kind} ${id}`);
  const record = id ? opsRecordById(state, kind, id) : undefined;
  const title = record
    ? record.title ?? record.name ?? record.publishedAt ?? record.positioning ?? record.brief
    : undefined;
  if (title) console.log(`  ${String(title)}`);
  if (verb === 'add' && id) {
    console.log(`  Update: hamuna ops update ${kind} --id ${id} --<field> <value>`);
  }
}

// ---------------------------------------------------------------------------
// Command routing
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  const { positional, flags } = parseArgs(rawArgs);
  const jsonMode = !!flags.json;

  // Top-level help (no args, or bare --help)
  if (positional.length === 0) {
    console.log(TOP_HELP);
    return;
  }

  if (!flags.help) rejectUnsupportedSpaceDryRun(positional, flags);

  // Resolve port: --port flag overrides env
  PORT = (flags.port as string) || PORT;
  if (!PORT) {
    if (groupIsSpaceCommand(positional[0]) && jsonMode) {
      return exitAgentCliError(flags, {
        code: 'HAMUNA_PORT_REQUIRED',
        error: 'The HamunaAgent local API port is unavailable.',
        suggestion: 'Run this command from an active HamunaAgent Session or start the app and retry.',
      }, 3);
    }
    console.error('Error: HAMUNA_PORT not set. This CLI runs within the HamunaAgent app.');
    process.exit(3);
  }
  BASE = `http://127.0.0.1:${PORT}/api/admin`;

  // Help flag for sub-commands
  if (flags.help) {
    const result = await callApi('help', { path: positional });
    printResult('help', 'help', result, jsonMode);
    return;
  }

  const group = positional[0];
  const action = positional[1] || 'list';

  // Simple commands (no subcommand)
  let result: Record<string, unknown>;
  if (group === 'status') {
    result = await callApi('status');
    printResult('status', 'status', result, jsonMode);
  } else if (group === 'reload') {
    result = await callApi('reload', { workspacePath: flags.workspacePath });
    printResult('reload', 'reload', result, jsonMode);
  } else if (group === 'version') {
    result = await callApi('version');
    printResult('version', 'version', result, jsonMode);
  } else {
    // Build request body based on group/action
    const restArgs = positional.slice(2);

    // `--as-user` 说「这次记成我」—— 台账里 actor 由门决定，CLI 这扇门默认
    // 记 Agent，所以人要自己带凭据。口令从 stdin 读：argv 会进 shell
    // history，环境变量会被 app 的子进程继承（Agent 就拿到了）。
    if (flags.asUser === true) {
      const opsCmd = group === 'ops' ? parseOpsCommand(action, restArgs) : null;
      if (!opsCmd) {
        console.error('Error: --as-user only applies to `hamuna ops add` / `hamuna ops update`.');
        process.exit(2);
      }
      assertUserCodeVerb(opsCmd.verb);
      flags.userCode = await readTerminalCode();
    }

    const body = buildRequestBody(group, action, restArgs, flags);
    const route = buildRoute(group, action, restArgs);

    // `task update` notification merge (issue #205 cross-review): Rust
    // `TaskStore::update` REPLACES `notification` wholesale when the field
    // is present, so a partial CLI patch like `--notificationDesktop false`
    // would clear an existing `botChannelId`. Read the current notification
    // and merge the user's flags on top so partial updates are non-
    // destructive. Limited to the `task update` path — `create-direct`
    // doesn't need merging since there's nothing to preserve. The fetch
    // round-trip is unconditional on this path (only fires when a
    // --notification* flag was actually passed) so it costs nothing in the
    // common "interval-only" patch case.
    if (
      group === 'task'
      && action === 'update'
      && body
      && (body as Record<string, unknown>).notification !== undefined
    ) {
      const idForFetch = (body as Record<string, unknown>).id as string | undefined;
      if (idForFetch) {
        const fetched = await callApi(`task/get`, { id: idForFetch });
        if (fetched.success && fetched.data) {
          const existing =
            ((fetched.data as Record<string, unknown>).task as Record<string, unknown> | undefined)
            ?? (fetched.data as Record<string, unknown>);
          const existingNotif = (existing.notification as Record<string, unknown> | undefined) ?? {};
          const userNotif = (body as Record<string, unknown>).notification as Record<string, unknown>;
          // Order matters: spread existing first so user values win.
          (body as Record<string, unknown>).notification = { ...existingNotif, ...userNotif };
        }
        // Best-effort: if the get fails (rare — task ids are local), fall
        // through with the partial. Rust will surface the real error on the
        // subsequent update call.
      }
    }

    if (
      group === 'space' &&
      action === 'issue' &&
      restArgs[0] === 'claim' &&
      shouldCreateAttachedTaskForClaim(flags)
    ) {
      result = await claimSpaceIssueWithAttachedTask(body, flags);
    } else if (
      group === 'space' &&
      action === 'issue' &&
      restArgs[0] === 'complete' &&
      shouldFinalizeSpaceIssue(flags)
    ) {
      result = await completeSpaceIssueWithLocalFollowup(body, flags);
    } else {
      result = await callApi(route, body);
    }

    // --run bundled with `task create-from-alignment`: chain immediately
    // into /task/run using the fresh task_id. Saves the caller one round
    // trip and removes the "which id did I just get?" parsing step.
    // Only fires on success and only when the response actually carries
    // a task.id (older backends without the enriched payload fall
    // through without the run — graceful degradation).
    if (
      group === 'task' &&
      action === 'create-from-alignment' &&
      flags.run &&
      result.success &&
      result.data
    ) {
      const data = result.data as Record<string, unknown>;
      const task = (data.task as Record<string, unknown>) ?? data;
      const newTaskId = task?.id as string | undefined;
      if (newTaskId) {
        const runResult = await callApi('task/run', { id: newTaskId });
        if (!runResult.success) {
          // Flag the failure in the top-level result so exit code reflects
          // it, but keep the successful create payload visible so the user
          // can manually `task run <id>` next. Stick the run error in a
          // distinct field to avoid clobbering the create data.
          result.success = false;
          result.error = `created ${newTaskId} but run failed: ${String(runResult.error ?? 'unknown error')}`;
        } else {
          // Bundle the run result alongside create so printTaskCreateResult
          // can show both sections (task_id + docs_path + runtime/model).
          (result.data as Record<string, unknown>).runResult = runResult.data;
        }
      }
    }

    printResult(group, action, result, jsonMode, flags, restArgs);
  }

  // PRD 0.2.18 session send — granular exit codes per --help contract:
  //   0 = delivered, 1 = sessionId not found, 2 = delivery failed/rejected,
  //   3 = arg error (already handled in buildRequestBody).
  // Cross-review CC flagged the generic exit(1) override loses CLI exit contract.
  if (result && !result.success && group === 'session' && (action === 'send' || action === 'watch')) {
    const errorBody = result.error ?? result;
    const code = typeof errorBody === 'object' && errorBody && 'code' in errorBody
      ? (errorBody as { code?: string }).code
      : (result as { code?: string }).code;
    if (code === 'session_not_found') process.exit(1);
    if (code === 'rejected' || code === 'delivery_failed' || code === 'watch_failed') process.exit(2);
    process.exit(1); // fallback
  }

  // Exit with proper code: 0 = success, 1 = business error
  if (result && !result.success) process.exit(1);
}

function groupIsSpaceCommand(group: string | undefined): boolean {
  return group === 'space' || group === 'issue';
}

export function rejectUnsupportedSpaceDryRun(
  positional: string[],
  flags: Record<string, unknown>,
): void {
  if (flags.dryRun !== true || positional[0] !== 'space') return;
  const area = positional[1] ?? '';
  const action = positional[2] ?? '';
  const nested = positional[3] ?? '';
  const issueMutation = area === 'issue' && (
    ['create', 'update', 'comment', 'status', 'claim', 'close', 'complete', 'cancel-claim'].includes(action)
    || (action === 'attachment' && nested === 'add')
  ) && !(action === 'comment' && nested === 'get');
  const otherWrite = (area === 'claim' && action === 'local-task')
    || (area === 'attachment' && ['add', 'download'].includes(action));
  if (!issueMutation && !otherWrite) return;
  const commandLength = area === 'issue' && action === 'attachment' ? 4 : 3;
  const command = positional.slice(0, commandLength).join(' ');

  if (area === 'issue' && action === 'update') {
    requireSpacePositional(
      flags,
      positional[3] ?? flags.issueId,
      'issueId',
      'space issue update',
      'issueId',
    );
    requireSpaceSlug(flags);
  }
  exitSpaceInputError(
    flags,
    'DRY_RUN_UNSUPPORTED',
    `hamuna ${command} does not support --dry-run. No changes were applied.`,
    `Read hamuna ${command} --help; remove --dry-run only when ready to apply the mutation.`,
  );
}

export function buildRoute(group: string, action: string, rest: string[]): string {
  // `diagnose runtime <type>` sugar maps to `runtime/diagnose` so handlers
  // and admin routes stay singular (issue #194).
  if (group === 'diagnose' && action === 'runtime') {
    return 'diagnose/runtime';
  }
  // Handle nested commands like "agent channel list/add/remove"
  if (group === 'agent' && action === 'channel') {
    const channelAction = rest[0] || 'list';
    return `agent/channel/${channelAction}`;
  }
  // Agent runtime status
  if (group === 'agent' && action === 'runtime-status') {
    return 'agent/runtime-status';
  }
  // MCP OAuth subcommands: mcp oauth discover/start/status/revoke
  if (group === 'mcp' && action === 'oauth') {
    const oauthAction = rest[0] || 'status';
    return `mcp/oauth/${oauthAction}`;
  }
  // video-canvas 通道：`hamuna video-canvas <status|token|credits|models|select-model|connect|disconnect>`
  //
  // 为什么 Agent 需要 `token`：生成脚本不再自己 refresh（会和 App 的 refresh
  // scheduler 互相撤销对方的轮换令牌），它每次向 Sidecar 要一份已经可用的 Bearer。
  //
  // connect / disconnect 只有人能真正完成（浏览器里登录 + 点同意），CLI 留着是为了
  // 人能不开 App 也把地址写进去。Agent 不要调它们。
  if (group === 'video-canvas' || group === 'vc') {
    const vcAction = action || 'status';
    if (vcAction === 'token') return 'video-canvas/token';
    if (vcAction === 'credits') return 'video-canvas/credits';
    if (vcAction === 'models') return 'video-canvas/models';
    if (vcAction === 'select-model' || vcAction === 'model') return 'video-canvas/select-model';
    if (vcAction === 'connect') return 'video-canvas/connect';
    if (vcAction === 'disconnect' || vcAction === 'logout') return 'video-canvas/disconnect';
    return 'video-canvas/status';
  }
  // Tool readmes: `hamuna cron readme`, `hamuna im readme`, `hamuna widget ...`,
  // `hamuna thought readme`. `thought` is included so the AI's natural
  // generalization from cron/im/widget readme doesn't 404 — the server returns
  // a brief "no separate readme" message redirecting back to the prompt brief.
  if (action === 'readme' && (group === 'cron' || group === 'im' || group === 'widget' || group === 'thought')) {
    return `readme/${group}`;
  }
  if (group === 'goal') {
    if (action === 'get' || action === 'list') return 'goal/get';
    if (action === 'create') return 'goal/create';
    if (action === 'update') return 'goal/update';
  }
  // Operations ledger. The verb decides the route; the kind travels in the
  // body. `hamuna ops topic add` (kind first) resolves to the same verbs.
  if (group === 'ops') {
    const verb = parseOpsCommand(action, rest).verb;
    if (verb === 'remove') return 'ops/delete';
    if (verb === 'add' || verb === 'update') return 'ops/upsert';
    return 'ops/read';
  }
  // `widget` only exists for readme lookup — any form of invocation
  // (`hamuna widget`, `hamuna widget chart`, `hamuna widget readme chart`)
  // routes to the same handler. The handler parses modules from the payload.
  if (group === 'widget') {
    return 'readme/widget';
  }
  // `task remove` is an alias for `task delete` — the cron CLI uses `remove`
  // for the same operation, so AI / users who generalize the verb hit a real
  // route instead of the previous opaque "Unknown admin route" 404 (issue
  // #205 gap #4). buildRequestBody already treats them as the same shape.
  if (group === 'task' && action === 'remove') {
    return 'task/delete';
  }
  if (group === 'issue') {
    return 'space/issue-get';
  }
  if (group === 'space' && action === 'issue') {
    const issueAction = rest[0] || 'get';
    if (issueAction === 'create') return 'space/issue-create';
    if (issueAction === 'update') return 'space/issue-update';
    if (issueAction === 'list') return 'space/issue-list';
    if (issueAction === 'get' || issueAction === 'view') return 'space/issue-get';
    if (issueAction === 'comments') return 'space/issue-comments';
    if (issueAction === 'comment' && rest[1] === 'get') return 'space/issue-comment-get';
    if (issueAction === 'comment') return 'space/issue-comment';
    if (issueAction === 'status') return 'space/issue-status';
    if (issueAction === 'claim') return 'space/issue-claim';
    if (issueAction === 'attachment' && rest[1] === 'add') return 'space/attachment-add';
    if (issueAction === 'close') return 'space/issue-close';
    if (issueAction === 'complete') return 'space/issue-complete';
    if (issueAction === 'cancel-claim') return 'space/issue-cancel-claim';
  }
  if (group === 'space' && action === 'list') return 'space/list';
  if (group === 'space' && action === 'whoami') return 'space/whoami';
  if (group === 'space' && action === 'goal' && (rest[0] || 'list') === 'list') {
    return 'space/goal-list';
  }
  if (group === 'space' && action === 'assignee' && (rest[0] || 'list') === 'list') {
    return 'space/assignee-list';
  }
  if (group === 'space' && action === 'claim') {
    const claimAction = rest[0] || '';
    if (claimAction === 'local-task') return 'space/claim-local-task';
  }
  if (group === 'space' && action === 'attachment') {
    const attachmentAction = rest[0] || 'download';
    if (attachmentAction === 'download') return 'space/attachment-download';
    if (attachmentAction === 'add') return 'space/attachment-add';
    if (attachmentAction === 'inspect') return 'space/attachment-inspect';
  }
  // Social platform specs: `hamuna platforms [id]`. The platform id is a
  // filter in the request body, not a route segment — otherwise every platform
  // would need its own route for the same read.
  if (group === 'platforms') {
    return 'platforms/list';
  }
  // `hamuna browser` with no sub-command → report the current page state.
  // (`action` defaults to 'list' upstream, so a bare `browser list` lands
  // here too — harmless, it just shows status.)
  if (group === 'browser' && action === 'list') {
    return 'browser/status';
  }
  return `${group}/${action}`;
}

function resolveSpaceWorkspacePath(flags: Record<string, unknown>): string {
  const explicit = typeof flags.workspacePath === 'string'
    ? flags.workspacePath
    : typeof flags.workspace === 'string'
      ? flags.workspace
      : undefined;
  return explicit && explicit.trim() ? explicit : process.cwd();
}

type AgentCliError = {
  code: string;
  error: string;
  suggestion?: string;
  suggestedCommand?: string;
};

function exitAgentCliError(
  flags: Record<string, unknown>,
  error: AgentCliError,
  exitCode = 2,
): never {
  if (flags.json) {
    console.log(JSON.stringify({ success: false, ...error }, null, 2));
  } else {
    console.error(`Error: ${error.error}`);
    if (error.suggestion) console.error(`Suggestion: ${error.suggestion}`);
  }
  process.exit(exitCode);
}

function requireSpaceSlug(flags: Record<string, unknown>): string {
  const value = typeof flags.space === 'string' ? flags.space.trim() : '';
  if (value) return value;
  return exitAgentCliError(flags, {
    code: 'SPACE_REQUIRED',
    error: 'This command requires --space <slug>.',
    suggestion: 'Run `hamuna space list --json`, then retry with one returned slug.',
    suggestedCommand: 'hamuna space list --json',
  });
}

function requireSpacePositional(
  flags: Record<string, unknown>,
  value: unknown,
  argName: string,
  command: string,
  flagAlternative?: string,
): string {
  const normalized = typeof value === 'string' ? value.trim() : '';
  if (normalized) return normalized;
  return exitAgentCliError(flags, {
    code: 'ARGUMENT_REQUIRED',
    error: `${command} requires <${argName}>.`,
    suggestion: `Run \`hamuna ${command} --help\` and retry with <${argName}>${flagAlternative ? ` or --${flagAlternative} <${argName}>` : ''}.`,
    suggestedCommand: `hamuna ${command} --help`,
  });
}

function optionalSpaceStringFlag(
  flags: Record<string, unknown>,
  value: unknown,
  flagName: string,
  command: string,
): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value === 'string' && value.trim()) return value.trim();
  return exitSpaceInputError(
    flags,
    'FLAG_VALUE_REQUIRED',
    `${command} requires --${flagName} <value>.`,
    `Run \`hamuna ${command} --help\`, then retry with a non-empty --${flagName} value.`,
  );
}

function optionalSpaceBooleanFlag(
  flags: Record<string, unknown>,
  value: unknown,
  flagName: string,
  command: string,
  invalidCandidate?: unknown,
  allowBare = false,
): boolean | undefined {
  if (value === undefined) return undefined;
  if (invalidCandidate !== undefined) {
    return exitSpaceInputError(
      flags,
      'BOOLEAN_VALUE_INVALID',
      `${command} --${flagName} must be true or false; got "${String(invalidCandidate)}".`,
      `Use --${flagName} true or --${flagName} false.`,
    );
  }
  if (value === true) {
    if (allowBare) return true;
    return exitSpaceInputError(
      flags,
      'FLAG_VALUE_REQUIRED',
      `${command} requires --${flagName} <true|false>.`,
      `Use --${flagName} true or --${flagName} false.`,
    );
  }
  if (value === 'true') return true;
  if (value === false || value === 'false') return false;
  return exitSpaceInputError(
    flags,
    'BOOLEAN_VALUE_INVALID',
    `${command} --${flagName} must be true or false; got "${String(value)}".`,
    `Use --${flagName} true or --${flagName} false.`,
  );
}

function exitSpaceInputError(
  flags: Record<string, unknown>,
  code: string,
  error: string,
  suggestion: string,
): never {
  return exitAgentCliError(flags, { code, error, suggestion });
}

function spaceCommandContext(flags: Record<string, unknown>, workspacePath: string): Record<string, unknown> {
  return {
    spaceSlug: requireSpaceSlug(flags),
    sessionId: process.env.HAMUNA_SESSION_ID,
    workspaceId: flags.workspaceId,
    workspacePath,
    agentId: flags.agentId,
  };
}

function spaceAttachmentPaths(flags: Record<string, unknown>): string[] {
  const missingFlag = flags.attachmentValueMissing ? 'attachment' : flags.fileValueMissing ? 'file' : undefined;
  const paths = [
    ...((flags.attachment as string[] | undefined) ?? []),
    ...((flags.file as string[] | undefined) ?? []),
  ];
  if (missingFlag || paths.some(path => typeof path !== 'string' || !path.trim())) {
    return exitSpaceInputError(
      flags,
      'FLAG_VALUE_REQUIRED',
      `Space attachment input requires --${missingFlag ?? 'file'} <path>.`,
      'Pass a non-empty workspace file path after every --file or --attachment flag.',
    );
  }
  return paths;
}

function optionalNumberFlag(value: unknown): number | undefined {
  if (typeof value === 'number') return value;
  if (typeof value !== 'string' || !value.trim()) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

type GuardedTextFileScope =
  | { kind: 'workspace'; root: string }
  | { kind: 'local'; basePath: string };

function readGuardedTextFile(path: string, scope: GuardedTextFileScope): string {
  const fs = require('fs') as typeof import('fs');
  const pathMod = require('path') as typeof import('path');
  const MAX_BYTES = 1024 * 1024;
  const basePath = scope.kind === 'workspace' ? scope.root : scope.basePath;
  const baseReal = fs.realpathSync(pathMod.resolve(basePath));
  const requested = pathMod.resolve(baseReal, path);
  const parentReal = fs.realpathSync(pathMod.dirname(requested));
  const target = pathMod.join(parentReal, pathMod.basename(requested));
  const assertInsideWorkspace = (candidate: string) => {
    if (scope.kind !== 'workspace') return;
    const workspaceReal = fs.realpathSync(pathMod.resolve(scope.root));
    const rel = pathMod.relative(workspaceReal, candidate);
    if (rel === '' || rel.startsWith('..') || pathMod.isAbsolute(rel)) {
      throw new Error(`path must stay inside workspace "${scope.root}"`);
    }
  };
  assertInsideWorkspace(target);
  const leaf = fs.lstatSync(target);
  if (leaf.isSymbolicLink()) {
    throw new Error('path must not be a symlink');
  }
  if (!leaf.isFile()) throw new Error('path must be a regular file');

  const noFollow = typeof fs.constants.O_NOFOLLOW === 'number' ? fs.constants.O_NOFOLLOW : 0;
  const fd = fs.openSync(target, fs.constants.O_RDONLY | noFollow);
  try {
    const stat = fs.fstatSync(fd);
    if (!stat.isFile()) throw new Error('path must be a regular file');
    if (scope.kind === 'workspace') {
      const openedReal = fs.realpathSync(target);
      assertInsideWorkspace(openedReal);
    }
    const current = fs.statSync(target);
    if (current.dev !== stat.dev || current.ino !== stat.ino) {
      throw new Error('path changed while it was being opened');
    }

    const bytes = Buffer.allocUnsafe(MAX_BYTES + 1);
    let offset = 0;
    while (offset < bytes.length) {
      const count = fs.readSync(fd, bytes, offset, bytes.length - offset, null);
      if (count === 0) break;
      offset += count;
    }
    if (offset > MAX_BYTES) throw new Error(`file exceeds ${MAX_BYTES} bytes`);
    const body = bytes.subarray(0, offset).toString('utf8');
    if (body.includes('\0')) {
      throw new Error('file contains NUL bytes');
    }
    return body;
  } finally {
    fs.closeSync(fd);
  }
}

export function readWorkspaceTextFile(path: string, workspacePath = process.cwd()): string {
  return readGuardedTextFile(path, { kind: 'workspace', root: workspacePath });
}

function readLocalTextFile(path: string, basePath = process.cwd()): string {
  return readGuardedTextFile(path, { kind: 'local', basePath });
}

function readTextFileFlag(path: string, flagName: string): string {
  try {
    return readLocalTextFile(path);
  } catch (err) {
    console.error(`Error: failed to read --${flagName} "${path}": ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
}

function resolveSpaceCommentBody(flags: Record<string, unknown>, workspacePath: string): string {
  if (typeof flags.body === 'string') return flags.body;
  if (typeof flags.bodyFile === 'string') {
    try {
      return readWorkspaceTextFile(flags.bodyFile, workspacePath);
    } catch (error) {
      return exitSpaceInputError(
        flags,
        'BODY_FILE_INVALID',
        `Failed to read --body-file "${flags.bodyFile}": ${error instanceof Error ? error.message : String(error)}.`,
        'Choose a regular, non-symlink text file inside the current workspace.',
      );
    }
  }
  if (flags.stdin) {
    try {
      const fs = require('fs') as typeof import('fs');
      return fs.readFileSync(0, 'utf-8');
    } catch (err) {
      return exitSpaceInputError(
        flags,
        'STDIN_READ_FAILED',
        `Failed to read stdin: ${err instanceof Error ? err.message : String(err)}.`,
        'Retry with --body-file <workspace-relative-path>.',
      );
    }
  }
  return '';
}

function truthyCliFlag(value: unknown): boolean {
  return value === true || value === 'true' || value === '1' || value === 'yes';
}

function shellQuoteArg(value: string): string {
  if (/^[A-Za-z0-9_./:=@-]+$/.test(value)) return value;
  return `'${value.replace(/'/g, `'"'"'`)}'`;
}

function shouldCreateAttachedTaskForClaim(flags: Record<string, unknown>): boolean {
  return truthyCliFlag(flags.createAttached);
}

function hasSpaceCommentBodyFlags(flags: Record<string, unknown>): boolean {
  return flags.body !== undefined || flags.bodyFile !== undefined || truthyCliFlag(flags.stdin);
}

function shouldFinalizeSpaceIssue(flags: Record<string, unknown>): boolean {
  return (
    hasSpaceCommentBodyFlags(flags)
    || spaceAttachmentPaths(flags).length > 0
    || flags.taskId !== undefined
    || flags.localTaskId !== undefined
    || flags.taskStatus !== undefined
  );
}

function requireNonEmptyStringFlag(
  value: unknown,
  flagName: string,
  command: string,
): string {
  assertStringFlag(value, flagName);
  if (typeof value === 'string' && value.trim()) return value.trim();
  console.error(`Error: ${command} requires --${flagName} <value>.`);
  process.exit(2);
}

function objectValue(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined;
}

function stringValue(record: Record<string, unknown> | undefined, ...keys: string[]): string | undefined {
  if (!record) return undefined;
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return undefined;
}

function extractClaimData(data: unknown): Record<string, unknown> {
  const envelope = objectValue(data) ?? {};
  const nested = objectValue(envelope.data);
  return objectValue(envelope.claim) ?? objectValue(nested?.claim) ?? nested ?? envelope;
}

function extractTaskData(data: unknown): Record<string, unknown> {
  const envelope = objectValue(data) ?? {};
  const nested = objectValue(envelope.data);
  return objectValue(envelope.task) ?? objectValue(nested?.task) ?? nested ?? envelope;
}

function parseSpaceCommaTags(flags: Record<string, unknown>, value: unknown): string[] | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'string') {
    return exitSpaceInputError(
      flags,
      'FLAG_VALUE_REQUIRED',
      'space issue claim --create-attached requires --tags <comma-separated-values>.',
      'Pass a comma-separated string after --tags, or omit the flag.',
    );
  }
  return value.split(',').map(s => s.trim()).filter(Boolean);
}

function validateSpaceAttachedNotificationFlags(flags: Record<string, unknown>): void {
  const stringFlags = [
    ['notificationBotChannelId', 'notificationBotChannelId'],
    ['notificationBotThread', 'notificationBotThread'],
    ['notificationEvents', 'notificationEvents'],
  ] as const;
  for (const [key, display] of stringFlags) {
    const value = flags[key];
    if (value !== undefined && (typeof value !== 'string' || !value.trim())) {
      exitSpaceInputError(
        flags,
        'FLAG_VALUE_REQUIRED',
        `space issue claim --create-attached requires --${display} <value>.`,
        `Pass a non-empty value after --${display}, or omit the flag.`,
      );
    }
  }
  if (typeof flags.notificationEvents === 'string') {
    const events = flags.notificationEvents.split(',').map(value => value.trim()).filter(Boolean);
    if (events.length === 0) {
      exitSpaceInputError(
        flags,
        'NOTIFICATION_EVENTS_INVALID',
        '--notificationEvents must contain at least one event.',
        'Pass events such as done,blocked,endCondition, or omit the flag.',
      );
    }
  }
}

function buildAttachedTaskBodyForSpaceClaim(
  claimBody: Record<string, unknown>,
  claim: Record<string, unknown>,
  flags: Record<string, unknown>,
  currentSessionId: string,
): Record<string, unknown> {
  const source = (flags.source as string | undefined) ?? 'space-issue';
  if (source !== 'space-issue') {
    return exitSpaceInputError(
      flags,
      'SOURCE_INVALID',
      `space issue claim --create-attached supports only --source "space-issue"; received "${source}".`,
      'Remove --source or set it to "space-issue".',
    );
  }

  const issueId = requireSpacePositional(flags, claimBody.issueId as string | undefined, 'issueId', 'space issue claim');
  const workspaceId = requireSpacePositional(flags, flags.workspaceId as string | undefined, 'workspaceId', 'space issue claim --create-attached');
  const workspacePath = optionalSpaceStringFlag(flags, flags.workspacePath, 'workspacePath', 'space issue claim --create-attached')
    ?? stringValue(claimBody, 'workspacePath')
    ?? process.cwd();
  const taskMdContent = resolveTaskMdContent(
    flags,
    workspacePath,
    (error, exitCode) => exitAgentCliError(flags, error, exitCode),
  );
  if (typeof taskMdContent !== 'string' || !taskMdContent.trim()) {
    return exitSpaceInputError(
      flags,
      'TASK_CONTENT_REQUIRED',
      'space issue claim --create-attached requires task markdown content.',
      'Pass --taskMdFile, --taskMdContentFile, or --taskMdContent.',
    );
  }

  const explicitName = optionalSpaceStringFlag(flags, flags.name, 'name', 'space issue claim --create-attached');
  const executor = optionalSpaceStringFlag(flags, flags.executor, 'executor', 'space issue claim --create-attached') ?? 'agent';
  const description = optionalSpaceStringFlag(flags, flags.description, 'description', 'space issue claim --create-attached');
  const sourceSpaceId = optionalSpaceStringFlag(flags, flags.sourceSpaceId, 'sourceSpaceId', 'space issue claim --create-attached')
    ?? stringValue(claim, 'spaceId');
  const deliveryId = stringValue(claimBody, 'deliveryId')
    ?? optionalSpaceStringFlag(flags, flags.sourceDeliveryId, 'sourceDeliveryId', 'space issue claim --create-attached');
  validateSpaceAttachedNotificationFlags(flags);

  return {
    name: explicitName ?? `Space Issue ${issueId}`,
    executor,
    description,
    workspaceId,
    workspacePath,
    taskMdContent,
    currentSessionId,
    source,
    sourceSpaceId,
    sourceIssueId: issueId,
    sourceClaimId: stringValue(claim, 'id', 'claimId'),
    sourceDeliveryId: deliveryId,
    tags: parseSpaceCommaTags(flags, flags.tags),
    notification: buildNotificationFromFlags(flags),
  };
}

export function buildClaimCancelBody(
  claimBody: Record<string, unknown>,
  claimResult: Record<string, unknown>,
): Record<string, unknown> {
  const cloudData = objectValue(claimResult.data) ?? {};
  const claim = extractClaimData(claimResult.data);
  const origin = stringValue(claim, 'origin') ?? 'self_claim';
  return {
    issueId: claimBody.issueId,
    ...(claimBody.spaceSlug !== undefined ? { spaceSlug: claimBody.spaceSlug } : {}),
    ...(claimBody.sessionId !== undefined ? { sessionId: claimBody.sessionId } : {}),
    ...(claimBody.workspaceId !== undefined ? { workspaceId: claimBody.workspaceId } : {}),
    agentId: claimBody.agentId,
    workspacePath: claimBody.workspacePath,
    rollback: true,
    ...(origin === 'self_claim'
      ? { expectedNotificationVersion: cloudData.notificationVersion }
      : {}),
  };
}

export function buildSpaceCompleteOperationKey(input: {
  issueId: string;
  taskOrSessionId: string;
  resultComment?: string;
  fileContentHashes?: string[];
}): string {
  const crypto = require('crypto') as typeof import('crypto');
  const basis = [
    input.issueId,
    input.taskOrSessionId,
    input.resultComment ?? '',
    ...(input.fileContentHashes ?? []),
  ].join('\0');
  return `desktop-complete-${crypto.createHash('sha256').update(basis).digest('hex')}`;
}

async function cancelClaimAfterAttachedFailure(
  claimBody: Record<string, unknown>,
  claimResult: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  return callApi('space/issue-cancel-claim', buildClaimCancelBody(claimBody, claimResult));
}

async function stopAttachedTaskAfterClaimFailure(
  taskId: string,
  message: string,
): Promise<Record<string, unknown>> {
  return callApi('task/update-status', {
    id: taskId,
    status: 'stopped',
    message,
  });
}

function rollbackSuffix(rollback: Record<string, unknown>): string {
  if (rollback.success) return 'The operational cloud claim rollback completed.';
  return `Cloud claim cancellation also failed: ${String(rollback.error ?? 'unknown error')}.`;
}

function failedAttachedClaimResult(
  message: string,
  claimResult: Record<string, unknown>,
  rollback: Record<string, unknown>,
  extra: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    success: false,
    code: 'ATTACHED_TASK_TRANSACTION_FAILED',
    error: `${message} ${rollbackSuffix(rollback)}`,
    suggestion: rollback.success
      ? 'Inspect the Issue claim and local Task state before retrying; the cloud claim was rolled back.'
      : 'Inspect both the cloud claim and local Task state, then repair the failed rollback before retrying.',
    data: {
      claim: claimResult.data,
      rollback,
      ...extra,
    },
  };
}

async function claimSpaceIssueWithAttachedTask(
  claimBody: Record<string, unknown>,
  flags: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const currentSessionId =
    typeof flags.currentSessionId === 'string' && flags.currentSessionId.trim()
      ? flags.currentSessionId.trim()
      : process.env.HAMUNA_SESSION_ID;
  if (!currentSessionId) {
    return exitSpaceInputError(
      flags,
      'SESSION_REQUIRED',
      'space issue claim --create-attached requires an active HamunaAgent Session.',
      'Run this command inside the HamunaAgent AI Session that will own the attached Task.',
    );
  }

  const taskBody = buildAttachedTaskBodyForSpaceClaim(claimBody, {}, flags, currentSessionId);

  const claimResult = await callApi('space/issue-claim', claimBody);
  if (!claimResult.success) return claimResult;

  const claim = extractClaimData(claimResult.data);
  const claimId = stringValue(claim, 'id', 'claimId');
  if (!claimId) {
    const rollback = await cancelClaimAfterAttachedFailure(claimBody, claimResult);
    return failedAttachedClaimResult(
      'Issue claim succeeded but the response did not include a claim id.',
      claimResult,
      rollback,
    );
  }

  if (!taskBody.sourceSpaceId) taskBody.sourceSpaceId = stringValue(claim, 'spaceId');
  taskBody.sourceClaimId = claimId;

  const existingTaskId = stringValue(claim, 'localTaskId');
  const existingSessionId = stringValue(claim, 'localSessionId');
  if (existingTaskId && existingSessionId) {
    return {
      success: true,
      data: {
        issueId: claimBody.issueId,
        spaceSlug: claimBody.spaceSlug,
        claim,
        task: { id: existingTaskId },
        localSessionId: existingSessionId,
        reusedExistingLink: true,
      },
      hint: 'Issue assignment already has an attached local Task/Session; reused the existing link.',
    };
  }
  if (existingTaskId || existingSessionId) {
    return {
      success: false,
      code: 'ATTACHED_TASK_LINK_INCOMPLETE',
      error: 'The cloud claim has an incomplete local Task/Session link. Refusing to create a duplicate Task; repair the existing link first.',
      suggestion: 'Inspect the claim and its local Task/Session references, repair the incomplete link, then retry without creating a duplicate Task.',
      data: { issueId: claimBody.issueId, claim },
    };
  }

  const taskResult = await callApi('task/create-attached', taskBody);
  if (!taskResult.success) {
    const rollback = await cancelClaimAfterAttachedFailure(claimBody, claimResult);
    return failedAttachedClaimResult(
      `Issue claim succeeded but attached task creation failed: ${String(taskResult.error ?? 'unknown error')}.`,
      claimResult,
      rollback,
      { taskCreate: taskResult },
    );
  }

  const task = extractTaskData(taskResult.data);
  const taskId = stringValue(task, 'id', 'taskId');
  if (!taskId) {
    const rollback = await cancelClaimAfterAttachedFailure(claimBody, claimResult);
    return failedAttachedClaimResult(
      'Issue claim and attached task creation succeeded, but the task response did not include a task id.',
      claimResult,
      rollback,
      { taskCreate: taskResult.data },
    );
  }

  const localTaskResult = await callApi('space/claim-local-task', {
    spaceSlug: claimBody.spaceSlug,
    sessionId: claimBody.sessionId,
    workspaceId: claimBody.workspaceId,
    claimId,
    localTaskId: taskId,
    localSessionId: currentSessionId,
    agentId: claimBody.agentId,
    workspacePath: claimBody.workspacePath,
  });
  const localTaskData = objectValue(localTaskResult.data);
  const localTaskBound = localTaskData?.updated === true
    || (
      stringValue(localTaskData, 'localTaskId') === taskId
      && stringValue(localTaskData, 'localSessionId') === currentSessionId
    );
  if (!localTaskResult.success || !localTaskBound) {
    const taskRollback = await stopAttachedTaskAfterClaimFailure(
      taskId,
      'Space claim local-task binding failed; cloud claim cancelled.',
    );
    const rollback = await cancelClaimAfterAttachedFailure(claimBody, claimResult);
    const linkError = localTaskResult.success
      ? 'cloud response did not confirm the requested local task/session binding'
      : String(localTaskResult.error ?? 'unknown error');
    return failedAttachedClaimResult(
      `Issue claim and attached task creation succeeded, but local-task binding failed: ${linkError}. Local task id: ${taskId}.`,
      claimResult,
      rollback,
      { taskCreate: taskResult.data, taskRollback, localTaskRef: localTaskResult },
    );
  }

  return {
    success: true,
    data: {
      issueId: claimBody.issueId,
      spaceSlug: claimBody.spaceSlug,
      claim,
      taskCreate: taskResult.data,
      task,
      localTaskRef: localTaskResult.data,
      localSessionId: currentSessionId,
    },
    hint: 'Issue claimed and attached task created.',
  };
}

function resolveSpaceCompleteTaskId(flags: Record<string, unknown>): string | undefined {
  if (flags.taskId !== undefined) {
    return requireSpacePositional(flags, flags.taskId as string | undefined, 'taskId', 'space issue complete');
  }
  if (flags.localTaskId !== undefined) {
    return requireSpacePositional(flags, flags.localTaskId as string | undefined, 'localTaskId', 'space issue complete');
  }
  return undefined;
}

async function completeSpaceIssueWithLocalFollowup(
  completeBody: Record<string, unknown>,
  flags: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const issueId = requireSpacePositional(flags, completeBody.issueId as string | undefined, 'issueId', 'space issue complete');
  const workspacePath = stringValue(completeBody, 'workspacePath') ?? process.cwd();
  const taskId = resolveSpaceCompleteTaskId(flags);
  if (flags.taskStatus !== undefined && !taskId) {
    return exitSpaceInputError(
      flags,
      'TASK_ID_REQUIRED',
      'space issue complete --taskStatus requires --taskId <taskId>.',
      'Pass the attached Task id or omit --taskStatus.',
    );
  }
  const requestedTaskStatus = optionalSpaceStringFlag(flags, flags.taskStatus, 'taskStatus', 'space issue complete');
  if (requestedTaskStatus && requestedTaskStatus !== 'done') {
    return exitSpaceInputError(
      flags,
      'TASK_STATUS_INVALID',
      'space issue complete can only update the local Task to done.',
      'For blocked or stopped work, update the Task separately and cancel the Issue claim.',
    );
  }
  const taskStatus = taskId ? 'done' : undefined;
  const message = optionalSpaceStringFlag(flags, flags.message, 'message', 'space issue complete');

  let resultComment: string | undefined;
  const attachmentPaths = spaceAttachmentPaths(flags);
  if (hasSpaceCommentBodyFlags(flags)) {
    resultComment = resolveSpaceCommentBody(flags, workspacePath);
    if (!resultComment.trim()) {
      if (attachmentPaths.length > 0) {
        resultComment = undefined;
      } else {
        return exitAgentCliError(flags, {
          code: 'COMMENT_CONTENT_REQUIRED',
          error: 'The completion comment body is empty.',
          suggestion: 'Add non-empty --body-file content, add --attachment <path>, or omit comment flags.',
        });
      }
    }
  }

  let existingTaskStatus: string | undefined;
  let taskAlreadyDone = false;
  let taskRead: Record<string, unknown> | undefined;
  if (taskId) {
    taskRead = await callApi('task/get', { id: taskId });
    if (!taskRead.success) {
      return {
        success: false,
        code: 'LOCAL_TASK_READ_FAILED',
        error: `Cannot complete the Space Issue because attached Task ${taskId} could not be read: ${String(taskRead.error ?? 'unknown error')}.`,
        suggestion: `Run \`hamuna task get ${shellQuoteArg(taskId)} --json\` to verify the Task id, then retry without changing the cloud Issue.`,
        data: { issueId, taskId, taskRead },
      };
    }
    existingTaskStatus = stringValue(extractTaskData(taskRead.data), 'status');
    taskAlreadyDone = existingTaskStatus === 'done';
    if (!taskAlreadyDone && existingTaskStatus !== 'running' && existingTaskStatus !== 'verifying') {
      return {
        success: false,
        code: 'LOCAL_TASK_STATE_INVALID',
        error: `Cannot complete the Space Issue while attached Task ${taskId} is ${existingTaskStatus ?? 'in an unknown state'}. Move the Task to running or verifying first; the cloud Issue was not changed.`,
        suggestion: `Move Task ${taskId} to running or verifying, then retry this exact Space completion command.`,
        data: { issueId, taskId, taskStatus: existingTaskStatus, taskRead },
      };
    }
  }

  const operationKey = buildSpaceCompleteOperationKey({
    issueId,
    taskOrSessionId: taskId ?? process.env.HAMUNA_SESSION_ID ?? 'no-local-task',
    resultComment,
  });
  const completeResult = await callApi('space/issue-complete', {
    ...completeBody,
    resultComment,
    operationKey,
    operationKeySubject: taskId ?? process.env.HAMUNA_SESSION_ID ?? 'no-local-task',
  });
  if (!completeResult.success) {
    return {
      success: false,
      code: stringValue(completeResult, 'code') ?? 'SPACE_ISSUE_COMPLETE_FAILED',
      error: String(completeResult.error ?? 'Issue completion failed'),
      suggestion: stringValue(completeResult, 'suggestion')
        ?? 'Inspect the Issue with `hamuna space issue view <issueId> --space <slug> --json`, then retry only after resolving the reported cloud conflict.',
      data: {
        issueId,
        issueComplete: completeResult,
        operationKey,
      },
    };
  }

  let taskResult: Record<string, unknown> | undefined;
  if (taskId && taskStatus && !taskAlreadyDone) {
    taskResult = await callApi('task/update-status', {
      id: taskId,
      status: taskStatus,
      message,
    });
    if (!taskResult.success) {
      const taskAfterFailure = await callApi('task/get', { id: taskId });
      taskAlreadyDone = taskAfterFailure.success === true
        && stringValue(extractTaskData(taskAfterFailure.data), 'status') === 'done';
      if (!taskAlreadyDone) {
        return {
          success: false,
          code: 'LOCAL_TASK_UPDATE_FAILED',
          error: `Issue completed but local task status update failed: ${String(taskResult.error ?? 'unknown error')}.`,
          suggestion: `Rerun the recovery command to finish the local Task transition; the cloud Issue is already complete.`,
          recoveryHint: {
            recoveryCommand: `hamuna space issue complete ${shellQuoteArg(issueId)} --space ${shellQuoteArg(String(completeBody.spaceSlug))} --workspacePath ${shellQuoteArg(workspacePath)} --taskId ${shellQuoteArg(taskId)} --message "completed Space issue"`,
            message: 'Cloud Issue is already complete; rerun the Space completion command so it can finish the local Task transition safely.',
          },
          data: {
            issueId,
            issueComplete: completeResult.data,
            taskId,
            taskStatus,
            taskUpdate: taskResult,
            taskAfterFailure,
          },
        };
      }
    }
  }

  return {
    success: true,
    data: {
      issueId,
      issueComplete: completeResult.data,
      operationKey: stringValue(objectValue(completeResult.data), 'operationKey') ?? operationKey,
      taskId,
      taskStatus,
      taskAlreadyDone,
      taskUpdate: taskResult?.data,
    },
    hint: taskId
      ? 'Issue completed. Attached task has already been marked done. Do not call task update-status again.'
      : 'Issue completed.',
    nextAction: taskId ? 'Do not update the attached Task status again.' : undefined,
  };
}

/**
 * `fill` 的值从哪来：`--value` 内联，或 `--value-file` 读工作区文件。
 *
 * 为什么要文件那条路：发布页的「作品描述」是标题 + 正文 + 话题的多行文本。
 * 塞进 argv 会同时踩两个坑 —— shell 引号要处理一遍，而审批层的 tokenizer 见到
 * 换行直接判定「这不是一条能静态证明无害的命令」，于是 fill 从自动放行退回弹窗
 * （`browser-command-approval.ts::tokenize`）。读文件绕开这两个，也让文案保持
 * 台账里那份原样，不在命令行上来回转义。
 *
 * 两个都传 = 用法错误：静默取一个会让 agent 以为另一个生效了。
 */
function resolveFillValue(flags: Record<string, unknown>): string {
  const inline = typeof flags.value === 'string' ? flags.value : undefined;
  const file = typeof flags.valueFile === 'string' ? flags.valueFile : undefined;
  if (inline !== undefined && file !== undefined) {
    console.error('Error: browser fill accepts --value or --value-file, not both.');
    process.exit(2);
  }
  if (file === undefined) return inline ?? '';
  try {
    return readWorkspaceTextFile(file);
  } catch (err) {
    console.error(`Error: failed to read --value-file "${file}": ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
}

/**
 * One mouse-wheel notch, in pixels.
 *
 * Chrome's default wheel delta is 100 px (the same value Playwright's
 * `mouse.wheel` uses); Firefox's is smaller. A trackpad is a different
 * animal entirely — it reports a continuous pixel distance, which is what
 * `--delta` carries. So the two input devices get two flag shapes: `--down N`
 * counts notches, `--delta <px>` counts pixels.
 */
const WHEEL_NOTCH_PX = 100;

export function buildRequestBody(
  group: string,
  action: string,
  rest: string[],
  flags: Record<string, unknown>,
): Record<string, unknown> {
  // Embedded browser (agent-driven). The URL may come as a positional arg
  // (`hamuna browser open https://…`) or as `--url`; both are accepted.
  if (group === 'browser') {
    assertStringFlag(flags.selector, 'selector');
    assertStringFlag(flags.text, 'text');
    assertStringFlag(flags.value, 'value');
    assertStringFlag(flags.valueFile, 'value-file');
    assertStringFlag(flags.session, 'session');
    assertStringFlag(flags.query, 'query');
    assertStringFlag(flags.engine, 'engine');
    // `--file` is repeatable → the parser never yields a boolean for it.
    assertStringFlag(flags.user, 'user');
    assertStringFlag(flags.platform, 'platform');
    const sessionId = typeof flags.session === 'string' ? flags.session : undefined;
    const base: Record<string, unknown> = sessionId ? { sessionId } : {};
    // `--workspace` names the browser profile to use **if a browser has to be
    // created** — i.e. when this session has no panel and Rust spins up a
    // hidden collector. Without it that path refuses to create anything
    // rather than silently landing in the shared profile and losing this
    // workspace's logins. It is harmless on verbs that already have a browser.
    if (typeof flags.workspace === 'string' && flags.workspace.trim()) {
      base.workspace = flags.workspace.trim();
    }
    if (action === 'open' || action === 'navigate') {
      const url = (typeof flags.url === 'string' ? flags.url : rest[0] ?? '').trim();
      if (!url) {
        console.error('Error: browser open requires a URL.');
        console.error('  Usage: hamuna browser open https://example.com');
        process.exit(2);
      }
      // `--new-tab` opens the URL in an extra tab of the same panel instead
      // of replacing the current page.
      const newTab = flags.newTab === true;
      return { ...base, url, ...(newTab ? { newTab } : {}) };
    }
    if (action === 'status' || action === 'state' || action === 'list') {
      return base;
    }
    if (action === 'tabs') {
      return base;
    }
    if (action === 'net') {
      // `--match` narrows to the requests whose URL contains the substring.
      // Empty = everything, which is useful once ("what did this page fetch?")
      // and useless afterwards (megabytes of beacon and manifest bodies).
      assertStringFlag(flags.match, 'match');
      const pattern = typeof flags.match === 'string' ? flags.match.trim() : '';
      let bodyOf: number | undefined;
      if (flags.index !== undefined) {
        // `--index <n>` asks for one body. The body cannot ride along with the
        // list (a page keeps up to 40 of them, megabytes each), so the request
        // carries the index and the page returns just that one.
        const index = Number.parseInt(String(flags.index), 10);
        if (!Number.isInteger(index) || index < 0) {
          console.error('Error: browser net --index requires a number from the list above.');
          process.exit(2);
        }
        bodyOf = index;
      }
      return {
        ...base,
        ...(pattern ? { match: pattern } : {}),
        ...(bodyOf === undefined ? {} : { bodyOf }),
      };
    }
    if (action === 'select') {
      assertStringFlag(flags.tab, 'tab');
      const raw = typeof flags.tab === 'string' ? flags.tab : rest[0];
      const tab = Number.parseInt(String(raw ?? ''), 10);
      if (!Number.isInteger(tab) || tab < 0) {
        console.error('Error: browser select requires --tab <n> from `hamuna browser tabs`.');
        process.exit(2);
      }
      return { ...base, tab };
    }
    if (action === 'read') {
      return base;
    }
    if (action === 'images') {
      return base;
    }
    if (action === 'image-data') {
      const raw = typeof flags.index === 'string' ? flags.index : rest[0];
      const index = Number.parseInt(String(raw ?? ''), 10);
      if (!Number.isInteger(index) || index < 0) {
        console.error('Error: browser image-data requires --index <n> from `hamuna browser images`.');
        process.exit(2);
      }
      return { ...base, index };
    }
    if (action === 'login') {
      const user = typeof flags.user === 'string' ? flags.user.trim() : '';
      if (!user) {
        console.error('Error: browser login requires --user <name or email>.');
        console.error('  Usage: hamuna browser login --user me@example.com --password-stdin');
        process.exit(2);
      }
      const fs = require('fs') as typeof import('fs');
      let password = '';
      try {
        // Always stdin: a `--password` flag would land the secret in shell
        // history and in this process's argv (`ps` shows it).
        password = fs.readFileSync(0, 'utf-8');
      } catch {
        console.error('Error: browser login reads the password from stdin.');
        console.error('  Usage: printf %s "$PASSWORD" | hamuna browser login --user me@example.com --password-stdin');
        process.exit(2);
      }
      password = password.replace(/\r?\n$/, '');
      if (!password) {
        console.error('Error: stdin was empty — no password to fill.');
        process.exit(2);
      }
      return { ...base, username: user, password };
    }
    if (action === 'search') {
      // The query may come as a positional arg or as --query; a bare
      // `browser search` with no query is a usage error, not an empty search.
      const query = (typeof flags.query === 'string' ? flags.query : rest.join(' ')).trim();
      if (!query) {
        console.error('Error: browser search requires a query.');
        console.error('  Usage: hamuna browser search "tauri webview"');
        process.exit(2);
      }
      const engine = typeof flags.engine === 'string' ? flags.engine.trim() : '';
      return { ...base, query, ...(engine ? { engine } : {}) };
    }
    if (action === 'upload') {
      const selector = typeof flags.selector === 'string' ? flags.selector : undefined;
      const text = typeof flags.text === 'string' ? flags.text : undefined;
      // `--file` is a repeatable flag (Space attachments take many), so the
      // parser hands it back as an array — read the first entry.
      const files = Array.isArray(flags.file) ? flags.file : [];
      if (files.length > 1) {
        console.error('Error: browser upload accepts a single --file.');
        console.error('  Usage: hamuna browser upload --selector "input[type=file]" --file ./cover.png');
        process.exit(2);
      }
      const rawFile = (firstFlagValue(flags.file) ?? rest[0] ?? '').trim();
      if (!selector && !text) {
        console.error('Error: browser upload requires --selector <css> or --text <visible label>.');
        console.error('  Usage: hamuna browser upload --selector "input[type=file]" --file ./cover.png');
        process.exit(2);
      }
      if (!rawFile) {
        console.error('Error: browser upload requires --file <path>.');
        console.error('  Usage: hamuna browser upload --selector "input[type=file]" --file ./cover.png');
        process.exit(2);
      }
      // Rust's `validate_file_path` only accepts absolute paths, and the
      // usage text above shows a relative one — resolve it here, against the
      // directory the command was typed in. Same rule as the captcha-save
      // path: the CLI normalises, Rust validates.
      const pathMod = require('path') as typeof import('path');
      const file = pathMod.isAbsolute(rawFile)
        ? rawFile
        : pathMod.resolve(process.cwd(), rawFile);
      return {
        ...base,
        ...(selector ? { selector } : {}),
        ...(text ? { text } : {}),
        file,
      };
    }
    if (action === 'publish') {
      const platform = typeof flags.platform === 'string' ? flags.platform.trim() : '';
      if (!platform) {
        console.error('Error: browser publish requires --platform <id>.');
        console.error('  Usage: hamuna browser publish --platform douyin --text "发布"');
        process.exit(2);
      }
      const selector = typeof flags.selector === 'string' ? flags.selector : undefined;
      const text = typeof flags.text === 'string' ? flags.text : undefined;
      if (!selector && !text) {
        console.error('Error: browser publish requires --selector <css> or --text <visible label>.');
        console.error(`  Usage: hamuna browser publish --platform ${platform} --text "发布"`);
        process.exit(2);
      }
      return {
        ...base,
        platform,
        ...(selector ? { selector } : {}),
        ...(text ? { text } : {}),
      };
    }
    if (action === 'scroll') {
      assertStringFlag(flags.down, 'down');
      assertStringFlag(flags.up, 'up');
      assertStringFlag(flags.delta, 'delta');
      assertStringFlag(flags.to, 'to');
      // One instruction per call. Two at once would be ambiguous: the loser
      // would be silently ignored, and a scroll that "did nothing" reads as a
      // broken page rather than as a rejected command.
      const instructions: string[] = [];
      for (const key of ['down', 'up', 'delta', 'to', 'selector', 'text']) {
        if (flags[key] !== undefined) instructions.push(key);
      }
      if (instructions.length === 0) {
        console.error('Error: browser scroll needs one instruction.');
        console.error('  Usage: hamuna browser scroll --down 3         # mouse wheel: 3 notches');
        console.error('         hamuna browser scroll --delta 800      # trackpad: 800 pixels');
        console.error('         hamuna browser scroll --to bottom      # jump to the end of the page');
        console.error('         hamuna browser scroll --selector "#x"   # bring an element into view');
        process.exit(2);
      }
      if (instructions.length > 1) {
        console.error(
          `Error: browser scroll takes one instruction, got ${instructions.map((k) => `--${k}`).join(' + ')}.`,
        );
        process.exit(2);
      }

      const instruction = instructions[0]!;

      if (instruction === 'selector' || instruction === 'text') {
        const selector = typeof flags.selector === 'string' ? flags.selector : undefined;
        const text = typeof flags.text === 'string' ? flags.text : undefined;
        return {
          ...base,
          ...(selector ? { selector } : {}),
          ...(text ? { text } : {}),
        };
      }

      if (instruction === 'to') {
        const to = String(flags.to).trim().toLowerCase();
        if (to !== 'top' && to !== 'bottom') {
          console.error('Error: browser scroll --to accepts top or bottom.');
          process.exit(2);
        }
        return { ...base, to };
      }

      if (instruction === 'delta') {
        const pixels = Number(String(flags.delta).trim());
        if (!Number.isInteger(pixels) || pixels === 0) {
          console.error('Error: browser scroll --delta requires a non-zero pixel count (e.g. --delta 800).');
          process.exit(2);
        }
        return { ...base, delta: pixels };
      }

      // `--down` / `--up`: mouse wheel notches.
      const notches = Number(String(flags[instruction]).trim());
      if (!Number.isInteger(notches) || notches <= 0) {
        console.error(
          `Error: browser scroll --${instruction} requires a positive notch count (e.g. --${instruction} 3).`,
        );
        process.exit(2);
      }
      const pixels = (instruction === 'up' ? -1 : 1) * notches * WHEEL_NOTCH_PX;
      return { ...base, delta: pixels };
    }
    if (action === 'click' || action === 'fill' || action === 'submit') {
      const selector = typeof flags.selector === 'string' ? flags.selector : undefined;
      const text = typeof flags.text === 'string' ? flags.text : undefined;
      if (!selector && !text) {
        console.error(`Error: browser ${action} requires --selector <css> or --text <visible label>.`);
        console.error(`  Usage: hamuna browser ${action} --text "Sign in"`);
        process.exit(2);
      }
      return {
        ...base,
        ...(selector ? { selector } : {}),
        ...(text ? { text } : {}),
        ...(action === 'fill' ? { value: resolveFillValue(flags) } : {}),
      };
    }
    return base;
  }

  // Official image understanding tool. Unlike the user-defined CLI tool
  // registry, this is a built-in product capability backed by AppConfig model
  // settings, so it routes directly to the official vision admin handlers.
  if (group === 'vision') {
    if (action === 'readme') return {};
    if (action === 'analyze') {
      const images = [
        ...((flags.image as string[] | undefined) ?? []),
        ...rest,
      ].filter((value): value is string => typeof value === 'string' && value.trim().length > 0);
      if (flags.promptFile !== undefined && typeof flags.promptFile !== 'string') {
        console.error('Error: --prompt-file must be a file path string.');
        process.exit(2);
      }
      if (typeof flags.prompt === 'string' && typeof flags.promptFile === 'string') {
        console.error('Error: --prompt and --prompt-file are mutually exclusive.');
        process.exit(2);
      }
      const invalidImageValue = images.find(value => value.startsWith('-'));
      if (invalidImageValue) {
        console.error(`Error: --image requires a path value; got "${invalidImageValue}".`);
        process.exit(1);
      }
      const prompt = typeof flags.prompt === 'string' ? flags.prompt : undefined;
      const promptFile = typeof flags.promptFile === 'string' ? flags.promptFile : undefined;
      if (images.length === 0) {
        console.error('Error: vision analyze requires at least one --image <path> (or positional image path).');
        process.exit(1);
      }
      return { images, prompt, promptFile };
    }
    return {};
  }

  // Social platform publish specs. `hamuna platforms` lists all, `hamuna
  // platforms douyin` narrows to one — the id is a filter in the body, so both
  // land on the same handler and the CLI never has to know the platform list.
  if (group === 'platforms') {
    const id = (rest[0] ?? '').trim();
    return id ? { id } : {};
  }

  if (group === 'goal') {
    if (action === 'get' || action === 'list') return {};
    if (action === 'create') {
      assertStringFlag(flags.objectiveFile, 'objective-file');
      if (flags.objective !== undefined || rest.length > 0) {
        console.error('Error: inline Goal objectives are not accepted; write the objective to a local text file.');
        process.exit(2);
      }
      const objective = typeof flags.objectiveFile === 'string'
        ? readTextFileFlag(flags.objectiveFile, 'objective-file').trim()
        : '';
      if (!objective) {
        console.error('Error: goal create requires --objective-file <local-path>.');
        console.error('  Usage: hamuna goal create --objective-file goal-objective.txt');
        process.exit(2);
      }
      const deadline = parseGoalDeadlineFlag(flags.deadline);
      const maxExecutions = parseGoalMaxExecutionsFlag(flags.maxExecutions);
      const aiCanExit = parseGoalAiCanExitFlag(flags.aiCanExit);
      const endConditions = {
        ...(deadline !== undefined ? { deadline } : {}),
        ...(maxExecutions !== undefined ? { maxExecutions } : {}),
        ...(aiCanExit !== undefined ? { aiCanExit } : {}),
      };
      return Object.keys(endConditions).length > 0
        ? { objective, endConditions }
        : { objective };
    }
    if (action === 'update') {
      assertStringFlag(flags.status, 'status');
      assertStringFlag(flags.reasonFile, 'reason-file');
      if (flags.reason !== undefined || rest.length > 0) {
        console.error('Error: inline Goal status/reason values are not accepted; use --status and --reason-file.');
        process.exit(2);
      }
      const status = ((flags.status as string | undefined) ?? '').trim();
      if (status !== 'complete' && status !== 'blocked') {
        console.error('Error: goal update requires --status complete|blocked.');
        console.error('  Usage: hamuna goal update --status complete');
        process.exit(2);
      }
      const reason = (
        typeof flags.reasonFile === 'string'
          ? readTextFileFlag(flags.reasonFile, 'reason-file')
          : ''
      ).trim();
      return { status, reason: reason || undefined };
    }
    return {};
  }

  // Operations ledger. The body is a PATCH: only the fields the caller
  // passed travel to the store, which merges them onto the existing record.
  if (group === 'ops') {
    const cmd = parseOpsCommand(action, rest);
    const workspace = opsWorkspaceFlag(flags);
    const scope = workspace ? { workspace } : {};
    // 口令只对「写」有意义：读不记人，删也不记人（台账不留删除者）。
    // 放在动词分发之前 —— `ops list --as-user` 应该是用法错误，不是静默忽略。
    if (flags.asUser === true) assertUserCodeVerb(cmd.verb);
    const userCode = opsUserCode(flags);
    if (cmd.verb === 'list') {
      return scope;
    }
    if (cmd.verb === 'add' || cmd.verb === 'update') {
      const kind = opsRequireKind(cmd.kind);
      const item = buildOpsItem(kind, flags, cmd.verb === 'add');
      if (cmd.verb === 'update') {
        const id = opsStringFlag(flags, 'id');
        // 有天然键的记录（方向、账号、线索、对标）：id 能推出来。要求
        // `--id` 会让调用方先去 list 一遍把 id 抄回来，而天然键已经在补丁里
        // 了 —— Rust 侧的 upsert 会用它找到同一条。
        const naturalKey = OPS_NATURAL_KEY[kind];
        const hasNaturalKey =
          naturalKey !== undefined &&
          naturalKey.every((field) => item[field] !== undefined);
        if (!id && !hasNaturalKey) {
          console.error(
            naturalKey
              ? `Error: hamuna ops update ${kind} requires --id or ${naturalKey
                  .map((field) => opsFlagLabel(field))
                  .join(' and ')}.`
              : 'Error: hamuna ops update requires --id.',
          );
          process.exit(2);
        }
        if (id) item.id = id;
      }
      return { ...scope, item: { kind, ...item }, ...(userCode ? { userCode } : {}) };
    }
    if (cmd.verb === 'remove') {
      const kind = opsRequireKind(cmd.kind);
      const id = opsStringFlag(flags, 'id');
      if (!id) {
        console.error('Error: hamuna ops remove requires --id.');
        process.exit(2);
      }
      return { ...scope, kind, id };
    }
    console.error(`Error: unknown ops command "${cmd.verb}".`);
    console.error(`  Usage: hamuna ops list|add|update|remove [${OPS_KINDS.join('|')}]`);
    process.exit(2);
  }

  // CLI tool registry commands (PRD 0.2.36)
  if (group === 'tool') {
    if (action === 'add') {
      // `hamuna tool add <dir>` — dir is positional; --dir also accepted
      return { dir: rest[0] ?? flags.dir, dryRun: flags.dryRun };
    }
    if (action === 'env') {
      // Same surface as `mcp env`: tool env <name> set|get|delete KEY[=VALUE]...
      const toolName = rest[0];
      const subAction = rest[1] ?? 'get';
      const envPairs = rest.slice(2);
      const envInput = subAction === 'delete'
        ? envPairs.map(k => (k.includes('=') ? k : `${k}=`))
        : envPairs;
      return {
        name: toolName,
        action: subAction,
        env: parseEnvFlags(envInput.length > 0 ? envInput : (flags.env as string[] | undefined)),
      };
    }
    if (action === 'remove') {
      return { name: rest[0], purge: flags.purge };
    }
    // list / info / enable / disable / readme — single positional name (or none)
    return rest[0] ? { name: rest[0] } : {};
  }

  if (group === 'space') {
    const workspacePath = resolveSpaceWorkspacePath(flags);
    if (action === 'list') return {};
    const context = spaceCommandContext(flags, workspacePath);
    if (action === 'whoami') return context;
    if (action === 'assignee' && (rest[0] || 'list') === 'list') return context;
    if (action === 'goal' && (rest[0] || 'list') === 'list') {
      return {
        ...context,
        includeArchived: flags.includeArchived === true,
      };
    }
    if (action === 'issue') {
      const issueAction = rest[0] || 'get';
      const issueId = rest[1] || flags.issueId;
      if (issueAction === 'create') {
        const title = requireSpacePositional(
          flags,
          flags.title as string | undefined,
          'title',
          'space issue create',
          'title',
        );
        const body = resolveSpaceCommentBody(flags, workspacePath);
        if (!body.trim()) {
          return exitSpaceInputError(
            flags,
            'ISSUE_BODY_REQUIRED',
            'space issue create requires a non-empty body.',
            'Use --body-file <workspace-relative-path> for reliable multi-line content.',
          );
        }
        const hasGoal = flags.goalId !== undefined || flags.goal !== undefined;
        const goalId = hasGoal
          ? optionalSpaceStringFlag(
              flags,
              flags.goalId ?? flags.goal,
              'goal',
              'space issue create',
            )
          : undefined;
        return {
          ...context,
          title,
          body,
          goalId,
          assigneeId: flags.assignee,
          humanOnly: optionalSpaceBooleanFlag(
            flags,
            flags.humanOnly,
            'human-only',
            'space issue create',
            flags.humanOnlyInvalidValue,
            true,
          ) ?? false,
          filePaths: spaceAttachmentPaths(flags),
        };
      }
      if (issueAction === 'update') {
        const requiredIssueId = requireSpacePositional(
          flags,
          issueId as string | undefined,
          'issueId',
          'space issue update',
          'issueId',
        );
        const unsupportedFlag = Object.keys(flags).find(key => ![
          'space',
          'workspacePath',
          'workspace',
          'workspaceId',
          'sessionId',
          'agentId',
          'issueId',
          'title',
          'body',
          'bodyFile',
          'stdin',
          'goal',
          'goalId',
          'clearGoal',
          'humanOnly',
          'humanOnlyInvalidValue',
          'json',
          'help',
          'port',
          'dryRun',
        ].includes(key));
        if (unsupportedFlag) {
          return exitSpaceInputError(
            flags,
            'UPDATE_FIELD_UNSUPPORTED',
            `space issue update does not accept --${unsupportedFlag}.`,
            'Use issue status/claim/comment/attachment commands for non-metadata mutations.',
          );
        }
        const hasGoal = flags.goal !== undefined || flags.goalId !== undefined;
        if (hasGoal && flags.clearGoal === true) {
          return exitSpaceInputError(
            flags,
            'GOAL_SELECTION_CONFLICT',
            'space issue update accepts either --goal <goalId> or --clear-goal, not both.',
            'Keep exactly one Goal operation and retry.',
          );
        }
        const bodySourceCount = [
          flags.body !== undefined,
          flags.bodyFile !== undefined,
          flags.stdin === true,
        ].filter(Boolean).length;
        if (bodySourceCount > 1) {
          return exitSpaceInputError(
            flags,
            'BODY_SOURCE_CONFLICT',
            'space issue update accepts only one of --body, --body-file, or --stdin.',
            'Keep exactly one body source and retry.',
          );
        }

        const title = optionalSpaceStringFlag(
          flags,
          flags.title,
          'title',
          'space issue update',
        );
        const goalId = hasGoal
          ? optionalSpaceStringFlag(
              flags,
              flags.goal ?? flags.goalId,
              'goal',
              'space issue update',
            )
          : undefined;
        if (flags.body !== undefined) {
          optionalSpaceStringFlag(flags, flags.body, 'body', 'space issue update');
        }
        if (flags.bodyFile !== undefined) {
          optionalSpaceStringFlag(flags, flags.bodyFile, 'body-file', 'space issue update');
        }
        const bareFollowerIsIssueId = rest.length === 2
          && flags.humanOnlyInvalidValue === rest[1];
        const humanOnly = optionalSpaceBooleanFlag(
          flags,
          flags.humanOnly,
          'human-only',
          'space issue update',
          bareFollowerIsIssueId ? undefined : flags.humanOnlyInvalidValue,
          true,
        );
        const hasBody = bodySourceCount === 1;
        const body = hasBody ? resolveSpaceCommentBody(flags, workspacePath) : undefined;
        if (hasBody && !body?.trim()) {
          return exitSpaceInputError(
            flags,
            'ISSUE_BODY_REQUIRED',
            'space issue update requires a non-empty body when a body source is provided.',
            'Provide non-empty text through exactly one of --body, --body-file, or --stdin.',
          );
        }
        if (
          title === undefined
          && body === undefined
          && !hasGoal
          && flags.clearGoal !== true
          && humanOnly === undefined
        ) {
          return exitSpaceInputError(
            flags,
            'ISSUE_UPDATE_EMPTY',
            'space issue update requires at least one metadata field.',
            'Run `hamuna space issue update --help` and provide title, body, Goal, or human-only metadata.',
          );
        }
        return {
          ...context,
          issueId: requiredIssueId,
          ...(title !== undefined ? { title } : {}),
          ...(body !== undefined ? { body } : {}),
          ...(hasGoal ? { goalUpdate: { action: 'set', goalId } } : {}),
          ...(flags.clearGoal === true ? { goalUpdate: { action: 'clear' } } : {}),
          ...(humanOnly !== undefined ? { humanOnly } : {}),
        };
      }
      if (issueAction === 'list') {
        return {
          ...context,
          goalId: flags.goalId ?? flags.goal,
          state: flags.state ?? flags.status,
          includeSubtree: optionalSpaceBooleanFlag(
            flags,
            flags.includeSubtree,
            'include-subtree',
            'space issue list',
          ),
          humanOnly: optionalSpaceBooleanFlag(
            flags,
            flags.humanOnly,
            'human-only',
            'space issue list',
            flags.humanOnlyInvalidValue,
            true,
          ),
          query: flags.query ?? flags.q,
          cursor: flags.cursor,
          limit: optionalNumberFlag(flags.limit),
        };
      }
      if (issueAction === 'comments') {
        const requiredIssueId = requireSpacePositional(
          flags,
          issueId as string | undefined,
          'issueId',
          'space issue comments',
          'issueId',
        );
        return {
          ...context,
          issueId: requiredIssueId,
          cursor: flags.cursor,
          limit: optionalNumberFlag(flags.limit) ?? 20,
        };
      }
      if (issueAction === 'get' || issueAction === 'view') {
        const requiredIssueId = requireSpacePositional(
          flags,
          issueId as string | undefined,
          'issueId',
          `space issue ${issueAction}`,
          'issueId',
        );
        return {
          ...context,
          issueId: requiredIssueId,
          commentsLimit: optionalNumberFlag(flags.commentsLimit) ?? (flags.comments ? 5 : undefined),
          commentsCursor: flags.commentsCursor ?? flags.cursor,
        };
      }
      if (issueAction === 'comment') {
        if (rest[1] === 'get') {
          const requiredIssueId = requireSpacePositional(
            flags,
            (rest[2] || flags.issueId) as string | undefined,
            'issueId',
            'space issue comment get',
            'issueId',
          );
          const requiredCommentId = requireSpacePositional(
            flags,
            (rest[3] || flags.commentId) as string | undefined,
            'commentId',
            'space issue comment get',
            'commentId',
          );
          return {
            ...context,
            issueId: requiredIssueId,
            commentId: requiredCommentId,
          };
        }
        const requiredIssueId = requireSpacePositional(
          flags,
          issueId as string | undefined,
          'issueId',
          'space issue comment',
          'issueId',
        );
        return {
          ...context,
          issueId: requiredIssueId,
          body: resolveSpaceCommentBody(flags, workspacePath),
          filePaths: spaceAttachmentPaths(flags),
        };
      }
      if (issueAction === 'status') {
        const requiredIssueId = requireSpacePositional(
          flags,
          issueId as string | undefined,
          'issueId',
          'space issue status',
          'issueId',
        );
        const state = rest[2] || flags.state || flags.status;
        const requiredState = requireSpacePositional(
          flags,
          state as string | undefined,
          'state',
          'space issue status',
          'state',
        );
        return {
          ...context,
          issueId: requiredIssueId,
          state: requiredState,
        };
      }
      if (issueAction === 'claim') {
        const requiredIssueId = requireSpacePositional(
          flags,
          issueId as string | undefined,
          'issueId',
          'space issue claim',
          'issueId',
        );
        return {
          ...context,
          issueId: requiredIssueId,
          deliveryId: flags.deliveryId,
        };
      }
      if (issueAction === 'attachment' && rest[1] === 'add') {
        const requiredIssueId = requireSpacePositional(
          flags,
          (rest[2] || flags.issueId) as string | undefined,
          'issueId',
          'space issue attachment add',
          'issueId',
        );
        const filePaths = spaceAttachmentPaths(flags);
        if (filePaths.length === 0) {
          return exitSpaceInputError(
            flags,
            'ATTACHMENT_REQUIRED',
            'space issue attachment add requires --file <path>.',
            'Add one or more workspace files with repeated --file flags.',
          );
        }
        return { ...context, issueId: requiredIssueId, filePaths };
      }
      if (issueAction === 'close' || issueAction === 'complete' || issueAction === 'cancel-claim') {
        const requiredIssueId = requireSpacePositional(
          flags,
          issueId as string | undefined,
          'issueId',
          `space issue ${issueAction}`,
          'issueId',
        );
        return {
          ...context,
          issueId: requiredIssueId,
          ...(issueAction === 'cancel-claim'
            ? {
                rollback: truthyCliFlag(flags.rollback),
                expectedNotificationVersion: optionalNumberFlag(flags.expectedNotificationVersion),
              }
            : {}),
          filePaths: issueAction === 'complete'
            ? spaceAttachmentPaths(flags)
            : [],
        };
      }
    }
    if (action === 'claim') {
      const claimAction = rest[0] || '';
      if (claimAction === 'local-task') {
        const claimId = requireSpacePositional(
          flags,
          (rest[1] || flags.claimId) as string | undefined,
          'claimId',
          'space claim local-task',
          'claimId',
        );
        const localTaskId = requireSpacePositional(
          flags,
          flags.localTaskId as string | undefined,
          'localTaskId',
          'space claim local-task',
          'localTaskId',
        );
        const localSessionId = requireSpacePositional(
          flags,
          (flags.localSessionId ?? process.env.HAMUNA_SESSION_ID) as string | undefined,
          'localSessionId',
          'space claim local-task',
          'localSessionId',
        );
        return {
          ...context,
          claimId,
          localTaskId,
          localSessionId,
        };
      }
    }
    if (action === 'attachment') {
      const attachmentAction = rest[0] || 'download';
      if (attachmentAction === 'download') {
        const attachmentId = requireSpacePositional(
          flags,
          (rest[1] || flags.attachmentId) as string | undefined,
          'attachmentId',
          'space attachment download',
          'attachmentId',
        );
        return {
          ...context,
          attachmentId,
          issueId: flags.issueId,
          output: flags.output,
        };
      }
      if (attachmentAction === 'add' || attachmentAction === 'inspect') {
        const filePaths = spaceAttachmentPaths(flags);
        if (filePaths.length === 0) {
          return exitSpaceInputError(
            flags,
            'ATTACHMENT_REQUIRED',
            `space attachment ${attachmentAction} requires --file <path>.`,
            'Add one or more workspace files with repeated --file flags.',
          );
        }
        return {
          ...context,
          issueId: rest[1] || flags.issueId || '',
          filePaths,
        };
      }
    }
    return {};
  }

  if (group === 'issue') {
    const workspacePath = resolveSpaceWorkspacePath(flags);
    const context = spaceCommandContext(flags, workspacePath);
    if (action === 'comment' || action === 'comments' || action === 'status') {
      return exitSpaceInputError(
        flags,
        'COMMAND_MOVED',
        `hamuna issue only reads an Issue; "${action}" is not supported by this alias.`,
        `Use hamuna space issue ${action} ... with an explicit --space <slug>.`,
      );
    }
    const positionalIssueId = action === 'list' || action === 'get' ? rest[0] : action;
    const issueId = requireSpacePositional(
      flags,
      (positionalIssueId ?? flags.issueId) as string | undefined,
      'issueId',
      'issue',
      'issueId',
    );
    return {
      ...context,
      issueId,
      commentsLimit: optionalNumberFlag(flags.commentsLimit),
      commentsCursor: flags.commentsCursor ?? flags.cursor,
    };
  }

  // MCP commands
  if (group === 'mcp') {
    if (action === 'add') {
      return {
        server: {
          id: flags.id,
          name: flags.name,
          type: flags.type || 'stdio',
          command: flags.command,
          args: flags.args,
          url: flags.url,
          env: parseEnvFlags(flags.env as string[] | undefined),
          headers: parseEnvFlags(flags.headers as string[] | undefined),
          description: flags.description,
        },
        dryRun: flags.dryRun,
      };
    }
    if (action === 'remove' || action === 'enable' || action === 'disable' || action === 'test') {
      return { id: rest[0] || flags.id, scope: flags.scope };
    }
    if (action === 'show') {
      return { id: requirePositional(rest[0] ?? (flags.id as string | undefined), 'mcp-id', 'mcp show', 'id') };
    }
    if (action === 'oauth') {
      const oauthAction = rest[0] || 'status'; // discover | start | status | revoke
      const serverId = rest[1] || (flags.id as string);
      if (!serverId) return { id: undefined }; // will trigger missing field error
      if (oauthAction === 'start') {
        return {
          id: serverId,
          clientId: flags.clientId,
          clientSecret: flags.clientSecret,
          scopes: flags.scopes,
          callbackPort: flags.callbackPort ? Number(flags.callbackPort) : undefined,
        };
      }
      return { id: serverId };
    }
    if (action === 'env') {
      const serverId = rest[0];
      const subAction = rest[1]; // set | get | delete
      const envPairs = rest.slice(2);
      // For 'delete', bare keys (no =value) are valid — convert to KEY=1 for parseEnvFlags
      const envInput = subAction === 'delete'
        ? envPairs.map(k => k.includes('=') ? k : `${k}=`)
        : envPairs;
      return {
        id: serverId,
        action: subAction,
        env: parseEnvFlags(envInput.length > 0 ? envInput : flags.env as string[] | undefined),
      };
    }
    return {};
  }

  // Model commands
  if (group === 'model') {
    if (action === 'set-key') return { id: rest[0] || flags.id, apiKey: rest[1] || flags.apiKey };
    if (action === 'verify') return { id: rest[0] || flags.id, model: flags.model };
    if (action === 'set-default') return { id: rest[0] || flags.id };
    if (action === 'add') {
      // Structure the provider object from flags
      const provider: Record<string, unknown> = {
        id: flags.id,
        name: flags.name,
        baseUrl: flags.baseUrl,
        models: flags.models,           // array (repeatable)
        modelNames: flags.modelNames,   // array (repeatable)
        modelSeries: flags.modelSeries,
        primaryModel: flags.primaryModel,
        authType: flags.authType,
        apiProtocol: flags.protocol,    // --protocol maps to apiProtocol
        upstreamFormat: flags.upstreamFormat,
        maxOutputTokens: flags.maxOutputTokens,
        vendor: flags.vendor,
        websiteUrl: flags.websiteUrl,
        timeout: flags.timeout,
        disableNonessential: flags.disableNonessential,
      };
      // Build aliases from --aliases sonnet=model-id,opus=model-id
      if (typeof flags.aliases === 'string') {
        const aliases: Record<string, string> = {};
        for (const pair of (flags.aliases as string).split(',')) {
          const [k, v] = pair.split('=');
          if (k && v) aliases[k.trim()] = v.trim();
        }
        provider.aliases = aliases;
      }
      return { provider, dryRun: flags.dryRun };
    }
    if (action === 'remove') return { id: rest[0] || flags.id };
    return {};
  }

  // Agent commands
  if (group === 'agent') {
    if (action === 'list') {
      if (flags.archived && flags.active) {
        throw new Error('agent list accepts only one lifecycle filter: use --active or --archived, not both.');
      }
      return {
        lifecycle: flags.archived ? 'archived' : flags.active ? 'active' : 'all',
      };
    }
    if (action === 'enable' || action === 'disable' || action === 'archive' || action === 'unarchive') return { id: rest[0] || flags.id };
    if (action === 'show') return { id: requirePositional(rest[0] ?? (flags.id as string | undefined), 'agent-id', 'agent show', 'id') };
    if (action === 'set') return { id: rest[0], key: rest[1], value: tryParseJson(rest[2]) };
    if (action === 'channel') {
      const channelAction = rest[0] || 'list'; // list | add | remove
      if (channelAction === 'list') return { agentId: rest[1] || flags.agentId };
      if (channelAction === 'add') return { agentId: rest[1] || flags.agentId, channel: stripGlobalFlags(flags) };
      if (channelAction === 'remove') return { agentId: rest[1], channelId: rest[2] };
      return { agentId: rest[1] };
    }
    return {};
  }

  // Runtime discovery commands (v0.1.69+): `hamuna runtime list|describe`
  // Pure query endpoints — no body mutation — meant to be consulted BEFORE
  // choosing values for `task create-direct --runtime/--model/...`.
  if (group === 'runtime') {
    if (action === 'list') return {};
    if (action === 'describe') return { runtime: requirePositional(rest[0] ?? (flags.runtime as string | undefined), 'runtime', 'runtime describe', 'runtime') };
    if (action === 'diagnose') return {
      runtime: requirePositional(rest[0] ?? (flags.runtime as string | undefined), 'runtime', 'runtime diagnose', 'runtime'),
      workspacePath: flags.workspacePath,
    };
    return {};
  }
  // Sugar form: `hamuna diagnose runtime <type>` (issue #194).
  if (group === 'diagnose' && action === 'runtime') {
    return {
      runtime: requirePositional(rest[0] ?? (flags.runtime as string | undefined), 'runtime', 'diagnose runtime', 'runtime'),
      workspacePath: flags.workspacePath,
    };
  }

  // Cron commands
  if (group === 'cron') {
    if (action === 'add') {
      // Resolve prompt: --prompt-file (industry standard for long text, avoids
      // shell escape hell for multiline / quoted / backtick content) takes
      // precedence over --prompt when both are set. `--message` is accepted
      // as an alias because the internal wire field is `message` and users
      // naturally reach for it (see issue #101). --prompt wins when both set.
      let promptText = (flags.prompt as string | undefined) ?? (flags.message as string | undefined);
      if (flags.promptFile && typeof flags.promptFile === 'string') {
        try {
          // Lazy load — keep CLI startup fast for non-cron commands.
          const fs = require('fs') as typeof import('fs');
          // Size guard: 1 MB is already pathologically large for a cron prompt
          // (~250k English words). Refuse /dev/zero, runaway files, binaries
          // disguised as text, etc., with a clear error instead of blocking
          // the CLI or flooding Admin API.
          const MAX_PROMPT_BYTES = 1024 * 1024;
          const stat = fs.statSync(flags.promptFile);
          if (stat.size > MAX_PROMPT_BYTES) {
            console.error(`Error: --prompt-file "${flags.promptFile}" is ${stat.size} bytes, exceeds ${MAX_PROMPT_BYTES} (1 MB) limit`);
            process.exit(1);
          }
          const raw = fs.readFileSync(flags.promptFile, 'utf-8');
          // NUL-byte guard: a prompt with embedded NULs is almost certainly a
          // binary file being passed in by mistake, and most downstream JSON
          // serialisation / log processing chokes on them. Refuse explicitly.
          if (raw.includes('\0')) {
            console.error(`Error: --prompt-file "${flags.promptFile}" contains NUL bytes (is this a binary file?)`);
            process.exit(1);
          }
          promptText = raw;
        } catch (err) {
          console.error(`Error: failed to read --prompt-file "${flags.promptFile}": ${err instanceof Error ? err.message : String(err)}`);
          // exit(1) matches the existing CLI convention: 1 = business error,
          // 3 = can't connect to Sidecar. Anything CLI-local falls under 1.
          process.exit(1);
        }
      }
      return {
        name: flags.name,
        message: promptText,
        workspacePath: flags.workspace,
        schedule: normalizeScheduleFlag(flags.schedule, { fillMissingCronTimezone: true }),
        intervalMinutes: flags.every ? Number(flags.every) : undefined,
        // Forward --dry-run so the admin handler can return a preview
        // instead of writing to the cron store. Issue #149.
        dryRun: flags.dryRun,
      };
    }
    if (action === 'exit') {
      return { reason: flags.reason || rest[0] };
    }
    if (action === 'readme') {
      return {}; // no body
    }
    if (action === 'start' || action === 'stop' || action === 'remove' || action === 'run-now') {
      return { taskId: rest[0] || flags.id };
    }
    if (action === 'update') {
      // Map CLI flags to Rust field names expected by update_task_fields
      const patch: Record<string, unknown> = {};
      if (flags.name !== undefined) patch.name = flags.name;
      // Accept --message as an alias for --prompt (mirrors `cron add`).
      // --prompt wins when both are set.
      const updatePrompt = (flags.prompt as string | undefined) ?? (flags.message as string | undefined);
      if (updatePrompt !== undefined) patch.prompt = updatePrompt;
      if (flags.schedule !== undefined) patch.schedule = normalizeScheduleFlag(flags.schedule);
      if (flags.every !== undefined) patch.intervalMinutes = Number(flags.every);
      if (flags.model !== undefined) patch.model = flags.model;
      if (flags.permissionMode !== undefined) patch.permissionMode = flags.permissionMode;
      return { taskId: rest[0] || flags.id, patch };
    }
    if (action === 'runs') {
      return { taskId: rest[0] || flags.id, limit: flags.limit ? Number(flags.limit) : undefined };
    }
    if (action === 'list' || action === 'status') {
      return { workspacePath: flags.workspace };
    }
    return {};
  }

  // IM runtime commands — session-scoped, only work inside an IM Bot session
  if (group === 'im') {
    if (action === 'send-media') {
      return {
        filePath: firstFlagValue(flags.file) ?? rest[0],
        caption: flags.caption,
      };
    }
    if (action === 'wake') {
      return { text: flags.text || rest[0] };
    }
    if (action === 'channels') {
      return {};
    }
    if (action === 'readme') {
      return {};
    }
    return {};
  }

  // Generative UI widget readme. Accept any of:
  //   hamuna widget                         → action='list',    rest=[]           → modules=[]
  //   hamuna widget readme                  → action='readme',  rest=[]           → modules=[]
  //   hamuna widget readme chart            → action='readme',  rest=['chart']    → modules=['chart']
  //   hamuna widget readme chart interactive → rest=['chart','interactive']       → modules=['chart','interactive']
  //   hamuna widget chart                   → action='chart',   rest=[]           → modules=['chart']
  //   hamuna widget chart interactive       → action='chart',   rest=['interactive'] → modules=['chart','interactive']
  // Modules = positional args AFTER `widget`, minus any leading `readme`/`list` keyword.
  if (group === 'widget') {
    const candidates = [action, ...rest].filter(Boolean);
    const modules = candidates[0] === 'readme' || candidates[0] === 'list'
      ? candidates.slice(1)
      : candidates;
    return { modules };
  }

  // Plugin commands
  if (group === 'plugin') {
    if (action === 'install') return { npmSpec: rest[0] || flags.npmSpec };
    if (action === 'remove') return { pluginId: rest[0] || flags.pluginId };
    return {};
  }

  // Claude Plugin commands (PRD 0.2.17). Separate group from the OpenClaw
  // channel-plugin `plugin` above — different concept, different storage.
  if (group === 'cc-plugin') {
    if (action === 'install') {
      return {
        sourceUrl: rest[0] || flags.sourceUrl || flags.url,
      };
    }
    if (action === 'uninstall') {
      return {
        // Allow either positional name or full id via flag
        id: flags.id,
        name: rest[0],
        purgeData: !!flags.purgeData,
      };
    }
    if (action === 'enable' || action === 'disable') {
      return { id: flags.id, name: rest[0] };
    }
    if (action === 'show') {
      return { id: rest[0] || flags.id };
    }
    if (action === 'list') {
      return {};
    }
    return {};
  }

  // Skill commands
  if (group === 'skill') {
    if (action === 'add') {
      return {
        url: rest[0] || flags.url,
        scope: (flags.scope as string) || 'user',
        plugin: flags.plugin,
        skill: flags.skill,
        force: !!flags.force,
        dryRun: !!flags.dryRun,
      };
    }
    if (action === 'remove' || action === 'info' || action === 'enable' || action === 'disable') {
      return { name: rest[0] || flags.name, scope: (flags.scope as string) || 'user' };
    }
    if (action === 'list' || action === 'sync') {
      return {};
    }
    return {};
  }

  // Config commands
  if (group === 'config') {
    if (action === 'get') return { key: rest[0] || flags.key };
    if (action === 'set') return { key: rest[0] || flags.key, value: tryParseJson(rest[1] ?? String(flags.value ?? '')), dryRun: flags.dryRun };
    return {};
  }

  // video-canvas: status / token / credits 无参数；models 带 kind；select-model 带
  // kind + key（`--key ''` 或省略即回落到平台默认）。
  if (group === 'video-canvas' || group === 'vc') {
    const vcAction = action || 'status';
    if (vcAction === 'models') return { kind: flags.kind ?? 'video' };
    if (vcAction === 'select-model' || vcAction === 'model') {
      // `--key ''` 和省略都表示「回平台默认」：空串在这里必须收成 null ——
      // 原样传下去，配置里会落一个空字符串，`getSelectedModel` 读出来是空、
      // Agent 那边看着像「没选」，但配置里留着一个会被人当真的值。
      return { kind: flags.kind ?? 'video', key: !flags.key ? null : String(flags.key) };
    }
    // connect 必须有 baseUrl —— 设置页填的那个站点根。缺了在 handler 里报，
    // 不在 CLI 里猜默认端口（用户自建实例的端口是任意的）。
    if (vcAction === 'connect') return { baseUrl: flags.baseUrl ?? rest[0] ?? '' };
    return {};
  }

  // Task Center (v0.1.69) — covers all `hamuna task <action>` subcommands.
  //
  // The `actor` / `source` trust fields are NOT settable via the CLI; the
  // admin-api handler derives them from the calling process environment
  // (HAMUNA_PORT present → agent subprocess; otherwise user terminal).
  if (group === 'task') {
    if (action === 'list') {
      return {
        workspaceId: flags.workspaceId,
        status: flags.status,
        tag: firstFlagValue(flags.tag),
        includeDeleted: flags.includeDeleted,
      };
    }
    if (action === 'get') return { id: requirePositional(rest[0] ?? (flags.id as string | undefined), 'task-id', 'task get', 'id') };
    if (action === 'update-status') {
      return {
        id: rest[0],
        status: rest[1],
        message: flags.message,
      };
    }
    if (action === 'append-session') {
      return { id: rest[0], sessionId: rest[1] || flags.sessionId };
    }
    if (action === 'archive') return { id: rest[0], message: flags.message };
    // `remove` is the cron-side vocabulary for the same operation; before this
    // alias the CLI accepted `task remove` and forwarded to a non-existent
    // /api/admin/task/remove route, leaving the user with an opaque "Unknown
    // admin route" error (issue #205 gap #4). Accept both so AI / users who
    // generalized from `cron remove` don't hit a dead end.
    if (action === 'delete' || action === 'remove') return { id: rest[0] };
    if (action === 'create-direct') {
      assertStringFlag(flags.name, 'name');
      // Resolve task.md body: `--taskMdFile` (industry-standard for long
      // text — avoids shell-escape hell for multi-line / backtick / quoted
      // markdown) takes precedence over `--taskMdContent` when both are
      // set. Mirrors the `cron add --prompt-file` pattern above.
      const taskMdContent = resolveTaskMdContent(flags);
      const executionMode = (flags.executionMode as string | undefined) ?? 'once';
      maybeWarnRecurringWithoutInterval(executionMode, flags);
      const cronExpression = typeof flags.cronExpression === 'string' ? flags.cronExpression : undefined;
      const cronTimezone = typeof flags.cronTimezone === 'string'
        ? flags.cronTimezone
        : (executionMode === 'recurring' && cronExpression?.trim() ? resolveLocalTimezone() : undefined);
      return {
        name: rest[0] || flags.name,
        executor: flags.executor ?? 'agent',
        description: flags.description,
        workspaceId: flags.workspaceId,
        workspacePath: flags.workspacePath,
        taskMdContent,
        executionMode,
        runMode: flags.runMode,
        sourceThoughtId: flags.sourceThoughtId,
        tags: typeof flags.tags === 'string'
          ? (flags.tags as string).split(',').map(s => s.trim()).filter(Boolean)
          : undefined,
        // Scheduling-detail fields the Rust TaskCreateDirectInput already
        // accepts. Before issue #205 only the create-from-alignment path
        // (which inherits them from the alignment session) could populate
        // these; the CLI parser dropped them on create-direct, forcing every
        // recurring task to default to 60 min and every cron / dispatchAt
        // schedule to be set via GUI afterward.
        intervalMinutes: parseIntervalMinutesFlag(flags.intervalMinutes),
        cronExpression,
        cronTimezone,
        dispatchAt: parseDispatchAtFlag(flags.dispatchAt),
        notification: buildNotificationFromFlags(flags),
        // Per-task runtime overrides. Admin-api validates these before
        // forwarding to Rust — if the caller mistypes a value, they get a
        // recovery hint pointing to `runtime list` / `runtime describe`.
        runtime: flags.runtime,
        model: flags.model,
        permissionMode: flags.permissionMode,
        runtimeConfig: parseRuntimeConfigFlag(flags.runtimeConfig),
        mcpEnabledServers: parseMcpEnabledServersFlag(flags.mcpEnabledServers),
      };
    }
    if (action === 'create-attached') {
      assertStringFlag(flags.name, 'name');
      const currentSessionId =
        typeof flags.currentSessionId === 'string' && flags.currentSessionId.trim()
          ? flags.currentSessionId.trim()
          : process.env.HAMUNA_SESSION_ID;
      if (!currentSessionId) {
        console.error('Error: task create-attached requires HAMUNA_SESSION_ID. Run it from inside a HamunaAgent AI session.');
        process.exit(2);
      }
      const source = (flags.source as string | undefined) ?? 'space-issue';
      if (source !== 'space-issue') {
        console.error(`Error: task create-attached --source currently supports only "space-issue" (got "${source}")`);
        process.exit(2);
      }
      const workspaceId = requireNonEmptyStringFlag(
        flags.workspaceId,
        'workspaceId',
        'task create-attached',
      );
      const workspacePath = requireNonEmptyStringFlag(
        flags.workspacePath,
        'workspacePath',
        'task create-attached',
      );
      const sourceIssueId = requireNonEmptyStringFlag(
        flags.sourceIssueId,
        'sourceIssueId',
        'task create-attached',
      );
      const taskMdContent = resolveTaskMdContent(flags);
      if (typeof taskMdContent !== 'string' || !taskMdContent.trim()) {
        console.error('Error: task create-attached requires --taskMdFile, --taskMdContentFile, or --taskMdContent');
        process.exit(2);
      }
      return {
        name: rest[0] || flags.name,
        executor: flags.executor ?? 'agent',
        description: flags.description,
        workspaceId,
        workspacePath,
        taskMdContent,
        currentSessionId,
        source,
        sourceSpaceId: flags.sourceSpaceId,
        sourceIssueId,
        sourceClaimId: flags.sourceClaimId,
        sourceDeliveryId: flags.sourceDeliveryId,
        tags: typeof flags.tags === 'string'
          ? (flags.tags as string).split(',').map(s => s.trim()).filter(Boolean)
          : undefined,
        notification: buildNotificationFromFlags(flags),
      };
    }
    if (action === 'update') {
      // Patch shape mirrors `create-direct`: the same flag set, but every
      // field is optional. Rust `TaskUpdateInput` treats `None` as
      // "leave unchanged" except for the explicit clear-override flags
      // (`clearProviderOverride` / `clearRuntimeOverride` /
      // `clearMcpOverride`), which the CLI
      // exposes for the AI's "reset to follow Agent" intent.
      const id = requirePositional(rest[0] ?? (flags.id as string | undefined), 'task-id', 'task update', 'id');
      // `--taskMdFile` / `--taskMdContent` map to TaskUpdateInput.prompt
      // (Rust writes the body to task.md atomically under the row's write
      // lock). Reuse the create-side helper so size / NUL / file-not-found
      // errors stay consistent.
      const promptFromTaskMd =
        flags.taskMdFile !== undefined || flags.taskMdContent !== undefined
          ? resolveTaskMdContent(flags)
          : undefined;
      const executionMode = flags.executionMode as string | undefined;
      if (executionMode) maybeWarnRecurringWithoutInterval(executionMode, flags);
      const body: Record<string, unknown> = { id };
      if (flags.name !== undefined) body.name = flags.name;
      if (flags.executor !== undefined) body.executor = flags.executor;
      if (flags.description !== undefined) body.description = flags.description;
      if (executionMode !== undefined) body.executionMode = executionMode;
      if (flags.runMode !== undefined) body.runMode = flags.runMode;
      if (flags.intervalMinutes !== undefined) body.intervalMinutes = parseIntervalMinutesFlag(flags.intervalMinutes);
      if (flags.cronExpression !== undefined) body.cronExpression = flags.cronExpression;
      if (flags.cronTimezone !== undefined) body.cronTimezone = flags.cronTimezone;
      if (flags.dispatchAt !== undefined) body.dispatchAt = parseDispatchAtFlag(flags.dispatchAt);
      if (flags.model !== undefined) body.model = flags.model;
      if (flags.providerId !== undefined) body.providerId = flags.providerId;
      if (flags.clearProviderOverride) body.clearProviderOverride = true;
      if (flags.permissionMode !== undefined) body.permissionMode = flags.permissionMode;
      if (flags.runtime !== undefined) body.runtime = flags.runtime;
      if (flags.runtimeConfig !== undefined) body.runtimeConfig = parseRuntimeConfigFlag(flags.runtimeConfig);
      if (flags.clearRuntimeOverride) body.clearRuntimeOverride = true;
      if (flags.mcpEnabledServers !== undefined) body.mcpEnabledServers = parseMcpEnabledServersFlag(flags.mcpEnabledServers);
      if (flags.clearMcpOverride) body.clearMcpOverride = true;
      if (typeof flags.tags === 'string') {
        body.tags = (flags.tags as string).split(',').map(s => s.trim()).filter(Boolean);
      }
      const notification = buildNotificationFromFlags(flags);
      // CLI merges with existing notification before sending — see the
      // notification-merge block in main() so partial patches like
      // `--notificationDesktop false` don't clobber `botChannelId`.
      if (notification !== undefined) body.notification = notification;
      if (promptFromTaskMd !== undefined) body.prompt = promptFromTaskMd;
      return body;
    }
    if (action === 'create-from-alignment') {
      // First positional MUST be the alignmentSessionId. Use --name for the
      // task title (to avoid ambiguity when the user writes a task name that
      // happens to parse as a sessionId). An empty alignmentSessionId will be
      // rejected by the Rust layer's `validate_safe_id`.
      assertStringFlag(flags.name, 'name');
      return {
        name: flags.name,
        executor: flags.executor ?? 'agent',
        description: flags.description,
        workspaceId: flags.workspaceId,
        workspacePath: flags.workspacePath,
        alignmentSessionId: flags.alignmentSessionId ?? rest[0],
        executionMode: flags.executionMode ?? 'once',
        runMode: flags.runMode,
        sourceThoughtId: flags.sourceThoughtId,
        tags: typeof flags.tags === 'string'
          ? (flags.tags as string).split(',').map(s => s.trim()).filter(Boolean)
          : undefined,
        // Identical override contract to create-direct above — keep these two
        // in lockstep.
        runtime: flags.runtime,
        model: flags.model,
        permissionMode: flags.permissionMode,
        runtimeConfig: parseRuntimeConfigFlag(flags.runtimeConfig),
        mcpEnabledServers: parseMcpEnabledServersFlag(flags.mcpEnabledServers),
      };
    }
    if (action === 'run' || action === 'rerun') {
      return { id: rest[0] || flags.id };
    }
    return {};
  }

  // Thought (v0.1.69) — `hamuna thought <list|create>`
  if (group === 'thought') {
    if (action === 'list') {
      return {
        tag: firstFlagValue(flags.tag),
        query: flags.query,
        limit: flags.limit ? Number(flags.limit) : undefined,
      };
    }
    if (action === 'create') {
      // Issue #149: on Windows the AI-emitted `hamuna thought create '<text>'`
      // sometimes loses the positional argument (root cause not reproducible
      // from macOS — likely a shell-quoting interaction in
      // git-bash → cmd.exe → node argv). The result was a silent
      // `{ content: undefined }` → JSON.stringify drops the field → Rust 422
      // "missing field `content`". Two layers of defense added here:
      //   1. `--content-file <path>` reads the body from a file on disk —
      //      bypasses every shell quoting issue, mirrors `cron add`'s
      //      `--prompt-file` (which exists for the exact same reason).
      //   2. Reject empty content at the CLI boundary with an actionable
      //      error pointing at --content-file, so the AI can self-recover
      //      on retry instead of routing through an opaque server 422.
      let contentText: string | undefined =
        (typeof flags.content === 'string' ? flags.content : undefined) ?? rest.join(' ');
      if (flags.contentFile && typeof flags.contentFile === 'string') {
        try {
          // Lazy-require keeps cold path short for non-thought commands.
          const fs = require('fs') as typeof import('fs');
          const MAX_BYTES = 1024 * 1024; // 1 MB — pathological for a thought
          const stat = fs.statSync(flags.contentFile);
          if (stat.size > MAX_BYTES) {
            console.error(`Error: --content-file "${flags.contentFile}" is ${stat.size} bytes, exceeds ${MAX_BYTES} (1 MB) limit`);
            process.exit(1);
          }
          const raw = fs.readFileSync(flags.contentFile, 'utf-8');
          if (raw.includes('\0')) {
            console.error(`Error: --content-file "${flags.contentFile}" contains NUL bytes (is this a binary file?)`);
            process.exit(1);
          }
          contentText = raw;
        } catch (err) {
          console.error(`Error: failed to read --content-file "${flags.contentFile}": ${err instanceof Error ? err.message : String(err)}`);
          process.exit(1);
        }
      }
      const trimmed = contentText?.trim() ?? '';
      if (!trimmed) {
        console.error('Error: thought create requires a non-empty content. Pass it as a positional arg, --content "<text>", or --content-file <path>.');
        console.error('  → Tip: shells with quirky quoting (Windows / pwsh) drop quoted args sometimes — write the text to a file and pass --content-file.');
        process.exit(1);
      }
      return { content: trimmed };
    }
    if (action === 'readme') return {}; // graceful no-op surfaced via admin-api
    return {};
  }

  // ===== Session events (PRD 0.2.37) — `hamuna session send/watch` =====
  if (group === 'session') {
    if (action === 'send') {
      // Positional: <sessionId>
      // Flags: -p / --prompt | --prompt-file (mutually exclusive), --no-reply
      const toSessionId = requirePositional(
        rest[0] ?? (flags.toSessionId as string | undefined) ?? (flags.to as string | undefined),
        'sessionId',
        'session send',
        'toSessionId',
      );

      // -p (short) is now mapped to --prompt by parseArgs shortFlagAliases.
      let promptText = flags.prompt as string | undefined;
      const MAX_PROMPT_BYTES = 4 * 1024;

      if (flags.promptFile && typeof flags.promptFile === 'string') {
        if (promptText !== undefined) {
          console.error('Error: --prompt-file and -p/--prompt are mutually exclusive');
          process.exit(3);
        }
        try {
          const fs = require('fs') as typeof import('fs');
          const MAX_FILE_BYTES = 1024 * 1024; // 1 MB safety cap (mirror cron add)
          const stat = fs.statSync(flags.promptFile);
          if (stat.size > MAX_FILE_BYTES) {
            console.error(`Error: --prompt-file "${flags.promptFile}" is ${stat.size} bytes, exceeds ${MAX_FILE_BYTES} (1 MB) limit`);
            process.exit(1);
          }
          const raw = fs.readFileSync(flags.promptFile, 'utf-8');
          if (raw.includes('\0')) {
            console.error(`Error: --prompt-file "${flags.promptFile}" contains NUL bytes (is this a binary file?)`);
            process.exit(1);
          }
          promptText = raw;
        } catch (err) {
          console.error(`Error: failed to read --prompt-file "${flags.promptFile}": ${err instanceof Error ? err.message : String(err)}`);
          process.exit(1);
        }
      }

      if (!promptText || promptText.length === 0) {
        console.error('Error: session send requires --prompt "<text>" or --prompt-file <path>');
        console.error('  → Tip: see `hamuna session send --help` for usage examples');
        process.exit(3);
      }

      // Fail-fast guard: inline -p with newlines or >4KB will be truncated on
      // Windows by cmd.exe (\\n treated as command boundary). Always require
      // --prompt-file for those cases — uniform behavior across platforms,
      // forces good habits. Exit 3 = arg validation error.
      if (!flags.promptFile) {
        if (promptText.includes('\n')) {
          console.error('Error: -p / --prompt content contains newlines (\\n) — Windows cmd.exe truncates flags after \\n,');
          console.error('       which would drop subsequent flags. Write the content to a file and use --prompt-file instead:');
          console.error('         hamuna session send <sid> --prompt-file <path>');
          process.exit(3);
        }
        if (promptText.length > MAX_PROMPT_BYTES) {
          console.error(`Error: -p / --prompt content is ${promptText.length} bytes, exceeds ${MAX_PROMPT_BYTES} (4 KB) limit.`);
          console.error('       Write the content to a file and use --prompt-file instead:');
          console.error('         hamuna session send <sid> --prompt-file <path>');
          process.exit(3);
        }
      }

      return {
        toSessionId,
        prompt: promptText,
        replyBack: !flags.noReply,
      };
    }
    if (action === 'watch') {
      const targetSessionId = requirePositional(
        rest[0] ?? (flags.targetSessionId as string | undefined) ?? (flags.to as string | undefined),
        'sessionId',
        'session watch',
        'targetSessionId',
      );
      const unsupportedFlag = ['prompt', 'promptFile', 'then', 'thenFile', 'thenPrompt', 'thenPromptFile']
        .find((key) => flags[key] !== undefined);
      if (unsupportedFlag) {
        console.error('Error: session watch does not accept prompt/then flags. Use `hamuna session send` to ask the target session to do new work.');
        process.exit(3);
      }
      if (rest.length > 1) {
        console.error('Error: session watch accepts exactly one <sessionId> argument.');
        process.exit(3);
      }
      return { targetSessionId };
    }
    return {};
  }

  return flags;
}

/** Parse KEY=VALUE pairs from --env flags */
function parseEnvFlags(envPairs: string[] | undefined): Record<string, string> | undefined {
  if (!envPairs || envPairs.length === 0) return undefined;
  const result: Record<string, string> = {};
  for (const pair of envPairs) {
    const eqIdx = pair.indexOf('=');
    if (eqIdx > 0) {
      result[pair.slice(0, eqIdx)] = pair.slice(eqIdx + 1);
    }
  }
  return Object.keys(result).length > 0 ? result : undefined;
}

/** Strip CLI-global flags that should not be persisted into config data */
function stripGlobalFlags(flags: Record<string, unknown>): Record<string, unknown> {
  const globalKeys = new Set(['json', 'dryRun', 'help', 'port', 'workspacePath']);
  const result: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(flags)) {
    if (!globalKeys.has(k)) result[k] = v;
  }
  return result;
}

/** Try to parse a string as JSON, otherwise return as-is */
function tryParseJson(value: string | undefined): unknown {
  if (value === undefined) return undefined;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

/**
 * Normalize `--schedule` into a CronSchedule object.
 *
 * Accepted forms:
 *   - Cron expression string (legacy, most common):
 *       --schedule "*\/30 * * * *"
 *     → { kind: 'cron', expr: "*\/30 * * * *" }
 *
 *   - JSON object matching CronSchedule (the internal wire shape):
 *       --schedule '{"kind":"at","at":"2026-04-23T09:10:00+08:00"}'
 *       --schedule '{"kind":"every","minutes":30}'
 *       --schedule '{"kind":"cron","expr":"0 9 * * *","tz":"Asia/Shanghai"}'
 *     → parsed object, passed through as-is
 *
 * Fails hard (exit 2) on a malformed JSON-looking input so callers get a
 * clear rejection at the CLI boundary rather than an opaque axum
 * deserialize error three hops away. We detect "looks like JSON" by the
 * leading `{` — a real cron expression never starts with that.
 */
export function normalizeScheduleFlag(
  raw: unknown,
  options: { fillMissingCronTimezone?: boolean; defaultTimezone?: string } = {},
): Record<string, unknown> | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  const defaultTimezone = options.defaultTimezone ?? resolveLocalTimezone();
  const withDefaultCronTimezone = (obj: Record<string, unknown>): Record<string, unknown> => {
    if (!options.fillMissingCronTimezone || obj.kind !== 'cron') return obj;
    const tz = typeof obj.tz === 'string' ? obj.tz.trim() : '';
    return tz ? obj : { ...obj, tz: defaultTimezone };
  };
  if (typeof raw !== 'string') {
    console.error('Error: --schedule must be a cron expression string or a JSON object (e.g. \'{"kind":"at","at":"2026-04-23T09:10:00+08:00"}\')');
    process.exit(2);
  }
  const trimmed = raw.trim();
  if (trimmed.startsWith('{')) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`Error: --schedule looks like JSON but failed to parse: ${msg}`);
      console.error('  Expected shapes: {"kind":"at","at":"<ISO>"} | {"kind":"every","minutes":<n>} | {"kind":"cron","expr":"<expr>"[,"tz":"<tz>"]}');
      process.exit(2);
    }
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      console.error('Error: --schedule JSON must be an object with a "kind" field');
      process.exit(2);
    }
    const obj = parsed as Record<string, unknown>;
    const kind = obj.kind;
    if (kind === 'loop') {
      console.error('Error: Cron Loop has retired. Use Goal Mode instead:');
      console.error('  hamuna goal create --objective-file <path>');
      process.exit(2);
    }
    if (kind !== 'at' && kind !== 'every' && kind !== 'cron') {
      console.error(`Error: --schedule JSON has invalid "kind": ${JSON.stringify(kind)} (expected one of: at, every, cron)`);
      process.exit(2);
    }
    // Per-kind required-field validation so missing fields fail at the CLI
    // boundary with a clear message instead of turning into a cryptic Rust
    // deserialize error "Failed to parse JSON" downstream.
    if (kind === 'at' && typeof obj.at !== 'string') {
      console.error('Error: --schedule {"kind":"at"} requires string field "at" (ISO-8601, e.g. "2026-04-23T09:10:00+08:00")');
      process.exit(2);
    }
    if (kind === 'every') {
      if (typeof obj.minutes !== 'number' || !Number.isFinite(obj.minutes)) {
        console.error('Error: --schedule {"kind":"every"} requires numeric field "minutes" (>= 5)');
        process.exit(2);
      }
      if (!Number.isInteger(obj.minutes) || obj.minutes < 5) {
        // Match Rust's `interval_minutes.max(5)` contract — Rust silently clamps
        // but that's a surprise; reject up front for clarity.
        console.error(`Error: --schedule {"kind":"every"}.minutes must be an integer >= 5 (got ${obj.minutes})`);
        process.exit(2);
      }
      if (obj.startAt !== undefined && typeof obj.startAt !== 'string') {
        console.error('Error: --schedule {"kind":"every"}.startAt must be a string (ISO-8601) when provided');
        process.exit(2);
      }
    }
    if (kind === 'cron') {
      if (typeof obj.expr !== 'string') {
        console.error('Error: --schedule {"kind":"cron"} requires string field "expr" (e.g. "0 9 * * *")');
        process.exit(2);
      }
      if (obj.tz !== undefined && obj.tz !== null && typeof obj.tz !== 'string') {
        console.error('Error: --schedule {"kind":"cron"}.tz must be a string (IANA tz name) when provided');
        process.exit(2);
      }
    }
    return withDefaultCronTimezone(obj);
  }
  // Non-JSON input → treat as a standard cron expression.
  return withDefaultCronTimezone({ kind: 'cron', expr: trimmed });
}

/** Hard cap for `--taskMdContent` (inline string). Mirrors the `--taskMdFile`
 *  1 MB cap so neither ingress path can ship a pathologically large body
 *  through to Rust, where it would bloat `.task/<id>/task.md` without bound. */
const TASK_MD_MAX_BYTES = 1024 * 1024;

/**
 * Resolve `task create-direct --taskMdFile` / `--taskMdContentFile` /
 * `--taskMdContent` into a
 * single `taskMdContent` string.
 *
 * Precedence (both flags set → `--taskMdFile` wins):
 *   1. `--taskMdFile <path>` or `--taskMdContentFile <path>` — read the file (size + NUL guarded).
 *      Chosen as primary because inline markdown on the shell is hostile to
 *      backticks, quotes, and newlines.
 *   2. `--taskMdContent <string>` — raw inline content (size-guarded).
 *
 * Earlier revisions silently joined trailing positional args as a "legacy"
 * fallback — that was undocumented surface area and a fat-fingered positional
 * could silently become task body. Removed after cross-review (v0.1.69).
 */
function resolveTaskMdContent(
  flags: Record<string, unknown>,
  workspacePath?: string,
  structuredExit?: (error: AgentCliError, exitCode: number) => never,
): string | undefined {
  const fail = (error: AgentCliError, exitCode: number): never => {
    if (structuredExit) return structuredExit(error, exitCode);
    console.error(`Error: ${error.error}`);
    if (error.suggestion) console.error(`Suggestion: ${error.suggestion}`);
    process.exit(exitCode);
  };
  const filePath = flags.taskMdFile ?? flags.taskMdContentFile;
  if (filePath !== undefined && filePath !== '') {
    if (typeof filePath !== 'string') {
      return fail({
        code: 'TASK_CONTENT_FILE_INVALID',
        error: '--taskMdFile/--taskMdContentFile requires a file path string.',
        suggestion: 'Pass a regular text file path inside the current workspace.',
      }, 2);
    }
    try {
      if (workspacePath) {
        return readWorkspaceTextFile(filePath, workspacePath);
      }
      // Lazy require — same pattern as the cron `--prompt-file` reader
      // (keeps startup fast for commands that don't need fs).
      const fs = require('fs') as typeof import('fs');
      const stat = fs.statSync(filePath);
      if (stat.size > TASK_MD_MAX_BYTES) {
        return fail({
          code: 'TASK_CONTENT_TOO_LARGE',
          error: `--taskMdFile "${filePath}" is ${stat.size} bytes and exceeds the ${TASK_MD_MAX_BYTES} byte limit.`,
          suggestion: 'Reduce the Task markdown to 1 MB or less, then retry.',
        }, 1);
      }
      const raw = fs.readFileSync(filePath, 'utf-8');
      if (raw.includes('\0')) {
        return fail({
          code: 'TASK_CONTENT_FILE_INVALID',
          error: `--taskMdFile "${filePath}" contains NUL bytes and is not valid Task markdown.`,
          suggestion: 'Choose a UTF-8 text file, then retry.',
        }, 1);
      }
      return raw;
    } catch (err) {
      return fail({
        code: 'TASK_CONTENT_FILE_INVALID',
        error: `Failed to read --taskMdFile "${filePath}": ${err instanceof Error ? err.message : String(err)}.`,
        suggestion: 'Choose a regular, non-symlink text file inside the current workspace.',
      }, 1);
    }
  }
  const contentFlag = flags.taskMdContent;
  if (typeof contentFlag === 'string' && contentFlag !== '') {
    // Byte-length cap — a 1 MB inline arg on the shell is almost always a
    // copy-paste gone wrong, and downstream JSON serialisation / logging
    // would otherwise choke silently.
    const byteLen = Buffer.byteLength(contentFlag, 'utf-8');
    if (byteLen > TASK_MD_MAX_BYTES) {
      return fail({
        code: 'TASK_CONTENT_TOO_LARGE',
        error: `--taskMdContent is ${byteLen} bytes and exceeds the ${TASK_MD_MAX_BYTES} byte limit.`,
        suggestion: 'Reduce the Task markdown to 1 MB or less, then retry.',
      }, 1);
    }
    return contentFlag;
  }
  return undefined;
}

/**
 * Parse the value of `--runtimeConfig` (a JSON object string) into an object.
 *
 * Fails hard (exit 2) on malformed JSON — unlike `tryParseJson` which falls
 * back to the raw string. Reason: silently forwarding a broken string to the
 * server would surface as a cryptic Rust deserialization error 3 hops later.
 * An early, typed rejection with "must be a JSON object" is a much more
 * fixable error for the AI caller.
 */
function parseRuntimeConfigFlag(raw: unknown): Record<string, unknown> | undefined {
  if (raw === undefined) return undefined;
  if (typeof raw !== 'string') {
    console.error('Error: --runtimeConfig must be a JSON object string (e.g. --runtimeConfig \'{"model":"o3"}\')');
    process.exit(2);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`Error: --runtimeConfig is not valid JSON: ${msg}`);
    process.exit(2);
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    console.error('Error: --runtimeConfig must be a JSON object (not array, null, or primitive)');
    process.exit(2);
  }
  return parsed as Record<string, unknown>;
}

function parseMcpEnabledServersFlag(raw: unknown): string[] | undefined {
  if (raw === undefined) return undefined;
  if (typeof raw !== 'string') {
    console.error('Error: --mcpEnabledServers must be a comma-separated string (e.g. --mcpEnabledServers playwright,im-cron). Use --mcpEnabledServers "" for explicit no MCP.');
    process.exit(2);
  }
  if (raw.trim() === '') return [];
  return raw
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
}

/**
 * Build a `notification` sub-object from the `--notification*` flags so the
 * Rust `TaskCreateDirectInput.notification` / `TaskUpdateInput.notification`
 * field (`Option<NotificationConfig>`) round-trips cleanly.
 *
 * Returns `undefined` when no notification flag was set — the Rust update
 * path treats `None` as "leave unchanged", and create-direct already defaults
 * to `{ desktop: true }` via serde so omitting it is the right behavior.
 *
 * Flags supported:
 *   --notificationBotChannelId <bot-id>     IM bot id (see `hamuna im channels`)
 *   --notificationBotThread <chat-id>       Override bot routing thread / channel
 *   --notificationDesktop true|false        Toggle desktop notification (default true)
 *   --notificationEvents done,blocked,...   Comma-separated event filter
 */
function buildNotificationFromFlags(
  flags: Record<string, unknown>,
): Record<string, unknown> | undefined {
  const channel = flags.notificationBotChannelId;
  const thread = flags.notificationBotThread;
  const desktop = flags.notificationDesktop;
  const events = flags.notificationEvents;
  if (
    channel === undefined
    && thread === undefined
    && desktop === undefined
    && events === undefined
  ) {
    return undefined;
  }
  const out: Record<string, unknown> = {};
  if (desktop !== undefined) {
    // Accept `true` / `false` strings (CLI parser leaves un-quoted bools as
    // strings) and any truthy/falsy value; explicit `false` MUST disable.
    if (typeof desktop === 'boolean') {
      out.desktop = desktop;
    } else if (typeof desktop === 'string') {
      const v = desktop.toLowerCase();
      if (v === 'false' || v === '0' || v === 'no' || v === 'off') {
        out.desktop = false;
      } else {
        out.desktop = true;
      }
    } else {
      out.desktop = !!desktop;
    }
  }
  if (channel !== undefined) {
    // Bare `--notificationBotChannelId` (no value) parses as boolean `true`;
    // forwarding `"true"` as a bot id is a near-certain mistake. Require a
    // non-empty string so the AI / user gets a clear error instead of a
    // confused router that says "no such bot 'true'".
    if (typeof channel !== 'string' || channel.length === 0) {
      console.error('Error: --notificationBotChannelId requires a bot id (e.g. --notificationBotChannelId feishu_main). See: hamuna im channels');
      process.exit(2);
    }
    out.botChannelId = channel;
  }
  if (thread !== undefined) {
    if (typeof thread !== 'string' || thread.length === 0) {
      console.error('Error: --notificationBotThread requires a non-empty value');
      process.exit(2);
    }
    out.botThread = thread;
  }
  if (events !== undefined) {
    if (typeof events !== 'string') {
      console.error('Error: --notificationEvents must be a comma-separated string (e.g. done,blocked,endCondition)');
      process.exit(2);
    }
    const eventsList = events.split(',').map(s => s.trim()).filter(Boolean);
    if (eventsList.length === 0) {
      // Empty list would silently mean "subscribe to nothing" — almost
      // certainly a typo (`--notificationEvents=,,,` or empty string).
      console.error('Error: --notificationEvents resolved to an empty list. Pass at least one event (e.g. done,blocked,endCondition) or omit the flag to use the default set.');
      process.exit(2);
    }
    out.events = eventsList;
  }
  return out;
}

/**
 * Parse `--dispatchAt` flag into milliseconds since epoch. Accepts either a
 * raw epoch-ms integer (what Rust persists) or an ISO 8601 / RFC 3339 string
 * (what humans type). Bails with a precise error on unparseable input — a
 * silent fall-through would later become a confusing "task never fires"
 * because Rust treats `None` as "no schedule".
 */
export function parseDispatchAtValue(raw: unknown): number | undefined {
  if (raw === undefined) return undefined;
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    throw new Error('Error: --dispatchAt must be a number (epoch ms) or an ISO 8601 timestamp');
  }
  const trimmed = raw.trim();
  // Pure-integer path: epoch-ms (the Rust wire format). `parseInt` would
  // silently chop `"123abc"`; require the whole string to be digits to
  // surface typos.
  if (/^-?\d+$/.test(trimmed)) {
    const n = Number(trimmed);
    if (Number.isFinite(n)) return n;
  }
  if (!/(?:[zZ]|[+-]\d{2}:\d{2})$/.test(trimmed)) {
    throw new Error(`Error: --dispatchAt "${raw}" must include an explicit timezone offset or Z (e.g. 2026-06-01T09:00:00+08:00). For recurring cron schedules, use --cronTimezone/JSON "tz" instead.`);
  }
  const ms = Date.parse(trimmed);
  if (Number.isNaN(ms)) {
    throw new Error(`Error: --dispatchAt "${raw}" is not a valid timestamp (try epoch ms or ISO 8601, e.g. 2026-06-01T09:00:00+08:00)`);
  }
  return ms;
}

function parseDispatchAtFlag(raw: unknown): number | undefined {
  try {
    return parseDispatchAtValue(raw);
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(2);
  }
}

/**
 * Recurring tasks with no explicit interval / cron silently default to 60min
 * on the Rust side (`schedule_from_task` falls through to
 * `interval_minutes.unwrap_or(60).max(5)`). Surface this so the AI / user
 * doesn't ship a "let me poll every minute" task that quietly runs hourly.
 * Print to stderr so JSON output stays parseable.
 */
function maybeWarnRecurringWithoutInterval(
  executionMode: string,
  flags: Record<string, unknown>,
): void {
  if (executionMode !== 'recurring') return;
  if (flags.intervalMinutes !== undefined || flags.cronExpression !== undefined) {
    return;
  }
  console.error(
    'Warning: --executionMode recurring without --intervalMinutes or --cronExpression — '
    + 'task will run every 60 minutes (Rust default). Add --intervalMinutes <n> to set the cadence.',
  );
}

/**
 * Parse `--intervalMinutes` into a positive integer. Without this validator
 * `Number("abc")` produces `NaN`, which `JSON.stringify` emits as `null`,
 * which Rust serde drops via `#[serde(default)]` → the task silently falls
 * back to the 60-minute default with no error surfaced to the user.
 * Codex review (issue #205) caught this as a class-of-bug pattern.
 */
function parseIntervalMinutesFlag(raw: unknown): number | undefined {
  if (raw === undefined) return undefined;
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(n) || !Number.isInteger(n) || n <= 0) {
    console.error(`Error: --intervalMinutes must be a positive integer (got: ${JSON.stringify(raw)})`);
    process.exit(2);
  }
  if (n < 5) {
    // The Rust scheduler clamps to .max(5), so anything lower would silently
    // be ignored. Reject so the user knows their "every 2 min" turned into
    // "every 5 min" before they ship a misconfigured cadence.
    console.error(`Error: --intervalMinutes minimum is 5 (got: ${n}). The scheduler enforces this floor; lower values are silently clamped.`);
    process.exit(2);
  }
  return n;
}

// ---------------------------------------------------------------------------
// Entry
// ---------------------------------------------------------------------------

if (!process.env.VITEST) {
  main().catch(err => {
    const message = err instanceof Error ? err.message : String(err);
    if (isSpaceJsonInvocation()) {
      console.log(JSON.stringify({
        success: false,
        code: 'SPACE_CLI_ERROR',
        error: message,
        suggestion: 'Check the command leaf help and retry with explicit, non-empty flag values.',
        suggestedCommand: `hamuna ${rawArgs.slice(0, 4).filter(arg => !arg.startsWith('-')).join(' ')} --help`,
      }, null, 2));
    } else {
      console.error(`Error: ${message}`);
    }
    process.exit(1);
  });
}
