import { Suspense, lazy, type ReactNode } from 'react';
import type React from 'react';
import { useTranslation } from 'react-i18next';
import type { ToolUseSimple } from '@/types/chat';

import BashTool from './tools/BashTool';
import { CollapsibleTool } from './tools/CollapsibleTool';
import EditTool from './tools/EditTool';
import GlobTool from './tools/GlobTool';
import GrepTool from './tools/GrepTool';
import ReadTool from './tools/ReadTool';
import TodoWriteTool from './tools/TodoWriteTool';
import TaskTodoTool from './tools/TaskTodoTool';
import WriteTool from './tools/WriteTool';

// Common file/shell/todo tools stay in the Chat chunk because they render on
// almost every turn. The rest — subagent traces, notebooks, skills, web
// search, media generation, cron cards — appear rarely, yet their code was
// shipped in the Chat chunk for every conversation. Lazy-load each behind a
// null fallback so a rare tool costs one small chunk fetch the first time it
// renders instead of permanent parse weight on chat open.
const BashOutputTool = lazy(() => import('./tools/BashOutputTool'));
const KillShellTool = lazy(() => import('./tools/KillShellTool'));
const NotebookEditTool = lazy(() => import('./tools/NotebookEditTool'));
const SkillTool = lazy(() => import('./tools/SkillTool'));
const TaskTool = lazy(() => import('./tools/TaskTool'));
const WebFetchTool = lazy(() => import('./tools/WebFetchTool'));
const WebSearchTool = lazy(() => import('./tools/WebSearchTool'));
const GeminiImageTool = lazy(() => import('./tools/GeminiImageTool'));
const EdgeTtsTool = lazy(() => import('./tools/EdgeTtsTool'));
const CronTaskCard = lazy(() => import('./scheduled-tasks/CronTaskCard'));

function LazyTool({ children }: { children: ReactNode }) {
  return <Suspense fallback={null}>{children}</Suspense>;
}


/** Parse cron tool result JSON, returning structured data for card rendering or null on failure */
function parseCronResult(result: string): { taskId: string; name?: string; scheduleDesc?: string; nextExecutionAt?: string } | null {
  try {
    const parsed = JSON.parse(result);
    if (parsed.ok && parsed.taskId) return parsed;
  } catch { /* invalid JSON, fall through */ }
  return null;
}

/** Max chars to display for tool results in the UI.
 *  Larger results (e.g., 16MB Read of a generated HTML file) would create
 *  millions of DOM nodes, destroying virtualization performance.
 *  This is display-only — the full result is still available to the AI.
 *
 *  JSON results (starting with { or [) get a higher limit because
 *  specialized components (TaskTool, WebSearchTool, etc.) parse them
 *  into rich UI — clamping too early would corrupt the JSON. */
const TEXT_DISPLAY_LIMIT = 50_000;
const JSON_DISPLAY_LIMIT = 200_000;

type ChatTranslator = (key: string, options?: Record<string, unknown>) => string;

function clampResult(tool: ToolUseSimple, t: ChatTranslator): ToolUseSimple {
  if (!tool.result) return tool;
  const trimmed = tool.result.trimStart();
  const isJson = trimmed.startsWith('{') || trimmed.startsWith('[');
  const limit = isJson ? JSON_DISPLAY_LIMIT : TEXT_DISPLAY_LIMIT;
  if (tool.result.length <= limit) return tool;
  const shown = limit.toLocaleString();
  const total = tool.result.length.toLocaleString();
  return {
    ...tool,
    result: `${tool.result.slice(0, limit)}\n\n${t('shell.toolChrome.truncate.result', { shown, total })}`,
  };
}

interface ToolUseProps {
  tool: ToolUseSimple;
}

export default function ToolUse({ tool: rawTool }: ToolUseProps) {
  const { t } = useTranslation('chat');
  // Bash and file-patch tools own specialized, bounded projections. Generic
  // pre-clamping would corrupt their structured completion wrappers before the
  // authoritative parser can separate streams or applied file changes.
  const ownsBoundedProjection = rawTool.name === 'Bash'
    || rawTool.name === 'Edit'
    || rawTool.name === 'Write';
  const tool = ownsBoundedProjection ? rawTool : clampResult(rawTool, t);
  // NOTE: tool.attachments are NOT rendered here. ToolUse lives inside
  // ProcessRow's collapsible body (BlockGroup), so rendering rich-media here
  // buried the player inside the folded tool window (PRD 0.2.30 bug). The
  // split (#293, by attachment.presentation): ARTIFACT media is hoisted to the
  // message flow in Message.tsx (standalone, always-visible in-flow cards);
  // PROCESS media (screenshots) is rendered by ProcessRow right after this
  // component inside the expanded body — deliberately behind the fold.
  return renderToolBody(tool);
}

function renderToolBody(tool: ToolUseSimple): React.JSX.Element {
  switch (tool.name) {
    case 'Bash':
      return <BashTool tool={tool} />;
    case 'BashOutput':
      return <LazyTool><BashOutputTool tool={tool} /></LazyTool>;
    case 'KillShell':
      return <LazyTool><KillShellTool tool={tool} /></LazyTool>;
    case 'Read':
      return <ReadTool tool={tool} />;
    case 'Write':
      return <WriteTool tool={tool} />;
    case 'Edit':
      return <EditTool tool={tool} />;
    case 'Glob':
      return <GlobTool tool={tool} />;
    case 'Grep':
      return <GrepTool tool={tool} />;
    case 'Skill':
      return <LazyTool><SkillTool tool={tool} /></LazyTool>;
    // PRD 0.2.27 — Codex 'CollabAgent' spawn card renders as a sub-agent
    // container (same expandable nested-trace UI as builtin Task / Agent).
    case 'Task':
    case 'Agent':
    case 'CollabAgent':
      return <LazyTool><TaskTool tool={tool} /></LazyTool>;
    case 'TodoWrite':
      return <TodoWriteTool tool={tool} />;
    // SDK 0.3.142+ incremental Task tools (replaced TodoWrite). NOTE: distinct from
    // the sub-agent launcher 'Task'/'Agent' above — different tools, same word.
    case 'TaskCreate':
    case 'TaskUpdate':
    case 'TaskGet':
    case 'TaskList':
      return <TaskTodoTool tool={tool} />;
    case 'WebFetch':
      return <LazyTool><WebFetchTool tool={tool} /></LazyTool>;
    case 'WebSearch':
      return <LazyTool><WebSearchTool tool={tool} /></LazyTool>;
    case 'NotebookEdit':
      return <LazyTool><NotebookEditTool tool={tool} /></LazyTool>;
    default: {
      // Route gemini-image MCP tools to custom component
      if (tool.name.startsWith('mcp__gemini-image__')) {
        return <LazyTool><GeminiImageTool tool={tool} /></LazyTool>;
      }
      // Route edge-tts MCP tools to custom component
      if (tool.name.startsWith('mcp__edge-tts__')) {
        return <LazyTool><EdgeTtsTool tool={tool} /></LazyTool>;
      }
      // Route cron tool results to task card
      if (
        (tool.name.startsWith('mcp__cron-tools__') || tool.name.startsWith('mcp__im-cron__'))
        && tool.result
      ) {
        const cronResult = parseCronResult(tool.result);
        if (cronResult) {
          return (
            <LazyTool>
              <CronTaskCard
                taskId={cronResult.taskId}
                name={cronResult.name}
                scheduleDesc={cronResult.scheduleDesc}
                nextExecutionAt={cronResult.nextExecutionAt}
              />
            </LazyTool>
          );
        }
      }

      // Fallback for unknown tools - show raw JSON
      const collapsedContent = (
        <div className="text-sm text-[var(--ink-muted)]">
          <span className="font-medium">{tool.name}</span>
        </div>
      );

      const expandedContent =
        tool.inputJson ?
          <div className="ml-5">
            <pre className="overflow-x-auto rounded bg-[var(--paper-inset)]/50 px-2 py-1.5 font-mono text-sm wrap-break-word whitespace-pre-wrap text-[var(--ink-secondary)]">
              {tool.inputJson}
            </pre>
          </div>
        : null;

      return (
        <CollapsibleTool collapsedContent={collapsedContent} expandedContent={expandedContent} />
      );
    }
  }
}
