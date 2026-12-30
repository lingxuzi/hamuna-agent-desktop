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

import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve as resolvePath } from 'node:path';
import { runBrowserScript } from './browser-script';
import {
  getBrowserRulesPath,
  parseRuleParams,
  readBrowserRules,
  recordBrowserRuleFailure,
  runBrowserRulesCommand,
  saveBrowserRuleSuccess,
  validateRuleKey,
  type BrowserRulesCommand,
} from './browser-rules';
import { collectAttention } from '../shared/ops-attention';
import { nextVideoPollDelayMs } from '../shared/videoCanvasMedia';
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
    // ops ledger: repeatable fields of a topic / asset / direction / rule / run
    // The run's input snapshots are `--run-source`, not `--source`: topic also
    // has `--source hotspot|benchmark|...`, and making that key repeatable
    // would turn every topic's single value into an array. Two names, no
    // overload — the caller never has to guess which meaning applies.
    'tag', 'ref', 'shot', 'evidence-bar', 'pillar', 'gap', 'run-source',
    // 方向内容体裁偏好（写 contentTypes）。与 hit 的单值 `--content-type`（image_text/video）
    // 键名分开，避免重复传参把 hit 的单值字段变成数组。
    'content-types',
    // `ops ... sku --text a --text b`。单次出现仍折叠回 string（见函数尾部），
    // browser / tts 的 `--text` 调用方不受影响。
    'text',
    // SKU 可挂多个文本资料文件。
    'text-files',
    // `media concat --segment a --segment b` — 顺序即播放顺序，必须收成数组。
    'segment',
    // `vc t2i --param ratio=9:16 --param seed=7` —— 可重复，键不同。
    // 不能加 `video` / `audio`：`ops update asset --video` 是单值字段，
    // 全局改成累加会让台账里存进一个数组。参考素材目前只支持图片。
    'param',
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
        key === 'attention' ||
        key === 'create-attached' ||
        // `scroll-at --drag`: a mode switch, never a value. Listing it here
        // keeps a stray token after it (`--drag 300`) from being parsed as the
        // flag's value, where `truthyCliFlag` would read "300" as false and
        // silently downgrade the command to a wheel scroll.
        key === 'drag' ||
        key === 'rollback' ||
        // 批量采集（bench-find / profile-works / 评论扫描）跳过拟人停顿。
        // 发布、投票、互动这类面向平台的写动作仍然走默认节奏。
        key === 'fast'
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
  // `--text` is single-valued for browser / tts, repeatable for `ops ... sku`.
  // A single occurrence stays a string so existing callers see no shape change.
  if (Array.isArray(flags.text) && flags.text.length === 1) flags.text = flags.text[0];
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

/** 可重复 flag 收成数组；解析器单值时给字符串、多值时给数组。 */
function flagList(value: unknown): string[] {
  if (value === undefined) return [];
  if (Array.isArray(value)) return value.filter((v): v is string => typeof v === 'string');
  return typeof value === 'string' ? [value] : [];
}

/** 五个生成子命令 → 平台的 `kind` + `input.op`。 */
const VIDEO_CANVAS_OPS: Record<string, { kind: 'image' | 'video'; op: string }> = {
  t2i: { kind: 'image', op: 't2i' },
  i2i: { kind: 'image', op: 'i2i' },
  t2v: { kind: 'video', op: 't2v' },
  // 首帧生视频：一张图 = 首帧，两张图 = 首尾帧。分镜续拍就靠它 ——
  // 抽上一段末帧当这一段的 i2v 输入，镜头才接得住。
  // 注意：平台的 agnes-video-2.5-flash 只声明 t2v/omni，i2v 要走
  // doubao-seedance-2-5-260628；选错模型会报「不支持该 op」。
  i2v: { kind: 'video', op: 'i2v' },
  omni: { kind: 'video', op: 'omni' },
};

/**
 * `vc t2i|i2i|t2v|i2v|omni` 的请求体。
 *
 * 提示词支持 `--prompt-file`：中文多行塞进 shell 引号，丢字符的方式事后看不出来。
 * 文件在本进程读 —— 相对路径就是用户此刻的 cwd，sidecar 看不到那个 cwd。
 *
 * 参考图只收 upload 返回的数字 id。传路径时平台回「参考素材不存在」，
 * 读起来像「模型不支持参考图」，下一步就被误判成只能文生图。
 */
function buildVideoCanvasGenerate(
  vcAction: string,
  flags: Record<string, unknown>,
): Record<string, unknown> {
  const preset = VIDEO_CANVAS_OPS[vcAction]!;
  const promptFile = firstFlagValue(flags.promptFile);
  let prompt = firstFlagValue(flags.prompt) ?? '';
  if (promptFile) {
    try {
      prompt = readFileSync(promptFile, 'utf8');
    } catch (err) {
      console.error(`Error: cannot read --prompt-file ${promptFile}: ${err instanceof Error ? err.message : String(err)}`);
      process.exit(3);
    }
  }
  const images = flagList(flags.image).map((raw) => {
    if (!/^\d+$/.test(raw)) {
      console.error(`Error: --image 要的是 upload 打印的数字 id，不是路径：${raw}`);
      console.error('  先传文件：hamuna vc upload <path>');
      process.exit(3);
    }
    return Number(raw);
  });
  // 命令行只能给字符串，平台对 number 参数不接受字符串；枚举参数两种形状都认，
  // 所以数字串统一转成 number。
  const params: Record<string, unknown> = {};
  for (const kv of flagList(flags.param)) {
    const i = kv.indexOf('=');
    if (i < 0) {
      console.error(`Error: --param 要 key=value 形式：${kv}`);
      process.exit(3);
    }
    const name = kv.slice(0, i);
    const raw = kv.slice(i + 1);
    const n = Number(raw);
    params[name] = raw !== '' && Number.isFinite(n) ? n : raw;
  }
  return {
    kind: preset.kind,
    op: preset.op,
    prompt,
    model: firstFlagValue(flags.model) ?? null,
    images,
    params,
    key: firstFlagValue(flags.key) ?? null,
  };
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
  browser   Drive the app's embedded browser (search/open/snapshot/read/click/click-xy/scroll/scroll-at/paste/fill/upload/screenshot/script/publish/submit/net/download/rules/close)
  vision    Official image-understanding CLI tool
  media     Local media work: concat storyboard clips / transcribe audio (bundled ffmpeg + SenseVoice)
  tts       Text-to-speech via Edge TTS (online): voices / say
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
  hamuna media concat --segment shot1.mp4 --segment shot2.mp4 --out final.mp4
  hamuna media transcribe hamuna_files/temp/clip.mp4 --out hamuna_files/temp/clip.srt
  hamuna media frame shot1.mp4 --out hamuna_files/lastframe.png   # 末帧（续拍 i2v 的首帧）
  hamuna tts voices                              # list Chinese Edge TTS voices
  hamuna tts say --text "开场白" --out hamuna_files/vo.mp3
  hamuna browser search "tauri webview"         # search through the embedded browser
  hamuna browser open https://example.com        # drive the app's embedded browser
  hamuna browser open https://example.com --new-tab   # open it in a new tab
  hamuna browser tabs                           # list the open tabs
  hamuna browser select --tab 0                 # bring tab 0 to the front
  hamuna browser close                          # close this session's browsers when done
  hamuna browser snapshot                       # what the agent can act on: @refs + labels (viewport only)
  hamuna browser snapshot --all                 # the same outline for the whole page
  hamuna browser snapshot --root '#dialog'      # only that element's subtree (a dialog, a panel, an iframe)
  hamuna browser read                           # current page as markdown
  hamuna browser script --stdin <<'EOF'         # several actions per turn, top-level await
    await page.goto("https://example.com");
    await page.waitForSelector("h1");
    await page.snapshot();
  EOF
  hamuna browser rules list --site douyin.com   # saved operation rules (local file, no approval)
  hamuna browser rules get douyin:publish-note  # show a rule's script + params
  hamuna browser script --rule douyin:publish-note --param title="标题" --stdin <<'EOF'  # save/overwrite on success
    await page.goto("https://creator.douyin.com/...");
    await page.paste('#editor', params.title);
  EOF
  hamuna browser script --rule douyin:publish-note --param title="标题"  # replay saved rule (no script)
  hamuna browser eval --expr "document.title"   # run one JS expression, print its value
  hamuna browser eval --stdin < probe.js        # same, for expressions with quotes/newlines
  hamuna browser scroll --down 3                # mouse wheel: 3 notches down
  hamuna browser scroll --delta 800             # trackpad: 800 pixels
  hamuna browser scroll --to bottom             # jump to the end of the page
  hamuna browser screenshot                     # save the viewport as a PNG; the image is 1:1 with click-xy coords
  hamuna browser screenshot --all               # the whole scrollable page
  hamuna browser click-xy --x 420 --y 260       # click a canvas/map point (client px, from a screenshot)
  hamuna browser scroll-at --x 400 --y 500 --delta 300   # wheel the pane under that point
  hamuna browser scroll-at --x 400 --y 500 --to "#chart" # wheel until that element is on screen
  hamuna browser scroll-at --x 400 --y 500 --delta 300 --drag   # press-move-release (canvas pan)
  hamuna browser paste --selector "#title" --value "标题"       # real paste (rich-text editors ignore fill)
  hamuna browser click --text "Sign in"
  hamuna browser dblclick --text "Untitled"      # rename-in-place / expand a row
  hamuna browser hover --text "More"             # open a hover-only menu
  hamuna browser fill --selector "#q" --value "hamuna"
  hamuna browser press --key Enter               # key to the focused element (Control+a, Tab, Escape…)
  hamuna browser press --selector "#q" --key Control+a
  hamuna browser select-option --selector "#city" --value "北京"   # native <select>
  hamuna browser fill --selector "#desc" --value-file ops/assets/a.publish.txt  # multi-line text
  hamuna browser upload --selector "input[type=file]" --file ./cover.png
  hamuna browser upload --selector "input[type=file]" --file ./1.png --file ./2.png  # 多图一次选入（图文）
  hamuna browser fields                          # discover the page's form fields
  hamuna browser net --match aweme/post          # what the page itself fetched (exact numbers live here)
  hamuna browser net --match aweme/post --index 2  # print that request's response body
  hamuna browser download "<media URL>" --output hamuna_files/temp/clip.mp4  # fetch one clip into the workspace
  hamuna browser bench-find "野生菌" --platform douyin --workspace ~/.hamuna/projects/sino  # 候选对标号（只读，不落库）
  hamuna browser publish --platform douyin --asset-id asset-1a2b3c4d --text "发布"   # the gated publish path (ops workspaces require --asset-id)
  hamuna platforms                              # publish specs for every social platform
  hamuna platforms douyin                       # one platform's forms, limits and URLs
  hamuna vc t2i --prompt "一只露营的猫" --wait     # 文生图（同样是 t2v / i2v / i2i / omni）
  hamuna vc upload ./ref.png                    # 参考图先上传，打印数字 id
  hamuna vc omni --image 11 --image 12 --prompt-file shot.txt --wait --out ./out
  # shot.txt: "图 1：产品形状参照；图 2：场景氛围参照。把图 1 放进图 2 的营地。"
  hamuna vc i2v --image 11 --prompt-file shot2.txt --wait --out ./out
  # 首帧生视频（续拍）：一张图 = 首帧，两张图 = 首尾帧；要选支持 i2v 的模型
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
      --pillar 装备测评 --pillar 露营场景 --content-types oral_explainer review_compare --status active
  hamuna ops update direction --platform douyin \\
      --proposal '{"positioning":"夜间露营测评","rationale":"晚间内容表现更好"}'  # agent proposes
  hamuna ops update direction --platform douyin --accept-proposal                  # human accepts
  hamuna ops update direction --platform douyin --reject-proposal                  # human declines
  hamuna ops add topic --title "选题标题" --platform douyin --angle "专业解读：这一点没人说清" --genre oral_explainer --tag 热点 --source hotspot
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
  } finally {
    // 所有 CLI 浏览器调用都在这里统一停顿：单步命令、browser script 的每一步、
    // bench-find 的内部调用都必须经过 callApi，不能各自决定要不要等。
    const action = browserActionForRoute(route);
    if (action) await sleep(cliFastMode ? fastPauseMs(action) : humanPauseMs(action));
  }
}

// ---------------------------------------------------------------------------
// video-canvas 生成任务的收尾（--wait / --out）
// ---------------------------------------------------------------------------

const VIDEO_CANVAS_TERMINAL = new Set(['succeeded', 'failed', 'canceled', 'expired']);

/**
 * 等一个任务结束。
 *
 * 进度打到 stderr：stdout 留给任务 id / 产物地址，脚本才能照旧消费。
 * 同一行不重复打 —— 视频任务在前几分钟里 `progress` 经常纹丝不动。
 *
 * 视频任务默认每轮随机等 60–80s：上游按分钟级限流，5s 一问会吃 429。
 * 图片不受这个限流，仍用 `--interval`（默认 5s）。`--interval` 显式传给视频时
 * 仍然生效（想自己控制节奏的调用方用）。
 */
async function pollVideoCanvasTask(id: number, flags: Record<string, unknown>): Promise<Record<string, unknown>> {
  const timeoutSec = Math.max(1, Number(flags.timeout ?? 600) || 600);
  const userInterval = flags.interval !== undefined ? Math.max(1, Number(flags.interval ?? 5) || 5) : null;
  const started = Date.now();
  let lastLine = '';
  let isVideo: boolean | null = null;
  for (;;) {
    const res = await callApi('video-canvas/task', { id });
    if (!res.success) return res;
    const task = (res.data ?? {}) as Record<string, unknown>;
    const status = String(task.status ?? 'unknown');
    if (VIDEO_CANVAS_TERMINAL.has(status)) return { success: true, data: task };
    if (isVideo === null) isVideo = String(task.kind ?? '') === 'video';

    const line = `${status}${typeof task.progress === 'number' ? ` ${task.progress}%` : ''}`;
    if (line !== lastLine) {
      console.error(line);
      lastLine = line;
    }
    if (Date.now() - started > timeoutSec * 1000) {
      return {
        success: false,
        error: `任务 ${id} 在 ${timeoutSec}s 内没有结束（当前 ${status}）。用 hamuna vc poll ${id} 继续查，不要重发 —— 会重复扣积分。`,
      };
    }
    // 第一轮还不知道 kind 时，视频按分钟级限流走慢档，宁可多等不打上游。
    const delayMs = isVideo
      ? (userInterval ?? nextVideoPollDelayMs()) * 1000
      : (userInterval ?? 5) * 1000;
    await new Promise((r) => setTimeout(r, delayMs));
  }
}

/** 产物扩展名。平台给 `media_type`（`video` / `image` / `audio`）。 */
function outputExtension(mediaType: string): string {
  const kind = mediaType.split('/')[0].toLowerCase();
  if (kind === 'video') return 'mp4';
  if (kind === 'image') return 'png';
  if (kind === 'audio') return 'mp3';
  return 'bin';
}

async function downloadVideoCanvasOutputs(
  task: Record<string, unknown>,
  outDir: string,
): Promise<string[]> {
  const outputs = Array.isArray(task.outputs) ? (task.outputs as Array<Record<string, unknown>>) : [];
  if (outputs.length === 0) {
    throw new Error(`任务 ${String(task.id ?? '')} 状态是 ${String(task.status ?? '')}，没有产物`);
  }
  const dir = resolvePath(outDir);
  await mkdir(dir, { recursive: true });
  const files: string[] = [];
  for (const [i, out] of outputs.entries()) {
    const url = typeof out.url === 'string' ? out.url : '';
    if (!url) continue;
    // 产物地址可能是相对路径，server 已经用站点根补齐；这里只负责写盘。
    const res = await fetch(url);
    if (!res.ok) throw new Error(`下载第 ${i + 1} 个产物失败：HTTP ${res.status}`);
    const name = `vc-${String(task.id ?? 'task')}-${String(i + 1).padStart(2, '0')}.${outputExtension(String(out.mediaType ?? ''))}`;
    const file = join(dir, name);
    await writeFile(file, Buffer.from(await res.arrayBuffer()));
    files.push(file);
  }
  if (files.length === 0) throw new Error(`任务 ${String(task.id ?? '')} 成功了，但 outputs 是空的`);
  return files;
}

/**
 * `vc t2i|i2i|t2v|i2v|omni` 与 `vc poll` 的后续动作。
 *
 * 只在这个命令真的需要时才多跑请求：没传 `--wait` / `--out` 时原样返回创建结果，
 * 一次往返都不多花。
 */
async function finishVideoCanvasJob(
  action: string,
  result: Record<string, unknown>,
  flags: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const data = (result.data ?? {}) as Record<string, unknown>;
  const wait = flags.wait === true;
  const outDir = firstFlagValue(flags.out);
  if (!wait && !outDir) return result;

  const isCreate = ['t2i', 'i2i', 't2v', 'i2v', 'omni'].includes(action);
  const created = Array.isArray(data.tasks) ? (data.tasks as Array<Record<string, unknown>>) : [];
  const ids: number[] = isCreate
    ? created.map((t) => Number(t.id)).filter((id) => Number.isInteger(id) && id > 0)
    : [Number(data.id)].filter((id) => Number.isInteger(id) && id > 0);
  if (ids.length === 0) return result;

  const finals: Record<string, unknown>[] = [];
  for (const id of ids) {
    let task: Record<string, unknown>;
    if (wait) {
      // 已经到终态时 pollVideoCanvasTask 会立刻返回，不会白等一轮。
      const polled = await pollVideoCanvasTask(id, flags);
      if (!polled.success) return polled;
      task = polled.data as Record<string, unknown>;
    } else {
      // 只要 --out：取一次当前状态就够了。
      const fetched = await callApi('video-canvas/task', { id });
      if (!fetched.success) return fetched;
      task = (fetched.data ?? {}) as Record<string, unknown>;
    }
    if (outDir) {
      try {
        task.files = await downloadVideoCanvasOutputs(task, outDir);
      } catch (err) {
        return { success: false, error: err instanceof Error ? err.message : String(err) };
      }
    }
    finals.push(task);
  }

  const next = { ...data, finals };
  // 单任务时把状态摊到顶层，人读模式与 `vc poll <id>` 的输出形状一致。
  if (finals.length === 1) Object.assign(next, finals[0]);
  return { ...result, data: next };
}

/**
 * 视频提交进了 Sidecar 的本地队列（同时在跑超过 2 个时）：轮询票据直到真正提交。
 *
 * 轮询票据打的是本机 Sidecar（不是上游平台），2s 一次不会撞上游限流；
 * 上游的分钟级限流由 Sidecar 自己的队列泵承担（60–80s 才问一次 active 列表）。
 *
 * 超时要显式 cancel —— 不取消的话，命令已经报失败，Sidecar 之后轮到它还会照常
 * 提交扣积分。
 */
async function waitVideoCanvasQueue(
  result: Record<string, unknown>,
  flags: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const data = (result.data ?? {}) as Record<string, unknown>;
  const ticket = String(data.ticket ?? '');
  if (!ticket) return result;
  const timeoutSec = Math.max(1, Number(flags.timeout ?? 600) || 600);
  const started = Date.now();
  let lastLine = '';
  for (;;) {
    const res = await callApi('video-canvas/queue', { ticket });
    if (!res.success) return res;
    const st = (res.data ?? {}) as Record<string, unknown>;
    const state = String(st.state ?? '');
    if (state === 'done') {
      return { ...result, data: (st.result ?? {}) as Record<string, unknown> };
    }
    if (state === 'failed' || state === 'cancelled' || state === 'expired') {
      return {
        success: false,
        error: String(st.error ?? '排队已失效（后台重启过），请重跑同一条命令；相同的 --key 不会重复扣积分。'),
      };
    }
    const pos = Number(st.position ?? 0);
    const running = Array.isArray(st.runningTaskIds) ? (st.runningTaskIds as number[]) : [];
    const line =
      `排队中${pos > 0 ? `（第 ${pos} 位）` : ''}` +
      (running.length > 0 ? `；在跑的视频任务 ${running.map((id) => `#${id}`).join(' ')}` : '');
    if (line !== lastLine) {
      console.error(line);
      lastLine = line;
    }
    if (Date.now() - started > timeoutSec * 1000) {
      await callApi('video-canvas/queue', { ticket, cancel: true });
      return {
        success: false,
        error: `排队超过 ${timeoutSec}s 还没轮到，已取消（没有提交任务、没有扣积分）。稍后重跑同一条命令即可。`,
      };
    }
    await new Promise((r) => setTimeout(r, 2000));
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
      const withFreshness = markOpsRuleFreshness(byStatus, new Date());
      // `--attention`：读侧聚合，不新增集合。「现在有哪几件事卡在人那儿」
      // 是 Agent 每轮开工的第一问，让人自己去五个分区里对状态等于没答。
      if (flags.attention === true) {
        console.log(JSON.stringify(withAttention(withFreshness), null, 2));
        return;
      }
      console.log(JSON.stringify(withFreshness, null, 2));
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
  if (group === 'media' && action === 'transcribe') {
    const data = (result.data as Record<string, unknown>) ?? {};
    if (typeof data.output === 'string') console.log(`✓ 已写入 ${data.output}`);
    const segments = Array.isArray(data.segments)
      ? (data.segments as Array<Record<string, unknown>>)
      : [];
    if (segments.length > 0) {
      for (const seg of segments) {
        const start = Number(seg.start);
        const end = Number(seg.end);
        console.log(`[${Number.isFinite(start) ? start.toFixed(2) : '?'}-${Number.isFinite(end) ? end.toFixed(2) : '?'}] ${String(seg.text ?? '')}`);
      }
    } else if (typeof data.text === 'string' && data.text.trim()) {
      console.log(data.text);
    } else {
      console.log('（没有识别到语音）');
    }
    const language = typeof data.language === 'string' ? data.language : 'unknown';
    const duration = Number(data.durationSec ?? 0);
    console.log(`  ${language} · ${Number.isFinite(duration) ? duration.toFixed(1) : '?'}s · ${segments.length} 段`);
    return;
  }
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
    // 上传只回一个数字 id —— 它是 `--image` 唯一接受的形状，别掺别的字。
    if (action === 'upload') {
      console.log(String(data.id ?? ''));
      return;
    }
    if (['t2i', 'i2i', 't2v', 'i2v', 'omni'].includes(action)) {
      const tasks = Array.isArray(data.tasks) ? (data.tasks as Array<Record<string, unknown>>) : [];
      const failures = Array.isArray(data.failures) ? (data.failures as Array<Record<string, unknown>>) : [];
      console.error(`model: ${String(data.modelId ?? '?')}`);
      for (const t of tasks) {
        const credits = Number(t.credits ?? 0);
        console.log(String(t.id ?? ''));
        console.error(`task ${String(t.id ?? '')}: ${String(t.status ?? '')} (credits ${credits})`);
      }
      for (const f of failures) {
        console.error(`node ${String(f.nodeId ?? '')}: ${String(f.status ?? '')} ${String(f.message ?? '')}`);
      }
      const finals = Array.isArray(data.finals) ? (data.finals as Array<Record<string, unknown>>) : [];
      for (const task of finals) {
        if (task.errorMessage) console.error(String(task.errorMessage));
        const files = Array.isArray(task.files) ? (task.files as string[]) : [];
        if (files.length) {
          for (const f of files) console.log(f);
          continue;
        }
        const outputs = Array.isArray(task.outputs) ? (task.outputs as Array<Record<string, unknown>>) : [];
        for (const o of outputs) {
          if (typeof o.url === 'string') console.log(o.url);
        }
      }
      return;
    }
    if (action === 'poll' || action === 'download') {
      const finals = Array.isArray(data.finals) ? (data.finals as Array<Record<string, unknown>>) : [data];
      for (const task of finals) {
        const status = String(task.status ?? 'unknown');
        console.log(`status: ${status}${typeof task.progress === 'number' ? ` ${task.progress}%` : ''}`);
        if (task.errorMessage) console.error(String(task.errorMessage));
        const files = Array.isArray(task.files) ? (task.files as string[]) : [];
        for (const f of files) console.log(f);
        if (files.length === 0) {
          const outputs = Array.isArray(task.outputs) ? (task.outputs as Array<Record<string, unknown>>) : [];
          for (const o of outputs) {
            if (typeof o.url === 'string') console.log(o.url);
          }
        }
      }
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
    if (action === 'settings') {
      printOpsSettings((data.settings as Record<string, unknown> | undefined) ?? {});
      return;
    }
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
      if (flags.attention === true) {
        // 只打聚合列表，整份台账跳过 —— 否则要在几屏全量记录里找那四条，
        // 而 `--attention` 本来就是「只看卡在人那儿的」。
        printOpsAttention(collectAttention(state));
        return;
      }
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
export function printBrowserResult(action: string, result: Record<string, unknown>, flags: Record<string, unknown>): void {
  const data = (result.data as Record<string, unknown>) ?? {};

  if (action === 'read') {
    const markdown = typeof data.markdown === 'string' ? data.markdown : '';
    console.log(markdown.trim() || '(page had no readable content)');
    return;
  }

  if (action === 'snapshot') {
    // `text` already is the agent-facing view: one line per actionable element
    // with its `@N` ref. `refs` stays out of the printed output — it is the
    // script runner's lookup table, not something a model needs to see twice.
    const text = typeof data.text === 'string' ? data.text : '';
    console.log(text.trim() || '(the page has no actionable elements)');
    return;
  }

  if (action === 'eval') {
    // The page's return value is arbitrary JSON. Print objects/arrays as JSON
    // so the shape survives a pipe into jq; print scalars raw so `--expr
    // "location.href"` reads as a URL and not as `"https://…"` with quotes.
    const value = data.result;
    if (value === undefined || value === null) {
      console.log('');
      return;
    }
    console.log(typeof value === 'string' ? value : JSON.stringify(value, null, 2));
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
    // 页面弹过、并被就地按「取消」答掉的 alert / confirm / prompt。这是
    // Agent 解释「点完没反应」的唯一线索：confirm 拿到 false 后页面常常就停在
    // 那个分支里，而原生弹窗已经被拦成非阻塞，不再有任何可见痕迹。
    const dialogs = Array.isArray(data.dialogs) ? data.dialogs : [];
    for (const entry of dialogs) {
      const record = objectValue(entry);
      const dialogKind = typeof record?.kind === 'string' ? record.kind : 'dialog';
      const message = typeof record?.message === 'string' ? record.message : '';
      console.log(`dialog: ${dialogKind}(${message || '(no message)'}) — answered in-page with the cancel value (false/null), so it cannot block`);
    }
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

  if (action === 'close') {
    const closed = Array.isArray(data.closed) ? data.closed : [];
    const skipped = Array.isArray(data.skipped) ? data.skipped : [];
    // "nothing was open" and "the one tab was kept" are different answers, and
    // the kept list can be non-empty on its own — the only collector this
    // session had may be the page the user took over on the board. Printing
    // the empty state above it says the opposite of the line right below.
    if (!closed.length && !skipped.length) {
      console.log('(no browser was open for this session)');
    }
    for (const item of closed) {
      if (!item || typeof item !== 'object') continue;
      const entry = item as Record<string, unknown>;
      const surface = typeof entry.surface === 'string' ? entry.surface : 'browser';
      console.log(`✓ closed ${surface} ${String(entry.url ?? '')}`);
    }
    // Skipping is not a failure, but the agent has to know why the tab is
    // still there — otherwise the next `browser list` looks like close did
    // nothing.
    for (const item of skipped) {
      if (!item || typeof item !== 'object') continue;
      const entry = item as Record<string, unknown>;
      console.log(`- kept ${String(entry.url ?? '')}: ${String(entry.reason ?? '')}`);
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

  if (action === 'press') {
    const key = typeof data.pressed === 'string' ? data.pressed : '(key)';
    const label = typeof data.label === 'string' && data.label ? ` on ${data.label}` : '';
    // `defaultPrevented` separates "the page handled it" from "nothing
    // listens here" — without it a no-op key looks like a broken page.
    const consumed = data.defaultPrevented === true ? ' (the page handled it)' : '';
    console.log(`✓ pressed ${key}${label}${consumed}`);
    return;
  }

  if (action === 'select-option') {
    const text = typeof data.selected === 'string' && data.selected ? data.selected : '(unlabeled)';
    const label = typeof data.label === 'string' && data.label ? ` in ${data.label}` : '';
    const detail = [
      typeof data.value === 'string' ? `value=${data.value}` : '',
      typeof data.index === 'number' ? `index ${data.index}` : '',
    ].filter(Boolean);
    console.log(`✓ selected "${text}"${label}${detail.length ? ` (${detail.join(', ')})` : ''}`);
    return;
  }

  if (action === 'hover') {
    const label = typeof data.label === 'string' && data.label ? data.label : '(unlabeled)';
    console.log(`✓ hovering ${label}`);
    return;
  }

  if (action === 'dblclick') {
    const label = typeof data.label === 'string' && data.label ? data.label : '(unlabeled)';
    console.log(`✓ double-clicked ${label}`);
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

  if (action === 'click-xy') {
    const x = typeof data.x === 'number' ? data.x : 0;
    const y = typeof data.y === 'number' ? data.y : 0;
    const tag = typeof data.tag === 'string' && data.tag ? `<${data.tag}>` : '(element)';
    const label = typeof data.label === 'string' && data.label ? ` "${data.label}"` : '';
    // A point can land on a decorative layer that real clicks pass through
    // (a mask over the real control, pointer-events:none). The event is still
    // dispatched — the page just never acted on it — so say that here instead
    // of letting the next step wonder why nothing happened.
    const blocked = typeof data.blocked === 'string' && data.blocked
      ? `\n  ⚠ an overlay is in the way (${data.blocked}) — the page may have ignored this click`
      : '';
    console.log(`✓ clicked ${tag}${label} at (${x}, ${y})${blocked}`);
    if (typeof data.selector === 'string' && data.selector) console.log(`  ${data.selector}`);
    return;
  }

  if (action === 'paste') {
    const label = typeof data.label === 'string' && data.label ? data.label : '(the focused element)';
    const after = typeof data.lengthAfter === 'number' ? data.lengthAfter : null;
    const before = typeof data.lengthBefore === 'number' ? data.lengthBefore : null;
    if (data.pasted !== true) {
      console.log(`✗ the paste did not reach ${label} — nothing editable there`);
      return;
    }
    const grew = before !== null && after !== null ? ` (${before} → ${after} chars)` : '';
    console.log(`✓ pasted into ${label}${grew}`);
    // Two fallbacks the caller must know about: no editor handled the paste
    // (text was typed in, and rich-text boxes often ignore typed text), or the
    // editor dropped the HTML and kept only the plain text.
    if (data.insertedPlainText === true) {
      console.log('  ⚠ no editor handled the paste; the text was typed in as a fallback — read the box back');
    }
    if (data.htmlIgnored === true) {
      console.log('  ⚠ the editor ignored the HTML; only the plain text arrived');
    }
    return;
  }

  if (action === 'scroll-at') {
    const mode = typeof data.mode === 'string' ? data.mode : 'wheel';
    const x = typeof flags.x === 'string' ? flags.x : '?';
    const y = typeof flags.y === 'string' ? flags.y : '?';
    if (mode === 'wheelTo') {
      const label = typeof data.label === 'string' && data.label ? data.label : '(target)';
      const rounds = typeof data.rounds === 'number' ? data.rounds : 0;
      const found = data.found === true;
      // "not found" is not "no such element": the element exists, the point
      // just never moved it on screen (wrong pane, or a virtual list that
      // recycles it). Say which, so the next step is to move --x/--y, not to
      // re-check the selector.
      console.log(
        found
          ? `✓ wheeled ${label} into view after ${rounds} step${rounds === 1 ? '' : 's'}`
          : `✗ ${label} never came on screen after ${rounds} steps — the point (${x}, ${y}) may not sit over its scroller`,
      );
      if (found && typeof data.top === 'number') console.log(`  at y=${data.top}`);
      return;
    }
    const dy = typeof data.dy === 'number' ? data.dy : 0;
    const dx = typeof data.dx === 'number' ? data.dx : 0;
    if (mode === 'drag') {
      console.log(`✓ dragged (${dx}, ${dy}) from (${x}, ${y})`);
      return;
    }
    console.log(`✓ wheeled (${dx}, ${dy}) at (${x}, ${y})`);
    return;
  }

  if (action === 'screenshot') {
    const rel = typeof data.path === 'string' ? data.path : '';
    const w = typeof data.width === 'number' ? data.width : 0;
    const h = typeof data.height === 'number' ? data.height : 0;
    console.log(`✓ saved ${w}x${h} screenshot → ${rel || '(unknown path)'}`);
    if (data.fullPage === true) console.log('  (full page: the whole scrollable area)');
    // The image is rendered at one pixel per CSS px, which is exactly the grid
    // `click-xy` takes — that mapping is the whole reason the two verbs exist
    // together, and it is not obvious from either one alone.
    console.log('  a point in this image maps 1:1 to `hamuna browser click-xy --x <px> --y <py>`');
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
    const count = typeof data.files === 'number' ? data.files : 0;
    if (count > 1) {
      console.log(`✓ uploaded ${count} files (last: ${name}, ${size} bytes)`);
    } else {
      console.log(`✓ uploaded ${name} (${size} bytes)`);
    }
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
    const verdict = typeof data.verdict === 'string' ? data.verdict : 'unverified';
    // 只认 verdict。旧 server 没有这个字段，`published` 那时等于 `changed`，
    // 而拒绝 toast 同样让 changed 为真 —— 拿它当成功就是把这条 bug 放回来。
    const accepted = verdict === 'success';
    const toasts = Array.isArray(data.toasts)
      ? data.toasts.filter((t): t is string => typeof t === 'string' && t !== '')
      : [];
    const said = toasts.length ? ` — ${toasts.join(' | ')}` : '';

    // 平台的拒绝 toast 同样让页面变化，所以「页面变了」不能当成功，而
    // 「点了没变化」也不是同一种失败 —— 它多半是点在了还没解锁的按钮上。
    // 四档分别对应四种下一步，合成一句会让 agent 走错。
    // `changed: null` 是「读不回来」，和 `false`（读到了、确实没变）不是一回事：
    // 前者该再看一眼页面，后者是点在了没解锁的控件上。混成一句会误导下一步。
    const changed = data.changed === true ? true : data.changed === false ? false : null;
    const deadClick = verdict === 'unverified' && changed === false;
    if (verdict === 'failure') {
      console.log(`✗ ${platform} refused the publish${said}`);
    } else if (accepted) {
      console.log(`✓ publish accepted on ${platform}: ${label}${said}`);
    } else if (deadClick) {
      console.log(`✗ the click on ${platform} did not change the page: ${label}`);
    } else if (changed === null) {
      console.log(`? clicked ${platform}, but the page state could not be read`);
    } else {
      console.log(`? publish clicked on ${platform}, but nothing confirmed it${said}`);
    }
    if (typeof data.url === 'string' && data.url) console.log(`  ${data.url}`);
    // Clicking the button is only half the job — the platform's work list
    // decides whether it really went out. Say so, so the agent does not
    // mark the item published on the strength of a click.
    console.log(
      accepted
        ? '  Now read it back on the work list page to confirm it posted.'
        : verdict === 'failure'
          ? '  The platform said why. Fix that on the page; do not retry the same click.'
          : deadClick
            ? '  Nothing was submitted. Read the page — the control may still be locked or a field may be missing.'
            : changed === null
              ? '  The click went out but the page could not be read back. Run `hamuna browser status` before anything else.'
              : '  The page changed but said nothing. Read the work list page before clicking again.',
    );
    return;
  }

  if (action === 'download') {
    const rel = typeof data.relativePath === 'string' ? data.relativePath : '';
    const size = typeof data.sizeBytes === 'number' ? data.sizeBytes : 0;
    console.log(`✓ saved ${(size / 1024 / 1024).toFixed(1)} MB → ${rel || '(unknown path)'}`);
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

// ---------------------------------------------------------------------------
// 对标账号发现（hamuna browser bench-find）
//
// 为什么在 CLI 里，而不是写进 skill 的一段操作口诀
// -------------------------------------------------
// 「搜爆款作品 → 找作者 → 开主页 → 读页面 → 算三个条件」这串动作有几个只有代码能稳定处理的点：
//   1. 数据只能从**渲染后的 DOM** 取。`aweme/post` 那条 XHR 确实有精确字段，
//      但抖音会限流（空 200 / `status_code=0`），而且 `browser net` 只保留最近
//      40 条请求 —— 主页心跳每秒刷几条，手工 `open` 完再去 `net` 往往已经挤没了。
//      DOM 里读到多少就是多少，不存在「拿不到就是未知」的二义。
//   2. 作品卡里没有日期文本，只有 `/video/<id>`。抖音的 aweme id 是雪花号，
//      高 32 位就是发布时刻（与真实 create_time 差 0–1 秒），用它判「近 N 天」。
//   3. 置顶卡的时间可以是一年前。不排除它，「近期发布」立刻失真。
//   4. `statistics.play_count` 恒为 0（实测），唯一可算的热度是点赞。把「点赞」
//      写进文档叫「播放量」= 编数，所以门槛口径固定为点赞均值。
//   5. 节奏要像人：一次跳 2500px、连续开 3 个主页，是限流的主要原因。每个浏览器
//      操作之后都按操作类型随机停顿（导航 / 读页 / 滚动各自的范围），分段滚动 + 随机
//      停顿比「省时间」重要得多。
// 这些写成散文，下一轮 Agent 换个实现就又踩一遍。写成命令，口径只有一处。
//
// 它**只读、不写台账**：候选要人点头才 `ops add benchmark --source agent`。

export type BenchPlatformId = 'douyin' | 'xiaohongshu';

export const BENCH_PLATFORMS: readonly BenchPlatformId[] = ['douyin', 'xiaohongshu'];

export function isBenchPlatform(value: string): value is BenchPlatformId {
  return (BENCH_PLATFORMS as readonly string[]).includes(value);
}

/**
 * 搜索页地址。对标发现从**作品**出发（爆款作品 → 作者），不再直接搜用户：
 * 用户搜索按昵称/简介命中，方向词根本不保证落在作品内容上；作品搜索按内容命中，
 * 再从作者反查账号，才是「谁在这个题材上做出过爆款」。
 * 小红书默认落在笔记结果页（`source=web_search_result_notes`），不切「用户」tab。
 */
export function benchSearchUrl(platform: BenchPlatformId, keyword: string): string {
  const q = encodeURIComponent(keyword);
  if (platform === 'xiaohongshu') {
    return `https://www.xiaohongshu.com/search_result?keyword=${q}&source=web_search_result_notes`;
  }
  return `https://www.douyin.com/search/${q}?type=video`;
}

/** 主页地址。两个平台的 id 形态不同：抖音是 MS4w… / 数字，小红书是 24 位十六进制。 */
export function benchProfileUrl(platform: BenchPlatformId, userId: string): string {
  if (platform === 'xiaohongshu') return `https://www.xiaohongshu.com/user/profile/${userId}`;
  return `https://www.douyin.com/user/${userId}`;
}

/** 一条会话内算出来的候选，供 `--json` 与人读两张表共用。 */
export interface BenchCandidate {
  platform: BenchPlatformId;
  nickname: string;
  /** 平台侧用户 id：抖音 secUid，小红书 userId。 */
  userId: string;
  profileUrl: string;
  followerCount: number | null;
  totalFavorited: number | null;
  /** 搜索页卡片上的简介（开主页前的预筛依据，也帮人判断方向）。 */
  bio: string;
  /** 实际算进均值的作品条数；少于要求的 10 条说明这个号作品还不够老（或没加载全）。 */
  sampleSize: number;
  /** 最近 N 条作品的点赞均值；没读到作品时为 null（未知 ≠ 0）。 */
  avgLikes: number | null;
  /** 累计拉到的作品数（分页上限内），用来判断「这号作品太少」。 */
  worksScanned: number;
  passesFollowers: boolean;
  passesLikes: boolean;
  /** 样本不足 N 条，均值不成立 —— 不是「点赞低」，是「还没法判」。 */
  passesSample: boolean;
  passes: boolean;
  /** 为什么没通过 / 为什么数据缺失，人读一行。 */
  note: string;
}

/**
 * 算「最近 N 条作品的点赞均值」。
 *
 * 纯函数：只按作品数组顺序取前 N 条，不传时钟 —— 主页严格按发布时间倒序，
 * 前 N 条就是最近 N 条，不需要再用时间窗口切（发布日期的雪花推导只用于
 * 「读到了几条」，不参与门槛判定）。
 *
 * 没有 `digg_count` 的作品跳过而不是记 0：`null` 是没读到，记 0 会把均值拖低
 * 到「这号没人看」，方向正好相反。`sampleSize` 是真正参与计算的条数。
 */
export function summarizeRecentLikes(
  items: Array<Record<string, unknown>>,
  sampleSize: number,
): { avgLikes: number | null; sampleSize: number; worksScanned: number } {
  const recent = items.slice(0, sampleSize);
  let likesSum = 0;
  let likesCounted = 0;
  for (const item of recent) {
    if (!item || typeof item !== 'object') continue;
    const stats = item.statistics as Record<string, unknown> | undefined;
    const digg = stats && typeof stats.digg_count === 'number' ? stats.digg_count : undefined;
    if (typeof digg === 'number' && Number.isFinite(digg)) {
      likesSum += digg;
      likesCounted += 1;
    }
  }
  return {
    avgLikes: likesCounted > 0 ? Math.round(likesSum / likesCounted) : null,
    sampleSize: likesCounted,
    worksScanned: items.length,
  };
}

/**
 * 取候选池：默认按粉丝降序取前 topN；给了 `targetFollowers > 0` 时按
 * `|粉丝数 - targetFollowers|` 升序取最近 topN（同距离时粉丝多的在前）。
 * 粉丝未知的排最后，但不剔除 —— 名字仍值得人看一眼。
 * `maxFollowers > 0` 时先剔掉粉丝超过上限的卡片：搜索页按粉丝降序时，
 * 不先剔掉大号，topN 名额会被它们占满，跟自己对标同量级的号永远进不了池子。
 */
export function pickTopByFollowers<T extends { followerCount: number | null }>(
  cards: T[],
  topN: number,
  maxFollowers = 0,
  targetFollowers = 0,
): T[] {
  const eligible =
    maxFollowers > 0
      ? cards.filter((c) => c.followerCount === null || c.followerCount <= maxFollowers)
      : cards;
  const sorted = [...eligible].sort((a, b) => {
    if (targetFollowers > 0) {
      if (a.followerCount === null && b.followerCount === null) return 0;
      if (a.followerCount === null) return 1;
      if (b.followerCount === null) return -1;
      const da = Math.abs(a.followerCount - targetFollowers);
      const db = Math.abs(b.followerCount - targetFollowers);
      if (da !== db) return da - db;
      return b.followerCount - a.followerCount;
    }
    return (b.followerCount ?? -1) - (a.followerCount ?? -1);
  });
  return sorted.slice(0, topN);
}

/** 判定两条门槛，填出 `passes` 与 `note`。纯函数。 */
export function judgeCandidate(
  base: {
    platform?: BenchPlatformId;
    nickname: string;
    userId: string;
    followerCount: number | null;
    totalFavorited: number | null;
    bio?: string;
    sampleSize: number;
    avgLikes: number | null;
    worksScanned: number;
  },
  gates: { minLikes: number; minFollowers: number; maxFollowers?: number; sampleSize: number },
): BenchCandidate {
  // 粉丝数读不到（搜索页卡片没解析出来）当未知，不当作「不足门槛」：
  // 未知和 0 在后面的排序与展示里都不同。
  const hasMax = typeof gates.maxFollowers === 'number' && gates.maxFollowers > 0;
  const passesFollowers =
    base.followerCount !== null &&
    base.followerCount >= gates.minFollowers &&
    (!hasMax || base.followerCount <= (gates.maxFollowers as number));
  const passesSample = base.sampleSize >= gates.sampleSize;
  const passesLikes = base.avgLikes !== null && base.avgLikes >= gates.minLikes;
  const passes = passesFollowers && passesSample && passesLikes;
  const reasons: string[] = [];
  if (base.followerCount === null) reasons.push('粉丝数未知');
  else if (base.followerCount < gates.minFollowers) reasons.push(`粉丝 ${base.followerCount} < ${gates.minFollowers}`);
  else if (hasMax && base.followerCount > (gates.maxFollowers as number)) {
    reasons.push(`粉丝 ${base.followerCount} > ${gates.maxFollowers}`);
  }
  if (!passesSample) reasons.push(`只读到 ${base.sampleSize} 条作品（需 ${gates.sampleSize} 条才能算均值）`);
  if (base.avgLikes === null) reasons.push('点赞均值未知');
  else if (!passesLikes) reasons.push(`最近 ${gates.sampleSize} 条点赞均值 ${base.avgLikes} < ${gates.minLikes}`);
  const platform = base.platform ?? 'douyin';
  return {
    ...base,
    bio: base.bio ?? '',
    platform,
    profileUrl: benchProfileUrl(platform, base.userId),
    passesFollowers,
    passesLikes,
    passesSample,
    passes,
    note: passes ? '门槛全过' : reasons.join('；'),
  };
}

/** 数字列对齐用：千分位 + 空值占位。 */
function fmtCount(n: number | null): string {
  if (n === null) return '—';
  return n.toLocaleString('en-US');
}

/**
 * 人读表格。通过的行在前，未通过的在后 —— 一眼看到「这一轮有几个能用」。
 */
function printBenchCandidates(
  rows: BenchCandidate[],
  gateLine: string,
): void {
  console.log(gateLine);
  if (!rows.length) {
    console.log('(no candidates — 搜索页没有返回达人，或页面没登录)');
    return;
  }
  const sorted = [...rows].sort((a, b) => {
    if (a.passes !== b.passes) return a.passes ? -1 : 1;
    return (b.followerCount ?? -1) - (a.followerCount ?? -1);
  });
  for (const row of sorted) {
    const mark = row.passes ? '✓' : '✗';
    console.log(
      `${mark} ${row.nickname}  粉丝 ${fmtCount(row.followerCount)}  ` +
        `近 ${row.sampleSize} 条均赞 ${fmtCount(row.avgLikes)}`,
    );
    console.log(`    ${row.profileUrl}`);
    if (row.bio) console.log(`    简介：${row.bio.slice(0, 80)}`);
    if (!row.passes) console.log(`    ${row.note}`);
  }
  const passed = sorted.filter((r) => r.passes).length;
  console.log(`\n${passed}/${sorted.length} 过门槛。候选要人点头才落库：`);
  const platform = sorted[0]?.platform ?? 'douyin';
  console.log(
    `  hamuna ops add benchmark --platform ${platform} --name "…" --profile-url "…" --why "…" --source agent --tier partner`,
  );
}

/** 阻塞一段时间。CLI 是短命进程，不需要 timer 抽象。 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * 页面渲染等待的上限 / 轮询间隔。按真实时钟算，不按次数算。
 *
 * 旧写法是「固定轮次 × `--fast` 下睡 200ms」：fast 把每次 eval 的拟人停顿压到
 * 5–15ms，40 轮只剩 8 秒左右；搜索页 / 主页是客户端渲染的，首屏数据还没回来就被
 * 判成空。`--fast` 只该缩短动作之间的人际停顿，不该缩短给页面渲染的时间。
 */
const BENCH_RENDER_WAIT_MS = 30_000;
const BENCH_PROFILE_RENDER_WAIT_MS = 15_000;
const BENCH_SCROLL_SETTLE_MS = 2_000;
const BENCH_RENDER_POLL_MS = 300;

/**
 * 轮询到页面真的把数据渲染出来为止（wall-clock deadline）。
 *
 * 超时返回最后一次读到的值，由调用方决定怎么报错 / 兜底；`isReady` 抛错不特殊处理
 * （读函数本身应当吞掉瞬时 DOM 错误并返回空值）。
 */
export async function waitForRendered<Value>(
  read: () => Promise<Value>,
  isReady: (value: Value) => boolean,
  options: { timeoutMs?: number; pollMs?: number } = {},
): Promise<Value> {
  const timeoutMs = options.timeoutMs ?? BENCH_RENDER_WAIT_MS;
  const pollMs = options.pollMs ?? BENCH_RENDER_POLL_MS;
  const deadline = Date.now() + timeoutMs;
  let last = await read();
  while (!isReady(last) && Date.now() < deadline) {
    await sleep(pollMs);
    last = await read();
  }
  return last;
}

/**
 * 单位后缀 → 乘数。只收**中文平台真实会显示的形式**：万 / w（10⁴）、萬（繁体）、
 * 亿（10⁸）。
 *
 * **不收 K / M。** 中文平台不这么显示数字，加了也读不到。真碰上 `1.2K` 时
 * 解析失败返回 `null`（= 「没读到」），比瞎乘一个 1000 安全 —— `null` 会被均值
 * 跳过，`1200` 会被当真。
 */
const COUNT_SUFFIX: Record<string, number> = {
  '万': 1e4,
  'w': 1e4,
  'W': 1e4,
  '萬': 1e4,
  '亿': 1e8,
};

/**
 * 平台数字文案 → 数值。`3114` / `5.3万` / `1.2w` / `1.2亿` 都收；解析不出来返回
 * `null` —— `null` 是「没读到」，不是 0，后面的均值会跳过它而不是被它拖低。
 *
 * 万 / 亿 是**平台四舍五入过的**。只影响 ≥10⁴ 的数字，而那样一条本身就远超
 * `--min-likes`（默认 500），所以门槛判定不会因四舍五入翻转。
 */
export function parseCount(raw: string): number | null {
  const m = /^(\d+(?:\.\d+)?)\s*(万|w|W|萬|亿)?$/.exec(raw.trim());
  if (!m) return null;
  const n = Number(m[1]);
  if (!Number.isFinite(n)) return null;
  const mult = m[2] ? COUNT_SUFFIX[m[2]] : 1;
  return mult === 1 ? n : Math.round(n * mult);
}

/**
 * 发布时间的唯一 DOM 来源：作品链接里的 aweme id。
 *
 * 作品卡里**没有**日期文本（无 `<time>`、无 date 属性），但抖音的 aweme id 是
 * 雪花号，高 32 位就是发布时刻的 unix 秒。实测与 `aweme/post` 的 `create_time`
 * 相差 0–1 秒，够用来判「近 N 天」。
 *
 * 非纯数字 / 位数不对一律返回 `null`：宁可少算一条，也不要把乱码解读成 1970 年。
 */
export function awemeIdToSec(id: string): number | null {
  if (!/^\d{15,20}$/.test(id)) return null;
  const sec = Number(BigInt(id) >> 32n);
  return Number.isFinite(sec) && sec > 0 ? sec : null;
}

export interface DomWorkCard {
  awemeId: string;
  /** 置顶卡：发布时间可以早于一年，必须排除，否则「近期」会把它算进来。 */
  pinned: boolean;
  likes: number | null;
  title: string;
}

/**
 * 一张作品卡的**文字行** → 结构化卡。
 *
 * 输入是页面渲染后的卡内文字（每行一条）。卡里依次出现：置顶标记 / 点赞数 /
 * 标题（标题会出现两次）；取第一个能解析成数字的行当点赞，其余第一行当标题。
 * 只按整行比对 `置顶` / `共创`，不做子串匹配 —— 标题里带这两个词的作品很常见。
 */
export function cardFromLines(awemeId: string, lines: string[]): DomWorkCard {
  let pinned = false;
  let likes: number | null = null;
  let title = '';
  for (const raw of lines) {
    const text = raw.trim();
    if (!text) continue;
    if (text === '置顶') { pinned = true; continue; }
    if (text === '共创') continue;
    // 抖音 2026-12 的卡片会在点赞数上方渲染一枚「热点」角标；不跳过会被当成标题。
    if (text === '热点') continue;
    const n = parseCount(text);
    if (n !== null) {
      if (likes === null) likes = n;
      continue;
    }
    if (!title) title = text;
  }
  return { awemeId, pinned, likes, title };
}

/**
 * 达人卡是不是卖货/中转/招商类账号。确定性规则而不是让模型猜：
 * 采集阶段只做「明显不是内容号」的粗筛，剩余候选仍要人看 bio 和作品。
 */
const SELLER_BIO_PATTERN = /(api\s*中转|中转\s*api|接口中转|中转站|批发|代发|源头|代充|开票|招代理|招商|加盟|代理|加微|加v|加微信|vx|v信|微信号|卡密|对公|出售|供货|接码|号商|渠道|返利|折扣|低价|特价|充值|出售|旗舰店|专营店)/i;

export function isSellerCard(card: { nickname: string; bio: string }): boolean {
  return SELLER_BIO_PATTERN.test(`${card.nickname}\n${card.bio}`);
}

/**
 * 抖音统计文案 → 粉丝 / 获赞。兼容两种排法：
 *   - 达人卡：`1万获赞5.3万粉丝`（抖音号会粘在获赞前，获赞那半边不可信）；
 *   - 主页头：`获赞 1.2万 粉丝 5.3万` 或独立一行。
 */
function parseDouyinStats(text: string): { followerCount: number | null; totalFavorited: number | null } {
  const num = '([\\d.]+(?:万|w|W|萬|亿)?)';
  const sep = '[·・•:： \\t]*';
  let followerCount: number | null = null;
  let totalFavorited: number | null = null;
  // 搜索达人卡：数字在词前面（「1万获赞5.3万粉丝」），且抖音号会粘在获赞前。
  const legacy = /([\d.]+(?:万|w|W|萬|亿)?)\s*获赞\s*([\d.]+(?:万|w|W|萬|亿)?)\s*粉丝/.exec(text);
  if (legacy) {
    totalFavorited = parseCount(legacy[1]!);
    followerCount = parseCount(legacy[2]!);
  }
  // 主页头 / 创作后台概况栏：标签在数字前面（「粉丝 5.3万」「粉丝指数 9」）。
  // 标签只吃同一行空白，不能跨行 —— 「关注\n45\n粉丝指数\n9」跨行会拿错数。
  if (followerCount === null) {
    const m = new RegExp(`(?:粉丝指数|粉丝数|粉丝)${sep}${num}`).exec(text);
    if (m) followerCount = parseCount(m[1]!);
  }
  // 数字在前只收「数字紧跟粉丝」（「5.3万粉丝」）：
  //   - 粉丝 后不能还有汉字，「45 粉丝指数 9」里的 45 是关注数，不是粉丝；
  //   - 数字前不能是「关注」标签（「关注 45 粉丝」没有粉丝值），宁可未知也不拿关注数顶替。
  if (followerCount === null) {
    const glued = new RegExp(`${num}[ \\t]*粉丝数?(?![\\u4e00-\\u9fff])`).exec(text);
    if (glued && !/关注[·・•:： \t]*$/.test(text.slice(0, glued.index))) {
      followerCount = parseCount(glued[1]!);
    }
  }
  if (totalFavorited === null) {
    const m =
      new RegExp(`(?:获赞与收藏|获赞)${sep}${num}`).exec(text) ??
      new RegExp(`${num}[ \\t]*(?:获赞与收藏|获赞)`).exec(text);
    if (m) totalFavorited = parseCount(m[1]!);
  }
  return { followerCount, totalFavorited };
}

/**
 * 小红书统计文案 → 粉丝 / 获赞。卡片文案有两种排法：「1.2万粉丝」或「粉丝 1.2万」；
 * 获赞同理（小红书合并成「获赞与收藏」）。两种都收，解析不出来保留 null ——
 * 页面结构可能改版，宁可少一个数也不要编一个。
 */
function parseXhsStats(text: string): { followerCount: number | null; totalFavorited: number | null } {
  const num = '([\\d.]+(?:万|w|W|萬|亿)?)';
  // 只吃同一行里的空白，不能跨行 —— 「2.5万\n获赞与收藏」会被误读成获赞数。
  // 分隔符同时收中点 `·` 和片假名中点 `・`（小红书用户卡实际用的是 `粉丝・3242`）。
  const sep = '[·・•:： \\t]*';
  const followers =
    new RegExp(`${num}[ \\t]*粉丝数?`).exec(text) ??
    new RegExp(`粉丝数?${sep}${num}`).exec(text);
  const favorited =
    new RegExp(`${num}[ \\t]*(?:获赞与收藏|获赞)`).exec(text) ??
    new RegExp(`(?:获赞与收藏|获赞)${sep}${num}`).exec(text);
  return {
    followerCount: followers ? parseCount(followers[1]!) : null,
    totalFavorited: favorited ? parseCount(favorited[1]!) : null,
  };
}

export type BrowserActionKind = 'navigate' | 'click' | 'eval' | 'scroll';

/** 每类浏览器操作之后的拟人停顿范围（毫秒）。 */
export const HUMAN_ACTION_PAUSE_MS: Record<BrowserActionKind, readonly [number, number]> = {
  navigate: [2000, 5000],
  click: [300, 900],
  eval: [600, 1600],
  scroll: [400, 1100],
};

/** 从操作类型对应的范围内取一个随机停顿；抽成纯函数便于单测。 */
export function humanPauseMs(action: BrowserActionKind, random = Math.random): number {
  const [minMs, maxMs] = HUMAN_ACTION_PAUSE_MS[action];
  return Math.round(minMs + random() * (maxMs - minMs));
}

/** 采集模式下的最短间隔：只防止同一帧里连发，不模拟人手速度。 */
export const FAST_ACTION_PAUSE_MS: Record<BrowserActionKind, readonly [number, number]> = {
  navigate: [120, 200],
  click: [20, 50],
  eval: [5, 15],
  scroll: [10, 30],
};

export function fastPauseMs(action: BrowserActionKind, random = Math.random): number {
  const [minMs, maxMs] = FAST_ACTION_PAUSE_MS[action];
  return Math.round(minMs + random() * (maxMs - minMs));
}

let cliFastMode = false;

const BROWSER_ROUTE_ACTION: Record<string, BrowserActionKind> = {
  navigate: 'navigate',
  open: 'navigate',
  search: 'navigate',
  login: 'navigate',
  download: 'navigate',
  scroll: 'scroll',
  'scroll-at': 'scroll',
  click: 'click',
  'click-xy': 'click',
  dblclick: 'click',
  hover: 'click',
  fill: 'click',
  press: 'click',
  paste: 'click',
  'select-option': 'click',
  upload: 'click',
  submit: 'click',
  publish: 'click',
  select: 'click',
  close: 'click',
};

/**
 * CLI 的 `browser/*` 路由映射到停顿类型；非浏览器路由返回 null。
 * 未列出的新 browser 路由默认按 eval 处理，避免新增命令静默绕过拟人延迟。
 */
export function browserActionForRoute(route: string): BrowserActionKind | null {
  if (!route.startsWith('browser/')) return null;
  return BROWSER_ROUTE_ACTION[route.slice('browser/'.length)] ?? 'eval';
}

/** 拟人停顿：固定 sleep 的节奏一眼就是脚本。 */
function humanPause(minMs = 220, maxMs = 620): Promise<void> {
  return sleep(Math.round(minMs + Math.random() * (maxMs - minMs)));
}

/**
 * 分段滚动 —— 一次跳 2500px 和「人」没有关系，也更容易让页面直接把请求拒掉。
 *
 * 拆成 200–500px 的几段；每段滚动后由 `callApi` 的统一延迟随机停顿，
 * 滚动事件的数量和节奏都接近手滑。`browser scroll` 本身是现成接口，这里只是改
 * 调用方式，不动 Rust。
 */
async function humanScroll(
  base: Record<string, unknown>,
  totalPx: number,
): Promise<{ ok: boolean; atBottom: boolean; moved: boolean }> {
  let remaining = totalPx;
  let moved = false;
  while (remaining > 0) {
    const step = cliFastMode
      ? remaining
      : Math.min(remaining, 200 + Math.round(Math.random() * 300));
    const res = await callApi('browser/scroll', { ...base, delta: step });
    if (!res.success) return { ok: false, atBottom: false, moved };
    const data = (res.data ?? {}) as Record<string, unknown>;
    if (data.moved === true) moved = true;
    remaining -= step;
    if (data.atBottom === true) return { ok: true, atBottom: true, moved };
  }
  return { ok: true, atBottom: false, moved };
}

/**
 * 在页面里跑一段表达式，拿回任意 JSON。读不到返回 `null`。
 *
 * 这是采集的唯一读取口。为什么不再 `browser read` + markdown 正则：DOM 里的结构
 * 是真的（链接、类名、文案节点各有位置），正则只能猜。`eval` 一次拿回结构化数组，
 * 页面改版时改的是这段查询，不是散落各处的正则。
 *
 * 失败不静默：一次 eval 失败（页面还没渲染完、表达式抛错）和「页面上确实没有」
 * 对采集方是两回事。前者要说出来，否则 bench-find 会把「读不到」报成「没有达人」，
 * 下一轮 Agent 就会去怀疑登录态。
 */
async function evalInPage(base: Record<string, unknown>, expr: string): Promise<unknown> {
  const res = await callApi('browser/eval', { ...base, expr });
  if (!res.success) {
    console.error(`Warning: 页面读取失败 — ${String(res.error ?? 'unknown error')}`);
    return null;
  }
  const data = (res.data ?? {}) as Record<string, unknown>;
  return data.result ?? null;
}

/**
 * 主页作品的 DOM 查询。每个 `/video/<id>` 链接找到它所在的卡，读卡内全部文字行。
 *
 * 为什么按「最近的、包含本链接的卡片祖先」取，而不是写死抖音的类名：类名是混淆
 * 后的哈希，隔天就变。链接是稳定的语义锚点，卡片的定义退化成「往上跳几层、
 * 直到文字里出现点赞数」—— 不依赖任何类名。
 *
 * 返回 `{ id, lines }`：点赞/置顶的判定留给 `cardFromLines`，与 markdown 那条
 * 路径同一份口径（单测钉住），避免这两处各自解释「哪行是点赞」。
 */
const PROFILE_CARD_QUERY = `(() => {
  const seen = new Set();
  const out = [];
  for (const a of document.querySelectorAll('a[href*="/video/"]')) {
    const m = /\\/video\\/(\\d{15,20})/.exec(a.getAttribute('href') || '');
    if (!m || seen.has(m[1])) continue;
    seen.add(m[1]);
    // 只信作品卡本身（<li> 或 <a>）。以前往上爬 8 层找「带数字的节点」，
    // 页面懒加载时卡片还没水合，会一路爬到含主页头部（昵称 + 粉丝数）的容器，
    // 把「昵称 / 粉丝数」当成每一条作品的「标题 / 点赞」。卡里读不到就留空，
    // 让上层记为未知，绝不拿页面其它区域的数字冒充作品数据。
    const linesOf = (node) => (node.innerText || '').split('\\n').map(s => s.trim()).filter(Boolean);
    const isCardText = (text) =>
      text.length >= 2 && text.some(s => /^\\d+(?:\\.\\d+)?\\s*(?:万|w|W)?$/.test(s));
    const card = a.closest('li');
    let lines = [];
    if (card && isCardText(linesOf(card))) lines = linesOf(card);
    else if (isCardText(linesOf(a))) lines = linesOf(a);
    out.push({ id: m[1], lines });
  }
  return out;
})()`;

/**
 * 小红书主页作品卡。模板来自公开 PC 端 bundle：`section.note-item[data-note-id]`，
 * 标题在 `.footer .title`，点赞在 `.like-wrapper .count`（0 赞时文案是「赞」），
 * 置顶标记是 `.top-wrapper` 里的「置顶」。类名是稳定语义名（不像抖音是哈希），
 * 但仍保留 `/explore/<id>` 链接兜底，页面换壳时还能读到 id。
 */
const XHS_PROFILE_CARD_QUERY = `(() => {
  const seen = new Set();
  const out = [];
  const roots = Array.from(document.querySelectorAll('section.note-item, .note-item'));
  if (!roots.length) {
    for (const a of document.querySelectorAll('a[href*="/explore/"]')) {
      const root = a.closest('section') || a.parentElement;
      if (root) roots.push(root);
    }
  }
  const textOf = (el) => (el && el.innerText ? el.innerText.trim() : '');
  for (const root of roots) {
    let id = root.getAttribute('data-note-id') || '';
    if (!/^[0-9a-f]{24}$/i.test(id)) {
      const a = root.querySelector('a[href*="/explore/"]');
      const m = /\\/explore\\/([0-9a-f]{24})/i.exec((a && a.getAttribute('href')) || '');
      id = m ? m[1] : '';
    }
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const top = root.querySelector('.top-wrapper') || root.querySelector('.top-tag-area');
    const pinned = !!top && /置顶/.test(textOf(top));
    const countEl = root.querySelector('.like-wrapper .count');
    const likesEl = countEl || root.querySelector('.like-wrapper');
    // 没有任何点赞节点才算「未知」（null）；节点存在但文案为空 = 0 赞。
    const likesText = likesEl ? textOf(likesEl) : null;
    const titleEl = root.querySelector('.footer .title') || root.querySelector('.title');
    out.push({ id, pinned, likesText, title: textOf(titleEl) });
  }
  return out;
})()`;

/**
 * 抖音搜索结果页的**作品卡**（`?type=video`）。
 *
 * 2026-12 起搜索卡不再给作者链 `/user/MS4w…`，DOM 里只剩 `@昵称` 文案；
 * 作者 sec_uid 仍在卡片的 React fiber `memoizedProps.awemeInfo.authorInfo` 里
 * （同一份数据还带精确的 diggCount / desc）。优先读 fiber，读不到再退回旧 DOM
 * 路径（卡内同时有作品链接与作者链接的最小祖先）。
 */
const SEARCH_WORK_QUERY = `(() => {
  const seen = new Set();
  const out = [];
  const awemeFromFiber = (start, id) => {
    let el = start;
    for (let depth = 0; depth < 8 && el; depth += 1) {
      const keys = Object.keys(el);
      for (const k of keys) {
        if (k.indexOf('__reactFiber$') !== 0) continue;
        let f = el[k];
        for (let up = 0; up < 15 && f; up += 1) {
          const p = f.memoizedProps;
          if (p && p.awemeInfo && String(p.awemeInfo.awemeId) === id) return p.awemeInfo;
          f = f.return;
        }
      }
      el = el.parentElement;
    }
    return null;
  };
  for (const a of document.querySelectorAll('a[href*="/video/"]')) {
    const m = /\\/video\\/(\\d{15,20})/.exec(a.getAttribute('href') || '');
    if (!m || seen.has(m[1])) continue;
    const ai = awemeFromFiber(a, m[1]);
    if (ai && ai.authorInfo && ai.authorInfo.secUid) {
      seen.add(m[1]);
      const lines = [];
      if (ai.stats && typeof ai.stats.diggCount === 'number') lines.push(String(ai.stats.diggCount));
      const desc = ai.desc || ai.caption || '';
      if (desc) lines.push(desc);
      out.push({
        id: m[1],
        lines,
        userId: ai.authorInfo.secUid,
        nickname: ai.authorInfo.nickname || '',
      });
      continue;
    }
    let node = a;
    let card = null;
    let authorA = null;
    for (let up = 0; up < 13 && node; up += 1) {
      // 卡本身可能就是 <a>（整卡可点）：先查当前节点，再往上爬。
      const author = node.querySelector('a[href*="/user/"]');
      if (author) {
        const text = (node.innerText || '').split('\\n').map(s => s.trim()).filter(Boolean);
        if (text.length >= 2 && text.length <= 80) {
          const ids = new Set();
          for (const va of node.querySelectorAll('a[href*="/video/"]')) {
            const vm = /\\/video\\/(\\d{15,20})/.exec(va.getAttribute('href') || '');
            if (vm) ids.add(vm[1]);
          }
          if (ids.size <= 4) {
            card = node;
            authorA = author;
            break;
          }
        }
      }
      node = node.parentElement;
    }
    if (!card || !authorA) continue;
    const um = /\\/user\\/(MS4w[A-Za-z0-9_-]{10,})/.exec(authorA.getAttribute('href') || '');
    if (!um) continue;
    seen.add(m[1]);
    const lines = (card.innerText || '').split('\\n').map(s => s.trim()).filter(Boolean);
    out.push({
      id: m[1],
      lines,
      userId: um[1],
      nickname: (authorA.innerText || '').trim().split('\\n')[0].trim(),
    });
  }
  return out;
})()`;

/**
 * 小红书搜索结果页的**作品卡**（默认笔记结果页）。
 *
 * 卡片仍是 `section.note-item`（与主页同一种语义节点），但多了作者链接
 * `/user/profile/<24hex>`。点赞读 `.like-wrapper .count`，标题读 `.footer .title`，
 * 作者读 `.author .name` / `.name`，缺了退回作者链接文字。
 */
const XHS_SEARCH_WORK_QUERY = `(() => {
  const seen = new Set();
  const out = [];
  const roots = Array.from(document.querySelectorAll('section.note-item, .note-item'));
  if (!roots.length) {
    // 类名改版时退回到链接结构：从笔记链接往上找「含作者主页链接」的最小祖先。
    const seenRoots = new Set();
    for (const a of document.querySelectorAll('a[href*="/explore/"], a[href*="/search_result/"]')) {
      let node = a;
      let root = null;
      for (let up = 0; up < 10 && node; up += 1) {
        const profiles = node.querySelectorAll ? node.querySelectorAll('a[href*="/user/profile/"]').length : 0;
        if (profiles > 2) break;
        if (profiles >= 1) {
          root = node;
          break;
        }
        node = node.parentElement;
      }
      if (root && !seenRoots.has(root)) {
        seenRoots.add(root);
        roots.push(root);
      }
    }
  }
  const textOf = (el) => (el && el.innerText ? el.innerText.trim() : '');
  for (const root of roots) {
    let id = root.getAttribute('data-note-id') || '';
    if (!/^[0-9a-f]{24}$/i.test(id)) {
      const a = root.querySelector('a[href*="/explore/"], a[href*="/search_result/"]');
      const m = /\\/(?:explore|search_result)\\/([0-9a-f]{24})/i.exec((a && a.getAttribute('href')) || '');
      id = m ? m[1] : '';
    }
    if (!id || seen.has(id)) continue;
    const authorA = root.querySelector('a[href*="/user/profile/"]');
    if (!authorA) continue;
    const um = /\\/user\\/profile\\/([0-9a-f]{24})/i.exec(authorA.getAttribute('href') || '');
    if (!um) continue;
    seen.add(id);
    const countEl = root.querySelector('.like-wrapper .count');
    const likesEl = countEl || root.querySelector('.like-wrapper');
    const likesText = likesEl ? textOf(likesEl) : null;
    const titleEl = root.querySelector('.footer .title') || root.querySelector('.title');
    const nameEl =
      root.querySelector('.author .name') ||
      root.querySelector('.author-wrapper .name') ||
      root.querySelector('.name');
    const nickname = (textOf(nameEl) || textOf(authorA)).split('\\n')[0].trim();
    out.push({ id, likesText, title: textOf(titleEl), userId: um[1], nickname });
  }
  return out;
})()`;

function benchSearchWorkQuery(platform: BenchPlatformId): string {
  return platform === 'xiaohongshu' ? XHS_SEARCH_WORK_QUERY : SEARCH_WORK_QUERY;
}

/**
 * 解析不到作品卡时的现场快照：用来区分「页面没渲染 / 没登录」和「DOM 有卡但
 * 选择器对不上」。只读计数，不吐页面正文（可能带登录态信息）。
 */
const SEARCH_DIAG_QUERY = `(() => ({
  href: location.href,
  ready: document.readyState,
  title: document.title,
  textLines: (((document.body && document.body.innerText) || '').split('\\n').filter(s => s.trim())).length,
  videoLinks: document.querySelectorAll('a[href*="/video/"]').length,
  noteItems: document.querySelectorAll('section.note-item, .note-item').length,
  noteLinks: document.querySelectorAll('a[href*="/explore/"], a[href*="/search_result/"]').length,
  userLinks: document.querySelectorAll('a[href*="/user/"]').length,
}))()`;

function formatSearchDiag(raw: unknown): string {
  if (!raw || typeof raw !== 'object') return 'diag=unavailable';
  const r = raw as Record<string, unknown>;
  const field = (key: string): string =>
    typeof r[key] === 'string' || typeof r[key] === 'number' ? String(r[key]) : '?';
  return (
    `diag: href=${field('href')} ready=${field('ready')} title=${field('title')} ` +
    `textLines=${field('textLines')} videoLinks=${field('videoLinks')} ` +
    `noteItems=${field('noteItems')} noteLinks=${field('noteLinks')} userLinks=${field('userLinks')}`
  );
}

/** 搜索页作品卡 + 作者身份。「爆款作品 → 作者」链条的输入单元。 */
export interface SearchWorkCard extends DomWorkCard {
  userId: string;
  authorName: string;
}

/** 页面返回的原始作品卡（带作者）→ `SearchWorkCard`。 */
export function worksFromSearchEval(
  raw: unknown,
  platform: BenchPlatformId = 'douyin',
): SearchWorkCard[] {
  if (!Array.isArray(raw)) return [];
  const isXhs = platform === 'xiaohongshu';
  const validUser = isXhs ? /^[0-9a-f]{24}$/i : /^MS4w[A-Za-z0-9_-]{10,}$/;
  const byId = new Map<string, SearchWorkCard>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const userId = typeof row.userId === 'string' ? row.userId : '';
    if (!validUser.test(userId)) continue;
    const parsed = cardsFromEval([row], platform)[0];
    if (!parsed || byId.has(parsed.awemeId)) continue;
    const nickname = typeof row.nickname === 'string' ? row.nickname.trim() : '';
    byId.set(parsed.awemeId, { ...parsed, userId, authorName: nickname || '(unnamed)' });
  }
  return [...byId.values()];
}

/** 关键词搜索页里按热度筛出来的作者。 */
export interface HotWorkAuthor {
  userId: string;
  nickname: string;
  /** 该作者在搜索结果里点赞最高的一条作品（作者排序依据）。 */
  topWorkLikes: number;
  /** 该作者达到点赞下限的作品条数。 */
  hotWorks: number;
  /** 最高赞作品标题，便于判断方向。 */
  sampleTitle: string;
}

/**
 * 爆款作品 → 作者（纯函数）。
 *
 * 先过滤 `likes >= minLikes` 的作品（未知点赞不算爆款），按点赞降序，再按作者去重：
 * 作者顺序 = 其最高赞作品在结果里的顺序。`minLikes = 0` 也要求作品读到了点赞数，
 * 否则没法证明它是爆款。
 */
export function hotWorkAuthorsFromWorks(
  works: SearchWorkCard[],
  minLikes: number,
): { authors: HotWorkAuthor[]; rawWorks: number; belowLikes: number } {
  const hot = works.filter((w) => w.likes !== null && w.likes >= minLikes);
  const sorted = [...hot].sort((a, b) => (b.likes ?? 0) - (a.likes ?? 0));
  const byAuthor = new Map<string, HotWorkAuthor>();
  for (const work of sorted) {
    const prev = byAuthor.get(work.userId);
    if (prev) {
      prev.hotWorks += 1;
      if (prev.nickname === '(unnamed)' && work.authorName && work.authorName !== '(unnamed)') {
        prev.nickname = work.authorName;
      }
      continue;
    }
    byAuthor.set(work.userId, {
      userId: work.userId,
      nickname: work.authorName || '(unnamed)',
      topWorkLikes: work.likes ?? 0,
      hotWorks: 1,
      sampleTitle: work.title,
    });
  }
  return {
    authors: [...byAuthor.values()],
    rawWorks: works.length,
    belowLikes: works.length - hot.length,
  };
}

/**
 * 主页头部（粉丝 / 获赞 / 简介）的 DOM 查询。
 *
 * 主页头之后的文字会混进作品网格（里面的数字是单条作品点赞，不是粉丝数），
 * 所以只取页面开头前 80 行里的统计行；简介优先语义节点，缺了才用头部非统计行兜底
 * （卖家中转等信号经常写在简介里，宁可有噪声也不能漏判）。
 */
const PROFILE_HEADER_QUERY = `(() => {
  const bodyText = document.body ? document.body.innerText || '' : '';
  const lines = bodyText.split('\\n').map(s => s.trim()).filter(Boolean);
  const head = lines.slice(0, 80);
  const statValue = (sel) => {
    const el = document.querySelector(sel);
    if (!el) return '';
    const parts = (el.innerText || '').split('\\n').map(s => s.trim()).filter(Boolean);
    return parts.length ? parts[parts.length - 1] : '';
  };
  // 2026-12 起主页统计是「标签一行、数字一行」的独立节点，按行拼不出
  // 「粉丝 45.5万」，直接读节点再拼回 parseDouyinStats 认识的形式。
  let stats = [];
  const fans = statValue('[data-e2e="user-info-fans"]');
  const likes = statValue('[data-e2e="user-info-like"]');
  if (fans) stats.push('粉丝 ' + fans);
  if (likes) stats.push('获赞 ' + likes);
  if (!stats.length) {
    // 小红书等主页把「数字」「标签」拆成相邻两行（45 / 关注 / 411 / 粉丝 / 1.2万 / 获赞与收藏），
    // 只留标签行会让 parseXhsStats 拿不到数字；命中行连同前后各一行一起拼回可解析的形态。
    const isStatLine = (line) =>
      /^(?:粉丝数?|获赞与收藏|获赞)$/.test(line) ||
      /^(?:粉丝数?|获赞与收藏|获赞)[ \\t]*[\\d.]+/.test(line) ||
      /^[\\d.]+[ \\t]*(?:万|w|W|萬|亿)?[ \\t]*(?:粉丝数?|获赞与收藏|获赞)$/.test(line);
    const pairs = [];
    head.forEach((line, i) => {
      if (!isStatLine(line)) return;
      pairs.push(head.slice(Math.max(0, i - 1), i + 2).join(' '));
    });
    stats = pairs.slice(0, 12);
  }
  let bio = '';
  const selectors = ['[data-e2e="user-bio"]', '.user-bio', '.user-desc', '.user-info .desc', '.user-info .user-desc'];
  for (const sel of selectors) {
    const el = document.querySelector(sel);
    if (el && el.innerText && el.innerText.trim()) {
      bio = el.innerText.trim().slice(0, 240);
      break;
    }
  }
  if (!bio) {
    const info = document.querySelector('[data-e2e="user-info"]');
    if (info) {
      const skip = /^(关注|粉丝|获赞|更多|加入TA的群聊|分享主页|私信)$|^[\\d.]+\\s*(?:万|w|W|萬|亿)?$|^抖音号|^IP属地/;
      const leaves = Array.from(info.querySelectorAll('*'))
        .filter(el => el.children.length === 0)
        .map(el => (el.innerText || '').trim())
        .filter(t => t.length >= 4 && !skip.test(t));
      bio = leaves.slice(0, 2).join(' ').slice(0, 240);
    }
  }
  if (!bio) {
    const extra = head.filter(s => !/获赞|粉丝|关注|抖音号|小红书号/.test(s));
    bio = extra.slice(0, 6).join(' ').slice(0, 240);
  }
  return { stats, bio };
})()`;

export interface ProfileHeaderStats {
  followerCount: number | null;
  totalFavorited: number | null;
  bio: string;
}

/**
 * 主页头 DOM 结果 → 粉丝数 / 获赞数 / 简介。
 * 数字全部走 `parseCount`；解析不出来是 `null`（未知），不编 0。
 */
export function profileHeaderFromEval(
  raw: unknown,
  platform: BenchPlatformId = 'douyin',
): ProfileHeaderStats {
  const empty: ProfileHeaderStats = { followerCount: null, totalFavorited: null, bio: '' };
  if (!raw || typeof raw !== 'object') return empty;
  const row = raw as Record<string, unknown>;
  const stats = Array.isArray(row.stats)
    ? row.stats.filter((line): line is string => typeof line === 'string')
    : [];
  const parsed = platform === 'xiaohongshu' ? parseXhsStats(stats.join('\n')) : parseDouyinStats(stats.join('\n'));
  const bio = typeof row.bio === 'string' ? row.bio.trim() : '';
  return { ...parsed, bio };
}

function benchProfileCardQuery(platform: BenchPlatformId): string {
  return platform === 'xiaohongshu' ? XHS_PROFILE_CARD_QUERY : PROFILE_CARD_QUERY;
}

function xhsCardsFromEval(raw: unknown): DomWorkCard[] {
  if (!Array.isArray(raw)) return [];
  const cards: DomWorkCard[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const id = typeof row.id === 'string' ? row.id : '';
    if (!/^[0-9a-f]{24}$/i.test(id)) continue;
    // 小红书 0 赞在结果页显示「赞」，在主页网格里文案为空；两种都按 0 计。
    // 只有完全没有点赞节点（null）才算未知，不能把未知混成 0。
    const likesText = typeof row.likesText === 'string' ? row.likesText.trim() : null;
    const likes = likesText === null ? null : likesText === '' || likesText === '赞' ? 0 : parseCount(likesText);
    const title = typeof row.title === 'string' ? row.title.trim() : '';
    cards.push({ awemeId: id, pinned: row.pinned === true, likes, title });
  }
  return cards;
}

/** 页面返回的原始卡 → `DomWorkCard`。查询结果不是数组就是「没读到」。 */
export function cardsFromEval(raw: unknown, platform: BenchPlatformId = 'douyin'): DomWorkCard[] {
  if (platform === 'xiaohongshu') return xhsCardsFromEval(raw);
  if (!Array.isArray(raw)) return [];
  const cards: DomWorkCard[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const id = typeof row.id === 'string' ? row.id : '';
    const lines = Array.isArray(row.lines) ? row.lines.filter((l): l is string => typeof l === 'string') : [];
    if (!/^\d{15,20}$/.test(id)) continue;
    cards.push(cardFromLines(id, lines));
  }
  return cards;
}

/**
 * 主页翻页的停止判定。纯函数，单测钉住 —— 这个条件判错会让样本不足，
 * 而样本不足的方向是「判死」（凑不满 10 条就过不了均值门槛），静默且不可复现。
 *
 * 返回 `covered` 的两种情况，样本才是完整的：
 *   - `walkedToEnd`：走完全部作品，能拿到的都拿到了；
 *   - 已载入 ≥ `needed` 条：门槛只用最近 N 条，后面的再旧也用不上。
 * `stalled` = 连滚两轮拿不到新页（登录墙 / 没有滚动容器），再滚也是空转。
 */
export type ProfileWalkDecision = 'covered' | 'stalled' | 'continue';

/**
 * 可计入门槛的样本数：小红书主页缺少点赞节点的卡不能让滚动提前停止，
 * 只数真正拿到点赞数的样本（只有「缺失点赞节点」才算未知，空文案按 0 计）。
 */
export function usableProfileSampleCount(
  items: Array<Record<string, unknown>>,
  needed: number,
  platform: BenchPlatformId,
): number {
  if (platform !== 'xiaohongshu') return items.length;
  return items.slice(0, needed).filter((item) => {
    const stats = item.statistics as Record<string, unknown> | undefined;
    return typeof stats?.digg_count === 'number';
  }).length;
}

export function profileWalkDecision(state: {
  walkedToEnd: boolean;
  itemCount: number;
  needed: number;
  learnedAnything: boolean;
  round: number;
}): ProfileWalkDecision {
  if (state.walkedToEnd) return 'covered';
  if (state.itemCount >= state.needed) return 'covered';
  if (!state.learnedAnything && state.round > 1) return 'stalled';
  return 'continue';
}

/**
 * 一个主页要滚几轮才够。
 *
 * 门槛只看最近 N 条，够 N 条就停 —— 滚下去只会拿到更旧的。`stalled` 兜住
 * 「滚了也不出新卡」的情况，否则登录墙会让这个号空转到轮次上限。
 */
const PROFILE_MAX_ROUNDS = 16;
const PROFILE_SCROLL_PX = 1400;

interface ProfileWalk {
  /** 喂 `summarizeRecentLikes`（要 `create_time` 排序、`statistics.digg_count` 取均值）。 */
  items: Array<Record<string, unknown>>;
  /** 读了几轮才收手；诊断用。 */
  rounds: number;
}

/**
 * 只读 DOM 采一页主页 —— 不碰 `aweme/post`。
 *
 * 为什么不再解析 XHR：那条响应体确实带着精确的 `digg_count` 和 `create_time`，但它
 * 会被限流（`status_code=0` 的伪成功 / 空 200），而 `browser net` 只有 40 条环形
 * 窗口，心跳一刷就挤掉。DOM 里的卡是页面已经渲染出来的东西，读到多少就是多少，
 * 不存在「拿不到就是未知」的二义。
 *
 * 发布时间取自卡里 `/video/<id>` 的雪花 id（`awemeIdToSec`）—— 卡片上没有日期文本，
 * 而「最近 10 条」的「最近」要靠它排序，不能只信 DOM 顺序。点赞数是卡里那行纯数字文案。
 * 置顶卡必须排除：它的时间可以是一年前，混进「最近」就是假数据。
 */
async function captureProfilePages(
  base: Record<string, unknown>,
  needed: number,
  platform: BenchPlatformId,
): Promise<ProfileWalk> {
  const byId = new Map<string, Record<string, unknown>>();
  let walkedToEnd = false;
  let rounds = 0;

  // 主页是客户端渲染的：navigate 返回时 DOM 常常还是空的，直接进循环会被
  // profileWalkDecision 判成 stalled（实测 0 条作品）。按真实时间等到第一批作品卡
  // 出现（最多 15s）；读到的这批直接交给第 0 轮，不重复 eval。
  let prefetched: DomWorkCard[] | null = await waitForRendered(
    async () => cardsFromEval(await evalInPage(base, benchProfileCardQuery(platform)), platform),
    // 卡壳先于文字水合出现；只看「anchor 在」会立刻结束等待，然后读到一排空标题。
    (cards) => cards.some((card) => card.title !== '' && card.likes !== null),
    { timeoutMs: BENCH_PROFILE_RENDER_WAIT_MS },
  );

  for (let round = 0; round < PROFILE_MAX_ROUNDS; round += 1) {
    rounds = round + 1;
    let learnedAnything = false;
    const cards =
      prefetched ?? cardsFromEval(await evalInPage(base, benchProfileCardQuery(platform)), platform);
    prefetched = null;
    for (const card of cards) {
      // 置顶卡不是「最近发布」，排除。它的 id 仍会出现在推荐流里，靠这个标志区分。
      if (card.pinned) continue;
      const existing = byId.get(card.awemeId);
      if (existing) {
        // 小红书卡片离屏时点赞节点还没水合；滚动后同一 id 带出数值时要补上。
        const stats = existing.statistics as Record<string, unknown> | undefined;
        if (card.likes !== null && typeof stats?.digg_count !== 'number') {
          existing.statistics = { digg_count: card.likes };
          learnedAnything = true;
        }
        if (!existing.title && card.title) {
          existing.title = card.title;
          learnedAnything = true;
        }
        continue;
      }
      let item: Record<string, unknown>;
      if (platform === 'douyin') {
        const created = awemeIdToSec(card.awemeId);
        if (created === null) continue;
        item = {
          aweme_id: card.awemeId,
          create_time: created,
          title: card.title,
          statistics: card.likes === null ? {} : { digg_count: card.likes },
        };
      } else {
        // 小红书 note id 不是雪花号，推不出发布时间；主页默认按最新排序，
        // DOM 顺序就是时间顺序（置顶已剔除），不做假时间排序。
        item = {
          note_id: card.awemeId,
          title: card.title,
          statistics: card.likes === null ? {} : { digg_count: card.likes },
        };
      }
      learnedAnything = true;
      byId.set(card.awemeId, item);
    }

    const decision = profileWalkDecision({
      walkedToEnd,
      itemCount: usableProfileSampleCount([...byId.values()], needed, platform),
      needed,
      learnedAnything,
      round,
    });
    if (decision === 'covered') break;
    if (decision === 'stalled') break;

    const scroll = await humanScroll(base, PROFILE_SCROLL_PX);
    if (!scroll.ok) break;
    if (scroll.atBottom) walkedToEnd = true;
    // 滚到底却一条新的都没有：剩下的作品早就被渲染过，再滚是空转。
    if (scroll.atBottom && !scroll.moved) learnedAnything = false;
    // 滚动触发的懒加载也是异步的：等新卡出现（或离屏卡补上点赞）再进下一轮，
    // 否则 fast 模式下连着两轮读到同一份旧 DOM 会被 profileWalkDecision 判死。
    prefetched = await waitForRendered(
      async () => cardsFromEval(await evalInPage(base, benchProfileCardQuery(platform)), platform),
      (cards) =>
        cards.some((card) => {
          if (card.pinned) return false;
          if (card.title === '' || card.likes === null) return false;
          const existing = byId.get(card.awemeId);
          if (!existing) return true;
          const stats = existing.statistics as Record<string, unknown> | undefined;
          return card.likes !== null && typeof stats?.digg_count !== 'number';
        }),
      { timeoutMs: BENCH_SCROLL_SETTLE_MS },
    );
  }

  return { items: [...byId.values()], rounds };
}

/**
 * 一条门槛说明，人读 + JSON 都用它，口径只有一处。
 */
function benchGateLine(gates: BenchGates, platform: BenchPlatformId): string {
  const heatNote =
    platform === 'xiaohongshu'
      ? '热度只认点赞均值，不写成播放量'
      : '热度只认点赞，抖音 play_count 恒为 0，不写成播放量';
  const fanRange =
    gates.maxFollowers > 0
      ? `${gates.minFollowers}–${gates.maxFollowers}`
      : `≥${gates.minFollowers}`;
  const rankNote =
    gates.targetFollowers > 0
      ? `爆款作品作者按离 ${gates.targetFollowers} 最近取 top${gates.topFans}`
      : `爆款作品作者取粉丝 top${gates.topFans}`;
  return (
    `口径：搜爆款作品（≥${gates.minLikes} 赞）→ 作者开主页筛 / ` +
    `粉丝 ${fanRange}（${rankNote}）/ ` +
    `最近 ${gates.sampleSize} 条作品点赞均值 ≥${gates.minLikes}（${heatNote}）`
  );
}

interface BenchGates {
  minLikes: number;
  minFollowers: number;
  maxFollowers: number;
  targetFollowers: number;
  sampleSize: number;
  topFans: number;
}

/**
 * `hamuna browser bench-find` 的执行体：一次跑完「搜爆款作品 → 按点赞筛作品并
 * 去重出作者 → 开作者主页读头部统计筛同量级 / 剔卖家 → 逐个开主页 → 算最近
 * 10 条点赞均值」。
 *
 * 为什么从作品反查作者：用户搜索按昵称 / 简介命中，方向词（人群处境、场景）根本
 * 不保证出现在账号资料里；作品搜索按内容命中，「谁在这个题材上做出过爆款」才可验证。
 * 作者拿到后再按同量级粉丝区间与卖家信号筛，沿用原来的门槛判定。
 *
 * 只读、不落库。候选要人点头才 `ops add benchmark`。
 */
async function runBenchFind(
  body: Record<string, unknown>,
  jsonMode: boolean,
): Promise<Record<string, unknown>> {
  const keyword = String(body.keyword ?? '').trim();
  const platform: BenchPlatformId =
    typeof body.platform === 'string' && isBenchPlatform(body.platform) ? body.platform : 'douyin';
  const platformLabel = platform === 'xiaohongshu' ? '小红书' : '抖音';
  const gates: BenchGates = {
    minLikes: Number(body.minLikes),
    minFollowers: Number(body.minFollowers),
    maxFollowers: Number(body.maxFollowers ?? 0),
    targetFollowers: Number(body.targetFollowers ?? 0),
    sampleSize: Number(body.sampleSize),
    topFans: Number(body.topFans),
  };
  // Only the two browser-scoping keys travel on to Rust; the gate numbers are
  // ours, and an unknown field would be a schema lie on every call.
  const base: Record<string, unknown> = {};
  if (typeof body.sessionId === 'string') base.sessionId = body.sessionId;
  if (typeof body.workspace === 'string') base.workspace = body.workspace;
  const searchUrl = benchSearchUrl(platform, keyword);

  const opened = await callApi('browser/navigate', { ...base, url: searchUrl });
  if (!opened.success) {
    console.error(`Error: 打不开搜索页 — ${String(opened.error ?? 'unknown error')}`);
    return { success: false, error: 'SEARCH_UNREACHABLE' };
  }
  // 搜索结果卡是客户端渲染的，导航返回时 DOM 还可能是空的。按真实时间等作品卡
  // 出现（不是固定轮次 —— fast 模式下固定 40 轮只剩几秒）；再滚两轮拿更多作品，
  // 避免前几条全是同一个作者。滚动后的懒加载同样要等渲染。
  let works: SearchWorkCard[] = [];
  const readSearchWorks = async (): Promise<SearchWorkCard[]> =>
    worksFromSearchEval(await evalInPage(base, benchSearchWorkQuery(platform)), platform);
  const mergeWorks = (parsed: SearchWorkCard[]): void => {
    if (!parsed.length) return;
    const byId = new Map(works.map((w) => [w.awemeId, w]));
    for (const w of parsed) if (!byId.has(w.awemeId)) byId.set(w.awemeId, w);
    works = [...byId.values()];
  };
  mergeWorks(await waitForRendered(readSearchWorks, (parsed) => parsed.length > 0));
  if (works.length > 0) {
    for (let round = 0; round < 2; round += 1) {
      const scroll = await humanScroll(base, 1200);
      if (!scroll.ok) break;
      const beforeIds = new Set(works.map((w) => w.awemeId));
      mergeWorks(
        await waitForRendered(
          readSearchWorks,
          (parsed) => parsed.some((w) => !beforeIds.has(w.awemeId)),
          { timeoutMs: BENCH_SCROLL_SETTLE_MS },
        ),
      );
      if (scroll.atBottom) break;
    }
  }
  if (!works.length) {
    // 没作品不等于「这个词没有人」：没登录 / 验证码 / 页面还没渲染都会是空。
    // 打一份 DOM 现场，区分「页面空」和「有卡但选择器对不上」。
    const diag = await evalInPage(base, SEARCH_DIAG_QUERY);
    console.error(
      'Error: 搜索页没有解析到作品卡。这通常是登录态或页面渲染问题，' +
        `不是「这个词没有人」。确认浏览器已登录${platformLabel}后重试：\n` +
        `  hamuna browser open "${searchUrl}" --workspace <本工作区>\n` +
        `  ${formatSearchDiag(diag)}`,
    );
    return { success: false, error: 'NO_CANDIDATES' };
  }

  // 关键词 → 爆款作品 → 作者。点赞未知的作品不算爆款（无法证明）。
  const hot = hotWorkAuthorsFromWorks(works, gates.minLikes);
  if (!hot.authors.length) {
    console.error(
      `Error: 搜索页读到 ${hot.rawWorks} 条作品，但没有点赞 ≥${gates.minLikes} 的爆款作品。` +
        '降低 --min-likes 或换关键词再试。',
    );
    return { success: false, error: 'NO_CANDIDATES_AFTER_FILTER' };
  }

  // 开作者主页读头部统计（粉丝 / 获赞 / 简介）。巡检数给 3× topN（下限 12），
  // 留出被卖家 / 区间外剔掉后的余量；等头部数字渲染出来再判，不要拿搜索卡猜。
  const authorPool = hot.authors.slice(0, Math.max(gates.topFans * 3, 12));
  const eligible: Array<
    HotWorkAuthor & { followerCount: number | null; totalFavorited: number | null; bio: string }
  > = [];
  let sellers = 0;
  let followerRange = 0;
  for (const [index, author] of authorPool.entries()) {
    if (index > 0) await (cliFastMode ? humanPause(80, 180) : humanPause(800, 1800));
    const profileUrl = benchProfileUrl(platform, author.userId);
    const nav = await callApi('browser/navigate', { ...base, url: profileUrl });
    if (!nav.success) {
      console.error(`  ${author.nickname}: 打不开主页 — ${String(nav.error ?? 'unknown error')}`);
    }
    // 主页头也是客户端渲染的。等到粉丝 / 获赞数字真的出来（或超时）再判：
    // bio 兜底常常先于统计数字渲染，拿 `bio !== ''` 当就绪信号会过早放行。
    const header: ProfileHeaderStats = await waitForRendered(
      async () => profileHeaderFromEval(await evalInPage(base, PROFILE_HEADER_QUERY), platform),
      (h) => h.followerCount !== null || h.totalFavorited !== null,
      { timeoutMs: BENCH_PROFILE_RENDER_WAIT_MS },
    );
    if (isSellerCard({ nickname: author.nickname, bio: header.bio })) {
      sellers += 1;
      continue;
    }
    if (header.followerCount !== null) {
      if (header.followerCount < gates.minFollowers) {
        followerRange += 1;
        continue;
      }
      if (gates.maxFollowers > 0 && header.followerCount > gates.maxFollowers) {
        followerRange += 1;
        continue;
      }
    }
    eligible.push({ ...author, ...header });
  }
  const filtered = {
    rawWorks: hot.rawWorks,
    belowLikes: hot.belowLikes,
    authors: hot.authors.length,
    inspected: authorPool.length,
    sellers,
    followerRange,
  };
  const pool = pickTopByFollowers(eligible, gates.topFans, gates.maxFollowers, gates.targetFollowers);
  if (!pool.length) {
    console.error(
      `Error: 爆款作品找到 ${hot.authors.length} 个作者（巡检 ${authorPool.length} 个），但预筛后没有候选` +
        `（卖家/中转/招商 ${sellers}，粉丝区间外 ${followerRange}）。` +
        '放宽 --min-followers / --max-followers 或换关键词再试。',
    );
    return { success: false, error: 'NO_CANDIDATES_AFTER_FILTER' };
  }
  if (sellers > 0 && sellers * 2 >= authorPool.length && !jsonMode) {
    console.error(
      `Warning: 巡检的 ${authorPool.length} 个爆款作品作者里有 ${sellers} 个是卖家/中转/招商号，` +
        '说明关键词偏向商品词。换成人群处境/场景词（如「大模型评测」「白嫖AI」）再搜通常能找到内容号。',
    );
  }

  if (!jsonMode) {
    console.log(
      `关键词「${keyword}」→ 读到 ${hot.rawWorks} 条作品（≥${gates.minLikes} 赞 ${hot.rawWorks - hot.belowLikes} 条` +
        ` → ${hot.authors.length} 个作者，巡检 ${authorPool.length}，卖家 ${sellers}，粉丝区间外 ${followerRange}）` +
        `→ 候选 top${gates.topFans}：`,
    );
    for (const p of pool) {
      console.log(
        `  ${p.nickname}  粉丝 ${fmtCount(p.followerCount)}  最高赞作品 ${fmtCount(p.topWorkLikes)}`,
      );
    }
    console.log('');
  }

  const rows: BenchCandidate[] = [];
  for (const [index, p] of pool.entries()) {
    // 每个主页之间停一会儿：默认节奏模拟人手；--fast 只留最短间隔。
    if (index > 0) await (cliFastMode ? humanPause(80, 180) : humanPause(1500, 3200));
    const profileUrl = benchProfileUrl(platform, p.userId);
    const nav = await callApi('browser/navigate', { ...base, url: profileUrl });
    if (!nav.success) {
      console.error(`  ${p.nickname}: 打不开主页 — ${String(nav.error ?? 'unknown error')}`);
    }
    const walked = await captureProfilePages(base, gates.sampleSize, platform);
    // 抖音按雪花 id 推出发布时刻倒序排，不靠推荐流 DOM 顺序；小红书的 note id
    // 不含时间，主页本身就是最新倒序，保留 DOM 顺序。
    const ordered =
      platform === 'douyin'
        ? [...walked.items].sort((a, b) => Number(b.create_time) - Number(a.create_time))
        : walked.items;
    const summary = summarizeRecentLikes(ordered, gates.sampleSize);
    rows.push(
      judgeCandidate(
        {
          platform,
          nickname: p.nickname,
          userId: p.userId,
          followerCount: p.followerCount,
          totalFavorited: p.totalFavorited,
          bio: p.bio,
          // 没读到作品 = 未知（`avgLikes: null` / sampleSize 0），不是「点赞为 0」。
          sampleSize: summary.sampleSize,
          avgLikes: summary.avgLikes,
          worksScanned: summary.worksScanned,
        },
        gates,
      ),
    );
  }

  if (jsonMode) {
    return {
      success: true,
      data: {
        platform,
        keyword,
        gates,
        filtered,
        note:
          platform === 'xiaohongshu'
            ? '候选来自搜索爆款作品的作者；点赞均值是唯一可算的热度，收藏/评论不进均值。'
            : '候选来自搜索爆款作品的作者；点赞均值是唯一可算的热度，抖音 statistics.play_count 恒为 0，不要当播放量用。',
        candidates: rows,
      },
    };
  }

  printBenchCandidates(rows, benchGateLine(gates, platform));
  return { success: true, data: { candidates: rows, filtered } };
}

/**
 * `hamuna browser profile-works`：一次命令完成「打开主页 → 滚到够条数 → 读 DOM 卡 →
 * 推发布时间 → 算均赞和中位数」。替代 Agent 自己拼 open/scroll/eval 多轮命令。
 * 只读、内部固定走快速采集节奏。
 */
async function runProfileWorks(
  body: Record<string, unknown>,
  jsonMode: boolean,
): Promise<Record<string, unknown>> {
  const url = String(body.url ?? '').trim();
  const platform: BenchPlatformId =
    typeof body.platform === 'string' && isBenchPlatform(body.platform) ? body.platform : 'douyin';
  const limit = Math.max(1, Number(body.limit ?? 30));
  const base: Record<string, unknown> = {};
  if (typeof body.sessionId === 'string') base.sessionId = body.sessionId;
  if (typeof body.workspace === 'string') base.workspace = body.workspace;

  const prevFast = cliFastMode;
  cliFastMode = true;
  try {
    const nav = await callApi('browser/navigate', { ...base, url });
    if (!nav.success) {
      console.error(`Error: 打不开主页 — ${String(nav.error ?? 'unknown error')}`);
      return { success: false, error: 'PROFILE_UNREACHABLE' };
    }
    const walked = await captureProfilePages(base, limit, platform);
    const ordered =
      platform === 'douyin'
        ? [...walked.items].sort((a, b) => Number(b.create_time) - Number(a.create_time))
        : walked.items;
    const works = ordered.slice(0, limit).map((item) => {
      const stats = (item.statistics ?? {}) as Record<string, unknown>;
      const likes = typeof stats.digg_count === 'number' ? stats.digg_count : null;
      const created = typeof item.create_time === 'number' ? item.create_time : null;
      return {
        id: String(item.aweme_id ?? item.note_id ?? ''),
        title: String(item.title ?? ''),
        likes,
        ...(created !== null
          ? { publishedAt: new Date(created * 1000).toISOString(), publishedSec: created }
          : {}),
      };
    });
    const summary = summarizeRecentLikes(ordered, limit);
    const likes = works.map((w) => w.likes).filter((n): n is number => typeof n === 'number').sort((a, b) => a - b);
    const medianLikes =
      likes.length === 0
        ? null
        : likes.length % 2 === 1
          ? likes[(likes.length - 1) / 2]!
          : Math.round((likes[likes.length / 2 - 1]! + likes[likes.length / 2]!) / 2);
    const data = {
      platform,
      url,
      rounds: walked.rounds,
      sampleSize: summary.sampleSize,
      avgLikes: summary.avgLikes,
      medianLikes,
      works,
    };
    if (!jsonMode) {
      console.log(`主页 ${url}`);
      console.log(
        `读到 ${works.length} 条作品（算均值 ${summary.sampleSize} 条）：均赞 ${fmtCount(summary.avgLikes)}，中位 ${fmtCount(medianLikes)}`,
      );
      for (const w of works) {
        const when = w.publishedAt ? w.publishedAt.slice(0, 10) : '—';
        console.log(`  ${when}  ${fmtCount(w.likes)}  ${w.title.slice(0, 40)}  (${w.id})`);
      }
    }
    return { success: true, data };
  } finally {
    cliFastMode = prevFast;
  }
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
  'hit',
  'benchmark',
  'material',
  'sku',
  'run',
] as const;

type OpsKind = (typeof OPS_KINDS)[number];

/**
 * 一轮最多记多少条输入快照。与 `src-tauri/src/ops_store.rs::OPS_RUN_MAX_SOURCES`
 * 保持一致（两侧都拦，哪边先到都会给出同一句话）。
 *
 * 上限只管**落库**：扫榜仍要全量喂给模型，少喂一条就漏一条机会。
 */
const OPS_RUN_MAX_SOURCES = 5;

/**
 * 天然键类型：id 能从别的字段推出来，所以 `update` 不要求 `--id`。
 *
 * 这类记录的 update 不要求 `--id`——调用方手上通常只有天然键，让它先 list
 * 一遍把 id 抄回来是白跑一趟（Rust 侧会用天然键找到同一条）。
 *
 * 方向 / 账号的天然键是平台；线索是 `(platform, commentId)`；对标账号是
 * `(platform, profileUrl)`；物料是 `path`（Rust 的 `upsert_material` 早就按它
 * 定位，`add` 同路径也是合并）。天然键少一半都定位不到唯一一条。
 */
const OPS_NATURAL_KEY: Partial<Record<OpsKind, string[]>> = {
  direction: ['platform'],
  account: ['platform'],
  clue: ['platform', 'commentId'],
  // 同一条作品被反复扫到只合并成一条，数字刷新、拆分更新。
  hit: ['platform', 'workUrl'],
  benchmark: ['platform', 'profileUrl'],
  // 少了这一条，`ops update material --path … --note …` 会在 CLI 这扇门被拒
  // 「requires --id」，而 skill 文档和面板的「一键分析」简报教的正是这条命令 ——
  // 写描述这条路整个是死的。Rust 侧一直是按 path 找的，缺的是 CLI 的准入。
  material: ['path'],
  // SKU 以名称/编码作为天然键；同名即同一条。
  sku: ['name'],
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
    { field: 'contentTypes', flag: 'content-types', type: 'list' },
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
    // 这条选题归到哪一轮运营。`--run-id` 不传 = 独立选题（老记录 / 临时起意）。
    { field: 'runId', flag: 'runId', type: 'text' },
    // 这条选题要宣传的 SKU（`skus[].id`）。不传 = 纯内容 / 还没定。
    { field: 'skuId', flag: 'skuId', type: 'text' },
    { field: 'note', flag: 'note', type: 'text' },
    // `--angle` 是**必填**，不是可选项：`ops-produce` 靠这句话定开头钩子，
    // 空着它只能重新猜一遍，而 `SKILL.md:158` 早已写明「必填」。之前只有文档
    // 这么写，CLI 没拦，台账里就真的漏出了三条空 angle 的选题。
    { field: 'angle', flag: 'angle', type: 'text', required: true },
    { field: 'status', flag: 'status', type: 'text' },
    { field: 'source', flag: 'source', type: 'text' },
    { field: 'hotness', flag: 'hotness', type: 'number' },
    { field: 'tags', flag: 'tag', type: 'list' },
    { field: 'sourceRefs', flag: 'ref', type: 'list' },
    // 形态与画幅：**人**在面板上确认开工时写下，Agent 只读不改。
    // 可选值 image_text / text_only / image_only / video_clip / video_aigc / video_oral；
    // 画幅 9:16 / 1:1 / 16:9。写错会被 Rust 拒（枚举反序列化）。
    { field: 'form', flag: 'form', type: 'text' },
    { field: 'formAspect', flag: 'formAspect', type: 'text' },
    // 内容体裁（G183），写入 `contentType` 字段。flag 不叫 --content-type：hit 已用它表媒体种类
    //（image_text / video），同名会让 Agent 把 `video` 传进体裁枚举。
    { field: 'contentType', flag: 'genre', type: 'text' },
    // 选题自检门（G137）：Agent 新建选题必须带一份通过校验的
    // `ops/topics/<slug>.check.json`。不标 required —— 人 / 更新不传；
    // 真正的裁决在 Rust store（Agent 新建缺它会拒）。
    { field: 'selfcheckFile', flag: 'selfcheckFile', type: 'text' },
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
    // 发布前「一句话押注」。置 ready 前必填（store 拒空），发布后冻结。
    { field: 'prediction', flag: 'prediction', type: 'text', fileFlag: 'predictionFile' },
  ],
  review: [
    { field: 'assetId', flag: 'assetId', type: 'text', required: true },
    { field: 'platform', flag: 'platform', type: 'text', required: true },
    { field: 'publishedAt', flag: 'publishedAt', type: 'text', required: true },
    { field: 'note', flag: 'note', type: 'text' },
    // 一条观众原话：复盘结论的证据常常就是这一句。留原文，长文本走文件。
    { field: 'commentSample', flag: 'commentSample', type: 'text', fileFlag: 'commentSampleFile' },
    // 发布前押注的对账结果：hit / partial / miss。空 = 还没对账。
    { field: 'predictionVerdict', flag: 'predictionVerdict', type: 'text' },
    // 曝光量：平台推出去多少次。和播放量是两个口径，点评率靠两者相除。
    { field: 'impressions', flag: 'impressions', type: 'number', group: 'metrics' },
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
    // 开工预填默认（G184）：不是授权凭据，Agent 可以读后按需帮人补默认；
    // 但登录态仍然不在白名单里。
    { field: 'defaultForm', flag: 'defaultForm', type: 'text' },
    { field: 'defaultAspect', flag: 'defaultAspect', type: 'text' },
    { field: 'defaultDurationSec', flag: 'defaultDurationSec', type: 'number' },
    { field: 'defaultMaxImages', flag: 'defaultMaxImages', type: 'number' },
    { field: 'defaultWordCount', flag: 'defaultWordCount', type: 'number' },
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
    // 这条评论挂在谁的作品下面。`own`（缺省）= 我们自己作品，复盘材料；
    // `benchmark` = 对标号作品，获客线索，只留 3 天。写 benchmark 必须同时给
    // `--benchmark-id`（store 会拒），否则一条线索看不出该去回谁。
    { field: 'origin', flag: 'origin', type: 'text' },
    { field: 'benchmarkId', flag: 'benchmarkId', type: 'text' },
    // 获客线索要能点回原文。
    { field: 'sourceUrl', flag: 'sourceUrl', type: 'text' },
    { field: 'intent', flag: 'intent', type: 'text' },
    { field: 'status', flag: 'status', type: 'text' },
    { field: 'note', flag: 'note', type: 'text' },
  ],
  hit: [
    { field: 'platform', flag: 'platform', type: 'text', required: true },
    // 天然键的一半：同一条作品被反复扫到只合并成一条，数字刷新、拆分更新。
    { field: 'workUrl', flag: 'workUrl', type: 'text', required: true },
    // 属于哪个对标账号。少它这条记录就只剩一个链接，读不出「谁爆的」。
    { field: 'benchmarkId', flag: 'benchmarkId', type: 'text', required: true },
    { field: 'title', flag: 'title', type: 'text' },
    { field: 'publishedAt', flag: 'publishedAt', type: 'text' },
    // 三个互动数。抖音主页卡片只给点赞约数，收藏 / 评论要进作品页才有精确值 ——
    // 读不到就不传（`null`），不拿别的数顶替。
    { field: 'likes', flag: 'likes', type: 'number' },
    { field: 'saves', flag: 'saves', type: 'number' },
    { field: 'comments', flag: 'comments', type: 'number' },
    // 两份分析都是长文本，照 --body-file 的先例走文件。
    { field: 'deconstruction', flag: 'deconstruction', type: 'text', fileFlag: 'deconstructionFile' },
    { field: 'copyAnalysis', flag: 'copyAnalysis', type: 'text', fileFlag: 'copyAnalysisFile' },
    // 视频风格标签：talking-head / alien-science / ancient-absurd / brainhole / other。
    // 选题定风格时按它聚合爆款权重，拆作品时顺手标，空 = 还没标。
    { field: 'style', flag: 'style', type: 'text' },
    // 采样时刻：这些数字是什么时候读到的。数字会过期，这一刻是保鲜期起点。
    { field: 'sampledAt', flag: 'sampledAt', type: 'text' },
    // 内容形态与封面/内页图链：只存 https URL，原图/原片拆完即删不落工作区。
    { field: 'contentType', flag: 'contentType', type: 'text' },
    { field: 'coverUrl', flag: 'coverUrl', type: 'text' },
    { field: 'images', flag: 'image', type: 'list' },
    // 图文拆解四块：封面图设计 / 内容页设计 / 文字内容 / 为何抓住用户。
    { field: 'coverDesign', flag: 'coverDesign', type: 'text', fileFlag: 'coverDesignFile' },
    { field: 'pageDesign', flag: 'pageDesign', type: 'text', fileFlag: 'pageDesignFile' },
    { field: 'textContent', flag: 'textContent', type: 'text', fileFlag: 'textContentFile' },
    { field: 'whyItWorks', flag: 'whyItWorks', type: 'text', fileFlag: 'whyItWorksFile' },
    // 视频镜头设计（--shot 一个 JSON 对象一镜，来自 storyboard.csv）与完整口播稿。
    { field: 'shots', flag: 'shot', type: 'jsonList' },
    { field: 'voiceover', flag: 'voiceover', type: 'text', fileFlag: 'voiceoverFile' },
  ],
  benchmark: [
    { field: 'platform', flag: 'platform', type: 'text', required: true },
    // 天然键的一半：同一个主页只能有一条对标。
    { field: 'profileUrl', flag: 'profileUrl', type: 'text', required: true },
    { field: 'name', flag: 'name', type: 'text' },
    { field: 'why', flag: 'why', type: 'text', fileFlag: 'whyFile' },
    { field: 'evidence', flag: 'evidence', type: 'text', fileFlag: 'evidenceFile' },
    { field: 'source', flag: 'source', type: 'text' },
    // 参照档位：role（可选对象）/ partner（伙伴）/ reference（大佬，只做趋势参考）。
    { field: 'tier', flag: 'tier', type: 'text' },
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
  sku: [
    // 天然键：SKU 名称或编码。
    { field: 'name', flag: 'name', type: 'text', required: true },
    // 多张图片路径，可重复传。
    { field: 'images', flag: 'image', type: 'list' },
    // 多个文本资料文件路径，可重复传。
    { field: 'textFiles', flag: 'textFiles', type: 'list' },
    // 多段文本，可重复传。
    { field: 'texts', flag: 'text', type: 'list' },
  ],
  run: [
    { field: 'platform', flag: 'platform', type: 'text' },
    // goal / sampledAt 是新建的骨架：没有目标就不知道这一轮要看什么，没有采样
    // 时刻就分不清输入过期没有。store 同样会拒空，这里提前拦是为了少一次往返。
    { field: 'goal', flag: 'goal', type: 'text', fileFlag: 'goalFile', required: true },
    { field: 'sampledAt', flag: 'sampledAt', type: 'text', required: true },
    // 输入快照，每条一个 JSON 对象 `{"url","title","metric","benchmarkId","hotlist"}`；
    // 新建时至少一条 `"hotlist": true`（G173，来自本轮 ops-signal 热榜扫描）。
    // 用 JSON 而不是 `url|title` 这种分隔串：metric 里常自带 `|` 以外的中文，
    // 而标题里出任何分隔符都会把一条输入劈成两条假记录。
    // `--run-source` 而不是 `--source`：topic 已有 `--source hotspot|benchmark`，
    // 同一个 flag 名字两种含义（一个是单值枚举、一个是可重复 JSON）会让
    // 「为什么第二个 --source 把第一个吃掉了」只能靠读源码才答得上来。
    { field: 'sources', flag: 'runSource', type: 'jsonList' },
    { field: 'conclusion', flag: 'conclusion', type: 'text', fileFlag: 'conclusionFile' },
    { field: 'blockedOn', flag: 'blockedOn', type: 'text', fileFlag: 'blockedOnFile' },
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
  { key: 'hits', kind: 'hit', label: 'Hits' },
  { key: 'benchmarks', kind: 'benchmark', label: 'Benchmarks' },
  { key: 'materials', kind: 'material', label: 'Materials' },
  { key: 'skus', kind: 'sku', label: 'SKUs' },
  { key: 'runs', kind: 'run', label: 'Runs' },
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
  const explicit = typeof flags.workspace === 'string'
    ? expandHomePrefix(flags.workspace.trim())
    : '';
  return explicit || undefined;
}

/**
 * `~` / `~/x` / `~\x` → home directory. A shell expands a bare `~` before the
 * CLI sees it, but quoted or programmatically spawned argv (agents, scripts)
 * arrives literal — and the browser profile key is a hash of the workspace
 * path, so a literal `~` becomes a second, empty profile with none of the
 * workspace's logins (2026-12-25 log: `~/.hamuna/projects/sino` → d065d3b1…).
 */
function expandHomePrefix(raw: string): string {
  return raw.replace(/^~(?=$|[\\/])/, homedir());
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
  const empty: string[] = [];
  for (const spec of OPS_FIELDS[kind]) {
    const value = readOpsField(spec, flags);
    if (value === undefined) {
      if (creating && spec.required) missing.push(opsFlagLabel(spec.flag));
      continue;
    }
    // 必填 = 不能空，不只是「要出现这个 flag」。`--angle ""` 会让下游
    // （`ops-produce` 拿它定开头钩子）读到空串。update 也拦，否则一次 update
    // 就能把必填清回去；未传仍是「不改」，不受影响。非必填的空串照常放行，
    // 那是补丁语义里显式清空字段的手段。
    if (spec.required && typeof value === 'string' && value.trim() === '') {
      empty.push(opsFlagLabel(spec.flag));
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
  if (empty.length > 0) {
    console.error(`Error: ${empty.join(' and ')} must not be empty.`);
    process.exit(2);
  }
  if (kind === 'direction' && Array.isArray(item.contentTypes)) {
    // 同时支持 `--content-types a --content-types b` 与 `--content-types a,b`。
    item.contentTypes = [...new Set(
      (item.contentTypes as unknown[])
        .flatMap((entry) => String(entry).split(','))
        .map((entry) => entry.trim())
        .filter(Boolean),
    )];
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
  if (kind === 'topic' && typeof item.selfcheckFile === 'string' && item.selfcheckFile.trim() !== '') {
    // 相对路径按调用时 cwd 解析成绝对路径：CLI 的工作目录与 admin API 后端
    // 拿到的 workspace root 可能是两回事，绝对路径让 Rust 侧只做存在性校验。
    item.selfcheckFile = resolvePath(process.cwd(), item.selfcheckFile.trim());
  }
  if (kind === 'run') {
    const sources = Array.isArray(item.sources) ? item.sources : [];
    if (Array.isArray(item.sources)) {
      // 一条输入的全部价值是事后能点回去。缺 url 的条目在 CLI 这扇门就挡掉，
      // 否则要等整轮跑完、Rust 把整个包体拒回来，报错还落在一个看不懂的位置。
      item.sources.forEach((entry, index) => {
        const url = (entry as Record<string, unknown>).url;
        if (typeof url !== 'string' || url.trim() === '') {
          console.error(`Error: --run-source #${index + 1} needs a "url" field.`);
          process.exit(2);
        }
      });
      // 上限与 `ops_store.rs::OPS_RUN_MAX_SOURCES` 一致。这里也拦一遍是为了让报错
      // 落在一个能看懂的位置，并顺带说清下一步：留分高的那几条，不是把榜缩水。
      if (item.sources.length > OPS_RUN_MAX_SOURCES) {
        console.error(
          `Error: a run records at most ${OPS_RUN_MAX_SOURCES} input snapshots, got ${item.sources.length}. ` +
            `Keep the top-scoring ones — the snapshot shows why this round decided what it did, ` +
            `not every row that was scanned.`,
        );
        process.exit(2);
      }
    }
    // G173：Agent 新建 run 至少一条来自本轮 ops-signal 热榜简报（`"hotlist": true`）。
    // store 同样会拒；CLI 提前拦是为了在能看懂的位置报错并说清接下来干什么。
    // update 不强求（老轮次 / 令牌回写都不带 sources）。
    if (
      creating &&
      !sources.some((entry) => (entry as Record<string, unknown>).hotlist === true)
    ) {
      console.error(
        'Error: a new run needs at least one hot-list input snapshot from this round\'s ops-signal scan (G173). ' +
          'Run ops-signal first (see ops-signal/references/hotlist-sources.md), then pass ' +
          '--run-source \'{"url":"https://www.douyin.com/hot/…","title":"…","metric":"…","hotlist":true}\'.',
      );
      process.exit(2);
    }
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
 * 写选题之前先对一遍轮次。
 *
 * WHY: `--run-id` 只是「可选字段」时，三个产出选题的调用点全都没传
 * （`ops-topic` / `ops-benchmark-analysis` / `hot-riding` 的示例命令里一个都没有），
 * 台账里就长出一批不属于任何一轮的选题。轮次视图按 `topic.runId === run.id` 精确
 * 匹配，这些选题在面板上永远不出现，而台账本身看不出任何异常 —— 断链的成本全落在
 * 下游：素材做完了、发出去了，第一屏还是空的那一轮。
 *
 * 校验的是「新造 / 改挂」的那一刻。老台账里的独立选题（`runId` 为空）照样能改其它
 * 字段，否则历史数据会变成只读；`--run-id ""` 在 update 里仍算合法脱钩，和 store 的
 * 口径一致。
 *
 * 返回值是给人看的一整段话，不只是一句「缺参数」：调用方下一步要填哪个 id，这里直接
 * 列出来 —— 否则它还得再 `ops list run` 一次，那一遍往返就是它下次跳过校验的理由。
 */
export function opsRunChainError(
  kind: string,
  item: Record<string, unknown>,
  creating: boolean,
  state: Record<string, unknown>,
): string | null {
  if (kind !== 'topic') return null;
  if (!creating && item.runId === undefined) return null;
  const requested = typeof item.runId === 'string' ? item.runId.trim() : '';
  // update 里显式传空串 = 脱钩，store 允许，这里不拦。
  if (!creating && requested === '') return null;

  const runIds = opsRecords(state, 'runs')
    .map((run) => (typeof run.id === 'string' ? run.id : ''))
    .filter((id) => id !== '');
  const recent = runIds.slice(-5);
  const known = recent.length > 0
    ? `Recent runs: ${recent.join(', ')}.`
    : 'No runs exist yet.';

  if (!requested) {
    return [
      'a topic must belong to a round — `--run-id` is required.',
      'A topic with no run never shows up in the run view, so the round it came from looks empty forever.',
      `${known} Pass --run-id <id>, or open a new round first: ` +
        'hamuna ops add run --platform <id> --goal-file goal.md --sampledAt <iso> --json',
    ].join('\n');
  }
  if (runIds.includes(requested)) return null;
  return [
    `--run-id ${requested} does not exist in this ledger.`,
    `${known} Create it first (hamuna ops add run … --json) or pass one of the ids above.`,
  ].join('\n');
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
 * 给台账结果挂上「待你处理」聚合视图。
 *
 * **读侧派生，不新建集合。** 待审状态本来就散在实体自己的字段里，再建一个
 * docket 集合就是同一个事实记两处，迟早分叉。这里只回答「现在有哪几件事卡在
 * 人那儿」，写侧一个字段都不动。
 *
 * 挂在 `data.attention` 而不是 `state.attention`：state 是台账的原样，派生值
 * 混进去会让人以为它也是台账的一部分。
 */
function withAttention(result: Record<string, unknown>): Record<string, unknown> {
  const data = result.data as Record<string, unknown> | undefined;
  const state = (data?.state as Record<string, unknown> | undefined) ?? {};
  return { ...result, data: { ...(data ?? {}), attention: collectAttention(state) } };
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
/**
 * 生效设置的**人类可读**形态。
 *
 * 三个开关 + 三个刻度都要打印：Agent 判「这一轮能不能无人值守」只看 `autoRun`，
 * 但人看这条命令是为了确认自己关掉的那个开关真的关了。缺一行就等于「没写」。
 * `updatedAt` 为空表示这份还是缺省 / 迁移来的，不是用户拨过。
 */
function printOpsSettings(settings: Record<string, unknown>): void {
  const yes = (value: unknown) => (value === true ? 'on' : 'off');
  const scan = (settings.commentScan as Record<string, unknown> | undefined) ?? {};
  console.log(`workspace settings (${String(settings.updatedAt || 'defaults')})`);
  console.log(
    `  autoRun             ${yes(settings.autoRun)}` +
      `   (unattended publishing; implies form grant)`,
  );
  console.log(`  agentMaySetForm     ${yes(settings.agentMaySetForm)}`);
  console.log(`  autoReview          ${yes(settings.autoReview)}`);
  console.log(`  autoFetchComments   ${yes(settings.autoFetchComments)}`);
  // 口径写进标签：这里是爆款 top N 的评论区，不是发布倒序最近 N 条。
  console.log(
    `  commentScan         top ${String(scan.benchmarkWorks ?? '-')} viral posts × ` +
      `${String(scan.commentsPerWork ?? '-')} comments, every ` +
      `${String(scan.intervalHours ?? '-')}h, posts from last ` +
      `${String(scan.windowDays ?? '-')} days`,
  );
  // 门槛是三个绝对下限，全都要达到（某项为 null = 不看这一维）。
  const viral = (settings.viralThreshold as Record<string, unknown> | undefined) ?? {};
  const floor = (value: unknown): string =>
    value === null || value === undefined ? '—' : String(value);
  console.log(
    `  viralThreshold      赞 ≥ ${floor(viral.minLikes)} · 藏 ≥ ${floor(viral.minSaves)} · ` +
      `评 ≥ ${floor(viral.minComments)}  (all of them; — = 该维度不看)`,
  );
  // 判线索模型只打 id：密钥在全局配置里，台账/输出都不带。空 = 跟会话同 provider。
  const opsModel = settings.opsModel as { providerId?: string; model?: string } | null | undefined;
  console.log(
    `  opsModel            ${
      opsModel?.providerId ? `${opsModel.providerId}/${opsModel.model ?? '-'}` : '(same as chat)'
    }`,
  );
}

/**
 * 「待你处理」的人读视图。
 *
 * 每条一行：分区 + id + 标题 + 为什么在等你。证据另起一行缩进 ——
 * 排查时不用再点进去翻台账。
 */
function printOpsAttention(items: ReturnType<typeof collectAttention>): void {
  if (items.length === 0) {
    console.log('Attention (0) — nothing is waiting on you.');
    return;
  }
  console.log(`Attention (${items.length})`);
  for (const item of items) {
    console.log(`  ${item.kind}  ${item.id}  ${item.title}`);
    console.log(`    ${item.reason}`);
    if (item.evidence) console.log(`    ${item.evidence}`);
  }
}

/**
 * `--attention` 与 kind / `--status` 互斥。
 *
 * 静默忽略会让 `ops list asset --attention --status failed` 看起来像
 * 「全部待处理只有这几条」，而它其实一条都没筛。宁可报错退出。
 */
export function assertOpsAttentionExclusive(flags: Record<string, unknown>, cmd: OpsCommand): void {
  if (flags.attention !== true) return;
  if (cmd.kind) {
    console.error(
      `Error: --attention cannot be combined with the "${cmd.kind}" kind.` +
        ' It is a cross-section view, not a section filter.',
    );
    process.exit(2);
  }
  const status = typeof flags.status === 'string' ? flags.status.trim() : '';
  if (status) {
    console.error(
      `Error: --attention cannot be combined with --status ${status}.` +
        ' Attention already implies the status that needs you.',
    );
    process.exit(2);
  }
}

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
        // 收藏算进互动 —— 面板的 `deriveReviewView` 也是这个口径。
        // 两边少一个字段时，人看 CLI 得到的数比面板少一块，没人知道该信哪个。
        const interactions =
          Number(metrics.likes ?? 0) +
          Number(metrics.comments ?? 0) +
          Number(metrics.shares ?? 0) +
          Number(metrics.saves ?? 0);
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
      } else if (section.kind === 'hit') {
        // 爆款作品：账号 + 作品 + 三个互动数。数字读不到时是「—」不是 0 ——
        // 0 与「平台没给」在判断爆款时是相反的两件事。
        const metric = (value: unknown): string =>
          typeof value === 'number' ? String(value) : '—';
        console.log(
          `  ${id}  ${String(record.platform ?? '')} · ${String(record.benchmarkId ?? '')}  ` +
          `${String(record.title ?? '')}`,
        );
        console.log(
          `    赞 ${metric(record.likes)} · 藏 ${metric(record.saves)} · 评 ${metric(record.comments)}` +
          `${record.sampledAt ? `  · 采样于 ${String(record.sampledAt)}` : ''}`,
        );
        console.log(`    ${String(record.workUrl ?? '')}`);
        if (record.deconstruction) console.log(`    拆解：${String(record.deconstruction)}`);
        if (record.copyAnalysis) console.log(`    文案：${String(record.copyAnalysis)}`);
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
      } else if (section.kind === 'sku') {
        // SKU：名称 + 图片路径 + 文本资料 + 文本，逐条列出方便 Agent 直接挑图。
        const images = Array.isArray(record.images) ? record.images.map(String) : [];
        const textFiles = Array.isArray(record.textFiles) ? record.textFiles.map(String) : [];
        const texts = Array.isArray(record.texts) ? record.texts.map(String) : [];
        console.log(
          `  ${id}  ${String(record.name ?? '')}  · ${images.length} 图 · ${textFiles.length} 文本文件 · ${texts.length} 段文本`,
        );
        for (const image of images) console.log(`    ${image}`);
        for (const file of textFiles) console.log(`    ${file}`);
        for (const text of texts) console.log(`    ${text}`);
      } else if (section.kind === 'run') {
        // 一轮运营：采样时刻 + 输入条数 + 停在哪。
        //
        // **不打印阶段。** 阶段是派生值（从 topic.runId 反推），CLI 只看 run
        // 一条记录时手上没有子项，自己算一遍就会和面板算出两个答案。要看阶段
        // 就 `ops list` 全量，或看面板。
        const sampled = String(record.sampledAt || record.createdAt || '');
        const sources = Array.isArray(record.sources) ? record.sources.length : 0;
        const goal = String(record.goal ?? '');
        console.log(
          `  ${id}  ${sampled}  ` +
          `${String(record.platform ?? '') || '通盘'} · inputs ${sources}` +
          `${goal ? `  ${goal}` : ''}`,
        );
        if (record.blockedOn) console.log(`    blocked: ${String(record.blockedOn)}`);
        else if (record.conclusion) console.log(`    ${String(record.conclusion)}`);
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
  cliFastMode = flags.fast === true;
  const jsonMode = !!flags.json;

  // Top-level help (no args, or bare --help)
  if (positional.length === 0) {
    console.log(TOP_HELP);
    return;
  }

  if (!flags.help) rejectUnsupportedSpaceDryRun(positional, flags);

  const group = positional[0];
  const action = positional[1] || 'list';

  // `browser rules` reads/writes the local rule store
  // (~/.hamuna/browser-rules.json), never the Sidecar — handled before the
  // PORT check so rules are inspectable even when the app is not running.
  if (group === 'browser' && action === 'rules' && !flags.help) {
    const body = buildRequestBody('browser', 'rules', positional.slice(2), flags);
    const rulesResult = await runBrowserRulesCommand(body as unknown as BrowserRulesCommand);
    if (jsonMode) {
      console.log(JSON.stringify(
        rulesResult.success
          ? { success: true, data: rulesResult.data }
          : { success: false, error: rulesResult.error ?? 'browser rules command failed' },
        null,
        2,
      ));
    } else if (rulesResult.success) {
      if (rulesResult.text) console.log(rulesResult.text);
    } else {
      console.error(`Error: ${rulesResult.error ?? 'browser rules command failed'}`);
    }
    if (!rulesResult.success) process.exit(1);
    return;
  }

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

    const body = buildRequestBody(group, action, restArgs, flags);
    const route = buildRoute(group, action, restArgs);

    // 写选题前先对一遍轮次。校验要读台账，所以只能在这里做 ——
    // `buildRequestBody` 是纯函数，手上没有 state。只在**真会校验**的那两种写
    // 才多跑一趟：新建选题，或 update 动了 `runId`。改个标题不该为此付一次往返。
    if (group === 'ops' && route === 'ops/upsert') {
      const cmd = parseOpsCommand(action, restArgs);
      const item = (body as { item?: Record<string, unknown> }).item;
      const needsChainCheck =
        cmd.kind === 'topic' &&
        item !== undefined &&
        (cmd.verb === 'add' || item.runId !== undefined);
      if (needsChainCheck && item) {
        const workspace = opsWorkspaceFlag(flags);
        const ledger = await callApi('ops/read', workspace ? { workspace } : {});
        // 读不到台账时**不猜**。这一层是提前报错，不是唯一裁决 —— store 的
        // `upsert_topic` 还会再校验一次存在性。把读失败当成「没有 run」会把
        // 用户引向「去建一轮」，而真正的问题是台账没读出来。
        if (ledger.success) {
          const state = ((ledger.data as Record<string, unknown> | undefined)?.state ??
            {}) as Record<string, unknown>;
          const chainError = opsRunChainError(cmd.kind, item, cmd.verb === 'add', state);
          if (chainError) exitAgentCliError(flags, { code: 'RUN_CHAIN_REQUIRED', error: chainError });
        }
      }
    }

    // `bench-find` 在 CLI 里编排多次 browser 调用，没有单条 admin 路由。
    // 必须在 callApi 之前拦住，否则会打到不存在的 /api/admin/browser/bench-find。
    if (group === 'browser' && action === 'bench-find') {
      result = await runBenchFind(body, jsonMode);
      if (jsonMode) console.log(JSON.stringify(result, null, 2));
      if (!result.success) process.exit(1);
      return;
    }

    if (group === 'browser' && action === 'profile-works') {
      result = await runProfileWorks(body, jsonMode);
      if (jsonMode) console.log(JSON.stringify(result, null, 2));
      if (!result.success) process.exit(1);
      return;
    }

    // `browser script` 同理：脚本在本进程里跑，每一步都打 browser/*，
    // 没有 /api/admin/browser/script 这条路由。一次进程 = 一次审批 = 多步动作。
    if (group === 'browser' && action === 'script') {
      const scriptBody = body as {
        sessionId?: string;
        workspace?: string;
        script?: string;
        timeoutSeconds: number;
        rule?: string;
        title?: string;
        url?: string;
        site?: string;
        params?: Record<string, string>;
      };
      const ruleKey = scriptBody.rule;
      const rulesPath = getBrowserRulesPath();
      let code = scriptBody.script ?? '';
      // Rule mode: no script = replay the stored rule; a script = run it and
      // save/overwrite the rule on success (see browser-rules.ts).
      if (ruleKey && !code) {
        let store: ReturnType<typeof readBrowserRules>;
        try {
          store = readBrowserRules(rulesPath);
        } catch (err) {
          const message = `failed to read browser rules: ${err instanceof Error ? err.message : String(err)}`;
          if (jsonMode) console.log(JSON.stringify({ success: false, error: message }, null, 2));
          else console.error(`Error: ${message}`);
          process.exit(1);
        }
        const existing = store.rules[ruleKey];
        if (!existing) {
          const available = Object.keys(store.rules);
          const hint = available.length
            ? `Available rules: ${available.join(', ')}`
            : 'No rules saved yet.';
          const message = `no browser rule named "${ruleKey}". ${hint} Run the flow once with --rule ${ruleKey} and the script to save it.`;
          if (jsonMode) console.log(JSON.stringify({ success: false, error: message }, null, 2));
          else console.error(`Error: ${message}`);
          process.exit(1);
        }
        code = existing.script;
        const note = `[rule ${ruleKey}] replaying saved rule (site=${existing.site || '-'}, params: ${existing.params.length ? existing.params.join(', ') : 'none'})`;
        if (jsonMode) console.error(note);
        else console.log(note);
      } else if (ruleKey && scriptBody.script) {
        const note = `[rule ${ruleKey}] running with a new script; it will overwrite the saved rule on success`;
        if (jsonMode) console.error(note);
      }
      const base: Record<string, unknown> = {};
      if (scriptBody.sessionId) base.sessionId = scriptBody.sessionId;
      if (scriptBody.workspace) base.workspace = scriptBody.workspace;
      const scriptResult = await runBrowserScript({
        code,
        timeoutMs: scriptBody.timeoutSeconds * 1000,
        base,
        callApi,
        params: scriptBody.params ?? {},
        // In `--json` mode stdout must stay parseable: the script's `log()`
        // lines (including the snapshot outline) go to stderr instead.
        log: (line) => (jsonMode ? console.error(line) : console.log(line)),
        sleep: (ms) => new Promise<void>((resolve) => setTimeout(resolve, ms)),
      });
      let ruleOutcome: Record<string, unknown> | undefined;
      if (ruleKey) {
        try {
          if (scriptResult.success) {
            const saved = await saveBrowserRuleSuccess(rulesPath, {
              key: ruleKey,
              script: code,
              title: scriptBody.title,
              url: scriptBody.url,
              site: scriptBody.site,
            });
            const note = `[rule ${ruleKey}] ${saved.action === 'created' ? 'saved' : saved.action === 'updated' ? 'updated' : 'verified'} (site=${saved.rule.site || '-'}, params: ${saved.rule.params.length ? saved.rule.params.join(', ') : 'none'})`;
            if (jsonMode) console.error(note);
            else console.log(note);
            ruleOutcome = { key: ruleKey, action: saved.action, site: saved.rule.site, params: saved.rule.params };
          } else {
            const failed = await recordBrowserRuleFailure(
              rulesPath,
              ruleKey,
              scriptResult.error ?? 'browser script failed',
            );
            if (failed) {
              const note = `[rule ${ruleKey}] replay failed (failCount=${failed.failCount}); the old rule is kept. Re-explore the site, then run with the same --rule ${ruleKey} and a new script to overwrite it after success.`;
              if (jsonMode) console.error(note);
              else console.error(note);
            }
          }
        } catch (err) {
          // A rule-store write failure must not turn a successful browser run
          // into a failed one — report it and keep the script result.
          const note = `[rule ${ruleKey}] failed to update the rule store: ${err instanceof Error ? err.message : String(err)}`;
          if (jsonMode) console.error(note);
          else console.error(note);
        }
      }
      if (jsonMode) {
        console.log(JSON.stringify(ruleOutcome ? { ...scriptResult, rule: ruleOutcome } : scriptResult, null, 2));
      } else if (scriptResult.success) {
        // Only print when the script returned something. Its own `log()`
        // lines already went to stdout, and a bare `return` should not
        // produce a stray `undefined`.
        const value = scriptResult.data;
        if (value !== undefined && value !== null) {
          console.log(typeof value === 'string' ? value : JSON.stringify(value, null, 2));
        }
      } else {
        console.error(`Error: ${scriptResult.error ?? 'browser script failed'}`);
      }
      if (!scriptResult.success) process.exit(1);
      return;
    }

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

    // 生成任务的 --wait / --out 是多次往返 + 落盘，printResult 只负责显示。
    // 放在这里轮询，CLI 是普通进程，sleep 不妨碍任何人。
    if ((group === 'video-canvas' || group === 'vc') && result.success) {
      // 视频超过并发上限时进 Sidecar 本地队列：先等队列真正提交拿到任务 id。
      if (result.data && (result.data as Record<string, unknown>).queued === true) {
        result = await waitVideoCanvasQueue(result, flags);
      }
      result = await finishVideoCanvasJob(action, result, flags);
      // 任务跑完了但结果不是 succeeded —— 退出码 2，调用方才分得出
      // 「提交成功」和「生成了但失败」。模型 / 连接类错误走 1。
      if (
        result.success &&
        ['t2i', 'i2i', 't2v', 'i2v', 'omni', 'poll', 'download'].includes(action)
      ) {
        const data = (result.data ?? {}) as Record<string, unknown>;
        const finals = Array.isArray(data.finals) ? (data.finals as Record<string, unknown>[]) : [];
        const statuses = finals.length > 0
          ? finals.map((t) => String(t.status ?? ''))
          : [String(data.status ?? '')];
        if (statuses.some((s) => s === 'failed' || s === 'canceled' || s === 'expired')) {
          process.exitCode = 2;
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
    // 生成：文生图 / 图生图 / 文生视频 / 首帧生视频（i2v）/ 参考图生视频（omni）。
    // `omni` 是平台对「参考图生视频」的叫法；`i2i` / `i2v` / `t2v` 直接用平台 op 名。
    // `i2v` 一张图 = 首帧、两张图 = 首尾帧，续拍分镜用它把上一段末帧接成下一段起点。
    if (['t2i', 'i2i', 't2v', 'i2v', 'omni'].includes(vcAction)) return 'video-canvas/generate';
    if (vcAction === 'upload') return 'video-canvas/upload';
    if (vcAction === 'poll' || vcAction === 'download') return 'video-canvas/task';
    if (vcAction === 'status') return 'video-canvas/status';
    // 打错子命令时**必须报错**，不能退回 status。退回的话 `vc t2i` 在一个还没有
    // 生成路由的旧 CLI 上会打印连接状态、以 0 退出 —— 调用方以为任务提交了，
    // 实际上什么都没发生（2026-12-13 sino 就是这样静默丢了一整批视频的记录）。
    console.error(`Error: unknown vc subcommand: ${vcAction}`);
    console.error('  vc status | token | credits | models | select-model | connect | disconnect');
    console.error('  vc t2i|i2i|t2v|i2v|omni --prompt-file <path> [--image <id>] [--param k=v] [--key <k>]');
    console.error('  vc upload <path> | vc poll <id> [--wait] | vc download <id> --out <dir>');
    process.exit(2);
  }
  // Tool readmes: `hamuna cron readme`, `hamuna im readme`, `hamuna widget ...`,
  // `hamuna thought readme`. `thought` is included so the AI's natural
  // generalization from cron/im/widget readme doesn't 404 — the server returns
  // a brief "no separate readme" message redirecting back to the prompt brief.
  if (action === 'readme' && (group === 'cron' || group === 'im' || group === 'widget' || group === 'thought')) {
    return `readme/${group}`;
  }
  // `hamuna media concat --segment a.mp4 --segment b.mp4 --out final.mp4`
  //
  // 分镜是 N 个独立文件，成片必须接起来。媒体中心不给拼接，所以这一步在本机
  // 用随 App 打包的 ffmpeg 做 —— CLI 只负责把参数转发给 Sidecar，本机不 exec。
  if (group === 'media') {
    if (action === 'transcribe') return 'media/transcribe';
    if (action === 'frame') return 'media/frame';
    if (action === 'concat') return 'media/concat';
    // 不静默兜底成 concat：`media frame` 打到旧 CLI 上会变成「拼接缺 --segment」，
    // 报错指的方向完全是错的（同 `vc` 那条 2026-12-13 静默丢批次的教训）。
    console.error(`Error: unknown media subcommand: ${action}`);
    console.error('  media concat --segment <f> ... --out <f>');
    console.error('  media transcribe <file> [--out out.srt] [--lang auto]');
    console.error('  media frame <video> --out <image.png> [--at first|last|<sec>]');
    process.exit(2);
  }
  if (group === 'goal') {
    if (action === 'get' || action === 'list') return 'goal/get';
    if (action === 'create') return 'goal/create';
    if (action === 'update') return 'goal/update';
  }
  // Operations ledger. The verb decides the route; the kind travels in the
  // body. `hamuna ops topic add` (kind first) resolves to the same verbs.
  if (group === 'ops') {
    // `hamuna ops settings` 读**生效**设置（含一次性迁移），不是台账里那个可能
    // 为 `null` 的 `settings`，也不是全局 `config.ops.autoRun`（那份只剩迁移语义，
    // 读它会在「工作区已关、全局还开着」时给错答案）。
    if (action === 'settings') return 'ops/settings';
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
  // CLI 侧编排的复合动词，没有对应的 admin 路由。main() 会先拦下它再走
  // buildRoute，这里返回一个显式标记，任何走到这里的分支都说明拦漏了。
  if (group === 'browser' && action === 'bench-find') {
    return 'browser/bench-find';
  }
  if (group === 'browser' && action === 'profile-works') {
    return 'browser/profile-works';
  }
  // `browser script` 同上：脚本在 CLI 进程里跑，多次调 browser/*，没有单条路由。
  if (group === 'browser' && action === 'script') {
    return 'browser/script';
  }
  // `browser rules` 读写本地规则文件，没有 admin 路由（main() 提前拦截）。
  if (group === 'browser' && action === 'rules') {
    return 'browser/rules';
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
  // `--workspace` names the profile; when it is given, that workspace is also
  // the root a `--value-file` path is resolved/checked against. Otherwise a
  // script invoked from outside the workspace (cwd ≠ --workspace) is rejected
  // even though the file lives inside the workspace the browser belongs to.
  const rawWorkspace = typeof flags.workspace === 'string' ? flags.workspace.trim() : '';
  const workspaceRoot = rawWorkspace ? expandHomePrefix(rawWorkspace) : undefined;
  try {
    return readWorkspaceTextFile(file, workspaceRoot);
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
    assertStringFlag(flags.assetId, 'asset-id');
    assertStringFlag(flags.x, 'x');
    assertStringFlag(flags.y, 'y');
    assertStringFlag(flags.dx, 'dx');
    assertStringFlag(flags.mode, 'mode');
    assertStringFlag(flags.html, 'html');
    assertStringFlag(flags.to, 'to');
    assertStringFlag(flags.url, 'url');
    assertStringFlag(flags.rule, 'rule');
    assertStringFlag(flags.title, 'title');
    assertStringFlag(flags.site, 'site');
    assertStringFlag(flags.key, 'key');
    const sessionId = typeof flags.session === 'string' ? flags.session : undefined;
    const base: Record<string, unknown> = sessionId ? { sessionId } : {};
    // `--workspace` names the browser profile to use **if a browser has to be
    // created** — i.e. when this session has no panel and Rust spins up a
    // hidden collector. Without it that path refuses to create anything
    // rather than silently landing in the shared profile and losing this
    // workspace's logins. It is harmless on verbs that already have a browser.
    if (typeof flags.workspace === 'string' && flags.workspace.trim()) {
      base.workspace = expandHomePrefix(flags.workspace.trim());
    }
    if (action === 'rules') {
      // Local rule store commands (`hamuna browser rules list|get|delete`).
      // main() handles these before the PORT check; this builder only shapes
      // the command object.
      const sub = (rest[0] ?? 'list').trim();
      if (sub === 'list') {
        const site = typeof flags.site === 'string' && flags.site.trim() ? flags.site.trim() : undefined;
        return { subcommand: 'list', ...(site ? { site } : {}) };
      }
      if (sub === 'get' || sub === 'delete') {
        const key = (rest[1] ?? (typeof flags.key === 'string' ? flags.key : '')).trim();
        if (!key) {
          console.error(`Error: browser rules ${sub} requires a rule key.`);
          console.error('  Usage: hamuna browser rules get <key>');
          process.exit(2);
        }
        return { subcommand: sub, key };
      }
      console.error('Error: browser rules supports list | get <key> | delete <key>.');
      console.error('  Usage: hamuna browser rules list [--site <domain>]');
      process.exit(2);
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
    if (action === 'profile-works') {
      const url = (typeof flags.url === 'string' ? flags.url : rest[0] ?? '').trim();
      if (!url) {
        console.error('Error: browser profile-works requires a profile URL.');
        console.error('  Usage: hamuna browser profile-works <profileUrl> [--platform douyin|xiaohongshu] [--limit 30] --json');
        process.exit(2);
      }
      const platform = typeof flags.platform === 'string' ? flags.platform.trim() : 'douyin';
      if (!isBenchPlatform(platform)) {
        console.error(
          `Error: browser profile-works --platform must be one of: ${BENCH_PLATFORMS.join(', ')}.`,
        );
        process.exit(2);
      }
      const rawLimit = flags.limit;
      let limit = 30;
      if (rawLimit !== undefined) {
        if (typeof rawLimit !== 'string' && typeof rawLimit !== 'number') {
          console.error('Error: browser profile-works --limit needs a number.');
          process.exit(2);
        }
        limit = Number(rawLimit);
        if (!Number.isFinite(limit) || limit < 1) {
          console.error('Error: browser profile-works --limit must be a number >= 1.');
          process.exit(2);
        }
      }
      return { ...base, url, platform, limit };
    }
    // `bench-find` 是 CLI 侧编排的复合动词（搜爆款作品 → 找作者逐个开主页 → 算三条件），
    // 没有对应的 Rust 单次调用。body 只带编排参数，`runBenchFind` 自己发多个
    // browser/{navigate,net}。
    if (action === 'bench-find') {
      const keyword = (typeof flags.keyword === 'string' ? flags.keyword : rest.join(' ')).trim();
      if (!keyword) {
        console.error('Error: browser bench-find requires a keyword.');
        console.error(
          '  Usage: hamuna browser bench-find "野生菌" [--platform douyin|xiaohongshu] --workspace ~/.hamuna/projects/sino',
        );
        process.exit(2);
      }
      if (flags.platform !== undefined && typeof flags.platform !== 'string') {
        console.error('Error: browser bench-find --platform needs a value.');
        process.exit(2);
      }
      const platform = typeof flags.platform === 'string' ? flags.platform.trim() : 'douyin';
      if (!isBenchPlatform(platform)) {
        console.error(
          `Error: browser bench-find --platform must be one of: ${BENCH_PLATFORMS.join(', ')}.`,
        );
        process.exit(2);
      }
      const num = (flag: string, fallback: number, min: number): number => {
        const raw = flags[flag];
        if (raw === undefined) return fallback;
        // 只收真正的数字。bare `--min-likes` 会让 parseArgs 给个 `true`，
        // 而 Number(true) === 1 —— 门槛会被静默降成 1，整个筛选就废了。
        if (typeof raw !== 'string' && typeof raw !== 'number') {
          console.error(`Error: browser bench-find --${flag} needs a number.`);
          process.exit(2);
        }
        const n = Number(raw);
        if (!Number.isFinite(n) || n < min) {
          console.error(`Error: browser bench-find --${flag} must be a number >= ${min}.`);
          process.exit(2);
        }
        return n;
      };
      return {
        ...base,
        keyword,
        platform,
        minLikes: num('minLikes', 500, 0),
        minFollowers: num('minFollowers', 1_000_000, 0),
        // 0 = 不设上限，兼容旧调用。
        maxFollowers: num('maxFollowers', 0, 0),
        // 0 = 按粉丝降序；传了则按离目标粉丝数最近排序（同量级对标用）。
        targetFollowers: num('targetFollowers', 0, 0),
        // 样本 0 条算不出均值 → 每个号都会被判「未知」；至少 1 条。
        sampleSize: num('sampleSize', 10, 1),
        topFans: num('topFans', 3, 1),
        ...(flags.fast === true ? { fast: true } : {}),
      };
    }
    if (action === 'tabs') {
      return base;
    }
    if (action === 'download') {
      assertStringFlag(flags.output, 'output');
      assertStringFlag(flags.referer, 'referer');
      assertStringFlag(flags.downloadUrl, 'download-url');
      assertStringFlag(flags.url, 'url');
      // The URL may be positional (`download <url>`) or `--url`. `--download-url`
      // exists so a caller reading the flags can see what it means without
      // knowing this verb's positional convention.
      const url = (
        (typeof flags.downloadUrl === 'string' ? flags.downloadUrl : '')
        || (typeof flags.url === 'string' ? flags.url : '')
        || rest[0]
        || ''
      ).trim();
      if (!url) {
        console.error('Error: browser download requires a media URL.');
        console.error('  Usage: hamuna browser download "<media URL>" --output hamuna_files/temp/clip.mp4');
        console.error('  Get the URL first: hamuna browser net --match aweme/detail --index 0');
        process.exit(2);
      }
      const output = typeof flags.output === 'string' ? flags.output.trim() : '';
      const referer = typeof flags.referer === 'string' ? flags.referer.trim() : '';
      return {
        ...base,
        downloadUrl: url,
        ...(output ? { output } : {}),
        ...(referer ? { referer } : {}),
      };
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
      // `--root` narrows the read to one subtree (a `>>>`-deep selector). As
      // with snapshot, an `@N` ref only exists inside `browser script`.
      if (flags.root !== undefined && typeof flags.root !== 'string') {
        console.error('Error: --root needs a CSS selector value, e.g. --root "article".');
        process.exit(2);
      }
      const root = typeof flags.root === 'string' ? flags.root.trim() : '';
      if (/^@\d+$/.test(root)) {
        console.error('Error: --root needs a CSS selector. @refs are only valid inside `hamuna browser script`,');
        console.error("  e.g. `await page.read({ root: '@12' })`.");
        process.exit(2);
      }
      return {
        ...base,
        ...(root ? { root } : {}),
      };
    }
    if (action === 'snapshot') {
      // `--all` includes off-screen nodes. Default is viewport-only: a long
      // feed's whole tree is thousands of tokens and buries what is on screen.
      // `--root @N` walks only that element's subtree — the cheapest way to
      // spend the budget on the region the agent is about to act on.
      if (flags.root !== undefined && typeof flags.root !== 'string') {
        console.error('Error: --root needs a CSS selector value, e.g. --root "#dialog".');
        process.exit(2);
      }
      const root = typeof flags.root === 'string' ? flags.root.trim() : '';
      // Refs only exist inside `browser script`, where one process holds the
      // snapshot that produced them. This command is a new process with no ref
      // map, so an `@12` here would be a CSS selector that matches nothing.
      if (/^@\d+$/.test(root)) {
        console.error('Error: --root needs a CSS selector. @refs are only valid inside `hamuna browser script`,');
        console.error("  e.g. `await page.snapshot({ root: '@12' })`.");
        process.exit(2);
      }
      return {
        ...base,
        ...(truthyCliFlag(flags.all) ? { fullPage: true } : {}),
        ...(root ? { root } : {}),
      };
    }
    if (action === 'script') {
      // The script body is read HERE, not in the sidecar: it is user code that
      // must run in this process (see browser-script.ts for why), and the
      // approval prompt should show the code the CLI is about to execute.
      assertStringFlag(flags.timeout, 'timeout');
      const ruleKey = typeof flags.rule === 'string' ? flags.rule.trim() : '';
      if (ruleKey) {
        const keyError = validateRuleKey(ruleKey);
        if (keyError) {
          console.error(`Error: invalid --rule key: ${keyError}`);
          process.exit(2);
        }
      }
      let params: Record<string, string> = {};
      try {
        params = parseRuleParams(flagList(flags.param));
      } catch (err) {
        console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
        process.exit(2);
      }
      const fileFlag = Array.isArray(flags.file) ? flags.file[0] : flags.file;
      assertStringFlag(fileFlag, 'file');
      const file = (typeof fileFlag === 'string' ? fileFlag : rest[0] ?? '').trim();
      const fromStdin = truthyCliFlag(flags.stdin);
      if (file && fromStdin) {
        console.error('Error: browser script accepts a file path or --stdin, not both.');
        process.exit(2);
      }
      // With `--rule` and no script source, the CLI replays the saved rule
      // (main() loads the stored script). Without `--rule` a script is required.
      if (!file && !fromStdin && !ruleKey) {
        console.error('Error: browser script needs a script file or --stdin.');
        console.error('  Usage: hamuna browser script ./flow.js');
        console.error("         hamuna browser script --stdin <<'EOF'");
        console.error('         await page.goto("https://example.com");');
        console.error('         await page.snapshot();');
        console.error('         EOF');
        process.exit(2);
      }
      let code = '';
      if (file || fromStdin) {
        try {
          const fs = require('fs') as typeof import('fs');
          if (file) {
            const pathMod = require('path') as typeof import('path');
            code = fs.readFileSync(
              pathMod.isAbsolute(file) ? file : pathMod.resolve(process.cwd(), file),
              'utf-8',
            );
          } else {
            code = fs.readFileSync(0, 'utf-8');
          }
        } catch (err) {
          console.error(
            `Error: failed to read the script: ${err instanceof Error ? err.message : String(err)}`,
          );
          process.exit(1);
        }
        if (!code.trim()) {
          console.error('Error: the script is empty.');
          process.exit(2);
        }
      }
      let timeoutSeconds = 180;
      if (flags.timeout !== undefined) {
        const n = Number(String(flags.timeout).trim());
        // Below 5 s a login + navigation flow cannot finish; above 30 min a
        // wedged script outlives the turn and the agent never learns it hung.
        if (!Number.isFinite(n) || n < 5 || n > 1800) {
          console.error('Error: browser script --timeout must be 5–1800 seconds.');
          process.exit(2);
        }
        timeoutSeconds = Math.floor(n);
      }
      return {
        ...base,
        ...(code ? { script: code } : {}),
        timeoutSeconds,
        ...(ruleKey ? { rule: ruleKey } : {}),
        ...(typeof flags.title === 'string' && flags.title.trim() ? { title: flags.title.trim() } : {}),
        ...(typeof flags.url === 'string' && flags.url.trim() ? { url: flags.url.trim() } : {}),
        ...(typeof flags.site === 'string' && flags.site.trim() ? { site: flags.site.trim() } : {}),
        ...(Object.keys(params).length ? { params } : {}),
      };
    }
    if (action === 'eval') {
      assertStringFlag(flags.expr, 'expr');
      const inline = typeof flags.expr === 'string' ? flags.expr : undefined;
      const fromStdin = truthyCliFlag(flags.stdin);
      if (inline !== undefined && fromStdin) {
        console.error('Error: browser eval accepts --expr or --stdin, not both.');
        process.exit(2);
      }
      let script = inline ?? '';
      if (fromStdin) {
        try {
          const fs = require('fs') as typeof import('fs');
          script = fs.readFileSync(0, 'utf-8');
        } catch (err) {
          console.error(`Error: failed to read stdin: ${err instanceof Error ? err.message : String(err)}`);
          process.exit(1);
        }
      }
      if (!script.trim()) {
        console.error('Error: browser eval needs a JS expression.');
        console.error('  Usage: hamuna browser eval --expr "document.title"');
        console.error('         cat probe.js | hamuna browser eval --stdin');
        process.exit(2);
      }
      return { ...base, expr: script.trim() };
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
      // `--file` is repeatable: repeating it selects several files into ONE
      // file input (Douyin 图文 takes up to 12 images). The Rust side appends
      // them all and fires a single `change`, so the page sees one multi-select
      // — not N separate picks.
      const rawFiles = [
        ...(Array.isArray(flags.file) ? flags.file : [flags.file]),
        ...rest,
      ]
        .map((v) => (typeof v === 'string' ? v.trim() : ''))
        .filter((v) => v !== '');
      if (!selector && !text) {
        console.error('Error: browser upload requires --selector <css> or --text <visible label>.');
        console.error('  Usage: hamuna browser upload --selector "input[type=file]" --file ./cover.png');
        process.exit(2);
      }
      if (rawFiles.length === 0) {
        console.error('Error: browser upload requires --file <path>.');
        console.error('  Usage: hamuna browser upload --selector "input[type=file]" --file ./cover.png');
        process.exit(2);
      }
      // Rust's `validate_file_path` only accepts absolute paths, and the
      // usage text above shows a relative one — resolve it here, against the
      // directory the command was typed in. Same rule as the captcha-save
      // path: the CLI normalises, Rust validates.
      const pathMod = require('path') as typeof import('path');
      const files = rawFiles.map((f) =>
        pathMod.isAbsolute(f) ? f : pathMod.resolve(process.cwd(), f),
      );
      return {
        ...base,
        ...(selector ? { selector } : {}),
        ...(text ? { text } : {}),
        // Single file keeps the scalar `file` (the documented, most common
        // shape); several go as `files` so Rust takes the multi path.
        ...(files.length === 1 ? { file: files[0] } : { files }),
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
      // `--asset-id` is required inside an ops workspace: the server reads
      // `ops/assets/<assetId>.plan.json` and blocks publishing unless the
      // publish-stage compliance record is present and passing. Optional
      // outside ops workspaces.
      const assetId = typeof flags.assetId === 'string' ? flags.assetId.trim() : '';
      return {
        ...base,
        platform,
        ...(selector ? { selector } : {}),
        ...(text ? { text } : {}),
        ...(assetId ? { assetId } : {}),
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
    // Pointer verbs. `click` / `scroll` address an ELEMENT; these address a
    // POINT, which is the only handle a canvas, map, chart or split-pane
    // editor gives you. Coordinates are client px from the viewport's
    // top-left — the same grid a `screenshot` produces at device scale 1, so
    // a point read off the image can be handed straight back here.
    const pointFlag = (name: 'x' | 'y'): number => {
      const raw = flags[name];
      if (typeof raw !== 'string' || !raw.trim()) {
        console.error(
          `Error: browser ${action} requires --${name} <px> (client px from the viewport top-left).`,
        );
        process.exit(2);
      }
      const value = Number(raw.trim());
      if (!Number.isFinite(value) || value < 0) {
        console.error(`Error: browser ${action} --${name} must be a non-negative pixel number.`);
        process.exit(2);
      }
      return value;
    };
    // `--delta` is shared with `scroll`, where the CLI converts notches to
    // pixels before sending. Here it is already a pixel distance.
    const pixelFlag = (name: 'delta' | 'dx'): number => {
      const raw = flags[name];
      if (raw === undefined) return 0;
      if (typeof raw !== 'string' || !raw.trim()) {
        console.error(`Error: browser ${action} --${name} needs a pixel number.`);
        process.exit(2);
      }
      const value = Number(raw.trim());
      if (!Number.isFinite(value) || !Number.isInteger(value)) {
        console.error(`Error: browser ${action} --${name} must be a whole pixel number.`);
        process.exit(2);
      }
      return value;
    };

    if (action === 'click-xy') {
      return { ...base, x: pointFlag('x'), y: pointFlag('y') };
    }

    if (action === 'scroll-at') {
      const x = pointFlag('x');
      const y = pointFlag('y');
      const drag = truthyCliFlag(flags.drag);
      // `--to` is this verb's name for the target selector, matching
      // `scroll --to <edge>`: same "where do I end up", different noun.
      const rawTo = typeof flags.to === 'string' ? flags.to.trim() : '';
      const selector =
        rawTo || (typeof flags.selector === 'string' ? flags.selector.trim() : '');
      const text = typeof flags.text === 'string' ? flags.text.trim() : '';
      if (rawTo && typeof flags.selector === 'string' && flags.selector.trim()) {
        console.error('Error: browser scroll-at accepts --to or --selector, not both.');
        process.exit(2);
      }
      const hasTarget = Boolean(selector || text);
      if (drag && hasTarget) {
        console.error('Error: browser scroll-at --drag cannot be combined with a target.');
        console.error('  A drag moves by --dx / --delta; a target wheels until that element is visible.');
        process.exit(2);
      }
      const mode = drag ? 'drag' : hasTarget ? 'wheelTo' : 'wheel';
      let dy = pixelFlag('delta');
      const dx = pixelFlag('dx');
      if (mode === 'wheelTo') {
        // Zero would wheel 20 times and move nothing; default to one notch so
        // `--to` alone does what it says.
        if (dy === 0) dy = WHEEL_NOTCH_PX;
      } else if (dy === 0 && dx === 0) {
        console.error(`Error: browser scroll-at ${mode} requires --delta <dy> and/or --dx <dx>.`);
        console.error('  Usage: hamuna browser scroll-at --x 400 --y 500 --delta 300');
        process.exit(2);
      }
      return {
        ...base,
        x,
        y,
        mode,
        delta: dy,
        ...(dx ? { dx } : {}),
        ...(selector ? { selector } : {}),
        ...(text ? { text } : {}),
      };
    }

    if (action === 'paste') {
      const selector = typeof flags.selector === 'string' ? flags.selector.trim() : '';
      if (!selector) {
        console.error('Error: browser paste requires --selector <css> (an input, textarea or contenteditable).');
        console.error('  Usage: hamuna browser paste --selector "#title" --value "标题"');
        process.exit(2);
      }
      const html = typeof flags.html === 'string' ? flags.html : undefined;
      // `--value-file` rides the same path as `fill`: rich-text copy is
      // multi-line, and a newline in argv fails the approval tokenizer (see
      // resolveFillValue).
      const value = resolveFillValue(flags);
      if (!value && !html) {
        console.error('Error: browser paste requires --value <text>, --value-file, or --html.');
        process.exit(2);
      }
      return {
        ...base,
        selector,
        value,
        ...(html ? { html } : {}),
      };
    }

    if (action === 'screenshot') {
      // `--all` mirrors `snapshot --all`: the whole scrollable page instead of
      // the viewport. `--full` is accepted because it reads the same way and
      // the parser already treats it as presence-only; silently ignoring it
      // would hand back a viewport capture the caller thinks is full-page.
      const fullPage = truthyCliFlag(flags.all) || truthyCliFlag(flags.full);
      return { ...base, ...(fullPage ? { full: true } : {}) };
    }

    if (action === 'press') {
      const key = typeof flags.key === 'string' ? flags.key.trim() : '';
      if (!key) {
        console.error('Error: browser press requires --key <Enter|Tab|Escape|ArrowDown|Control+a> .');
        console.error('  Usage: hamuna browser press --key Enter');
        console.error('         hamuna browser press --selector "#q" --key Control+a');
        process.exit(2);
      }
      const selector = typeof flags.selector === 'string' ? flags.selector : undefined;
      const text = typeof flags.text === 'string' ? flags.text : undefined;
      return {
        ...base,
        key,
        ...(selector ? { selector } : {}),
        ...(text ? { text } : {}),
      };
    }
    if (action === 'select-option') {
      const selector = typeof flags.selector === 'string' ? flags.selector : undefined;
      const text = typeof flags.text === 'string' ? flags.text : undefined;
      if (!selector && !text) {
        console.error('Error: browser select-option requires --selector <css> or --text <visible label>.');
        process.exit(2);
      }
      const value = typeof flags.value === 'string' ? flags.value.trim() : '';
      if (!value) {
        console.error('Error: browser select-option requires --value <option value or visible label>.');
        console.error('  Usage: hamuna browser select-option --selector "#city" --value "北京"');
        process.exit(2);
      }
      return {
        ...base,
        ...(selector ? { selector } : {}),
        ...(text ? { text } : {}),
        value,
      };
    }
    if (action === 'click' || action === 'hover' || action === 'dblclick' || action === 'fill' || action === 'submit') {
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
    const workspace = opsWorkspaceFlag(flags);
    const scope = workspace ? { workspace } : {};
    // `hamuna ops settings` 是一次纯读，和 `list` 一样只需要工作区。
    if (action === 'settings') {
      return scope;
    }
    const cmd = parseOpsCommand(action, rest);
    if (cmd.verb === 'list') {
      // 互斥校验放在这里而不是两个打印分支各写一遍：两条分支共用同一条
      // 请求构造路径，分开放迟早有一边漏掉。
      assertOpsAttentionExclusive(flags, cmd);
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
      return { ...scope, item: { kind, ...item } };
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
    if (vcAction === 'upload') {
      const file = rest[0] ?? flags.path;
      if (typeof file !== 'string' || !file.trim()) {
        console.error('Error: vc upload requires a file path.');
        console.error('  Usage: hamuna vc upload <path>');
        process.exit(3);
      }
      // 读文件的是 Sidecar，不是本进程：相对路径在这里是调用方的 cwd，在 Sidecar
      // 里是 App 的安装目录。不转绝对路径，`vc upload ops/materials/x.jpg` 就报
      // 文件不存在，而报错看不出是路径解析的问题。
      return { path: resolvePath(file) };
    }
    if (['t2i', 'i2i', 't2v', 'i2v', 'omni'].includes(vcAction)) {
      return buildVideoCanvasGenerate(vcAction, flags);
    }
    if (vcAction === 'poll' || vcAction === 'download') {
      const id = rest[0] ?? flags.id;
      const parsed = Number(id);
      if (!Number.isInteger(parsed) || parsed <= 0) {
        console.error(`Error: vc ${vcAction} requires a task id.`);
        console.error(`  Usage: hamuna vc ${vcAction} <taskId> [--wait] [--out <dir>]`);
        process.exit(3);
      }
      return { id: parsed };
    }
    return {};
  }

  // `media concat` — 片段顺序即播放顺序，`--segment` 重复传；`--out` 是产物路径。
  // 两条路径都是「工作区相对或绝对」，解析与校验在 Sidecar 侧做（那里能 realpath）。
  //
  // `media transcribe <file>` — 输入可以是视频 / 音频；`--out` 的扩展名决定
  // 产物格式（.srt / .json / .txt），不传就只把转写结果打印到 stdout。
  if (group === 'media') {
    if (action === 'transcribe') {
      const input = firstFlagValue(flags.input) ?? rest[0] ?? '';
      if (!input.trim()) {
        console.error('Error: media transcribe requires a file path.');
        console.error('  Usage: hamuna media transcribe <file> [--out out.srt] [--lang auto]');
        process.exit(3);
      }
      return {
        input,
        ...(firstFlagValue(flags.out) ? { output: firstFlagValue(flags.out) } : {}),
        ...(typeof flags.lang === 'string' && flags.lang.trim() ? { language: flags.lang.trim() } : {}),
        ...(typeof flags.format === 'string' && flags.format.trim() ? { format: flags.format.trim() } : {}),
        ...(typeof flags.workspace === 'string' && flags.workspace.trim() ? { workspace: flags.workspace.trim() } : {}),
      };
    }
    // `media frame <video> --out <image.png> [--at first|last|<sec>]`
    // 续拍接缝：上一段末帧 → 下一段 `vc i2v` 的首帧。
    if (action === 'frame') {
      const input = firstFlagValue(flags.input) ?? rest[0] ?? '';
      const output = firstFlagValue(flags.out) ?? '';
      if (!input.trim()) {
        console.error('Error: media frame requires a video path.');
        console.error('  Usage: hamuna media frame <video> --out <image.png> [--at first|last|<sec>]');
        process.exit(3);
      }
      if (!output.trim()) {
        console.error('Error: media frame requires --out <image.png>.');
        console.error('  Usage: hamuna media frame <video> --out <image.png> [--at first|last|<sec>]');
        process.exit(3);
      }
      return {
        input,
        output,
        ...(flags.at !== undefined ? { at: flags.at } : {}),
        ...(typeof flags.workspace === 'string' && flags.workspace.trim() ? { workspace: flags.workspace.trim() } : {}),
      };
    }
    return {
      segments: Array.isArray(flags.segment) ? flags.segment : (flags.segment ? [flags.segment] : []),
      output: firstFlagValue(flags.out),
      ...(typeof flags.workspace === 'string' && flags.workspace.trim() ? { workspace: flags.workspace.trim() } : {}),
    };
  }

  // `tts say` — 文本 + 音色 → mp3（Edge TTS）。`--voice` 省略时后端取运营设置
  // `ttsVoice`，再退到 Edge 默认音色；`--out` 省略时落在 `<工作区>/hamuna_files/generated_audio/`。
  // `tts voices` 没有请求体（只读清单）。
  if (group === 'tts') {
    if (action === 'voices') return {};
    const text = firstFlagValue(flags.text) ?? rest[0] ?? '';
    if (!text.trim()) {
      console.error('Error: tts say requires --text.');
      console.error('  Usage: hamuna tts say --text "..." [--voice zh-CN-XiaoxiaoNeural] [--out hamuna_files/vo.mp3]');
      process.exit(3);
    }
    return {
      text,
      ...(typeof flags.voice === 'string' && flags.voice.trim() ? { voice: flags.voice.trim() } : {}),
      ...(firstFlagValue(flags.out) ? { output: firstFlagValue(flags.out) } : {}),
      ...(typeof flags.workspace === 'string' && flags.workspace.trim() ? { workspace: flags.workspace.trim() } : {}),
    };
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
